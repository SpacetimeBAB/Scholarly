'use client';

// ClaimDrafts: asks a newly signed-in student whether email drafts written signed out on this device are theirs.
import { useState } from 'react';
import { backupDrafts, declineDrafts, draftsToClaim, dropSignedOutDrafts, mergeDrafts, replacedDrafts, updatePreferences } from '../../storage/preferences';
import { usePreferences } from '../../storage/usePreferences';
import Modal from '../../ui/Modal';
import { useSync } from '../account/syncStore';
import styles from './Researchers.module.css';

export default function ClaimDrafts() {
  const { account, researchReady } = useSync(); // waits for the drafts already on the account
  const hasAreas = usePreferences().interests.length > 0; // the area picker comes first
  const [answered, setAnswered] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const found = account && researchReady && hasAreas && answered !== account ? Object.entries(draftsToClaim(window.localStorage, account)) : [];
  const names = found.map(([, draft]) => draft.name).filter(Boolean);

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
    <Modal open={found.length > 0} title="Are these email drafts yours?">
      <div className={styles.modalBody}>
        <h2 className={styles.heading}>Are these email drafts yours?</h2>
        <p className={styles.muted}>
          Someone wrote {found.length === 1 ? 'an email draft' : `${found.length} email drafts`} on this device while signed out{names.length > 0 && `, to ${names.join(', ')}`}.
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
