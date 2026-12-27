import 'server-only';
import { unstable_cache } from 'next/cache';
import { fetchOpenAlex } from '../openalex/client';
import { fromNsfPublication, type ListedPublication } from './map';
import { grantById, NSF_URL, request } from './sources';
import type { ProjectPublication } from './types';

const MOST_LISTED = 50;
const NIH_PUBLICATIONS_URL = 'https://api.reporter.nih.gov/v2/publications/search';
const SELECT = 'id,doi,ids,display_name,publication_year,primary_location,open_access';

type Work = {
  id?: string; doi?: string | null; ids?: { pmid?: string }; display_name?: string | null; publication_year?: number | null;
  primary_location?: { source?: { display_name?: string } | null } | null; open_access?: { is_oa?: boolean };
};

// Looks up papers in OpenAlex by DOI or PubMed id, so they can open inside Scholarly
async function works(filter: string, values: string[]): Promise<Work[]> {
  if (values.length === 0) return [];
  const response = await fetchOpenAlex('works', 'works', { filter: `${filter}:${values.join('|')}`, 'per-page': '100', sort: 'publication_date:desc', select: SELECT }, { next: { revalidate: 86400 } });
  return (await response.json() as { results?: Work[] }).results ?? [];
}

const workId = (work?: Work) => work?.id?.split('/').pop() ?? null;

// NSF lists the papers on the grant itself
async function fromNsfGrant(number: string): Promise<ProjectPublication[]> {
  const reply = await request<{ response?: { award?: Array<{ publicationResearch?: string[]; publicationConference?: string[] }> } }>('NSF', `${NSF_URL}/${number}.json?printFields=id,publicationResearch,publicationConference`);
  if (!reply.response?.award) throw new Error('NSF unavailable'); // a notice must not be cached as "no papers"
  const award = reply.response.award[0];
  const lines = [...(award?.publicationResearch ?? []), ...(award?.publicationConference ?? [])];
  // NSF can list one paper twice.
  const papers = new Map(lines.flatMap((line) => fromNsfPublication(line) ?? []).map((paper) => [(paper.doi ?? paper.title).toLowerCase(), paper]));
  const listed = [...papers.values()]
    .sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
    .slice(0, MOST_LISTED);
  // A DOI holding "|" or "," would break the lookup filter, so it is only linked to the publisher.
  const found = await works('doi', listed.flatMap((paper) => (paper.doi && !/[|,]/.test(paper.doi) ? [paper.doi] : [])));
  const byDoi = new Map(found.map((work) => [work.doi?.replace(/^https?:\/\/doi\.org\//i, '').toLowerCase(), work]));
  return listed.map(({ doi, ...paper }: ListedPublication) => {
    const work = doi ? byDoi.get(doi.toLowerCase()) : undefined;
    // OpenAlex keeps symbols in titles that NSF drops.
    return { ...paper, title: work?.display_name ?? paper.title, workId: workId(work), free: Boolean(work?.open_access?.is_oa) };
  });
}

// NIH only gives PubMed ids, so titles come from OpenAlex
async function fromNihGrant(id: string): Promise<ProjectPublication[]> {
  const grant = await grantById(id);
  if (!grant?.core) return [];
  const reply = await request<{ results?: Array<{ pmid?: number }> }>('NIH', NIH_PUBLICATIONS_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ criteria: { core_project_nums: [grant.core] }, limit: 500 }),
  });
  // Higher PubMed ids are newer.
  const pmids = [...new Set((reply.results ?? []).flatMap((row) => (row.pmid ? [row.pmid] : [])))].sort((a, b) => b - a).slice(0, 100);
  return (await works('ids.pmid', pmids.map(String))).slice(0, MOST_LISTED).flatMap((work) => (work.display_name
    ? [{ title: work.display_name, year: work.publication_year ?? null, venue: work.primary_location?.source?.display_name ?? null, workId: workId(work), url: null, free: Boolean(work.open_access?.is_oa) }]
    : []));
}

// Fetches the papers a grant produced (cached for a day)
export function grantPublications(id: string): Promise<ProjectPublication[]> {
  const [source, number] = id.split('-');
  return unstable_cache(() => (source === 'nsf' ? fromNsfGrant(number) : fromNihGrant(id)), ['projects-publications-v2', id], { revalidate: 86400 })();
}
