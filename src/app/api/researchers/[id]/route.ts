import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '../../../../../lib/supabase/server-client';

const OPENALEX = 'https://api.openalex.org';

function openAlexUrl(path: string, params: Record<string, string>) {
  const url = new URL(`${OPENALEX}/${path}`);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  if (process.env.OPENALEX_API_KEY) url.searchParams.set('api_key', process.env.OPENALEX_API_KEY);
  return url;
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  if (!/^A\d+$/.test(id)) return NextResponse.json({ error: 'Invalid researcher id.' }, { status: 400 });
  const [authorResponse, worksResponse] = await Promise.all([
    fetch(openAlexUrl(`authors/${id}`, {}), { next: { revalidate: 86400 } }),
    fetch(openAlexUrl('works', { filter: `author.id:${id}`, 'per-page': '10', sort: 'cited_by_count:desc', select: 'id,title,publication_year,primary_location,cited_by_count' }), { next: { revalidate: 86400 } }),
  ]);
  if (!authorResponse.ok || !worksResponse.ok) return NextResponse.json({ error: 'Researcher details unavailable.' }, { status: 502 });
  const author = await authorResponse.json() as { id: string; display_name?: string; works_count?: number; cited_by_count?: number; summary_stats?: { h_index?: number | null }; orcid?: string | null };
  const works = await worksResponse.json() as { results?: Array<{ id: string; title?: string; publication_year?: number | null; cited_by_count?: number; primary_location?: { landing_page_url?: string; source?: { display_name?: string } } }> };
  const publications = (works.results ?? []).map((work) => ({ id: work.id, title: work.title ?? 'Untitled work', year: work.publication_year ?? null, venue: work.primary_location?.source?.display_name, citedBy: work.cited_by_count ?? 0, url: work.primary_location?.landing_page_url }));
  return NextResponse.json({
    id, name: author.display_name ?? 'Researcher', worksCount: author.works_count ?? 0, citedByCount: author.cited_by_count ?? 0,
    hIndex: author.summary_stats?.h_index ?? null, recentPublications: publications.slice(0, 5), topPublications: publications.slice(0, 5),
    links: { openalex: `${OPENALEX}/authors/${id}`, ...(author.orcid ? { orcid: author.orcid } : {}) },
  }, { headers: { 'Cache-Control': 'private, max-age=86400' } });
}
