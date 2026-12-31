'use client';

// StopReminders: the one-button page behind the stop link in a reminder email.
import Link from 'next/link';
import { useState } from 'react';
import styles from './Emails.module.css';

export default function StopReminders({ token }: { token: string }) {
  const [state, setState] = useState<'ready' | 'stopping' | 'stopped' | 'failed' | 'unknown'>(token ? 'ready' : 'unknown');
  const stop = async () => {
    setState('stopping');
    const status = await fetch(`/api/reminders/stop?token=${encodeURIComponent(token)}`, { method: 'POST' }).then((r) => r.status, () => 0);
    // 400 and 404: the link itself is no good, so trying again won't help
    setState(status === 200 ? 'stopped' : status === 400 || status === 404 ? 'unknown' : 'failed');
  };

  return (
    <main className={styles.stopPage}>
      <div className={`panel ${styles.stopPanel}`}>
        <h1>{state === 'stopped' ? 'Reminders are off' : state === 'unknown' ? 'This link didn’t work' : 'Stop reminder emails?'}</h1>
        <p role="status">
          {state === 'stopped' ? 'We won’t email you about follow-ups. You can turn this back on in “Your emails” on your Dashboard.'
            : state === 'unknown' ? <>Nothing was changed. If you still get reminders, untick “Email me when a follow-up is due” in “Your emails” on your Dashboard, or email <a href="mailto:help@bescholarly.org">help@bescholarly.org</a>.</>
            : state === 'failed' ? 'That didn’t work. Try again, or untick the box in “Your emails” on your Dashboard.'
            : 'You’ll still see follow-ups on your Dashboard. Account emails, like password resets, aren’t affected.'}
        </p>
        {state === 'stopped' || state === 'unknown'
          ? <Link href="/dashboard" className={styles.linkButton}>Go to your Dashboard</Link>
          : <button type="button" className={styles.primary} onClick={stop} disabled={state === 'stopping'}>{state === 'stopping' ? 'Stopping…' : 'Stop reminders'}</button>}
      </div>
    </main>
  );
}
