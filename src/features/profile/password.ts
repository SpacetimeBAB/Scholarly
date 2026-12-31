/** Whether this account has a Scholarly password to change. An account that only uses Google has none. */
export function hasPassword(providers: unknown, amr: unknown): boolean {
  if (Array.isArray(providers) && providers.includes('email')) return true;
  // Signed in with a password just now or earlier: there is one, whatever the account was made with.
  return Array.isArray(amr) && amr.some((entry: { method?: unknown }) => entry?.method === 'password');
}
