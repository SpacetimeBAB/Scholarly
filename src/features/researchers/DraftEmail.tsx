'use client';

// DraftEmail: modal for writing an email to a researcher, then sending it, opening it in Gmail or copying it. Talking points come from their real paper titles.
// One draft per researcher, saved with the student's account (this browser only when signed out); sending goes from the student's own Gmail (never Scholarly's server), and the address they type is never saved.
import { useState } from 'react';
import { DRAFT_MAX, SUBJECT_MAX, dropBackup, updatePreferences } from '../../storage/preferences';
import { recordProgress } from '../../storage/progress';
import { usePreferences } from '../../storage/usePreferences';
import { gmailSendClientId } from '../../lib/gmail-config';
import Modal from '../../ui/Modal';
import { sync } from '../account/engine';
import { useSync } from '../account/syncStore';
import { GMAIL_URL_MAX, gmailComposeUrl, talkingPoints, type Publication } from './helpers';
import SaveStatus from './SaveStatus';
import SendGmail from './SendGmail';
import styles from './Researchers.module.css';

export default function DraftEmail({ open, researcherId, name, publications, onClose }: {
  open: boolean; researcherId: string; name: string; publications: Publication[]; onClose: () => void;
}) {
  const stored = usePreferences().drafts[researcherId];
  const [unsaved, setUnsaved] = useState<{ text: string; subject: string } | null>(null); // held on screen if the browser can't store it
  const [deleted, setDeleted] = useState<{ text: string; subject: string } | null>(null); // the draft just deleted, for Undo
  const text = unsaved?.text ?? stored?.text ?? '';
  const subject = unsaved?.subject ?? stored?.subject ?? '';
  const [to, setTo] = useState(''); // the researcher's address: held only while this window is open
  const [typed, setTyped] = useState(false); // keeps the status up after they erase everything
  const { account, research: saving } = useSync();
  const [notice, setNotice] = useState<string | null>(null);
  const points = talkingPoints(publications);

  // Saves the message and subject as the student types; AccountSync copies them to the account.
  const change = (next: { text?: string; subject?: string }) => {
    const draft = { text, subject, ...next };
    setDeleted(null);
    setTyped(true);
    try {
      updatePreferences((p) => ({ ...p, drafts: { ...p.drafts, [researcherId]: { name, at: new Date().toISOString(), ...draft } } }));
      setUnsaved(null);
      setNotice(null);
    } catch {
      setUnsaved(draft);
      setNotice('This browser could not save the draft. Copy it before closing.');
    }
  };
  // Clears the draft everywhere; Undo writes it back.
  const remove = () => {
    change({ text: '', subject: '' });
    try { if (account) dropBackup(window.localStorage, account, researcherId); } catch { /* blocked: the backup stays on this device */ }
    setDeleted({ text, subject });
  };
  // Closing saves straight away instead of waiting for the pause.
  const close = () => {
    if (account) void sync('research');
    onClose();
  };
  // Adds a talking point sentence about one of their papers to the draft.
  const addPoint = (point: string) => change({ text: `${text}${text && !text.endsWith('\n') ? '\n' : ''}I read "${point}" and I would like to ask about it.` });
  // Copies the draft so it can be pasted into the student's own mail app.
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice('Draft copied.');
      recordProgress('email', researcherId);
    }
    catch { setNotice('Could not copy. Select the text and copy it yourself.'); }
  };

  const gmailUrl = gmailComposeUrl({ to, subject, body: text });
  const tooLong = gmailUrl.length > GMAIL_URL_MAX;
  const canSend = gmailSendClientId() !== null; // off until Google approves
  const openStyle = canSend ? styles.secondary : styles.primary;

  return (
    <Modal open={open} title={`Draft an email to ${name}`} onClose={close}>
      <div className={styles.modalBody}>
        <h2 className={styles.heading}>Draft to {name}</h2>
        <p className={styles.muted}>{canSend ? 'Send goes from your own Gmail. Open in Gmail lets you check it there first.' : 'Open in Gmail fills in your email, and you press Send there.'} Scholarly never saves the address.</p>
        {points.length > 0 && (
          <div>
            <p className={styles.label}>Talking points from their papers</p>
            <ul className={styles.points}>{points.map((p) => <li key={p}><button type="button" className={styles.chip} onClick={() => addPoint(p)}>{p}</button></li>)}</ul>
          </div>
        )}
        {/* Who it goes to and what it is about */}
        <label className={styles.label} htmlFor="draft-to">To</label>
        <input id="draft-to" name="researcher-email" type="email" className={styles.field} value={to} onChange={(e) => setTo(e.target.value)} autoComplete="off" spellCheck={false} />
        <label className={styles.label} htmlFor="draft-subject">Subject</label>
        <input id="draft-subject" name="subject" type="text" className={styles.field} value={subject} maxLength={SUBJECT_MAX} onChange={(e) => change({ subject: e.target.value })} autoComplete="off" />
        <label className={styles.label} htmlFor="draft-text">Your message</label>
        <textarea id="draft-text" className={styles.textarea} value={text} maxLength={DRAFT_MAX} onChange={(e) => change({ text: e.target.value })} rows={9} placeholder="Hello, I am a high school student interested in…" />
        {tooLong && <p role="status" className={styles.muted}>This draft is too long to open in Gmail. Use Copy draft instead.</p>}
        {notice && <p role="status" className={styles.muted}>{notice}</p>}
        {deleted && <p role="status" className={styles.muted}>Draft deleted. <button type="button" className={styles.linkButton} onClick={() => change(deleted)}>Undo</button></p>}
        {/* Safety advice, right where a student is about to make contact */}
        <p className={styles.muted}>Tell a parent or teacher before you write. Bring one of them to any first call or meeting.</p>
        {canSend && <SendGmail email={{ to, subject, body: text }} onSent={() => recordProgress('email', researcherId)} />}
        <div className={`${styles.row} ${styles.actions}`}>
          {/* Opens Gmail in a new tab; a disabled button until there is a message that fits */}
          {text.trim() && !tooLong
            ? <a className={openStyle} href={gmailUrl} target="_blank" rel="noopener noreferrer" onClick={() => recordProgress('email', researcherId)}>Open in Gmail</a>
            : <button type="button" className={openStyle} disabled>Open in Gmail</button>}
          <button type="button" className={styles.secondary} onClick={copy} disabled={!text.trim()}>Copy draft</button>
          <button type="button" className={styles.ghost} onClick={close}>Close</button>
          {(text || subject) && <button type="button" className={styles.ghost} onClick={remove}>Delete draft</button>}
          {account !== undefined && unsaved === null && (text || subject || typed) && <SaveStatus account={account} state={saving} />}
        </div>
      </div>
    </Modal>
  );
}
