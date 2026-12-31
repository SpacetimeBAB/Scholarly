// Saves (or, with null, removes) the coarse place on a student's profile. Gives back the error reply when it fails.
import { fail } from '../api/errors';
import type { createSupabaseServerClient } from '../../../lib/supabase/server-client';

type Database = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export async function saveLocation(supabase: Database, userId: string, place: { geohash: string; label: string } | null) {
  const { error } = await supabase
    .from('profiles')
    .update({ location_geohash: place?.geohash ?? null, location_label: place?.label ?? null, location_consent_at: place ? new Date().toISOString() : null })
    .eq('id', userId);
  return error ? fail(place ? 'Unable to save location preference.' : 'Unable to remove location.', 500) : null;
}
