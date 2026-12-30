'use client';
// The sent-emails picture: shown whole, and a click or tap opens it big in a window for a closer look.
import Image from 'next/image';
import { useState } from 'react';
import Modal from '../../ui/Modal';
import styles from './About.module.css';

const SRC = '/images/about/sent-emails.jpg';
const ALT = 'A list of my sent emails to professors, with their names blurred out. The subjects read “High School Student Inquiry: Volunteer Research Assistant Opportunities”.';

export default function EmailsFigure() {
  const [open, setOpen] = useState(false);
  return (
    <figure data-reveal>
      <button type="button" className={styles.emails} onClick={() => setOpen(true)} aria-label="Real sent emails: open the picture bigger">
        <Image src={SRC} alt={ALT} width={1595} height={841} sizes="(max-width: 900px) 100vw, 600px" unoptimized />
        <span className={styles.enlarge} aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m20 20-4.9-4.9M10.5 8v5M8 10.5h5" /></svg>
          Enlarge
        </span>
      </button>
      <figcaption className={styles.shotCap}>Real sent emails</figcaption>
      <Modal open={open} title="Real sent emails" onClose={() => setOpen(false)} large>
        <div className={styles.viewer}>
          <div className={styles.viewerHead}>
            <h2>Real sent emails</h2>
            <button type="button" className={styles.viewerClose} onClick={() => setOpen(false)} autoFocus>Close</button>
          </div>
          <div className={styles.viewerBody}><Image src={SRC} alt={ALT} width={1595} height={841} unoptimized /></div>
        </div>
      </Modal>
    </figure>
  );
}
