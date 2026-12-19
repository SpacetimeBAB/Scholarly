'use client';

// React hook over the local store (re-renders on change; empty state during server render).
import { useSyncExternalStore } from 'react';
import { emptyState, getLocalSnapshot, subscribeLocal, type LocalState } from './store';

const SERVER_STATE = emptyState();

export function useLocalState(): LocalState {
  return useSyncExternalStore(subscribeLocal, getLocalSnapshot, () => SERVER_STATE);
}
