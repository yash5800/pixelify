'use client';

import { Loader2, type LucideIcon } from 'lucide-react';

interface RunButtonProps {
  onClick: () => void;
  disabled?: boolean;
  busy?: boolean;
  icon: LucideIcon;
  children: string;
  hint?: string;
}

/** Full-width primary action shared by the three tool rails. */
export default function RunButton({
  onClick,
  disabled = false,
  busy = false,
  icon: Icon,
  children,
  hint,
}: RunButtonProps) {
  return (
    <div>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || busy}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-black transition-transform duration-200 hover:scale-[1.01] active:scale-[0.99] disabled:pointer-events-none disabled:opacity-40"
      >
        {busy ? (
          <Loader2 size={16} className="animate-spin" />
        ) : (
          <Icon size={16} strokeWidth={2.2} />
        )}
        {busy ? 'Working…' : children}
      </button>
      {hint ? (
        <p className="mt-2.5 text-center text-[11px] leading-relaxed text-neutral-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
