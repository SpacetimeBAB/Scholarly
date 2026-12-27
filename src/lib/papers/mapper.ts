export type PaperLinks = { publisher?: string; arxiv?: string; pdf?: string };

export type Paper = {
  id: string;
  title: string;
  year: number | null;
  venue?: string;
  authors: string;
  abstract: string;
  links: PaperLinks;
  citedBy: number;
  topic?: string;
  /** The paper's own topic, subfield and field names. Only the reader is sent these. */
  subjects?: string[];
  interestMatch: number;
};

type Location = { landing_page_url?: string | null; pdf_url?: string | null; doi?: string | null; source?: { display_name?: string | null } };
export type Work = {
  id?: string;
  display_name?: string;
  title?: string;
  publication_year?: number | null;
  locations?: Location[];
  primary_location?: Location;
  open_access?: { oa_url?: string | null };
  doi?: string | null;
  abstract_inverted_index?: Record<string, number[]>;
  primary_topic?: { display_name?: string; subfield?: { display_name?: string }; field?: { display_name?: string } };
  topics?: Array<{ display_name?: string; subfield?: { display_name?: string } }>;
  cited_by_count?: number;
  authorships?: Array<{ author?: { display_name?: string } }>;
};

function isHttpsUrl(value: string | null | undefined): value is string {
  try { return Boolean(value && new URL(value).protocol === 'https:'); } catch { return false; }
}

function isArxivUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && (url.hostname === 'arxiv.org' || url.hostname === 'www.arxiv.org')
      && /^\/(abs|pdf)\//.test(url.pathname);
  } catch { return false; }
}

export function normalizeWorkId(value: string | null | undefined): string | null {
  const match = value?.match(/(?:^|\/)(W\d+)$/i);
  return match ? match[1].toUpperCase() : null;
}

export function arxivLink(work: Pick<Work, 'locations' | 'doi'>): string | undefined {
  const candidates = [
    ...(work.locations ?? []).flatMap((location) => [location.landing_page_url, location.pdf_url, location.doi]),
    work.doi,
  ];
  const arxivCandidates = candidates.filter((candidate): candidate is string => Boolean(candidate && isArxivUrl(candidate)));
  return arxivCandidates.find((candidate) => new URL(candidate).pathname.startsWith('/abs/')) ?? arxivCandidates[0];
}

export function reconstructAbstract(index: Record<string, number[]> | undefined, maxLength = 1200): string {
  if (!index) return '';
  const words: string[] = [];
  for (const [word, positions] of Object.entries(index)) {
    for (const position of positions) words[position] = word;
  }
  return words.filter(Boolean).join(' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

// The fields asked of OpenAlex for a paper. Asking the same way lets one answer serve the reader, its PDF and the shelves.
export const WORK_SELECT = 'id,display_name,publication_year,locations,open_access,doi,primary_topic,cited_by_count,authorships,abstract_inverted_index';

// What OpenAlex says a paper is about, narrowest first.
export const subjectsOf = ({ primary_topic: topic }: Work): string[] =>
  [topic?.display_name, topic?.subfield?.display_name, topic?.field?.display_name].filter((name): name is string => Boolean(name));

export function mapWork(work: Work, interestMatch = 0, abstractLength = 1200): Paper {
  const locations = work.locations ?? (work.primary_location ? [work.primary_location] : []);
  const doiIsArxiv = /(?:^|\/)10\.48550\/arxiv/i.test(work.doi ?? '');
  const publisher = doiIsArxiv ? undefined : locations.map((location) => location.landing_page_url)
    .find((url): url is string => Boolean(url && isHttpsUrl(url) && !isArxivUrl(url)))
    ?? (isHttpsUrl(work.doi) && !doiIsArxiv && !isArxivUrl(work.doi) ? work.doi : undefined);
  const pdf = locations.map((location) => location.pdf_url)
    .find((url): url is string => Boolean(url && isHttpsUrl(url) && !isArxivUrl(url)))
    ?? (isHttpsUrl(work.open_access?.oa_url) && !isArxivUrl(work.open_access.oa_url) ? work.open_access.oa_url : undefined);
  const arxiv = arxivLink(work);
  return {
    id: normalizeWorkId(work.id) ?? work.id ?? '',
    title: (work.display_name ?? work.title ?? 'Untitled paper').replace(/<[^>]*>/g, ''), // some titles carry formatting tags
    year: work.publication_year ?? null,
    venue: locations.map((location) => location.source?.display_name).find(Boolean) ?? undefined,
    authors: (work.authorships ?? []).slice(0, 3).map((entry) => entry.author?.display_name).filter(Boolean).join(', ') || 'Unknown author',
    abstract: reconstructAbstract(work.abstract_inverted_index, abstractLength),
    links: { ...(publisher ? { publisher } : {}), ...(arxiv ? { arxiv } : {}), ...(pdf ? { pdf } : {}) },
    citedBy: work.cited_by_count ?? 0,
    topic: work.primary_topic?.display_name,
    interestMatch,
  };
}
