'use client';

import { Hand, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;

/** Keep zoom on the same 25% grid the stage has always used. */
function clampZoom(value: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(value * 100) / 100));
}

interface StageZoomControlsProps {
  zoom: number;
  onZoomChange: (zoom: number) => void;
  panEnabled?: boolean;
  onPanEnabledChange?: (enabled: boolean) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Shared stage toolbar used by the AI workspaces, BG Remover and Upscaler.
 *
 * Zoom is capped at 50%-300% in 25% steps. The hand is deliberately only
 * available above 100%, where there is actually overflow to move, and resets
 * to off whenever the stage returns to fit. This mirrors the Object Remover
 * behaviour across every editor.
 */
export default function StageZoomControls({
  zoom,
  onZoomChange,
  panEnabled = false,
  onPanEnabledChange,
  disabled = false,
  className = '',
}: StageZoomControlsProps) {
  const setZoom = (next: number) => onZoomChange(clampZoom(next));
  const handDisabled = disabled || zoom <= 1 || !onPanEnabledChange;

  return (
    <div
      className={`flex h-10 shrink-0 items-center gap-1 rounded-[12px] border border-[#262626] bg-[#141414] p-1 ${className}`}
    >
      <button
        type="button"
        onClick={() => setZoom(zoom - ZOOM_STEP)}
        disabled={disabled || zoom <= MIN_ZOOM}
        aria-label="Zoom out"
        title="Zoom out"
        className="grid h-8 w-8 cursor-pointer place-items-center rounded-[8px] text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-[#ffffff] disabled:cursor-not-allowed disabled:opacity-30"
      >
        <ZoomOut size={15} />
      </button>
      <button
        type="button"
        onClick={() => setZoom(1)}
        disabled={disabled}
        aria-label="Reset zoom"
        title="Reset zoom"
        className="h-8 min-w-11 cursor-pointer rounded-[8px] px-2 text-center text-[12px] font-medium tabular-nums text-[#ffffff] transition-colors hover:bg-[#1c1c1c] disabled:cursor-not-allowed disabled:opacity-30"
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        onClick={() => setZoom(zoom + ZOOM_STEP)}
        disabled={disabled || zoom >= MAX_ZOOM}
        aria-label="Zoom in"
        title="Zoom in"
        className="grid h-8 w-8 cursor-pointer place-items-center rounded-[8px] text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-[#ffffff] disabled:cursor-not-allowed disabled:opacity-30"
      >
        <ZoomIn size={15} />
      </button>
      <span className="mx-0.5 h-4 w-px bg-[#262626]" />
      <button
        type="button"
        onClick={() => onPanEnabledChange?.(!panEnabled)}
        disabled={handDisabled}
        aria-label="Pan image"
        aria-pressed={panEnabled}
        title={
          zoom <= 1
            ? 'Zoom in to move the image'
            : panEnabled
              ? 'Pan enabled — drag to move'
              : 'Pan image'
        }
        className={`grid h-8 w-8 cursor-pointer place-items-center rounded-[8px] transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
          panEnabled
            ? 'bg-[#262626] text-[#ffffff]'
            : 'text-[#999999] hover:bg-[#1c1c1c] hover:text-[#ffffff]'
        }`}
      >
        <Hand size={14} />
      </button>
      <button
        type="button"
        onClick={() => setZoom(1)}
        disabled={disabled}
        aria-label="Reset zoom"
        title="Reset zoom"
        className="grid h-8 w-8 cursor-pointer place-items-center rounded-[8px] text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-[#ffffff] disabled:cursor-not-allowed disabled:opacity-30"
      >
        <RotateCcw size={15} />
      </button>
    </div>
  );
}
