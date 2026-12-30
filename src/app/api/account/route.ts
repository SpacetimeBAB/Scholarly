// Deletes the signed-in student's account and everything saved to it.
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { signedInRecently, signUpDone } from '../../../features/account/age';
import { sendErrorAlert } from '../../../lib/alerts/errorAlert';
import { isAllowedOrigin, requireApiUser } from '../../../lib/api/guard';

// Every table holding a student's rows, and the column that names the student. A new table of that kind belongs here.
// (ai_usage isn't listed: the database removes it with the sign-in, and listing it would break deletion before that migration.)
// Their @names are retired by the database as sign-in is removed (migration 202612280001).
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

// A student who can't delete their account is emailed to us as an alert
const failed = async (status: number) => {
  await sendErrorAlert('/api/account', 'AccountNotDeleted', 'account');
  return NextResponse.json({ error: 'Your account couldn’t be deleted.' }, { status });
};

export async function DELETE(request: Request) {
  if (!isAllowedOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { supabase, user, response } = await requireApiUser('account', 5);
  if (!user || response) return response;

  // Only the service key can remove a sign-in. It never leaves the server.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error('Account not deleted: SUPABASE_SERVICE_ROLE_KEY is not set.');
    return failed(503);
  }
  const admin = createClient(url, key, { auth: { persistSession: false } });

  // A finished account needs a fresh sign-in on this device. One that hasn't passed the age question yet
  // is being removed for being under 13, so it goes at once.
  const { data: found, error: unread } = await admin.auth.admin.getUserById(user.id);
  if (unread) {
    console.error(`Account not deleted: ${unread.message}`);
    return failed(500);
  }
  if (signUpDone(found.user) && !signedInRecently((await supabase.auth.getClaims()).data?.claims.amr)) {
    return NextResponse.json({ error: 'Sign in again to delete your account.', reauth: true }, { status: 403 });
  }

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
