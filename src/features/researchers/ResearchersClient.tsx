'use client';

// ResearchersClient: the Researchers screen. "Researching: ▾", the name search and the People/Map switch on top, one white panel below.
// Holds what both views share: distance, a temporary map spot, the selected researcher and how many rows are shown.
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useReportLoading } from '../dashboard/loadingStore';
import ResearchingMenu from '../dashboard/ResearchingMenu';
import dash from '../dashboard/Dashboard.module.css';
import { forgetLocation } from '../account/engine';
import { usePreferences } from '../../storage/usePreferences';
import { recordProgress } from '../../storage/progress';
import { DEFAULT_MILES, PAGE_SIZE, kmFromMiles } from './helpers';
import FoundResearcher from './FoundResearcher';
import LocationPicker from './LocationPicker';
import NameSearch from './NameSearch';
import type { AuthorMatch } from '../../lib/recommendations/authors';
import PeopleView from './PeopleView';
import type { ListProps } from './ResearcherList';
import type { ResearcherSummary } from '../../lib/recommendations/types';
import ViewSwitch, { type View } from './ViewSwitch';
import { useRanked } from './useRanked';
import styles from './Researchers.module.css';

const MapView = dynamic(() => import('./MapView'), { ssr: false, loading: () => <p className={styles.pad} aria-busy="true">Loading map…</p> }); // MapLibre only loads on the client

// From a project page: `linked` is a person (their id when known, else just the name to search for),
// and `university` is the grant's university to show on the map.
type Props = { linked?: { id: string | null; name: string }; university?: { name: string; lat: number; lng: number } | null };

export default function ResearchersClient({ linked, university = null }: Props) {
  const prefs = usePreferences();
  const router = useRouter();
  const [view, setView] = useState<View>(university ? 'map' : 'people');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null); // university opened from a profile
  const [openedId, setOpenedId] = useState<string | null>(null); // profile opened from the map, to bring into view
  const [radius, setRadius] = useState(DEFAULT_MILES);
  const [searchRadius, setSearchRadius] = useState(DEFAULT_MILES); // follows the slider once it rests
  const [spot, setSpot] = useState<string | null>(null); // "Search this area" point; never saved
  const [filterId, setFilterId] = useState<string | null>(null); // university pin filter; kept while a profile is open
  const [nameText, setNameText] = useState(linked?.name ?? '');
  const [found, setFound] = useState<AuthorMatch | null>(linked?.id ? { id: linked.id, name: linked.name, affiliation: '', works: 0 } : null); // picked by name; shown over either view
  const [paging, setPaging] = useState({ key: '', shown: PAGE_SIZE });
  const active = prefs.interests.find((i) => i.id === prefs.activeId) ?? null;
  const { state, resolve, retry } = useRanked(active, prefs.location, spot, kmFromMiles(searchRadius));
  useReportLoading('researchers', state.status === 'loading'); // the onboarding mist waits for this

  // Waits for the slider to rest before searching again.
  useEffect(() => {
    const timer = window.setTimeout(() => setSearchRadius(radius), 500);
    return () => window.clearTimeout(timer);
  }, [radius]);

  // "Show more" starts over at five whenever the search changes.
  const pageKey = `${active?.id}@${spot ?? prefs.location?.geohash}@${searchRadius}`;
  const shown = paging.key === pageKey ? paging.shown : PAGE_SIZE;

  const list: ListProps = {
    researchers: state.results,
    selectedId,
    onSelect: (r) => {
      setSelectedId(r.id); setFocusId(null); setOpenedId(null);
      if (view === 'people') recordProgress('profile', r.id); // on the map a click only moves the map
    },
    radius,
    onRadius: setRadius,
    shown,
    onShowMore: () => setPaging({ key: pageKey, shown: shown + PAGE_SIZE }),
    refreshing: state.refreshing || radius !== searchRadius,
    error: state.error,
    partial: state.partial,
    unverified: state.unverified,
    onRetry: retry,
  };

  // Grows the list far enough that this researcher's row is on it.
  const revealRow = (id: string | null) => {
    const position = state.results.findIndex((other) => other.id === id);
    if (position >= shown) setPaging({ key: pageKey, shown: Math.ceil((position + 1) / PAGE_SIZE) * PAGE_SIZE });
  };

  // Map to profile: the searched area and radius stay as they are, so "Map" leads back to the same search.
  const openProfile = (r: ResearcherSummary) => {
    recordProgress('profile', r.id);
    revealRow(r.id);
    setSelectedId(r.id);
    setOpenedId(r.id);
    setFocusId(null);
    setView('people');
  };

  // Name search: opens anyone's profile, and clearing it goes back to the view underneath.
  const openFound = (match: AuthorMatch) => { setFound(match); setNameText(match.name); recordProgress('profile', match.id); };
  const clearName = () => { setFound(null); setNameText(''); };

  // Changing the research area or location closes a profile opened by name, so the new results can be seen.
  const searching = `${prefs.activeId}@${prefs.location?.geohash}`;
  const [searched, setSearched] = useState(searching);
  if (searched !== searching) {
    setSearched(searching);
    if (found && searched !== 'null@undefined') clearName(); // not when saved areas are only just being read in
  }

  // Picks what the panel shows: no area, no place, first load, or the two views (which handle empty and error).
  let body: React.ReactNode;
  if (found) {
    body = <FoundResearcher key={found.id} match={found} origin={spot ?? prefs.location?.geohash ?? null} from={spot ? 'your custom spot' : prefs.location?.label ?? ''} customSpot={spot !== null}
      mapped={new Set(state.results.map((r) => r.institution.id))} onBack={clearName} onOpenMap={(universityId) => { clearName(); setFocusId(universityId); setView('map'); }} />;
  } else if (!active) {
    body = <div className={styles.pad}><p className={styles.muted}>Choose a research area on the <Link className={styles.linkButton} href="/dashboard">Dashboard</Link> first, then come back to see researchers near you.</p></div>;
  } else if (!prefs.location && state.status !== 'loading') {
    body = <div className={styles.pad}>{state.error && <p role="alert" className={styles.error}>{state.error}</p>}<LocationPicker busy={false} onPick={resolve} /></div>;
  } else if (state.status === 'loading' || state.status === 'idle') {
    body = <ul className={`${styles.pad} ${styles.list}`} aria-busy="true" aria-label="Loading researchers">{[0, 1, 2, 3, 4].map((n) => <li key={n} className={styles.skeleton} />)}</ul>;
  } else if (view === 'people') {
    body = <PeopleView {...list} area={active.label} from={spot ? 'your custom spot' : prefs.location!.label} customSpot={spot !== null} reveal={openedId !== null} onOpenMap={(universityId) => { setFocusId(universityId); setView('map'); }} />;
  } else {
    body = <MapView {...list} origin={spot ?? prefs.location!.geohash} customSpot={spot !== null} onSearchAt={setSpot} onBackToMyArea={() => setSpot(null)} focusId={focusId} filterId={filterId} onFilter={setFilterId} onOpenProfile={openProfile} linked={university} />;
  }

  return (
    <main className={dash.page}>
      <div className={styles.top}>
        <ResearchingMenu prefs={prefs} onEdit={() => router.push('/dashboard')} />
        <NameSearch startOpen={Boolean(linked && !linked.id)} value={nameText} onChange={setNameText} onPick={openFound} onClear={clearName} />
        <ViewSwitch view={view} onChange={(v) => { clearName(); if (v === 'people') revealRow(selectedId); setFocusId(null); setOpenedId(null); setView(v); }} />
      </div>
      {prefs.location && (
        <p className={styles.near}>
          {spot ? <>Near a custom spot (not saved) <button type="button" className={styles.linkButton} onClick={() => { setSpot(null); setFilterId(null); }}>Back to my area</button></>
            : <>Near {prefs.location.label} <button type="button" className={styles.linkButton} onClick={forgetLocation}>Change</button></>}
        </p>
      )}
      <div className={`panel ${styles.panel}`}>{body}</div>
    </main>
  );
}
