'use client';

// Figure 2 demo: a drawn map of South Florida. An arc runs to a researcher's university, the map zooms in, their profile appears.
import { useState } from 'react';
import { LAND, MAP } from './coast';
import Figure from './Figure';
import { SAVED_ON, YOU, researchers, type SavedResearcher } from './saved';
import { useDemo } from './useDemo';
import styles from './Story.module.css';

const HOLD = 90; // ticks spent on each researcher
const ZOOM_AT = 22; // the arc finishes first, then the map moves in
const PROFILE_AT = 32;
const SCALE = 3;
const DOTS = 28;

// Where a place falls on the map, in percent
const point = (p: { lat: number; lng: number }) => ({
  x: ((p.lng - MAP.west) / (MAP.east - MAP.west)) * 100,
  y: ((MAP.north - p.lat) / (MAP.north - MAP.south)) * 100,
});

// Dots along a curve from the student to the university
function arc(to: { x: number; y: number }) {
  const from = point(YOU);
  const bend = { x: (from.x + to.x) / 2 + (to.y - from.y) * 0.35, y: (from.y + to.y) / 2 - (to.x - from.x) * 0.35 };
  return Array.from({ length: DOTS }, (_, i) => {
    const t = (i + 1) / (DOTS + 1);
    const mix = (a: number, b: number, c: number) => (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t ** 2 * c;
    return { x: mix(from.x, bend.x, to.x), y: mix(from.y, bend.y, to.y) };
  });
}

export default function MapDemo({ number }: { number: number }) {
  const [box, demo] = useDemo(HOLD * researchers.length);
  const [picked, setPicked] = useState<SavedResearcher | null>(null);
  const turn = Math.min(researchers.length - 1, Math.floor(demo.tick / HOLD));
  const since = demo.tick - turn * HOLD;
  const chosen = picked ?? researchers[turn];
  if (!chosen) return null;
  const zoomed = picked !== null || since >= ZOOM_AT || demo.tick >= HOLD * researchers.length;
  const showProfile = picked !== null || since >= PROFILE_AT || demo.tick >= HOLD * researchers.length;

  // Zooming moves in on the university, left of centre to leave room for the profile, never past the map's edge
  const you = point(YOU);
  const target = point(chosen);
  const scale = zoomed ? SCALE : 1;
  const hold = (centre: number, at: number) => Math.min(0, Math.max(100 - 100 * scale, centre - at * scale));
  const shift = { x: hold(32, target.x), y: hold(50, target.y) };
  const place = (p: { x: number; y: number }) => ({ transform: `translate(${p.x * scale + shift.x}%, ${p.y * scale + shift.y}%)` });

  return (
    <Figure number={number} id="map-demo" title="Researchers and the map" box={box} demo={demo} onReplay={() => setPicked(null)}
      lead="See where researchers in your field are, what they have worked on, and how they match your goals."
      note={<>Saved example, {SAVED_ON}. Researchers can ask to be removed at help@bescholarly.org.</>}
    >
      <div className={styles.mapBox}>
      <div className={styles.map}>
        <svg className={styles.land} viewBox={`0 0 ${MAP.width} ${MAP.height}`} role="img" aria-label="Map of South Florida"
          style={{ transform: `translate(${shift.x}%, ${shift.y}%) scale(${scale})` }}>
          <path d={LAND} />
        </svg>
        {/* The arc: a fresh set of dots for each researcher, appearing one after another */}
        {arc(target).map((dot, i) => (
          <span key={`${chosen.id}-${i}`} className={styles.layer} style={place(dot)} aria-hidden="true">
            <i className={styles.arcDot} style={{ animationDelay: `${i * 28}ms` }} />
          </span>
        ))}
        <span className={styles.layer} style={place(you)}><i className={styles.you} /><span className={styles.pinLabel}>You · {YOU.name}</span></span>
        {researchers.map((r) => (
          <span key={r.id} className={styles.layer} style={place(point(r))}>
            <button type="button" className={styles.pin} aria-pressed={r.id === chosen.id} aria-label={`${r.name}, ${r.university}`} onClick={() => setPicked(r)} />
            <span className={styles.pinLabel} aria-hidden="true">{r.short}</span>
          </span>
        ))}
      </div>
        {showProfile && (
          <div key={chosen.id} className={styles.profile}>
            <p className={styles.rowTitle}>{chosen.name}</p>
            <p className={styles.meta}>{chosen.university}</p>
            <p className={styles.tags}>{chosen.fields.map((f) => <span key={f} className={styles.chip}>{f}</span>)}</p>
            <p className={styles.label}>Recent work</p>
            <ul className={styles.works}>{chosen.papers.map((p) => <li key={p.title}>{p.title} ({p.year})</li>)}</ul>
          </div>
        )}
      </div>
      <p className={styles.attribution}>Map data © OpenStreetMap contributors</p>
    </Figure>
  );
}
