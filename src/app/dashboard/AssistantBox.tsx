'use client';

// AssistantBox: the "Anything on your mind?" AI question box (daily free limit, bring-your-own-key option).
import { useState } from 'react';
import { aiMessagesLeft, updateLocalState, todayKey, FREE_AI_MESSAGES_PER_DAY } from '../../lib/local/store';
import { useLocalState } from '../../lib/local/useLocalState';
import styles from './AssistantBox.module.css';

const KEY_STORAGE = 'scholarly.byok.v1';

export default function AssistantBox() {
  const local = useLocalState();
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [keyDraft, setKeyDraft] = useState('');
  const [hasKey, setHasKey] = useState(() => typeof window !== 'undefined' && Boolean(window.localStorage.getItem(KEY_STORAGE)));
  const left = aiMessagesLeft(local);

  async function ask() {
    const text = question.trim();
    if (!text || busy) return;
    if (left === 0 && !hasKey) { setError(`You've used today's ${FREE_AI_MESSAGES_PER_DAY} free messages. Add your own key for unlimited use, or come back tomorrow.`); return; }
    setBusy(true); setError(''); setAnswer('');
    try {
      const response = await fetch('/api/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: text }] }) });
      const data = await response.json() as { reply?: string; error?: string };
      if (!response.ok) throw new Error(data.error ?? 'The assistant could not answer.');
      setAnswer(data.reply ?? '');
      // Only a real answer uses up a free message.
      if (!hasKey) updateLocalState((state) => ({ ...state, ai: { day: todayKey(), used: (state.ai.day === todayKey() ? state.ai.used : 0) + 1 } }));
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function saveKey() {
    const value = keyDraft.trim();
    if (value.length < 8) { setError('That key looks too short.'); return; }
    window.localStorage.setItem(KEY_STORAGE, value);
    setHasKey(true); setKeyDraft(''); setError('');
  }

  function removeKey() {
    window.localStorage.removeItem(KEY_STORAGE);
    setHasKey(false);
  }

  return (
    <section className={styles.box} aria-label="Ask the assistant">
      <form onSubmit={(event) => { event.preventDefault(); void ask(); }}>
        <label htmlFor="assistant-input" className={styles.label}>Anything on your mind?</label>
        <textarea id="assistant-input" className={styles.input} value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={2000} rows={3} placeholder="Ask about a paper, a concept, or how to start a research project" />
        <div className={styles.row}>
          <button type="submit" className={styles.ask} disabled={busy || !question.trim()}>{busy ? 'Thinking...' : 'Ask'}</button>
          <span className={styles.meta} data-testid="ai-left">{hasKey ? 'Using your own key: unlimited' : `${left} of ${FREE_AI_MESSAGES_PER_DAY} free messages left today`}</span>
          <button type="button" className={styles.link} onClick={() => setShowKey((value) => !value)} aria-expanded={showKey}>Use my own key</button>
        </div>
      </form>
      {showKey && (
        <div className={styles.key}>
          <p>Scholarly never charges. Connect your own AI API key or subscription for unlimited questions. Your key is saved only in this browser on this device. It is never sent to or stored on Scholarly&apos;s servers, so anyone using this device could see it. Clear it any time.</p>
          {hasKey ? <button type="button" className={styles.link} onClick={removeKey}>Remove my saved key</button> : (
            <div className={styles.row}>
              <label htmlFor="byok" className="sr-only">API key</label>
              <input id="byok" type="password" autoComplete="off" value={keyDraft} onChange={(event) => setKeyDraft(event.target.value)} placeholder="Paste your API key" />
              <button type="button" className={styles.ask} onClick={saveKey}>Save on this device</button>
            </div>
          )}
        </div>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {answer && <div className={styles.answer} data-testid="ai-answer">{answer}</div>}
    </section>
  );
}
