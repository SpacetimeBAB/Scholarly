'use client';

// Nearby: "Nearby research", what is being worked on close to the student (active US grants).
// Outside the US, where there is no grant data, it lists nearby researchers instead.
// Location comes from the browser's location button or a typed ZIP/city; only a coarse geohash and place name are kept.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { errorText } from '../../lib/client/api';
import { keeper, recall } from '../../lib/client/memory';
import { ENOUGH, RADIUS_STEPS_MILES } from '../../lib/projects/steps';
import type { NearbyPreprint, ProjectSource, ProjectSummary } from '../../lib/projects/types';
import { updatePreferences, type Interest, type StoredLocation } from '../../storage/preferences';
import type { ResearcherSummary } from '../../lib/recommendations/types';
import { recordProgress } from '../../storage/progress';
import { forgetLocation } from '../account/engine';
import LocationPicker from './LocationPicker';
import { useReportLoading } from './loadingStore';
import { fetchNear, fetchProjects, type Source } from './nearbyApi';
import styles from './Dashboard.module.css';

// Projects in the US, researchers elsewhere
type Found =
  | { kind: 'projects'; projects: ProjectSummary[]; radiusMiles: number; closeCount: number; missing: ProjectSource[]; preprints: NearbyPreprint[]; preprintsFailed: boolean }
  | { kind: 'people'; people: ResearcherSummary[] };
type Loaded = { key: string; found: Found | null; error: string | null };
const FIRST_SHOWN = ENOUGH; // keeps the card short
const MORE_STEP = 3; // how many "Show more" adds
const MILES_PER_KM = 0.621371;

export default function Nearby({ interest, location }: { interest: Interest | null; location: StoredLocation | null }) {
  const [source, setSource] = useState<Source | null>(null); // a location being resolved right now (never stored)
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [more, setMore] = useState({ key: '', count: 0 }); // extra rows asked for, forgotten when the search changes
  const areaId = interest?.id ?? '';
  const key = `${areaId}@${location?.geohash ?? ''}`;
  const known = source ? undefined : recall<Found>(`nearby:${key}`); // fetched before, on an earlier visit
  const current: Loaded | null = loaded?.key === key ? loaded : known ? { key, found: known, error: null } : null;
  const loading = interest !== null && (source !== null || (location !== null && !current)); // a request is still due or in flight

  // Fetches nearby research for the active area and stores the resolved place.
  useEffect(() => {
    if (!interest || (!location && !source)) return;
    if (!source && loaded?.key === key) return;
    const controller = new AbortController();
    (async () => {
      const hit = source ? undefined : recall<Found>(`nearby:${key}`);
      if (hit) { setLoaded({ key, found: hit, error: null }); return; }
      const keep = keeper();
      let complete = true; // an answer with something missing is asked for again next time
      const where = source ?? { geohash: location!.geohash };
      const reply = await fetchProjects(where, interest.label, controller.signal);
      const resolved = reply.location;
      const nextLocation = source && resolved ? { geohash: resolved.geohash, label: resolved.label } : location!;
      let found: Found;
      if (reply.outsideUs) {
        const near = await fetchNear({ geohash: nextLocation.geohash }, interest.label, controller.signal);
        complete = !near.partial && !near.unverified;
        found = { kind: 'people', people: near.recommendations ?? [] };
      } else {
        found = { kind: 'projects', projects: reply.projects ?? [], radiusMiles: reply.radiusMiles!, closeCount: reply.closeCount!, missing: reply.missing ?? [], preprints: reply.preprints ?? [], preprintsFailed: Boolean(reply.preprintsFailed) };
        complete = !found.missing.length && !found.preprintsFailed;
      }
      setLoaded({ key: `${areaId}@${nextLocation.geohash}`, found, error: null });
      if (found.kind === 'projects' ? found.projects.length + found.preprints.length : found.people.length) recordProgress('search', areaId); // counts once per research area
      if (source) { updatePreferences((p) => ({ ...p, location: nextLocation })); setSource(null); }
      if (complete) keep(`nearby:${areaId}@${nextLocation.geohash}`, found); // after the save: a new place clears what was remembered
    })().catch((e: unknown) => {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setSource(null);
      setLoaded({ key, found: null, error: errorText(e, 'Could not load nearby research.') });
    });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, source]);

  const shown = FIRST_SHOWN + (more.key === key ? more.count : 0);

  useReportLoading('nearby', loading); // the onboarding mist waits for this

  const found = !loading && interest && location ? current?.found ?? null : null;
  const total = found ? (found.kind === 'projects' ? found.projects.length : found.people.length) : 0;

  return (
    <section className={styles.block} aria-labelledby="nearby-title">
      <h2 id="nearby-title" className={styles.heading}>Nearby research</h2>
      {location && <p className={styles.near}>Near: {location.label} <button type="button" className={styles.linkButton} onClick={forgetLocation}>Change</button></p>}
      {!location && <LocationPicker onPick={setSource} busy={loading} />}
      {!interest && <p className={styles.empty}>Choose a research area to see researchers nearby.</p>}
      {current?.error && <p role="alert" className={styles.error}>{current.error}</p>}
      {loading && <ul className={styles.list} aria-busy="true">{[0, 1, 2, 3].map((n) => <li key={n} className={styles.skeleton} />)}</ul>}
      {found?.kind === 'projects' && <ProjectRows found={found} shown={shown} />}
      {found?.kind === 'people' && (found.people.length === 0
        ? <p className={styles.empty}>Research area too specific. Try a broader one.</p>
        : <ul className={styles.list}>{found.people.slice(0, shown).map((r) => (
          <li key={r.id} className={styles.item}>
            <div className={styles.itemHead}>
              <p className={styles.itemTitle}>{r.name}</p>
              {r.distanceKm !== null && <span className={styles.distance}>{Math.round(r.distanceKm * MILES_PER_KM)} mi</span>}
            </div>
            <p className={styles.meta}>{r.institution.name}</p>
            {r.topics.length > 0 && <p className={styles.meta}>Working on: {r.topics.slice(0, 2).join(', ')}</p>}
          </li>
        ))}</ul>)}
      {/* Reveals the next few in the same ranking; nothing new is fetched */}
      {total > shown && (
        <button type="button" className={styles.more} onClick={() => setMore({ key, count: shown - FIRST_SHOWN + MORE_STEP })}>Show {Math.min(MORE_STEP, total - shown)} more</button>
      )}
    </section>
  );
}

// The project list: the grant title, then university, lead professor and distance.
function ProjectRows({ found, shown }: { found: Extract<Found, { kind: 'projects' }>; shown: number }) {
  const close = RADIUS_STEPS_MILES[0];
  return (
    <>
      {/* Said out loud when the search had to reach further, or a database was down */}
      {found.radiusMiles > close && found.projects.length > 0 && <p className={styles.near}>{found.projects.length > found.closeCount
        ? `${found.closeCount === 0 ? 'Nothing' : `Only ${found.closeCount}`} within ${close} miles, showing projects up to ${found.radiusMiles} miles away.`
        : `These are all we found within ${found.radiusMiles} miles.`}</p>}
      {found.missing.length > 0 && <p role="status" className={styles.near}>{found.missing.join(' and ')} could not be reached, so some projects may be missing.</p>}
      {found.projects.length === 0
        ? <p className={styles.empty}>No active NSF or NIH projects in this area within {found.radiusMiles} miles. Try a broader research area.</p>
        : <ul className={styles.list}>{found.projects.slice(0, shown).map((p) => (
          <li key={p.id} className={styles.item}>
            <Link href={`/projects/${p.id}`} className={`${styles.itemTitle} ${styles.titleLink}`}>{p.title}</Link>
            <p className={styles.meta}>{p.institution} · Dr. {p.lead} · {Math.round(p.distanceKm * MILES_PER_KM)} mi</p>
          </li>
        ))}</ul>}
      {/* A couple of new preprints when there are few grants */}
      {found.preprints.length > 0 && (
        <>
          <h3 className={styles.subheading}>New preprints nearby</h3>
          <p className={styles.meta}>Early papers from small teams, not yet peer reviewed.</p>
          <ul className={`${styles.list} ${styles.preprints}`}>{found.preprints.map((p) => (
            <li key={p.id} className={styles.item}>
              <Link href={`/papers?id=${p.id}&q=${encodeURIComponent(p.title)}`} className={`${styles.itemTitle} ${styles.titleLink}`}>{p.title}</Link>
              <p className={styles.meta}>{p.institution} · {p.author}{p.others ? ' et al.' : ''} · {Math.round(p.distanceKm * MILES_PER_KM)} mi{p.date && ` · ${p.date}`}</p>
            </li>
          ))}</ul>
        </>
      )}
      {found.preprintsFailed && <p role="status" className={styles.meta}>Preprints could not be loaded.</p>}
    </>
  );
}
