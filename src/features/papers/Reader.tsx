'use client';

// Reader: one paper inside Scholarly. The PDF when a free copy can be shown, otherwise the abstract and an honest link out.
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Paper } from '../../lib/papers/mapper';
import { addRead, getPreferences, paperNoteKey, updatePreferences } from '../../storage/preferences';
import { recordProgress } from '../../storage/progress';
import AskPanel from './AskPanel';
import Notes, { saveNote } from './Notes';
import PdfView from './PdfView';
import styles from './Papers.module.css';

const READ_AFTER_MS = 30_000; // time on screen before a paper counts as read
type State = { paper: Paper | null; readable: boolean; error: string | null };
type Panel = 'notes' | 'ask' | null;
const ZOOMS = [0.6, 0.8, 1, 1.25, 1.5, 2];
const PANEL_KEY = 'scholarly.reader.panel.v1'; // remembers that the student closed the notes

// Whether there is room for the notes beside the paper.
const WIDE = '(min-width: 901px)';
const watchWidth = (changed: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};
const notesByDefault = () => {
  try { return window.matchMedia(WIDE).matches && window.localStorage.getItem(PANEL_KEY) !== 'closed'; } catch { return false; }
};

// Whether Back would stay inside Scholarly; older browsers can only say whether there is any page to go back to.
const canGoBack = () => (window as { navigation?: { canGoBack: boolean } }).navigation?.canGoBack ?? window.history.length > 1;

export default function Reader({ id, title, aiReady }: { id: string; title: string; aiReady: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ paper: null, readable: false, error: null });
  const [attempt, setAttempt] = useState(0);
  const [pdf, setPdf] = useState<{ ready: boolean; error: string | null; attempt: number }>({ ready: false, error: null, attempt: 0 });
  const openByDefault = useSyncExternalStore(watchWidth, notesByDefault, () => false);
  const [chosen, setChosen] = useState<Panel | undefined>(undefined); // undefined until the student opens or closes it
  const panel: Panel = chosen === undefined ? (openByDefault ? 'notes' : null) : chosen;
  const [zoom, setZoom] = useState(2); // an index into ZOOMS
  const [full, setFull] = useState(false);
  // Opens or closes the notes, and remembers a close for the next paper.
  const setPanel = (next: Panel) => {
    setChosen(next);
    if (next) setFull(false); // the notes sit beside the paper, not in full screen
    try {
      if (next) window.localStorage.removeItem(PANEL_KEY);
      else window.localStorage.setItem(PANEL_KEY, 'closed');
    } catch { /* storage blocked: it opens again next time */ }
  };
  // Switches full screen on or off, keeping the page being read on screen.
  const toggleFull = useCallback(() => {
    const at = [...(body.current?.querySelectorAll('[data-page]') ?? [])].find((el) => el.getBoundingClientRect().bottom > 160);
    setFull((on) => !on);
    window.setTimeout(() => at?.scrollIntoView({ block: 'start' }), 200); // after the pages have their new width
  }, []);

  // Escape leaves full screen, and the page behind doesn't scroll meanwhile.
  useEffect(() => {
    if (!full) return;
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') toggleFull(); };
    document.addEventListener('keydown', escape);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', escape); document.body.style.overflow = ''; };
  }, [full, toggleFull]);
  const [passage, setPassage] = useState('');
  const [picked, setPicked] = useState<{ text: string; x: number; y: number } | null>(null); // the live highlight
  const body = useRef<HTMLDivElement>(null);
  const { paper, readable, error } = state;

  // Fetches the paper's details.
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      const response = await fetch(`/api/papers/${id}`, { signal: controller.signal });
      const data = await response.json().catch(() => ({})) as { paper?: Paper; readable?: boolean; error?: string };
      if (!response.ok || !data.paper) throw new Error(data.error ?? 'Paper details are temporarily unavailable.');
      setState({ paper: data.paper, readable: data.readable === true, error: null });
    })().catch((e: unknown) => {
      if (controller.signal.aborted) return;
      setState({ paper: null, readable: false, error: e instanceof Error ? e.message : 'Paper details are temporarily unavailable.' });
    });
    return () => controller.abort();
  }, [id, attempt]);

  // Counts the paper as read once it has been on screen for a while.
  const onScreen = Boolean(paper) && (!readable || pdf.ready || Boolean(pdf.error));
  const heading = paper?.title ?? title;
  useEffect(() => {
    if (!onScreen) return;
    let spent = 0;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      spent += 1000;
      if (spent < READ_AFTER_MS) return;
      window.clearInterval(timer);
      recordProgress('paper_read', id);
      // Remembered so related papers can be recommended
      try { updatePreferences((p) => addRead(p, { id, title: heading.slice(0, 200), area: p.activeId ?? '', at: new Date().toISOString() })); } catch { /* storage blocked */ }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [onScreen, id, heading]);

  // Offers "Questions?" beside whatever is highlighted inside the paper.
  useEffect(() => {
    let timer = 0;
    const look = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const selection = window.getSelection();
        const text = selection?.toString().replace(/\s+/g, ' ').trim() ?? '';
        if (!selection || selection.isCollapsed || text.length < 2 || !body.current?.contains(selection.getRangeAt(0).commonAncestorContainer)) return setPicked(null);
        const box = selection.getRangeAt(0).getBoundingClientRect();
        setPicked({ text: text.slice(0, 1200), x: Math.min(Math.max(box.left + box.width / 2, 70), window.innerWidth - 70), y: Math.min(box.bottom + 8, window.innerHeight - 52) });
      }, 200);
    };
    document.addEventListener('selectionchange', look);
    window.addEventListener('scroll', look, { passive: true });
    return () => { document.removeEventListener('selectionchange', look); window.removeEventListener('scroll', look); window.clearTimeout(timer); };
  }, []);

  const ready = useCallback(() => setPdf((p) => ({ ...p, ready: true })), []);
  const failed = useCallback((message: string) => setPdf((p) => ({ ...p, error: message })), []);
  const addQuote = (quote: string) => {
    const note = getPreferences().drafts[paperNoteKey(id)]?.text ?? '';
    try { saveNote(id, paper?.title ?? title, `${note}${note && !note.endsWith('\n') ? '\n\n' : ''}“${quote}”\n`); } catch { /* storage blocked: the Notes tab says so when typing */ }
    setPanel('notes');
  };

  const out = paper?.links.publisher ?? paper?.links.arxiv ?? paper?.links.pdf;
  const freeElsewhere = paper && !readable ? paper.links.arxiv ?? paper.links.pdf : undefined;
  const abstract = paper && (
    <section className={styles.abstractBlock}>
      <h2 className={styles.heading}>Abstract</h2>
      <p className={styles.abstract}>{paper.abstract || 'No abstract is available for this paper.'}</p>
    </section>
  );

  const reading = Boolean(paper) && readable && !pdf.error; // the PDF itself is on screen

  return (
    <main className={styles.page}>
      <div className={`panel ${styles.reader} ${panel && paper ? styles.split : ''}`}>
        <article className={styles.article} aria-busy={!paper && !error}>
          <header className={styles.head}>
            {/* A paper opened directly has nowhere to go back to */}
            <button type="button" className={styles.back} onClick={() => (canGoBack() ? router.back() : router.push('/papers'))}>← Back</button>
            <h1 className={styles.title}>{paper?.title || title || 'Paper'}</h1>
            {paper && <p className={styles.meta}>{[paper.authors, paper.year, paper.venue, paper.citedBy > 0 && `Cited ${paper.citedBy.toLocaleString('en-US')} times`].filter(Boolean).join(' · ')}</p>}
            {paper && (
              <div className={styles.headActions}>
                {out && <a className={styles.out} href={out} target="_blank" rel="noopener noreferrer">{paper.links.publisher ? 'Open on publisher site ↗' : 'Open the original ↗'}</a>}
                <button type="button" className={styles.out} onClick={() => setPanel('ask')}>Summarize this paper</button>
              </div>
            )}
          </header>
          {/* The desk the paper lies on */}
          <div ref={body} className={`${styles.desk} ${full ? styles.full : ''}`}>
            {reading && (
              <div className={styles.tools} role="toolbar" aria-label="Page view">
                <button type="button" className={styles.tool} aria-label="Zoom out" disabled={zoom === 0} onClick={() => setZoom((z) => z - 1)}>−</button>
                <button type="button" className={styles.tool} aria-label="Fit to width" onClick={() => setZoom(2)}>{Math.round(ZOOMS[zoom] * 100)}%</button>
                <button type="button" className={styles.tool} aria-label="Zoom in" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom((z) => z + 1)}>+</button>
                <button type="button" className={styles.tool} aria-pressed={full} onClick={toggleFull}>{full ? 'Exit full screen' : 'Full screen'}</button>
              </div>
            )}
            <div className={styles.body}>
              {!paper && !error && <><div className={styles.line} /><div className={styles.line} /><div className={styles.line} /></>}
              {error && <p role="alert" className={styles.error}>{error} <button type="button" className={styles.linkButton} onClick={() => { setState({ paper: null, readable: false, error: null }); setAttempt((n) => n + 1); }}>Try again</button></p>}
              {paper && !readable && (
                <div className={styles.sheetText}>
                  <p className={styles.notice} role="status">
                    {freeElsewhere
                      ? <>There is a free copy on a site that isn’t on Scholarly’s trusted list, so it can’t open inside the reader. <a href={freeElsewhere} target="_blank" rel="noopener noreferrer">Open the free copy ↗</a></>
                      : 'The full text isn’t free to show here, so this is the abstract.'}
                  </p>
                  {abstract}
                </div>
              )}
              {paper && readable && pdf.error && (
                <div className={styles.sheetText}>
                  <p role="alert" className={styles.notice}>{pdf.error} <button type="button" className={styles.linkButton} onClick={() => setPdf((p) => ({ ready: false, error: null, attempt: p.attempt + 1 }))}>Try again</button>{out && <> · <a href={paper.links.pdf ?? out} target="_blank" rel="noopener noreferrer">Open the copy ↗</a></>}</p>
                  {abstract}
                </div>
              )}
              {reading && <PdfView key={pdf.attempt} paperId={id} zoom={ZOOMS[zoom]} onReady={ready} onError={failed} />}
            </div>
          </div>
        </article>
        {panel && paper && (
          <aside id="paper-side" className={styles.side} aria-label="Notes and questions">
            <div className={styles.tabs}>
              {(['notes', 'ask'] as const).map((tab) => <button key={tab} type="button" aria-pressed={panel === tab} className={styles.tab} onClick={() => setPanel(tab)}>{tab === 'notes' ? 'Notes' : 'Ask'}</button>)}
              <button type="button" className={styles.close} aria-label="Hide notes and questions" onClick={() => setPanel(null)}>×</button>
            </div>
            {/* Both stay mounted so switching tabs loses nothing */}
            <div hidden={panel !== 'notes'}><Notes paperId={id} title={paper.title} /></div>
            <div hidden={panel !== 'ask'}><AskPanel paper={paper} passage={passage} aiReady={aiReady} onClearPassage={() => setPassage('')} onNote={addQuote} /></div>
          </aside>
        )}
      </div>
      {/* Stays in reach while scrolling a long paper */}
      {paper && !panel && <button type="button" className={styles.openPanel} aria-controls="paper-side" onClick={() => setPanel('notes')}>Notes &amp; questions</button>}
      {picked && paper && (
        // onPointerDown keeps the highlight alive while the button is pressed
        <button type="button" className={styles.questions} style={{ left: picked.x, top: picked.y }} onPointerDown={(e) => e.preventDefault()}
          onClick={() => { setPassage(picked.text); setPanel('ask'); setPicked(null); window.getSelection()?.removeAllRanges(); }}>Questions?</button>
      )}
    </main>
  );
}
