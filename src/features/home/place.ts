// Decides which grey bars turn into words. Words keep clear of each other and of the headline, and only go where they can be seen.
import { seeded } from './random';
import { MAX_WORDS, vocabularyFor } from './vocabulary';

export type Box = { left: number; top: number; right: number; bottom: number };

// Space kept empty around each word: about one bar to each side, and a full row above and below
export const GAP_X = 40;
export const GAP_Y = 22;
const BOTTOM_FADE = 96; // past here a word would be too faint to read

export const grow = (box: Box, x: number, y: number): Box => ({ left: box.left - x, top: box.top - y, right: box.right + x, bottom: box.bottom + y });
export const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
export const inside = (box: Box, outer: Box) => box.left >= outer.left - 1 && box.right <= outer.right + 1 && box.top >= outer.top - 1 && box.bottom <= outer.bottom + 1;

/** True when every word is visible, clear of the kept-empty areas, and spaced from every other word. */
export function allowed(words: Array<{ box: Box; within: Box }>, keepOut: Box[]): boolean {
  return words.every((word, i) =>
    inside(word.box, word.within)
    && !keepOut.some((zone) => overlaps(word.box, zone))
    && words.every((other, j) => j <= i || !overlaps(grow(word.box, GAP_X, GAP_Y), other.box)));
}

export const wordCount = (fraction: number) => Math.floor(fraction * MAX_WORDS);
// Terms the student had explained in papers come first, then the field's own words (never a third copy of a learned one).
export const wordText = (field: string | null, rank: number, learned: string[] = []) => {
  if (rank < learned.length) return learned[rank];
  const known = new Set(learned.map((term) => term.toLowerCase()));
  const vocab = vocabularyFor(field).filter((word) => !known.has(word.toLowerCase()));
  return vocab[(rank - learned.length) % vocab.length];
};

// The same scattered order every time, so words already shown stay put as more unlock
function scattered<T>(list: T[]): T[] {
  const random = seeded(2026);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/**
 * Tries bars one at a time on an invisible copy of the paper, so the browser does the line wrapping.
 * Returns bar id → rank (0 is the first word unlocked). Stops early if the screen has no more room.
 */
export function placeWords(paper: HTMLElement, field: string | null, count: number, keepOut: Box[], wordClass: string, learned: string[] = []): Map<string, number> {
  const chosen = new Map<string, number>();
  if (count <= 0) return chosen;
  const copy = paper.cloneNode(true) as HTMLElement;
  const { left, top, width, height } = paper.getBoundingClientRect();
  Object.assign(copy.style, { position: 'fixed', left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, visibility: 'hidden' });
  // Puts every word in the copy back to its bar, so the search always starts from a clean page
  copy.querySelectorAll<HTMLElement>('button[data-bar]').forEach((word) => {
    const bar = document.createElement('span');
    bar.className = word.dataset.barClass!;
    bar.dataset.bar = word.dataset.bar!;
    bar.style.width = `${word.dataset.width}px`;
    word.replaceWith(bar);
  });
  paper.parentElement!.appendChild(copy);

  // Measures each word once
  const ruler = document.createElement('span');
  ruler.className = wordClass;
  Object.assign(ruler.style, { position: 'absolute', whiteSpace: 'nowrap' });
  copy.appendChild(ruler);
  const widths = Array.from({ length: count }, (_, rank) => {
    ruler.textContent = wordText(field, rank, learned);
    return ruler.getBoundingClientRect().width;
  });
  ruler.remove();

  // Measured from the first screen itself, so it still works after the visitor has scrolled down Home.
  // The bottom of the paper fades out (Hero.module.css), so no word goes there.
  const page = paper.parentElement!.getBoundingClientRect();
  const screen: Box = { left: 0, top: page.top, right: window.innerWidth, bottom: page.bottom - BOTTOM_FADE };
  // The part of the screen where this bar is not cut off
  const visibleArea = (bar: HTMLElement): Box => {
    let area = screen;
    for (let clip = bar.closest<HTMLElement>('[data-clip]'); clip; clip = clip.parentElement!.closest<HTMLElement>('[data-clip]')) {
      const box = clip.getBoundingClientRect();
      area = { left: Math.max(area.left, box.left), top: Math.max(area.top, box.top), right: Math.min(area.right, box.right), bottom: Math.min(area.bottom, box.bottom) };
    }
    return area;
  };

  // A bar in a column this screen size hides measures as nothing, and must not take a word
  const bars = [...copy.querySelectorAll<HTMLElement>('span[data-bar]')].filter((bar) => {
    const box = bar.getBoundingClientRect();
    return box.width > 0 && inside(box, visibleArea(bar));
  });
  const placed: HTMLElement[] = [];
  for (const bar of scattered(bars)) {
    if (chosen.size === count) break;
    const barWidth = bar.style.width;
    Object.assign(bar.style, { width: `${widths[chosen.size]}px`, height: '14px', margin: '-3.5px 0' });
    const words = [...placed, bar].map((el) => ({ box: el.getBoundingClientRect(), within: visibleArea(el) }));
    if (allowed(words, keepOut)) {
      chosen.set(bar.dataset.bar!, chosen.size);
      placed.push(bar);
    } else {
      Object.assign(bar.style, { width: barWidth, height: '', margin: '' });
    }
  }
  copy.remove();
  return chosen;
}
