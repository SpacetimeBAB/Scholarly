// Fades a section in the first time it is scrolled to. Anything already on screen or above it is left as it is.
import { useLayoutEffect, useRef } from 'react';

export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || el.getBoundingClientRect().top < window.innerHeight) return;
    el.dataset.waiting = '';
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      delete el.dataset.waiting;
      watcher.disconnect();
    }, { rootMargin: '0px 0px -15% 0px' });
    watcher.observe(el);
    return () => { watcher.disconnect(); delete el.dataset.waiting; };
  }, []);
  return ref;
}
