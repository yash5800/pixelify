'use client';

import { useEffect, useRef, useState } from 'react';
import Logo from '@/components/Logo';
import type { FooterBalloonsSceneApi } from './balloon-footer-scene';

type Phase = 'loading' | 'ready' | 'failed';

/**
 * Footer balloon wordmark: the same inflated 3D PIXELIFY letters as the home
 * playground, arranged in one straight line. Three.js loads lazily when the
 * footer approaches the viewport, falling back to the flat logo if WebGL is
 * unavailable.
 */
export function FooterBalloons() {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>('loading');

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    let cancelled = false;
    let api: FooterBalloonsSceneApi | null = null;
    let starting = false;
    let observer: IntersectionObserver | null = null;

    const start = async () => {
      if (cancelled || api || starting) return;
      starting = true;
      try {
        const { initFooterBalloons } = await import('./balloon-footer-scene');
        if (cancelled) return;
        const instance = initFooterBalloons({
          canvas,
          stage,
          onReady: () => {
            if (!cancelled) setPhase('ready');
          },
          onFailure: () => {
            if (cancelled) return;
            setPhase('failed');
            instance.dispose();
            if (api === instance) api = null;
          },
        });
        api = instance;
      } catch (error) {
        console.error('Footer balloons failed to initialise', error);
        if (!cancelled) setPhase('failed');
      } finally {
        starting = false;
      }
    };

    if (typeof IntersectionObserver === 'undefined') {
      start();
    } else {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer?.disconnect();
            observer = null;
            start();
          }
        },
        { rootMargin: '400px 0px' }
      );
      observer.observe(stage);
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      observer = null;
      api?.dispose();
      api = null;
    };
  }, []);

  return (
    <div className="footer-balloons">
      <h1 className="footer-balloons-sr">PIXELIFY</h1>
      <div className="fb-stage" ref={stageRef} data-phase={phase}>
        <canvas ref={canvasRef} className="fb-canvas" aria-hidden="true" />
        <div className="fb-flat" aria-hidden="true">
          <Logo size="xl" className="fb-flat-logo" />
        </div>
      </div>
    </div>
  );
}
