'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { ALL_CATEGORIES, INDIA_VIEW, TRAIN_CATEGORIES } from '@/lib/constants';
import { getIstNowMinutes, interpolateTrainState } from '@/lib/rail-engine';
import {
  loadPassport,
  loadRecentQueries,
  loadSaved,
  loadTheme,
  savePassport,
  saveRecentQueries,
  saveSaved,
  saveTheme,
} from '@/lib/storage';
import type {
  DatasetMeta,
  ExplorerTab,
  FilterState,
  LiveTrainState,
  MapLayerState,
  PassportJourney,
  SavedItems,
  SelectedEntity,
  Station,
  ThemeMode,
  Train,
  TrainCategory,
} from '@/lib/types';
import { ExplorerSidebar } from './ExplorerSidebar';
import { HudControls } from './HudControls';
import type { MapCameraRequest } from './RailMap';

// Code-split heavy WebGL bundles from SSR/initial paint (ECC react-performance!)
const RailMap = dynamic(() => import('./RailMap').then((m) => m.RailMap), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[var(--surface-canvas)]">
      <div className="glass-chip flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-[var(--text-primary)]">
        <span className="h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse" />
        Initializing radar map...
      </div>
    </div>
  ),
});

const Ride3DModal = dynamic(() => import('./Ride3DModal').then((m) => m.Ride3DModal), {
  ssr: false,
});

export function RailPulseApp() {
  const mapRef = useRef<MapLibreMap | null>(null);

  // Dataset state
  const [stations, setStations] = useState<Station[]>([]);
  const [trains, setTrains] = useState<Train[]>([]);
  const [networkGeoJson, setNetworkGeoJson] = useState<GeoJSON.FeatureCollection | null>(null);
  const [meta, setMeta] = useState<DatasetMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // IST Clock & Time-Travel simulation state (deterministic initial value for Next.js 16 prerender)
  const [minuteOfDay, setMinuteOfDay] = useState<number>(720);
  const [dayOffset, setDayOffset] = useState(0);
  const [isLiveClock, setIsLiveClock] = useState(true);
  const [simSpeed, setSimSpeed] = useState(1);
  const [isPlayingClock, setIsPlayingClock] = useState(true);

  // UI & Map state
  const [tab, setTab] = useState<ExplorerTab>('explore');
  const [selected, setSelected] = useState<SelectedEntity>(null);
  const [ride3DTrain, setRide3DTrain] = useState<Train | null>(null);
  const [cameraRequest, setCameraRequest] = useState<MapCameraRequest | null>(null);
  const [bearing, setBearing] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const [themeMode, setThemeMode] = useState<ThemeMode>('light');
  const [systemDark, setSystemDark] = useState(false);

  const [filters, setFilters] = useState<FilterState>({
    categories: ALL_CATEGORIES,
    movingOnly: true,
    minSpeed: 0,
  });

  const [layers, setLayers] = useState<MapLayerState>({
    railNetwork: true,
    stations: true,
    delayHalos: false,
    placeNames: true,
    terrain: false,
    buildings3d: false,
  });

  const [nearbyPin, setNearbyPin] = useState<{
    lat: number;
    lon: number;
    radiusKm: number;
    label: string;
  } | null>(null);
  const [pickPinMode, setPickPinMode] = useState(false);

  // Persisted client state (hydrated safely after mount)
  const [saved, setSaved] = useState<SavedItems>({ trains: [], stations: [] });
  const [passport, setPassport] = useState<PassportJourney[]>([]);
  const [recentQueries, setRecentQueries] = useState<string[]>([]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  // Hydrate localStorage & system color scheme
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    queueMicrotask(() => {
      setMinuteOfDay(getIstNowMinutes());
      setThemeMode(loadTheme());
      setSaved(loadSaved());
      setPassport(loadPassport());
      setRecentQueries(loadRecentQueries());
      setSystemDark(mq.matches);
    });
    const listener = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  const isDark = themeMode === 'dark' || (themeMode === 'system' && systemDark);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Parallel data load (ECC react-performance: zero waterfalls!)
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [stRes, trRes, nwRes, mtRes] = await Promise.all([
          fetch('/data/stations.json'),
          fetch('/data/trains.json'),
          fetch('/data/network.json'),
          fetch('/data/meta.json'),
        ]);
        if (!stRes.ok || !trRes.ok) throw new Error('Failed to load Indian Railways datasets.');
        const [stData, trData, nwData, mtData] = await Promise.all([
          stRes.json() as Promise<Station[]>,
          trRes.json() as Promise<Train[]>,
          nwRes.ok ? (nwRes.json() as Promise<GeoJSON.FeatureCollection>) : Promise.resolve(null),
          mtRes.ok ? (mtRes.json() as Promise<DatasetMeta>) : Promise.resolve(null),
        ]);
        if (cancelled) return;
        setStations(stData);
        setTrains(trData);
        setNetworkGeoJson(nwData);
        setMeta(mtData);
        setLoading(false);

        // Deep-link URL query check (?train=22436 or ?station=NDLS)
        const params = new URLSearchParams(window.location.search);
        const qTrain = params.get('train');
        const qStation = params.get('station');
        if (qTrain && trData.some((t) => t.number === qTrain)) {
          setSelected({ type: 'train', number: qTrain });
        } else if (qStation && stData.some((s) => s.code === qStation.toUpperCase())) {
          setSelected({ type: 'station', code: qStation.toUpperCase() });
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load railway data.');
          setLoading(false);
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // Keyboard shortcuts (`/` opens search, `Escape` closes current view)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        setSelected({ type: 'search' });
      } else if (e.key === 'Escape' && !ride3DTrain) {
        setSelected(null);
        setPickPinMode(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ride3DTrain]);

  // Smooth live IST / Time-Travel clock tick (1.5s interval balances crisp motion + low CPU)
  useEffect(() => {
    if (!isPlayingClock) return;
    const id = window.setInterval(() => {
      if (isLiveClock) {
        setMinuteOfDay(getIstNowMinutes());
      } else {
        setMinuteOfDay((prev) => {
          const next = prev + (simSpeed * 1.5) / 60;
          if (next >= 1440) {
            setDayOffset((d) => d + 1);
            return next - 1440;
          }
          return next;
        });
      }
    }, 1500);
    return () => window.clearInterval(id);
  }, [isLiveClock, isPlayingClock, simSpeed]);

  // Compute live interpolated states for all trains
  const { liveStates, activeCount, categoryCounts } = useMemo(() => {
    const map = new Map<string, LiveTrainState>();
    const counts = Object.fromEntries(TRAIN_CATEGORIES.map((c) => [c.id, 0])) as Record<
      TrainCategory,
      number
    >;
    let active = 0;
    for (const t of trains) {
      const st = interpolateTrainState(t, minuteOfDay, dayOffset);
      map.set(t.number, st);
      if (st.active) {
        active++;
        counts[t.category] = (counts[t.category] || 0) + 1;
      }
    }
    return { liveStates: map, activeCount: active, categoryCounts: counts };
  }, [trains, minuteOfDay, dayOffset]);

  const selectedTrain = useMemo(
    () => (selected?.type === 'train' ? trains.find((t) => t.number === selected.number) ?? null : null),
    [selected, trains]
  );
  const selectedStation = useMemo(
    () =>
      selected?.type === 'station' ? stations.find((s) => s.code === selected.code) ?? null : null,
    [selected, stations]
  );

  const flyTo = useCallback(
    (center: [number, number], zoom: number, pitch?: number, bearingVal?: number) => {
      setCameraRequest({ id: Date.now() + Math.random(), center, zoom, pitch, bearing: bearingVal });
    },
    []
  );

  const handleToggleCategory = useCallback((cat: TrainCategory) => {
    setFilters((prev) => {
      const exists = prev.categories.includes(cat);
      if (exists && prev.categories.length === 1) return prev;
      return {
        ...prev,
        categories: exists ? prev.categories.filter((c) => c !== cat) : [...prev.categories, cat],
      };
    });
  }, []);

  const handleToggleSaveTrain = useCallback(
    (num: string) => {
      setSaved((prev) => {
        const exists = prev.trains.includes(num);
        const next = {
          ...prev,
          trains: exists ? prev.trains.filter((x) => x !== num) : [num, ...prev.trains],
        };
        saveSaved(next);
        showToast(exists ? `Removed ${num} from Saved` : `Saved train ${num}`);
        return next;
      });
    },
    [showToast]
  );

  const handleToggleSaveStation = useCallback(
    (code: string) => {
      setSaved((prev) => {
        const exists = prev.stations.includes(code);
        const next = {
          ...prev,
          stations: exists ? prev.stations.filter((x) => x !== code) : [code, ...prev.stations],
        };
        saveSaved(next);
        showToast(exists ? `Removed ${code} from Saved` : `Saved station ${code}`);
        return next;
      });
    },
    [showToast]
  );

  const handleShare = useCallback(
    async (text: string) => {
      const url = new URL(window.location.href);
      if (selected?.type === 'train') {
        url.searchParams.set('train', selected.number);
        url.searchParams.delete('station');
      } else if (selected?.type === 'station') {
        url.searchParams.set('station', selected.code);
        url.searchParams.delete('train');
      }
      const shareStr = `${text} — ${url.toString()}`;
      try {
        await navigator.clipboard.writeText(shareStr);
        showToast('Share link copied to clipboard');
      } catch {
        showToast(text);
      }
    },
    [selected, showToast]
  );

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[var(--surface-canvas)]">
      {/* Full-bleed WebGL Live Radar Map */}
      <div className="absolute inset-0">
        <RailMap
          isDark={isDark}
          stations={stations}
          trains={trains}
          liveStates={liveStates}
          networkGeoJson={networkGeoJson}
          layers={layers}
          filters={filters}
          selectedTrain={selectedTrain}
          selectedStation={selectedStation}
          nearbyPin={nearbyPin}
          pickPinMode={pickPinMode}
          cameraRequest={cameraRequest}
          onMapReady={(m) => {
            mapRef.current = m;
          }}
          onSelectTrain={(num) => {
            setSelected({ type: 'train', number: num });
            const st = liveStates.get(num);
            if (st) flyTo([st.lon, st.lat], 7.0);
          }}
          onSelectStation={(code) => {
            setSelected({ type: 'station', code });
            const st = stations.find((s) => s.code === code);
            if (st) flyTo([st.lon, st.lat], 10.2);
          }}
          onPickNearbyPin={(lat, lon) => {
            setPickPinMode(false);
            setTab('nearby');
            setSelected(null);
            setNearbyPin({
              lat,
              lon,
              radiusKm: nearbyPin?.radiusKm ?? 50,
              label: `Pin (${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E)`,
            });
            showToast('Radar pin placed');
          }}
          onZoomChange={(_, b) => setBearing(b)}
        />
      </div>

      {/* Loading / Error Badge */}
      {loading && (
        <div className="pointer-events-none fixed left-1/2 top-16 z-40 -translate-x-1/2">
          <div className="glass-chip flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <span className="h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse" />
            Loading Indian Railways corridors...
          </div>
        </div>
      )}
      {loadError && (
        <div className="fixed left-1/2 top-16 z-40 -translate-x-1/2">
          <div className="glass-panel rounded-xl border-rose-500/40 px-4 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
            {loadError}
          </div>
        </div>
      )}

      {/* Pick-on-map Banner */}
      <AnimatePresence>
        {pickPinMode && (
          <motion.div
            key="pick-banner"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed left-1/2 top-16 z-40 -translate-x-1/2"
          >
            <div className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white shadow-lg">
              Click anywhere on the map to drop your Nearby pin
              <button
                onClick={() => setPickPinMode(false)}
                className="rounded-full bg-white/20 px-2 py-0.5 text-[10px]"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top/Bottom Floating HUD Controls */}
      <HudControls
        meta={meta}
        activeCount={activeCount}
        categoryCounts={categoryCounts}
        minuteOfDay={minuteOfDay}
        dayOffset={dayOffset}
        isLiveClock={isLiveClock}
        simSpeed={simSpeed}
        isPlayingClock={isPlayingClock}
        filters={filters}
        layers={layers}
        themeMode={themeMode}
        bearing={bearing}
        onChangeClock={(m, d) => {
          setIsLiveClock(false);
          setMinuteOfDay(m);
          setDayOffset(d);
        }}
        onSetSimSpeed={(spd) => {
          setIsLiveClock(false);
          setSimSpeed(spd);
          setIsPlayingClock(true);
        }}
        onTogglePlayClock={() => setIsPlayingClock((p) => !p)}
        onResetLiveClock={() => {
          setIsLiveClock(true);
          setDayOffset(0);
          setSimSpeed(1);
          setIsPlayingClock(true);
          setMinuteOfDay(getIstNowMinutes());
          showToast('Synced to live IST clock');
        }}
        onChangeFilters={setFilters}
        onToggleCategory={handleToggleCategory}
        onChangeLayers={setLayers}
        onChangeTheme={(mode) => {
          setThemeMode(mode);
          saveTheme(mode);
        }}
        onResetIndiaView={() => flyTo(INDIA_VIEW.center, INDIA_VIEW.zoom, 0, 0)}
        onFaceNorth={() => mapRef.current?.easeTo({ bearing: 0, pitch: 0, duration: 600 })}
        onZoomIn={() => mapRef.current?.zoomIn({ duration: 300 })}
        onZoomOut={() => mapRef.current?.zoomOut({ duration: 300 })}
      />

      {/* Left Floating Glass Explorer (Desktop) / Bottom Sheet (Mobile) */}
      <ExplorerSidebar
        trains={trains}
        stations={stations}
        liveStates={liveStates}
        minuteOfDay={minuteOfDay}
        dayOffset={dayOffset}
        tab={tab}
        selected={selected}
        saved={saved}
        passport={passport}
        recentQueries={recentQueries}
        nearbyPin={nearbyPin}
        pickPinMode={pickPinMode}
        onChangeTab={setTab}
        onSelect={setSelected}
        onToggleSaveTrain={handleToggleSaveTrain}
        onToggleSaveStation={handleToggleSaveStation}
        onAddJourney={(j) => {
          const next = [j, ...passport];
          setPassport(next);
          savePassport(next);
          showToast(`Stamped ${j.trainNumber} to Rail Passport`);
        }}
        onRemoveJourney={(id) => {
          const next = passport.filter((x) => x.id !== id);
          setPassport(next);
          savePassport(next);
        }}
        onSaveRecent={(q) => {
          const next = [q, ...recentQueries.filter((x) => x !== q)].slice(0, 6);
          setRecentQueries(next);
          saveRecentQueries(next);
        }}
        onClearRecent={() => {
          setRecentQueries([]);
          saveRecentQueries([]);
        }}
        onFlyTo={flyTo}
        onOpenRide3D={(t) => setRide3DTrain(t)}
        onSetNearbyPin={setNearbyPin}
        onSetPickPinMode={setPickPinMode}
        onShare={handleShare}
        onEnableDelayHalos={() => {
          setLayers((prev) => ({ ...prev, delayHalos: true }));
          flyTo(INDIA_VIEW.center, 4.6, 0, 0);
          showToast('Delay glow halos enabled on map');
        }}
      />

      {/* Fullscreen Three.js Ride 3D Modal */}
      <AnimatePresence>
        {ride3DTrain && (
          <Ride3DModal
            key={`ride-${ride3DTrain.number}`}
            train={ride3DTrain}
            liveState={
              liveStates.get(ride3DTrain.number) ?? {
                number: ride3DTrain.number,
                active: true,
                lon: ride3DTrain.coords[0][0],
                lat: ride3DTrain.coords[0][1],
                heading: 0,
                speedKmh: ride3DTrain.avgSpeed,
                delayMin: 0,
                progress: 0.25,
                status: 'running',
                nextStop: ride3DTrain.stops[1] ?? null,
                prevStop: ride3DTrain.stops[0] ?? null,
                etaNextMin: 18,
                coordIndex: 0,
              }
            }
            minuteOfDay={minuteOfDay}
            onClose={() => setRide3DTrain(null)}
          />
        )}
      </AnimatePresence>

      {/* Subtle Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="pointer-events-none fixed bottom-16 left-1/2 z-50 -translate-x-1/2"
          >
            <div className="rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xl dark:bg-white dark:text-slate-900">
              {toast}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
