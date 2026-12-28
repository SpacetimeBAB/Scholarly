'use client';

// ComposerGuide: the writing guide beside the email: six steps, the researcher's paper titles, and an invented example.
import { useState } from 'react';
import { GUIDE } from './compose';
import type { Publication } from './helpers';
import styles from './Composer.module.css';

export default function ComposerGuide({ step, onStep, papers, onPaper }: {
  step: number | null; onStep: (index: number) => void; papers: Publication[]; onPaper: (paper: Publication) => void;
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
                <button type="button" aria-expanded={step === i} onClick={() => onStep(i)}>
                  <strong>{i + 1}. {g.title}</strong>
                  {step === i && <span>{g.tip}</span>}
                </button>
              </li>
            ))}
          </ol>
          {titles.length > 0 && (
            <div className={styles.titles}>
              <p>From their papers, tap to add:</p>
              <ul>{titles.map((p) => <li key={p.id}><button type="button" className={styles.pill} onClick={() => onPaper(p)}>{p.title}{p.year ? ` (${p.year})` : ''}</button></li>)}</ul>
            </div>
          )}
        </>
      ) : (
        // Made up to show the shape; the student, school and paper are not real
        <div className={styles.example}>
          <p className={styles.small}>An invented example. Read it for the shape, then write your own.</p>
          <p><strong>Subject:</strong> High school student: a question about your pollinator counts</p>
          <p>Good afternoon Dr. Okafor,</p>
          <p>My name is Sam Rivera, and I am a junior at Lakeview High School. I have spent two summers logging insects in our school garden and I can work with spreadsheets and a little Python.</p>
          <p>I read your 2025 paper on night pollinators in city parks. I did not expect streetlights to change which moths visited.</p>
          <p>I wondered whether warmer-colored bulbs would change that. Our garden has both kinds nearby, so I could help collect counts for a small comparison.</p>
          <p>Would you have 20 minutes to talk? I am free weekdays after 3:30. If this is not a fit, I would be grateful for another name.</p>
          <p>Thank you for your time,<br />Sam Rivera</p>
        </div>
      )}
    </aside>
  );
}
