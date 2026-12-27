'use client';

import type { Train } from '@/lib/types';
import { CATEGORY_MAP } from '@/lib/constants';

interface CoachFormationBarProps {
  train: Train;
}

interface CoachUnit {
  code: string;
  label: string;
  bg: string;
  fg: string;
}

function buildFormation(train: Train): CoachUnit[] {
  const cat = train.category;
  if (cat === 'vande_bharat') {
    return [
      { code: 'DTC', label: 'Cab', bg: '#0066ff', fg: '#ffffff' },
      { code: 'C1', label: 'Chair', bg: '#2563eb', fg: '#ffffff' },
      { code: 'C2', label: 'Chair', bg: '#2563eb', fg: '#ffffff' },
      { code: 'E1', label: 'Exec', bg: '#0284c7', fg: '#ffffff' },
      { code: 'E2', label: 'Exec', bg: '#0284c7', fg: '#ffffff' },
      { code: 'C3', label: 'Chair', bg: '#2563eb', fg: '#ffffff' },
      { code: 'C4', label: 'Chair', bg: '#2563eb', fg: '#ffffff' },
      { code: 'C5', label: 'Chair', bg: '#2563eb', fg: '#ffffff' },
      { code: 'DTC', label: 'Cab', bg: '#0066ff', fg: '#ffffff' },
    ];
  }
  if (cat === 'rajdhani') {
    return [
      { code: 'WAP-7', label: 'Loco', bg: '#1e293b', fg: '#f8fafc' },
      { code: 'EOG', label: 'Power', bg: '#475569', fg: '#f8fafc' },
      { code: 'H1', label: '1A', bg: '#9f1239', fg: '#ffffff' },
      { code: 'A1', label: '2A', bg: '#e11d48', fg: '#ffffff' },
      { code: 'A2', label: '2A', bg: '#e11d48', fg: '#ffffff' },
      { code: 'PC', label: 'Pantry', bg: '#d97706', fg: '#ffffff' },
      { code: 'B1', label: '3A', bg: '#fb7185', fg: '#0f172a' },
      { code: 'B2', label: '3A', bg: '#fb7185', fg: '#0f172a' },
      { code: 'B3', label: '3A', bg: '#fb7185', fg: '#0f172a' },
      { code: 'EOG', label: 'Power', bg: '#475569', fg: '#f8fafc' },
    ];
  }
  if (cat === 'shatabdi') {
    return [
      { code: 'WAP-5', label: 'Loco', bg: '#1e293b', fg: '#f8fafc' },
      { code: 'E1', label: 'Exec', bg: '#6d28d9', fg: '#ffffff' },
      { code: 'C1', label: 'CC', bg: '#7c3aed', fg: '#ffffff' },
      { code: 'C2', label: 'CC', bg: '#7c3aed', fg: '#ffffff' },
      { code: 'C3', label: 'CC', bg: '#7c3aed', fg: '#ffffff' },
      { code: 'C4', label: 'CC', bg: '#7c3aed', fg: '#ffffff' },
      { code: 'C5', label: 'CC', bg: '#7c3aed', fg: '#ffffff' },
      { code: 'EOG', label: 'Power', bg: '#475569', fg: '#f8fafc' },
    ];
  }
  if (cat === 'suburban') {
    return [
      { code: 'DM', label: 'Motor', bg: '#0f766e', fg: '#ffffff' },
      { code: 'T1', label: 'EMU', bg: '#0d9488', fg: '#ffffff' },
      { code: 'L1', label: 'Ladies', bg: '#db2777', fg: '#ffffff' },
      { code: 'FC', label: '1st', bg: '#ca8a04', fg: '#ffffff' },
      { code: 'T2', label: 'EMU', bg: '#0d9488', fg: '#ffffff' },
      { code: 'T3', label: 'EMU', bg: '#0d9488', fg: '#ffffff' },
      { code: 'DM', label: 'Motor', bg: '#0f766e', fg: '#ffffff' },
    ];
  }
  return [
    { code: 'LOCO', label: 'WAP-4', bg: '#1e293b', fg: '#f8fafc' },
    { code: 'SLR', label: 'Guard', bg: '#475569', fg: '#f8fafc' },
    { code: 'GEN', label: 'UR', bg: '#64748b', fg: '#ffffff' },
    { code: 'S1', label: 'SL', bg: '#ea580c', fg: '#ffffff' },
    { code: 'S2', label: 'SL', bg: '#ea580c', fg: '#ffffff' },
    { code: 'S3', label: 'SL', bg: '#ea580c', fg: '#ffffff' },
    { code: 'B1', label: '3A', bg: '#2563eb', fg: '#ffffff' },
    { code: 'A1', label: '2A', bg: '#7c3aed', fg: '#ffffff' },
    { code: 'SLR', label: 'Guard', bg: '#475569', fg: '#f8fafc' },
  ];
}

export function CoachFormationBar({ train }: CoachFormationBarProps) {
  const meta = CATEGORY_MAP[train.category];
  const coaches = buildFormation(train);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Rake &amp; locomotive
            </p>
            <h4 className="mt-0.5 text-sm font-bold text-[var(--text-primary)]">{meta.loco}</h4>
            <p className="text-xs text-[var(--text-secondary)]">{meta.formation}</p>
          </div>
          <span
            className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white"
            style={{ backgroundColor: meta.color }}
          >
            {meta.shortLabel}
          </span>
        </div>

        {/* Scrollable coach rake diagram */}
        <div className="rp-scroll mt-3.5 flex items-center gap-1 overflow-x-auto pb-1.5">
          {coaches.map((c, idx) => (
            <div
              key={`${c.code}-${idx}`}
              className="flex shrink-0 flex-col items-center justify-center rounded-md px-2 py-1.5 min-w-[44px] shadow-xs"
              style={{
                backgroundColor: c.bg,
                color: c.fg,
                borderTopLeftRadius: idx === 0 ? '12px' : '5px',
                borderBottomLeftRadius: idx === 0 ? '8px' : '5px',
                borderTopRightRadius: idx === coaches.length - 1 ? '12px' : '5px',
                borderBottomRightRadius: idx === coaches.length - 1 ? '8px' : '5px',
              }}
            >
              <span className="font-mono-num text-[10px] font-bold leading-none">{c.code}</span>
              <span className="mt-0.5 text-[9px] opacity-85 leading-none">{c.label}</span>
            </div>
          ))}
        </div>

        {/* Track rails beneath coaches */}
        <div className="mt-0.5 h-0.5 w-full rounded-full bg-[var(--border-strong)]" />
        <p className="mt-2 text-[11px] text-[var(--text-muted)]">
          Illustrative coach order from front locomotive to trailing end. Verify final platform position on NTES before boarding.
        </p>
      </div>

      {/* Classes available */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Classes &amp; metadata
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {(train.classes.length > 0 ? train.classes : ['CC', 'SL', '3A', '2A']).map((cls) => (
            <span
              key={cls}
              className="font-mono-num rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-panel-solid)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]"
            >
              {cls}
            </span>
          ))}
          <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-panel-solid)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
            Zone: {train.zone}
          </span>
          {train.returnTrain ? (
            <span className="font-mono-num rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-panel-solid)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
              Return: {train.returnTrain}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
