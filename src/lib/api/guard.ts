import { NextResponse } from 'next/server';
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
