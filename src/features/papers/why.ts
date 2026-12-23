// The one sentence under a shelf paper, built only from facts OpenAlex gave about it (nothing is written by AI).
import type { Paper } from '../../lib/papers/mapper';

const count = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'time' : 'times'}`;

export function whyFoundational(paper: Paper, area: string): string {
  return paper.citedBy > 0 ? `Researchers have cited this ${count(paper.citedBy)}, among the most for ${area}.` : `An early paper with ${area} in its title.`;
}

export function whyRecommended(paper: Paper, area: string): string {
  const about = paper.topic && paper.topic.toLowerCase() !== area.toLowerCase() ? paper.topic : area;
  return `A recent, free-to-read look at ${about}${paper.citedBy > 0 ? `, already cited ${count(paper.citedBy)}` : ''}.`;
}
