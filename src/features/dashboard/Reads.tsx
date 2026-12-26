'use client';

// Reads: a three-paper preview of the recommended reads for the active area, with the way into Papers.
import Link from 'next/link';
import type { Interest } from '../../storage/preferences';
import { usePreferences } from '../../storage/usePreferences';
import { paperHref } from '../papers/PaperCard';
import { useRecommended } from '../papers/useShelf';
import styles from './Dashboard.module.css';
import { useReportLoading } from './loadingStore';

export default function Reads({ interest }: { interest: Interest | null }) {
  const { papers: found, error, retry } = useRecommended(interest, usePreferences());
  const papers = found?.slice(0, 3);
  useReportLoading('reads', Boolean(interest && !found && !error)); // the onboarding mist waits for this

  return (
    <section className={styles.block} aria-labelledby="reads-title">
      <h2 id="reads-title" className={styles.heading}>Recommended reads</h2>
      {!interest && <p className={styles.empty}>Choose a research area to see papers.</p>}
      {interest && !found && !error && <ul className={styles.list} aria-busy="true">{[0, 1, 2].map((n) => <li key={n} className={styles.skeleton} />)}</ul>}
      {interest && error && <p role="alert" className={styles.error}>{error} <button type="button" className={styles.linkButton} onClick={retry}>Try again</button></p>}
      {interest && papers && (papers.length === 0
        ? <p className={styles.empty}>No recent free papers for this area yet.</p>
        : <ul className={styles.list}>{papers.map((p) => (
          <li key={p.id} className={styles.item}>
            <Link className={`${styles.itemTitle} ${styles.titleLink}`} href={paperHref(p)}>{p.title}</Link>
            <p className={styles.meta}>{[p.authors, p.year, p.venue].filter(Boolean).join(' · ')}</p>
            {p.why && <p className={styles.reason}>{p.why}</p>}
          </li>
        ))}</ul>)}
      <Link className={styles.paperLink} href="/papers">See all in Papers →</Link>
    </section>
  );
}
