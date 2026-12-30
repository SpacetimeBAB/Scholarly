// The founder's profile is the only student page search engines may ever list, and only when it is switched on.
import { test, expect } from '@playwright/test';
import { PUBLIC_PROFILE, isPublicProfile, isPublicProfilePath } from '../src/lib/seo/public-profile';

test('nobody is public while the switch is off', () => {
  expect(PUBLIC_PROFILE.indexed).toBe(false); // flipping this on is his decision, after he has seen what would be public
  expect(isPublicProfile(PUBLIC_PROFILE.handle)).toBe(false);
  expect(isPublicProfilePath(`/@${PUBLIC_PROFILE.handle}`)).toBe(false);
});

test('a badly encoded address never throws', () => {
  expect(isPublicProfilePath('/%E0%A4%A')).toBe(false);
  expect(isPublicProfilePath('/api/ask')).toBe(false);
});

test('the founder handle follows the same rules as every @name', async () => {
  const { isHandle } = await import('../src/features/profile/handle');
  expect(isHandle(PUBLIC_PROFILE.handle)).toBe(true);
});
