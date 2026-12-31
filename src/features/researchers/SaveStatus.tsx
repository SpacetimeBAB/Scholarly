// SaveStatus: the small "Saving…" spinner that turns into a checkmark, at the bottom right of the email composer.
import type { SaveState } from '../account/syncStore';
import styles from './Researchers.module.css';

const FAILED = 'Couldn’t save to your account. It’s on this device, and we’ll keep trying.';

export default function SaveStatus({ account, state }: { account: string | null; state: SaveState }) {
  const shown: SaveState = account ? state : 'saved'; // signed out, the browser copy is saved as they type
  const label = shown === 'failed' ? FAILED : shown === 'saving' ? 'Saving…' : account ? 'Saved' : 'Saved on this device only';
  return (
    <>
      <p className={`${styles.saveState} ${shown === 'failed' ? styles.saveFailed : ''}`} aria-hidden="true">
        {shown === 'saving' && <span className={styles.spinner} />}
        {shown === 'saved' && <svg className={styles.check} viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 4.8" pathLength={1} /></svg>}
        {label}
      </p>
      {/* Screen readers hear the result, not each pause in typing */}
      <span role="status" className="sr-only">{shown === 'saving' ? '' : label}</span>
    </>
  );
}
