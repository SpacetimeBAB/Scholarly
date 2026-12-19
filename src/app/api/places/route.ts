import { NextRequest, NextResponse } from 'next/server';
import { requireApiAccess } from '../../../lib/api/guard';
import { PLACE_SEARCH_CONFIG, searchPlaces, searchPlacesNearZip } from '../../../lib/places';
import { isZipCode } from '../../../lib/recommendations/location';

export async function GET(request: NextRequest) {
  const auth = await requireApiAccess('places');
  if (auth.response) return auth.response;

  const query = request.nextUrl.searchParams.get('q')?.trim() ?? '';
  if (query.length < PLACE_SEARCH_CONFIG.minQueryLength || query.length > PLACE_SEARCH_CONFIG.maxQueryLength) {
    return NextResponse.json({ error: 'Place search must be 2 to 60 characters.' }, { status: 400 });
  }
  const results = isZipCode(query) ? await searchPlacesNearZip(query) : await searchPlaces(query);
  return NextResponse.json({ results });
}
