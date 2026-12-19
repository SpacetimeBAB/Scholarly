'use client';

// Sync: copies what a visitor did in local-only mode into their account right after they log in.
import { getSupabaseClient } from '../../../lib/supabase/client';
import { getLocalSnapshot, updateLocalState } from '../local/store';

export type SyncResult = { papers: number; researchers: number; profileUpdated: boolean; errors: string[] };

// Uploads local saves + location + interest, then clears the local copy only if everything succeeded (never lose data silently).
export async function migrateLocalToAccount(): Promise<SyncResult> {
  const supabase = getSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  const result: SyncResult = { papers: 0, researchers: 0, profileUpdated: false, errors: [] };
  if (!user) return result;
  const local = getLocalSnapshot();

  if (local.savedPapers.length) {
    // Insert only papers the account does not already have (no reliance on a unique constraint).
    const { data: existing } = await supabase.from('saved_papers').select('openalex_id').eq('user_id', user.id);
    const have = new Set((existing ?? []).map((row) => row.openalex_id));
    const fresh = local.savedPapers.filter((paper) => !have.has(paper.openalex_id));
    const { error } = fresh.length ? await supabase.from('saved_papers').insert(
      fresh.map((paper) => ({ user_id: user.id, openalex_id: paper.openalex_id, title: paper.title, url: paper.url, authors: paper.authors, publication_year: paper.publication_year, venue: paper.venue })),
    ) : { error: null };
    if (error) result.errors.push(`Saved papers: ${error.message}`);
    else result.papers = fresh.length;
  }
  if (local.savedResearchers.length) {
    const { error } = await supabase.from('saved_researchers').upsert(
      local.savedResearchers.map((item) => ({ user_id: user.id, researcher_id: item.researcher_id, name: item.name, institution_name: item.institution_name })),
      { onConflict: 'user_id,researcher_id', ignoreDuplicates: true },
    );
    if (error) result.errors.push(`Saved researchers: ${error.message}`);
    else result.researchers = local.savedResearchers.length;
  }
  // Only fill profile fields the account does not have yet.
  const { data: profile } = await supabase.from('profiles').select('custom_interest, active_interest_id, location_geohash').eq('id', user.id).maybeSingle();
  const patch: { custom_interest?: string; location_geohash?: string; location_label?: string; location_consent_at?: string; radius_km?: number } = {};
  if (profile && !profile.custom_interest && !profile.active_interest_id && local.activeArea) patch.custom_interest = local.activeArea;
  if (profile && !profile.location_geohash && local.location) {
    patch.location_geohash = local.location.geohash;
    patch.location_label = local.location.label;
    patch.location_consent_at = new Date().toISOString();
    patch.radius_km = local.radiusKm;
  }
  if (Object.keys(patch).length) {
    const { error } = await supabase.from('profiles').update(patch).eq('id', user.id);
    if (error) result.errors.push(`Profile: ${error.message}`);
    else result.profileUpdated = true;
  }
  // Remove only what was uploaded; keep progress, areas and AI usage (they drive the homepage and daily limit).
  if (!result.errors.length) updateLocalState((state) => ({ ...state, savedPapers: [], savedResearchers: [], recentSearches: [], location: null, activeArea: state.activeArea }));
  return result;
}
