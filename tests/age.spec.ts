// The age rule and the browser cleanup after an account is deleted (pure logic).
import { test, expect } from '@playwright/test';
import { ageBlock, signedInRecently, signUpDone, isOldEnough } from '../src/features/account/age';
import { forgetAccount } from '../src/storage/forgetAccount';

test('turning 13 counts once the birth month has ended', () => {
  const now = new Date(2026, 11, 27); // December 2026
  expect(isOldEnough(11, 2013, now)).toBe(true);
  expect(isOldEnough(12, 2013, now)).toBe(false);
  expect(isOldEnough(1, 2014, now)).toBe(false);
  expect(isOldEnough(6, 2009, now)).toBe(true);
});

test('only a real yes counts, and the block is read from the cookie', () => {
  expect(signUpDone({ user_metadata: { age_ok: true, terms_ok: '2026-12-28T00:00:00.000Z' } })).toBe(true);
  expect(signUpDone({ user_metadata: { age_ok: true } })).toBe(false); // hasn't ticked the Terms box
  expect(signUpDone({ user_metadata: { age_ok: 'true', terms_ok: '2026-12-28T00:00:00.000Z' } })).toBe(false);
  expect(signUpDone({})).toBe(false);
  expect(ageBlock('a=1; scholarly-age=1700.u1')).toEqual({ since: 1700, account: 'u1' });
  expect(ageBlock('a=1')).toBeNull();
});

test('deleting an account removes only its copies from the browser', () => {
  const data = new Map(['scholarly.preferences.v1', 'scholarly.preferences.v1:u1', 'scholarly.sync.v1:u1:paper', 'scholarly.profile.v1:u2'].map((key) => [key, 'x']));
  forgetAccount({ get length() { return data.size; }, key: (i) => [...data.keys()][i] ?? null, removeItem: (key) => { data.delete(key); } }, 'u1');
  expect([...data.keys()]).toEqual(['scholarly.preferences.v1', 'scholarly.profile.v1:u2']);
});

test('only this session’s own recent sign-in counts for deleting an account', () => {
  const now = 1_000_000_000;
  const at = (minutesAgo: number, method = 'password') => ({ method, timestamp: now / 1000 - minutesAgo * 60 });
  expect(signedInRecently([at(1)], now)).toBe(true);
  expect(signedInRecently([at(60, 'oauth')], now)).toBe(false);
  expect(signedInRecently([at(1, 'token_refresh'), at(60)], now)).toBe(false); // a refresh isn't a sign-in
  expect(signedInRecently(undefined, now)).toBe(false);
});
