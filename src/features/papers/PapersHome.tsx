'use client';

// PapersHome: the Papers screen, centred. The Researching menu, a search bar, then a switch between recommended and foundational papers.
import { useRouter, useSearchParams } from 'next/navigation';
import { useLayoutEffect, useRef, useState } from 'react';
import type { Recommended } from '../../lib/papers/recommend';
import type { Interest, Preferences } from '../../storage/preferences';
import { usePreferences } from '../../storage/usePreferences';
import { morph } from '../../ui/morph';
import { useReportLoading } from '../dashboard/loadingStore';
import Onboarding from '../dashboard/Onboarding';
import ResearchingMenu from '../dashboard/ResearchingMenu';
import { Switch } from '../researchers/ViewSwitch';
import PaperCard, { OpenPaper, paperHref } from './PaperCard';
import Reader from './Reader';
import PaperSearch from './PaperSearch';
import SearchField from './SearchField';
import { useFoundational, useRecommended } from './useShelf';
import styles from './Papers.module.css';

export type Shelf = 'recommended' | 'foundational';
const SHELVES = [['recommended', 'Recommended'], ['foundational', 'Foundational']] as const;

type Loaded = { papers: Recommended[] | null; error: string | null; retry: () => void };

function Grid({ label, shelf: { papers, error, retry }, empty }: { label: string; shelf: Loaded; empty: string }) {
  const [all, setAll] = useState(false);
  useReportLoading('papers', !papers && !error); // the onboarding mist waits for this
  return (
    <section className={styles.shelf} aria-label={label} aria-busy={!papers && !error}>
      {error && <p role="alert" className={styles.error}>{error} <button type="button" className={styles.linkButton} onClick={retry}>Try again</button></p>}
      {papers?.length === 0 && <p className={styles.muted}>{empty}</p>}
      {!error && (
        <ul className={styles.grid}>
          {papers ? papers.slice(0, all ? papers.length : 4).map((p) => <PaperCard key={p.id} paper={p} why={p.why} />)
            : [0, 1, 2, 3].map((n) => <li key={n} className={styles.thumbSkeleton} />)}
        </ul>
      )}
      {!all && papers && papers.length > 4 && <button type="button" className={styles.more} onClick={() => setAll(true)}>Show more</button>}
    </section>
  );
}

function RecommendedShelf({ area, prefs }: { area: Interest; prefs: Preferences }) {
  return <Grid label="Recommended reads" shelf={useRecommended(area, prefs)} empty={`Nothing new for “${area.label}” yet. Try searching above.`} />;
}

function FoundationalShelf({ area }: { area: Interest }) {
  return <Grid label="Foundational papers" shelf={useFoundational(area)} empty={`No well-known papers have “${area.label}” in their title. Try searching above.`} />;
}

export default function PapersHome({ query, view, aiReady }: { query: string; view: Shelf; aiReady: boolean }) {
  const router = useRouter();
  const prefs = usePreferences();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(query);
  const [shelf, setShelf] = useState(view);
  const active = prefs.interests.find((i) => i.id === prefs.activeId) ?? null;

  // A paper opened from its cover sits on top of the shelf, so it can shrink back into the same cover.
  const params = useSearchParams();
  const wanted = params.get('id');
  const openId = wanted && /^W\d{1,15}$/.test(wanted) ? wanted : null;
  const [paper, setPaper] = useState<{ id: string; title: string } | null>(null); // stays while it closes
  const [settled, setSettled] = useState(false); // fully open: the shelf is put away
  const [held, setHeld] = useState<Preferences | null>(null); // keeps the covers where they were while reading
  const cover = useRef<HTMLElement | null>(null);
  const shelfScroll = useRef(0);
  const over = useRef<HTMLDivElement>(null);
  if (openId && paper?.id !== openId) { setPaper({ id: openId, title: params.get('q') ?? '' }); setSettled(false); }
  const closing = Boolean(paper) && !openId;

  // A paper picked from the search suggestions has no cover to grow out of.
  const openPaper = (href: string, from: HTMLElement | null) => {
    cover.current = from;
    shelfScroll.current = window.scrollY;
    setHeld(prefs);
    window.history.scrollRestoration = 'manual';
    window.history.pushState(null, '', href);
  };

  // Grows the reader out of the cover.
  useLayoutEffect(() => {
    if (!openId) return;
    const layer = over.current!;
    const from = cover.current;
    let live = true;
    // Once open, the keyboard starts at the reader (the cover it was on is now put away)
    const done = () => { if (!live) return; setSettled(true); window.scrollTo(0, 0); layer.querySelector<HTMLElement>('[data-sheet] button')?.focus({ preventScroll: true }); };
    if (!from?.isConnected) { done(); return () => { live = false; }; }
    const box = from.getBoundingClientRect();
    from.style.visibility = 'hidden';
    void morph(layer.querySelector<HTMLElement>('[data-sheet]')!, box, { face: from }).then(done);
    return () => { live = false; };
  }, [openId]);

  // Shrinks it back into the cover.
  useLayoutEffect(() => {
    if (!closing) return;
    const layer = over.current!;
    const from = cover.current;
    let live = true;
    const done = () => {
      if (!live) return;
      if (from) {
        from.style.visibility = '';
        requestAnimationFrame(() => from.closest('a')?.focus({ preventScroll: true })); // back on the cover they opened
      }
      setPaper(null);
      setSettled(false);
    };
    const read = window.scrollY;
    document.body.style.overflow = ''; // full screen may have locked it
    layer.style.top = `${-read}px`; // holds what was on screen while the shelf comes back underneath
    window.scrollTo(0, shelfScroll.current);
    if (!from?.isConnected) { done(); return () => { live = false; }; }
    from.style.visibility = 'hidden';
    void morph(layer.querySelector<HTMLElement>('[data-sheet]')!, from.getBoundingClientRect(), { closing: true, face: from }).then(done);
    return () => { live = false; };
  }, [closing]);

  // The search and the chosen shelf live in the address, so Back from a paper returns to them.
  const search = (value: string) => router.push(value ? `/papers?q=${encodeURIComponent(value)}` : '/papers', { scroll: false });
  const choose = (next: Shelf) => {
    setShelf(next);
    window.history.replaceState(null, '', next === 'recommended' ? '/papers' : `/papers?view=${next}`);
  };

  return (
    <OpenPaper value={openPaper}>
    <main className={styles.page} hidden={Boolean(paper) && settled && !closing} inert={Boolean(paper)}>
      <div className={styles.menuRow}><ResearchingMenu prefs={prefs} onEdit={() => setEditing(true)} /></div>
      <div className={`panel ${styles.home}`}>
        <form role="search" className={styles.search} onSubmit={(e) => { e.preventDefault(); const value = text.trim(); if (value.length >= 2) search(value); }}>
          <SearchField value={text} onChange={setText} onSearch={(value) => { setText(value); search(value); }} onPick={(found) => openPaper(paperHref(found), null)} />
          <button type="submit" className={styles.primary} disabled={text.trim().length < 2}>Search</button>
        </form>
        {query ? <PaperSearch key={query} query={query.slice(0, 100)} areaId={prefs.activeId} onClear={() => { setText(''); search(''); }} />
          : !active ? <p className={`${styles.shelf} ${styles.muted}`}>Choose a research area to see papers.</p>
          : (
            <>
              <div className={styles.switchRow}><Switch label="Which papers" options={SHELVES} value={shelf} onChange={choose} /></div>
              {shelf === 'recommended' ? <RecommendedShelf key={active.id} area={active} prefs={held?.activeId === active.id ? held : prefs} /> : <FoundationalShelf key={active.id} area={active} />}
            </>
          )}
      </div>
      <Onboarding key={String(editing)} open={editing} editing prefs={prefs} onDone={() => {}} onClose={() => setEditing(false)} />
    </main>
    {paper && (
      <div ref={over} className={settled && !closing ? undefined : styles.moving}>
        <Reader key={paper.id} id={paper.id} title={paper.title} aiReady={aiReady} />
      </div>
    )}
    </OpenPaper>
  );
}
