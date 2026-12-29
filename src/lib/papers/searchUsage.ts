// The daily paper-search limits, counted in the database so a restart doesn't reset them (migration 202612290001).
import { createHmac } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { checkRateLimit, refundRateLimit } from '../rate-limit';

/** Searches one person may run per day (new, not cached ones). Signed-in students are limited by account only; signed-out visitors share one allowance per network. */
export const DAILY_SEARCHES = { account: 30, anonymous: 30 };
/** All signed-out visitors together, about a third of the site's searches, so bots can't use up signed-in students' searches. */
export const ANONYMOUS_DAILY_SEARCHES = 130;
/** Everyone together. OpenAlex's free key gives $1 a day for ALL calls (a search costs $0.001, a filtered list $0.0001, one record and autocomplete are free),
 * so this takes about $0.40 and leaves the rest for researcher, paper, recommendation and preprint calls. */
export const EVERYONE_DAILY_SEARCHES = 400;

export type SearchTurn = { result: 'ok' | 'user' | 'ip' | 'anonymous' | 'everyone'; user: string | null; ip: string; stored: boolean /* counted in the database, so a refund goes there too */ };

function database() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
}

// A network's address as one code: IPv6 addresses are cut to their /64, since one home or school gets a whole range of them
export function networkOf(ip: string): string {
  if (!ip.includes(':')) return ip;
  const [head, tail = ''] = ip.split('::');
  const first = head.split(':').filter(Boolean);
  const groups = tail ? [...first, ...Array(Math.max(0, 8 - first.length - tail.split(':').length)).fill('0'), ...tail.split(':')] : [...first, ...Array(Math.max(0, 8 - first.length)).fill('0')];
  return groups.slice(0, 4).map((g) => g.toLowerCase().replace(/^0+(?=.)/, '')).join(':');
}

// A scrambled code for an account or network, new each day, so nothing stored can be traced back to either.
export function scramble(kind: 'u' | 'ip', value: string, secret: string, now = new Date()): string {
  return `${kind}:${createHmac('sha256', secret).update(`${now.toISOString().slice(0, 10)}|${kind}|${value}`).digest('hex').slice(0, 24)}`;
}

// Takes one search. If the database can't be reached, this server's own memory counts instead (and says so in the log),
// so a hiccup lowers the protection a little rather than switching search off.
export async function takeSearch(userId: string | null, ip: string): Promise<SearchTurn> {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY ?? 'local';
  const turn = { user: userId ? scramble('u', userId, secret) : null, ip: scramble('ip', networkOf(ip), secret), stored: false };
  const db = database();
  if (db) {
    const { data, error } = await db.rpc('take_search', {
      p_user: turn.user, p_user_limit: DAILY_SEARCHES.account,
      p_ip: turn.ip, p_ip_limit: DAILY_SEARCHES.anonymous, p_anon_limit: ANONYMOUS_DAILY_SEARCHES,
      p_total_limit: EVERYONE_DAILY_SEARCHES,
    });
    if (data === 'ok' || data === 'user' || data === 'ip' || data === 'anonymous' || data === 'everyone') return { ...turn, result: data, stored: true };
    console.warn(`Search limits fell back to server memory: ${error?.message ?? 'unexpected answer'}`);
  } else {
    console.warn('Search limits are in server memory: SUPABASE_SERVICE_ROLE_KEY is not set.');
  }
  const day = 86_400_000;
  if (turn.user && !checkRateLimit(`search:${turn.user}`, DAILY_SEARCHES.account, day)) return { ...turn, result: 'user' };
  if (!turn.user && !checkRateLimit(`search:${turn.ip}`, DAILY_SEARCHES.anonymous, day)) return { ...turn, result: 'ip' };
  if (!turn.user && !checkRateLimit('search:anonymous', ANONYMOUS_DAILY_SEARCHES, day)) return { ...turn, result: 'anonymous' };
  if (!checkRateLimit('search:everyone', EVERYONE_DAILY_SEARCHES, day)) return { ...turn, result: 'everyone' };
  return { ...turn, result: 'ok' };
}

// Gives the search back, for a try that gave the student nothing.
export async function returnSearch(turn: SearchTurn) {
  const db = turn.stored ? database() : null; // only if the database counted it
  const { error } = db ? await db.rpc('return_search', { p_user: turn.user, p_ip: turn.ip }) : { error: null };
  if (error) console.warn(`A search could not be given back: ${error.message}`);
  for (const key of [turn.user ?? turn.ip, ...(turn.user ? [] : ['anonymous']), 'everyone']) if (!turn.stored) refundRateLimit(`search:${key}`); // the memory copy, if it was the one used
}

// What the student is told when a limit is used up.
export function limitMessage(result: 'user' | 'ip' | 'anonymous' | 'everyone'): string {
  if (result === 'everyone') return "Scholarly's free paper searches for today are all used up, by everyone together. They reset at midnight UTC. You can still browse researchers and open papers.";
  if (result === 'anonymous') return "Searches without an account are used up for today, across all visitors. Log in to get your own searches. They reset at midnight UTC.";
  if (result === 'ip') return "Searches without an account are used up for today on this network (a school or library shares them). Log in to get your own searches. They reset at midnight UTC.";
  return "You've reached today's search limit. It resets at midnight UTC.";
}
