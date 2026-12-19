// AI provider seam. No provider is connected yet (owner will pick one later): getProvider() returns null,
// and the API/UI say so honestly instead of faking answers.
export type ChatMessage = { role: 'user' | 'assistant'; content: string };

export interface AiProvider {
  id: string;
  /** Returns the assistant reply for a conversation. Implementations must throw on failure (never return fake text). */
  ask(messages: ChatMessage[], options: { apiKey?: string }): Promise<string>;
}

export const MAX_MESSAGE_CHARS = 2000;
export const MAX_HISTORY = 10;

export function getProvider(): AiProvider | null {
  return null;
}

// Validates the request body from the browser; returns an error string or the clean message list.
export function validateConversation(body: unknown): { error: string } | { messages: ChatMessage[] } {
  const raw = (body as { messages?: unknown } | null)?.messages;
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_HISTORY) return { error: 'Send between 1 and 10 messages.' };
  const messages: ChatMessage[] = [];
  for (const item of raw) {
    const entry = item as { role?: unknown; content?: unknown };
    if ((entry.role !== 'user' && entry.role !== 'assistant') || typeof entry.content !== 'string') return { error: 'Messages are invalid.' };
    if (entry.content.trim().length === 0 || entry.content.length > MAX_MESSAGE_CHARS) return { error: `Messages must be 1 to ${MAX_MESSAGE_CHARS} characters.` };
    messages.push({ role: entry.role, content: entry.content });
  }
  if (messages[messages.length - 1].role !== 'user') return { error: 'The last message must be from you.' };
  return { messages };
}
