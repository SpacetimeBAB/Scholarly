import { NextRequest, NextResponse } from 'next/server';
import { requireApiAccess } from '../../../../lib/api/guard';
import { cleanTerm } from '../../../../lib/papers/recommend';
import { shelf } from '../../../../lib/papers/shelf';
import { fail, researchError } from '../../../../lib/api/errors';

// Fetches the foundational shelf: the most-cited work with the research area in its title (which keeps unrelated famous papers out).
export async function GET(request: NextRequest) {
  const auth = await requireApiAccess('papers-foundational');
  if (auth.response) return auth.response;
  const interest = cleanTerm(request.nextUrl.searchParams.get('interest'));
  if (interest.length < 2) return fail('Interest is invalid.', 400);
  try {
    return NextResponse.json({ results: await shelf(`title.search:${interest},type:article|review|book`) });
  } catch (error) {
    return researchError(error);
  }
}
