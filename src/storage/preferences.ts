// Preferences store: the student's research areas, optional note, approximate location and daily AI count.
// Each account (and signed out) has its own copy in this browser, so people sharing a computer don't see each other's.
// It also holds email drafts to researchers. AccountSync keeps the areas, note and drafts on the account; the AI count and key never leave the browser.

import { emailsOf, mergeEmails, type SentEmails } from './outreach';

export const PREFERENCES_KEY = 'scholarly.preferences.v1';
export const AI_DAILY_LIMIT = 5;

export type Interest = { id: string; field: string; subfield: string | null; label: string };
// Only a coarse geohash and a place name are ever kept; raw coordinates and ZIPs are never stored.
export type StoredLocation = { geohash: string; label: string };
/** An email draft to one researcher. Empty text means it was deleted, so other devices delete it too. */
export type Draft = { name: string; text: string; at: string; subject?: string };
export type Drafts = Record<string, Draft>;
export const DRAFT_MAX = 5000;
export const SUBJECT_MAX = 200;
// Paper notes are kept with the email drafts (same saving, syncing and ownership rules), under this prefix.
export const PAPER_NOTE_PREFIX = 'paper:';
export const paperNoteKey = (paperId: string) => `${PAPER_NOTE_PREFIX}${paperId}`;
/** A term is a few words a student asked to have explained; it can then appear on the homepage. */
export const TERMS_MAX = 48;
export const isTerm = (text: string) => text.length >= 3 && text.length <= 40 && text.split(' ').length <= 4 && /\p{L}/u.test(text);

/** A paper the student has read, used to recommend related ones. */
export type ReadPaper = { id: string; title: string; area: string; at: string };
export const READS_MAX = 20;

export type Preferences = {
  onboarded: boolean;
  interests: Interest[];
  /** The one area being researched right now (an id from `interests`; null only when there are none). */
  activeId: string | null;
  /** Optional free text about what excites the student. Personal data: this device and the student's own account only. */
  note: string;
  location: StoredLocation | null;
  /** Email drafts by researcher id. Private to the student. */
  drafts: Drafts;
  /** Researchers they say they emailed, by researcher id. Private to the student. */
  emails: SentEmails;
  /** Terms explained inside papers, oldest first. */
  terms: string[];
  /** Papers read, oldest first. */
  reads: ReadPaper[];
  ai: { day: string; used: number };
  /** The student's own AI key, kept in this browser only. */
  byoKey: string | null;
};

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export const today = (now = new Date()) => now.toISOString().slice(0, 10);

export function emptyPreferences(now = new Date()): Preferences {
  return { onboarded: false, interests: [], activeId: null, note: '', location: null, drafts: {}, emails: {}, terms: [], reads: [], ai: { day: today(now), used: 0 }, byoKey: null };
}

// Rebuilds a saved term list: valid terms only, no repeats.
function termsOf(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Map(value.filter((t): t is string => typeof t === 'string' && isTerm(t)).map((t) => [t.toLowerCase(), t]));
  return [...seen.values()].slice(-TERMS_MAX);
}

// Rebuilds the reading history: one entry per paper (the newest), oldest first.
function readsOf(value: unknown): ReadPaper[] {
  if (!Array.isArray(value)) return [];
  const byId = new Map<string, ReadPaper>();
  for (const r of value as Array<Partial<ReadPaper> | null>) {
    if (typeof r?.id !== 'string' || typeof r.title !== 'string' || typeof r.at !== 'string') continue;
    if (r.at >= (byId.get(r.id)?.at ?? '')) byId.set(r.id, { id: r.id, title: r.title, area: typeof r.area === 'string' ? r.area : '', at: r.at });
  }
  return [...byId.values()].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)).slice(-READS_MAX);
}

export function addRead(prefs: Preferences, read: ReadPaper): Preferences {
  return { ...prefs, reads: readsOf([...prefs.reads, read]) };
}

export function interestId(field: string, subfield: string | null): string {
  return `${field}${subfield ? `/${subfield}` : ''}`.toLowerCase().replace(/[^a-z0-9/]+/g, '-');
}

export function makeInterest(field: string, subfield: string | null): Interest {
  return { id: interestId(field, subfield), field, subfield, label: subfield ?? field };
}

// Rebuilds saved drafts, sorted by id so two copies compare equal.
function draftsOf(value: unknown): Drafts {
  if (typeof value !== 'object' || value === null) return {};
  return Object.fromEntries(Object.entries(value as Record<string, Partial<Draft> | null>)
    .filter(([, d]) => typeof d?.text === 'string' && typeof d.at === 'string')
    .sort(([a], [b]) => (a < b ? -1 : 1))
    // An empty subject is left out, so older copies still compare equal.
    .map(([id, d]) => [id, { name: typeof d!.name === 'string' ? d!.name : '', text: d!.text as string, at: d!.at as string, ...(typeof d!.subject === 'string' && d!.subject ? { subject: d!.subject } : {}) }]));
}

export function readPreferences(storage: StorageLike | null, now = new Date(), key = PREFERENCES_KEY): Preferences {
  const base = emptyPreferences(now);
  if (!storage) return base;
  try {
    const raw = storage.getItem(key);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Preferences>;
    const interests = Array.isArray(parsed.interests) ? parsed.interests.filter((i) => typeof i?.id === 'string' && typeof i.label === 'string') : [];
    const ids = new Set(interests.map((i) => i.id));
    // Older saves kept a list of active ids; the first valid one becomes the single active area.
    const legacy = (parsed as { activeIds?: unknown }).activeIds;
    const saved = typeof parsed.activeId === 'string' ? parsed.activeId : Array.isArray(legacy) ? legacy.find((id) => typeof id === 'string' && ids.has(id)) : null;
    const activeId = saved && ids.has(saved) ? saved : interests[0]?.id ?? null;
    const ai = parsed.ai && typeof parsed.ai.day === 'string' && typeof parsed.ai.used === 'number' ? parsed.ai : base.ai;
    return {
      onboarded: parsed.onboarded === true,
      interests,
      activeId,
      note: typeof parsed.note === 'string' ? parsed.note : '',
      location: parsed.location && typeof parsed.location.geohash === 'string' && typeof parsed.location.label === 'string' ? parsed.location : null,
      drafts: draftsOf(parsed.drafts),
      emails: emailsOf(parsed.emails),
      terms: termsOf(parsed.terms),
      reads: readsOf(parsed.reads),
      ai,
      byoKey: typeof parsed.byoKey === 'string' && parsed.byoKey ? parsed.byoKey : null,
    };
  } catch {
    return base; // corrupt data resets rather than breaking the page
  }
}

/** Messages left today (resets when the day changes). */
export function aiRemaining(prefs: Preferences, now = new Date()): number {
  return prefs.ai.day === today(now) ? Math.max(0, AI_DAILY_LIMIT - prefs.ai.used) : AI_DAILY_LIMIT;
}

/** Makes one saved area the active one (ignored when it isn't saved). */
export function setActive(prefs: Preferences, id: string): Preferences {
  return prefs.interests.some((i) => i.id === id) ? { ...prefs, activeId: id } : prefs;
}

// ---- what goes to the account ----
export type Research = Pick<Preferences, 'onboarded' | 'interests' | 'activeId' | 'note' | 'drafts' | 'emails' | 'terms' | 'reads'>;

/** The part of the preferences that is saved to the account, rebuilt from known fields only. */
export function researchOf(value: unknown): Research {
  const { onboarded, interests, activeId, note, drafts, emails, terms, reads } = readPreferences({ getItem: () => JSON.stringify(value ?? {}), setItem: () => {} });
  return { onboarded, interests: interests.map(({ id, field, subfield, label }) => ({ id, field, subfield, label })), activeId, note, drafts, emails, terms, reads };
}

export const noResearch = (research: Research) => research.interests.length === 0 && !research.note && Object.keys(research.drafts).length === 0 && Object.keys(research.emails).length === 0 && research.terms.length === 0 && research.reads.length === 0;

/** One draft per researcher: the one edited last wins. */
export function mergeDrafts(device: Drafts, account: Drafts): Drafts {
  const merged = { ...account };
  for (const [id, draft] of Object.entries(device)) if (!merged[id] || draft.at >= merged[id].at) merged[id] = draft;
  return draftsOf(merged);
}

/** Drafts that would be lost when `kept` replaces them. */
export const replacedDrafts = (from: Drafts, kept: Drafts) => Object.fromEntries(Object.entries(from).filter(([id, d]) =>
  d.text && kept[id]?.text && (kept[id].text !== d.text || (kept[id].subject ?? '') !== (d.subject ?? ''))));

/** Both copies changed: keep every area from both. The note typed on this device wins, unless there is none. */
export function mergeResearch(device: Research, account: Research): Research {
  const interests = [...device.interests, ...account.interests.filter((a) => !device.interests.some((d) => d.id === a.id))];
  return researchOf({ onboarded: device.onboarded || account.onboarded, interests, activeId: device.activeId ?? account.activeId, note: device.note || account.note, drafts: mergeDrafts(device.drafts, account.drafts), emails: mergeEmails(device.emails, account.emails), terms: [...account.terms, ...device.terms], reads: [...account.reads, ...device.reads] });
}

// ---- whose preferences are these ----
type FullStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export const preferencesKey = (owner: string | null) => (owner ? `${PREFERENCES_KEY}:${owner}` : PREFERENCES_KEY);

/** Moves what was chosen signed out into an account that has nothing of its own yet. Drafts stay: the student is asked about them. */
export function claimPreferences(storage: FullStorage, owner: string): boolean {
  const signedOut = storage.getItem(PREFERENCES_KEY);
  if (signedOut === null || storage.getItem(preferencesKey(owner)) !== null) return false;
  const prefs = readPreferences(storage);
  if (!Object.keys(prefs.drafts).length) {
    storage.setItem(preferencesKey(owner), signedOut);
    storage.removeItem(PREFERENCES_KEY);
    return true;
  }
  if (!prefs.interests.length && !prefs.note && !prefs.location && !prefs.byoKey) return false;
  storage.setItem(preferencesKey(owner), JSON.stringify({ ...prefs, drafts: {} }));
  storage.setItem(PREFERENCES_KEY, JSON.stringify({ ...emptyPreferences(), drafts: prefs.drafts }));
  return true;
}

// ---- email drafts ----
const declinedKey = (owner: string) => `scholarly.drafts.notmine.v1:${owner}`;
const backupKey = (owner: string) => `scholarly.drafts.backup.v1:${owner}`;

/** Everything holding one account's areas, note, place, AI key and drafts in this browser. */
export const researchKeys = (owner: string) => [preferencesKey(owner), backupKey(owner), `scholarly.preferences.note-backup.v1:${owner}`];

/** Keeps drafts that a newer one replaced, so nothing written is lost. */
export function backupDrafts(storage: FullStorage, owner: string, drafts: Drafts) {
  if (!Object.keys(drafts).length) return;
  storage.setItem(backupKey(owner), JSON.stringify({ ...draftsOf(JSON.parse(storage.getItem(backupKey(owner)) ?? '{}')), ...drafts }));
}

/** Deleting a draft removes its backup too. */
export function dropBackup(storage: FullStorage, owner: string, researcherId: string) {
  const kept = draftsOf(JSON.parse(storage.getItem(backupKey(owner)) ?? '{}'));
  delete kept[researcherId];
  storage.setItem(backupKey(owner), JSON.stringify(kept));
}

/** Signed-out drafts to ask a signed-in student about (not ones they already said aren't theirs). */
export function draftsToClaim(storage: FullStorage, owner: string): Drafts {
  const declined = storage.getItem(declinedKey(owner));
  return Object.fromEntries(Object.entries(readPreferences(storage).drafts).filter(([, d]) => d.text && (declined === null || d.at > declined)));
}

/** "They aren't mine": leaves them where they are and doesn't ask this account about them again. */
export function declineDrafts(storage: FullStorage, owner: string) {
  const newest = Object.values(draftsToClaim(storage, owner)).map((d) => d.at).sort().pop();
  if (newest !== undefined) storage.setItem(declinedKey(owner), newest);
}

/** After they moved into an account: removes them from the signed-out copy. */
export function dropSignedOutDrafts(storage: FullStorage) {
  storage.setItem(PREFERENCES_KEY, JSON.stringify({ ...readPreferences(storage), drafts: {} }));
}

// Drafts from before they were saved with the preferences join the signed-out ones.
export function adoptOldDrafts(storage: FullStorage & Pick<Storage, 'length' | 'key'>) {
  const old = Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((k): k is string => k?.startsWith('scholarly.draft.') === true);
  if (!old.length) return;
  const prefs = readPreferences(storage);
  const found: Drafts = {};
  for (const key of old) {
    const text = storage.getItem(key);
    if (text) found[key.slice('scholarly.draft.'.length)] = { name: '', text, at: new Date(0).toISOString() };
  }
  storage.setItem(PREFERENCES_KEY, JSON.stringify({ ...prefs, drafts: mergeDrafts(prefs.drafts, found) }));
  old.forEach((key) => storage.removeItem(key));
}

// ---- browser binding (React reads this through usePreferences) ----
const listeners = new Set<() => void>();
let owner: string | null = null;
let cache: Preferences | null = null;
const emit = () => listeners.forEach((listener) => listener());

export function getPreferences(): Preferences {
  if (!cache && typeof window !== 'undefined') try { adoptOldDrafts(window.localStorage); } catch { /* storage blocked: they stay where they are */ }
  if (!cache) cache = readPreferences(typeof window === 'undefined' ? null : window.localStorage, new Date(), preferencesKey(owner));
  return cache;
}

// Whose preferences are loaded (null when signed out).
export const getPreferencesOwner = () => owner;

// Switches to another account's preferences (also call after claiming, to reread them).
export function setPreferencesOwner(next: string | null) {
  owner = next;
  cache = null;
  emit();
}

export function subscribePreferences(listener: () => void): () => void {
  listeners.add(listener);
  // Rereads when another tab changes them, so this tab doesn't save its old copy over them.
  const fromOtherTab = (event: StorageEvent) => {
    if (event.key !== null && event.key !== preferencesKey(owner)) return;
    cache = null;
    listener();
  };
  if (typeof window !== 'undefined') window.addEventListener('storage', fromOtherTab);
  return () => {
    listeners.delete(listener);
    if (typeof window !== 'undefined') window.removeEventListener('storage', fromOtherTab);
  };
}

export function updatePreferences(change: (current: Preferences) => Preferences) {
  const next = change(getPreferences());
  cache = next;
  window.localStorage.setItem(preferencesKey(owner), JSON.stringify(next)); // throws on quota/private mode: callers see the real error
  emit();
}

/** The server says today's messages are gone (used on another device, say), so the count shows none left. */
export function markAiUsedUp() {
  updatePreferences((p) => ({ ...p, ai: { day: today(), used: AI_DAILY_LIMIT } }));
}

/** Counts one AI message against today's allowance. */
export function spendAiMessage() {
  updatePreferences((p) => {
    const day = today();
    return { ...p, ai: p.ai.day === day ? { day, used: p.ai.used + 1 } : { day, used: 1 } };
  });
}
