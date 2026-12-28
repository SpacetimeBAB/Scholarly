// Name search: turns OpenAlex author records into search suggestions and into the card a profile opens from.
import { isRemoved, REMOVED_RESEARCHERS } from '../removed';
import type { IndexedInstitution } from './institution-index'; // type only: the index itself is server-only

const openAlexId = (value: string) => value.split('/').filter(Boolean).pop() ?? value;

export type AuthorMatch = { id: string; name: string; affiliation: string; works: number };
export const NAME_MIN = 2;
export const NAME_MAX = 100;
const MATCHES_SHOWN = 6;
type Suggested = { id?: string; display_name?: string | null; hint?: string | null; works_count?: number | null; cited_by_count?: number | null };

// The people to suggest for a typed name. Most cited first, so stray one-paper records sink under the real profile.
export function toAuthorMatches(results: Suggested[], removed = REMOVED_RESEARCHERS): AuthorMatch[] {
  return [...results]
    .sort((a, b) => (b.cited_by_count ?? 0) - (a.cited_by_count ?? 0))
    .flatMap((entry) => {
      const id = openAlexId(entry.id ?? '');
      const name = (entry.display_name ?? '').trim();
      return /^A\d+$/.test(id) && name && !isRemoved(id, removed) ? [{ id, name, affiliation: entry.hint?.trim() ?? '', works: entry.works_count ?? 0 }] : [];
    })
    .slice(0, MATCHES_SHOWN);
}

export type AuthorRecord = {
  topics?: Array<{ display_name?: string }>;
  last_known_institutions?: Array<{ id?: string; display_name?: string }> | null;
  affiliations?: Array<{ institution?: { id?: string }; years?: number[] }>;
};
export type AuthorCard = {
  institution: { id: string; name: string; lat: number | null; lng: number | null } | null;
  topics: string[];
  affiliationLastSeenYear: number | null;
};

// Where this author works now and what on. A university we have coordinates for wins, so a distance can be shown.
export function toAuthorCard(author: AuthorRecord, index: IndexedInstitution[]): AuthorCard {
  const current = (author.last_known_institutions ?? []).map((i) => ({ id: openAlexId(i.id ?? ''), name: i.display_name ?? '' })).filter((i) => i.id && i.name);
  const places = new Map(index.map((i) => [i.id, i]));
  // Researchers often list several places; the one on their papers for the most years is usually home.
  const yearsAt = (id?: string) => (author.affiliations ?? []).filter((a) => openAlexId(a.institution?.id ?? '') === id).flatMap((a) => a.years ?? []);
  const known = current.filter((i) => places.has(i.id)).sort((a, b) => yearsAt(b.id).length - yearsAt(a.id).length);
  const picked = known[0] ?? current[0] ?? null;
  const years = yearsAt(picked?.id);
  return {
    institution: picked && { ...picked, lat: places.get(picked.id)?.lat ?? null, lng: places.get(picked.id)?.lng ?? null },
    topics: (author.topics ?? []).map((t) => t.display_name).filter((t): t is string => Boolean(t)).slice(0, 5),
    affiliationLastSeenYear: years.length ? Math.max(...years) : null,
  };
}
