'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Clock,
  SlidersHorizontal,
  Layers,
  Compass,
  Plus,
  Minus,
  Globe2,
  Sun,
  Moon,
  Monitor,
  Play,
  Pause,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  TrainFront,
  Info,
  X,
} from 'lucide-react';
import { CATEGORY_MAP, TRAIN_CATEGORIES } from '@/lib/constants';
import { springs } from '@/lib/motion-tokens';
import type {
  DatasetMeta,
  FilterState,
  MapLayerState,
  ThemeMode,
  TrainCategory,
} from '@/lib/types';
import { cn, formatISTDate, formatMinHHMM } from '@/lib/utils';

type OpenPopover = 'none' | 'clock' | 'filters' | 'layers' | 'about';

interface HudControlsProps {
  meta: DatasetMeta | null;
  activeCount: number;
  categoryCounts: Record<TrainCategory, number>;
  minuteOfDay: number;
  dayOffset: number;
  isLiveClock: boolean;
  simSpeed: number;
  isPlayingClock: boolean;
  filters: FilterState;
  layers: MapLayerState;
  themeMode: ThemeMode;
  bearing: number;
  onChangeClock: (min: number, dayOffset: number) => void;
  onSetSimSpeed: (spd: number) => void;
  onTogglePlayClock: () => void;
  onResetLiveClock: () => void;
  onChangeFilters: (next: FilterState) => void;
  onToggleCategory: (cat: TrainCategory) => void;
  onChangeLayers: (next: MapLayerState) => void;
  onChangeTheme: (mode: ThemeMode) => void;
  onResetIndiaView: () => void;
  onFaceNorth: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
}

const SPEED_OPTIONS = [1, 10, 60, 300];

export function HudControls({
  meta,
  activeCount,
  categoryCounts,
  minuteOfDay,
  dayOffset,
  isLiveClock,
  simSpeed,
  isPlayingClock,
  filters,
  layers,
  themeMode,
  bearing,
  onChangeClock,
  onSetSimSpeed,
  onTogglePlayClock,
  onResetLiveClock,
  onChangeFilters,
  onToggleCategory,
  onChangeLayers,
  onChangeTheme,
  onResetIndiaView,
  onFaceNorth,
  onZoomIn,
  onZoomOut,
}: HudControlsProps) {
  const [popover, setPopover] = useState<OpenPopover>('none');
  const toggle = (name: OpenPopover) => setPopover((p) => (p === name ? 'none' : name));

  const filteredActiveTotal = filters.categories.reduce((acc, c) => acc + (categoryCounts[c] || 0), 0);

  return (
    <>
      {/* TOP-LEFT: Brand + Live count pill */}
      <div className="pointer-events-none fixed left-3 top-3 z-30 flex items-center gap-2 sm:left-4 sm:top-4">
        <button
          onClick={() => toggle('about')}
          className="rp-btn pointer-events-auto glass-chip flex items-center gap-2.5 rounded-full py-1.5 pl-2 pr-3.5 text-left"
          aria-label="About RailPulse and train coverage"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#0066ff] to-[#0ea5e9] text-white shadow-sm">
            <TrainFront className="h-4 w-4" />
          </span>
          <span className="leading-tight">
            <span className="block text-[13px] font-extrabold tracking-tight text-[var(--text-primary)]">
              RailPulse
            </span>
            <span className="flex items-center gap-1.5 text-[10px] font-medium text-[var(--text-muted)]">
              <span className="relative flex h-1.5 w-1.5">
                <span className="live-dot-ring absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
              </span>
              <span className="font-mono-num">{activeCount.toLocaleString()}</span> running
              <ChevronDown className="h-2.5 w-2.5" />
            </span>
          </span>
        </button>
      </div>

      {/* TOP-RIGHT: Map Time, Filters, Layers */}
      <div className="pointer-events-none fixed right-3 top-3 z-30 flex items-center gap-1.5 sm:right-4 sm:top-4 sm:gap-2">
        <button
          onClick={() => toggle('clock')}
          className={cn(
            'rp-btn pointer-events-auto glass-chip flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold',
            popover === 'clock' || !isLiveClock
              ? 'border-[var(--accent)] text-[var(--accent)]'
              : 'text-[var(--text-primary)]'
          )}
          aria-label="Map time controls"
        >
          <Clock className="h-3.5 w-3.5" />
          <span className="font-mono-num">{formatMinHHMM(minuteOfDay)}</span>
          <span className="hidden sm:inline text-[10px] font-medium opacity-75">
            {isLiveClock ? 'IST' : 'SIM'}
          </span>
        </button>

        <button
          onClick={() => toggle('filters')}
          className={cn(
            'rp-btn pointer-events-auto glass-chip flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold',
            popover === 'filters' || filters.categories.length < TRAIN_CATEGORIES.length || filters.minSpeed > 0
              ? 'border-[var(--accent)] text-[var(--accent)]'
              : 'text-[var(--text-primary)]'
          )}
          aria-label="Filter trains"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Filters</span>
        </button>

        <button
          onClick={() => toggle('layers')}
          className={cn(
            'rp-btn pointer-events-auto glass-chip flex h-9 w-9 items-center justify-center rounded-full',
            popover === 'layers' ? 'border-[var(--accent)] text-[var(--accent)]' : 'text-[var(--text-primary)]'
          )}
          aria-label="Map layers and theme"
        >
          <Layers className="h-4 w-4" />
        </button>
      </div>

      {/* Popovers */}
      <AnimatePresence>
        {popover !== 'none' && (
          <motion.div
            key={popover}
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={springs.snappy}
            className={cn(
              'fixed z-40 glass-panel rounded-2xl p-4 w-[calc(100vw-24px)] max-w-[330px]',
              popover === 'about' ? 'left-3 top-[66px] sm:left-4' : 'right-3 top-[58px] sm:right-4'
            )}
            role="dialog"
            aria-label={popover}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--text-primary)] capitalize">
                {popover === 'clock'
                  ? 'Map Time-Travel'
                  : popover === 'layers'
                  ? 'Map Layers & Theme'
                  : popover === 'about'
                  ? 'Coverage & About'
                  : 'Filters'}
              </h3>
              <button
                onClick={() => setPopover('none')}
                className="rp-btn rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                aria-label="Close popover"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* CLOCK POPOVER */}
            {popover === 'clock' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-xl bg-[var(--surface-muted)] px-3 py-2 border border-[var(--border-subtle)]">
                  <button
                    onClick={() => onChangeClock(minuteOfDay, dayOffset - 1)}
                    aria-label="Previous day"
                    className="rp-btn rounded-lg p-1 hover:bg-[var(--surface-hover)]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <div className="text-center">
                    <div className="font-mono-num text-base font-extrabold text-[var(--text-primary)]">
                      {formatMinHHMM(minuteOfDay)} IST
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">{formatISTDate(dayOffset)}</div>
                  </div>
                  <button
                    onClick={() => onChangeClock(minuteOfDay, dayOffset + 1)}
                    aria-label="Next day"
                    className="rp-btn rounded-lg p-1 hover:bg-[var(--surface-hover)]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div>
                  <input
                    type="range"
                    min={0}
                    max={1439}
                    value={Math.round(minuteOfDay)}
                    onChange={(e) => onChangeClock(Number(e.target.value), dayOffset)}
                    aria-label="Scrub time of day"
                    className="w-full accent-[var(--accent)] cursor-pointer"
                  />
                  <div className="flex justify-between font-mono-num text-[10px] text-[var(--text-muted)]">
                    <span>00:00</span>
                    <span>06:00</span>
                    <span>12:00</span>
                    <span>18:00</span>
                    <span>23:59</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={onTogglePlayClock}
                    className="rp-btn flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    {isPlayingClock ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {isPlayingClock ? 'Pause' : 'Run'}
                  </button>
                  {SPEED_OPTIONS.map((spd) => (
                    <button
                      key={spd}
                      onClick={() => onSetSimSpeed(spd)}
                      className={cn(
                        'rp-btn font-mono-num rounded-lg px-2 py-1.5 text-xs font-semibold border',
                        simSpeed === spd
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                      )}
                    >
                      {spd}×
                    </button>
                  ))}
                </div>

                {!isLiveClock && (
                  <button
                    onClick={onResetLiveClock}
                    className="rp-btn flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Back to live IST now
                  </button>
                )}
              </div>
            )}

            {/* FILTERS POPOVER */}
            {popover === 'filters' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {TRAIN_CATEGORIES.map((cat) => {
                    const count = categoryCounts[cat.id] || 0;
                    const active = filters.categories.includes(cat.id);
                    return (
                      <button
                        key={cat.id}
                        onClick={() => onToggleCategory(cat.id)}
                        className={cn(
                          'rp-btn flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold',
                          active
                            ? 'border-transparent text-white shadow-xs'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-secondary)] opacity-60'
                        )}
                        style={active ? { backgroundColor: cat.color } : undefined}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: active ? '#ffffff' : cat.color }}
                        />
                        {cat.shortLabel}
                        <span className="font-mono-num opacity-85">{count}</span>
                      </button>
                    );
                  })}
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] border border-[var(--border-subtle)]">
                  <span>Active / moving trains only</span>
                  <input
                    type="checkbox"
                    checked={filters.movingOnly}
                    onChange={(e) => onChangeFilters({ ...filters, movingOnly: e.target.checked })}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                </label>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">Minimum speed</span>
                    <span className="font-mono-num font-bold text-[var(--text-primary)]">
                      {filters.minSpeed} km/h+
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={110}
                    step={10}
                    value={filters.minSpeed}
                    onChange={(e) => onChangeFilters({ ...filters, minSpeed: Number(e.target.value) })}
                    className="w-full accent-[var(--accent)] cursor-pointer"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      onChangeFilters({
                        categories: TRAIN_CATEGORIES.map((c) => c.id),
                        movingOnly: true,
                        minSpeed: 0,
                      })
                    }
                    className="rp-btn rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Reset
                  </button>
                  <button
                    onClick={() => setPopover('none')}
                    className="rp-btn flex-1 rounded-xl bg-[var(--accent)] py-2 text-xs font-bold text-white"
                  >
                    Show {filteredActiveTotal.toLocaleString()} trains
                  </button>
                </div>
              </div>
            )}

            {/* LAYERS & THEME POPOVER */}
            {popover === 'layers' && (
              <div className="space-y-4">
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Theme
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--surface-muted)] p-1 border border-[var(--border-subtle)]">
                    {(
                      [
                        { id: 'light', label: 'Light', icon: Sun },
                        { id: 'dark', label: 'Dark', icon: Moon },
                        { id: 'system', label: 'System', icon: Monitor },
                      ] as const
                    ).map((t) => {
                      const Icon = t.icon;
                      return (
                        <button
                          key={t.id}
                          onClick={() => onChangeTheme(t.id)}
                          className={cn(
                            'rp-btn flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold',
                            themeMode === t.id
                              ? 'bg-[var(--surface-panel-solid)] text-[var(--text-primary)] shadow-xs'
                              : 'text-[var(--text-muted)]'
                          )}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Overlays
                  </p>
                  {(
                    [
                      ['railNetwork', 'Rail network'],
                      ['stations', 'Railway stations'],
                      ['delayHalos', 'Delay glow halos'],
                      ['placeNames', 'Station code labels'],
                      ['terrain', 'Terrain hillshade'],
                      ['buildings3d', '3D buildings (zoom 13+)'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-xs text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
                    >
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={layers[key]}
                        onChange={(e) => onChangeLayers({ ...layers, [key]: e.target.checked })}
                        className="h-4 w-4 accent-[var(--accent)]"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* ABOUT & COVERAGE POPOVER */}
            {popover === 'about' && (
              <div className="space-y-3 text-xs text-[var(--text-secondary)]">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-[var(--surface-muted)] p-2.5 border border-[var(--border-subtle)]">
                    <div className="font-mono-num text-lg font-extrabold text-[var(--text-primary)]">
                      {meta?.exportedTrains.toLocaleString() ?? '1,188'}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">Corridor services</div>
                  </div>
                  <div className="rounded-xl bg-[var(--surface-muted)] p-2.5 border border-[var(--border-subtle)]">
                    <div className="font-mono-num text-lg font-extrabold text-[var(--text-primary)]">
                      {meta?.exportedStations.toLocaleString() ?? '1,804'}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">Mapped stations</div>
                  </div>
                </div>
                <p className="leading-relaxed">
                  <strong>RailPulse</strong> is an open-architecture live Indian Railways radar &amp; 3D explorer. Train positions, speeds, and delays are modeled continuously along real CC0 track corridors for visualization (not live GPS telemetry).
                </p>
                <div className="rounded-xl bg-[var(--surface-muted)] p-2.5 text-[11px] space-y-1 border border-[var(--border-subtle)]">
                  <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                    <Info className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Open Data Credits
                  </div>
                  <p>Tracks &amp; Stations: DataMeet Railways (CC0)</p>
                  <p>Vector Tiles: OpenFreeMap / OpenStreetMap</p>
                  <p>Terrain: Mapzen / AWS Terrarium DEM</p>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* BOTTOM-CENTER: Desktop Train Type Legend Bar (positioned clear of left sidebar & attribution) */}
      <div className="pointer-events-none fixed bottom-8 z-20 hidden lg:flex items-center justify-center lg:left-[416px] lg:right-[68px]">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-0.5 glass-chip rounded-full px-2 py-1">
          {TRAIN_CATEGORIES.filter((c) => (categoryCounts[c.id] || 0) > 0 || c.id === 'vande_bharat').map((cat) => {
            const active = filters.categories.includes(cat.id);
            return (
              <button
                key={cat.id}
                onClick={() => onToggleCategory(cat.id)}
                className={cn(
                  'rp-btn flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold',
                  active
                    ? 'text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                    : 'text-[var(--text-muted)] opacity-45 line-through'
                )}
                title={`Toggle ${CATEGORY_MAP[cat.id].label}`}
              >
                <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                {cat.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* BOTTOM-RIGHT: Map Navigation Controls */}
      <div className="pointer-events-none fixed bottom-8 right-3 z-20 hidden md:flex flex-col gap-2 sm:right-4">
        <button
          onClick={onResetIndiaView}
          aria-label="Show all India"
          title="Show all India"
          className="rp-btn pointer-events-auto glass-chip flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-primary)]"
        >
          <Globe2 className="h-4 w-4" />
        </button>
        <button
          onClick={onFaceNorth}
          aria-label="Face north"
          title="Reset north"
          className="rp-btn pointer-events-auto glass-chip flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-primary)]"
        >
          <Compass
            className="h-4 w-4 transition-transform duration-300"
            style={{ transform: `rotate(${-bearing}deg)` }}
          />
        </button>
        <div className="pointer-events-auto glass-chip flex flex-col overflow-hidden rounded-full">
          <button
            onClick={onZoomIn}
            aria-label="Zoom in"
            className="rp-btn flex h-9 w-9 items-center justify-center text-[var(--text-primary)] hover:bg-[var(--surface-hover)] border-b border-[var(--border-subtle)]"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            onClick={onZoomOut}
            aria-label="Zoom out"
            className="rp-btn flex h-9 w-9 items-center justify-center text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>
      </div>
    </>
  );
}
