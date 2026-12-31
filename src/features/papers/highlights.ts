// Highlights: the passages a student has coloured in a paper.
// Each one is saved beside the paper notes (same storage and account sync), one entry per highlight, so two devices merge cleanly.
import { updatePreferences, type Drafts } from '../../storage/preferences';

export const HIGHLIGHT_PREFIX = 'mark:';
export const COLORS = ['yellow', 'blue', 'green', 'rose'] as const;
export type Color = (typeof COLORS)[number];
const HEAD = 40; // characters kept to check the text is still where it was
const PER_PAPER = 500;

/** Part of one page: page number (0 is the abstract), start and end character, and how the passage begins. */
export type Segment = [page: number, start: number, end: number, head: string];
export type Mark = { id: string; color: Color; parts: Segment[] };

// Reads this paper's highlights out of the saved drafts (a removed one has empty text).
export function highlightsOf(drafts: Drafts, paperId: string): Mark[] {
  const prefix = `${HIGHLIGHT_PREFIX}${paperId}:`;
  return Object.entries(drafts).flatMap(([key, draft]) => {
    if (!key.startsWith(prefix) || !draft.text) return [];
    try {
      const { color, parts } = JSON.parse(draft.text) as Mark;
      return COLORS.includes(color) && Array.isArray(parts) && parts.every(Array.isArray) ? [{ id: key.slice(prefix.length), color, parts }] : [];
    } catch { return []; }
  });
}

/** Writes highlights (and removes others) in one save. Throws when the browser can't store it. */
export function saveHighlights(paperId: string, title: string, put: Mark[], remove: string[] = []) {
  const at = new Date().toISOString();
  updatePreferences((p) => {
    const drafts = { ...p.drafts };
    const set = (id: string, text: string) => { drafts[`${HIGHLIGHT_PREFIX}${paperId}:${id}`] = { name: title.slice(0, 200), text, at }; };
    for (const id of remove) set(id, ''); // kept empty, so other devices remove it too
    for (const { id, color, parts } of put) set(id, JSON.stringify({ color, parts }));
    return { ...p, drafts };
  });
}

/** Colours a passage. Highlights it overlaps become one with it. */
export function addHighlight(paperId: string, title: string, existing: Mark[], parts: Segment[], color: Color) {
  const overlaps = (h: Mark) => h.parts.some(([page, start, end]) => parts.some((p) => p[0] === page && p[1] < end && start < p[2]));
  const joined = existing.filter(overlaps);
  if (existing.length - joined.length >= PER_PAPER) throw new Error('full');
  const pages = new Map<number, Segment>();
  for (const part of [...parts, ...joined.flatMap((h) => h.parts)]) {
    const had = pages.get(part[0]);
    const first = !had || part[1] < had[1] ? part : had;
    pages.set(part[0], [part[0], first[1], Math.max(part[2], had?.[2] ?? 0), first[3]]);
  }
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  saveHighlights(paperId, title, [{ id, color, parts: [...pages.values()].sort((a, b) => a[0] - b[0]) }], joined.map((h) => h.id));
}

// ---- between the screen and saved positions ----

// The text of each page on screen: a PDF page's text layer, or the abstract.
const pagesIn = (root: HTMLElement): [number, Element][] => [...root.querySelectorAll('[data-page] .textLayer, [data-abstract]')]
  .map((el) => [Number(el.closest('[data-page]')?.getAttribute('data-page') ?? 0), el]);

// Turns what the student selected into saved positions.
export function segmentsOf(root: HTMLElement, range: Range): Segment[] {
  return pagesIn(root).flatMap(([page, el]): Segment[] => {
    if (!range.intersectsNode(el)) return [];
    const text = el.textContent ?? '';
    const offset = (node: Node, at: number) => {
      const before = document.createRange();
      before.setStart(el, 0);
      before.setEnd(node, at);
      return before.toString().length;
    };
    const start = el.contains(range.startContainer) ? offset(range.startContainer, range.startOffset) : 0;
    const end = el.contains(range.endContainer) ? offset(range.endContainer, range.endOffset) : text.length;
    return text.slice(start, end).trim() ? [[page, start, end, text.slice(start, Math.min(end, start + HEAD))]] : [];
  });
}

// Finds a saved highlight on the pages now drawn. A page whose text no longer matches is skipped.
export function rangesOf(root: HTMLElement, highlight: Mark): Range[] {
  const pages = new Map(pagesIn(root));
  return highlight.parts.flatMap(([page, start, end, head]) => {
    const el = pages.get(page);
    if (!el || el.textContent?.slice(start, start + head.length) !== head) return [];
    const range = document.createRange();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let passed = 0;
    let started = false;
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
      const next = passed + node.length;
      if (!started && start < next) { range.setStart(node, start - passed); started = true; }
      if (started && end <= next) { range.setEnd(node, end - passed); return [range]; }
      passed = next;
    }
    return [];
  });
}

/** The highlight under a click or tap, with its ranges. */
export function highlightAt(root: HTMLElement, highlights: Mark[], x: number, y: number) {
  for (const highlight of highlights) {
    const ranges = rangesOf(root, highlight);
    const hit = ranges.some((range) => [...range.getClientRects()].some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom));
    if (hit) return { highlight, ranges };
  }
  return null;
}

export const canHighlight = () => typeof CSS !== 'undefined' && 'highlights' in CSS;

// Colours the highlights on the page (the colours are in globals.css).
export function paintHighlights(root: HTMLElement, highlights: Mark[]) {
  if (!canHighlight()) return;
  for (const color of COLORS) CSS.highlights.set(`mark-${color}`, new window.Highlight(...highlights.filter((h) => h.color === color).flatMap((h) => rangesOf(root, h))));
}
export const clearPaint = () => { if (canHighlight()) for (const color of COLORS) CSS.highlights.delete(`mark-${color}`); };
