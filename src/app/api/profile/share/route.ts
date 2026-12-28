// The student's share link: create or update it (POST), look it up (GET), turn it off (DELETE).
// Only POST needs a finished sign-up, so anyone can still see and turn off their link.
import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { HANDLE_CHANGE_DAYS } from '../../../../features/profile/handle';
import { cleanShared, MAX_SHARED_BYTES } from '../../../../features/profile/shared';
import { isAllowedOrigin, requireApiUser, requireCheckedUser } from '../../../../lib/api/guard';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
// 42P01 / PGRST205 mean the table isn't there yet: the migration still has to be run.
const dbFail = (code: string | undefined) =>
  code === '42P01' || code === 'PGRST205' ? fail('Share links aren’t switched on yet.', 503) : fail('Something went wrong. Try again.', 500);

export async function GET() {
  const { supabase, user, response } = await requireApiUser('profile-share', 30);
  if (!user || response) return response;
  const { data, error } = await supabase.from('student_profiles').select('share_token').eq('user_id', user.id).maybeSingle();
  if (error) return dbFail(error.code);
  // The student's @name. Left out if names aren't switched on yet, so token links keep working.
  const named = await supabase.from('profile_handles').select('display, claimed_at').eq('user_id', user.id).eq('is_current', true).maybeSingle();
  if (named.error && named.error.code !== '42P01' && named.error.code !== 'PGRST205') return dbFail(named.error.code);
  const name = named.data && {
    handle: named.data.display,
    changeableAt: new Date(Date.parse(named.data.claimed_at) + HANDLE_CHANGE_DAYS * 86_400_000).toISOString(),
  };
  return NextResponse.json({ token: data?.share_token ?? null, ...(!named.error && { name }) });
}

export async function POST(request: Request) {
  if (!isAllowedOrigin(request)) return fail('Forbidden', 403);
  const { supabase, user, response } = await requireCheckedUser('profile-share', 30);
  if (!user || response) return response;

  const raw = await request.text();
  if (raw.length > MAX_SHARED_BYTES) return fail('Your pictures are too large to share. Remove one and try again.', 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return fail('Invalid request.', 400); }
  const paper = cleanShared(body);
  if ('problem' in paper) return fail(paper.problem, 400);

  // Updates an existing link without ever writing its token, so a link that was turned off can't come back.
  const row = { content: paper, updated_at: new Date().toISOString() };
  const update = () => supabase.from('student_profiles').update(row).eq('user_id', user.id).select('share_token').maybeSingle();
  const updated = await update();
  if (updated.error) return dbFail(updated.error.code);
  if (updated.data) return NextResponse.json({ token: updated.data.share_token });
  // Publishing only refreshes a link; only "Create link" may make one.
  if ((body as { updateOnly?: unknown } | null)?.updateOnly === true) return NextResponse.json({ token: null });

  const token = randomBytes(16).toString('hex');
  const { error } = await supabase.from('student_profiles').insert({ user_id: user.id, share_token: token, ...row });
  if (!error) return NextResponse.json({ token });
  if (error.code !== '23505') return dbFail(error.code);
  // Another tab created the link first: keep that one.
  const second = await update();
  if (second.error || !second.data) return dbFail(second.error?.code);
  return NextResponse.json({ token: second.data.share_token });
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
