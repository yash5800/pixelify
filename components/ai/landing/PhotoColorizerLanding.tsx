'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import Folder from '@/components/Folder';
import InfiniteMenu from '@/components/InfiniteMenu';
import PhotoColorizerFaq from './PhotoColorizerFaq';
import '@/styles/photo-colorizer-landing.css';

/* ============================================================
   PHOTO COLORIZER LANDING
   Five black-and-white studies, colorized locally by Mjolnir
   and arranged as a draggable WebGL sphere. Opening a frame
   reveals the real source/prediction pair.
   ============================================================ */

interface Frame {
  id: string;
  title: string;
  description: string;
  /** Square crop used inside the sphere. */
  menuImage: string;
  /** Full colorized frame used by the compare dialog. */
  image: string;
  beforeImage: string;
  beforeAlt: string;
  afterAlt: string;
  foot: string;
}

const FRAMES: Frame[] = [
  {
    id: 'mountain',
    title: 'Ridgeline',
    description:
      'Dry grass and a distant ridge. Model Mjolnir reads the haze as warm evening light.',
    image: '/photo-colorizer/archive/mountain.webp',
    menuImage: '/photo-colorizer/archive/menu-mountain.webp',
    beforeImage: '/photo-colorizer/archive/mountain-bw.webp',
    beforeAlt:
      'Black-and-white photograph of a mountain ridge behind dry grass',
    afterAlt:
      'Colorized photograph of a mountain ridge behind dry grass',
    foot: 'FRAME_01 / RIDGELINE',
  },
  {
    id: 'swan',
    title: 'Still water',
    description:
      'A swan on dark water. The model keeps the bird neutral and pulls green from the reflected bank.',
    image: '/photo-colorizer/archive/swan.webp',
    menuImage: '/photo-colorizer/archive/menu-swan.webp',
    beforeImage: '/photo-colorizer/archive/swan-bw.webp',
    beforeAlt: 'Black-and-white photograph of a swan on dark water',
    afterAlt: 'Colorized photograph of a swan on dark water',
    foot: 'FRAME_02 / STILL WATER',
  },
  {
    id: 'camera',
    title: 'The photographer',
    description:
      'A portrait made in a mirror. Warm wood, cool shadow, and a camera held over one eye.',
    image: '/photo-colorizer/archive/camera.webp',
    menuImage: '/photo-colorizer/archive/menu-camera.webp',
    beforeImage: '/photo-colorizer/archive/camera-bw.webp',
    beforeAlt:
      'Black-and-white portrait of a woman holding a camera over one eye',
    afterAlt:
      'Colorized portrait of a woman holding a camera over one eye',
    foot: 'FRAME_03 / THE PHOTOGRAPHER',
  },
  {
    id: 'portrait',
    title: 'After hours',
    description:
      'A low-key portrait against a hard wall. Warm skin, a coral cast, and the shadow left intact.',
    image: '/photo-colorizer/archive/portrait.webp',
    menuImage: '/photo-colorizer/archive/menu-portrait.webp',
    beforeImage: '/photo-colorizer/archive/portrait-bw.webp',
    beforeAlt:
      'Black-and-white studio portrait of a woman with a bob haircut against a hard wall',
    afterAlt:
      'Colorized studio portrait of a woman with a bob haircut against a hard wall',
    foot: 'FRAME_04 / AFTER HOURS',
  },
  {
    id: 'fiat',
    title: 'Cinquecento',
    description:
      'A pale Fiat in a narrow street. Blue sky, weathered stone, and small color cues from a lived-in city.',
    image: '/photo-colorizer/archive/fiat.webp',
    menuImage: '/photo-colorizer/archive/menu-fiat.webp',
    beforeImage: '/photo-colorizer/archive/fiat-bw.webp',
    beforeAlt:
      'Black-and-white photograph of a pale Fiat 500 parked on a narrow street',
    afterAlt:
      'Colorized photograph of a pale Fiat 500 parked on a narrow street',
    foot: 'FRAME_05 / CINQUECENTO',
  },
];

const MENU_ITEMS = FRAMES.map((frame) => ({
  image: frame.menuImage,
  title: frame.title,
  description: frame.description,
}));

/* The folder holds four index cards, the short version of how to
   get a usable prediction out of the workspace above. */
interface GuideCard {
  step: string;
  title: string;
  body: string;
  tag: string;
}

const GUIDE_CARDS: GuideCard[] = [
  {
    step: '01',
    title: 'Upload the frame',
    body: "Keep the print's edges in shot; a phone photo is enough.",
    tag: 'Upload',
  },
  {
    step: '02',
    title: 'Let it read the light',
    body: 'Press run. It works in this tab, and nothing uploads.',
    tag: 'Run',
  },
  {
    step: '03',
    title: 'Shape it small',
    body: 'Start subtle, then move one slider at a time.',
    tag: 'Adjust',
  },
  {
    step: '04',
    title: 'Download at size',
    body: 'PNG keeps the grain. JPEG when the file must be small.',
    tag: 'Export',
  },
];

function GuideCardView({ step, title, body, tag }: GuideCard) {
  return (
    <article className="pxc-card">
      <span className="pxc-card-step">{step}</span>
      <h3 className="pxc-card-title">{title}</h3>
      <p className="pxc-card-body">{body}</p>
      <span className="pxc-card-tag">{tag}</span>
    </article>
  );
}

const GUIDE_ITEMS = GUIDE_CARDS.map((card) => ({
  content: <GuideCardView key={card.step} {...card} />,
}));

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function goToTry() {
  document.getElementById('try')?.scrollIntoView({
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    block: 'start',
  });
}

/* Reveal every [data-reveal] descendant as it enters the viewport,
   matching the concept's per-element reveal instead of fading the
   whole section at once. */
function useRevealGroup<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const elements = Array.from(
      root.querySelectorAll<HTMLElement>('[data-reveal]')
    );
    if (!elements.length) return;

    if (!('IntersectionObserver' in window) || prefersReducedMotion()) {
      elements.forEach((element) => element.classList.add('is-in'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -7% 0px', threshold: 0.06 }
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  return ref;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/* ============================================================
   Compare frame: the concept's viewer. Full-bleed crop, two
   chips, a centred handle and a thin footer. The before layer
   uses the real black-and-white source, not a filter on the
   result.
   ============================================================ */
function CompareFrame({
  beforeSrc,
  afterSrc,
  beforeAlt,
  afterAlt,
  beforeLabel = 'Original',
  afterLabel = 'Colorized',
  footLeft,
  footRight = 'Drag to compare',
  initial = 50,
  position = '50% 50%',
  zoom = 1,
  fit = 'cover',
  ariaLabel,
  className = '',
}: {
  beforeSrc: string;
  afterSrc: string;
  beforeAlt: string;
  afterAlt: string;
  beforeLabel?: string;
  afterLabel?: string;
  footLeft: string;
  footRight?: string;
  initial?: number;
  position?: string;
  zoom?: number;
  fit?: 'cover' | 'contain';
  ariaLabel: string;
  className?: string;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(initial);
  const [dragging, setDragging] = useState(false);

  const updateFromClientX = useCallback((clientX: number) => {
    const frame = frameRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    setSplit(clamp(((clientX - rect.left) / rect.width) * 100, 8, 92));
  }, []);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    updateFromClientX(event.clientX);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateFromClientX(event.clientX);
  };

  const endDrag = () => setDragging(false);

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 10 : 2;
    let next = split;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next -= step;
    else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next += step;
    else if (event.key === 'Home') next = 8;
    else if (event.key === 'End') next = 92;
    else return;
    event.preventDefault();
    setSplit(clamp(next, 8, 92));
  };

  const style = { '--split': `${split}%` } as CSSProperties;

  return (
    <div
      ref={frameRef}
      className={`pxc-compare${fit === 'contain' ? ' is-contain' : ''}${
        dragging ? ' is-dragging' : ''
      }${className ? ` ${className}` : ''}`}
      style={style}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <div className="pxc-compare-base">
        <img
          src={afterSrc}
          alt={afterAlt}
          draggable={false}
          style={{
            objectPosition: position,
            transform: zoom !== 1 ? `scale(${zoom})` : undefined,
            transformOrigin: position,
          }}
        />
      </div>
      <div className="pxc-compare-before" aria-hidden="true">
        <img
          src={beforeSrc}
          alt=""
          draggable={false}
          style={{
            objectPosition: position,
            transform: zoom !== 1 ? `scale(${zoom})` : undefined,
            transformOrigin: position,
          }}
        />
      </div>
      <div className="pxc-compare-chrome">
        <span className="pxc-chip pxc-mono">{beforeLabel}</span>
        <span className="pxc-chip pxc-mono">{afterLabel}</span>
      </div>
      <div
        className="pxc-compare-handle"
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={8}
        aria-valuemax={92}
        aria-valuenow={Math.round(split)}
        aria-valuetext={`${Math.round(split)} percent colorized`}
        onKeyDown={onKeyDown}
      >
        <span className="pxc-handle-line" />
        <span className="pxc-handle-knob" aria-hidden="true">
          <i>←</i>
          <i>→</i>
        </span>
      </div>
      <div className="pxc-compare-foot pxc-mono">
        <span>{footLeft}</span>
        <span>{footRight}</span>
      </div>
    </div>
  );
}

function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <div
      className={className}
      data-reveal
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}

/* Native <dialog> gives us the focus trap, Escape handling and
   backdrop for free. The compare viewer inside uses the real
   black-and-white source pair. */
function CompareDialog({
  frame,
  onClose,
}: {
  frame: Frame | null;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (frame && !dialog.open) {
      dialog.showModal();
      requestAnimationFrame(() => closeRef.current?.focus());
    } else if (!frame && dialog.open) {
      dialog.close();
    }
  }, [frame]);

  useEffect(() => {
    if (!frame) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [frame]);

  return (
    <dialog
      ref={dialogRef}
      className="pxc-dialog"
      aria-labelledby={frame ? 'pxc-dialog-title' : undefined}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      {frame ? (
        <div className="pxc-dialog-panel">
          <div className="pxc-dialog-head">
            <div>
              <h2 className="pxc-dialog-title" id="pxc-dialog-title">
                {frame.title}
              </h2>
            </div>
            <button
              ref={closeRef}
              type="button"
              className="pxc-dialog-close"
              aria-label="Close comparison"
              onClick={onClose}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>

          <CompareFrame
            beforeSrc={frame.beforeImage}
            afterSrc={frame.image}
            beforeAlt={frame.beforeAlt}
            afterAlt={frame.afterAlt}
            footLeft={frame.foot}
            footRight="Drag to compare"
            fit="contain"
            ariaLabel={`Compare the original and colorized ${frame.title} photograph`}
            className="pxc-dialog-compare"
          />

          <div className="pxc-dialog-foot">
            <p>{frame.description}</p>
            <span className="pxc-mono">Source / Model Mjolnir prediction</span>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}

export default function PhotoColorizerLanding() {
  const rootRef = useRevealGroup<HTMLDivElement>();
  const [openFrame, setOpenFrame] = useState<Frame | null>(null);
  /* The folder is the section's focal object, so it scales with the
     room it has: a tidy row of cards on desktop, a stack on phones
     where a row would run past the panel. */
  const [folder, setFolder] = useState<{
    size: number;
    layout: 'row' | 'stack';
  }>({ size: 1.5, layout: 'row' });

  useEffect(() => {
    const phone = window.matchMedia('(max-width: 640px)');
    const tablet = window.matchMedia('(max-width: 900px)');
    const sync = () => {
      if (phone.matches) setFolder({ size: 0.95, layout: 'stack' });
      else if (tablet.matches) setFolder({ size: 1, layout: 'row' });
      else setFolder({ size: 1.5, layout: 'row' });
    };
    sync();
    phone.addEventListener('change', sync);
    tablet.addEventListener('change', sync);
    return () => {
      phone.removeEventListener('change', sync);
      tablet.removeEventListener('change', sync);
    };
  }, []);

  return (
    <>
      <div className="pxcolor" ref={rootRef}>
        <section
          className="pxc-sphere"
          id="pxc-work"
          aria-labelledby="pxc-sphere-title"
        >
          <Reveal className="pxc-sphere-head">
            <div>
              <h2 className="pxc-display" id="pxc-sphere-title">
                Color,
                <br />
                in the round<span className="pxc-period">.</span>
              </h2>
            </div>
            <div className="pxc-sphere-copy">
              <p>
                Five black-and-white photographs, colorized locally by Model Mjolnir.
                Drag the sphere, settle on a frame, then open the pair to compare
                the source with the prediction.
              </p>
            </div>
          </Reveal>

          <Reveal className="pxc-sphere-stage" delay={90}>
            <div className="pxc-sphere-stage-top pxc-mono" aria-hidden="true">
              <span>MJOLNIR / LOCAL</span>
              <span>DRAG TO TURN</span>
            </div>

            <div className="pxc-menu-box">
              <InfiniteMenu
                items={MENU_ITEMS}
                count={160}
                tileSize={0.63}
                roundness={0.2}
                zoom={1.65}
                pullBack={1}
                stretch={0.6}
                inertia={0.6}
                autoplay={3}
                grayscale
                dim={0.5}
                intro
                showInfo
                theme="dark"
                accentColor="#ffffff"
                onItemClick={(_item, index) =>
                  setOpenFrame(FRAMES[index] ?? null)
                }
              />
            </div>

            <div className="pxc-sphere-hint pxc-mono" aria-hidden="true">
              <span>Drag · arrow keys · enter</span>
              <span>Open a frame for the pair</span>
            </div>
          </Reveal>
        </section>

        <section
          className="pxc-folder"
          id="pxc-archive"
          aria-labelledby="pxc-folder-title"
        >
          <Reveal className="pxc-folder-head">
            <div>
              <h2 className="pxc-display" id="pxc-folder-title">
                From scan
                <br />
                to color<span className="pxc-period">.</span>
              </h2>
            </div>
            <div className="pxc-folder-copy">
              <p>
                Upload a scan, colorize it, fine-tune the result, then download
                your image. Select a card to see each step.
              </p>
            </div>
          </Reveal>

          <Reveal className="pxc-folder-stage" delay={90}>
            <div className="pxc-folder-stage-top pxc-mono" aria-hidden="true">
              <span>4 STEPS</span>
              <span>SELECT A CARD</span>
            </div>

            <div className="pxc-folder-book">
              <Folder
                label="Guide"
                items={GUIDE_ITEMS}
                mode="flap"
                variant="solid"
                color="#3a3a3a"
                paperColor="#f2efe9"
                layout={folder.layout}
                tabPosition="right"
                openOn="click"
                defaultOpen
                size={folder.size}
                tilt={0.55}
                speed={1}
                bounce={0.4}
                peek
                intro
                draggable
                zoomOnClick
                theme="dark"
              />
            </div>

            <div className="pxc-folder-hint pxc-mono" aria-hidden="true">
              <span>Drag a card out of the folder</span>
              <span>Click the folder to fold it</span>
            </div>
          </Reveal>

          <Reveal className="pxc-folder-foot">
            <button
              type="button"
              className="pxc-btn pxc-btn-outline"
              onClick={goToTry}
            >
              <span>Colorize your own</span>
              <span className="pxc-btn-icon" aria-hidden="true">
                +
              </span>
            </button>
          </Reveal>
        </section>

        <CompareDialog frame={openFrame} onClose={() => setOpenFrame(null)} />
      </div>

      <PhotoColorizerFaq />
    </>
  );
}
