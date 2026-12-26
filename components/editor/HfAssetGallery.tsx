'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  fetchHfSvgAsShapeSpec,
  loadHfCollection,
  resolveHfCdnOnlyUrl,
  type HfAssetItem,
  type HfCollectionData,
  type HfCollectionId,
  type HfRasterPayload,
} from '@/lib/hfAssets';
import { resolveMigratedAssetUrl } from '@/lib/studioAssetsCdn';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import type { StudioModel3DSpec, StudioShapeSpec } from '@/lib/studioTypes';
import { AssetErrorNotice, AssetGridSkeleton, AssetTileImage } from './AssetGridSkeleton';
import HorizontalPillScroll from './HorizontalPillScroll';

interface HfAssetGalleryProps {
  collection: HfCollectionId;
  query: string;
  columns?: 2 | 3;
  tileBgClass?: string;
  onAddVectorShape: (spec: StudioShapeSpec) => void;
  onAddRasterAsset: (payload: HfRasterPayload) => void;
  onAddModel3D?: (spec: StudioModel3DSpec) => void;
  onFilterChange?: () => void;
}

const PAGE_SIZE = 36;
const PILL_CLASS =
  'studio-no-focus-ring inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-3 text-[12px] font-medium tracking-[-0.01em] whitespace-nowrap transition-colors active:scale-[0.98]';

export default function HfAssetGallery({
  collection,
  query,
  columns = 3,
  tileBgClass = 'bg-[#141414]',
  onAddVectorShape,
  onAddRasterAsset,
  onAddModel3D,
  onFilterChange,
}: HfAssetGalleryProps) {
  const { isOnline, justReconnected } = useOnlineStatus();
  const [data, setData] = useState<HfCollectionData | null>(null);
  const [primaryFilter, setPrimaryFilter] = useState('all');
  const [secondaryFilter, setSecondaryFilter] = useState('all');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [insertingId, setInsertingId] = useState<string | null>(null);
  const [error, setError] = useState<boolean>(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(false);
    setLimit(PAGE_SIZE);
    void loadHfCollection(collection)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setPrimaryFilter(res.defaultPrimaryFilter || 'all');
        setSecondaryFilter(res.defaultSecondaryFilter || 'all');
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [collection, reloadTick]);

  // Auto-retry once connectivity returns after an error.
  useEffect(() => {
    if (justReconnected && error) {
      setReloadTick((t) => t + 1);
    }
  }, [justReconnected, error]);

  useEffect(() => {
    setLimit(PAGE_SIZE);
    onFilterChange?.();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, primaryFilter, secondaryFilter]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const needle = query.trim().toLowerCase();
    return data.items.filter((item) => {
      if (primaryFilter !== 'all' && item.category !== primaryFilter) return false;
      if (secondaryFilter !== 'all' && item.secondaryFilter !== secondaryFilter) return false;
      if (needle && !item.searchText.includes(needle)) return false;
      return true;
    });
  }, [data, primaryFilter, secondaryFilter, query]);

  const visible = useMemo(() => filtered.slice(0, limit), [filtered, limit]);

  const handleSelect = async (item: HfAssetItem) => {
    if (insertingId) return;
    if (item.format === 'fbx' && item.modelUrl && onAddModel3D) {
      const rawVars = item.availableVariants || {};
      const vars: Record<string, string> = {};
      for (const [k, v] of Object.entries(rawVars)) {
        vars[k] = v.startsWith('/api/local-assets/') ? resolveMigratedAssetUrl(v) : v;
      }
      const defaultAngle = vars['color:front'] ? 'front' : vars['color:dynamic'] ? 'dynamic' : 'front';
      onAddModel3D({
        iconId: item.iconId || item.id,
        slug: item.slug || item.id,
        label: item.label,
        renderMode: 'png',
        style: 'color',
        angle: defaultAngle,
        availableVariants: vars,
        modelUrl: item.modelUrl.startsWith('/api/local-assets/')
          ? resolveMigratedAssetUrl(item.modelUrl)
          : item.modelUrl,
        previewUrl: resolveHfCdnOnlyUrl(item.path),
        yawDeg: 0,
        pitchDeg: 0,
        rollDeg: 0,
        zoom: 1,
        material: 'original',
      });
      return;
    }
    const cdnUrl = resolveHfCdnOnlyUrl(item.path);
    if (item.format === 'svg') {
      setInsertingId(item.id);
      try {
        const spec = await fetchHfSvgAsShapeSpec(item);
        onAddVectorShape(spec);
      } catch {
        onAddRasterAsset({
          id: item.id,
          label: item.label,
          format: 'svg',
          url: cdnUrl,
          width: item.width,
          height: item.height,
        });
      } finally {
        setInsertingId(null);
      }
      return;
    }

    onAddRasterAsset({
      id: item.id,
      label: item.label,
      format: 'png',
      url: cdnUrl,
      width: item.width,
      height: item.height,
    });
  };

  if (error) {
    return (
      <AssetErrorNotice
        isOnline={isOnline}
        assetLabel="this asset pack"
        onRetry={() => setReloadTick((t) => t + 1)}
      />
    );
  }

  if (!data) {
    return <AssetGridSkeleton count={columns === 2 ? 8 : 12} columns={columns} />;
  }

  return (
    <div className="space-y-2.5">
      {data.primaryFilters.length > 1 && (
        <HorizontalPillScroll
          ariaLabel={data.primaryFilterLabel || 'Categories'}
          arrowVariant="plain"
          stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {data.primaryFilters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setPrimaryFilter(f.id)}
              aria-pressed={primaryFilter === f.id}
              className={`${PILL_CLASS} ${
                primaryFilter === f.id
                  ? 'bg-white font-semibold text-[#0a0a0a]'
                  : 'bg-[#1c1c1c] text-[#999999] hover:bg-[#262626] hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </HorizontalPillScroll>
      )}

      {data.secondaryFilters && data.secondaryFilters.length > 1 && (
        <HorizontalPillScroll
          ariaLabel={data.secondaryFilterLabel || 'Variants'}
          arrowVariant="plain"
          stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {data.secondaryFilters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setSecondaryFilter(f.id)}
              aria-pressed={secondaryFilter === f.id}
              className={`${PILL_CLASS} ${
                secondaryFilter === f.id
                  ? 'bg-[#0099ff]/20 font-semibold text-[#66c2ff] ring-1 ring-[#0099ff]/50'
                  : 'bg-[#161616] text-[#888888] hover:bg-[#222222] hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </HorizontalPillScroll>
      )}

      <div className="flex items-center justify-between text-[11px] font-medium text-[#888888]">
        <span>{data.title}</span>
        <span>{filtered.length.toLocaleString()}</span>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-[12px] border border-dashed border-[#262626] p-6 text-center text-[11.5px] text-[#777777]">
          No assets match “{query}”.
        </p>
      ) : (
        <>
          <div className={`grid gap-2 ${columns === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
            {visible.map((item) => {
              const isBusy = insertingId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={Boolean(insertingId)}
                  onClick={() => void handleSelect(item)}
                  title={`Add ${item.label} (${item.format.toUpperCase()})`}
                  className="group relative flex cursor-pointer flex-col items-center gap-1 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2 text-center transition-[border-color,background-color,transform] duration-150 hover:border-[#0099ff]/60 hover:bg-[#242424] active:scale-[0.97] disabled:opacity-60"
                >
                  <span
                    className={`relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-[8px] p-1.5 ${tileBgClass}`}
                  >
                    <AssetTileImage
                      src={item.url}
                      fallbackSrc={resolveHfCdnOnlyUrl(
                        item.format === 'fbx'
                          ? `3dicons.co/color/front/${item.slug}.png`
                          : item.path
                      )}
                      alt={item.label}
                      className="h-full w-full object-contain transition-transform duration-150 group-hover:scale-105"
                    />
                    <span className="absolute right-1 top-1 rounded bg-black/75 px-1 py-0.5 text-[8px] font-semibold uppercase tracking-wide text-white">
                      {isBusy ? '…' : item.format === 'fbx' ? '3D' : item.format}
                    </span>
                  </span>
                  <span className="w-full truncate text-[9.5px] font-medium text-[#999999] group-hover:text-white">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          {visible.length < filtered.length && (
            <button
              type="button"
              onClick={() => setLimit((c) => c + PAGE_SIZE)}
              className="h-9 w-full cursor-pointer rounded-[10px] border border-[#262626] bg-[#141414] text-[11.5px] font-medium text-[#cccccc] transition hover:border-[#3a3a3a] hover:bg-[#1c1c1c] hover:text-white"
            >
              Load more ({(filtered.length - visible.length).toLocaleString()} remaining)
            </button>
          )}
        </>
      )}
    </div>
  );
}
