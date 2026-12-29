'use client';

// TEMPORARY, remove before merging: shows in the middle of a test page what the browser reports about the screen.
import { useEffect, useState } from 'react';

export default function SizeReadout({ name }: { name: string }) {
  const [lines, setLines] = useState<string[]>([]);

  useEffect(() => {
    const read = () => setLines([
      name,
      `page width ${document.documentElement.clientWidth}`,
      `inner ${window.innerWidth} x ${window.innerHeight}`,
      `outer ${window.outerWidth} x ${window.outerHeight}`,
      `screen ${screen.width} x ${screen.height}`,
      `zoom ${window.visualViewport?.scale.toFixed(2)}`,
    ]);
    const timer = window.setInterval(read, 400);
    return () => window.clearInterval(timer);
  }, [name]);

  return (
    <>
      {/* Reaches both edges only if the page is as wide as the screen */}
      <div style={{ position: 'fixed', left: 0, right: 0, top: '40%', height: 10, zIndex: 999, background: '#d11', pointerEvents: 'none' }} />
      <pre style={{ position: 'fixed', left: '50%', top: '45%', transform: 'translateX(-50%)', zIndex: 999, margin: 0, padding: 12, background: '#fff', border: '2px solid #000', font: '16px/1.5 ui-monospace, monospace', pointerEvents: 'none' }}>{lines.join('\n')}</pre>
    </>
  );
}
