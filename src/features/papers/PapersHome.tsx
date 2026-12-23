'use client';

// PapersHome: the Papers screen. The Researching menu, a search bar, then shelves of foundational and recommended papers.
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Paper } from '../../lib/papers/mapper';
import { usePreferences } from '../../storage/usePreferences';
import Onboarding from '../dashboard/Onboarding';
import ResearchingMenu from '../dashboard/ResearchingMenu';
import PaperCard from './PaperCard';
import PaperSearch from './PaperSearch';
import { useShelves } from './useShelves';
import { whyFoundational, whyRecommended } from './why';
import styles from './Papers.module.css';

function Shelf({ id, title, papers, why, empty }: { id: string; title: string; papers: Paper[] | null; why: (p: Paper) => string; empty: string }) {
  const [all, setAll] = useState(false);
  return (
    <section className={styles.shelf} aria-labelledby={id} aria-busy={!papers}>
      <h2 id={id} className={styles.heading}>{title}</h2>
      {papers?.length === 0 && <p className={styles.muted}>{empty}</p>}
      <ul className={styles.grid}>
        {papers ? papers.slice(0, all ? papers.length : 4).map((p) => <PaperCard key={p.id} paper={p} why={why(p)} />)
          : [0, 1, 2, 3].map((n) => <li key={n} className={styles.thumbSkeleton} />)}
      </ul>
      {!all && papers && papers.length > 4 && <button type="button" className={styles.more} onClick={() => setAll(true)}>Show more</button>}
    </section>
  );
}

export default function PapersHome({ query }: { query: string }) {
  const router = useRouter();
  const prefs = usePreferences();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(query);
  const active = prefs.interests.find((i) => i.id === prefs.activeId) ?? null;
  const { data, error, retry } = useShelves(query ? null : active);
  const area = active?.label ?? '';

  // The search lives in the address, so Back from a paper returns to the same results.
  const search = (value: string) => router.push(value ? `/papers?q=${encodeURIComponent(value)}` : '/papers', { scroll: false });

  return (
    <main className={styles.page}>
      <ResearchingMenu prefs={prefs} onEdit={() => setEditing(true)} />
      <div className={`panel ${styles.home}`}>
        <form role="search" className={styles.search} onSubmit={(e) => { e.preventDefault(); const value = text.trim(); if (value.length >= 2) search(value); }}>
          <input className={styles.searchInput} type="search" name="q" value={text} maxLength={100} autoComplete="off" onChange={(e) => setText(e.target.value)} placeholder="Looking for something specific?" aria-label="Search papers" />
          <button type="submit" className={styles.primary} disabled={text.trim().length < 2}>Search</button>
        </form>
        {query ? <PaperSearch key={query} query={query.slice(0, 100)} areaId={prefs.activeId} onClear={() => { setText(''); search(''); }} />
          : !active ? <p className={`${styles.shelf} ${styles.muted}`}>Choose a research area to see papers.</p>
          : error ? <p role="alert" className={`${styles.shelf} ${styles.error}`}>{error} <button type="button" className={styles.linkButton} onClick={retry}>Try again</button></p>
          : (
            <>
              <Shelf key={`foundational-${area}`} id="foundational-title" title="Foundational papers" papers={data?.foundational ?? null} why={(p) => whyFoundational(p, area)} empty={`No well-known papers have “${area}” in their title. Try searching above.`} />
              <Shelf key={`recommended-${area}`} id="recommended-title" title="Recommended reads" papers={data?.recommended ?? null} why={(p) => whyRecommended(p, area)} empty={`No recent free papers have “${area}” in their title. Try searching above.`} />
            </>
          )}
      </div>
      <Onboarding key={String(editing)} open={editing} editing prefs={prefs} onDone={() => {}} onClose={() => setEditing(false)} />
    </main>
  );
}
