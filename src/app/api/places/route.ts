import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '../../../../lib/supabase/server-client';
import { checkRateLimit } from '../../../lib/rate-limit';
import { PLACE_SEARCH_CONFIG, searchPlaces, searchPlacesNearZip } from '../../../lib/places';
import { isZipCode } from '../../../lib/recommendations/location';

export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!checkRateLimit(`places:${user.id}`)) return NextResponse.json({ error: 'Too many place searches.' }, { status: 429 });

  const query = request.nextUrl.searchParams.get('q')?.trim() ?? '';
  if (query.length < PLACE_SEARCH_CONFIG.minQueryLength || query.length > PLACE_SEARCH_CONFIG.maxQueryLength) {
    return NextResponse.json({ error: 'Place search must be 2 to 60 characters.' }, { status: 400 });
  }
  const results = isZipCode(query) ? await searchPlacesNearZip(query) : await searchPlaces(query);
  return NextResponse.json({ results });
}
