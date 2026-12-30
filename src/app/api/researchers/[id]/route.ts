import { NextRequest, NextResponse } from 'next/server';
import { mapWork, type Work } from '../../../../lib/papers/mapper';
import { fetchOpenAlex, OpenAlexError, OUT_OF_BUDGET_MESSAGE } from '../../../../lib/openalex/client';
import { requireApiAccess } from '../../../../lib/api/guard';
import { isRemoved } from '../../../../lib/removed';
import { toAuthorCard, type AuthorRecord } from '../../../../lib/recommendations/authors';
import { getInstitutionIndex } from '../../../../lib/recommendations/institution-index';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAccess('researcher-detail');
  if (auth.response) return auth.response;
  const { id } = await params;
  if (!/^A\d+$/.test(id)) return NextResponse.json({ error: 'Invalid researcher id.' }, { status: 400 });
  if (isRemoved(id)) return NextResponse.json({ error: 'This researcher isn’t listed on Scholarly.' }, { status: 404 });
  try {
    const [authorResponse, recentResponse, topResponse] = await Promise.all([
      fetchOpenAlex('work-detail', `authors/${id}`, {}, { next: { revalidate: 86400 } }),
      fetchOpenAlex('work-detail', 'works', { filter: `author.id:${id}`, 'per-page': '5', sort: 'publication_year:desc', select: 'id,display_name,publication_year,primary_location,cited_by_count,topics' }, { next: { revalidate: 86400 } }),
      fetchOpenAlex('work-detail', 'works', { filter: `author.id:${id}`, 'per-page': '5', sort: 'cited_by_count:desc', select: 'id,display_name,publication_year,primary_location,cited_by_count,topics' }, { next: { revalidate: 86400 } }),
  ]);
  const author = await authorResponse.json() as AuthorRecord & { id: string; display_name?: string; works_count?: number; cited_by_count?: number; summary_stats?: { h_index?: number | null }; orcid?: string | null };
  const recentWorks = await recentResponse.json() as { results?: Work[] };
  const topWorks = await topResponse.json() as { results?: Work[] };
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
    if (error instanceof OpenAlexError) {
      return NextResponse.json({ error: error.outOfBudget ? OUT_OF_BUDGET_MESSAGE : 'Research data is temporarily unavailable.' }, {
        status: error.kind === 'rate_limited' ? 503 : 502,
        ...(error.kind === 'rate_limited' ? { headers: { 'Retry-After': '1' } } : {}),
      });
    }
    throw error;
  }
}
