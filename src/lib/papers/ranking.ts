import type { Paper } from './mapper';

export const PAPERS_CONFIG = {
  version: 'pass-5e',
  interestWeight: 0.55,
  recencyWeight: 0.2,
  impactWeight: 0.15,
  accessWeight: 0.1,
  poolSize: 25,
  maxResults: 100,
};

export const PAPERS_VERSION = PAPERS_CONFIG.version;

export function rankPapers(papers: Paper[], tuned: boolean, currentYear = new Date().getFullYear()): Paper[] {
  return [...papers].sort((a, b) => {
    if (!tuned) return b.citedBy - a.citedBy;
    const score = (paper: Paper) => PAPERS_CONFIG.interestWeight * paper.interestMatch
      + PAPERS_CONFIG.recencyWeight * Math.max(0, 1 - ((currentYear - (paper.year ?? currentYear)) / 10))
      + PAPERS_CONFIG.impactWeight * Math.min(1, Math.log10(paper.citedBy + 1) / 5)
      + PAPERS_CONFIG.accessWeight * (Object.keys(paper.links).length > 0 ? 1 : 0);
    return score(b) - score(a);
  });
}
