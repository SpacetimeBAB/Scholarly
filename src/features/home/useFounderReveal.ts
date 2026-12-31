// Plays the founder's reveal: the deciphered words lift out of their places, mix together where the message will be, then settle into it.
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { founderSeen, markFounderSeen } from '../../storage/progress';
import { seeded } from './random';

// 'idle' = words still on the page, 'gathering' = the animation is playing, 'revealed' = only the message is left
export type FounderPhase = 'idle' | 'gathering' | 'revealed';

const FLIGHT = 1700; // how long each word travels
const REVEAL_AT = 1500; // when the message starts fading in (the words are nearly there)

const point = (box: DOMRect, random: () => number) => ({ x: box.left + 12 + random() * Math.max(box.width - 24, 1), y: box.top + 8 + random() * Math.max(box.height - 16, 1) });

export function useFounderReveal(page: RefObject<HTMLElement | null>, owner: string | null | undefined, unlocked: boolean, wait: number, replay = false): FounderPhase {
  const [done, setDone] = useState<{ owner: string | null; phase: FounderPhase } | null>(null);
  // Who the message was last shown to is kept on this device, so it plays once
  const phase: FounderPhase = owner === undefined ? 'idle' : done?.owner === owner ? done.phase : !replay && founderSeen(owner) ? 'revealed' : 'idle';
  const flight = useRef<{ timers: number[]; clones: HTMLElement[] }>({ timers: [], clones: [] });

  // Leaving Home midway removes the flying copies; it plays again next time.
  useEffect(() => {
    const running = flight.current;
    return () => { running.timers.forEach(window.clearTimeout); running.clones.forEach((clone) => clone.remove()); };
  }, []);

  const finish = useCallback(() => {
    if (!replay) markFounderSeen(owner ?? null); // a preview replay never touches the saved progress
    setDone({ owner: owner ?? null, phase: 'revealed' });
  }, [owner, replay]);

  useEffect(() => {
    if (!unlocked || phase !== 'idle' || owner === undefined) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const soon = window.setTimeout(finish, 0);
      return () => window.clearTimeout(soon);
    }
    // Waits for any newly unlocked words to finish appearing, and for the tagline
    const start = window.setTimeout(() => {
      const main = page.current;
      const targets = main ? [...main.querySelectorAll<HTMLElement>('[data-message-word]')] : [];
      const words = main ? [...main.querySelectorAll<HTMLElement>('button[data-word]')].filter((word) => word.getBoundingClientRect().width > 0) : [];
      if (!main || !targets.length || !words.length) { finish(); return; }
      const origin = main.getBoundingClientRect();
      const slot = targets[0].parentElement!.getBoundingClientRect();
      const random = seeded(7);
      // Each word is matched with a message word at random, so the sentence assembles out of the jumble
      const order = targets.map((_, i) => i).sort(() => random() - 0.5);
      const clones = words.map((word, i) => {
        const from = word.getBoundingClientRect();
        const clone = word.cloneNode(true) as HTMLElement;
        ['data-word', 'data-bar', 'data-bar-class', 'data-width'].forEach((name) => clone.removeAttribute(name));
        clone.setAttribute('aria-hidden', 'true');
        clone.tabIndex = -1;
        Object.assign(clone.style, { position: 'absolute', left: `${from.left - origin.left}px`, top: `${from.top - origin.top}px`, zIndex: '10', pointerEvents: 'none', animation: 'none' });
        main.appendChild(clone);
        const centre = { x: from.left + from.width / 2, y: from.top + from.height / 2 };
        const move = (to: { x: number; y: number }, turn: number, size: number) => `translate(${to.x - centre.x}px, ${to.y - centre.y}px) rotate(${turn}deg) scale(${size})`;
        const match = order[i] !== undefined ? targets[order[i]].getBoundingClientRect() : null;
        const end = match ? { x: match.left + match.width / 2, y: match.top + match.height / 2 } : point(slot, random);
        clone.animate(
          [
            { transform: move(centre, 0, 1), opacity: 1, easing: 'cubic-bezier(0.32, 0, 0.2, 1)' },
            { transform: move(point(slot, random), (random() - 0.5) * 40, 1.15), opacity: 1, offset: 0.35, easing: 'cubic-bezier(0.45, 0, 0.55, 1)' },
            { transform: move(point(slot, random), (random() - 0.5) * 40, 1.15), opacity: 1, offset: 0.6, easing: 'cubic-bezier(0.32, 0, 0.2, 1)' },
            { transform: move(end, 0, 1), opacity: match ? 1 : 0, offset: 0.85 },
            { transform: move(end, 0, 1), opacity: 0 },
          ],
          { duration: FLIGHT, delay: Math.min(i * 16, 360), fill: 'both' },
        );
        return clone;
      });
      flight.current.clones = clones;
      // The words leave bars behind them in their places
      setDone({ owner: owner ?? null, phase: 'gathering' });
      flight.current.timers.push(
        window.setTimeout(finish, REVEAL_AT),
        window.setTimeout(() => { clones.forEach((clone) => clone.remove()); flight.current.clones = []; }, FLIGHT + 400),
      );
    }, 1800 + wait);
    return () => window.clearTimeout(start);
  }, [unlocked, phase, owner, page, wait, finish]);

  return phase;
}
