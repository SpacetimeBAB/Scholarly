'use client';

// Sends one given paper off into space: it shrinks from where it sits on screen, lands on the globe, then flies away.
import { useEffect, useRef, type ReactNode } from 'react';
import Earth from './Earth';
import styles from './PaperLaunch.module.css';

type Props = {
  /** The paper to launch (any element, for example a copy of the student's profile page). */
  paper: ReactNode;
  /** Where the paper is on screen now (element.getBoundingClientRect()). Defaults to a centred page. */
  from?: DOMRect | null;
  /** Read out to screen readers while the animation plays. */
  label?: string;
  /** Called once, when the paper is gone (or the student presses Escape). Unmount the component here. */
  onDone: () => void;
};

export default function PaperLaunch({ paper, from, label = 'Publishing your paper', onDone }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; }, [onDone]);

  // Runs the launch once the overlay is open.
  useEffect(() => {
    const box = dialog.current;
    const page = sheet.current;
    if (!box || !page) return;
    if (!box.open) box.showModal();

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = from?.width || Math.min(560, vw - 32);
    const height = Math.min(from?.height || width * 1.3, vh * 0.9);
    const left = from ? from.left : (vw - width) / 2;
    const top = from ? Math.min(Math.max(from.top, 16), vh - height - 16) : (vh - height) / 2;
    Object.assign(page.style, { width: `${width}px`, height: `${height}px`, left: `${left}px`, top: `${top}px` });

    // Offsets that move the sheet's centre to a given point on screen.
    const to = (x: number, y: number) => `translate(${x - (left + width / 2)}px, ${y - (top + height / 2)}px)`;
    const small = Math.min(150 / width, 190 / height);
    const landed = `${to(vw / 2, vh / 2)} scale(${small}) rotate(-6deg)`;

    let finished = false;
    const finish = () => { if (!finished) { finished = true; done.current(); } };

    // Reduced motion: show the paper resting on the globe for a moment, without any movement.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      page.style.transform = landed;
      const timer = window.setTimeout(finish, 1400);
      box.addEventListener('close', finish, { once: true });
      return () => { window.clearTimeout(timer); box.removeEventListener('close', finish); };
    }

    const flight = page.animate(
      [
        { transform: 'translate(0px, 0px) scale(1) rotate(0deg)', opacity: 1, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' },
        { offset: 0.42, transform: landed, opacity: 1, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
        // a small dip before take-off
        { offset: 0.56, transform: `${to(vw / 2 - 18, vh / 2 + 26)} scale(${small * 0.94}) rotate(-12deg)`, opacity: 1, easing: 'cubic-bezier(0.5, 0, 0.9, 0.4)' },
        { transform: `${to(vw + 120, -140)} scale(${small * 0.25}) rotate(28deg)`, opacity: 0.6 },
      ],
      { duration: 2100, fill: 'forwards' },
    );
    flight.onfinish = finish;
    box.addEventListener('close', finish, { once: true });
    return () => { flight.onfinish = null; flight.cancel(); box.removeEventListener('close', finish); };
  }, [from]);

  return (
    <dialog ref={dialog} className={styles.overlay} aria-label={label}>
      <Earth />
      <div ref={sheet} className={styles.sheet} inert>{paper}</div>
      <p className="sr-only" role="status">{label}</p>
    </dialog>
  );
}
