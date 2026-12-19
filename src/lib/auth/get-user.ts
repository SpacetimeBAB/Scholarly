import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Resolves the signed-in user id. Prefers the fast local claims check and
 * falls back to a network `getUser()` call when claims are unavailable.
 */
export async function getAuthUser(supabase: SupabaseClient): Promise<{ id: string } | null> {
  try {
    const { data } = await supabase.auth.getClaims();
    if (data?.claims?.sub) return { id: data.claims.sub };
  } catch {
    // Fall through to the network check.
  }
  const { data } = await supabase.auth.getUser();
  return data.user ? { id: data.user.id } : null;
}
