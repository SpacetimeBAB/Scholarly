// The daily AI limits, counted in the database so a restart doesn't reset them (migration 202612280002).
import { createClient } from '@supabase/supabase-js';
import { AI_DAILY_LIMIT } from '../../storage/preferences';
import { EVERYONE_DAILY_LIMIT } from './safety';

function database() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
}

// 'closed' when the count can't be kept: the AI then stays off rather than run without limits
export async function takeAnswer(userId: string): Promise<'ok' | 'user' | 'everyone' | 'closed'> {
  const db = database();
  if (!db) {
    console.warn('AI is closed: SUPABASE_SERVICE_ROLE_KEY is not set.');
    return 'closed';
  }
  const { data, error } = await db.rpc('take_ai_answer', { p_user: userId, p_user_limit: AI_DAILY_LIMIT, p_total_limit: EVERYONE_DAILY_LIMIT });
  if (error) console.warn(`AI is closed: the daily count failed: ${error.message}`);
  return data === 'ok' || data === 'user' || data === 'everyone' ? data : 'closed';
}

// Gives the student their question back; the shared count too when nothing was spent
export async function returnAnswer(userId: string, unspent: boolean) {
  const { error } = await database()?.rpc('return_ai_answer', { p_user: userId, p_unspent: unspent }) ?? {};
  if (error) console.warn(`An AI answer could not be given back: ${error.message}`);
}
