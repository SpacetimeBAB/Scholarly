import { NextResponse } from 'next/server';
import { fetchOpenAlex, OpenAlexError } from '../../../../lib/openalex/client';
import { mapWork, normalizeWorkId, type Work } from '../../../../lib/papers/mapper';
import { requireApiUser } from '../../../../lib/api/guard';

export async function POST(request: Request) {
  const auth = await requireApiUser('saved-papers-enrich');
  if (auth.response) return auth.response;
  let body: { ids?: unknown };
  try {
    body = await request.json() as { ids?: unknown };
  } catch {
    return NextResponse.json({ error: 'Malformed JSON.' }, { status: 400 });
  }
  if (!Array.isArray(body.ids) || body.ids.length > 50 || body.ids.some((id) => typeof id !== 'string')) {
    return NextResponse.json({ error: 'Paper ids are invalid.' }, { status: 400 });
  }
  const ids = [...new Set(body.ids.map((id) => normalizeWorkId(id as string)).filter((id): id is string => Boolean(id)))];
  if (!ids.length) return NextResponse.json({ papers: [] });
  try {
    const response = await fetchOpenAlex('works', 'works', {
      filter: `ids:${ids.join('|')}`,
      'per-page': String(ids.length),
      select: 'id,display_name,publication_year,locations,open_access,doi,primary_topic,cited_by_count,authorships,abstract_inverted_index',
    });
    const payload = await response.json() as { results?: Work[] };
    return NextResponse.json({ papers: (payload.results ?? []).map((work) => mapWork(work)) });
  } catch (error) {
    if (error instanceof OpenAlexError) {
      return NextResponse.json({ error: 'Saved paper details are temporarily unavailable.' }, { status: error.kind === 'rate_limited' ? 503 : 502 });
    }
    return NextResponse.json({ error: 'Saved paper details are temporarily unavailable.' }, { status: 502 });
  }
}
