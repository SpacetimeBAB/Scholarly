import { NextRequest, NextResponse } from 'next/server';
import { isAllowedOrigin, requireApiAccess } from '../../../lib/api/guard';
import { PLACE_SEARCH_CONFIG, searchPlaces, searchPlacesNearZip } from '../../../lib/places';
import { isZipCode } from '../../../lib/recommendations/location';

// Looks up a typed city or ZIP. It arrives in the request body, so a ZIP never appears in an address that gets logged.
export async function POST(request: NextRequest) {
  const auth = await requireApiAccess('places');
  if (auth.response) return auth.response;

  if (!isAllowedOrigin(request)) return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403 });
  const body = await request.json().catch(() => null) as { q?: unknown } | null;
  const query = typeof body?.q === 'string' ? body.q.trim() : '';
  if (query.length < PLACE_SEARCH_CONFIG.minQueryLength || query.length > PLACE_SEARCH_CONFIG.maxQueryLength) {
    return NextResponse.json({ error: 'Place search must be 2 to 60 characters.' }, { status: 400 });
  }
  const results = isZipCode(query) ? await searchPlacesNearZip(query) : await searchPlaces(query);
  return NextResponse.json({ results });
}
