import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '../../../../lib/supabase/server-client';
import { decodeGeohash, distanceInKilometers, encodeGeohash } from '../../../lib/recommendations/geohash';
import { rankRecommendations, type RecommendationCandidate } from '../../../lib/recommendations/matching';

const OPENALEX_URL = 'https://api.openalex.org/works';
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const MAX_RADIUS_KM = 500;

type OpenAlexWork = {
  id?: string;
  display_name?: string;
  authorships?: Array<{
    author?: { display_name?: string; id?: string };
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

async function resolvePlace(place: string): Promise<{ latitude: number; longitude: number; label: string } | null> {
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
    label: result.display_name ?? place,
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
  };
  const radiusKm = Math.min(Math.max(Number(body.radiusKm) || 50, 5), MAX_RADIUS_KM);

  let userLocation: { latitude: number; longitude: number; label?: string } | null = null;
  if (body.geohash && body.geohash.length === 5) {
    userLocation = decodeGeohash(body.geohash);
  } else if (body.place?.trim()) {
    userLocation = await resolvePlace(body.place.trim());
  }

  if (!userLocation) {
    return NextResponse.json({ error: 'Provide a valid city, ZIP code, or location permission.' }, { status: 400 });
  }

  const storedGeohash = encodeGeohash(userLocation.latitude, userLocation.longitude, 5);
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
  const openAlexUrl = new URL(OPENALEX_URL);
  openAlexUrl.searchParams.set('search', query);
  openAlexUrl.searchParams.set('per-page', '50');
  if (process.env.OPENALEX_API_KEY) openAlexUrl.searchParams.set('api_key', process.env.OPENALEX_API_KEY);

  const openAlexResponse = await fetch(openAlexUrl, { next: { revalidate: 86400 } });
  if (!openAlexResponse.ok) return NextResponse.json({ error: 'Research provider unavailable.' }, { status: 502 });

  const works = await openAlexResponse.json() as { results?: OpenAlexWork[] };
  const candidateInputs = new Map<string, {
    authorName: string;
    institution: OpenAlexInstitutionReference;
    keywords: string[];
  }>();

  for (const work of works.results ?? []) {
    for (const authorship of work.authorships ?? []) {
      for (const institution of authorship.institutions ?? []) {
        const id = institution.id ?? authorship.author?.id ?? work.id;
        if (!id || candidateInputs.has(id)) continue;

        candidateInputs.set(id, {
          authorName: authorship.author?.display_name ?? 'Researcher',
          institution,
          keywords: [query, work.display_name ?? ''],
        });
      }
    }
  }

  const candidates = new Map<string, RecommendationCandidate>();
  await Promise.all(Array.from(candidateInputs.entries()).map(async ([id, input]) => {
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
      institution: details?.display_name ?? input.institution.display_name ?? 'Institution',
      latitude,
      longitude,
      sourceUrl: id.startsWith('https://openalex.org/') ? id : 'https://openalex.org',
      keywords: input.keywords,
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
    .update({ location_geohash: storedGeohash, location_label: userLocation.label ?? body.place?.trim() ?? 'Current location' })
    .eq('id', user.id);

  if (updateError) return NextResponse.json({ error: 'Unable to save location preference.' }, { status: 500 });

  return NextResponse.json({
    location: { geohash: storedGeohash, label: userLocation.label ?? body.place?.trim() ?? 'Current location' },
    radiusKm,
    candidateCount: candidates.size,
    recommendations,
  });
}
