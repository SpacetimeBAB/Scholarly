'use client';

// ComposerGuide: the writing guide beside the email: six steps, the researcher's paper titles, and an invented example.
import Link from 'next/link';
import { useState } from 'react';
import { EXAMPLE, GUIDE } from './compose';
import type { Publication } from './helpers';
import styles from './Composer.module.css';

export default function ComposerGuide({ papers, onPaper }: {
  papers: Publication[]; onPaper: (paper: Publication) => void;
}) {
  const [tab, setTab] = useState<'guide' | 'example'>('guide');
  const titles = papers.filter((p, i) => p.title.trim() && papers.findIndex((o) => o.title.trim().toLowerCase() === p.title.trim().toLowerCase()) === i).slice(0, 3);

  return (
    <aside className={styles.guide} aria-label="Writing guide">
      <div className={styles.tabs}>
        {(['guide', 'example'] as const).map((t) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>{t === 'guide' ? 'Guide' : 'Example'}</button>)}
      </div>
      {tab === 'guide' ? (
        <>
          <ol className={styles.steps}>
            {GUIDE.map((g, i) => (
              <li key={g.title}>
                <strong>{i + 1}. {g.title}</strong>
                <span>{g.tip}</span>
              </li>
            ))}
          </ol>
          <p className={styles.small}><Link href="/guides/how-to-email-a-professor" target="_blank" rel="noopener">Read the full guide</Link>, with real stories of what worked and what didn’t.</p>
          {titles.length > 0 && (
            <div className={styles.titles}>
              <p>From their papers. Tap to put a title in your email:</p>
              <ul>{titles.map((p) => <li key={p.id}><button type="button" className={styles.pill} onClick={() => onPaper(p)}>{p.title}{p.year ? ` (${p.year})` : ''}</button></li>)}</ul>
            </div>
          )}
        </>
      ) : (
        // Made up to show the shape; the text lives in compose.ts
        <div className={styles.example}>
          <p className={styles.small}>An invented example. Read it for the shape, then write your own.</p>
          <p><strong>Subject:</strong> {EXAMPLE.subject}</p>
          <p>{EXAMPLE.greeting}</p>
          {EXAMPLE.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          <p>{EXAMPLE.signOff}<br />{EXAMPLE.name}</p>
        </div>
      )}
    </aside>
  );
}
