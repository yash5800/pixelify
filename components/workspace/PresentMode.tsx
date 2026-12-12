'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  PenLine,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';

export interface PresentSlide {
  id: string;
  label?: string;
  /** Displayable image URL (data URL, blob URL or a public path). */
  src: string;
}

interface PresentModeProps {
  open: boolean;
  onClose: () => void;
  slides: PresentSlide[];
  title: string;
  /** Namespaces saved presenter notes for this workspace/selection. */
  notesKey: string;
}

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function notesStorageKey(notesKey: string, slideId: string): string {
  return `pixelify.present.notes.${notesKey}.${slideId}`;
}

/**
 * Fullscreen presentation and presenter view for finished results.
 *
 * Two deliberate modes: a clean stage for the audience, and a presenter view
 * with notes, the next slide, a timer, a drawing layer and sound-effect
 * shortcuts. Everything is local — the deck is the images already in the
 * workspace.
 */
export default function PresentMode({
  open,
  onClose,
  slides,
  title,
  notesKey,
}: PresentModeProps) {
  const [index, setIndex] = useState(0);
  const [presenterView, setPresenterView] = useState(false);
  const [notes, setNotes] = useState('');
  const [drawing, setDrawing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  const confettiCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawFrameRef = useRef<HTMLDivElement>(null);
  const strokeRef = useRef<{ x: number; y: number } | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const total = slides.length;

  const activeSlide = slides[Math.min(index, Math.max(0, total - 1))];
  const nextSlide = slides[index + 1] ?? null;

  /* ---------------------------------------------------------------- notes */
  useEffect(() => {
    if (!open || !activeSlide) return;
    try {
      setNotes(window.localStorage.getItem(notesStorageKey(notesKey, activeSlide.id)) || '');
    } catch {
      setNotes('');
    }
  }, [open, activeSlide, notesKey]);

  const saveNotes = useCallback(
    (value: string) => {
      setNotes(value);
      if (!activeSlide) return;
      try {
        window.localStorage.setItem(
          notesStorageKey(notesKey, activeSlide.id),
          value
        );
      } catch {
        /* storage can be unavailable; notes still work for this session */
      }
    },
    [activeSlide, notesKey]
  );

  /* ---------------------------------------------------------------- timer */
  useEffect(() => {
    if (!open || !timerRunning) return;
    const interval = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(interval);
  }, [open, timerRunning]);

  /* -------------------------------------------------------------- reset */
  useEffect(() => {
    if (!open) return;
    setIndex(0);
    setSeconds(0);
    setTimerRunning(false);
    setPresenterView(false);
    setDrawing(false);
  }, [open]);

  /* ----------------------------------------------------------- navigation */
  const goTo = useCallback(
    (next: number) => {
      setIndex(Math.max(0, Math.min(Math.max(0, total - 1), next)));
      const canvas = drawCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
    },
    [total]
  );

  /* --------------------------------------------------------------- confetti */
  const burstConfetti = useCallback(() => {
    setConfettiKey((value) => value + 1);
  }, []);

  useEffect(() => {
    if (!confettiKey) return;
    const canvas = confettiCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    ctx.scale(dpr, dpr);

    const colors = ['#0099ff', '#d44df0', '#6a4cf5', '#ff7a3d', '#ff5577', '#ffffff'];
    const width = canvas.clientWidth;
    const particles = Array.from({ length: 140 }, () => ({
      x: width * (0.5 + (Math.random() - 0.5) * 0.25),
      y: canvas.clientHeight * 0.55,
      vx: (Math.random() - 0.5) * 14,
      vy: -Math.random() * 16 - 4,
      size: 4 + Math.random() * 6,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.3,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 0,
    }));

    let frame = 0;
    let raf = 0;
    const draw = () => {
      frame += 1;
      ctx.clearRect(0, 0, width, canvas.clientHeight);
      for (const particle of particles) {
        particle.vy += 0.55;
        particle.vx *= 0.99;
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.rotation += particle.spin;
        particle.life += 1;
        ctx.save();
        ctx.translate(particle.x, particle.y);
        ctx.rotate(particle.rotation);
        ctx.globalAlpha = Math.max(0, 1 - particle.life / 110);
        ctx.fillStyle = particle.color;
        ctx.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size * 0.6);
        ctx.restore();
      }
      if (frame < 130) raf = requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, width, canvas.clientHeight);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [confettiKey]);

  /* -------------------------------------------------------------- drumroll */
  const playDrumroll = useCallback(() => {
    try {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return;
      const ctx = audioContextRef.current || new Ctor();
      audioContextRef.current = ctx;
      void ctx.resume();

      const duration = 1.6;
      const now = ctx.currentTime;
      const bufferSize = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i += 1) {
        // Amplitude ramps up like a roll, then snaps away at the hit.
        const progress = i / bufferSize;
        data[i] = (Math.random() * 2 - 1) * (progress < 0.92 ? progress * 0.35 : (1 - progress) * 4);
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1400;
      filter.Q.value = 0.8;
      const gain = ctx.createGain();
      gain.gain.value = 0.5;
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start(now);
      source.stop(now + duration);
    } catch {
      /* audio is a flourish, never a blocker */
    }
  }, []);

  /* ----------------------------------------------------------------- draw */
  const resizeDrawCanvas = useCallback(() => {
    const canvas = drawCanvasRef.current;
    const frame = drawFrameRef.current;
    if (!canvas || !frame) return;
    const rect = frame.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#ff3b5c';
      ctx.lineWidth = 4;
    }
  }, []);

  useEffect(() => {
    if (!open || !drawing) return;
    resizeDrawCanvas();
    window.addEventListener('resize', resizeDrawCanvas);
    return () => window.removeEventListener('resize', resizeDrawCanvas);
  }, [open, drawing, resizeDrawCanvas, index, presenterView]);

  const pointInCanvas = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const clearDrawing = useCallback(() => {
    const canvas = drawCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  /* ------------------------------------------------------------ fullscreen */
  const toggleFullscreen = useCallback(async () => {
    const root = rootRef.current;
    if (!root) return;
    try {
      if (!document.fullscreenElement) {
        await root.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      /* the in-app overlay is already full-viewport */
    }
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  /* ------------------------------------------------------------- keyboard */
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT')) {
        return;
      }
      if (event.key === 'Escape') {
        if (document.fullscreenElement) return; // browser exits FS first
        onClose();
      } else if (event.key === 'ArrowRight' || event.key === ' ') {
        event.preventDefault();
        goTo(index + 1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goTo(index - 1);
      } else if (event.key.toLowerCase() === 'n') {
        setPresenterView((value) => !value);
      } else if (event.key.toLowerCase() === 'd') {
        setDrawing((value) => !value);
      } else if (event.key.toLowerCase() === 'c') {
        burstConfetti();
      } else if (event.key.toLowerCase() === 't') {
        setTimerRunning((value) => !value);
      }
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, index, goTo, onClose, burstConfetti]);

  useEffect(() => {
    if (!open) return;
    return () => {
      void audioContextRef.current?.close().catch(() => undefined);
      audioContextRef.current = null;
    };
  }, [open]);

  const slideLabel = useMemo(() => {
    if (!activeSlide) return '';
    return activeSlide.label || `Image ${index + 1}`;
  }, [activeSlide, index]);

  if (!open || typeof document === 'undefined' || total === 0) return null;

  const stage = (
    <div
      ref={drawFrameRef}
      className="relative flex h-full w-full items-center justify-center overflow-hidden"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={activeSlide.src}
        alt={slideLabel}
        className="max-h-full max-w-full select-none object-contain shadow-[0_30px_120px_rgba(0,0,0,0.6)]"
        draggable={false}
      />
      <canvas
        ref={drawCanvasRef}
        className={`absolute inset-0 h-full w-full touch-none ${
          drawing ? 'cursor-crosshair' : 'pointer-events-none'
        }`}
        onPointerDown={(event) => {
          if (!drawing) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          const point = pointInCanvas(event);
          strokeRef.current = point;
        }}
        onPointerMove={(event) => {
          if (!drawing || !strokeRef.current) return;
          const ctx = event.currentTarget.getContext('2d');
          if (!ctx) return;
          const point = pointInCanvas(event);
          ctx.beginPath();
          ctx.moveTo(strokeRef.current.x, strokeRef.current.y);
          ctx.lineTo(point.x, point.y);
          ctx.stroke();
          strokeRef.current = point;
        }}
        onPointerUp={(event) => {
          strokeRef.current = null;
          try {
            event.currentTarget.releasePointerCapture(event.pointerId);
          } catch {
            /* already released */
          }
        }}
        onPointerCancel={() => {
          strokeRef.current = null;
        }}
      />
    </div>
  );

  const controls = (
    <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-[#262626] bg-[#141414]/95 px-1.5 py-1.5 shadow-[0_18px_50px_rgba(0,0,0,0.55)] backdrop-blur-xl">
      <button
        type="button"
        onClick={() => goTo(index - 1)}
        disabled={index === 0}
        aria-label="Previous image"
        className="grid h-9 w-9 cursor-pointer place-items-center rounded-full text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-white disabled:opacity-30"
      >
        <ChevronLeft size={17} />
      </button>
      <span className="min-w-[54px] text-center text-[12px] font-medium tabular-nums text-[#999999]">
        {index + 1} / {total}
      </span>
      <button
        type="button"
        onClick={() => goTo(index + 1)}
        disabled={index >= total - 1}
        aria-label="Next image"
        className="grid h-9 w-9 cursor-pointer place-items-center rounded-full text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-white disabled:opacity-30"
      >
        <ChevronRight size={17} />
      </button>
      <span className="mx-1 h-5 w-px bg-[#262626]" />
      <button
        type="button"
        onClick={() => setDrawing((value) => !value)}
        aria-pressed={drawing}
        aria-label="Draw on the page"
        title="Draw (D)"
        className={`grid h-9 w-9 cursor-pointer place-items-center rounded-full transition-colors ${
          drawing ? 'bg-[#0099ff]/15 text-[#0099ff]' : 'text-[#999999] hover:bg-[#1c1c1c] hover:text-white'
        }`}
      >
        <PenLine size={16} />
      </button>
      <button
        type="button"
        onClick={burstConfetti}
        aria-label="Celebrate with confetti"
        title="Confetti (C)"
        className="grid h-9 w-9 cursor-pointer place-items-center rounded-full text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-white"
      >
        <Sparkles size={16} />
      </button>
      <button
        type="button"
        onClick={() => setPresenterView((value) => !value)}
        aria-label={presenterView ? 'Switch to stage view' : 'Switch to presenter view'}
        title="Presenter view (N)"
        className={`hidden h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12px] font-medium transition-colors sm:inline-flex ${
          presenterView
            ? 'bg-[#1c1c1c] text-white'
            : 'text-[#999999] hover:bg-[#1c1c1c] hover:text-white'
        }`}
      >
        Notes
      </button>
      <button
        type="button"
        onClick={toggleFullscreen}
        aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
        className="grid h-9 w-9 cursor-pointer place-items-center rounded-full text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-white"
      >
        {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
      </button>
      <button
        type="button"
        onClick={onClose}
        aria-label="Exit presentation"
        className="grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-white text-black transition-transform hover:scale-[1.03] active:scale-[0.97]"
      >
        <X size={16} />
      </button>
    </div>
  );

  return createPortal(
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Presenting ${title}`}
      className="fixed inset-0 z-[130] flex flex-col bg-[#090909] text-white"
    >
      <canvas
        key={confettiKey}
        ref={confettiCanvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[3] h-full w-full"
      />

      {presenterView ? (
        /* ================= PRESENTER VIEW ================= */
        <div className="relative z-[2] flex h-full flex-col">
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#262626] px-4 py-3 sm:px-6">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold tracking-[-0.13px]">{title}</p>
              <p className="mt-0.5 text-[11.5px] text-[#999999]">Presenter view</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTimerRunning((value) => !value)}
                className="inline-flex h-9 items-center gap-2 rounded-full border border-[#262626] bg-[#141414] px-3 text-[12px] font-medium tabular-nums"
                title="Start or pause the timer (T)"
              >
                <Timer size={13} className={timerRunning ? 'text-[#0099ff]' : 'text-[#999999]'} />
                {formatClock(seconds)}
                {timerRunning ? <Pause size={12} /> : <Play size={12} />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSeconds(0);
                  setTimerRunning(false);
                }}
                aria-label="Reset timer"
                className="grid h-9 w-9 place-items-center rounded-full border border-[#262626] bg-[#141414] text-[#999999] hover:text-white"
              >
                <RotateCcw size={13} />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-[12.5px] font-semibold text-black"
              >
                <X size={13} />
                Exit
              </button>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-6 lg:flex-row">
            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
              <div className="relative min-h-[280px] flex-1 overflow-hidden rounded-[16px] border border-[#262626] bg-[#0f0f0f]">
                {stage}
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="text-[11.5px] text-[#999999]">
                  {slideLabel} · arrow keys to move
                </div>
                {drawing && (
                  <button
                    type="button"
                    onClick={clearDrawing}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#262626] bg-[#141414] px-2.5 text-[11.5px] font-medium text-[#999999] hover:text-white"
                  >
                    <Trash2 size={12} />
                    Clear drawing
                  </button>
                )}
              </div>
            </div>

            <aside className="flex w-full shrink-0 flex-col gap-3 lg:w-[320px]">
              <div className="rounded-[16px] border border-[#262626] bg-[#141414] p-3">
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#777777]">
                  Up next
                </p>
                {nextSlide ? (
                  <button
                    type="button"
                    onClick={() => goTo(index + 1)}
                    className="mt-2 block w-full overflow-hidden rounded-[10px] border border-[#262626] bg-[#0f0f0f]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={nextSlide.src}
                      alt={nextSlide.label || 'Next image'}
                      className="h-[110px] w-full object-contain"
                    />
                    <span className="block truncate px-2 py-1.5 text-left text-[11px] text-[#999999]">
                      {nextSlide.label || `Image ${index + 2}`}
                    </span>
                  </button>
                ) : (
                  <p className="mt-2 rounded-[10px] border border-dashed border-[#262626] px-3 py-6 text-center text-[11.5px] text-[#777777]">
                    Last image in this set
                  </p>
                )}
              </div>

              <div className="flex min-h-[180px] flex-1 flex-col rounded-[16px] border border-[#262626] bg-[#141414] p-3">
                <label
                  htmlFor="presenter-notes"
                  className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#777777]"
                >
                  Notes
                </label>
                <textarea
                  id="presenter-notes"
                  value={notes}
                  onChange={(event) => saveNotes(event.target.value)}
                  placeholder="Add notes for this image. They save automatically and stay private."
                  className="mt-2 min-h-[120px] flex-1 resize-none rounded-[10px] border border-[#262626] bg-[#0f0f0f] px-3 py-2.5 text-[12.5px] leading-relaxed text-white outline-none transition-colors placeholder:text-[#555555] focus:border-[#0099ff]/60"
                />
              </div>

              <div className="rounded-[16px] border border-[#262626] bg-[#141414] p-3">
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#777777]">
                  Magic shortcuts
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={burstConfetti}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] border border-[#262626] bg-[#1c1c1c] text-[11.5px] font-medium transition-colors hover:bg-[#262626]"
                  >
                    <Sparkles size={13} />
                    Confetti
                  </button>
                  <button
                    type="button"
                    onClick={playDrumroll}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] border border-[#262626] bg-[#1c1c1c] text-[11.5px] font-medium transition-colors hover:bg-[#262626]"
                  >
                    <Volume2 size={13} />
                    Drumroll
                  </button>
                </div>
                <p className="mt-2.5 text-[10.5px] leading-snug text-[#666666]">
                  D draws · C confetti · T timer · N toggles this view
                </p>
              </div>
            </aside>
          </div>
        </div>
      ) : (
        /* ================= STAGE VIEW ================= */
        <div className="relative z-[2] flex h-full flex-col">
          <div className="flex shrink-0 items-center justify-between gap-4 px-4 py-4 sm:px-6">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold tracking-[-0.13px]">{title}</p>
              <p className="mt-0.5 truncate text-[11px] text-[#777777]">{slideLabel}</p>
            </div>
            <div className="flex items-center gap-2">
              {timerRunning && (
                <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#262626] bg-[#141414] px-2.5 text-[11px] font-medium tabular-nums text-[#999999]">
                  <Timer size={12} />
                  {formatClock(seconds)}
                </span>
              )}
              <button
                type="button"
                onClick={() => setPresenterView(true)}
                className="hidden h-8 items-center gap-1.5 rounded-full border border-[#262626] bg-[#141414] px-3 text-[11.5px] font-medium text-[#999999] transition-colors hover:text-white sm:inline-flex"
              >
                <PenLine size={12} />
                Presenter view
              </button>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 items-center justify-center px-4 pb-4 sm:px-10">
            {stage}
          </div>

          <div className="pointer-events-none flex shrink-0 justify-center pb-5">
            {controls}
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
