'use client';

// Shelf hooks: the foundational papers for an area, and the recommendations built from what the student has done.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { MAX_READ_SIGNALS, MAX_WORD_SIGNALS, type Recommended, type Signals } from '../../lib/papers/recommend';
import { PAPER_NOTE_PREFIX, type Interest, type Preferences } from '../../storage/preferences';
import { emptyProfile, getProfile, subscribeProfile } from '../../storage/profile';

type State = { key: string; papers: Recommended[] | null; error: string | null };
const NO_PROFILE = emptyProfile();

// Fetches one shelf; `request` is the address, plus a body when it is a POST.
function useFetched(request: string | null) {
  const [state, setState] = useState<State | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = `${request}#${attempt}`;
  const current = state?.key === key ? state : null; // a result only counts for what it was fetched for

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    const [url, body] = request.split('\n');
    (async () => {
      const response = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: controller.signal } : { signal: controller.signal });
      const data = await response.json().catch(() => ({})) as { results?: Recommended[]; error?: string };
      if (!response.ok || !data.results) throw new Error(data.error ?? 'Could not load papers.');
      setState({ key, papers: data.results, error: null });
    })().catch((e: unknown) => {
      if (controller.signal.aborted) return;
      setState({ key, papers: null, error: e instanceof Error ? e.message : 'Could not load papers.' });
    });
    return () => controller.abort();
  }, [request, key]);

  return { papers: current?.papers ?? null, error: current?.error ?? null, retry: () => setAttempt((n) => n + 1) };
}

export const useFoundational = (interest: Interest | null) =>
  useFetched(interest ? `/api/papers/foundational?interest=${encodeURIComponent(interest.label)}` : null);

// What the recommendations are built from: papers read or noted in this area, then profile keywords and explained terms.
function signalsFor(interest: Interest, prefs: Preferences, keywords: string[]): Signals {
  const noted = Object.entries(prefs.drafts)
    .filter(([key, d]) => key.startsWith(PAPER_NOTE_PREFIX) && d.text)
    .map(([key, d]) => ({ id: key.slice(PAPER_NOTE_PREFIX.length), title: d.name, at: d.at }));
  const reads = [...noted, ...prefs.reads.filter((r) => r.area === interest.id)].sort((a, b) => (a.at < b.at ? 1 : -1));
  const unique = [...new Map(reads.map((r) => [r.id, { id: r.id, title: r.title }])).values()];
  const term = prefs.terms.at(-1);
  const words = [...(term ? [{ word: term, from: 'term' as const }] : []), ...keywords.map((word) => ({ word, from: 'profile' as const }))];
  return { area: interest.label, reads: unique.slice(0, MAX_READ_SIGNALS), words: words.slice(0, MAX_WORD_SIGNALS), seen: prefs.reads.map((r) => r.id) };
}

export function useRecommended(interest: Interest | null, prefs: Preferences) {
  const { keywords } = useSyncExternalStore(subscribeProfile, getProfile, () => NO_PROFILE);
  return useFetched(interest ? `/api/papers/recommended\n${JSON.stringify(signalsFor(interest, prefs, keywords))}` : null);
}
