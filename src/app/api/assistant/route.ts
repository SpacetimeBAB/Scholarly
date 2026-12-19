import { NextResponse } from 'next/server';
import { getProvider, validateConversation } from '../../../lib/ai/provider';
import { isAllowedOrigin, requireApiAccess } from '../../../lib/api/guard';

// "Anything on your mind?" endpoint. Strictly rate limited; answers only when an AI provider is connected.
export async function POST(request: Request) {
  const auth = await requireApiAccess('assistant', 10, 5);
  if (auth.response) return auth.response;
  if (!isAllowedOrigin(request)) return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Malformed JSON.' }, { status: 400 });
  }
  const parsed = validateConversation(body);
  if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const provider = getProvider();
  if (!provider) {
    return NextResponse.json({ error: 'The AI assistant is not connected yet.', code: 'not_configured' }, { status: 503 });
  }
  try {
    const reply = await provider.ask(parsed.messages, {});
    return NextResponse.json({ reply });
  } catch {
    return NextResponse.json({ error: 'The AI assistant could not answer right now.' }, { status: 502 });
  }
}
