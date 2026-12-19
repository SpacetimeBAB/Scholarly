// Reader helpers: decide which open-access PDF (if any) Scholarly may show inside the site.
import type { Work } from './mapper';

// Only these hosts are proxied into the in-site reader (open-access repositories). Anything else stays abstract-only.
export const READER_PDF_HOSTS = ['arxiv.org', 'www.arxiv.org', 'export.arxiv.org', 'www.biorxiv.org', 'www.medrxiv.org', 'europepmc.org', 'www.ncbi.nlm.nih.gov', 'pmc.ncbi.nlm.nih.gov'];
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

// Picks the first open-access PDF link on an allowed host, or null (then the reader shows the abstract only).
export function pickReadablePdf(work: Pick<Work, 'locations' | 'open_access' | 'doi'>): string | null {
  const candidates = [
    ...(work.locations ?? []).flatMap((location) => [location.pdf_url, location.landing_page_url]),
    work.open_access?.oa_url,
  ].filter((value): value is string => Boolean(value));
  for (const candidate of candidates) {
    const pdf = toArxivPdf(candidate);
    if (isReaderHost(pdf)) return pdf;
  }
  return null;
}
