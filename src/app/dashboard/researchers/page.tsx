"use client";
import Link from 'next/link';
import { ResearchersProvider, useResearchers } from './researchers-context';
import styles from '../dashboard.module.css';
import type { ResearcherSummary } from '../../../lib/recommendations/types';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { getSupabaseClient } from '../../../../lib/supabase/client';
import Modal from '../../../components/Modal';
import { useQueryClient } from '@tanstack/react-query';
import { useDashboardSummary, useResearcherDetail, useSavedResearchers } from '../dashboard-data';
import dynamic from 'next/dynamic';
import { InstitutionFilterChip } from './map-panel';

const MapPanel = dynamic(() => import('./map-panel'), {
  ssr: false,
  loading: () => <aside className={styles.mapPanel} aria-label="Map preview"><p className={styles.cardEyebrow}>Map preview</p><p className={styles.muted}>Loading map…</p></aside>,
});

export default function ResearchersPage() {
  const saved = useSearchParams().get('view') === 'saved';
  return saved
    ? <ResearchersProvider loadRecommendations={false}><SavedResearchersView /></ResearchersProvider>
    : <ResearchersProvider><ResearchersWorkspace /></ResearchersProvider>;
}

function SavedResearchersView() {
  const { data: researchers, isLoading, error, refetch } = useSavedResearchers();
  const { state, setSelected } = useResearchers();
  const queryClient = useQueryClient();
  async function unsave(researcherId: string) {
    const supabase = getSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error: deleteError } = await supabase.from('saved_researchers').delete().eq('user_id', user.id).eq('researcher_id', researcherId);
    if (deleteError) return;
    queryClient.setQueryData(['saved-researchers'], (current: typeof researchers) => (current ?? []).filter((item) => item.researcher_id !== researcherId));
    await queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    await queryClient.invalidateQueries({ queryKey: ['saved-researchers'] });
  }
  const selected = researchers?.find((item) => item.researcher_id === state.selectedResearcherId)?.researcher ?? null;
  const mapped = (researchers ?? []).flatMap((item) => item.researcher ? [item.researcher] : []);
  const degraded = researchers?.some((item) => item.degraded) ?? false;
  return <main data-testid="saved-view" className={`${styles.home} ${styles.researchersPage}`}><header className={styles.homeHeader}><div><p className={styles.kicker}>Your library</p><h1>Saved researchers</h1><p className={styles.dashboardSub}>The researchers you chose to keep close.</p>{state.origin && <p className={styles.locationStatus}>Searching near {state.origin.label}</p>}</div><Link className={styles.secondaryButton} href="/dashboard/researchers">Find researchers</Link></header><div className={styles.researcherLayout}><section className={styles.researcherPane}>{error && <p className={styles.error} role="alert">Unable to load saved researchers.</p>}{degraded && <p className={styles.muted} role="status">Some details couldn&apos;t load <button className={styles.textButton} type="button" onClick={() => void refetch()}>Retry</button></p>}{isLoading ? <p className={styles.muted}>Loading saved researchers...</p> : !researchers?.length ? <div className={styles.emptyState}><p>No saved researchers yet.</p><Link className={styles.textLink} href="/dashboard/researchers">Find a researcher</Link></div> : selected ? <ResearcherDetail researcher={selected} onBack={() => setSelected(null)} /> : <div className={styles.researcherList}>{researchers.map((item) => <article data-testid="saved-researcher-row" className={styles.researcherItem} key={item.researcher_id}>{item.researcher ? <button className={styles.researcherItem} type="button" onClick={() => setSelected(item.researcher_id)}><span><strong>{item.researcher.name}</strong><small>{item.researcher.institution.name}</small></span></button> : <span><strong>{item.name}</strong><small>{item.institution_name} · Details unavailable</small></span>}<button className={styles.textButton} type="button" onClick={() => void unsave(item.researcher_id)}>Unsave</button></article>)}</div>}</section><div className={styles.mapWrap}><MapPanel recommendations={mapped} /></div></div></main>;
}

function ResearchersWorkspace() {
  const { state, setRadius, setSelected, setInstitution, setHovered, searchLocation, useCurrentLocation: findMe, removeLocation, setSearchTopic, refresh } = useResearchers();
  const { data: summary } = useDashboardSummary();
  const [topicInput, setTopicInput] = useState('');
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [place, setPlace] = useState('');
  const [placeOptions, setPlaceOptions] = useState<Array<{ id: string; label: string }>>([]);
  const [placeFocused, setPlaceFocused] = useState(false);
  const [placeHighlighted, setPlaceHighlighted] = useState(0);
  const [placeSearching, setPlaceSearching] = useState(false);
  const placeController = useRef<AbortController | null>(null);
  const [locationError, setLocationError] = useState('');
  const [locationSubmitting, setLocationSubmitting] = useState(false);
  const [visibleCount, setVisibleCount] = useState(6);
  const selected = state.recommendations.find((item) => item.id === state.selectedResearcherId);
  const institutionRecommendations = state.selectedInstitutionId
    ? state.recommendations.filter((item) => item.institution.id === state.selectedInstitutionId)
    : state.recommendations;
  const visibleRecommendations = institutionRecommendations.slice(0, visibleCount);
  const hoveredInstitutionId = state.hoveredResearcherId
    ? state.recommendations.find((item) => item.id === state.hoveredResearcherId)?.institution.id
    : null;
  const [mobileTab, setMobileTab] = useState<'list' | 'map'>('list');
  useEffect(() => {
    const query = place.trim();
    placeController.current?.abort();
    if (!placeFocused || query.length < 2) {
      return;
    }
    const controller = new AbortController();
    placeController.current = controller;
    const timer = window.setTimeout(async () => {
      setPlaceSearching(true);
      try {
        const response = await fetch(`/api/places?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        const data = await response.json() as { results?: Array<{ id: string; label: string }>; error?: string };
        if (!response.ok) throw new Error(data.error ?? 'Unable to search places.');
        setPlaceOptions(data.results ?? []);
        setPlaceHighlighted(0);
        setLocationError('');
      } catch (error) {
        if ((error as Error).name !== 'AbortError') setLocationError('Unable to search places right now.');
      } finally {
        if (!controller.signal.aborted) setPlaceSearching(false);
      }
    }, 150);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [place, placeFocused]);

  async function pickPlace(id: string) {
    setLocationSubmitting(true);
    setLocationError('');
    const success = await searchLocation(id);
    setLocationSubmitting(false);
    if (success) {
      setPlace('');
      setPlaceOptions([]);
      setLocationModalOpen(false);
    } else {
      setLocationError('Unable to save that place. Try another result.');
    }
  }
  async function submitTopic(topic: string) {
    const normalized = topic.trim().replace(/\s+/g, ' ');
    if (normalized.length < 2 || normalized.length > 100) return;
    await setSearchTopic(normalized);
    const supabase = getSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase.from('recent_searches').upsert(
        { user_id: user.id, kind: 'topic', query: normalized, created_at: new Date().toISOString() },
        { onConflict: 'user_id,kind,query' },
      );
    }
    setTopicInput('');
  }
  return <main className={`${styles.home} ${styles.researchersPage}`}>
    <header className={styles.homeHeader}><div><p className={styles.kicker}>Discovery</p><h1>Find researchers</h1><p className={styles.dashboardSub}>Suggestions are a friendly starting point, not guaranteed opportunities.</p></div><Link className={styles.secondaryButton} href="/dashboard">Return home</Link></header>
    <div className={styles.researcherLayout}>
      <section className={styles.researcherPane} aria-label="Researcher search">
        <p className={styles.cardEyebrow}>Active interest</p><span className={styles.interestChip}>{state.activeInterest}</span>
        <form className={styles.topicSearch} onSubmit={(event) => { event.preventDefault(); void submitTopic(topicInput); }}>
          <label htmlFor="topic-search">Try another topic</label>
          <input id="topic-search" value={topicInput} onChange={(event) => setTopicInput(event.target.value)} minLength={2} maxLength={100} placeholder="e.g. dark energy" />
        </form>
        {state.searchTopic && <span className={styles.interestChip}>Exploring: {state.searchTopic}<button type="button" aria-label="Clear topic" onClick={() => void setSearchTopic(null)}>×</button></span>}
        {!state.searchTopic && summary?.recentSearches.filter((item) => item.kind === 'topic').slice(0, 5).map((item) => <button className={styles.recentChip} type="button" key={item.id} onClick={() => void submitTopic(item.query)}>{item.query}</button>)}
        <div className={styles.locationActions}><button data-testid="use-location" className={styles.searchBtn} type="button" disabled={state.locationStatus === 'finding'} onClick={() => void findMe()}>{state.locationStatus === 'finding' ? 'Finding you…' : 'Use my location'}</button><button className={styles.secondaryButton} type="button" onClick={() => { setLocationError(''); setLocationModalOpen(true); }}>City or ZIP</button></div>
        {state.locationError && <p className={styles.error} role="alert" aria-live="polite" data-testid="location-error">{state.locationError}</p>}
        {state.origin && <p className={styles.locationStatus}>Searching near {state.origin.label} <button className={styles.textButton} type="button" onClick={() => void removeLocation()}>Remove my location</button></p>}
        <label className={styles.radiusControl} htmlFor="radius">Search radius <strong>{state.radiusKm} km</strong><input id="radius" type="range" min="5" max="500" step="5" value={state.radiusKm} onChange={(event) => setRadius(Number(event.target.value))} /></label>
        <ResearcherCombobox />
        {state.error && <p className={styles.error} role="alert">{state.error}{state.error === 'Research data is busy right now. Try again in a moment.' && <button className={styles.textButton} type="button" onClick={() => void refresh()}>Retry</button>}</p>}
        {state.loading ? <div className={styles.skeletonStack} aria-label="Loading researchers"><span /><span /><span /></div> : selected ? <ResearcherDetail researcher={selected} onBack={() => setSelected(null)} /> : state.origin && state.recommendations.length === 0 ? <div className={styles.emptyState}><p>No researchers within {state.radiusKm} km.</p><button className={styles.secondaryButton} type="button" onClick={() => setRadius(Math.min(500, state.radiusKm + 50))}>Widen search</button></div> : <><div className={styles.resultsHeader}><span>Showing {visibleRecommendations.length} of {institutionRecommendations.length}</span>{state.selectedInstitutionId && state.recommendations.find((item) => item.institution.id === state.selectedInstitutionId) && <InstitutionFilterChip name={state.recommendations.find((item) => item.institution.id === state.selectedInstitutionId)!.institution.name} onClear={() => setInstitution(null)} />}{institutionRecommendations.length > visibleCount && <button className={styles.textButton} type="button" onClick={() => setVisibleCount((count) => Math.min(count + 12, institutionRecommendations.length))}>Show more (+12)</button>}</div><div className={styles.researcherList}>{visibleRecommendations.map((item) => <button data-researcher-id={item.id} className={styles.researcherItem} style={item.institution.id === hoveredInstitutionId ? { borderColor: 'var(--teal-ink)', backgroundColor: 'rgba(60, 174, 163, 0.12)' } : undefined} type="button" key={item.id} onMouseEnter={() => setHovered(item.id)} onMouseLeave={() => setHovered(null)} onFocus={() => setHovered(item.id)} onBlur={() => setHovered(null)} onClick={() => { setSelected(item.id); }}><span><strong>{item.name}</strong><small data-testid="institution-label">{item.institution.name}</small></span><em>{item.distanceKm === null ? 'Nearby' : `${Math.round(item.distanceKm)} km`}</em></button>)}</div></>}
      </section>
      <div className={styles.mobileTabs} role="tablist" aria-label="Find researchers view">
        <button className={mobileTab === 'list' ? styles.mobileTabActive : styles.mobileTab} type="button" role="tab" aria-selected={mobileTab === 'list'} onClick={() => setMobileTab('list')}>List</button>
        <button className={mobileTab === 'map' ? styles.mobileTabActive : styles.mobileTab} type="button" role="tab" aria-selected={mobileTab === 'map'} onClick={() => setMobileTab('map')}>Map</button>
      </div>
      <div className={`${styles.mapWrap} ${mobileTab === 'list' ? styles.mapHiddenMobile : ''}`}><MapPanel recommendations={state.recommendations} visible={mobileTab === 'map'} /></div>
    </div>
    <Modal open={locationModalOpen} title="Choose an area" labelledBy="location-modal-title" onClose={() => { setLocationModalOpen(false); setPlaceFocused(false); setPlaceOptions([]); }}>
      <form className={styles.locationForm} onSubmit={(event) => { event.preventDefault(); if (placeOptions[placeHighlighted]) void pickPlace(placeOptions[placeHighlighted].id); }}>
        <label htmlFor="location-place">City or ZIP code</label>
        <input id="location-place" role="combobox" className={styles.researcherInput} value={place} onChange={(event) => { setPlace(event.target.value); setLocationError(''); setPlaceOptions([]); setPlaceSearching(false); }} onFocus={() => setPlaceFocused(true)} onBlur={(event) => { if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) setPlaceFocused(false); }} onKeyDown={(event) => { if (event.key === 'ArrowDown' && placeOptions.length) { event.preventDefault(); setPlaceHighlighted((current) => Math.min(current + 1, placeOptions.length - 1)); } else if (event.key === 'ArrowUp' && placeOptions.length) { event.preventDefault(); setPlaceHighlighted((current) => Math.max(current - 1, 0)); } else if (event.key === 'Enter' && placeOptions[placeHighlighted]) { event.preventDefault(); void pickPlace(placeOptions[placeHighlighted].id); } else if (event.key === 'Escape' && placeFocused) { event.preventDefault(); setPlaceFocused(false); setPlaceOptions([]); } }} aria-controls="place-options" aria-expanded={placeFocused && place.length >= 2} aria-autocomplete="list" autoComplete="off" />
        {placeFocused && place.trim().length >= 2 && <div id="place-options" role="listbox" className={styles.placeOptions}>{placeSearching ? <p className={styles.placeHint}>Searching places…</p> : placeOptions.length ? placeOptions.map((option, index) => <button type="button" role="option" aria-selected={index === placeHighlighted} className={styles.placeOption} key={option.id} onMouseDown={(event) => event.preventDefault()} onClick={() => void pickPlace(option.id)}>{option.label}</button>) : <p className={styles.placeHint}>No matching place. Try a ZIP code.</p>}</div>}
        <p className={styles.locationNote}>Only a coarse area is saved so we can show nearby researcher suggestions.</p>
        {locationError && <p className={styles.error} role="alert">{locationError}</p>}
        <div className={styles.modalActions}><button className={styles.secondaryButton} type="button" onClick={() => setLocationModalOpen(false)}>Cancel</button><button className={styles.searchBtn} type="submit" disabled={locationSubmitting || !placeOptions[placeHighlighted]}>{locationSubmitting ? 'Saving…' : 'Choose place'}</button></div>
      </form>
    </Modal>
  </main>;
}

function ResearcherCombobox() {
  const { state, setSelected } = useResearchers();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const { data: summary } = useDashboardSummary();
  const recent = summary?.recentSearches.map((item) => item.query) ?? [];
  const options = state.recommendations.filter((item) => `${item.name} ${item.institution.name} ${item.topics.join(' ')}`.toLowerCase().includes(query.toLowerCase()));
  const recentOptions = recent.map((item) => ({ id: item, name: item, institution: { name: 'Recent search' } } as ResearcherSummary));
  const isOpen = focused && query.trim().length >= 2;
  const visibleOptions = [...options, ...recentOptions].filter((item, index, all) => all.findIndex((candidate) => candidate.id === item.id) === index).slice(0, 6);
  return <div className={styles.comboboxLabel} onFocus={() => setFocused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}><label htmlFor="researcher-search">Search researchers</label><input id="researcher-search" role="combobox" className={styles.researcherInput} value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && options[0]) setSelected(options[0].id); }} aria-controls={isOpen ? 'researcher-options' : undefined} aria-expanded={isOpen} aria-autocomplete="list" /><span className={styles.comboboxHint}>Type at least 2 characters to search</span>{isOpen && <div id="researcher-options" role="listbox" className={styles.comboboxOptions}>{visibleOptions.map((item) => <button type="button" role="option" aria-selected={item.id === state.selectedResearcherId} className={styles.comboboxOption} key={item.id} onClick={() => setSelected(item.id)}>{item.name}<small>{item.institution.name}</small></button>)}</div>}</div>;
}

function ResearcherDetail({ researcher, onBack }: { researcher: ResearcherSummary; onBack: () => void }) {
  const queryClient = useQueryClient();
  const { data: detail } = useResearcherDetail(researcher.id);
  const savedResearchers = useSavedResearchers().data ?? [];
  const saved = savedResearchers.some((item) => item.researcher_id === researcher.id);
  const [saveError, setSaveError] = useState('');
  async function toggleSaved() {
    const supabase = getSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const result = saved
      ? await supabase.from('saved_researchers').delete().eq('user_id', user.id).eq('researcher_id', researcher.id)
      : await supabase.from('saved_researchers').insert({ user_id: user.id, researcher_id: researcher.id, name: researcher.name, institution_name: researcher.institution.name });
    if (result.error) {
      setSaveError(result.error.code === 'SC200' ? 'You can save up to 200 items. Remove one before saving another.' : 'Unable to update this saved researcher.');
      return;
    }
    setSaveError('');
    await queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    await queryClient.invalidateQueries({ queryKey: ['saved-researchers'] });
  }
  return <article className={styles.detailCard}><button className={styles.backButton} type="button" onClick={onBack}>Back to results</button><p className={styles.cardEyebrow}>Researcher suggestion</p><h2>{researcher.name}</h2><p className={styles.detailInstitution}>{researcher.institution.name}</p><p className={styles.muted}>Last seen at {researcher.institution.name} · {researcher.affiliationLastSeenYear ?? 'undated'}</p><p className={styles.muted}>This comes from publication records, not confirmed current employment.</p><div className={styles.searchTrail}>{researcher.topics.slice(0, 5).map((topic) => <span key={topic}>{topic}</span>)}</div><p className={styles.detailMetric}>{researcher.recentWorks} recent matching works · {Math.round(researcher.matchScore * 100)}% match</p>{detail && <p className={styles.muted}>{detail.worksCount} works · {detail.citedByCount} citations · h-index {detail.hIndex ?? 'n/a'}</p>}<div className={styles.locationActions}><button className={styles.searchBtn} type="button" onClick={() => void toggleSaved()}>{saved ? 'Unsave researcher' : 'Save researcher'}</button><a className={styles.textLink} href={`https://openalex.org/${researcher.id}`} target="_blank" rel="noopener noreferrer">Open in OpenAlex</a></div>{saveError && <p className={styles.error} role="alert">{saveError}</p>}</article>;
}
