'use client';

// PaperSearch: results for "Looking for something specific?", matched by words, five at a time.
import { useEffect, useEffectEvent, useState } from 'react';
import { useReportLoading } from '../dashboard/loadingStore';
import type { Paper } from '../../lib/papers/mapper';
import { localReset } from '../../lib/resetTime';
import { recordProgress } from '../../storage/progress';
import PaperCard from './PaperCard';
import styles from './Papers.module.css';

const PAGE = 5;
type State = { papers: Paper[]; page: number; hasMore: boolean; loading: boolean; error: string | null };

// Fetches one page of matches.
async function fetchPage(query: string, page: number, signal?: AbortSignal) {
  const response = await fetch(`/api/papers?search=${encodeURIComponent(query)}&page=${page}&sort=relevance`, { signal });
  const data = await response.json().catch(() => ({})) as { results?: Paper[]; hasMore?: boolean; error?: string };
  if (!response.ok || !data.results) throw new Error(localReset(data.error ?? 'Could not search papers.'));
  return { results: data.results, hasMore: data.hasMore === true };
}
const message = (e: unknown) => (e instanceof Error ? e.message : 'Could not search papers.');

// The parent gives this a new key for each new search, so its state starts clean.
export default function PaperSearch({ query, areaId, onClear }: { query: string; areaId: string | null; onClear: () => void }) {
  const [state, setState] = useState<State>({ papers: [], page: 0, hasMore: false, loading: true, error: null });
  const [shown, setShown] = useState(PAGE);
  const [attempt, setAttempt] = useState(0);
  const { papers, loading, error } = state;
  useReportLoading('papers', loading); // the onboarding mist waits for this

  // Counts once per research area, like other searches. Switching area doesn't search again.
  const countSearch = useEffectEvent(() => { if (areaId) recordProgress('search', areaId); });

  // Fetches the first page of matches.
  useEffect(() => {
    const controller = new AbortController();
    fetchPage(query, 1, controller.signal).then(({ results, hasMore }) => {
      setState({ papers: results, page: 1, hasMore, loading: false, error: null });
      if (results.length) countSearch();
    }, (e: unknown) => { if (!controller.signal.aborted) setState((s) => ({ ...s, loading: false, error: message(e) })); });
    return () => controller.abort();
  }, [query, attempt]);

  // Reveals five more, fetching the next page only when these run out.
  const more = async () => {
    if (shown < papers.length) return setShown((n) => n + PAGE);
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const next = await fetchPage(query, state.page + 1);
      setState((s) => ({ papers: [...s.papers, ...next.results.filter((p) => !s.papers.some((q) => q.id === p.id))], page: s.page + 1, hasMore: next.hasMore && s.page < 3, loading: false, error: null }));
      setShown((n) => n + PAGE);
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: message(e) }));
    }
  };

  return (
    <section className={styles.shelf} aria-labelledby="results-title" aria-busy={loading}>
      <div className={styles.shelfHead}>
        <h2 id="results-title" className={styles.heading}>Results for “{query}”</h2>
        <button type="button" className={styles.linkButton} onClick={onClear}>Back to recommendations</button>
      </div>
      {!loading && !error && papers.length === 0 && <p className={styles.muted}>No papers found. Try different words.</p>}
      <ul className={styles.grid}>{papers.slice(0, shown).map((p) => <PaperCard key={p.id} paper={p} />)}</ul>
      {loading && <ul className={styles.grid} aria-hidden="true">{[0, 1, 2, 3].map((n) => <li key={n} className={styles.thumbSkeleton} />)}</ul>}
      {error && <p role="alert" className={styles.error}>{error} <button type="button" className={styles.linkButton} onClick={() => { if (state.page) void more(); else { setState((s) => ({ ...s, loading: true, error: null })); setAttempt((n) => n + 1); } }}>Try again</button></p>}
      {!loading && !error && (shown < papers.length || state.hasMore) && <button type="button" className={styles.more} onClick={() => void more()}>Show more</button>}
    </section>
  );
}
