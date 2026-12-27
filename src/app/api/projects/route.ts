import { NextRequest, NextResponse } from 'next/server';
import { isAllowedOrigin, requireApiAccess } from '../../../lib/api/guard';
import { isInUs } from '../../../lib/places';
import { searchWords } from '../../../lib/projects/map';
import { findNearbyProjects } from '../../../lib/projects/nearby';
import { findNearbyPreprints } from '../../../lib/projects/preprints';
import { ENOUGH } from '../../../lib/projects/steps';
import { resolveRequestLocation, type LocationBody } from '../../../lib/recommendations/request-location';

export const maxDuration = 30;

// Fetches nearby research: location + research area -> active grants close by
export async function POST(request: NextRequest) {
  const auth = await requireApiAccess('projects');
  if (auth.response) return auth.response;
  const { supabase, user } = auth;
  if (!isAllowedOrigin(request)) return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403 });
  let body: (LocationBody & { consent?: boolean; persist?: boolean; topic?: string }) | null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Malformed JSON.' }, { status: 400 });
  }
  if (body?.consent !== true) return NextResponse.json({ error: 'Location consent is required.' }, { status: 400 });
  // Quotes are removed because the area is searched as one quoted phrase; "|" would mean "or" to OpenAlex.
  const area = typeof body.topic === 'string' ? body.topic.replace(/["\\|]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase() : '';
  if (area.length < 2 || area.length > 100) return NextResponse.json({ error: 'Topic must be between 2 and 100 characters.' }, { status: 400 });
  const located = await resolveRequestLocation(body);
  if ('response' in located) return located.response;
  const { location } = located;
  const place = { geohash: location.geohash, label: location.label };

  // Saves a newly picked coarse place for a signed-in student (only when asked to).
  if (body.persist === true && user) {
    const { error } = await supabase.from('profiles')
      .update({ location_geohash: place.geohash, location_label: place.label, location_consent_at: new Date().toISOString() })
      .eq('id', user.id);
    if (error) return NextResponse.json({ error: 'Unable to save location preference.' }, { status: 500 });
  }

  // Both grant databases are US only; elsewhere the Dashboard lists nearby researchers instead.
  if (!isInUs(location.latitude, location.longitude)) return NextResponse.json({ location: place, outsideUs: true });
  let found;
  try {
    found = await findNearbyProjects(searchWords(area), location);
  } catch {
    return NextResponse.json({ error: 'Grant data is temporarily unavailable. Try again in a minute.' }, { status: 502 });
  }
  // With few grants nearby, a couple of new preprints fill the gap.
  if (found.projects.length >= ENOUGH) return NextResponse.json({ location: place, ...found, preprints: [] });
  const preprints = await findNearbyPreprints(searchWords(area), location).catch(() => null);
  return NextResponse.json({ location: place, ...found, preprints: preprints ?? [], ...(preprints ? {} : { preprintsFailed: true }) });
}
