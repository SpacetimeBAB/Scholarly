// Says which of the student's actions unlocked each deciphered word. Worked out from what progress already stores.
import { FULL_SCORE, SCORE_WEIGHTS, itemCode, type Entry, type Progress } from '../../storage/progress';
import type { Interest } from '../../storage/preferences';
import { vocabularyFor } from './vocabulary';

/** How many words are readable at a full score. */
const MOST_WORDS = vocabularyFor(null).length * 4;

/** The action that unlocked the word with this rank: points are spent on words in the order things were done. */
export function unlockedBy(progress: Progress, rank: number): Entry | null {
  let points = 0;
  for (const entry of [...progress.entries].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    points += SCORE_WEIGHTS[entry.event];
    if (Math.floor(Math.min(1, points / FULL_SCORE) * MOST_WORDS) > rank) return entry;
  }
  return null;
}

// The sentence shown on a word, e.g. "Unlocked by searching Plasma physics · Dec 22"
export function unlockLabel(entry: Entry, interests: Interest[]): string {
  const field = entry.field === 'general' ? '' : entry.field;
  const area = interests.find((i) => itemCode(i.id) === entry.item)?.label; // a search can name a saved area
  const action = {
    account: 'signing in',
    search: area ? `searching ${area}` : `a ${field ? `${field} ` : ''}search`,
    profile: `opening a researcher’s profile${field ? ` in ${field}` : ''}`,
    paper_read: 'reading a paper',
    email: 'copying an email draft',
    publish: 'publishing your profile',
  }[entry.event];
  return `Unlocked by ${action} · ${new Date(entry.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
}
