'use client';

import { useEffect, useRef, useState } from 'react';
import { Map as MapLibreMap, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl';
import { CATEGORY_MAP, INDIA_VIEW, MAP_STYLES } from '@/lib/constants';
import type {
  FilterState,
  LiveTrainState,
  MapLayerState,
  Station,
  Train,
  TrainCategory,
} from '@/lib/types';

export interface MapCameraRequest {
  id: number;
  center: [number, number];
  zoom: number;
  pitch?: number;
  bearing?: number;
}

interface RailMapProps {
  isDark: boolean;
  stations: Station[];
  trains: Train[];
  liveStates: Map<string, LiveTrainState>;
  networkGeoJson: GeoJSON.FeatureCollection | null;
  layers: MapLayerState;
  filters: FilterState;
  selectedTrain: Train | null;
  selectedStation: Station | null;
  nearbyPin: { lat: number; lon: number; radiusKm: number } | null;
  pickPinMode: boolean;
  cameraRequest: MapCameraRequest | null;
  onSelectTrain: (trainNumber: string) => void;
  onSelectStation: (stationCode: string) => void;
  onPickNearbyPin: (lat: number, lon: number) => void;
  onZoomChange?: (zoom: number, bearing: number) => void;
  onMapReady?: (map: MapLibreMap | null) => void;
}

// Synchronously render crisp, high-visibility heading-rotated train marker icon to ImageData for MapLibre
function createTrainIconData(color: string): ImageData {
  const size = 56;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(size / 2, size / 2);

  // Subtle drop shadow for crisp lift over light & dark tiles
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.48)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;

  ctx.beginPath();
  ctx.moveTo(0, -21);
  ctx.lineTo(14, 13);
  ctx.lineTo(0, 6.5);
  ctx.lineTo(-14, 13);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();

  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  // Center headlamp dot
  ctx.beginPath();
  ctx.arc(0, -4.5, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  return ctx.getImageData(0, 0, size, size);
}

// Build a geographic circle polygon for Nearby radar radius
function buildCircleGeoJson(lat: number, lon: number, radiusKm: number): GeoJSON.FeatureCollection {
  const steps = 64;
  const coords: [number, number][] = [];
  const dLat = radiusKm / 111.32;
  const dLon = radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    coords.push([lon + Math.cos(a) * dLon, lat + Math.sin(a) * dLat]);
  }
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: { type: 'Polygon', coordinates: [coords] },
      },
    ],
  };
}

export function RailMap({
  isDark,
  stations,
  trains,
  liveStates,
  networkGeoJson,
  layers,
  filters,
  selectedTrain,
  selectedStation,
  nearbyPin,
  pickPinMode,
  cameraRequest,
  onSelectTrain,
  onSelectStation,
  onPickNearbyPin,
  onZoomChange,
  onMapReady,
}: RailMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [styleVersion, setStyleVersion] = useState(0);
  const [webglError, setWebglError] = useState<string | null>(null);

  const pickPinModeRef = useRef(pickPinMode);
  useEffect(() => {
    pickPinModeRef.current = pickPinMode;
  }, [pickPinMode]);

  const callbacksRef = useRef({ onSelectTrain, onSelectStation, onPickNearbyPin, onZoomChange, onMapReady });
  useEffect(() => {
    callbacksRef.current = { onSelectTrain, onSelectStation, onPickNearbyPin, onZoomChange, onMapReady };
  }, [onSelectTrain, onSelectStation, onPickNearbyPin, onZoomChange, onMapReady]);

  const isDarkRef = useRef(isDark);
  useEffect(() => {
    isDarkRef.current = isDark;
  }, [isDark]);

  const layersRef = useRef(layers);
  useEffect(() => {
    layersRef.current = layers;
  }, [layers]);

  const dataRef = useRef({ stations, networkGeoJson });
  useEffect(() => {
    dataRef.current = { stations, networkGeoJson };
  }, [stations, networkGeoJson]);

  // Register custom train sprite icons & custom data layers IMMEDIATELY on style.load
  // (never wait for map.on('load') which stalls on slow raster tiles/sprites)
  const setupOverlays = (map: MapLibreMap, dark: boolean) => {
    const curLayers = layersRef.current;
    // Add train category icons synchronously via canvas ImageData
    (Object.keys(CATEGORY_MAP) as TrainCategory[]).forEach((cat) => {
      const id = `train-icon-${cat}`;
      const color = dark ? CATEGORY_MAP[cat].darkColor : CATEGORY_MAP[cat].color;
      const data = createTrainIconData(color);
      if (map.hasImage(id)) {
        map.updateImage(id, data);
      } else {
        map.addImage(id, data, { pixelRatio: 2 });
      }
    });

    // Rail network overlay
    if (!map.getSource('rp-network')) {
      map.addSource('rp-network', {
        type: 'geojson',
        data: dataRef.current.networkGeoJson ?? { type: 'FeatureCollection', features: [] },
      });
    }
    if (!map.getLayer('rp-network-line')) {
      map.addLayer({
        id: 'rp-network-line',
        type: 'line',
        source: 'rp-network',
        layout: {
          visibility: curLayers.railNetwork ? 'visible' : 'none',
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': dark ? '#60a5fa' : '#334155',
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 4, dark ? 0.30 : 0.20, 8, dark ? 0.45 : 0.30],
          'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.0, 8, 1.9, 12, 2.5],
        },
      });
    }

    // Stations layer
    if (!map.getSource('rp-stations')) {
      map.addSource('rp-stations', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }
    if (!map.getLayer('rp-stations-circle')) {
      map.addLayer({
        id: 'rp-stations-circle',
        type: 'circle',
        source: 'rp-stations',
        layout: { visibility: layers.stations ? 'visible' : 'none' },
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            4,
            ['case', ['==', ['get', 'tier'], 1], 3.2, 0],
            6,
            ['case', ['==', ['get', 'tier'], 1], 4.4, ['==', ['get', 'tier'], 2], 2.5, 0],
            9,
            ['case', ['==', ['get', 'tier'], 1], 5.8, ['==', ['get', 'tier'], 2], 3.8, 2.4],
          ],
          'circle-color': dark ? '#e2e8f0' : '#0f172a',
          'circle-stroke-color': dark ? '#0f172a' : '#ffffff',
          'circle-stroke-width': 1.5,
          'circle-opacity': 0.86,
        },
      });
    }
    if (!map.getLayer('rp-stations-label')) {
      map.addLayer({
        id: 'rp-stations-label',
        type: 'symbol',
        source: 'rp-stations',
        minzoom: 5.2,
        layout: {
          visibility: layers.stations && layers.placeNames ? 'visible' : 'none',
          'text-field': ['get', 'code'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 10,
          'text-offset': [0, 1.15],
          'text-anchor': 'top',
          'text-optional': true,
        },
        paint: {
          'text-color': dark ? '#cbd5e1' : '#334155',
          'text-halo-color': dark ? '#0f172a' : '#ffffff',
          'text-halo-width': 1.4,
        },
      });
    }

    // Nearby radius ring
    if (!map.getSource('rp-nearby')) {
      map.addSource('rp-nearby', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }
    if (!map.getLayer('rp-nearby-fill')) {
      map.addLayer({
        id: 'rp-nearby-fill',
        type: 'fill',
        source: 'rp-nearby',
        paint: { 'fill-color': '#0066ff', 'fill-opacity': dark ? 0.14 : 0.09 },
      });
    }
    if (!map.getLayer('rp-nearby-stroke')) {
      map.addLayer({
        id: 'rp-nearby-stroke',
        type: 'line',
        source: 'rp-nearby',
        paint: {
          'line-color': dark ? '#60a5fa' : '#0066ff',
          'line-width': 2,
          'line-dasharray': [3, 2],
        },
      });
    }

    // Selected train route (travelled muted, remaining vivid)
    if (!map.getSource('rp-route-done')) {
      map.addSource('rp-route-done', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }
    if (!map.getSource('rp-route-rem')) {
      map.addSource('rp-route-rem', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }
    if (!map.getSource('rp-route-stops')) {
      map.addSource('rp-route-stops', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }
    if (!map.getLayer('rp-route-done-line')) {
      map.addLayer({
        id: 'rp-route-done-line',
        type: 'line',
        source: 'rp-route-done',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': dark ? '#64748b' : '#94a3b8', 'line-width': 4, 'line-opacity': 0.72 },
      });
    }
    if (!map.getLayer('rp-route-rem-glow')) {
      map.addLayer({
        id: 'rp-route-rem-glow',
        type: 'line',
        source: 'rp-route-rem',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': ['get', 'color'], 'line-width': 10, 'line-opacity': 0.28 },
      });
    }
    if (!map.getLayer('rp-route-rem-line')) {
      map.addLayer({
        id: 'rp-route-rem-line',
        type: 'line',
        source: 'rp-route-rem',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': ['get', 'color'], 'line-width': 4.5, 'line-opacity': 0.96 },
      });
    }
    if (!map.getLayer('rp-route-stops-circle')) {
      map.addLayer({
        id: 'rp-route-stops-circle',
        type: 'circle',
        source: 'rp-route-stops',
        paint: {
          'circle-radius': 4.5,
          'circle-color': '#ffffff',
          'circle-stroke-color': ['get', 'color'],
          'circle-stroke-width': 2.2,
        },
      });
    }

    // Live trains source + delay halo + rotating icon markers + number labels
    if (!map.getSource('rp-trains')) {
      map.addSource('rp-trains', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }
    if (!map.getLayer('rp-delay-halos')) {
      map.addLayer({
        id: 'rp-delay-halos',
        type: 'circle',
        source: 'rp-trains',
        layout: { visibility: layers.delayHalos ? 'visible' : 'none' },
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['get', 'delay'], 0, 0, 15, 10, 60, 22],
          'circle-color': [
            'step',
            ['get', 'delay'],
            'rgba(22,163,74,0)',
            10,
            'rgba(217,119,6,0.34)',
            30,
            'rgba(220,38,38,0.44)',
          ],
          'circle-blur': 0.65,
        },
      });
    }
    if (!map.getLayer('rp-trains-dot')) {
      map.addLayer({
        id: 'rp-trains-dot',
        type: 'circle',
        source: 'rp-trains',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 3.8, 7, 4.8, 10, 5.5],
          'circle-color': ['get', 'color'],
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 1.2,
          'circle-opacity': ['case', ['==', ['get', 'dimmed'], 1], 0.18, 0.85],
          'circle-stroke-opacity': ['case', ['==', ['get', 'dimmed'], 1], 0.15, 0.9],
        },
      });
    }
    if (!map.getLayer('rp-trains-icon')) {
      map.addLayer({
        id: 'rp-trains-icon',
        type: 'symbol',
        source: 'rp-trains',
        layout: {
          'icon-image': ['concat', 'train-icon-', ['get', 'category']],
          'icon-size': [
            'interpolate',
            ['linear'],
            ['zoom'],
            4,
            ['case', ['==', ['get', 'selected'], 1], 1.15, 0.64],
            7,
            ['case', ['==', ['get', 'selected'], 1], 1.28, 0.84],
            10,
            ['case', ['==', ['get', 'selected'], 1], 1.4, 1.02],
          ],
          'icon-rotate': ['get', 'heading'],
          'icon-rotation-alignment': 'map',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
        paint: {
          'icon-opacity': ['case', ['==', ['get', 'dimmed'], 1], 0.22, 1],
        },
      });
    }
    if (!map.getLayer('rp-trains-label')) {
      map.addLayer({
        id: 'rp-trains-label',
        type: 'symbol',
        source: 'rp-trains',
        minzoom: 6.2,
        layout: {
          'text-field': [
            'case',
            ['==', ['get', 'selected'], 1],
            ['concat', ['get', 'number'], ' · ≈', ['to-string', ['get', 'speed']], ' km/h'],
            ['get', 'number'],
          ],
          'text-font': ['Noto Sans Regular'],
          'text-size': ['case', ['==', ['get', 'selected'], 1], 11.5, 10],
          'text-offset': [0, 1.35],
          'text-anchor': 'top',
          'text-optional': true,
        },
        paint: {
          'text-color': dark ? '#f8fafc' : '#0f172a',
          'text-halo-color': dark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.92)',
          'text-halo-width': 1.6,
          'text-opacity': ['case', ['==', ['get', 'dimmed'], 1], 0.15, 1],
        },
      });
    }

    // Selected station halo
    if (!map.getSource('rp-selected-station')) {
      map.addSource('rp-selected-station', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }
    if (!map.getLayer('rp-selected-station-ring')) {
      map.addLayer({
        id: 'rp-selected-station-ring',
        type: 'circle',
        source: 'rp-selected-station',
        paint: {
          'circle-radius': 11,
          'circle-color': '#facc15',
          'circle-stroke-color': '#111827',
          'circle-stroke-width': 3,
        },
      });
    }

    // Optional 3D building extrusion layer
    if (map.getSource('openmaptiles') && !map.getLayer('rp-3d-buildings')) {
      try {
        map.addLayer({
          id: 'rp-3d-buildings',
          source: 'openmaptiles',
          'source-layer': 'building',
          type: 'fill-extrusion',
          minzoom: 13.5,
          layout: { visibility: curLayers.buildings3d ? 'visible' : 'none' },
          paint: {
            'fill-extrusion-color': dark ? '#334155' : '#cbd5e1',
            'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 12],
            'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
            'fill-extrusion-opacity': 0.72,
          },
        });
      } catch {
        // Style might not expose building layer
      }
    }
  };

  // Initialize MapLibre instance once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    try {
      // Point MapLibre v6 worker to static public ES module served with JS MIME type
      setWorkerUrl('/maplibre-gl-worker.js');
      const isDesktop = window.innerWidth >= 768;
      const map = new MapLibreMap({
        container: containerRef.current,
        style: isDark ? MAP_STYLES.dark : MAP_STYLES.light,
        // Shift center slightly west on desktop so India sits dead-center beside the 390px sidebar
        center: isDesktop ? [75.2, 22.1] : INDIA_VIEW.center,
        zoom: isDesktop ? 4.45 : 3.9,
        minZoom: 3.4,
        maxZoom: 16.5,
        attributionControl: { compact: true },
      });

      const mountOverlays = () => {
        if (!map.getSource('rp-trains')) {
          setupOverlays(map, isDarkRef.current);
          setStyleVersion((v) => v + 1);
        }
      };

      // Attach overlays IMMEDIATELY on style.load (do NOT wait for map.on('load') raster tile stalls!)
      map.on('style.load', mountOverlays);
      map.on('load', mountOverlays);
      if (map.isStyleLoaded()) {
        mountOverlays();
      }

      // Bind interaction handlers once on map instance
      map.on('click', (e) => {
        if (pickPinModeRef.current) {
          callbacksRef.current.onPickNearbyPin(e.lngLat.lat, e.lngLat.lng);
          return;
        }
        if (map.getLayer('rp-trains-icon') || map.getLayer('rp-trains-dot')) {
          const tLayers = ['rp-trains-icon', 'rp-trains-dot'].filter((id) => map.getLayer(id));
          const trainHits = map.queryRenderedFeatures(e.point, { layers: tLayers });
          if (trainHits.length > 0) {
            const num = trainHits[0].properties?.number;
            if (num) callbacksRef.current.onSelectTrain(String(num));
            return;
          }
        }
        if (map.getLayer('rp-stations-circle')) {
          const stHits = map.queryRenderedFeatures(e.point, { layers: ['rp-stations-circle'] });
          if (stHits.length > 0) {
            const code = stHits[0].properties?.code;
            if (code) callbacksRef.current.onSelectStation(String(code));
          }
        }
      });

      map.on('mousemove', (e) => {
        if (pickPinModeRef.current) {
          map.getCanvas().style.cursor = 'crosshair';
          return;
        }
        const queryLayers = ['rp-trains-icon', 'rp-trains-dot', 'rp-stations-circle'].filter((id) => map.getLayer(id));
        if (queryLayers.length === 0) return;
        const hits = map.queryRenderedFeatures(e.point, { layers: queryLayers });
        map.getCanvas().style.cursor = hits.length > 0 ? 'pointer' : '';
      });

      map.on('moveend', () => {
        callbacksRef.current.onZoomChange?.(map.getZoom(), map.getBearing());
      });

      mapRef.current = map;
      callbacksRef.current.onMapReady?.(map);

      return () => {
        map.remove();
        mapRef.current = null;
        callbacksRef.current.onMapReady?.(null);
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'WebGL map failed to initialize.';
      queueMicrotask(() => setWebglError(msg));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch light/dark basemap cleanly
  const prevDarkRef = useRef(isDark);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || prevDarkRef.current === isDark) return;
    prevDarkRef.current = isDark;
    map.setStyle(isDark ? MAP_STYLES.dark : MAP_STYLES.light);
    // style.load listener mounted at init will re-run setupOverlays with isDarkRef.current
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDark]);

  // Cursor hint when picking a Nearby pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = pickPinMode ? 'crosshair' : '';
  }, [pickPinMode]);

  // Sync camera flyTo requests
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !cameraRequest) return;
    map.flyTo({
      center: cameraRequest.center,
      zoom: cameraRequest.zoom,
      pitch: cameraRequest.pitch ?? 0,
      bearing: cameraRequest.bearing ?? 0,
      duration: 1100,
      essential: true,
    });
  }, [cameraRequest]);

  // Push rail network GeoJSON when loaded
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !networkGeoJson) return;
    const src = map.getSource('rp-network') as GeoJSONSource | undefined;
    if (src) {
      src.setData(networkGeoJson);
      map.triggerRepaint();
    }
  }, [networkGeoJson, styleVersion]);

  // Push stations GeoJSON
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const src = map.getSource('rp-stations') as GeoJSONSource | undefined;
    if (!src) return;
    src.setData({
      type: 'FeatureCollection',
      features: stations.map((s) => ({
        type: 'Feature',
        properties: { code: s.code, name: s.name, tier: s.tier },
        geometry: { type: 'Point', coordinates: [s.lon, s.lat] },
      })),
    });
    map.triggerRepaint();
  }, [stations, styleVersion]);

  // Sync layer visibility toggles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const setVis = (layerId: string, show: boolean) => {
      if (map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, 'visibility', show ? 'visible' : 'none');
      }
    };
    setVis('rp-network-line', layers.railNetwork);
    setVis('rp-stations-circle', layers.stations);
    setVis('rp-stations-label', layers.stations && layers.placeNames);
    setVis('rp-delay-halos', layers.delayHalos);
    setVis('rp-3d-buildings', layers.buildings3d);

    // Lazily mount optional Terrarium DEM hillshade only when toggled on
    if (layers.terrain && !map.getSource('terrarium-dem') && map.isStyleLoaded()) {
      map.addSource('terrarium-dem', {
        type: 'raster-dem',
        tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
        tileSize: 256,
        encoding: 'terrarium',
        maxzoom: 12,
      });
      map.addLayer(
        {
          id: 'rp-hillshade',
          type: 'hillshade',
          source: 'terrarium-dem',
          layout: { visibility: 'visible' },
          paint: {
            'hillshade-exaggeration': isDark ? 0.35 : 0.28,
            'hillshade-shadow-color': isDark ? '#020617' : '#64748b',
            'hillshade-highlight-color': isDark ? '#334155' : '#ffffff',
          },
        },
        map.getLayer('rp-network-line') ? 'rp-network-line' : undefined
      );
    } else {
      setVis('rp-hillshade', layers.terrain);
    }
  }, [layers, isDark, styleVersion]);

  // Push live train positions (GPU GeoJSON update — zero React DOM marker thrash!)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const src = map.getSource('rp-trains') as GeoJSONSource | undefined;
    if (!src) return;

    const catSet = new Set(filters.categories);
    const hasSelected = Boolean(selectedTrain);

    const features: GeoJSON.Feature[] = [];
    for (const t of trains) {
      if (!catSet.has(t.category)) continue;
      const st = liveStates.get(t.number);
      if (!st) continue;
      if (filters.movingOnly && !st.active) continue;
      if (st.active && st.speedKmh < filters.minSpeed && selectedTrain?.number !== t.number) continue;
      if (!st.active && selectedTrain?.number !== t.number) continue;

      const isSel = selectedTrain?.number === t.number;
      const catColor = isDark ? CATEGORY_MAP[t.category].darkColor : CATEGORY_MAP[t.category].color;
      features.push({
        type: 'Feature',
        properties: {
          number: t.number,
          name: t.name,
          category: t.category,
          color: catColor,
          heading: st.heading,
          speed: st.speedKmh,
          delay: st.delayMin,
          selected: isSel ? 1 : 0,
          dimmed: hasSelected && !isSel ? 1 : 0,
        },
        geometry: {
          type: 'Point',
          coordinates: [st.lon, st.lat],
        },
      });
    }

    src.setData({ type: 'FeatureCollection', features });
    map.triggerRepaint();
  }, [trains, liveStates, filters, selectedTrain, isDark, styleVersion]);

  // Push selected train route & stops highlight
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const doneSrc = map.getSource('rp-route-done') as GeoJSONSource | undefined;
    const remSrc = map.getSource('rp-route-rem') as GeoJSONSource | undefined;
    const stopsSrc = map.getSource('rp-route-stops') as GeoJSONSource | undefined;
    if (!doneSrc || !remSrc || !stopsSrc) return;

    if (!selectedTrain) {
      doneSrc.setData({ type: 'FeatureCollection', features: [] });
      remSrc.setData({ type: 'FeatureCollection', features: [] });
      stopsSrc.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    const st = liveStates.get(selectedTrain.number);
    const color = isDark
      ? CATEGORY_MAP[selectedTrain.category].darkColor
      : CATEGORY_MAP[selectedTrain.category].color;
    const idx = st ? Math.min(selectedTrain.coords.length - 1, Math.max(0, st.coordIndex)) : 0;
    const curPt: [number, number] = st ? [st.lon, st.lat] : selectedTrain.coords[0];

    const doneCoords = [...selectedTrain.coords.slice(0, idx + 1), curPt];
    const remCoords = [curPt, ...selectedTrain.coords.slice(idx + 1)];

    doneSrc.setData({
      type: 'FeatureCollection',
      features:
        doneCoords.length >= 2
          ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: doneCoords } }]
          : [],
    });

    remSrc.setData({
      type: 'FeatureCollection',
      features:
        remCoords.length >= 2
          ? [{ type: 'Feature', properties: { color }, geometry: { type: 'LineString', coordinates: remCoords } }]
          : [],
    });

    const stationLookup = new Map(stations.map((s) => [s.code, s]));
    const stopFeats: GeoJSON.Feature[] = [];
    for (const sp of selectedTrain.stops) {
      const stObj = stationLookup.get(sp.code);
      if (!stObj) continue;
      stopFeats.push({
        type: 'Feature',
        properties: { code: sp.code, name: sp.name, color },
        geometry: { type: 'Point', coordinates: [stObj.lon, stObj.lat] },
      });
    }
    stopsSrc.setData({ type: 'FeatureCollection', features: stopFeats });
  }, [selectedTrain, liveStates, stations, isDark, styleVersion]);

  // Selected station ring
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const src = map.getSource('rp-selected-station') as GeoJSONSource | undefined;
    if (!src) return;
    src.setData({
      type: 'FeatureCollection',
      features: selectedStation
        ? [
            {
              type: 'Feature',
              properties: { code: selectedStation.code },
              geometry: { type: 'Point', coordinates: [selectedStation.lon, selectedStation.lat] },
            },
          ]
        : [],
    });
  }, [selectedStation, styleVersion]);

  // Nearby pin radius polygon
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const src = map.getSource('rp-nearby') as GeoJSONSource | undefined;
    if (!src) return;
    src.setData(
      nearbyPin
        ? buildCircleGeoJson(nearbyPin.lat, nearbyPin.lon, nearbyPin.radiusKm)
        : { type: 'FeatureCollection', features: [] }
    );
  }, [nearbyPin, styleVersion]);

  if (webglError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[var(--surface-canvas)] p-6 text-center">
        <div className="glass-panel max-w-sm rounded-2xl p-6">
          <h2 className="text-base font-bold text-[var(--text-primary)]">WebGL Map Unavailable</h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Your browser or device could not initialize WebGL for the live radar map ({webglError}). You can still explore trains, schedules, and station boards from the sidebar.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-full w-full"
      aria-label="Interactive live Indian Railways map"
    />
  );
}
