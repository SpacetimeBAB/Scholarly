// Calls our own API from the browser and reads the reply.
import { localReset } from '../resetTime';

// GET, or a JSON POST when there is a body. A failed reply throws the server's words, or `fallback`.
export async function callApi<T>(url: string, fallback: string, { body, signal }: { body?: string | object; signal?: AbortSignal } = {}): Promise<T> {
  const response = await fetch(url, body === undefined ? { signal }
    : { method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  // A timeout or crash answers with a web page, not JSON.
  const data = await response.json().catch(() => null) as (T & { error?: string }) | null;
  if (!response.ok || !data) throw new Error(localReset(data?.error ?? fallback));
  return data;
}

export const errorText = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);
