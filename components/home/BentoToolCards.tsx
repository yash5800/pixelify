'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Eraser, ScanFace, Palette } from 'lucide-react';
import { Reveal } from './Reveal';
import { ImageCompare } from './ImageCompare';
import { useTranslation } from '@/locales';

const COLORIZER_SWATCHES = [
  { name: 'Slate', hex: '#4c5b6e' },
  { name: 'Rust', hex: '#9b4b3c' },
  { name: 'Amber', hex: '#c89d66' },
  { name: 'Sky', hex: '#6ea0c8' },
  { name: 'Moss', hex: '#5d7458' },
];

function ToolCardFoot({ label, href }: { label: string; href: string }) {
  return (
    <div className="fh-bento-foot relative z-10">
      <Link
        href={href}
        className="fh-bento-link text-white font-medium hover:text-[#0099ff] transition-colors"
      >
        <span>{label}</span>
        <ArrowRight size={12} aria-hidden="true" />
      </Link>
    </div>
  );
}

/**
 * Modular editorial card for Object Remover (Eren):
 * compact inset dark well + live Original / Removed toggle (no box overlay).
 */
export function ObjectRemoverBentoCard() {
  const { t } = useTranslation();
  const card = t.platformBento?.objectRemoverCard;
  const [removed, setRemoved] = useState(true);

  return (
    <Reveal className="fh-bento-card fh-bento-span-5 fh-bento-card--lg flex flex-col justify-between gap-3">
      <div className="fh-bento-demo">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0b0d10] p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
          <div className="flex flex-col sm:flex-row items-stretch gap-3">
            {/* Compact uncropped chair thumbnail (matches 600×800 portrait ratio) */}
            <div className="relative h-36 sm:h-[152px] sm:w-[136px] shrink-0 overflow-hidden rounded-xl border border-white/[0.07] bg-black">
              <img
                src="/object-remover/landing/chair_before.webp"
                alt="Living room scene before removing the yellow armchair"
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover"
                style={{ objectPosition: 'center 62%' }}
              />
              <img
                src="/object-remover/landing/chair_after.webp"
                alt="Living room scene with the yellow armchair cleanly removed"
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500"
                style={{
                  objectPosition: 'center 62%',
                  opacity: removed ? 1 : 0,
                  transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
                }}
              />
            </div>

            {/* Right info + toggle stack */}
            <div className="flex flex-1 flex-col justify-between gap-2.5 py-0.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.08em] uppercase text-white/55 truncate">
                  <Eraser size={11} className="text-cyan-400 shrink-0" aria-hidden="true" />
                  {card?.eyebrow || 'Eren · Inpaint'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[9.5px] font-mono uppercase tracking-wider border shrink-0 transition-colors duration-200 ${
                    removed
                      ? 'border-cyan-400/35 bg-cyan-400/10 text-cyan-300'
                      : 'border-white/15 bg-white/[0.05] text-white/60'
                  }`}
                >
                  {removed ? card?.statusRemoved || 'Cleared' : card?.statusOriginal || 'Original'}
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <div
                  role="group"
                  aria-label="Object remover preview mode"
                  className="inline-flex w-fit rounded-full border border-white/[0.09] bg-black/50 p-0.5"
                >
                  <button
                    type="button"
                    aria-pressed={!removed}
                    onClick={() => setRemoved(false)}
                    className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors duration-200 cursor-pointer ${
                      !removed ? 'bg-white text-black' : 'text-white/60 hover:text-white'
                    }`}
                  >
                    {card?.beforeBtn || 'Original'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={removed}
                    onClick={() => setRemoved(true)}
                    className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors duration-200 cursor-pointer ${
                      removed ? 'bg-cyan-400 text-black' : 'text-white/60 hover:text-white'
                    }`}
                  >
                    {card?.afterBtn || 'Removed'}
                  </button>
                </div>
                <span className="font-mono text-[10px] text-white/40 truncate">
                  {card?.meta || '0px seam · local'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div>
        <h3 className="fh-bento-title">{card?.title || 'Erase distractions cleanly'}</h3>
        <p className="fh-bento-copy">
          {card?.copy ||
            'Brush over people, logos, or clutter and Eren refills the background cleanly with matching texture right inside your tab.'}
        </p>
      </div>
      <ToolCardFoot label={card?.foot || 'Object Remover'} href="/object-remover/" />
    </Reveal>
  );
}

/**
 * Modular viewfinder card for Face Enhancer (Visage):
 * crisp top-right / bottom-left corner brackets + bottom-bar Before / Restored toggle.
 */
export function FaceEnhancerBentoCard() {
  const { t } = useTranslation();
  const card = t.platformBento?.faceEnhancerCard;
  const [enhanced, setEnhanced] = useState(true);

  return (
    <Reveal className="fh-bento-card fh-bento-span-5 flex flex-col justify-between">
      <div className="fh-bento-demo">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0c0b10] p-2.5 flex flex-col gap-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
          {/* Viewfinder preview */}
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-white/[0.07] bg-black">
            <img
              src="/home/gallery/face_enhancer/harry_potter.webp"
              alt="Cinema frame before face restoration"
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
              style={{ objectPosition: 'center 26%' }}
            />
            <img
              src="/home/gallery/face_enhancer/harry_potter_face-enhanced.webp"
              alt="Cinema frame after face restoration with Visage"
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500"
              style={{
                objectPosition: 'center 26%',
                opacity: enhanced ? 1 : 0,
                transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
              }}
            />

            {/* Diagonal corner viewfinder brackets (top-right & bottom-left only) */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-3 transition-opacity duration-300 ${
                enhanced ? 'opacity-90' : 'opacity-40'
              }`}
            >
              <span className="absolute right-0 top-0 h-3.5 w-3.5 rounded-tr-sm border-r-2 border-t-2 border-violet-400" />
              <span className="absolute bottom-0 left-0 h-3.5 w-3.5 rounded-bl-sm border-b-2 border-l-2 border-violet-400" />
            </div>

            {/* Top-left detection pill */}
            <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-violet-300/30 bg-black/70 px-2.5 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-violet-200 backdrop-blur-md">
              <ScanFace size={11} className="text-violet-400" aria-hidden="true" />
              {card?.badge || '3 faces · Visage'}
            </span>
          </div>

          {/* Contextual mono label + live mode toggle in footer bar */}
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="font-mono text-[10px] text-white/45 truncate">
              {card?.eyebrow || 'Visage · Auto-align'}
            </span>
            <button
              type="button"
              aria-pressed={enhanced}
              onClick={() => setEnhanced((prev) => !prev)}
              className="rounded-full border border-violet-400/30 bg-violet-500/15 px-3 py-1 text-[10.5px] font-medium text-violet-200 transition-colors duration-200 hover:border-violet-300/60 hover:bg-violet-500/25 cursor-pointer shrink-0"
            >
              {enhanced ? card?.afterBtn || 'Restored · Tap for before' : card?.beforeBtn || 'Before · Tap to restore'}
            </button>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 18 }}>
        <h3 className="fh-bento-title">{card?.title || 'Bring blurry faces back into focus'}</h3>
        <p className="fh-bento-copy">
          {card?.copy ||
            'Automatic face detection finds every portrait in the frame and Visage restores crisp eyes, lighting, and skin texture.'}
        </p>
      </div>
      <ToolCardFoot label={card?.foot || 'Face Enhancer'} href="/face-enhancer/" />
    </Reveal>
  );
}

/**
 * Modular editorial palette card for Photo Colorizer (Mjolnir):
 * interactive ImageCompare slider + extracted color-swatch strip.
 */
export function PhotoColorizerBentoCard() {
  const { t } = useTranslation();
  const card = t.platformBento?.colorizerCard;

  return (
    <Reveal className="fh-bento-card fh-bento-span-6 flex flex-col justify-between">
      <div className="fh-bento-demo">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0d0b0f] p-2.5 flex flex-col gap-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
          <div className="overflow-hidden rounded-xl border border-white/[0.07]">
            <ImageCompare
              before="/home/results/train.webp"
              after="/home/results/train-colorized.webp"
              alt="Vintage monochrome train photograph brought to natural color with Mjolnir"
              beforeLabel={card?.beforeLabel || 'B&W'}
              afterLabel={card?.afterLabel || 'Colorized · Mjolnir'}
              aspect="16 / 10"
              start={50}
            />
          </div>

          {/* Signature editorial color-swatch strip */}
          <div className="flex items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-1.5" aria-label="Color palette preview">
              {COLORIZER_SWATCHES.map((swatch) => (
                <span
                  key={swatch.hex}
                  title={swatch.name}
                  className="h-4 w-4 rounded-md border border-white/15 shrink-0"
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-fuchsia-300/80 truncate">
              <Palette size={11} className="text-fuchsia-400 shrink-0" aria-hidden="true" />
              {card?.meta || 'Luma → Chroma · On-device'}
            </span>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 18 }}>
        <h3 className="fh-bento-title">{card?.title || 'Give monochrome photos lifelike color'}</h3>
        <p className="fh-bento-copy">
          {card?.copy ||
            'Drag the divider to watch Mjolnir turn black-and-white frames into balanced, natural color while keeping original grain and contrast.'}
        </p>
      </div>
      <ToolCardFoot label={card?.foot || 'Photo Colorizer'} href="/photo-colorizer/" />
    </Reveal>
  );
}
