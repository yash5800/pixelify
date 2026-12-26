'use client';

import { Loader2, X, type LucideIcon } from 'lucide-react';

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
}

/**
 * Primary action shared by the AI tool rails: one white full-width
 * run/re-run button (BG Remover Re-run style), an optional charcoal
 * secondary, and a cancel path while a run is in flight. Downloads
 * live in the stage header Export menu, not here.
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
}: AiActionBarProps) {
  return (
    <div className="shrink-0">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onPrimary}
          disabled={busy || primaryDisabled}
          className={`inline-flex h-[46px] min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-white px-[15px] text-[14px] font-medium leading-none text-black transition-colors duration-150 hover:bg-[#ededed] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:opacity-40 ${
            busy ? 'disabled:cursor-wait' : 'disabled:cursor-not-allowed'
          }`}
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <PrimaryIcon className="h-4 w-4" />
          )}
          <span className="truncate">{busy ? busyLabel : primaryLabel}</span>
        </button>

        {busy && onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            title="Cancel the current run"
            className="inline-flex h-[46px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-[#26262a] px-4 text-[14px] font-medium leading-none text-[#c9c9cd] transition-colors duration-150 hover:bg-[#ef4444] hover:text-white active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
          >
            <X className="h-4 w-4" />
            <span>Cancel</span>
          </button>
        ) : secondaryLabel && onSecondary ? (
          <button
            type="button"
            onClick={onSecondary}
            disabled={secondaryDisabled}
            className="inline-flex h-[46px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-[#1b1b1e] px-4 text-[14px] font-medium leading-none text-white transition-colors duration-150 hover:bg-[#202024] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:cursor-not-allowed disabled:opacity-30"
          >
            {SecondaryIcon ? <SecondaryIcon className="h-4 w-4" /> : null}
            <span>{secondaryLabel}</span>
          </button>
        ) : null}
      </div>

      {hint ? (
        <p className="mt-2 text-center text-[12px] leading-[1.2] text-[#8e8e94]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
