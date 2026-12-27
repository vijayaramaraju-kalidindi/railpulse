'use client';

import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Bookmark,
  BookmarkCheck,
  Camera,
  Check,
  ChevronRight,
  Compass,
  Gauge,
  HelpCircle,
  MapPin,
  Navigation,
  Plus,
  Search,
  Share2,
  Sparkles,
  Ticket,
  Trash2,
  TrainFront,
  Box,
} from 'lucide-react';
import {
  ASK_SUGGESTIONS,
  CATEGORY_MAP,
  CITY_PRESETS,
  MYSTERY_STATIONS,
} from '@/lib/constants';
import {
  buildStationBoard,
  compassLabel,
  findTrainsBetween,
  parseNaturalQuery,
} from '@/lib/rail-engine';
import type {
  LiveTrainState,
  PassportJourney,
  Station,
  Train,
} from '@/lib/types';
import { cn, formatDuration, formatMinHHMM } from '@/lib/utils';
import { CoachFormationBar } from './CoachFormationBar';
import { IndianStationBoard } from './IndianStationBoard';
import { SpeedProfileChart } from './SpeedProfileChart';

/* ---------- TRAIN DETAIL VIEW ---------- */
export function TrainDetailView({
  train,
  liveState,
  isSaved,
  onToggleSave,
  onBack,
  onOpenRide3D,
  onSelectStation,
  onShare,
}: {
  train: Train;
  liveState: LiveTrainState;
  isSaved: boolean;
  onToggleSave: () => void;
  onBack: () => void;
  onOpenRide3D: () => void;
  onSelectStation: (code: string) => void;
  onShare: () => void;
}) {
  const [tab, setTab] = useState<'stops' | 'coaches' | 'stats'>('stops');
  const meta = CATEGORY_MAP[train.category];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="rp-btn flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
        <div className="flex items-center gap-1.5">
          <button
            onClick={onShare}
            aria-label="Share train"
            className="rp-btn flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-primary)]"
          >
            <Share2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onToggleSave}
            aria-label={isSaved ? 'Remove bookmark' : 'Save train'}
            className={cn(
              'rp-btn flex h-8 w-8 items-center justify-center rounded-full border',
              isSaved
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-primary)]'
            )}
          >
            {isSaved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Header card */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span
            className="font-mono-num rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
            style={{ backgroundColor: meta.color }}
          >
            {train.number} · {meta.shortLabel}
          </span>
          <span className="font-mono-num text-xs font-bold text-[var(--text-primary)]">
            {liveState.active ? `≈${liveState.speedKmh} km/h` : 'Scheduled'}
          </span>
        </div>

        <div>
          <h2 className="text-base font-extrabold leading-snug text-[var(--text-primary)] text-balance">
            {train.name}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {train.fromName} ({train.fromCode}) → {train.toName} ({train.toCode})
          </p>
        </div>

        {/* Status strip */}
        <div className="flex items-center justify-between rounded-xl bg-[var(--surface-panel-solid)] px-3 py-2 border border-[var(--border-subtle)] text-xs">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {liveState.active ? (liveState.status === 'halted' ? 'At station' : 'Running live') : 'Next departure'}
            </div>
            <div className="font-semibold text-[var(--text-primary)]">
              {liveState.active
                ? `Next · ${liveState.nextStop?.name ?? train.toName}`
                : `Dep ${formatMinHHMM(train.depMin)} IST`}
            </div>
          </div>
          <span
            className="font-mono-num rounded-full px-2 py-0.5 text-[11px] font-bold"
            style={{
              backgroundColor: liveState.delayMin > 10 ? 'rgba(220,38,38,0.14)' : 'rgba(22,163,74,0.14)',
              color: liveState.delayMin > 10 ? '#dc2626' : '#16a34a',
            }}
          >
            {liveState.delayMin > 0 ? `+${liveState.delayMin}m` : 'On time'}
          </span>
        </div>

        {/* Progress track */}
        <div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.max(4, Math.round(liveState.progress * 100))}%`, backgroundColor: meta.color }}
            />
          </div>
          <div className="mt-1 flex justify-between font-mono-num text-[10px] text-[var(--text-muted)]">
            <span>{train.fromCode}</span>
            <span>{Math.round(liveState.progress * 100)}% · {train.distanceKm} km</span>
            <span>{train.toCode}</span>
          </div>
        </div>

        {/* Ride 3D CTA */}
        <button
          onClick={onOpenRide3D}
          className="rp-btn flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0066ff] to-[#0ea5e9] py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95"
        >
          <Box className="h-4 w-4" />
          Ride 3D View
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--surface-muted)] p-1 border border-[var(--border-subtle)]">
        {(
          [
            { id: 'stops', label: 'Stops' },
            { id: 'coaches', label: 'Coaches' },
            { id: 'stats', label: 'Stats' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'rp-btn rounded-lg py-1.5 text-xs font-semibold',
              tab === t.id
                ? 'bg-[var(--surface-panel-solid)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-muted)]'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'stops' && (
        <div className="space-y-1">
          {train.stops.map((sp, idx) => {
            const passed = liveState.progress >= sp.frac;
            const isNext = liveState.nextStop?.code === sp.code;
            const sched = sp.depMin ?? sp.arrMin ?? train.depMin;
            return (
              <button
                key={`${sp.code}-${idx}`}
                onClick={() => onSelectStation(sp.code)}
                className={cn(
                  'rp-btn flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-[var(--surface-hover)]',
                  isNext && 'bg-[var(--accent-soft)]'
                )}
              >
                <div className="flex flex-col items-center">
                  <span
                    className="h-2.5 w-2.5 rounded-full border-2"
                    style={{
                      borderColor: passed ? meta.color : 'var(--border-strong)',
                      backgroundColor: passed ? meta.color : 'var(--surface-panel-solid)',
                    }}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {sp.name}
                    </span>
                    <span className="font-mono-num text-[10px] font-bold text-[var(--text-muted)]">
                      {sp.code}
                    </span>
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    Day {sp.day} · {sp.distKm} km · PF {sp.pf}
                  </div>
                </div>
                <div className="text-right font-mono-num shrink-0">
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    {formatMinHHMM(sched)}
                  </div>
                  {liveState.delayMin > 0 && !passed ? (
                    <div className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                      ≈{formatMinHHMM(sched + liveState.delayMin)}
                    </div>
                  ) : passed ? (
                    <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                      ✓ Passed
                    </div>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {tab === 'coaches' && <CoachFormationBar train={train} />}

      {tab === 'stats' && (
        <div className="space-y-4">
          <SpeedProfileChart train={train} currentProgress={liveState.progress} color={meta.color} />
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Heading', value: `${compassLabel(liveState.heading)} ${Math.round(liveState.heading)}°` },
              { label: 'Journey time', value: formatDuration(train.durMin) },
              { label: 'Avg speed', value: `${train.avgSpeed} km/h` },
              { label: 'Rail distance', value: `${train.distanceKm.toLocaleString()} km` },
              { label: 'Coordinates', value: `${liveState.lat.toFixed(2)}, ${liveState.lon.toFixed(2)}` },
              { label: 'Zone', value: train.zone },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-2.5"
              >
                <div className="text-[10px] font-medium text-[var(--text-muted)]">{item.label}</div>
                <div className="font-mono-num mt-0.5 text-xs font-bold text-[var(--text-primary)]">
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- STATION DETAIL VIEW ---------- */
export function StationDetailView({
  station,
  trains,
  minuteOfDay,
  dayOffset,
  isSaved,
  onToggleSave,
  onBack,
  onSelectTrain,
  onOpenNearbyHere,
  onOpenBetweenFrom,
  onShare,
}: {
  station: Station;
  trains: Train[];
  minuteOfDay: number;
  dayOffset: number;
  isSaved: boolean;
  onToggleSave: () => void;
  onBack: () => void;
  onSelectTrain: (num: string) => void;
  onOpenNearbyHere: () => void;
  onOpenBetweenFrom: () => void;
  onShare: () => void;
}) {
  const [boardTab, setBoardTab] = useState<'all' | 'dep' | 'arr' | 'pass'>('all');
  const rows = useMemo(
    () => buildStationBoard(station.code, trains, minuteOfDay, dayOffset, boardTab),
    [station.code, trains, minuteOfDay, dayOffset, boardTab]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="rp-btn flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
        <div className="flex items-center gap-1.5">
          <button
            onClick={onShare}
            aria-label="Share station"
            className="rp-btn flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)]"
          >
            <Share2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onToggleSave}
            aria-label={isSaved ? 'Remove bookmark' : 'Save station'}
            className={cn(
              'rp-btn flex h-8 w-8 items-center justify-center rounded-full border',
              isSaved
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-subtle)] bg-[var(--surface-muted)]'
            )}
          >
            {isSaved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Authentic Yellow/Black Indian Railways Board */}
      <IndianStationBoard
        name={station.name}
        hindiName={station.hi}
        code={station.code}
        zone={station.zone}
      />

      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
        <span className="font-semibold text-[var(--text-primary)]">{station.state}</span>
        <span>·</span>
        <span>{station.services} scheduled services</span>
        <span>·</span>
        <span className="font-mono-num">{station.lat.toFixed(2)}°N, {station.lon.toFixed(2)}°E</span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={onOpenBetweenFrom}
          className="rp-btn flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] py-2 text-xs font-semibold text-white"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          Trains from here
        </button>
        <button
          onClick={onOpenNearbyHere}
          className="rp-btn flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] py-2 text-xs font-semibold text-[var(--text-primary)]"
        >
          <Compass className="h-3.5 w-3.5" />
          Nearby radar
        </button>
      </div>

      {station.story ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Railway story
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">{station.story}</p>
        </div>
      ) : null}

      {/* Live Station Departure Board */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
            Station board
          </h3>
          <span className="text-[10px] text-[var(--text-muted)]">Next 4 hrs · IST</span>
        </div>

        <div className="grid grid-cols-4 gap-1 rounded-xl bg-[var(--surface-muted)] p-1 border border-[var(--border-subtle)]">
          {(
            [
              ['all', 'All'],
              ['dep', 'Dep'],
              ['arr', 'Arr'],
              ['pass', 'Pass'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setBoardTab(id)}
              className={cn(
                'rp-btn rounded-lg py-1 text-[11px] font-semibold',
                boardTab === id
                  ? 'bg-[var(--surface-panel-solid)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)]'
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-4 text-center text-xs text-[var(--text-muted)]">
            No {boardTab === 'all' ? '' : boardTab} services in this 4-hour window. Scrub Map Time to preview peak hours.
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--border-subtle)] overflow-hidden">
            <div className="grid grid-cols-[54px_1fr_30px_76px] bg-[var(--surface-muted)] px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <span>Time</span>
              <span>Train</span>
              <span className="text-center">PF</span>
              <span className="text-right">Status</span>
            </div>
            <div className="divide-y divide-[var(--border-subtle)]">
              {rows.map((r) => (
                <button
                  key={`${r.trainNumber}-${r.eventType}`}
                  onClick={() => onSelectTrain(r.trainNumber)}
                  className="rp-btn grid w-full grid-cols-[54px_1fr_30px_76px] items-center px-2.5 py-2 text-left hover:bg-[var(--surface-hover)]"
                >
                  <span className="font-mono-num text-xs font-bold text-[var(--text-primary)]">
                    {formatMinHHMM(r.scheduledMin)}
                  </span>
                  <div className="min-w-0 pr-1">
                    <div className="flex items-center gap-1">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: CATEGORY_MAP[r.category].color }}
                      />
                      <span className="font-mono-num text-[10px] font-bold text-[var(--text-muted)]">
                        {r.trainNumber}
                      </span>
                    </div>
                    <div className="truncate text-[11px] font-medium text-[var(--text-primary)]">
                      {r.trainName}
                    </div>
                  </div>
                  <span className="font-mono-num text-center text-[11px] font-semibold text-[var(--text-secondary)]">
                    {r.pf}
                  </span>
                  <span
                    className={cn(
                      'font-mono-num text-right text-[10px] font-semibold',
                      r.delayMin > 5 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
                    )}
                  >
                    {r.statusLabel}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- SEARCH / ASK THE MAP VIEW ---------- */
export function SearchAskView({
  initialQuery,
  trains,
  stations,
  liveStates,
  recentQueries,
  onSaveRecent,
  onClearRecent,
  onBack,
  onSelectTrain,
  onSelectStation,
  onOpenBetween,
  onFlyTo,
}: {
  initialQuery: string;
  trains: Train[];
  stations: Station[];
  liveStates: Map<string, LiveTrainState>;
  recentQueries: string[];
  onSaveRecent: (q: string) => void;
  onClearRecent: () => void;
  onBack: () => void;
  onSelectTrain: (num: string) => void;
  onSelectStation: (code: string) => void;
  onOpenBetween: () => void;
  onFlyTo: (center: [number, number], zoom: number) => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const result = useMemo(
    () => (query.trim().length > 0 ? parseNaturalQuery(query, trains, stations, liveStates) : null),
    [query, trains, stations, liveStates]
  );

  const runSuggestion = (q: string) => {
    setQuery(q);
    onSaveRecent(q);
    const res = parseNaturalQuery(q, trains, stations, liveStates);
    if (res.focusCenter && res.focusZoom) onFlyTo(res.focusCenter, res.focusZoom);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button
          onClick={onBack}
          aria-label="Back"
          className="rp-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)]"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim()) {
                onSaveRecent(query.trim());
                if (result?.focusCenter && result.focusZoom) {
                  onFlyTo(result.focusCenter, result.focusZoom);
                }
              }
            }}
            placeholder="Search trains, stations, or ask..."
            className="w-full rounded-full border border-[var(--border-strong)] bg-[var(--surface-panel-solid)] py-2 pl-9 pr-3 text-xs font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
        </div>
      </div>

      {!result ? (
        <div className="space-y-4">
          <button
            onClick={onOpenBetween}
            className="rp-btn flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
          >
            <span className="flex items-center gap-2">
              <ArrowLeftRight className="h-4 w-4 text-[var(--accent)]" />
              Trains between stations
            </span>
            <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
          </button>

          <div>
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
              Ask the map
            </p>
            <div className="flex flex-wrap gap-1.5">
              {ASK_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => runSuggestion(s)}
                  className="rp-btn rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-1.5 text-left text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {recentQueries.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Recent
                </span>
                <button onClick={onClearRecent} className="text-[11px] font-semibold text-[var(--accent)]">
                  Clear
                </button>
              </div>
              <div className="space-y-1">
                {recentQueries.map((rq) => (
                  <button
                    key={rq}
                    onClick={() => runSuggestion(rq)}
                    className="rp-btn flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                  >
                    <span className="truncate">{rq}</span>
                    <ChevronRight className="h-3.5 w-3.5 opacity-50" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Cities
            </p>
            <div className="flex flex-wrap gap-1.5">
              {CITY_PRESETS.map((c) => (
                <button
                  key={c.name}
                  onClick={() => onFlyTo(c.center, c.zoom)}
                  className="rp-btn rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Structured Ask the Map summary */}
          <div className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-xs font-extrabold text-[var(--text-primary)]">{result.title}</h3>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{result.subtitle}</p>
              </div>
              {result.focusCenter && result.focusZoom && (
                <button
                  onClick={() => onFlyTo(result.focusCenter!, result.focusZoom!)}
                  className="rp-btn shrink-0 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[10px] font-bold text-white"
                >
                  Show map
                </button>
              )}
            </div>
          </div>

          {result.stations && result.stations.length > 0 && (
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Stations
              </p>
              {result.stations.map((s) => (
                <button
                  key={s.code}
                  onClick={() => onSelectStation(s.code)}
                  className="rp-btn flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left hover:bg-[var(--surface-hover)]"
                >
                  <div>
                    <div className="text-xs font-semibold text-[var(--text-primary)]">{s.name}</div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      {s.state} · {s.zone} · {s.services} services
                    </div>
                  </div>
                  <span className="font-mono-num rounded bg-[#facc15] px-1.5 py-0.5 text-[10px] font-extrabold text-[#111827]">
                    {s.code}
                  </span>
                </button>
              ))}
            </div>
          )}

          {result.trains.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Trains
              </p>
              {result.trains.map((t, idx) => {
                const st = liveStates.get(t.number);
                const meta = CATEGORY_MAP[t.category];
                return (
                  <button
                    key={t.number}
                    onClick={() => onSelectTrain(t.number)}
                    className="rp-btn flex w-full items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-2.5 text-left hover:border-[var(--accent)]"
                  >
                    <span
                      className="font-mono-num shrink-0 rounded-md px-1.5 py-1 text-[10px] font-bold text-white"
                      style={{ backgroundColor: meta.color }}
                    >
                      {t.number}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {t.name}
                        </span>
                        {idx === 0 && result.highlightBadge && (
                          <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-600 dark:text-emerald-400">
                            {result.highlightBadge}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {t.fromCode} → {t.toCode} · {t.distanceKm} km
                      </div>
                    </div>
                    <span className="font-mono-num shrink-0 text-[11px] font-bold text-[var(--text-primary)]">
                      {st?.active ? `≈${st.speedKmh} km/h` : formatMinHHMM(t.depMin)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {result.trains.length === 0 && (!result.stations || result.stations.length === 0) && (
            <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-5 text-center text-xs text-[var(--text-muted)]">
              No matching trains or stations. Try asking &ldquo;Vande Bharat&rdquo;, &ldquo;Rajdhani&rdquo;, or a station code like NDLS.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- BETWEEN STATIONS VIEW ---------- */
export function BetweenStationsView({
  stations,
  trains,
  initialFrom,
  initialTo,
  onBack,
  onSelectTrain,
}: {
  stations: Station[];
  trains: Train[];
  initialFrom?: string;
  initialTo?: string;
  onBack: () => void;
  onSelectTrain: (num: string) => void;
}) {
  const [fromCode, setFromCode] = useState(initialFrom || 'NDLS');
  const [toCode, setToCode] = useState(initialTo || 'BSB');
  const [sortBy, setSortBy] = useState<'dep' | 'dur'>('dep');

  const majorStations = useMemo(() => stations.slice(0, 60), [stations]);
  const results = useMemo(() => {
    const list = findTrainsBetween(trains, fromCode, toCode);
    return sortBy === 'dur' ? [...list].sort((a, b) => a.durMin - b.durMin) : list;
  }, [trains, fromCode, toCode, sortBy]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button
          onClick={onBack}
          className="rp-btn flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)]"
          aria-label="Back"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h2 className="text-sm font-extrabold text-[var(--text-primary)]">Trains between stations</h2>
      </div>

      <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3">
        <label className="block">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">From</span>
          <select
            value={fromCode}
            onChange={(e) => setFromCode(e.target.value)}
            className="mt-0.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-panel-solid)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
          >
            {majorStations.map((s) => (
              <option key={s.code} value={s.code}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
        </label>

        <div className="flex justify-center">
          <button
            onClick={() => {
              const tmp = fromCode;
              setFromCode(toCode);
              setToCode(tmp);
            }}
            aria-label="Swap stations"
            className="rp-btn flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-panel-solid)] px-3 py-1 text-[10px] font-bold text-[var(--accent)]"
          >
            <ArrowLeftRight className="h-3 w-3" />
            Swap
          </button>
        </div>

        <label className="block">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">To</span>
          <select
            value={toCode}
            onChange={(e) => setToCode(e.target.value)}
            className="mt-0.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-panel-solid)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
          >
            {majorStations.map((s) => (
              <option key={s.code} value={s.code}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-[var(--text-primary)]">
          {results.length} direct train{results.length === 1 ? '' : 's'}
        </span>
        <button
          onClick={() => setSortBy((s) => (s === 'dep' ? 'dur' : 'dep'))}
          className="text-[11px] font-semibold text-[var(--accent)]"
        >
          Sort: {sortBy === 'dep' ? 'By departure' : 'Fastest'}
        </button>
      </div>

      <div className="space-y-2">
        {results.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-4 text-center text-xs text-[var(--text-muted)]">
            No direct trains found in this curated subset. Try major corridors like NDLS → BSB, CSMT → MAO, MAS → MYS, or NDLS → HWH.
          </div>
        ) : (
          results.map((t) => (
            <button
              key={t.number}
              onClick={() => onSelectTrain(t.number)}
              className="rp-btn w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3 text-left hover:border-[var(--accent)]"
            >
              <div className="flex items-center justify-between">
                <span
                  className="font-mono-num rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white"
                  style={{ backgroundColor: CATEGORY_MAP[t.category].color }}
                >
                  {t.number}
                </span>
                <span className="font-mono-num text-[11px] font-semibold text-[var(--text-secondary)]">
                  {formatDuration(t.durMin)}
                </span>
              </div>
              <div className="mt-1.5 text-xs font-bold text-[var(--text-primary)]">{t.name}</div>
              <div className="mt-1 flex items-center justify-between font-mono-num text-[11px] text-[var(--text-muted)]">
                <span>{t.fromCode} {formatMinHHMM(t.depMin)}</span>
                <span>→</span>
                <span>{t.toCode} {formatMinHHMM(t.depMin + t.durMin)}</span>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

/* ---------- MYSTERY STATION MINI-GAME ---------- */
export function MysteryStationView({
  stations,
  onBack,
  onFlyTo,
}: {
  stations: Station[];
  onBack: () => void;
  onFlyTo: (center: [number, number], zoom: number) => void;
}) {
  const [idx, setIdx] = useState(0);
  const [hintStep, setHintStep] = useState(0);
  const [guess, setGuess] = useState('');
  const [status, setStatus] = useState<'playing' | 'won' | 'wrong'>('playing');

  const clue = MYSTERY_STATIONS[idx % MYSTERY_STATIONS.length];

  const handleGuess = () => {
    const g = guess.trim().toLowerCase();
    if (!g) return;
    if (g === clue.code.toLowerCase() || clue.name.toLowerCase().includes(g) && g.length >= 3) {
      setStatus('won');
      const st = stations.find((s) => s.code === clue.code);
      if (st) onFlyTo([st.lon, st.lat], 11.5);
    } else {
      setStatus('wrong');
    }
  };

  const nextPuzzle = () => {
    setIdx((i) => i + 1);
    setHintStep(0);
    setGuess('');
    setStatus('playing');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="rp-btn flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
        <span className="font-mono-num rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--accent)]">
          Station #{idx + 1} / {MYSTERY_STATIONS.length}
        </span>
      </div>

      {/* Stylized Aerial Yard Clue SVG */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]">
        <svg viewBox="0 0 360 156" className="h-36 w-full" role="img" aria-label="Aerial mystery station schematic clue">
          <rect width="360" height="156" fill={clue.palette[2]} fillOpacity="0.22" />
          {clue.river && (
            <path d="M250,0 C235,55 268,105 245,156 L360,156 L360,0 Z" fill="#0284c7" fillOpacity="0.5" />
          )}
          {/* City grid lines */}
          <g stroke={clue.palette[1]} strokeOpacity="0.35" strokeWidth="1">
            {Array.from({ length: 12 }).map((_, i) => (
              <line key={i} x1={i * 32} y1="0" x2={i * 32 + 12} y2="156" />
            ))}
          </g>
          {/* Parallel railway platforms */}
          {Array.from({ length: Math.min(9, Math.max(4, Math.round(clue.platforms / 2.5))) }).map((_, i) => (
            <rect
              key={i}
              x={38}
              y={26 + i * 11}
              width={clue.river ? 195 : 284}
              height={4}
              rx={2}
              fill={i % 2 === 0 ? clue.palette[0] : '#334155'}
              fillOpacity={0.85}
            />
          ))}
          <rect x="130" y="18" width="60" height="120" rx="6" fill={clue.palette[0]} fillOpacity="0.28" stroke={clue.palette[0]} strokeWidth="2" />
          <text x="180" y="146" textAnchor="middle" className="fill-[var(--text-primary)] text-[10px] font-bold">
            {clue.platforms} platforms · {clue.zone} Zone
          </text>
        </svg>
        <div className="p-3 text-xs text-[var(--text-secondary)]">
          <div className="mb-1 flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
            <Camera className="h-3.5 w-3.5 text-[var(--accent)]" />
            Mystery Station Challenge
          </div>
          <p>{clue.description}</p>
        </div>
      </div>

      {hintStep >= 1 && (
        <div className="rounded-xl bg-[var(--surface-muted)] p-2.5 text-xs text-[var(--text-secondary)] border border-[var(--border-subtle)]">
          <strong className="text-[var(--text-primary)]">Hint 1:</strong> {clue.hint1}
        </div>
      )}
      {hintStep >= 2 && (
        <div className="rounded-xl bg-[var(--surface-muted)] p-2.5 text-xs text-[var(--text-secondary)] border border-[var(--border-subtle)]">
          <strong className="text-[var(--text-primary)]">Hint 2:</strong> {clue.hint2}
        </div>
      )}

      {status === 'won' ? (
        <div className="space-y-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
            <Check className="h-4 w-4" />
            Correct! {clue.name} ({clue.code})
          </div>
          <button
            onClick={nextPuzzle}
            className="rp-btn w-full rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white"
          >
            Next Mystery Station
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              value={guess}
              onChange={(e) => {
                setGuess(e.target.value);
                if (status === 'wrong') setStatus('playing');
              }}
              onKeyDown={(e) => e.key === 'Enter' && handleGuess()}
              placeholder="Station name or code (e.g. HWH)"
              className="flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-panel-solid)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
            <button
              onClick={handleGuess}
              className="rp-btn rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white"
            >
              Guess
            </button>
          </div>
          {status === 'wrong' && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              Not quite! Try another hint or check the platform count.
            </p>
          )}
          <div className="flex gap-2">
            <button
              onClick={() => setHintStep((h) => Math.min(2, h + 1))}
              className="rp-btn flex flex-1 items-center justify-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] py-1.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              Get a hint
            </button>
            <button
              onClick={() => setStatus('won')}
              className="rp-btn rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-muted)]"
            >
              Reveal
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- RAIL PASSPORT VIEW ---------- */
export function RailPassportView({
  journeys,
  trains,
  onAddJourney,
  onRemoveJourney,
  onBack,
}: {
  journeys: PassportJourney[];
  trains: Train[];
  onAddJourney: (j: PassportJourney) => void;
  onRemoveJourney: (id: string) => void;
  onBack: () => void;
}) {
  const [showForm, setShowForm] = useState(journeys.length === 0);
  const [trainNum, setTrainNum] = useState('22436');
  const [date, setDate] = useState('2026-12-27');
  const [travelClass, setTravelClass] = useState('CC');

  const totalKm = journeys.reduce((sum, j) => sum + j.distanceKm, 0);

  const handleAdd = () => {
    const match = trains.find((t) => t.number === trainNum.trim()) ?? trains[0];
    if (!match) return;
    onAddJourney({
      id: `${Date.now()}`,
      trainNumber: match.number,
      trainName: match.name,
      fromCode: match.fromCode,
      toCode: match.toCode,
      date,
      distanceKm: match.distanceKm,
      travelClass,
    });
    setShowForm(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="rp-btn flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
        <button
          onClick={() => setShowForm((s) => !s)}
          className="rp-btn flex items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-bold text-white"
        >
          <Plus className="h-3.5 w-3.5" />
          Add journey
        </button>
      </div>

      {/* Collectable Digital Ticket */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0f2b5b] via-[#1d4ed8] to-[#0ea5e9] p-4 text-white shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-white/80">
            <Ticket className="h-4 w-4" />
            Rail Passport · 2026
          </div>
          <span className="font-mono-num rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold">
            LOCAL ONLY
          </span>
        </div>
        <h3 className="mt-2 text-lg font-extrabold tracking-tight">India by rail</h3>
        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-white/20 pt-3">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-white/70">Journeys</div>
            <div className="font-mono-num text-2xl font-black">{journeys.length}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-white/70">Distance logged</div>
            <div className="font-mono-num text-2xl font-black">{totalKm.toLocaleString()} km</div>
          </div>
        </div>
      </div>

      {showForm && (
        <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3">
          <p className="text-xs font-bold text-[var(--text-primary)]">Log a journey</p>
          <label className="block text-[11px] text-[var(--text-secondary)]">
            Train number
            <input
              value={trainNum}
              onChange={(e) => setTrainNum(e.target.value)}
              placeholder="e.g. 22436"
              className="mt-0.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-panel-solid)] px-3 py-1.5 font-mono-num text-xs text-[var(--text-primary)]"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-[11px] text-[var(--text-secondary)]">
              Date
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-0.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-panel-solid)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="block text-[11px] text-[var(--text-secondary)]">
              Class
              <select
                value={travelClass}
                onChange={(e) => setTravelClass(e.target.value)}
                className="mt-0.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-panel-solid)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              >
                <option>EC</option>
                <option>CC</option>
                <option>1A</option>
                <option>2A</option>
                <option>3A</option>
                <option>SL</option>
              </select>
            </label>
          </div>
          <button
            onClick={handleAdd}
            className="rp-btn w-full rounded-xl bg-[var(--accent)] py-2 text-xs font-bold text-white"
          >
            Stamp to Passport
          </button>
        </div>
      )}

      <div className="space-y-2">
        {journeys.map((j) => (
          <div
            key={j.id}
            className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-mono-num text-[11px] font-bold text-[var(--accent)]">
                  {j.trainNumber}
                </span>
                <span className="rounded bg-[var(--surface-panel-solid)] px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-[var(--text-secondary)]">
                  {j.travelClass}
                </span>
              </div>
              <div className="truncate text-xs font-semibold text-[var(--text-primary)]">{j.trainName}</div>
              <div className="font-mono-num text-[10px] text-[var(--text-muted)]">
                {j.fromCode} → {j.toCode} · {j.distanceKm} km · {j.date}
              </div>
            </div>
            <button
              onClick={() => onRemoveJourney(j.id)}
              aria-label="Delete journey"
              className="rp-btn rounded-lg p-1.5 text-[var(--text-muted)] hover:text-rose-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- SHARED TRAIN CARD ---------- */
export function FeaturedTrainCard({
  train,
  state,
  onClick,
}: {
  train: Train;
  state: LiveTrainState | undefined;
  onClick: () => void;
}) {
  const meta = CATEGORY_MAP[train.category];
  return (
    <button
      onClick={onClick}
      className="rp-btn flex w-full items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-2.5 text-left hover:border-[var(--accent)] hover:bg-[var(--surface-panel-solid)]"
    >
      <div
        className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl text-white shadow-xs"
        style={{ background: `linear-gradient(135deg, ${meta.color}, ${meta.darkColor})` }}
      >
        <TrainFront className="h-5 w-5" />
        <span className="font-mono-num text-[9px] font-bold opacity-90">{train.category === 'vande_bharat' ? 'VB' : train.zone}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span
            className="font-mono-num rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
            style={{ backgroundColor: meta.color }}
          >
            {train.number}
          </span>
          <span className="font-mono-num flex items-center gap-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            <Gauge className="h-3 w-3" />
            {state?.active ? `≈${state.speedKmh} km/h` : formatMinHHMM(train.depMin)}
          </span>
        </div>
        <div className="mt-1 truncate text-[13px] font-bold text-[var(--text-primary)]">{train.name}</div>
        <div className="flex items-center gap-1 truncate text-[11px] text-[var(--text-muted)]">
          <MapPin className="h-3 w-3 shrink-0 text-[var(--accent)]" />
          <span className="truncate">
            {train.fromCode} → {train.toCode}
            {state?.active && state.nextStop ? ` · Next ${state.nextStop.name}` : ''}
          </span>
        </div>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
    </button>
  );
}

export { Navigation };
