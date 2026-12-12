'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import '@/styles/landing-compare.css';

interface LandingCompareProps {
  beforeSrc: string;
  afterSrc: string;
  beforeAlt: string;
  afterAlt: string;
  beforeLabel?: string;
  afterLabel?: string;
  fileName?: string;
  meta?: string;
  initial?: number;
  className?: string;
  /** Dashed detection box over the subject, e.g. "Face 01". */
  detectLabel?: string;
  /** Sweep the handle once when the frame enters the viewport. */
  autoSweep?: boolean;
  /** Label for the foot link. */
  linkLabel?: string;
  /** Show the scan icon before the meta text. */
  metaIcon?: boolean;
  /** Chip marker: the default is a dot, "sparkle" matches the Visage chip. */
  chipIcon?: 'dot' | 'sparkle';
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function easeInOut(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/* ============================================================
   Accessible before/after comparison used by the landing
   sections. Pointer drag, arrow keys, Home/End, plus the
   landing-page auto sweep that plays once in view.
   ============================================================ */
export default function LandingCompare({
  beforeSrc,
  afterSrc,
  beforeAlt,
  afterAlt,
  beforeLabel = 'Source',
  afterLabel = 'Restored',
  fileName = 'archive_0142.jpg',
  meta = 'On-device · full resolution',
  initial = 50,
  className = '',
  detectLabel,
  autoSweep = false,
  linkLabel = 'Try it on your own photo',
  metaIcon = false,
  chipIcon = 'dot',
}: LandingCompareProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(initial);
  const [dragging, setDragging] = useState(false);
  const [used, setUsed] = useState(false);
  const [inView, setInView] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const touchedRef = useRef(false);
  const sweepFrameRef = useRef(0);

  const stopSweep = useCallback(() => {
    if (sweepFrameRef.current) cancelAnimationFrame(sweepFrameRef.current);
    sweepFrameRef.current = 0;
    setSweeping(false);
  }, []);

  const markInteracted = useCallback(() => {
    touchedRef.current = true;
    setUsed(true);
    stopSweep();
  }, [stopSweep]);

  const updateFromClientX = useCallback((clientX: number) => {
    const frame = frameRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    setSplit(clamp(((clientX - rect.left) / rect.width) * 100, 2, 98));
  }, []);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    markInteracted();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    updateFromClientX(event.clientX);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateFromClientX(event.clientX);
  };

  const endDrag = () => setDragging(false);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    let next = split;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = split - 4;
    else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = split + 4;
    else if (event.key === 'Home') next = 2;
    else if (event.key === 'End') next = 98;
    else return;
    event.preventDefault();
    markInteracted();
    setSplit(clamp(next, 2, 98));
  };

  /* Watch the frame once so the detection box and sweep start in view. */
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || (!autoSweep && !detectLabel)) return;
    if (!('IntersectionObserver' in window)) {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.45 }
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, [autoSweep, detectLabel]);

  /* One pass: 50 → 76 → 26 → 50, same curve as the mockup. */
  useEffect(() => {
    if (!autoSweep || !inView) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches || touchedRef.current) return;

    let frameId = 0;
    const startedAt = performance.now();
    const duration = 3400;
    setSweeping(true);

    const tick = (now: number) => {
      if (touchedRef.current) {
        sweepFrameRef.current = 0;
        setSweeping(false);
        return;
      }
      const time = clamp((now - startedAt) / duration, 0, 1);
      let value: number;
      if (time < 0.32) value = 50 + (76 - 50) * easeInOut(time / 0.32);
      else if (time < 0.74) value = 76 + (26 - 76) * easeInOut((time - 0.32) / 0.42);
      else value = 26 + (50 - 26) * easeInOut((time - 0.74) / 0.26);
      setSplit(value);
      if (time < 1) {
        frameId = requestAnimationFrame(tick);
        sweepFrameRef.current = frameId;
      } else {
        sweepFrameRef.current = 0;
        setSweeping(false);
        setSplit(50);
      }
    };

    frameId = requestAnimationFrame(tick);
    sweepFrameRef.current = frameId;
    return () => {
      if (frameId) cancelAnimationFrame(frameId);
      if (sweepFrameRef.current === frameId) sweepFrameRef.current = 0;
      setSweeping(false);
    };
  }, [autoSweep, inView]);

  return (
    <div
      className={`lc${used ? ' is-used' : ''}${inView ? ' is-live' : ''}${
        sweeping ? ' is-sweeping' : ''
      } ${className}`.trim()}
    >
      <div className="lc-shell">
        <div className="lc-bar">
          <span className="lc-file">
            <i aria-hidden="true" />
            {fileName}
          </span>
          <span className="lc-meta">
            {metaIcon && (
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 11h8M8 14h5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
            {meta}
          </span>
          <span className={`lc-chip${chipIcon === 'sparkle' ? ' lc-chip--sparkle' : ''}`}>
            {chipIcon === 'sparkle' && (
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              </svg>
            )}
            {afterLabel}
          </span>
        </div>

        <div
          ref={frameRef}
          className={`lc-frame${dragging ? ' is-dragging' : ''}`}
          role="slider"
          tabIndex={0}
          aria-label={`${beforeLabel} and ${afterLabel} comparison`}
          aria-valuemin={2}
          aria-valuemax={98}
          aria-valuenow={Math.round(split)}
          aria-valuetext={`${Math.round(split)} percent ${afterLabel.toLowerCase()}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={onKeyDown}
        >
          <img className="lc-before" src={beforeSrc} alt={beforeAlt} draggable={false} />
          <div className="lc-after" style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
            <img src={afterSrc} alt={afterAlt} draggable={false} />
          </div>
          <span className="lc-tag lc-tag--before">{beforeLabel}</span>
          <span className="lc-tag lc-tag--after">{afterLabel}</span>
          {detectLabel && (
            <div className="lc-detect" aria-hidden="true">
              <span className="lc-detect-label">{detectLabel}</span>
            </div>
          )}
          <div className="lc-handle" style={{ left: `${split}%` }} aria-hidden="true">
            <span className="lc-grip">
              <svg viewBox="0 0 24 24" fill="none">
                <path
                  d="m9 7-5 5 5 5M15 7l5 5-5 5"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </div>
        </div>
      </div>

      <div className="lc-foot">
        <span className="lc-hint">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M8 9 4 12l4 3M16 9l4 3-4 3M4 12h16"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Drag the handle to compare
        </span>
        <button
          type="button"
          className="lc-link"
          onClick={() => document.getElementById('try')?.scrollIntoView({ behavior: 'smooth' })}
        >
          {linkLabel}
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M5 12h14M13 6l6 6-6 6"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}

/** Shared reveal helper for landing sections. */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) {
      el.classList.add('is-in');
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            el.classList.add('is-in');
            io.disconnect();
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -6% 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}
