import { NextResponse } from 'next/server';
import { unstable_cache } from 'next/cache';
import { fetchOpenAlex, OpenAlexError, OUT_OF_BUDGET_MESSAGE } from '../../../../lib/openalex/client';
import { mapWork, normalizeWorkId, type Work } from '../../../../lib/papers/mapper';
import { isAllowedOrigin, requireApiAccess } from '../../../../lib/api/guard';

// Fills saved papers with fresh details from OpenAlex, in one batched call
export async function POST(request: Request) {
  const auth = await requireApiAccess('saved-papers-enrich');
  if (auth.response) return auth.response;
  if (!isAllowedOrigin(request)) return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403 });
  let body: { ids?: unknown };
  try {
    body = await request.json() as { ids?: unknown };
  } catch {
    return NextResponse.json({ error: 'Malformed JSON.' }, { status: 400 });
  }
  if (!Array.isArray(body?.ids) || body.ids.length > 20 || body.ids.some((id) => typeof id !== 'string')) {
    return NextResponse.json({ error: 'Paper ids are invalid.' }, { status: 400 });
  }
  const normalized = body.ids.map((id) => normalizeWorkId(id as string));
  if (normalized.some((id): id is null => id === null)) {
    return NextResponse.json({ error: 'Paper ids are invalid.' }, { status: 400 });
  }
  const ids = [...new Set(normalized)] as string[];
  if (!ids.length) return NextResponse.json({ results: [], missing: [] });
  try {
    const getResults = unstable_cache(
      async () => {
        const response = await fetchOpenAlex('works-batch', 'works', {
          filter: `ids.openalex:${ids.join('|')}`,
          'per-page': String(ids.length),
          select: 'id,display_name,publication_year,locations,open_access,doi,primary_topic,cited_by_count,authorships,abstract_inverted_index',
        });
        return (await response.json() as { results?: Work[] }).results ?? [];
      },
      ['saved-papers-enrich', ids.join(',')],
      { revalidate: 86400 },
    );
    const results = (await getResults()).map((work) => mapWork(work));
    const found = new Set(results.map((paper) => normalizeWorkId(paper.id)));
    return NextResponse.json({ results, missing: ids.filter((id) => !found.has(id)) });
  } catch (error) {
    if (error instanceof OpenAlexError) {
      return NextResponse.json({ error: error.outOfBudget ? OUT_OF_BUDGET_MESSAGE : 'Saved paper details are temporarily unavailable.' }, { status: error.kind === 'rate_limited' ? 503 : 502 });
    }
    return NextResponse.json({ error: 'Saved paper details are temporarily unavailable.' }, { status: 502 });
  }
}
