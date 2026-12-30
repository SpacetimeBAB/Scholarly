// Counts a click on a guide's "Find a researcher" button. Anonymous: only guide, button and day are kept (migration 202612300001).
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { GUIDE_CLICK_TARGETS, GUIDES } from '../../../../features/guides/guides';
import { isAllowedOrigin, requireApiAccess } from '../../../../lib/api/guard';

const done = () => new NextResponse(null, { status: 204 });

export async function POST(request: Request) {
  const auth = await requireApiAccess('guide-click', 20, 20); // a few a minute is plenty; the limit is per account or network, held only in server memory
  if (auth.response) return done();
  if (!isAllowedOrigin(request)) return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403 });
  const body = await request.json().catch(() => null) as { guide?: unknown; target?: unknown } | null;
  const guide = GUIDES.find((g) => g.slug === body?.guide)?.slug;
  const target = GUIDE_CLICK_TARGETS.find((t) => t === body?.target);
  if (!guide || !target) return NextResponse.json({ error: 'Unknown guide or button.' }, { status: 400 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) console.warn('Guide click not counted: SUPABASE_SERVICE_ROLE_KEY is not set.');
  else {
    const { error } = await createClient(url, key, { auth: { persistSession: false } }).rpc('count_guide_click', { p_guide: guide, p_target: target });
    if (error) console.warn(`Guide click not counted: ${error.message}`); // never bothers the reader
  }
  return done();
}
