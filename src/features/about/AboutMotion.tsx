'use client';
// Plays the About page's scroll animations. The page is complete server-rendered HTML; this only holds back what is below the fold
// and lets it in the first time it is scrolled to. With reduced motion (or no script) nothing is held back.
import { useLayoutEffect } from 'react';

const TARGETS = '[data-reveal], [data-lit], [data-draw], [data-count]';

// Counts a number up to its final value, ending on "+" ("15+")
function countUp(el: HTMLElement) {
  const end = Number(el.dataset.count);
  const start = performance.now();
  const step = (now: number) => {
    const done = Math.min(1, (now - start) / 1100);
    el.textContent = `${Math.round(end * (1 - Math.pow(1 - done, 3)))}${done === 1 ? '+' : ''}`;
    if (done < 1) requestAnimationFrame(step);
  };
  el.textContent = '0';
  requestAnimationFrame(step);
}

export default function AboutMotion() {
  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const held = [...document.querySelectorAll<HTMLElement>(TARGETS)].filter((el) => el.getBoundingClientRect().top > window.innerHeight * 0.9);
    held.forEach((el) => { el.dataset.waiting = ''; });
    const watcher = new IntersectionObserver((entries) => {
      // Sentences that arrive together light one after another
      entries.filter((e) => e.isIntersecting).forEach((entry, i) => {
        const el = entry.target as HTMLElement;
        if (el.hasAttribute('data-lit') && i > 0) el.style.transitionDelay = `${i * 90}ms`;
        delete el.dataset.waiting;
        watcher.unobserve(el);
        if (el.dataset.count) countUp(el);
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    held.forEach((el) => watcher.observe(el));
    return () => { watcher.disconnect(); held.forEach((el) => { delete el.dataset.waiting; el.style.transitionDelay = ''; }); };
  }, []);
  return null;
}
