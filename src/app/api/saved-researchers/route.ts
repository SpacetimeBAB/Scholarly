import { NextResponse } from 'next/server';
import { getSavedResearchers, type SavedResearcherRow } from '../../../lib/recommendations/saved-researchers';
import { requireApiUser } from '../../../lib/api/guard';
import { OpenAlexError } from '../../../lib/openalex/client';

export async function GET(request: Request) {
  try {
    const auth = await requireApiUser('saved-researchers');
    if (auth.response) return auth.response;
    const { supabase, user } = auth;
    const cursor = new URL(request.url).searchParams.get('cursor');
    if (cursor && !/^\d{4}-\d\d-\d\dT[^|]+\|A\d+$/.test(cursor)) {
      return NextResponse.json({ error: 'Cursor is invalid.', researchers: [] }, { status: 400 });
    }
    const [cursorSavedAt, cursorResearcherId] = cursor?.split('|') ?? [];
    let query = supabase
      .from('saved_researchers')
      .select('researcher_id, name, institution_name, saved_at')
      .eq('user_id', user.id)
      .order('saved_at', { ascending: false })
      .order('researcher_id', { ascending: false })
      .limit(51);
    if (cursorSavedAt && cursorResearcherId) {
      query = query.or(`saved_at.lt.${cursorSavedAt},and(saved_at.eq.${cursorSavedAt},researcher_id.lt.${cursorResearcherId})`);
    }
    const { data, error } = await query;
    if (error) return NextResponse.json({ error: 'Unable to load saved researchers.', researchers: [] }, { status: 500 });
    const page = (data ?? []).slice(0, 50) as Array<Pick<SavedResearcherRow, 'researcher_id' | 'name' | 'institution_name' | 'saved_at'>>;
    const validIds = page.map((item) => item.researcher_id).filter((id) => /^A\d+$/.test(id));
    let mappedData: Awaited<ReturnType<typeof getSavedResearchers>>;
    try {
      mappedData = await getSavedResearchers(validIds);
    } catch (error) {
      if (error instanceof OpenAlexError) {
        return NextResponse.json({ error: 'Research data is temporarily unavailable.', researchers: [] }, {
          status: error.kind === 'rate_limited' ? 503 : 502,
          ...(error.kind === 'rate_limited' ? { headers: { 'Retry-After': '1' } } : {}),
        });
      }
      throw error;
    }
    const mapped = mappedData && !Array.isArray(mappedData) ? mappedData : null;
    const degraded = mapped === null;
    const researchers: SavedResearcherRow[] = page.map((item) => ({
      ...item,
      researcher: mapped?.[item.researcher_id] ?? null,
      ...(degraded ? { degraded: true } : {}),
    }));
    const last = page.at(-1);
    return NextResponse.json({
      researchers,
      degraded,
      nextCursor: data && data.length > 50 && last ? `${last.saved_at}|${last.researcher_id}` : null,
    });
  } catch {
    return NextResponse.json({ error: 'Unable to load saved researchers.', researchers: [] }, { status: 500 });
  }
}
