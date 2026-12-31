// The age check: accounts are for people 13 and older. Only the yes/no result is kept, never the birth date.
export const AGE_COOKIE = 'scholarly-age';
export const SORRY = 'Sorry, you can’t have a Scholarly account.';

/** Turning 13 counts once the birth month has ended, since the day isn't asked. `month` is 1 to 12. */
export const isOldEnough = (month: number, year: number, now = new Date()) =>
  (now.getFullYear() - year) * 12 + (now.getMonth() + 1 - month) > 13 * 12;

/** An account counts once it has passed the age check and ticked the Terms box (`terms_ok` is when). */
export const signUpDone = (user: { user_metadata?: Record<string, unknown> } | null | undefined) =>
  user?.user_metadata?.age_ok === true && typeof user.user_metadata.terms_ok === 'string';

/** Deleting an account asks for a fresh sign-in after this long, so an open computer isn't enough. */
export const RECENT_SIGN_IN_MS = 10 * 60_000;

/** Whether this session itself signed in recently, from the `amr` list in its token. The account's last sign-in could be on another device. */
export const signedInRecently = (amr: unknown, now = Date.now()) => Array.isArray(amr) && amr.some((entry: { method?: unknown; timestamp?: unknown }) =>
  entry?.method !== 'token_refresh' && typeof entry?.timestamp === 'number' && now - entry.timestamp * 1000 < RECENT_SIGN_IN_MS);

/** The 24-hour block on this browser: when it started, and the account that was being removed, if there was one. */
export function ageBlock(cookies: string): { since: number; account: string } | null {
  const value = cookies.split('; ').find((part) => part.startsWith(`${AGE_COOKIE}=`))?.slice(AGE_COOKIE.length + 1);
  if (!value) return null;
  const [since, account = ''] = value.split('.');
  return { since: Number(since) || 0, account };
}

// Sets the cookie that stops a second try for a day.
export function blockAge(account = '') {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${AGE_COOKIE}=${Date.now()}.${account}; max-age=86400; path=/; SameSite=Lax${secure}`;
}
