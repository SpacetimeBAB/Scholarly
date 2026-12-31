// The daily follow-up reminders. Vercel calls this on a schedule (vercel.json), only on the live site.
// It has no signed-in student, so instead of requireApiUser it checks the secret Vercel sends with scheduled calls.
import { NextResponse } from 'next/server';
import { sendErrorAlert } from '../../../../lib/alerts/errorAlert';
import { fromScheduler } from '../../../../lib/api/cron';
import { sendReminders } from '../../../../lib/reminders/send';
import { adminClient } from '../../../../lib/api/admin';
import { fail } from '../../../../lib/api/errors';

export const maxDuration = 60;

export async function GET(request: Request) {
  if (!fromScheduler(request)) return fail('Unauthorized', 401);
  const db = adminClient();
  const key = process.env.RESEND_API_KEY;
  if (!db || !key) return NextResponse.json({ ok: true, sent: 0, off: true }); // not switched on here

  try {
    const result = await sendReminders(db, { key });
    if (result.failed) await sendErrorAlert('/api/cron/reminders', 'RemindersNotSent');
    else if (result.late) await sendErrorAlert('/api/cron/reminders', 'RemindersCutShort'); // too many for one run
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error(`Reminders failed: ${error instanceof Error ? error.message : 'unknown'}`);
    await sendErrorAlert('/api/cron/reminders', 'RemindersFailed');
    return fail('Reminders failed', 500);
  }
}
