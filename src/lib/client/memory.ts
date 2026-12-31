// Remembers answers already fetched, so coming back to a tab shows them at once without asking again.
// Held in this page's memory only (a reload starts over). Everything is dropped when the account,
// the research area or the location changes.
import { getPreferences, getPreferencesOwner, subscribePreferences } from '../../storage/preferences';

const answers = new Map<string, unknown>();
let owner: string | null = null;
let scope = '';
let account = 0; // goes up on every sign-in, sign-out and account switch

// Drops everything if what the answers were for has changed.
function check() {
  const prefs = getPreferences();
  const who = getPreferencesOwner();
  const area = prefs.interests.find((i) => i.id === prefs.activeId);
  const next = JSON.stringify([who, area?.id, area?.label, prefs.location?.geohash]);
  if (who !== owner) account += 1;
  if (next !== scope) answers.clear();
  owner = who;
  scope = next;
}
if (typeof window !== 'undefined') subscribePreferences(check);

export function recall<T>(key: string): T | undefined {
  if (typeof window === 'undefined') return undefined;
  check();
  return answers.get(key) as T | undefined;
}

/** Call when a request starts. The answer is not kept if the account changed while it was on its way. */
export function keeper() {
  check();
  const asked = account;
  return (key: string, answer: unknown) => {
    check();
    if (asked === account) answers.set(key, answer);
  };
}
