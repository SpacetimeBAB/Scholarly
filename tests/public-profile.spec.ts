// The founder's profile is the only student page search engines may ever list, and only when it is switched on.
import { test, expect } from '@playwright/test';
import { PUBLIC_PROFILE, isPublicProfile, isPublicProfilePath } from '../src/lib/seo/public-profile';

test('only the founder is public, with any capitals, and nobody else', () => {
  expect(PUBLIC_PROFILE.indexed).toBe(true); // switched on by him on Dec 30 after seeing the preview
  expect(isPublicProfile(PUBLIC_PROFILE.handle)).toBe(true);
  expect(isPublicProfile('jeremiasbranger')).toBe(true);
  expect(isPublicProfilePath(`/@${PUBLIC_PROFILE.handle}`)).toBe(true);
  expect(isPublicProfilePath('/%40JeremiasBranger')).toBe(true);
  expect(isPublicProfile('SomeoneElse')).toBe(false);
  expect(isPublicProfilePath('/@SomeoneElse')).toBe(false);
});

test('a badly encoded address never throws', () => {
  expect(isPublicProfilePath('/%E0%A4%A')).toBe(false);
  expect(isPublicProfilePath('/api/ask')).toBe(false);
});

test('the founder handle follows the same rules as every @name', async () => {
  const { isHandle } = await import('../src/features/profile/handle');
  expect(isHandle(PUBLIC_PROFILE.handle)).toBe(true);
});
