// Search suggestions: turns OpenAlex's type-ahead reply into at most two papers.
import { normalizeWorkId } from './mapper';

export type Suggestion = { id: string; title: string; authors: string };
export const SUGGEST_MIN = 3;
export const SUGGEST_MAX = 2;
type Entry = { id?: string; display_name?: string | null; hint?: string | null; cited_by_count?: number | null };

export function toSuggestions(results: Entry[]): Suggestion[] {
  const titles = new Set<string>();
  const found: Suggestion[] = [];
  for (const entry of results) {
    const id = normalizeWorkId(entry.id ?? '');
    const title = (entry.display_name ?? '').replace(/<[^>]*>/g, '').trim();
    // A record nobody has ever cited is usually a stray one, and a repeated title is the same paper twice.
    if (!id || !title || !entry.cited_by_count || titles.has(title.toLowerCase())) continue;
    titles.add(title.toLowerCase());
    found.push({ id, title, authors: entry.hint ?? '' });
    if (found.length === SUGGEST_MAX) break;
  }
  return found;
}
