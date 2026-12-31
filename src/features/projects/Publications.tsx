'use client';

// Publications: the papers this grant has produced. Ones we know open in the Papers reader; the rest link to the publisher.
import Link from 'next/link';
import { useState } from 'react';
import { useReply } from '../../lib/client/useReply';
import type { ProjectPublication, ProjectSource } from '../../lib/projects/types';
import styles from '../researchers/Researchers.module.css';
import own from './Project.module.css';

const STEP = 5; // papers shown at a time

const list = (reply: { publications?: ProjectPublication[] }) => reply.publications;

export default function Publications({ id, source }: { id: string; source: ProjectSource }) {
  const [shown, setShown] = useState(STEP);
  // Fetches the grant's papers
  const { data: papers, error, retry } = useReply<ProjectPublication[]>(`/api/projects/${encodeURIComponent(id)}/publications`, { fallback: 'Publications could not be loaded.', read: list });

  return (
    <section aria-labelledby="publications-title">
      <h2 id="publications-title" className={styles.sub}>Publications from this research</h2>
      {!papers && !error && <ul className={styles.paperList} aria-busy="true" aria-label="Loading publications">{[0, 1, 2].map((n) => <li key={n} className={styles.skeleton} />)}</ul>}
      {error && <p role="alert" className={styles.error}>{error} <button type="button" className={styles.linkButton} onClick={retry}>Try again</button></p>}
      {papers?.length === 0 && <p className={styles.muted}>{source} hasn’t listed any papers from this grant yet.</p>}
      {papers && papers.length > 0 && (
        <>
          <ul className={styles.paperList}>
            {papers.slice(0, shown).map((paper, i) => (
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
          {papers.length > shown && <button type="button" className={own.more} onClick={() => setShown((n) => n + STEP)}>Show {Math.min(STEP, papers.length - shown)} more</button>}
        </>
      )}
    </section>
  );
}
