// The daily paper-search limits, counted in the database so a restart doesn't reset them (migration 202612290001).
import { createHmac } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { checkRateLimit, refundRateLimit } from '../rate-limit';

/** Searches one person may run per day (new, not cached ones). */
export const DAILY_SEARCHES = { account: 30, anonymous: 15 };
/** Per network, counting signed-in and signed-out searches together, so signing out gives nothing back. Higher than one student's, since a school shares one. */
export const NETWORK_DAILY_SEARCHES = 300;
/** Everyone together: OpenAlex's free plan allows roughly 1,000 a day, so this stays under it. */
export const EVERYONE_DAILY_SEARCHES = 900;

export type SearchTurn = { result: 'ok' | 'user' | 'ip' | 'everyone'; user: string | null; ip: string };

function database() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
}

// A scrambled code for an account or network, new each day, so nothing stored can be traced back to either.
export function scramble(kind: 'u' | 'ip', value: string, secret: string, now = new Date()): string {
  return `${kind}:${createHmac('sha256', secret).update(`${now.toISOString().slice(0, 10)}|${kind}|${value}`).digest('hex').slice(0, 24)}`;
}

// Takes one search. If the database can't be reached, this server's own memory counts instead (and says so in the log),
// so a hiccup lowers the protection a little rather than switching search off.
export async function takeSearch(userId: string | null, ip: string): Promise<SearchTurn> {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY ?? 'local';
  const turn = { user: userId ? scramble('u', userId, secret) : null, ip: scramble('ip', ip, secret) };
  const db = database();
  if (db) {
    const { data, error } = await db.rpc('take_search', {
      p_user: turn.user, p_user_limit: DAILY_SEARCHES.account,
      p_ip: turn.ip, p_ip_limit: userId ? NETWORK_DAILY_SEARCHES : DAILY_SEARCHES.anonymous,
      p_total_limit: EVERYONE_DAILY_SEARCHES,
    });
    if (data === 'ok' || data === 'user' || data === 'ip' || data === 'everyone') return { ...turn, result: data };
    console.warn(`Search limits fell back to server memory: ${error?.message ?? 'unexpected answer'}`);
  } else {
    console.warn('Search limits are in server memory: SUPABASE_SERVICE_ROLE_KEY is not set.');
  }
  const day = 86_400_000;
  if (turn.user && !checkRateLimit(`search:${turn.user}`, DAILY_SEARCHES.account, day)) return { ...turn, result: 'user' };
  if (!checkRateLimit(`search:${turn.ip}`, userId ? NETWORK_DAILY_SEARCHES : DAILY_SEARCHES.anonymous, day)) return { ...turn, result: 'ip' };
  if (!checkRateLimit('search:everyone', EVERYONE_DAILY_SEARCHES, day)) return { ...turn, result: 'everyone' };
  return { ...turn, result: 'ok' };
}

// Gives the search back, for a try that gave the student nothing.
export async function returnSearch(turn: SearchTurn) {
  const db = database();
  const { error } = db ? await db.rpc('return_search', { p_user: turn.user, p_ip: turn.ip }) : { error: null };
  if (error) console.warn(`A search could not be given back: ${error.message}`);
  for (const key of [turn.user, turn.ip, 'everyone']) if (key) refundRateLimit(`search:${key}`); // the memory copy, if it was the one used
}

// What the student is told when a limit is used up.
export function limitMessage(result: 'user' | 'ip' | 'everyone'): string {
  if (result === 'everyone') return "Scholarly's free paper searches for today are all used up, by everyone together. They reset at midnight UTC. You can still browse researchers and open papers.";
  return "You've reached today's search limit. It resets at midnight UTC.";
}
