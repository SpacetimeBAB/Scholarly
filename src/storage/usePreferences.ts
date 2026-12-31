'use client';

import { useSyncExternalStore } from 'react';
import { emptyPreferences, getPreferences, subscribePreferences, type Preferences } from './preferences';

const SERVER = emptyPreferences(new Date(0));

// Reads the student's saved preferences; the server render and first paint use an empty set so hydration matches.
export function usePreferences(): Preferences {
  return useSyncExternalStore(subscribePreferences, getPreferences, () => SERVER);
}
