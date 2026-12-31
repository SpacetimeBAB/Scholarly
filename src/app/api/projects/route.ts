import { NextRequest, NextResponse } from 'next/server';
import { isAllowedOrigin, requireApiAccess } from '../../../lib/api/guard';
import { isInUs } from '../../../lib/places';
import { searchWords } from '../../../lib/projects/map';
import { findNearbyProjects } from '../../../lib/projects/nearby';
import { findNearbyPreprints } from '../../../lib/projects/preprints';
import { ENOUGH } from '../../../lib/projects/steps';
import { readLocationSearch, resolveRequestLocation } from '../../../lib/recommendations/request-location';
import { saveLocation } from '../../../lib/recommendations/save-location';
import { fail } from '../../../lib/api/errors';

export const maxDuration = 30;

// Fetches nearby research: location + research area -> active grants close by
export async function POST(request: NextRequest) {
  const auth = await requireApiAccess('projects');
  if (auth.response) return auth.response;
  const { supabase, user } = auth;
  if (!isAllowedOrigin(request)) return fail('Origin not allowed.', 403);
  const read = await readLocationSearch<{ persist?: boolean; topic?: string }>(request);
  if ('response' in read) return read.response;
  const { body } = read;
  // Quotes are removed because the area is searched as one quoted phrase; "|" would mean "or" to OpenAlex.
  const area = typeof body.topic === 'string' ? body.topic.replace(/["\\|]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase() : '';
  if (area.length < 2 || area.length > 100) return fail('Topic must be between 2 and 100 characters.', 400);
  const located = await resolveRequestLocation(body);
  if ('response' in located) return located.response;
  const { location } = located;
  const place = { geohash: location.geohash, label: location.label };

  // Saves a newly picked coarse place for a signed-in student (only when asked to).
  if (body.persist === true && user) {
    const notSaved = await saveLocation(supabase, user.id, place);
    if (notSaved) return notSaved;
  }

  // Both grant databases are US only; elsewhere the Dashboard lists nearby researchers instead.
  if (!isInUs(location.latitude, location.longitude)) return NextResponse.json({ location: place, outsideUs: true });
  let found;
  try {
    found = await findNearbyProjects(searchWords(area), location);
  } catch {
    return fail('Grant data is temporarily unavailable. Try again in a minute.', 502);
  }
  // With few grants nearby, a couple of new preprints fill the gap.
  if (found.projects.length >= ENOUGH) return NextResponse.json({ location: place, ...found, preprints: [] });
  const preprints = await findNearbyPreprints(searchWords(area), location).catch(() => null);
  return NextResponse.json({ location: place, ...found, preprints: preprints ?? [], ...(preprints ? {} : { preprintsFailed: true }) });
}
