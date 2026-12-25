import { NextResponse } from 'next/server';
import { isAllowedOrigin, requireApiAccess } from '../../../../lib/api/guard';
import { mix, signalsOf, whyBridge, whyRead, whyWord, withBridge } from '../../../../lib/papers/recommend';
import { openAlexError, shelf } from '../../../../lib/papers/shelf';

const RECENT_YEARS = 3;

// Recommends free-to-read papers from what the student has read, chosen words and research area.
// A POST so reading history stays out of addresses and logs. Only paper ids, those words and area names reach OpenAlex.
export async function POST(request: Request) {
  const auth = await requireApiAccess('papers-recommended');
  if (auth.response) return auth.response;
  if (!isAllowedOrigin(request)) return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403 });
  const signals = signalsOf(await request.json().catch(() => null));
  if (!signals) return NextResponse.json({ error: 'Research area is invalid.' }, { status: 400 });

  const free = 'is_oa:true,type:article|review';
  const recent = `from_publication_date:${new Date().getFullYear() - RECENT_YEARS}-01-01`;
  const because = async (filter: string, why: string, sort?: string) => (await shelf(filter, sort)).map((paper) => ({ ...paper, why }));
  // Both must appear in the paper; best match first, since most cited mostly finds passing mentions.
  const matches = (word: string) => `title_and_abstract.search:${word},title_and_abstract.search:${signals.area}`;
  const best = 'relevance_score:desc';
  try {
    const [sources, connecting] = await Promise.all([
      Promise.all([
        // Papers related to what they read in this area
        ...signals.reads.map((read) => because(`related_to:${read.id},is_oa:true`, whyRead(read.title))),
        // Their profile words and explained terms, only where they meet this area
        ...signals.words.map((w) => because(`${matches(w.word)},${free},${recent}`, whyWord(w.word, w.from), best)),
        // Recent papers in the area itself
        shelf(`title.search:${signals.area},${free},${recent}`),
      ]),
      // One paper connecting this area with another they read a lot
      signals.bridge ? because(`${matches(signals.bridge)},${free}`, whyBridge(signals.area, signals.bridge), best) : [],
    ]);
    return NextResponse.json({ results: withBridge(mix(sources, signals.seen), connecting, signals.seen) });
  } catch (error) {
    return openAlexError(error);
  }
}
