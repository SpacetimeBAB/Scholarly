'use client';

// useRanked: fetches the ranked researchers near the student for the active research area.
// Location comes from saved preferences (a coarse geohash) or a place the student just picked; raw coordinates are never kept.
import { useEffect, useState } from 'react';
import { updatePreferences, type Interest, type StoredLocation } from '../../storage/preferences';
import type { ResearcherSummary } from '../../lib/recommendations/types';

export type Source = { placeId: string } | { latitude: number; longitude: number };
export type RankedState = { status: 'idle' | 'loading' | 'ready' | 'error'; results: ResearcherSummary[]; error: string | null };

export const RADIUS_KM = 150;
const MAX_PEOPLE = 40; // the list is capped so the profile requests and map stay light

export function useRanked(interest: Interest | null, location: StoredLocation | null) {
  const [source, setSource] = useState<Source | null>(null); // a place being resolved right now (never stored)
  const [done, setDone] = useState<{ key: string; results: ResearcherSummary[]; error: string | null } | null>(null);
  const key = `${interest?.id ?? ''}@${location?.geohash ?? ''}`;
  const wanted = interest !== null && (source !== null || location !== null);

  // Loads researchers for the active area near the saved place (or the place just chosen).
  useEffect(() => {
    if (!interest || (!location && !source)) return;
    if (!source && done?.key === key) return;
    const controller = new AbortController();
    (async () => {
      const where = source ?? { geohash: location!.geohash };
      const response = await fetch('/api/recommendations', {
        method: 'POST', signal: controller.signal, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consent: true, radiusKm: RADIUS_KM, topic: interest.label, ...where }),
      });
      const data = await response.json() as { recommendations?: ResearcherSummary[]; location?: StoredLocation; error?: string };
      if (!response.ok) throw new Error(data.error ?? 'Could not load researchers.');
      const next = source && data.location ? { geohash: data.location.geohash, label: data.location.label } : location!;
      setDone({ key: `${interest.id}@${next.geohash}`, results: (data.recommendations ?? []).slice(0, MAX_PEOPLE), error: null });
      if (source) { updatePreferences((p) => ({ ...p, location: next })); setSource(null); }
    })().catch((e: unknown) => {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setSource(null);
      setDone({ key, results: [], error: e instanceof Error ? e.message : 'Could not load researchers.' });
    });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, source]);

  const current = done?.key === key ? done : null;
  const state: RankedState = !wanted ? { status: 'idle', results: [], error: null }
    : source !== null || !current ? { status: 'loading', results: [], error: null }
    : current.error ? { status: 'error', results: [], error: current.error }
    : { status: 'ready', results: current.results, error: null };
  return { state, resolve: setSource, retry: () => setDone(null) };
}
