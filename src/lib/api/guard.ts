import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { signUpDone } from '../../features/account/age';
import { createSupabaseServerClient } from '../../../lib/supabase/server-client';
import { getAuthUser } from '../auth/get-user';
import { checkRateLimit } from '../rate-limit';

export async function requireApiUser(key: string, limit = 24) {
  const supabase = await createSupabaseServerClient();
  const user = await getAuthUser(supabase);
  if (!user) return { supabase, user: null, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (!checkRateLimit(`api:${key}:${user.id}`, limit)) {
    return { supabase, user, response: NextResponse.json({ error: 'Too many requests.' }, { status: 429 }) };
  }
  return { supabase, user, response: null };
}

// Sharing and AI need an account that has passed the age and Terms steps.
export async function requireCheckedUser(key: string, limit = 24) {
  const auth = await requireApiUser(key, limit);
  if (auth.response) return auth;
  // Read from the account itself, so an answer given a moment ago counts
  const { data } = await auth.supabase.auth.getUser();
  if (!signUpDone(data.user)) return { ...auth, response: NextResponse.json({ error: 'Finish signing up first.' }, { status: 403 }) };
  return auth;
}

// Read-only research endpoints that also work in local-only mode (logged out). Anonymous callers get a stricter per-IP limit.
export async function requireApiAccess(key: string, limit = 24, anonymousLimit = 12) {
  const supabase = await createSupabaseServerClient();
  const user = await getAuthUser(supabase);
  // Who the limit counts against: the account, or the IP when signed out.
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const caller = user ? user.id : `anon:${ip}`;
  if (!checkRateLimit(`api:${key}:${caller}`, user ? limit : anonymousLimit)) {
    return { supabase, user, caller, ip, response: NextResponse.json({ error: 'Too many requests.' }, { status: 429 }) };
  }
  return { supabase, user, caller, ip, response: null };
}

export function isValidGeohash(value: unknown): value is string {
  return typeof value === 'string' && /^[0123456789bcdefghjkmnpqrstuvwxyz]{5}$/i.test(value);
}

export function isValidPage(value: string | null): value is string {
  return value === null || /^[1-9]\d*$/.test(value);
}

export function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  return !origin || origin === new URL(request.url).origin;
}
