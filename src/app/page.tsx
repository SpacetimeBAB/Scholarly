'use client';

// Home: a page that looks like a scientific paper you can't read yet; scribbles turn into real words from your field as you use Scholarly.
import { useEffect } from 'react';
import Link from 'next/link';
import PillNav from '@/components/PillNav';
import Decipher from '@/components/Decipher';
import { getSupabaseClient } from '../../lib/supabase/client';
import { buildHeroLines, decipheredFraction, fieldFor, founderMessageUnlocked } from '../lib/hero/decipher';
import { recordProgress } from '../lib/local/store';
import { useLocalState } from '../lib/local/useLocalState';
import styles from './page.module.css';

export default function Home() {
  const local = useLocalState();

  // Counts "has an account" once, as the first step of deciphering.
  useEffect(() => {
    void getSupabaseClient().auth.getUser().then(({ data: { user } }) => {
      if (user && local.progress.account === 0) recordProgress('account');
    });
  }, [local.progress.account]);

  const field = fieldFor(local.activeArea);
  const fraction = decipheredFraction(local.progress);
  const lines = buildHeroLines(field, fraction);
  const founderUnlocked = founderMessageUnlocked(local.progress);

  return (
    <>
      <PillNav />
      <main className={styles.paper}>
        <div className={styles.sheet} aria-hidden="true">
          {/* Scribble lines: unread tokens are blurred gibberish, deciphered ones are real field words */}
          {lines.map((line, row) => (
            <p key={row} className={styles.scribbleLine}>
              {line.map((word, column) => (
                <span key={column} className={word.real ? styles.real : styles.scribble}>{word.text} </span>
              ))}
            </p>
          ))}
        </div>
        <section className={styles.title}>
          <h1 className={styles.heroTitle}><Decipher text="Scholarly" duration={900} /></h1>
          <p className={styles.heroSub}>Where students become <strong>scholars</strong>.</p>
          <p className={styles.heroNote} data-testid="hero-progress">{Math.round(fraction * 100)}% of this page deciphered</p>
          <Link href="/dashboard" className={styles.join}>Join us to understand all of this jargon</Link>
        </section>
        {founderUnlocked && (
          <section className={styles.founder} data-testid="founder-message">
            <p>You&apos;ve learnt so much in this journey. Us at Scholarly couldn&apos;t be prouder to be a stepping stone to such a future scientist.</p>
            <p className={styles.signature}>Jeremías, founder</p>
          </section>
        )}
      </main>
    </>
  );
}
