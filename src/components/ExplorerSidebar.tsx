'use client';

import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  Bookmark,
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crosshair,
  Flame,
  MapPin,
  Search,
  Shuffle,
  Ticket,
  X,
  Gauge,
} from 'lucide-react';
import {
  CATEGORY_MAP,
  CITY_PRESETS,
  NEARBY_PRESETS,
  SCENIC_STORIES,
} from '@/lib/constants';
import { springs } from '@/lib/motion-tokens';
import { findNearbyTrains } from '@/lib/rail-engine';
import type {
  ExplorerTab,
  LiveTrainState,
  PassportJourney,
  SavedItems,
  SelectedEntity,
  Station,
  Train,
} from '@/lib/types';
import { cn } from '@/lib/utils';
import {
  BetweenStationsView,
  FeaturedTrainCard,
  MysteryStationView,
  RailPassportView,
  SearchAskView,
  StationDetailView,
  TrainDetailView,
} from './ExplorerSubViews';

interface ExplorerSidebarProps {
  trains: Train[];
  stations: Station[];
  liveStates: Map<string, LiveTrainState>;
  minuteOfDay: number;
  dayOffset: number;
  tab: ExplorerTab;
  selected: SelectedEntity;
  saved: SavedItems;
  passport: PassportJourney[];
  recentQueries: string[];
  nearbyPin: { lat: number; lon: number; radiusKm: number; label: string } | null;
  pickPinMode: boolean;
  onChangeTab: (t: ExplorerTab) => void;
  onSelect: (e: SelectedEntity) => void;
  onToggleSaveTrain: (num: string) => void;
  onToggleSaveStation: (code: string) => void;
  onAddJourney: (j: PassportJourney) => void;
  onRemoveJourney: (id: string) => void;
  onSaveRecent: (q: string) => void;
  onClearRecent: () => void;
  onFlyTo: (center: [number, number], zoom: number, pitch?: number, bearing?: number) => void;
  onOpenRide3D: (train: Train) => void;
  onSetNearbyPin: (pin: { lat: number; lon: number; radiusKm: number; label: string } | null) => void;
  onSetPickPinMode: (v: boolean) => void;
  onShare: (text: string) => void;
  onEnableDelayHalos: () => void;
}

export function ExplorerSidebar({
  trains,
  stations,
  liveStates,
  minuteOfDay,
  dayOffset,
  tab,
  selected,
  saved,
  passport,
  recentQueries,
  nearbyPin,
  pickPinMode,
  onChangeTab,
  onSelect,
  onToggleSaveTrain,
  onToggleSaveStation,
  onAddJourney,
  onRemoveJourney,
  onSaveRecent,
  onClearRecent,
  onFlyTo,
  onOpenRide3D,
  onSetNearbyPin,
  onSetPickPinMode,
  onShare,
  onEnableDelayHalos,
}: ExplorerSidebarProps) {
  const [storyIdx, setStoryIdx] = useState(0);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [nearbyBucket, setNearbyBucket] = useState<'all' | 'just_passed' | 'coming_up'>('all');

  const activeStory = SCENIC_STORIES[storyIdx % SCENIC_STORIES.length];

  const featuredTrains = useMemo(() => {
    const activePremium = trains.filter(
      (t) =>
        (t.category === 'vande_bharat' || t.category === 'rajdhani' || t.category === 'shatabdi') &&
        liveStates.get(t.number)?.active
    );
    const pool = activePremium.length >= 5 ? activePremium : trains.slice(0, 12);
    return pool.slice(0, 5);
  }, [trains, liveStates]);

  const nearbyResult = useMemo(() => {
    if (!nearbyPin) return null;
    return findNearbyTrains(trains, liveStates, nearbyPin.lat, nearbyPin.lon, nearbyPin.radiusKm);
  }, [nearbyPin, trains, liveStates]);

  const filteredNearby = useMemo(() => {
    if (!nearbyResult) return [];
    if (nearbyBucket === 'all') return nearbyResult.matches;
    return nearbyResult.matches.filter((m) => m.bucket === nearbyBucket);
  }, [nearbyResult, nearbyBucket]);

  const selectedTrainObj =
    selected?.type === 'train' ? trains.find((t) => t.number === selected.number) ?? null : null;
  const selectedStationObj =
    selected?.type === 'station' ? stations.find((s) => s.code === selected.code) ?? null : null;

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setGeoMessage('Geolocation is not supported in this browser. Pick a preset or pin on the map.');
      return;
    }
    setGeoMessage('Requesting on-device location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoMessage(null);
        const { latitude, longitude } = pos.coords;
        onSetNearbyPin({ lat: latitude, lon: longitude, radiusKm: 50, label: 'My location' });
        onFlyTo([longitude, latitude], 8.6);
      },
      () => {
        setGeoMessage('Location permission denied. Tap a station preset below or choose a pin on the map.');
      },
      { timeout: 6000 }
    );
  };

  const handleSurpriseMe = () => {
    const active = trains.filter((t) => liveStates.get(t.number)?.active);
    const pool = active.length > 0 ? active : trains;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) {
      const st = liveStates.get(pick.number);
      onSelect({ type: 'train', number: pick.number });
      if (st) onFlyTo([st.lon, st.lat], 7.4, 24);
      setMobileExpanded(true);
    }
  };

  // Determine whether drawer should expand automatically on mobile
  const isSheetOpen = mobileExpanded || selected !== null;

  return (
    <aside
      aria-label="Train explorer"
      className={cn(
        'fixed z-20 flex flex-col glass-panel overflow-hidden transition-[height,transform] duration-300 ease-out',
        // Desktop floating left panel
        'md:left-4 md:top-[76px] md:bottom-4 md:w-[390px] md:rounded-[22px] md:h-auto',
        // Mobile draggable-style bottom sheet
        'inset-x-2 bottom-2 rounded-[22px] md:inset-x-auto',
        isSheetOpen ? 'h-[66vh] md:h-auto' : 'h-[208px] md:h-auto'
      )}
    >
      {/* Mobile Sheet Handle */}
      <button
        onClick={() => setMobileExpanded((e) => !e)}
        className="flex md:hidden w-full items-center justify-center py-2 shrink-0"
        aria-label={isSheetOpen ? 'Collapse panel' : 'Expand panel'}
      >
        <span className="h-1 w-10 rounded-full bg-[var(--border-strong)]" />
      </button>

      {/* Top Search Trigger Bar (visible when on root tabs) */}
      {selected === null && (
        <div className="px-3.5 pb-2.5 pt-1 md:pt-3.5 shrink-0 space-y-2.5">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onSelect({ type: 'search' });
                setMobileExpanded(true);
              }}
              className="rp-btn flex flex-1 items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-left text-xs font-medium text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="truncate">Search or ask the map</span>
            </button>
            <button
              onClick={() => {
                onSelect({ type: 'between' });
                setMobileExpanded(true);
              }}
              title="Trains between stations"
              aria-label="Trains between stations"
              className="rp-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
          </div>

          {/* Primary Tabs */}
          <div className="relative grid grid-cols-3 border-b border-[var(--border-subtle)]">
            {(
              [
                { id: 'explore', label: 'Explore', icon: Compass },
                { id: 'nearby', label: 'Nearby', icon: Crosshair },
                { id: 'saved', label: 'Saved', icon: Bookmark },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => onChangeTab(t.id)}
                  className={cn(
                    'rp-btn relative flex items-center justify-center gap-1.5 pb-2.5 pt-1 text-xs font-semibold',
                    active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                  {active && (
                    <motion.span
                      layoutId="explorer-tab-underline"
                      transition={springs.snappy}
                      className="absolute inset-x-3 bottom-0 h-[2.5px] rounded-full bg-[var(--accent)]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Scrollable Body */}
      <div className="rp-scroll flex-1 overflow-y-auto px-3.5 pb-4 pt-2">
        <AnimatePresence mode="wait">
          {/* SUB-VIEWS */}
          {selected?.type === 'train' && selectedTrainObj ? (
            <motion.div
              key={`train-${selectedTrainObj.number}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              <TrainDetailView
                train={selectedTrainObj}
                liveState={
                  liveStates.get(selectedTrainObj.number) ?? {
                    number: selectedTrainObj.number,
                    active: false,
                    lon: selectedTrainObj.coords[0][0],
                    lat: selectedTrainObj.coords[0][1],
                    heading: 0,
                    speedKmh: 0,
                    delayMin: 0,
                    progress: 0,
                    status: 'upcoming',
                    nextStop: selectedTrainObj.stops[1] ?? null,
                    prevStop: selectedTrainObj.stops[0] ?? null,
                    etaNextMin: null,
                    coordIndex: 0,
                  }
                }
                isSaved={saved.trains.includes(selectedTrainObj.number)}
                onToggleSave={() => onToggleSaveTrain(selectedTrainObj.number)}
                onBack={() => onSelect(null)}
                onOpenRide3D={() => onOpenRide3D(selectedTrainObj)}
                onSelectStation={(code) => {
                  const st = stations.find((s) => s.code === code);
                  onSelect({ type: 'station', code });
                  if (st) onFlyTo([st.lon, st.lat], 10.5);
                }}
                onShare={() => onShare(`Tracking ${selectedTrainObj.number} ${selectedTrainObj.name} on RailPulse`)}
              />
            </motion.div>
          ) : selected?.type === 'station' && selectedStationObj ? (
            <motion.div
              key={`station-${selectedStationObj.code}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              <StationDetailView
                station={selectedStationObj}
                trains={trains}
                minuteOfDay={minuteOfDay}
                dayOffset={dayOffset}
                isSaved={saved.stations.includes(selectedStationObj.code)}
                onToggleSave={() => onToggleSaveStation(selectedStationObj.code)}
                onBack={() => onSelect(null)}
                onSelectTrain={(num) => {
                  onSelect({ type: 'train', number: num });
                  const st = liveStates.get(num);
                  if (st) onFlyTo([st.lon, st.lat], 7.0);
                }}
                onOpenNearbyHere={() => {
                  onSetNearbyPin({
                    lat: selectedStationObj.lat,
                    lon: selectedStationObj.lon,
                    radiusKm: 50,
                    label: `${selectedStationObj.name} (${selectedStationObj.code})`,
                  });
                  onChangeTab('nearby');
                  onSelect(null);
                  onFlyTo([selectedStationObj.lon, selectedStationObj.lat], 8.6);
                }}
                onOpenBetweenFrom={() =>
                  onSelect({ type: 'between', fromCode: selectedStationObj.code })
                }
                onShare={() =>
                  onShare(`Live board for ${selectedStationObj.name} (${selectedStationObj.code}) on RailPulse`)
                }
              />
            </motion.div>
          ) : selected?.type === 'search' || selected?.type === 'ask' ? (
            <motion.div
              key={`search-${selected.type === 'ask' ? selected.query : 'open'}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              <SearchAskView
                initialQuery={selected.type === 'ask' ? selected.query : ''}
                trains={trains}
                stations={stations}
                liveStates={liveStates}
                recentQueries={recentQueries}
                onSaveRecent={onSaveRecent}
                onClearRecent={onClearRecent}
                onBack={() => onSelect(null)}
                onSelectTrain={(num) => {
                  onSelect({ type: 'train', number: num });
                  const st = liveStates.get(num);
                  if (st) onFlyTo([st.lon, st.lat], 7.2);
                }}
                onSelectStation={(code) => {
                  onSelect({ type: 'station', code });
                  const st = stations.find((s) => s.code === code);
                  if (st) onFlyTo([st.lon, st.lat], 10.5);
                }}
                onOpenBetween={() => onSelect({ type: 'between' })}
                onFlyTo={(c, z) => onFlyTo(c, z)}
              />
            </motion.div>
          ) : selected?.type === 'between' ? (
            <motion.div
              key="between"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              <BetweenStationsView
                stations={stations}
                trains={trains}
                initialFrom={selected.fromCode}
                initialTo={selected.toCode}
                onBack={() => onSelect(null)}
                onSelectTrain={(num) => {
                  onSelect({ type: 'train', number: num });
                  const st = liveStates.get(num);
                  if (st) onFlyTo([st.lon, st.lat], 6.8);
                }}
              />
            </motion.div>
          ) : selected?.type === 'mystery' ? (
            <motion.div
              key="mystery"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              <MysteryStationView
                stations={stations}
                onBack={() => onSelect(null)}
                onFlyTo={(c, z) => onFlyTo(c, z, 32)}
              />
            </motion.div>
          ) : selected?.type === 'passport' ? (
            <motion.div
              key="passport"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              <RailPassportView
                journeys={passport}
                trains={trains}
                onAddJourney={onAddJourney}
                onRemoveJourney={onRemoveJourney}
                onBack={() => onSelect(null)}
              />
            </motion.div>
          ) : tab === 'explore' ? (
            /* ---------- EXPLORE TAB ---------- */
            <motion.div
              key="tab-explore"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="space-y-4"
            >
              {/* Explore India Scenic Carousel */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-sm font-extrabold tracking-tight text-[var(--text-primary)]">
                    Explore India
                  </h2>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() =>
                        setStoryIdx((i) => (i - 1 + SCENIC_STORIES.length) % SCENIC_STORIES.length)
                      }
                      aria-label="Previous scenic route"
                      className="rp-btn flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)]"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setStoryIdx((i) => (i + 1) % SCENIC_STORIES.length)}
                      aria-label="Next scenic route"
                      className="rp-btn flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)]"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div
                  className="relative overflow-hidden rounded-2xl p-4 text-white shadow-md"
                  style={{
                    background: `linear-gradient(135deg, ${activeStory.accentFrom} 0%, ${activeStory.accentTo} 100%)`,
                  }}
                >
                  {/* Decorative contour arcs */}
                  <svg
                    className="pointer-events-none absolute -right-8 -top-8 h-40 w-40 opacity-20"
                    viewBox="0 0 120 120"
                  >
                    <circle cx="60" cy="60" r="52" fill="none" stroke="white" strokeWidth="1.5" strokeDasharray="4 4" />
                    <circle cx="60" cy="60" r="36" fill="none" stroke="white" strokeWidth="1.5" />
                    <path d="M8,88 Q60,30 112,72" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" />
                  </svg>

                  <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm">
                    {activeStory.tag}
                  </span>
                  <h3 className="mt-2 text-lg font-extrabold leading-tight tracking-tight">
                    {activeStory.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-white/85">{activeStory.subtitle}</p>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex gap-1.5">
                      {SCENIC_STORIES.map((s, i) => (
                        <button
                          key={s.id}
                          onClick={() => setStoryIdx(i)}
                          aria-label={`Slide ${i + 1}: ${s.title}`}
                          className={cn(
                            'h-1.5 rounded-full transition-all',
                            i === storyIdx ? 'w-5 bg-white' : 'w-1.5 bg-white/45'
                          )}
                        />
                      ))}
                    </div>
                    <button
                      onClick={() =>
                        onFlyTo(
                          activeStory.center,
                          activeStory.zoom,
                          activeStory.pitch,
                          activeStory.bearing
                        )
                      }
                      className="rp-btn flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-slate-900 shadow-sm hover:bg-slate-100"
                    >
                      Explore
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Daily Photo / Mystery Station Banner */}
              <button
                onClick={() => {
                  onSelect({ type: 'mystery' });
                  setMobileExpanded(true);
                }}
                className="rp-btn flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-2.5 text-left hover:border-[var(--accent)]"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-rose-500 text-white shadow-xs">
                    <Camera className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                      Daily Challenge
                    </div>
                    <div className="text-sm font-bold text-[var(--text-primary)]">Mystery station</div>
                  </div>
                </div>
                <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent)]">
                  Play &gt;
                </span>
              </button>

              {/* On the Move */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold tracking-tight text-[var(--text-primary)]">
                    On the move
                  </h2>
                  <button
                    onClick={handleSurpriseMe}
                    className="rp-btn flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    Surprise me
                  </button>
                </div>
                <div className="space-y-2">
                  {featuredTrains.map((t) => (
                    <FeaturedTrainCard
                      key={t.number}
                      train={t}
                      state={liveStates.get(t.number)}
                      onClick={() => {
                        onSelect({ type: 'train', number: t.number });
                        const st = liveStates.get(t.number);
                        if (st) onFlyTo([st.lon, st.lat], 7.0);
                        setMobileExpanded(true);
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Around the Network */}
              <div className="space-y-2">
                <h2 className="text-sm font-extrabold tracking-tight text-[var(--text-primary)]">
                  Around the network
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => onSelect({ type: 'ask', query: 'Fastest train in India right now' })}
                    className="rp-btn flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-2.5 text-left text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                  >
                    <Gauge className="h-4 w-4 text-blue-500" />
                    Fastest now
                  </button>
                  <button
                    onClick={() => onSelect({ type: 'ask', query: 'Longest routes across India' })}
                    className="rp-btn flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-2.5 text-left text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                  >
                    <MapPin className="h-4 w-4 text-orange-500" />
                    Longest routes
                  </button>
                  <button
                    onClick={onEnableDelayHalos}
                    className="rp-btn flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-2.5 text-left text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                  >
                    <Flame className="h-4 w-4 text-rose-500" />
                    Delay map
                  </button>
                  <button
                    onClick={() => onSelect({ type: 'passport' })}
                    className="rp-btn flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-2.5 text-left text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
                  >
                    <Ticket className="h-4 w-4 text-emerald-500" />
                    Rail Passport
                  </button>
                </div>
              </div>

              {/* Jump to a City */}
              <div className="space-y-2">
                <h2 className="text-sm font-extrabold tracking-tight text-[var(--text-primary)]">
                  Jump to a city
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {CITY_PRESETS.map((c) => (
                    <button
                      key={c.name}
                      onClick={() => onFlyTo(c.center, c.zoom)}
                      className="rp-btn rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : tab === 'nearby' ? (
            /* ---------- NEARBY TAB ---------- */
            <motion.div
              key="tab-nearby"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="space-y-4"
            >
              <div>
                <h2 className="text-sm font-extrabold text-[var(--text-primary)]">What just passed?</h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Spot trains running near you or any pin dropped on the map. Location stays 100% on-device.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleUseLocation}
                  className="rp-btn flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] py-2 text-xs font-bold text-white"
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  Use my location
                </button>
                <button
                  onClick={() => onSetPickPinMode(!pickPinMode)}
                  className={cn(
                    'rp-btn flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold',
                    pickPinMode
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-primary)]'
                  )}
                >
                  <MapPin className="h-3.5 w-3.5" />
                  {pickPinMode ? 'Tap map...' : 'Pick on map'}
                </button>
              </div>

              {geoMessage && (
                <p className="rounded-xl bg-[var(--surface-muted)] p-2.5 text-[11px] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                  {geoMessage}
                </p>
              )}

              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Try a location
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {NEARBY_PRESETS.map((p) => (
                    <button
                      key={p.code}
                      onClick={() => {
                        onSetNearbyPin({
                          lat: p.lat,
                          lon: p.lon,
                          radiusKm: nearbyPin?.radiusKm ?? 50,
                          label: `${p.label} (${p.code})`,
                        });
                        onFlyTo([p.lon, p.lat], 8.6);
                      }}
                      className={cn(
                        'rp-btn rounded-full border px-2.5 py-1 text-[11px] font-semibold',
                        nearbyPin?.label.includes(p.code)
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-secondary)]'
                      )}
                    >
                      {p.label} <span className="font-mono-num opacity-70">{p.code}</span>
                    </button>
                  ))}
                </div>
              </div>

              {nearbyPin && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-xl bg-[var(--surface-muted)] px-3 py-2 border border-[var(--border-subtle)]">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Active radar pin
                      </div>
                      <div className="text-xs font-bold text-[var(--text-primary)]">{nearbyPin.label}</div>
                    </div>
                    <button
                      onClick={() => onSetNearbyPin(null)}
                      className="rp-btn rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
                      aria-label="Clear pin"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Radius chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {[15, 30, 50, 100, 150].map((r) => (
                      <button
                        key={r}
                        onClick={() => onSetNearbyPin({ ...nearbyPin, radiusKm: r })}
                        className={cn(
                          'rp-btn font-mono-num rounded-full border px-2.5 py-1 text-[11px] font-semibold',
                          nearbyPin.radiusKm === r
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-secondary)]'
                        )}
                      >
                        {r} km
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--surface-muted)] p-1 border border-[var(--border-subtle)]">
                    {(
                      [
                        ['all', 'All'],
                        ['just_passed', 'Just passed'],
                        ['coming_up', 'Coming up'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        onClick={() => setNearbyBucket(id)}
                        className={cn(
                          'rp-btn rounded-lg py-1 text-[11px] font-semibold',
                          nearbyBucket === id
                            ? 'bg-[var(--surface-panel-solid)] text-[var(--text-primary)] shadow-xs'
                            : 'text-[var(--text-muted)]'
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {filteredNearby.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-4 text-center text-xs text-[var(--text-muted)]">
                      No active trains inside {nearbyPin.radiusKm} km. Try expanding the radius.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredNearby.map((m) => (
                        <button
                          key={m.train.number}
                          onClick={() => {
                            onSelect({ type: 'train', number: m.train.number });
                            onFlyTo([m.state.lon, m.state.lat], 8.2);
                          }}
                          className="rp-btn flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-2.5 text-left hover:border-[var(--accent)]"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="font-mono-num rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                                style={{ backgroundColor: CATEGORY_MAP[m.train.category].color }}
                              >
                                {m.train.number}
                              </span>
                              <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                                {m.train.name}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                              {m.bucket === 'coming_up' ? 'Approaching' : 'Passing / Passed'} · ≈
                              {m.state.speedKmh} km/h
                            </div>
                          </div>
                          <span className="font-mono-num shrink-0 text-xs font-extrabold text-[var(--accent)]">
                            {m.distanceKm.toFixed(1)} km
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          ) : (
            /* ---------- SAVED TAB ---------- */
            <motion.div
              key="tab-saved"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="space-y-4"
            >
              <button
                onClick={() => onSelect({ type: 'passport' })}
                className="rp-btn w-full rounded-2xl bg-gradient-to-br from-[#0f2b5b] to-[#0ea5e9] p-4 text-left text-white shadow-md hover:opacity-95"
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-white/80">
                    <Ticket className="h-3.5 w-3.5" />
                    Rail Passport
                  </span>
                  <ChevronRight className="h-4 w-4 text-white/80" />
                </div>
                <div className="mt-1 text-base font-extrabold">Where have you been?</div>
                <div className="mt-0.5 font-mono-num text-xs text-white/80">
                  {passport.length} logged journeys · stored locally
                </div>
              </button>

              <div className="space-y-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Saved trains ({saved.trains.length})
                </h3>
                {saved.trains.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">Tap the bookmark icon on any train to pin it here.</p>
                ) : (
                  saved.trains.map((num) => {
                    const t = trains.find((x) => x.number === num);
                    if (!t) return null;
                    return (
                      <FeaturedTrainCard
                        key={num}
                        train={t}
                        state={liveStates.get(num)}
                        onClick={() => {
                          onSelect({ type: 'train', number: num });
                          const st = liveStates.get(num);
                          if (st) onFlyTo([st.lon, st.lat], 7.0);
                        }}
                      />
                    );
                  })
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Saved stations ({saved.stations.length})
                </h3>
                {saved.stations.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">Bookmark any station to check its board quickly.</p>
                ) : (
                  saved.stations.map((code) => {
                    const s = stations.find((x) => x.code === code);
                    if (!s) return null;
                    return (
                      <button
                        key={code}
                        onClick={() => {
                          onSelect({ type: 'station', code });
                          onFlyTo([s.lon, s.lat], 10.2);
                        }}
                        className="rp-btn flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2.5 text-left hover:border-[var(--accent)]"
                      >
                        <div>
                          <div className="text-xs font-bold text-[var(--text-primary)]">{s.name}</div>
                          <div className="text-[10px] text-[var(--text-muted)]">{s.state} · {s.services} services</div>
                        </div>
                        <span className="font-mono-num rounded bg-[#facc15] px-1.5 py-0.5 text-[10px] font-extrabold text-[#111827]">
                          {s.code}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </aside>
  );
}
