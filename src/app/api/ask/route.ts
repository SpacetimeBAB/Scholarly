import { NextResponse } from 'next/server';
import { isAllowedOrigin, requireApiAccess } from '../../../lib/api/guard';
import { OpenAlexError } from '../../../lib/openalex/client';
import { bookSlot, cachedAnswer, cleanQuestion, DAILY_SEARCHES, keepAnswer, searchByMeaning, searchByWords, searchFailure } from '../../../lib/papers/semantic';
import { MAX_QUESTION, MIN_QUESTION } from '../../../lib/papers/question';
import { checkRateLimit } from '../../../lib/rate-limit';

export const maxDuration = 30;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

// "Anything on your mind?": finds real papers for a question. POST, so the question stays out of addresses and access logs.
export async function POST(request: Request) {
  const auth = await requireApiAccess('ask', 8, 5);
  if (auth.response) return fail('Too many searches in a row. Wait a minute, then search again.', 429);
  if (!isAllowedOrigin(request)) return fail('Origin not allowed.', 403);
  const body = await request.json().catch(() => null) as { question?: unknown } | null;
  const question = cleanQuestion(body?.question);
  if (!question) return fail(`Ask a question of ${MIN_QUESTION} to ${MAX_QUESTION} characters.`, 400);

  const known = cachedAnswer(question);
  if (known) return NextResponse.json({ results: known });

  // Daily cap per person, so one student can't use up everyone's allowance
  const limit = auth.user ? DAILY_SEARCHES.account : DAILY_SEARCHES.anonymous;
  if (!checkRateLimit(`ask-day:${auth.caller}`, limit, 86_400_000)) return fail("You've reached today's search limit. Try again tomorrow.", 429);

  try {
    const wait = bookSlot(); // null: our own queue for searches by meaning is full
    if (wait !== null) {
      await new Promise((resolve) => setTimeout(resolve, wait));
      try {
        const results = await searchByMeaning(question);
        keepAnswer(question, results);
        return NextResponse.json({ results });
      } catch (error) {
        if (!(error instanceof OpenAlexError && error.kind === 'rate_limited' && !error.outOfBudget)) throw error;
      }
    }
    // Turned away for being busy: match words instead, say so, and don't keep it as an answer by meaning
    return NextResponse.json({ results: await searchByWords(question), matched: 'words' });
  } catch (error) {
    const failure = searchFailure(error instanceof OpenAlexError ? error : null);
    return fail(failure.error, failure.status);
  }
}
