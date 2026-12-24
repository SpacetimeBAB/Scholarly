import { NextResponse } from 'next/server';
import { fetchOpenAlex } from '../../../../../lib/openalex/client';
import { normalizeWorkId, type Work } from '../../../../../lib/papers/mapper';
import { isReaderHost, readablePdfs, READER_MAX_BYTES } from '../../../../../lib/papers/reader';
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
  let candidates: string[];
  try {
    const response = await fetchOpenAlex('work-detail', `works/${id}`, { select: 'id,locations,open_access,doi' }, { next: { revalidate: 86400 } });
    candidates = readablePdfs(await response.json() as Work).slice(0, 4);
  } catch {
    return NextResponse.json({ error: 'Paper details are temporarily unavailable.' }, { status: 502 });
  }
  if (!candidates.length) return NextResponse.json({ error: 'No open-access PDF is available for this paper.' }, { status: 404 });

  // Tries each copy in turn (a repository may answer with a web page instead of the file)
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    let failure = { error: 'The site holding this copy wouldn’t send it to Scholarly. You can still open it there.', status: 502 };
    for (const url of candidates) {
      try {
        const upstream = await fetchPdf(url, controller.signal);
        if (!upstream) continue;
        if (Number(upstream.headers.get('content-length') ?? 0) > READER_MAX_BYTES) {
          await upstream.body!.cancel();
          failure = { error: 'This PDF is too large to show here.', status: 413 };
          continue;
        }
        return new Response(upstream.body!.pipeThrough(limitBytes(READER_MAX_BYTES)), {
          headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' },
        });
      } catch (error) {
        console.warn(`PDF fetch failed: ${new URL(url).hostname} ${error instanceof Error ? String(error.cause ?? error.message) : ''}`);
        if (controller.signal.aborted) return NextResponse.json({ error: 'The PDF host did not respond in time.' }, { status: 504 });
      }
    }
    return NextResponse.json({ error: failure.error }, { status: failure.status });
  } finally {
    clearTimeout(timeout);
  }
}

// Fetches one PDF, following redirects only while they stay on allowed hosts. Null when it isn't a PDF.
async function fetchPdf(url: string, signal: AbortSignal): Promise<Response | null> {
  // redirect: 'manual' so a redirect cannot send us to a host outside the allowlist.
  // Says who is asking: some repositories refuse unnamed programs.
  const get = (target: string) => fetch(target, { redirect: 'manual', signal, headers: { Accept: 'application/pdf', 'User-Agent': 'Scholarly paper reader' } });
  let current = url; // a relative redirect is relative to the hop that sent it
  let upstream = await get(current);
  for (let hops = 0; upstream.status >= 300 && upstream.status < 400 && hops < 3; hops += 1) {
    const location = upstream.headers.get('location');
    const next = location ? new URL(location, current).toString() : '';
    if (!isReaderHost(next)) return null;
    current = next;
    upstream = await get(next);
  }
  if (upstream.ok && upstream.body && (upstream.headers.get('content-type') ?? '').includes('application/pdf')) return upstream;
  // Records why a repository's copy couldn't be used (its answer only, nothing about the reader)
  console.warn(`PDF refused: ${new URL(current).hostname} answered ${upstream.status} ${upstream.headers.get('content-type') ?? 'no content type'}, server ${upstream.headers.get('server') ?? 'unnamed'}, challenge ${upstream.headers.get('cf-mitigated') ?? 'none'}`);
  if (upstream.status === 200 && (upstream.headers.get('content-type') ?? '').includes('html')) console.warn(`PDF page title: ${(await upstream.text()).match(/<title>([^<]{0,120})/i)?.[1] ?? 'none'}`);
  else await upstream.body?.cancel();
  return null;
}
