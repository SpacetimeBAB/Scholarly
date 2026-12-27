// Downloads one PDF from a trusted repository, for the reader and for the AI.
import { isReaderHost } from './reader';

// Fetches one PDF, following redirects only while they stay on allowed hosts. Null when it isn't a PDF.
export async function fetchPdf(url: string, signal: AbortSignal): Promise<Response | null> {
  // redirect: 'manual' so a redirect cannot send us to a host outside the allowlist.
  // Says who is asking: some repositories refuse unnamed programs.
  const get = (target: string) => fetch(target, { redirect: 'manual', signal, headers: { Accept: 'application/pdf', 'User-Agent': 'Scholarly paper reader' } });
  let current = url; // a relative redirect is relative to the hop that sent it
  let upstream = await get(current);
  for (let hops = 0; upstream.status >= 300 && upstream.status < 400 && hops < 3; hops += 1) {
    const location = upstream.headers.get('location');
    const next = location ? new URL(location, current).toString() : '';
    if (!isReaderHost(next)) {
      // Notes where a repository tried to send us, so a missing host can be spotted in the logs
      console.warn(`PDF refused: ${new URL(current).hostname} redirected to ${next ? new URL(next).hostname : 'nowhere'}`);
      await upstream.body?.cancel();
      return null;
    }
    current = next;
    upstream = await get(next);
  }
  if (upstream.ok && upstream.body && (upstream.headers.get('content-type') ?? '').includes('application/pdf')) return upstream;
  // Records why a repository's copy couldn't be used (its answer only, nothing about the reader)
  console.warn(`PDF refused: ${new URL(current).hostname} answered ${upstream.status} ${upstream.headers.get('content-type') ?? 'no content type'}, server ${upstream.headers.get('server') ?? 'unnamed'}, challenge ${upstream.headers.get('cf-mitigated') ?? 'none'}`);
  await upstream.body?.cancel();
  return null;
}

// Cuts the stream off if the host sends more than the cap (it may not declare a length up front)
export function limitBytes(max: number) {
  let total = 0;
  return new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      total += chunk.byteLength;
      if (total > max) controller.error(new Error('PDF is larger than the reader limit.'));
      else controller.enqueue(chunk);
    },
  });
}
