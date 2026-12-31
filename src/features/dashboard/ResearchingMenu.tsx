'use client';

// ResearchingMenu: "Researching: ▾" dropdown. Several areas can be saved, but only one is active (radio choice).
import { useEffect, useRef, useState } from 'react';
import { setActive, updatePreferences, type Preferences } from '../../storage/preferences';
import styles from './Dashboard.module.css';

export default function ResearchingMenu({ prefs, onEdit, children }: { prefs: Preferences; onEdit: () => void; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const active = prefs.interests.find((i) => i.id === prefs.activeId) ?? null;

  // Closes the menu on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    // The "Your emails" pill shares this row, so pressing it closes the menu too
    const away = (e: MouseEvent) => { const at = e.target as Element; if (!root.current?.contains(at) || at.closest('[aria-haspopup="dialog"]')) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  return (
    <div className={styles.researching} ref={root}>
      <span className={styles.researchingLabel}>Researching:</span>
      <button type="button" className={styles.menuButton} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}>
        {active ? active.label : 'Choose an area'}
        <span aria-hidden="true" className={styles.caret}>▾</span>
      </button>
      {open && (
        <div className={styles.menu} role="radiogroup" aria-label="Research areas">
          {prefs.interests.map((i) => (
            <label key={i.id} className={styles.menuItem}>
              <input type="radio" name="research-area" checked={prefs.activeId === i.id} onChange={() => updatePreferences((p) => setActive(p, i.id))} />
              <span>{i.label}</span>
            </label>
          ))}
          <hr className="divider" />
          <button type="button" className={styles.menuEdit} onClick={() => { setOpen(false); onEdit(); }}>Edit areas</button>
        </div>
      )}
      {children}
    </div>
  );
}
