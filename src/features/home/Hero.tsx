'use client';

// Hero: the homepage "scientific paper". Unread text is scribbles; real words from the visitor's field appear as they use Scholarly.
import Link from 'next/link';
import { useMemo } from 'react';
import { deciphered, founderUnlocked } from '../../storage/progress';
import { useProgress } from '../../storage/useProgress';
import Scramble from '../../ui/Scramble';
import { buildPaper, type Token } from './layout';
import { SCRIBBLE_HEIGHT, scribblePath } from './scribble';
import styles from './Hero.module.css';

function Scribble({ token }: { token: Token }) {
  return (
    <svg className={styles.scribble} width={token.width} height={SCRIBBLE_HEIGHT} viewBox={`0 0 ${token.width} ${SCRIBBLE_HEIGHT}`} aria-hidden="true">
      <path d={scribblePath(token.width, token.seed)} />
    </svg>
  );
}

export default function Hero() {
  const progress = useProgress();
  const fraction = deciphered(progress);
  const lines = useMemo(() => buildPaper(progress.field, fraction), [progress.field, fraction]);
  const titleAfter = 4; // the title and tagline sit between scribble lines, like the sketch

  const renderLine = (index: number) => (
    <div key={lines[index].id} className={styles.line} aria-hidden="true">
      {lines[index].tokens.map((token) => token.kind === 'word'
        ? <span key={token.id} className={styles.word}>{token.text}</span>
        : <Scribble key={token.id} token={token} />)}
    </div>
  );

  return (
    <main className={styles.page}>
      <section className={`panel ${styles.paper}`} aria-label="Scholarly">
        {lines.slice(0, titleAfter).map((_, i) => renderLine(i))}
        <h1 className={styles.title}><Scramble text="Scholarly" duration={700} /></h1>
        <p className={styles.tagline}><Scramble text="Where students become scholars" duration={900} /></p>
        {lines.slice(titleAfter).map((_, i) => renderLine(titleAfter + i))}
        <hr className="divider" />
        <Link href="/research" className={styles.join}>Join us to understand all of this jargon</Link>
      </section>
      {founderUnlocked(progress) && (
        <section className={`panel ${styles.founder}`} aria-label="A note from the founder">
          <p>You&apos;ve learnt so much on this journey. Us at Scholarly couldn&apos;t be prouder to be a stepping stone to such a future scientist.</p>
          <p className={styles.sign}>Jeremías Branger, founder</p>
        </section>
      )}
    </main>
  );
}
