'use client';

// Modal: shared native <dialog> with the frosted-glass look (glass is reserved for modals and the floating nav).
import { useEffect, useRef } from 'react';
import styles from './Modal.module.css';

export default function Modal({ open, title, onClose, children }: { open: boolean; title: string; onClose?: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  // Opens and closes the native dialog to match the `open` prop.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} className={styles.dialog} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose?.(); }} /* Escape never closes natively: the parent closes it through `open` */>
      {open ? children : null}
    </dialog>
  );
}
