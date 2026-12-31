// Checks that a scheduled call really comes from Vercel: it sends the secret only we and Vercel know.
import { timingSafeEqual } from 'node:crypto';

export function fromScheduler(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const sent = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  return sent.length === expected.length && timingSafeEqual(sent, expected);
}
