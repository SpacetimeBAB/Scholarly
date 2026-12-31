'use client';

// useRanked: fetches the ranked researchers around an origin (the saved place or a temporary map spot) within a radius.
// Only a coarse geohash is ever kept; a temporary spot and radius changes are never saved.
import { useEffect, useState } from 'react';
import { callApi, errorText } from '../../lib/client/api';
import { keeper, recall } from '../../lib/client/memory';
import type { LocationSource as Source } from '../../lib/client/useLocationSearch';
import { coarseSource } from '../../lib/recommendations/geohash';
import { updatePreferences, type Interest, type StoredLocation } from '../../storage/preferences';
import type { ResearcherSummary } from '../../lib/recommendations/types';
import { recordProgress } from '../../storage/progress';

export type { Source };
export type RankedState = { status: 'idle' | 'loading' | 'ready' | 'error'; results: ResearcherSummary[]; error: string | null; refreshing: boolean; partial?: boolean; unverified?: boolean };
type Done = { key: string; interestId: string; results: ResearcherSummary[]; error: string | null; partial?: boolean; unverified?: boolean };

export function useRanked(interest: Interest | null, location: StoredLocation | null, spot: string | null, radiusKm: number) {
  const [source, setSource] = useState<Source | null>(null); // a place being resolved right now (never stored)
  const [done, setDone] = useState<Done | null>(null);
  const [attempt, setAttempt] = useState(0);
  const origin = spot ?? location?.geohash ?? '';
  const key = `${interest?.id ?? ''}@${origin}@${radiusKm}`;
  const wanted = interest !== null && (source !== null || origin !== '');
  // Fetched before (an earlier radius, or an earlier visit), so it shows at once
  const known = wanted && !source ? recall<ResearcherSummary[]>(`ranked:${key}`) : undefined;
  const current: Done | null = done?.key === key ? done : known ? { key, interestId: interest!.id, results: known, error: null } : null;

  // Loads researchers for the active area (from memory if this exact search was already made).
  useEffect(() => {
    if (!interest || (!origin && !source)) return;
    if (!source && done?.key === key) return; // already on screen (a just-saved place must not search twice)
    const hit = source ? undefined : recall<ResearcherSummary[]>(`ranked:${key}`);
    const controller = new AbortController();
    (async () => {
      if (hit) { setDone({ key, interestId: interest.id, results: hit, error: null }); return; }
      const keep = keeper();
      const where = source ? coarseSource(source) : { geohash: origin };
      const data = await callApi<{ recommendations?: ResearcherSummary[]; location?: StoredLocation; partial?: boolean; unverified?: boolean }>('/api/recommendations', 'Could not load researchers.', {
        signal: controller.signal,
        // persist: a newly picked place is saved to the account; map spots and radius changes never are
        body: { consent: true, coverAll: true, radiusKm, topic: interest.label, ...where, persist: source !== null },
      });
      const results = data.recommendations ?? [];
      const resolved = source && data.location ? { geohash: data.location.geohash, label: data.location.label } : null;
      const doneKey = `${interest.id}@${resolved?.geohash ?? origin}@${radiusKm}`;
      setDone({ key: doneKey, interestId: interest.id, results, error: null, partial: data.partial, unverified: data.unverified });
      if (results.length) recordProgress('search', interest.id); // counts once per research area
      if (source) { if (resolved) updatePreferences((p) => ({ ...p, location: resolved })); setSource(null); }
      // Kept after the save (a new place clears what was remembered). An incomplete answer is asked for again next time.
      if (!data.partial && !data.unverified) keep(`ranked:${doneKey}`, results);
    })().catch((e: unknown) => {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setSource(null);
      setDone({ key, interestId: interest.id, results: [], error: errorText(e, 'Could not load researchers.') });
    });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, source, attempt]);

  // While a new radius or spot loads, the previous results stay up so the list and map do not blink away.
  // A new place being looked up shows as loading, not as the old place's results.
  const same = !source && done && done.interestId === interest?.id && !done.error ? done : null;
  const state: RankedState = !wanted ? { status: 'idle', results: [], error: null, refreshing: false }
    : current && source === null ? (current.error
      ? { status: 'error', results: [], error: current.error, refreshing: false }
      : { status: 'ready', results: current.results, error: null, refreshing: false, partial: current.partial, unverified: current.unverified })
    : same ? { status: 'ready', results: same.results, error: null, refreshing: true }
    : { status: 'loading', results: [], error: null, refreshing: false };
  return { state, resolve: setSource, retry: () => { setDone(null); setAttempt((a) => a + 1); } };
}
