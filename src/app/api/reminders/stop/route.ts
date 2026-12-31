// Turns reminders off from the link in an email, without signing in: the link's secret token says whose they are.
// A POST only, because mail scanners open links. Mail apps' own unsubscribe button posts here too.
import { NextResponse } from 'next/server';
import { requireApiAccess } from '../../../../lib/api/guard';
import { adminClient } from '../../../../lib/api/admin';
import { fail } from '../../../../lib/api/errors';

const TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const auth = await requireApiAccess('reminders-stop', 10, 10);
  if (auth.response) return auth.response;
  const token = new URL(request.url).searchParams.get('token') ?? '';
  if (!TOKEN.test(token)) return fail('That link isn’t complete.', 400);

  const db = adminClient();
  if (!db) return fail('Reminders couldn’t be turned off.', 503);
  const { data, error } = await db.from('email_reminders').update({ is_on: false }).eq('stop_token', token).select('user_id');
  if (error) {
    console.error(`Reminders not stopped: ${error.message}`);
    return fail('Reminders couldn’t be turned off.', 500);
  }
  // No account has this link, so nothing was changed: the page must not claim reminders are off
  if (!data.length) return fail('That link didn’t match any reminders.', 404);
  return NextResponse.json({ ok: true }); // the same answer if they were already off
}
