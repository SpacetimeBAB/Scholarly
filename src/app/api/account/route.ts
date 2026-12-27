// Deletes the signed-in student's account and everything saved to it.
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { isAllowedOrigin, requireApiUser } from '../../../lib/api/guard';

// Every table holding a student's rows, and the column that names the student. A new table of that kind belongs here.
// Used names stay in profile_handles without an owner, so an old @name link never shows someone else.
const OWNED = [
  ['student_profiles', 'user_id'], // the shared copy of their paper (turns their share link off)
  ['student_saves', 'user_id'],
  ['progress_events', 'user_id'],
  ['saved_papers', 'user_id'],
  ['saved_researchers', 'user_id'],
  ['recent_searches', 'user_id'],
  ['user_interests', 'user_id'],
  ['profiles', 'id'],
] as const;

const failed = (status: number) => NextResponse.json({ error: 'Your account couldn’t be deleted.' }, { status });

export async function DELETE(request: Request) {
  if (!isAllowedOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { user, response } = await requireApiUser('account', 5);
  if (!user || response) return response;

  // Only the service key can remove a sign-in. It never leaves the server.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error('Account not deleted: SUPABASE_SERVICE_ROLE_KEY is not set.');
    return failed(503);
  }
  const admin = createClient(url, key, { auth: { persistSession: false } });

  // Rows first: some older tables may not remove themselves along with the sign-in.
  for (const [table, column] of OWNED) {
    const { error } = await admin.from(table).delete().eq(column, user.id);
    if (error) {
      console.error(`Account not deleted: ${table}: ${error.message}`);
      return failed(500);
    }
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error(`Account not deleted: ${error.message}`);
    return failed(500);
  }
  return NextResponse.json({ ok: true });
}
