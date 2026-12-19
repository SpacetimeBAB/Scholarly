import { test, expect } from '@playwright/test';
import {
  LOCAL_KEY, aiMessagesLeft, clearLocalState, emptyState, getLocalSnapshot, readLocalState, recordProgress, updateLocalState, FREE_AI_MESSAGES_PER_DAY,
} from '../src/lib/local/store';

// Minimal in-memory Storage (the same interface the browser provides) so the real store code runs unmodified.
class MemoryStorage {
  data = new Map<string, string>();
  getItem(key: string) { return this.data.get(key) ?? null; }
  setItem(key: string, value: string) { this.data.set(key, value); }
  removeItem(key: string) { this.data.delete(key); }
}

test.beforeEach(() => {
  (globalThis as unknown as { window: { localStorage: MemoryStorage } }).window = { localStorage: new MemoryStorage() };
  clearLocalState();
});

test('empty storage reads as empty state', () => {
  expect(readLocalState(new MemoryStorage())).toMatchObject({ version: 1, areas: [], savedPapers: [], savedResearchers: [] });
});

test('corrupt or foreign data resets instead of crashing', () => {
  const storage = new MemoryStorage();
  storage.setItem(LOCAL_KEY, '{not json');
  expect(readLocalState(storage).areas).toEqual([]);
  storage.setItem(LOCAL_KEY, JSON.stringify({ version: 99, areas: ['x'] }));
  expect(readLocalState(storage).areas).toEqual([]);
});

test('updates persist to localStorage and notify the snapshot', () => {
  updateLocalState((state) => ({ ...state, areas: ['dark energy'], activeArea: 'dark energy' }));
  const stored = JSON.parse(window.localStorage.getItem(LOCAL_KEY) as string);
  expect(stored.activeArea).toBe('dark energy');
  expect(getLocalSnapshot().areas).toEqual(['dark energy']);
});

test('storage failures are surfaced, not swallowed', () => {
  window.localStorage.setItem = () => { throw new Error('quota'); };
  const originalError = console.error;
  console.error = () => {};
  try {
    expect(() => updateLocalState((state) => ({ ...state, areas: ['a'] }))).toThrow('quota');
  } finally {
    console.error = originalError;
  }
});

test('progress counters increment independently', () => {
  recordProgress('paper_read');
  recordProgress('paper_read');
  recordProgress('email');
  const { progress } = getLocalSnapshot();
  expect(progress.paper_read).toBe(2);
  expect(progress.email).toBe(1);
  expect(progress.account).toBe(0);
});

test('daily AI limit is 5 and resets on a new day', () => {
  expect(FREE_AI_MESSAGES_PER_DAY).toBe(5);
  const state = { ...emptyState(), ai: { day: '2026-12-19', used: 3 } };
  expect(aiMessagesLeft(state, '2026-12-19')).toBe(2);
  expect(aiMessagesLeft({ ...state, ai: { day: '2026-12-19', used: 9 } }, '2026-12-19')).toBe(0);
  expect(aiMessagesLeft(state, '2026-12-20')).toBe(5);
});
