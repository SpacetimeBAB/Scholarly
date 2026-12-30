// Reads the founder's published paper (null until it is published with sharing on), at most every two minutes (server only).
import { fetchPaperByName } from '../profile/handleLookup';
import { cleanShared, type SharedPaper } from '../profile/shared';
import { FOUNDER_HANDLE } from '../../lib/seo/public-profile';

const KEEP_MS = 120_000;
// What is kept is the paper without its pictures: the About card never shows them and they would bloat the page.
let kept: { at: number; paper: SharedPaper | null } | null = null;

// A plain memory cache on purpose: Next's data cache answers with the old copy first and refreshes afterwards,
// which would show the paper once more after sharing was turned off, however long ago that was.
export async function founderPaper() {
  if (kept && Date.now() - kept.at < KEEP_MS) return kept.paper;
  try {
    const { data, failed } = await fetchPaperByName(FOUNDER_HANDLE);
    if (failed) return null; // a failure is not remembered; callers show the redacted paper, or leave the page unlisted
    const paper = data ? cleanShared(data) : null;
    kept = { at: Date.now(), paper: paper && !('problem' in paper) ? { profile: paper.profile, figures: [] } : null };
    return kept.paper;
  } catch {
    return null;
  }
}
