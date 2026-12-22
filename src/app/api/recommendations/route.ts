import { NextRequest, NextResponse } from 'next/server';
import { unstable_cache } from 'next/cache';
import { decodeGeohash, distanceInKilometers, encodeGeohash } from '../../../lib/recommendations/geohash';
import { authorMergeKeys, interestKeywords, MATCH_SCORE_CONFIG, normalizeTopic, rankRecommendations, topicFilterForInterest, type RecommendationCandidate } from '../../../lib/recommendations/matching';
import { getInstitutionIndex, openAlexId, type IndexedInstitution } from '../../../lib/recommendations/institution-index';
import type { Institution } from '../../../lib/recommendations/types';
import type { ResolvedLocation } from '../../../lib/recommendations/location';
import { resolvePlaceId } from '../../../lib/places';
import { nearestPlaceLabel } from '../../../lib/places';
import { debugEnabled, fetchOpenAlex, openAlexFailureResponse, OpenAlexError, type OpenAlexFailureKind } from '../../../lib/openalex/client';
import { isAllowedOrigin, isValidGeohash, requireApiAccess, requireApiUser } from '../../../lib/api/guard';
import { checkRateLimit } from '../../../lib/rate-limit';
import { settleBatches } from '../../../lib/recommendations/batches';
import { createRequestTiming } from '../../../lib/api/timing';

export const maxDuration = 30;

const MAX_RADIUS_KM = 500;
const MAX_INSTITUTIONS = 50; // one search batch
const MAX_BATCHES = 8; // with coverAll: up to 400 institutions, enough for the densest 300-mile circle
const BATCH_CONCURRENCY = 4; // more at once trips OpenAlex's per-second limit
const BATCH_BUDGET_MS = 24_000; // answer with what has loaded before maxDuration cuts the request off
const WIDE_BATCHES_PER_MINUTE = 60; // per student or signed-out IP
const MAX_AUTHORS = 100;
const MAX_AUTHORS_PER_WORK = 30;

type OpenAlexWork = {
  id?: string;
  display_name?: string;
  publication_year?: number | null;
  cited_by_count?: number;
  topics?: Array<{
    id?: string;
    display_name?: string;
    field?: { id?: string };
    subfield?: { id?: string };
  }>;
  authorships?: Array<{
    author?: { display_name?: string; id?: string; works_count?: number; cited_by_count?: number };
    institutions?: Array<{
      id?: string;
      display_name?: string;
    }>;
  }>;
};
type ResolvedTopic = { id: string; name: string; relevanceScore: number };

type OpenAlexAuthor = {
  id?: string;
  display_name?: string;
  works_count?: number;
  cited_by_count?: number;
  last_known_institutions?: Array<{ id?: string }>;
  affiliations?: Array<{ institution?: { id?: string }; years?: number[] }>;
};

type DerivedRecommendations = {
  candidates: RecommendationCandidate[];
  worksFetched: number;
  authors: number;
  candidatesBeforeAffiliation: number;
  droppedForAffiliation: number;
  keptForAffiliation: number;
  missingAuthorRecord: number;
  authorBatchSucceeded: boolean;
  openAlexCalls: number;
  afterFilters: number;
  payloadBytes: number;
  resolvedTopics: Array<{ id: string; name: string }>;
};

const inFlight = new Map<string, Promise<DerivedRecommendations>>();
class AuthorBatchError extends Error {}
let openAlexCallCount = 0;
let topicResolutionCallCount = 0;

// Picks which nearby institution an author belongs to
function institutionForAuthor(
  institutions: Array<{ id?: string; display_name?: string }>,
  selected: Map<string, IndexedInstitution>,
): IndexedInstitution | null {
  return institutions
    .map((institution) => selected.get(openAlexId(institution.id ?? '')))
    .filter((institution): institution is IndexedInstitution => Boolean(institution))
    .sort((first, second) => second.works_count - first.works_count)[0] ?? null;
}

// Fetches recent works from the nearby institutions (two pages of 100, asked for together)
async function fetchWorks(
  query: string,
  selectedInstitutions: IndexedInstitution[],
  currentYear: number,
  interestProfile: { presetSlug: string | null; customInterest: string | null; resolvedTopicIds?: string[] },
): Promise<{ results?: OpenAlexWork[] }> {
  const institutionIds = selectedInstitutions.map((institution) => institution.id);
  const topicFilter = topicFilterForInterest(interestProfile);
  const filterParts = [
    `institutions.id:${institutionIds.join('|')}`,
    `from_publication_date:${currentYear - 5}-01-01`,
  ];
  if (topicFilter) filterParts.push(topicFilter);
  const getPage = async (page: number) => {
    const worksResponse = await fetchOpenAlex('works', 'works', {
      ...(topicFilter ? {} : { search: query }),
      'per-page': '100',
      page: String(page),
      select: 'id,display_name,publication_year,topics,authorships',
      filter: filterParts.join(','),
    });
    openAlexCallCount += 1;
    const worksPayload = await worksResponse.json() as { results?: OpenAlexWork[] };
    return worksPayload.results ?? [];
  };
  // Both at once saves a round trip; page 2 is just empty when page 1 already held everything.
  const pages = await Promise.all([getPage(1), getPage(2)]);
  return { results: pages.flat() };
}

// Builds researcher candidates from works, then checks each one's current affiliation
async function deriveRecommendations(
  query: string,
  selectedInstitutions: IndexedInstitution[],
  currentYear: number,
  interestProfile: { presetSlug: string | null; customInterest: string | null; resolvedTopicIds?: string[] },
  allowAuthorBatchFailure = false,
): Promise<DerivedRecommendations> {
  const callsBefore = openAlexCallCount;
  const selected = new Map(selectedInstitutions.map((institution) => [institution.id, institution]));
  const keywords = interestKeywords(interestProfile);
  const worksPayload = await fetchWorks(query, selectedInstitutions, currentYear, interestProfile);
  const works = worksPayload.results ?? [];
  const rawAuthorInputs = new Map<string, {
    authorName: string;
    authorIds: string[];
    institution: IndexedInstitution;
    topics: string[];
    recentWorks: number;
    interestHits: number;
    sourceWorks: number;
  }>();

  for (const work of works) {
    if ((work.authorships ?? []).length > MAX_AUTHORS_PER_WORK) continue;
    const workText = `${work.display_name ?? ''} ${(work.topics ?? []).map((topic) => topic.display_name ?? '').join(' ')}`.toLowerCase();
    const topicFilter = topicFilterForInterest(interestProfile);
    const topicMatches = (work.topics ?? []).some((topic) => {
      if (interestProfile.resolvedTopicIds?.length) return interestProfile.resolvedTopicIds.includes(topic.id?.split('/').at(-1) ?? '');
      const fieldId = topic.field?.id?.split('/').at(-1);
      const subfieldId = topic.subfield?.id?.split('/').at(-1);
      return Boolean(
        (fieldId && topicFilter?.includes(`field.id:${fieldId}`))
        || (subfieldId && topicFilter?.includes(`subfield.id:${subfieldId}`)),
      );
    });
    const titlePhraseHit = Boolean(interestProfile.customInterest && work.display_name?.toLowerCase().includes(interestProfile.customInterest.toLowerCase()));
    const interestHits = topicFilter
      ? (topicMatches ? 1 : 0) + (titlePhraseHit ? MATCH_SCORE_CONFIG.titlePhraseBoost : 0)
      : keywords.filter((keyword) => workText.includes(keyword.toLowerCase())).length + (titlePhraseHit ? MATCH_SCORE_CONFIG.titlePhraseBoost : 0);
    for (const authorship of work.authorships ?? []) {
      const authorId = authorship.author?.id;
      const institution = institutionForAuthor(authorship.institutions ?? [], selected);
      if (!authorId || !institution) continue;
      const existing = rawAuthorInputs.get(authorId);
      const topics = (work.topics ?? []).map((topic) => topic.display_name).filter((topic): topic is string => Boolean(topic));
      if (existing) {
        existing.recentWorks += 1;
        existing.interestHits += interestHits;
        existing.sourceWorks += 1;
        existing.topics.push(...topics);
      } else {
        rawAuthorInputs.set(authorId, {
          authorName: authorship.author?.display_name ?? 'Researcher',
          authorIds: [authorId],
          institution,
          topics,
          recentWorks: 1,
          interestHits,
          sourceWorks: 1,
        });
      }
    }
  }

  const authorInputs = new Map<string, {
    authorName: string;
    authorIds: string[];
    institution: IndexedInstitution;
    topics: string[];
    recentWorks: number;
    interestHits: number;
    sourceWorks: number;
  }>();
  const inputs = [...rawAuthorInputs.values()];
  const mergeKeys = authorMergeKeys(inputs.map((input) => ({ name: input.authorName, institutionId: input.institution.id })));
  for (const [index, input] of inputs.entries()) {
    const key = mergeKeys[index];
    const existing = authorInputs.get(key);
    if (existing) {
      existing.authorIds.push(...input.authorIds);
      existing.recentWorks += input.recentWorks;
      existing.interestHits += input.interestHits;
      existing.sourceWorks += input.sourceWorks;
      existing.topics.push(...input.topics);
    } else {
      authorInputs.set(key, { ...input, authorIds: [...input.authorIds] });
    }
  }

  const authorIds = Array.from(authorInputs.entries())
    .sort((first, second) => second[1].sourceWorks - first[1].sourceWorks)
    .slice(0, MAX_AUTHORS)
    .flatMap(([, input]) => input.authorIds.map((id) => openAlexId(id)))
    .slice(0, MAX_AUTHORS);
  const authorMetrics = new Map<string, OpenAlexAuthor>();
  let authorBatchSucceeded = true;
  if (authorIds.length > 0) {
    const authorParams = {
      filter: `id:${authorIds.join('|')}`,
      'per-page': String(MAX_AUTHORS),
      select: 'id,display_name,works_count,cited_by_count,last_known_institutions,affiliations',
    };
    openAlexCallCount += 1;
    let authorsPayload: { results?: OpenAlexAuthor[] };
    try {
      const authorsResponse = await fetchOpenAlex('authors', 'authors', authorParams);
      authorsPayload = await authorsResponse.json() as { results?: OpenAlexAuthor[] };
    } catch (error) {
      if (error instanceof OpenAlexError && (error.kind === 'rate_limited' || error.kind === 'unauthorized')) throw error;
      if (!allowAuthorBatchFailure) throw new AuthorBatchError();
      authorBatchSucceeded = false;
      authorsPayload = { results: [] };
    }
    for (const author of authorsPayload.results ?? []) {
      if (author.id) authorMetrics.set(openAlexId(author.id), author);
    }
  }

  const candidates = new Map<string, RecommendationCandidate>();
  let candidatesBeforeAffiliation = 0;
  let droppedForAffiliation = 0;
  let keptForAffiliation = 0;
  let missingAuthorRecord = 0;
  const affiliationCutoffYear = currentYear - MATCH_SCORE_CONFIG.affiliationMaxAgeYears;
  for (const [authorId, input] of authorInputs) {
    const metrics = input.authorIds.map((id) => authorMetrics.get(openAlexId(id))).find(Boolean);
    if (authorBatchSucceeded && !metrics) {
      missingAuthorRecord += 1;
      continue;
    }
    const totalWorks = metrics?.works_count ?? input.sourceWorks;
    if (input.recentWorks < 1 || totalWorks < MATCH_SCORE_CONFIG.minimumWorks) continue;
    candidatesBeforeAffiliation += 1;
    const matchedInstitutionId = openAlexId(input.institution.id);
    const hasMatchedLastKnownInstitution = (metrics?.last_known_institutions ?? [])
      .some((institution) => openAlexId(institution.id ?? '') === matchedInstitutionId);
    const matchedAffiliation = (metrics?.affiliations ?? []).find(
      (affiliation) => openAlexId(affiliation.institution?.id ?? '') === matchedInstitutionId,
    );
    const datedAffiliations = (metrics?.affiliations ?? []).filter(
      (affiliation) => (affiliation.years ?? []).length > 0,
    );
    const affiliationLastSeenYear = matchedAffiliation?.years?.length
      ? Math.max(...matchedAffiliation.years)
      : null;
    const affiliationAccepted = !authorBatchSucceeded || (hasMatchedLastKnownInstitution
      && (datedAffiliations.length === 0 || (affiliationLastSeenYear !== null && affiliationLastSeenYear >= affiliationCutoffYear)));
    if (!affiliationAccepted) {
      droppedForAffiliation += 1;
      continue;
    }
    keptForAffiliation += 1;
    candidates.set(authorId, {
      id: openAlexId(input.authorIds[0]),
      name: metrics?.display_name ?? input.authorName,
      institution: {
        id: input.institution.id,
        name: input.institution.name,
        lat: input.institution.lat,
        lng: input.institution.lng,
      } satisfies Institution,
      topics: Array.from(new Set(input.topics)).slice(0, 5),
      matchScore: 0,
      matchReasons: [],
      distanceKm: null,
      recentWorks: input.recentWorks,
      affiliationLastSeenYear,
      totalWorks,
      citedByCount: metrics?.cited_by_count ?? 0,
      interestHits: input.interestHits,
      interestProfile,
    });
  }

  return {
    candidates: Array.from(candidates.values()),
    worksFetched: works.length,
    authors: authorInputs.size,
    candidatesBeforeAffiliation,
    droppedForAffiliation,
    keptForAffiliation,
    missingAuthorRecord,
    authorBatchSucceeded,
    openAlexCalls: openAlexCallCount - callsBefore,
    afterFilters: candidates.size,
    // Only the local debug report reads this; measuring it means re-serialising megabytes.
    payloadBytes: process.env.NODE_ENV === 'production' ? 0 : Buffer.byteLength(JSON.stringify(worksPayload), 'utf8'),
    resolvedTopics: [],
  };
}

// Turns a typed topic into OpenAlex topic ids (cached for a week)
async function resolveTopics(topic: string): Promise<ResolvedTopic[]> {
  const normalized = normalizeTopic(topic);
  if (!normalized) return [];
  const cached = unstable_cache(async () => {
    topicResolutionCallCount += 1;
    const response = await fetchOpenAlex('topics', 'topics', {
      search: normalized,
      'per-page': String(MATCH_SCORE_CONFIG.maxResolvedTopics),
      select: 'id,display_name,relevance_score',
    });
    const payload = await response.json() as { results?: Array<{ id?: string; display_name?: string; relevance_score?: number }> };
    const results = (payload.results ?? []).filter((item): item is { id: string; display_name: string; relevance_score: number } => (
      Boolean(item.id && item.display_name && Number.isFinite(item.relevance_score))
    ));
    const topScore = results[0]?.relevance_score ?? 0;
    return results
      .filter((item) => item.relevance_score >= topScore * MATCH_SCORE_CONFIG.topicResolutionMinRelevance)
      .slice(0, MATCH_SCORE_CONFIG.maxResolvedTopics)
      .map((item) => ({ id: item.id.split('/').at(-1) ?? item.id, name: item.display_name, relevanceScore: item.relevance_score }));
  }, ['openalex-topic-resolution', normalized], { revalidate: 604800 });
  return cached();
}

// Caches candidates for a day and shares one in-flight request between callers
function getDerivedRecommendations(
  query: string,
  selectedInstitutions: IndexedInstitution[],
  currentYear: number,
  interestProfile: { presetSlug: string | null; customInterest: string | null; resolvedTopicIds?: string[] },
): Promise<DerivedRecommendations> {
  const cacheKey = `${MATCH_SCORE_CONFIG.algorithmVersion}|${query}|${selectedInstitutions.map((institution) => institution.id).join(',')}|${currentYear}|${interestProfile.presetSlug ?? ''}|${interestProfile.customInterest ?? ''}|${interestProfile.resolvedTopicIds?.join(',') ?? ''}`;
  const existing = inFlight.get(cacheKey);
  if (existing) return existing;
  const cached = unstable_cache(
    () => deriveRecommendations(query, selectedInstitutions, currentYear, interestProfile),
    ['openalex-derived-recommendations', MATCH_SCORE_CONFIG.algorithmVersion, cacheKey],
    { revalidate: 86400 },
  );
  const promise = cached().finally(() => inFlight.delete(cacheKey));
  inFlight.set(cacheKey, promise);
  return promise;
}

// Answers a search that got nothing back from OpenAlex
function failedSearch(kind: OpenAlexFailureKind | null) {
  const { error, status } = openAlexFailureResponse(kind);
  return NextResponse.json({ error }, { status, ...(kind === 'rate_limited' ? { headers: { 'Retry-After': '60' } } : {}) });
}

// Fetches Researcher data: location -> nearby institutions -> ranked researchers
export async function POST(request: NextRequest) {
  const timing = createRequestTiming('recommendations');
  const auth = await requireApiAccess('recommendations');
  timing.mark('auth');
  if (auth.response) return auth.response;
  const { supabase, user, caller } = auth;
  if (!isAllowedOrigin(request)) return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403 });
  let body: {
    geohash?: string;
    placeId?: string;
    latitude?: number;
    longitude?: number;
    radiusKm?: number;
    consent?: boolean;
    persist?: boolean;
    coverAll?: boolean;
    topic?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Malformed JSON.' }, { status: 400 });
  }
  if (body?.consent !== true) {
    return NextResponse.json({ error: 'Location consent is required.' }, { status: 400 });
  }
  const radiusKm = Math.min(Math.max(Number(body.radiusKm) || 50, 5), MAX_RADIUS_KM);

  let userLocation: ResolvedLocation | null = null;
  if (isValidGeohash(body.geohash)) {
    const decoded = decodeGeohash(body.geohash);
    userLocation = { ...decoded, geohash: body.geohash.toLowerCase(), label: await nearestPlaceLabel(decoded.latitude, decoded.longitude), source: 'city' };
  } else if (body.placeId !== undefined && (typeof body.placeId !== 'string' || body.placeId.length > 40)) {
    return NextResponse.json({ error: 'Place id is invalid.' }, { status: 400 });
  } else if (body.placeId?.trim()) {
    userLocation = await resolvePlaceId(body.placeId.trim());
    if (!userLocation) return NextResponse.json({ error: 'Place not found.' }, { status: 404 });
  } else if (body.latitude !== undefined && body.longitude !== undefined
    && Number.isFinite(body.latitude) && Number.isFinite(body.longitude)
    && body.latitude >= -90 && body.latitude <= 90 && body.longitude >= -180 && body.longitude <= 180) {
    userLocation = {
      latitude: body.latitude,
      longitude: body.longitude,
      geohash: encodeGeohash(body.latitude, body.longitude, 5),
      label: await nearestPlaceLabel(body.latitude, body.longitude),
      source: 'city',
    };
  } else if (body.geohash !== undefined) {
    return NextResponse.json({ error: 'Geohash is invalid.' }, { status: 400 });
  }
  if (!userLocation) {
    return NextResponse.json({ error: 'Provide a valid city, ZIP code, or location permission.' }, { status: 400 });
  }

  const storedGeohash = userLocation.geohash;
  const rawTopic = typeof body.topic === 'string' ? body.topic.trim() : '';
  const requestedTopic = rawTopic ? normalizeTopic(rawTopic) : '';
  if (body.topic !== undefined && (rawTopic.length < 2 || rawTopic.length > 100 || requestedTopic.length < 2)) {
    return NextResponse.json({ error: 'Topic must be between 2 and 100 characters.' }, { status: 400 });
  }
  // The saved interest is only needed when no topic was sent, so most searches skip this database read.
  // Logged-out (local-only) callers have no profile row: their interest arrives as `topic` and nothing is persisted.
  const { data: profile } = user && !requestedTopic ? await supabase
    .from('profiles')
    .select('custom_interest, active_interest_id, research_interests:active_interest_id(slug)')
    .eq('id', user.id)
    .single() : { data: null };
  timing.mark('db');

  const joinedInterest = Array.isArray(profile?.research_interests) ? profile.research_interests[0] : profile?.research_interests;
  const presetSlug: string | null = joinedInterest?.slug ?? null;
  const customInterest = (requestedTopic || profile?.custom_interest) ?? null;
  const query = customInterest || presetSlug?.replaceAll('-', ' ') || 'research';
  const currentYear = new Date().getUTCFullYear();
  let resolvedTopics: ResolvedTopic[] = [];
  if (requestedTopic) {
    try {
      resolvedTopics = await resolveTopics(requestedTopic);
    } catch (error) {
      if (error instanceof OpenAlexError) return failedSearch(error.kind);
      resolvedTopics = [];
    }
  }
  const interestProfile = {
    presetSlug,
    customInterest,
    ...(resolvedTopics.length ? { resolvedTopicIds: resolvedTopics.map((topic) => topic.id) } : {}),
  };

  const institutions = await getInstitutionIndex();
  const selectedInstitutions = institutions
    .map((institution) => ({
      institution,
      distanceKm: distanceInKilometers(userLocation, { latitude: institution.lat, longitude: institution.lng }),
    }))
    .filter(({ distanceKm }) => distanceKm <= radiusKm)
    .sort((first, second) => first.institution.works_count === second.institution.works_count
      ? first.distanceKm - second.distanceKm
      : second.institution.works_count - first.institution.works_count)
    .slice(0, body.coverAll === true ? MAX_INSTITUTIONS * MAX_BATCHES : MAX_INSTITUTIONS)
    .map(({ institution }) => institution);
  // The map asks for the whole circle, so it is searched in batches; the first is the same one the Dashboard uses.
  const batches = Array.from({ length: Math.ceil(selectedInstitutions.length / MAX_INSTITUTIONS) },
    (_, i) => selectedInstitutions.slice(i * MAX_INSTITUTIONS, (i + 1) * MAX_INSTITUTIONS));

  // A wide search costs many OpenAlex calls, so it is also limited by how many batches it needs.
  if (batches.length > 1 && !checkRateLimit(`api:recommendations-wide:${caller}`, WIDE_BATCHES_PER_MINUTE, 60_000, batches.length)) {
    return NextResponse.json({ error: 'Too many wide searches. Wait a minute, then try again.' }, { status: 429 });
  }

  // Saves a newly picked coarse place for a signed-in student (only when asked to).
  const savePlace = async () => (body.persist === true && user
    ? (await supabase
      .from('profiles')
      .update({
        location_geohash: storedGeohash,
        location_label: userLocation.label,
        location_consent_at: new Date().toISOString(),
      })
      .eq('id', user.id)).error
    : null);
  const saveFailed = () => NextResponse.json({ error: 'Unable to save location preference.' }, { status: 500 });

  if (selectedInstitutions.length === 0) {
    if (await savePlace()) return saveFailed(); // the place is real even with no universities nearby
    const response = {
      location: { geohash: storedGeohash, label: userLocation.label, source: userLocation.source },
      radiusKm,
      candidateCount: 0,
      recommendations: [],
    };
    if (debugEnabled(request.nextUrl.searchParams.get('debug'))) {
      return timing.finish(NextResponse.json({ ...response, report: {
        institutionsInRadius: 0, worksFetched: 0, authors: 0,
        candidatesBeforeAffiliation: 0, droppedForAffiliation: 0, keptForAffiliation: 0,
        missingAuthorRecord: 0,
        openAlexCalls: 0,
        topicResolutionCalls: 0,
        afterFilters: 0, payloadBytes: 0,
      } }));
    }
    return timing.finish(NextResponse.json(response));
  }

  // Loads one batch; if only the affiliation check fails it retries without it (never cached).
  const loadBatch = async (batch: IndexedInstitution[]) => {
    try {
      return await getDerivedRecommendations(query, batch, currentYear, interestProfile);
    } catch (error) {
      if (!(error instanceof AuthorBatchError)) throw error;
      return deriveRecommendations(query, batch, currentYear, interestProfile, true);
    }
  };
  // Every batch counts: whatever loads is shown, and the reply says it is partial if any batch did not.
  const settled = await settleBatches(batches, loadBatch, BATCH_CONCURRENCY, BATCH_BUDGET_MS);
  timing.mark('openalex');
  const loaded = settled.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
  if (loaded.length === 0) {
    const reasons = settled.flatMap((result) => (result.status === 'rejected' && result.reason instanceof OpenAlexError ? [result.reason.kind] : []));
    // Being rate limited explains the other failures, so it wins.
    return failedSearch(reasons.includes('rate_limited') ? 'rate_limited' : reasons[0] ?? null);
  }
  const derived: DerivedRecommendations = loaded[0];
  const partial = loaded.length < batches.length;
  // True when the affiliation check could not run, so the student is told these are unconfirmed.
  const unverified = loaded.some((batch) => !batch.authorBatchSucceeded);
  // An author seen in two batches is kept once.
  const candidates = new Map<string, RecommendationCandidate>();
  for (const batch of loaded) {
    for (const candidate of batch.candidates) if (!candidates.has(candidate.id)) candidates.set(candidate.id, candidate);
  }

  const ranked = rankRecommendations(
    [...candidates.values()],
    interestProfile,
    userLocation,
    distanceInKilometers,
    radiusKm,
  );
  const recommendations = body.coverAll === true ? ranked : ranked.slice(0, 20);

  if (await savePlace()) return saveFailed();

  const response = {
    location: { geohash: storedGeohash, label: userLocation.label, source: userLocation.source },
    radiusKm,
    candidateCount: candidates.size,
    recommendations,
    ...(partial ? { partial } : {}),
    ...(unverified ? { unverified } : {}),
  };
  if (debugEnabled(request.nextUrl.searchParams.get('debug'))) {
    return timing.finish(NextResponse.json({ ...response, report: {
      institutionsInRadius: selectedInstitutions.length,
      worksFetched: derived.worksFetched,
      authors: derived.authors,
      candidatesBeforeAffiliation: derived.candidatesBeforeAffiliation,
      droppedForAffiliation: derived.droppedForAffiliation,
      keptForAffiliation: derived.keptForAffiliation,
      missingAuthorRecord: derived.missingAuthorRecord,
      openAlexCalls: derived.openAlexCalls,
      topicResolutionCalls: topicResolutionCallCount,
      resolvedTopics: resolvedTopics.map(({ id, name, relevanceScore }) => ({ id, name, relevanceScore })),
      afterFilters: derived.afterFilters,
      payloadBytes: derived.payloadBytes,
    } }));
  }
  return timing.finish(NextResponse.json(response));
}

// Removes the saved location
export async function DELETE() {
  const timing = createRequestTiming('recommendations');
  const auth = await requireApiUser('recommendations-delete');
  timing.mark('auth');
  if (auth.response) return auth.response;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from('profiles')
    .update({ location_geohash: null, location_label: null, location_consent_at: null })
    .eq('id', user.id);

  if (error) return NextResponse.json({ error: 'Unable to remove location.' }, { status: 500 });
  return timing.finish(NextResponse.json({ removed: true }));
}
