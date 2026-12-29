import { NextResponse } from 'next/server';
import { aiEnabled, askClaude, outOfBudget, ownTurns, signTurn } from '../../../../../lib/ai/claude';
import { ANSWER_MAX, ASKED_MAX, HISTORY_MAX, PASSAGE_MAX, QUESTION_MAX, questionRequest, questionWords, replyText, summaryRequest, type Turn } from '../../../../../lib/ai/paperPrompt';
import { NoPaperText, paperText } from '../../../../../lib/ai/paperText';
import { BUDGET_MESSAGE, EVERYONE_LIMIT_MESSAGE, needsSupport, readReply, SUPPORT_MESSAGE } from '../../../../../lib/ai/safety';
import { findSummary, saveSummary } from '../../../../../lib/ai/summaryStore';
import { returnAnswer, takeAnswer } from '../../../../../lib/ai/usage';
import { isAllowedOrigin, requireCheckedUser } from '../../../../../lib/api/guard';
import { normalizeWorkId } from '../../../../../lib/papers/mapper';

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
  const body = await request.json().catch(() => null) as { kind?: unknown; question?: unknown; passage?: unknown; history?: unknown } | null;
  const { kind, question = '', passage = '', history = [] } = body ?? {};
  if (kind !== 'summary' && kind !== 'ask') return fail('Request is invalid.', 400);
  const turns = history as Turn[];
  // A student who writes that they're in trouble gets help at once, even with the AI off or used up
  if (kind === 'ask' && typeof question === 'string' && needsSupport(question)) {
    console.log('AI: help message shown');
    return NextResponse.json({ reply: SUPPORT_MESSAGE, kind: 'support' });
  }
  if (!aiEnabled()) return fail('AI explanations aren’t switched on yet.', 503);
  if (kind === 'ask' && !(short(question, QUESTION_MAX) && short(passage, PASSAGE_MAX) && (question.trim() || passage.trim())
    && Array.isArray(history) && history.length <= HISTORY_MAX && turns.every((t) => short(t?.asked, ASKED_MAX) && short(t?.answer, ANSWER_MAX) && t.asked && t.answer))) {
    return fail('Question is invalid.', 400);
  }

  if (kind === 'summary') {
    const saved = await findSummary(id);
    if (saved) return NextResponse.json({ reply: saved.summary, source: saved.source, saved: true });
  }

  // The daily allowances, counted in the database because these answers cost money
  const taken = await takeAnswer(auth.user.id);
  if (taken === 'user') return NextResponse.json({ error: 'You have used today’s AI messages. They come back tomorrow.', usedUp: true }, { status: 429 });
  if (taken === 'everyone') return fail(EVERYONE_LIMIT_MESSAGE, 429);
  if (taken === 'closed') return fail('AI explanations aren’t available right now.', 503);
  let spent = false; // whether Anthropic was paid for this try
  try {
    const paper = await paperText(id);
    // Only answers this server gave are sent back to the AI as its own
    const request = kind === 'summary' ? summaryRequest(paper) : questionRequest(paper, ownTurns(auth.user.id, id, turns), question as string, passage as string);
    const message = await askClaude(request, auth.user.id);
    spent = true;
    const reply = readReply(replyText(message));
    if (reply.kind !== 'answer') {
      if (kind === 'summary') throw new Error('The paper’s summary was not an answer.'); // never shown or saved
      console.log(reply.kind === 'support' ? 'AI: help message shown' : 'AI: off-topic question declined');
      if (reply.kind === 'support') await returnAnswer(auth.user.id, false); // asking for help doesn't use a question
      return NextResponse.json({ reply: reply.text, kind: reply.kind });
    }
    // Everyone shares a saved summary, so one made only because the copy didn't come through isn't kept
    if (kind === 'summary' && !paper.missedCopy) await saveSummary(id, { summary: reply.text, source: paper.source });
    const turn = { asked: questionWords(question as string, passage as string), answer: reply.text.slice(0, ANSWER_MAX) };
    return NextResponse.json({ reply: reply.text, source: paper.source, saved: false, sig: kind === 'ask' ? signTurn(auth.user.id, id, turn) : undefined });
  } catch (error) {
    await returnAnswer(auth.user.id, !spent); // nothing was answered, so it doesn't count against the student
    console.warn(`AI request failed: ${error instanceof Error ? error.message : ''}`);
    if (error instanceof NoPaperText) return fail(error.message, 404);
    if (outOfBudget(error)) return fail(BUDGET_MESSAGE, 503);
    return fail('The AI could not answer right now.', 502);
  }
}
