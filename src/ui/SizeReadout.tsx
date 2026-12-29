'use client';

// TEMPORARY, remove before merging: with ?sizes=1 in the address, shows what the browser reports about the screen.
import { useEffect, useState } from 'react';

export default function SizeReadout() {
  const [lines, setLines] = useState<string[]>([]);

  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('sizes')) return;
    const read = () => {
      const root = document.documentElement;
      const stage = document.querySelector('section[aria-labelledby="story-title"] > div')?.getBoundingClientRect();
      setLines([
        `inner ${window.innerWidth} x ${window.innerHeight}`,
        `outer ${window.outerWidth} x ${window.outerHeight}`,
        `page width ${root.clientWidth}, scrolls ${root.scrollWidth}`,
        `visual ${Math.round(window.visualViewport?.width ?? 0)} x ${Math.round(window.visualViewport?.height ?? 0)} at ${window.visualViewport?.scale.toFixed(2)}`,
        `screen ${screen.width} x ${screen.height}`,
        `angle ${screen.orientation?.angle ?? window.orientation}, ${window.matchMedia('(orientation: landscape)').matches ? 'landscape' : 'portrait'}`,
        `held height ${root.style.getPropertyValue('--screen') || 'none'}`,
        stage ? `story top ${Math.round(stage.top)}, height ${Math.round(stage.height)}` : 'no story',
        document.querySelector<HTMLMetaElement>('meta[name="viewport"]')?.content ?? 'no viewport tag',
      ]);
    };
    const timer = window.setInterval(read, 400);
    return () => window.clearInterval(timer);
  }, []);

  if (!lines.length) return null;
  return <pre style={{ position: 'fixed', left: 8, bottom: 8, zIndex: 999, margin: 0, padding: 8, background: '#fff', border: '1px solid #000', font: '13px/1.4 ui-monospace, monospace', pointerEvents: 'none' }}>{lines.join('\n')}</pre>;
}
