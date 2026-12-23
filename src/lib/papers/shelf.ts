// Fetches one shelf of papers from OpenAlex.
import { NextResponse } from 'next/server';
import { fetchOpenAlex, OpenAlexError } from '../openalex/client';
import { mapWork, type Paper, type Work } from './mapper';

const SELECT = 'id,display_name,publication_year,locations,open_access,doi,primary_topic,cited_by_count,authorships,abstract_inverted_index';

export async function shelf(filter: string): Promise<Paper[]> {
  const response = await fetchOpenAlex('works', 'works', {
    filter: `${filter},is_retracted:false,has_abstract:true,language:en`,
    sort: 'cited_by_count:desc',
    'per-page': '8',
    select: SELECT,
  }, { next: { revalidate: 604800 } });
  return ((await response.json() as { results?: Work[] }).results ?? []).map((work) => mapWork(work, 0, 500)); // previews only need the start
}

export function openAlexError(error: unknown) {
  return NextResponse.json({ error: 'Research data is temporarily unavailable.' }, { status: error instanceof OpenAlexError && error.kind === 'rate_limited' ? 503 : 502 });
}
