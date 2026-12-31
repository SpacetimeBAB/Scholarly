'use client';

// ZoomControl: the magnifying glass in the bottom left that slides open to zoom the paper, like the logo's menu.
import { useRef, useState } from 'react';
import styles from './Papers.module.css';

export default function ZoomControl({ percent, canOut, canIn, onOut, onFit, onIn }: {
  percent: number; canOut: boolean; canIn: boolean; onOut: () => void; onFit: () => void; onIn: () => void;
}) {
  const [open, setOpen] = useState(false);
  const touch = useRef(false);

  return (
    <div className={`${styles.zoom} ${open ? styles.zoomOpen : ''}`} role="toolbar" aria-label="Page zoom"
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOpen(true); }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setOpen(false); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); } }}>
      <button type="button" className={styles.tool} aria-label="Zoom" aria-expanded={open}
        onPointerDown={(e) => { touch.current = e.pointerType !== 'mouse'; }}
        onClick={() => { setOpen((o) => (touch.current ? !o : true)); touch.current = false; }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg>
      </button>
      <span className={styles.zoomSteps}>
        <button type="button" className={styles.tool} aria-label="Zoom out" disabled={!canOut} onClick={onOut}>−</button>
        <button type="button" className={styles.tool} aria-label="Fit to width" onClick={onFit}>{percent}%</button>
        <button type="button" className={styles.tool} aria-label="Zoom in" disabled={!canIn} onClick={onIn}>+</button>
      </span>
    </div>
  );
}
