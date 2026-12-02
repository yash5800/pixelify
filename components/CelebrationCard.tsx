
'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Heart, Sparkles, TrendingUp, X } from 'lucide-react';
import Logo from './Logo';
import './CelebrationCard.css';

const DISPLAY_DURATION_MS = 10000;

const particles = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: `${(i * 37 + 13) % 100}%`,
  top: `${(i * 53 + 7) % 100}%`,
  delay: `${(i % 8) * 0.35}s`,
  duration: `${4 + (i % 5)}s`,
  size: `${3 + (i % 4)}px`,
}));

// Fresh 1K Celebration Palette: Champagne Gold, Electric Cyan, Emerald & Pearl
const CONFETTI_COLORS = [
  '#fde68a',
  '#fbbf24',
  '#ffffff',
  '#38bdf8',
  '#22d3ee',
  '#34d399',
  '#10b981',
  '#e0f2fe',
];

const AURORA_SPARK_COLORS = [
  '56, 189, 248',
  '52, 211, 153',
  '251, 191, 36',
  '255, 255, 255',
  '34, 211, 238',
];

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
  shape: 'rect' | 'spray';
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

export default function CelebrationCard() {
  const [visible, setVisible] = useState(true);
  const [mounted, setMounted] = useState(true);
  const [count, setCount] = useState(0);
  const reduceMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Auto-hide after 5 seconds on page load/reload
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, DISPLAY_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, []);

  // Counter animation (0 -> 500)
  useEffect(() => {
    if (reduceMotion) {
      setCount(1000);
      return;
    }

    let frame: number;
    const start = performance.now();
    const duration = 1800;

    const animate = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 4);

      setCount(Math.floor(eased * 1000));

      if (progress < 1) {
        frame = requestAnimationFrame(animate);
      }
    };

    frame = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(frame);
  }, [reduceMotion]);

  // Bottom celebratory fire, embers & graffiti confetti cannon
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

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const spawnConfettiBurst = (originX: number, countToSpawn: number, spreadAngle: number) => {
      for (let i = 0; i < countToSpawn; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * spreadAngle;
        const speed = 7.5 + Math.random() * 11.5;
        confetti.push({
          x: originX + (Math.random() - 0.5) * 60,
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
          shape: Math.random() > 0.28 ? 'rect' : 'spray',
        });
      }
    };

    const spawnEmber = () => {
      const isPrimarySpark = Math.random() < 0.72;
      const colorRgb = isPrimarySpark
        ? AURORA_SPARK_COLORS[Math.floor(Math.random() * 3)]
        : AURORA_SPARK_COLORS[3 + Math.floor(Math.random() * 2)];
      embers.push({
        x: Math.random() * width,
        y: height + 6,
        vx: (Math.random() - 0.5) * 1.4,
        vy: -(1.8 + Math.random() * 3.8),
        radius: 2 + Math.random() * 5.5,
        life: 0,
        maxLife: 42 + Math.random() * 55,
        colorRgb,
        wobble: Math.random() * Math.PI * 2,
      });
    };

    resize();
    window.addEventListener('resize', resize);

    // Initial celebratory bursts from bottom corners & center
    spawnConfettiBurst(width * 0.18, 36, 0.85);
    spawnConfettiBurst(width * 0.5, 44, 1.1);
    spawnConfettiBurst(width * 0.82, 36, 0.85);

    const secondBurstTimer = window.setTimeout(() => {
      spawnConfettiBurst(width * 0.3, 28, 0.95);
      spawnConfettiBurst(width * 0.7, 28, 0.95);
    }, 850);

    const thirdBurstTimer = window.setTimeout(() => {
      spawnConfettiBurst(width * 0.5, 32, 1.2);
    }, 1850);

    let tick = 0;

    const render = () => {
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      // Continuous rising fire embers from bottom
      const embersPerFrame = width < 600 ? 3 : 5;
      for (let i = 0; i < embersPerFrame; i++) {
        spawnEmber();
      }

      // Draw rising fire glow & embers
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.life += 1;
        if (e.life >= e.maxLife || e.y < -30) {
          embers.splice(i, 1);
          continue;
        }

        const progress = e.life / e.maxLife;
        e.x += e.vx + Math.sin(tick * 0.06 + e.wobble) * 0.45;
        e.y += e.vy;
        e.vy *= 0.992;

        const alpha = (1 - progress) * (progress < 0.15 ? progress / 0.15 : 1) * 0.8;
        const r = e.radius * (1 - progress * 0.45);

        const grad = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, r * 2.4);
        grad.addColorStop(0, `rgba(${e.colorRgb}, ${alpha})`);
        grad.addColorStop(0.45, `rgba(${e.colorRgb}, ${alpha * 0.45})`);
        grad.addColorStop(1, `rgba(${e.colorRgb}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(e.x, e.y, r * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Draw graffiti/confetti pieces
      for (let i = confetti.length - 1; i >= 0; i--) {
        const c = confetti[i];
        c.vy += 0.21; // gravity
        c.vx *= 0.99; // air drag
        c.vy *= 0.992;
        c.x += c.vx + Math.sin(c.tilt) * 0.45;
        c.y += c.vy;
        c.rotation += c.vr;
        c.tilt += c.vtilt;

        if (c.y > height + 30 && c.vy > 0) {
          c.alpha -= 0.08;
        } else if (c.vy > 1.5) {
          c.alpha -= 0.004;
        }

        if (c.alpha <= 0.01) {
          confetti.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, c.alpha);
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rotation);
        ctx.fillStyle = c.color;

        if (c.shape === 'spray') {
          ctx.beginPath();
          ctx.arc(0, 0, c.h * 0.55, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const scaleY = Math.max(0.25, Math.abs(Math.cos(c.tilt)));
          ctx.fillRect(-c.w / 2, (-c.h * scaleY) / 2, c.w, c.h * scaleY);
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.clearTimeout(secondBurstTimer);
      window.clearTimeout(thirdBurstTimer);
    };
  }, [reduceMotion, mounted]);

  if (!mounted) {
    return null;
  }

  return (
    <AnimatePresence onExitComplete={() => setMounted(false)}>
      {visible && (
        <motion.section
          key="celebration-1000-overlay"
          className="pixelify-500 pixelify-1000"
          aria-label="1,000+ Users Celebration"
          style={{ pointerEvents: visible ? 'auto' : 'none' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.015 }}
          transition={{ duration: reduceMotion ? 0.25 : 0.75, ease: 'easeInOut' }}
        >
          {/* Optional Dismiss button for instant interaction */}
          <button
            type="button"
            onClick={() => setVisible(false)}
            className="p1k-dismiss"
            aria-label="Close celebration overlay"
            title="Dismiss"
          >
            <X size={14} aria-hidden="true" />
            <span>Skip</span>
          </button>

          {/* Bottom aurora shimmer & confetti canvas */}
          <canvas ref={canvasRef} className="p500-fx-canvas" aria-hidden="true" />

          {/* Bottom aurora horizon glow */}
          <div className="p500-fire-glow" aria-hidden="true" />

          {/* Ambient starlight particles */}
          <div className="p500-particles" aria-hidden="true">
            {particles.map((p) => (
              <span
                key={p.id}
                className="p500-particle"
                style={{
                  left: p.left,
                  top: p.top,
                  animationDelay: p.delay,
                  animationDuration: p.duration,
                  width: p.size,
                  height: p.size,
                }}
              />
            ))}
          </div>

          <div className="p500-content">
            {/* Milestone Tag */}
            <motion.div
              className="p1k-badge"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <span className="p1k-badge-dot" aria-hidden="true" />
              <span>1K MILESTONE REACHED</span>
            </motion.div>

            {/* Official Pixelify Logo */}
            <motion.div
              className="p500-brand"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.08 }}
            >
              <Logo size="sm" className="p500-brand-logo" />
            </motion.div>

            {/* Counter */}
            <div className="p500-number-area">
              <motion.div
                className="p500-number"
                initial={{ opacity: 0, scale: 0.65 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.8, ease: [0.23, 1, 0.32, 1] }}
              >
                {count.toLocaleString()}
                <span className="p500-plus">+</span>
              </motion.div>

              <div className="p500-orbit">
                <div className="p500-orbit-glow" />
              </div>
              <div className="p1k-orbit-secondary" aria-hidden="true" />
            </div>

            <motion.div
              className="p500-users"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <span className="p500-line" />
              <span>AMAZING CREATORS</span>
              <span className="p500-line" />
            </motion.div>

            {/* Message */}
            <motion.div
              className="p500-message"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.55 }}
            >
              <p>
                1,000+ people are creating with{' '}
                <span className="p500-highlight">Pixelify.</span>
              </p>

              <div className="p500-thanks">
                <Heart className="p500-heart" size={18} />
                <span>Thanks for being part of our journey.</span>
              </div>
            </motion.div>

            {/* Growth badge */}
            <motion.div
              className="p500-growth"
              animate={reduceMotion ? undefined : { y: [0, -5, 0] }}
              transition={{ duration: 3, repeat: Infinity }}
            >
              <TrendingUp size={15} />
              <span>Growing stronger together</span>
            </motion.div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
