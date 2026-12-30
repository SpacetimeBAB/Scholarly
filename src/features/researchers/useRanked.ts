'use client';

// useRanked: fetches the ranked researchers around an origin (the saved place or a temporary map spot) within a radius.
// Only a coarse geohash is ever kept; a temporary spot and radius changes are never saved.
import { useEffect, useRef, useState } from 'react';
import { coarseSource } from '../../lib/recommendations/geohash';
import { localReset } from '../../lib/resetTime';
import { updatePreferences, type Interest, type StoredLocation } from '../../storage/preferences';
import type { ResearcherSummary } from '../../lib/recommendations/types';
import { recordProgress } from '../../storage/progress';

export type Source = { placeId: string } | { latitude: number; longitude: number };
export type RankedState = { status: 'idle' | 'loading' | 'ready' | 'error'; results: ResearcherSummary[]; error: string | null; refreshing: boolean; partial?: boolean; unverified?: boolean };
type Done = { key: string; interestId: string; results: ResearcherSummary[]; error: string | null; partial?: boolean; unverified?: boolean };

export function useRanked(interest: Interest | null, location: StoredLocation | null, spot: string | null, radiusKm: number) {
  const [source, setSource] = useState<Source | null>(null); // a place being resolved right now (never stored)
  const [done, setDone] = useState<Done | null>(null);
  const [attempt, setAttempt] = useState(0);
  const cache = useRef(new Map<string, ResearcherSummary[]>()); // answers already fetched, so the slider can go back for free
  const origin = spot ?? location?.geohash ?? '';
  const key = `${interest?.id ?? ''}@${origin}@${radiusKm}`;
  const wanted = interest !== null && (source !== null || origin !== '');

  // Loads researchers for the active area (from memory if this exact search was already made).
  useEffect(() => {
    if (!interest || (!origin && !source)) return;
    if (!source && done?.key === key) return; // already on screen (a just-saved place must not search twice)
    const hit = source ? undefined : cache.current.get(key);
    const controller = new AbortController();
    (async () => {
      if (hit) { setDone({ key, interestId: interest.id, results: hit, error: null }); return; }
      const where = source ? coarseSource(source) : { geohash: origin };
      const response = await fetch('/api/recommendations', {
        method: 'POST', signal: controller.signal, headers: { 'Content-Type': 'application/json' },
        // persist: a newly picked place is saved to the account; map spots and radius changes never are
        body: JSON.stringify({ consent: true, coverAll: true, radiusKm, topic: interest.label, ...where, persist: source !== null }),
      });
      // A timeout or crash answers with a web page, not JSON.
      const data = await response.json().catch(() => null) as { recommendations?: ResearcherSummary[]; location?: StoredLocation; error?: string; partial?: boolean; unverified?: boolean } | null;
      if (!response.ok || !data) throw new Error(localReset(data?.error ?? 'Could not load researchers.'));
      const results = data.recommendations ?? [];
      const resolved = source && data.location ? { geohash: data.location.geohash, label: data.location.label } : null;
      const doneKey = `${interest.id}@${resolved?.geohash ?? origin}@${radiusKm}`;
      if (!data.partial && !data.unverified) cache.current.set(doneKey, results); // an incomplete answer is asked for again next time
      setDone({ key: doneKey, interestId: interest.id, results, error: null, partial: data.partial, unverified: data.unverified });
      if (results.length) recordProgress('search', interest.id); // counts once per research area
      if (source) { if (resolved) updatePreferences((p) => ({ ...p, location: resolved })); setSource(null); }
    })().catch((e: unknown) => {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setSource(null);
      setDone({ key, interestId: interest.id, results: [], error: e instanceof Error ? e.message : 'Could not load researchers.' });
    });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, source, attempt]);

  // While a new radius or spot loads, the previous results stay up so the list and map do not blink away.
  // A new place being looked up shows as loading, not as the old place's results.
  const same = !source && done && done.interestId === interest?.id && !done.error ? done : null;
  const state: RankedState = !wanted ? { status: 'idle', results: [], error: null, refreshing: false }
    : done?.key === key && source === null ? (done.error
      ? { status: 'error', results: [], error: done.error, refreshing: false }
      : { status: 'ready', results: done.results, error: null, refreshing: false, partial: done.partial, unverified: done.unverified })
    : same ? { status: 'ready', results: same.results, error: null, refreshing: true }
    : { status: 'loading', results: [], error: null, refreshing: false };
  return { state, resolve: setSource, retry: () => { setDone(null); setAttempt((a) => a + 1); } };
}
