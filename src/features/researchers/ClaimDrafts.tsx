'use client';

// ClaimDrafts: asks a newly signed-in student whether email drafts and paper notes written signed out on this device are theirs.
import { useState } from 'react';
import { backupDrafts, declineDrafts, draftsToClaim, dropSignedOutDrafts, mergeDrafts, PAPER_NOTE_PREFIX, replacedDrafts, updatePreferences } from '../../storage/preferences';
import { usePreferences } from '../../storage/usePreferences';
import { HIGHLIGHT_PREFIX } from '../papers/highlights';
import Modal from '../../ui/Modal';
import { useSync } from '../account/syncStore';
import styles from './Researchers.module.css';

export default function ClaimDrafts() {
  const { account, researchReady } = useSync(); // waits for the drafts already on the account
  const hasAreas = usePreferences().interests.length > 0; // the area picker comes first
  const [answered, setAnswered] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const found = account && researchReady && hasAreas && answered !== account ? Object.entries(draftsToClaim(window.localStorage, account)) : [];
  // Notes on papers are kept alongside email drafts, so the question names both.
  const emails = found.filter(([key]) => !key.startsWith(PAPER_NOTE_PREFIX) && !key.startsWith(HIGHLIGHT_PREFIX));
  // A paper's note and its highlights count once per paper
  const notes = new Set(found.map(([key]) => (key.startsWith(PAPER_NOTE_PREFIX) ? key.slice(PAPER_NOTE_PREFIX.length) : key.startsWith(HIGHLIGHT_PREFIX) ? key.split(':')[1] : '')).filter(Boolean)).size;
  const marked = found.some(([key]) => key.startsWith(HIGHLIGHT_PREFIX));
  const names = emails.map(([, draft]) => draft.name).filter(Boolean);
  const count = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);
  const written = [
    emails.length > 0 && `${count(emails.length, 'an email draft', 'email drafts')}${names.length > 0 ? ` (to ${names.join(', ')})` : ''}`,
    notes > 0 && (marked ? count(notes, 'notes or highlights on a paper', 'papers’ notes and highlights') : count(notes, 'notes on a paper', 'sets of paper notes')),
  ].filter(Boolean).join(' and ');
  const heading = notes === 0 ? 'Are these email drafts yours?' : emails.length === 0 ? 'Are these notes yours?' : 'Are these drafts and notes yours?';

  function answer(mine: boolean) {
    try {
      if (mine) {
        const theirs = Object.fromEntries(found);
        updatePreferences((p) => {
          const drafts = mergeDrafts(theirs, p.drafts);
          backupDrafts(window.localStorage, account!, { ...replacedDrafts(p.drafts, drafts), ...replacedDrafts(theirs, drafts) });
          return { ...p, drafts };
        });
        dropSignedOutDrafts(window.localStorage);
      } else {
        declineDrafts(window.localStorage, account!);
      }
    } catch {
      setProblem('This browser couldn’t save your answer.');
      return;
    }
    setProblem('');
    setAnswered(account!);
  }

  return (
    <Modal open={found.length > 0} title={heading}>
      <div className={styles.modalBody}>
        <h2 className={styles.heading}>{heading}</h2>
        <p className={styles.muted}>
          Someone wrote {written} on this device while signed out.
        </p>
        {problem && <p role="alert" className={styles.error}>{problem}</p>}
        <div className={styles.row}>
          <button type="button" className={styles.ghost} onClick={() => answer(false)}>No, they aren’t</button>
          <button type="button" className={styles.primary} onClick={() => answer(true)}>Yes, they’re mine</button>
        </div>
      </div>
    </Modal>
  );
}
