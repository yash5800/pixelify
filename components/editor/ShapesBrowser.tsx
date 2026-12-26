'use client';

import { useEffect, useMemo, useState } from 'react';
import { Shapes, Shuffle } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import type { ElementPreset } from '@/components/bgremove/DesignAssets';
import { elementArtwork } from '@/components/bgremove/elementArtwork';
import {
  buildStudioShapeDataUri,
  generateRandomBlobShape,
  getCachedShapePack,
  loadShapeManifest,
  loadShapePack,
  SHAPE_SOURCE_FILTERS,
  type ShapePackKey,
  type StudioShapeCatalogItem,
} from '@/lib/studioShapes';
import type { StudioShapeSource, StudioShapeSpec } from '@/lib/studioTypes';
import { AssetErrorNotice, AssetGridSkeleton } from './AssetGridSkeleton';
import HorizontalPillScroll from './HorizontalPillScroll';

interface ShapesBrowserProps {
  query: string;
  basicPresets: ElementPreset[];
  onAddPreset: (preset: ElementPreset) => void;
  onAddVectorShape: (spec: StudioShapeSpec) => void;
  onFilterChange?: () => void;
}

const PAGE_SIZE = 48;

const PILL_CLASS =
  'studio-no-focus-ring inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-3 text-[12px] font-medium tracking-[-0.01em] whitespace-nowrap transition-colors active:scale-[0.98]';

export default function ShapesBrowser({
  query,
  basicPresets,
  onAddPreset,
  onAddVectorShape,
  onFilterChange,
}: ShapesBrowserProps) {
  const [manifest, setManifest] = useState<StudioShapeCatalogItem[] | null>(null);
  const [sourceFilter, setSourceFilter] = useState<'all' | StudioShapeSource>('all');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [shaapeVariant, setShaapeVariant] = useState<'grainy' | 'gradient' | 'normal'>('grainy');
  const [coolNoise, setCoolNoise] = useState(true);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const { isOnline, justReconnected } = useOnlineStatus();
  const [packTick, setPackTick] = useState(0);
  const [loadError, setLoadError] = useState<boolean>(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoadError(false);
    void loadShapeManifest()
      .then((items) => {
        if (!cancelled) {
          setManifest(items);
          setLoadError(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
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
  }, [query, sourceFilter, categoryFilter, shaapeVariant]);

  const activeSourceMeta = useMemo(
    () => SHAPE_SOURCE_FILTERS.find((s) => s.id === sourceFilter) || SHAPE_SOURCE_FILTERS[0],
    [sourceFilter]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    if (sourceFilter === 'basic') {
      basicPresets.forEach((p) => set.add(p.group || 'General'));
    } else if (manifest) {
      if (sourceFilter === 'all') {
        set.add('Primitives');
      }
      manifest.forEach((item) => {
        if (sourceFilter === 'all' || item.source === sourceFilter) {
          set.add(item.category);
        }
      });
    }
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [basicPresets, manifest, sourceFilter]);

  const filteredBasic = useMemo(() => {
    if (sourceFilter !== 'all' && sourceFilter !== 'basic') return [];
    if (sourceFilter === 'all' && categoryFilter !== 'All' && categoryFilter !== 'Primitives') {
      return [];
    }
    const needle = query.trim().toLowerCase();
    return basicPresets.filter((p) => {
      if (sourceFilter === 'basic' && categoryFilter !== 'All' && (p.group || 'General') !== categoryFilter) {
        return false;
      }
      if (!needle) return true;
      return `${p.name} ${p.group || ''}`.toLowerCase().includes(needle);
    });
  }, [basicPresets, categoryFilter, query, sourceFilter]);

  const filteredCatalog = useMemo(() => {
    if (!manifest || sourceFilter === 'basic') return [];
    const needle = query.trim().toLowerCase();
    return manifest.filter((item) => {
      if (sourceFilter !== 'all' && item.source !== sourceFilter) return false;
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (!needle) return true;
      return `${item.label} ${item.category} ${item.source}`.toLowerCase().includes(needle);
    });
  }, [categoryFilter, manifest, query, sourceFilter]);

  const visibleCatalog = useMemo(() => filteredCatalog.slice(0, limit), [filteredCatalog, limit]);

  // Lazily load whichever shape packs are needed for the visible tiles
  useEffect(() => {
    const keys = new Set<ShapePackKey>();
    for (const item of visibleCatalog) {
      if (item.source === 'shaape') {
        keys.add(`shaape-${shaapeVariant}` as ShapePackKey);
      } else {
        keys.add(item.packKey);
      }
    }
    const missing = Array.from(keys).filter((k) => !getCachedShapePack(k));
    if (missing.length === 0) return;

    let cancelled = false;
    void Promise.all(missing.map((k) => loadShapePack(k)))
      .then(() => {
        if (!cancelled) setPackTick((t) => t + 1);
      })
      .catch(() => {
        /* pack errors fall back cleanly on individual tiles */
      });
    return () => {
      cancelled = true;
    };
  }, [shaapeVariant, visibleCatalog]);

  const resolvePackKey = (item: StudioShapeCatalogItem): ShapePackKey =>
    item.source === 'shaape' ? (`shaape-${shaapeVariant}` as ShapePackKey) : item.packKey;

  const handleSelectCatalogShape = async (item: StudioShapeCatalogItem) => {
    const packKey = resolvePackKey(item);
    const pack = getCachedShapePack(packKey) || (await loadShapePack(packKey));
    const svgMarkup = pack[item.id];
    if (!svgMarkup) return;

    const isMonochrome =
      Boolean(item.monochrome) ||
      (item.source === 'shaape' && shaapeVariant === 'normal') ||
      svgMarkup.includes('currentColor');

    onAddVectorShape({
      source: item.source,
      shapeId: item.id,
      label: item.label,
      category: item.category,
      viewBox: item.viewBox,
      svgMarkup,
      colorMode: item.monochrome ? 'solid' : 'original',
      noise: item.source === 'coolshapes' ? coolNoise : undefined,
      coolshapeType: item.coolshapeType,
      coolshapeIndex: item.coolshapeIndex,
      shaapeVariant: item.source === 'shaape' ? shaapeVariant : undefined,
      shaapeBaseName: item.shaapeBaseName,
      ...(isMonochrome ? {} : {}),
    });
  };

  const handleAddRandomBlob = () => {
    const blob = generateRandomBlobShape();
    onAddVectorShape({
      source: 'blobs',
      shapeId: blob.id,
      label: blob.label,
      category: 'Organic',
      viewBox: blob.viewBox,
      svgMarkup: blob.svgMarkup,
      colorMode: 'original',
    });
  };

  return (
    <div className="space-y-3">
      {/* Source filter pills matching Templates pill strip */}
      <HorizontalPillScroll
        ariaLabel="Shape sources"
        arrowVariant="plain"
        stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {SHAPE_SOURCE_FILTERS.map((src) => {
          const active = sourceFilter === src.id;
          return (
            <button
              key={src.id}
              type="button"
              onClick={() => {
                setSourceFilter(src.id);
                setCategoryFilter('All');
              }}
              aria-pressed={active}
              className={`${PILL_CLASS} ${
                active
                  ? 'bg-white font-semibold text-[#0a0a0a]'
                  : 'bg-[#1c1c1c] text-[#999999] hover:bg-[#262626] hover:text-white'
              }`}
            >
              {src.label}
            </button>
          );
        })}
      </HorizontalPillScroll>

      {/* Source description banner (only for specific sources, global attribution note added separately) */}
      {sourceFilter !== 'all' && sourceFilter !== 'basic' && (
        <div className="rounded-[12px] border border-[#262626] bg-[#141414] px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-[11.5px] font-semibold text-white">
                {activeSourceMeta.label}
              </p>
              <p className="mt-0.5 text-[10.5px] leading-snug text-[#999999]">
                {activeSourceMeta.tagline}
              </p>
            </div>
            {sourceFilter === 'coolshapes' && (
              <button
                type="button"
                onClick={() => setCoolNoise((v) => !v)}
                aria-pressed={coolNoise}
                className={`studio-no-focus-ring shrink-0 cursor-pointer rounded-full border px-2.5 py-1 text-[10.5px] font-medium transition-colors ${
                  coolNoise
                    ? 'border-[#0099ff] bg-[#0099ff]/15 text-[#0099ff]'
                    : 'border-[#262626] bg-[#1c1c1c] text-[#999999] hover:text-white'
                }`}
              >
                Grain {coolNoise ? 'On' : 'Off'}
              </button>
            )}
            {sourceFilter === 'blobs' && (
              <button
                type="button"
                onClick={handleAddRandomBlob}
                className="studio-no-focus-ring inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[#0099ff]/50 bg-[#0099ff]/15 px-2.5 py-1 text-[10.5px] font-medium text-[#0099ff] transition-colors hover:bg-[#0099ff]/25"
              >
                <Shuffle size={11} />
                <span>Random</span>
              </button>
            )}
          </div>

          {sourceFilter === 'shaape' && (
            <div className="mt-2 grid grid-cols-3 gap-1 rounded-[9px] border border-[#262626] bg-[#090909] p-0.5">
              {(['grainy', 'gradient', 'normal'] as const).map((variant) => (
                <button
                  key={variant}
                  type="button"
                  onClick={() => setShaapeVariant(variant)}
                  className={`studio-no-focus-ring cursor-pointer rounded-[7px] py-1 text-[10.5px] font-medium capitalize transition-colors ${
                    shaapeVariant === variant
                      ? 'bg-white font-semibold text-black'
                      : 'text-[#999999] hover:text-white'
                  }`}
                >
                  {variant}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Category pills */}
      {categories.length > 2 && (
        <HorizontalPillScroll
          ariaLabel="Shape categories"
          arrowVariant="plain"
          stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {categories.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                aria-pressed={active}
                className={`${PILL_CLASS} ${
                  active
                    ? 'bg-white font-semibold text-[#0a0a0a]'
                    : 'bg-[#1c1c1c] text-[#999999] hover:bg-[#262626] hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </HorizontalPillScroll>
      )}

      {/* Basic vector primitives */}
      {filteredBasic.length > 0 && (
        <div className="space-y-2">
          {sourceFilter === 'all' && (
            <div className="flex items-center justify-between text-[11px] font-medium text-[#999999]">
              <span>Basic shapes</span>
              <span className="tabular-nums text-[#666666]">{filteredBasic.length}</span>
            </div>
          )}
          <div className="grid grid-cols-3 gap-2">
            {filteredBasic.map((preset) => {
              const art = elementArtwork(preset);
              return (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => onAddPreset(preset)}
                  title={`Add ${preset.name}`}
                  className="group flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2.5 text-center transition-[border-color,background-color,transform] duration-150 hover:border-[#0099ff]/60 hover:bg-[#242424] active:scale-[0.97]"
                >
                  <span className="flex h-9 w-full items-center justify-center">
                    {art ? (
                      <span
                        className="flex h-8 w-full items-center justify-center [&>svg]:h-full [&>svg]:w-auto [&>svg]:max-w-full"
                        dangerouslySetInnerHTML={{
                          __html: `<svg viewBox="0 0 ${art.width} ${art.height}" preserveAspectRatio="xMidYMid meet">${art.svg}</svg>`,
                        }}
                      />
                    ) : preset.path ? (
                      <svg
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        className="h-7 w-7 transition-transform duration-150 group-hover:scale-110"
                        fill={preset.defaultColor}
                      >
                        <path d={preset.path} />
                      </svg>
                    ) : null}
                  </span>
                  <span className="max-w-full truncate text-[10px] font-medium text-[#999999] group-hover:text-white">
                    {preset.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Open-source & local shapes catalog */}
      {sourceFilter !== 'basic' && (
        <div className="space-y-2.5" data-pack-tick={packTick}>
          {loadError ? (
            <AssetErrorNotice
              isOnline={isOnline}
              assetLabel="shape packs"
              onRetry={() => setReloadTick((t) => t + 1)}
            />
          ) : !manifest ? (
            <AssetGridSkeleton count={12} columns={3} />
          ) : visibleCatalog.length === 0 && filteredBasic.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-[#262626] px-4 py-8 text-center text-[11.5px] text-[#777777]">
              <Shapes size={16} className="mx-auto mb-2 text-[#555555]" />
              No shapes match “{query}”.
            </div>
          ) : visibleCatalog.length > 0 ? (
            <>
              <div className="flex items-center justify-between text-[11px] font-medium text-[#999999]">
                <span>{sourceFilter === 'all' ? 'Abstract & designer shapes' : activeSourceMeta.label}</span>
                <span className="tabular-nums text-[#666666]">{filteredCatalog.length.toLocaleString()}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {visibleCatalog.map((item) => {
                  const packKey = resolvePackKey(item);
                  const pack = getCachedShapePack(packKey);
                  const rawSvg = pack?.[item.id];
                  const thumbUri = rawSvg
                    ? buildStudioShapeDataUri(
                        {
                          source: item.source,
                          shapeId: item.id,
                          label: item.label,
                          category: item.category,
                          viewBox: item.viewBox,
                          svgMarkup: rawSvg,
                          colorMode: 'original',
                          noise: item.source === 'coolshapes' ? coolNoise : undefined,
                        },
                        { color: '#e4e4e7' },
                        `thumb-${item.id}`
                      )
                    : null;

                  return (
                    <button
                      key={`${packKey}-${item.id}`}
                      type="button"
                      onClick={() => void handleSelectCatalogShape(item)}
                      title={`${item.label} · ${item.category}`}
                      className="group flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2 text-center transition-[border-color,background-color,transform] duration-150 hover:border-[#0099ff]/60 hover:bg-[#242424] active:scale-[0.97]"
                    >
                      <span className="flex h-11 w-full items-center justify-center overflow-hidden rounded-[8px] bg-[#111115] p-1.5">
                        {thumbUri ? (
                          <img
                            src={thumbUri}
                            alt={item.label}
                            loading="lazy"
                            decoding="async"
                            draggable={false}
                            className="h-full w-full object-contain transition-transform duration-150 group-hover:scale-105"
                          />
                        ) : (
                          <span className="h-6 w-6 animate-pulse rounded bg-[#262626]" />
                        )}
                      </span>
                      <span className="max-w-full truncate text-[10px] font-medium text-[#999999] group-hover:text-white">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {visibleCatalog.length < filteredCatalog.length && (
                <button
                  type="button"
                  onClick={() => setLimit((cur) => cur + PAGE_SIZE)}
                  className="studio-no-focus-ring h-9 w-full cursor-pointer rounded-[10px] border border-[#262626] bg-[#141414] text-[11.5px] font-medium text-[#cccccc] transition hover:border-[#3a3a3a] hover:bg-[#1c1c1c] hover:text-white"
                >
                  Load more ({(filteredCatalog.length - visibleCatalog.length).toLocaleString()} remaining)
                </button>
              )}
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}
