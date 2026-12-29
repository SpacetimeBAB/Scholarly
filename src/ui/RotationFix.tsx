'use client';

// iPad Chrome can keep the old page width after the device is turned: the site stays as narrow as it was in portrait,
// with blank space beside it. This makes the browser measure the page again, and sets the width itself if it still will not.
import { useEffect } from 'react';

export const SETTLED = 'scholarly:rotated'; // sent once the page has its new width
const BASE = 'width=device-width, initial-scale=1';

export default function RotationFix() {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!meta || !window.matchMedia('(pointer: coarse)').matches) return;
    const landscape = () => screen.orientation?.type.startsWith('landscape') ?? Math.abs(Number(window.orientation)) === 90;
    // How wide a full-screen page is this way up (iPadOS may report the screen's sides unswapped)
    const side = () => (landscape() ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height));
    const fills = () => Math.abs(document.documentElement.clientWidth - side()) <= 24;

    // Only a page that filled the screen before is made to fill it again: split view is left to the browser
    let full = fills();
    let was = landscape();
    let timers: number[] = [];
    const later = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
    const turned = () => {
      if (landscape() === was) return;
      was = landscape();
      timers.forEach(window.clearTimeout);
      timers = [];
      // Holding the zoom for a moment makes the browser work out the width again; zooming is allowed again right after
      meta.content = `${BASE}, minimum-scale=1, maximum-scale=1`;
      later(100, () => { meta.content = BASE; });
      later(500, () => {
        if (full && !fills()) meta.content = `width=${side()}, initial-scale=1`;
        later(200, () => { full = fills(); window.dispatchEvent(new Event(SETTLED)); });
      });
    };
    window.addEventListener('orientationchange', turned);
    screen.orientation?.addEventListener('change', turned);
    return () => {
      timers.forEach(window.clearTimeout);
      window.removeEventListener('orientationchange', turned);
      screen.orientation?.removeEventListener('change', turned);
    };
  }, []);
  return null;
}
