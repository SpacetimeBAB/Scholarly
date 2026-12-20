'use client';

// Reads: "recommended reads", the most-cited foundational papers for the active research area.
import { useEffect, useState } from 'react';
import type { Interest } from '../../storage/preferences';
import type { Paper } from '../../lib/papers/mapper';
import { useSignedIn } from '../../lib/auth/useSignedIn';
import styles from './Dashboard.module.css';

type State = { key: string; error: string | null; papers: Paper[] };
const MAX_PAPERS = 5;

export default function Reads({ interest }: { interest: Interest | null }) {
  const [state, setState] = useState<State | null>(null);
  const signedIn = useSignedIn();
  const key = interest?.id ?? '';
  const current = state?.key === key ? state : null; // a result only counts for the area it was fetched for

  // Fetches foundational papers for the active area.
  useEffect(() => {
    if (!interest) return;
    const controller = new AbortController();
    (async () => {
      const response = await fetch(`/api/papers/foundational?interest=${encodeURIComponent(interest.label)}`, { signal: controller.signal });
      const data = await response.json() as { results?: Paper[]; error?: string };
      if (!response.ok) throw new Error(data.error ?? 'Could not load papers.');
      setState({ key, error: null, papers: (data.results ?? []).slice(0, MAX_PAPERS) });
    })().catch((e: unknown) => {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setState({ key, error: e instanceof Error ? e.message : 'Could not load papers.', papers: [] });
    });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <section className={styles.block} aria-labelledby="reads-title">
      <h2 id="reads-title" className={styles.heading}>Recommended reads</h2>
      {!interest && <p className={styles.empty}>Choose a research area to see papers.</p>}
      {interest && !current && <ul className={styles.list} aria-busy="true">{[0, 1, 2].map((n) => <li key={n} className={styles.skeleton} />)}</ul>}
      {interest && current?.error && <p role="alert" className={styles.error}>{current.error}</p>}
      {interest && current && !current.error && (current.papers.length === 0
        ? <p className={styles.empty}>Research area too specific. Try a broader one.</p>
        : <ul className={styles.list}>{current.papers.map((p) => (
          <li key={p.id} className={styles.item}>
            <p className={styles.itemTitle}>{p.title}</p>
            <p className={styles.meta}>{[p.authors, p.year, p.venue].filter(Boolean).join(' · ')}</p>
            {/* Signed in: real citation count (a one-line AI reason joins it once the assistant is connected) */}
            {signedIn && p.citedBy > 0 && <p className={styles.reason}>Cited {p.citedBy.toLocaleString('en-US')} times</p>}
          </li>
        ))}</ul>)}
    </section>
  );
}
