// Reader helpers: decide which open-access PDF (if any) Scholarly may show inside the site.
import type { Work } from './mapper';

// Only these hosts are proxied into the in-site reader (open-access repositories). Anything else stays abstract-only.
export const READER_PDF_HOSTS = [
  'arxiv.org', 'www.arxiv.org', 'export.arxiv.org', 'www.biorxiv.org', 'www.medrxiv.org',
  'europepmc.org', 'www.ncbi.nlm.nih.gov', 'pmc.ncbi.nlm.nih.gov',
  'journals.plos.org', 'www.frontiersin.org', 'peerj.com', 'elifesciences.org', 'zenodo.org', 'hal.science', 'escholarship.org', 'quantum-journal.org',
  // Preprint servers run by a known organisation that screens each paper before posting it
  'chemrxiv.org', 'www.researchsquare.com', 'assets-eu.researchsquare.com', 'www.preprints.org', 'www.techrxiv.org', 'essopenarchive.org', 'eartharxiv.org', 'engrxiv.org', 'eprint.iacr.org', 'mpra.ub.uni-muenchen.de',
  // University and research-lab repositories
  'philsci-archive.pitt.edu', 'philarchive.org', 'ora.ox.ac.uk', 'eprints.gla.ac.uk', 'www.repository.cam.ac.uk', 'discovery.ucl.ac.uk', 'dspace.mit.edu', 'www.osti.gov', 'ir.cwi.nl',
];
export const READER_MAX_BYTES = 30 * 1024 * 1024;

export function isReaderHost(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && READER_PDF_HOSTS.includes(parsed.hostname);
  } catch {
    return false;
  }
}

// arXiv abstract pages (/abs/ID) become direct PDF links (/pdf/ID).
export function toArxivPdf(url: string): string {
  try {
    const parsed = new URL(url);
    if ((parsed.hostname === 'arxiv.org' || parsed.hostname === 'www.arxiv.org') && parsed.pathname.startsWith('/abs/')) {
      return `https://arxiv.org/pdf/${parsed.pathname.slice('/abs/'.length)}`;
    }
  } catch {
    // not a URL: fall through
  }
  return url;
}

type Locations = Pick<Work, 'locations' | 'open_access' | 'doi'>;

// Every open-access PDF link on an allowed host, best first: arXiv (most reliable), other direct PDFs, then pages that may be PDFs.
export function readablePdfs(work: Locations): string[] {
  const direct = (work.locations ?? []).map((location) => location.pdf_url);
  const pages = [...(work.locations ?? []).map((location) => location.landing_page_url), work.open_access?.oa_url];
  const usable = (list: Array<string | null | undefined>) => list.filter((value): value is string => Boolean(value)).map(toArxivPdf).filter(isReaderHost);
  const arxiv = usable([...direct, ...pages]).filter((url) => new URL(url).hostname.endsWith('arxiv.org'));
  return [...new Set([...arxiv, ...usable(direct), ...usable(pages)])];
}

// The first of those links, or null (then the reader shows the abstract only).
export function pickReadablePdf(work: Locations): string | null {
  return readablePdfs(work)[0] ?? null;
}
