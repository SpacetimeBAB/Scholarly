'use client';

// Tags: keyword and skill chips with an "add" blank at the end.
import { useState } from 'react';
import Blank from './Blank';
import styles from './Profile.module.css';

export default function Tags({ items, onChange, addLabel, suggestions = [] }: {
  items: string[]; onChange: (items: string[]) => void; addLabel: string; suggestions?: string[];
}) {
  const [draft, setDraft] = useState('');
  const has = (word: string) => items.some((i) => i.toLowerCase() === word.toLowerCase());

  function add(word: string) {
    const clean = word.trim();
    if (clean && !has(clean) && items.length < 20) onChange([...items, clean]);
    setDraft('');
  }

  return (
    <ul className={styles.tags}>
      {items.map((item) => (
        <li key={item} className={styles.tag}>
          {item}
          <button type="button" aria-label={`Remove ${item}`} onClick={() => onChange(items.filter((i) => i !== item))}>×</button>
        </li>
      ))}
      <li className={styles.tagAdd} onBlur={() => add(draft)}>
        <Blank label={addLabel} value={draft} onChange={setDraft} onEnter={() => add(draft)} placeholder={`+ ${addLabel.toLowerCase()}`} maxLength={40} />
      </li>
      {/* One-tap suggestions taken from the research areas the student already picked */}
      {suggestions.filter((s) => !has(s)).map((s) => (
        <li key={s}><button type="button" className={styles.suggestion} onClick={() => add(s)}>+ {s}</button></li>
      ))}
    </ul>
  );
}
