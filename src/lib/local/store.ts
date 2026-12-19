// Local-only mode: everything a logged-out visitor saves lives in this browser's localStorage (one versioned key).
// Logged-in users read/write Supabase instead; migrateLocalToAccount (sync.ts) copies this data up on login.

export const LOCAL_KEY = 'scholarly.local.v1';

export type LocalLocation = { geohash: string; label: string };
export type LocalPaper = { openalex_id: string; title: string; url: string; authors: string | null; publication_year: number | null; venue: string | null; savedAt: string };
export type LocalResearcher = { researcher_id: string; name: string; institution_name: string; savedAt: string };
export type LocalProgressEvent = 'account' | 'email' | 'paper_read' | 'search';

export type LocalState = {
  version: 1;
  /** Research areas the user switches between (first is active unless activeArea says otherwise). */
  areas: string[];
  activeArea: string | null;
  location: LocalLocation | null;
  radiusKm: number;
  savedPapers: LocalPaper[];
  savedResearchers: LocalResearcher[];
  recentSearches: Array<{ id: number; query: string; kind: 'paper' | 'topic' | 'researcher' }>;
  /** Counters that drive the homepage "deciphering" effect. */
  progress: Record<LocalProgressEvent, number> & { firstSeen: string };
  /** AI box usage for today (daily free limit); key bring-your-own never leaves the browser. */
  ai: { day: string; used: number };
};

export function emptyState(): LocalState {
  return {
    version: 1,
    areas: [],
    activeArea: null,
    location: null,
    radiusKm: 50,
    savedPapers: [],
    savedResearchers: [],
    recentSearches: [],
    progress: { account: 0, email: 0, paper_read: 0, search: 0, firstSeen: new Date().toISOString() },
    ai: { day: '', used: 0 },
  };
}

// Reads and validates stored state; corrupt or unknown data resets to empty instead of crashing the app.
export function readLocalState(storage: Pick<Storage, 'getItem'> | null = typeof window === 'undefined' ? null : window.localStorage): LocalState {
  if (!storage) return emptyState();
  try {
    const raw = storage.getItem(LOCAL_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as Partial<LocalState>;
    if (parsed.version !== 1) return emptyState();
    return { ...emptyState(), ...parsed } as LocalState;
  } catch {
    return emptyState();
  }
}

const listeners = new Set<() => void>();
let cached: LocalState | null = null;

export function getLocalSnapshot(): LocalState {
  if (!cached) cached = readLocalState();
  return cached;
}

export function subscribeLocal(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Applies a change, persists it, and notifies React (useSyncExternalStore).
export function updateLocalState(change: (state: LocalState) => LocalState): LocalState {
  const next = change(getLocalSnapshot());
  cached = next;
  try {
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
  } catch (error) {
    // Surface storage failures (quota, private mode) instead of silently losing data.
    console.error('Scholarly: could not save to local storage', error);
    throw error;
  }
  listeners.forEach((listener) => listener());
  return next;
}

export function clearLocalState() {
  cached = emptyState();
  window.localStorage.removeItem(LOCAL_KEY);
  listeners.forEach((listener) => listener());
}

export function recordProgress(event: LocalProgressEvent) {
  updateLocalState((state) => ({ ...state, progress: { ...state.progress, [event]: state.progress[event] + 1 } }));
}

export const FREE_AI_MESSAGES_PER_DAY = 5;

export function todayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function aiMessagesLeft(state: LocalState, today = todayKey()): number {
  return Math.max(0, FREE_AI_MESSAGES_PER_DAY - (state.ai.day === today ? state.ai.used : 0));
}
