// Account saving: keeps a signed-in student's copy in this browser and their copy on the account in step.
// The browser copy is what the pages read and write; this decides which way to move it.

export type SaveKind = 'research' | 'paper';
export type RemoteRow = { content: unknown; updatedAt: string };
export type Remote = {
  /** When the account copy last changed, or null when there is none (cheap: no content). */
  stamp(): Promise<string | null>;
  read(): Promise<RemoteRow | null>;
  /** Saves only if the account copy still has `expected` as its time. Returns the new time, or null if it moved on. */
  write(content: unknown, expected: string | null): Promise<string | null>;
};

/** This browser's copy. `clean` rebuilds any stored value into the same shape and key order, so copies can be compared. */
export type Local<T> = {
  get(): T;
  set(value: T): void;
  clean(value: unknown): T;
  isEmpty(value: T): boolean;
  /** Combines two changed copies, or null when the student has to choose. `base` is what `baseOf` said when they last agreed. */
  merge(device: T, account: T, base?: string): T | null;
  /** Fingerprints a part that changes rarely, so a merge can tell whether this device touched it. */
  baseOf?(value: T): string;
};

/** What the two copies last agreed on. */
export type Mark = { at: string; hash: string; base?: string };
export type MarkStore = { get(): Mark | null; set(mark: Mark): void };

export type SyncResult<T> = { status: 'saved' } | { status: 'conflict'; device: T; account: T; accountAt: string };

export function fingerprint(value: unknown): string {
  const text = JSON.stringify(value);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return `${text.length}.${(hash >>> 0).toString(16)}`;
}

/** True when this browser has something the account hasn't got yet. */
export function unsaved<T>(local: Local<T>, mark: Mark | null): boolean {
  const value = local.get();
  return mark ? fingerprint(value) !== mark.hash : !local.isEmpty(value);
}

// One pass: compare the two copies and move whichever one is behind.
export async function syncOnce<T>(local: Local<T>, remote: Remote, marks: MarkStore, stillCurrent: () => boolean = () => true): Promise<SyncResult<T>> {
  const saved: SyncResult<T> = { status: 'saved' };
  const markOf = (at: string, value: T): Mark => ({ at, hash: fingerprint(value), ...(local.baseOf && { base: local.baseOf(value) }) });
  const push = async (value: T, expected: string | null): Promise<SyncResult<T>> => {
    const at = await remote.write(value, expected);
    if (at === null) throw new Error('The account copy changed while saving.'); // tried again by the caller
    marks.set(markOf(at, value)); // kept per account, so right even if they have just signed out
    return saved;
  };

  const before = marks.get();
  if (before && !unsaved(local, before) && (await remote.stamp()) === before.at) return saved;

  const row = await remote.read();
  if (!stillCurrent()) return saved;
  const mine = local.get(); // read after waiting, so typing done meanwhile is included
  const mark = marks.get();
  if (!row) return local.isEmpty(mine) && !mark ? saved : push(mine, null);

  const theirs = local.clean(row.content);
  const agree = () => { marks.set(markOf(row.updatedAt, theirs)); return saved; };
  const take = () => { local.set(theirs); return agree(); };
  if (fingerprint(mine) === fingerprint(theirs)) return agree();
  if (!unsaved(local, mark)) return take();
  if (mark && mark.at === row.updatedAt) return push(mine, row.updatedAt);

  // Both sides changed. An empty side never beats a written one.
  if (local.isEmpty(mine)) return take();
  if (local.isEmpty(theirs)) return push(mine, row.updatedAt);
  const merged = local.merge(mine, theirs, mark?.base);
  if (merged === null) return { status: 'conflict', device: mine, account: theirs, accountAt: row.updatedAt };
  local.set(merged);
  return push(merged, row.updatedAt);
}
