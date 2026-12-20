'use client';

// Assistant: the "Anything on your mind?" box. 5 free messages a day; the student's own key stays in this browser.
import { useState } from 'react';
import { aiRemaining, AI_DAILY_LIMIT, spendAiMessage, updatePreferences, type Preferences } from '../../storage/preferences';
import styles from './Dashboard.module.css';

type Message = { role: 'user' | 'assistant'; content: string };

export default function Assistant({ prefs }: { prefs: Preferences }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keyOpen, setKeyOpen] = useState(false);
  const [keyDraft, setKeyDraft] = useState('');
  const left = aiRemaining(prefs);
  const unlimited = false; // a saved key lifts the limit only once a provider can use it (none is connected yet)

  // Sends the question to our assistant endpoint and shows the real answer or the real error.
  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    const question = text.trim();
    if (!question || busy || (!unlimited && left === 0)) return;
    const next: Message[] = [...messages, { role: 'user', content: question }];
    setBusy(true); setError(null);
    try {
      const response = await fetch('/api/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: next.slice(-10) }) });
      const data = await response.json() as { reply?: string; error?: string };
      if (!response.ok || !data.reply) throw new Error(data.error ?? 'The assistant could not answer.');
      setMessages([...next, { role: 'assistant', content: data.reply }]);
      setText('');
      if (!unlimited) spendAiMessage();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The assistant could not answer.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.block} aria-labelledby="assistant-title">
      <h2 id="assistant-title" className="sr-only">Ask a question</h2>
      <form onSubmit={send} className={styles.ask}>
        <input className={styles.askInput} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} name="question" autoComplete="off" placeholder="Anything on your mind?" aria-label="Anything on your mind?" disabled={!unlimited && left === 0} />
        <button type="submit" className={styles.askSend} disabled={busy || !text.trim() || (!unlimited && left === 0)}>{busy ? 'Thinking…' : 'Ask'}</button>
      </form>
      <p className={styles.meta}>
        {`${left} of ${AI_DAILY_LIMIT} free messages left today.`}{' '}
        <button type="button" className={styles.linkButton} onClick={() => setKeyOpen((o) => !o)}>{prefs.byoKey ? 'Change key' : 'Use your own key'}</button>
      </p>
      {keyOpen && (
        <div className={styles.keyBox}>
          <label htmlFor="byo-key" className={styles.meta}>Your AI key</label>
          <input id="byo-key" name="byo-key" type="password" autoComplete="off" spellCheck={false} className={styles.keyInput} value={keyDraft} onChange={(e) => setKeyDraft(e.target.value)} placeholder={prefs.byoKey ? 'Saved on this device' : 'Paste your key'} />
          <p className={styles.meta}>Kept only in this browser, never on our servers, and used once the assistant is connected. Anyone using this device could read it, so only use a device you trust.</p>
          <div className={styles.row}>
            <button type="button" className={styles.small} disabled={!keyDraft.trim()} onClick={() => { updatePreferences((p) => ({ ...p, byoKey: keyDraft.trim() })); setKeyDraft(''); setKeyOpen(false); }}>Save key</button>
            {prefs.byoKey && <button type="button" className={styles.linkButton} onClick={() => { updatePreferences((p) => ({ ...p, byoKey: null })); setKeyOpen(false); }}>Remove key</button>}
          </div>
        </div>
      )}
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {messages.length > 0 && (
        <ol className={styles.thread} aria-live="polite">
          {messages.map((m, i) => <li key={i} className={m.role === 'user' ? styles.mine : styles.theirs}>{m.content}</li>)}
        </ol>
      )}
    </section>
  );
}
