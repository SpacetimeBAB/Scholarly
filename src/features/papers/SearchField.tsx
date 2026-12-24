// SearchField: the Papers search bar, suggesting up to two papers as the student types.
import { useEffect, useState, type KeyboardEvent } from 'react';
import { SUGGEST_MIN, type Suggestion } from '../../lib/papers/suggest';
import styles from './Papers.module.css';

const DEBOUNCE_MS = 300;
type Props = { value: string; onChange: (value: string) => void; onPick: (paper: Suggestion) => void };

// Fetches suggestions once typing pauses. A failure shows none, since Search still works without them.
function useSuggestions(text: string, wanted: boolean) {
  const [found, setFound] = useState<Suggestion[]>([]);
  const query = wanted && text.trim().length >= SUGGEST_MIN ? text.trim() : '';
  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/papers/suggest?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then(async (response) => setFound(response.ok ? ((await response.json()) as { results: Suggestion[] }).results : []))
        .catch(() => { if (!controller.signal.aborted) setFound([]); });
    }, DEBOUNCE_MS);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);
  return query ? found : [];
}

export default function SearchField({ value, onChange, onPick }: Props) {
  const [typing, setTyping] = useState(false); // only what the student types opens the list, not a search already filled in
  const [active, setActive] = useState(-1);
  const suggestions = useSuggestions(value, typing);
  const open = suggestions.length > 0;
  const close = () => { setTyping(false); setActive(-1); };
  const pick = (paper: Suggestion) => { close(); onPick(paper); };

  // Arrows move through the suggestions, Enter opens the chosen one (or searches), Escape closes them.
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter') {
      if (open && active >= 0 && suggestions[active]) { e.preventDefault(); pick(suggestions[active]); } else close();
    } else if (!open) return;
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      // -1 is the typed text itself
      setActive((i) => ((i + 1 + step + suggestions.length + 1) % (suggestions.length + 1)) - 1);
    }
  };

  return (
    <>
      <input className={styles.searchInput} type="search" name="q" value={value} maxLength={100} autoComplete="off" placeholder="Looking for something specific?" aria-label="Search papers"
        role="combobox" aria-expanded={open} aria-controls="paper-suggestions" aria-autocomplete="list" aria-activedescendant={open && active >= 0 ? `paper-suggestion-${active}` : undefined}
        onChange={(e) => { setTyping(true); setActive(-1); onChange(e.target.value); }} onKeyDown={onKeyDown} onBlur={close} />
      <ul id="paper-suggestions" role="listbox" aria-label="Suggested papers" className={styles.suggestions} hidden={!open}>
        {suggestions.map((paper, n) => (
          <li key={paper.id} id={`paper-suggestion-${n}`} role="option" aria-selected={n === active} className={styles.suggestion}
            onMouseDown={(e) => e.preventDefault()} onClick={() => pick(paper)}>
            <span className={styles.suggestionTitle}>{paper.title}</span>
            {paper.authors && <span className={styles.suggestionMeta}>{paper.authors}</span>}
          </li>
        ))}
      </ul>
    </>
  );
}
