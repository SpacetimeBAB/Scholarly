// Emails us when something breaks on the server, through Resend. Off unless RESEND_API_KEY is set.
// The email holds only the page's file route, the kind of error and the hour: never an address, account or message.
import { CONTACT } from '../../features/legal/facts';

const FROM = 'Scholarly alerts <alerts@mail.bescholarly.org>';

export async function sendErrorAlert(where: string, what: string, group: 'crash' | 'account' | 'backup' = 'crash', now = new Date()): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return;
  const site = process.env.VERCEL_ENV ?? 'local';
  const hour = now.toISOString().slice(0, 13);
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      // At most one email an hour per group: Resend sends nothing more for a key it has seen in the last day.
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': `alert-${site}-${group}-${hour}` },
      body: JSON.stringify({
        from: FROM,
        to: [CONTACT],
        subject: `Scholarly error (${site}): ${what} at ${where}`,
        text: `Where: ${where}\nError: ${what}\nHour: ${hour}:00 UTC\nSite: ${site}\n\nDetails are in Vercel's logs, which are kept for 1 hour. Other errors in this hour are not emailed.`,
      }),
      signal: AbortSignal.timeout(3000),
    });
    // 409 means this hour's email already went out
    if (!response.ok && response.status !== 409) console.warn(`Error alert not sent: Resend answered ${response.status}`);
  } catch (error) {
    console.warn(`Error alert not sent: ${error instanceof Error ? error.name : 'unknown'}`);
  }
}
