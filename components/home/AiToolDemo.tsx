'use client';

import { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';
import { Check } from 'lucide-react';
import { ImageCompare } from './ImageCompare';
import { AI_DEMO_RESULTS } from './modelResults';

interface AiToolDemoProps {
  /** Model loaded in the Studio inspector (Eren, Visage, or Mjolnir). */
  model: string;
  /** Canvas zoom, as a percentage. */
  zoom?: number;
}

/**
 * Live before/after comparison demo for the 3 newer AI tools (Object Remover,
 * Face Enhancer, Photo Colorizer), matching StudioDemo's progress rail and
 * ImageCompare split slider.
 */
export function AiToolDemo({ model, zoom = 100 }: AiToolDemoProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const reduce = useReducedMotion();
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);

  const demo = AI_DEMO_RESULTS[model] ?? AI_DEMO_RESULTS.Eren;

  useEffect(() => {
    if (!inView) return;
    if (reduce) {
      setProgress(100);
      setDone(true);
      return;
    }

    let raf = 0;
    let started = 0;
    const duration = 1450;

    setProgress(0);
    setDone(false);

    const tick = (now: number) => {
      if (!started) started = now;
      const t = Math.min(1, (now - started) / duration);
      setProgress(Math.round((1 - Math.pow(1 - t, 2)) * 100));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setDone(true);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, reduce, model]);

  return (
    <div className="fh-studio-demo" ref={ref}>
      <div className="fh-studio-frame">
        <ImageCompare
          key={model}
          before={demo.before}
          after={demo.after}
          alt={demo.alt}
          beforeLabel={demo.beforeLabel}
          afterLabel={demo.afterLabel}
          aspect={demo.aspect}
          start={50}
          zoom={zoom}
        />
      </div>

      <div className={`fh-studio-run${done ? ' is-done' : ''}`} aria-hidden="true">
        <span className="fh-studio-run-dot" />
        <span className="fh-studio-run-label">
          {done ? demo.doneLabel : `${demo.runningLabel} · ${progress}%`}
        </span>
        {done ? (
          <Check size={11} strokeWidth={2.6} />
        ) : (
          <span className="fh-studio-run-rail">
            <i style={{ width: `${progress}%` }} />
          </span>
        )}
      </div>

      <span className="fh-sr" role="status">
        {done ? `${demo.doneLabel} preview ready` : ''}
      </span>
    </div>
  );
}
