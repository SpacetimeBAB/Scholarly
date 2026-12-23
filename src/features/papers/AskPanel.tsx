'use client';

// AskPanel: asks the AI about a highlighted passage, or to summarize the paper. Until a provider is connected it says so.
import { useState } from 'react';
import { MAX_MESSAGE_CHARS } from '../../lib/ai/provider';
import type { Paper } from '../../lib/papers/mapper';
import { AI_DAILY_LIMIT, aiRemaining, isTerm, spendAiMessage, updatePreferences } from '../../storage/preferences';
import { usePreferences } from '../../storage/usePreferences';
import styles from './Papers.module.css';

type Turn = { asked: string; answer: string };

export default function AskPanel({ paper, passage, aiReady, onClearPassage, onNote }: {
  paper: Paper; passage: string; aiReady: boolean; onClearPassage: () => void; onNote: (quote: string) => void;
}) {
  const prefs = usePreferences();
  const left = aiRemaining(prefs);
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noted, setNoted] = useState('');

  // Sends one request; a message is only counted when an answer comes back.
  const ask = async (asked: string, content: string, term?: string) => {
    setBusy(true); setError(null);
    try {
      const response = await fetch('/api/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: content.slice(0, MAX_MESSAGE_CHARS) }] }) });
      const data = await response.json().catch(() => ({})) as { reply?: string; error?: string };
      if (!response.ok || !data.reply) throw new Error(data.error ?? 'The AI could not answer right now.');
      spendAiMessage();
      setTurns((list) => [...list, { asked, answer: data.reply! }]);
      setQuestion('');
      // A short highlighted term that has now been explained can show up on the homepage
      if (term && isTerm(term)) updatePreferences((p) => (p.terms.some((t) => t.toLowerCase() === term.toLowerCase()) ? p : { ...p, terms: [...p.terms, term] }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The AI could not answer right now.');
    } finally {
      setBusy(false);
    }
  };

  const blocked = !aiReady || busy || left === 0;
  const about = `Paper: "${paper.title}".`;
  const askPassage = () => ask(question.trim() || `What does “${passage}” mean?`,
    `Explain this to a high school student in plain words. ${about} Highlighted: "${passage}". ${question.trim()}`, passage);

  return (
    <div className={styles.tabBody}>
      {passage ? (
        <>
          <blockquote className={styles.quote}>{passage}</blockquote>
          <div className={styles.quoteActions}>
            <button type="button" className={styles.linkButton} onClick={() => { onNote(passage); setNoted(passage); }} disabled={noted === passage}>{noted === passage ? 'Added to notes' : 'Add to notes'}</button>
            <button type="button" className={styles.linkButton} onClick={onClearPassage}>Clear</button>
          </div>
        </>
      ) : <p className={styles.muted}>Highlight any passage in the paper to ask about it.</p>}
      {!aiReady && <p className={styles.notice} role="status">AI explanations aren’t switched on yet. You can still highlight passages and save them to your notes.</p>}
      {aiReady && (
        <form className={styles.askForm} onSubmit={(e) => { e.preventDefault(); if (!blocked && (passage || question.trim())) void (passage ? askPassage() : ask(question.trim(), `${about} Abstract: ${paper.abstract.slice(0, 1200)} Question from a high school student: ${question.trim()}`)); }}>
          <label className={styles.label} htmlFor="paper-question">Your question</label>
          <textarea id="paper-question" className={styles.textarea} rows={3} maxLength={500} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={passage ? 'Leave empty to ask what it means' : 'Ask about this paper'} />
          <div className={styles.askButtons}>
            <button type="submit" className={styles.primary} disabled={blocked || !(passage || question.trim())}>{busy ? 'Thinking…' : 'Ask'}</button>
            <button type="button" className={styles.ghost} disabled={blocked || !paper.abstract} onClick={() => void ask('Summarize this paper', `Summarize this paper for a high school student, from its abstract. ${about} Abstract: ${paper.abstract}`)}>Summarize paper</button>
          </div>
          <p className={styles.muted}>{left} of {AI_DAILY_LIMIT} AI messages left today. Answers come from AI and can be wrong.</p>
        </form>
      )}
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <div aria-live="polite">
        {turns.map((turn, i) => (
          <div key={i} className={styles.turn}>
            <p className={styles.label}>{turn.asked}</p>
            <p>{turn.answer}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
