'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Loader2, X, type LucideIcon } from 'lucide-react';
import type { ImageDownloadFormat } from '@/utils/ai/image';

interface AiActionBarProps {
  primaryLabel: string;
  primaryIcon: LucideIcon;
  onPrimary: () => void;
  primaryDisabled?: boolean;
  busy?: boolean;
  busyLabel?: string;
  onCancel?: () => void;
  secondaryLabel?: string;
  secondaryIcon?: LucideIcon;
  onSecondary?: () => void;
  secondaryDisabled?: boolean;
  hint?: string;
  /** When set, the download button gains a PNG / WebP / JPG chooser. */
  onDownloadAs?: (format: ImageDownloadFormat) => void;
}

const DOWNLOAD_FORMATS: Array<{
  format: ImageDownloadFormat;
  label: string;
  detail: string;
}> = [
  { format: 'png', label: 'PNG', detail: 'Lossless' },
  { format: 'webp', label: 'WebP', detail: 'Smaller' },
  { format: 'jpeg', label: 'JPG', detail: 'Compact' },
];

/**
 * Primary action shared by the AI tool rails: one white pill, an optional
 * charcoal secondary, and a cancel path while a run is in flight.
 */
export default function AiActionBar({
  primaryLabel,
  primaryIcon: PrimaryIcon,
  onPrimary,
  primaryDisabled = false,
  busy = false,
  busyLabel = 'Working…',
  onCancel,
  secondaryLabel,
  secondaryIcon: SecondaryIcon,
  onSecondary,
  secondaryDisabled = false,
  hint,
  onDownloadAs,
}: AiActionBarProps) {
  const [formatOpen, setFormatOpen] = useState(false);
  const formatMenuRef = useRef<HTMLDivElement>(null);
  const formatTriggerRef = useRef<HTMLButtonElement>(null);

  const showFormats = Boolean(onDownloadAs) && !busy;

  useEffect(() => {
    if (!showFormats) setFormatOpen(false);
  }, [showFormats]);

  useEffect(() => {
    if (!formatOpen) return;

    const firstOption =
      formatMenuRef.current?.querySelector<HTMLButtonElement>(
        '[data-download-format]'
      );
    firstOption?.focus();

    const handlePointerDown = (event: PointerEvent) => {
      if (!formatMenuRef.current?.contains(event.target as Node)) {
        setFormatOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFormatOpen(false);
        formatTriggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [formatOpen]);

  const handleFormatPick = (format: ImageDownloadFormat) => {
    setFormatOpen(false);
    onDownloadAs?.(format);
    formatTriggerRef.current?.focus();
  };

  return (
    <div className="shrink-0">
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center">
          <button
            type="button"
            onClick={onPrimary}
            disabled={busy || primaryDisabled}
            className={`inline-flex min-h-11 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 bg-[#ffffff] py-[10px] text-[14px] font-medium leading-none tracking-[-0.14px] text-[#000000] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-[#f2f2f2] active:scale-[0.98] disabled:opacity-40 ${
              busy ? 'disabled:cursor-wait' : 'disabled:cursor-not-allowed'
            } ${showFormats ? 'rounded-l-full px-3' : 'rounded-full px-[15px]'}`}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <PrimaryIcon className="h-4 w-4" />
            )}
            <span className="truncate">{busy ? busyLabel : primaryLabel}</span>
          </button>

          {showFormats ? (
            <div ref={formatMenuRef} className="relative">
              <button
                ref={formatTriggerRef}
                type="button"
                onClick={() => setFormatOpen((open) => !open)}
                aria-label="Choose download format"
                aria-haspopup="true"
                aria-expanded={formatOpen}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-r-full border-l border-black/15 bg-[#ffffff] px-1.5 text-[#000000] transition-colors duration-200 hover:bg-[#f2f2f2] active:scale-[0.98]"
              >
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${
                    formatOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {formatOpen ? (
                <div
                  role="group"
                  aria-label="Download format"
                  className="absolute bottom-full right-0 z-30 mb-2 w-44 rounded-[14px] border border-[#333333] bg-[#181818] p-1 shadow-[0_16px_40px_rgba(0,0,0,0.65)]"
                >
                  <div className="px-3 pb-1 pt-2 text-[10px] font-medium uppercase tracking-[0.08em] text-[#777777]">
                    Download as
                  </div>
                  {DOWNLOAD_FORMATS.map((item) => (
                    <button
                      key={item.format}
                      type="button"
                      data-download-format
                      onClick={() => handleFormatPick(item.format)}
                      className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-[10px] px-3 py-2 text-left text-[12px] font-medium tracking-[-0.12px] text-[#ffffff] transition-colors hover:bg-[#262626] focus-visible:bg-[#262626] focus-visible:outline-none"
                    >
                      <span>{item.label}</span>
                      <span className="text-[10px] font-normal uppercase tracking-[0.04em] text-[#777777]">
                        {item.detail}
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {busy && onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            title="Cancel the current run"
            className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/10 px-[15px] py-[10px] text-[14px] font-medium leading-none tracking-[-0.14px] text-red-300 transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-red-500/20 hover:text-red-200 active:scale-[0.98]"
          >
            <X className="h-4 w-4" />
            <span>Cancel</span>
          </button>
        ) : secondaryLabel && onSecondary ? (
          <button
            type="button"
            onClick={onSecondary}
            disabled={secondaryDisabled}
            className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#1c1c1c] px-[15px] py-[10px] text-[14px] font-medium leading-none tracking-[-0.14px] text-[#ffffff] transition-colors duration-200 hover:bg-[#262626] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-30"
          >
            {SecondaryIcon ? <SecondaryIcon className="h-4 w-4" /> : null}
            <span>{secondaryLabel}</span>
          </button>
        ) : null}
      </div>

      {hint ? (
        <p className="mt-3 text-center text-[12px] font-normal leading-[1.2] tracking-[-0.12px] text-[#999999]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
