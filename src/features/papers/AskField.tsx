'use client';

// AskField: the "Questions?" field that appears under a highlight, for typing a question about it.
import { useEffect, useState, type ReactNode } from 'react';
import styles from './Papers.module.css';

export type Picked = { text: string; x: number; y: number; range: Range };

export default function AskField({ picked, onAsk, onClose, children }: { picked: Picked; onAsk: (question: string) => void; onClose: () => void; children?: ReactNode }) {
  const [question, setQuestion] = useState('');
  const [active, setActive] = useState(false);

  // Keeps the passage visibly marked while the student types (focusing a field drops the browser's own highlight).
  useEffect(() => {
    if (!active || !('highlights' in CSS)) return;
    const asking = new Highlight(picked.range);
    asking.priority = 1; // over a coloured highlight
    CSS.highlights.set('asking', asking);
    return () => { CSS.highlights.delete('asking'); };
  }, [active, picked.range]);

  return (
    <form data-ask-field className={styles.questions} style={{ left: picked.x, top: picked.y }}
      onSubmit={(e) => { e.preventDefault(); onAsk(question.trim()); }}
      onFocus={() => setActive(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget) && !question.trim()) onClose(); }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
      <input className={styles.questionInput} value={question} maxLength={500} onChange={(e) => setQuestion(e.target.value)} placeholder="Questions?" aria-label="Your question about the highlighted text" enterKeyHint="send" />
      <button type="submit" className={styles.questionSend} aria-label="Ask">↑</button>
      {children}
    </form>
  );
}
