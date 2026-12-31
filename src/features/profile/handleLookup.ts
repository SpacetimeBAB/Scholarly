// Looks up the paper behind an @name link, and limits how fast one visitor can try names (server only).
import { createClient } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '../../../lib/supabase/server-client';
import { checkRateLimit } from '../../lib/rate-limit';

// Counts one try against the visitor. Far more than a professor needs, far too few to go through names quickly.
export function allowNameTry(ip: string) {
  return checkRateLimit(`name:minute:${ip}`, 30, 60_000) && checkRateLimit(`name:hour:${ip}`, 200, 3_600_000);
}

// Fetches the shared paper with the service key, the only key allowed to once migration 202612240003 is applied,
// so nobody can skip the limit by asking Supabase directly. Without the key it asks the ordinary way.
export async function fetchPaperByName(handle: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabase = url && key ? createClient(url, key, { auth: { persistSession: false } }) : await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('get_shared_profile_by_handle', { p_handle: handle });
  if (error) console.warn(`Paper by name could not be read: ${error.message}`);
  return { data: error ? null : (data as unknown), failed: Boolean(error) };
}
