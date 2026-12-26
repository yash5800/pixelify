'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface HorizontalPillScrollProps {
  children: ReactNode;
  ariaLabel?: string;
  className?: string;
  stripClassName?: string;
  fadeFromColor?: string;
  arrowVariant?: 'pill' | 'plain' | 'bare-overlay' | 'curved';
  arrowSize?: number;
  arrowTopClass?: string;
}

function CurvedChevron({ dir, size = 14 }: { dir: 'left' | 'right'; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {dir === 'left' ? (
        <path d="M15.5 5.5C12.2 8.9 10.5 10.9 10.5 12C10.5 13.1 12.2 15.1 15.5 18.5" />
      ) : (
        <path d="M8.5 5.5C11.8 8.9 13.5 10.9 13.5 12C13.5 13.1 11.8 15.1 8.5 18.5" />
      )}
    </svg>
  );
}

export default function HorizontalPillScroll({
  children,
  ariaLabel,
  className = '',
  stripClassName = 'flex gap-1.5 overflow-x-auto pb-1 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
  arrowVariant = 'plain',
  arrowSize = 22,
  arrowTopClass = 'top-1/2',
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

  const transparentArrowStyle = {
    backgroundColor: 'transparent',
    background: 'none',
    border: 'none',
    boxShadow: 'none',
    backdropFilter: 'none',
  } as const;

  if (arrowVariant === 'curved') {
    return (
      <div className={`flex min-w-0 items-center gap-1 ${className}`}>
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollByDirection(-1)}
            aria-label={ariaLabel ? `Scroll ${ariaLabel} left` : 'Scroll left'}
            title="Scroll left"
            className="studio-no-focus-ring inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#303036] bg-[#1c1c20] text-[#d4d4d8] shadow-sm transition-all duration-150 hover:border-[#0099ff]/60 hover:bg-[#25252b] hover:text-white active:scale-95"
          >
            <CurvedChevron dir="left" size={Math.min(16, Math.max(12, arrowSize))} />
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
            className="studio-no-focus-ring inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#303036] bg-[#1c1c20] text-[#d4d4d8] shadow-sm transition-all duration-150 hover:border-[#0099ff]/60 hover:bg-[#25252b] hover:text-white active:scale-95"
          >
            <CurvedChevron dir="right" size={Math.min(16, Math.max(12, arrowSize))} />
          </button>
        )}
      </div>
    );
  }

  if (arrowVariant === 'plain' || arrowVariant === 'bare-overlay') {
    if (arrowVariant === 'bare-overlay') {
      return (
        <div className={`relative min-w-0 ${className}`}>
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scrollByDirection(-1)}
              aria-label={ariaLabel ? `Scroll ${ariaLabel} left` : 'Scroll left'}
              title="Scroll left"
              style={transparentArrowStyle}
              className={`studio-no-focus-ring absolute left-1.5 ${arrowTopClass} z-10 inline-flex h-11 w-9 -translate-y-1/2 cursor-pointer appearance-none items-center justify-center border-0 bg-transparent p-0 text-white/90 shadow-none outline-none transition-[color,transform] duration-150 hover:scale-110 hover:bg-transparent hover:text-white active:scale-95`}
            >
              <ChevronLeft
                size={arrowSize}
                strokeWidth={2.3}
                style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.7))' }}
              />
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
              style={transparentArrowStyle}
              className={`studio-no-focus-ring absolute right-1.5 ${arrowTopClass} z-10 inline-flex h-11 w-9 -translate-y-1/2 cursor-pointer appearance-none items-center justify-center border-0 bg-transparent p-0 text-white/90 shadow-none outline-none transition-[color,transform] duration-150 hover:scale-110 hover:bg-transparent hover:text-white active:scale-95`}
            >
              <ChevronRight
                size={arrowSize}
                strokeWidth={2.3}
                style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.7))' }}
              />
            </button>
          )}
        </div>
      );
    }
    return (
      <div className={`flex min-w-0 items-center gap-1 ${className}`}>
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollByDirection(-1)}
            aria-label={ariaLabel ? `Scroll ${ariaLabel} left` : 'Scroll left'}
            title="Scroll left"
            style={transparentArrowStyle}
            className="studio-no-focus-ring inline-flex h-9 w-7 shrink-0 cursor-pointer appearance-none items-center justify-center self-center border-0 bg-transparent p-0 text-[#e4e4e7]/85 shadow-none outline-none transition-[color,transform] duration-150 hover:scale-110 hover:bg-transparent hover:text-white active:scale-95"
          >
            <ChevronLeft size={arrowSize} strokeWidth={2.3} />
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
            style={transparentArrowStyle}
            className="studio-no-focus-ring inline-flex h-9 w-7 shrink-0 cursor-pointer appearance-none items-center justify-center self-center border-0 bg-transparent p-0 text-[#e4e4e7]/85 shadow-none outline-none transition-[color,transform] duration-150 hover:scale-110 hover:bg-transparent hover:text-white active:scale-95"
          >
            <ChevronRight size={arrowSize} strokeWidth={2.3} />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`relative min-w-0 ${className}`}>
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByDirection(-1)}
          aria-label={ariaLabel ? `Scroll ${ariaLabel} left` : 'Scroll left'}
          title="Scroll left"
          style={transparentArrowStyle}
          className="studio-no-focus-ring absolute left-0 top-1/2 z-10 inline-flex h-10 w-8 -translate-y-1/2 cursor-pointer appearance-none items-center justify-center border-0 bg-transparent p-0 text-[#e4e4e7]/85 shadow-none outline-none transition-[color,transform] duration-150 hover:scale-110 hover:bg-transparent hover:text-white active:scale-95"
        >
          <ChevronLeft size={arrowSize} strokeWidth={2.3} />
        </button>
      )}

      <div ref={scrollerRef} aria-label={ariaLabel} className={stripClassName}>
        {children}
      </div>

      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByDirection(1)}
          aria-label={ariaLabel ? `Scroll ${ariaLabel} right` : 'Scroll right'}
          title="Scroll right"
          style={transparentArrowStyle}
          className="studio-no-focus-ring absolute right-0 top-1/2 z-10 inline-flex h-10 w-8 -translate-y-1/2 cursor-pointer appearance-none items-center justify-center border-0 bg-transparent p-0 text-[#e4e4e7]/85 shadow-none outline-none transition-[color,transform] duration-150 hover:scale-110 hover:bg-transparent hover:text-white active:scale-95"
        >
          <ChevronRight size={arrowSize} strokeWidth={2.3} />
        </button>
      )}
    </div>
  );
}
