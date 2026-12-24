import { NextRequest, NextResponse } from 'next/server';
import { fetchOpenAlex, OpenAlexError } from '../../../../lib/openalex/client';
import { SUGGEST_MIN, toSuggestions } from '../../../../lib/papers/suggest';
import { requireApiAccess } from '../../../../lib/api/guard';

// Fetches up to two paper titles for what is being typed. It has its own limit, so typing never uses up searches.
export async function GET(request: NextRequest) {
  const auth = await requireApiAccess('paper-suggest', 60, 40);
  if (auth.response) return auth.response;
  const query = request.nextUrl.searchParams.get('q')?.trim() ?? '';
  if (query.length < SUGGEST_MIN || query.length > 100) return NextResponse.json({ error: 'Search query is invalid.' }, { status: 400 });
  try {
    const response = await fetchOpenAlex('autocomplete', 'autocomplete/works', { q: query }, { next: { revalidate: 86400 } });
    const data = await response.json() as { results?: Parameters<typeof toSuggestions>[0] };
    return NextResponse.json({ results: toSuggestions(data.results ?? []) });
  } catch (error) {
    return NextResponse.json({ error: 'Suggestions are unavailable.' }, { status: error instanceof OpenAlexError && error.kind === 'rate_limited' ? 503 : 502 });
  }
}
