'use client';

// EmailsButton: the Dashboard's "Your emails" pill. It appears after the first email and counts follow-ups that are due.
import { useState } from 'react';
import { followUpDue, listEmails } from '../../storage/outreach';
import { usePreferences } from '../../storage/usePreferences';
import EmailsDialog from './EmailsDialog';
import styles from './Emails.module.css';

export default function EmailsButton() {
  const list = listEmails(usePreferences().emails);
  // A reminder email's button lands here with ?followup=<researcher id> or ?followup=list
  const [wanted, setWanted] = useState(() => (typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('followup')));
  const [clicked, setOpen] = useState(false);
  const open = clicked || (wanted !== null && list.length > 0);
  const [now] = useState(() => new Date());
  const due = list.filter(([, e]) => followUpDue(e, now)).length;
  const start = list.find(([id, e]) => id === wanted && followUpDue(e, now))?.[0] ?? null; // only if still due
  const close = () => {
    setOpen(false);
    if (wanted === null) return;
    setWanted(null);
    window.history.replaceState(null, '', window.location.pathname);
  };
  if (list.length === 0 && !open) return null; // stays while open, so a removal can be undone

  return (
    <div className={styles.entry}>
      <button type="button" className={styles.pill} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Your emails
        {due > 0 && <span className={styles.badge}>{due} to follow up</span>}
      </button>
      <EmailsDialog key={start ?? 'list'} open={open} start={start} onClose={close} />
    </div>
  );
}
