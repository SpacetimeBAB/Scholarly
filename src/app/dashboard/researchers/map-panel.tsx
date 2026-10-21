'use client';

import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { setWorkerUrl } from 'maplibre-gl';
import type { Map as MapLibreMap, LngLatBoundsLike } from 'maplibre-gl';
import { encodeGeohash, decodeGeohash } from '../../../lib/recommendations/geohash';
import type { ResearcherSummary } from '../../../lib/recommendations/types';
import { useResearchers } from './researchers-context';
import styles from '../dashboard.module.css';

const DEFAULT_STYLE = 'streets-v2';
const DEFAULT_CENTER: [number, number] = [-98, 39];
const CIRCLE_SOURCE = 'your-area-circle';
const INSTITUTION_SOURCE = 'institutions';
const CIRCLE_FILL = 'your-area-circle-fill';
const CIRCLE_LINE = 'your-area-circle-line';
const INSTITUTION_CIRCLES = 'institution-circles';
const INSTITUTION_LABELS = 'institution-count-labels';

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
      properties: { institutionId: id, name: institution.name, count: institution.count },
      geometry: { type: 'Point', coordinates: [institution.lng, institution.lat] },
    })),
  };
}

export default function MapPanel({ recommendations, visible = true }: { recommendations: ResearcherSummary[]; visible?: boolean }) {
  const { state, setInstitution, searchArea, backToSavedArea } = useResearchers();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const [message, setMessage] = useState('');
  const [styleWarning, setStyleWarning] = useState('');
  const [mapMoved, setMapMoved] = useState(false);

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
      const initialCenter = state.origin ? decodeGeohash(state.origin.geohash) : null;
      const createdMap = new maplibregl.Map({
        container: container as HTMLElement,
        style: styleUrl(selectedStyle),
        center: initialCenter ? [initialCenter.longitude, initialCenter.latitude] : DEFAULT_CENTER,
        zoom: initialCenter ? 8 : 3,
      });
      map = createdMap;
      mapRef.current = createdMap;
      createdMap.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      createdMap.on('error', () => {
        if (!cancelled) setMessage('Map tiles could not be loaded. The list is still available.');
      });
      createdMap.on('moveend', () => {
        const origin = state.origin ? decodeGeohash(state.origin.geohash) : null;
        if (!origin) return;
        const center = createdMap.getCenter();
        setMapMoved(Math.abs(center.lat - origin.latitude) > 0.12 || Math.abs(center.lng - origin.longitude) > 0.12);
      });
      createdMap.once('load', () => {
        if (cancelled) return;
        createdMap.addSource(CIRCLE_SOURCE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        createdMap.addSource(INSTITUTION_SOURCE, { type: 'geojson', data: institutionFeatures([]) });
        createdMap.addLayer({ id: CIRCLE_FILL, type: 'fill', source: CIRCLE_SOURCE, paint: { 'fill-color': '#3CAEA3', 'fill-opacity': 0.16 } });
        createdMap.addLayer({ id: CIRCLE_LINE, type: 'line', source: CIRCLE_SOURCE, paint: { 'line-color': '#1F7A72', 'line-width': 2 } });
        createdMap.addLayer({ id: INSTITUTION_CIRCLES, type: 'circle', source: INSTITUTION_SOURCE, paint: {
          'circle-color': ['case', ['==', ['get', 'institutionId'], state.selectedInstitutionId], '#1F7A72', '#19314B'],
          'circle-radius': 10,
          'circle-stroke-color': '#FFFFFF',
          'circle-stroke-width': 2,
        } });
        createdMap.addLayer({ id: INSTITUTION_LABELS, type: 'symbol', source: INSTITUTION_SOURCE, layout: {
          'text-field': ['to-string', ['get', 'count']],
          'text-size': 11,
          'text-allow-overlap': true,
        }, paint: { 'text-color': '#FFFFFF' } });
        createdMap.on('click', INSTITUTION_CIRCLES, (event) => {
          const feature = event.features?.[0];
          if (feature?.properties?.institutionId) setInstitution(String(feature.properties.institutionId));
        });
        createdMap.on('mouseenter', INSTITUTION_CIRCLES, () => { createdMap.getCanvas().style.cursor = 'pointer'; });
        createdMap.on('mouseleave', INSTITUTION_CIRCLES, () => { createdMap.getCanvas().style.cursor = ''; });
        updateMap();
      });
    }

    function updateMap() {
      const currentMap = mapRef.current;
      if (!currentMap || !currentMap.isStyleLoaded()) return;
      const circleSource = currentMap.getSource(CIRCLE_SOURCE) as maplibregl.GeoJSONSource | undefined;
      const institutionSource = currentMap.getSource(INSTITUTION_SOURCE) as maplibregl.GeoJSONSource | undefined;
      if (!circleSource || !institutionSource) return;
      institutionSource.setData(institutionFeatures(recommendations));
      if (!state.origin) {
        circleSource.setData({ type: 'FeatureCollection', features: [] });
        return;
      }
      const center = decodeGeohash(state.origin.geohash);
      circleSource.setData({ type: 'FeatureCollection', features: [circlePolygon(center.latitude, center.longitude, state.radiusKm)] });
      markerRef.current?.remove();
      markerRef.current = new maplibregl.Marker({ color: '#1F7A72' })
        .setLngLat([center.longitude, center.latitude])
        .setPopup(new maplibregl.Popup({ closeButton: false }).setText('Your area (approx.)'))
        .addTo(currentMap);
      currentMap.fitBounds(circleBounds(center.latitude, center.longitude, state.radiusKm), {
        padding: 32,
        duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500,
      });
    }

    void loadStyle();
    return () => {
      cancelled = true;
      markerRef.current?.remove();
      markerRef.current = null;
      map?.remove();
      mapRef.current = null;
    };
    // The map is intentionally created once; state updates are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const circleSource = map.getSource(CIRCLE_SOURCE) as maplibregl.GeoJSONSource | undefined;
    const institutionSource = map.getSource(INSTITUTION_SOURCE) as maplibregl.GeoJSONSource | undefined;
    if (!circleSource || !institutionSource) return;
    if (map.getLayer(INSTITUTION_CIRCLES)) {
      map.setPaintProperty(INSTITUTION_CIRCLES, 'circle-color', ['case', ['==', ['get', 'institutionId'], state.selectedInstitutionId ?? ''], '#1F7A72', '#19314B']);
    }
    institutionSource.setData(institutionFeatures(recommendations));
    if (state.origin) {
      const center = decodeGeohash(state.origin.geohash);
      circleSource.setData({ type: 'FeatureCollection', features: [circlePolygon(center.latitude, center.longitude, state.radiusKm)] });
      markerRef.current?.remove();
      markerRef.current = new maplibregl.Marker({ color: '#1F7A72' })
        .setLngLat([center.longitude, center.latitude])
        .setPopup(new maplibregl.Popup({ closeButton: false }).setText('Your area (approx.)'))
        .addTo(map);
    } else {
      circleSource.setData({ type: 'FeatureCollection', features: [] });
    }
  }, [recommendations, state.origin, state.radiusKm, state.selectedInstitutionId]);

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
    if (visible) mapRef.current?.resize();
  }, [visible]);

  function searchCurrentArea() {
    const map = mapRef.current;
    if (!map) return;
    const center = map.getCenter();
    searchArea(encodeGeohash(center.lat, center.lng, 5));
    setMapMoved(false);
  }

  const institutionCount = new Set(recommendations.map((item) => item.institution.id)).size;
  return <aside className={styles.mapPanel} aria-label="Map preview" data-institution-count={institutionCount} data-selected-institution={state.selectedInstitutionId ?? ''}>
    <div className={styles.mapHeader}>
      <div><p className={styles.cardEyebrow}>Map preview</p><h2>Places near you</h2></div>
      <div className={styles.mapActions}>
        {state.origin?.source === 'session' && <button className={styles.textButton} type="button" onClick={backToSavedArea}>Back to my area</button>}
        {mapMoved && <button className={styles.secondaryButton} type="button" onClick={searchCurrentArea}>Search this area</button>}
      </div>
      {styleWarning && <p className={styles.mapWarning}>{styleWarning}</p>}
    </div>
    {message && <p className={styles.mapMessage} role="status">{message}</p>}
    <div ref={containerRef} className={styles.mapCanvas} aria-label="Map showing your approximate area" />
  </aside>;
}
