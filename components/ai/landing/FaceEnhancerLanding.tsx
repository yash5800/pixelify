'use client';

import { Fragment, useEffect, useRef, type CSSProperties } from 'react';
import FaceEnhancerFaq from './FaceEnhancerFaq';
import { useReveal } from './LandingCompare';
import '@/styles/face-enhancer-landing.css';

const MARQUEE = [
  { word: 'Restore', outline: false },
  { word: 'Align', outline: true },
  { word: 'Refine', outline: true },
  { word: 'Restore', outline: false },
  { word: 'Align', outline: true },
  { word: 'Refine', outline: true },
  { word: 'Restore', outline: false },
  { word: 'Align', outline: true },
  { word: 'Refine', outline: true },
  { word: 'Restore', outline: false },
  { word: 'Align', outline: true },
  { word: 'Refine', outline: true },
];

const STEPS = [
  {
    kicker: 'Input',
    title: 'Detect',
    body: 'The detector finds every face and maps five landmarks. Group shots, profiles, small faces in the frame.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none">
        <path
          d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M9 10h6M9 14h4"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    kicker: 'Model',
    title: 'Restore',
    body: 'Visage rebuilds detail, sharpness, and natural skin texture, face by face. No plastic smoothing.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none">
        <path
          d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="m18.5 15 .8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"
          fill="currentColor"
        />
      </svg>
    ),
  },
  {
    kicker: 'Output',
    title: 'Export',
    body: 'Download the full-resolution PNG. Your photo never leaves the browser, not even for a moment.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none">
        <path
          d="M12 3v12M7 10l5 5 5-5M5 19h14"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
];

const TAGLINE = ['A', 'sharper', 'portrait,', 'without', 'sending', 'a', 'single', 'pixel', 'away.'];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ============================================================
   FACE ENHANCER LANDING
   Difference (scroll-linked marquee + compare), how it works
   (lit tagline and scroll-drawn path), and the final CTA.
   ============================================================ */
export default function FaceEnhancerLanding() {
  const differenceRef = useRef<HTMLElement>(null);
  const marqueeRef = useRef<HTMLDivElement>(null);
  const demoRef = useReveal<HTMLDivElement>();
  const demoVideoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);
  const nodeRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const stepRefs = useRef<(HTMLElement | null)[]>([]);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const ctaRef = useReveal<HTMLDivElement>();

  /* Scroll-linked marquee: the concept drifts it with the page. */
  useEffect(() => {
    const section = differenceRef.current;
    const track = marqueeRef.current;
    if (!section || !track) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;

    const paint = () => {
      frame = 0;
      if (reduced.matches) {
        track.style.transform = 'translate3d(-4%, 0, 0)';
        return;
      }
      const rect = section.getBoundingClientRect();
      const progress = clamp(
        (window.innerHeight - rect.top) / (rect.height + window.innerHeight),
        0,
        1
      );
      track.style.transform = `translate3d(${(-4 - progress * 22).toFixed(3)}%, 0, 0)`;
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };

    paint();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    reduced.addEventListener?.('change', onScroll);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      reduced.removeEventListener?.('change', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  /* Play the demo only while it is on screen, and keep it still for reduced-motion visitors. */
  useEffect(() => {
    const video = demoVideoRef.current;
    if (!video) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let inView = !('IntersectionObserver' in window);

    const sync = () => {
      if (reduced.matches || !inView) {
        video.pause();
      } else {
        void video.play().catch(() => {});
      }
    };

    const observer = inView
      ? null
      : new IntersectionObserver(
          (entries) => {
            inView = entries.some((entry) => entry.isIntersecting);
            sync();
          },
          { threshold: 0.35 }
        );

    observer?.observe(video);
    sync();
    reduced.addEventListener?.('change', sync);
    return () => {
      observer?.disconnect();
      reduced.removeEventListener?.('change', sync);
    };
  }, []);

  /* Reveal each tagline word as it enters the viewport. */
  useEffect(() => {
    const words = wordRefs.current.filter((word): word is HTMLSpanElement => Boolean(word));
    if (words.length === 0) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const revealAll = () => words.forEach((word) => word.classList.add('is-lit'));

    if (reduced.matches || !('IntersectionObserver' in window)) {
      revealAll();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-lit');
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.6, rootMargin: '0px 0px -8% 0px' }
    );

    words.forEach((word) => observer.observe(word));

    const onChange = () => {
      if (reduced.matches) revealAll();
    };
    reduced.addEventListener?.('change', onChange);

    return () => {
      observer.disconnect();
      reduced.removeEventListener?.('change', onChange);
    };
  }, []);

  /* Scroll-drawn path and the step cards along it. */
  useEffect(() => {
    const stage = stageRef.current;
    const path = pathRef.current;
    if (!stage || !path) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mobile = window.matchMedia('(max-width: 900px)');
    let length = 0;
    let frame = 0;

    const measure = () => {
      try {
        length = path.getTotalLength();
      } catch {
        length = 0;
      }
      if (!length) return;
      path.style.strokeDasharray = String(length);
      path.style.strokeDashoffset = String(length);
    };

    const paint = () => {
      frame = 0;

      if (reduced.matches) {
        path.style.strokeDashoffset = '0';
        if (tipRef.current) tipRef.current.style.opacity = '0';
        nodeRefs.current.forEach((node) => node?.classList.add('is-live'));
        stepRefs.current.forEach((step) => step?.classList.add('is-live'));
        return;
      }

      if (mobile.matches) {
        stepRefs.current.forEach((step) => step?.classList.add('is-live'));
        if (tipRef.current) tipRef.current.style.opacity = '0';
        return;
      }

      if (!length) measure();
      if (!length) return;

      const rect = stage.getBoundingClientRect();
      const viewport = window.innerHeight;
      const complete = rect.bottom <= viewport * 0.7;
      const progress = complete
        ? 1
        : clamp((viewport * 0.75 - rect.top) / (rect.height + viewport * 0.5), 0, 1);

      path.style.strokeDashoffset = String(length * (1 - progress));

      const thresholds = [0.15, 0.44, 0.72];
      nodeRefs.current.forEach((node, index) => {
        node?.classList.toggle('is-live', progress > thresholds[index]);
      });
      stepRefs.current.forEach((step, index) => {
        step?.classList.toggle('is-live', progress > thresholds[index]);
      });

      if (tipRef.current) {
        if (progress > 0.004 && progress < 0.996) {
          const point = path.getPointAtLength(length * progress);
          const scaleX = stage.clientWidth / 1200;
          const scaleY = stage.clientHeight / 1320;
          tipRef.current.style.transform = `translate3d(${point.x * scaleX}px, ${
            point.y * scaleY
          }px, 0) translate(-50%, -50%)`;
          tipRef.current.style.opacity = '1';
        } else {
          tipRef.current.style.opacity = '0';
        }
      }
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };

    measure();
    paint();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    reduced.addEventListener?.('change', onScroll);
    mobile.addEventListener?.('change', onScroll);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      reduced.removeEventListener?.('change', onScroll);
      mobile.removeEventListener?.('change', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <>
      <section
        className="pxface-difference"
        id="pxface-difference"
        ref={differenceRef}
        aria-labelledby="pxface-difference-title"
      >
        <div className="pxface-shell">
          <div className="pxface-head">
            <div className="pxface-head-row">
              <h2 className="pxface-section-title" id="pxface-difference-title">
                One pass.
                <br />
                <span className="pxface-quiet">Every detail back.</span>
              </h2>
              <p className="pxface-section-copy">
                Visage keeps the texture that makes a face yours. The light in the eyes, the grain
                of the skin, the shape of the smile. No plastic finish.
              </p>
            </div>
          </div>
        </div>

        <div className="pxface-marquee" aria-hidden="true">
          <div className="pxface-marquee-track" ref={marqueeRef}>
            {MARQUEE.map((item, index) => (
              <Fragment key={`${item.word}-${index}`}>
                <span className={item.outline ? 'is-outline' : undefined}>{item.word}</span>
                <span className="pxface-marquee-dot" />
              </Fragment>
            ))}
          </div>
        </div>

        <div className="pxface-shell">
          <div className="pxface-demo pxface-reveal" ref={demoRef}>
            <div className="pxface-demo-frame">
              <video
                ref={demoVideoRef}
                src="/face-enhancer/fn-demo.mp4"
                poster="/face-enhancer/fn-demo-poster.webp"
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-label="Face Enhancer demo: restoring a portrait in the browser"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="pxface-how" id="pxface-how" aria-labelledby="pxface-how-title">
        <div className="pxface-shell">
          <div className="pxface-how-head">
            <h2
              className="pxface-tagline"
              id="pxface-how-title"
              aria-label="A sharper portrait, without sending a single pixel away."
            >
              {TAGLINE.map((word, index) => (
                <Fragment key={`${word}-${index}`}>
                  <span
                    className="pxface-word"
                    ref={(el) => {
                      wordRefs.current[index] = el;
                    }}
                    style={{ '--i': index } as CSSProperties}
                  >
                    {word}
                  </span>{' '}
                </Fragment>
              ))}
            </h2>
            <p className="pxface-how-lede">
              Three passes. One model. Everything runs on the device in front of you.
            </p>
          </div>

          <div className="pxface-path-stage" ref={stageRef}>
            <svg
              className="pxface-path-svg"
              viewBox="0 0 1200 1320"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                className="pxface-path-track"
                d="M600 0 C600 160 220 130 220 330 C220 530 980 450 980 660 C980 860 220 790 220 990 C220 1190 600 1150 600 1320"
              />
              <path
                className="pxface-path-progress"
                ref={pathRef}
                d="M600 0 C600 160 220 130 220 330 C220 530 980 450 980 660 C980 860 220 790 220 990 C220 1190 600 1150 600 1320"
              />
            </svg>

            <span className="pxface-path-tip" ref={tipRef} aria-hidden="true" />

            <span
              className="pxface-node pxface-node-one"
              ref={(el) => {
                nodeRefs.current[0] = el;
              }}
              aria-hidden="true"
            >
              01
            </span>
            <span
              className="pxface-node pxface-node-two"
              ref={(el) => {
                nodeRefs.current[1] = el;
              }}
              aria-hidden="true"
            >
              02
            </span>
            <span
              className="pxface-node pxface-node-three"
              ref={(el) => {
                nodeRefs.current[2] = el;
              }}
              aria-hidden="true"
            >
              03
            </span>

            {STEPS.map((step, index) => (
              <article
                key={step.title}
                className={`pxface-step pxface-step-${index + 1}`}
                ref={(el) => {
                  stepRefs.current[index] = el;
                }}
              >
                <div className="pxface-step-top">
                  <span className="pxface-step-kicker">
                    <span className="pxface-step-num">0{index + 1}</span> {step.kicker}
                  </span>
                  <span className="pxface-step-icon" aria-hidden="true">
                    {step.icon}
                  </span>
                </div>
                <h3 className="pxface-step-title">{step.title}</h3>
                <p className="pxface-step-body">{step.body}</p>
              </article>
            ))}
          </div>

          <div className="pxface-final-cta">
            <div className="pxface-cta-card pxface-reveal" ref={ctaRef}>
              <div className="pxface-cta-orbit" aria-hidden="true" />
              <div className="pxface-cta-content">
                <h2 className="pxface-cta-title">Give every face the full picture.</h2>
                <p className="pxface-cta-sub">
                  Open the studio, drop in a portrait, and watch the detail come back. Free, no
                  account, no upload.
                </p>
                <div className="pxface-cta-actions">
                  <button
                    type="button"
                    className="pxface-btn pxface-btn--primary"
                    onClick={() => scrollToId('try')}
                  >
                    Enhance a portrait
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
              <div className="pxface-cta-visual">
                <div className="pxface-cta-stack">
                  <figure className="pxface-cta-shot pxface-cta-shot--before">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/face-enhancer/face-original.webp"
                      alt="Original portrait"
                      draggable={false}
                      decoding="async"
                    />
                  </figure>
                  <figure className="pxface-cta-shot pxface-cta-shot--after">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/face-enhancer/dm_upscaled_face-enhanced.webp"
                      alt="Restored portrait"
                      draggable={false}
                      decoding="async"
                    />
                  </figure>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <FaceEnhancerFaq />
    </>
  );
}
