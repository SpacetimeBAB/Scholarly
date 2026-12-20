'use client';

// ResearchingMenu: "Researching: ▾" dropdown. Several areas can be active at once; the last one can't be switched off.
import { useEffect, useRef, useState } from 'react';
import { toggleActive, updatePreferences, type Preferences } from '../../storage/preferences';
import styles from './Dashboard.module.css';

export default function ResearchingMenu({ prefs, onEdit }: { prefs: Preferences; onEdit: () => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const active = prefs.interests.filter((i) => prefs.activeIds.includes(i.id));

  // Closes the menu on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  return (
    <div className={styles.researching} ref={root}>
      <span className={styles.researchingLabel}>Researching:</span>
      <button type="button" className={styles.menuButton} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}>
        {active.length ? active.map((i) => i.label).join(', ') : 'Choose an area'}
        <span aria-hidden="true" className={styles.caret}>▾</span>
      </button>
      {open && (
        <div className={styles.menu} role="group" aria-label="Research areas">
          {prefs.interests.map((i) => (
            <label key={i.id} className={styles.menuItem}>
              <input type="checkbox" checked={prefs.activeIds.includes(i.id)} onChange={() => updatePreferences((p) => toggleActive(p, i.id))} />
              <span>{i.label}</span>
            </label>
          ))}
          <hr className="divider" />
          <button type="button" className={styles.menuEdit} onClick={() => { setOpen(false); onEdit(); }}>Edit areas</button>
        </div>
      )}
    </div>
  );
}
