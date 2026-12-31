'use client';

// useAddress: looks up a researcher's public work address for a signed-in student. It is held only while open, never saved.
import { useEffect, useState } from 'react';
import type { FoundEmail } from '../../lib/researchers/email';

export function useAddress(researcherId: string, enabled: boolean) {
  const [lookup, setLookup] = useState<{ status: 'loading' } | { status: 'done'; found: FoundEmail | null }>({ status: 'loading' });
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    fetch(`/api/researchers/${researcherId}/email`, { signal: controller.signal, cache: 'no-store' })
      .then(async (r) => (r.ok ? ((await r.json()) as { found?: FoundEmail | null }).found ?? null : null))
      .then((found) => setLookup({ status: 'done', found }))
      .catch(() => { if (!controller.signal.aborted) setLookup({ status: 'done', found: null }); });
    return () => controller.abort();
  }, [researcherId, enabled]);
  return lookup;
}

// Says where a found address came from
export const foundNote = (found: FoundEmail) => `Public address from ${found.source === 'nsf' ? 'an NSF grant record' : 'their paper'}${found.year ? ` (${found.year})` : ''}. Check it on their university page.`;
