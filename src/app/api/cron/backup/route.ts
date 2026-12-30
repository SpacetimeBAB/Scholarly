// The nightly backup. Vercel calls this on a schedule (vercel.json), only on the live site.
// It has no signed-in student, so instead of requireApiUser it checks the secret Vercel sends with scheduled calls.
import { timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { del, list, put } from '@vercel/blob';
import { NextResponse } from 'next/server';
import { sendErrorAlert } from '../../../../lib/alerts/errorAlert';
import { lockSnapshot, takeSnapshot } from '../../../../lib/backup/snapshot';

export const maxDuration = 60;

const KEEP_DAYS = 7; // the Privacy Policy promises this
const FOLDER = 'backups/';

function fromScheduler(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const sent = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  return sent.length === expected.length && timingSafeEqual(sent, expected);
}

export async function GET(request: Request) {
  if (!fromScheduler(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const publicKey = process.env.BACKUP_PUBLIC_KEY;
    if (!url || !key || !publicKey) throw new Error('SUPABASE_SERVICE_ROLE_KEY or BACKUP_PUBLIC_KEY is not set');

    const now = new Date();
    const snapshot = await takeSnapshot(createClient(url, key, { auth: { persistSession: false } }), now);
    await put(`${FOLDER}${now.toISOString().slice(0, 10)}.json`, lockSnapshot(snapshot, publicKey), { access: 'private', addRandomSuffix: true });

    // Old copies go only after today's is safely stored
    const cutoff = now.getTime() - KEEP_DAYS * 86_400_000;
    const old: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix: FOLDER, cursor });
      old.push(...page.blobs.filter((blob) => blob.uploadedAt.getTime() < cutoff).map((blob) => blob.url));
      cursor = page.cursor;
    } while (cursor);
    if (old.length) await del(old);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(`Backup failed: ${error instanceof Error ? error.message : 'unknown'}`);
    await sendErrorAlert('/api/cron/backup', 'BackupFailed', 'backup');
    return NextResponse.json({ error: 'Backup failed' }, { status: 500 });
  }
}
