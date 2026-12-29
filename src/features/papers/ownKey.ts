// A student's own Anthropic key: the request goes straight from their browser to Anthropic.
// The key never reaches Scholarly, and nothing answered this way is shared with other students.
import { questionRequest, replyText, summaryRequest, type PaperText, type Turn } from '../../lib/ai/paperPrompt';
import { textOf } from '../../lib/ai/pdfText';
import { readReply } from '../../lib/ai/safety';
import type { Paper } from '../../lib/papers/mapper';

const texts = new Map<string, PaperText>();

// The paper's full text, from the same PDF the reader shows; the abstract when there isn't one.
async function textFor(paper: Paper): Promise<PaperText> {
  const known = texts.get(paper.id);
  if (known) return known;
  try {
    const response = await fetch(`/api/papers/${paper.id}/pdf`);
    if (response.ok) {
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
      const task = pdfjs.getDocument({ data: await response.arrayBuffer() });
      try {
        const text = await textOf(await task.promise);
        if (text) {
          const full: PaperText = { title: paper.title, text, source: 'full' };
          texts.set(paper.id, full);
          return full;
        }
      } finally { await task.destroy(); }
    }
  } catch { /* fall back to the abstract */ }
  if (!paper.abstract) throw new Error('This paper has no text the AI can read.');
  return { title: paper.title, text: paper.abstract, source: 'abstract' };
}

export async function askWithOwnKey(key: string, paper: Paper, asked: { kind: 'summary' } | { kind: 'ask'; history: Turn[]; question: string; passage: string }) {
  const text = await textFor(paper);
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  // "dangerouslyAllowBrowser" warns against putting a site's key in a page; this is the student's own key
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 1 });
  try {
    const params = asked.kind === 'summary' ? summaryRequest(text) : questionRequest(text, asked.history, asked.question, asked.passage);
    const reply = readReply(replyText(await client.messages.create(params)));
    return { reply: reply.text, kind: reply.kind, source: text.source };
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) throw new Error('Anthropic didn’t accept your key.');
    if (error instanceof Anthropic.RateLimitError) throw new Error('Your key is being rate limited. Try again in a minute.');
    throw new Error('Anthropic could not answer with your key right now.');
  }
}
