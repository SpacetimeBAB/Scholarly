// Builds the homepage "paper": lines of tokens. Unread tokens are scribbles; a share of them (set by progress) are real field words.
import { seeded } from './scribble';
import { vocabularyFor } from './vocabulary';

export type Token = { id: string; kind: 'scribble' | 'word'; text: string; width: number; seed: number };
export type Line = { id: string; tokens: Token[] };

const LINES = 34; // enough lines to fill a tall screen; the page clips the overflow
const TOKENS_PER_LINE = 18;
// The title, tagline and join link are laid over the paper by Hero, not generated here.

export function buildPaper(field: string | null, fraction: number): Line[] {
  const random = seeded(2026);
  const vocab = vocabularyFor(field);
  const total = LINES * TOKENS_PER_LINE;
  // Fisher-Yates shuffle: identical on server and browser (a random sort comparator is engine-dependent and broke hydration)
  const order = Array.from({ length: total }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const revealCount = Math.floor(fraction * Math.min(vocab.length * 3, total));
  const revealed = new Set(order.slice(0, revealCount));
  let vocabIndex = 0;
  return Array.from({ length: LINES }, (_, line) => ({
    id: `line-${line}`,
    tokens: Array.from({ length: TOKENS_PER_LINE }, (_, col): Token => {
      const index = line * TOKENS_PER_LINE + col;
      const seed = 1000 + index * 17;
      if (revealed.has(index)) {
        const text = vocab[vocabIndex % vocab.length];
        vocabIndex += 1;
        return { id: `t-${index}`, kind: 'word', text, width: 0, seed };
      }
      return { id: `t-${index}`, kind: 'scribble', text: '', width: 28 + Math.floor(seeded(seed)() * 90), seed };
    }),
  }));
}
