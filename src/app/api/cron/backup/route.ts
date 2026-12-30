// The nightly backup. Vercel calls this on a schedule (vercel.json), only on the live site.
// It has no signed-in student, so instead of requireApiUser it checks the secret Vercel sends with scheduled calls.
import { timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { del, list, put } from '@vercel/blob';
import { NextResponse } from 'next/server';
import { sendErrorAlert } from '../../../../lib/alerts/errorAlert';
import { lockSnapshot, takeSnapshot } from '../../../../lib/backup/snapshot';

export const maxDuration = 60;

// The Privacy Policy promises a copy is gone within 7 days. Removing at 5.5 means a skipped or late night still keeps that.
const REMOVE_AFTER_DAYS = 5.5;
const SAVE_LIMIT_MS = 45_000; // gives up before Vercel stops the function at 60s, so a slow night still sends an alert
const FOLDER = 'backups/';

function fromScheduler(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const sent = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  return sent.length === expected.length && timingSafeEqual(sent, expected);
}

// Reads everything, locks it and stores tonight's copy
async function saveCopy(now: Date) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const publicKey = process.env.BACKUP_PUBLIC_KEY;
  if (!url || !key || !publicKey) throw new Error('SUPABASE_SERVICE_ROLE_KEY or BACKUP_PUBLIC_KEY is not set');
  const snapshot = await takeSnapshot(createClient(url, key, { auth: { persistSession: false } }), now);
  await put(`${FOLDER}${now.toISOString().slice(0, 10)}.json`, lockSnapshot(snapshot, publicKey), { access: 'private', addRandomSuffix: true });
}

// Removes copies that have reached their age limit
async function removeOldCopies(now: Date) {
  const cutoff = now.getTime() - REMOVE_AFTER_DAYS * 86_400_000;
  const old: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: FOLDER, cursor });
    old.push(...page.blobs.filter((blob) => blob.uploadedAt.getTime() < cutoff).map((blob) => blob.url));
    cursor = page.cursor;
  } while (cursor);
  if (old.length) await del(old);
}

function withLimit(work: Promise<void>) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Took too long')), SAVE_LIMIT_MS); });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

export async function GET(request: Request) {
  if (!fromScheduler(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const now = new Date();
  // Old copies are removed even when tonight's save fails: otherwise a deleted account could stay in them for good
  const results = [];
  for (const step of [() => withLimit(saveCopy(now)), () => removeOldCopies(now)]) {
    results.push(await step().then(() => true, (error: unknown) => {
      console.error(`Backup failed: ${error instanceof Error ? error.message : 'unknown'}`);
      return false;
    }));
  }
  if (results.every(Boolean)) return NextResponse.json({ ok: true });
  await sendErrorAlert('/api/cron/backup', 'BackupFailed', 'backup');
  return NextResponse.json({ error: 'Backup failed' }, { status: 500 });
}
