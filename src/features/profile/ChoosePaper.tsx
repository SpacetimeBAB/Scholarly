'use client';

// ChoosePaper: shown when this device and the account hold two different drafts. The student picks which to keep.
import { useState } from 'react';
import type { Paper } from '../../storage/profile';
import Modal from '../../ui/Modal';
import { choosePaper } from '../account/engine';
import { useSync } from '../account/syncStore';
import { titleOf } from './latex';
import styles from './Profile.module.css';

const when = (iso: string | null) => (iso ? `Edited ${new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Edit time unknown');
const opening = ({ profile, figures }: Paper) => {
  const abstract = profile.abstract.trim();
  const start = abstract.length > 90 ? `${abstract.slice(0, 90)}…` : abstract || 'No abstract yet';
  return `${start} · ${figures.length} ${figures.length === 1 ? 'picture' : 'pictures'}`;
};

export default function ChoosePaper() {
  const { choice } = useSync();
  const [problem, setProblem] = useState('');

  function keep(which: 'device' | 'account') {
    setProblem('');
    choosePaper(which).catch(() => setProblem('This browser is out of space, so nothing was changed.'));
  }

  return (
    <Modal open={choice !== null} title="Which draft do you want to keep?">
      {choice && (
        <div className={styles.dialog}>
          <h2>Which draft do you want to keep?</h2>
          <p>This device and your account have different versions. The other one is kept as a backup on this device.</p>
          {([['device', 'On this device', choice.device, choice.deviceAt], ['account', 'On your account', choice.account, choice.accountAt]] as const).map(([which, label, paper, at]) => (
            <section key={which} className={styles.version}>
              <p><strong>{label}</strong> · {when(at)}</p>
              <p>{titleOf(paper.profile)}</p>
              <p>{opening(paper)}</p>
              <button type="button" className={styles.ghost} onClick={() => keep(which)}>Keep the one {label.toLowerCase()}</button>
            </section>
          ))}
          {problem && <p role="alert">{problem}</p>}
        </div>
      )}
    </Modal>
  );
}
