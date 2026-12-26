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

/** Flat control group inside the rail well; heading row only when a title is given. */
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
      className={`flex flex-col gap-2 ${className}`}
    >
      {hasHeader ? (
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-1.5">
            {title ? (
              <h2 className="text-[13px] font-medium leading-[1.2] text-[#8e8e94]">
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
