import React from "react";
import { Info } from "lucide-react";

interface ParameterSliderProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  info?: string;
  disabled?: boolean;
}

/**
 * Tune-row slider (same design as TuneSlider in TuneControls):
 * 40px row, label left inside, value right inside, grey fill to a
 * vertical pill thumb (white + taller on hover/focus), ticks in
 * the middle band only. Whole row is the drag surface via an
 * invisible native range input.
 */
const ParameterSlider: React.FC<ParameterSliderProps> = ({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  info,
  disabled = false,
}) => {
  const percentage = Math.min(
    100,
    Math.max(0, ((value - min) / (max - min)) * 100)
  );

  return (
    <div
      className={`
        group relative
        h-[40px]
        w-full
        shrink-0
        select-none
        rounded-[10px]
        bg-[#1b1b1e]
        ${disabled ? "opacity-40 pointer-events-none" : ""}
      `}
    >
      {/* filled portion of the track */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 rounded-[10px] bg-[#333339]"
        style={{ width: `${percentage}%` }}
      />

      {/* tick marks — middle of the track only, clear of label and value */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-[36%] right-[15%] flex items-center justify-between"
      >
        {Array.from({ length: 5 }).map((_, i) => (
          <span
            key={i}
            className="h-[9px] w-[2px] rounded-full bg-white/[0.13]"
          />
        ))}
      </div>

      {/* vertical bar thumb at the fill edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 z-10 h-[16px] w-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#b9b9bf] shadow-[0_1px_4px_rgba(0,0,0,0.5)] transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-y-[1.35] group-hover:bg-white group-focus-within:scale-y-[1.35] group-focus-within:bg-white"
        style={{
          left: `clamp(6px, ${percentage}%, calc(100% - 6px))`,
        }}
      />

      {/* label (+ info tooltip) inside the row, left */}
      <div className="pointer-events-none absolute left-3.5 top-1/2 z-30 flex -translate-y-1/2 items-center gap-1.5">
        <span className="text-[13px] leading-none text-[#d6d6da]">
          {label}
        </span>
        {info && (
          <span className="group/info pointer-events-auto relative flex items-center">
            <Info
              size={13}
              strokeWidth={2}
              className="cursor-help text-white/40 transition-colors hover:text-white/70"
            />
            <span className="pointer-events-none absolute bottom-full left-0 z-50 mb-2 hidden w-64 -translate-x-3 rounded-xl border border-white/15 bg-[#18181c] p-3 text-[11.5px] leading-relaxed text-white/90 shadow-[0_12px_32px_rgba(0,0,0,0.6)] backdrop-blur-md group-hover/info:block">
              <span className="relative z-10 block">{info}</span>
              <span className="absolute -bottom-1 left-4 h-2 w-2 rotate-45 border-b border-r border-white/15 bg-[#18181c]" />
            </span>
          </span>
        )}
      </div>

      {/* value inside the row, right */}
      <div className="pointer-events-none absolute right-3.5 top-1/2 z-10 -translate-y-1/2 text-[13px] leading-none tabular-nums text-[#ececef]">
        {value}
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-label={label}
        onChange={(event) => onChange(Number(event.target.value))}
        className="absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0"
      />
    </div>
  );
};

export default ParameterSlider;
