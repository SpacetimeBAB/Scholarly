'use client';

// Ask: the "Anything on your mind?" box. A question finds real papers by meaning; nothing is written by AI.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Paper } from '../../lib/papers/mapper';
import { MAX_QUESTION, MIN_QUESTION } from '../../lib/papers/question';
import { localReset } from '../../lib/resetTime';
import { updatePreferences, type Preferences } from '../../storage/preferences';
import { recordProgress } from '../../storage/progress';
import { useSync } from '../account/syncStore';
import styles from './Dashboard.module.css';

const PAGE = 3;

type Answer = { question: string; papers: Paper[]; byWords: boolean };
// The last answer, in memory only, so coming back from a paper doesn't lose it or cost another search.
let last: { owner: string | null | undefined; answer: Answer; shown: number } | null = null;

export default function Ask({ prefs }: { prefs: Preferences }) {
  const owner = useSync().account;
  const kept = last && last.owner === owner ? last : null; // never another account's question
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // OpenAlex turned a search away: the student picks between trying again and matching words
  const [refused, setRefused] = useState<{ question: string; wait: number; left: number } | null>(null);
  const counting = (refused?.left ?? 0) > 0;
  const [, setVersion] = useState(0); // redraws after `last` changes
  const answer = busy ? null : kept?.answer ?? null;
  const shown = kept?.shown ?? PAGE;
  const ready = text.trim().length >= MIN_QUESTION && !busy;

  // Counts down to when "Try again" opens.
  useEffect(() => {
    if (!counting) return;
    const timer = setInterval(() => setRefused((r) => r && { ...r, left: Math.max(0, r.left - 1) }), 1000);
    return () => clearInterval(timer);
  }, [counting]);

  // Searches papers when the student asks (never while typing, since each search costs money).
  const search = async (question: string, mode?: 'words') => {
    const choosing = refused?.question === question; // trying again after a busy reply
    setBusy(true); setError(null); setRefused(null); last = null;
    try {
      const response = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, mode }) });
      // A crashed or timed-out server answers with a web page, not JSON
      const data = await response.json().catch(() => ({})) as { results?: Paper[]; matched?: 'words'; error?: string; busy?: boolean; retryAfter?: number };
      if (data.busy) {
        const wait = data.retryAfter ?? 30;
        setRefused({ question, wait, left: wait });
        return;
      }
      if (!response.ok || !data.results) throw new Error(localReset(data.error ?? 'Could not search papers.'));
      last = { owner, answer: { question, papers: data.results, byWords: data.matched === 'words' }, shown: PAGE };
      if (data.results.length && prefs.activeId) recordProgress('search', prefs.activeId); // counts once per research area, like other searches
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not search papers.');
      if (mode || choosing) setRefused({ question, wait: 0, left: 0 }); // the chosen search failed: keep both choices open
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.block} aria-labelledby="ask-title">
      <h2 id="ask-title" className="sr-only">Search papers with a question</h2>
      <form onSubmit={(event) => { event.preventDefault(); if (ready) void search(text.trim()); }} className={styles.ask}>
        <input className={styles.askInput} value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_QUESTION} name="question" autoComplete="off" placeholder="Anything on your mind?" aria-label="Anything on your mind?" />
        <button type="submit" className={styles.askSend} disabled={!ready}>{busy ? 'Searching…' : 'Search'}</button>
      </form>
      <p className={styles.meta}>Ask in your own words and get real research papers. A full question works better than a word or two.</p>
      {/* A key saved earlier for AI can still be removed; nothing uses it yet */}
      {prefs.byoKey && <p className={styles.meta}>An AI key is saved on this device. <button type="button" className={styles.linkButton} onClick={() => updatePreferences((p) => ({ ...p, byoKey: null }))}>Remove key</button></p>}
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {refused && (
        <div className={styles.answer}>
          <p role="status" className={styles.near}>OpenAlex is currently busy. {refused.wait > 0 ? `Consider trying again in about ${refused.wait} seconds, or match words (less accurate).` : 'You can try again, or match words (less accurate).'}</p>
          <div className={styles.choices}>
            <button type="button" className={styles.small} disabled={counting} onClick={() => void search(refused.question)}>{counting ? `Try again in ${refused.left}s` : 'Try again'}</button>
            <button type="button" className={styles.linkButton} onClick={() => void search(refused.question, 'words')}>Match words (less accurate)</button>
          </div>
        </div>
      )}
      <div aria-live="polite" aria-busy={busy}>
        {busy && <ul className={`${styles.list} ${styles.answer}`}>{[0, 1, 2].map((n) => <li key={n} className={styles.skeleton} />)}</ul>}
        {answer && (
          <div className={styles.answer}>
            <p className={styles.near}>{answer.papers.length ? `Papers related to “${answer.question}”` : 'No papers found. Try asking it another way.'}</p>
            {answer.byWords && <p className={styles.near}>These were matched by the words in your question, which is less accurate.</p>}
            <ul className={styles.list}>
              {answer.papers.slice(0, shown).map((p) => (
                <li key={p.id} className={styles.item}>
                  <p className={styles.itemTitle}>{p.title}</p>
                  <p className={styles.meta}>{[p.authors, p.year, p.venue].filter(Boolean).join(' · ')}</p>
                  {p.abstract && <details className={styles.abstract}><summary>Abstract</summary><p>{p.abstract}</p></details>}
                  <Link className={styles.paperLink} href={`/papers?id=${p.id}&q=${encodeURIComponent(p.title)}`} aria-label={`Read ${p.title} in Papers`}>Read in Papers →</Link>
                </li>
              ))}
            </ul>
            {shown < answer.papers.length && <button type="button" className={styles.linkButton} onClick={() => { if (last) last.shown += PAGE; setVersion((n) => n + 1); }}>Show more</button>}
          </div>
        )}
      </div>
    </section>
  );
}
