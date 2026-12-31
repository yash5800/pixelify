'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Heart, X } from 'lucide-react';
import Logo from './Logo';

const DISPLAY_DURATION_MS = 10000;

const CONFETTI_COLORS = [
  '#fde68a', // champagne gold
  '#fbbf24', // warm gold
  '#ffffff', // crisp white
  '#38bdf8', // sky blue
  '#0099ff', // Pixelify blue
  '#34d399', // emerald
  '#c084fc', // soft violet
];

const SPARK_COLORS = [
  '251, 191, 36',  // gold
  '253, 230, 138', // champagne
  '0, 153, 255',   // Pixelify blue
  '255, 255, 255', // white
];

const AMBIENT_DOTS = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  left: `${(i * 37 + 11) % 100}%`,
  top: `${(i * 53 + 9) % 100}%`,
  delay: `${(i % 9) * 0.32}s`,
  duration: `${3.5 + (i % 5)}s`,
  size: `${2 + (i % 3)}px`,
}));

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rotation: number;
  vr: number;
  tilt: number;
  vtilt: number;
  alpha: number;
  shape: 'rect' | 'dot';
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  colorRgb: string;
  wobble: number;
}

interface FireworkSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  colorRgb: string;
  radius: number;
}

export default function NewYear2027Card() {
  const [visible, setVisible] = useState(true);
  const [mounted, setMounted] = useState(true);
  const [year, setYear] = useState(2020);
  const reduceMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Auto-hide after 10 seconds
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), DISPLAY_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, []);

  // Quick year roll-up (2020 -> 2027)
  useEffect(() => {
    if (reduceMotion) {
      setYear(2027);
      return;
    }

    let frame = 0;
    const start = performance.now();
    const duration = 1250;

    const animate = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 4);
      setYear(Math.min(2027, Math.round(2020 + eased * 7)));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [reduceMotion]);

  // Escape key to dismiss
  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVisible(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible]);

  // Fireworks, rising golden embers & confetti cannon
  useEffect(() => {
    if (reduceMotion || !mounted) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;

    const confetti: ConfettiPiece[] = [];
    const embers: EmberParticle[] = [];
    const sparks: FireworkSpark[] = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const spawnConfettiBurst = (originX: number, count: number, spread: number) => {
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * spread;
        const speed = 7.5 + Math.random() * 11;
        confetti.push({
          x: originX + (Math.random() - 0.5) * 50,
          y: height + 8,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - Math.random() * 2.5,
          w: 6 + Math.random() * 7,
          h: 4 + Math.random() * 5,
          color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.18,
          tilt: Math.random() * Math.PI * 2,
          vtilt: 0.08 + Math.random() * 0.1,
          alpha: 1,
          shape: Math.random() > 0.3 ? 'rect' : 'dot',
        });
      }
    };

    const spawnFirework = (cx: number, cy: number, colorRgb: string, count = 34) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.18;
        const speed = 1.6 + Math.random() * 4.4;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 48 + Math.random() * 34,
          colorRgb,
          radius: 1.4 + Math.random() * 2.2,
        });
      }
    };

    const spawnEmber = () => {
      embers.push({
        x: Math.random() * width,
        y: height + 6,
        vx: (Math.random() - 0.5) * 1.2,
        vy: -(1.6 + Math.random() * 3.4),
        radius: 1.8 + Math.random() * 4.2,
        life: 0,
        maxLife: 45 + Math.random() * 50,
        colorRgb: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
        wobble: Math.random() * Math.PI * 2,
      });
    };

    resize();
    window.addEventListener('resize', resize);

    // Opening bursts
    spawnConfettiBurst(width * 0.18, 34, 0.85);
    spawnConfettiBurst(width * 0.5, 42, 1.15);
    spawnConfettiBurst(width * 0.82, 34, 0.85);
    spawnFirework(width * 0.24, height * 0.28, '251, 191, 36', 38);
    spawnFirework(width * 0.76, height * 0.24, '0, 153, 255', 38);

    const timers = [
      window.setTimeout(() => {
        spawnFirework(width * 0.5, height * 0.2, '253, 230, 138', 42);
        spawnConfettiBurst(width * 0.32, 26, 0.9);
        spawnConfettiBurst(width * 0.68, 26, 0.9);
      }, 950),
      window.setTimeout(() => {
        spawnFirework(width * 0.18, height * 0.36, '255, 255, 255', 30);
        spawnFirework(width * 0.82, height * 0.32, '251, 191, 36', 34);
      }, 2100),
      window.setTimeout(() => {
        spawnFirework(width * 0.5, height * 0.26, '0, 153, 255', 38);
        spawnConfettiBurst(width * 0.5, 30, 1.2);
      }, 3400),
    ];

    let tick = 0;

    const render = () => {
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      const perFrame = width < 640 ? 2 : 4;
      for (let i = 0; i < perFrame; i++) spawnEmber();

      // Additive glow layer (embers + fireworks)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.life += 1;
        if (e.life >= e.maxLife || e.y < -20) {
          embers.splice(i, 1);
          continue;
        }
        const p = e.life / e.maxLife;
        e.x += e.vx + Math.sin(tick * 0.05 + e.wobble) * 0.38;
        e.y += e.vy;
        e.vy *= 0.992;

        const alpha = (1 - p) * (p < 0.15 ? p / 0.15 : 1) * 0.72;
        const r = e.radius * (1 - p * 0.4);
        const grad = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, r * 2.5);
        grad.addColorStop(0, `rgba(${e.colorRgb}, ${alpha})`);
        grad.addColorStop(0.45, `rgba(${e.colorRgb}, ${alpha * 0.4})`);
        grad.addColorStop(1, `rgba(${e.colorRgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(e.x, e.y, r * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += 1;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        const p = s.life / s.maxLife;
        s.vy += 0.045;
        s.vx *= 0.975;
        s.vy *= 0.975;
        s.x += s.vx;
        s.y += s.vy;

        const alpha = (1 - p) * 0.92;
        const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.radius * 3.2);
        grad.addColorStop(0, `rgba(${s.colorRgb}, ${alpha})`);
        grad.addColorStop(1, `rgba(${s.colorRgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Confetti layer
      for (let i = confetti.length - 1; i >= 0; i--) {
        const c = confetti[i];
        c.vy += 0.2;
        c.vx *= 0.99;
        c.vy *= 0.992;
        c.x += c.vx + Math.sin(c.tilt) * 0.4;
        c.y += c.vy;
        c.rotation += c.vr;
        c.tilt += c.vtilt;

        if (c.y > height + 30 && c.vy > 0) c.alpha -= 0.08;
        else if (c.vy > 1.5) c.alpha -= 0.004;

        if (c.alpha <= 0.01) {
          confetti.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, c.alpha);
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rotation);
        ctx.fillStyle = c.color;
        if (c.shape === 'dot') {
          ctx.beginPath();
          ctx.arc(0, 0, c.h * 0.52, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const sy = Math.max(0.25, Math.abs(Math.cos(c.tilt)));
          ctx.fillRect(-c.w / 2, (-c.h * sy) / 2, c.w, c.h * sy);
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [reduceMotion, mounted]);

  if (!mounted) return null;

  return (
    <AnimatePresence onExitComplete={() => setMounted(false)}>
      {visible && (
        <motion.section
          key="pixelify-ny-2027"
          aria-label="Happy New Year 2027 from Pixelify"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.015 }}
          transition={{ duration: reduceMotion ? 0.2 : 0.65, ease: [0.23, 1, 0.32, 1] }}
          className="ny27-overlay absolute inset-0 z-30 flex h-full w-full items-center justify-center overflow-hidden text-white"
        >
          <style>{`
            .ny27-overlay {
              isolation: isolate;
              backdrop-filter: blur(22px) saturate(1.25);
              -webkit-backdrop-filter: blur(22px) saturate(1.25);
              background:
                radial-gradient(ellipse 68% 48% at 50% 42%, rgba(251, 191, 36, 0.14), transparent 62%),
                radial-gradient(ellipse 56% 42% at 50% 100%, rgba(0, 153, 255, 0.18), transparent 72%),
                rgba(7, 9, 13, 0.72);
            }
            .ny27-horizon {
              background: radial-gradient(
                ellipse 80% 100% at 50% 100%,
                rgba(251, 191, 36, 0.22) 0%,
                rgba(0, 153, 255, 0.12) 45%,
                transparent 78%
              );
              filter: blur(26px);
            }
            .ny27-year {
              background: linear-gradient(180deg, #ffffff 10%, #fde68a 58%, #f59e0b 100%);
              -webkit-background-clip: text;
              background-clip: text;
              color: transparent;
              filter: drop-shadow(0 18px 48px rgba(251, 191, 36, 0.28));
            }
            .ny27-orbit {
              border: 1px solid rgba(253, 230, 138, 0.22);
              animation: ny27-spin 16s linear infinite;
            }
            .ny27-dot {
              animation: ny27-float 4.5s ease-in-out infinite;
            }
            .ny27-heart {
              animation: ny27-pulse 1.8s ease-in-out infinite;
            }
            .ny27-skip {
              transition:
                transform 140ms cubic-bezier(0.23, 1, 0.32, 1),
                background-color 180ms cubic-bezier(0.23, 1, 0.32, 1),
                border-color 180ms cubic-bezier(0.23, 1, 0.32, 1),
                color 180ms cubic-bezier(0.23, 1, 0.32, 1);
            }
            .ny27-skip:active {
              transform: scale(0.96);
            }
            @keyframes ny27-spin {
              to { transform: rotate(360deg); }
            }
            @keyframes ny27-float {
              0%, 100% { transform: translate3d(0, 0, 0); opacity: 0.28; }
              50% { transform: translate3d(0, -14px, 0); opacity: 0.85; }
            }
            @keyframes ny27-pulse {
              0%, 100% { transform: scale(1); }
              50% { transform: scale(1.16); }
            }
            @media (prefers-reduced-motion: reduce) {
              .ny27-orbit, .ny27-dot, .ny27-heart {
                animation: none !important;
              }
            }
          `}</style>

          {/* Dismiss button */}
          <button
            type="button"
            onClick={() => setVisible(false)}
            aria-label="Skip New Year greeting"
            className="ny27-skip absolute right-5 top-5 z-30 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-white/75 backdrop-blur-md hover:border-white/30 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0099ff]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Skip</span>
          </button>

          {/* Fireworks / embers / confetti canvas */}
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 h-full w-full"
          />

          {/* Bottom glowing horizon */}
          <div
            aria-hidden="true"
            className="ny27-horizon pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[38vh]"
          />

          {/* Ambient floating dots */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
            {AMBIENT_DOTS.map((d) => (
              <span
                key={d.id}
                className="ny27-dot absolute rounded-full bg-amber-200/80"
                style={{
                  left: d.left,
                  top: d.top,
                  width: d.size,
                  height: d.size,
                  animationDelay: d.delay,
                  animationDuration: d.duration,
                }}
              />
            ))}
          </div>

          {/* Center celebration content */}
          <div className="relative z-20 mx-auto flex max-w-2xl flex-col items-center px-6 py-6 text-center">
            {/* Eyebrow badge */}
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
              className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-300/25 bg-amber-300/[0.08] px-4 py-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.18em] text-amber-200"
            >
              <span>A Fresh Creative Year</span>
            </motion.div>



            {/* Hero year */}
            <div className="relative my-1 flex items-center justify-center px-8 py-2">
              <div
                aria-hidden="true"
                className="ny27-orbit pointer-events-none absolute inset-x-0 top-1/2 -z-10 mx-auto h-[170px] w-[170px] -translate-y-1/2 rounded-full sm:h-[210px] sm:w-[210px]"
              />
              <motion.h1
                initial={reduceMotion ? false : { opacity: 0, scale: 0.86 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.72, ease: [0.23, 1, 0.32, 1] }}
                className="ny27-year select-none text-[clamp(4.6rem,14vw,8.2rem)] font-bold leading-none tracking-[-0.06em]"
              >
                {year}
              </motion.h1>
            </div>

            {/* Divider line */}
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.28, duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
              className="mt-1 flex items-center gap-3 font-mono text-[12px] font-semibold uppercase tracking-[0.26em] text-white/85 sm:text-[13px]"
            >
              <span className="h-px w-10 bg-gradient-to-r from-transparent to-amber-300/70 sm:w-14" />
              <span>Happy New Year</span>
              <span className="h-px w-10 bg-gradient-to-l from-transparent to-amber-300/70 sm:w-14" />
            </motion.div>

            {/* Warm user message */}
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, duration: 0.55, ease: [0.23, 1, 0.32, 1] }}
              className="mt-6 space-y-4"
            >
              <p className="max-w-md text-[clamp(1.02rem,2.4vw,1.25rem)] leading-relaxed text-white/70">
                Here&apos;s to bold ideas, sharper pixels, and creating without
                limits with{' '}
                <span className="font-semibold text-[#38bdf8]">Pixelify.</span>
              </p>

              <div className="inline-flex items-center gap-2 text-sm text-white/60">
                <Heart
                  className="ny27-heart h-4 w-4 text-rose-400"
                  fill="currentColor"
                  aria-hidden="true"
                />
                <span>Thank you for creating with us in 2026.</span>
              </div>
            </motion.div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}