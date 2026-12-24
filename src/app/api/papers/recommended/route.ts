import { NextResponse } from 'next/server';
import { isAllowedOrigin, requireApiAccess } from '../../../../lib/api/guard';
import { mix, signalsOf, whyRead, whyWord } from '../../../../lib/papers/recommend';
import { openAlexError, shelf } from '../../../../lib/papers/shelf';

const RECENT_YEARS = 3;

// Recommends free-to-read papers from what the student has read, chosen words and research area.
// A POST so reading history stays out of addresses and logs. Only paper ids and those words reach OpenAlex.
export async function POST(request: Request) {
  const auth = await requireApiAccess('papers-recommended');
  if (auth.response) return auth.response;
  if (!isAllowedOrigin(request)) return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403 });
  const signals = signalsOf(await request.json().catch(() => null));
  if (!signals) return NextResponse.json({ error: 'Research area is invalid.' }, { status: 400 });

  const free = 'is_oa:true,type:article|review';
  const recent = `from_publication_date:${new Date().getFullYear() - RECENT_YEARS}-01-01`;
  const because = async (filter: string, why: string) => (await shelf(filter)).map((paper) => ({ ...paper, why }));
  try {
    const sources = await Promise.all([
      ...signals.reads.map((read) => because(`related_to:${read.id},is_oa:true`, whyRead(read.title))),
      ...signals.words.map((w) => because(`title_and_abstract.search:${w.word},${free},${recent}`, whyWord(w.word, w.from))),
      shelf(`title.search:${signals.area},${free},${recent}`),
    ]);
    return NextResponse.json({ results: mix(sources, signals.seen) });
  } catch (error) {
    return openAlexError(error);
  }
}
