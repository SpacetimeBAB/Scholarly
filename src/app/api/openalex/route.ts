import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '../../../../lib/supabase/server-client';

const OPENALEX_URL = 'https://api.openalex.org/works';
const MAX_QUERY_LENGTH = 120;

export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const query = request.nextUrl.searchParams.get('search')?.trim() ?? '';

  if (query.length < 2 || query.length > MAX_QUERY_LENGTH) {
    return NextResponse.json({ error: 'Search query is invalid.' }, { status: 400 });
  }

  const url = new URL(OPENALEX_URL);
  url.searchParams.set('search', query);
  url.searchParams.set('per-page', '5');
  url.searchParams.set('page', '1');

  if (process.env.OPENALEX_API_KEY) {
    url.searchParams.set('api_key', process.env.OPENALEX_API_KEY);
  }

  const response = await fetch(url, {
    next: { revalidate: 60 },
  });

  if (!response.ok) {
    return NextResponse.json({ error: 'Research provider unavailable.' }, { status: 502 });
  }

  const data = await response.json();
  return NextResponse.json({ results: data.results ?? [] });
}