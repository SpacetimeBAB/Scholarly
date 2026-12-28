import { NextResponse } from 'next/server';
import { getSavedResearchers, type SavedResearcherRow } from '../../../lib/recommendations/saved-researchers';
import { isRemoved } from '../../../lib/removed';
import { requireApiUser } from '../../../lib/api/guard';
import { OpenAlexError } from '../../../lib/openalex/client';
import { createRequestTiming } from '../../../lib/api/timing';

export async function GET(request: Request) {
  const timing = createRequestTiming('saved-researchers');
  try {
    const auth = await requireApiUser('saved-researchers');
    timing.mark('auth');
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
    timing.mark('db');
    if (error) return NextResponse.json({ error: 'Unable to load saved researchers.', researchers: [] }, { status: 500 });
    const page = (data ?? []).slice(0, 50) as Array<Pick<SavedResearcherRow, 'researcher_id' | 'name' | 'institution_name' | 'saved_at'>>;
    const validIds = page.map((item) => item.researcher_id).filter((id) => /^A\d+$/.test(id));
    let mappedData: Awaited<ReturnType<typeof getSavedResearchers>> = {};
    let degraded = false;
    try {
      mappedData = await getSavedResearchers(validIds);
      timing.mark('openalex');
    } catch (error) {
      if (error instanceof OpenAlexError) {
        degraded = true;
      } else {
        throw error;
      }
    }
    const mapped = mappedData && !Array.isArray(mappedData) ? mappedData : null;
    degraded ||= mapped === null;
    const researchers: SavedResearcherRow[] = page.filter((item) => !isRemoved(item.researcher_id)).map((item) => ({
      ...item,
      researcher: mapped?.[item.researcher_id] ?? null,
      ...(degraded ? { degraded: true } : {}),
    }));
    const last = page.at(-1);
    return timing.finish(NextResponse.json({
      researchers,
      degraded,
      nextCursor: data && data.length > 50 && last ? `${last.saved_at}|${last.researcher_id}` : null,
    }));
  } catch {
    return NextResponse.json({ error: 'Unable to load saved researchers.', researchers: [] }, { status: 500 });
  }
}
