// Counts a click on a guide's button into Scholarly. Anonymous: only guide, button and day are kept (migration 202612300001).
import { NextResponse } from 'next/server';
import { GUIDE_CLICK_TARGETS, GUIDES } from '../../../../features/guides/guides';
import { isAllowedOrigin, requireApiAccess } from '../../../../lib/api/guard';
import { adminClient } from '../../../../lib/api/admin';
import { fail } from '../../../../lib/api/errors';

const done = () => new NextResponse(null, { status: 204 });

export async function POST(request: Request) {
  const auth = await requireApiAccess('guide-click', 20, 20); // a few a minute is plenty; the limit is per account or network, held only in server memory
  if (auth.response) return done();
  if (!isAllowedOrigin(request)) return fail('Origin not allowed.', 403);
  const body = await request.json().catch(() => null) as { guide?: unknown; target?: unknown } | null;
  const guide = GUIDES.find((g) => g.slug === body?.guide)?.slug;
  const target = GUIDE_CLICK_TARGETS.find((t) => t === body?.target);
  if (!guide || !target) return fail('Unknown guide or button.', 400);

  const db = adminClient();
  if (!db) console.warn('Guide click not counted: SUPABASE_SERVICE_ROLE_KEY is not set.');
  else {
    const { error } = await db.rpc('count_guide_click', { p_guide: guide, p_target: target });
    if (error) console.warn(`Guide click not counted: ${error.message}`); // never bothers the reader
  }
  return done();
}
