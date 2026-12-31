// The researcher search. The steps live in src/lib/recommendations: location, topics, works, candidates, ranking.
import { NextRequest, NextResponse } from 'next/server';
import { fail } from '../../../lib/api/errors';
import { isAllowedOrigin, requireApiAccess, requireApiUser } from '../../../lib/api/guard';
import { createRequestTiming } from '../../../lib/api/timing';
import { debugEnabled, openAlexFailureResponse, OpenAlexError, type OpenAlexFailureKind } from '../../../lib/openalex/client';
import { checkRateLimit } from '../../../lib/rate-limit';
import { settleBatches } from '../../../lib/recommendations/batches';
import { loadCandidates } from '../../../lib/recommendations/derive';
import { distanceInKilometers } from '../../../lib/recommendations/geohash';
import { getInstitutionIndex, type IndexedInstitution } from '../../../lib/recommendations/institution-index';
import { normalizeTopic, rankRecommendations, type RecommendationCandidate } from '../../../lib/recommendations/matching';
import { institutionsWithin } from '../../../lib/recommendations/nearby';
import { readLocationSearch, resolveRequestLocation } from '../../../lib/recommendations/request-location';
import { saveLocation } from '../../../lib/recommendations/save-location';
import { resolveTopics, topicResolutionCalls, type ResolvedTopic } from '../../../lib/recommendations/topics';

export const maxDuration = 30;

const MAX_RADIUS_KM = 500;
const MAX_INSTITUTIONS = 50; // one search batch
const MAX_BATCHES = 8; // with coverAll: up to 400 institutions, enough for the densest 300-mile circle
const BATCH_CONCURRENCY = 4; // more at once trips OpenAlex's per-second limit
const BATCH_BUDGET_MS = 24_000; // answer with what has loaded before maxDuration cuts the request off
const WIDE_BATCHES_PER_MINUTE = 60; // per student or signed-out IP

type SearchBody = { radiusKm?: number; persist?: boolean; coverAll?: boolean; topic?: string };

// Answers a search that got nothing back from OpenAlex
function failedSearch(kind: OpenAlexFailureKind | null, outOfBudget = false) {
  const { error, status } = openAlexFailureResponse(kind, outOfBudget);
  return fail(error, status, undefined, kind === 'rate_limited' ? { 'Retry-After': '60' } : undefined);
}

// Fetches Researcher data: location -> nearby institutions -> ranked researchers
export async function POST(request: NextRequest) {
  const timing = createRequestTiming('recommendations');
  const auth = await requireApiAccess('recommendations');
  timing.mark('auth');
  if (auth.response) return auth.response;
  const { supabase, user, caller } = auth;
  if (!isAllowedOrigin(request)) return fail('Origin not allowed.', 403);
  const read = await readLocationSearch<SearchBody>(request);
  if ('response' in read) return read.response;
  const { body } = read;
  const radiusKm = Math.min(Math.max(Number(body.radiusKm) || 50, 5), MAX_RADIUS_KM);

  // Turns whatever was sent (saved area, picked place or device position) into a coarse location.
  const located = await resolveRequestLocation(body);
  if ('response' in located) return located.response;
  const userLocation = located.location;

  const rawTopic = typeof body.topic === 'string' ? body.topic.trim() : '';
  const requestedTopic = rawTopic ? normalizeTopic(rawTopic) : '';
  if (body.topic !== undefined && (rawTopic.length < 2 || rawTopic.length > 100 || requestedTopic.length < 2)) {
    return fail('Topic must be between 2 and 100 characters.', 400);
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
      if (error instanceof OpenAlexError) return failedSearch(error.kind, error.outOfBudget);
      resolvedTopics = [];
    }
  }
  const interestProfile = {
    presetSlug,
    customInterest,
    ...(resolvedTopics.length ? { resolvedTopicIds: resolvedTopics.map((topic) => topic.id) } : {}),
  };

  // The biggest universities in range (the closer one first when two are the same size)
  const selectedInstitutions = institutionsWithin(await getInstitutionIndex(), userLocation, radiusKm)
    .sort((first, second) => first.institution.works_count === second.institution.works_count
      ? first.distanceKm - second.distanceKm
      : second.institution.works_count - first.institution.works_count)
    .slice(0, body.coverAll === true ? MAX_INSTITUTIONS * MAX_BATCHES : MAX_INSTITUTIONS)
    .map(({ institution }) => institution);
  // The map asks for the whole circle, so it is searched in batches; the first is the same one the Dashboard uses.
  const batches: IndexedInstitution[][] = Array.from({ length: Math.ceil(selectedInstitutions.length / MAX_INSTITUTIONS) },
    (_, i) => selectedInstitutions.slice(i * MAX_INSTITUTIONS, (i + 1) * MAX_INSTITUTIONS));

  // A wide search costs many OpenAlex calls, so it is also limited by how many batches it needs.
  if (batches.length > 1 && !checkRateLimit(`api:recommendations-wide:${caller}`, WIDE_BATCHES_PER_MINUTE, 60_000, batches.length)) {
    return fail('Too many wide searches. Wait a minute, then try again.', 429);
  }

  // Saves a newly picked coarse place for a signed-in student (only when asked to).
  const savePlace = async () => (body.persist === true && user ? saveLocation(supabase, user.id, userLocation) : null);
  const location = { geohash: userLocation.geohash, label: userLocation.label, source: userLocation.source };
  // Sends the answer, with the counts behind it when debugging locally
  const send = (response: object, report: () => object) => timing.finish(NextResponse.json(
    debugEnabled(request.nextUrl.searchParams.get('debug')) ? { ...response, report: report() } : response));

  if (selectedInstitutions.length === 0) {
    const notSaved = await savePlace(); // the place is real even with no universities nearby
    if (notSaved) return notSaved;
    return send({ location, radiusKm, candidateCount: 0, recommendations: [] }, () => ({
      institutionsInRadius: 0, worksFetched: 0, authors: 0,
      candidatesBeforeAffiliation: 0, droppedForAffiliation: 0, keptForAffiliation: 0,
      missingAuthorRecord: 0,
      openAlexCalls: 0,
      topicResolutionCalls: 0,
      afterFilters: 0, payloadBytes: 0,
    }));
  }

  // Every batch counts: whatever loads is shown, and the reply says it is partial if any batch did not.
  const settled = await settleBatches(batches, (batch) => loadCandidates(query, batch, currentYear, interestProfile), BATCH_CONCURRENCY, BATCH_BUDGET_MS);
  timing.mark('openalex');
  const loaded = settled.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
  if (loaded.length === 0) {
    const errors = settled.flatMap((result) => (result.status === 'rejected' && result.reason instanceof OpenAlexError ? [result.reason] : []));
    // Being rate limited explains the other failures, so it wins.
    return failedSearch(errors.some((error) => error.kind === 'rate_limited') ? 'rate_limited' : errors[0]?.kind ?? null, errors.some((error) => error.outOfBudget));
  }
  const derived = loaded[0];
  const partial = loaded.length < batches.length;
  // True when the affiliation check could not run, so the student is told these are unconfirmed.
  const unverified = loaded.some((batch) => !batch.authorBatchSucceeded);
  // An author seen in two batches is kept once.
  const candidates = new Map<string, RecommendationCandidate>();
  for (const batch of loaded) {
    for (const candidate of batch.candidates) if (!candidates.has(candidate.id)) candidates.set(candidate.id, candidate);
  }

  const ranked = rankRecommendations([...candidates.values()], interestProfile, userLocation, distanceInKilometers, radiusKm);
  const recommendations = body.coverAll === true ? ranked : ranked.slice(0, 20);

  const notSaved = await savePlace();
  if (notSaved) return notSaved;

  return send({
    location,
    radiusKm,
    candidateCount: candidates.size,
    recommendations,
    ...(partial ? { partial } : {}),
    ...(unverified ? { unverified } : {}),
  }, () => ({
    institutionsInRadius: selectedInstitutions.length,
    worksFetched: derived.worksFetched,
    authors: derived.authors,
    candidatesBeforeAffiliation: derived.candidatesBeforeAffiliation,
    droppedForAffiliation: derived.droppedForAffiliation,
    keptForAffiliation: derived.keptForAffiliation,
    missingAuthorRecord: derived.missingAuthorRecord,
    openAlexCalls: derived.openAlexCalls,
    topicResolutionCalls: topicResolutionCalls(),
    resolvedTopics,
    afterFilters: derived.afterFilters,
    payloadBytes: derived.payloadBytes,
  }));
}

// Removes the saved location
export async function DELETE() {
  const timing = createRequestTiming('recommendations');
  const auth = await requireApiUser('recommendations-delete');
  timing.mark('auth');
  if (auth.response) return auth.response;
  const notRemoved = await saveLocation(auth.supabase, auth.user.id, null);
  return notRemoved ?? timing.finish(NextResponse.json({ removed: true }));
}
