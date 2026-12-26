// Builds the homepage "redacted paper": four columns of paragraphs made of grey bars. place.ts decides which bars become words.
import { seeded } from './random';

export type Token = { id: string; width: number };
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

export function buildPaper(): Column[] {
  const random = seeded(2026);
  const bars = (count: number, prefix: string): Token[] =>
    Array.from({ length: count }, (_, i) => ({ id: `${prefix}-${i}`, width: 18 + Math.floor(random() * 96) }));

  return Array.from({ length: COLUMNS }, (_, c) => {
    const blocks: Block[] = [];
    for (let b = 0; b < BLOCKS_PER_COLUMN; b++) {
      const id = `c${c}-b${b}`;
      const roll = random();
      const faint = c === COLUMNS - 1 && b < 2; // the top of column 4 fades out, like the mockup
      if (c === HERO_COLUMN && b === HERO_BLOCK) {
        blocks.push({ id, kind: 'hero', before: bars(5, `${id}-a`), afterTitle: bars(0, `${id}-b`), afterTagline: bars(2, `${id}-c`), lead: bars(8, `${id}-e`), afterButton: bars(24, `${id}-d`) });
      } else if (b >= 2 && roll < 0.11 && blocks[blocks.length - 1].kind !== 'equation') {
        blocks.push({ id, kind: 'equation', variant: Math.floor(random() * 3) });
      } else if (roll < 0.3) {
        blocks.push({ id, kind: 'heading', tokens: bars(2 + Math.floor(random() * 3), id), faint });
      } else {
        blocks.push({ id, kind: 'paragraph', tokens: bars(16 + Math.floor(random() * 40), id), faint });
      }
    }
    return { id: `col-${c}`, blocks };
  });
}
