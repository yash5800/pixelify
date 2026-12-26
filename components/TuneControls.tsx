'use client';

/* ============================================================
   TUNE ROWS (shared by every workspace): one 40px row per
   control — label left, value right, grey fill up to a vertical
   bar thumb, faint tick marks in the middle of the track only.
   Thumb scales taller + turns white on hover/focus; no border
   highlight, no blue accent, no label-above-slider stack.
   Row #1b1b1e r10 · fill #333339 · thumb #b9b9bf · label #d6d6da
   ============================================================ */
export function TuneSlider({
  id,
  label,
  value,
  min,
  max,
  step,
  valueLabel,
  onChange,
  onPointerDown,
  onReset,
  disabled = false,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  valueLabel: string;
  onChange: (value: number) => void;
  onPointerDown?: () => void;
  onReset?: () => void;
  disabled?: boolean;
}) {
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  return (
    <div className={`group relative h-[40px] shrink-0 select-none overflow-hidden rounded-[10px] bg-[#1b1b1e] ${disabled ? 'opacity-40 pointer-events-none' : ''}`}>
      {/* filled portion of the track */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 rounded-[10px] bg-[#333339]"
        style={{ width: `${pct}%` }}
      />
      {/* tick marks — middle of the track only, clear of label and value */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-[36%] right-[15%] flex items-center justify-between">
        {Array.from({ length: 5 }).map((_, i) => (
          <span key={i} className="h-[9px] w-[2px] rounded-full bg-white/[0.13]" />
        ))}
      </div>
      {/* vertical bar thumb at the fill edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 h-[16px] w-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#b9b9bf] shadow-[0_1px_4px_rgba(0,0,0,0.5)] transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-y-[1.35] group-hover:bg-white group-focus-within:scale-y-[1.35] group-focus-within:bg-white"
        style={{ left: `clamp(6px, ${pct}%, calc(100% - 6px))` }}
      />
      <label
        htmlFor={id}
        className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-[13px] leading-none text-[#d6d6da]"
      >
        {label}
      </label>
      {onReset ? (
        <button
          type="button"
          onClick={onReset}
          title={`Reset ${label}`}
          aria-label={`Reset ${label}`}
          className="absolute right-3.5 top-1/2 z-30 -translate-y-1/2 cursor-pointer text-[13px] leading-none tabular-nums text-[#ececef] transition-colors hover:text-white focus-visible:outline-none"
        >
          {valueLabel}
        </button>
      ) : (
        <output
          htmlFor={id}
          className="pointer-events-none absolute right-3.5 top-1/2 z-10 -translate-y-1/2 text-[13px] leading-none tabular-nums text-[#ececef]"
        >
          {valueLabel}
        </output>
      )}
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onPointerDown={onPointerDown}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
        className="absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0"
      />
    </div>
  );
}

export function TuneSwitchRow({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className="flex h-[40px] w-full shrink-0 cursor-pointer items-center justify-between rounded-[10px] bg-[#1b1b1e] px-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
    >
      <span className="text-[13px] leading-none text-[#d6d6da]">{label}</span>
      <span className={`relative h-6 w-10 shrink-0 rounded-full transition-colors duration-150 ${checked ? 'bg-[#45454c]' : 'bg-[#26262a]'}`}>
        <span className={`absolute top-1 h-4 w-4 rounded-full shadow transition-all duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${checked ? 'left-5 bg-white' : 'left-1 bg-[#8e8e94]'}`} />
      </span>
    </button>
  );
}
