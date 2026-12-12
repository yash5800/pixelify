'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ANIMATED_ICON_SOURCE_FILTERS,
  ANIMATED_ICON_SOURCE_LABELS,
  createDefaultAnimatedIconSpec,
  filterAnimatedIcons,
  loadAnimatedIconCatalog,
  type AnimatedIconCatalogItem,
  type AnimatedIconSourceFilter,
} from '@/lib/animatedIcons';
import type { AnimatedIconSpec } from '@/lib/studioTypes';
import AnimatedIconRenderer from './AnimatedIconRenderer';
import HorizontalPillScroll from './HorizontalPillScroll';

interface AnimatedIconsBrowserProps {
  query: string;
  onSelect: (spec: AnimatedIconSpec) => void;
  onFilterChange?: () => void;
}

const PAGE_SIZE = 72;

export default function AnimatedIconsBrowser({
  query,
  onSelect,
  onFilterChange,
}: AnimatedIconsBrowserProps) {
  const [catalog, setCatalog] = useState<AnimatedIconCatalogItem[] | null>(null);
  const [sourceFilter, setSourceFilter] = useState<AnimatedIconSourceFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [previewAllMotion, setPreviewAllMotion] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void loadAnimatedIconCatalog().then((items) => {
      if (!cancelled) setCatalog(items);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setLimit(PAGE_SIZE);
    onFilterChange?.();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, sourceFilter, categoryFilter]);

  const categories = useMemo(() => {
    if (!catalog) return ['All'];
    const scoped = filterAnimatedIcons(catalog, { source: sourceFilter });
    const set = new Set(scoped.map((item) => item.category));
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [catalog, sourceFilter]);

  const sourceCounts = useMemo(() => {
    if (!catalog) {
      return { all: 0, kineticons: 0, kubai: 0, meteocons: 0, useanimations: 0, animateicons: 0 };
    }
    let kineticons = 0;
    let kubai = 0;
    let meteocons = 0;
    let useanimations = 0;
    let animateicons = 0;
    for (const item of catalog) {
      if (item.source === 'kineticons') kineticons += 1;
      else if (item.source === 'kubai') kubai += 1;
      else if (item.source === 'meteocons') meteocons += 1;
      else if (item.source === 'useanimations') useanimations += 1;
      else animateicons += 1;
    }
    return { all: catalog.length, kineticons, kubai, meteocons, useanimations, animateicons };
  }, [catalog]);

  const matches = useMemo(() => {
    if (!catalog) return [];
    return filterAnimatedIcons(catalog, {
      query,
      source: sourceFilter,
      category: categoryFilter,
    });
  }, [catalog, categoryFilter, query, sourceFilter]);

  const visible = useMemo(() => matches.slice(0, limit), [limit, matches]);

  if (!catalog) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between text-[11px] text-[#888888]">
          <span>Loading MIT animated icon packs…</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 12 }, (_, idx) => (
            <div
              key={idx}
              className="h-18 animate-pulse rounded-[12px] border border-[#262626] bg-[#1c1c1c]"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span
          className="text-[11px] font-semibold text-white"
          title={`Unique MIT icons: Kineticons (${sourceCounts.kineticons.toLocaleString()}) + Kubai (${sourceCounts.kubai.toLocaleString()}) + Meteocons (${sourceCounts.meteocons.toLocaleString()}) + AnimateIcons (${sourceCounts.animateicons.toLocaleString()}) + UseAnimations (${sourceCounts.useanimations.toLocaleString()}) = ${sourceCounts.all.toLocaleString()}`}
        >
          Animated Icons{' '}
          <span className="font-normal text-[#888888]">
            ({matches.length.toLocaleString()} MIT · deduplicated)
          </span>
        </span>
        <button
          type="button"
          onClick={() => setPreviewAllMotion((v) => !v)}
          className={`cursor-pointer rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors ${
            previewAllMotion
              ? 'border-[#0099ff]/60 bg-[#0099ff]/15 text-[#66c2ff]'
              : 'border-[#262626] bg-[#1c1c1c] text-[#999999] hover:text-white'
          }`}
          title="Play all visible icon animations continuously or only when hovering tiles"
        >
          {previewAllMotion ? 'Looping all' : 'Hover preview'}
        </button>
      </div>

      {/* Package Source Filter */}
      <HorizontalPillScroll
        ariaLabel="Animated icon packs"
        arrowVariant="plain"
        stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {ANIMATED_ICON_SOURCE_FILTERS.map((src) => {
          const count = sourceCounts[src.id];
          const active = sourceFilter === src.id;
          return (
            <button
              key={src.id}
              type="button"
              onClick={() => {
                setSourceFilter(src.id);
                setCategoryFilter('All');
              }}
              className={`studio-no-focus-ring inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-3 text-[12px] font-medium tracking-[-0.01em] whitespace-nowrap transition-colors active:scale-[0.98] ${
                active
                  ? 'bg-white font-semibold text-[#0a0a0a]'
                  : 'bg-[#1c1c1c] text-[#999999] hover:bg-[#262626] hover:text-white'
              }`}
            >
              {src.label} ({count.toLocaleString()})
            </button>
          );
        })}
      </HorizontalPillScroll>

      {/* Category Filter */}
      {categories.length > 2 && (
        <HorizontalPillScroll
          ariaLabel="Animated icon categories"
          arrowVariant="plain"
          stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`studio-no-focus-ring inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-3 text-[12px] font-medium tracking-[-0.01em] whitespace-nowrap transition-colors active:scale-[0.98] ${
                categoryFilter === cat
                  ? 'bg-white font-semibold text-[#0a0a0a]'
                  : 'bg-[#1c1c1c] text-[#999999] hover:bg-[#262626] hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </HorizontalPillScroll>
      )}

      {visible.length === 0 ? (
        <p className="rounded-[12px] border border-dashed border-[#262626] p-6 text-center text-[11.5px] text-[#777777]">
          No animated icons match “{query}”.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            {visible.map((item) => {
              const spec = createDefaultAnimatedIconSpec(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(spec)}
                  title={`${item.label} · ${ANIMATED_ICON_SOURCE_LABELS[item.source]} (MIT)`}
                  className="group ki-trigger flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2.5 text-center transition-[border-color,background-color,transform] duration-150 hover:border-[#0099ff]/60 hover:bg-[#242424] active:scale-[0.97]"
                >
                  <span className="flex h-8 w-8 items-center justify-center text-[#e5e7eb] group-hover:text-white">
                    <AnimatedIconRenderer
                      spec={spec}
                      color="currentColor"
                      sizePx={26}
                      overrideTrigger={previewAllMotion ? 'loop' : 'hover'}
                    />
                  </span>
                  <span className="max-w-full truncate text-[9.5px] font-medium text-[#999999] group-hover:text-white">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          {visible.length < matches.length && (
            <button
              type="button"
              onClick={() => setLimit((c) => c + PAGE_SIZE)}
              className="h-9 w-full cursor-pointer rounded-[10px] border border-[#262626] bg-[#141414] text-[11.5px] font-medium text-[#cccccc] transition hover:border-[#3a3a3a] hover:bg-[#1c1c1c] hover:text-white"
            >
              Load more ({(matches.length - visible.length).toLocaleString()} remaining)
            </button>
          )}
        </>
      )}
    </div>
  );
}
