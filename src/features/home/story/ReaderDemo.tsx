'use client';

// Figure 3 demo: a search types itself, the paper opens in a small reader, a sentence is highlighted and noted.
import Link from 'next/link';
import { useState } from 'react';
import Figure from './Figure';
import { PAPER } from './saved';
import { typed, useDemo } from './useDemo';
import styles from './Story.module.css';

const SEARCH = 'gravitational wave cosmology';
const NOTE = 'Standard sirens measure how fast the universe expands. Ask about bright vs. dark sirens.';
const SUMMARY = 'Gravitational waves can act like distance markers. This chapter explains how scientists use them to measure how the universe is expanding.';
const [FIRST, SECOND, ...REST] = PAPER.abstract.split('. ');

// When each part happens, in ticks
const OPEN_AT = 45;
const MARK_AT = 60;
const SUMMARY_AT = 80;
const NOTE_AT = 100;
const SECOND_MARK_AT = NOTE_AT + NOTE.length + 12; // a moment after the note is finished
const END = SECOND_MARK_AT;

export default function ReaderDemo({ number }: { number: number }) {
  const [box, demo] = useDemo(END);
  const [query, setQuery] = useState<string | null>(null);
  const [opened, setOpened] = useState<boolean | null>(null);
  const [marked, setMarked] = useState<boolean | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const search = query ?? typed(SEARCH, demo.tick, 5);
  const open = opened ?? demo.tick >= OPEN_AT;
  const highlight = marked ?? demo.tick >= MARK_AT;
  const matches = search.trim() === '' || search.toLowerCase().split(/\s+/).every((w) => PAPER.title.toLowerCase().includes(w.replace(/s$/, '')));

  return (
    <Figure number={number} id="reader-demo" title="Papers and the reader" box={box} demo={demo}
      onReplay={() => { setQuery(null); setOpened(null); setMarked(null); setNote(null); }}
      lead="Read real research in one place. Search free preprints, highlight what matters, ask questions and take notes."
      note="Highlight a sentence to see it in plain words."
    >
      <label className={styles.label} htmlFor="demo-search">Search papers</label>
      <input id="demo-search" name="demo-search" className={styles.input} value={search} autoComplete="off"
        onChange={(e) => { setQuery(e.target.value); setOpened(false); }} />
      <div className={styles.stack}>
        {!open && (
          <div>
            {matches
              ? (
                <button type="button" className={styles.row} onClick={() => setOpened(true)}>
                  <span className={styles.rowTitle}>{PAPER.title}</span>
                  <span className={styles.meta}>{PAPER.authors} · {PAPER.year} · Free preprint</span>
                </button>
              )
              : <p className={styles.meta}>This demo holds one saved paper. <Link href="/papers" className={styles.link}>Try the real search</Link>.</p>}
          </div>
        )}
        {/* The reader is always laid out, so the demo keeps one height; it only shows once the paper is opened */}
        <div className={styles.reader} data-waiting={!open || undefined}>
          <article className={styles.sheet}>
            <p className={styles.sheetTitle}>{PAPER.title}</p>
            <p className={styles.meta}>{PAPER.authors} · {PAPER.license}</p>
            <p>
              <button type="button" className={styles.mark} aria-pressed={highlight} onClick={() => setMarked(!highlight)}>{FIRST}.</button>{' '}
              {/* A second passage, highlighted in one of the reader's colours as the demo ends */}
              <span className={styles.secondMark} data-on={demo.tick >= SECOND_MARK_AT || undefined}>{SECOND}.</span>{' '}
              {REST.join('. ')}
            </p>
          </article>
          <div>
            <div className={styles.summary} data-waiting={!((demo.tick >= SUMMARY_AT || !demo.auto) && highlight) || undefined}>
              <p className={styles.label}>Summary</p>
              <p>{SUMMARY}</p>
            </div>
            <label className={styles.label} htmlFor="demo-note">Your notes</label>
            <textarea id="demo-note" name="demo-note" className={styles.input} rows={4} value={note ?? typed(NOTE, demo.tick, NOTE_AT)} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
      </div>
    </Figure>
  );
}
