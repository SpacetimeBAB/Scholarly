// The student's share link: create or update it (POST), look it up (GET), turn it off (DELETE).
import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { cleanShared, MAX_SHARED_BYTES } from '../../../../features/profile/shared';
import { isAllowedOrigin, requireApiUser } from '../../../../lib/api/guard';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
// 42P01 / PGRST205 mean the table isn't there yet: the migration still has to be run.
const dbFail = (code: string | undefined) =>
  code === '42P01' || code === 'PGRST205' ? fail('Share links aren’t switched on yet.', 503) : fail('Something went wrong. Try again.', 500);

export async function GET() {
  const { supabase, user, response } = await requireApiUser('profile-share', 30);
  if (!user || response) return response;
  const { data, error } = await supabase.from('student_profiles').select('share_token').eq('user_id', user.id).maybeSingle();
  if (error) return dbFail(error.code);
  return NextResponse.json({ token: data?.share_token ?? null });
}

export async function POST(request: Request) {
  if (!isAllowedOrigin(request)) return fail('Forbidden', 403);
  const { supabase, user, response } = await requireApiUser('profile-share', 30);
  if (!user || response) return response;

  const raw = await request.text();
  if (raw.length > MAX_SHARED_BYTES) return fail('Your pictures are too large to share. Remove one and try again.', 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return fail('Invalid request.', 400); }
  const paper = cleanShared(body);
  if ('problem' in paper) return fail(paper.problem, 400);

  // The link stays the same when the paper is updated.
  const existing = await supabase.from('student_profiles').select('share_token').eq('user_id', user.id).maybeSingle();
  if (existing.error) return dbFail(existing.error.code);
  const token = existing.data?.share_token ?? randomBytes(16).toString('hex');
  const { error } = await supabase.from('student_profiles')
    .upsert({ user_id: user.id, share_token: token, content: paper, updated_at: new Date().toISOString() });
  if (error) return dbFail(error.code);
  return NextResponse.json({ token });
}

// Turning the link off deletes the shared copy from the server.
export async function DELETE(request: Request) {
  if (!isAllowedOrigin(request)) return fail('Forbidden', 403);
  const { supabase, user, response } = await requireApiUser('profile-share', 30);
  if (!user || response) return response;
  const { error } = await supabase.from('student_profiles').delete().eq('user_id', user.id);
  if (error) return dbFail(error.code);
  return NextResponse.json({ token: null });
}
