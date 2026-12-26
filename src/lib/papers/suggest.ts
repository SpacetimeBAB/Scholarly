// Search suggestions: turns OpenAlex's type-ahead replies into a completed search and at most two papers.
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

// Finishes the typed words with the shortest research keyword that starts with them.
export function toCompletion(typed: string, results: { display_name?: string | null }[]): string | null {
  const start = typed.toLowerCase();
  const matches = results.map((entry) => (entry.display_name ?? '').trim())
    .filter((word) => word.length > typed.length && word.length <= 100 && word.toLowerCase().startsWith(start));
  return matches.sort((a, b) => a.length - b.length)[0] ?? null;
}
