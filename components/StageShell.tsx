'use client';

import {
  forwardRef,
  useEffect,
  useRef,
  useState,
  type MouseEventHandler,
  type PointerEventHandler,
  type ReactNode,
  type WheelEventHandler,
} from 'react';

/* ============================================================
   STAGE SHELL — the one canvas chrome shared by every workspace
   (extracted from BG Remover's BGComparator stage): flat
   near-black backdrop, 24px radius, hairline border, centered
   flex content. Sizing (height/flex) comes from the caller via
   className; padding via padClass (BG total image margin is
   padClass + the artboard's own inset).
   ============================================================ */
interface StageShellProps {
  children: ReactNode;
  className?: string;
  padClass?: string;
  cursorClass?: string;
  onPointerDown?: PointerEventHandler<HTMLDivElement>;
  onPointerMove?: PointerEventHandler<HTMLDivElement>;
  onPointerUp?: PointerEventHandler<HTMLDivElement>;
  onPointerCancel?: PointerEventHandler<HTMLDivElement>;
  onPointerEnter?: PointerEventHandler<HTMLDivElement>;
  onPointerLeave?: PointerEventHandler<HTMLDivElement>;
  onWheel?: WheelEventHandler<HTMLDivElement>;
  onClick?: MouseEventHandler<HTMLDivElement>;
}

const StageShell = forwardRef<HTMLDivElement, StageShellProps>(function StageShell(
  {
    children,
    className = '',
    padClass = 'p-2',
    cursorClass = '',
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onPointerEnter,
    onPointerLeave,
    onWheel,
    onClick,
  },
  ref
) {
  return (
    <div
      ref={ref}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onWheel={onWheel}
      onClick={onClick}
      className={`px-stage-backdrop relative flex items-center justify-center overflow-hidden rounded-[24px] border border-white/[0.08] shadow-2xl isolate select-none ${padClass} ${cursorClass} ${className}`}
    >
      {children}
    </div>
  );
});

export default StageShell;

/* BG-style fitted artboard card used inside the shell. */
export const STAGE_ARTBOARD_CLASS =
  'relative shrink-0 overflow-hidden rounded-[16px] border border-white/10 shadow-2xl';

/**
 * Measure a stage-sized element and compute the BG-style fitted
 * artboard size for content with natural dimensions (contain-fit
 * with an even inset on both axes, scaling up small images).
 * Returns [ref, fit] — attach ref to the measuring/sizing box.
 */
export function useFitSize(
  naturalW: number | null | undefined,
  naturalH: number | null | undefined,
  inset = 16
): [React.RefObject<HTMLDivElement>, { w: number; h: number } | null] {
  const ref = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setAvail({ w: el.clientWidth, h: el.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const fit =
    avail && naturalW && naturalH && naturalW > 0 && naturalH > 0
      ? (() => {
          const scale = Math.min((avail.w - inset) / naturalW, (avail.h - inset) / naturalH);
          return {
            w: Math.max(1, Math.round(naturalW * scale)),
            h: Math.max(1, Math.round(naturalH * scale)),
          };
        })()
      : null;

  return [ref, fit];
}
