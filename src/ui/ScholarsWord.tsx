'use client';

// ScholarsWord: the word "scholars" arriving. On Home, "students" turns into it; on the login card it softly appears.
// Plays once per visit to the site, then becomes plain text.
import { useEffect, useState } from 'react';
import styles from './ScholarsWord.module.css';

export type Intro = 'turn' | 'appear' | 'sweep'; // 'sweep' is the Home page reading itself in
export const INTRO_MS = 1850; // Home: page reads in, then the word turns; other Home motion waits for both

const played = new Set<Intro>(); // only ever filled in the browser, so server and first load agree

/** True when this screen should still play its intro. Fixed for as long as the caller stays on screen. */
export function useIntro(intro: Intro): boolean {
  const [play] = useState(() => !played.has(intro));
  useEffect(() => { played.add(intro); }, [intro]);
  return play;
}

// Both words are eight letters with the same first and last one, so only the six between change.
const letters = (word: string, className: string, onLast?: () => void) => [...word].map((letter, i) => (
  i === 0 || i === word.length - 1
    ? <span key={i} className={styles.still}>{letter}</span>
    : <span key={i} className={className} style={{ animationDelay: `calc(var(--intro-wait, 0ms) + ${350 + i * 70}ms)` }} onAnimationEnd={i === word.length - 2 ? onLast : undefined}>{letter}</span>
));

export default function ScholarsWord({ intro, className = '' }: { intro: Intro; className?: string }) {
  const play = useIntro(intro);
  const [done, setDone] = useState(false);
  if (!play || done) return <span className={className}>scholars</span>;
  return (
    <span className={`${styles.word} ${className}`}>
      {/* Screen readers get the finished word; the moving copies are decoration */}
      <span className="sr-only">scholars</span>
      {intro === 'appear' ? (
        <span aria-hidden="true" className={styles.appear} onAnimationEnd={() => setDone(true)}>scholars</span>
      ) : (
        <span aria-hidden="true">
          <span className={styles.next}>{letters('scholars', styles.in, () => setDone(true))}</span>
          <span className={styles.old}>{letters('students', styles.out)}</span>
        </span>
      )}
    </span>
  );
}
