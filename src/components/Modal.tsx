'use client';

import { useEffect, useRef } from 'react';
import styles from './Modal.module.css';

type ModalProps = {
  open: boolean;
  title: string;
  labelledBy?: string;
  onClose: () => void;
  children: React.ReactNode;
};

export default function Modal({ open, title, labelledBy, onClose, children }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      triggerRef.current = document.activeElement as HTMLElement | null;
      dialog.showModal();
      const firstFocusable = dialog.querySelector<HTMLElement>('input, button, select, textarea, [tabindex]:not([tabindex="-1"])');
      firstFocusable?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function close() {
    if (dialogRef.current?.open) dialogRef.current.close();
    onClose();
    triggerRef.current?.focus();
  }

  function handleCancel(event: React.SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    close();
  }

  function handleClick(event: React.MouseEvent<HTMLDialogElement>) {
    if (event.target === dialogRef.current) close();
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.modal}
      aria-labelledby={labelledBy}
      onCancel={handleCancel}
      onClick={handleClick}
    >
      <div className={styles.card}>
        <div className={styles.header}>
          <h2 id={labelledBy}>{title}</h2>
          <button className={styles.close} type="button" onClick={close} aria-label={`Close ${title}`}>×</button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
