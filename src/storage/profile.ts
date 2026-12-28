// Profile store: the student's "preprint" profile. Saved in this browser; AccountSync also saves a signed-in student's to their account.
// Each account has its own paper, so people sharing a computer don't see each other's. Signed out has one too.
// Pictures live under their own key so typing doesn't rewrite them on every keystroke.

export const PROFILE_KEY = 'scholarly.profile.v1';
export const FIGURES_KEY = 'scholarly.profile.figures.v1';
export const MAX_FIGURES = 3;
const BACKUP_KEY = 'scholarly.profile.backup.v1';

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
export function readProfile(storage: StorageLike | null, key = PROFILE_KEY): Profile {
  const base = emptyProfile();
  if (!storage) return base;
  try {
    const parsed: unknown = JSON.parse(storage.getItem(key) ?? 'null');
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

export function readFigures(storage: StorageLike | null, key = FIGURES_KEY): Figure[] {
  if (!storage) return [];
  try {
    const parsed: unknown = JSON.parse(storage.getItem(key) ?? '[]');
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

// Students may be minors, so publishing stops if the paper contains an email address, phone number,
// social handle or street address.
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
  // Ten digits run together. US area codes and exchanges never start with 0 or 1, which also spares most ISBNs.
  const unspaced = /(?<![\w./-])(\+?1)?[2-9]\d{2}[2-9]\d{6}(?![\w/-])/;
  // "@name", a social profile address, or "snap: name"
  const handle = /(?<![\w.@/\\])@[A-Za-z_][A-Za-z0-9_.]{2,}|\b(instagram|snapchat|tiktok|twitter|x|facebook|linkedin)\.com\/(?!share)[\w.@-]+(\/[\w.-]+)?|\bdiscord\.(gg|com\/invite)\/\w+|\b(instagram|insta|snapchat|snap|tiktok|discord|telegram|whatsapp)\s*(:|handle\b|username\b)\s*@?[\w.]{3,}|\big\s*:\s*@?[\w.]{3,}|\bmy\s+(instagram|insta|snapchat|snap|tiktok|discord)\s+is\s+@?[\w.]{3,}/i;
  // A house number and a street name; years are left alone
  const street = /\b(?!(?:19|20)\d\d\b)\d{1,5}\s+(?:[NSEW]\.?\s+)?(?:(?:[A-Z][A-Za-z'’-]*|\d+(?:st|nd|rd|th))\s+){1,3}(?:Street|St\b|Avenue|Ave\b|Road|Rd\b|Lane|Ln\b|(?<!\b(?:Hard|State|Disk|Flash)\s)Drive|Dr\b(?!\.?\s+[A-Z])|Boulevard|Blvd\b|(?<!\b(?:Tennis|Basketball|Food|Supreme)\s)Court|Terrace)\b/;
  return [email, phone, unspaced, handle, street].some((pattern) => pattern.test(all));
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

// ---- what goes to the account ----
export type Paper = { profile: Profile; figures: Figure[] };

/** Rebuilds a paper from known fields only, so copies from here and from the account compare equal. */
export function paperOf(value: unknown): Paper {
  const { profile, figures } = (typeof value === 'object' && value !== null ? value : {}) as { profile?: unknown; figures?: unknown };
  const from = (part: unknown) => ({ getItem: () => JSON.stringify(part ?? null), setItem: () => {} });
  return { profile: readProfile(from(profile)), figures: readFigures(from(figures)) };
}

export const noPaper = ({ profile, figures }: Paper) => figures.length === 0 && signature(profile, []) === signature(emptyProfile(), []) && !profile.published;

export const readPaper = (storage: StorageLike, owner: string | null): Paper => ({
  profile: readProfile(storage, keyFor(PROFILE_KEY, owner)),
  figures: readFigures(storage, keyFor(FIGURES_KEY, owner)),
});

/** Replaces one account's paper. Pictures go first: they are what can fill the storage. */
export function writePaper(storage: StorageLike, owner: string | null, paper: Paper) {
  storage.setItem(keyFor(FIGURES_KEY, owner), JSON.stringify(paper.figures));
  storage.setItem(keyFor(PROFILE_KEY, owner), JSON.stringify(paper.profile));
}

/** Keeps the version a student didn't choose, so nothing they wrote is lost. */
export function backupPaper(storage: Pick<Storage, 'setItem'>, owner: string, paper: Paper) {
  storage.setItem(keyFor(BACKUP_KEY, owner), JSON.stringify(paper));
}

/** The copies of one account's paper that sign-out may remove once the account has them. */
export const paperKeys = (owner: string) => [PROFILE_KEY, FIGURES_KEY].map((base) => keyFor(base, owner)); // not the backup: it's only here

// ---- whose paper is it ----
type FullStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** The storage key for one account's copy; signed out (null) uses the plain key. */
export const keyFor = (base: string, owner: string | null) => (owner ? `${base}:${owner}` : base);
const declinedKey = (owner: string) => keyFor('scholarly.profile.notmine.v1', owner);

function hasPaper(storage: FullStorage, owner: string | null): boolean {
  const profile = readProfile(storage, keyFor(PROFILE_KEY, owner));
  return readFigures(storage, keyFor(FIGURES_KEY, owner)).length > 0 || signature(profile, []) !== signature(emptyProfile(), []);
}

/** The signed-out paper to ask a newly signed-in student about, if there is one. */
export function paperToClaim(storage: FullStorage, owner: string): Profile | null {
  if (storage.getItem(declinedKey(owner)) || hasPaper(storage, owner) || !hasPaper(storage, null)) return null;
  return readProfile(storage);
}

/** "It's mine": moves the signed-out paper into the account. Moving, not copying, so pictures don't fill the storage. */
export function claimPaper(storage: FullStorage, owner: string) {
  for (const base of [PROFILE_KEY, FIGURES_KEY]) {
    const value = storage.getItem(base);
    if (value === null) continue;
    storage.removeItem(base);
    try {
      storage.setItem(keyFor(base, owner), value);
    } catch (error) {
      storage.setItem(base, value); // put it back rather than lose it
      throw error;
    }
  }
}

/** "It isn't mine": leaves the paper where it is and doesn't ask this account again. */
export function declinePaper(storage: FullStorage, owner: string) {
  storage.setItem(declinedKey(owner), '1');
}

// ---- browser binding (React reads this through useSyncExternalStore) ----
let owner: string | null = null;
const listeners = new Set<() => void>();
let profileCache: Profile | null = null;
let figureCache: Figure[] | null = null;
const browser = () => (typeof window === 'undefined' ? null : window.localStorage);
const emit = () => listeners.forEach((listener) => listener());

export const getProfile = () => (profileCache ??= readProfile(browser(), keyFor(PROFILE_KEY, owner)));
export const getFigures = () => (figureCache ??= readFigures(browser(), keyFor(FIGURES_KEY, owner)));

// Switches to another account's paper (also call after claiming one, to reread it).
export function setOwner(next: string | null) {
  owner = next;
  profileCache = null;
  figureCache = null;
  emit();
}

export function subscribeProfile(listener: () => void): () => void {
  listeners.add(listener);
  // Rereads the paper when another tab changes it, so this tab doesn't save its old copy over it.
  const fromOtherTab = (event: StorageEvent) => {
    if (event.key !== null && event.key !== keyFor(PROFILE_KEY, owner) && event.key !== keyFor(FIGURES_KEY, owner)) return;
    profileCache = null;
    figureCache = null;
    listener();
  };
  if (typeof window !== 'undefined') window.addEventListener('storage', fromOtherTab);
  return () => {
    listeners.delete(listener);
    if (typeof window !== 'undefined') window.removeEventListener('storage', fromOtherTab);
  };
}

// Text is kept on screen even if the device refuses to save it; the error still reaches the caller.
export function updateProfile(change: (current: Profile) => Profile) {
  profileCache = change(getProfile());
  try {
    window.localStorage.setItem(keyFor(PROFILE_KEY, owner), JSON.stringify(profileCache));
  } finally {
    emit(); // after saving, so listeners read what was just stored
  }
}

// A picture is only shown once it has really been saved (pictures are what can fill the storage).
export function updateFigures(change: (current: Figure[]) => Figure[]) {
  const next = change(getFigures());
  window.localStorage.setItem(keyFor(FIGURES_KEY, owner), JSON.stringify(next));
  figureCache = next;
  emit();
}

export function clearProfile() {
  window.localStorage.removeItem(keyFor(PROFILE_KEY, owner));
  window.localStorage.removeItem(keyFor(FIGURES_KEY, owner));
  if (owner) window.localStorage.removeItem(keyFor(BACKUP_KEY, owner));
  profileCache = emptyProfile();
  figureCache = [];
  emit();
}
