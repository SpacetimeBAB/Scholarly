'use client';

// FollowUp: the composer for one short second email. It starts empty, is copied (so the student can paste it as a
// reply to their first email), and then asks whether it was sent.
import { useState } from 'react';
import { editEmail, shortDate, type SentEmail } from '../../storage/outreach';
import { DRAFT_MAX, updatePreferences } from '../../storage/preferences';
import Modal from '../../ui/Modal';
import { sync } from '../account/engine';
import { useSync } from '../account/syncStore';
import { wordCount } from '../researchers/compose';
import composer from '../researchers/Composer.module.css';
import SaveStatus from '../researchers/SaveStatus';
import SentQuestion from './SentQuestion';
import { foundNote, useAddress } from './useAddress';
import styles from './Emails.module.css';

// The follow-up guide's steps
const STEPS = [
  { title: 'Keep it to three or four sentences', tip: 'They are busy. Shorter gets read.' },
  { title: 'Mention your first email', tip: 'One line is enough, like “I recently reached out about …”. No complaint about the silence.' },
  { title: 'Add one new thing', tip: 'A question from another of their papers, or something you did since.' },
  { title: 'Give them an easy way out', tip: '“If now isn’t a good time, no worries.”' },
];

export default function FollowUp({ researcherId, email, onClose }: { researcherId: string; email: SentEmail; onClose: () => void }) {
  const lookup = useAddress(researcherId, true);
  const found = lookup.status === 'done' ? lookup.found : null;
  const [tab, setTab] = useState<'guide' | 'first'>('guide');
  const [unsaved, setUnsaved] = useState<string | null>(null); // held on screen if the browser can't store it
  const [typed, setTyped] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const { account, research: saving } = useSync();
  const text = unsaved ?? email.followUp ?? '';
  const subject = /^re:/i.test(email.subject) ? email.subject : `Re: ${email.subject}`;

  // Saves the follow-up with the list as the student types
  const change = (followUp: string) => {
    setTyped(true);
    setAsking(false); // an edited follow-up is not the one they copied
    try {
      updatePreferences((p) => ({ ...p, emails: editEmail(p.emails, researcherId, { followUp }) }));
      setUnsaved(null);
      setNotice(null);
    } catch {
      setUnsaved(followUp);
      setNotice('This browser could not save the follow-up. Copy it before closing.');
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice('Follow-up copied.');
      setAsking(true);
    } catch { setNotice('Could not copy. Select the text and copy it yourself.'); }
  };
  // Remembers it was sent, so the reminder stops
  const sent = () => {
    try {
      updatePreferences((p) => ({ ...p, emails: editEmail(p.emails, researcherId, { followedUpAt: new Date().toISOString() }) }));
      close();
    } catch { setNotice('This browser could not save that.'); }
  };
  const close = () => {
    if (account) void sync('research');
    onClose();
  };

  return (
    <Modal open large title={`Follow up with ${email.name}`} onClose={close}>
      <div className={composer.composer}>
        <header className={composer.head}>
          <h2>Follow up with {email.name}</h2>
          {account !== undefined && unsaved === null && typed && <SaveStatus account={account} state={saving} />}
          <span className={composer.spacer} />
          <button type="button" className={composer.x} aria-label="Close" onClick={close}>×</button>
        </header>

        <div className={composer.main}>
          <div className={composer.desk}>
            <div className={composer.paper}>
              <div className={composer.line}>
                <span className={styles.label}>To</span>
                <span className={styles.value}>{found?.email ?? '—'}</span>
                <p>{found ? foundNote(found) : lookup.status === 'loading' ? 'Looking for a public address…' : 'Reply to the email you sent, and Gmail fills this in.'}</p>
              </div>
              <div className={composer.line}>
                <span className={styles.label}>Subject</span>
                <span className={`${styles.value} ${composer.subject}`}>{subject}</span>
              </div>
              <div className={composer.write}>
                <label htmlFor="follow-up-text" className="sr-only">Your follow-up</label>
                <textarea id="follow-up-text" name="follow-up" className={styles.text} value={text} maxLength={DRAFT_MAX} onChange={(e) => change(e.target.value)} placeholder="Write your follow-up here." />
              </div>
            </div>
          </div>
          {/* The short guide, or what they sent the first time */}
          <aside className={composer.guide} aria-label="Follow-up guide">
            <div className={composer.tabs}>
              <button type="button" aria-pressed={tab === 'guide'} onClick={() => setTab('guide')}>Follow-up guide</button>
              <button type="button" aria-pressed={tab === 'first'} onClick={() => setTab('first')}>Your first email</button>
            </div>
            {tab === 'guide' ? (
              <>
                <ol className={composer.steps}>
                  {STEPS.map((s, i) => <li key={s.title}><strong>{i + 1}. {s.title}</strong><span>{s.tip}</span></li>)}
                </ol>
                <p className={composer.small}>Send one follow-up. If there’s still no answer, try another researcher.</p>
              </>
            ) : (
              <div className={styles.first}>
                <p className={composer.small}>Sent {shortDate(email.sentAt)}</p>
                <p><strong>Subject:</strong> {email.subject}</p>
                <p className={styles.body}>{email.text}</p>
              </div>
            )}
          </aside>
        </div>

        <footer className={composer.foot}>
          {notice && <div className={composer.messages}><p role="status">{notice}</p></div>}
          <p className={composer.safety}>To keep it in one thread: open the email you sent in Gmail, press Reply, and paste.</p>
          {asking
            ? <SentQuestion question={`Did you send it to ${email.name}?`} yes="Yes, I sent it" onYes={sent} onNo={() => setAsking(false)} />
            : <>
              <p className={composer.count}>{wordCount(text)} words</p>
              <button type="button" className={composer.primary} onClick={copy} disabled={!text.trim()}>Copy follow-up</button>
            </>}
        </footer>
      </div>
    </Modal>
  );
}
