// Runs account saving for the signed-in student: reads and writes the student_saves table and the browser copies.
import { madeClient } from '../../../lib/supabase/made'; // not the client module: that would load the library on every page
import type { Json } from '../../../lib/supabase/database.types';
import { fingerprint, syncOnce, unsaved, type Local, type Mark, type MarkStore, type Remote, type SaveKind, type SyncResult } from '../../storage/accountSync';
import { backupDrafts, claimPreferences, getPreferences, mergeResearch, noResearch, replacedDrafts, researchKeys, researchOf, setPreferencesOwner, updatePreferences, type Research } from '../../storage/preferences';
import { backupPaper, noPaper, paperKeys, paperOf, readPaper, setOwner, writePaper, type Paper } from '../../storage/profile';
import { getSync, setSync, signedOutState } from './syncStore';

const KINDS: SaveKind[] = ['research', 'paper'];
const markKey = (owner: string, kind: SaveKind) => `scholarly.sync.v1:${owner}:${kind}`;
const editedKey = (owner: string) => `scholarly.sync.v1:${owner}:paper-edited`;
// A change of place the account hasn't taken yet: 'save' or 'forget'
const placeKey = (owner: string) => `scholarly.sync.v1:${owner}:place`;
const setPlacePending = (owner: string, pending: 'save' | 'forget' | null) => {
  try {
    if (pending) window.localStorage.setItem(placeKey(owner), pending);
    else window.localStorage.removeItem(placeKey(owner));
  } catch { /* storage blocked: nothing to retry later */ }
};

// Where the two copies of one kind last agreed
const marks = (owner: string, kind: SaveKind): MarkStore => ({
  get() {
    try { return JSON.parse(window.localStorage.getItem(markKey(owner, kind)) ?? 'null') as Mark | null; } catch { return null; }
  },
  set(mark) { window.localStorage.setItem(markKey(owner, kind), JSON.stringify(mark)); },
});

// True while the account copy is being written into this browser, which is not the student editing.
let applying = false;
function apply(write: () => void) {
  applying = true;
  try { write(); } finally { applying = false; }
}

// The browser copies
const areasOf = ({ interests, activeId, note }: Research) => fingerprint({ interests, activeId, note });
const research = (owner: string): Local<Research> => ({
  get: () => researchOf(getPreferences()),
  set: (value) => apply(() => updatePreferences((p) => ({ ...p, ...value }))),
  clean: researchOf,
  isEmpty: noResearch,
  baseOf: areasOf,
  merge(device, account, base) {
    // Writing an email draft here doesn't count as changing the areas or note: the account's newer ones stay.
    const merged = mergeResearch(device, account);
    backupDrafts(window.localStorage, owner, { ...replacedDrafts(account.drafts, merged.drafts), ...replacedDrafts(device.drafts, merged.drafts) });
    if (base === areasOf(device)) return { ...account, drafts: merged.drafts, emails: merged.emails, terms: merged.terms, reads: merged.reads };
    // Only one note fits, so a different one from the account is kept as a backup in this browser.
    if (account.note && account.note !== device.note) window.localStorage.setItem(`scholarly.preferences.note-backup.v1:${owner}`, account.note);
    return merged;
  },
});
const paper = (owner: string): Local<Paper> => ({
  get: () => readPaper(window.localStorage, owner),
  set: (value) => apply(() => { writePaper(window.localStorage, owner, value); setOwner(owner); }),
  clean: paperOf,
  isEmpty: noPaper,
  merge: () => null, // writing can't be combined safely: the student chooses
});

// The account copy (RLS lets a student reach only their own rows)
function remote(owner: string, kind: SaveKind): Remote {
  const table = () => madeClient().from('student_saves');
  const select = (columns: string) => table().select(columns).eq('user_id', owner).eq('kind', kind).maybeSingle<{ content: unknown; updated_at: string }>();
  return {
    async stamp() {
      const { data, error } = await select('updated_at');
      if (error) throw error;
      return data?.updated_at ?? null;
    },
    async read() {
      const { data, error } = await select('content, updated_at');
      if (error) throw error;
      return data ? { content: data.content, updatedAt: data.updated_at } : null;
    },
    async write(content, expected) {
      const row = { content: content as Json, updated_at: new Date().toISOString() };
      const query = expected === null
        ? table().insert({ user_id: owner, kind, ...row })
        : table().update(row).eq('user_id', owner).eq('kind', kind).eq('updated_at', expected);
      const { data, error } = await query.select('updated_at').maybeSingle();
      if (error && error.code !== '23505') throw error; // 23505: another tab or device created it first
      return data?.updated_at ?? null;
    },
  };
}

const running: Partial<Record<SaveKind, Promise<void>>> = {};
const again: Partial<Record<SaveKind, boolean>> = {};
const retries: Partial<Record<SaveKind, number>> = {};
const RETRY = 10_000; // a failed save is tried again until it works

// One kind at a time; a change that arrives mid-save runs once more afterwards.
export function sync(kind: SaveKind): Promise<void> {
  if (running[kind]) { again[kind] = true; return running[kind]; }
  const run = async () => {
    do {
      again[kind] = false;
      window.clearTimeout(retries[kind]);
      const owner = getSync().account;
      if (!owner || (kind === 'paper' && getSync().choice)) return;
      const current = () => getSync().account === owner;
      const wasReady = getSync()[`${kind}Ready`];
      try {
        const pass = (): Promise<SyncResult<unknown>> => kind === 'research'
          ? syncOnce(research(owner), remote(owner, kind), marks(owner, kind), current)
          : syncOnce(paper(owner), remote(owner, kind), marks(owner, kind), current);
        const result = await pass().catch(pass); // one retry, for a copy that moved while saving
        if (!current()) continue;
        if (result.status === 'conflict') {
          const { device, account, accountAt } = result as Extract<SyncResult<Paper>, { status: 'conflict' }>;
          setSync({ choice: { device, account, accountAt, deviceAt: window.localStorage.getItem(editedKey(owner)) } });
        }
        // Something changed while this was saving. Before the first pass no timer is waiting for it, so go again.
        const behind = result.status === 'saved' && unsaved((kind === 'research' ? research(owner) : paper(owner)) as Local<unknown>, marks(owner, kind).get());
        if (behind && !wasReady) again[kind] = true;
        setSync({ [kind]: behind ? 'saving' : 'saved', [`${kind}Ready`]: true });
      } catch {
        if (current()) {
          setSync({ [kind]: 'failed', [`${kind}Ready`]: true });
          retries[kind] = window.setTimeout(() => void sync(kind), RETRY);
        }
      }
    } while (again[kind]);
  };
  return (running[kind] = run().finally(() => { running[kind] = undefined; }));
}

export const syncAll = () => Promise.all(KINDS.map(sync));

/** Saves what is still waiting before signing out, without keeping the student waiting long. */
export const saveBeforeLeaving = () => Promise.race([syncAll(), new Promise((resolve) => window.setTimeout(resolve, 3000))]);

// Sign out: saves, signs out, then removes this account's work from the browser, for shared computers.
// Only what the account already has is removed; anything not yet saved stays here.
export async function signOutAndClear(signOut: () => Promise<{ error: unknown }>) {
  await saveBeforeLeaving();
  const { account: owner, choice } = getSync();
  if (!owner) return void (await signOut());
  const keys: string[] = [];
  try {
    if (!unsaved(research(owner), marks(owner, 'research').get()) && !window.localStorage.getItem(placeKey(owner))) {
      keys.push(...researchKeys(owner), markKey(owner, 'research'));
    }
    if (!choice && !unsaved(paper(owner), marks(owner, 'paper').get())) {
      keys.push(...paperKeys(owner), markKey(owner, 'paper'), editedKey(owner));
    }
  } catch { /* storage blocked: there is nothing to remove */ }
  // A failed request can still end the session here, so look whether it did.
  if ((await signOut()).error && (await madeClient().auth.getSession()).data.session) return; // still signed in: keep everything
  await switchAccount(null); // nothing in the page still points at this account
  keys.forEach((key) => window.localStorage.removeItem(key));
}

// The coarse place saved on the account (a 5-character geohash and a name, never coordinates).
async function loadLocation(owner: string) {
  let pending: string | null = null;
  try { pending = window.localStorage.getItem(placeKey(owner)); } catch { /* storage blocked */ }
  if (pending === 'forget') {
    // Forgotten earlier but the account didn't hear: try again, unless another place has been picked since.
    if (!getPreferences().location) return deletePlace(owner);
    setPlacePending(owner, null);
  }
  const before = JSON.stringify(getPreferences().location);
  const { data, error } = await madeClient().from('profiles').select('location_geohash, location_label').eq('id', owner).maybeSingle();
  // Not if the student has signed out or picked another place while this was loading.
  if (error || getSync().account !== owner || JSON.stringify(getPreferences().location) !== before) return;
  if (data?.location_geohash && data.location_label) {
    const location = { geohash: data.location_geohash, label: data.location_label };
    apply(() => updatePreferences((p) => ({ ...p, location })));
    setPlacePending(owner, null);
    return;
  }
  // A place picked signed out moves to an account that has none.
  const mine = getPreferences().location;
  if (pending !== 'save' || !mine) return;
  const { error: notSaved } = await madeClient().from('profiles')
    .update({ location_geohash: mine.geohash, location_label: mine.label, location_consent_at: new Date().toISOString() })
    .eq('id', owner);
  if (!notSaved) setPlacePending(owner, null);
}

async function deletePlace(owner: string) {
  try {
    if ((await fetch('/api/recommendations', { method: 'DELETE' })).ok) setPlacePending(owner, null);
  } catch { /* offline: tried again at the next sign-in or page load */ }
}

// "Change": forgets the place here and on the account.
export function forgetLocation() {
  updatePreferences((p) => ({ ...p, location: null }));
  const owner = getSync().account;
  if (!owner) return;
  setPlacePending(owner, 'forget');
  void deletePlace(owner);
}

// Called when someone signs in or out.
export async function switchAccount(owner: string | null) {
  if (getSync().account === owner) return;
  setSync(signedOutState(owner));
  setOwner(owner);
  setPreferencesOwner(owner);
  if (!owner) return;
  await Promise.all(KINDS.map((kind) => running[kind])); // lets the last account's saves finish first
  if (getSync().account !== owner) return;
  // What was chosen signed out moves in, unless the account already has its own. If the account can't be
  // reached it moves in too, so nothing seems to vanish; the two are combined at the next successful save.
  const theirs = await remote(owner, 'research').stamp().catch(() => null);
  if (getSync().account !== owner) return;
  if (theirs === null) {
    try {
      if (claimPreferences(window.localStorage, owner)) {
        setPreferencesOwner(owner);
        if (getPreferences().location) setPlacePending(owner, 'save');
      }
    } catch { /* storage full or blocked: it stays signed out */ }
  }
  if (getSync().account !== owner) return;
  void loadLocation(owner).catch(() => {}); // unreachable: this browser's place is used
  await syncAll();
}

/** Something changed in this browser: note when, and say whether the account is behind. */
export function changed(kind: SaveKind): boolean {
  const owner = getSync().account;
  if (applying || !owner || !getSync()[`${kind}Ready`]) return false;
  const local = kind === 'research' ? research(owner) : paper(owner);
  if (!unsaved(local as Local<unknown>, marks(owner, kind).get())) return false;
  if (kind === 'paper') try { window.localStorage.setItem(editedKey(owner), new Date().toISOString()); } catch { /* only used to label versions */ }
  setSync({ [kind]: 'saving' });
  return true;
}

// The student picked one of two papers. The other is kept as a backup in this browser.
export async function choosePaper(keep: 'device' | 'account') {
  const { account: owner, choice } = getSync();
  if (!owner || !choice) return;
  const mine = readPaper(window.localStorage, owner);
  if (keep === 'account') {
    backupPaper(window.localStorage, owner, mine); // throws if it can't be kept, and then nothing is replaced
    paper(owner).set(choice.account);
  } else {
    backupPaper(window.localStorage, owner, choice.account);
  }
  // Mark the account copy as seen, so the chosen version is what stays.
  marks(owner, 'paper').set({ at: choice.accountAt, hash: fingerprint(choice.account) });
  setSync({ choice: null });
  await sync('paper');
}
