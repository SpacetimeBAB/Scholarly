import { NextRequest, NextResponse } from 'next/server';
import { NAME_MAX, NAME_MIN, toAuthorMatches } from '../../../../lib/recommendations/authors';
import { fetchOpenAlex, OpenAlexError } from '../../../../lib/openalex/client';
import { requireApiAccess } from '../../../../lib/api/guard';
import { fail, openAlexStatus } from '../../../../lib/api/errors';

// Fetches researchers whose name matches what is being typed (authors only, worldwide).
export async function GET(request: NextRequest) {
  const auth = await requireApiAccess('researcher-suggest', 60, 40);
  if (auth.response) return auth.response;
  const query = request.nextUrl.searchParams.get('q')?.trim() ?? '';
  if (query.length < NAME_MIN || query.length > NAME_MAX) return fail('Search query is invalid.', 400);
  try {
    const payload = await fetchOpenAlex<{ results?: Parameters<typeof toAuthorMatches>[0] }>('autocomplete', 'autocomplete/authors', { q: query }, { next: { revalidate: 86400 } });
    return NextResponse.json({ results: toAuthorMatches(payload.results ?? []) });
  } catch (error) {
    if (!(error instanceof OpenAlexError)) throw error;
    return fail('Name search is unavailable.', openAlexStatus(error));
  }
}
