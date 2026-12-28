// Pure helpers that turn raw NSF and NIH grant records into one shape (no network here, so unit specs can test them).
import { isRemoved, REMOVED_RESEARCHERS } from '../removed';
import type { NearbyPreprint, ProfileMatch, ProjectPublication, ProjectSource } from './types';

export type NsfAward = {
  id?: string; title?: string; abstractText?: string; pdPIName?: string; coPDPI?: string[];
  awardeeName?: string; awardeeCity?: string; awardeeStateCode?: string; awardeeZipCode?: string;
  startDate?: string; expDate?: string;
};
export type NihProject = {
  appl_id?: number; core_project_num?: string | null; project_title?: string; abstract_text?: string | null;
  organization?: { org_name?: string; org_city?: string; org_state?: string; org_zipcode?: string };
  principal_investigators?: Array<{ first_name?: string; last_name?: string; is_contact_pi?: boolean }>;
  geo_lat_lon?: { lat?: number; lon?: number } | null;
  project_start_date?: string | null; project_end_date?: string | null; project_detail_url?: string | null;
};

// One grant before it has a distance. Plain JSON, so it can be cached.
export type Grant = {
  id: string; source: ProjectSource; title: string; abstract: string; institution: string;
  city: string; state: string; zip: string; latitude: number | null; longitude: number | null;
  startDate: string; endDate: string; url: string; people: Array<{ name: string; lead: boolean }>;
  core?: string; // NIH's number for the whole project, used to find its papers
};

const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
const PHONE = /(\+?1[-. ]?)?\(?\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/g;

// Removes emails and phone numbers: they are never shown or kept.
export const withoutContacts = (text: string) => text.replace(EMAIL, '').replace(PHONE, '').replace(/[ \t]+/g, ' ').trim();

// NIH breaks its abstracts every hundred or so characters. This joins the lines back into paragraphs:
// a new one starts after a blank line, at an indented line, or after a short line that ends a sentence.
export function unwrapLines(raw: string): string {
  const paragraphs: string[] = [];
  let open = false; // whether the next line can continue the last paragraph
  for (const line of raw.replace(/\r/g, '').split('\n')) {
    const text = line.trim();
    if (!text) { open = false; continue; }
    const last = paragraphs.length - 1;
    if (!open || /^\s/.test(line)) paragraphs.push(text);
    else paragraphs[last] += /\p{L}-$/u.test(paragraphs[last]) ? text : ` ${text}`;
    open = !(text.length < 70 && /[.!?:]$/.test(text));
  }
  return paragraphs.join('\n');
}

const HEADING = /^\s*(project\s+)?(abstract|summary)(\s*\/\s*(abstract|summary))?\s*:?\s*\n/i; // "PROJECT SUMMARY" above the text

// Splits an abstract into paragraphs and drops the standard lines every grant carries.
export function cleanAbstract(raw: string): string {
  return withoutContacts(raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/This award reflects NSF['’]s statutory mission[\s\S]*$/i, '')
    .replace(HEADING, ''));
}

// Conferences, travel, training slots and equipment are funding, not research someone could help with.
const NOT_RESEARCH_TITLE = /^(conference|travel|workshop|symposium)\b|\b(student travel|travel (grant|support|award))\b/i;
const NOT_RESEARCH_CODE = /^(R13|U13|R25|K12|D43|T\d\d|S10)/; // meetings, training programs, equipment

// NIH writes universities in capitals ("UNIVERSITY OF MIAMI"); this puts them back in normal case.
export function titleCase(text: string): string {
  const small = new Set(['of', 'at', 'the', 'and', 'for', 'in', 'on']);
  if (text !== text.toUpperCase()) return text;
  const caps = new Set(['va', 'suny', 'cuny', 'ut', 'md', 'usa']);
  return text.toLowerCase().replace(/[a-z]+(['’][a-z]+)?/g, (word, _, offset: number) => (caps.has(word) ? word.toUpperCase() : offset > 0 && small.has(word) ? word : word[0].toUpperCase() + word.slice(1)));
}

const cleanName = (name: string) => withoutContacts(name).replace(/\s+/g, ' ');

export function fromNsf(award: NsfAward): Grant | null {
  const title = withoutContacts(award.title ?? '');
  const lead = cleanName(award.pdPIName ?? '');
  if (!/^\d+$/.test(award.id ?? '') || !title || !lead || !award.awardeeName || NOT_RESEARCH_TITLE.test(title)) return null;
  const others = (award.coPDPI ?? []).map(cleanName).filter((name) => name && name !== lead);
  return {
    id: `nsf-${award.id}`, source: 'NSF', title, abstract: cleanAbstract(award.abstractText ?? ''),
    institution: award.awardeeName, city: titleCase(award.awardeeCity ?? ''), state: award.awardeeStateCode ?? '', zip: award.awardeeZipCode ?? '',
    latitude: null, longitude: null, startDate: award.startDate ?? '', endDate: award.expDate ?? '',
    url: `https://www.nsf.gov/awardsearch/showAward?AWD_ID=${award.id}`,
    people: [{ name: lead, lead: true }, ...others.map((name) => ({ name, lead: false }))],
  };
}

export function fromNih(project: NihProject): Grant | null {
  const title = withoutContacts(project.project_title ?? '');
  const organization = project.organization;
  const people = [...(project.principal_investigators ?? [])]
    .sort((a, b) => Number(Boolean(b.is_contact_pi)) - Number(Boolean(a.is_contact_pi)))
    .map((person) => cleanName(`${person.first_name ?? ''} ${person.last_name ?? ''}`).trim())
    .filter(Boolean)
    .map((name, i) => ({ name: titleCase(name), lead: i === 0 }));
  if (!project.appl_id || !title || !organization?.org_name || people.length === 0) return null;
  if (NOT_RESEARCH_TITLE.test(title) || NOT_RESEARCH_CODE.test(project.core_project_num ?? '')) return null;
  return {
    id: `nih-${project.appl_id}`, source: 'NIH', core: project.core_project_num ?? undefined, title, abstract: cleanAbstract(unwrapLines((project.abstract_text ?? '').replace(HEADING, ''))),
    institution: titleCase(organization.org_name), city: titleCase(organization.org_city ?? ''), state: organization.org_state ?? '', zip: organization.org_zipcode ?? '',
    latitude: project.geo_lat_lon?.lat ?? null, longitude: project.geo_lat_lon?.lon ?? null,
    startDate: project.project_start_date ?? '', endDate: project.project_end_date ?? '',
    url: project.project_detail_url?.startsWith('https://reporter.nih.gov/') ? project.project_detail_url : `https://reporter.nih.gov/project-details/${project.appl_id}`,
    people,
  };
}

// Some area names are not how grants are written, so these are searched as the words researchers use.
const SEARCH_WORDS: Record<string, string> = {
  'cognitive psychology': 'cognition', 'developmental psychology': 'child development', 'neuroscience of behavior': 'behavioral neuroscience',
  econometrics: 'econometric', 'development economics': 'economic development', 'political science': 'political',
  'nuclear energy': 'nuclear reactor', 'food science': 'food safety', 'computational linguistics': 'natural language', phonetics: 'speech',
};
export const searchWords = (area: string) => SEARCH_WORDS[area] ?? area;

// How clearly a grant is about the area: 2 = in the title, 1 = mentioned more than once, 0 = only in passing.
export function relevance(grant: Pick<Grant, 'title' | 'abstract'>, area: string): number {
  // The ending is trimmed so "cosmology" also counts "cosmological", and "genetics" counts "genetic".
  const word = area.toLowerCase();
  const stem = word.replace(/(ies|ics|es|s|y)$/, '');
  const term = stem.length >= 5 ? stem : word;
  // A short word has to stand alone, or "ai" would be found inside "brain" and "training".
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(term.length < 5 ? `(?<![\\p{L}\\p{N}])${escaped}s?(?![\\p{L}\\p{N}])` : escaped, 'gu');
  if (grant.title.toLowerCase().search(pattern) >= 0) return 2;
  return (grant.abstract.toLowerCase().match(pattern)?.length ?? 0) > 1 ? 1 : 0;
}

const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\bthe\b/g, '').replace(/\s+/g, ' ').trim();

// The university in our index that a grant's institution name refers to (an exact name, or the longest one it starts with).
export function matchInstitution<T extends { name: string }>(name: string, index: T[]): T | null {
  const wanted = fold(name);
  let best: T | null = null;
  let length = 0;
  for (const entry of index) {
    const candidate = fold(entry.name);
    if ((wanted === candidate || wanted.startsWith(`${candidate} `)) && candidate.length > length) { best = entry; length = candidate.length; }
  }
  return best;
}

export type AuthorHit = {
  id?: string; display_name?: string; works_count?: number;
  last_known_institutions?: Array<{ id?: string }> | null;
  topics?: Array<{ subfield?: { display_name?: string } }>;
};

const MOST_MATCHES = 5;
const TINY = 0.1; // a record with under a tenth of the biggest one's papers is taken for a stray duplicate

// Decides which OpenAlex profile a grant's person is. Sure only when one record with their name (ignoring
// tiny duplicates) is at the university and still works there; if not, returns the choices for the student.
// `more` says the search had results we did not see, so we can't be sure.
export function matchAuthor(name: string, institutionId: string, authors: AuthorHit[], more = false): { researcherId: string | null; matches: ProfileMatch[] } {
  const parts = (value: string) => { const words = fold(value).split(' '); return { first: words[0], last: words[words.length - 1], middle: words.length > 2 ? words[1][0] : '' }; };
  const wanted = parts(name);
  const short = (id?: string) => id?.split('/').pop() ?? '';
  const same = authors.filter((author) => {
    const found = parts(author.display_name ?? '');
    // Two different middle initials are two different people.
    return short(author.id) && found.last === wanted.last && found.first === wanted.first && (!found.middle || !wanted.middle || found.middle === wanted.middle);
  }).sort((a, b) => (b.works_count ?? 0) - (a.works_count ?? 0));
  const here = (author: AuthorHit) => (author.last_known_institutions ?? []).some((i) => short(i.id) === institutionId);
  const real = same.filter((author) => (author.works_count ?? 0) >= (same[0].works_count ?? 0) * TINY);
  if (!more && real.length === 1 && here(real[0])) return { researcherId: short(real[0].id), matches: [] };
  return {
    researcherId: null,
    matches: same.filter(here).slice(0, MOST_MATCHES).map((author) => ({
      id: short(author.id), name: author.display_name!, field: author.topics?.[0]?.subfield?.display_name ?? '', works: author.works_count ?? 0,
    })),
  };
}

export type PreprintWork = {
  id?: string; display_name?: string | null; publication_date?: string | null; cited_by_count?: number;
  authorships?: Array<{ author?: { id?: string; display_name?: string | null }; institutions?: Array<{ id?: string }> }>;
};

// Reviews and commentary are not open research someone could join.
const NOT_NEW_WORK = /\b(review|survey|overview|comment on|reply to|perspectives?|lecture notes|primer|tutorial|preface|in memory)\b/i;

// Chooses which preprints to show: ones naming the area in the title first, then the most cited, then the newest.
export function pickPreprints(works: PreprintWork[], area: string, nearby: Map<string, { name: string; distanceKm: number }>, most: number, removed = REMOVED_RESEARCHERS): NearbyPreprint[] {
  const titles = new Set<string>();
  const rank = (work: PreprintWork) => relevance({ title: work.display_name ?? '', abstract: '' }, area);
  return [...works]
    .sort((a, b) => rank(b) - rank(a) || (b.cited_by_count ?? 0) - (a.cited_by_count ?? 0) || (b.publication_date ?? '').localeCompare(a.publication_date ?? ''))
    .flatMap((work): NearbyPreprint[] => {
      const id = work.id?.split('/').pop() ?? '';
      const title = withoutContacts(work.display_name ?? '').replace(/\$([^$]*)\$/g, '$1'); // math marks like $3$
      if (!/^W\d+$/.test(id) || !title || NOT_NEW_WORK.test(title) || titles.has(title.toLowerCase())) return [];
      // The first author at a nearby university is the person to write to.
      for (const authorship of work.authorships ?? []) {
        const place = (authorship.institutions ?? []).map((i) => nearby.get(i.id?.split('/').pop() ?? '')).find(Boolean);
        const author = authorship.author?.display_name?.trim();
        if (!place || !author || isRemoved(authorship.author?.id, removed)) continue;
        titles.add(title.toLowerCase());
        const date = new Date(work.publication_date ?? '');
        return [{ id, title, author, others: (work.authorships?.length ?? 1) > 1, institution: place.name, distanceKm: place.distanceKm,
          date: Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }) }];
      }
      return [];
    })
    .slice(0, most);
}

export type ListedPublication = Omit<ProjectPublication, 'workId' | 'free'> & { doi: string | null };

// NSF sends each paper as one line split by "~": journal, year, volume, authors, DOI address, title.
export function fromNsfPublication(line: string): ListedPublication | null {
  const [venue, year, , , address, title] = line.split('~').map((part) => part?.trim() ?? '');
  if (!title) return null;
  const doi = /^https?:\/\/(dx\.)?doi\.org\/(10\..+)$/i.exec(address ?? '')?.[2] ?? null;
  return { title: withoutContacts(title), year: Number(year) || null, venue: venue && venue !== 'N' ? venue : null, doi, url: doi ? `https://doi.org/${encodeURI(doi)}` : null };
}
