'use client';

import { useEffect, useState } from 'react';
import type { IconScoutAsset } from '@/components/bgremove/IconScoutLibrary';
import IconScoutLibrary from '@/components/bgremove/IconScoutLibrary';
import type { IconStyleOptions } from '@/components/icons/icon-utils';
import type { IconCategory, IconRecord } from '@/data/icons';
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
  { id: 'iconscout', label: 'IconScout' },
];

interface IconsBrowserProps {
  query: string;
  initialSource?: IconsSourceTab;
  onAddStudioIcon: (icon: IconRecord, options: IconStyleOptions, scale: number) => void;
  onAddIconScout: (asset: IconScoutAsset, imageDataUrl: string) => void;
  onFilterChange?: () => void;
}

export default function IconsBrowser({
  query,
  initialSource = 'standard',
  onAddStudioIcon,
  onAddIconScout,
  onFilterChange,
}: IconsBrowserProps) {
  const [source, setSource] = useState<IconsSourceTab>(initialSource);

  useEffect(() => {
    setSource(initialSource);
  }, [initialSource]);

  useEffect(() => {
    onFilterChange?.();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source]);

  const activeMeta = ICON_SOURCES.find((item) => item.id === source) || ICON_SOURCES[0];

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5">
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

      {source === 'iconscout' ? (
        <div className="studio-templates-scroll min-h-0 flex-1 overflow-y-auto">
          <IconScoutLibrary onAdd={onAddIconScout} />
        </div>
      ) : (
        <div className="min-h-0 flex-1">
          <StandardIconsPanel
            query={query}
            visibleCategories={activeMeta.categories}
            hideSearch
            onAdd={onAddStudioIcon}
            onFilterChange={onFilterChange}
          />
        </div>
      )}
    </div>
  );
}
