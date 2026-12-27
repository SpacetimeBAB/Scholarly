'use client';

// The Earth scene from the login sketch: a swaying globe with papers flying off into space.
// Shared by the login screen and PaperLaunch (the profile "publish" moment).
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { ICE_PATH, LAND_PATH } from './coastlines';
import PaperIcon from './PaperIcon';
import styles from './Earth.module.css';

// Where each ambient paper flies: angle (degrees, 0 = right, -90 = up), trip length (s), head start (s), spin (deg).
// None fly near straight up: that sky belongs to titles ("Step into research").
const FLIGHTS = [
  { angle: -138, time: 9, delay: 0, spin: -28 },
  { angle: -32, time: 10, delay: 2.4, spin: 24 },
  { angle: -4, time: 8.5, delay: 5.1, spin: 12 },
  { angle: 182, time: 11, delay: 6.3, spin: -16 },
  { angle: 64, time: 12, delay: 3.7, spin: 9 },
  { angle: 34, time: 10.5, delay: 7.8, spin: 30 },
  { angle: 146, time: 9.5, delay: 1.3, spin: -22 },
];

// Position on a circle around the globe's centre, as a fraction of the globe's width.
const at = (angle: number, radius: number) => ({
  x: (Math.cos((angle * Math.PI) / 180) * radius).toFixed(3),
  y: (Math.sin((angle * Math.PI) / 180) * radius).toFixed(3),
});

export default function Earth({ children, className = '', backdrop, away = false }: {
  children?: ReactNode; className?: string;
  backdrop?: ReactNode; // drawn over the planet, under the content
  away?: boolean; // the planet and its papers fade out, leaving the backdrop
}) {
  const lean = useRef<HTMLDivElement>(null);

  // Makes the globe lean a little toward the mouse (skipped on touch screens and for reduced motion).
  useEffect(() => {
    if (!window.matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
    const move = (event: PointerEvent) => {
      const x = event.clientX / window.innerWidth - 0.5;
      const y = event.clientY / window.innerHeight - 0.5;
      if (lean.current) lean.current.style.transform = `translate(${x * 18}px, ${y * 14}px) rotate(${x * 3}deg)`;
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);

  return (
    <div className={`${styles.scene} ${className}`} data-away={away || undefined}>
      {/* Ambient papers leaving the planet */}
      <div className={styles.papers} aria-hidden="true">
        {FLIGHTS.map(({ angle, time, delay, spin }) => {
          const from = at(angle, 0.4);
          const to = at(angle, 0.86);
          const rest = at(angle, 0.58);
          return (
            <span key={angle} className={styles.flight} style={{
              '--x0': from.x, '--y0': from.y, '--x1': to.x, '--y1': to.y, '--xr': rest.x, '--yr': rest.y,
              '--spin': `${spin}deg`, animationDuration: `${time}s`, animationDelay: `-${delay}s`,
            } as CSSProperties}>
              <PaperIcon className={styles.icon} />
            </span>
          );
        })}
      </div>
      {/* The globe itself: leans with the mouse, sways as if in orbit */}
      <div ref={lean} className={styles.lean} aria-hidden="true">
        <svg className={styles.globe} viewBox="-4 -4 1008 1008" focusable="false">
          <circle cx="500" cy="500" r="500" className={styles.water} />
          <path d={ICE_PATH} className={styles.ice} />
          <path d={LAND_PATH} className={styles.land} />
          <circle cx="500" cy="500" r="500" className={styles.edge} />
        </svg>
      </div>
      {/* Drawn over the planet, so clouds can gather in front of it */}
      {backdrop}
      {children ? <div className={styles.content}>{children}</div> : null}
    </div>
  );
}
