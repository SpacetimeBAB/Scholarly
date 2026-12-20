'use client';

// Reads: "recommended reads", the most-cited foundational papers for each active research area.
import { useEffect, useState } from 'react';
import type { Interest } from '../../storage/preferences';
import type { Paper } from '../../lib/papers/mapper';
import styles from './Dashboard.module.css';

type State = { key: string; error: string | null; papers: Paper[] };
const MAX_AREAS = 3; // each active area costs one request, so only the first few are queried

export default function Reads({ interests }: { interests: Interest[] }) {
  const [state, setState] = useState<State | null>(null);
  const key = interests.map((i) => i.id).join('|');
  const current = state?.key === key ? state : null; // a result only counts for the areas it was fetched for

  // Fetches foundational papers for each active area and interleaves them.
  useEffect(() => {
    if (!interests.length) return;
    const controller = new AbortController();
    Promise.all(interests.slice(0, MAX_AREAS).map(async (interest) => {
      const response = await fetch(`/api/papers/foundational?interest=${encodeURIComponent(interest.label)}`, { signal: controller.signal });
      const data = await response.json() as { results?: Paper[]; error?: string };
      if (!response.ok) throw new Error(data.error ?? 'Could not load papers.');
      return data.results ?? [];
    })).then((lists) => {
      const seen = new Set<string>();
      const papers: Paper[] = [];
      for (let i = 0; papers.length < 6 && lists.some((l) => i < l.length); i++) {
        for (const list of lists) if (list[i] && !seen.has(list[i].id) && papers.length < 6) { seen.add(list[i].id); papers.push(list[i]); }
      }
      setState({ key, error: null, papers });
    }).catch((e: unknown) => {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setState({ key, error: e instanceof Error ? e.message : 'Could not load papers.', papers: [] });
    });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <section className={styles.block} aria-labelledby="reads-title">
      <h2 id="reads-title" className={styles.heading}>Recommended reads</h2>
      {!interests.length && <p className={styles.empty}>Choose a research area to see papers.</p>}
      {interests.length > 0 && !current && <ul className={styles.list} aria-busy="true">{[0, 1, 2].map((n) => <li key={n} className={styles.skeleton} />)}</ul>}
      {current?.error && interests.length > 0 && <p role="alert" className={styles.error}>{current.error}</p>}
      {current && !current.error && interests.length > 0 && (current.papers.length === 0
        ? <p className={styles.empty}>No papers found for these areas yet.</p>
        : <ul className={styles.list}>{current.papers.map((p) => (
          <li key={p.id} className={styles.item}>
            <p className={styles.itemTitle}>{p.title}</p>
            <p className={styles.meta}>{[p.authors, p.year, p.venue].filter(Boolean).join(' · ')}</p>
          </li>
        ))}</ul>)}
    </section>
  );
}
