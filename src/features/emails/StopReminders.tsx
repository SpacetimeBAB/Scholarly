'use client';

// StopReminders: the one-button page behind the stop link in a reminder email.
import Link from 'next/link';
import { useState } from 'react';
import styles from './Emails.module.css';

export default function StopReminders({ token }: { token: string }) {
  const [state, setState] = useState<'ready' | 'stopping' | 'stopped' | 'failed'>('ready');
  const stop = async () => {
    setState('stopping');
    const ok = await fetch(`/api/reminders/stop?token=${encodeURIComponent(token)}`, { method: 'POST' }).then((r) => r.ok, () => false);
    setState(ok ? 'stopped' : 'failed');
  };

  return (
    <main className={styles.stopPage}>
      <div className={`panel ${styles.stopPanel}`}>
        <h1>{state === 'stopped' ? 'Reminders are off' : 'Stop reminder emails?'}</h1>
        <p role="status">
          {state === 'stopped' ? 'We won’t email you about follow-ups. You can turn this back on in “Your emails” on your Dashboard.'
            : state === 'failed' ? 'That didn’t work. Try again, or untick the box in “Your emails” on your Dashboard.'
            : 'You’ll still see follow-ups on your Dashboard. Account emails, like password resets, aren’t affected.'}
        </p>
        {state === 'stopped'
          ? <Link href="/dashboard" className={styles.linkButton}>Go to your Dashboard</Link>
          : <button type="button" className={styles.primary} onClick={stop} disabled={state === 'stopping' || !token}>{state === 'stopping' ? 'Stopping…' : 'Stop reminders'}</button>}
      </div>
    </main>
  );
}
