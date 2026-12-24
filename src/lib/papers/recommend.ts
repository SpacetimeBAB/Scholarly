// Recommendations: mixes papers found from the student's own reading, profile and area, and says why only when it is specific.
import type { Paper } from './mapper';

export type Recommended = Paper & { why?: string };
export type Signals = {
  area: string;
  /** Papers read or taken notes on, newest first. */
  reads: Array<{ id: string; title: string }>;
  /** Words the student chose: profile keywords, or a term they had explained. */
  words: Array<{ word: string; from: 'profile' | 'term' }>;
  /** Already read, so not recommended again. */
  seen: string[];
};

export const RECOMMEND_MAX = 8;
export const MAX_READ_SIGNALS = 2;
export const MAX_WORD_SIGNALS = 2;

// Commas, pipes and the like are filter syntax to OpenAlex, and it refuses a search with ? or * in it.
export const cleanTerm = (value: unknown) => (typeof value === 'string' ? value.replace(/[,|:!"?*]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) : '');

// Checks what the browser sent; null when there is no usable research area.
export function signalsOf(body: unknown): Signals | null {
  const raw = (body ?? {}) as Partial<Record<keyof Signals, unknown>>;
  const area = cleanTerm(raw.area);
  if (area.length < 2) return null;
  const list = (value: unknown) => (Array.isArray(value) ? value.slice(0, 40) : []);
  const isId = (id: unknown): id is string => typeof id === 'string' && /^W\d{1,15}$/.test(id);
  const reads = list(raw.reads).map((r) => r as { id?: unknown; title?: unknown } | null)
    .filter((r): r is { id: string; title: string } => isId(r?.id) && typeof r.title === 'string')
    .slice(0, MAX_READ_SIGNALS).map(({ id, title }) => ({ id, title: title.slice(0, 200) }));
  const words = list(raw.words).map((w) => w as { word?: unknown; from?: unknown } | null)
    .map((w) => ({ word: cleanTerm(w?.word), from: w?.from === 'term' ? 'term' as const : 'profile' as const }))
    .filter((w) => w.word.length >= 3).slice(0, MAX_WORD_SIGNALS);
  return { area, reads, words, seen: list(raw.seen).filter(isId) };
}

const short = (title: string) => (title.length > 60 ? `${title.slice(0, 57).trimEnd()}…` : title);
export const whyRead = (title: string) => `Related to “${short(title)}”, which you read.`;
export const whyWord = (word: string, from: 'profile' | 'term') => (from === 'term' ? `About “${word}”, which you asked about.` : `About “${word}”, from your profile.`);

// Takes one paper from each source in turn, so no single signal fills the shelf.
export function mix(sources: Recommended[][], seen: string[], max = RECOMMEND_MAX): Recommended[] {
  const used = new Set(seen);
  const result: Recommended[] = [];
  for (let row = 0; sources.some((list) => row < list.length) && result.length < max; row += 1) {
    for (const list of sources) {
      const paper = list[row];
      if (!paper || used.has(paper.id) || result.length >= max) continue;
      used.add(paper.id);
      result.push(paper);
    }
  }
  return result;
}
