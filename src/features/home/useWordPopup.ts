// The little note that says what unlocked a word: opens on hover, keyboard focus or tap.
// Words share one Tab stop; the arrow keys move between the ones on screen.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';

export type Popup = { text: string; x: number; y: number };

// Words a student can actually see (not in a hidden column or cut off by the edge of the paper)
function onScreen(root: HTMLElement): HTMLButtonElement[] {
  return [...root.querySelectorAll<HTMLButtonElement>('button[data-word]')].filter((word) => {
    const box = word.getBoundingClientRect();
    return box.width > 0 && box.top >= 0 && box.bottom <= window.innerHeight;
  });
}

export function useWordPopup() {
  const paper = useRef<HTMLDivElement>(null);
  const [popup, setPopup] = useState<Popup | null>(null);

  // Keeps exactly one visible word reachable with Tab.
  useEffect(() => {
    const place = () => {
      const words = paper.current ? onScreen(paper.current) : [];
      if (!words.some((word) => word.tabIndex === 0) && words[0]) words[0].tabIndex = 0;
    };
    const frame = window.requestAnimationFrame(place);
    window.addEventListener('resize', place);
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener('resize', place); };
  });

  // The note would be left behind when the window changes size.
  useEffect(() => {
    const close = () => setPopup(null);
    window.addEventListener('resize', close);
    return () => window.removeEventListener('resize', close);
  }, []);

  // Escape, or a tap anywhere else, closes the note.
  useEffect(() => {
    if (!popup) return;
    const escape = (event: globalThis.KeyboardEvent) => { if (event.key === 'Escape') setPopup(null); };
    const outside = (event: PointerEvent) => { if (!(event.target as Element).closest('button[data-word]')) setPopup(null); };
    document.addEventListener('keydown', escape);
    document.addEventListener('pointerdown', outside);
    return () => { document.removeEventListener('keydown', escape); document.removeEventListener('pointerdown', outside); };
  }, [popup]);

  const show = (word: HTMLElement, text: string) => {
    const box = word.getBoundingClientRect();
    const half = Math.min(130, window.innerWidth / 2 - 8); // keeps the note inside the screen
    setPopup({ text, x: Math.max(half + 8, Math.min(window.innerWidth - half - 8, box.left + box.width / 2)), y: box.top - 8 });
  };
  const hide = () => setPopup(null);

  // Arrow keys step through the visible words.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step || !paper.current) return;
    const words = onScreen(paper.current);
    const at = words.indexOf(event.target as HTMLButtonElement);
    if (at < 0) return;
    event.preventDefault();
    const next = words[(at + step + words.length) % words.length];
    words[at].tabIndex = -1;
    next.tabIndex = 0;
    next.focus({ preventScroll: true });
  };

  return { paper, popup, show, hide, onKeyDown };
}
