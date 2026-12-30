# Backups

Every night (about 3 or 4 AM Eastern) the live site saves accounts and saved work to a private Vercel Blob store, locked with our public key, and deletes copies older than 7 days. Passwords are not included. If a night fails, an alert email is sent and older copies are kept.

## Set up once

1. Vercel > Storage: a **private** Blob store connected to the project.
2. Open `scripts/backup-keys.html` in a browser. Save the private key in a password manager; add the public key in Vercel as `BACKUP_PUBLIC_KEY` (Production).
3. Add `CRON_SECRET` in Vercel (Production): any long random text.
4. After the site is live, run it once from Vercel > Settings > Cron Jobs > Run, and check a file appears in the store.

## Restore

1. Download a file from the Blob store in Vercel.
2. `node scripts/restore-backup.mjs <file> <private-key.txt>` shows what is inside and writes nothing.
3. To put it back, set `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, then add `--apply`. It only adds what is missing and never overwrites.
4. Delete accounts that students removed after the backup was taken (it would bring them back).
5. Email-and-password students use "Forgot password". Delete the private key file from disk.

## What a restore needs besides the file

The tables must already exist. `supabase/migrations/` doesn't create `profiles`, `user_interests`, `saved_papers` or `research_interests`, so rebuilding a deleted Supabase project also means recreating those four.
