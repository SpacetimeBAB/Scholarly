'use client';

// MapView: researchers on the left, a MapLibre/MapTiler map of their universities on the right.
// Clicking a university pin lists its researchers; clicking a researcher shows how far their university is.
import 'maplibre-gl/dist/maplibre-gl.css';
import * as maplibregl from 'maplibre-gl';
import { setWorkerUrl, type Map as MapLibreMap, type Marker } from 'maplibre-gl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { decodeGeohash } from '../../lib/recommendations/geohash';
import type { ResearcherSummary } from '../../lib/recommendations/types';
import type { StoredLocation } from '../../storage/preferences';
import { groupByUniversity, miles } from './helpers';
import styles from './Researchers.module.css';

setWorkerUrl('/maplibre/maplibre-gl-worker.mjs'); // worker file copied to public/ by `postinstall`
const STYLE = process.env.NEXT_PUBLIC_MAP_STYLE?.trim() || 'streets-v2';

export default function MapView({ researchers, location, selectedId, onSelect }: {
  researchers: ResearcherSummary[]; location: StoredLocation; selectedId: string | null; onSelect: (id: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markers = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [uniId, setUniId] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const groups = useMemo(() => groupByUniversity(researchers), [researchers]);
  const shown = uniId ? groups.find((g) => g.id === uniId)?.researchers ?? [] : researchers;
  const key = process.env.NEXT_PUBLIC_MAPTILER_KEY;
  const problem = key ? mapError : 'The map needs a MapTiler key, which is not set up yet. The list still works.';

  // Builds the map once, with a dot for the student's coarse area and one pin per university.
  useEffect(() => {
    const el = container.current;
    if (!el) return;
    if (!key) return;
    const home = decodeGeohash(location.geohash);
    const map = new maplibregl.Map({ container: el, style: `https://api.maptiler.com/maps/${STYLE}/style.json?key=${key}`, center: [home.longitude, home.latitude], zoom: 8, dragRotate: false });
    mapRef.current = map;
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.on('error', () => setMapError('Map tiles could not be loaded. The list still works.'));

    const created: Marker[] = [];
    const youDot = document.createElement('div');
    youDot.className = styles.you; youDot.title = `Near ${location.label}`;
    created.push(new maplibregl.Marker({ element: youDot }).setLngLat([home.longitude, home.latitude]).addTo(map));
    const bounds = new maplibregl.LngLatBounds([home.longitude, home.latitude], [home.longitude, home.latitude]);
    for (const g of groups) {
      const pin = document.createElement('button');
      pin.type = 'button'; pin.className = styles.pin; pin.textContent = String(g.researchers.length);
      pin.setAttribute('aria-label', `${g.name}, ${g.researchers.length} researcher${g.researchers.length === 1 ? '' : 's'}`);
      pin.addEventListener('click', () => setUniId((cur) => (cur === g.id ? null : g.id)));
      markers.current.set(g.id, pin);
      created.push(new maplibregl.Marker({ element: pin }).setLngLat([g.lng, g.lat]).addTo(map));
      bounds.extend([g.lng, g.lat]);
    }
    if (groups.length > 0) map.fitBounds(bounds, { padding: 60, maxZoom: 11, duration: 0 });
    const pins = markers.current;
    return () => { created.forEach((m) => m.remove()); pins.clear(); map.remove(); mapRef.current = null; };
  }, [groups, location, key]);

  // Highlights the selected university's pin.
  useEffect(() => {
    markers.current.forEach((pin, id) => pin.classList.toggle(styles.pinOn, id === uniId));
  }, [uniId, groups]);

  const uni = uniId ? groups.find((g) => g.id === uniId) : null;
  return (
    <div className={styles.people}>
      <div className={styles.listCol}>
        <p className={styles.label}>{uni ? uni.name : 'Researchers'}{uni && <> <button type="button" className={styles.linkButton} onClick={() => setUniId(null)}>Show all</button></>}</p>
        <ul className={styles.list}>
          {shown.map((r) => {
            const d = miles(r.distanceKm);
            return (
              <li key={r.id}>
                <button type="button" className={styles.row_} aria-current={selectedId === r.id ? 'true' : undefined}
                  onClick={() => { onSelect(r.id); setUniId(r.institution.id); mapRef.current?.flyTo({ center: [r.institution.lng, r.institution.lat], zoom: 11, duration: 600 }); }}>
                  <span className={styles.rowName}>{r.name}</span>
                  {d !== null && <span className={styles.distance}>{d} mi</span>}
                  <span className={styles.rowUni}>{r.institution.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div className={styles.mapCol}>
        <div ref={container} className={styles.map} role="region" aria-label="Map of universities" />
        {problem && <p role="alert" className={styles.mapNote}>{problem}</p>}
      </div>
    </div>
  );
}
