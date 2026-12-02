'use client';

import { Download, ImagePlus, RotateCcw, type LucideIcon } from 'lucide-react';

interface ResultActionsProps {
  onDownload: () => void;
  onStartOver: () => void;
  onNewImage: () => void;
  startOverLabel?: string;
  startOverIcon?: LucideIcon;
  disabled?: boolean;
}

/** Shared post-inference action row used under every result stage. */
export default function ResultActions({
  onDownload,
  onStartOver,
  onNewImage,
  startOverLabel = 'Edit again',
  startOverIcon: StartOverIcon = RotateCcw,
  disabled = false,
}: ResultActionsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onDownload}
        disabled={disabled}
        className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-black transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50"
      >
        <Download size={16} strokeWidth={2.2} />
        Download PNG
      </button>

      <button
        type="button"
        onClick={onStartOver}
        disabled={disabled}
        className="inline-flex h-11 items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 text-sm font-medium text-white transition-colors hover:bg-white/[0.09] disabled:pointer-events-none disabled:opacity-50"
      >
        <StartOverIcon size={15} />
        {startOverLabel}
      </button>

      <button
        type="button"
        onClick={onNewImage}
        disabled={disabled}
        className="inline-flex h-11 items-center gap-2 rounded-full px-3 text-sm font-medium text-neutral-400 transition-colors hover:bg-white/[0.05] hover:text-white disabled:pointer-events-none disabled:opacity-50"
      >
        <ImagePlus size={15} />
        New image
      </button>
    </div>
  );
}
