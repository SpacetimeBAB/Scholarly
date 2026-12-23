'use client';

// PapersHome: the Papers screen, centred. The Researching menu, a search bar, then a switch between recommended and foundational papers.
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Recommended } from '../../lib/papers/recommend';
import type { Interest, Preferences } from '../../storage/preferences';
import { usePreferences } from '../../storage/usePreferences';
import Onboarding from '../dashboard/Onboarding';
import ResearchingMenu from '../dashboard/ResearchingMenu';
import { Switch } from '../researchers/ViewSwitch';
import PaperCard from './PaperCard';
import PaperSearch from './PaperSearch';
import { useFoundational, useRecommended } from './useShelf';
import styles from './Papers.module.css';

export type Shelf = 'recommended' | 'foundational';
const SHELVES = [['recommended', 'Recommended'], ['foundational', 'Foundational']] as const;

type Loaded = { papers: Recommended[] | null; error: string | null; retry: () => void };

function Grid({ label, shelf: { papers, error, retry }, empty }: { label: string; shelf: Loaded; empty: string }) {
  const [all, setAll] = useState(false);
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

export default function PapersHome({ query, view }: { query: string; view: Shelf }) {
  const router = useRouter();
  const prefs = usePreferences();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(query);
  const [shelf, setShelf] = useState(view);
  const active = prefs.interests.find((i) => i.id === prefs.activeId) ?? null;

  // The search and the chosen shelf live in the address, so Back from a paper returns to them.
  const search = (value: string) => router.push(value ? `/papers?q=${encodeURIComponent(value)}` : '/papers', { scroll: false });
  const choose = (next: Shelf) => {
    setShelf(next);
    window.history.replaceState(null, '', next === 'recommended' ? '/papers' : `/papers?view=${next}`);
  };

  return (
    <main className={`${styles.page} ${styles.centred}`}>
      <div className={styles.menuRow}><ResearchingMenu prefs={prefs} onEdit={() => setEditing(true)} /></div>
      <div className={`panel ${styles.home}`}>
        <form role="search" className={styles.search} onSubmit={(e) => { e.preventDefault(); const value = text.trim(); if (value.length >= 2) search(value); }}>
          <input className={styles.searchInput} type="search" name="q" value={text} maxLength={100} autoComplete="off" onChange={(e) => setText(e.target.value)} placeholder="Looking for something specific?" aria-label="Search papers" />
          <button type="submit" className={styles.primary} disabled={text.trim().length < 2}>Search</button>
        </form>
        {query ? <PaperSearch key={query} query={query.slice(0, 100)} areaId={prefs.activeId} onClear={() => { setText(''); search(''); }} />
          : !active ? <p className={`${styles.shelf} ${styles.muted}`}>Choose a research area to see papers.</p>
          : (
            <>
              <div className={styles.switchRow}><Switch label="Which papers" options={SHELVES} value={shelf} onChange={choose} /></div>
              {shelf === 'recommended' ? <RecommendedShelf key={active.id} area={active} prefs={prefs} /> : <FoundationalShelf key={active.id} area={active} />}
            </>
          )}
      </div>
      <Onboarding key={String(editing)} open={editing} editing prefs={prefs} onDone={() => {}} onClose={() => setEditing(false)} />
    </main>
  );
}
