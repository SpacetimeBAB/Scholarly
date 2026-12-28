// Plays a demo by itself once it is on screen, and hands it over the moment the visitor touches it.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';
const watch = (changed: () => void) => {
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', changed);
  return () => media.removeEventListener('change', changed);
};
export const useReducedMotion = () => useSyncExternalStore(watch, () => window.matchMedia(QUERY).matches, () => false);

export const TICK_MS = 60;

export function useDemo(total: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [tick, setTick] = useState(0);
  const [auto, setAuto] = useState(true);
  const [seen, setSeen] = useState(false);
  const reduced = useReducedMotion();

  // Plays only while on screen: 40% of the demo showing, or (for one taller than a phone) 40% of the screen filled by it
  useEffect(() => {
    const watcher = new IntersectionObserver(
      ([entry]) => setSeen(entry.intersectionRatio >= 0.4 || entry.intersectionRect.height >= 0.4 * (entry.rootBounds?.height ?? Infinity)),
      { threshold: Array.from({ length: 21 }, (_, i) => i / 20) },
    );
    watcher.observe(ref.current!);
    return () => watcher.disconnect();
  }, []);

  const playing = auto && seen && !reduced && tick < total;
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setTick((n) => n + 1), TICK_MS);
    return () => window.clearInterval(timer);
  }, [playing]);

  const demo = {
    // With reduced motion the demo is simply shown finished
    tick: reduced && auto ? total : tick,
    auto,
    playing,
    takeOver: () => setAuto(false),
    replay: () => { setTick(0); setAuto(true); },
    reduced,
  };
  // The ref travels on its own: React does not allow reading a ref's object while drawing
  return [ref, demo] as const;
}

// The part of a line "typed" so far: one character per tick from `from`
export const typed = (text: string, tick: number, from: number) => text.slice(0, Math.max(0, tick - from));
