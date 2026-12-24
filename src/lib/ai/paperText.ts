// Gets a paper's text on the server: the full text from a trusted copy when there is one, else the abstract.
import { fetchOpenAlex } from '../openalex/client';
import { fetchPdf, limitBytes } from '../papers/fetchPdf';
import { mapWork, type Work } from '../papers/mapper';
import { readablePdfs, READER_MAX_BYTES } from '../papers/reader';
import type { PaperText } from './paperPrompt';
import { textOf } from './pdfText';

// The last few papers asked about, so a follow-up question doesn't download the PDF again.
const recent = new Map<string, PaperText>();
const KEEP = 5;

export class NoPaperText extends Error {
  constructor() { super('This paper has no text Scholarly can read.'); }
}

export async function extractPdfText(data: Uint8Array): Promise<string> {
  // Reading text needs no drawing; this stand-in lets pdf.js load on a server without a canvas
  (globalThis as { DOMMatrix?: unknown }).DOMMatrix ??= class {};
  const worker = await import('pdfjs-dist/legacy/build/pdf.worker.mjs' as string);
  (globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = worker;
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = pdfjs.getDocument({ data, useSystemFonts: false, disableFontFace: true });
  try {
    return await textOf(await task.promise);
  } finally {
    await task.destroy();
  }
}

export async function paperText(id: string): Promise<PaperText> {
  const known = recent.get(id);
  if (known) return known;
  const response = await fetchOpenAlex('work-detail', `works/${id}`, { select: 'id,display_name,publication_year,locations,open_access,doi,primary_topic,cited_by_count,authorships,abstract_inverted_index' }, { next: { revalidate: 86400 } });
  const work = await response.json() as Work;
  const paper = mapWork(work, 0, 6000);
  let text = '';
  const signal = AbortSignal.timeout(20_000);
  for (const url of readablePdfs(work).slice(0, 4)) {
    try {
      const pdf = await fetchPdf(url, signal);
      if (!pdf) continue;
      if (Number(pdf.headers.get('content-length') ?? 0) > READER_MAX_BYTES) { await pdf.body?.cancel(); continue; }
      // Stops downloading at the cap, even when the host never said how large the file is
      const data = new Uint8Array(await new Response(pdf.body!.pipeThrough(limitBytes(READER_MAX_BYTES))).arrayBuffer());
      text = await extractPdfText(data);
      if (text) break;
    } catch (error) {
      console.warn(`Could not read a PDF for the AI: ${error instanceof Error ? error.message : ''}`);
    }
  }
  if (!text && !paper.abstract) throw new NoPaperText();
  // missedCopy: there is a copy to read but it didn't come through this time
  const result: PaperText = text ? { title: paper.title, text, source: 'full' } : { title: paper.title, text: paper.abstract, source: 'abstract', missedCopy: readablePdfs(work).length > 0 };
  if (result.source === 'full') { // an abstract may only mean the repository was busy, so try again next time
    recent.set(id, result);
    if (recent.size > KEEP) recent.delete(recent.keys().next().value!);
  }
  return result;
}
