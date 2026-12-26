'use client';

import { useEffect, useMemo, useState } from 'react';
import type { IconScoutAsset } from '@/components/bgremove/IconScoutLibrary';
import IconScoutLibrary from '@/components/bgremove/IconScoutLibrary';
import type { IconStyleOptions } from '@/components/icons/icon-utils';
import type { IconCategory, IconRecord } from '@/data/icons';
import type { StudioShapeSpec } from '@/lib/studioTypes';
import HorizontalPillScroll from './HorizontalPillScroll';
import StandardIconsPanel from './StandardIconsPanel';

export type IconsSourceTab =
  | 'standard'
  | 'feather'
  | 'ionicons'
  | 'phosphor'
  | 'remix'
  | 'lukasz'
  | 'audio'
  | 'packs'
  | 'iconscout';

const ICON_SOURCES: {
  id: IconsSourceTab;
  label: string;
  categories?: IconCategory[];
}[] = [
  {
    id: 'standard',
    label: 'Standard',
    categories: [
      'standard',
      'emoji',
      'holiday',
      'location',
      'flags',
      'multicolor',
      'programming',
      'logos',
      'brand',
      'social',
      'weather',
      'ai',
      'iconmind',
    ],
  },
  { id: 'feather', label: 'Feather', categories: ['feather'] },
  { id: 'ionicons', label: 'Ionicons', categories: ['ionicons'] },
  {
    id: 'phosphor',
    label: 'Phosphor',
    categories: [
      'phosphor-regular',
      'phosphor-bold',
      'phosphor-duotone',
      'phosphor-fill',
      'phosphor-light',
      'phosphor-thin',
    ],
  },
  { id: 'remix', label: 'Remix', categories: ['remix'] },
  { id: 'lukasz', label: 'Lukasz', categories: ['lukasz'] },
  { id: 'audio', label: 'Audio', categories: ['audio'] },
  { id: 'packs', label: 'Asset Packs' },
  { id: 'iconscout', label: 'IconScout' },
];

const PACK_FILTERS = [
  { id: 'all', label: 'All visual' },
  { id: 'canvix-lucide-icons', label: 'Lucide · 562' },
  { id: 'doory-graphics', label: 'Doory Graphics · 404' },
  { id: 'doory-shapes', label: 'Doory Shapes · 168' },
  { id: 'canvix-stickers', label: 'Stickers · 126' },
  { id: 'canvix-illustrations', label: 'Illustrations · 48' },
] as const;

type PackDataModule = typeof import('@/Real_Assests/packs/drawerData');

interface IconsBrowserProps {
  query: string;
  initialSource?: IconsSourceTab;
  onAddStudioIcon: (icon: IconRecord, options: IconStyleOptions, scale: number) => void;
  onAddIconScout: (asset: IconScoutAsset, imageDataUrl: string) => void;
  onAddVectorShape?: (spec: StudioShapeSpec) => void;
  onFilterChange?: () => void;
}

export default function IconsBrowser({
  query,
  initialSource = 'standard',
  onAddStudioIcon,
  onAddIconScout,
  onAddVectorShape,
  onFilterChange,
}: IconsBrowserProps) {
  const [source, setSource] = useState<IconsSourceTab>(initialSource);
  const [packData, setPackData] = useState<PackDataModule | null>(null);
  const [packFilter, setPackFilter] = useState<string>('all');
  const [packLimit, setPackLimit] = useState(96);

  useEffect(() => {
    setSource(initialSource);
  }, [initialSource]);

  useEffect(() => {
    onFilterChange?.();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source]);

  useEffect(() => {
    if (source !== 'packs' || packData) return;
    let cancelled = false;
    void import('@/Real_Assests/packs/drawerData')
      .then((mod) => {
        if (!cancelled) setPackData(mod);
      })
      .catch(() => {
        if (!cancelled) setPackData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [source, packData]);

  useEffect(() => {
    setPackLimit(96);
  }, [packFilter, query, source]);

  const packItems = useMemo(() => {
    if (!packData || source !== 'packs') return [];
    const needle = query.trim().toLowerCase();
    return packData.PACK_SVG_ITEMS.filter(
      (item) =>
        (packFilter === 'all' || item.pack === packFilter) &&
        (!needle || `${item.label} ${item.category} ${item.pack}`.toLowerCase().includes(needle))
    );
  }, [packData, packFilter, query, source]);

  const activeMeta = ICON_SOURCES.find((item) => item.id === source) || ICON_SOURCES[0];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 px-3.5 pb-2.5 pt-3">
        <HorizontalPillScroll
          ariaLabel="Icon sources"
          arrowVariant="plain"
          stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {ICON_SOURCES.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSource(tab.id)}
              aria-pressed={source === tab.id}
              className={`studio-no-focus-ring inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-3 text-[12px] font-medium tracking-[-0.01em] whitespace-nowrap transition-colors active:scale-[0.98] ${
                source === tab.id
                  ? 'bg-white font-semibold text-[#0a0a0a]'
                  : 'bg-[#1c1c1c] text-[#999999] hover:bg-[#262626] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </HorizontalPillScroll>
      </div>

      {source === 'iconscout' ? (
        <div className="studio-templates-scroll min-h-0 flex-1 overflow-y-auto px-3.5 pb-4">
          <IconScoutLibrary onAdd={onAddIconScout} />
        </div>
      ) : source === 'packs' ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="shrink-0 space-y-2 px-3.5 pb-2">
            <HorizontalPillScroll
              ariaLabel="Asset pack filters"
              arrowVariant="plain"
              stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {PACK_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setPackFilter(f.id)}
                  aria-pressed={packFilter === f.id}
                  className={`studio-no-focus-ring inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-3 text-[11.5px] font-medium tracking-[-0.01em] whitespace-nowrap transition-colors active:scale-[0.98] ${
                    packFilter === f.id
                      ? 'bg-white font-semibold text-[#0a0a0a]'
                      : 'bg-[#1c1c1c] text-[#999999] hover:bg-[#262626] hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </HorizontalPillScroll>
            <div className="flex items-center justify-between text-[10.5px] font-medium text-[#888888]">
              <span>MIT / ISC / CC0 vector packs</span>
              <span className="tabular-nums">{packItems.length}</span>
            </div>
          </div>

          <div className="studio-templates-scroll min-h-0 flex-1 overflow-y-auto px-3.5 pb-4">
            {!packData ? (
              <p className="rounded-[12px] border border-dashed border-[#262626] p-6 text-center text-[11.5px] text-[#777777]">
                Loading asset packs…
              </p>
            ) : packItems.length === 0 ? (
              <p className="rounded-[12px] border border-dashed border-[#262626] p-6 text-center text-[11.5px] text-[#777777]">
                No assets match “{query}”.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2">
                  {packItems.slice(0, packLimit).map((item) => {
                    const thumbSrc = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(item.svgMarkup)}`;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          onAddVectorShape?.({
                            source: 'illustration',
                            shapeId: item.id,
                            label: item.label,
                            category: item.category,
                            viewBox: item.viewBox,
                            svgMarkup: item.svgMarkup,
                            colorMode: item.colorMode,
                          })
                        }
                        title={`Add ${item.label} · ${item.category}`}
                        className="group flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2 text-center transition-[border-color,background-color,transform] duration-150 hover:border-[#0099ff]/60 hover:bg-[#242424] active:scale-[0.97]"
                      >
                        <span className="flex h-11 w-full items-center justify-center overflow-hidden rounded-[8px] bg-[#141414] p-1">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={thumbSrc}
                            alt={item.label}
                            loading="lazy"
                            decoding="async"
                            draggable={false}
                            className="h-full w-full object-contain"
                          />
                        </span>
                        <span className="w-full truncate text-[10px] font-medium text-[#999999] group-hover:text-white">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {packItems.length > packLimit && (
                  <button
                    type="button"
                    onClick={() => setPackLimit((n) => n + 96)}
                    className="mt-2.5 w-full cursor-pointer rounded-[10px] border border-[#262626] bg-[#1c1c1c] py-2 text-[11.5px] font-medium text-[#cccccc] transition hover:border-[#0099ff]/60 hover:text-white"
                  >
                    Show more ({packItems.length - packLimit} left)
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1">
          <StandardIconsPanel
            key={source}
            query={query}
            hideSearch
            visibleCategories={activeMeta.categories}
            onAdd={onAddStudioIcon}
            onFilterChange={onFilterChange}
          />
        </div>
      )}
    </div>
  );
}
