'use client';

// ResearchersClient: the Researchers screen. "Researching: ▾" and the People/Map switch on top, one white panel below.
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import ResearchingMenu from '../dashboard/ResearchingMenu';
import dash from '../dashboard/Dashboard.module.css';
import { updatePreferences } from '../../storage/preferences';
import { usePreferences } from '../../storage/usePreferences';
import { miles } from './helpers';
import LocationPicker from './LocationPicker';
import PeopleView from './PeopleView';
import ViewSwitch, { type View } from './ViewSwitch';
import { RADIUS_KM, useRanked } from './useRanked';
import styles from './Researchers.module.css';

const MapView = dynamic(() => import('./MapView'), { ssr: false, loading: () => <p className={styles.pad} aria-busy="true">Loading map…</p> }); // MapLibre only loads on the client

export default function ResearchersClient() {
  const prefs = usePreferences();
  const router = useRouter();
  const [view, setView] = useState<View>('people');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const active = prefs.interests.find((i) => i.id === prefs.activeId) ?? null;
  const { state, resolve, retry } = useRanked(active, prefs.location);

  // Picks what the panel shows: no area, no place, loading, error, empty, or the results.
  let body: React.ReactNode;
  if (!active) {
    body = <div className={styles.pad}><p className={styles.muted}>Choose a research area on the <Link className={styles.linkButton} href="/dashboard">Dashboard</Link> first, then come back to see researchers near you.</p></div>;
  } else if (!prefs.location && state.status !== 'loading') {
    body = <div className={styles.pad}><LocationPicker busy={false} onPick={resolve} /></div>;
  } else if (state.status === 'loading' || state.status === 'idle') {
    body = <ul className={`${styles.pad} ${styles.list}`} aria-busy="true" aria-label="Loading researchers">{[0, 1, 2, 3, 4].map((n) => <li key={n} className={styles.skeleton} />)}</ul>;
  } else if (state.status === 'error') {
    body = <div className={styles.pad}><p role="alert" className={styles.error}>{state.error}</p><button type="button" className={styles.secondary} onClick={retry}>Try again</button></div>;
  } else if (state.results.length === 0) {
    body = <div className={styles.pad}><p className={styles.muted}>No researchers found within {miles(RADIUS_KM)} miles for “{active.label}”. Try a broader area from the Researching menu.</p></div>;
  } else if (view === 'people') {
    body = <PeopleView researchers={state.results} selectedId={selectedId} onSelect={setSelectedId} />;
  } else {
    body = <MapView researchers={state.results} location={prefs.location!} selectedId={selectedId} onSelect={setSelectedId} />;
  }

  return (
    <main className={dash.page}>
      <div className={styles.top}>
        <ResearchingMenu prefs={prefs} onEdit={() => router.push('/dashboard')} />
        <ViewSwitch view={view} onChange={setView} />
      </div>
      {prefs.location && <p className={styles.near}>Near {prefs.location.label} <button type="button" className={styles.linkButton} onClick={() => updatePreferences((p) => ({ ...p, location: null }))}>Change</button></p>}
      <div className={`panel ${styles.panel}`}>{body}</div>
    </main>
  );
}
