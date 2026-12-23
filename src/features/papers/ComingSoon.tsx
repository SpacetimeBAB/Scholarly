'use client';

// ComingSoon: one paper's real title, authors and abstract, until the in-site reader is built.
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { Paper } from '../../lib/papers/mapper';
import styles from './Papers.module.css';

type State = { paper: Paper | null; error: string | null };

// Whether Back would stay inside Scholarly; older browsers can only say whether there is any page to go back to.
const canGoBack = () => (window as { navigation?: { canGoBack: boolean } }).navigation?.canGoBack ?? window.history.length > 1;

// The original, preferring a free copy.
const original = ({ links }: Paper) => links.arxiv ?? links.pdf ?? links.publisher;

export default function ComingSoon({ id, title }: { id: string | null; title: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ paper: null, error: null });
  const { paper, error } = state;

  // Fetches the paper's details.
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    (async () => {
      const response = await fetch(`/api/papers/${id}`, { signal: controller.signal });
      const data = await response.json().catch((e: unknown) => { if (controller.signal.aborted) throw e; return {}; }) as { paper?: Paper; error?: string };
      if (!response.ok || !data.paper) throw new Error(data.error ?? 'Paper details are temporarily unavailable.');
      setState({ paper: data.paper, error: null });
    })().catch((e: unknown) => {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setState({ paper: null, error: e instanceof Error ? e.message : 'Paper details are temporarily unavailable.' });
    });
    return () => controller.abort();
  }, [id]);

  const href = paper && original(paper);
  return (
    <main className={styles.page}>
      <article className={`panel ${styles.paper}`} aria-busy={Boolean(id) && !paper && !error}>
        {/* A paper opened directly has nowhere to go back to */}
        <button type="button" className={styles.back} onClick={() => (canGoBack() ? router.back() : router.push('/dashboard'))}>← Back</button>
        <h1 className={styles.title}>{paper?.title.replace(/<[^>]*>/g, '') || title || 'Paper'}</h1>
        {paper && <p className={styles.meta}>{[paper.authors, paper.year, paper.venue].filter(Boolean).join(' · ')}</p>}
        <p className={styles.soon} role="status">The reader is coming soon.</p>
        {id && !paper && !error && <><div className={styles.skeleton} /><div className={styles.skeleton} /></>}
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {paper && (
          <>
            <h2 className={styles.heading}>Abstract</h2>
            <p className={styles.abstract}>{paper.abstract.length >= 1200 ? `${paper.abstract}…` : paper.abstract || 'No abstract is available for this paper.'}</p>
            {href && <a className={styles.original} href={href} target="_blank" rel="noopener noreferrer">Open the original ↗</a>}
          </>
        )}
      </article>
    </main>
  );
}
