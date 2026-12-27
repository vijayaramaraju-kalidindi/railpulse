'use client';

interface IndianStationBoardProps {
  name: string;
  hindiName?: string;
  code: string;
  zone?: string;
}

export function IndianStationBoard({ name, hindiName, code, zone }: IndianStationBoardProps) {
  const cleanName = name.toUpperCase();
  return (
    <div
      className="relative overflow-hidden rounded-xl border-[3px] border-[#111827] bg-[#facc15] px-4 py-3 text-[#111827] shadow-[0_6px_18px_rgba(15,23,42,0.18)]"
      role="img"
      aria-label={`Indian Railways station board for ${name} (${code})`}
    >
      {/* Subtle weather bevel & diagonal sheen */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(160deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 45%, rgba(0,0,0,0.06) 100%)',
        }}
      />
      {/* Corner bolts */}
      <span className="absolute left-2 top-2 h-1.5 w-1.5 rounded-full bg-[#111827]/40" />
      <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#111827]/40" />
      <span className="absolute bottom-2 left-2 h-1.5 w-1.5 rounded-full bg-[#111827]/40" />
      <span className="absolute bottom-2 right-2 h-1.5 w-1.5 rounded-full bg-[#111827]/40" />

      <div className="relative flex flex-col items-center justify-center text-center">
        {hindiName ? (
          <div className="text-base font-extrabold leading-tight tracking-wide text-[#111827]/95">
            {hindiName}
          </div>
        ) : null}
        <div className="mt-0.5 text-lg font-black leading-tight tracking-[0.04em] text-[#111827]">
          {cleanName}
        </div>
        <div className="mt-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#111827]/80">
          <span className="font-mono-num rounded bg-[#111827] px-1.5 py-0.5 text-[#facc15]">
            {code}
          </span>
          {zone ? <span>{zone} RAILWAY</span> : <span>INDIAN RAILWAYS</span>}
        </div>
      </div>
    </div>
  );
}
