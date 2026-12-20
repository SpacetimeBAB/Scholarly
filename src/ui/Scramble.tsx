'use client';

// Scramble: text that rapidly "deciphers" from glyphs into real words. Used while things load and when the logo menu opens.
import { useEffect, useRef, useState } from 'react';

const GLYPHS = 'abcdefghijklmnopqrstuvwxyz∂∑∫∆πλψΩ';

export function scrambled(text: string, revealed: number, random: () => number = Math.random): string {
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    out += i < revealed || text[i] === ' ' ? text[i] : GLYPHS[Math.floor(random() * GLYPHS.length)];
  }
  return out;
}

type Props = {
  text: string;
  /** Change this value to replay the effect (e.g. menu open count). Omit to play once on mount. */
  play?: number;
  duration?: number;
  className?: string;
};

export default function Scramble({ text, play = 0, duration = 450, className }: Props) {
  const [shown, setShown] = useState(text); // real text first: SSR, no-JS and reduced-motion all see the words
  const frame = useRef(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let start = 0;
    const tick = (now: number) => {
      start ||= now;
      const progress = Math.min(1, (now - start) / duration);
      setShown(progress < 1 ? scrambled(text, Math.floor(progress * text.length)) : text);
      if (progress < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [text, play, duration]);

  return (
    <span className={className}>
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{text}</span>
    </span>
  );
}
