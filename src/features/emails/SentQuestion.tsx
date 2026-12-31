'use client';

// SentQuestion: Scholarly can't see whether an email left the student's mail app, so it asks.
import styles from './Emails.module.css';

export default function SentQuestion({ question, yes, onYes, onNo }: { question: string; yes: string; onYes: () => void; onNo: () => void }) {
  return (
    <div className={styles.question} role="group" aria-label={question}>
      <p role="status">{question}</p>
      <button type="button" className={styles.primary} onClick={onYes}>{yes}</button>
      <button type="button" className={styles.ghost} onClick={onNo}>Not yet</button>
    </div>
  );
}
