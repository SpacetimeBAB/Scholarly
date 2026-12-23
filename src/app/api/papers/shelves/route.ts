import { NextRequest, NextResponse } from 'next/server';
import { fetchOpenAlex, OpenAlexError } from '../../../../lib/openalex/client';
import { mapWork, type Work } from '../../../../lib/papers/mapper';
import { requireApiAccess } from '../../../../lib/api/guard';

const SELECT = 'id,display_name,publication_year,locations,open_access,doi,primary_topic,cited_by_count,authorships,abstract_inverted_index';
const RECENT_YEARS = 3;

// Fetches the two shelves for a research area: foundational (most cited ever) and recommended (recent and free to read).
// Both need the area in the title, which keeps famous but unrelated papers out.
export async function GET(request: NextRequest) {
  const auth = await requireApiAccess('papers-shelves');
  if (auth.response) return auth.response;
  // Commas, pipes and the like are filter syntax to OpenAlex
  const interest = (request.nextUrl.searchParams.get('interest') ?? '').replace(/[,|:!]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (interest.length < 2 || interest.length > 100) return NextResponse.json({ error: 'Interest is invalid.' }, { status: 400 });
  const since = `${new Date().getFullYear() - RECENT_YEARS}-01-01`;
  const shelf = async (filter: string) => {
    const response = await fetchOpenAlex('works', 'works', {
      filter: `title.search:${interest},is_retracted:false,has_abstract:true,language:en,${filter}`,
      sort: 'cited_by_count:desc',
      'per-page': '8',
      select: SELECT,
    }, { next: { revalidate: 604800 } });
    return ((await response.json() as { results?: Work[] }).results ?? []).map((work) => mapWork(work, 0, 500)); // previews only need the start
  };
  try {
    const [foundational, recommended] = await Promise.all([
      shelf('type:article|review|book'),
      shelf(`type:article|review,is_oa:true,from_publication_date:${since}`),
    ]);
    const shown = new Set(foundational.map((paper) => paper.id));
    return NextResponse.json({ foundational, recommended: recommended.filter((paper) => !shown.has(paper.id)) });
  } catch (error) {
    return NextResponse.json({ error: 'Research data is temporarily unavailable.' }, { status: error instanceof OpenAlexError && error.kind === 'rate_limited' ? 503 : 502 });
  }
}
