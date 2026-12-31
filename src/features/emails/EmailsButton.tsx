'use client';

// EmailsButton: the Dashboard's "Your emails" pill. It appears after the first email and counts follow-ups that are due.
import { useState } from 'react';
import { followUpDue, listEmails } from '../../storage/outreach';
import { usePreferences } from '../../storage/usePreferences';
import EmailsDialog from './EmailsDialog';
import styles from './Emails.module.css';

export default function EmailsButton() {
  const list = listEmails(usePreferences().emails);
  const [open, setOpen] = useState(false);
  const [now] = useState(() => new Date());
  const due = list.filter(([, e]) => followUpDue(e, now)).length;
  if (list.length === 0 && !open) return null; // stays while open, so a removal can be undone

  return (
    <div className={styles.entry}>
      <button type="button" className={styles.pill} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Your emails
        {due > 0 && <span className={styles.badge}>{due} to follow up</span>}
      </button>
      <EmailsDialog open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
