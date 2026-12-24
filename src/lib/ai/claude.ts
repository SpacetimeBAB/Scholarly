// Scholarly's own connection to Claude. It is off until ANTHROPIC_API_KEY is set where the site is hosted.
import Anthropic from '@anthropic-ai/sdk';
import { replyText } from './paperPrompt';

export const aiEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY);

export async function askClaude(params: Anthropic.MessageCreateParamsNonStreaming): Promise<string> {
  const message = await new Anthropic({ timeout: 45_000, maxRetries: 1 }).messages.create(params);
  // Token counts only, to check that caching is saving what it should
  const { input_tokens, output_tokens, cache_read_input_tokens, cache_creation_input_tokens } = message.usage;
  console.log(`AI tokens: ${input_tokens} new, ${cache_creation_input_tokens ?? 0} cached now, ${cache_read_input_tokens ?? 0} reread, ${output_tokens} out`);
  return replyText(message);
}
