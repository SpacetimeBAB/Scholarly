// SearchField: the Papers search bar. As the student types it completes their search and suggests up to two papers.
import { useEffect, useState, type KeyboardEvent } from 'react';
import { SUGGEST_MIN, type Suggestion } from '../../lib/papers/suggest';
import styles from './Papers.module.css';

const DEBOUNCE_MS = 180;
type Props = { value: string; onChange: (value: string) => void; onSearch: (value: string) => void; onPick: (paper: Suggestion) => void };
type Found = { completion: string | null; results: Suggestion[] };
const NOTHING: Found = { completion: null, results: [] };

// Fetches suggestions once typing pauses. A failure shows none, since Search still works without them.
function useSuggestions(text: string, wanted: boolean) {
  const [found, setFound] = useState<Found>(NOTHING);
  const query = wanted && text.trim().length >= SUGGEST_MIN ? text.trim() : '';
  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/papers/suggest?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then(async (response) => setFound(response.ok ? (await response.json()) as Found : NOTHING))
        .catch(() => { if (!controller.signal.aborted) setFound(NOTHING); });
    }, DEBOUNCE_MS);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);
  // Forgets them once the list is put away, so an earlier search's papers never flash up under new words.
  if (!query && found !== NOTHING) setFound(NOTHING);
  return query ? found : NOTHING;
}

export default function SearchField({ value, onChange, onSearch, onPick }: Props) {
  const [typing, setTyping] = useState(false); // only what the student types opens the list, not a search already filled in
  const [active, setActive] = useState(-1);
  const { completion, results } = useSuggestions(value, typing);
  const typed = value.trim();
  const open = typing && typed.length >= SUGGEST_MIN; // opens at once with the typed words, before any suggestion arrives
  // The part that finishes the typed words; it drops away as soon as they stop matching.
  const rest = completion?.toLowerCase().startsWith(typed.toLowerCase()) ? completion.slice(typed.length) : '';
  const rows = open ? results.length + 1 : 0; // the completed line, then the papers
  const close = () => { setTyping(false); setActive(-1); };
  const pick = (paper: Suggestion) => { close(); onPick(paper); };
  const searchLine = () => { close(); onSearch(rest ? completion! : typed); };
  const choose = (row: number) => (row === 0 ? searchLine() : pick(results[row - 1]));

  // Arrows move through the rows, Enter takes the chosen one (or searches what is typed), Escape closes them.
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter') {
      if (active >= 0 && active < rows) { e.preventDefault(); choose(active); } else close();
    } else if (!open) return;
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      // -1 is the typed text itself
      setActive((i) => ((i + 1 + step + rows + 1) % (rows + 1)) - 1);
    }
  };

  return (
    <>
      <input className={styles.searchInput} type="search" name="q" value={value} maxLength={100} autoComplete="off" placeholder="Looking for something specific?" aria-label="Search papers"
        role="combobox" aria-expanded={open} aria-controls="paper-suggestions" aria-autocomplete="list" aria-activedescendant={open && active >= 0 ? `paper-suggestion-${active}` : undefined}
        onChange={(e) => { setTyping(true); setActive(-1); onChange(e.target.value); }} onKeyDown={onKeyDown} onBlur={close} />
      <ul id="paper-suggestions" role="listbox" aria-label="Search suggestions" className={styles.suggestions} hidden={!open}>
        {/* The typed words, finished into a search once the suggestion arrives */}
        <li id="paper-suggestion-0" role="option" aria-selected={active === 0} className={styles.typed} onMouseDown={(e) => e.preventDefault()} onClick={searchLine}>
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></svg>
          <span className={styles.suggestionTitle}>{typed}<strong>{rest}</strong></span>
        </li>
        {results.map((paper, n) => (
          <li key={paper.id} id={`paper-suggestion-${n + 1}`} role="option" aria-selected={active === n + 1} className={styles.suggestion}
            onMouseDown={(e) => e.preventDefault()} onClick={() => pick(paper)}>
            <span className={styles.suggestionTitle}>{paper.title}</span>
            {paper.authors && <span className={styles.suggestionMeta}>{paper.authors}</span>}
          </li>
        ))}
      </ul>
    </>
  );
}
