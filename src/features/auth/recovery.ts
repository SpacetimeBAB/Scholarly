// Decides whether a sign-in may set a new password: only one that came from an emailed link in the last hour,
// so someone at an unlocked computer can't change the password of whoever is logged in.
const EMAIL_METHODS = ['otp', 'recovery', 'magiclink', 'email/signup', 'invite'];

export function cameFromRecentEmailLink(amr: unknown, now = Date.now()): boolean {
  if (!Array.isArray(amr)) return false;
  return amr.some((entry: { method?: unknown; timestamp?: unknown }) =>
    EMAIL_METHODS.includes(String(entry?.method)) && typeof entry.timestamp === 'number' && now / 1000 - entry.timestamp < 3600);
}
