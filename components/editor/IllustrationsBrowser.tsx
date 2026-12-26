'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Image, ImagePlus, Layers } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { getAssetUrlPair } from '@/lib/studioAssetsCdn';
import {
  fetchIllustrationAsShapeSpec,
  loadIllustrationsManifest,
  type IllustrationItem,
  type IllustrationPackId,
  type IllustrationsManifest,
} from '@/lib/studioIllustrations';
import type { StudioShapeSpec } from '@/lib/studioTypes';
import { AssetErrorNotice, AssetGridSkeleton } from './AssetGridSkeleton';
import CustomCharacterBuilder from './CustomCharacterBuilder';
import HfAssetGallery from './HfAssetGallery';
import HorizontalPillScroll from './HorizontalPillScroll';

export interface RasterIllustrationPayload {
  item: IllustrationItem;
  url: string;
}

interface IllustrationsBrowserProps {
  query: string;
  onAddVectorIllustration: (spec: StudioShapeSpec) => void;
  onAddRasterIllustration: (payload: RasterIllustrationPayload) => void;
  onFilterChange?: () => void;
}

const PAGE_SIZE = 30;
const SECTION_PREVIEW_COUNT = 6;

const CATEGORY_ORDER: Partial<Record<IllustrationPackId, string[]>> = {
  humaans: ['Standing', 'Sitting', 'Head', 'Body', 'Bottom', 'Objects', 'Scene'],
  openpeeps: [
    'Standing',
    'Sitting',
    'Bust',
    'Head',
    'Face',
    'Facial hair',
    'Body',
    'Pose',
    'Accessories',
    'Covid 19',
    'A person',
  ],
  iradesign: [
    'Scenes',
    'Characters',
    'Objects',
    'Backgrounds',
    'Outline Characters',
    'Outline Objects',
  ],
};

const PILL_CLASS =
  'studio-no-focus-ring inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-3 text-[12px] font-medium tracking-[-0.01em] whitespace-nowrap transition-colors active:scale-[0.98]';

export default function IllustrationsBrowser({
  query,
  onAddVectorIllustration,
  onAddRasterIllustration,
  onFilterChange,
}: IllustrationsBrowserProps) {
  const [manifest, setManifest] = useState<IllustrationsManifest | null>(null);
  const [packFilter, setPackFilter] = useState<'all' | IllustrationPackId | 'hf-open-doodles' | 'hf-gophers'>('all');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [builderLibrary, setBuilderLibrary] = useState<'humaans' | 'openpeeps' | null>(null);
  const { isOnline, justReconnected } = useOnlineStatus();
  const [insertingId, setInsertingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<boolean>(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoadError(false);
    void loadIllustrationsManifest()
      .then((data) => {
        if (!cancelled) {
          setManifest(data);
          setLoadError(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  useEffect(() => {
    if (justReconnected && loadError) {
      setReloadTick((t) => t + 1);
    }
  }, [justReconnected, loadError]);

  useEffect(() => {
    setLimit(PAGE_SIZE);
    onFilterChange?.();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, packFilter, categoryFilter, builderLibrary]);

  const categoriesForPack = useMemo(() => {
    if (!manifest || packFilter === 'all' || packFilter === 'hf-open-doodles' || packFilter === 'hf-gophers') return [];
    const set = new Set<string>();
    for (const item of manifest.items) {
      if (item.pack === packFilter && item.category) set.add(item.category);
    }
    const order = CATEGORY_ORDER[packFilter] || [];
    const list = Array.from(set).sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
    return list.length > 1 ? ['All', ...list] : [];
  }, [manifest, packFilter]);

  const filtered = useMemo(() => {
    if (!manifest) return [];
    const needle = query.trim().toLowerCase();
    return manifest.items.filter((item) => {
      if (packFilter !== 'all' && item.pack !== packFilter) return false;
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (!needle) return true;
      return (
        item.label.toLowerCase().includes(needle) ||
        item.category.toLowerCase().includes(needle) ||
        item.pack.toLowerCase().includes(needle)
      );
    });
  }, [manifest, packFilter, categoryFilter, query]);

  const showGroupedSections =
    !query.trim() &&
    categoryFilter === 'All' &&
    (packFilter === 'humaans' || packFilter === 'openpeeps' || packFilter === 'iradesign') &&
    categoriesForPack.length > 2;

  const groupedSections = useMemo(() => {
    if (!showGroupedSections) return [];
    const cats = categoriesForPack.filter((c) => c !== 'All');
    return cats
      .map((cat) => ({
        category: cat,
        items: filtered.filter((item) => item.category === cat),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [showGroupedSections, categoriesForPack, filtered]);

  const visibleItems = useMemo(() => filtered.slice(0, limit), [filtered, limit]);

  const handleSelect = async (item: IllustrationItem) => {
    if (insertingId) return;
    if (item.format === 'svg') {
      setInsertingId(item.id);
      try {
        const spec = await fetchIllustrationAsShapeSpec(item);
        onAddVectorIllustration(spec);
      } catch {
        const { primary } = getAssetUrlPair(item.path);
        onAddRasterIllustration({ item, url: primary });
      } finally {
        setInsertingId(null);
      }
      return;
    }

    const { primary, fallback } = getAssetUrlPair(item.path);
    const reachable = await fetch(primary, { method: 'HEAD' })
      .then((r) => r.ok)
      .catch(() => false);
    onAddRasterIllustration({ item, url: reachable ? primary : fallback });
  };

  const renderTile = (item: IllustrationItem) => {
    const { primary, fallback } = getAssetUrlPair(item.path);
    const isBusy = insertingId === item.id;
    return (
      <button
        key={item.id}
        type="button"
        disabled={Boolean(insertingId)}
        onClick={() => void handleSelect(item)}
        title={`Add ${item.label} (${item.format.toUpperCase()})`}
        className="group relative flex cursor-pointer flex-col items-center gap-1.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2 text-center transition-[border-color,background-color,transform] duration-150 hover:border-[#0099ff]/60 hover:bg-[#242424] active:scale-[0.98] disabled:opacity-60"
      >
        <span className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-[8px] bg-[#f4f4f6] p-2">
          <img
            src={primary}
            alt={item.label}
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={(event) => {
              const img = event.currentTarget;
              if (img.dataset.fallbackTried === '1') return;
              img.dataset.fallbackTried = '1';
              if (img.src !== fallback) img.src = fallback;
            }}
            className="h-full w-full object-contain transition-transform duration-150 group-hover:scale-105"
          />
          <span className="absolute right-1.5 top-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[8.5px] font-semibold uppercase tracking-wide text-white">
            {isBusy ? '…' : item.format}
          </span>
        </span>
        <span className="w-full truncate text-[10.5px] font-medium text-[#b5b5b5] group-hover:text-white">
          {item.label}
        </span>
      </button>
    );
  };

  if (loadError) {
    return (
      <AssetErrorNotice
        isOnline={isOnline}
        assetLabel="illustrations"
        onRetry={() => setReloadTick((t) => t + 1)}
      />
    );
  }

  if (!manifest) {
    return <AssetGridSkeleton count={8} columns={2} />;
  }

  if (builderLibrary) {
    return (
      <CustomCharacterBuilder
        library={builderLibrary}
        items={manifest.items}
        onAddCharacter={(spec) => onAddVectorIllustration(spec)}
        onAddSinglePart={(part) => void handleSelect(part)}
        onBack={() => setBuilderLibrary(null)}
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <HorizontalPillScroll
          ariaLabel="Illustration packs"
          arrowVariant="plain"
          stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <button
            type="button"
            onClick={() => {
              setPackFilter('all');
              setCategoryFilter('All');
              setBuilderLibrary(null);
            }}
            className={`${PILL_CLASS} ${
              packFilter === 'all'
                ? 'bg-white font-semibold text-[#0a0a0a]'
                : 'bg-[#1c1c1c] text-[#999999] hover:bg-[#262626] hover:text-white'
            }`}
          >
            All ({manifest.total})
          </button>
          {manifest.packs.map((pack) => (
            <button
              key={pack.id}
              type="button"
              onClick={() => {
                setPackFilter(pack.id);
                setCategoryFilter('All');
                setBuilderLibrary(null);
              }}
              className={`${PILL_CLASS} ${
                packFilter === pack.id
                  ? 'bg-white font-semibold text-[#0a0a0a]'
                  : 'bg-[#1c1c1c] text-[#999999] hover:bg-[#262626] hover:text-white'
              }`}
            >
              {pack.label} ({pack.count})
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setPackFilter('hf-open-doodles');
              setCategoryFilter('All');
              setBuilderLibrary(null);
            }}
            className={`${PILL_CLASS} ${
              packFilter === 'hf-open-doodles'
                ? 'bg-white font-semibold text-[#0a0a0a]'
                : 'bg-[#1c1c1c] text-[#999999] hover:bg-[#262626] hover:text-white'
            }`}
          >
            Open Doodles (33)
          </button>
          <button
            type="button"
            onClick={() => {
              setPackFilter('hf-gophers');
              setCategoryFilter('All');
              setBuilderLibrary(null);
            }}
            className={`${PILL_CLASS} ${
              packFilter === 'hf-gophers'
                ? 'bg-white font-semibold text-[#0a0a0a]'
                : 'bg-[#1c1c1c] text-[#999999] hover:bg-[#262626] hover:text-white'
            }`}
          >
            Gophers (153)
          </button>
        </HorizontalPillScroll>

        {(packFilter === 'humaans' || packFilter === 'openpeeps') && (
          <button
            type="button"
            onClick={() => setBuilderLibrary(packFilter)}
            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[11px] border border-[#0099ff]/40 bg-[#0099ff]/10 px-3 py-2 text-left transition hover:bg-[#0099ff]/15 active:scale-[0.99]"
          >
            <span className="flex min-w-0 items-center gap-2">
              <ImagePlus size={14} className="shrink-0 text-[#0099ff]" />
              <span className="min-w-0">
                <span className="block truncate text-[11.5px] font-semibold text-white">
                  Create your own {packFilter === 'humaans' ? 'Humaaan' : 'Open Peep'}
                </span>
                <span className="block truncate text-[10px] text-[#88c8ff]">
                  {packFilter === 'humaans'
                    ? 'Mix Head, Body, Bottom, Objects & Scene parts'
                    : 'Mix Head, Face, Body/Pose, Facial hair & Accessories'}
                </span>
              </span>
            </span>
            <ChevronRight size={14} className="shrink-0 text-[#0099ff]" />
          </button>
        )}

        {categoriesForPack.length > 0 && (
          <HorizontalPillScroll
            ariaLabel="Illustration categories"
            arrowVariant="plain"
            stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {categoriesForPack.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`${PILL_CLASS} ${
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
      </div>

      {packFilter === 'hf-open-doodles' || packFilter === 'hf-gophers' ? (
        <HfAssetGallery
          collection={packFilter === 'hf-open-doodles' ? 'open-doodles' : 'free-gophers-svg'}
          query={query}
          columns={2}
          tileBgClass="bg-[#f4f4f6]"
          onAddVectorShape={onAddVectorIllustration}
          onAddRasterAsset={(payload) =>
            onAddRasterIllustration({
              item: {
                id: payload.id,
                pack: 'openpeeps',
                category: packFilter === 'hf-open-doodles' ? 'Open Doodles' : 'Gophers',
                label: payload.label,
                path: payload.url,
                format: payload.format,
                width: payload.width,
                height: payload.height,
              },
              url: payload.url,
            })
          }
          onFilterChange={onFilterChange}
        />
      ) : (
        <>
          <div className="flex items-center justify-between text-[11px] text-[#888888]">
            <span>
              {packFilter === 'all'
                ? 'All illustration libraries'
                : `${manifest.packs.find((p) => p.id === packFilter)?.label}${
                    categoryFilter !== 'All' ? ` · ${categoryFilter}` : ''
                  }`}
            </span>
            <span>{filtered.length.toLocaleString()}</span>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-[#262626] p-6 text-center text-[11.5px] text-[#777777]">
              <Image size={16} className="mx-auto mb-2 text-[#555555]" />
              No illustrations match “{query}”.
            </div>
          ) : showGroupedSections ? (
            <div className="space-y-4">
              {groupedSections.map(({ category, items }) => (
                <div key={category} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[11.5px] font-semibold text-white">
                      {category}
                      <span className="ml-1.5 font-normal text-[#777777]">{items.length}</span>
                    </h4>
                    {items.length > SECTION_PREVIEW_COUNT && (
                      <button
                        type="button"
                        onClick={() => setCategoryFilter(category)}
                        className="cursor-pointer text-[11px] font-medium text-[#0099ff] hover:underline"
                      >
                        See all
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {items.slice(0, SECTION_PREVIEW_COUNT).map(renderTile)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                {visibleItems.map(renderTile)}
              </div>

              {visibleItems.length < filtered.length && (
                <button
                  type="button"
                  onClick={() => setLimit((c) => c + PAGE_SIZE)}
                  className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-[#262626] bg-[#141414] py-2 text-[11px] font-medium text-[#cccccc] transition hover:border-[#0099ff]/60 hover:text-white"
                >
                  <Layers size={12} /> Show more ({filtered.length - visibleItems.length} remaining)
                </button>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
