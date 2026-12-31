'use client';

// Modal: shared native <dialog> with the frosted-glass look (glass is reserved for modals and the floating nav).
import { useEffect, useRef } from 'react';
import styles from './Modal.module.css';

export default function Modal({ open, title, onClose, scene = false, seeThrough = false, large = false, wide = false, children }: { open: boolean; title: string; onClose?: () => void; scene?: boolean; seeThrough?: boolean; large?: boolean; wide?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  // Opens and closes the native dialog to match the `open` prop.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} className={scene ? styles.scene : large ? `${styles.dialog} ${styles.large}` : wide ? `${styles.dialog} ${styles.wide}` : styles.dialog} aria-label={title} data-see-through={seeThrough || undefined} onCancel={(e) => { if (e.target !== e.currentTarget) return; e.preventDefault(); onClose?.(); }} /* a dialog opened inside this one handles its own Escape */ /* Escape never closes natively: the parent closes it through `open` */
      // A second Escape can close it anyway, so a dialog that should still be open is handed back or reopened
      onClose={() => { if (!open || ref.current?.open) return; if (onClose) onClose(); else ref.current?.showModal(); }}>
      {open ? children : null}
    </dialog>
  );
}
