import { NextResponse } from 'next/server';
import { isAllowedOrigin, requireApiAccess } from '../../../lib/api/guard';
import { OpenAlexError } from '../../../lib/openalex/client';
import { bookSlot, cachedAnswer, cleanQuestion, DAILY_SEARCHES, keepAnswer, searchByMeaning, searchByWords, searchFailure } from '../../../lib/papers/semantic';
import { MAX_QUESTION, MIN_QUESTION } from '../../../lib/papers/question';
import { checkRateLimit, refundRateLimit } from '../../../lib/rate-limit';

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

  // Daily cap per person, so one student can't use up everyone's allowance
  const limit = auth.user ? DAILY_SEARCHES.account : DAILY_SEARCHES.anonymous;
  const dayKey = `ask-day:${auth.caller}`;
  if (!checkRateLimit(dayKey, limit, 86_400_000)) return fail("You've reached today's search limit. Try again tomorrow.", 429);

  // Busy: nothing was searched, so the try doesn't count and the student chooses what to do next
  const busy = (retryAfter: number) => {
    return NextResponse.json({ error: 'OpenAlex is currently busy.', busy: true, retryAfter }, { status: 503 });
  };

  try {
    if (byWords) return NextResponse.json({ results: await searchByWords(question), matched: 'words' }); // not cached as an answer by meaning
    const wait = bookSlot(); // null: our own queue for searches by meaning is full
    if (wait === null) {
      refundRateLimit(dayKey);
      return busy(QUEUE_RETRY_SECONDS);
    }
    await new Promise((resolve) => setTimeout(resolve, wait));
    const results = await searchByMeaning(question);
    keepAnswer(question, results);
    return NextResponse.json({ results });
  } catch (error) {
    refundRateLimit(dayKey); // a search that gave the student nothing doesn't count against their day
    const known = error instanceof OpenAlexError ? error : null;
    if (!byWords && known?.kind === 'rate_limited' && !known.outOfBudget) return busy(known.retryAfter ?? QUEUE_RETRY_SECONDS);
    const failure = searchFailure(known);
    return fail(failure.error, failure.status);
  }
}
