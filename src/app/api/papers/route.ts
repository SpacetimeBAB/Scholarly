import { NextRequest, NextResponse } from 'next/server';
import { interestKeywords } from '../../../lib/recommendations/matching';
import { mapWork, type Work } from '../../../lib/papers/mapper';
import { PAPERS_CONFIG, PAPERS_VERSION, rankPapers } from '../../../lib/papers/ranking';
import { fetchOpenAlex, OpenAlexError, OUT_OF_BUDGET_MESSAGE } from '../../../lib/openalex/client';
import { limitMessage, returnSearch, takeSearch, type SearchTurn } from '../../../lib/papers/searchUsage';
import { alreadySearched, rememberSearch } from '../../../lib/papers/searchedPages';
import { isValidPage, requireApiAccess } from '../../../lib/api/guard';
import { createRequestTiming } from '../../../lib/api/timing';

export const maxDuration = 30;

export async function GET(request: NextRequest) {
  const timing = createRequestTiming('papers');
  let taken: SearchTurn | null = null; // given back if the search fails
  try {
    const auth = await requireApiAccess('papers');
    timing.mark('auth');
    if (auth.response) return auth.response;
    const { supabase, user } = auth;
    const query = request.nextUrl.searchParams.get('search')?.trim() ?? '';
    const pageParam = request.nextUrl.searchParams.get('page');
    if (!isValidPage(pageParam)) return NextResponse.json({ error: 'Page is invalid.' }, { status: 400 });
    const page = Math.max(1, Math.min(4, Number(pageParam ?? '1')));
    if (query.length < 2 || query.length > 100) return NextResponse.json({ error: 'Search query is invalid.' }, { status: 400 });
    // Logged in: use the saved interest. Logged out (local mode): the browser sends its interest as ?interest=.
    const profileResult = user
      ? await supabase.from('profiles').select('custom_interest, active_interest_id, research_interests:active_interest_id(label, slug)').eq('id', user.id).maybeSingle()
      : { data: { custom_interest: (request.nextUrl.searchParams.get('interest') ?? '').trim().slice(0, 100), active_interest_id: null, research_interests: null } };
    timing.mark('db');
    let interest = profileResult.data?.custom_interest ?? '';
    const joinedInterest = Array.isArray(profileResult.data?.research_interests) ? profileResult.data.research_interests[0] : profileResult.data?.research_interests;
    if (!interest) interest = joinedInterest?.label ?? '';
    // A daily limit per student, like the question box's but counted on its own. Each new page of results is one search.
    let turn: SearchTurn | null = null;
    if (!alreadySearched(query, page)) {
      turn = await takeSearch(user?.id ?? null, auth.ip, 'papers');
      if (turn.result !== 'ok') return NextResponse.json({ error: limitMessage(turn.result), limit: turn.result }, { status: 429 });
      taken = turn;
    }
    const response = await fetchOpenAlex('works', 'works', {
      search: query,
      'per-page': String(PAPERS_CONFIG.poolSize),
      page: String(page),
      select: 'id,display_name,publication_year,locations,open_access,doi,primary_topic,cited_by_count,authorships,abstract_inverted_index',
    }, { next: { revalidate: 86400 } });
    timing.mark('openalex');
    const data = await response.json() as { results?: Work[]; meta?: { count?: number } };
    taken = null; // the student got their results, so the search stays counted
    rememberSearch(query, page);
    const keywords = interestKeywords({ customInterest: interest });
    const papers = (data.results ?? []).map((work) => {
      const text = JSON.stringify(work).toLowerCase();
      const match = keywords.length ? Math.min(1, keywords.filter((keyword) => text.includes(keyword.toLowerCase())).length / keywords.length) : 0;
      return mapWork(work, match);
    });
    return timing.finish(NextResponse.json({ version: PAPERS_VERSION, results: request.nextUrl.searchParams.get('sort') === 'relevance' ? papers : rankPapers(papers, true), page, hasMore: page * PAPERS_CONFIG.poolSize < (data.meta?.count ?? 0) }));
  } catch (error) {
    if (taken) await returnSearch(taken);
    if (error instanceof OpenAlexError) {
      return NextResponse.json({ error: error.outOfBudget ? OUT_OF_BUDGET_MESSAGE : 'Research data is temporarily unavailable.' }, {
        status: error.kind === 'rate_limited' ? 503 : 502,
        ...(error.kind === 'rate_limited' ? { headers: { 'Retry-After': '1' } } : {}),
      });
    }
    return NextResponse.json({ error: 'Unable to search papers.' }, { status: 500 });
  }
}
