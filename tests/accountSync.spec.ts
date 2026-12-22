// Account saving: which copy wins, and that neither side's writing is silently dropped.
import { test, expect } from '@playwright/test';
import { syncOnce, type Local, type Mark, type Remote, type RemoteRow } from '../src/storage/accountSync';
import { claimPreferences, emptyPreferences, makeInterest, mergeResearch, noResearch, preferencesKey, PREFERENCES_KEY, researchOf, type Research } from '../src/storage/preferences';
import { emptyProfile, noPaper, paperOf, type Paper } from '../src/storage/profile';

const paper = (name = ''): Paper => ({ profile: { ...emptyProfile(), name }, figures: [] });

// One browser and the account it saves to
function browser<T>(value: T, rules: Omit<Local<T>, 'get' | 'set'>) {
  let current = value;
  let mark: Mark | null = null;
  return {
    local: { ...rules, get: () => current, set: (next: T) => { current = next; } },
    marks: { get: () => mark, set: (next: Mark) => { mark = next; } },
    type: (next: T) => { current = next; },
  };
}
function account() {
  let row: RemoteRow | null = null;
  let tick = 0;
  const remote: Remote = {
    stamp: async () => row?.updatedAt ?? null,
    read: async () => row && structuredClone(row),
    write: async (content, expected) => {
      if ((row?.updatedAt ?? null) !== expected) return null;
      row = { content: structuredClone(content), updatedAt: `t${++tick}` };
      return row.updatedAt;
    },
  };
  return { remote, content: () => row?.content as Paper | undefined };
}
const papers = (value = paper()) => browser(value, { clean: paperOf, isEmpty: noPaper, merge: () => null });
const run = <T>(device: ReturnType<typeof browser<T>>, remote: Remote) => syncOnce(device.local, remote, device.marks);

test('a draft follows the student to a new browser, and later edits go back', async () => {
  const saved = account();
  const laptop = papers(paper('Ada'));
  await run(laptop, saved.remote);
  const phone = papers();
  await run(phone, saved.remote);
  expect(phone.local.get().profile.name).toBe('Ada');
  phone.type(paper('Ada L.'));
  await run(phone, saved.remote);
  await run(laptop, saved.remote);
  expect(laptop.local.get().profile.name).toBe('Ada L.');
});

test('an empty browser never overwrites the account, and starting over does clear it', async () => {
  const saved = account();
  const laptop = papers(paper('Ada'));
  await run(laptop, saved.remote);
  await run(papers(), saved.remote);
  expect(saved.content()?.profile.name).toBe('Ada');
  laptop.type(paper());
  await run(laptop, saved.remote);
  expect(saved.content()?.profile.name).toBe('');
});

test('two different drafts are left alone for the student to choose between', async () => {
  const saved = account();
  await run(papers(paper('Account')), saved.remote);
  const other = papers(paper('Device'));
  const result = await run(other, saved.remote);
  expect(result).toMatchObject({ status: 'conflict', device: { profile: { name: 'Device' } }, account: { profile: { name: 'Account' } } });
  expect(other.local.get().profile.name).toBe('Device');
  expect(saved.content()?.profile.name).toBe('Account');
});

test('research areas changed in two places are combined', async () => {
  const saved = account();
  const research = (field: string): Research => researchOf({ interests: [makeInterest(field, null)] });
  const rules = { clean: researchOf, isEmpty: noResearch, merge: mergeResearch };
  await run(browser(research('Physics'), rules), saved.remote);
  const other = browser(research('Biology'), rules);
  await run(other, saved.remote);
  expect(other.local.get().interests.map((i) => i.label).sort()).toEqual(['Biology', 'Physics']);
});

test('the account copy of the preferences holds no key or location', () => {
  const prefs = { ...emptyPreferences(), byoKey: 'sk-secret', location: { geohash: 'dr5ru', label: 'Somewhere' }, note: 'stars' };
  expect(Object.keys(researchOf(prefs)).sort()).toEqual(['activeId', 'interests', 'note', 'onboarded']);
});

test('signed-out choices move into one account only', () => {
  const items = new Map([[PREFERENCES_KEY, '{"note":"stars"}']]);
  const storage = { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v), removeItem: (k: string) => void items.delete(k) };
  expect(claimPreferences(storage, 'a')).toBe(true);
  expect(claimPreferences(storage, 'b')).toBe(false);
  expect([...items.keys()]).toEqual([preferencesKey('a')]);
});
