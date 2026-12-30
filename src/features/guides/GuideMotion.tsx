'use client';
// Plays the handout's scroll effects: passages, remarks, headings and table rows arrive once as they come into view (a quick fade and rise),
// and the hairline above each section is ruled in. Once arrived, everything stays fully dark; nothing dims again. Without this script,
// or with reduced motion, everything is simply there.
import { useLayoutEffect } from 'react';

export default function GuideMotion() {
  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const held = [...document.querySelectorAll<HTMLElement>('[data-rule], [data-arrive]')].filter((el) => el.getBoundingClientRect().top > window.innerHeight * 0.9);
    held.forEach((el) => { el.dataset.waiting = ''; });
    const watcher = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((entry, i) => {
        const el = entry.target as HTMLElement;
        el.style.setProperty('--delay', `${i * 90}ms`); // things that arrive together come one after another
        delete el.dataset.waiting;
        watcher.unobserve(el);
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    held.forEach((el) => watcher.observe(el));
    return () => { watcher.disconnect(); held.forEach((el) => { delete el.dataset.waiting; el.style.removeProperty('--delay'); }); };
  }, []);
  return null;
}
