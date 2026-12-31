// Recommendations: mixes papers found from the student's own reading, profile and area, and says why only when it is specific.
// The area being researched comes first; another area shows up only as one paper that connects the two.
import { PAPER_NOTE_PREFIX, type Interest, type Preferences } from '../../storage/preferences';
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
  /** Another of the student's areas they have read a lot in; only used to find a paper connecting it with `area`. */
  bridge?: string;
};

export const RECOMMEND_MAX = 8;
export const MAX_READ_SIGNALS = 2;
export const MAX_WORD_SIGNALS = 2;
/** Papers read or noted in another area before it counts as a strong interest. */
export const BRIDGE_MIN_READS = 3;
/** Where the connecting paper sits: fourth, so the Dashboard's three stay on the chosen area. */
export const BRIDGE_AT = 3;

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
  const bridge = cleanTerm(raw.bridge);
  return { area, reads, words, seen: list(raw.seen).filter(isId), ...(bridge.length >= 2 && bridge.toLowerCase() !== area.toLowerCase() ? { bridge } : {}) };
}

const plain = (text: string) => ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

// Which of the student's areas a paper belongs to, whatever the dropdown says; '' when it is none of them.
export function areaOfPaper(paper: { title: string; abstract: string; subjects?: string[] }, interests: Interest[], activeId: string | null): string {
  // The active area only breaks a tie between areas that match equally well
  const areas = [...interests].sort((a, b) => Number(b.id === activeId) - Number(a.id === activeId));
  const places = [paper.title, (paper.subjects ?? []).join(' | '), paper.abstract].map(plain);
  // The area's name as a phrase: in the title first, then OpenAlex's labels, then the summary
  for (const place of places) {
    const found = areas.find((area) => place.includes(plain(area.label)));
    if (found) return found.id;
  }
  // Otherwise every word of the name somewhere ("Quantum physics": a quantum paper filed under physics)
  const everything = places.join('');
  return areas.find((area) => plain(area.label).trim().split(' ').every((word) => everything.includes(` ${word} `)))?.id ?? '';
}

// Builds what the recommendations are asked from, for the area being researched.
export function signalsFor(interest: Interest, prefs: Preferences, keywords: string[]): Signals {
  // A note belongs to the area its paper was read in; if the paper never counted as read, to the area its title names.
  const areaOf = new Map(prefs.reads.map((r) => [r.id, r.area]));
  const noted = Object.entries(prefs.drafts)
    .filter(([key, d]) => key.startsWith(PAPER_NOTE_PREFIX) && d.text)
    .map(([key, d]) => { const id = key.slice(PAPER_NOTE_PREFIX.length); return { id, title: d.name, at: d.at, area: areaOf.get(id) ?? areaOfPaper({ title: d.name, abstract: '' }, prefs.interests, prefs.activeId) }; });
  // Every paper read or noted, newest first, once each.
  const all = [...new Map([...noted, ...prefs.reads].sort((a, b) => (a.at < b.at ? 1 : -1)).map((r) => [r.id, r])).values()];
  const reads = all.filter((r) => r.area === interest.id).map((r) => ({ id: r.id, title: r.title }));
  // The other area they have read the most in, if it is enough to count.
  const [bridge] = prefs.interests
    .filter((other) => other.id !== interest.id)
    .map((other) => ({ label: other.label, count: all.filter((r) => r.area === other.id).length }))
    .filter((other) => other.count >= BRIDGE_MIN_READS)
    .sort((a, b) => b.count - a.count);
  const term = prefs.terms.at(-1);
  const words = [...(term ? [{ word: term, from: 'term' as const }] : []), ...keywords.map((word) => ({ word, from: 'profile' as const }))];
  return { area: interest.label, reads: reads.slice(0, MAX_READ_SIGNALS), words: words.slice(0, MAX_WORD_SIGNALS), seen: prefs.reads.map((r) => r.id), ...(bridge ? { bridge: bridge.label } : {}) };
}

const short = (title: string) => (title.length > 60 ? `${title.slice(0, 57).trimEnd()}…` : title);
export const whyRead = (title: string) => `Related to “${short(title)}”, which you read.`;
export const whyBridge = (area: string, bridge: string) => `Connects ${area} with ${bridge}, which you’ve been reading.`;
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

// Puts one connecting paper into the shelf, the first one not already there or read.
export function withBridge(shelf: Recommended[], found: Recommended[], seen: string[], max = RECOMMEND_MAX): Recommended[] {
  const used = new Set([...seen, ...shelf.map((p) => p.id)]);
  const paper = found.find((p) => !used.has(p.id));
  if (!paper) return shelf;
  return [...shelf.slice(0, BRIDGE_AT), paper, ...shelf.slice(BRIDGE_AT)].slice(0, max);
}
