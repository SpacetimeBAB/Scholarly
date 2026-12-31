// A swapped arXiv link (bescholarly.org/abs/… or /pdf/…): opens the paper in the reader, no account needed.
import type { Metadata } from 'next';
import Link from 'next/link';
import { cache } from 'react';
import { aiEnabled } from '../../lib/ai/claude';
import { requireApiAccess } from '../../lib/api/guard';
import { parseArxivId } from '../../lib/papers/arxiv';
import { findArxivPaper } from '../../lib/papers/findArxiv';
import { SITE_NAME } from '../../lib/seo/site';
import ErrorPaper from '../../ui/errors/ErrorPaper';
import PillNav from '../../ui/PillNav';
import ClaimDrafts from '../researchers/ClaimDrafts';
import Reader from './Reader';

// Looks the paper up once per visit; the preview details and the page share the answer.
const lookUp = cache(async (path: string) => {
  const arxiv = parseArxivId(path.split('/'));
  if (!arxiv) return { state: 'invalid' as const };
  // Same kind of per-visitor limit as the research endpoints, since each lookup asks OpenAlex
  const limit = await requireApiAccess('arxiv-link', 40, 20);
  if (limit.response) return { state: 'unavailable' as const, arxiv };
  try {
    const paper = await findArxivPaper(arxiv.id);
    return paper ? { state: 'found' as const, arxiv, paper } : { state: 'missing' as const, arxiv };
  } catch {
    return { state: 'unavailable' as const, arxiv };
  }
});

// Cuts the summary for a link preview, ending on a whole word.
const summary = (text: string) => (text.length <= 200 ? text : `${text.slice(0, 200).replace(/\s+\S*$/, '')}…`);

// Title and description shown when a swapped link is shared.
export async function arxivMetadata(kind: 'abs' | 'pdf', segments: string[]): Promise<Metadata> {
  const found = await lookUp(segments.join('/'));
  const robots = { index: false, follow: false }; // the paper is arXiv's; search engines should keep pointing there
  if (found.state !== 'found') return { title: 'arXiv paper', robots };
  const { paper, arxiv } = found;
  const title = paper.title;
  const description = summary(paper.abstract || `A paper by ${paper.authors}, to read on ${SITE_NAME}.`);
  const images = [{ url: '/images/og.png', width: 1200, height: 630, alt: 'Scholarly: where students become scholars' }];
  return {
    title,
    description,
    robots,
    openGraph: { type: 'article', siteName: SITE_NAME, title, description, url: `/${kind}/${arxiv.versioned}`, images },
    twitter: { card: 'summary_large_image', title, description, images: ['/images/og.png'] },
  };
}

// The reader, or a calm notice with ways onward when there is nothing to open.
export default async function ArxivLink({ segments }: { segments: string[] }) {
  const found = await lookUp(segments.join('/'));
  if (found.state === 'found') {
    return <><PillNav variant="app" /><Reader key={found.paper.id} id={found.paper.id} title={found.paper.title} aiReady={aiEnabled()} /><ClaimDrafts /></>;
  }
  const onArxiv = found.state === 'invalid' ? 'https://arxiv.org' : `https://arxiv.org/abs/${found.arxiv.versioned}`;
  const notice = {
    invalid: { code: 'Unreadable link', title: 'That doesn’t look like an arXiv ID.', body: 'An arXiv link ends in something like 2501.12345 or hep-th/9901001. Check the address for a typo.' },
    missing: { code: 'Not found yet', title: 'We couldn’t find this paper.', body: 'The ID may have a typo, or the paper is so new that our research index hasn’t listed it yet. arXiv will have it.' },
    unavailable: { code: 'Try again shortly', title: 'We couldn’t look this paper up just now.', body: 'Our research index didn’t answer. Reload in a minute, or read it on arXiv.' },
  }[found.state];
  return (
    <ErrorPaper
      kicker="arXiv link"
      code={notice.code}
      title={notice.title}
      actions={<><a className="err-primary" href={onArxiv} target="_blank" rel="noopener noreferrer">{found.state === 'invalid' ? 'Go to arXiv ↗' : 'Open on arXiv ↗'}</a><Link className="err-ghost" href="/papers">Search Papers</Link></>}
    >
      <p>{notice.body}</p>
    </ErrorPaper>
  );
}
