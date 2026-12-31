// What account saving is doing right now, for the pages that show it.
import { useSyncExternalStore } from 'react';
import type { Paper } from '../../storage/profile';

export type SaveState = 'saving' | 'saved' | 'failed';
export type PaperChoice = { device: Paper; account: Paper; deviceAt: string | null; accountAt: string };

export type SyncState = {
  account: string | null | undefined; // undefined: still finding out who is signed in
  /** True once the account copy has been looked at (or couldn't be), so pages can safely act on what they show. */
  researchReady: boolean;
  paperReady: boolean;
  research: SaveState;
  paper: SaveState;
  choice: PaperChoice | null; // two different papers: the student picks one
};

export const signedOutState = (account: string | null | undefined): SyncState => ({
  account, researchReady: account === null, paperReady: account === null, research: 'saving', paper: 'saving', choice: null,
});

const SERVER = signedOutState(undefined);
let state = SERVER;
const listeners = new Set<() => void>();
export const getSync = () => state;
export function setSync(change: Partial<SyncState>) {
  state = { ...state, ...change };
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const useSync = () => useSyncExternalStore(subscribe, getSync, () => SERVER);
