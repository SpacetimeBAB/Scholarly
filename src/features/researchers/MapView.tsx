'use client';

// MapView: the shared list on the left, a MapLibre/MapTiler map on the right with the search circle and university pins.
// A curved line draws from your area to the chosen researcher's university.
// Pin click filters the list to that university; "Search this area" and right-click move the search without saving it.
import 'maplibre-gl/dist/maplibre-gl.css';
import * as maplibregl from 'maplibre-gl';
import { setWorkerUrl, type GeoJSONSource, type Map as MapLibreMap } from 'maplibre-gl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ResearcherSummary } from '../../lib/recommendations/types';
import { decodeGeohash, distanceInKilometers, encodeGeohash } from '../../lib/recommendations/geohash';
import { arcPoints, circleRing, groupByUniversity, kmFromMiles, tileWarning } from './helpers';
import ResearcherList, { type ListProps } from './ResearcherList';
import styles from './Researchers.module.css';

setWorkerUrl('/maplibre/maplibre-gl-worker.mjs'); // worker file copied to public/ by `postinstall`
const STYLE = process.env.NEXT_PUBLIC_MAP_STYLE?.trim() || 'streets-v2';
const COLOR = { cobalt: '#2a4fb8', highlight: '#9aa0f7', blue: '#3052d6', white: '#ffffff' }; // map paint cannot read CSS tokens
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type Props = ListProps & {
  origin: string; // geohash the search is centred on
  customSpot: boolean;
  onSearchAt: (geohash: string) => void;
  onBackToMyArea: () => void;
  focusId: string | null; // university to centre on (from "Open in Map")
  filterId: string | null; // set only by clicking a pin
  onFilter: (next: string | null) => void;
  onOpenProfile: (researcher: ResearcherSummary) => void;
  linked?: { name: string; lat: number; lng: number } | null; // a grant's university, opened from a project page
};

export default function MapView({ origin, customSpot, onSearchAt, onBackToMyArea, focusId, filterId, onFilter, onOpenProfile, linked, ...list }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [moved, setMoved] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number; geohash: string } | null>(null);
  const groups = useMemo(() => groupByUniversity(list.researchers), [list.researchers]);
  const filtered = groups.find((g) => g.id === filterId);
  const key = process.env.NEXT_PUBLIC_MAPTILER_KEY;
  const problem = key ? mapError : 'The map needs a MapTiler key, which is not set up yet. The list still works.';
  const centre = useMemo(() => decodeGeohash(origin), [origin]);
  const radiusKm = kmFromMiles(list.radius);
  const live = useRef({ centre, radiusKm, filterId, onFilter });
  useEffect(() => { live.current = { centre, radiusKm, filterId, onFilter }; }, [centre, radiusKm, filterId, onFilter]);

  // Fits the whole search circle in view.
  const fitCircle = useCallback(() => {
    const ring = circleRing(live.current.centre.latitude, live.current.centre.longitude, live.current.radiusKm);
    const bounds = ring.reduce((b, point) => b.extend(point), new maplibregl.LngLatBounds(ring[0], ring[0]));
    mapRef.current?.fitBounds(bounds, { padding: 48, duration: still() ? 0 : 500 }, { fitted: true });
  }, []);

  // Shows your area and a university together, as close in as both allow.
  const fitArc = useCallback((lng: number, lat: number) => {
    const ring = arcPoints([live.current.centre.longitude, live.current.centre.latitude], [lng, lat]);
    const bounds = ring.reduce((b, point) => b.extend(point), new maplibregl.LngLatBounds(ring[0], ring[0]));
    mapRef.current?.fitBounds(bounds, { padding: 64, maxZoom: 11, duration: still() ? 0 : 600 }, { fitted: true });
  }, []);

  // Creates the map once with its empty layers; later changes only swap the data.
  useEffect(() => {
    const el = container.current;
    if (!el || !key) return;
    const { centre: c } = live.current;
    let map: MapLibreMap;
    try {
      map = new maplibregl.Map({ container: el, style: `https://api.maptiler.com/maps/${STYLE}/style.json?key=${key}`, center: [c.longitude, c.latitude], zoom: 7, dragRotate: false, pitchWithRotate: false });
    } catch {
      // No WebGL (old or locked-down device): say so instead of breaking the whole screen.
      queueMicrotask(() => setMapError('This browser cannot show the map. The list still works.'));
      return;
    }
    mapRef.current = map;
    if (process.env.NODE_ENV !== 'production') (window as Window & { __map?: MapLibreMap }).__map = map;
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    // One lost tile is normal, so warn only when the map truly cannot load: counted per round, judged once the map is idle.
    const TILES_FAILED = 'Map tiles could not be loaded. The list still works.';
    const ownSources = ['circle', 'you', 'universities', 'arc', 'arc-end', 'linked']; // local data, says nothing about the network
    let loaded = false;
    let showing = false;
    let arrived = 0;
    let failed = 0;
    let seenTile = false;
    const show = (on: boolean) => { showing = on; setMapError(on ? TILES_FAILED : null); };
    map.on('error', (event) => {
      const { tile, sourceId } = event as { tile?: unknown; sourceId?: string };
      if (tile) { if (!ownSources.includes(sourceId ?? '')) failed += 1; }
      else if (!loaded && !seenTile) show(true); // the style or tile list itself failed; cleared if tiles arrive anyway
    });
    map.on('data', (event) => {
      const { tile, sourceId } = event as { tile?: { state?: string }; sourceId?: string };
      if (tile?.state === 'loaded' && !ownSources.includes(sourceId ?? '')) { arrived += 1; seenTile = true; }
    });
    map.on('idle', () => {
      show(tileWarning(showing, arrived, failed));
      arrived = 0;
      failed = 0;
    });
    map.on('load', () => {
      loaded = true;
      const empty: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
      map.addSource('circle', { type: 'geojson', data: empty });
      map.addSource('you', { type: 'geojson', data: empty });
      map.addSource('universities', { type: 'geojson', data: empty });
      map.addSource('arc', { type: 'geojson', data: empty });
      map.addSource('arc-end', { type: 'geojson', data: empty });
      map.addSource('linked', { type: 'geojson', data: empty });
      map.addLayer({ id: 'circle-fill', type: 'fill', source: 'circle', paint: { 'fill-color': COLOR.highlight, 'fill-opacity': 0.14 } });
      map.addLayer({ id: 'circle-line', type: 'line', source: 'circle', paint: { 'line-color': COLOR.cobalt, 'line-width': 1.5 } });
      map.addLayer({ id: 'you', type: 'circle', source: 'you', paint: { 'circle-color': COLOR.blue, 'circle-radius': 6, 'circle-stroke-color': COLOR.white, 'circle-stroke-width': 2 } });
      map.addLayer({ id: 'arc', type: 'line', source: 'arc', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': COLOR.cobalt, 'line-width': 2.5 } });
      map.addLayer({ id: 'arc-ring', type: 'circle', source: 'arc-end', paint: { 'circle-opacity': 0, 'circle-stroke-color': COLOR.cobalt, 'circle-stroke-width': 2, 'circle-stroke-opacity': 0, 'circle-radius-transition': { duration: 0 }, 'circle-stroke-opacity-transition': { duration: 0 } } });
      map.addLayer({ id: 'linked', type: 'circle', source: 'linked', paint: { 'circle-color': COLOR.cobalt, 'circle-radius': 11, 'circle-stroke-color': COLOR.white, 'circle-stroke-width': 3 } });
      map.addLayer({ id: 'pins', type: 'circle', source: 'universities', paint: { 'circle-color': COLOR.cobalt, 'circle-radius': ['case', ['get', 'on'], 17, 14], 'circle-stroke-color': COLOR.white, 'circle-stroke-width': 2 } });
      // Count labels use whichever font the chosen map style already loads.
      const font = map.getStyle().layers.map((l) => (l.layout as Record<string, unknown> | undefined)?.['text-font']).find(Array.isArray) as string[] | undefined;
      map.addLayer({ id: 'pin-counts', type: 'symbol', source: 'universities', layout: { 'text-field': ['get', 'count'], 'text-size': 13, 'text-allow-overlap': true, ...(font ? { 'text-font': font } : {}) }, paint: { 'text-color': COLOR.white } });
      map.on('click', 'pins', (event) => {
        const id = event.features?.[0]?.properties?.id as string | undefined;
        if (id) live.current.onFilter(live.current.filterId === id ? null : id);
      });
      map.on('mouseenter', 'pins', () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'pins', () => { map.getCanvas().style.cursor = ''; });
      setReady(true);
    });
    // Offer "Search this area" once the view has moved more than a quarter of the radius from the search point.
    map.on('moveend', (event) => {
      if ((event as { fitted?: boolean }).fitted) { setMoved(false); return; } // the map just showed the whole circle
      if (!event.originalEvent) return; // ignore other moves the app made itself
      const view = map.getCenter().wrap();
      setMoved(distanceInKilometers(live.current.centre, { latitude: view.lat, longitude: view.lng }) > live.current.radiusKm * 0.25);
    });
    map.on('movestart', () => setMenu(null));
    // Right-click: offer to search from that point (only a coarse geohash leaves this handler).
    map.on('contextmenu', (event) => setMenu({ x: event.point.x, y: event.point.y, geohash: encodeGeohash(event.lngLat.lat, event.lngLat.wrap().lng, 5) }));
    map.on('click', () => setMenu(null));
    return () => { map.remove(); mapRef.current = null; };
  }, [key]);

  // Redraws the search circle and the centre dot as the slider or search point changes.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource('circle') as GeoJSONSource).setData({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [circleRing(centre.latitude, centre.longitude, radiusKm)] } });
    (map.getSource('you') as GeoJSONSource).setData({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [centre.longitude, centre.latitude] } });
    fitCircle();
  }, [ready, centre, radiusKm, fitCircle]);

  const selectedUni = list.researchers.find((r) => r.id === list.selectedId)?.institution.id ?? focusId;
  const target = groups.find((g) => g.id === (filterId ?? selectedUni)); // where the arc lands
  // A project page's university. If researchers are pinned there, that pin's spot is used so it is not marked twice.
  // A longer name only counts nearby, so another campus ("Indiana University Indianapolis") is not sent to the main one.
  const pinned = linked && groups.find((g) => {
    const km = distanceInKilometers({ latitude: g.lat, longitude: g.lng }, { latitude: linked.lat, longitude: linked.lng });
    const name = linked.name.toLowerCase();
    return km < 2 || name === g.name.toLowerCase() || (km < 15 && name.startsWith(g.name.toLowerCase()));
  });
  const spotLng = pinned?.lng ?? linked?.lng;
  const spotLat = pinned?.lat ?? linked?.lat;
  // Until a researcher or pin is picked, the arc lands on that university.
  const opening = linked && !filterId && !list.selectedId && !focusId ? { lng: spotLng!, lat: spotLat! } : null;
  const targetLng = opening?.lng ?? target?.lng;
  const targetLat = opening?.lat ?? target?.lat;

  // Marks and names that university, and frames it together with your area.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !linked || spotLng === undefined || spotLat === undefined) return;
    (map.getSource('linked') as GeoJSONSource).setData({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [spotLng, spotLat] } });
    const label = new maplibregl.Popup({ offset: 20, closeOnClick: false, focusAfterOpen: false }).setLngLat([spotLng, spotLat]).setText(linked.name).addTo(map);
    // After the search circle has been fitted, so this view wins. On phones the map sits under the list, so it is scrolled to.
    const timer = window.setTimeout(() => {
      fitArc(spotLng, spotLat);
      if (window.matchMedia('(max-width: 820px)').matches) container.current?.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' });
    }, 0);
    return () => { window.clearTimeout(timer); label.remove(); };
  }, [ready, linked, spotLng, spotLat, fitArc]);

  // Draws the arc to the chosen university, then a ring where it lands (all at once for reduced motion).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const line = map.getSource('arc') as GeoJSONSource;
    const end = map.getSource('arc-end') as GeoJSONSource;
    const nothing: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
    line.setData(nothing);
    end.setData(nothing);
    if (targetLng === undefined || targetLat === undefined) return;
    const points = arcPoints([centre.longitude, centre.latitude], [targetLng, targetLat]);
    const draw = (count: number) => line.setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: points.slice(0, count) } });
    if (still()) { draw(points.length); return; }
    let frame = 0;
    let started = 0;
    let drawn = 0;
    let landed = false;
    const DRAW = 700;
    const RING = 600;
    const tick = (now: number) => {
      started ||= now;
      const t = now - started;
      // The map is only given new data when the line actually grows, and the ring's spot just once
      const count = t < DRAW ? Math.max(2, Math.round((1 - (1 - t / DRAW) ** 5) * points.length)) : points.length;
      if (count !== drawn) { drawn = count; draw(count); }
      if (t >= DRAW) {
        const r = Math.min((t - DRAW) / RING, 1);
        if (!landed) { landed = true; end.setData({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: points[points.length - 1] } }); }
        map.setPaintProperty('arc-ring', 'circle-radius', 17 + 18 * r);
        map.setPaintProperty('arc-ring', 'circle-stroke-opacity', 1 - r);
      }
      if (t < DRAW + RING) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [ready, centre, targetLng, targetLat]);

  // Updates the university pins (one per university, with its researcher count).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource('universities') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: groups.map((g) => ({ type: 'Feature', properties: { id: g.id, count: String(g.researchers.length), on: g.id === filterId || g.id === selectedUni }, geometry: { type: 'Point', coordinates: [g.lng, g.lat] } })),
    });
  }, [ready, groups, filterId, selectedUni]);

  // Frames the university chosen with "Open in Map" together with your area.
  useEffect(() => {
    const opened = groups.find((g) => g.id === focusId);
    if (ready && opened) fitArc(opened.lng, opened.lat);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, focusId]);

  // Escape closes the right-click menu.
  useEffect(() => {
    if (!menu) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(null); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [menu]);

  const searchAt = (geohash: string) => { setMenu(null); setMoved(false); onFilter(null); onSearchAt(geohash); };

  return (
    <div className={`${styles.people} ${styles.mapGrid}`}>
      <ResearcherList
        {...list}
        onOpen={onOpenProfile}
        researchers={filtered ? filtered.researchers : list.researchers}
        heading={filtered && <>{filtered.name} <button type="button" className={styles.linkButton} onClick={() => onFilter(null)}>Show all</button></>}
        onSelect={(r) => { list.onSelect(r); fitArc(r.institution.lng, r.institution.lat); }}
      />
      <div className={styles.mapCol}>
        <div ref={container} className={styles.map} role="region" aria-label="Map of universities" />
        {ready && (moved || customSpot) && (
          <div className={styles.toolbar} role="toolbar" aria-label="Map search">
            {moved && <button type="button" className={styles.primary} onClick={() => { const c = mapRef.current!.getCenter().wrap(); searchAt(encodeGeohash(c.lat, c.lng, 5)); }}>Search this area</button>}
            {customSpot && <button type="button" className={styles.secondary} onClick={() => { setMoved(false); onFilter(null); onBackToMyArea(); }}>Back to my area</button>}
          </div>
        )}
        {menu && (
          <div className={styles.contextMenu} role="menu" style={{ left: `min(${menu.x}px, 100% - 170px)`, top: `min(${menu.y}px, 100% - 52px)` }}>
            <button type="button" role="menuitem" autoFocus onClick={() => searchAt(menu.geohash)}>Search from here</button>
          </div>
        )}
        {problem && <p role="alert" className={styles.mapNote}>{problem}</p>}
      </div>
    </div>
  );
}
