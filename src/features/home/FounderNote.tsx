// The founder's message. The first time it unlocks, the deciphered words gather where it appears; after that it just stays.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { founderSeen, markFounderSeen } from '../../storage/progress';
import styles from './Hero.module.css';

type Place = { left: number; width: number; top: number };

// A column beside the headline (the second on screen, or the first when the headline has the second), level with the headline; on phones (one column) at the bottom of it,
// or above the headline on a phone too short to fit it under the button
function placeFor(page: HTMLElement, height: number): Place {
  const columns = [...page.querySelectorAll<HTMLElement>('[data-column]')].map((el) => el.getBoundingClientRect()).filter((box) => box.width > 0).sort((a, b) => a.left - b.left);
  const origin = page.getBoundingClientRect();
  const headline = page.querySelector('h1')!.closest('[data-column]')!.getBoundingClientRect();
  const beside = columns[1] && columns[1].left === headline.left ? columns[0] : columns[1];
  const column = beside ?? columns[0];
  const title = page.querySelector('h1')!.getBoundingClientRect();
  const lowest = origin.height - height - 16;
  const under = Math.max(...[...page.querySelectorAll('[data-hero]')].map((el) => el.getBoundingClientRect().bottom)) - origin.top;
  const phone = lowest > under + 8 ? lowest : title.top - origin.top - height - 16;
  return { left: column.left - origin.left, width: column.width, top: beside ? Math.min(title.top - origin.top, lowest) : phone };
}

export default function FounderNote({ page, owner, ready, onPlaced, wait }: {
  page: RefObject<HTMLElement | null>; owner: string | null;
  ready: boolean; // the words are on screen
  onPlaced: (where: string) => void;
  wait: number; // extra time while the tagline plays
}) {
  const note = useRef<HTMLElement>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [shown, setShown] = useState(() => founderSeen(owner));

  // Finds its spot, and again after a resize.
  useLayoutEffect(() => {
    const find = () => {
      const next = placeFor(page.current!, note.current!.offsetHeight);
      setPlace(next);
      onPlaced(`${next.left},${next.top},${next.width}`);
    };
    find();
    const watcher = new ResizeObserver(find);
    watcher.observe(page.current!);
    return () => { watcher.disconnect(); onPlaced(''); };
  }, [page, onPlaced]);

  // First time only: copies of the words fly to the spot, then the message appears.
  useEffect(() => {
    if (shown || !ready || !place) return;
    const reveal = () => { setShown(true); markFounderSeen(owner); };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const soon = window.setTimeout(reveal, 0);
      return () => window.clearTimeout(soon);
    }
    let copies: HTMLElement[] = [];
    let words: HTMLElement[] = [];
    let finish = 0;
    // Waits for any newly unlocked words to finish appearing
    const start = window.setTimeout(() => {
      const to = note.current!.getBoundingClientRect();
      words = [...page.current!.querySelectorAll<HTMLElement>('button[data-bar]')];
      copies = words.map((word, i) => {
        const from = word.getBoundingClientRect();
        const copy = word.cloneNode(true) as HTMLElement;
        copy.removeAttribute('data-bar');
        copy.setAttribute('aria-hidden', 'true');
        copy.tabIndex = -1;
        Object.assign(copy.style, { position: 'fixed', left: `${from.left}px`, top: `${from.top}px`, zIndex: '10', pointerEvents: 'none', animation: 'none' });
        page.current!.appendChild(copy);
        const x = to.left + to.width / 2 - (from.left + from.width / 2);
        const y = to.top + to.height / 2 - (from.top + from.height / 2);
        copy.animate(
          [{ transform: 'translate(0, 0) scale(1)', opacity: 1 }, { opacity: 1, offset: 0.7 }, { transform: `translate(${x}px, ${y}px) scale(0.7)`, opacity: 0 }],
          { duration: 1100, delay: Math.min(i * 25, 600), easing: 'cubic-bezier(0.77, 0, 0.175, 1)', fill: 'both' },
        );
        word.style.visibility = 'hidden';
        return copy;
      });
      finish = window.setTimeout(() => {
        copies.forEach((copy) => copy.remove());
        // The words drift back into their places around the message
        words.forEach((word) => { word.style.visibility = ''; word.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: 'ease' }); });
        reveal();
      }, words.length ? 1100 + Math.min(words.length * 25, 600) : 0);
    }, 1800 + wait);
    // Leaving midway puts everything back; it plays again next time.
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(finish);
      copies.forEach((copy) => copy.remove());
      words.forEach((word) => { word.style.visibility = ''; });
    };
  }, [shown, ready, place, owner, page, wait]);

  return (
    <aside ref={note} data-note className={`${styles.founder} ${shown ? styles.founderShown : ''}`} style={place ?? undefined} role="note">
      You&apos;ve learnt so much on this journey. Us at Scholarly couldn&apos;t be prouder to be a stepping stone to such a future scientist. <em>Jeremías Branger, founder</em>
    </aside>
  );
}
