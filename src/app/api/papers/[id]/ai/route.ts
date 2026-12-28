import { NextResponse } from 'next/server';
import { aiEnabled, askClaude } from '../../../../../lib/ai/claude';
import { ANSWER_MAX, ASKED_MAX, HISTORY_MAX, PASSAGE_MAX, QUESTION_MAX, questionRequest, summaryRequest, type Turn } from '../../../../../lib/ai/paperPrompt';
import { NoPaperText, paperText } from '../../../../../lib/ai/paperText';
import { findSummary, saveSummary } from '../../../../../lib/ai/summaryStore';
import { isAllowedOrigin, requireCheckedUser } from '../../../../../lib/api/guard';
import { checkRateLimit, refundRateLimit } from '../../../../../lib/rate-limit';
import { normalizeWorkId } from '../../../../../lib/papers/mapper';
import { AI_DAILY_LIMIT } from '../../../../../storage/preferences';

export const maxDuration = 90;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const short = (value: unknown, max: number): value is string => typeof value === 'string' && value.length <= max;

// The saved summary of a paper, if anyone has asked for one before. Free, so it doesn't count.
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCheckedUser('paper-summary');
  if (!auth.user || auth.response) return auth.response;
  const id = normalizeWorkId((await context.params).id);
  if (!id) return fail('Paper id is invalid.', 400);
  if (!aiEnabled()) return fail('AI explanations aren’t switched on yet.', 503);
  return NextResponse.json({ saved: await findSummary(id) });
}

// Summarizes a paper or answers a question about it with Scholarly's own key.
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCheckedUser('paper-ai', 10);
  if (!auth.user || auth.response) return auth.response;
  if (!isAllowedOrigin(request)) return fail('Origin not allowed.', 403);
  const id = normalizeWorkId((await context.params).id);
  if (!id) return fail('Paper id is invalid.', 400);
  if (!aiEnabled()) return fail('AI explanations aren’t switched on yet.', 503);

  const body = await request.json().catch(() => null) as { kind?: unknown; question?: unknown; passage?: unknown; history?: unknown } | null;
  const { kind, question = '', passage = '', history = [] } = body ?? {};
  if (kind !== 'summary' && kind !== 'ask') return fail('Request is invalid.', 400);
  const turns = history as Turn[];
  if (kind === 'ask' && !(short(question, QUESTION_MAX) && short(passage, PASSAGE_MAX) && (question.trim() || passage.trim())
    && Array.isArray(history) && history.length <= HISTORY_MAX && turns.every((t) => short(t?.asked, ASKED_MAX) && short(t?.answer, ANSWER_MAX) && t.asked && t.answer))) {
    return fail('Question is invalid.', 400);
  }

  if (kind === 'summary') {
    const saved = await findSummary(id);
    if (saved) return NextResponse.json({ reply: saved.summary, source: saved.source, saved: true });
  }

  // The daily allowance, counted here as well as in the browser because these answers cost money
  const day = `ai-day:${auth.user.id}`;
  if (!checkRateLimit(day, AI_DAILY_LIMIT, 86_400_000)) return fail('You have used today’s AI messages. They come back tomorrow.', 429);
  try {
    const paper = await paperText(id);
    const reply = await askClaude(kind === 'summary' ? summaryRequest(paper) : questionRequest(paper, turns, question as string, passage as string));
    // Everyone shares a saved summary, so one made only because the copy didn't come through isn't kept
    if (kind === 'summary' && !paper.missedCopy) await saveSummary(id, { summary: reply, source: paper.source });
    return NextResponse.json({ reply, source: paper.source, saved: false });
  } catch (error) {
    refundRateLimit(day); // nothing was answered, so it doesn't count
    console.warn(`AI request failed: ${error instanceof Error ? error.message : ''}`);
    if (error instanceof NoPaperText) return fail(error.message, 404);
    return fail('The AI could not answer right now.', 502);
  }
}
