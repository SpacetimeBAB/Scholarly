// Progress store: counts what a visitor does (account, emails, papers read, searches). It drives how much of the homepage is deciphered.
// Lives in this browser's localStorage; the account sync arrives with the Supabase phase.

export const PROGRESS_KEY = 'scholarly.progress.v1';
export type ProgressEvent = 'account' | 'email' | 'paper_read' | 'search';

export type Progress = {
  firstSeen: string;
  counts: Record<ProgressEvent, number>;
  /** Free-text research field used to pick the vocabulary shown on the homepage. */
  field: string | null;
};

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export function emptyProgress(now = new Date()): Progress {
  return { firstSeen: now.toISOString(), counts: { account: 0, email: 0, paper_read: 0, search: 0 }, field: null };
}

export function readProgress(storage: StorageLike | null, now = new Date()): Progress {
  if (!storage) return emptyProgress(now);
  try {
    const raw = storage.getItem(PROGRESS_KEY);
    if (!raw) return emptyProgress(now);
    const parsed = JSON.parse(raw) as Partial<Progress>;
    if (typeof parsed.firstSeen !== 'string' || typeof parsed.counts !== 'object' || parsed.counts === null) return emptyProgress(now);
    const base = emptyProgress(now);
    return { firstSeen: parsed.firstSeen, field: typeof parsed.field === 'string' ? parsed.field : null, counts: { ...base.counts, ...parsed.counts } };
  } catch {
    return emptyProgress(now); // corrupt data resets rather than breaking the page
  }
}

export const SCORE_WEIGHTS: Record<ProgressEvent, number> = { account: 6, email: 8, paper_read: 3, search: 1 };
export const FULL_SCORE = 40;
export const FOUNDER_MIN_DAYS = 60;

export function score(progress: Progress): number {
  return (Object.keys(SCORE_WEIGHTS) as ProgressEvent[]).reduce((sum, key) => sum + progress.counts[key] * SCORE_WEIGHTS[key], 0);
}

/** 0..1: how much of the homepage text is readable. */
export function deciphered(progress: Progress): number {
  return Math.min(1, score(progress) / FULL_SCORE);
}

/** The founder's message needs heavy use AND about two months since the first visit. */
export function founderUnlocked(progress: Progress, now = new Date()): boolean {
  const days = (now.getTime() - new Date(progress.firstSeen).getTime()) / 86_400_000;
  return score(progress) >= FULL_SCORE && days >= FOUNDER_MIN_DAYS;
}

// ---- browser binding (React reads this through useProgress) ----
const listeners = new Set<() => void>();
let cache: Progress | null = null;

export function getProgress(): Progress {
  if (!cache) cache = readProgress(typeof window === 'undefined' ? null : window.localStorage);
  return cache;
}

export function subscribeProgress(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function save(next: Progress) {
  cache = next;
  window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(next)); // throws on quota/private mode: callers see the real error
  listeners.forEach((listener) => listener());
}

export function recordProgress(event: ProgressEvent) {
  const current = getProgress();
  save({ ...current, counts: { ...current.counts, [event]: current.counts[event] + 1 } });
}

export function setProgressField(field: string | null) {
  save({ ...getProgress(), field });
}
