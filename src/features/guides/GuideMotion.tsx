'use client';
// Plays a guide's motion: held-back passages light up the first time they are scrolled to, the contents list marks the section being
// read, and a thin line beside it fills as the page is read. Everything is complete HTML without this; reduced motion shows it all at once.
import { useEffect, useLayoutEffect } from 'react';

const TARGETS = '[data-reveal], [data-lit]';

export default function GuideMotion() {
  // Holds back what is below the fold, lets it in once (same idea as the About page)
  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const held = [...document.querySelectorAll<HTMLElement>(TARGETS)].filter((el) => el.getBoundingClientRect().top > window.innerHeight * 0.9);
    held.forEach((el) => { el.dataset.waiting = ''; });
    const watcher = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((entry, i) => {
        const el = entry.target as HTMLElement;
        if (i > 0) el.style.transitionDelay = `${i * 90}ms`; // passages that arrive together light one after another
        delete el.dataset.waiting;
        watcher.unobserve(el);
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    held.forEach((el) => watcher.observe(el));
    return () => { watcher.disconnect(); held.forEach((el) => { delete el.dataset.waiting; el.style.transitionDelay = ''; }); };
  }, []);

  // The contents list: which section is being read, and how far down the page the reader is
  useEffect(() => {
    const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-toc] a')];
    const sections = links.map((a) => document.getElementById(a.hash.slice(1))).filter((s): s is HTMLElement => !!s);
    const bar = document.querySelector<HTMLElement>('[data-progress]');
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.3;
      const current = sections.find((s) => s.getBoundingClientRect().bottom > line) ?? sections[sections.length - 1];
      links.forEach((a) => { if (current && a.hash === `#${current.id}`) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
      const total = document.documentElement.scrollHeight - window.innerHeight;
      bar?.style.setProperty('--read', String(total > 0 ? Math.min(1, Math.max(0, window.scrollY / total)) : 0));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); if (frame) cancelAnimationFrame(frame); };
  }, []);

  return null;
}
