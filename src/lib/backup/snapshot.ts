// Collects accounts and saved work for the nightly backup, and locks the copy so only our private key opens it.
import { constants, createCipheriv, createPublicKey, publicEncrypt, randomBytes } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import type { SupabaseClient } from '@supabase/supabase-js';
import tables from './tables.json';

// Each table and the columns that keep its pages in a steady order, listed so a restore can write them in turn.
// A new table of student work belongs in tables.json. The daily usage counters are left out on purpose.
export const BACKUP_TABLES = tables as [name: string, order: string][];

const PAGE = 1000;

export type Snapshot = { taken: string; users: Record<string, unknown>[]; tables: Record<string, unknown[]> };

export async function takeSnapshot(admin: SupabaseClient, now = new Date()): Promise<Snapshot> {
  // Accounts, without passwords: Supabase's admin list never includes them
  const users: Snapshot['users'] = [];
  // Both loops stop only at an empty page: the server may hand out fewer per page than asked for
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: PAGE });
    if (error) throw new Error(`Accounts not read: ${error.message}`);
    if (!data.users.length) break;
    users.push(...data.users.map(({ id, email, phone, created_at, email_confirmed_at, user_metadata, app_metadata }) =>
      ({ id, email, phone, created_at, email_confirmed_at, user_metadata, app_metadata })));
  }

  const saved: Snapshot['tables'] = {};
  for (const [table, order] of BACKUP_TABLES) {
    const rows: unknown[] = [];
    for (let from = 0; ; from = rows.length) {
      let query = admin.from(table).select('*');
      for (const column of order.split(',')) query = query.order(column);
      const { data, error } = await query.range(from, from + PAGE - 1);
      // One unreadable table fails the whole backup: a partial copy must never look complete
      if (error) throw new Error(`${table} not read: ${error.message}`);
      if (!data.length) break;
      rows.push(...data);
    }
    saved[table] = rows;
  }
  return { taken: now.toISOString(), users, tables: saved };
}

// Locks the copy: a fresh key encrypts it, and the public key locks that key. The server can't open what it wrote.
export function lockSnapshot(snapshot: Snapshot, publicKey: string): string {
  const rsa = createPublicKey({ key: Buffer.from(publicKey, 'base64'), format: 'der', type: 'spki' });
  const key = randomBytes(32);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(gzipSync(JSON.stringify(snapshot))), cipher.final()]);
  return JSON.stringify({
    v: 1,
    key: publicEncrypt({ key: rsa, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, key).toString('base64'),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64'),
  });
}
