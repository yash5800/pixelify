'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Logo from '@/components/Logo';
import { useTranslation } from '@/locales';
import { BALLOON_LETTERS } from './balloon-letter-data';
import type {
  BalloonAnnouncement,
  BalloonPlaygroundSceneApi,
} from './balloon-playground-scene';

type Phase = 'loading' | 'ready' | 'failed';

function formatTemplate(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    values[key] !== undefined ? String(values[key]) : `{${key}}`
  );
}

/**
 * Home-page interactive balloon letters: inflated 3D PIXELIFY glyphs in the
 * site logo colours that visitors can drag around the stage. The Three.js
 * scene loads lazily when the stage nears the viewport, and letters spring
 * back home automatically after five seconds of inactivity.
 */
export function BalloonPlayground() {
  const { t } = useTranslation();
  const copy = t.balloonPlayground;
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const apiRef = useRef<BalloonPlaygroundSceneApi | null>(null);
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
    let api: BalloonPlaygroundSceneApi | null = null;
    let starting = false;
    let observer: IntersectionObserver | null = null;

    const start = async () => {
      if (cancelled || api || starting) return;
      starting = true;
      try {
        // Keep three.js out of the home page's initial bundle: the scene
        // module is fetched only when the stage is close to the viewport.
        const { initBalloonPlayground } = await import('./balloon-playground-scene');
        if (cancelled) return;
        const reduceMotion =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const instance = initBalloonPlayground({
          canvas,
          stage,
          reduceMotion,
          onReady: () => {
            if (!cancelled) setPhase('ready');
          },
          onFailure: () => {
            if (cancelled) return;
            setPhase('failed');
            instance.dispose();
            if (apiRef.current === instance) apiRef.current = null;
            api = null;
          },
          onAnnounce: (event, index) => {
            if (!cancelled) setLiveMessage(formatAnnouncement(event, index));
          },
        });
        api = instance;
        apiRef.current = instance;
      } catch (error) {
        console.error('Balloon playground failed to initialise', error);
        if (!cancelled) {
          setPhase('failed');
          apiRef.current = null;
        }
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
        { rootMargin: '500px 0px' }
      );
      observer.observe(stage);
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      observer = null;
      api?.dispose();
      api = null;
      apiRef.current = null;
    };
  }, [formatAnnouncement]);

  const canvasLabel = copy?.canvasLabel || 'Interactive 3D PIXELIFY balloon letters';
  const fallbackNote =
    copy?.fallbackNote ||
    'The 3D playground could not start in this browser. Here is the flat PIXELIFY wordmark instead.';

  return (
    <section id="pixel-playground" className="bl-section" aria-label={canvasLabel}>
      <div className="bl-stage-wrap">
        <div className="bl-stage" ref={stageRef} data-phase={phase}>
          <canvas
            ref={canvasRef}
            className="bl-canvas"
            role="img"
            aria-label={canvasLabel}
          />

          <div className="bl-flat" aria-hidden={phase === 'ready'}>
            <Logo size="lg" className="bl-flat-logo" />
            {phase === 'failed' && <p className="bl-fallback-note">{fallbackNote}</p>}
          </div>
        </div>
      </div>

      <div className="bl-sr-only" role="status" aria-live="polite" aria-atomic="true">
        {liveMessage}
      </div>
    </section>
  );
}
