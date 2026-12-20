'use client';

// ViewSwitch: the People / Map switch from the sketch. One highlight slides between the two options (transform only).
import styles from './Researchers.module.css';

export type View = 'people' | 'map';

export default function ViewSwitch({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  return (
    <div className={styles.switch} role="radiogroup" aria-label="View">
      <span className={styles.switchMark} aria-hidden="true" style={{ transform: view === 'people' ? 'translateX(0)' : 'translateX(100%)' }} />
      {(['people', 'map'] as const).map((v) => (
        <button key={v} type="button" role="radio" aria-checked={view === v} className={styles.switchOption} onClick={() => onChange(v)}>
          {v === 'people' ? 'People' : 'Map'}
        </button>
      ))}
    </div>
  );
}
