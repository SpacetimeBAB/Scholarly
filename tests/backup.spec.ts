import { generateKeyPairSync } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';
import { GET } from '../src/app/api/cron/backup/route';
import { BACKUP_TABLES, lockSnapshot, takeSnapshot } from '../src/lib/backup/snapshot';

const keys = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'der' },
  privateKeyEncoding: { type: 'pkcs8', format: 'der' },
});

function fakeAdmin(failOn?: string) {
  const user = { id: 'u1', email: 'student@example.com', encrypted_password: 'hash', user_metadata: { age: true }, app_metadata: {} };
  return {
    auth: { admin: { listUsers: async () => ({ data: { users: [user] }, error: null }) } },
    from: (table: string) => {
      const query = {
        select: () => query,
        order: () => query,
        range: async (from: number) => table === failOn
          ? { data: null, error: { message: 'no' } }
          // 1,001 recent searches, to cross a page
          : { data: table === 'recent_searches' ? Array.from({ length: from ? 1 : 1000 }, (_, i) => ({ id: from + i })) : [], error: null },
      };
      return query;
    },
  } as unknown as SupabaseClient;
}

test('a locked backup opens with the private key, holds every table and no password', async () => {
  const { openBackup } = await import('../scripts/restore-backup.mjs');
  const locked = lockSnapshot(await takeSnapshot(fakeAdmin()), keys.publicKey.toString('base64'));
  expect(locked).not.toContain('student@example.com');
  const opened = openBackup(locked, keys.privateKey.toString('base64'));
  expect(opened.users[0].email).toBe('student@example.com');
  expect(JSON.stringify(opened)).not.toContain('hash');
  expect(Object.keys(opened.tables)).toEqual(BACKUP_TABLES.map(([name]) => name));
  expect(opened.tables.recent_searches).toHaveLength(1001);
});

test('one unreadable table fails the whole backup', async () => {
  await expect(takeSnapshot(fakeAdmin('saved_papers'))).rejects.toThrow('saved_papers');
});

test('restoring creates accounts with the same id and never overwrites rows', async () => {
  const { restore } = await import('../scripts/restore-backup.mjs');
  const calls: unknown[] = [];
  const admin = {
    auth: { admin: { createUser: async (user: unknown) => { calls.push(user); return { error: null }; } } },
    from: (table: string) => ({ upsert: async (rows: unknown, options: unknown) => { calls.push([table, rows, options]); return { error: null }; } }),
  };
  await restore(admin, { users: [{ id: 'u1', email: 'a@example.com', email_confirmed_at: 'x' }], tables: { recent_searches: [{ id: 7, query: 'q' }] } });
  expect(calls[0]).toMatchObject({ id: 'u1', email_confirm: true });
  expect(calls[1]).toMatchObject(['recent_searches', [{ query: 'q', id: undefined }], { ignoreDuplicates: true }]);
});

test('only the scheduler can start a backup', async () => {
  const before = process.env.CRON_SECRET;
  delete process.env.CRON_SECRET;
  expect((await GET(new Request('http://x/api/cron/backup', { headers: { authorization: 'Bearer undefined' } }))).status).toBe(401);
  process.env.CRON_SECRET = 'right';
  expect((await GET(new Request('http://x/api/cron/backup', { headers: { authorization: 'Bearer wrong' } }))).status).toBe(401);
  if (before) process.env.CRON_SECRET = before;
  else delete process.env.CRON_SECRET;
});
