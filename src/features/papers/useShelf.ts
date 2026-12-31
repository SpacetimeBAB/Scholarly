'use client';

// Shelf hooks: the foundational papers for an area, and the recommendations built from what the student has done.
import { useSyncExternalStore } from 'react';
import { useReply } from '../../lib/client/useReply';
import { signalsFor, type Recommended } from '../../lib/papers/recommend';
import type { Interest, Preferences } from '../../storage/preferences';
import { emptyProfile, getProfile, subscribeProfile } from '../../storage/profile';

const NO_PROFILE = emptyProfile();
const results = (reply: { results?: Recommended[] }) => reply.results;

// Fetches one shelf, and remembers it for when the student comes back.
function useFetched(request: string | null) {
  const { data, error, retry } = useReply<Recommended[]>(request, { fallback: 'Could not load papers.', read: results, remember: true });
  return { papers: data, error, retry };
}

export const useFoundational = (interest: Interest | null) =>
  useFetched(interest ? `/api/papers/foundational?interest=${encodeURIComponent(interest.label)}` : null);

export function useRecommended(interest: Interest | null, prefs: Preferences) {
  const { keywords } = useSyncExternalStore(subscribeProfile, getProfile, () => NO_PROFILE);
  return useFetched(interest ? `/api/papers/recommended\n${JSON.stringify(signalsFor(interest, prefs, keywords))}` : null);
}
