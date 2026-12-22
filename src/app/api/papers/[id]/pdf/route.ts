import { NextResponse } from 'next/server';
import { fetchOpenAlex } from '../../../../../lib/openalex/client';
import { normalizeWorkId, type Work } from '../../../../../lib/papers/mapper';
import { isReaderHost, pickReadablePdf, READER_MAX_BYTES } from '../../../../../lib/papers/reader';
import { requireApiAccess } from '../../../../../lib/api/guard';

export const maxDuration = 30;

// Cuts the stream off if the host sends more than the cap (it may not declare a length up front)
function limitBytes(max: number) {
  let total = 0;
  return new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      total += chunk.byteLength;
      if (total > max) controller.error(new Error('PDF is larger than the reader limit.'));
      else controller.enqueue(chunk);
    },
  });
}

// Streams an open-access PDF through Scholarly so it can be read in the site's own reader.
// The caller only sends a paper id; the server decides the PDF URL (allowed hosts only), so this cannot be used to fetch arbitrary URLs.
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAccess('paper-pdf', 12, 6);
  if (auth.response) return auth.response;
  const id = normalizeWorkId((await context.params).id);
  if (!id) return NextResponse.json({ error: 'Paper id is invalid.' }, { status: 400 });
  let pdfUrl: string | null;
  try {
    const response = await fetchOpenAlex('work-detail', `works/${id}`, { select: 'id,locations,open_access,doi' }, { next: { revalidate: 86400 } });
    pdfUrl = pickReadablePdf(await response.json() as Work);
  } catch {
    return NextResponse.json({ error: 'Paper details are temporarily unavailable.' }, { status: 502 });
  }
  if (!pdfUrl) return NextResponse.json({ error: 'No open-access PDF is available for this paper.' }, { status: 404 });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    // redirect: 'manual' so a redirect cannot send us to a host outside the allowlist.
    let upstream = await fetch(pdfUrl, { redirect: 'manual', signal: controller.signal, headers: { Accept: 'application/pdf' } });
    let current = pdfUrl; // a relative redirect is relative to the hop that sent it
    for (let hops = 0; upstream.status >= 300 && upstream.status < 400 && hops < 3; hops += 1) {
      const location = upstream.headers.get('location');
      const next = location ? new URL(location, current).toString() : '';
      if (!isReaderHost(next)) return NextResponse.json({ error: 'The PDF is hosted somewhere Scholarly cannot show.' }, { status: 502 });
      current = next;
      upstream = await fetch(next, { redirect: 'manual', signal: controller.signal, headers: { Accept: 'application/pdf' } });
    }
    const type = upstream.headers.get('content-type') ?? '';
    if (!upstream.ok || !type.includes('application/pdf') || !upstream.body) {
      return NextResponse.json({ error: 'The PDF could not be loaded from its host.' }, { status: 502 });
    }
    const length = Number(upstream.headers.get('content-length') ?? 0);
    if (length > READER_MAX_BYTES) return NextResponse.json({ error: 'This PDF is too large to show here.' }, { status: 413 });
    return new Response(upstream.body.pipeThrough(limitBytes(READER_MAX_BYTES)), {
      headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch {
    return NextResponse.json({ error: 'The PDF host did not respond in time.' }, { status: 504 });
  } finally {
    clearTimeout(timeout);
  }
}
