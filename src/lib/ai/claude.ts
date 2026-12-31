// Scholarly's own connection to Claude. It is off until ANTHROPIC_API_KEY is set where the site is hosted.
import Anthropic from '@anthropic-ai/sdk';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Turn } from './paperPrompt';

export const aiEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY);

// A scramble only this server can make, from the key it already holds
const scramble = (...parts: string[]) => createHmac('sha256', process.env.ANTHROPIC_API_KEY ?? '').update(JSON.stringify(parts)).digest('hex');

// Sends one request, with a scrambled account code so Anthropic can tell abusers apart without knowing who they are
export async function askClaude(params: Anthropic.MessageCreateParamsNonStreaming, userId: string): Promise<Anthropic.Message> {
  const message = await new Anthropic({ timeout: 30_000, maxRetries: 1 }).messages.create({ ...params, metadata: { user_id: scramble('account', userId) } });
  // Token counts only, to check that caching is saving what it should
  const { input_tokens, output_tokens, cache_read_input_tokens, cache_creation_input_tokens } = message.usage;
  console.log(`AI tokens: ${input_tokens} new, ${cache_creation_input_tokens ?? 0} cached now, ${cache_read_input_tokens ?? 0} reread, ${output_tokens} out`);
  return message;
}

// Earlier answers come back from the browser with follow-ups, so each is signed: a student can't invent what the AI "said".
export const signTurn = (userId: string, paperId: string, turn: Turn) => scramble('turn', userId, paperId, turn.asked, turn.answer);

export function ownTurns(userId: string, paperId: string, turns: Turn[]): Turn[] {
  return turns.filter((turn) => {
    const expected = Buffer.from(signTurn(userId, paperId, turn));
    const given = Buffer.from(typeof turn.sig === 'string' ? turn.sig : '');
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

// Whether a failed request means the money for the month is gone
export function outOfBudget(error: unknown): boolean {
  if (!(error instanceof Anthropic.APIError)) return false;
  if (error.status === 402) return true; // billing problem, such as no credits left
  if (error.status === 400) return /API usage limits|credit balance/i.test(error.message); // the monthly limit set in the Console
  return error.status === 429 && /enforced_spend_limit_reached|API usage limits/i.test(error.message);
}
