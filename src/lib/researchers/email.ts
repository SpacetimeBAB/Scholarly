// Email lookup rules: finds a researcher's own public work address in an NSF grant record or in the affiliation line of their paper.
// An address is only used when it is at their current university, so it is never guessed. Nothing here is stored or cached.

export type FoundEmail = { email: string; source: 'paper' | 'nsf'; year: number | null };

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const words = (value: string) => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/-/g, ' ').replace(/[^a-z ]/g, '').split(' ').filter(Boolean);

// "https://www.cs.ufl.edu/" → "ufl.edu"; "www.ox.ac.uk" → "ox.ac.uk"
export function universityDomain(homepage: string | null | undefined): string | null {
  try {
    const parts = new URL(homepage ?? '').hostname.toLowerCase().split('.');
    const keep = parts.length > 2 && parts.at(-1)!.length === 2 && parts.at(-2)!.length <= 3 ? 3 : 2;
    return parts.length >= keep ? parts.slice(-keep).join('.') : null;
  } catch {
    return null;
  }
}

const atUniversity = (email: string, domain: string) => email.endsWith(`@${domain}`) || (email.includes('@') && email.endsWith(`.${domain}`));
const clean = (email: string) => email.trim().toLowerCase().replace(/\.+$/, '');

// Whether the part before the @ is this person's. A shared surname is not enough: whatever else is in it has to
// match their own first name or initials, so "bob.ray@" is never taken for Ada Ray.
function looksLikeTheirs(email: string, name: string): boolean {
  const parts = words(name);
  const first = parts[0];
  const last = parts.at(-1);
  if (!first || !last) return false;
  const local = email.split('@')[0].replace(/[^a-z]/g, '');
  // A shortened username: first initial plus the start of the surname ("ksmitherm" for Kim Smithermann)
  if (last.length >= 4 && local.length >= 5 && local.startsWith(first[0] + last.slice(0, 4)) && (first[0] + last).startsWith(local)) return true;
  if (local === first + last) return true;
  if (last.length < 3 || !local.includes(last)) return false;
  const rest = local.replace(last, '');
  const initials = parts.slice(0, -1).map((p) => p[0]);
  return rest === '' || rest.startsWith(first) || (rest.length <= 3 && rest[0] === first[0]) || (rest.length <= 2 && [...rest].every((c) => initials.includes(c)));
}

export type AuthorshipWork = { publication_year?: number; authorships?: Array<{ author?: { id?: string | null } | null; raw_affiliation_strings?: string[] | null }> };

export const PAPER_YEARS = 5; // older papers and grants may give an address they no longer use

// An address printed in their own affiliation line, newest paper first (works arrive newest first).
export function emailFromPapers(works: AuthorshipWork[], authorId: string, name: string, domain: string, now = new Date()): FoundEmail | null {
  const oldest = now.getFullYear() - PAPER_YEARS;
  for (const work of works) {
    if (!work.publication_year || work.publication_year < oldest) continue;
    for (const a of work.authorships ?? []) {
      if (a.author?.id?.split('/').pop() !== authorId) continue;
      for (const line of a.raw_affiliation_strings ?? []) {
        const email = (line.match(EMAIL) ?? []).map(clean).find((e) => atUniversity(e, domain) && looksLikeTheirs(e, name));
        if (email) return { email, source: 'paper', year: work.publication_year ?? null };
      }
    }
  }
  return null;
}

export type NsfAward = { piFirstName?: string; piLastName?: string; piEmail?: string; coPDPI?: string[]; startDate?: string };

// The address on an NSF grant held by someone with their first and last name at their university. Two different ones: neither.
export function emailFromNsf(awards: NsfAward[], name: string, domain: string, now = new Date()): FoundEmail | null {
  const oldest = now.getFullYear() - PAPER_YEARS;
  const parts = words(name);
  const same = (other: string) => { const o = words(other); return o.length > 1 && o[0] === parts[0] && o.at(-1) === parts.at(-1); };
  const found = new Map<string, number>();
  for (const award of awards) {
    const people = [{ name: `${award.piFirstName ?? ''} ${award.piLastName ?? ''}`, email: award.piEmail ?? '' },
      // co-investigators arrive as "First Last address"
      ...(award.coPDPI ?? []).map((line) => ({ name: line.split(' ').slice(0, -1).join(' '), email: line.split(' ').at(-1) ?? '' }))];
    const year = Number(award.startDate?.slice(-4)) || 0;
    if (year < oldest) continue;
    for (const p of people) {
      const email = clean(p.email);
      if (same(p.name) && atUniversity(email, domain)) found.set(email, Math.max(year, found.get(email) ?? 0));
    }
  }
  if (found.size !== 1) return null;
  const [[email, year]] = found;
  return { email, source: 'nsf', year };
}
