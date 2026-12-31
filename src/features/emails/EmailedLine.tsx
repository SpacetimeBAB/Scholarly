'use client';

// EmailedLine: on a researcher's profile, says the student already wrote to them, so nobody writes twice by accident.
import { useState } from 'react';
import { shortDate } from '../../storage/outreach';
import { usePreferences } from '../../storage/usePreferences';
import EmailsDialog from './EmailsDialog';
import styles from './Emails.module.css';

export default function EmailedLine({ researcherId }: { researcherId: string }) {
  const email = usePreferences().emails[researcherId];
  const [open, setOpen] = useState(false);
  const sent = email && !email.removed;
  if (!sent && !open) return null;

  return (
    <>
      {sent && (
        <p className={styles.emailed}>
          <span aria-hidden="true">✓ </span>You emailed them {shortDate(email.sentAt)}.{' '}
          <button type="button" className={styles.linkButton} onClick={() => setOpen(true)}>See your emails</button>
        </p>
      )}
      <EmailsDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}
