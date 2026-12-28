'use client';

// AskPanel: asks the AI about a highlighted passage, or to summarize the paper. Until AI is switched on it says so.
// AI needs an account that passed the age and Terms steps; anyone can still highlight and take notes.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ANSWER_MAX, PASSAGE_MAX, QUESTION_MAX, questionWords, type PaperSource, type Turn } from '../../lib/ai/paperPrompt';
import type { Paper } from '../../lib/papers/mapper';
import { AI_DAILY_LIMIT, aiRemaining, isTerm, spendAiMessage, updatePreferences } from '../../storage/preferences';
import { usePreferences } from '../../storage/usePreferences';
import { useMember } from '../researchers/useMember';
import { askWithOwnKey } from './ownKey';
import styles from './Papers.module.css';

type Shown = Turn & { label: string; note?: string; chat: boolean }; // chat: part of the conversation sent with follow-ups
const fromWhat = (source: PaperSource) => (source === 'full' ? 'From the full paper.' : 'From the abstract only.');

export default function AskPanel({ paper, passage, typed, summarize, aiReady, onTaken, onClearPassage, onNote }: {
  paper: Paper; passage: string; typed: string; summarize: boolean; aiReady: boolean; onTaken: () => void; onClearPassage: () => void; onNote: (quote: string, question?: string) => string | null;
}) {
  const prefs = usePreferences();
  const member = useMember();
  const canAsk = aiReady && member === 'member';
  const left = aiRemaining(prefs);
  const ownKey = prefs.byoKey;
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState<Shown[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noted, setNoted] = useState('');
  const [keyDraft, setKeyDraft] = useState('');
  const spent = !ownKey && left === 0; // a student's own key has no daily allowance here
  const [noteProblem, setNoteProblem] = useState('');
  const noteKey = `${passage}\n${aiReady ? '' : typed}`; // the same passage with a new question can be added again

  const history = () => turns.filter((t) => t.chat).slice(-5).map(({ asked, answer }) => ({ asked, answer: answer.slice(0, ANSWER_MAX) }));

  // Calls Scholarly's server; a message is only counted when a new answer was made.
  const viaScholarly = async (body: object) => {
    const response = await fetch(`/api/papers/${paper.id}/ai`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => ({})) as { reply?: string; source?: PaperSource; saved?: boolean; error?: string };
    if (!response.ok || !data.reply) throw new Error(data.error ?? 'The AI could not answer right now.');
    if (!data.saved) spendAiMessage();
    return { reply: data.reply, source: data.source ?? 'abstract', saved: data.saved === true };
  };

  const run = async (work: () => Promise<void>) => {
    setBusy(true); setError(null);
    try { await work(); }
    catch (e) { setError(e instanceof Error ? e.message : 'The AI could not answer right now.'); }
    finally { setBusy(false); }
  };

  const summary = () => run(async () => {
    let result: { reply: string; source: PaperSource; saved: boolean };
    if (ownKey) {
      // A summary someone already had made is free, so it is used before spending the student's money
      const found = await fetch(`/api/papers/${paper.id}/ai`).then((r) => r.json()).catch(() => null) as { saved?: { summary: string; source: PaperSource } | null } | null;
      result = found?.saved ? { reply: found.saved.summary, source: found.saved.source, saved: true } : { ...await askWithOwnKey(ownKey, paper, { kind: 'summary' }), saved: false };
    } else result = await viaScholarly({ kind: 'summary' });
    const asked = 'Summarize this paper';
    setTurns((list) => [...list, { label: asked, asked, answer: result.reply, chat: false, note: `${result.saved ? 'Saved summary. ' : ''}${fromWhat(result.source)}` }]);
  });

  const ask = (words: string) => run(async () => {
    const asked = { question: words.slice(0, QUESTION_MAX), passage: passage.slice(0, PASSAGE_MAX), history: history() };
    const result = ownKey ? await askWithOwnKey(ownKey, paper, { kind: 'ask', ...asked }) : await viaScholarly({ kind: 'ask', ...asked });
    setTurns((list) => [...list, { label: asked.question || `What does “${passage}” mean?`, asked: questionWords(asked.question, asked.passage), answer: result.reply, chat: true, note: fromWhat(result.source) }]);
    setQuestion('');
    // A short highlighted term that has now been explained can show up on the homepage
    if (passage && isTerm(passage)) updatePreferences((p) => (p.terms.some((t) => t.toLowerCase() === passage.toLowerCase()) ? p : { ...p, terms: [...p.terms, passage] }));
  });

  // A question typed on the paper, or the Summarize button above it, is carried out as soon as this panel has it.
  useEffect(() => {
    if ((!typed && !summarize) || !aiReady || member === 'checking') return;
    const timer = window.setTimeout(() => {
      onTaken();
      if (typed) setQuestion(typed);
      if (busy || member !== 'member') return;
      if (!typed) void summary(); // even with no messages left: a saved summary is free
      else if (!spent) void ask(typed);
    }, 0);
    return () => window.clearTimeout(timer);
  });

  const blocked = !canAsk || busy || spent;

  return (
    <div className={styles.tabBody}>
      {passage ? (
        <>
          <blockquote className={styles.quote}>{passage}</blockquote>
          {/* Without AI the typed question is kept here, and goes into the notes with the passage */}
          {!aiReady && typed && <p className={styles.label}>{typed}</p>}
          <div className={styles.quoteActions}>
            <button type="button" className={styles.linkButton} onClick={() => { const problem = onNote(passage, aiReady ? undefined : typed || undefined); setNoteProblem(problem ?? ''); if (!problem) setNoted(noteKey); }} disabled={noted === noteKey}>{noted === noteKey ? 'Added to notes' : 'Add to notes'}</button>
            <button type="button" className={styles.linkButton} onClick={onClearPassage}>Clear</button>
          </div>
          {noteProblem && <p role="alert" className={styles.error}>{noteProblem}</p>}
        </>
      ) : <p className={styles.muted}>Highlight any passage in the paper to ask about it.</p>}
      {!aiReady && <p className={styles.notice} role="status">AI explanations aren’t switched on yet. You can still highlight passages and save them to your notes.</p>}
      {aiReady && (member === 'out' || member === 'unfinished') && (
        <div className={styles.notice}>
          <p><strong>{member === 'out' ? 'Sign up to use AI' : 'Finish signing up to use AI'}</strong></p>
          <p>{member === 'out' ? 'It’s free.' : 'One quick question first.'}</p>
          <div className={styles.askButtons}>
            {member === 'out'
              ? <><Link href="/login?mode=signup" className={styles.linkButton}>Sign up</Link><Link href="/login?mode=login" className={styles.linkButton}>Log in</Link></>
              : <Link href="/login/age?next=/papers" className={styles.linkButton}>Continue</Link>}
          </div>
        </div>
      )}
      {canAsk && (
        <form className={styles.askForm} onSubmit={(e) => { e.preventDefault(); if (!blocked && (passage || question.trim())) void ask(question.trim()); }}>
          <label className={styles.label} htmlFor="paper-question">Your question</label>
          <textarea id="paper-question" className={styles.textarea} rows={3} maxLength={QUESTION_MAX} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={passage ? 'Leave empty to ask what it means' : 'Ask about this paper'} />
          <div className={styles.askButtons}>
            <button type="submit" className={styles.primary} disabled={blocked || !(passage || question.trim())}>{busy ? 'Thinking…' : 'Ask'}</button>
            {/* Not blocked by the allowance: a saved summary costs nothing */}
            <button type="button" className={styles.ghost} disabled={busy} onClick={() => void summary()}>Summarize paper</button>
          </div>
          <p className={styles.muted}>{ownKey ? 'Using your own key.' : `${left} of ${AI_DAILY_LIMIT} AI messages left today.`} Answers come from AI and can be wrong.</p>
        </form>
      )}
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <div aria-live="polite">
        {busy && <p className={styles.muted}>Thinking…</p>}
        {turns.map((turn, i) => (
          <div key={i} className={styles.turn}>
            <p className={styles.label}>{turn.label}</p>
            <p>{turn.answer}</p>
            {turn.note && <p className={styles.muted}>{turn.note}</p>}
          </div>
        ))}
      </div>
      {/* The student's own key: kept in this browser only */}
      {canAsk && (
        <details className={styles.ownKey}>
          <summary>{ownKey ? 'Your own key is saved on this device' : 'Use your own Anthropic key'}</summary>
          <p className={styles.muted}>It stays in this browser and is sent only to Anthropic, which bills it. Scholarly will never charge you.</p>
          {ownKey ? (
            <button type="button" className={styles.linkButton} onClick={() => updatePreferences((p) => ({ ...p, byoKey: null }))}>Remove key</button>
          ) : (
            <form className={styles.keyForm} onSubmit={(e) => { e.preventDefault(); const value = keyDraft.trim(); if (value) { updatePreferences((p) => ({ ...p, byoKey: value })); setKeyDraft(''); } }}>
              <input className={styles.searchInput} type="password" autoComplete="off" spellCheck={false} value={keyDraft} onChange={(e) => setKeyDraft(e.target.value)} aria-label="Your Anthropic API key" placeholder="sk-ant-…" />
              <button type="submit" className={styles.ghost} disabled={!keyDraft.trim()}>Save</button>
            </form>
          )}
        </details>
      )}
    </div>
  );
}
