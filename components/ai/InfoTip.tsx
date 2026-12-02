'use client';

import { useId, type ReactNode } from 'react';
import { Info } from 'lucide-react';

interface InfoTipProps {
  /** Label used for the accessible description ("About …"). */
  label: string;
  children: ReactNode;
}

/**
 * Small hover / focus help icon. The tooltip stays hidden until it is needed
 * so explanatory copy no longer takes permanent space in the rail.
 */
export function InfoTip({ label, children }: InfoTipProps) {
  const id = useId();

  return (
    <span className="group relative inline-flex shrink-0">
      <button
        type="button"
        aria-label={`About ${label}`}
        aria-describedby={id}
        className="inline-flex cursor-help items-center justify-center rounded-full p-0.5 text-[#777777] transition-colors hover:text-[#ffffff] focus-visible:text-[#ffffff] focus-visible:outline-none"
      >
        <Info size={12} strokeWidth={2} aria-hidden="true" />
      </button>

      <span
        id={id}
        role="tooltip"
        className="pointer-events-none absolute left-0 top-full z-30 mt-2 hidden w-64 rounded-xl border border-white/15 bg-[#18181c] p-3 text-[11.5px] font-normal leading-relaxed tracking-normal text-white/90 shadow-[0_12px_32px_rgba(0,0,0,0.6)] group-hover:block group-focus-within:block"
      >
        {children}
      </span>
    </span>
  );
}
