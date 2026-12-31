// Turns reminders off from the link in an email, without signing in: the link's secret token says whose they are.
// A POST only, because mail scanners open links. Mail apps' own unsubscribe button posts here too.
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { requireApiAccess } from '../../../../lib/api/guard';

const TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const auth = await requireApiAccess('reminders-stop', 10, 10);
  if (auth.response) return auth.response;
  const token = new URL(request.url).searchParams.get('token') ?? '';
  if (!TOKEN.test(token)) return NextResponse.json({ error: 'That link isn’t complete.' }, { status: 400 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: 'Reminders couldn’t be turned off.' }, { status: 503 });
  const { data, error } = await createClient(url, key, { auth: { persistSession: false } }).from('email_reminders').update({ is_on: false }).eq('stop_token', token).select('user_id');
  if (error) {
    console.error(`Reminders not stopped: ${error.message}`);
    return NextResponse.json({ error: 'Reminders couldn’t be turned off.' }, { status: 500 });
  }
  // No account has this link, so nothing was changed: the page must not claim reminders are off
  if (!data.length) return NextResponse.json({ error: 'That link didn’t match any reminders.' }, { status: 404 });
  return NextResponse.json({ ok: true }); // the same answer if they were already off
}
