'use client';

// ReminderOffer: asked once, after a student's first email: do they want an email when it's time to follow up?
import { useReminders } from './ReminderToggle';
import styles from './Emails.module.css';

export default function ReminderOffer({ onDone }: { onDone: () => void }) {
  const { on, busy, problem, change } = useReminders();
  if (on !== false) return null; // already on, or reminders can't be read

  return (
    <div className={`${styles.question} ${styles.offer}`} role="group" aria-label="Reminder emails">
      <p role="status">{problem ? 'That couldn’t be saved. Try again?' : 'Want an email when it’s time to follow up?'}</p>
      <button type="button" className={styles.primary} disabled={busy} onClick={() => void change(true).then((saved) => { if (saved) onDone(); })}>Yes, remind me</button>
      <button type="button" className={styles.ghost} onClick={onDone}>No thanks</button>
    </div>
  );
}
