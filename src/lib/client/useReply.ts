// Fetches one answer from our API for a screen, with loading, error and "Try again".
import { useEffect, useState } from 'react';
import { callApi, errorText } from './api';
import { keeper, recall } from './memory';

type State<T> = { key: string; data: T | null; error: string | null };
type Options<T> = {
  fallback: string; // shown when the server gives no reason
  read: (reply: never) => T | undefined; // picks the answer out of the reply; must not be made anew each render
  remember?: boolean; // keep it for when the student comes back
};

// `request` is the address, plus a new line and a JSON body when it is a POST. Null fetches nothing.
export function useReply<T>(request: string | null, { fallback, read, remember = false }: Options<T>) {
  const [state, setState] = useState<State<T> | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = `${request}#${attempt}`;
  const known = remember && request ? recall<T>(request) : undefined;
  // A result only counts for what it was fetched for.
  const current: State<T> | null = state?.key === key ? state : known !== undefined ? { key, data: known, error: null } : null;

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    const [url, body] = request.split('\n');
    (async () => {
      const hit = remember ? recall<T>(request) : undefined;
      if (hit !== undefined) { setState({ key, data: hit, error: null }); return; }
      const keep = remember ? keeper() : null;
      const data = read(await callApi<never>(url, fallback, { body, signal: controller.signal }));
      if (data === undefined) throw new Error(fallback);
      keep?.(request, data);
      setState({ key, data, error: null });
    })().catch((e: unknown) => {
      if (!controller.signal.aborted) setState({ key, data: null, error: errorText(e, fallback) });
    });
    return () => controller.abort();
  }, [request, key, fallback, read, remember]);

  return { data: current?.data ?? null, error: current?.error ?? null, retry: () => setAttempt((n) => n + 1) };
}
