// Profile store: the student's "preprint" profile. Saved in this browser only; nothing here is sent anywhere.
// Pictures live under their own key so typing doesn't rewrite them on every keystroke.

export const PROFILE_KEY = 'scholarly.profile.v1';
export const FIGURES_KEY = 'scholarly.profile.figures.v1';
export const MAX_FIGURES = 3;

export type Affiliation = { id: string; school: string; detail: string };
export type Project = { id: string; name: string; summary: string };
export type Reference = { id: string; kind: 'class' | 'reading'; text: string };
export type Figure = { id: string; image: string; caption: string };
export type Published = { version: number; firstAt: string; at: string; signature: string };

export type Profile = {
  field: string;
  name: string;
  goal: string;
  affiliations: Affiliation[];
  abstract: string;
  keywords: string[];
  skills: string[];
  projects: Project[];
  references: Reference[];
  published: Published | null;
};

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export function emptyProfile(): Profile {
  return {
    field: '', name: '', goal: '',
    affiliations: [{ id: 'first', school: '', detail: '' }],
    abstract: '', keywords: [], skills: [], projects: [], references: [], published: null,
  };
}

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const rows = (value: unknown) => (Array.isArray(value) ? value.filter(record).filter((row) => typeof row.id === 'string') : []);
const words = (value: unknown) => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && v !== '') : []);

// Rebuilds a profile from storage, dropping anything malformed instead of breaking the page.
export function readProfile(storage: StorageLike | null): Profile {
  const base = emptyProfile();
  if (!storage) return base;
  try {
    const parsed: unknown = JSON.parse(storage.getItem(PROFILE_KEY) ?? 'null');
    if (!record(parsed)) return base;
    const affiliations = rows(parsed.affiliations).map((r) => ({ id: r.id as string, school: text(r.school), detail: text(r.detail) }));
    const p = parsed.published;
    return {
      field: text(parsed.field), name: text(parsed.name), goal: text(parsed.goal),
      affiliations: affiliations.length ? affiliations : base.affiliations,
      abstract: text(parsed.abstract),
      keywords: words(parsed.keywords),
      skills: words(parsed.skills),
      projects: rows(parsed.projects).map((r) => ({ id: r.id as string, name: text(r.name), summary: text(r.summary) })),
      references: rows(parsed.references).map((r) => ({ id: r.id as string, kind: r.kind === 'class' ? 'class' as const : 'reading' as const, text: text(r.text) })),
      published: record(p) && typeof p.version === 'number' && typeof p.at === 'string'
        ? { version: p.version, firstAt: text(p.firstAt) || p.at, at: p.at, signature: text(p.signature) }
        : null,
    };
  } catch {
    return base;
  }
}

export function readFigures(storage: StorageLike | null): Figure[] {
  if (!storage) return [];
  try {
    const parsed: unknown = JSON.parse(storage.getItem(FIGURES_KEY) ?? '[]');
    return rows(parsed)
      .filter((r) => text(r.image).startsWith('data:image/'))
      .map((r) => ({ id: r.id as string, image: r.image as string, caption: text(r.caption) }))
      .slice(0, MAX_FIGURES);
  } catch {
    return [];
  }
}

// A fingerprint of what's on the page, used to tell whether anything changed since publishing.
export function signature(profile: Profile, figures: Figure[]): string {
  const content: Partial<Profile> = { ...profile };
  delete content.published;
  return JSON.stringify([content, figures.map((f) => [f.id, f.caption])]);
}

/** What still has to be filled in before the paper can be published. */
export function missingForPublish(profile: Profile): Array<'field' | 'name' | 'goal' | 'abstract'> {
  return (['field', 'name', 'goal', 'abstract'] as const).filter((key) => !profile[key].trim());
}

// Students may be minors, so publishing stops if the paper contains an email address or phone number.
export function hasContactDetails(profile: Profile, figures: Figure[]): boolean {
  const all = [
    profile.field, profile.name, profile.goal, profile.abstract, ...profile.keywords, ...profile.skills,
    ...profile.affiliations.flatMap((a) => [a.school, a.detail]),
    ...profile.projects.flatMap((p) => [p.name, p.summary]),
    ...profile.references.map((r) => r.text),
    ...figures.map((f) => f.caption),
  ].join('\n');
  const email = /[\w.+-]+@[\w-]+\.[\w.-]+/;
  const phone = /(?<![\w./-])(\+?1[\s.-]?)?(\(\d{3}\)\s?|\d{3}[\s.-])\d{3}[\s.-]?\d{4}(?![\w/-])/;
  return email.test(all) || phone.test(all);
}

/** Version 1 the first time, then v2, v3… like a preprint server. */
export function publish(profile: Profile, figures: Figure[], now = new Date()): Profile {
  const at = now.toISOString();
  return {
    ...profile,
    published: {
      version: (profile.published?.version ?? 0) + 1,
      firstAt: profile.published?.firstAt ?? at,
      at,
      signature: signature(profile, figures),
    },
  };
}

// ---- browser binding (React reads this through useSyncExternalStore) ----
const listeners = new Set<() => void>();
let profileCache: Profile | null = null;
let figureCache: Figure[] | null = null;
const browser = () => (typeof window === 'undefined' ? null : window.localStorage);
const emit = () => listeners.forEach((listener) => listener());

export const getProfile = () => (profileCache ??= readProfile(browser()));
export const getFigures = () => (figureCache ??= readFigures(browser()));

export function subscribeProfile(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// Text is kept on screen even if the device refuses to save it; the error still reaches the caller.
export function updateProfile(change: (current: Profile) => Profile) {
  profileCache = change(getProfile());
  emit();
  window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profileCache));
}

// A picture is only shown once it has really been saved (pictures are what can fill the storage).
export function updateFigures(change: (current: Figure[]) => Figure[]) {
  const next = change(getFigures());
  window.localStorage.setItem(FIGURES_KEY, JSON.stringify(next));
  figureCache = next;
  emit();
}

export function clearProfile() {
  window.localStorage.removeItem(PROFILE_KEY);
  window.localStorage.removeItem(FIGURES_KEY);
  profileCache = emptyProfile();
  figureCache = [];
  emit();
}
