'use client';

// DraftEmail: modal for writing a note to a researcher. Talking points come from their real paper titles.
// One draft per researcher, saved with the student's account (this browser only when signed out); nothing is sent (sending arrives with Gmail sign-in), and no email address is stored or shown.
import { useState } from 'react';
import { DRAFT_MAX, dropBackup, updatePreferences } from '../../storage/preferences';
import { recordProgress } from '../../storage/progress';
import { usePreferences } from '../../storage/usePreferences';
import Modal from '../../ui/Modal';
import { sync } from '../account/engine';
import { useSync } from '../account/syncStore';
import { talkingPoints, type Publication } from './helpers';
import SaveStatus from './SaveStatus';
import styles from './Researchers.module.css';

export default function DraftEmail({ open, researcherId, name, publications, onClose }: {
  open: boolean; researcherId: string; name: string; publications: Publication[]; onClose: () => void;
}) {
  const saved = usePreferences().drafts[researcherId]?.text ?? '';
  const [unsaved, setUnsaved] = useState<string | null>(null); // held on screen if the browser can't store it
  const [deleted, setDeleted] = useState(''); // the text just deleted, for Undo
  const text = unsaved ?? saved;
  const [typed, setTyped] = useState(false); // keeps the status up after they erase everything
  const { account, research: saving } = useSync();
  const [notice, setNotice] = useState<string | null>(null);
  const points = talkingPoints(publications);

  // Saves the draft as the student types; AccountSync copies it to the account.
  const change = (value: string) => {
    setDeleted('');
    setTyped(true);
    try {
      updatePreferences((p) => ({ ...p, drafts: { ...p.drafts, [researcherId]: { name, text: value, at: new Date().toISOString() } } }));
      setUnsaved(null);
      setNotice(null);
    } catch {
      setUnsaved(value);
      setNotice('This browser could not save the draft. Copy it before closing.');
    }
  };
  // Clears the draft everywhere; Undo writes it back.
  const remove = () => {
    change('');
    try { if (account) dropBackup(window.localStorage, account, researcherId); } catch { /* blocked: the backup stays on this device */ }
    setDeleted(text);
  };
  // Closing saves straight away instead of waiting for the pause.
  const close = () => {
    if (account) void sync('research');
    onClose();
  };
  // Adds a talking point sentence about one of their papers to the draft.
  const addPoint = (point: string) => change(`${text}${text && !text.endsWith('\n') ? '\n' : ''}I read "${point}" and I would like to ask about it.`);
  // Copies the draft so it can be pasted into the student's own mail app.
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice('Draft copied.');
      recordProgress('email', researcherId); // copying is the closest thing to sending until Gmail is connected
    }
    catch { setNotice('Could not copy. Select the text and copy it yourself.'); }
  };

  return (
    <Modal open={open} title={`Draft an email to ${name}`} onClose={close}>
      <div className={styles.modalBody}>
        <h2 className={styles.heading}>Draft to {name}</h2>
        <p className={styles.muted}>Scholarly does not send or store researchers&apos; email addresses, so paste your draft into your own mail app.</p>
        {points.length > 0 && (
          <div>
            <p className={styles.label}>Talking points from their papers</p>
            <ul className={styles.points}>{points.map((p) => <li key={p}><button type="button" className={styles.chip} onClick={() => addPoint(p)}>{p}</button></li>)}</ul>
          </div>
        )}
        <label className={styles.label} htmlFor="draft-text">Your message</label>
        <textarea id="draft-text" className={styles.textarea} value={text} maxLength={DRAFT_MAX} onChange={(e) => change(e.target.value)} rows={9} placeholder="Hello, I am a high school student interested in…" />
        {notice && <p role="status" className={styles.muted}>{notice}</p>}
        {deleted && <p role="status" className={styles.muted}>Draft deleted. <button type="button" className={styles.linkButton} onClick={() => change(deleted)}>Undo</button></p>}
        {/* Safety advice, right where a student is about to make contact */}
        <p className={styles.muted}>Tell a parent or teacher before you write. Bring one of them to any first call or meeting.</p>
        <div className={`${styles.row} ${styles.actions}`}>
          <button type="button" className={styles.primary} onClick={copy} disabled={!text.trim()}>Copy draft</button>
          <button type="button" className={styles.ghost} onClick={close}>Close</button>
          {text && <button type="button" className={styles.ghost} onClick={remove}>Delete draft</button>}
          {account !== undefined && unsaved === null && (text || typed) && <SaveStatus account={account} state={saving} />}
        </div>
      </div>
    </Modal>
  );
}
