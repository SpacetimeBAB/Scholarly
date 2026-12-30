# Backups

Every night (about 3 or 4 AM Eastern) the live site saves accounts and saved work to a private Vercel Blob store, locked with our public key, and removes old copies so none is kept longer than 7 days (in practice the last 6 nights). Passwords are not included. If a night fails, an alert email is sent (only once `RESEND_API_KEY` is set). Old copies are still removed on schedule, so after about 6 failed nights in a row none are left: fix a failure quickly.

## Set up once

1. Vercel > Storage: a **private** Blob store connected to the project.
2. Open `scripts/backup-keys.html` in a browser. Save the private key in a password manager; add the public key in Vercel as `BACKUP_PUBLIC_KEY` (Production).
3. Add `CRON_SECRET` in Vercel (Production): any long random text.
4. After the site is live, run it once from Vercel > Settings > Cron Jobs > Run, check a file appears in the store, then download it and run step 2 below. That proves the private key you saved really opens it.

## Restore

1. Download a file from the Blob store in Vercel.
2. `node scripts/restore-backup.mjs <file> <private-key.txt>` shows what is inside and writes nothing.
3. To put it back, set `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, then add `--apply`. It only adds what is missing, never overwrites an account that still exists, and lists anything it couldn't restore.
4. A restore can bring back an account a student deleted after the backup was taken, and nothing records which. Delete any you know of.
5. Email-and-password students use "Forgot password". Google students sign in with Google. Delete the private key file from disk.

## If the whole Supabase project is gone

Make a new project, run every file in `supabase/migrations/` in filename order in its SQL editor, then restore as above. Sign-in settings (Google, email sending, bot check, site address) aren't in the backup and are set up again by hand.
