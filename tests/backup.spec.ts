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
    auth: { admin: { listUsers: async ({ page }: { page: number }) => ({ data: { users: page === 1 ? [user] : [] }, error: null }) } },
    from: (table: string) => {
      const query = {
        select: () => query,
        order: () => query,
        range: async (from: number) => table === failOn
          ? { data: null, error: { message: 'no' } }
          // 1,001 recent searches, handed out 500 at a time: fewer than asked for must not end the reading
          : { data: table === 'recent_searches' ? Array.from({ length: Math.min(500, 1001 - from) }, (_, i) => ({ id: from + i })) : [], error: null },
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

test('restoring replaces the blank profile of a new account and leaves existing accounts alone', async () => {
  const { restore } = await import('../scripts/restore-backup.mjs');
  const calls: unknown[][] = [];
  const admin = {
    auth: { admin: {
      getUserById: async (id: string) => ({ data: { user: id === 'old' ? { id } : null } }),
      createUser: async (user: unknown) => { calls.push(['create', user]); return { error: null }; },
    } },
    from: (table: string) => ({ upsert: async (rows: { id?: string }[], options: unknown) => {
      calls.push([table, rows, options]);
      return { error: rows.some((row) => row.id === 'bad') ? { message: 'refused' } : null };
    } }),
  };
  const failed = await restore(admin, {
    users: [{ id: 'new', email: 'a@example.com', email_confirmed_at: 'x' }, { id: 'old' }],
    tables: { profiles: [{ id: 'new', name: 'A' }, { id: 'old', name: 'B' }], saved_papers: [{ id: 'bad' }, { id: 'good' }], recent_searches: [{ id: 7, query: 'q' }] },
  });
  expect(calls.filter((call) => call[0] === 'create')).toHaveLength(1);
  expect(calls[0][1]).toMatchObject({ id: 'new', email_confirm: true });
  expect(calls[1]).toMatchObject(['profiles', [{ id: 'new', name: 'A' }], { ignoreDuplicates: false }]);
  const searches = calls.find((call) => call[0] === 'recent_searches')!;
  expect(searches[1]).toStrictEqual([{ query: 'q' }]);
  expect(searches[2]).toMatchObject({ onConflict: 'user_id,kind,query', ignoreDuplicates: true });
  // One refused row is reported and the good one beside it still goes in
  expect(calls).toContainEqual(['saved_papers', [{ id: 'good' }], expect.anything()]);
  expect(failed).toEqual(['saved_papers: refused']);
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
