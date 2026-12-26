// Progress store: remembers the real things a student has done. It drives how much of the homepage is deciphered.
// Each account (and signed out) has its own copy in this browser; ProgressSync also keeps a signed-in copy on the account.

import { vocabularyKey } from '../features/home/vocabulary';
import { getPreferences } from './preferences';

export const PROGRESS_KEY = 'scholarly.progress.v2';
export type ProgressEvent = 'account' | 'search' | 'profile' | 'paper_read' | 'email' | 'publish';

/** One thing done once. `item` is a scrambled code for what it was done to; `field` is the word list it counts towards. */
export type Entry = { event: ProgressEvent; item: string; field: string; at: string };
export type Progress = { entries: Entry[] };

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

// ---- scoring ----
export const SCORE_WEIGHTS: Record<ProgressEvent, number> = { account: 6, search: 1, profile: 2, paper_read: 3, email: 8, publish: 8 };
/** How many different items of each kind count, so no single habit unlocks the whole page. */
export const LIMITS: Record<ProgressEvent, number> = { account: 1, search: 10, profile: 10, paper_read: 10, email: 3, publish: 1 };
export const FULL_SCORE = 40;
export const FOUNDER_MIN_DAYS = 60;

export const emptyProgress = (): Progress => ({ entries: [] });
export const entryKey = (entry: Pick<Entry, 'event' | 'item'>) => `${entry.event}:${entry.item}`;

// Turns a research area or researcher id into a short code, so neither is kept in readable form.
export function itemCode(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/** Adds entries, skipping anything past the limit for its kind. A repeat only counts if it is older: the first time is the real one. Returns the same object if nothing changed. */
export function addEntries(progress: Progress, added: Entry[]): Progress {
  const entries = [...progress.entries];
  const at = new Map(entries.map((entry, i) => [entryKey(entry), i]));
  const counts: Partial<Record<ProgressEvent, number>> = {};
  for (const { event } of entries) counts[event] = (counts[event] ?? 0) + 1;
  let changed = false;
  for (const entry of added) {
    const known = at.get(entryKey(entry));
    if (known !== undefined) {
      if (Date.parse(entry.at) < Date.parse(entries[known].at)) { entries[known] = entry; changed = true; }
      continue;
    }
    const count = counts[entry.event] ?? 0;
    if (count >= LIMITS[entry.event]) continue;
    at.set(entryKey(entry), entries.length);
    counts[entry.event] = count + 1;
    entries.push(entry);
    changed = true;
  }
  return changed ? { entries } : progress;
}

export const isEntry = (value: unknown): value is Entry => {
  const entry = value as Partial<Entry> | null;
  return typeof entry?.event === 'string' && Object.hasOwn(SCORE_WEIGHTS, entry.event)
    && typeof entry.item === 'string' && typeof entry.field === 'string' && typeof entry.at === 'string';
};

export function readProgress(storage: Pick<Storage, 'getItem'> | null, key = PROGRESS_KEY): Progress {
  if (!storage) return emptyProgress();
  try {
    const parsed = JSON.parse(storage.getItem(key) ?? 'null') as Partial<Progress> | null;
    return Array.isArray(parsed?.entries) ? addEntries(emptyProgress(), parsed.entries.filter(isEntry)) : emptyProgress();
  } catch {
    return emptyProgress(); // corrupt data resets rather than breaking the page
  }
}

export function score(progress: Progress): number {
  return progress.entries.reduce((sum, entry) => sum + SCORE_WEIGHTS[entry.event], 0);
}

/** 0..1: how much of the homepage text is readable. */
export function deciphered(progress: Progress): number {
  return Math.min(1, score(progress) / FULL_SCORE);
}

/** The founder's message needs heavy use AND about two months since the first thing done. */
export function founderUnlocked(progress: Progress, now = new Date()): boolean {
  const first = Math.min(...progress.entries.map((entry) => Date.parse(entry.at)));
  return score(progress) >= FULL_SCORE && (now.getTime() - first) / 86_400_000 >= FOUNDER_MIN_DAYS;
}

/** The field the student has used most, or null before they have used any. `preferred` (their onboarding pick) wins ties. */
export function topField(progress: Progress, preferred: string | null = null): string | null {
  const counts = new Map<string, number>();
  for (const { field } of progress.entries) if (field !== 'general') counts.set(field, (counts.get(field) ?? 0) + 1);
  const most = Math.max(0, ...counts.values());
  if (preferred && preferred !== 'general' && (counts.get(preferred) ?? 0) === most) return preferred;
  return [...counts].find(([, count]) => count === most)?.[0] ?? preferred;
}

/** The word list for the research area that is active right now. */
export function activeField(): string {
  const { interests, activeId } = getPreferences();
  const active = interests.find((i) => i.id === activeId);
  return vocabularyKey(active?.field ?? null, active?.subfield ?? null);
}

// ---- whose progress is it ----
export const keyFor = (owner: string | null) => (owner ? `${PROGRESS_KEY}:${owner}` : PROGRESS_KEY);

// How many words the homepage has already shown this owner (kept on this device only).
const seenKey = (owner: string | null) => (owner ? `scholarly.progress.seen.v1:${owner}` : 'scholarly.progress.seen.v1');

export function wordsSeen(owner: string | null, storage: Pick<Storage, 'getItem'> = window.localStorage): number {
  try { return Number(storage.getItem(seenKey(owner))) || 0; } catch { return 0; }
}

export function markWordsSeen(owner: string | null, count: number, storage: Pick<Storage, 'getItem' | 'setItem'> = window.localStorage) {
  if (count <= wordsSeen(owner, storage)) return;
  try { storage.setItem(seenKey(owner), String(count)); } catch { /* blocked: the words just reveal again next time */ }
}

// Whether the founder's message has already made its entrance for this owner (kept on this device only).
const founderKey = (owner: string | null) => (owner ? `scholarly.progress.founder.v1:${owner}` : 'scholarly.progress.founder.v1');

export function founderSeen(owner: string | null): boolean {
  try { return window.localStorage.getItem(founderKey(owner)) !== null; } catch { return false; }
}

export function markFounderSeen(owner: string | null) {
  try { window.localStorage.setItem(founderKey(owner), '1'); } catch { /* blocked: it plays again next time */ }
}

/** Moves what was done signed out into the account that signs in, so the next account doesn't get it too. */
export function claimProgress(storage: StorageLike, owner: string) {
  const anonymous = readProgress(storage);
  if (!anonymous.entries.length) return;
  storage.setItem(keyFor(owner), JSON.stringify(addEntries(readProgress(storage, keyFor(owner)), anonymous.entries)));
  storage.removeItem(PROGRESS_KEY);
  markWordsSeen(owner, wordsSeen(null, storage), storage);
  storage.removeItem(seenKey(null));
}

// ---- browser binding (React reads this through useProgress) ----
let owner: string | null | undefined; // undefined: still finding out who is signed in
let cache: Progress | null = null;
let waiting: Entry[] = []; // done before we knew who was signed in
const EMPTY = emptyProgress();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

export function getProgress(): Progress {
  if (owner === undefined || typeof window === 'undefined') return EMPTY;
  return (cache ??= readProgress(window.localStorage, keyFor(owner)));
}
export const getOwner = () => owner;

// Another tab saved progress: read it again, so this tab's next save doesn't erase it
function otherTabSaved(event: StorageEvent) {
  if (owner === undefined || event.key !== keyFor(owner)) return;
  cache = null;
  emit();
}

export function subscribeProgress(listener: () => void): () => void {
  if (!listeners.size) window.addEventListener('storage', otherTabSaved);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener('storage', otherTabSaved);
  };
}

/** Adds to the current owner's copy (used for new actions and for what arrives from the account). */
export function keepEntries(entries: Entry[]) {
  const current = getProgress();
  const next = addEntries(current, entries);
  if (next === current) return;
  cache = next;
  try { window.localStorage.setItem(keyFor(owner!), JSON.stringify(next)); } catch { /* storage full or blocked: kept until the page closes */ }
  emit();
}

// Switches to another account's progress.
export function setProgressOwner(next: string | null) {
  owner = next;
  cache = null;
  if (next) try { claimProgress(window.localStorage, next); } catch { /* stays signed-out until it can be saved */ }
  const queued = waiting;
  waiting = [];
  keepEntries(queued);
  emit();
}

/** Call when a student really does something. Doing the same thing again adds nothing. */
export function recordProgress(event: ProgressEvent, item: string, field = activeField()) {
  const entry = { event, item: itemCode(item), field, at: new Date().toISOString() };
  if (owner === undefined) waiting.push(entry);
  else keepEntries([entry]);
}
