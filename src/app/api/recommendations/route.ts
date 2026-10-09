import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '../../../../lib/supabase/server-client';
import { decodeGeohash, distanceInKilometers, encodeGeohash } from '../../../lib/recommendations/geohash';
import { interestKeywords, MATCH_SCORE_CONFIG, rankRecommendations, type RecommendationCandidate } from '../../../lib/recommendations/matching';
import type { Institution } from '../../../lib/recommendations/types';
import { isZipCode, resolveZip, type ResolvedLocation } from '../../../lib/recommendations/location';

const OPENALEX_URL = 'https://api.openalex.org/works';
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const MAX_RADIUS_KM = 500;

type OpenAlexWork = {
  id?: string;
  display_name?: string;
  publication_year?: number | null;
  cited_by_count?: number;
  topics?: Array<{ display_name?: string }>;
  authorships?: Array<{
    author?: { display_name?: string; id?: string; works_count?: number; cited_by_count?: number };
    institutions?: Array<{
      id?: string;
      display_name?: string;
      geo?: { latitude?: number; longitude?: number };
    }>;
  }>;
};

type OpenAlexInstitutionReference = {
  id?: string;
  display_name?: string;
  geo?: { latitude?: number; longitude?: number };
};

type OpenAlexInstitution = {
  display_name?: string;
  geo?: { latitude?: number; longitude?: number };
};

type OpenAlexAuthor = {
  works_count?: number;
  cited_by_count?: number;
};

async function resolveAuthorMetrics(authorId: string): Promise<OpenAlexAuthor | null> {
  const authorKey = authorId.split('/').filter(Boolean).pop();
  if (!authorKey) return null;

  const url = new URL(`https://api.openalex.org/authors/${authorKey}`);
  if (process.env.OPENALEX_API_KEY) url.searchParams.set('api_key', process.env.OPENALEX_API_KEY);
  const response = await fetch(url, { next: { revalidate: 86400 } });
  if (!response.ok) return null;
  return await response.json() as OpenAlexAuthor;
}

async function resolveInstitutionLocation(institutionId: string): Promise<OpenAlexInstitution | null> {
  const institutionKey = institutionId.split('/').filter(Boolean).pop();
  if (!institutionKey) return null;

  const url = new URL(`https://api.openalex.org/institutions/${institutionKey}`);
  if (process.env.OPENALEX_API_KEY) {
    url.searchParams.set('api_key', process.env.OPENALEX_API_KEY);
  }

  const response = await fetch(url, { next: { revalidate: 86400 } });
  if (!response.ok) return null;
  return await response.json() as OpenAlexInstitution;
}

async function resolvePlace(place: string): Promise<ResolvedLocation | null> {
  const url = new URL(NOMINATIM_URL);
  url.searchParams.set('q', place);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('limit', '1');

  const response = await fetch(url, {
    headers: { 'User-Agent': 'Scholarly research recommendations' },
    next: { revalidate: 86400 },
  });

  if (!response.ok) return null;
  const data = await response.json();
  const result = data[0];
  if (!result?.lat || !result?.lon) return null;

  return {
    latitude: Number(result.lat),
    longitude: Number(result.lon),
    geohash: encodeGeohash(Number(result.lat), Number(result.lon), 5),
    label: result.display_name ?? place,
    source: 'city',
  };
}

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json() as {
    geohash?: string;
    place?: string;
    radiusKm?: number;
    consent?: boolean;
  };
  if (body.consent !== true) {
    return NextResponse.json({ error: 'Location consent is required.' }, { status: 400 });
  }
  const radiusKm = Math.min(Math.max(Number(body.radiusKm) || 50, 5), MAX_RADIUS_KM);

  let userLocation: ResolvedLocation | null = null;
  if (body.geohash && body.geohash.length === 5) {
    const decoded = decodeGeohash(body.geohash);
    userLocation = {
      ...decoded,
      geohash: body.geohash,
      label: 'Current area',
      source: 'city',
    };
  } else if (body.place?.trim()) {
    const place = body.place.trim();
    if (isZipCode(place)) {
      userLocation = await resolveZip(place);
      if (process.env.NODE_ENV !== 'production') console.info('[recommendations] location path: zip');
      if (!userLocation) {
        return NextResponse.json({ error: 'ZIP code not found. Try a 5-digit US ZIP code or city.' }, { status: 404 });
      }
    } else {
      userLocation = await resolvePlace(place);
      if (process.env.NODE_ENV !== 'production') console.info('[recommendations] location path: city');
    }
  }

  if (!userLocation) {
    return NextResponse.json({ error: 'Provide a valid city, ZIP code, or location permission.' }, { status: 400 });
  }

  const storedGeohash = userLocation.geohash;
  const { data: profile } = await supabase
    .from('profiles')
    .select('active_interest_id, custom_interest')
    .eq('id', user.id)
    .single();

  let presetSlug: string | null = null;
  if (profile?.active_interest_id) {
    const { data: interest } = await supabase
      .from('research_interests')
      .select('slug')
      .eq('id', profile.active_interest_id)
      .maybeSingle();
    presetSlug = interest?.slug ?? null;
  }

  const customInterest = profile?.custom_interest ?? null;
  const query = customInterest || presetSlug?.replaceAll('-', ' ') || 'research';
  const currentYear = new Date().getUTCFullYear();
  const openAlexUrl = new URL(OPENALEX_URL);
  openAlexUrl.searchParams.set('search', query);
  openAlexUrl.searchParams.set('per-page', '50');
  openAlexUrl.searchParams.set('filter', `from_publication_date:${currentYear - 5}-01-01`);
  if (process.env.OPENALEX_API_KEY) openAlexUrl.searchParams.set('api_key', process.env.OPENALEX_API_KEY);

  const openAlexResponse = await fetch(openAlexUrl, { next: { revalidate: 86400 } });
  if (!openAlexResponse.ok) return NextResponse.json({ error: 'Research provider unavailable.' }, { status: 502 });

  const works = await openAlexResponse.json() as { results?: OpenAlexWork[] };
  const keywords = interestKeywords({ presetSlug, customInterest });
  const candidateInputs = new Map<string, {
    authorId: string;
    authorName: string;
    authorWorks: number;
    authorCitations: number;
    institution: OpenAlexInstitutionReference;
    topics: string[];
    recentWorks: number;
    interestHits: number;
  }>();

  for (const work of works.results ?? []) {
    for (const authorship of work.authorships ?? []) {
      for (const institution of authorship.institutions ?? []) {
        const authorId = authorship.author?.id;
        const id = authorId ?? institution.id ?? work.id;
        if (!id) continue;

        const workText = `${work.display_name ?? ''} ${(work.topics ?? []).map((topic) => topic.display_name ?? '').join(' ')}`.toLowerCase();
        const interestHits = keywords.filter((keyword) => workText.includes(keyword.toLowerCase())).length;
        const recentWork = work.publication_year && work.publication_year >= currentYear - 5 ? 1 : 0;
        const existing = candidateInputs.get(id);
        if (existing) {
          existing.recentWorks += recentWork;
          existing.interestHits += interestHits;
          existing.topics.push(...(work.topics ?? []).map((topic) => topic.display_name).filter((topic): topic is string => Boolean(topic)));
          continue;
        }

        candidateInputs.set(id, {
          authorId: authorId ?? id,
          authorName: authorship.author?.display_name ?? 'Researcher',
          authorWorks: authorship.author?.works_count ?? 0,
          authorCitations: authorship.author?.cited_by_count ?? 0,
          institution,
          topics: (work.topics ?? []).map((topic) => topic.display_name).filter((topic): topic is string => Boolean(topic)).slice(0, 5),
          recentWorks: recentWork,
          interestHits,
        });
      }
    }
  }

  const candidates = new Map<string, RecommendationCandidate>();
  await Promise.all(Array.from(candidateInputs.entries()).map(async ([id, input]) => {
    const authorMetrics = input.authorWorks >= MATCH_SCORE_CONFIG.minimumWorks
      ? null
      : await resolveAuthorMetrics(input.authorId);
    const details = input.institution.geo?.latitude !== undefined && input.institution.geo?.longitude !== undefined
      ? input.institution
      : input.institution.id
        ? await resolveInstitutionLocation(input.institution.id)
        : null;
    const latitude = details?.geo?.latitude;
    const longitude = details?.geo?.longitude;
    if (latitude === undefined || longitude === undefined) return;

    candidates.set(id, {
      id,
      name: input.authorName,
      institution: {
        id: input.institution.id ?? id,
        name: details?.display_name ?? input.institution.display_name ?? 'Institution',
        lat: latitude,
        lng: longitude,
      } satisfies Institution,
      topics: input.topics,
      matchScore: 0,
      matchReasons: [],
      distanceKm: null,
      recentWorks: input.recentWorks,
      totalWorks: Math.max(input.authorWorks, authorMetrics?.works_count ?? 0),
      citedByCount: Math.max(input.authorCitations, authorMetrics?.cited_by_count ?? 0),
      interestHits: input.interestHits,
      interestProfile: { presetSlug, customInterest },
    });
  }));

  const recommendations = rankRecommendations(
    Array.from(candidates.values()),
    { presetSlug, customInterest },
    userLocation,
    distanceInKilometers,
    radiusKm,
  ).slice(0, 20);

  const { error: updateError } = await supabase
    .from('profiles')
    .update({
      location_geohash: storedGeohash,
      location_label: userLocation.label,
      location_consent_at: new Date().toISOString(),
    })
    .eq('id', user.id);

  if (updateError) return NextResponse.json({ error: 'Unable to save location preference.' }, { status: 500 });

  return NextResponse.json({
    location: { geohash: storedGeohash, label: userLocation.label, source: userLocation.source },
    radiusKm,
    candidateCount: candidates.size,
    recommendations,
  });
}

export async function DELETE() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { error } = await supabase
    .from('profiles')
    .update({ location_geohash: null, location_label: null, location_consent_at: null })
    .eq('id', user.id);

  if (error) return NextResponse.json({ error: 'Unable to remove location.' }, { status: 500 });
  return NextResponse.json({ removed: true });
}
