'use client';

// Ask: the "Anything on your mind?" box. A question finds real papers by meaning; nothing is written by AI.
import { useState } from 'react';
import type { Paper } from '../../lib/papers/mapper';
import { MAX_QUESTION, MIN_QUESTION } from '../../lib/papers/question';
import { updatePreferences, type Preferences } from '../../storage/preferences';
import { recordProgress } from '../../storage/progress';
import styles from './Dashboard.module.css';

const PAGE = 5;

// Where a result opens, preferring a free copy. The Papers screen will take over from these outside links.
function paperLink({ links }: Paper): { href: string; label: string } | null {
  if (links.arxiv) return { href: links.arxiv, label: 'Read on arXiv' };
  if (links.pdf) return { href: links.pdf, label: 'Free PDF' };
  return links.publisher ? { href: links.publisher, label: 'View paper' } : null;
}

export default function Ask({ prefs }: { prefs: Preferences }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState<{ question: string; papers: Paper[] } | null>(null);
  const [shown, setShown] = useState(PAGE);
  const ready = text.trim().length >= MIN_QUESTION && !busy;

  // Searches papers when the student submits (never while typing, since each search costs money).
  const search = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    const question = text.trim();
    setBusy(true); setError(null); setAnswer(null);
    try {
      const response = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question }) });
      const data = await response.json() as { results?: Paper[]; error?: string };
      if (!response.ok || !data.results) throw new Error(data.error ?? 'Could not search papers.');
      setAnswer({ question, papers: data.results });
      setShown(PAGE);
      if (data.results.length && prefs.activeId) recordProgress('search', prefs.activeId); // counts once per research area, like other searches
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not search papers.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.block} aria-labelledby="ask-title">
      <h2 id="ask-title" className="sr-only">Search papers with a question</h2>
      <form onSubmit={search} className={styles.ask}>
        <input className={styles.askInput} value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_QUESTION} name="question" autoComplete="off" placeholder="Anything on your mind?" aria-label="Anything on your mind?" />
        <button type="submit" className={styles.askSend} disabled={!ready}>{busy ? 'Searching…' : 'Search'}</button>
      </form>
      <p className={styles.meta}>Ask in your own words and get real research papers. A full question works better than a word or two.</p>
      {/* A key saved earlier for AI can still be removed; nothing uses it yet */}
      {prefs.byoKey && <p className={styles.meta}>An AI key is saved on this device. <button type="button" className={styles.linkButton} onClick={() => updatePreferences((p) => ({ ...p, byoKey: null }))}>Remove key</button></p>}
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <div aria-live="polite" aria-busy={busy}>
        {busy && <ul className={`${styles.list} ${styles.answer}`}>{[0, 1, 2].map((n) => <li key={n} className={styles.skeleton} />)}</ul>}
        {answer && (
          <div className={styles.answer}>
            <p className={styles.near}>{answer.papers.length ? `Papers related to “${answer.question}”` : 'No papers found. Try asking it another way.'}</p>
            <ul className={styles.list}>
              {answer.papers.slice(0, shown).map((p) => {
                const link = paperLink(p);
                return (
                  <li key={p.id} className={styles.item}>
                    <p className={styles.itemTitle}>{p.title}</p>
                    <p className={styles.meta}>{[p.authors, p.year, p.venue].filter(Boolean).join(' · ')}</p>
                    {p.abstract && <details className={styles.abstract}><summary>Abstract</summary><p>{p.abstract}</p></details>}
                    {link && <a className={styles.paperLink} href={link.href} target="_blank" rel="noopener noreferrer" aria-label={`${link.label}: ${p.title}`}>{link.label} ↗</a>}
                  </li>
                );
              })}
            </ul>
            {shown < answer.papers.length && <button type="button" className={styles.linkButton} onClick={() => setShown((n) => n + PAGE)}>Show {Math.min(PAGE, answer.papers.length - shown)} more</button>}
          </div>
        )}
      </div>
    </section>
  );
}
