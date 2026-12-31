'use client';

// Reader: one paper inside Scholarly. The PDF when a free copy can be shown, otherwise the abstract and an honest link out.
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type MouseEvent } from 'react';
import type { Paper } from '../../lib/papers/mapper';
import { areaOfPaper } from '../../lib/papers/recommend';
import { localReset } from '../../lib/resetTime';
import { usePreferences } from '../../storage/usePreferences';
import { addRead, DRAFT_MAX, getPreferences, paperNoteKey, updatePreferences } from '../../storage/preferences';
import { recordProgress } from '../../storage/progress';
import { morph, reducedMotion } from '../../ui/morph';
import { useReportLoading } from '../dashboard/loadingStore';
import AskField, { type Picked } from './AskField';
import AskPanel from './AskPanel';
import HighlightDots from './HighlightDots';
import { addHighlight, canHighlight, clearPaint, highlightAt, highlightsOf, paintHighlights, saveHighlights, segmentsOf, type Color, type Mark, type Segment } from './highlights';
import Notes, { saveNote } from './Notes';
import PdfView from './PdfView';
import styles from './Papers.module.css';
import ZoomControl from './ZoomControl';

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

// The corners-out (or corners-in) full screen sign.
const ScreenIcon = ({ exit }: { exit?: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={exit ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'} />
  </svg>
);

// On touch screens: the upper share of the screen where the system copy menu may land under a highlight, and the height it needs
const TOP_ZONE = 0.5;
const SYSTEM_MENU_HEIGHT = 52;
const FIELD_HEIGHT = 56;
const DOTS_HEIGHT = 48; // the colour dots under the field

// What the field is open on: a fresh selection (parts), or a highlight already saved (mark)
type Open = Picked & { parts: Segment[]; mark?: Mark };

// Where the field goes, under a passage
function placeField(range: Range, dots: boolean) {
  const box = range.getBoundingClientRect();
  const half = Math.min(150, window.innerWidth / 2 - 8);
  const x = Math.min(Math.max(box.left + box.width / 2, half + 8), window.innerWidth - half - 8);
  const lowest = window.innerHeight - FIELD_HEIGHT - (dots ? DOTS_HEIGHT : 0);
  // Touch screens: the system's copy menu sits above the highlight, but drops below it when the highlight is near the top, right where this field goes.
  // So in the upper half the field moves down past where that menu would be (harmless if the menu stayed above).
  let y = Math.min(box.bottom + 8, lowest);
  if (window.matchMedia('(pointer: coarse)').matches && box.top < window.innerHeight * TOP_ZONE) y = Math.min(box.bottom + 8 + SYSTEM_MENU_HEIGHT, lowest);
  return { x, y };
}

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
  // The notes grow out of the button that opened them and shrink back into the "Notes & questions" button.
  const side = useRef<HTMLElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const grow = useRef<DOMRect | null>(null);
  const leaving = useRef<{ ghost: HTMLElement; box: DOMRect } | null>(null);
  useLayoutEffect(() => {
    if (panel && grow.current && side.current) void morph(side.current, grow.current);
    grow.current = null;
    const out = leaving.current;
    leaving.current = null;
    if (!out) return;
    const to = opener.current?.getBoundingClientRect();
    if (panel || !to) return;
    // A stand-in does the shrinking, since the panel itself is already gone
    Object.assign(out.ghost.style, { position: 'fixed', left: `${out.box.left}px`, top: `${out.box.top}px`, width: `${out.box.width}px`, height: `${out.box.height}px`, maxHeight: 'none', overflow: 'hidden', margin: '0', zIndex: '20', pointerEvents: 'none', background: 'var(--panel)' });
    out.ghost.inert = true;
    out.ghost.removeAttribute('id');
    document.body.append(out.ghost);
    void morph(out.ghost, to, { closing: true }).then(() => out.ghost.remove());
  }, [panel]);

  const used = useRef(false); // true once the student has opened or closed the notes, so loading a paper never moves focus

  // Switches full screen on or off, keeping the page being read on screen.
  const toggleFull = useCallback(() => {
    const at = [...(body.current?.querySelectorAll('[data-page]') ?? [])].find((el) => el.getBoundingClientRect().bottom > 160);
    setFull((on) => !on);
    window.setTimeout(() => at?.scrollIntoView({ block: 'start' }), 200); // after the pages have their new width
  }, []);

  // Opens or closes the notes, and remembers a close for the next paper.
  const setPanel = (next: Panel, from?: Element) => {
    used.current = true;
    if (next && !panel && from) grow.current = from.getBoundingClientRect();
    if (!next && side.current && !reducedMotion()) leaving.current = { ghost: side.current.cloneNode(true) as HTMLElement, box: side.current.getBoundingClientRect() };
    setChosen(next);
    if (next && full) toggleFull(); // the notes sit beside the paper, not in full screen
    try {
      if (next) window.localStorage.removeItem(PANEL_KEY);
      else window.localStorage.setItem(PANEL_KEY, 'closed');
    } catch { /* storage blocked: it opens again next time */ }
  };

  // Moves the keyboard into the notes when they open, and back to their button when they close.
  const shown = useRef<Panel>(null);
  useLayoutEffect(() => {
    const was = shown.current;
    shown.current = panel;
    if (!used.current || Boolean(was) === Boolean(panel)) return;
    const at = document.activeElement;
    const lost = !at || at === document.body || Boolean(side.current?.contains(at));
    if (panel && (!at || at === document.body)) side.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
    if (!panel && lost) opener.current?.focus({ preventScroll: true });
  }, [panel]);

  // The full screen button disappears when used, so the keyboard is handed to its opposite.
  const fullButton = useRef<HTMLButtonElement>(null);
  const exitButton = useRef<HTMLButtonElement>(null);
  const wasFull = useRef(false);
  useEffect(() => {
    if (full === wasFull.current) return;
    wasFull.current = full;
    const at = document.activeElement;
    if (at && at !== document.body) return; // focus is already somewhere useful, such as the notes
    (full ? exitButton : fullButton).current?.focus({ preventScroll: true });
  }, [full]);

  // Escape leaves full screen, and the page behind doesn't scroll meanwhile.
  useEffect(() => {
    if (!full) return;
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') toggleFull(); };
    document.addEventListener('keydown', escape);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', escape); document.body.style.overflow = ''; };
  }, [full, toggleFull]);
  const [passage, setPassage] = useState('');
  const [typed, setTyped] = useState(''); // a question typed under a highlight, on its way to the panel
  const [summarize, setSummarize] = useState(false); // the header's Summarize button, likewise
  const [picked, setPicked] = useState<Open | null>(null); // the live selection, or a saved highlight that was clicked
  const [markProblem, setMarkProblem] = useState('');
  const body = useRef<HTMLDivElement>(null);
  const { paper, readable, error } = state;
  useReportLoading('papers', !paper && !error); // a paper link can be the first page a student sees

  // Fetches the paper's details.
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      const response = await fetch(`/api/papers/${id}`, { signal: controller.signal });
      const data = await response.json().catch(() => ({})) as { paper?: Paper; readable?: boolean; error?: string };
      if (!response.ok || !data.paper) throw new Error(localReset(data.error ?? 'Paper details are temporarily unavailable.'));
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
      // Remembered, under the paper's own area, so related papers can be recommended
      try { updatePreferences((p) => addRead(p, { id, title: heading.slice(0, 200), area: areaOfPaper(paper!, p.interests, p.activeId), at: new Date().toISOString() })); } catch { /* storage blocked */ }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [onScreen, id, heading, paper]);

  // Offers the "Questions?" field under whatever is highlighted inside the paper.
  useEffect(() => {
    let timer = 0;
    const typing = () => Boolean(document.activeElement?.closest('[data-ask-field]')); // the student is typing about it
    const keepSaved = () => setPicked((p) => (p?.mark ? p : null)); // a clicked highlight isn't a selection
    const look = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (typing()) return;
        const selection = window.getSelection();
        const text = selection?.toString().replace(/\s+/g, ' ').trim() ?? '';
        if (!selection || selection.isCollapsed || text.length < 2 || !body.current?.contains(selection.getRangeAt(0).commonAncestorContainer)) return keepSaved();
        const range = selection.getRangeAt(0).cloneRange();
        const parts = canHighlight() ? segmentsOf(body.current, range) : [];
        setMarkProblem('');
        setPicked({ text: text.slice(0, 1200), ...placeField(range, parts.length > 0), range, parts });
      }, 200);
    };
    // A clicked highlight's field closes on a scroll, an outside press or Escape
    const scrolled = () => { if (!typing()) setPicked((p) => (p?.mark ? null : p)); look(); };
    const pressed = (e: PointerEvent) => { if (!(e.target as Element).closest('[data-ask-field]')) setPicked((p) => (p?.mark ? null : p)); };
    const escaped = (e: KeyboardEvent) => { if (e.key === 'Escape') setPicked((p) => (p?.mark ? null : p)); };
    document.addEventListener('selectionchange', look);
    document.addEventListener('pointerdown', pressed);
    document.addEventListener('keydown', escaped);
    window.addEventListener('scroll', scrolled, { passive: true, capture: true }); // capture: full screen scrolls inside its own box
    return () => {
      document.removeEventListener('selectionchange', look);
      document.removeEventListener('pointerdown', pressed);
      document.removeEventListener('keydown', escaped);
      window.removeEventListener('scroll', scrolled, { capture: true });
      window.clearTimeout(timer);
    };
  }, []);

  // Colours the saved highlights, again whenever a page of the PDF is drawn or the text on screen changes.
  const drafts = usePreferences().drafts;
  const marks = useMemo(() => highlightsOf(drafts, id), [drafts, id]);
  useEffect(() => {
    const root = body.current;
    if (!root) return;
    const paint = () => paintHighlights(root, marks);
    paint();
    root.addEventListener('page-drawn', paint);
    return () => { root.removeEventListener('page-drawn', paint); clearPaint(); };
  }, [marks, paper, pdf.error]);

  // Opens the field on a highlight that was clicked or tapped.
  const openMark = (e: MouseEvent) => {
    // A browser too old to colour highlights (one synced from another device, say) has nothing to click
    if (!canHighlight() || !body.current || window.getSelection()?.isCollapsed === false || (e.target as Element).closest('a, button')) return;
    const found = highlightAt(body.current, marks, e.clientX, e.clientY);
    if (!found) return;
    const range = found.ranges[0];
    const text = found.ranges.map(String).join(' ').replace(/\s+/g, ' ').trim().slice(0, 1200);
    setMarkProblem('');
    setPicked({ text, ...placeField(range, true), range, parts: found.highlight.parts, mark: found.highlight });
  };

  // Saves a new colour (or removes the highlight), then puts the field away.
  const changeMarks = (work: (title: string) => void) => {
    try { work(paper?.title ?? title); }
    catch { setMarkProblem('This highlight couldn’t be saved.'); return; }
    setPicked(null);
    window.getSelection()?.removeAllRanges();
  };
  const colour = (color: Color) => changeMarks((name) => {
    if (picked!.mark) saveHighlights(id, name, [{ ...picked!.mark, color }]);
    else addHighlight(id, name, marks, picked!.parts, color);
  });

  const ready = useCallback(() => setPdf((p) => ({ ...p, ready: true })), []);
  const failed = useCallback((message: string) => setPdf((p) => ({ ...p, error: message })), []);
  // Adds a highlighted passage to the notes; returns why it could not be added, if it couldn't.
  const addQuote = (quote: string, question?: string) => {
    const note = getPreferences().drafts[paperNoteKey(id)]?.text ?? '';
    const next = `${note}${note && !note.endsWith('\n') ? '\n\n' : ''}“${quote}”\n${question ? `${question}\n` : ''}`;
    if (next.length > DRAFT_MAX) return 'Your note on this paper is full, so this wasn’t added.';
    try { saveNote(id, paper?.title ?? title, next); } catch { return 'This browser could not save your note, so this wasn’t added.'; }
    setPanel('notes');
    return null;
  };

  const out = paper?.links.publisher ?? paper?.links.arxiv ?? paper?.links.pdf;
  const freeElsewhere = paper && !readable ? paper.links.arxiv ?? paper.links.pdf : undefined;
  const abstract = paper && (
    <section className={styles.abstractBlock}>
      <h2 className={styles.heading}>Abstract</h2>
      <p className={styles.abstract} data-abstract>{paper.abstract || 'No abstract is available for this paper.'}</p>
    </section>
  );

  const reading = Boolean(paper) && readable && !pdf.error; // the PDF itself is on screen

  return (
    <main className={styles.page}>
      <div data-sheet className={`panel ${styles.reader} ${panel && paper ? styles.split : ''}`}>
        <article className={styles.article} aria-busy={!paper && !error}>
          <header className={styles.head} inert={full}>
            {/* A paper opened directly has nowhere to go back to */}
            <button type="button" className={styles.back} onClick={() => (canGoBack() ? router.back() : router.push('/papers'))}>← Back</button>
            <div className={styles.titleRow}>
              <h1 className={styles.title}>{paper?.title || title || 'Paper'}</h1>
              {reading && pdf.ready && !full && (
                <button ref={fullButton} type="button" className={styles.fullButton} aria-label="Full screen" title="Full screen" onClick={toggleFull}><ScreenIcon /></button>
              )}
            </div>
            {paper && <p className={styles.meta}>{[paper.authors, paper.year, paper.venue, paper.citedBy > 0 && `Cited ${paper.citedBy.toLocaleString('en-US')} times`].filter(Boolean).join(' · ')}</p>}
            {paper && (
              <div className={styles.headActions}>
                {out && <a className={styles.out} href={out} target="_blank" rel="noopener noreferrer">{paper.links.publisher ? 'Open on publisher site ↗' : 'Open the original ↗'}</a>}
                <button type="button" className={styles.out} onClick={(e) => { setSummarize(true); setPanel('ask', e.currentTarget); }}>Summarize this paper</button>
              </div>
            )}
          </header>
          {/* The desk the paper lies on */}
          <div ref={body} className={`${styles.desk} ${full ? styles.full : ''}`} onClick={openMark}>
            {full && <button ref={exitButton} type="button" className={`${styles.fullButton} ${styles.exitFull}`} aria-label="Exit full screen" title="Exit full screen" onClick={toggleFull}><ScreenIcon exit /></button>}
            {reading && pdf.ready && (
              <ZoomControl percent={Math.round(ZOOMS[zoom] * 100)} canOut={zoom > 0} canIn={zoom < ZOOMS.length - 1}
                onOut={() => setZoom((z) => z - 1)} onFit={() => setZoom(2)} onIn={() => setZoom((z) => z + 1)} />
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
        {/* Stays mounted while closed, so answers and half-typed questions are kept */}
        {paper && (
          <aside ref={side} hidden={!panel} inert={full} id="paper-side" className={styles.side} aria-label="Notes and questions">
            <div className={styles.tabs}>
              {(['notes', 'ask'] as const).map((tab) => <button key={tab} type="button" aria-pressed={panel === tab} className={styles.tab} onClick={() => setPanel(tab)}>{tab === 'notes' ? 'Notes' : 'Ask'}</button>)}
              <button type="button" className={styles.close} aria-label="Hide notes and questions" onClick={() => setPanel(null)}>×</button>
            </div>
            {/* Both stay mounted so switching tabs loses nothing */}
            <div hidden={panel !== 'notes'}><Notes paperId={id} title={paper.title} /></div>
            <div hidden={panel !== 'ask'}><AskPanel paper={paper} passage={passage} typed={typed} summarize={summarize} aiReady={aiReady} onTaken={() => { setTyped(''); setSummarize(false); }} onClearPassage={() => { setPassage(''); setTyped(''); }} onNote={addQuote} /></div>
          </aside>
        )}
      </div>
      {/* Stays in reach while scrolling a long paper */}
      {paper && !panel && <button ref={opener} type="button" className={styles.openPanel} aria-controls="paper-side" onClick={(e) => setPanel('notes', e.currentTarget)}>Notes &amp; questions</button>}
      {picked && paper && (
        <AskField key={`${picked.mark?.id ?? ''}${picked.text}`} picked={picked} onClose={() => setPicked(null)}
          onAsk={(question) => { setPassage(picked.text); setTyped(question); setPanel('ask'); setPicked(null); window.getSelection()?.removeAllRanges(); }}>
          {picked.parts.length > 0 && <HighlightDots current={picked.mark?.color} problem={markProblem} onPick={colour}
            onRemove={picked.mark ? () => changeMarks((name) => saveHighlights(id, name, [], [picked.mark!.id])) : undefined} />}
        </AskField>
      )}
    </main>
  );
}
