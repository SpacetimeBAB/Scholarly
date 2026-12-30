'use client';
// Plays the handout's one scroll effect: the hairline above each section is "ruled in" left to right the first time it is scrolled to.
// The words are never dimmed or moved. Without this script, or with reduced motion, every rule is simply there.
import { useLayoutEffect } from 'react';

export default function GuideMotion() {
  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const held = [...document.querySelectorAll<HTMLElement>('[data-rule]')].filter((el) => el.getBoundingClientRect().top > window.innerHeight * 0.9);
    held.forEach((el) => { el.dataset.waiting = ''; });
    const watcher = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((entry, i) => {
        const el = entry.target as HTMLElement;
        el.style.setProperty('--delay', `${i * 80}ms`); // sections that arrive together are ruled one after another
        delete el.dataset.waiting;
        watcher.unobserve(el);
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    held.forEach((el) => watcher.observe(el));
    return () => { watcher.disconnect(); held.forEach((el) => { delete el.dataset.waiting; el.style.removeProperty('--delay'); }); };
  }, []);
  return null;
}
