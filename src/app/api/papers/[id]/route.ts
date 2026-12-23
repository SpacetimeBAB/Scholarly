import { NextResponse } from 'next/server';
import { fetchOpenAlex, OpenAlexError } from '../../../../lib/openalex/client';
import { mapWork, normalizeWorkId, type Work } from '../../../../lib/papers/mapper';
import { pickReadablePdf } from '../../../../lib/papers/reader';
import { requireApiAccess } from '../../../../lib/api/guard';

// Fetches one paper's details for the in-site reader and says whether a PDF can be shown inside Scholarly.
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAccess('paper-detail');
  if (auth.response) return auth.response;
  const id = normalizeWorkId((await context.params).id);
  if (!id) return NextResponse.json({ error: 'Paper id is invalid.' }, { status: 400 });
  try {
    const response = await fetchOpenAlex('work-detail', `works/${id}`, {
      select: 'id,display_name,publication_year,locations,open_access,doi,primary_topic,cited_by_count,authorships,abstract_inverted_index',
    }, { next: { revalidate: 86400 } });
    const work = await response.json() as Work;
    const paper = mapWork(work, 0, 6000); // the reader shows the whole abstract
    return NextResponse.json({ paper, readable: Boolean(pickReadablePdf(work)) });
  } catch (error) {
    if (error instanceof OpenAlexError && error.status === 404) return NextResponse.json({ error: 'Paper not found.' }, { status: 404 });
    return NextResponse.json({ error: 'Paper details are temporarily unavailable.' }, { status: 502 });
  }
}
