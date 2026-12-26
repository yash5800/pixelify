'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { ChevronsLeftRight } from 'lucide-react';
import { STAGE_ARTBOARD_CLASS, useFitSize } from '@/components/StageShell';

interface CompareSliderProps {
  /** Object URL of the original file. Also drives the layout size. */
  beforeSrc: string;
  /** Rendered result canvas. Drawn into an on-screen canvas layer. */
  after: HTMLCanvasElement;
  beforeLabel?: string;
  afterLabel?: string;
  initialPosition?: number;
  className?: string;
}

/**
 * Before/after comparison that follows the pointer 1:1.
 *
 * The position lives in a CSS custom property so dragging never re-renders
 * React. State is only committed for the accessible slider value.
 */
export default function CompareSlider({
  beforeSrc,
  after,
  beforeLabel = 'Original',
  afterLabel = 'Result',
  initialPosition = 50,
  className = '',
}: CompareSliderProps) {
  const [rootRef, fit] = useFitSize(after.width, after.height);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sizerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const positionRef = useRef(initialPosition);
  const [position, setPosition] = useState(initialPosition);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = after.width;
    canvas.height = after.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(after, 0, 0);
  }, [after]);

  const applyPosition = useCallback((value: number) => {
    const clamped = Math.min(100, Math.max(0, value));
    positionRef.current = clamped;
    rootRef.current?.style.setProperty('--compare-pos', `${clamped}%`);
    return clamped;
  }, []);

  const commit = useCallback(
    (value: number) => {
      setPosition(applyPosition(value));
    },
    [applyPosition]
  );

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const rect = sizerRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      applyPosition(((clientX - rect.left) / rect.width) * 100);
    },
    [applyPosition]
  );

  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (event.button !== undefined && event.button !== 0) return;
      event.preventDefault();
      draggingRef.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      updateFromClientX(event.clientX);
    },
    [updateFromClientX]
  );

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (!draggingRef.current) return;
      updateFromClientX(event.clientX);
    },
    [updateFromClientX]
  );

  const endDrag = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        /* pointer capture may already be gone */
      }
      setPosition(positionRef.current);
    },
    []
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const step = event.shiftKey ? 10 : 2;
      let next = positionRef.current;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next -= step;
      else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next += step;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = 100;
      else return;
      event.preventDefault();
      commit(next);
    },
    [commit]
  );

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label="Before and after comparison"
      className={`group relative flex h-full w-full cursor-ew-resize touch-none select-none items-center justify-center ${className}`}
      style={{ ['--compare-pos' as string]: `${initialPosition}%` }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {/* Fitted artboard: the after layer is clipped above the original. */}
      <div
        ref={sizerRef}
        className={`${STAGE_ARTBOARD_CLASS} bg-[#090909]`}
        style={fit ? { width: fit.w, height: fit.h } : undefined}
      >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={beforeSrc}
        alt={beforeLabel}
        draggable={false}
        className={fit ? 'block h-full w-full' : 'block h-auto max-h-full w-auto max-w-full'}
      />

      <div
        className="pointer-events-none absolute inset-0"
        style={{ clipPath: 'inset(0 0 0 var(--compare-pos))' }}
      >
        <canvas
          ref={canvasRef}
          aria-label={afterLabel}
          className="block h-full w-full"
        />
      </div>

      <span className="pointer-events-none absolute left-3 top-3 rounded-[10px] border border-[#262626] bg-[#141414]/90 px-2.5 py-1 text-[12px] font-medium leading-none tracking-[-0.12px] text-[#999999] backdrop-blur-md">
        {beforeLabel}
      </span>
      <span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-[10px] border border-[#262626] bg-[#141414]/90 px-2.5 py-1 text-[12px] font-medium leading-none tracking-[-0.12px] text-[#ffffff] backdrop-blur-md">
        <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />
        {afterLabel}
      </span>

      <div
        className="pointer-events-none absolute inset-y-0 z-10 w-px bg-[#ffffff]/80 shadow-[0_0_18px_rgba(0,0,0,0.45)]"
        style={{ left: 'var(--compare-pos)' }}
      />
      <div
        role="slider"
        tabIndex={0}
        aria-label="Comparison position"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(position)}
        aria-valuetext={`${Math.round(position)}% original`}
        onKeyDown={handleKeyDown}
        className="absolute top-1/2 z-20 grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize place-items-center rounded-full border border-[#262626] bg-[#ffffff] text-[#000000] shadow-[0_8px_30px_rgba(0,0,0,0.45)] outline-none transition-transform duration-200 hover:scale-105"
        style={{ left: 'var(--compare-pos)' }}
      >
        <ChevronsLeftRight size={17} strokeWidth={2.4} />
      </div>
      </div>
    </div>
  );
}
