import { NextRequest, NextResponse } from 'next/server';
import { fetchOpenAlex, OpenAlexError } from '../../../../lib/openalex/client';
import { mapWork, type Work } from '../../../../lib/papers/mapper';
import { requireApiAccess } from '../../../../lib/api/guard';

// Recommends foundational papers for a research interest: the most-cited work on that topic.
export async function GET(request: NextRequest) {
  const auth = await requireApiAccess('papers-foundational');
  if (auth.response) return auth.response;
  const interest = (request.nextUrl.searchParams.get('interest') ?? '').trim();
  if (interest.length < 2 || interest.length > 100) return NextResponse.json({ error: 'Interest is invalid.' }, { status: 400 });
  try {
    const response = await fetchOpenAlex('works', 'works', {
      search: interest,
      sort: 'cited_by_count:desc',
      filter: 'type:article,has_abstract:true',
      'per-page': '6',
      select: 'id,display_name,publication_year,locations,open_access,doi,primary_topic,cited_by_count,authorships,abstract_inverted_index',
    }, { next: { revalidate: 604800 } });
    const data = await response.json() as { results?: Work[] };
    return NextResponse.json({ results: (data.results ?? []).map((work) => mapWork(work)) });
  } catch (error) {
    return NextResponse.json({ error: 'Research data is temporarily unavailable.' }, { status: error instanceof OpenAlexError && error.kind === 'rate_limited' ? 503 : 502 });
  }
}
