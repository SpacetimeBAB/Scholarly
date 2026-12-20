'use client';

import { useSyncExternalStore } from 'react';
import { emptyProgress, getProgress, subscribeProgress, type Progress } from './progress';

const SERVER = emptyProgress(new Date(0));

// Reads the visitor's progress; the server render and first paint use an empty one so hydration matches.
export function useProgress(): Progress {
  return useSyncExternalStore(subscribeProgress, getProgress, () => SERVER);
}
