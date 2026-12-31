import { NextRequest, NextResponse } from 'next/server';
import { mapWork, type Work } from '../../../../lib/papers/mapper';
import { fetchOpenAlex, OpenAlexError } from '../../../../lib/openalex/client';
import { requireApiAccess } from '../../../../lib/api/guard';
import { isRemoved } from '../../../../lib/removed';
import { toAuthorCard, type AuthorRecord } from '../../../../lib/recommendations/authors';
import { getInstitutionIndex } from '../../../../lib/recommendations/institution-index';
import { fail, researchError } from '../../../../lib/api/errors';
import { isResearcherId } from '../../../../lib/openalex/id';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAccess('researcher-detail');
  if (auth.response) return auth.response;
  const { id } = await params;
  if (!isResearcherId(id)) return fail('Invalid researcher id.', 400);
  if (isRemoved(id)) return fail('This researcher isn’t listed on Scholarly.', 404);
  try {
    const works = (sort: string) => fetchOpenAlex<{ results?: Work[] }>('work-detail', 'works', { filter: `author.id:${id}`, 'per-page': '5', sort, select: 'id,display_name,publication_year,primary_location,cited_by_count,topics' }, { next: { revalidate: 86400 } });
  const [author, recentWorks, topWorks] = await Promise.all([
      fetchOpenAlex<AuthorRecord & { id: string; display_name?: string; works_count?: number; cited_by_count?: number; summary_stats?: { h_index?: number | null }; orcid?: string | null }>('work-detail', `authors/${id}`, {}, { next: { revalidate: 86400 } }),
      works('publication_year:desc'),
      works('cited_by_count:desc'),
  ]);
  const mapPublication = (work: Work) => {
    const mapped = mapWork(work);
    return { id: mapped.id, title: mapped.title, year: mapped.year, venue: mapped.venue, citedBy: mapped.citedBy, url: mapped.links.publisher, links: mapped.links,
      // topic and subfield names, used to show which papers relate to the student's area
      tags: (work.topics ?? []).flatMap((t) => [t.display_name, t.subfield?.display_name]).filter((name): name is string => Boolean(name)) };
  };
  const recentPublications = (recentWorks.results ?? []).map(mapPublication);
  const topPublications = (topWorks.results ?? []).map(mapPublication);
  return NextResponse.json({
    id, name: author.display_name ?? 'Researcher', worksCount: author.works_count ?? 0, citedByCount: author.cited_by_count ?? 0,
    ...toAuthorCard(author, await getInstitutionIndex()), // university, topics and year, for a profile opened by name
    hIndex: author.summary_stats?.h_index ?? null, recentPublications, topPublications,
    links: { openalex: `https://openalex.org/${id}`, ...(author.orcid ? { orcid: author.orcid } : {}) },
  }, { headers: { 'Cache-Control': 'private, max-age=86400' } });
  } catch (error) {
    if (error instanceof OpenAlexError) return researchError(error, '1');
    throw error;
  }
}
