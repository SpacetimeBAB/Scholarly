// Picks or changes the student's @name for their share link.
import { NextResponse } from 'next/server';
import { HANDLE_PROBLEMS, isHandle } from '../../../../features/profile/handle';
import { isAllowedOrigin, requireCheckedUser } from '../../../../lib/api/guard';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  if (!isAllowedOrigin(request)) return fail('Forbidden', 403);
  // A low limit, so nobody can try names over and over to see which are taken.
  const { supabase, user, response } = await requireCheckedUser('profile-handle', 10);
  if (!user || response) return response;

  let handle: unknown;
  try { handle = ((await request.json()) as { handle?: unknown } | null)?.handle; } catch { return fail('Invalid request.', 400); }
  if (!isHandle(handle)) return fail(HANDLE_PROBLEMS.invalid, 400);

  const { data, error } = await supabase.rpc('claim_profile_handle', { p_handle: handle });
  if (error) return fail('Something went wrong. Try again.', 500);
  if (data !== 'ok') return fail(HANDLE_PROBLEMS[String(data)] ?? 'Something went wrong. Try again.', 409);
  return NextResponse.json({ handle });
}
