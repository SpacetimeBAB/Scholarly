import { NextResponse } from 'next/server';
import { OpenAlexError } from '../../../../lib/openalex/client';
import { mapWork, normalizeWorkId, subjectsOf } from '../../../../lib/papers/mapper';
import { pickReadablePdf } from '../../../../lib/papers/reader';
import { requireApiAccess } from '../../../../lib/api/guard';
import { fetchWork } from '../../../../lib/papers/work';
import { fail } from '../../../../lib/api/errors';

// Fetches one paper's details for the in-site reader and says whether a PDF can be shown inside Scholarly.
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAccess('paper-detail');
  if (auth.response) return auth.response;
  const id = normalizeWorkId((await context.params).id);
  if (!id) return fail('Paper id is invalid.', 400);
  try {
    const work = await fetchWork(id);
    const paper = { ...mapWork(work, 0, 6000), subjects: subjectsOf(work) }; // the reader shows the whole abstract
    return NextResponse.json({ paper, readable: Boolean(pickReadablePdf(work)) });
  } catch (error) {
    if (error instanceof OpenAlexError && error.status === 404) return fail('Paper not found.', 404);
    return fail('Paper details are temporarily unavailable.', 502);
  }
}
