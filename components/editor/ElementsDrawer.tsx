'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  AudioLines,
  BadgePercent,
  BarChart3,
  Box,
  ChevronRight,
  ClipboardList,
  Frame,
  Grid3x3,
  Image as ImageIcon,
  LayoutGrid,
  Package,
  Pause,
  PenLine,
  Play,
  Search,
  Shapes,
  Smile,
  Sparkles,
  Sticker,
  Table2,
  Type,
  X,
} from 'lucide-react';
import { ELEMENT_PRESETS, type ElementPreset } from '@/components/bgremove/DesignAssets';
import { DEPTH_TEXT_PRESETS, type DepthTextPreset } from '@/components/bgremove/ElementShelves';
import { elementArtwork } from '@/components/bgremove/elementArtwork';
import { ANIMATION_CLASS } from '@/components/bgremove/elementSpecs';
import SignaturePad, { type SignatureResult } from '@/components/bgremove/SignaturePad';
import type { IconScoutAsset } from '@/components/bgremove/IconScoutLibrary';
import type { AnimatedIconSpec, StudioShapeSpec } from '@/lib/studioTypes';
import type { PixabotsInsertPayload } from '@/lib/pixabotsAssets';
import type { IconRecord } from '@/data/icons';
import type { IconStyleOptions } from '@/components/icons/icon-utils';
import AnimatedIconsBrowser from './AnimatedIconsBrowser';
import GraphicsBrowser from './GraphicsBrowser';
import HorizontalPillScroll from './HorizontalPillScroll';
import IconsBrowser, { type IconsSourceTab } from './IconsBrowser';
import type { RasterIllustrationPayload } from './IllustrationsBrowser';
import PixabotsGallery from './PixabotsGallery';
import ShapesBrowser from './ShapesBrowser';

export type ElementCategoryId =
  | 'shapes'
  | 'graphics'
  | 'animation'
  | 'photos'
  | 'icons'
  | 'stickers'
  | 'audio'
  | 'packs'
  | 'charts'
  | 'forms'
  | 'sheets'
  | 'tables'
  | 'frames'
  | 'grids'
  | 'mockups'
  | 'depth'
  | 'badges'
  | 'signature';

interface CategoryTile {
  id: ElementCategoryId;
  label: string;
  gradient: string;
  Icon: typeof Shapes;
}

const BROWSE_CATEGORIES: CategoryTile[] = [
  { id: 'shapes', label: 'Shapes', gradient: 'from-[#0ea5e9] to-[#2563eb]', Icon: Shapes },
  { id: 'graphics', label: 'Graphics', gradient: 'from-[#f97316] to-[#ef4444]', Icon: Sparkles },
  { id: 'animation', label: 'Animations', gradient: 'from-[#22c55e] to-[#16a34a]', Icon: Play },
  { id: 'photos', label: 'Photos', gradient: 'from-[#0099ff] to-[#6a4cf5]', Icon: ImageIcon },
  { id: 'icons', label: 'Icons', gradient: 'from-[#6366f1] to-[#ec4899]', Icon: Smile },
  { id: 'stickers', label: 'Stickers', gradient: 'from-[#6a4cf5] to-[#0099ff]', Icon: Sticker },
  { id: 'packs', label: 'Asset Packs', gradient: 'from-[#f59e0b] to-[#0099ff]', Icon: Package },
  { id: 'audio', label: 'Audio', gradient: 'from-[#22c55e] to-[#0099ff]', Icon: AudioLines },
  { id: 'charts', label: 'Charts', gradient: 'from-[#6a4cf5] to-[#0099ff]', Icon: BarChart3 },
  { id: 'forms', label: 'Forms', gradient: 'from-[#10b981] to-[#059669]', Icon: ClipboardList },
  { id: 'sheets', label: 'Sheets', gradient: 'from-[#38bdf8] to-[#0284c7]', Icon: Grid3x3 },
  { id: 'tables', label: 'Tables', gradient: 'from-[#f59e0b] to-[#ea580c]', Icon: Table2 },
  { id: 'frames', label: 'Frames', gradient: 'from-[#16a34a] to-[#0d9488]', Icon: Frame },
  { id: 'grids', label: 'Grids', gradient: 'from-[#d44df0] to-[#9333ea]', Icon: LayoutGrid },
  { id: 'mockups', label: 'Mockups', gradient: 'from-[#06b6d4] to-[#0099ff]', Icon: Box },
  { id: 'depth', label: '3D & Depth', gradient: 'from-[#8b5cf6] to-[#d44df0]', Icon: Type },
  { id: 'badges', label: 'Badges', gradient: 'from-[#f59e0b] to-[#f43f5e]', Icon: BadgePercent },
  { id: 'signature', label: 'Signature', gradient: 'from-[#334155] to-[#0f172a]', Icon: PenLine },
];

export interface FramePreset {
  key: string;
  name: string;
  kind: 'rect' | 'circle' | 'arch' | 'hexagon' | 'grid-2' | 'grid-3' | 'grid-4';
  borderRadius?: number;
  /** Placeholder photo slot: inserts an image layer with the slot flag
   *  (frame stays, occupant photo swaps via Replace/Reset) instead of a
   *  plain rect/circle frame. */
  slot?: boolean;
}

const FRAME_AND_GRID_PRESETS: FramePreset[] = [
  { key: 'frame-circle', name: 'Circle frame', kind: 'circle' },
  { key: 'frame-rounded', name: 'Rounded card', kind: 'rect', borderRadius: 28 },
  { key: 'frame-square', name: 'Square frame', kind: 'rect', borderRadius: 0 },
  { key: 'frame-pill', name: 'Pill frame', kind: 'rect', borderRadius: 999 },
  { key: 'slot-circle', name: 'Photo slot · Circle', kind: 'circle', slot: true },
  { key: 'slot-rounded', name: 'Photo slot · Rounded', kind: 'rect', borderRadius: 28, slot: true },
  { key: 'slot-square', name: 'Photo slot · Square', kind: 'rect', borderRadius: 0, slot: true },
  { key: 'slot-pill', name: 'Photo slot · Pill', kind: 'rect', borderRadius: 999, slot: true },
  { key: 'grid-2col', name: '2-Column split', kind: 'grid-2' },
  { key: 'grid-3col', name: '3-Column grid', kind: 'grid-3' },
  { key: 'grid-4up', name: '2×2 Collage grid', kind: 'grid-4' },
];

function sectionOf(preset: ElementPreset): ElementCategoryId {
  if (preset.section === 'badges' || preset.category === 'badges') return 'badges';
  if (preset.section === 'shapes' || preset.category === 'shapes') {
    return (preset.section as ElementCategoryId) || 'shapes';
  }
  return (preset.section as ElementCategoryId) || 'graphics';
}

interface ElementsDrawerProps {
  recentKeys: string[];
  onAddPreset: (preset: ElementPreset) => void;
  onAddVectorShape: (spec: StudioShapeSpec) => void;
  onAddAnimatedIcon: (spec: AnimatedIconSpec) => void;
  onAddPixabotsAsset: (asset: PixabotsInsertPayload) => void;
  onAddRasterIllustration: (payload: RasterIllustrationPayload) => void;
  onAddDepthText: (preset: DepthTextPreset) => void;
  onAddSignature: (result: SignatureResult) => void;
  onAddIconScout: (asset: IconScoutAsset, imageDataUrl: string) => void;
  onAddStudioIcon: (icon: IconRecord, options: IconStyleOptions, scale: number) => void;
  onAddFrameOrGrid: (preset: FramePreset) => void;
  onClearRecent?: () => void;
  initialCategory?: ElementCategoryId | null;
  initialIconsSource?: IconsSourceTab;
}

export default function ElementsDrawer({
  recentKeys,
  onAddPreset,
  onAddVectorShape,
  onAddAnimatedIcon,
  onAddPixabotsAsset,
  onAddRasterIllustration,
  onAddDepthText,
  onAddSignature,
  onAddIconScout,
  onAddStudioIcon,
  onAddFrameOrGrid,
  onClearRecent,
  initialCategory = null,
  initialIconsSource = 'standard',
}: ElementsDrawerProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<ElementCategoryId | null>(initialCategory);
  const [groupFilter, setGroupFilter] = useState('All');
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const resetScrollTop = () => {
    scrollContainerRef.current?.scrollTo({ top: 0 });
  };

  useEffect(() => {
    resetScrollTop();
  }, [activeCategory, groupFilter]);

  const recentPresets = useMemo(
    () =>
      recentKeys
        .map((key) => ELEMENT_PRESETS.find((p) => p.key === key))
        .filter((p): p is ElementPreset => Boolean(p))
        .slice(0, 10),
    [recentKeys]
  );

  const recommendedPresets = useMemo(
    () =>
      [
        'star',
        'shape-wave',
        'chart-column-growth',
        'mockup-phone',
        'badge-50-off',
        'anim-float-sparkle',
        'mockup-laptop',
        'table-price-list',
      ]
        .map((key) => ELEMENT_PRESETS.find((p) => p.key === key))
        .filter((p): p is ElementPreset => Boolean(p)),
    []
  );

  const searchMatches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    return ELEMENT_PRESETS.filter(
      (preset) =>
        preset.name.toLowerCase().includes(needle) ||
        (preset.group || '').toLowerCase().includes(needle) ||
        (preset.section || preset.category).toLowerCase().includes(needle)
    );
  }, [query]);

  const categoryPresets = useMemo(() => {
    if (!activeCategory) return [];
    return ELEMENT_PRESETS.filter((p) => sectionOf(p) === activeCategory);
  }, [activeCategory]);

  const groups = useMemo(() => {
    const set = new Set(categoryPresets.map((p) => p.group || 'General'));
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [categoryPresets]);

  const filteredCategoryPresets = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return categoryPresets
      .filter((p) => (groupFilter === 'All' ? true : (p.group || 'General') === groupFilter))
      .filter((p) => (needle ? p.name.toLowerCase().includes(needle) : true));
  }, [categoryPresets, groupFilter, query]);

  // --- Task 18 asset packs (Canvix MIT/ISC/CC0 + Doory CC0) ---
  // Data module is code-split: loaded only when a pack category opens.
  type PackDataModule = typeof import('@/Real_Assests/packs/drawerData');
  const [packData, setPackData] = useState<PackDataModule | null>(null);
  const [packFilter, setPackFilter] = useState('all');
  const [packLimit, setPackLimit] = useState(96);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);

  const isPackCategory = activeCategory === 'stickers' || activeCategory === 'audio' || activeCategory === 'packs';

  useEffect(() => {
    if (!isPackCategory || packData) return;
    let cancelled = false;
    void import('@/Real_Assests/packs/drawerData')
      .then((mod) => { if (!cancelled) setPackData(mod); })
      .catch(() => { if (!cancelled) setPackData(null); });
    return () => { cancelled = true; };
  }, [isPackCategory, packData]);

  useEffect(() => { setPackLimit(96); }, [packFilter, query, activeCategory]);

  const stopAudioPreview = useCallback(() => {
    audioPreviewRef.current?.pause();
    audioPreviewRef.current = null;
    setPlayingAudioId(null);
  }, []);

  useEffect(() => {
    if (activeCategory !== 'audio') stopAudioPreview();
  }, [activeCategory, stopAudioPreview]);

  useEffect(() => () => { audioPreviewRef.current?.pause(); }, []);

  const toggleAudioPreview = (id: string, url: string) => {
    if (playingAudioId === id) { stopAudioPreview(); return; }
    stopAudioPreview();
    const audio = new Audio(url);
    audioPreviewRef.current = audio;
    setPlayingAudioId(id);
    audio.addEventListener('ended', () => setPlayingAudioId((cur) => (cur === id ? null : cur)));
    void audio.play().catch(() => stopAudioPreview());
  };

  const packSvgItems = useMemo(() => {
    if (!packData) return [];
    const needle = query.trim().toLowerCase();
    return packData.PACK_SVG_ITEMS.filter(
      (item) =>
        (activeCategory === 'stickers' ? item.pack === 'canvix-stickers' : item.pack !== 'canvix-stickers') &&
        (packFilter === 'all' || item.pack === packFilter) &&
        (!needle || `${item.label} ${item.category}`.toLowerCase().includes(needle))
    );
  }, [packData, query, activeCategory, packFilter]);

  const packPhotoItems = useMemo(() => {
    if (!packData || activeCategory !== 'packs') return [];
    const needle = query.trim().toLowerCase();
    return packData.PACK_PHOTO_ITEMS.filter(
      (item) =>
        (packFilter === 'all' || item.pack === packFilter) &&
        (!needle || item.label.toLowerCase().includes(needle))
    );
  }, [packData, query, activeCategory, packFilter]);

  const packAudioItems = useMemo(() => {
    if (!packData) return [];
    const needle = query.trim().toLowerCase();
    return packData.PACK_AUDIO_ITEMS.filter(
      (item) => !needle || `${item.label} ${item.category} ${item.kind}`.toLowerCase().includes(needle)
    );
  }, [packData, query]);

  const addPackSvg = (item: PackDataModule['PACK_SVG_ITEMS'][number]) => {
    onAddVectorShape({
      source: 'illustration',
      shapeId: item.id,
      label: item.label,
      category: item.category,
      viewBox: item.viewBox,
      svgMarkup: item.svgMarkup,
      colorMode: item.colorMode,
    });
  };

  const addPackAudio = (item: PackDataModule['PACK_AUDIO_ITEMS'][number]) => {
    // Canvas audio is a visual motif (Task 1 audit: AudioSpec{motif,caption});
    // the Play button above is the real-track preview. Track mux into
    // export is out of scope here; caption carries the track title.
    onAddPreset({
      key: `pack-audio-${item.id}`,
      name: item.label,
      type: 'sticker',
      category: 'stickers',
      kind: 'audio',
      audio: { motif: 'waveform', caption: item.label },
      defaultColor: '#0099ff',
      defaultSize: 240,
    });
  };

  const renderPackSvgTile = (item: PackDataModule['PACK_SVG_ITEMS'][number]) => (
    <button
      key={item.id}
      type="button"
      onClick={() => addPackSvg(item)}
      title={`Add ${item.label} · ${item.category}`}
      className="group flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2 text-center transition-[border-color,background-color,transform] duration-150 hover:border-[#0099ff]/60 hover:bg-[#242424] active:scale-[0.97]"
    >
      <span
        className="flex h-11 w-full items-center justify-center overflow-hidden rounded-[8px] bg-[#141414] p-1.5 text-[#cccccc] [&>svg]:h-full [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: item.svgMarkup }}
      />
      <span className="w-full truncate text-[10px] font-medium text-[#999999] group-hover:text-white">{item.label}</span>
    </button>
  );

  const formatDuration = (ms: number) => {
    const total = Math.round(ms / 1000);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  };

  const renderPresetTile = (preset: ElementPreset, compact = false) => {
    const art = elementArtwork(preset);
    return (
      <button
        key={preset.key}
        type="button"
        onClick={() => onAddPreset(preset)}
        title={`Add ${preset.name}`}
        className={`group flex shrink-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] transition-[border-color,background-color,transform] duration-150 hover:border-[#0099ff]/60 hover:bg-[#242424] active:scale-[0.97] ${
          compact ? 'h-[68px] w-[68px] p-2' : 'p-2.5 text-center'
        }`}
      >
        <span
          className={`flex items-center justify-center ${
            compact ? 'h-10 w-10' : 'h-8 w-full'
          } ${
            preset.animation ? ANIMATION_CLASS[preset.animation] : ''
          }`}
        >
          {preset.type === 'badge' ? (
            <span
              className="truncate rounded-full border px-2 py-0.5 text-[9px] font-bold"
              style={{ borderColor: preset.defaultColor, color: preset.defaultColor }}
            >
              {preset.badgeText || preset.name}
            </span>
          ) : art ? (
            <span
              className={`flex items-center justify-center [&>svg]:h-full [&>svg]:w-auto [&>svg]:max-w-full ${
                compact ? 'h-9 w-9' : 'h-8 w-full'
              }`}
              dangerouslySetInnerHTML={{
                __html: `<svg viewBox="0 0 ${art.width} ${art.height}" preserveAspectRatio="xMidYMid meet">${art.svg}</svg>`,
              }}
            />
          ) : preset.path ? (
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className={`transition-transform duration-150 group-hover:scale-110 ${
                compact ? 'h-7 w-7' : 'h-6 w-6'
              }`}
              fill={preset.defaultColor}
            >
              <path d={preset.path} />
            </svg>
          ) : null}
        </span>
        {!compact && (
          <span className="max-w-full truncate text-[10px] font-medium text-[#999999] group-hover:text-white">
            {preset.name}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#262626] p-3.5">
        {activeCategory && (
          <div className="mb-2.5 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setActiveCategory(null);
                setGroupFilter('All');
              }}
              className="studio-no-focus-ring inline-flex cursor-pointer items-center gap-1.5 text-[14px] font-semibold text-white transition-colors hover:text-[#0099ff]"
            >
              <ArrowLeft size={15} />
              <span>
                {BROWSE_CATEGORIES.find((c) => c.id === activeCategory)?.label || 'Back'}
              </span>
            </button>
          </div>
        )}

        <label className="flex h-9 items-center gap-2 rounded-[10px] border border-[#262626] bg-[#090909] px-2.5 transition-colors focus-within:border-[#0099ff]">
          <Search size={14} className="shrink-0 text-[#999999]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search elements"
            className="studio-no-focus-ring min-w-0 flex-1 bg-transparent text-[12.5px] text-white outline-none placeholder:text-[#666666]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="studio-no-focus-ring grid h-5 w-5 shrink-0 cursor-pointer place-items-center rounded text-[#999999] transition-colors hover:text-white"
            >
              <X size={13} />
            </button>
          )}
        </label>
      </div>

      <div
        ref={scrollContainerRef}
        className={`studio-templates-scroll min-h-0 flex-1 p-3.5 ${
          activeCategory === 'icons' ? 'flex flex-col overflow-hidden' : 'space-y-5 overflow-y-auto'
        }`}
      >
        {/* Global search results when no sub-category is open */}
        {query.trim() && !activeCategory ? (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setActiveCategory('shapes')}
                className="flex w-full cursor-pointer items-center justify-between rounded-[12px] border border-[#0099ff]/40 bg-[#0099ff]/10 px-3 py-2 text-left text-[11.5px] font-medium text-[#66c2ff] transition hover:bg-[#0099ff]/15"
              >
                <span>Search 890+ Vector Shapes for “{query}”</span>
                <ChevronRight size={14} />
              </button>
              <button
                type="button"
                onClick={() => setActiveCategory('icons')}
                className="flex w-full cursor-pointer items-center justify-between rounded-[12px] border border-[#0099ff]/40 bg-[#0099ff]/10 px-3 py-2 text-left text-[11.5px] font-medium text-[#66c2ff] transition hover:bg-[#0099ff]/15"
              >
                <span>Search 36,000+ Vector Icons for “{query}”</span>
                <ChevronRight size={14} />
              </button>
              <button
                type="button"
                onClick={() => setActiveCategory('graphics')}
                className="flex w-full cursor-pointer items-center justify-between rounded-[12px] border border-[#0099ff]/40 bg-[#0099ff]/10 px-3 py-2 text-left text-[11.5px] font-medium text-[#66c2ff] transition hover:bg-[#0099ff]/15"
              >
                <span>Search 615+ Illustrations for “{query}”</span>
                <ChevronRight size={14} />
              </button>
              <button
                type="button"
                onClick={() => setActiveCategory('animation')}
                className="flex w-full cursor-pointer items-center justify-between rounded-[12px] border border-[#0099ff]/40 bg-[#0099ff]/10 px-3 py-2 text-left text-[11.5px] font-medium text-[#66c2ff] transition hover:bg-[#0099ff]/15"
              >
                <span>Search 6,060+ Animated Icons for “{query}”</span>
                <ChevronRight size={14} />
              </button>
            </div>
            <div className="mb-2.5 flex items-center justify-between text-[11px] font-medium text-[#999999]">
              <span>Preset elements</span>
              <span>{searchMatches.length}</span>
            </div>
            {searchMatches.length === 0 ? (
              <p className="rounded-[12px] border border-dashed border-[#262626] p-6 text-center text-[11.5px] text-[#777777]">
                No preset elements match “{query}”. Try Animated Icons above.
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {searchMatches.map((preset) => renderPresetTile(preset))}
              </div>
            )}
          </div>
        ) : activeCategory === 'shapes' ? (
          <ShapesBrowser
            query={query}
            basicPresets={categoryPresets}
            onAddPreset={onAddPreset}
            onAddVectorShape={onAddVectorShape}
            onFilterChange={resetScrollTop}
          />
        ) : activeCategory === 'animation' ? (
          <div className="space-y-5">
            {filteredCategoryPresets.length > 0 && (
              <div>
                <p className="mb-2 text-[11px] font-semibold text-[#cccccc]">Motion Stickers</p>
                <div className="grid grid-cols-3 gap-2">
                  {filteredCategoryPresets.map((preset) => renderPresetTile(preset))}
                </div>
              </div>
            )}
            <AnimatedIconsBrowser query={query} onSelect={onAddAnimatedIcon} onFilterChange={resetScrollTop} />
          </div>
        ) : activeCategory === 'graphics' ? (
          <GraphicsBrowser
            query={query}
            renderPresetTile={(preset) => renderPresetTile(preset)}
            onAddPixabotsAsset={onAddPixabotsAsset}
            onAddVectorIllustration={onAddVectorShape}
            onAddRasterIllustration={onAddRasterIllustration}
            onFilterChange={resetScrollTop}
          />
        ) : activeCategory === 'photos' ? (
          <PixabotsGallery mode="png" query={query} onSelect={onAddPixabotsAsset} />
        ) : activeCategory === 'icons' ? (
          <IconsBrowser
            query={query}
            initialSource={initialIconsSource}
            onAddStudioIcon={onAddStudioIcon}
            onAddIconScout={onAddIconScout}
            onFilterChange={resetScrollTop}
          />
        ) : activeCategory === 'signature' ? (
          <SignaturePad onInsert={onAddSignature} />
        ) : activeCategory === 'depth' ? (
          <div className="grid grid-cols-2 gap-2">
            {DEPTH_TEXT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onAddDepthText(preset)}
                className="group flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-3 transition hover:border-[#0099ff]/60 hover:bg-[#242424]"
              >
                <span
                  className="text-[16px] font-black leading-none"
                  style={{
                    color: preset.color,
                    textShadow: Array.from(
                      { length: Math.min(6, preset.depth) },
                      (_, idx) => `${idx + 1}px ${idx + 1}px 0 ${preset.depthColor}`
                    ).join(', '),
                  }}
                >
                  {preset.text}
                </span>
                <span className="max-w-full truncate text-[10px] font-medium text-[#999999] group-hover:text-white">
                  {preset.name}
                </span>
              </button>
            ))}
          </div>
        ) : activeCategory === 'frames' || activeCategory === 'grids' ? (
          <div className="grid grid-cols-2 gap-2">
            {FRAME_AND_GRID_PRESETS.filter((item) =>
              activeCategory === 'frames' ? !item.kind.startsWith('grid') : item.kind.startsWith('grid')
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onAddFrameOrGrid(item)}
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-3 text-center transition hover:border-[#0099ff]/60 hover:bg-[#242424]"
              >
                <span
                  className="h-10 w-10 border-2 border-[#0099ff]/70 bg-[#0099ff]/15"
                  style={{
                    borderRadius:
                      item.kind === 'circle'
                        ? '9999px'
                        : item.borderRadius
                          ? `${Math.min(12, item.borderRadius)}px`
                          : '4px',
                  }}
                />
                <span className="text-[11px] font-medium text-white">{item.name}</span>
              </button>
            ))}
          </div>
        ) : activeCategory === 'stickers' ? (
          !packData ? (
            <p className="rounded-[12px] border border-dashed border-[#262626] p-6 text-center text-[11.5px] text-[#777777]">Loading sticker packs…</p>
          ) : packSvgItems.length === 0 ? (
            <p className="rounded-[12px] border border-dashed border-[#262626] p-6 text-center text-[11.5px] text-[#777777]">No stickers match “{query}”.</p>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#999999]">
                <span>Canvix stickers · MIT</span>
                <span>{packSvgItems.length}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {packSvgItems.slice(0, packLimit).map(renderPackSvgTile)}
              </div>
              {packSvgItems.length > packLimit && (
                <button
                  type="button"
                  onClick={() => setPackLimit((n) => n + 96)}
                  className="w-full cursor-pointer rounded-[10px] border border-[#262626] bg-[#1c1c1c] py-2 text-[11.5px] font-medium text-[#cccccc] transition hover:border-[#0099ff]/60 hover:text-white"
                >
                  Show more
                </button>
              )}
            </div>
          )
        ) : activeCategory === 'packs' ? (
          !packData ? (
            <p className="rounded-[12px] border border-dashed border-[#262626] p-6 text-center text-[11.5px] text-[#777777]">Loading asset packs…</p>
          ) : (
            <div className="space-y-2.5">
              <HorizontalPillScroll
                ariaLabel="Asset pack filters"
                arrowVariant="plain"
                stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {[
                  { id: 'all', label: 'All packs' },
                  { id: 'canvix-illustrations', label: 'Canvix Illustrations · MIT' },
                  { id: 'canvix-lucide-icons', label: 'Lucide Icons · ISC' },
                  { id: 'doory-shapes', label: 'Doory Shapes · CC0' },
                  { id: 'doory-graphics', label: 'Doory Graphics · CC0' },
                  { id: 'doory-photos', label: 'Doory Photos · CC0' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPackFilter(f.id)}
                    aria-pressed={packFilter === f.id}
                    className={`studio-no-focus-ring inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-3 text-[12px] font-medium tracking-[-0.01em] whitespace-nowrap transition-colors active:scale-[0.98] ${
                      packFilter === f.id ? 'bg-white font-semibold text-[#0a0a0a]' : 'bg-[#1c1c1c] text-[#999999] hover:bg-[#262626] hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </HorizontalPillScroll>
              <div className="flex items-center justify-between text-[11px] font-medium text-[#999999]">
                <span>MIT / ISC / CC0 packs — see THIRD_PARTY.md</span>
                <span>{packSvgItems.length + packPhotoItems.length}</span>
              </div>
              {packSvgItems.length === 0 && packPhotoItems.length === 0 ? (
                <p className="rounded-[12px] border border-dashed border-[#262626] p-6 text-center text-[11.5px] text-[#777777]">No pack assets match “{query}”.</p>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    {packSvgItems.slice(0, packLimit).map(renderPackSvgTile)}
                    {packPhotoItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onAddPixabotsAsset({ id: item.id, kind: 'png', url: item.url, label: item.label, width: item.width, height: item.height })}
                        title={`Add ${item.label} · Photo · ${item.credit}`}
                        className="group flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2 text-center transition-[border-color,background-color,transform] duration-150 hover:border-[#0099ff]/60 hover:bg-[#242424] active:scale-[0.97]"
                      >
                        <span className="flex h-11 w-full items-center justify-center overflow-hidden rounded-[8px] bg-[#141414]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={item.url} alt={item.label} loading="lazy" decoding="async" draggable={false} className="h-full w-full object-cover" />
                        </span>
                        <span className="w-full truncate text-[10px] font-medium text-[#999999] group-hover:text-white">{item.label}</span>
                      </button>
                    ))}
                  </div>
                  {packSvgItems.length > packLimit && (
                    <button
                      type="button"
                      onClick={() => setPackLimit((n) => n + 96)}
                      className="w-full cursor-pointer rounded-[10px] border border-[#262626] bg-[#1c1c1c] py-2 text-[11.5px] font-medium text-[#cccccc] transition hover:border-[#0099ff]/60 hover:text-white"
                    >
                      Show more
                    </button>
                  )}
                </>
              )}
            </div>
          )
        ) : activeCategory === 'audio' ? (
          !packData ? (
            <p className="rounded-[12px] border border-dashed border-[#262626] p-6 text-center text-[11.5px] text-[#777777]">Loading audio library…</p>
          ) : packAudioItems.length === 0 ? (
            <p className="rounded-[12px] border border-dashed border-[#262626] p-6 text-center text-[11.5px] text-[#777777]">No audio tracks match “{query}”.</p>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#999999]">
                <span>CC0 audio — ▶ previews, click adds a waveform</span>
                <span>{packAudioItems.length}</span>
              </div>
              {packAudioItems.map((item) => {
                const playing = playingAudioId === item.id;
                const bars = item.peaks.filter((_, i) => i % 3 === 0);
                return (
                  <div
                    key={item.id}
                    className={`flex items-center gap-2.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2 transition hover:border-[#0099ff]/60 ${playing ? 'border-[#0099ff]/60 bg-[#242424]' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleAudioPreview(item.id, item.url)}
                      aria-label={playing ? `Stop preview ${item.label}` : `Play preview ${item.label}`}
                      aria-pressed={playing}
                      className="studio-no-focus-ring grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-[#0099ff] text-white transition hover:bg-[#33adff] active:scale-[0.97]"
                    >
                      {playing ? <Pause size={15} /> : <Play size={15} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => addPackAudio(item)}
                      title={`Add ${item.label} waveform`}
                      className="group flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                    >
                      <span className="flex h-6 min-w-0 flex-1 items-end gap-[2px] overflow-hidden" aria-hidden="true">
                        {bars.map((v, i) => (
                          <span key={i} className="w-[3px] shrink-0 rounded-sm bg-[#0099ff]" style={{ height: `${Math.max(8, v)}%` }} />
                        ))}
                      </span>
                      <span className="max-w-[42%] shrink-0 text-right">
                        <span className="block truncate text-[10.5px] font-medium text-[#cccccc] group-hover:text-white">{item.label}</span>
                        <span className="block text-[9.5px] text-[#777777]">{formatDuration(item.durationMs)}{item.bpm ? ` · ${item.bpm} BPM` : ''}</span>
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          )
        ) : activeCategory ? (
          <div className="space-y-3">
            {groups.length > 2 && (
              <HorizontalPillScroll
                ariaLabel="Element groups"
                arrowVariant="plain"
                stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {groups.map((grp) => (
                  <button
                    key={grp}
                    type="button"
                    onClick={() => setGroupFilter(grp)}
                    className={`studio-no-focus-ring inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-3 text-[12px] font-medium tracking-[-0.01em] whitespace-nowrap transition-colors active:scale-[0.98] ${
                      groupFilter === grp
                        ? 'bg-white font-semibold text-[#0a0a0a]'
                        : 'bg-[#1c1c1c] text-[#999999] hover:bg-[#262626] hover:text-white'
                    }`}
                  >
                    {grp}
                  </button>
                ))}
              </HorizontalPillScroll>
            )}
            <div className="grid grid-cols-3 gap-2">
              {filteredCategoryPresets.map((preset) => renderPresetTile(preset))}
            </div>
          </div>
        ) : (
          /* Top-level Elements Home matching Image 5 */
          <>
            {recentPresets.length > 0 && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-white">Recently used</span>
                  {onClearRecent && (
                    <button
                      type="button"
                      onClick={onClearRecent}
                      className="text-[11px] text-[#777777] hover:text-white"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <HorizontalPillScroll
                  ariaLabel="Recently used elements"
                  arrowVariant="plain"
                  stripClassName="flex gap-2 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {recentPresets.map((preset) => renderPresetTile(preset, true))}
                </HorizontalPillScroll>
              </div>
            )}

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-semibold text-white">Recommended for you</span>
                <button
                  type="button"
                  onClick={() => setActiveCategory('graphics')}
                  className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#0099ff] hover:underline"
                >
                  See all <ChevronRight size={12} />
                </button>
              </div>
              <HorizontalPillScroll
                ariaLabel="Recommended elements"
                arrowVariant="plain"
                stripClassName="flex gap-2 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {recommendedPresets.map((preset) => renderPresetTile(preset, true))}
              </HorizontalPillScroll>
            </div>

            <div>
              <h3 className="mb-2.5 text-[12px] font-semibold text-white">Browse categories</h3>
              <div className="grid grid-cols-3 gap-2.5">
                {BROWSE_CATEGORIES.map(({ id, label, gradient, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveCategory(id)}
                    className="group flex cursor-pointer flex-col items-center gap-1.5 text-center"
                  >
                    <span className="grid aspect-square w-full place-items-center rounded-[14px] border border-[#262626] bg-[#1c1c1c] p-2 transition group-hover:border-[#0099ff]/60 group-hover:bg-[#242424]">
                      <span
                        className={`grid h-10 w-10 place-items-center rounded-[11px] bg-gradient-to-br ${gradient} text-white shadow-md transition-transform group-hover:scale-105`}
                      >
                        <Icon size={18} />
                      </span>
                    </span>
                    <span className="max-w-full truncate text-[10.5px] font-medium text-[#cccccc] group-hover:text-white">
                      {label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
