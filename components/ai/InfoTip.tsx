'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';

interface InfoTipProps {
  /** Label used for the accessible description ("About …"). */
  label: string;
  children: ReactNode;
}

const TOOLTIP_WIDTH = 256;

/**
 * Small hover / focus help icon. Portals the tooltip to `document.body`
 * with fixed viewport coordinates so it never clips or causes horizontal
 * scroll inside scrollable side rails.
 */
export function InfoTip({ label, children }: InfoTipProps) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  const updatePos = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const maxLeft = Math.max(12, window.innerWidth - TOOLTIP_WIDTH - 12);
    const left = Math.round(Math.min(Math.max(12, rect.left), maxLeft));
    const top = Math.round(rect.bottom + 8);
    setPos({ top, left });
  }, []);

  const show = useCallback(() => {
    updatePos();
    setOpen(true);
  }, [updatePos]);

  const hide = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onScrollOrResize = () => updatePos();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('scroll', onScrollOrResize, { passive: true, capture: true });
    window.addEventListener('resize', onScrollOrResize);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, { capture: true });
      window.removeEventListener('resize', onScrollOrResize);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, updatePos]);

  return (
    <span className="inline-flex shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`About ${label}`}
        aria-describedby={open ? id : undefined}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        className="inline-flex cursor-help items-center justify-center rounded-full p-0.5 text-[#777777] transition-colors hover:text-[#ffffff] focus-visible:text-[#ffffff] focus-visible:outline-none"
      >
        <Info size={12} strokeWidth={2} aria-hidden="true" />
      </button>

      {open && pos && typeof document !== 'undefined'
        ? createPortal(
            <span
              id={id}
              role="tooltip"
              style={{ top: pos.top, left: pos.left, width: TOOLTIP_WIDTH }}
              className="pointer-events-none fixed z-[140] rounded-xl border border-white/15 bg-[#18181c] p-3 text-[11.5px] font-normal leading-relaxed tracking-normal text-white/90 shadow-[0_12px_32px_rgba(0,0,0,0.6)]"
            >
              {children}
            </span>,
            document.body
          )
        : null}
    </span>
  );
}
