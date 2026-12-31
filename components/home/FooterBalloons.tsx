'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from '@/locales';
import { BALLOON_LETTERS } from './balloon-letter-data';
import type {
  BalloonAnnouncement,
  FooterBalloonsSceneApi,
} from './balloon-footer-scene';

type Phase = 'loading' | 'ready' | 'failed';

function formatTemplate(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    values[key] !== undefined ? String(values[key]) : `{${key}}`
  );
}

/**
 * Footer balloon wordmark: interactive inflated 3D PIXELIFY letters arranged
 * in one tight straight line. Three.js loads lazily when the footer approaches
 * the viewport, falling back to the flat logo if WebGL is unavailable.
 */
export function FooterBalloons() {
  const { t } = useTranslation();
  const copy = t.balloonPlayground;
  const stageRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tRef = useRef(t);
  tRef.current = t;
  const [phase, setPhase] = useState<Phase>('loading');
  const [liveMessage, setLiveMessage] = useState('');

  const formatAnnouncement = useCallback(
    (event: BalloonAnnouncement, index?: number) => {
      const c = tRef.current.balloonPlayground;
      if (event === 'reset') {
        return c?.announceReset || 'All letters reset to their starting positions';
      }
      const letter = BALLOON_LETTERS[index ?? -1]?.char || '';
      if (event === 'selected') {
        return formatTemplate(c?.announceSelected || '{letter} selected', { letter });
      }
      return formatTemplate(c?.announceHomed || '{letter} bounced home', { letter });
    },
    []
  );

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
        const reduceMotion =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const instance = initFooterBalloons({
          canvas,
          stage,
          interactionRoot: stage.closest('footer'),
          homeAnchor: anchorRef.current,
          reduceMotion,
          onReady: () => {
            if (!cancelled) setPhase('ready');
          },
          onFailure: () => {
            if (cancelled) return;
            setPhase('failed');
            instance.dispose();
            if (api === instance) api = null;
          },
          onAnnounce: (event, index) => {
            if (!cancelled) setLiveMessage(formatAnnouncement(event, index));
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
  }, [formatAnnouncement]);

  const canvasLabel =
    copy?.canvasLabel || 'Interactive 3D PIXELIFY balloon letters';
  const fallbackNote =
    copy?.fallbackNote ||
    'The 3D playground could not start in this browser. Here is the flat PIXELIFY wordmark instead.';

  return (
    <div className="footer-balloons" data-phase={phase}>
      <h1 className="footer-balloons-sr">PIXELIFY</h1>
      <div className="fb-anchor" ref={anchorRef}>
        <div className="fb-flat" aria-hidden={phase === 'ready'}>
          <p className="footer-giant-title fb-flat-logo">PIXELIFY</p>
          {phase === 'failed' && <p className="fb-fallback-note">{fallbackNote}</p>}
        </div>
      </div>
      <div className="fb-stage" ref={stageRef} data-phase={phase}>
        <canvas
          ref={canvasRef}
          className="fb-canvas"
          role="img"
          aria-label={canvasLabel}
        />
      </div>
      <div
        className="footer-balloons-sr"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {liveMessage}
      </div>
    </div>
  );
}
