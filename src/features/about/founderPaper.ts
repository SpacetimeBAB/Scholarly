// Reads the founder's published paper (null until it is published with sharing on), at most every two minutes (server only).
import { unstable_cache } from 'next/cache';
import { fetchPaperByName } from '../profile/handleLookup';
import { cleanShared } from '../profile/shared';
import { FOUNDER_HANDLE } from '../../lib/seo/public-profile';

// What is kept is the paper without its pictures: the About card never shows them, they would bloat the page,
// and a paper with large ones is over the data cache's 2 MB limit.
const readFounderPaper = unstable_cache(async () => {
  const { data, failed } = await fetchPaperByName(FOUNDER_HANDLE);
  if (failed) throw new Error('profile unavailable'); // a failure is not remembered
  const paper = data ? cleanShared(data) : null;
  return paper && !('problem' in paper) ? { profile: paper.profile, figures: [] } : null;
}, ['about-founder-paper'], { revalidate: 120 });

export async function founderPaper() {
  try {
    return await readFounderPaper();
  } catch {
    return null; // anything wrong: callers show the redacted paper, or keep the page hidden from search
  }
}
