// Reads the founder's published paper (null until it is published with sharing on), at most every two minutes (server only).
import { unstable_cache } from 'next/cache';
import { fetchPaperByName } from '../profile/handleLookup';
import { cleanShared } from '../profile/shared';
import { FOUNDER_HANDLE } from '../../lib/seo/public-profile';

const readFounderPaper = unstable_cache(async () => {
  const { data, failed } = await fetchPaperByName(FOUNDER_HANDLE);
  if (failed) throw new Error('profile unavailable'); // a failure is not remembered
  return data ?? null;
}, ['about-founder-paper'], { revalidate: 120 });

export async function founderPaper() {
  try {
    const raw = await readFounderPaper();
    const paper = raw ? cleanShared(raw) : null;
    return paper && !('problem' in paper) ? paper : null;
  } catch {
    return null; // anything wrong: callers show the redacted paper, or keep the page hidden from search
  }
}
