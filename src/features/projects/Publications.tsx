'use client';

// Publications: the papers this grant has produced. Ones we know open in the Papers reader; the rest link to the publisher.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { localReset } from '../../lib/resetTime';
import type { ProjectPublication, ProjectSource } from '../../lib/projects/types';
import styles from '../researchers/Researchers.module.css';
import own from './Project.module.css';

const STEP = 5; // papers shown at a time

export default function Publications({ id, source }: { id: string; source: ProjectSource }) {
  const [loaded, setLoaded] = useState<{ papers: ProjectPublication[]; error: string | null } | null>(null);
  const [shown, setShown] = useState(STEP);
  const [attempt, setAttempt] = useState(0);

  // Fetches the grant's papers
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/projects/${encodeURIComponent(id)}/publications`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json().catch(() => null) as { publications?: ProjectPublication[]; error?: string } | null;
        if (!response.ok || !data?.publications) throw new Error(localReset(data?.error ?? 'Publications could not be loaded.'));
        setLoaded({ papers: data.publications, error: null });
      })
      .catch((e: unknown) => { if (!controller.signal.aborted) setLoaded({ papers: [], error: e instanceof Error ? e.message : 'Publications could not be loaded.' }); });
    return () => controller.abort();
  }, [id, attempt]);

  return (
    <section aria-labelledby="publications-title">
      <h2 id="publications-title" className={styles.sub}>Publications from this research</h2>
      {!loaded && <ul className={styles.paperList} aria-busy="true" aria-label="Loading publications">{[0, 1, 2].map((n) => <li key={n} className={styles.skeleton} />)}</ul>}
      {loaded?.error && <p role="alert" className={styles.error}>{loaded.error} <button type="button" className={styles.linkButton} onClick={() => { setLoaded(null); setAttempt((a) => a + 1); }}>Try again</button></p>}
      {loaded && !loaded.error && loaded.papers.length === 0 && <p className={styles.muted}>{source} hasn’t listed any papers from this grant yet.</p>}
      {loaded && loaded.papers.length > 0 && (
        <>
          <ul className={styles.paperList}>
            {loaded.papers.slice(0, shown).map((paper, i) => (
              <li key={paper.workId ?? `${i}-${paper.title}`} className={styles.paper}>
                <div>
                  <p className={styles.paperTitle}>{paper.title}</p>
                  <p className={styles.meta}>{[paper.year, paper.venue, paper.free && 'Free to read'].filter(Boolean).join(' · ')}</p>
                </div>
                {paper.workId
                  ? <Link href={`/papers?id=${paper.workId}&q=${encodeURIComponent(paper.title)}`} className={styles.textLink} aria-label={`Read ${paper.title} in Papers`}>Read in Papers →</Link>
                  : paper.url && <a href={paper.url} className={styles.textLink} target="_blank" rel="noopener noreferrer" aria-label={`${paper.title} at the publisher`}>Publisher page ↗</a>}
              </li>
            ))}
          </ul>
          {loaded.papers.length > shown && <button type="button" className={own.more} onClick={() => setShown((n) => n + STEP)}>Show {Math.min(STEP, loaded.papers.length - shown)} more</button>}
        </>
      )}
    </section>
  );
}
