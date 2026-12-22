'use client';

// PublishFlight: the moment the paper is sent off. A stand-in until the shared Earth animation from the login screen lands.
import { useEffect, useRef } from 'react';
import styles from './Profile.module.css';

export default function PublishFlight({ title, onDone }: { title: string; onDone: () => void }) {
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; }, [onDone]);
  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => done.current(), still ? 0 : 1600);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className={styles.flight} aria-hidden="true">
      <div className={styles.flightPaper}>
        <p>{title}</p>
        <span /><span /><span /><span />
      </div>
    </div>
  );
}
