import { test, expect } from '@playwright/test';
import { extractPdfText } from '../src/lib/ai/paperText';
import { AI_MODEL, questionRequest, replyText, summaryRequest, type PaperText } from '../src/lib/ai/paperPrompt';

const paper: PaperText = { title: 'A paper', text: 'Stars form in clouds.', source: 'full' };

test('the paper is the same cached first block for a summary and every follow-up question', () => {
  const first = questionRequest(paper, [], 'Why clouds?', '');
  const later = questionRequest(paper, [{ asked: 'Why clouds?', answer: 'Gravity.' }], '', 'Stars form');
  const block = (params: typeof first) => (params.messages[0].content as unknown[])[0];
  expect(first.model).toBe(AI_MODEL);
  expect(block(first)).toMatchObject({ cache_control: { type: 'ephemeral' } });
  expect(block(later)).toEqual(block(first));
  expect(block(summaryRequest(paper))).toEqual(block(first));
  expect(later.system).toBe(first.system);
  expect(later.messages.map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
  expect(later.messages[2].content).toContain('Highlighted passage: "Stars form"');
});

test('a refusal or an empty reply is an error, never an answer', () => {
  const message = (stop_reason: string, text: string) => ({ stop_reason, content: [{ type: 'text', text }] }) as unknown as Parameters<typeof replyText>[0];
  expect(replyText(message('end_turn', ' Yes. '))).toBe('Yes.');
  expect(() => replyText(message('refusal', 'No.'))).toThrow();
  expect(() => replyText(message('end_turn', ''))).toThrow();
  expect(() => replyText(message('max_tokens', 'Half of an ans'))).toThrow();
});

test('the server reads the text of a PDF', async () => {
  const stream = 'BT /F1 12 Tf 72 720 Td (Galaxies rotate quickly) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => { const at = pdf.length; pdf += `${i + 1} 0 obj\n${body}\nendobj\n`; return at; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  expect(await extractPdfText(new TextEncoder().encode(pdf))).toBe('Galaxies rotate quickly');
});
