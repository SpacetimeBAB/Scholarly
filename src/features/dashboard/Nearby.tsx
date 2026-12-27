'use client';

// Nearby: "Nearby research", researchers close to the student ranked by interest match and distance.
// Location comes from the browser's location button or a typed ZIP/city; only a coarse geohash and place name are kept.
import { useEffect, useState } from 'react';
import { updatePreferences, type Interest, type StoredLocation } from '../../storage/preferences';
import type { ResearcherSummary } from '../../lib/recommendations/types';
import { recordProgress } from '../../storage/progress';
import { forgetLocation } from '../account/engine';
import LocationPicker from './LocationPicker';
import { useReportLoading } from './loadingStore';
import { fetchNear, type Source } from './nearbyApi';
import styles from './Dashboard.module.css';

type Loaded = { key: string; results: ResearcherSummary[]; error: string | null };
const FIRST_SHOWN = 5; // keeps the card short
const MORE_STEP = 3; // how many "Show more" adds
const MILES_PER_KM = 0.621371;

export default function Nearby({ interest, location }: { interest: Interest | null; location: StoredLocation | null }) {
  const [source, setSource] = useState<Source | null>(null); // a location being resolved right now (never stored)
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [more, setMore] = useState({ key: '', count: 0 }); // extra rows asked for, forgotten when the search changes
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
      const results = reply.recommendations ?? []; // already ranked by interest match and distance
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

  const shown = FIRST_SHOWN + (more.key === key ? more.count : 0);

  useReportLoading('nearby', loading); // the onboarding mist waits for this

  return (
    <section className={styles.block} aria-labelledby="nearby-title">
      <h2 id="nearby-title" className={styles.heading}>Nearby research</h2>
      {location && <p className={styles.near}>Near: {location.label} <button type="button" className={styles.linkButton} onClick={forgetLocation}>Change</button></p>}
      {!location && <LocationPicker onPick={setSource} busy={loading} />}
      {!interest && <p className={styles.empty}>Choose a research area to see researchers nearby.</p>}
      {loaded?.key === key && loaded.error && <p role="alert" className={styles.error}>{loaded.error}</p>}
      {loading && <ul className={styles.list} aria-busy="true">{[0, 1, 2, 3].map((n) => <li key={n} className={styles.skeleton} />)}</ul>}
      {!loading && loaded && !loaded.error && interest && location && (loaded.results.length === 0
        ? <p className={styles.empty}>Research area too specific. Try a broader one.</p>
        : <><ul className={styles.list}>{loaded.results.slice(0, shown).map((r) => (
          <li key={r.id} className={styles.item}>
            <div className={styles.itemHead}>
              <p className={styles.itemTitle}>{r.name}</p>
              {r.distanceKm !== null && <span className={styles.distance}>{Math.round(r.distanceKm * MILES_PER_KM)} mi</span>}
            </div>
            <p className={styles.meta}>{r.institution.name}</p>
            {r.topics.length > 0 && <p className={styles.meta}>Working on: {r.topics.slice(0, 2).join(', ')}</p>}
          </li>
        ))}</ul>
        {/* Reveals the next few in the same ranking; nothing new is fetched */}
        {loaded.results.length > shown && (
          <button type="button" className={styles.more} onClick={() => setMore({ key, count: shown - FIRST_SHOWN + MORE_STEP })}>Show {Math.min(MORE_STEP, loaded.results.length - shown)} more</button>
        )}</>)}
    </section>
  );
}
