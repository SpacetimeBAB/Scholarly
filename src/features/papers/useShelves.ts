'use client';

// useShelves: fetches the foundational and recommended papers for a research area.
import { useEffect, useState } from 'react';
import type { Paper } from '../../lib/papers/mapper';
import type { Interest } from '../../storage/preferences';

export type Shelves = { foundational: Paper[]; recommended: Paper[] };
type State = { key: string; data: Shelves | null; error: string | null };

export function useShelves(interest: Interest | null) {
  const [state, setState] = useState<State | null>(null);
  const [attempt, setAttempt] = useState(0);
  const label = interest?.label ?? '';
  const key = `${label}#${attempt}`;
  const current = state?.key === key ? state : null; // a result only counts for the area it was fetched for

  useEffect(() => {
    if (!label) return;
    const controller = new AbortController();
    (async () => {
      const response = await fetch(`/api/papers/shelves?interest=${encodeURIComponent(label)}`, { signal: controller.signal });
      const data = await response.json().catch(() => ({})) as Partial<Shelves> & { error?: string };
      if (!response.ok || !data.foundational || !data.recommended) throw new Error(data.error ?? 'Could not load papers.');
      setState({ key, data: { foundational: data.foundational, recommended: data.recommended }, error: null });
    })().catch((e: unknown) => {
      if (controller.signal.aborted) return;
      setState({ key, data: null, error: e instanceof Error ? e.message : 'Could not load papers.' });
    });
    return () => controller.abort();
  }, [label, key]);

  return { data: current?.data ?? null, error: current?.error ?? null, retry: () => setAttempt((n) => n + 1) };
}
