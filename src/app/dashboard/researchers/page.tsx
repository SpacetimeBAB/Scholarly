"use client";
import Link from 'next/link';
import { ResearchersProvider, useResearchers } from './researchers-context';
import styles from '../dashboard.module.css';
import type { ResearcherSummary } from '../../../lib/recommendations/types';
import { useEffect, useState } from 'react';
import { getSupabaseClient } from '../../../../lib/supabase/client';

export default function ResearchersPage() {
  return <ResearchersProvider><ResearchersWorkspace /></ResearchersProvider>;
}

function ResearchersWorkspace() {
  const { state, setRadius, setSelected, searchLocation, useCurrentLocation: findMe, removeLocation } = useResearchers();
  const selected = state.recommendations.find((item) => item.id === state.selectedResearcherId);
  return <main className={`${styles.home} ${styles.researchersPage}`}>
    <header className={styles.homeHeader}><div><p className={styles.kicker}>Discovery</p><h1>Find researchers</h1><p className={styles.dashboardSub}>Suggestions are a friendly starting point, not guaranteed opportunities.</p></div><Link className={styles.secondaryButton} href="/dashboard">Return home</Link></header>
    <div className={styles.researcherLayout}>
      <section className={styles.researcherPane} aria-label="Researcher search">
        <p className={styles.cardEyebrow}>Active interest</p><span className={styles.interestChip}>{state.activeInterest}</span>
        <div className={styles.locationActions}><button className={styles.searchBtn} type="button" onClick={() => void findMe()}>Use my location</button><button className={styles.secondaryButton} type="button" onClick={() => { const place = window.prompt('Enter a city or ZIP code'); if (place) void searchLocation(place); }}>City or ZIP</button></div>
        {state.origin && <p className={styles.locationStatus}>Searching near {state.origin.label} <button className={styles.textButton} type="button" onClick={() => void removeLocation()}>Remove my location</button></p>}
        <label className={styles.radiusControl} htmlFor="radius">Search radius <strong>{state.radiusKm} km</strong><input id="radius" type="range" min="5" max="500" step="5" value={state.radiusKm} onChange={(event) => setRadius(Number(event.target.value))} /></label>
        <ResearcherCombobox />
        {state.error && <p className={styles.error} role="alert">{state.error}</p>}
        {state.loading ? <div className={styles.skeletonStack} aria-label="Loading researchers"><span /><span /><span /></div> : selected ? <ResearcherDetail researcher={selected} onBack={() => setSelected(null)} /> : state.origin && state.recommendations.length === 0 ? <div className={styles.emptyState}><p>No researchers within {state.radiusKm} km.</p><button className={styles.secondaryButton} type="button" onClick={() => setRadius(Math.min(500, state.radiusKm + 50))}>Widen search</button></div> : <div className={styles.researcherList}>{state.recommendations.map((item) => <button className={styles.researcherItem} type="button" key={item.id} onClick={() => setSelected(item.id)}><span><strong>{item.name}</strong><small>{item.institution.name}</small></span><em>{item.distanceKm === null ? 'Nearby' : `${Math.round(item.distanceKm)} km`}</em></button>)}</div>}
      </section>
      <MapPanel />
    </div>
  </main>;
}

function ResearcherCombobox() {
  const { state, setSelected } = useResearchers();
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => {
    getSupabaseClient().from('recent_searches').select('query').order('created_at', { ascending: false }).limit(10)
      .then(({ data }) => setRecent((data ?? []).map((item) => item.query)));
  }, []);
  const options = state.recommendations.filter((item) => `${item.name} ${item.institution.name} ${item.topics.join(' ')}`.toLowerCase().includes(query.toLowerCase()));
  const recentOptions = recent.map((item) => ({ id: item, name: item, institution: { name: 'Recent search' } } as ResearcherSummary));
  const visibleOptions = (query ? options : [...state.recommendations, ...recentOptions]).slice(0, 6);
  return <div className={styles.comboboxLabel}><label htmlFor="researcher-search">Search researchers</label><input id="researcher-search" className={styles.researcherInput} value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && options[0]) setSelected(options[0].id); }} aria-controls="researcher-options" aria-autocomplete="list" /><div id="researcher-options" role="listbox" className={styles.comboboxOptions}>{visibleOptions.map((item) => <button type="button" role="option" aria-selected={item.id === state.selectedResearcherId} className={styles.comboboxOption} key={item.id} onClick={() => setSelected(item.id)}>{item.name}<small>{item.institution.name}</small></button>)}</div><span className={styles.comboboxHint}>Type at least 2 characters or choose a recent search</span></div>;
}

function ResearcherDetail({ researcher, onBack }: { researcher: ResearcherSummary; onBack: () => void }) {
  const [saved, setSaved] = useState(false);
  async function toggleSaved() {
    const supabase = getSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setSaved((value) => !value);
    const result = saved
      ? await supabase.from('saved_researchers').delete().eq('user_id', user.id).eq('researcher_id', researcher.id)
      : await supabase.from('saved_researchers').insert({ user_id: user.id, researcher_id: researcher.id, name: researcher.name, institution_name: researcher.institution.name });
    if (result.error) setSaved((value) => !value);
  }
  return <article className={styles.detailCard}><button className={styles.backButton} type="button" onClick={onBack}>Back to results</button><p className={styles.cardEyebrow}>Researcher suggestion</p><h2>{researcher.name}</h2><p className={styles.detailInstitution}>{researcher.institution.name}</p><div className={styles.searchTrail}>{researcher.topics.slice(0, 5).map((topic) => <span key={topic}>{topic}</span>)}</div><p className={styles.detailMetric}>{researcher.recentWorks} recent matching works · {Math.round(researcher.matchScore * 100)}% match</p><div className={styles.locationActions}><button className={styles.searchBtn} type="button" onClick={() => void toggleSaved()}>{saved ? 'Unsave researcher' : 'Save researcher'}</button><a className={styles.textLink} href={`https://openalex.org/${researcher.id}`} target="_blank" rel="noopener noreferrer">Open in OpenAlex</a></div></article>;
}

function MapPanel() {
  const { state } = useResearchers();
  return <aside className={styles.mapStub} aria-label="Map preview"><p className={styles.cardEyebrow}>Map preview</p><h2>Places near you</h2><p className={styles.muted}>{state.recommendations.length ? `${state.recommendations.length} researcher suggestions ready for the map.` : 'Set a location to prepare your map.'}</p></aside>;
}
