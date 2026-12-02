'use client';

import type { ReactNode } from 'react';
import { InfoTip } from '@/components/ai/InfoTip';

interface RailSectionProps {
  /** Optional heading; the divider stays so the rail keeps its rhythm. */
  title?: string;
  /** Optional hover help shown from an icon beside the title. */
  info?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Hairline-separated control group; keeps the rail flat instead of card-in-card. */
export function RailSection({
  title,
  info,
  aside,
  children,
  className = '',
}: RailSectionProps) {
  const hasHeader = Boolean(title || aside);

  return (
    <section
      className={`border-t border-[#262626] ${hasHeader ? 'pt-5' : 'pt-4'} ${className}`}
    >
      {hasHeader ? (
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-1.5">
            {title ? (
              <h2 className="text-[13px] font-medium leading-[1.2] tracking-[-0.13px] text-[#999999]">
                {title}
              </h2>
            ) : null}
            {info && title ? <InfoTip label={title}>{info}</InfoTip> : null}
          </div>
          {aside}
        </div>
      ) : null}
      {children}
    </section>
  );
}
