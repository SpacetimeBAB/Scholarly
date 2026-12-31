'use client';

// Notes: the student's own notes on one paper. Saved in this browser, and to the account when signed in.
import { useState } from 'react';
import { DRAFT_MAX, paperNoteKey, updatePreferences } from '../../storage/preferences';
import { usePreferences } from '../../storage/usePreferences';
import { useSync } from '../account/syncStore';
import SaveStatus from '../researchers/SaveStatus';
import styles from './Papers.module.css';

// Writes a paper's note.
export function saveNote(paperId: string, title: string, text: string) {
  updatePreferences((p) => ({ ...p, drafts: { ...p.drafts, [paperNoteKey(paperId)]: { name: title.slice(0, 200), text: text.slice(0, DRAFT_MAX), at: new Date().toISOString() } } }));
}

export default function Notes({ paperId, title }: { paperId: string; title: string }) {
  const saved = usePreferences().drafts[paperNoteKey(paperId)]?.text ?? '';
  const [unsaved, setUnsaved] = useState<string | null>(null); // held on screen if the browser can't store it
  const [typed, setTyped] = useState(false);
  const { account, research } = useSync();
  const text = unsaved ?? saved;

  const change = (value: string) => {
    setTyped(true);
    try { saveNote(paperId, title, value); setUnsaved(null); }
    catch { setUnsaved(value); }
  };

  return (
    <div className={styles.tabBody}>
      <label className={styles.label} htmlFor="paper-note">Your notes on this paper</label>
      <textarea id="paper-note" className={styles.textarea} value={text} maxLength={DRAFT_MAX} rows={12} onChange={(e) => change(e.target.value)} placeholder="What did you notice? What is still unclear?" />
      {unsaved !== null && <p role="alert" className={styles.error}>This browser could not save your note. Copy it before leaving.</p>}
      <div className={styles.noteFoot}>
        <span className={styles.muted}>Only you can see this.</span>
        {account !== undefined && unsaved === null && (text || typed) && <SaveStatus account={account} state={research} />}
      </div>
    </div>
  );
}
