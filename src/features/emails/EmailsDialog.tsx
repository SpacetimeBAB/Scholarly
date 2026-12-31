'use client';

// EmailsDialog: the pop-out list of everyone the student says they emailed, where each one stands, and the follow-up.
import { useState } from 'react';
import { STATUS_LABELS, daysSince, editEmail, followUpDue, listEmails, removeEmail, shortDate, type EmailStatus, type SentEmail } from '../../storage/outreach';
import { updatePreferences } from '../../storage/preferences';
import { usePreferences } from '../../storage/usePreferences';
import Modal from '../../ui/Modal';
import FollowUp from './FollowUp';
import ReminderToggle from './ReminderToggle';
import styles from './Emails.module.css';

// "Sent Dec 12, 19 days ago" while waiting; just the date once there is an answer
function when(email: SentEmail, now: Date) {
  const sent = `Sent ${shortDate(email.sentAt)}`;
  if (email.followedUpAt) return `${sent}, followed up ${shortDate(email.followedUpAt)}`;
  if (email.status !== 'waiting') return sent;
  const days = daysSince(email.sentAt, now);
  return `${sent}, ${days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`}`;
}

export default function EmailsDialog({ open, start = null, onClose }: { open: boolean; start?: string | null; onClose: () => void }) {
  const emails = usePreferences().emails;
  const [now] = useState(() => new Date());
  // Follow-ups that are due go to the top
  const list = listEmails(emails).sort(([, a], [, b]) => Number(followUpDue(b, now)) - Number(followUpDue(a, now)));
  const [following, setFollowing] = useState<string | null | undefined>(undefined); // whose follow-up is open; undefined until they choose
  const [removed, setRemoved] = useState<{ id: string; email: SentEmail } | null>(null); // for Undo
  const [problem, setProblem] = useState('');
  const followed = list.find(([id]) => id === (following === undefined ? start : following));

  // Every change here is saved straight away
  const save = (change: Parameters<typeof updatePreferences>[0]) => {
    try { updatePreferences(change); setProblem(''); return true; } catch { setProblem('This browser could not save that.'); return false; }
  };
  const remove = (id: string, email: SentEmail) => {
    if (save((p) => ({ ...p, emails: removeEmail(p.emails, id) }))) setRemoved({ id, email });
  };
  const undo = () => {
    if (removed && save((p) => ({ ...p, emails: editEmail(p.emails, removed.id, { ...removed.email, removed: false }) }))) setRemoved(null);
  };
  const close = () => { setRemoved(null); onClose(); };

  if (open && followed) return <FollowUp researcherId={followed[0]} email={followed[1]} onClose={() => setFollowing(null)} />;

  return (
    <Modal open={open} wide title="Your emails" onClose={close}>
      <header className={styles.head}>
        <h2>Your emails</h2>
        <button type="button" className={styles.x} aria-label="Close" onClick={close}>×</button>
      </header>
      {list.length === 0 && <p className={styles.empty}>No emails on your list.</p>}
      <ul className={styles.list}>
        {list.map(([id, email]) => (
          <li key={id} className={styles.row}>
            <div className={styles.who}>
              <p className={styles.name}>{email.name}</p>
              <p className={styles.meta}>
                {[email.university, when(email, now)].filter(Boolean).join(' · ')}
                {' · '}
                <button type="button" className={styles.linkButton} onClick={() => remove(id, email)} aria-label={`Remove ${email.name} from your emails`}>Remove</button>
              </p>
            </div>
            {followUpDue(email, now) && <button type="button" className={`${styles.primary} ${styles.follow}`} onClick={() => setFollowing(id)}>Write a follow-up</button>}
            <select className={`${styles.status} ${email.status === 'yes' ? styles.yes : ''}`} aria-label={`Where it stands with ${email.name}`} value={email.status}
              onChange={(e) => { const status = e.target.value as EmailStatus; save((p) => ({ ...p, emails: editEmail(p.emails, id, { status }) })); }}>
              {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </li>
        ))}
      </ul>
      {removed && <p className={styles.note} role="status">Removed {removed.email.name}. <button type="button" className={styles.linkButton} onClick={undo}>Undo</button></p>}
      {problem && <p className={styles.note} role="alert">{problem}</p>}
      <ReminderToggle />
      <p className={styles.note}>Other students can’t see this list. Scholarly doesn’t save email addresses.</p>
    </Modal>
  );
}
