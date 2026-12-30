// Fetches one shelf of papers from OpenAlex.
import { NextResponse } from 'next/server';
import { fetchOpenAlex, OpenAlexError, OUT_OF_BUDGET_MESSAGE } from '../openalex/client';
import { mapWork, WORK_SELECT, type Paper, type Work } from './mapper';

// `sort` is most cited unless a search asks for best match.
export async function shelf(filter: string, sort = 'cited_by_count:desc'): Promise<Paper[]> {
  const response = await fetchOpenAlex('works', 'works', {
    filter: `${filter},is_retracted:false,has_abstract:true,language:en`,
    sort,
    'per-page': '8',
    select: WORK_SELECT,
  }, { next: { revalidate: 604800 } });
  return ((await response.json() as { results?: Work[] }).results ?? []).map((work) => mapWork(work, 0, 500)); // previews only need the start
}

export function openAlexError(error: unknown) {
  const spent = error instanceof OpenAlexError && error.outOfBudget;
  return NextResponse.json({ error: spent ? OUT_OF_BUDGET_MESSAGE : 'Research data is temporarily unavailable.' }, { status: error instanceof OpenAlexError && error.kind === 'rate_limited' ? 503 : 502 });
}
