// Finds an arXiv paper in OpenAlex, so the reader can open it under its usual paper id.
import { fetchOpenAlex, OpenAlexError } from '../openalex/client';
import { mapWork, normalizeWorkId, WORK_SELECT, type Paper, type Work } from './mapper';

const CACHE = { next: { revalidate: 86400 } };

// Returns the paper, or null when OpenAlex has no record of it. Throws when OpenAlex can't be asked.
export async function findArxivPaper(arxivId: string): Promise<Paper | null> {
  const work = await byDoi(arxivId) ?? await byAddress(arxivId);
  return work && normalizeWorkId(work.id) ? mapWork(work, 0, 6000) : null;
}

// Every arXiv paper has a DOI made from its ID; OpenAlex also resolves it for papers since published in a journal.
async function byDoi(arxivId: string): Promise<Work | null> {
  try {
    const response = await fetchOpenAlex('work-detail', `works/doi:10.48550/arxiv.${arxivId}`, { select: WORK_SELECT }, CACHE);
    return await response.json() as Work;
  } catch (error) {
    if (error instanceof OpenAlexError && error.status === 404) return null;
    throw error;
  }
}

// The second way in: a record that lists the arXiv page among its copies.
async function byAddress(arxivId: string): Promise<Work | null> {
  const response = await fetchOpenAlex('work-detail', 'works', {
    filter: `locations.landing_page_url:http://arxiv.org/abs/${arxivId}|https://arxiv.org/abs/${arxivId}`,
    select: WORK_SELECT,
    'per-page': '1',
  }, CACHE);
  return ((await response.json()) as { results?: Work[] }).results?.[0] ?? null;
}
