'use client';

// Nearby: "Nearby research", researchers close to the student ranked by interest match and distance.
// Location comes from the browser's location button or a typed ZIP/city; only a coarse geohash and place name are kept.
import { useEffect, useState } from 'react';
import { updatePreferences, type Interest, type StoredLocation } from '../../storage/preferences';
import type { ResearcherSummary } from '../../lib/recommendations/types';
import { recordProgress } from '../../storage/progress';
import { forgetLocation } from '../account/engine';
import styles from './Dashboard.module.css';

type Source = { placeId: string } | { latitude: number; longitude: number };
type Loaded = { key: string; results: ResearcherSummary[]; error: string | null };
type Place = { id: string; label: string };
const MAX_RESULTS = 5; // keeps OpenAlex use low and the card short
const RADIUS_KM = 100;
const MILES_PER_KM = 0.621371;

// Asks the recommendations endpoint for researchers near one location for one research area.
async function fetchNear(location: Source | { geohash: string }, topic: string, signal: AbortSignal) {
  const response = await fetch('/api/recommendations', { method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ consent: true, radiusKm: RADIUS_KM, topic, ...location, persist: !('geohash' in location) }) }); // a newly picked place is saved to the account
  const data = await response.json() as { recommendations?: ResearcherSummary[]; location?: StoredLocation; error?: string };
  if (!response.ok) throw new Error(data.error ?? 'Could not load nearby research.');
  return data;
}

export default function Nearby({ interest, location }: { interest: Interest | null; location: StoredLocation | null }) {
  const [source, setSource] = useState<Source | null>(null); // a location being resolved right now (never stored)
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null); // location / place-search problems
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [searching, setSearching] = useState(false);
  const areaId = interest?.id ?? '';
  const key = `${areaId}@${location?.geohash ?? ''}`;
  const loading = interest !== null && (source !== null || (location !== null && loaded?.key !== key)); // a request is still due or in flight

  // Loads researchers near the student for the active area (top 5) and stores the resolved place.
  useEffect(() => {
    if (!interest || (!location && !source)) return;
    if (!source && loaded?.key === key) return;
    const controller = new AbortController();
    (async () => {
      const where = source ?? { geohash: location!.geohash };
      const reply = await fetchNear(where, interest.label, controller.signal);
      const results = (reply.recommendations ?? []).slice(0, MAX_RESULTS);
      const resolved = reply.location;
      const nextLocation = source && resolved ? { geohash: resolved.geohash, label: resolved.label } : location!;
      setLoaded({ key: `${areaId}@${nextLocation.geohash}`, results, error: null });
      if (results.length) recordProgress('search', areaId); // counts once per research area
      if (source) { updatePreferences((p) => ({ ...p, location: nextLocation })); setSource(null); }
    })().catch((e: unknown) => {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setSource(null);
      setLoaded({ key, results: [], error: e instanceof Error ? e.message : 'Could not load nearby research.' });
    });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, source]);

  // Uses the browser's location (the coordinates go to our server once and are reduced to a coarse place).
  const useMyLocation = () => {
    if (!navigator.geolocation) { setError('This browser cannot share its location. Type a ZIP or city instead.'); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => { setError(null); setSource({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }); },
      () => setError('Location was not shared. Type a ZIP or city instead.'),
      { maximumAge: 600_000, timeout: 15_000 },
    );
  };

  // Looks up places that match the typed ZIP or city.
  const search = async (event: React.FormEvent) => {
    event.preventDefault();
    if (query.trim().length < 2) return;
    setSearching(true); setError(null);
    try {
      const response = await fetch(`/api/places?q=${encodeURIComponent(query.trim())}`);
      const data = await response.json() as { results?: Place[]; error?: string };
      if (!response.ok) throw new Error(data.error ?? 'Could not search places.');
      setPlaces(data.results ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not search places.');
    } finally { setSearching(false); }
  };

  return (
    <section className={styles.block} aria-labelledby="nearby-title">
      <h2 id="nearby-title" className={styles.heading}>Nearby research</h2>
      {location && <p className={styles.near}>Near: {location.label} <button type="button" className={styles.linkButton} onClick={forgetLocation}>Change</button></p>}
      {!location && (
        <div className={styles.locate}>
          <p className={styles.meta}>Only a coarse area is kept, never your exact location.</p>
          <button type="button" className={styles.small} onClick={useMyLocation} disabled={loading}>Use my location</button>
          <form onSubmit={search} className={styles.row}>
            <input className={styles.keyInput} value={query} onChange={(e) => setQuery(e.target.value)} name="place" autoComplete="off" placeholder="ZIP or city…" aria-label="ZIP or city" maxLength={60} />
            <button type="submit" className={styles.small} disabled={searching || query.trim().length < 2}>Find</button>
          </form>
          {places && (places.length === 0
            ? <p className={styles.empty}>No place matched.</p>
            : <ul className={styles.places}>{places.slice(0, 6).map((p) => <li key={p.id}><button type="button" className={styles.place} onClick={() => { setPlaces(null); setError(null); setSource({ placeId: p.id }); }}>{p.label}</button></li>)}</ul>)}
        </div>
      )}
      {!interest && <p className={styles.empty}>Choose a research area to see researchers nearby.</p>}
      {(error ?? (loaded?.key === key ? loaded.error : null)) && <p role="alert" className={styles.error}>{error ?? loaded?.error}</p>}
      {loading && <ul className={styles.list} aria-busy="true">{[0, 1, 2, 3].map((n) => <li key={n} className={styles.skeleton} />)}</ul>}
      {!loading && loaded && !loaded.error && interest && location && (loaded.results.length === 0
        ? <p className={styles.empty}>Research area too specific. Try a broader one.</p>
        : <ul className={styles.list}>{loaded.results.map((r) => (
          <li key={r.id} className={styles.item}>
            <div className={styles.itemHead}>
              <p className={styles.itemTitle}>{r.name}</p>
              {r.distanceKm !== null && <span className={styles.distance}>{Math.round(r.distanceKm * MILES_PER_KM)} mi</span>}
            </div>
            <p className={styles.meta}>{r.institution.name}</p>
            {r.topics.length > 0 && <p className={styles.meta}>Working on: {r.topics.slice(0, 2).join(', ')}</p>}
          </li>
        ))}</ul>)}
    </section>
  );
}
