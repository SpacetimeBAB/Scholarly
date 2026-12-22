'use client';

// DraftEmail: modal for writing a note to a researcher. Talking points come from their real paper titles.
// The draft is kept in this browser only; nothing is sent (sending arrives with Gmail sign-in), and no email address is stored or shown.
import { useState } from 'react';
import { recordProgress } from '../../storage/progress';
import Modal from '../../ui/Modal';
import { draftKey, talkingPoints, type Publication } from './helpers';
import styles from './Researchers.module.css';

function loadDraft(id: string): string {
  try { return window.localStorage.getItem(draftKey(id)) ?? ''; } catch { return ''; }
}

export default function DraftEmail({ open, researcherId, name, publications, onClose }: {
  open: boolean; researcherId: string; name: string; publications: Publication[]; onClose: () => void;
}) {
  const [text, setText] = useState(() => loadDraft(researcherId));
  const [notice, setNotice] = useState<string | null>(null);
  const points = talkingPoints(publications);

  // Saves the draft on this device as the student types.
  const change = (value: string) => {
    setText(value);
    try { window.localStorage.setItem(draftKey(researcherId), value); setNotice(null); }
    catch { setNotice('This browser could not save the draft. Copy it before closing.'); }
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
    <Modal open={open} title={`Draft an email to ${name}`} onClose={onClose}>
      <div className={styles.modalBody}>
        <h2 className={styles.heading}>Draft to {name}</h2>
        <p className={styles.muted}>Saved on this device only. Scholarly does not send or store researchers&apos; email addresses, so paste your draft into your own mail app.</p>
        {points.length > 0 && (
          <div>
            <p className={styles.label}>Talking points from their papers</p>
            <ul className={styles.points}>{points.map((p) => <li key={p}><button type="button" className={styles.chip} onClick={() => addPoint(p)}>{p}</button></li>)}</ul>
          </div>
        )}
        <label className={styles.label} htmlFor="draft-text">Your message</label>
        <textarea id="draft-text" className={styles.textarea} value={text} onChange={(e) => change(e.target.value)} rows={9} placeholder="Hello, I am a high school student interested in…" />
        {notice && <p role="status" className={styles.muted}>{notice}</p>}
        <div className={styles.row}>
          <button type="button" className={styles.primary} onClick={copy} disabled={!text.trim()}>Copy draft</button>
          <button type="button" className={styles.ghost} onClick={onClose}>Close</button>
        </div>
      </div>
    </Modal>
  );
}
