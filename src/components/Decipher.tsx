'use client';

// Decipher: text that starts as scrambled glyphs and resolves into the real words (site-wide loading effect).
import { useEffect, useRef, useState } from 'react';

const GLYPHS = 'abcdefghijklmnopqrstuvwxyz∂∑∫∆πλψΩ≈≠±';

// Builds a scrambled copy of `text`: first `revealed` characters are real, the rest are random glyphs (spaces kept).
function scramble(text: string, revealed: number): string {
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    out += i < revealed || ch === ' ' ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
  }
  return out;
}

type DecipherProps = {
  text: string;
  /** Total time for the text to resolve, in ms. */
  duration?: number;
  /** Delay before the effect starts, in ms. */
  delay?: number;
  className?: string;
};

export default function Decipher({ text, duration = 700, delay = 0, className }: DecipherProps) {
  // Start with the real text so server render, no-JS and screen readers always see the real words.
  const [shown, setShown] = useState(text);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let start = 0;
    const tick = (now: number) => {
      if (!start) start = now;
      const progress = Math.min(1, (now - start) / duration);
      setShown(scramble(text, Math.floor(progress * text.length)));
      if (progress < 1) frame.current = requestAnimationFrame(tick);
      else setShown(text);
    };
    const timer = window.setTimeout(() => {
      frame.current = requestAnimationFrame(tick);
    }, delay);
    return () => {
      window.clearTimeout(timer);
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, [text, duration, delay]);

  return (
    <span className={className}>
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{text}</span>
    </span>
  );
}
