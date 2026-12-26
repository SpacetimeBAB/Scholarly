'use client';

// ViewSwitch: the People / Map switch from the sketch. One highlight slides between the two options (transform only).
import styles from './Researchers.module.css';

export type View = 'people' | 'map';

const VIEWS: ReadonlyArray<readonly [View, string]> = [['people', 'People'], ['map', 'Map']];

export default function ViewSwitch({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  return <Switch label="View" options={VIEWS} value={view} onChange={onChange} />;
}

// Switch: any two choices with the same sliding highlight (Papers uses it too).
export function Switch<T extends string>({ label, options, value, onChange }: { label: string; options: ReadonlyArray<readonly [T, string]>; value: T; onChange: (value: T) => void }) {
  return (
    <div className={styles.switch} role="radiogroup" aria-label={label}>
      <span className={styles.switchMark} aria-hidden="true" style={{ transform: value === options[0][0] ? 'translateX(0)' : 'translateX(100%)' }} />
      {options.map(([option, name]) => (
        <button key={option} type="button" role="radio" aria-checked={value === option} className={styles.switchOption} onClick={() => onChange(option)}>{name}</button>
      ))}
    </div>
  );
}
