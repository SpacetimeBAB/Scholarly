import { NextRequest, NextResponse } from 'next/server';
import { NAME_MAX, NAME_MIN, toAuthorMatches } from '../../../../lib/recommendations/authors';
import { fetchOpenAlex, OpenAlexError } from '../../../../lib/openalex/client';
import { requireApiAccess } from '../../../../lib/api/guard';

// Fetches researchers whose name matches what is being typed (authors only, worldwide).
export async function GET(request: NextRequest) {
  const auth = await requireApiAccess('researcher-suggest', 60, 40);
  if (auth.response) return auth.response;
  const query = request.nextUrl.searchParams.get('q')?.trim() ?? '';
  if (query.length < NAME_MIN || query.length > NAME_MAX) return NextResponse.json({ error: 'Search query is invalid.' }, { status: 400 });
  try {
    const response = await fetchOpenAlex('autocomplete', 'autocomplete/authors', { q: query }, { next: { revalidate: 86400 } });
    const payload = await response.json() as { results?: Parameters<typeof toAuthorMatches>[0] };
    return NextResponse.json({ results: toAuthorMatches(payload.results ?? []) });
  } catch (error) {
    if (!(error instanceof OpenAlexError)) throw error;
    return NextResponse.json({ error: 'Name search is unavailable.' }, { status: error.kind === 'rate_limited' ? 503 : 502 });
  }
}
