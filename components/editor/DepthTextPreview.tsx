'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Sparkles } from 'lucide-react';
import {
  buildDepthCssShadows,
  computeDepthSteps,
  needsStackedDomDepth,
} from '@/lib/depthText';
import {
  DEPTH_TEXT_CATEGORIES,
  STUDIO_DEPTH_TEXT_PRESETS,
  type DepthTextCategory,
  type StudioDepthTextPreset,
} from '@/lib/depthTextCatalog';
import { ensureFontsLoaded } from '@/lib/lazyFonts';
import HorizontalPillScroll from './HorizontalPillScroll';

const PRESET_BATCH_SIZE = 24;

interface DepthTextPreviewProps {
  onSelect: (preset: StudioDepthTextPreset) => void;
  /** Compact mode hides the search bar (for inline popovers like TextDrawer). */
  compact?: boolean;
  /** Optional class override for the outer wrapper. */
  className?: string;
}

function DepthPresetCard({
  preset,
  onSelect,
  prefersReducedMotion,
}: {
  preset: StudioDepthTextPreset;
  onSelect: (preset: StudioDepthTextPreset) => void;
  prefersReducedMotion: boolean;
}) {
  const [tilt, setTilt] = useState<{ rx: number; ry: number } | null>(null);
  const previewScale = 0.4;
  const isHollow = Boolean(preset.hollowFace);
  const useStacked = needsStackedDomDepth(preset);

  const stackedSteps = useMemo(
    () => (useStacked ? computeDepthSteps(preset, previewScale) : []),
    [preset, useStacked]
  );

  const shadows = useMemo(
    () => (!useStacked ? buildDepthCssShadows(preset, previewScale) : []),
    [preset, useStacked]
  );

  const glowShadow = preset.glow ? `0 0 10px ${preset.color}` : '';
  const combinedShadow = [...shadows, glowShadow].filter(Boolean).join(', ') || undefined;

  const fontSizePx = Math.max(12, Math.min(18, Math.round(preset.fontSize * 0.3)));
  const sharedTextStyle: React.CSSProperties = {
    fontFamily: `'${preset.fontFamily}', 'Plus Jakarta Sans', sans-serif`,
    fontWeight: preset.fontWeight,
    fontStyle: preset.italic ? 'italic' : 'normal',
    fontSize: `${fontSizePx}px`,
    letterSpacing: preset.letterSpacing ? `${(preset.letterSpacing * 0.45).toFixed(2)}px` : undefined,
    lineHeight: 1.05,
    textTransform: preset.uppercase ? 'uppercase' : undefined,
    whiteSpace: 'nowrap',
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (prefersReducedMotion || e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    setTilt({ rx: -ny * 18, ry: nx * 22 });
  };

  const handlePointerLeave = () => {
    if (tilt) setTilt(null);
  };

  const isDarkFace = preset.color.toLowerCase() === '#09090b' || preset.color.toLowerCase() === '#082f49' || preset.color.toLowerCase() === '#020617' || preset.color.toLowerCase() === '#052e16' || preset.color.toLowerCase() === '#042f2e' || preset.color.toLowerCase() === '#022c22';
  const cardBg =
    !preset.bgPill && isDarkFace
      ? 'bg-[#e5e5e7]'
      : preset.category === 'luxury' || preset.category === 'cinematic'
        ? 'bg-[#0b0b0f]'
        : 'bg-[#121216]';

  return (
    <button
      type="button"
      onClick={() => onSelect(preset)}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="group relative flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[12px] border border-[#262626] bg-[#17171b] p-2 text-center transition hover:border-[#a855f7]/70 hover:bg-[#1f1f25] active:scale-[0.98]"
      title={`Insert "${preset.name}"${preset.animation ? ` · ${preset.animation} motion` : ''}`}
    >
      {preset.animation && (
        <span
          aria-label={`Animated: ${preset.animation}`}
          className="pointer-events-none absolute right-2 top-2 z-10 inline-flex items-center gap-0.5 rounded-full bg-[#a855f7]/20 px-1 py-0.5 text-[8px] font-semibold text-[#d8b4fe]"
        >
          <Sparkles size={8} />
        </span>
      )}
      <span
        className={`relative grid h-14 w-full place-items-center overflow-hidden rounded-[8px] ${cardBg}`}
        style={{ perspective: '420px' }}
      >
        <span
          className="relative inline-block transition-transform duration-150 ease-out"
          style={{
            transform: tilt
              ? `rotateX(${tilt.rx.toFixed(1)}deg) rotateY(${tilt.ry.toFixed(1)}deg) translateZ(4px)`
              : 'rotateX(0deg) rotateY(0deg)',
            transformStyle: 'preserve-3d',
            backgroundColor: preset.bgPill && preset.bgPill !== 'none' ? preset.bgPill : undefined,
            padding: preset.bgPill && preset.bgPill !== 'none' ? '4px 10px' : undefined,
            borderRadius: preset.bgPill && preset.bgPill !== 'none' ? '6px' : undefined,
            border:
              preset.bgPill && preset.bgPill !== 'none' && preset.strokeWidth && preset.strokeColor
                ? `1.5px solid ${preset.strokeColor}`
                : undefined,
          }}
        >
          {useStacked &&
            stackedSteps.map((step, idx) => (
              <span
                key={idx}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 select-none"
                style={{
                  ...sharedTextStyle,
                  transform: `translate(${step.dx.toFixed(2)}px, ${step.dy.toFixed(2)}px)`,
                  color: step.outlineOnly ? 'transparent' : step.cssColor,
                  opacity: step.outlineOnly ? step.alpha : 1,
                  WebkitTextStroke: step.outlineOnly
                    ? `${Math.max(0.75, step.strokeWidth || 0.9).toFixed(2)}px ${step.color}`
                    : undefined,
                }}
              >
                {preset.text}
              </span>
            ))}
          <span
            className="relative inline-block select-none"
            style={{
              ...sharedTextStyle,
              color: isHollow
                ? 'transparent'
                : preset.gradientFill
                  ? 'transparent'
                  : preset.color,
              backgroundImage: isHollow ? undefined : preset.gradientFill,
              backgroundClip: !isHollow && preset.gradientFill ? 'text' : undefined,
              WebkitBackgroundClip: !isHollow && preset.gradientFill ? 'text' : undefined,
              WebkitTextStroke:
                (!preset.bgPill || preset.bgPill === 'none') &&
                ((preset.strokeWidth && preset.strokeColor) || isHollow)
                  ? `${Math.max(0.8, (preset.strokeWidth || 1.2) * 0.65).toFixed(2)}px ${preset.strokeColor || preset.color}`
                  : undefined,
              textShadow: isHollow ? glowShadow || undefined : combinedShadow,
            }}
          >
            {preset.text}
          </span>
        </span>
      </span>
      <span className="max-w-full truncate text-[10px] font-medium text-[#b5b5bd] group-hover:text-white">
        {preset.name}
      </span>
    </button>
  );
}

export default function DepthTextPreview({
  onSelect,
  compact = false,
  className = '',
}: DepthTextPreviewProps) {
  const [category, setCategory] = useState<DepthTextCategory>('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PRESET_BATCH_SIZE);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setPrefersReducedMotion(mq.matches);
    apply();
    mq.addEventListener?.('change', apply);
    return () => mq.removeEventListener?.('change', apply);
  }, []);

  // Reset pagination whenever filters change.
  useEffect(() => {
    setVisibleCount(PRESET_BATCH_SIZE);
  }, [category, query]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STUDIO_DEPTH_TEXT_PRESETS.filter((preset) => {
      if (category !== 'all' && preset.category !== category) return false;
      if (!q) return true;
      return (
        preset.name.toLowerCase().includes(q) ||
        preset.text.toLowerCase().includes(q) ||
        preset.category.toLowerCase().includes(q) ||
        preset.fontFamily.toLowerCase().includes(q) ||
        Boolean(preset.tags?.some((tag) => tag.toLowerCase().includes(q)))
      );
    });
  }, [category, query]);

  const visiblePresets = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount]
  );

  const remaining = Math.max(0, filtered.length - visiblePresets.length);

  // Lazily load fonts strictly for visible cards so 500+ presets stay fast.
  useEffect(() => {
    const families = Array.from(new Set(visiblePresets.map((preset) => preset.fontFamily)));
    if (families.length > 0) {
      ensureFontsLoaded(families);
    }
  }, [visiblePresets]);

  // Auto-load next batch when scrolling near the sentinel.
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || remaining <= 0 || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => prev + PRESET_BATCH_SIZE);
        }
      },
      { rootMargin: '220px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [remaining]);

  return (
    <div className={`space-y-2.5 ${className}`}>
      <div className="flex items-center gap-2">
        {!compact && (
          <div className="relative min-w-0 flex-1">
            <Search
              size={13}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#777]"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${STUDIO_DEPTH_TEXT_PRESETS.length} styles, fonts, tags...`}
              className="w-full rounded-[9px] border border-[#262626] bg-[#141418] py-1.5 pl-8 pr-3 text-[11.5px] text-white placeholder-[#777] outline-none transition focus:border-[#a855f7]"
            />
          </div>
        )}
        <span className="shrink-0 rounded-full border border-[#262626] bg-[#141418] px-2 py-0.5 text-[10px] font-medium text-[#a1a1aa]">
          {filtered.length} styles
        </span>
      </div>

      <HorizontalPillScroll>
        {DEPTH_TEXT_CATEGORIES.map((cat) => {
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`shrink-0 cursor-pointer rounded-full border px-2.5 py-1 text-[10.5px] font-medium transition ${
                active
                  ? 'border-[#a855f7] bg-[#a855f7]/20 text-white'
                  : 'border-[#262626] bg-[#18181c] text-[#a1a1aa] hover:border-[#3f3f46] hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </HorizontalPillScroll>

      {filtered.length === 0 ? (
        <p className="py-5 text-center text-[11px] text-[#777]">
          No depth text styles match “{query}”.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            {visiblePresets.map((preset) => (
              <DepthPresetCard
                key={preset.id}
                preset={preset}
                onSelect={onSelect}
                prefersReducedMotion={prefersReducedMotion}
              />
            ))}
          </div>

          {remaining > 0 && (
            <div ref={sentinelRef} className="pt-1 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PRESET_BATCH_SIZE)}
                className="w-full cursor-pointer rounded-[9px] border border-[#262626] bg-[#18181c] py-1.5 text-[11px] font-medium text-[#d4d4d8] transition hover:border-[#a855f7]/60 hover:text-white"
              >
                Show more ({remaining} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
