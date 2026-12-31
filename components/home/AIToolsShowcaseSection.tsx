'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useTranslation } from '../../locales';
import { AI_TOOLS } from '../../lib/aiTools';
import {
  SHOWCASE_RESULTS,
  SHOWCASE_TOOLS,
  SHOWCASE_VIDEO_SECONDS,
} from './ai-showcase-data';
import type { ShowcaseResult, ShowcaseTool } from './ai-showcase-data';
import { orbitSlot } from './ai-showcase-geometry';
import { expectedVideoTime, videoNeedsSync } from './ai-showcase-video-sync';
import '@/styles/ai-tools-showcase.css';

interface AIToolsShowcaseSectionProps {
  onSelectTool: (tool: ShowcaseTool) => void;
}

interface CardAnim {
  x: number;
  y: number;
  scale: number;
  opacity: number;
}

interface Engine {
  phase: number;
  velocity: number;
  anim: Map<string, CardAnim>;
  prevTime: number | null;
  introStart: number | null;
  introDone: boolean;
}

interface DragState {
  pointerId: number;
  startX: number;
  lastX: number;
  lastT: number;
  moved: boolean;
  capturing: boolean;
}

const MINI_TOOLS: ShowcaseTool[] = ['objectRemover', 'faceEnhancer', 'photoColorizer'];
const MINI_RESULTS: ShowcaseResult[] = MINI_TOOLS
  .map((tool) => SHOWCASE_RESULTS.find((result) => result.tool === tool))
  .filter((result): result is ShowcaseResult => Boolean(result));

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export default function AIToolsShowcaseSection({
  onSelectTool,
}: AIToolsShowcaseSectionProps) {
  const { t } = useTranslation();
  const copy = t.aiToolsShowcase;

  const titleId = useId();
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardsRef = useRef<HTMLDivElement | null>(null);
  const cardEls = useRef<Map<string, HTMLElement>>(new Map());
  const stageSizeRef = useRef({ width: 0, height: 0 });
  const dragRef = useRef<DragState | null>(null);
  const engineRef = useRef<Engine>({
    phase: -0.35,
    velocity: 0,
    anim: new Map(),
    prevTime: null,
    introStart: null,
    introDone: false,
  });

  const [reduced, setReduced] = useState(false);
  const [inView, setInView] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [miniIndex, setMiniIndex] = useState(0);
  const [sizeTick, setSizeTick] = useState(0);

  const showVideos = !reduced;

  const latestRef = useRef({
    inView,
    hidden,
    reduced,
  });
  latestRef.current = {
    inView,
    hidden,
    reduced,
  };

  useEffect(() => {
    const reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(reduceMq.matches);
    sync();
    reduceMq.addEventListener('change', sync);
    return () => {
      reduceMq.removeEventListener('change', sync);
    };
  }, []);

  useEffect(() => {
    const sync = () => setHidden(document.hidden);
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.15 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      if (stageSizeRef.current.width === width && stageSizeRef.current.height === height) return;
      stageSizeRef.current = { width, height };
      setSizeTick((tick) => tick + 1);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || reduced) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setMiniIndex((index) => (index + 1) % MINI_RESULTS.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [inView, reduced]);

  useEffect(() => {
    const stage = stageRef.current;
    const cards = cardsRef.current;
    if (!stage || !cards) return;

    let raf = 0;
    engineRef.current.prevTime = null;

    const tick = (now: number) => {
      const engine = engineRef.current;
      const latest = latestRef.current;
      const visibleList = SHOWCASE_RESULTS;
      const canAnimate = latest.inView && !latest.hidden;
      const reducedMotion = latest.reduced;
      const shouldLoop = canAnimate && !reducedMotion;
      const ids = new Set(visibleList.map((result) => result.id));
      for (const id of Array.from(engine.anim.keys())) {
        if (!ids.has(id)) engine.anim.delete(id);
      }

      if (!visibleList.length) {
        engine.prevTime = now;
        if (shouldLoop) raf = requestAnimationFrame(tick);
        return;
      }

      const dt = engine.prevTime == null
        ? 1 / 60
        : Math.min(0.05, Math.max(0.001, (now - engine.prevTime) / 1000));
      engine.prevTime = now;

      const width = stageSizeRef.current.width;
      const height = stageSizeRef.current.height;
      if (width < 10 || height < 10) {
        if (shouldLoop) raf = requestAnimationFrame(tick);
        return;
      }
      let rx = width * 0.42;
      let ry = height * 0.43;
      if (width < 1100) {
        rx *= 0.88;
        ry *= 0.88;
      }
      if (width < 640) {
        rx = width * 0.36;
        ry = height * 0.38;
      }
      const centerX = width / 2;
      const centerY = height * 0.53;
      const cardW = width < 640
        ? clamp(width * 0.26, 84, 160)
        : clamp(width * 0.135, 124, 188);
      const cardH = cardW * 1.25;

      const wKey = `${Math.round(cardW * 100) / 100}px`;
      if (cards.style.getPropertyValue('--ait-card-w') !== wKey) {
        cards.style.setProperty('--ait-card-w', wKey);
        cards.style.setProperty('--ait-card-h', `${Math.round(cardH * 100) / 100}px`);
      }
      if (cards.style.height) cards.style.height = '';

      const introActive = !engine.introDone && shouldLoop;
      const drag = dragRef.current;
      const pauseAuto = !shouldLoop || drag != null || introActive;

      if (!drag && !reducedMotion) {
        engine.phase += engine.velocity * dt;
        engine.velocity *= Math.exp(-4.2 * dt);
        if (Math.abs(engine.velocity) < 0.001) engine.velocity = 0;
      }
      if (!pauseAuto && !reducedMotion) {
        engine.phase += dt * ((Math.PI * 2) / 150);
      }

      const targets = new Map<
        string,
        { x: number; y: number; scale: number; opacity: number; z: number; tilt: number }
      >();
      visibleList.forEach((result, index) => {
        const slot = orbitSlot({
          index,
          count: visibleList.length,
          phase: engine.phase,
          rx,
          ry,
          centerX,
          centerY,
        });
        const z = Math.round((slot.depth + 1) * 50) + 10;
        const tilt = ((slot.x - centerX) / Math.max(1, rx)) * -2.2;
        targets.set(result.id, {
          x: slot.x,
          y: slot.y,
          scale: slot.scale,
          opacity: slot.opacity,
          z,
          tilt,
        });
      });

      if (introActive) {
        if (engine.introStart == null) {
          engine.introStart = now;
          for (const result of visibleList) {
            engine.anim.set(result.id, { x: centerX, y: centerY, scale: 0.86, opacity: 0 });
          }
        }
        const elapsed = now - engine.introStart;
        const total = 700 + Math.max(0, visibleList.length - 1) * 60;
        if (elapsed < total) {
          visibleList.forEach((result, index) => {
            const el = cardEls.current.get(result.id);
            const target = targets.get(result.id);
            if (!el || !target) return;
            const local = clamp((elapsed - index * 60) / 700, 0, 1);
            const eased = easeOutCubic(local);
            const anim = engine.anim.get(result.id) ?? { x: centerX, y: centerY, scale: 0.86, opacity: 0 };
            anim.x = centerX + (target.x - centerX) * eased;
            anim.y = centerY + (target.y - centerY) * eased;
            anim.scale = 0.86 + (target.scale - 0.86) * eased;
            anim.opacity = target.opacity * eased;
            engine.anim.set(result.id, anim);
            el.style.transform = `translate3d(${anim.x - cardW / 2}px, ${anim.y - cardH / 2}px, 0) scale(${anim.scale}) rotateZ(${target.tilt * eased}deg)`;
            el.style.opacity = anim.opacity.toFixed(3);
            el.style.zIndex = String(target.z);
          });
          if (shouldLoop) raf = requestAnimationFrame(tick);
          return;
        }
        engine.introDone = true;
        engine.introStart = null;
      }

      const posK = 1 - Math.exp(-7 * dt);
      const scaleK = 1 - Math.exp(-9 * dt);
      visibleList.forEach((result) => {
        const el = cardEls.current.get(result.id);
        const target = targets.get(result.id);
        if (!el || !target) return;
        let anim = engine.anim.get(result.id);
        if (!anim || reducedMotion) {
          anim = { x: target.x, y: target.y, scale: target.scale, opacity: target.opacity };
          engine.anim.set(result.id, anim);
        } else {
          anim.x += (target.x - anim.x) * posK;
          anim.y += (target.y - anim.y) * posK;
          anim.scale += (target.scale - anim.scale) * scaleK;
          anim.opacity += (target.opacity - anim.opacity) * scaleK;
        }
        el.style.transform = `translate3d(${anim.x - cardW / 2}px, ${anim.y - cardH / 2}px, 0) scale(${anim.scale}) rotateZ(${target.tilt}deg)`;
        el.style.opacity = anim.opacity.toFixed(3);
        el.style.zIndex = String(target.z);
      });

      if (shouldLoop) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, hidden, reduced, sizeTick]);

  useEffect(() => {
    if (reduced || !inView || hidden) return;
    const cards = cardsRef.current;
    if (!cards) return;
    const videos = Array.from(
      cards.querySelectorAll<HTMLVideoElement>('video[data-showcase-video]')
    );
    if (!videos.length) return;

    let raf = 0;
    let active = true;
    const start = performance.now();
    const blocked = new WeakSet<HTMLVideoElement>();

    const attemptPlay = (video: HTMLVideoElement) => {
      if (blocked.has(video)) return;
      video.muted = true;
      try {
        const promise = video.play();
        if (promise) {
          promise.catch(() => {
            blocked.add(video);
            delete video.dataset.playing;
          });
        }
      } catch {
        blocked.add(video);
        delete video.dataset.playing;
      }
    };

    const syncVideo = (video: HTMLVideoElement, now: number) => {
      const expected = expectedVideoTime((now - start) / 1000, SHOWCASE_VIDEO_SECONDS);
      if (videoNeedsSync(video.currentTime, expected, SHOWCASE_VIDEO_SECONDS)) {
        try {
          video.currentTime = expected;
        } catch {
          /* seek unavailable before metadata is ready */
        }
      }
    };

    const onLoaded = (event: Event) => {
      const video = event.currentTarget as HTMLVideoElement;
      syncVideo(video, performance.now());
      if (video.paused) attemptPlay(video);
    };

    const tick = (now: number) => {
      if (!active) return;
      for (const video of videos) {
        if (video.readyState < 2) continue;
        if (video.paused) {
          attemptPlay(video);
          if (video.paused) continue;
        }
        syncVideo(video, now);
      }
      raf = requestAnimationFrame(tick);
    };

    for (const video of videos) {
      video.muted = true;
      video.addEventListener('loadeddata', onLoaded);
      if (video.readyState >= 2) syncVideo(video, performance.now());
      attemptPlay(video);
    }
    raf = requestAnimationFrame(tick);

    return () => {
      active = false;
      cancelAnimationFrame(raf);
      for (const video of videos) {
        video.removeEventListener('loadeddata', onLoaded);
        delete video.dataset.playing;
        video.pause();
      }
    };
  }, [reduced, inView, hidden]);

  const handleStagePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (reduced) return;
    const target = event.target as Element | null;
    if (!target) return;
    if (target.closest('.ait-chips, button, a, input, textarea, select')) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      lastX: event.clientX,
      lastT: performance.now(),
      moved: false,
      capturing: false,
    };
  };

  const handleStagePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const stage = stageRef.current;
    if (!stage) return;
    const totalDx = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(totalDx) < 6) {
      drag.lastX = event.clientX;
      drag.lastT = performance.now();
      return;
    }
    if (!drag.moved) {
      drag.moved = true;
      try {
        stage.setPointerCapture(event.pointerId);
        drag.capturing = true;
      } catch {
        drag.capturing = false;
      }
      drag.lastX = drag.startX;
    }
    const now = performance.now();
    const dx = event.clientX - drag.lastX;
    const dt = Math.max(1, now - drag.lastT) / 1000;
    const engine = engineRef.current;
    const delta = dx * 0.0055;
    engine.phase += delta;
    const instantVelocity = delta / dt;
    engine.velocity = clamp(engine.velocity * 0.6 + instantVelocity * 0.4, -7, 7);
    drag.lastX = event.clientX;
    drag.lastT = now;
  };

  const handleStagePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const stage = stageRef.current;
    if (drag.capturing && stage && stage.hasPointerCapture(event.pointerId)) {
      try {
        stage.releasePointerCapture(event.pointerId);
      } catch {
        /* pointer already released */
      }
    }
    if (event.type === 'pointercancel') {
      dragRef.current = null;
      engineRef.current.velocity = 0;
      return;
    }
    const idleMs = Math.max(0, performance.now() - drag.lastT);
    engineRef.current.velocity *= Math.exp(-3 * (idleMs / 1000));
    dragRef.current = null;
  };

  const miniResult = MINI_RESULTS[reduced ? 0 : miniIndex % MINI_RESULTS.length] ?? SHOWCASE_RESULTS[0];

  return (
    <section
      id="more-ai-tools"
      ref={sectionRef}
      className="ait-section fh-section"
      aria-labelledby={titleId}
    >
      <div className="fh-container ait-container">
        <div
          ref={stageRef}
          className="ait-stage"
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
        >
          <div className="ait-intro">
            <p className="fh-eyebrow ait-eyebrow">{copy.eyebrow}</p>
            <h2 id={titleId} className="ait-title fh-h2">
              {copy.titleLead}{' '}
              <span className="ait-title-tail">
                <button
                  type="button"
                  className="ait-mini"
                  aria-hidden="true"
                  tabIndex={-1}
                  onClick={() => setMiniIndex((index) => (index + 1) % MINI_RESULTS.length)}
                >
                  {miniResult ? (
                    <img
                      src={miniResult.after}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                    />
                  ) : null}
                </button>{' '}
                <span className="ait-accent">{copy.titleAccent}</span>
              </span>
            </h2>
            <p className="ait-lede">{copy.lede}</p>
            <nav className="ait-chips" aria-label={copy.eyebrow}>
              {SHOWCASE_TOOLS.map((tool) => (
                <button
                  key={tool}
                  type="button"
                  className="ait-chip"
                  onClick={() => onSelectTool(tool)}
                >
                  {AI_TOOLS[tool].label}
                </button>
              ))}
            </nav>
          </div>

          <div ref={cardsRef} className="ait-cards">
            {SHOWCASE_RESULTS.map((result) => {
              const meta = AI_TOOLS[result.tool];
              const imgStyle = result.position ? { objectPosition: result.position } : undefined;
              return (
                <figure
                  key={result.id}
                  ref={(node) => {
                    if (node) cardEls.current.set(result.id, node);
                    else cardEls.current.delete(result.id);
                  }}
                  className="ait-card"
                  data-result-id={result.id}
                >
                  <img
                    src={result.after}
                    alt={result.afterAlt}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    style={imgStyle}
                  />
                  {showVideos ? (
                    <video
                      className="ait-card-video"
                      data-showcase-video=""
                      src={result.video}
                      muted
                      loop
                      playsInline
                      preload="none"
                      aria-hidden="true"
                      tabIndex={-1}
                      onPlaying={(event) => {
                        event.currentTarget.dataset.playing = 'true';
                      }}
                    />
                  ) : null}
                  <figcaption className="ait-card-tag">
                    <span>{meta.label}</span>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
