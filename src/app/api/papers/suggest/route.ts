import { NextRequest, NextResponse } from 'next/server';
import { fetchOpenAlex, OpenAlexError } from '../../../../lib/openalex/client';
import { SUGGEST_MIN, toCompletion, toSuggestions } from '../../../../lib/papers/suggest';
import { requireApiAccess } from '../../../../lib/api/guard';

// Reads one of OpenAlex's type-ahead lists.
async function autocomplete<T>(kind: 'works' | 'keywords', q: string): Promise<T[]> {
  const response = await fetchOpenAlex('autocomplete', `autocomplete/${kind}`, { q }, { next: { revalidate: 86400 } });
  return ((await response.json()) as { results?: T[] }).results ?? [];
}

// Fetches a completed search and up to two paper titles for what is being typed. It has its own limit, so typing never uses up searches.
export async function GET(request: NextRequest) {
  const auth = await requireApiAccess('paper-suggest', 60, 40);
  if (auth.response) return auth.response;
  const query = request.nextUrl.searchParams.get('q')?.trim() ?? '';
  if (query.length < SUGGEST_MIN || query.length > 100) return NextResponse.json({ error: 'Search query is invalid.' }, { status: 400 });
  const [works, keywords] = await Promise.allSettled([
    autocomplete<Parameters<typeof toSuggestions>[0][number]>('works', query),
    autocomplete<{ display_name?: string }>('keywords', query),
  ]);
  // Either list is useful alone, so only both failing is an error.
  if (works.status === 'rejected' && keywords.status === 'rejected') {
    const busy = works.reason instanceof OpenAlexError && works.reason.kind === 'rate_limited';
    return NextResponse.json({ error: 'Suggestions are unavailable.' }, { status: busy ? 503 : 502 });
  }
  return NextResponse.json({
    completion: keywords.status === 'fulfilled' ? toCompletion(query, keywords.value) : null,
    results: works.status === 'fulfilled' ? toSuggestions(works.value) : [],
  });
}
