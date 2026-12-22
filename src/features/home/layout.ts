// Builds the homepage "redacted paper": four columns of paragraphs made of grey bars. A share of the bars (set by progress) become real field words.
import { seeded } from './random';
import { vocabularyFor } from './vocabulary';

/** `rank` is a word's place in the order words unlock (0 is the first). */
export type Token = { id: string; kind: 'bar' | 'word'; width: number; text: string; rank?: number };
export type Block =
  | { id: string; kind: 'paragraph'; tokens: Token[]; faint: boolean }
  | { id: string; kind: 'heading'; tokens: Token[]; faint: boolean }
  | { id: string; kind: 'equation'; variant: number }
  | { id: string; kind: 'hero'; before: Token[]; afterTitle: Token[]; afterTagline: Token[]; lead: Token[]; afterButton: Token[] };
export type Column = { id: string; blocks: Block[] };

export const COLUMNS = 4;
export const HERO_COLUMN = 2; // Column 3 (zero-based) holds the paragraph with the headline
const BLOCKS_PER_COLUMN = 16;
export const HERO_BLOCK = 8; // blocks above the headline paragraph; Hero positions them by screen height, not by count

export function buildPaper(field: string | null, fraction: number): Column[] {
  const random = seeded(2026);
  const vocab = vocabularyFor(field);

  // First pass: lay out every bar, remembering a flat index per bar so we can pick which ones decipher.
  let flat = 0;
  let lead: number[] = []; // the bars just under the tagline: the first word goes here
  const near: number[] = []; // bars beside the headline in its own column: on screen at every size
  const beside: number[] = []; // bars near the top of the other columns
  const bars = (count: number, prefix: string): Token[] =>
    Array.from({ length: count }, (_, i) => {
      flat++;
      return { id: `${prefix}-${i}`, kind: 'bar' as const, width: 18 + Math.floor(random() * 96), text: '' };
    });

  const columns: Column[] = Array.from({ length: COLUMNS }, (_, c) => {
    const blocks: Block[] = [];
    for (let b = 0; b < BLOCKS_PER_COLUMN; b++) {
      const id = `c${c}-b${b}`;
      const before = flat;
      const roll = random();
      const faint = c === COLUMNS - 1 && b < 2; // the top of column 4 fades out, like the mockup
      if (c === HERO_COLUMN && b === HERO_BLOCK) {
        lead = Array.from({ length: 8 }, (_, i) => flat + 7 + i); // after the 5 bars before the title and 2 after the tagline
        blocks.push({ id, kind: 'hero', before: bars(5, `${id}-a`), afterTitle: bars(0, `${id}-b`), afterTagline: bars(2, `${id}-c`), lead: bars(8, `${id}-e`), afterButton: bars(24, `${id}-d`) });
      } else if (b >= 2 && roll < 0.11 && blocks[blocks.length - 1].kind !== 'equation') {
        blocks.push({ id, kind: 'equation', variant: Math.floor(random() * 3) });
      } else if (roll < 0.3) {
        blocks.push({ id, kind: 'heading', tokens: bars(2 + Math.floor(random() * 3), id), faint });
      } else {
        blocks.push({ id, kind: 'paragraph', tokens: bars(16 + Math.floor(random() * 40), id), faint });
      }
      // Notes which of this block's bars are on screen: around the headline, or near the top of another column
      if (c === HERO_COLUMN ? Math.abs(b - HERO_BLOCK) <= 2 : b <= 3 && !faint) {
        const added = flat - before;
        for (let i = 0; i < added; i++) (c === HERO_COLUMN ? near : beside).push(before + i);
      }
    }
    return { id: `col-${c}`, blocks };
  });

  // Second pass: pick the order bars decipher in, with a seeded Fisher-Yates shuffle (identical on server and browser).
  const shuffled = (list: number[]) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };
  shuffled(beside);
  const closest = shuffled(lead);
  const around = closest.concat(shuffled(near.filter((bar) => !closest.includes(bar))));
  // Words take turns between the headline's column and the others, so new ones are on screen; hidden-away bars come last.
  const first = around.flatMap((bar, i) => (i < beside.length ? [bar, beside[i]] : [bar])).concat(beside.slice(around.length));
  const chosen = new Set(first);
  const order = first.concat(shuffled(Array.from({ length: flat }, (_, i) => i).filter((i) => !chosen.has(i))));
  const revealCount = Math.floor(fraction * Math.min(vocab.length * 4, flat));
  const ranks = new Map(order.slice(0, revealCount).map((bar, rank) => [bar, rank]));
  let index = 0;
  let vocabIndex = 0;
  const decide = (tokens: Token[]) => tokens.forEach((token, i) => {
    const rank = ranks.get(index++);
    if (rank !== undefined) {
      tokens[i] = { ...token, kind: 'word', text: vocab[vocabIndex++ % vocab.length], rank };
    }
  });
  for (const column of columns) {
    for (const block of column.blocks) {
      if (block.kind === 'paragraph' || block.kind === 'heading') decide(block.tokens);
      else if (block.kind === 'hero') { decide(block.before); decide(block.afterTitle); decide(block.afterTagline); decide(block.lead); decide(block.afterButton); }
    }
  }
  return columns;
}
