'use client';

// Library: one place for saving papers/researchers and recent searches.
// Logged in -> Supabase rows (RLS protects them). Logged out -> browser localStorage (local-only mode).
import { getSupabaseClient } from '../../../lib/supabase/client';
import { updateLocalState } from '../local/store';

export type SavedPaperInput = { openalex_id: string; title: string; url: string; authors: string | null; publication_year: number | null; venue: string | null; links?: Record<string, string> };
export type SavedPaperRow = SavedPaperInput & { id: string };
export const SAVE_LIMIT_MESSAGE = 'You can save up to 200 items. Remove one before saving another.';
const LOCAL_SAVE_LIMIT = 200;

// Returns the signed-in user id, or null in local-only mode.
export async function currentUserId(): Promise<string | null> {
  const { data: { user } } = await getSupabaseClient().auth.getUser();
  return user?.id ?? null;
}

// Saves a paper (account or local). Returns the stored row or an error message.
export async function savePaper(input: SavedPaperInput): Promise<{ row?: SavedPaperRow; error?: string }> {
  const userId = await currentUserId();
  if (!userId) {
    let tooMany = false;
    updateLocalState((state) => {
      if (state.savedPapers.some((paper) => paper.openalex_id === input.openalex_id)) return state;
      if (state.savedPapers.length + state.savedResearchers.length >= LOCAL_SAVE_LIMIT) { tooMany = true; return state; }
      return { ...state, savedPapers: [{ ...input, savedAt: new Date().toISOString() }, ...state.savedPapers] };
    });
    return tooMany ? { error: SAVE_LIMIT_MESSAGE } : { row: { ...input, id: input.openalex_id } };
  }
  const { data, error } = await getSupabaseClient().from('saved_papers')
    .insert({ user_id: userId, ...input })
    .select('id, openalex_id, title, url, authors, publication_year, venue, links').single();
  if (error || !data) return { error: error?.code === 'SC200' ? SAVE_LIMIT_MESSAGE : 'Unable to save this paper.' };
  return { row: data as SavedPaperRow };
}

// Removes a saved paper by its row id (local mode: the OpenAlex id).
export async function unsavePaper(id: string): Promise<{ error?: string }> {
  const userId = await currentUserId();
  if (!userId) {
    updateLocalState((state) => ({ ...state, savedPapers: state.savedPapers.filter((paper) => paper.openalex_id !== id) }));
    return {};
  }
  const { error } = await getSupabaseClient().from('saved_papers').delete().eq('id', id);
  return error ? { error: 'Unable to remove this paper.' } : {};
}

export async function saveResearcher(input: { researcher_id: string; name: string; institution_name: string }): Promise<{ error?: string }> {
  const userId = await currentUserId();
  if (!userId) {
    let tooMany = false;
    updateLocalState((state) => {
      if (state.savedResearchers.some((item) => item.researcher_id === input.researcher_id)) return state;
      if (state.savedPapers.length + state.savedResearchers.length >= LOCAL_SAVE_LIMIT) { tooMany = true; return state; }
      return { ...state, savedResearchers: [{ ...input, savedAt: new Date().toISOString() }, ...state.savedResearchers] };
    });
    return tooMany ? { error: SAVE_LIMIT_MESSAGE } : {};
  }
  const { error } = await getSupabaseClient().from('saved_researchers').insert({ user_id: userId, ...input });
  return error ? { error: error.code === 'SC200' ? SAVE_LIMIT_MESSAGE : 'Unable to update this saved researcher.' } : {};
}

export async function unsaveResearcher(researcherId: string): Promise<{ error?: string }> {
  const userId = await currentUserId();
  if (!userId) {
    updateLocalState((state) => ({ ...state, savedResearchers: state.savedResearchers.filter((item) => item.researcher_id !== researcherId) }));
    return {};
  }
  const { error } = await getSupabaseClient().from('saved_researchers').delete().eq('user_id', userId).eq('researcher_id', researcherId);
  return error ? { error: 'Unable to update this saved researcher.' } : {};
}

// Remembers a search (paper / topic / researcher) so it shows in the dashboard "trail".
export async function addRecentSearch(kind: 'paper' | 'topic' | 'researcher', query: string): Promise<{ error?: string }> {
  const text = query.slice(0, 100);
  const userId = await currentUserId();
  if (!userId) {
    updateLocalState((state) => {
      const rest = state.recentSearches.filter((search) => !(search.kind === kind && search.query === text));
      return { ...state, recentSearches: [{ id: Date.now(), query: text, kind }, ...rest].slice(0, 10), progress: { ...state.progress, search: state.progress.search + 1 } };
    });
    return {};
  }
  const { error } = await getSupabaseClient().from('recent_searches')
    .upsert({ user_id: userId, kind, query: text, created_at: new Date().toISOString() }, { onConflict: 'user_id,kind,query' });
  return error ? { error: 'Unable to save this search.' } : {};
}

export async function clearRecentSearches(): Promise<{ error?: string }> {
  const userId = await currentUserId();
  if (!userId) {
    updateLocalState((state) => ({ ...state, recentSearches: [] }));
    return {};
  }
  const { error } = await getSupabaseClient().from('recent_searches').delete().eq('user_id', userId);
  return error ? { error: 'Unable to clear searches.' } : {};
}
