'use client';

import { useEffect, useRef } from 'react';
import '@/styles/object-remover-landing.css';
import ObjectRemoverFaq from './ObjectRemoverFaq';

interface ReelItem {
  name: string;
  alt: string;
  src?: string;
  before?: string;
  after?: string;
}

const REEL: ReelItem[] = [
  {
    name: 'Yellow armchair',
    before: '/object-remover/landing/chair_before.webp',
    after: '/object-remover/landing/chair_after.webp',
    alt: 'A yellow armchair in a sunlit living room',
  },
  {
    name: 'Desert ridge',
    before: '/object-remover/landing/dune_before.webp',
    after: '/object-remover/landing/dune_after.webp',
    alt: 'A traveler standing at the crest of a sunlit desert sand dune',
  },
  {
    name: 'Street cone',
    before: '/object-remover/landing/cone_before.webp',
    after: '/object-remover/landing/cone_after.webp',
    alt: 'An orange traffic cone on a sunlit sidewalk curb',
  },
  {
    name: 'Red sneaker',
    before: '/object-remover/landing/sneaker_logo_before.webp',
    after: '/object-remover/landing/sneaker_logo_after.webp',
    alt: 'A red knit running sneaker photographed against a crimson backdrop',
  },
  {
    name: 'Tokyo scooter',
    before: '/object-remover/landing/scooter_before.webp',
    after: '/object-remover/landing/scooter_after.webp',
    alt: 'A monochrome scooter parked in front of a Tokyo storefront',
  },
  {
    name: 'Mountain trail',
    before: '/object-remover/landing/van_before.webp',
    after: '/object-remover/landing/van_after.webp',
    alt: 'A camper van parked on a dirt trail facing a snow-capped peak',
  },
  {
    name: 'Watch flatlay',
    before: '/object-remover/landing/flatlay_before.webp',
    after: '/object-remover/landing/flatlay_after.webp',
    alt: 'A silver wristwatch beside folded trousers and white sneakers',
  },
  {
    name: 'Empty shore',
    before: '/object-remover/landing/beach_before.webp',
    after: '/object-remover/landing/beach_after.webp',
    alt: 'An aerial view of a white sand shoreline and turquoise water',
  },
];

const PROJECTS = [
  {
    label: 'Sunset dock',
    video: '/object-remover/landing/demos/dock_sunset.mp4',
    poster: '/object-remover/landing/demos/dock_sunset-poster.webp',
    alt: 'Live object removal demo erasing a person and reflection from a sunset lake dock',
  },
  {
    label: 'Coastal shore',
    video: '/object-remover/landing/demos/surfboard.mp4',
    poster: '/object-remover/landing/demos/surfboard-poster.webp',
    alt: 'Live object removal demo erasing a yellow surfboard from a misty shoreline',
  },
  {
    label: 'Alpine lake',
    video: '/object-remover/landing/demos/lake_boats.mp4',
    poster: '/object-remover/landing/demos/lake_boats-poster.webp',
    alt: 'Live object removal demo erasing a wooden rowboat from an alpine lake',
  },
  {
    label: 'Park afternoon',
    video: '/object-remover/landing/demos/bench_man_dog.mp4',
    poster: '/object-remover/landing/demos/bench_man_dog-poster.webp',
    alt: 'Live object removal demo erasing a dog from a sunlit park path',
  },
  {
    label: 'Brick facade',
    video: '/object-remover/landing/demos/red_bike_brick.mp4',
    poster: '/object-remover/landing/demos/red_bike_brick-poster.webp',
    alt: 'Live object removal demo erasing a parked red bicycle in front of a brick storefront',
  },
  {
    label: 'Old quarter',
    video: '/object-remover/landing/demos/street_object.mp4',
    poster: '/object-remover/landing/demos/street_object-poster.webp',
    alt: 'Live object removal demo erasing a vintage street lamp in front of historic stone architecture',
  },
];

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function goToTry() {
  document.getElementById('try')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function ReelCard({
  item,
  clone,
}: {
  item: (typeof REEL)[number];
  clone?: boolean;
}) {
  return (
    <button
      type="button"
      className="pxobj-reel-card"
      tabIndex={clone ? -1 : 0}
      aria-hidden={clone ? true : undefined}
      aria-label={`${item.name}${item.after ? '. Hover to see the object removed' : ''}. Try the object remover.`}
      onClick={goToTry}
    >
      {item.before && item.after ? (
        <>
          <img
            className="pxobj-reel-img pxobj-reel-before"
            src={item.before}
            alt={clone ? '' : item.alt}
            draggable={false}
            loading="lazy"
          />
          <img
            className="pxobj-reel-img pxobj-reel-after"
            src={item.after}
            alt=""
            draggable={false}
            loading="lazy"
          />
          <span className="pxobj-reel-state" aria-hidden="true">
            <span className="pxobj-state-before">Before</span>
            <span className="pxobj-state-after">After</span>
          </span>
        </>
      ) : (
        <img
          className="pxobj-reel-img"
          src={item.src}
          alt={clone ? '' : item.alt}
          draggable={false}
          loading="lazy"
        />
      )}
    </button>
  );
}

/* ============================================================
   OBJECT REMOVER LANDING
   1. Reel marquee: auto-scroll, paused on hover/focus, hover
      swaps the before frame for the cleaned one.
   2. Pinned project fan: scroll-linked, transform-only, and
      replaced by a static grid below 900px or reduced motion.
   ============================================================ */
export default function ObjectRemoverLanding() {
  const reelRef = useRef<HTMLDivElement>(null);
  const reelTrackRef = useRef<HTMLDivElement>(null);
  const motionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const ruleRef = useRef<HTMLDivElement>(null);
  const staticMotionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const viewport = reelRef.current;
    const track = reelTrackRef.current;
    if (!viewport || !track) return;

    const cards = Array.from(track.children) as HTMLElement[];
    if (cards.length === 0) return;
    const originals = cards.filter((card) => !card.hasAttribute('aria-hidden'));

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let offset = reduced ? -38 : -20;
    let setWidth = 0;
    let hovered = false;
    let dragging = false;
    let dragStartX = 0;
    let dragStartOffset = 0;
    let dragDistance = 0;
    let paused = reduced;
    let raf = 0;
    let resizeTimer: number | undefined;

    const measure = () => {
      const firstClone = cards[originals.length];
      const firstOriginal = originals[0];
      if (!firstClone || !firstOriginal) return;
      setWidth = firstClone.offsetLeft - firstOriginal.offsetLeft;
    };

    const wrapOffset = () => {
      if (!setWidth) return;
      while (offset <= -setWidth) offset += setWidth;
      while (offset > 0) offset -= setWidth;
    };

    const paint = () => {
      track.style.transform = `translate3d(${offset}px, 0, 0)`;
      const viewportRect = viewport.getBoundingClientRect();
      const mid = viewportRect.left + viewportRect.width / 2;
      const half = Math.max(1, viewportRect.width / 2);

      cards.forEach((card) => {
        const cardMid = viewportRect.left + offset + card.offsetLeft + card.offsetWidth / 2;
        const nx = (cardMid - mid) / half;
        const angle = clamp(nx * nx * nx * 11, -13, 13);
        const y = Math.min(30, nx * nx * 22);
        card.style.transform = `translate3d(0, ${y}px, 0) rotate(${angle}deg)`;
      });
    };

    measure();
    paint();

    if (!paused) {
      let last = performance.now();
      const tick = (now: number) => {
        const dt = Math.min(48, now - last);
        last = now;
        if (!paused && !hovered && !dragging) {
          offset -= dt * 0.028;
          wrapOffset();
          paint();
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }

    const onPointerEnter = () => {
      hovered = true;
    };
    const onPointerLeave = () => {
      hovered = false;
    };
    const onFocusIn = () => {
      hovered = true;
    };
    const onFocusOut = (event: FocusEvent) => {
      if (!viewport.contains(event.relatedTarget as Node | null)) hovered = false;
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      dragging = true;
      paused = true;
      dragStartX = event.clientX;
      dragStartOffset = offset;
      dragDistance = 0;
      viewport.classList.add('is-dragging');
      viewport.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging) return;
      const dx = event.clientX - dragStartX;
      dragDistance = Math.max(dragDistance, Math.abs(dx));
      offset = dragStartOffset + dx;
      wrapOffset();
      paint();
    };
    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      viewport.classList.remove('is-dragging');
      if (!reduced) paused = false;
    };
    const onClickCapture = (event: MouseEvent) => {
      if (dragDistance > 6) {
        event.preventDefault();
        event.stopPropagation();
        dragDistance = 0;
      }
    };
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        measure();
        wrapOffset();
        paint();
      }, 120);
    };

    viewport.addEventListener('pointerenter', onPointerEnter);
    viewport.addEventListener('pointerleave', onPointerLeave);
    viewport.addEventListener('focusin', onFocusIn);
    viewport.addEventListener('focusout', onFocusOut);
    viewport.addEventListener('pointerdown', onPointerDown);
    viewport.addEventListener('pointermove', onPointerMove);
    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', endDrag);
    viewport.addEventListener('click', onClickCapture, true);
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      viewport.removeEventListener('pointerenter', onPointerEnter);
      viewport.removeEventListener('pointerleave', onPointerLeave);
      viewport.removeEventListener('focusin', onFocusIn);
      viewport.removeEventListener('focusout', onFocusOut);
      viewport.removeEventListener('pointerdown', onPointerDown);
      viewport.removeEventListener('pointermove', onPointerMove);
      viewport.removeEventListener('pointerup', endDrag);
      viewport.removeEventListener('pointercancel', endDrag);
      viewport.removeEventListener('click', onClickCapture, true);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  useEffect(() => {
    const section = motionRef.current;
    const stage = stageRef.current;
    const head = headRef.current;
    const layer = layerRef.current;
    const rule = ruleRef.current;
    if (!section || !stage || !head || !layer || !rule) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.innerWidth < 900) return;

    const cards = Array.from(layer.children) as HTMLElement[];
    if (cards.length === 0) return;

    let layout: {
      items: {
        card: HTMLElement;
        start: { x: number; y: number };
        end: { x: number; y: number };
        scale: number;
        rot: number;
        hidden: boolean;
      }[];
      cardW: number;
      cardH: number;
    } | null = null;
    let current = 0;
    let target = 0;
    let raf = 0;
    let resizeTimer: number | undefined;
    let active = true;

    const paint = (p: number) => {
      if (!layout) return;
      const e = easeInOutCubic(clamp(p, 0, 1));
      const arc = Math.sin(Math.PI * e);
      const { items, cardW, cardH } = layout;

      items.forEach((item, index) => {
        const scatterX = (index % 2 === 0 ? 1 : -1) * arc * 30 + ((index % 3) - 1) * arc * 16;
        const scatterY = (index % 2 === 0 ? 1 : -1) * arc * 18;
        const x = lerp(item.start.x, item.end.x, e) + scatterX;
        const y = lerp(item.start.y, item.end.y, e) + scatterY;
        const rotate = lerp(item.rot, 0, e) + (index % 2 === 0 ? 1 : -1) * arc * 4.5;
        const scale = lerp(item.scale, 1, e * e * e) * (1 + arc * 0.055);
        const opacity = item.hidden ? 1 - smoothstep(0.28, 0.56, p) : 1;

        item.card.style.transform = `translate3d(${x - cardW / 2}px, ${y - cardH / 2}px, 0) rotate(${rotate}deg) scale(${scale})`;
        item.card.style.opacity = String(opacity);
        item.card.style.zIndex = String(index + 1);
      });

      const headFade = 1 - smoothstep(0.26, 0.5, p);
      head.style.opacity = String(headFade);
      head.style.transform = `translate3d(0, ${-p * 26}px, 0) scale(${1 + p * 0.035})`;

      const ruleProgress = smoothstep(0.68, 1, p);
      rule.style.opacity = String(ruleProgress);
      rule.style.transform = `scaleX(${ruleProgress})`;
    };

    const build = () => {
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      if (!width || !height) return;

      const cols = width < 700 ? 2 : 3;
      const gridWidth = Math.min(1180, width * 0.77);
      const gapX = Math.max(8, Math.round(width * 0.008));
      const gapY = Math.max(12, Math.round(height * 0.018));
      const cardW = (gridWidth - gapX * (cols - 1)) / cols;
      const cardH = cardW * 0.655;
      const rows = Math.ceil(cards.length / cols);
      const gridH = cardH * rows + gapY * (rows - 1);
      const gridTop = (height - gridH) / 2;
      const gridLeft = (width - gridWidth) / 2;

      const narrow = width < 700;
      const baseW = narrow ? clamp(width * 0.18, 62, 84) : clamp(width * 0.082, 84, 136);
      const baseScale = baseW / cardW;
      const count = Math.max(1, cards.length - 1);
      const dropY = height * (narrow ? 0.16 : 0.2);

      /* Keep the fan close to the headline at every viewport height. */
      const titleEl = head.querySelector<HTMLElement>('.pxobj-motion-title');
      const titleBottom = titleEl ? titleEl.offsetTop + titleEl.offsetHeight : height * 0.32;
      const topScale = Math.max(0.2, baseScale * (narrow ? 0.74 : 0.62));
      const startX = width * (narrow ? 0.48 : 0.574);
      const startY =
        titleBottom + (narrow ? 52 : 72) + (cardH * topScale) / 2 + dropY;
      const spanX = width * (narrow ? 0.46 : 0.32);

      cards.forEach((card) => {
        card.style.width = `${cardW}px`;
        card.style.height = `${cardH}px`;
      });

      const items = cards.map((card, index) => {
        const col = index % cols;
        const row = Math.floor(index / cols);
        const t = index / count;
        const start = {
          x: startX + spanX * t,
          y: startY - dropY * (0.35 * t + 0.65 * t * t),
        };
        const end = {
          x: gridLeft + col * (cardW + gapX) + cardW / 2,
          y: gridTop + row * (cardH + gapY) + cardH / 2,
        };
        return {
          card,
          start,
          end,
          scale: Math.max(0.2, baseScale * (1 - (narrow ? 0.26 : 0.38) * t)),
          rot: -10 - 14 * t * t,
          hidden: false,
        };
      });

      layout = { items, cardW, cardH };

      rule.style.width = `${gridWidth}px`;
      rule.style.left = `${gridLeft}px`;
      rule.style.top = `${gridTop + cardH + gapY / 2}px`;

      section.classList.add('is-ready');
      paint(current);
    };

    const progressFromScroll = () => {
      const rect = section.getBoundingClientRect();
      const scrollable = Math.max(1, section.offsetHeight - window.innerHeight);
      const raw = clamp(-rect.top / scrollable, 0, 1);
      return clamp((raw - 0.08) / 0.78, 0, 1);
    };

    const tick = () => {
      current += (target - current) * 0.16;
      if (Math.abs(target - current) < 0.001) {
        current = target;
        paint(current);
        raf = 0;
        return;
      }
      paint(current);
      raf = requestAnimationFrame(tick);
    };

    const setProgress = (value: number) => {
      target = clamp(value, 0, 1);
      if (window.innerWidth < 900 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        current = 1;
        paint(current);
        return;
      }
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const onScroll = () => {
      if (!active) return;
      const rect = section.getBoundingClientRect();
      if (rect.bottom < -200 || rect.top > window.innerHeight + 200) return;
      setProgress(progressFromScroll());
    };

    const io = new IntersectionObserver(
      (entries) => {
        active = entries.some((entry) => entry.isIntersecting);
        if (active) onScroll();
      },
      { rootMargin: '200px 0px' }
    );
    io.observe(section);

    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        build();
        setProgress(progressFromScroll());
      }, 140);
    };

    current = progressFromScroll();
    target = current;
    build();
    paint(current);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      window.clearTimeout(resizeTimer);
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  /* Keep Light in Motion demo videos lockstep-synced while visible, and paused when hidden or reduced-motion. */
  useEffect(() => {
    const containers = [motionRef.current, staticMotionRef.current].filter(Boolean) as HTMLElement[];
    if (containers.length === 0) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const visibleMap = new Map<HTMLElement, boolean>();
    const syncMap = new Map<HTMLElement, () => void>();
    const cleanups: Array<() => void> = [];

    containers.forEach((container) => {
      const videos = Array.from(container.querySelectorAll('video'));
      if (videos.length === 0) return;

      const master = videos[0];
      let hasStarted = false;
      let driftTimer: number | undefined;

      const isActive = () =>
        !reduced.matches &&
        !document.hidden &&
        (visibleMap.get(container) ?? false) &&
        window.getComputedStyle(container).display !== 'none';

      const pauseAll = () => {
        if (driftTimer !== undefined) {
          window.clearInterval(driftTimer);
          driftTimer = undefined;
        }
        videos.forEach((video) => video.pause());
      };

      const startSynced = (resetToZero: boolean) => {
        if (!isActive()) {
          pauseAll();
          return;
        }
        if (videos.some((video) => video.readyState < 2)) return;

        if (resetToZero || !hasStarted) {
          videos.forEach((video) => {
            try {
              video.currentTime = 0;
            } catch {
              /* Ignore seek errors before metadata stabilizes */
            }
          });
          hasStarted = true;
        } else {
          const targetTime = master.ended ? 0 : master.currentTime;
          videos.forEach((video) => {
            if (Math.abs(video.currentTime - targetTime) > 0.08) {
              try {
                video.currentTime = targetTime;
              } catch {
                /* Ignore seek errors */
              }
            }
          });
        }

        videos.forEach((video) => {
          void video.play().catch(() => {});
        });

        if (driftTimer === undefined) {
          driftTimer = window.setInterval(() => {
            if (!isActive()) return;
            if (master.paused && !master.ended) {
              void master.play().catch(() => {});
            }
            const refTime = master.currentTime;
            videos.forEach((video) => {
              if (video === master || video.readyState < 2 || video.ended) return;
              if (Math.abs(video.currentTime - refTime) > 0.08) {
                try {
                  video.currentTime = refTime;
                } catch {
                  /* Ignore seek errors */
                }
              }
              if (video.paused) {
                void video.play().catch(() => {});
              }
            });
          }, 350);
        }
      };

      const onReady = () => startSynced(false);
      const onMasterEnded = () => {
        if (!isActive()) return;
        startSynced(true);
      };

      videos.forEach((video) => {
        video.addEventListener('loadeddata', onReady);
        video.addEventListener('canplay', onReady);
      });
      master.addEventListener('ended', onMasterEnded);

      cleanups.push(() => {
        pauseAll();
        videos.forEach((video) => {
          video.removeEventListener('loadeddata', onReady);
          video.removeEventListener('canplay', onReady);
        });
        master.removeEventListener('ended', onMasterEnded);
      });

      syncMap.set(container, () => {
        if (isActive()) startSynced(false);
        else pauseAll();
      });
    });

    const syncAll = () => {
      syncMap.forEach((fn) => fn());
    };

    const observer =
      'IntersectionObserver' in window
        ? new IntersectionObserver(
            (entries) => {
              entries.forEach((entry) => {
                visibleMap.set(entry.target as HTMLElement, entry.isIntersecting);
              });
              syncAll();
            },
            { threshold: 0.05 }
          )
        : null;

    if (observer) {
      containers.forEach((c) => observer.observe(c));
    } else {
      containers.forEach((c) => visibleMap.set(c, true));
      syncAll();
    }

    reduced.addEventListener?.('change', syncAll);
    document.addEventListener('visibilitychange', syncAll);
    window.addEventListener('resize', syncAll);

    return () => {
      observer?.disconnect();
      reduced.removeEventListener?.('change', syncAll);
      document.removeEventListener('visibilitychange', syncAll);
      window.removeEventListener('resize', syncAll);
      cleanups.forEach((fn) => fn());
    };
  }, []);

  return (
    <>
      <section className="pxobj-reel" id="pxobj-showcase" aria-labelledby="pxobj-reel-title">
        <div className="pxobj-reel-head">
          <h2 className="pxobj-reel-title" id="pxobj-reel-title">
            Lose the object.
            <br />
            Keep the moment.
          </h2>
          <p className="pxobj-reel-sub">
            Brush over what shouldn&apos;t be there. The surface underneath comes back. The light,
            the grain and the geometry stay exactly where they were.
          </p>

          <svg
            className="pxobj-mark pxobj-mark-slashes"
            viewBox="0 0 34 52"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M4 44 22 6M14 48 32 10"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
          <div className="pxobj-mark pxobj-mark-note" aria-hidden="true">
            <span>Keep the frame</span>
            <svg viewBox="0 0 138 44" fill="none">
              <path
                d="M2 8c26-7 76-8 133 1"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
              <path
                d="M120 38l14-28-24 18"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        <div
          className="pxobj-reel-viewport"
          ref={reelRef}
          aria-label="An auto-scrolling strip of removals. Hover a sample to see the object go."
        >
          <div className="pxobj-reel-track" ref={reelTrackRef}>
            {REEL.map((item) => (
              <ReelCard key={item.name} item={item} />
            ))}
            {REEL.map((item) => (
              <ReelCard key={`${item.name}-clone`} item={item} clone />
            ))}
          </div>
        </div>

        <div className="pxobj-reel-foot">
          <div className="pxobj-reel-hint" aria-hidden="true">
            <svg viewBox="0 0 46 34" fill="none">
              <path
                d="M2 4c13 4 28 14 34 26M29 25l8 6 4-10"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Hover to remove</span>
          </div>
          <button type="button" className="pxobj-cta" onClick={goToTry}>
            Try the remover
            <svg viewBox="0 0 256 256">
              <path d="M221.66,133.66l-72,72a8,8,0,0,1-11.32-11.32L196.69,136H40a8,8,0,0,1,0-16H196.69L138.34,61.66a8,8,0,0,1,11.32-11.32l72,72A8,8,0,0,1,221.66,133.66Z" />
            </svg>
          </button>
        </div>
      </section>

      <section
        className="pxobj-motion"
        id="pxobj-projects"
        ref={motionRef}
        aria-labelledby="pxobj-motion-title"
      >
        <div className="pxobj-pin">
          <div className="pxobj-stage" ref={stageRef}>
            <div className="pxobj-motion-head" ref={headRef}>
              <div className="pxobj-motion-title" id="pxobj-motion-title">
                <span className="pxobj-motion-line">Light in</span>
                <span className="pxobj-motion-line">Motion</span>
                <p className="pxobj-motion-meta">
                  Objects removed.
                  <br />
                  Light left intact.
                </p>
              </div>
            </div>

            <div className="pxobj-project-layer" ref={layerRef}>
              {PROJECTS.map((project, index) => (
                <button
                  key={project.label}
                  type="button"
                  className="pxobj-project-card"
                  aria-label={`${project.label}. Try the object remover`}
                  onClick={goToTry}
                >
                  <span className="pxobj-project-media">
                    <video
                      src={project.video}
                      poster={project.poster}
                      muted
                      playsInline
                      preload="auto"
                      aria-label={project.alt}
                    />
                  </span>
                  <span className="pxobj-project-chip">{project.label}</span>
                  <span className="pxobj-project-index" aria-hidden="true">
                    0{index + 1}
                  </span>
                </button>
              ))}
            </div>

            <div className="pxobj-grid-rule" ref={ruleRef} aria-hidden="true" />
          </div>
        </div>
      </section>

      <section
        className="pxobj-motion-static"
        ref={staticMotionRef}
        aria-labelledby="pxobj-static-title"
      >
        <div className="pxobj-static-head">
          <h2 id="pxobj-static-title">Light in motion.</h2>
          <p>Objects removed. Light left intact. Tap a frame to try the remover on your own photo.</p>
        </div>
        <div className="pxobj-static-grid">
          {PROJECTS.map((project) => (
            <button
              key={project.label}
              type="button"
              className="pxobj-static-card"
              onClick={goToTry}
            >
              <video
                src={project.video}
                poster={project.poster}
                muted
                playsInline
                preload="auto"
                aria-label={project.alt}
              />
              <span>{project.label}</span>
            </button>
          ))}
        </div>
      </section>

      <ObjectRemoverFaq />
    </>
  );
}
