// Remembers how many words this account has already been shown, so only newly unlocked ones play the reveal.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { getOwner, markWordsSeen, subscribeProgress, wordsSeen } from '../../storage/progress';

/** Returns the rank from which words are new on this visit (nothing is new until we know who is signed in). */
export function useNewWords(count: number): number {
  const owner = useSyncExternalStore(subscribeProgress, getOwner, () => undefined);
  const [before, setBefore] = useState<{ owner: string | null; seen: number } | null>(null);

  // Read once per visit, before this visit's words are marked as seen.
  if (owner !== undefined && count > 0 && before?.owner !== owner) setBefore({ owner, seen: wordsSeen(owner) });

  useEffect(() => {
    if (owner !== undefined && count > 0) markWordsSeen(owner, count);
  }, [owner, count]);

  return before && before.owner === owner ? before.seen : Infinity;
}
