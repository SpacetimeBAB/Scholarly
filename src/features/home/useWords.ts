// Works out where the words go once the page is on screen, and again when the first screen changes size.
import { useEffect, useLayoutEffect, useState, type RefObject } from 'react';
import { grow, placeWords, type Box } from './place';

// Areas where bars never decipher: around the headline and button, and under the founder's note
function keepOutZones(page: HTMLElement): Box[] {
  const hero = [...page.querySelectorAll('[data-hero]')].map((el) => el.getBoundingClientRect());
  const zones: Box[] = [];
  if (hero.length) {
    const around = { left: Math.min(...hero.map((b) => b.left)), top: Math.min(...hero.map((b) => b.top)), right: Math.max(...hero.map((b) => b.right)), bottom: Math.max(...hero.map((b) => b.bottom)) };
    zones.push(grow(around, 56, 48));
  }
  const note = page.querySelector('[data-note]');
  if (note) zones.push(grow(note.getBoundingClientRect(), 24, 16));
  return zones;
}

export function useWords(paper: RefObject<HTMLDivElement | null>, owner: string | null | undefined, field: string | null, count: number, noteAt: string, wordClass: string, learned: string[]) {
  const [placed, setPlaced] = useState<{ owner: string | null | undefined; words: Map<string, number> } | null>(null); // null until first worked out
  const [size, setSize] = useState(0);

  // Redoes the placing when the first screen itself changes size, or once the fonts arrive (they change word widths).
  // A window resize that leaves it the same size (a browser toolbar sliding away) moves no words.
  useEffect(() => {
    let timer = 0;
    let last = '';
    const redo = () => { window.clearTimeout(timer); timer = window.setTimeout(() => setSize((n) => n + 1), 150); };
    const watcher = new ResizeObserver(([entry]) => {
      const next = `${Math.round(entry.contentRect.width)}x${Math.round(entry.contentRect.height)}`;
      if (last && next !== last) redo(); // the first report is the size already worked out
      last = next;
    });
    const page = paper.current?.parentElement;
    if (page) watcher.observe(page);
    if (document.fonts.status !== 'loaded') void document.fonts.ready.then(redo); // skipped when already here: no need to work twice
    return () => { window.clearTimeout(timer); watcher.disconnect(); };
  }, [paper]);

  useLayoutEffect(() => {
    const el = paper.current;
    if (!el) return;
    // Measuring the screen has to happen after layout, so this sets state from an effect on purpose.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlaced({ owner, words: placeWords(el, field, count, keepOutZones(el.parentElement!), wordClass, learned) });
  }, [paper, owner, field, count, noteAt, size, wordClass, learned]);

  // Right after an account switch the old account's words are still here: they must not be counted as the new one's
  return placed && placed.owner === owner ? placed.words : null;
}
