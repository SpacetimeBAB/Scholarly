'use client';

import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { setWorkerUrl } from 'maplibre-gl';
import type { Map as MapLibreMap, LngLatBoundsLike } from 'maplibre-gl';
import { encodeGeohash } from '../../../lib/recommendations/geohash';
import type { ResearcherSummary } from '../../../lib/recommendations/types';
import { useResearchers } from './researchers-context';
import styles from '../dashboard.module.css';

const DEFAULT_STYLE = 'streets-v2';
const DEFAULT_CENTER: [number, number] = [-98, 39];
const CIRCLE_SOURCE = 'your-area-circle';
const LOCATION_SOURCE = 'your-area-marker';
const INSTITUTION_SOURCE = 'institutions';
const CIRCLE_FILL = 'your-area-circle-fill';
const CIRCLE_LINE = 'your-area-circle-line';
const LOCATION_MARKER = 'your-area-marker-layer';
const INSTITUTION_CIRCLES = 'institution-circles';
const INSTITUTION_LABELS = 'institution-name-labels';
const MAP_COLORS = { navy: '#19314B', tealInk: '#1F7A72', surface: '#FFFFFF', teal: '#3CAEA3' };

setWorkerUrl('/maplibre/maplibre-gl-worker.mjs');

function circlePolygon(latitude: number, longitude: number, radiusKm: number): GeoJSON.Feature<GeoJSON.Polygon> {
  const points: [number, number][] = [];
  const radiusLatitude = radiusKm / 111.32;
  const radiusLongitude = radiusKm / (111.32 * Math.cos(latitude * Math.PI / 180));
  for (let index = 0; index <= 64; index += 1) {
    const angle = (index / 64) * Math.PI * 2;
    points.push([longitude + Math.cos(angle) * radiusLongitude, latitude + Math.sin(angle) * radiusLatitude]);
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [points] } };
}

function locationFeature(center: { latitude: number; longitude: number }): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      properties: {},
      geometry: { type: 'Point', coordinates: [center.longitude, center.latitude] },
    }],
  };
}

function circleBounds(latitude: number, longitude: number, radiusKm: number): LngLatBoundsLike {
  const circle = circlePolygon(latitude, longitude, radiusKm).geometry.coordinates[0] as [number, number][];
  return circle.reduce((bounds, point) => bounds.extend(point), new maplibregl.LngLatBounds(circle[0], circle[0]));
}

function institutionFeatures(recommendations: ResearcherSummary[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  const grouped = new Map<string, { name: string; lng: number; lat: number; count: number }>();
  for (const recommendation of recommendations) {
    const { institution } = recommendation;
    const existing = grouped.get(institution.id);
    if (existing) existing.count += 1;
    else grouped.set(institution.id, { name: institution.name, lng: institution.lng, lat: institution.lat, count: 1 });
  }
  return {
    type: 'FeatureCollection',
    features: [...grouped.entries()].map(([id, institution]) => ({
      type: 'Feature',
      properties: { institutionId: id, researcherId: recommendations.find((item) => item.institution.id === id)?.id, name: institution.name, count: institution.count },
      geometry: { type: 'Point', coordinates: [institution.lng, institution.lat] },
    })),
  };
}

export default function MapPanel({ recommendations, visible = true }: { recommendations: ResearcherSummary[]; visible?: boolean }) {
  const { state, setInstitution, setHovered, searchArea, backToSavedArea } = useResearchers();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [message, setMessage] = useState('');
  const [styleWarning, setStyleWarning] = useState('');
  const [mapMoved, setMapMoved] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ left: number; top: number } | null>(null);
  const [hintVisible, setHintVisible] = useState(true);
  const [mapHomeFit, setMapHomeFit] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const initialFitRef = useRef(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setHintVisible(false), 10_000);
    return () => window.clearTimeout(timer);
  }, []);
  const stateRef = useRef(state);
  const recommendationsRef = useRef(recommendations);
  useEffect(() => {
    stateRef.current = state;
    recommendationsRef.current = recommendations;
  }, [state, recommendations]);

  useEffect(() => {
    const container = containerRef.current;
    const key = process.env.NEXT_PUBLIC_MAPTILER_KEY;
    if (!container || !key) {
      setMessage('The map is unavailable until a MapTiler key is configured.');
      return;
    }
    let cancelled = false;
    let map: MapLibreMap | null = null;
    const style = process.env.NEXT_PUBLIC_MAP_STYLE?.trim() || DEFAULT_STYLE;
    const styleUrl = (styleName: string) => `https://api.maptiler.com/maps/${styleName}/style.json?key=${key}`;

    async function loadStyle() {
      let selectedStyle = style;
      try {
        const response = await fetch(styleUrl(selectedStyle));
        if (!response.ok) throw new Error(`Style request returned ${response.status}.`);
      } catch {
        if (selectedStyle === DEFAULT_STYLE) {
          if (!cancelled) setMessage('The map style could not be loaded. The list is still available.');
          return;
        }
        selectedStyle = DEFAULT_STYLE;
        setStyleWarning('That map style could not be loaded. Showing the default map style.');
        try {
          const fallbackResponse = await fetch(styleUrl(DEFAULT_STYLE));
          if (!fallbackResponse.ok) throw new Error(`Fallback style request returned ${fallbackResponse.status}.`);
        } catch {
          if (!cancelled) setMessage('The map style could not be loaded. The list is still available.');
          return;
        }
      }
      if (cancelled) return;
      const initialCenter = stateRef.current.originCenter;
      const createdMap = new maplibregl.Map({
        container: container as HTMLElement,
        style: styleUrl(selectedStyle),
        center: initialCenter ? [initialCenter.longitude, initialCenter.latitude] : DEFAULT_CENTER,
        zoom: initialCenter ? 8 : 3,
        dragRotate: false,
        pitchWithRotate: false,
        touchZoomRotate: true,
      });
      map = createdMap;
      mapRef.current = createdMap;
      if (process.env.NODE_ENV !== 'production') (window as Window & { __map?: MapLibreMap }).__map = createdMap;
      createdMap.touchZoomRotate.disableRotation();
      createdMap.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      createdMap.on('error', () => {
        if (!cancelled) setMessage('Map tiles could not be loaded. The list is still available.');
      });
      createdMap.on('moveend', () => {
        setHintVisible(false);
        const currentState = stateRef.current;
        const origin = currentState.originCenter;
        if (!origin) return;
        const center = createdMap.getCenter();
        const distanceKm = Math.hypot(
          (center.lat - origin.latitude) * 111.32,
          (center.lng - origin.longitude) * 111.32 * Math.cos(origin.latitude * Math.PI / 180),
        );
        setMapMoved(distanceKm > currentState.radiusKm * 0.25);
        setContextMenu(null);
      });
      createdMap.on('contextmenu', (event) => {
        setHintVisible(false);
        event.preventDefault();
        setContextMenu({ left: event.point.x, top: event.point.y });
      });
      createdMap.on('click', () => setHintVisible(false));
      createdMap.on('styledata', () => {
        if (!cancelled) setMapReady(true);
      });
      createdMap.on('idle', () => {
        if (!cancelled) setMapReady(true);
      });
      createdMap.once('load', () => {
        if (cancelled) return;
        createdMap.addSource(CIRCLE_SOURCE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        createdMap.addSource(LOCATION_SOURCE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        createdMap.addSource(INSTITUTION_SOURCE, { type: 'geojson', data: institutionFeatures([]) });
        createdMap.addLayer({ id: CIRCLE_FILL, type: 'fill', source: CIRCLE_SOURCE, paint: { 'fill-color': '#3CAEA3', 'fill-opacity': 0.16 } });
        createdMap.addLayer({ id: CIRCLE_LINE, type: 'line', source: CIRCLE_SOURCE, paint: { 'line-color': '#1F7A72', 'line-width': 2 } });
        createdMap.addLayer({ id: LOCATION_MARKER, type: 'circle', source: LOCATION_SOURCE, paint: {
          'circle-color': MAP_COLORS.tealInk,
          'circle-radius': 8,
          'circle-stroke-color': MAP_COLORS.surface,
          'circle-stroke-width': 2,
        } });
        createdMap.addLayer({ id: INSTITUTION_CIRCLES, type: 'circle', source: INSTITUTION_SOURCE, paint: {
          'circle-color': ['case', ['==', ['get', 'institutionId'], state.selectedInstitutionId ?? ''], MAP_COLORS.tealInk, MAP_COLORS.navy],
          'circle-radius': ['case', ['==', ['get', 'institutionId'], ''], 10, 10],
          'circle-stroke-color': MAP_COLORS.surface,
          'circle-stroke-width': 2,
        } });
        const labelLayer = createdMap.getStyle().layers.find((layer) => layer.type === 'symbol' && 'text-font' in (layer.layout ?? {}));
        const textFont = labelLayer && labelLayer.layout && 'text-font' in labelLayer.layout
          ? (labelLayer.layout as Record<string, unknown>)['text-font'] as string[]
          : undefined;
        createdMap.addLayer({ id: INSTITUTION_LABELS, type: 'symbol', source: INSTITUTION_SOURCE, layout: {
          'text-field': ['get', 'name'],
          'text-size': 11,
          ...(textFont ? { 'text-font': textFont } : {}),
          'text-offset': [0, 1.4],
          'text-anchor': 'top',
          'text-allow-overlap': false,
          'symbol-sort-key': ['-', ['get', 'count']],
        }, paint: {
          'text-color': MAP_COLORS.navy,
          'text-halo-color': MAP_COLORS.surface,
          'text-halo-width': 1.5,
        } });
        createdMap.on('click', INSTITUTION_CIRCLES, (event) => {
          const feature = event.features?.[0];
          if (feature?.properties?.institutionId) setInstitution(String(feature.properties.institutionId));
        });
        createdMap.on('mouseenter', INSTITUTION_CIRCLES, (event) => {
          createdMap.getCanvas().style.cursor = 'pointer';
          const feature = event.features?.[0];
          const researcherId = feature?.properties?.researcherId
            ?? stateRef.current.recommendations.find((item) => item.institution.id === String(feature?.properties?.institutionId))?.id;
          if (researcherId) setHovered(String(researcherId));
        });
        createdMap.on('mouseleave', INSTITUTION_CIRCLES, () => { createdMap.getCanvas().style.cursor = ''; setHovered(null); });
        updateMap();
        setMapReady(true);
        const currentState = stateRef.current;
        const initialMapOrigin = currentState.origin ?? currentState.savedOrigin;
        if (initialMapOrigin && currentState.originCenter) {
          const center = currentState.originCenter;
          createdMap.fitBounds(circleBounds(center.latitude, center.longitude, currentState.radiusKm), {
            padding: 48,
            duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500,
          });
          initialFitRef.current = true;
        }
      });
    }

    function updateMap() {
      const currentMap = mapRef.current;
      if (!currentMap || !currentMap.isStyleLoaded()) return;
      const circleSource = currentMap.getSource(CIRCLE_SOURCE) as maplibregl.GeoJSONSource | undefined;
      const locationSource = currentMap.getSource(LOCATION_SOURCE) as maplibregl.GeoJSONSource | undefined;
      const institutionSource = currentMap.getSource(INSTITUTION_SOURCE) as maplibregl.GeoJSONSource | undefined;
      if (!circleSource || !locationSource || !institutionSource) return;
      institutionSource.setData(institutionFeatures(recommendationsRef.current));
      const currentOrigin = state.origin ?? state.savedOrigin;
      if (!currentOrigin) {
        circleSource.setData({ type: 'FeatureCollection', features: [] });
        locationSource.setData({ type: 'FeatureCollection', features: [] });
        if (process.env.NODE_ENV !== 'production') (window as Window & { __mapCircleReady?: boolean }).__mapCircleReady = false;
        return;
      }
      const center = state.originCenter;
      if (!center) return;
      circleSource.setData({ type: 'FeatureCollection', features: [circlePolygon(center.latitude, center.longitude, state.radiusKm)] });
      locationSource.setData(locationFeature(center));
      if (process.env.NODE_ENV !== 'production') (window as Window & { __mapCircleReady?: boolean }).__mapCircleReady = true;
    }

    void loadStyle();
    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
      if (process.env.NODE_ENV !== 'production') {
        const debugWindow = window as Window & { __map?: MapLibreMap };
        if (debugWindow.__map === map) delete debugWindow.__map;
      }
    };
    // The map is intentionally created once; state updates are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const syncLocation = () => {
      const circleSource = map.getSource(CIRCLE_SOURCE) as maplibregl.GeoJSONSource | undefined;
      const locationSource = map.getSource(LOCATION_SOURCE) as maplibregl.GeoJSONSource | undefined;
      if (!circleSource || !locationSource) return;
      const currentOrigin = stateRef.current.origin ?? stateRef.current.savedOrigin;
      if (!currentOrigin) {
        circleSource.setData({ type: 'FeatureCollection', features: [] });
        locationSource.setData({ type: 'FeatureCollection', features: [] });
        if (process.env.NODE_ENV !== 'production') (window as Window & { __mapCircleReady?: boolean }).__mapCircleReady = false;
        return;
      }
      const locationCenter = stateRef.current.originCenter;
      if (!locationCenter) return;
      circleSource.setData({ type: 'FeatureCollection', features: [circlePolygon(locationCenter.latitude, locationCenter.longitude, stateRef.current.radiusKm)] });
      locationSource.setData(locationFeature(locationCenter));
      if (process.env.NODE_ENV !== 'production') (window as Window & { __mapCircleReady?: boolean }).__mapCircleReady = true;
      if (currentOrigin.source === 'saved') {
        map.fitBounds(circleBounds(locationCenter.latitude, locationCenter.longitude, stateRef.current.radiusKm), {
          padding: 48,
          duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500,
        });
      }
    };
    if (!map.isStyleLoaded()) {
      map.once('load', syncLocation);
      return () => { map.off('load', syncLocation); };
    }
    const circleSource = map.getSource(CIRCLE_SOURCE) as maplibregl.GeoJSONSource | undefined;
    const institutionSource = map.getSource(INSTITUTION_SOURCE) as maplibregl.GeoJSONSource | undefined;
    if (!circleSource || !institutionSource) {
      map.once('idle', syncLocation);
      return () => { map.off('idle', syncLocation); };
    }
    if (map.getLayer(INSTITUTION_CIRCLES)) {
      const hoveredInstitutionId = state.hoveredResearcherId
        ? state.recommendations.find((item) => item.id === state.hoveredResearcherId)?.institution.id
        : null;
      map.setPaintProperty(INSTITUTION_CIRCLES, 'circle-color', [
        'case',
        ['==', ['get', 'institutionId'], state.selectedInstitutionId ?? ''], MAP_COLORS.tealInk,
        ['==', ['get', 'institutionId'], hoveredInstitutionId ?? ''], MAP_COLORS.tealInk,
        MAP_COLORS.navy,
      ]);
      map.setPaintProperty(INSTITUTION_CIRCLES, 'circle-radius', [
        'case',
        ['==', ['get', 'institutionId'], hoveredInstitutionId ?? ''], 13,
        10,
      ]);
    }
    institutionSource.setData(institutionFeatures(recommendations));
    syncLocation();
    if (state.origin?.source === 'saved' && !initialFitRef.current) {
      const center = state.originCenter;
      if (!center) return;
      map.fitBounds(circleBounds(center.latitude, center.longitude, state.radiusKm), {
        padding: 48,
        duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500,
      });
      initialFitRef.current = true;
    }
  }, [mapReady, recommendations, state.origin, state.originCenter, state.radiusKm, state.selectedInstitutionId, state.hoveredResearcherId, state.recommendations]);

  useEffect(() => {
    if (!mapHomeFit || !state.savedOrigin || !mapRef.current) return;
    const center = state.originCenter;
    if (!center) return;
    mapRef.current.fitBounds(circleBounds(center.latitude, center.longitude, state.radiusKm), {
      padding: 48,
      duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500,
    });
    queueMicrotask(() => setMapHomeFit(false));
  }, [mapHomeFit, state.savedOrigin, state.originCenter, state.radiusKm]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !state.selectedResearcherId) return;
    const selected = recommendations.find((item) => item.id === state.selectedResearcherId);
    if (!selected) return;
    map.flyTo({
      center: [selected.institution.lng, selected.institution.lat],
      duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500,
    });
  }, [recommendations, state.selectedResearcherId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!visible || !map) return;
    map.resize();
    const selected = state.selectedResearcherId
      ? recommendations.find((item) => item.id === state.selectedResearcherId)
      : null;
    if (selected) {
      const center: [number, number] = [selected.institution.lng, selected.institution.lat];
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) map.jumpTo({ center });
      else map.flyTo({ center, duration: 500 });
    }
  }, [visible, recommendations, state.selectedResearcherId]);

  useEffect(() => {
    if (!contextMenu) return;
    const closeMenu = (event: KeyboardEvent | MouseEvent) => {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return;
      if (event instanceof MouseEvent && (event.target as HTMLElement).closest('[role="menu"]')) return;
      setContextMenu(null);
    };
    document.addEventListener('keydown', closeMenu);
    document.addEventListener('click', closeMenu);
    return () => {
      document.removeEventListener('keydown', closeMenu);
      document.removeEventListener('click', closeMenu);
    };
  }, [contextMenu]);

  function searchCurrentArea() {
    const map = mapRef.current;
    if (!map) return;
    const center = map.getCenter();
    searchArea(encodeGeohash(center.lat, center.lng, 5));
    setMapMoved(false);
    setHintVisible(false);
  }

  function searchFromContextMenu() {
    const map = mapRef.current;
    if (!map || !contextMenu) return;
    const point = map.unproject([contextMenu.left, contextMenu.top]);
    searchArea(encodeGeohash(point.lat, point.lng, 5));
    setContextMenu(null);
    setHintVisible(false);
  }

  const filterInstitution = state.selectedInstitutionId
    ? state.recommendations.find((item) => item.institution.id === state.selectedInstitutionId)?.institution.name
    : null;
  const institutionCount = new Set(recommendations.map((item) => item.institution.id)).size;
  const testAttributes = process.env.NODE_ENV !== 'production'
    ? { 'data-origin': state.origin?.geohash ?? '' }
    : {};
  return <aside className={styles.mapPanel} aria-label="Map preview" data-institution-count={institutionCount} data-selected-institution={state.selectedInstitutionId ?? ''} {...testAttributes}>
    <div className={styles.mapHeader}>
      <div><p className={styles.cardEyebrow}>Map preview</p><h2>Places near you</h2></div>
      {styleWarning && <p className={styles.mapWarning}>{styleWarning}</p>}
    </div>
    {message && <p className={styles.mapMessage} role="status">{message}</p>}
    <div className={styles.mapStage}>
      <div ref={containerRef} className={styles.mapCanvas} aria-label="Map showing your approximate area" />
      <div className={styles.mapToolbar} role="toolbar" aria-label="Map controls">
        {mapMoved && <button className={styles.searchBtn} type="button" onClick={searchCurrentArea}>Search this area</button>}
        {state.savedOrigin && (state.origin?.geohash !== state.savedOrigin.geohash || mapMoved) && <button className={styles.secondaryButton} type="button" onClick={() => { backToSavedArea(); setMapHomeFit(true); }}>Back to my area</button>}
        {filterInstitution && <InstitutionFilterChip name={filterInstitution} onClear={() => setInstitution(null)} />}
      </div>
      {hintVisible && <p className={styles.mapHint}>Tip: right-click the map to search from a spot</p>}
      {contextMenu && <div className={styles.contextMenu} role="menu" style={{ left: contextMenu.left, top: contextMenu.top }}><button type="button" role="menuitem" onClick={searchFromContextMenu}>Search from here</button></div>}
    </div>
  </aside>;
}

export function InstitutionFilterChip({ name, onClear }: { name: string; onClear: () => void }) {
  return <span className={styles.institutionChip}>Showing: {name}<button type="button" aria-label={`Clear institution filter for ${name}`} onClick={onClear}>×</button></span>;
}
