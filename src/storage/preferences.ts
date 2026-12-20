// Preferences store: the student's research areas, optional note, approximate location and daily AI count.
// Lives in this browser's localStorage (signed-out mode, as the sketch says); account sync arrives with the Supabase phase.

export const PREFERENCES_KEY = 'scholarly.preferences.v1';
export const AI_DAILY_LIMIT = 5;

export type Interest = { id: string; field: string; subfield: string | null; label: string };
// Only a coarse geohash and a place name are ever kept; raw coordinates and ZIPs are never stored.
export type StoredLocation = { geohash: string; label: string };

export type Preferences = {
  onboarded: boolean;
  interests: Interest[];
  /** Ids of the areas currently being researched (a subset of interests, never empty when interests exist). */
  activeIds: string[];
  /** Optional free text about what excites the student. Personal data: stays on this device. */
  note: string;
  location: StoredLocation | null;
  ai: { day: string; used: number };
  /** The student's own AI key, kept in this browser only. */
  byoKey: string | null;
};

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export const today = (now = new Date()) => now.toISOString().slice(0, 10);

export function emptyPreferences(now = new Date()): Preferences {
  return { onboarded: false, interests: [], activeIds: [], note: '', location: null, ai: { day: today(now), used: 0 }, byoKey: null };
}

export function interestId(field: string, subfield: string | null): string {
  return `${field}${subfield ? `/${subfield}` : ''}`.toLowerCase().replace(/[^a-z0-9/]+/g, '-');
}

export function makeInterest(field: string, subfield: string | null): Interest {
  return { id: interestId(field, subfield), field, subfield, label: subfield ?? field };
}

export function readPreferences(storage: StorageLike | null, now = new Date()): Preferences {
  const base = emptyPreferences(now);
  if (!storage) return base;
  try {
    const raw = storage.getItem(PREFERENCES_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Preferences>;
    const interests = Array.isArray(parsed.interests) ? parsed.interests.filter((i) => typeof i?.id === 'string' && typeof i.label === 'string') : [];
    const ids = new Set(interests.map((i) => i.id));
    const activeIds = (Array.isArray(parsed.activeIds) ? parsed.activeIds : []).filter((id) => ids.has(id));
    const ai = parsed.ai && typeof parsed.ai.day === 'string' && typeof parsed.ai.used === 'number' ? parsed.ai : base.ai;
    return {
      onboarded: parsed.onboarded === true,
      interests,
      activeIds: activeIds.length || !interests.length ? activeIds : [interests[0].id],
      note: typeof parsed.note === 'string' ? parsed.note : '',
      location: parsed.location && typeof parsed.location.geohash === 'string' && typeof parsed.location.label === 'string' ? parsed.location : null,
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

/** Toggles one area on or off; the last active area cannot be turned off. */
export function toggleActive(prefs: Preferences, id: string): Preferences {
  const on = prefs.activeIds.includes(id);
  if (on && prefs.activeIds.length === 1) return prefs;
  return { ...prefs, activeIds: on ? prefs.activeIds.filter((x) => x !== id) : [...prefs.activeIds, id] };
}

// ---- browser binding (React reads this through usePreferences) ----
const listeners = new Set<() => void>();
let cache: Preferences | null = null;

export function getPreferences(): Preferences {
  if (!cache) cache = readPreferences(typeof window === 'undefined' ? null : window.localStorage);
  return cache;
}

export function subscribePreferences(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function updatePreferences(change: (current: Preferences) => Preferences) {
  const next = change(getPreferences());
  cache = next;
  window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(next)); // throws on quota/private mode: callers see the real error
  listeners.forEach((listener) => listener());
}

/** Counts one AI message against today's allowance. */
export function spendAiMessage() {
  updatePreferences((p) => {
    const day = today();
    return { ...p, ai: p.ai.day === day ? { day, used: p.ai.used + 1 } : { day, used: 1 } };
  });
}
