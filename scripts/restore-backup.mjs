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

// Only adds what is missing: an account or row that still exists is never overwritten. Returns what couldn't be restored.
export async function restore(admin, snapshot) {
  const failed = [];

  // Adds rows in one go; if the database refuses, adds them one by one so a single bad row doesn't stop the rest
  async function add(table, rows, onConflict, ignoreDuplicates = true) {
    if (!rows.length) return;
    const options = { onConflict, ignoreDuplicates, defaultToNull: false };
    if (!(await admin.from(table).upsert(rows, options)).error) return;
    for (const row of rows) {
      const { error } = await admin.from(table).upsert([row], options);
      if (error) failed.push(`${table}: ${error.message}`);
    }
  }

  const orders = Object.fromEntries(TABLES);
  const profiles = snapshot.tables.profiles ?? [];
  await add('research_interests', snapshot.tables.research_interests ?? [], orders.research_interests); // profiles point at these

  for (const { id, email, phone, email_confirmed_at, user_metadata, app_metadata } of snapshot.users) {
    if ((await admin.auth.admin.getUserById(id)).data?.user) continue;
    const { error } = await admin.auth.admin.createUser({
      id, email, phone: phone || undefined, email_confirm: Boolean(email_confirmed_at), user_metadata, app_metadata,
    });
    if (error) failed.push(`Account ${id}: ${error.message}`);
    // The database gives a new account a blank profile, so the saved one has to replace it
    else await add('profiles', profiles.filter((row) => row.id === id), orders.profiles, false);
  }

  for (const [table, order] of TABLES) {
    if (table === 'research_interests') continue;
    let rows = snapshot.tables[table] ?? [];
    let conflict = order;
    // The database numbers recent searches itself; keeping old numbers would collide with new ones
    if (table === 'recent_searches') {
      rows = rows.map((row) => Object.fromEntries(Object.entries(row).filter(([column]) => column !== 'id')));
      conflict = 'user_id,kind,query';
    }
    await add(table, rows, conflict);
  }
  return failed;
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
    const failed = await restore(createClient(url, key, { auth: { persistSession: false } }), snapshot);
    for (const line of failed) console.log(`Not restored. ${line}`);
    console.log(failed.length ? `Finished, but ${failed.length} items were not restored.` : 'Restored.');
    console.log('Accounts deleted after this backup was taken may be back. Delete any you know of.');
    if (failed.length) process.exitCode = 1;
  }
}
