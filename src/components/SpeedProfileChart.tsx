'use client';

import { useMemo } from 'react';
import { buildRecentPunctuality, buildSpeedProfile } from '@/lib/rail-engine';
import type { Train } from '@/lib/types';

interface SpeedProfileChartProps {
  train: Train;
  currentProgress: number;
  color: string;
}

export function SpeedProfileChart({ train, currentProgress, color }: SpeedProfileChartProps) {
  const points = useMemo(() => buildSpeedProfile(train, 40), [train]);
  const punctuality = useMemo(() => buildRecentPunctuality(train), [train]);

  const width = 320;
  const height = 112;
  const padX = 8;
  const padY = 14;
  const maxS = Math.max(120, train.maxSpeed, ...points.map((p) => p.speed));

  const coords = points.map((p) => {
    const x = padX + (p.pct / 100) * (width - padX * 2);
    const y = height - padY - (p.speed / maxS) * (height - padY * 2);
    return { x, y, ...p };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${height - padY} L${coords[0].x.toFixed(1)},${height - padY} Z`;
  const markerX = padX + Math.max(0, Math.min(1, currentProgress)) * (width - padX * 2);

  const onTimeCount = punctuality.filter((p) => p.onTime).length;
  const onTimePct = Math.round((onTimeCount / punctuality.length) * 100);

  return (
    <div className="space-y-4">
      {/* Speed Profile */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3">
        <div className="mb-2 flex items-center justify-between">
          <div>
            <h4 className="text-xs font-semibold text-[var(--text-primary)]">Speed profile</h4>
            <p className="text-[11px] text-[var(--text-muted)]">
              Modeled accel, cruise &amp; braking along stops
            </p>
          </div>
          <span className="font-mono-num rounded-md bg-[var(--surface-panel-solid)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)] border border-[var(--border-subtle)]">
            max {train.maxSpeed} km/h
          </span>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-28 w-full overflow-visible"
          role="img"
          aria-label={`Speed profile chart for ${train.name}`}
        >
          <defs>
            <linearGradient id={`sp-grad-${train.number}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.34" />
              <stop offset="100%" stopColor={color} stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {/* Baseline */}
          <line
            x1={padX}
            y1={height - padY}
            x2={width - padX}
            y2={height - padY}
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          <line
            x1={padX}
            y1={padY + (height - padY * 2) * 0.5}
            x2={width - padX}
            y2={padY + (height - padY * 2) * 0.5}
            stroke="currentColor"
            strokeOpacity="0.09"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
          <path d={areaPath} fill={`url(#sp-grad-${train.number})`} />
          <path d={linePath} fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Current progress marker */}
          <line
            x1={markerX}
            y1={4}
            x2={markerX}
            y2={height - padY}
            stroke={color}
            strokeDasharray="3 3"
            strokeWidth="1.5"
          />
          <circle cx={markerX} cy={height - padY} r="3.5" fill={color} />
          <text
            x={padX}
            y={height - 2}
            className="fill-[var(--text-muted)] text-[9px]"
          >
            {train.fromCode}
          </text>
          <text
            x={width - padX}
            y={height - 2}
            textAnchor="end"
            className="fill-[var(--text-muted)] text-[9px]"
          >
            {train.toCode} ({train.distanceKm} km)
          </text>
        </svg>
      </div>

      {/* 7-day punctuality */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3">
        <div className="mb-2.5 flex items-center justify-between">
          <div>
            <h4 className="text-xs font-semibold text-[var(--text-primary)]">Recent punctuality</h4>
            <p className="text-[11px] text-[var(--text-muted)]">7-day simulated arrival variance</p>
          </div>
          <span
            className="font-mono-num rounded-full px-2 py-0.5 text-[11px] font-semibold"
            style={{
              backgroundColor: onTimePct >= 70 ? 'rgba(22,163,74,0.14)' : 'rgba(217,119,6,0.16)',
              color: onTimePct >= 70 ? '#16a34a' : '#d97706',
            }}
          >
            {onTimePct}% ≤15m
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 items-end h-16">
          {punctuality.map((p) => {
            const barH = Math.max(14, Math.min(100, Math.round((p.delay / 75) * 100)));
            const barColor = p.delay === 0 ? '#16a34a' : p.delay <= 15 ? '#0ea5e9' : p.delay <= 40 ? '#d97706' : '#dc2626';
            return (
              <div key={p.day} className="flex flex-col items-center gap-1 h-full justify-end">
                <div className="flex flex-col items-center w-full flex-1 justify-end">
                  <span className="font-mono-num text-[9px] text-[var(--text-muted)] mb-0.5">
                    {p.delay === 0 ? '0m' : `+${p.delay}`}
                  </span>
                  <div
                    className="w-full rounded-t-md transition-all duration-300"
                    style={{ height: `${barH}%`, backgroundColor: barColor, minHeight: '6px' }}
                  />
                </div>
                <span className="text-[10px] font-medium text-[var(--text-secondary)]">{p.day}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
