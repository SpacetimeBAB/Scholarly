import { NextResponse } from 'next/server';
import { isAllowedOrigin, requireApiAccess } from '../../../lib/api/guard';
import { OpenAlexError } from '../../../lib/openalex/client';
import { bookSlot, cachedAnswer, cleanQuestion, keepAnswer, searchByMeaning, searchByWords, searchFailure } from '../../../lib/papers/semantic';
import { MAX_QUESTION, MIN_QUESTION } from '../../../lib/papers/question';
import { limitMessage, returnSearch, takeSearch } from '../../../lib/papers/searchUsage';

export const maxDuration = 30;
const QUEUE_RETRY_SECONDS = 5; // used when nobody told us how long to wait

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

// "Anything on your mind?": finds real papers for a question. POST, so the question stays out of addresses and access logs.
export async function POST(request: Request) {
  const auth = await requireApiAccess('ask', 8, 5);
  if (auth.response) return fail('Too many searches in a row. Wait a minute, then search again.', 429);
  if (!isAllowedOrigin(request)) return fail('Origin not allowed.', 403);
  const body = await request.json().catch(() => null) as { question?: unknown; mode?: unknown } | null;
  const question = cleanQuestion(body?.question);
  if (!question) return fail(`Ask a question of ${MIN_QUESTION} to ${MAX_QUESTION} characters.`, 400);
  const byWords = body?.mode === 'words'; // only when the student picks it

  const known = cachedAnswer(question);
  if (known) return NextResponse.json({ results: known });

  // Daily caps kept in the database: per account, per network, and for the whole site (OpenAlex's free allowance)
  const turn = await takeSearch(auth.user?.id ?? null, auth.ip);
  if (turn.result !== 'ok') return NextResponse.json({ error: limitMessage(turn.result), limit: turn.result }, { status: turn.result === 'everyone' ? 503 : 429 });

  // Busy: nothing was searched, so the try doesn't count and the student chooses what to do next
  const busy = (retryAfter: number) => {
    return NextResponse.json({ error: 'OpenAlex is currently busy.', busy: true, retryAfter }, { status: 503 });
  };

  try {
    if (byWords) return NextResponse.json({ results: await searchByWords(question), matched: 'words' }); // not cached as an answer by meaning
    const wait = bookSlot(); // null: our own queue for searches by meaning is full
    if (wait === null) {
      await returnSearch(turn);
      return busy(QUEUE_RETRY_SECONDS);
    }
    await new Promise((resolve) => setTimeout(resolve, wait));
    const results = await searchByMeaning(question);
    keepAnswer(question, results);
    return NextResponse.json({ results });
  } catch (error) {
    await returnSearch(turn); // a search that gave the student nothing doesn't count against their day
    const known = error instanceof OpenAlexError ? error : null;
    if (!byWords && known?.kind === 'rate_limited' && !known.outOfBudget) return busy(known.retryAfter ?? QUEUE_RETRY_SECONDS);
    const failure = searchFailure(known);
    return fail(failure.error, failure.status);
  }
}
