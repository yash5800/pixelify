'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ELEMENT_PRESETS, type ElementPreset } from '@/components/bgremove/DesignAssets';
import type { PixabotsInsertPayload } from '@/lib/pixabotsAssets';
import type { StudioModel3DSpec, StudioShapeSpec } from '@/lib/studioTypes';
import HorizontalPillScroll from './HorizontalPillScroll';
import HfAssetGallery from './HfAssetGallery';
import IllustrationsBrowser, { type RasterIllustrationPayload } from './IllustrationsBrowser';
import PixabotsGallery from './PixabotsGallery';

export type GraphicsTab = '3dicons' | 'kitbitz' | 'illustrations' | 'gifs' | 'mockups';

interface GraphicsBrowserProps {
  query: string;
  initialTab?: GraphicsTab;
  renderPresetTile: (preset: ElementPreset) => ReactNode;
  onAddPixabotsAsset: (asset: PixabotsInsertPayload) => void;
  onAddVectorIllustration: (spec: StudioShapeSpec) => void;
  onAddRasterIllustration: (payload: RasterIllustrationPayload) => void;
  onAddModel3D?: (spec: StudioModel3DSpec) => void;
  onFilterChange?: () => void;
}

const TABS: { id: GraphicsTab; label: string }[] = [
  { id: 'illustrations', label: 'Illustrations' },
  { id: '3dicons', label: '3D Icons' },
  { id: 'kitbitz', label: 'Kitbitz' },
  { id: 'gifs', label: 'Moving GIFs' },
  { id: 'mockups', label: 'Mockups' },
];

const PILL_CLASS =
  'studio-no-focus-ring inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-3 text-[12px] font-medium tracking-[-0.01em] whitespace-nowrap transition-colors active:scale-[0.98]';

export default function GraphicsBrowser({
  query,
  initialTab = 'illustrations',
  renderPresetTile,
  onAddPixabotsAsset,
  onAddVectorIllustration,
  onAddRasterIllustration,
  onAddModel3D,
  onFilterChange,
}: GraphicsBrowserProps) {
  const [tab, setTab] = useState<GraphicsTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    onFilterChange?.();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const mockupPresets = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return ELEMENT_PRESETS.filter((preset) => preset.section === 'mockups').filter((preset) =>
      needle
        ? preset.name.toLowerCase().includes(needle) ||
          (preset.group || '').toLowerCase().includes(needle)
        : true
    );
  }, [query]);

  return (
    <div className="space-y-3">
      <HorizontalPillScroll
        ariaLabel="Graphics categories"
        arrowVariant="plain"
        stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            aria-pressed={tab === item.id}
            className={`${PILL_CLASS} ${
              tab === item.id
                ? 'bg-white font-semibold text-[#0a0a0a]'
                : 'bg-[#1c1c1c] text-[#999999] hover:bg-[#262626] hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </HorizontalPillScroll>

      {tab === 'gifs' ? (
        <PixabotsGallery mode="gif" query={query} onSelect={onAddPixabotsAsset} />
      ) : tab === '3dicons' ? (
        <HfAssetGallery
          collection="3dicons-models"
          query={query}
          tileBgClass="bg-[#0e0e0e]"
          onAddVectorShape={onAddVectorIllustration}
          onAddModel3D={onAddModel3D}
          onAddRasterAsset={(payload) =>
            onAddPixabotsAsset({
              id: payload.id,
              kind: 'png',
              url: payload.url,
              label: payload.label,
              width: payload.width,
              height: payload.height,
            })
          }
          onFilterChange={onFilterChange}
        />
      ) : tab === 'kitbitz' ? (
        <HfAssetGallery
          collection="kitbitz-svg"
          query={query}
          tileBgClass="bg-[#f4f4f6]"
          onAddVectorShape={onAddVectorIllustration}
          onAddRasterAsset={(payload) =>
            onAddPixabotsAsset({
              id: payload.id,
              kind: 'png',
              url: payload.url,
              label: payload.label,
              width: payload.width,
              height: payload.height,
            })
          }
          onFilterChange={onFilterChange}
        />
      ) : tab === 'illustrations' ? (
        <IllustrationsBrowser
          query={query}
          onAddVectorIllustration={onAddVectorIllustration}
          onAddRasterIllustration={onAddRasterIllustration}
          onFilterChange={onFilterChange}
        />
      ) : mockupPresets.length === 0 ? (
        <p className="rounded-[12px] border border-dashed border-[#262626] p-6 text-center text-[11.5px] text-[#777777]">
          No mockups match “{query}”.
        </p>
      ) : (
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-2">
            {mockupPresets.map((preset) => renderPresetTile(preset))}
          </div>
          <p className="text-[10.5px] leading-relaxed text-[#777777]">
            Editable vector device frames — click any mockup to place, resize, or customize on canvas.
          </p>
        </div>
      )}
    </div>
  );
}
