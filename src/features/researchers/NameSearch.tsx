'use client';

// NameSearch: the "find a researcher by name" bar on the Researchers screen, with suggestions as the student types.
import { useEffect, useState, type KeyboardEvent } from 'react';
import { NAME_MAX, NAME_MIN, type AuthorMatch } from '../../lib/recommendations/authors';
import papers from '../papers/Papers.module.css';
import styles from './Researchers.module.css';

const DEBOUNCE_MS = 180;
type Answer = { query: string; results: AuthorMatch[]; error: string | null };

// Fetches matching researchers once typing pauses. An answer only counts for the words it was asked about.
function useMatches(query: string, attempt: number) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/researchers/suggest?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error(response.status === 429 ? 'Too many searches. Wait a minute, then try again.' : 'Name search is unavailable right now.');
          setAnswer({ query, results: ((await response.json()) as { results: AuthorMatch[] }).results, error: null });
        })
        .catch((e: unknown) => {
          if (!controller.signal.aborted) setAnswer({ query, results: [], error: e instanceof TypeError ? 'Name search is unavailable right now.' : (e as Error).message });
        });
    }, DEBOUNCE_MS);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, attempt]);
  return { answer: answer?.query === query ? answer : null, retry: () => { setAnswer(null); } };
}

type Props = { value: string; onChange: (value: string) => void; onPick: (match: AuthorMatch) => void; onClear: () => void; startOpen?: boolean };

export default function NameSearch({ value, onChange, onPick, onClear, startOpen = false }: Props) {
  const [typing, setTyping] = useState(startOpen); // only typing opens the list, not a name already picked (or a name handed over by a project page)
  const [active, setActive] = useState(-1);
  const [attempt, setAttempt] = useState(0);
  const typed = value.trim();
  const open = typing && typed.length >= NAME_MIN;
  const { answer, retry } = useMatches(open ? typed : '', attempt);
  const results = answer?.results ?? [];
  const close = () => { setTyping(false); setActive(-1); };
  const pick = (match: AuthorMatch) => { close(); onPick(match); };

  // Arrows move through the names, Enter opens the chosen one (or the first), Escape closes the list.
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      const match = results[active] ?? results[0];
      if (open && match) pick(match);
      else if (typed.length >= NAME_MIN) setTyping(true);
    } else if (e.key === 'Escape') { e.preventDefault(); if (open) close(); else onClear(); }
    else if (open && results.length > 0 && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i < 0 && step < 0 ? results.length - 1 : (i + step + results.length) % results.length));
    }
  };

  return (
    <div className={styles.nameSearch} role="search">
      <input className={`${papers.searchInput} ${styles.nameInput}`} type="search" value={value} maxLength={NAME_MAX} autoComplete="off" spellCheck={false}
        placeholder="Find a researcher by name" aria-label="Search researchers by name"
        role="combobox" aria-expanded={open} aria-controls="researcher-suggestions" aria-autocomplete="list" aria-activedescendant={open && results[active] ? `researcher-suggestion-${active}` : undefined}
        onChange={(e) => { setTyping(true); setActive(-1); onChange(e.target.value); }} onKeyDown={onKeyDown} onBlur={close} />
      {value && <button type="button" className={styles.clearName} aria-label="Clear name search" onMouseDown={(e) => e.preventDefault()} onClick={() => { close(); onClear(); }}>×</button>}
      {/* Suggestions: name, then affiliation and paper count so people with the same name can be told apart */}
      <div className={`${papers.suggestions} ${styles.nameList}`} hidden={!open}>
        <ul id="researcher-suggestions" role="listbox" aria-label="Researcher suggestions">
          {results.map((match, n) => (
            <li key={match.id} id={`researcher-suggestion-${n}`} role="option" aria-selected={active === n} className={papers.suggestion}
              onMouseDown={(e) => e.preventDefault()} onClick={() => pick(match)}>
              <span className={papers.suggestionTitle}>{match.name}</span>
              <span className={papers.suggestionMeta}>{[match.affiliation || 'Affiliation not listed', `${match.works.toLocaleString('en-US')} ${match.works === 1 ? 'paper' : 'papers'}`].join(' · ')}</span>
            </li>
          ))}
        </ul>
        <p className={styles.nameStatus} role="status">
          {!answer ? 'Searching…' : answer.error ?? (results.length === 0 ? `No researchers named “${typed}”. Check the spelling or try the full name.` : '')}
          {answer?.error && <> <button type="button" className={styles.linkButton} onMouseDown={(e) => e.preventDefault()} onClick={() => { retry(); setAttempt((a) => a + 1); }}>Try again</button></>}
        </p>
      </div>
    </div>
  );
}
