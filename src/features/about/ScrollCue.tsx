'use client';
// The quiet "Scroll ↓" under the opening, the same as Home's story: it goes once the visitor has scrolled.
import { useSyncExternalStore } from 'react';
import styles from './About.module.css';

const watch = (changed: () => void) => {
  window.addEventListener('scroll', changed, { passive: true });
  return () => window.removeEventListener('scroll', changed);
};
const scrolled = () => window.scrollY > 8;

export default function ScrollCue() {
  const gone = useSyncExternalStore(watch, scrolled, () => false);
  return <p className={styles.cue} data-gone={gone || undefined} aria-hidden="true">Scroll <span>↓</span></p>;
}
