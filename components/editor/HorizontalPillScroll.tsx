'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface HorizontalPillScrollProps {
  children: ReactNode;
  ariaLabel?: string;
  className?: string;
  stripClassName?: string;
  fadeFromColor?: string;
  arrowVariant?: 'pill' | 'plain';
}

export default function HorizontalPillScroll({
  children,
  ariaLabel,
  className = '',
  stripClassName = 'flex gap-1.5 overflow-x-auto pb-1 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
  fadeFromColor = '#141414',
  arrowVariant = 'plain',
}: HorizontalPillScrollProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const syncOverflow = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(maxScroll > 2 && el.scrollLeft < maxScroll - 2);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;

    syncOverflow();
    const raf = window.requestAnimationFrame(syncOverflow);
    el.addEventListener('scroll', syncOverflow, { passive: true });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncOverflow);
      ro.observe(el);
      if (el.firstElementChild) {
        ro.observe(el.firstElementChild);
      }
    }

    let mo: MutationObserver | null = null;
    if (typeof MutationObserver !== 'undefined') {
      mo = new MutationObserver(syncOverflow);
      mo.observe(el, { childList: true, subtree: true });
    }

    return () => {
      window.cancelAnimationFrame(raf);
      el.removeEventListener('scroll', syncOverflow);
      ro?.disconnect();
      mo?.disconnect();
    };
  }, [syncOverflow, children]);

  const scrollByDirection = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(120, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  if (arrowVariant === 'plain') {
    return (
      <div className={`flex min-w-0 items-center gap-1 ${className}`}>
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollByDirection(-1)}
            aria-label={ariaLabel ? `Scroll ${ariaLabel} left` : 'Scroll left'}
            title="Scroll left"
            style={{ backgroundColor: 'transparent', background: 'none', border: 'none', boxShadow: 'none' }}
            className="studio-no-focus-ring inline-flex h-7 w-5 shrink-0 cursor-pointer appearance-none items-center justify-center border-0 bg-transparent p-0 text-[#c4c4cc] shadow-none outline-none transition-colors hover:bg-transparent hover:text-white active:scale-95"
          >
            <ChevronLeft size={16} strokeWidth={2.2} />
          </button>
        )}

        <div ref={scrollerRef} aria-label={ariaLabel} className={`min-w-0 flex-1 ${stripClassName}`}>
          {children}
        </div>

        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollByDirection(1)}
            aria-label={ariaLabel ? `Scroll ${ariaLabel} right` : 'Scroll right'}
            title="Scroll right"
            style={{ backgroundColor: 'transparent', background: 'none', border: 'none', boxShadow: 'none' }}
            className="studio-no-focus-ring inline-flex h-7 w-5 shrink-0 cursor-pointer appearance-none items-center justify-center border-0 bg-transparent p-0 text-[#c4c4cc] shadow-none outline-none transition-colors hover:bg-transparent hover:text-white active:scale-95"
          >
            <ChevronRight size={16} strokeWidth={2.2} />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`relative min-w-0 ${className}`}>
      {canScrollLeft && (
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center pr-4"
          style={{
            background: `linear-gradient(90deg, ${fadeFromColor} 38%, transparent 100%)`,
          }}
        >
          <button
            type="button"
            onClick={() => scrollByDirection(-1)}
            aria-label={ariaLabel ? `Scroll ${ariaLabel} left` : 'Scroll left'}
            title="Scroll left"
            className="pointer-events-auto grid h-6 w-6 cursor-pointer place-items-center rounded-full border border-[#2f2f2f] bg-[#1a1a1a]/95 text-[#d4d4d4] shadow-[0_2px_8px_rgba(0,0,0,0.45)] transition hover:border-[#0099ff]/60 hover:bg-[#242424] hover:text-white active:scale-95"
          >
            <ChevronLeft size={13} strokeWidth={2.2} />
          </button>
        </div>
      )}

      <div ref={scrollerRef} aria-label={ariaLabel} className={stripClassName}>
        {children}
      </div>

      {canScrollRight && (
        <div
          className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center pl-4"
          style={{
            background: `linear-gradient(270deg, ${fadeFromColor} 38%, transparent 100%)`,
          }}
        >
          <button
            type="button"
            onClick={() => scrollByDirection(1)}
            aria-label={ariaLabel ? `Scroll ${ariaLabel} right` : 'Scroll right'}
            title="Scroll right"
            className="pointer-events-auto grid h-6 w-6 cursor-pointer place-items-center rounded-full border border-[#2f2f2f] bg-[#1a1a1a]/95 text-[#d4d4d4] shadow-[0_2px_8px_rgba(0,0,0,0.45)] transition hover:border-[#0099ff]/60 hover:bg-[#242424] hover:text-white active:scale-95"
          >
            <ChevronRight size={13} strokeWidth={2.2} />
          </button>
        </div>
      )}
    </div>
  );
}
