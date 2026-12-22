'use client';

// Where a password reset link lands: pick a new password, then go to the dashboard.
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { getSupabaseClient } from '../../../lib/supabase/client';
import { authMessage } from './errors';
import styles from './Auth.module.css';

export default function NewPasswordCard() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Saves the new password on the signed-in account.
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { error: failed } = await getSupabaseClient().auth.updateUser({ password });
      if (!failed) { router.replace('/dashboard'); return; }
      setError(authMessage(failed));
    } catch {
      setError(authMessage({}));
    }
    setBusy(false);
  }

  return (
    <section className={styles.card} aria-labelledby="password-title">
      <h1 id="password-title" className={styles.title}>Choose a new password</h1>
      <form className={styles.form} onSubmit={submit}>
        <label className={styles.field}>
          New password
          <input type="password" name="password" autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        <p className={styles.error} role="alert">{error}</p>
        <button type="submit" className={styles.primary} disabled={busy}>Save password</button>
      </form>
    </section>
  );
}
