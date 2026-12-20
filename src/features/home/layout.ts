// Builds the homepage "redacted paper": four columns of paragraphs made of grey bars. A share of the bars (set by progress) become real field words.
import { seeded } from './random';
import { vocabularyFor } from './vocabulary';

export type Token = { id: string; kind: 'bar' | 'word'; width: number; text: string };
export type Block =
  | { id: string; kind: 'paragraph'; tokens: Token[]; faint: boolean }
  | { id: string; kind: 'heading'; tokens: Token[]; faint: boolean }
  | { id: string; kind: 'equation'; variant: number }
  | { id: string; kind: 'hero'; before: Token[]; afterTitle: Token[]; afterTagline: Token[]; afterButton: Token[] };
export type Column = { id: string; blocks: Block[] };

export const COLUMNS = 4;
export const HERO_COLUMN = 2; // Column 3 (zero-based) holds the paragraph with the headline
const BLOCKS_PER_COLUMN = 14;

export function buildPaper(field: string | null, fraction: number): Column[] {
  const random = seeded(2026);
  const vocab = vocabularyFor(field);

  // First pass: lay out every bar, remembering a flat index per bar so we can pick which ones decipher.
  let flat = 0;
  const bars = (count: number, prefix: string): Token[] =>
    Array.from({ length: count }, (_, i) => {
      flat++;
      return { id: `${prefix}-${i}`, kind: 'bar' as const, width: 18 + Math.floor(random() * 96), text: '' };
    });

  const columns: Column[] = Array.from({ length: COLUMNS }, (_, c) => {
    const blocks: Block[] = [];
    for (let b = 0; b < BLOCKS_PER_COLUMN; b++) {
      const id = `c${c}-b${b}`;
      const roll = random();
      const faint = c === COLUMNS - 1 && b < 2; // the top of column 4 fades out, like the mockup
      if (c === HERO_COLUMN && b === 0) {
        blocks.push({ id, kind: 'heading', tokens: bars(3, id), faint });
      } else if (c === HERO_COLUMN && b === 1) {
        blocks.push({ id, kind: 'paragraph', tokens: bars(26, id), faint });
      } else if (c === HERO_COLUMN && b === 2) {
        // Kept short and near the top so the headline sits where the eye lands, also on phones
        blocks.push({ id, kind: 'hero', before: bars(5, `${id}-a`), afterTitle: bars(3, `${id}-b`), afterTagline: bars(2, `${id}-c`), afterButton: bars(24, `${id}-d`) });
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

  // Second pass: pick bars to decipher with a seeded Fisher-Yates shuffle (identical on server and browser).
  const order = Array.from({ length: flat }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const revealCount = Math.floor(fraction * Math.min(vocab.length * 4, flat));
  const revealed = new Set(order.slice(0, revealCount));
  let index = 0;
  let vocabIndex = 0;
  const decide = (tokens: Token[]) => tokens.forEach((token, i) => {
    if (revealed.has(index++)) {
      tokens[i] = { ...token, kind: 'word', text: vocab[vocabIndex++ % vocab.length] };
    }
  });
  for (const column of columns) {
    for (const block of column.blocks) {
      if (block.kind === 'paragraph' || block.kind === 'heading') decide(block.tokens);
      else if (block.kind === 'hero') { decide(block.before); decide(block.afterTitle); decide(block.afterTagline); decide(block.afterButton); }
    }
  }
  return columns;
}
