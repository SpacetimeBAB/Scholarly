// Opens a backup file and, only with --apply, puts it back into Supabase. Steps are in docs/backups.md.
//   node scripts/restore-backup.mjs <backup.json> <private-key.txt> [--apply]
import { constants, createDecipheriv, createPrivateKey, privateDecrypt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';

const TABLES = JSON.parse(readFileSync(new URL('../src/lib/backup/tables.json', import.meta.url), 'utf8'));

export function openBackup(locked, privateKey) {
  const file = JSON.parse(locked);
  const rsa = createPrivateKey({ key: Buffer.from(privateKey.trim(), 'base64'), format: 'der', type: 'pkcs8' });
  const bytes = (text) => Buffer.from(text, 'base64');
  const key = privateDecrypt({ key: rsa, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, bytes(file.key));
  const decipher = createDecipheriv('aes-256-gcm', key, bytes(file.iv));
  decipher.setAuthTag(bytes(file.tag));
  return JSON.parse(gunzipSync(Buffer.concat([decipher.update(bytes(file.data)), decipher.final()])).toString());
}

// Only adds what is missing: an account or row that still exists is never overwritten.
export async function restore(admin, snapshot) {
  for (const { id, email, phone, email_confirmed_at, user_metadata, app_metadata } of snapshot.users) {
    const { error } = await admin.auth.admin.createUser({
      id, email, phone: phone || undefined, email_confirm: Boolean(email_confirmed_at), user_metadata, app_metadata,
    });
    if (error && !['email_exists', 'phone_exists', 'user_already_exists'].includes(error.code)) throw new Error(`Account ${id}: ${error.message}`);
  }
  for (const [table, order] of TABLES) {
    let rows = snapshot.tables[table] ?? [];
    // The database numbers recent searches itself; keeping old numbers would collide with new ones
    if (table === 'recent_searches') rows = rows.map((row) => ({ ...row, id: undefined }));
    if (!rows.length) continue;
    const { error } = await admin.from(table).upsert(rows, { onConflict: table === 'recent_searches' ? undefined : order, ignoreDuplicates: true, defaultToNull: false });
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [backup, keyFile, flag] = process.argv.slice(2);
  if (!backup || !keyFile) {
    console.log('Usage: node scripts/restore-backup.mjs <backup.json> <private-key.txt> [--apply]');
    process.exit(1);
  }
  const snapshot = openBackup(readFileSync(backup, 'utf8'), readFileSync(keyFile, 'utf8'));
  console.log(`Backup taken ${snapshot.taken}: ${snapshot.users.length} accounts`);
  for (const [table, rows] of Object.entries(snapshot.tables)) console.log(`  ${table}: ${rows.length}`);
  if (flag !== '--apply') {
    console.log('Nothing was written. Add --apply to restore.');
  } else {
    const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
    if (!url || !key) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.');
    const { createClient } = await import('@supabase/supabase-js');
    await restore(createClient(url, key, { auth: { persistSession: false } }), snapshot);
    console.log('Restored. Now delete accounts that had been removed since this backup was taken.');
  }
}
