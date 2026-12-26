'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Download,
  Layers,
  LayoutGrid,
  Plus,
  Search,
} from 'lucide-react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { AssetErrorNotice, AssetGridSkeleton } from './AssetGridSkeleton';
import {
  ICON_CATEGORIES,
  ICON_COUNTS,
  ICON_PACKS,
  ICON_TOTAL,
  loadIconCategory,
  type IconCategory,
  type IconRecord,
} from '@/data/icons';
import {
  buildIconSvg,
  buildThumbSvg,
  DEFAULT_ICON_STYLE,
  downloadIconSvg,
  svgToDataUri,
  type IconStyleOptions,
} from '@/components/icons/icon-utils';
import HorizontalPillScroll from './HorizontalPillScroll';

type BackgroundShape = IconStyleOptions['background'];
type SizePreset = 'S' | 'M' | 'L';

const PAGE_SIZE = 120;

const COLOURS = [
  '#FFFFFF',
  '#0F172A',
  '#0099FF',
  '#00FF85',
  '#A78BFA',
  '#FB7185',
  '#FBBF24',
  '#34D399',
  '#FB923C',
  '#38BDF8',
];

const SIZE_PRESETS: { id: SizePreset; label: string; scale: number }[] = [
  { id: 'S', label: 'Small', scale: 0.14 },
  { id: 'M', label: 'Medium', scale: 0.22 },
  { id: 'L', label: 'Large', scale: 0.32 },
];

const TONES: { id: string; label: string; values: Partial<IconStyleOptions> }[] = [
  { id: 'original', label: 'Original', values: { brightness: 100, contrast: 100, saturation: 100, grayscale: 0, hue: 0 } },
  { id: 'soft', label: 'Soft', values: { brightness: 106, contrast: 94, saturation: 88, grayscale: 0, hue: 0 } },
  { id: 'vivid', label: 'Vivid', values: { brightness: 102, contrast: 112, saturation: 140, grayscale: 0, hue: 0 } },
  { id: 'muted', label: 'Muted', values: { brightness: 98, contrast: 100, saturation: 55, grayscale: 0, hue: 0 } },
  { id: 'mono', label: 'Mono', values: { brightness: 100, contrast: 100, saturation: 100, grayscale: 100, hue: 0 } },
];

function iconSearchText(icon: IconRecord) {
  return `${icon.label} ${icon.name} ${icon.pack} ${(icon.tags || []).join(' ')}`.toLowerCase();
}

function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  suffix,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <label className={`flex items-center gap-2 ${disabled ? 'opacity-40' : ''}`}>
      <span className="w-[62px] shrink-0 text-[10px] font-medium text-[#999999]">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-1.5 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-[#2a2a2a] accent-[#0099ff] disabled:cursor-not-allowed"
      />
      <span className="w-8 shrink-0 text-right font-mono text-[9px] text-[#777777]">
        {Math.round(value)}
        {suffix || ''}
      </span>
    </label>
  );
}

function TogglePill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-[8px] border px-2 py-1 text-[10px] font-medium transition ${
        active
          ? 'border-[#0099ff]/50 bg-[#0099ff]/15 text-[#66c2ff]'
          : 'border-[#2a2a2a] text-[#999999] hover:border-[#3a3a3a] hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}

interface StandardIconsPanelProps {
  query: string;
  onAdd: (icon: IconRecord, options: IconStyleOptions, scale: number) => void;
  visibleCategories?: IconCategory[];
  hideSearch?: boolean;
  onFilterChange?: () => void;
}

export default function StandardIconsPanel({
  query,
  onAdd,
  visibleCategories,
  hideSearch = false,
  onFilterChange,
}: StandardIconsPanelProps) {
  const categoryMetas = useMemo(
    () =>
      visibleCategories?.length
        ? ICON_CATEGORIES.filter((item) => visibleCategories.includes(item.id))
        : ICON_CATEGORIES,
    [visibleCategories]
  );
  const [category, setCategory] = useState<IconCategory>(categoryMetas[0]?.id ?? 'standard');
  const [subTag, setSubTag] = useState<string>('All');
  const [icons, setIcons] = useState<IconRecord[]>([]);
  const { isOnline, justReconnected } = useOnlineStatus();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [selected, setSelected] = useState<IconRecord | null>(null);
  const [options, setOptions] = useState<IconStyleOptions>(() => ({
    ...DEFAULT_ICON_STYLE,
    fg: '#FFFFFF',
    background: 'none',
    shadow: false,
  }));
  const [sizePreset, setSizePreset] = useState<SizePreset>('M');
  const [showAdjust, setShowAdjust] = useState(false);
  const [localSearch, setLocalSearch] = useState('');
  const [reloadToken, setReloadToken] = useState(0);
  const listScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!categoryMetas.some((m) => m.id === category)) {
      setCategory(categoryMetas[0]?.id ?? 'standard');
      setSelected(null);
      setSubTag('All');
    }
  }, [category, categoryMetas]);

  useEffect(() => {
    setSubTag('All');
    setVisible(PAGE_SIZE);
    listScrollRef.current?.scrollTo({ top: 0 });
    onFilterChange?.();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  useEffect(() => {
    listScrollRef.current?.scrollTo({ top: 0 });
  }, [localSearch, query, selected, subTag]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    loadIconCategory(category)
      .then((records) => {
        if (cancelled) return;
        setIcons(records);
        setVisible(PAGE_SIZE);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [category, reloadToken]);

  useEffect(() => {
    if (justReconnected && error) {
      setReloadToken((value) => value + 1);
    }
  }, [justReconnected, error]);

  const activeCategory = categoryMetas.find((item) => item.id === category) || ICON_CATEGORIES.find((item) => item.id === category);
  const subTags = useMemo(() => {
    if (category !== 'remix' && category !== 'lukasz') return [];
    const set = new Set<string>();
    for (const icon of icons) {
      if (icon.tags[1]) set.add(icon.tags[1]);
    }
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [category, icons]);

  const needle = `${query} ${hideSearch ? '' : localSearch}`.trim().toLowerCase();
  const searchIndex = useMemo(
    () => icons.map((icon) => ({ icon, text: iconSearchText(icon) })),
    [icons]
  );
  const filtered = useMemo(() => {
    let base = searchIndex;
    if (subTag !== 'All') {
      base = base.filter((entry) => entry.icon.tags[1] === subTag);
    }
    if (!needle) return base.map((entry) => entry.icon);
    return base
      .filter((entry) => entry.text.includes(needle))
      .map((entry) => entry.icon);
  }, [needle, searchIndex, subTag]);

  const totalInView = useMemo(
    () => categoryMetas.reduce((sum, item) => sum + (ICON_COUNTS[item.id] || 0), 0),
    [categoryMetas]
  );

  const set = <K extends keyof IconStyleOptions>(key: K, value: IconStyleOptions[K]) =>
    setOptions((current) => ({ ...current, [key]: value }));

  const pack = selected ? ICON_PACKS[selected.pack] : null;
  const scale = SIZE_PRESETS.find((preset) => preset.id === sizePreset)?.scale ?? 0.22;
  const activeTone = TONES.find((tone) => Object.entries(tone.values).every(([key, value]) => options[key as keyof IconStyleOptions] === value));

  if (selected) {
    const colorable = !selected.color;
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex shrink-0 items-center justify-between gap-2 px-3.5 pb-2.5">
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-white hover:text-[#0099ff]"
          >
            <ArrowLeft size={14} /> All icons
          </button>
          <span className="max-w-[150px] truncate text-[10px] text-[#777777]">{selected.label}</span>
        </div>

        <div className="studio-templates-scroll min-h-0 flex-1 overflow-y-auto px-3.5 pb-4">
          <div className="grid place-items-center rounded-[12px] border border-[#262626] bg-[#0d0d0d] p-4">
          <span
            className="grid h-[132px] w-[132px] place-items-center [&>svg]:h-full [&>svg]:w-full"
            // eslint-disable-next-line react/no-danger
            dangerouslySetInnerHTML={{
              __html: buildIconSvg(
                selected,
                colorable ? options : { ...options, fg: '#ffffff' },
                264,
                512,
                'pf-preview'
              ),
            }}
          />
        </div>

        <div className="mt-4 space-y-3.5">
          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[.1em] text-[#666666]">Color</p>
            <div className="flex flex-wrap gap-1.5">
              {COLOURS.map((colour) => {
                const active = colour.toLowerCase() === options.fg.toLowerCase();
                return (
                  <button
                    key={colour}
                    type="button"
                    disabled={!colorable}
                    onClick={() => {
                      set('fg', colour);
                      set('gradient', false);
                    }}
                    aria-label={`Use ${colour}`}
                    title={colour}
                    className={`relative h-6 w-6 rounded-md border transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-30 ${
                      active ? 'border-[#0099ff] ring-2 ring-[#0099ff]/30' : 'border-white/15'
                    }`}
                    style={{ backgroundColor: colour }}
                  >
                    {active ? (
                      <Check
                        size={11}
                        className={`absolute inset-0 m-auto ${
                          colour === '#FFFFFF' || colour === '#FBBF24' || colour === '#00FF85' || colour === '#38BDF8'
                            ? 'text-black'
                            : 'text-white'
                        }`}
                      />
                    ) : null}
                  </button>
                );
              })}
              <label
                className={`relative grid h-6 w-6 cursor-pointer place-items-center rounded-md border border-white/15 ${
                  colorable ? '' : 'pointer-events-none opacity-30'
                }`}
                title="Custom color"
                style={{
                  background:
                    'conic-gradient(from 0deg, #ff5577, #fbbf24, #34d399, #38bdf8, #a78bfa, #ff5577)',
                }}
              >
                <input
                  type="color"
                  value={options.fg}
                  disabled={!colorable}
                  onChange={(event) => {
                    set('fg', event.target.value);
                    set('gradient', false);
                  }}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  aria-label="Custom icon colour"
                />
              </label>
            </div>
            {!colorable ? (
              <p className="mt-1.5 text-[9.5px] leading-4 text-[#777777]">
                This artwork ships with its own colours.
              </p>
            ) : (
              <div className="mt-2 flex items-center gap-2">
                <TogglePill active={options.gradient} onClick={() => set('gradient', !options.gradient)}>
                  Gradient
                </TogglePill>
                {options.gradient ? (
                  <>
                    <input
                      type="color"
                      value={options.gradientFrom}
                      onChange={(event) => set('gradientFrom', event.target.value)}
                      className="h-6 w-8 cursor-pointer rounded border border-[#2a2a2a] bg-transparent"
                      aria-label="Gradient start"
                    />
                    <input
                      type="color"
                      value={options.gradientTo}
                      onChange={(event) => set('gradientTo', event.target.value)}
                      className="h-6 w-8 cursor-pointer rounded border border-[#2a2a2a] bg-transparent"
                      aria-label="Gradient end"
                    />
                  </>
                ) : null}
              </div>
            )}
          </div>

          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[.1em] text-[#666666]">Tone</p>
            <div className="flex flex-wrap gap-1">
              {TONES.map((tone) => (
                <TogglePill
                  key={tone.id}
                  active={activeTone?.id === tone.id}
                  onClick={() => setOptions((current) => ({ ...current, ...tone.values }))}
                >
                  {tone.label}
                </TogglePill>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[.1em] text-[#666666]">Background</p>
            <div className="flex items-center gap-1.5">
              {(['none', 'circle', 'squircle', 'square'] as BackgroundShape[]).map((shape) => (
                <TogglePill
                  key={shape}
                  active={options.background === shape}
                  onClick={() => set('background', shape)}
                >
                  {shape === 'none' ? 'None' : shape === 'squircle' ? 'Round' : shape}
                </TogglePill>
              ))}
              {options.background !== 'none' ? (
                <input
                  type="color"
                  value={options.backgroundColor}
                  onChange={(event) => set('backgroundColor', event.target.value)}
                  className="h-6 w-8 cursor-pointer rounded border border-[#2a2a2a] bg-transparent"
                  aria-label="Background colour"
                />
              ) : null}
            </div>
          </div>

          <div className="space-y-2">
            <SliderRow
              label="Stroke"
              min={0.5}
              max={4}
              step={0.25}
              value={options.strokeWidth}
              suffix="px"
              disabled={!colorable}
              onChange={(value) => set('strokeWidth', value)}
            />
            <SliderRow
              label="Padding"
              min={0}
              max={36}
              value={options.padding}
              suffix="%"
              onChange={(value) => set('padding', value)}
            />
          </div>

          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[.1em] text-[#666666]">Canvas size</p>
            <div className="grid grid-cols-3 gap-1">
              {SIZE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSizePreset(preset.id)}
                  className={`rounded-[8px] border py-1.5 text-[10px] font-medium transition ${
                    sizePreset === preset.id
                      ? 'border-[#0099ff]/50 bg-[#0099ff]/15 text-[#66c2ff]'
                      : 'border-[#2a2a2a] text-[#999999] hover:border-[#3a3a3a] hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-[10px] border border-[#262626] bg-[#0d0d0d]">
            <button
              type="button"
              onClick={() => setShowAdjust((value) => !value)}
              className="flex w-full items-center justify-between px-2.5 py-2 text-[10px] font-semibold uppercase tracking-[.1em] text-[#888888] hover:text-white"
            >
              Fine adjustments
              <ChevronDown
                size={13}
                className={`transition-transform ${showAdjust ? 'rotate-180' : ''}`}
              />
            </button>
            {showAdjust ? (
              <div className="space-y-2 border-t border-[#262626] px-2.5 py-2.5">
                <SliderRow
                  label="Bright"
                  min={40}
                  max={180}
                  value={options.brightness}
                  suffix="%"
                  onChange={(value) => set('brightness', value)}
                />
                <SliderRow
                  label="Contrast"
                  min={40}
                  max={180}
                  value={options.contrast}
                  suffix="%"
                  onChange={(value) => set('contrast', value)}
                />
                <SliderRow
                  label="Saturate"
                  min={0}
                  max={200}
                  value={options.saturation}
                  suffix="%"
                  onChange={(value) => set('saturation', value)}
                />
                <SliderRow
                  label="Hue"
                  min={-180}
                  max={180}
                  value={options.hue}
                  suffix="°"
                  onChange={(value) => set('hue', value)}
                />
                <SliderRow
                  label="Gray"
                  min={0}
                  max={100}
                  value={options.grayscale}
                  suffix="%"
                  onChange={(value) => set('grayscale', value)}
                />
                <div className="flex flex-wrap items-center gap-1 pt-1">
                  <TogglePill active={options.shadow} onClick={() => set('shadow', !options.shadow)}>
                    Shadow
                  </TogglePill>
                  {options.shadow ? (
                    <input
                      type="color"
                      value={options.shadowColor}
                      onChange={(event) => set('shadowColor', event.target.value)}
                      className="h-6 w-8 cursor-pointer rounded border border-[#2a2a2a] bg-transparent"
                      aria-label="Shadow colour"
                    />
                  ) : null}
                </div>
                <SliderRow
                  label="Opacity"
                  min={10}
                  max={100}
                  value={options.opacity}
                  suffix="%"
                  onChange={(value) => set('opacity', value)}
                />
              </div>
            ) : null}
          </div>
        </div>

        {pack ? (
          <p className="mt-3 border-t border-[#262626] pt-2 text-[9px] leading-4 text-[#666666]">
            {pack.name} · {pack.license} ·{' '}
            <a
              href={pack.licenseUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="underline decoration-[#444444] underline-offset-2 hover:text-white"
            >
              license
            </a>
          </p>
        ) : null}
        </div>

        <div className="shrink-0 space-y-1.5 border-t border-[#262626] bg-[#141414] px-3.5 py-2.5">
          <button
            type="button"
            onClick={() => onAdd(selected, options, scale)}
            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[9px] bg-[#0099ff] py-2 text-[11.5px] font-semibold text-white transition hover:bg-[#0088e6]"
          >
            <Plus size={14} /> Add to canvas
          </button>
          <button
            type="button"
            onClick={() => downloadIconSvg(selected, options)}
            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[9px] border border-[#2a2a2a] py-1.5 text-[10.5px] font-medium text-[#cccccc] transition hover:border-[#3a3a3a] hover:text-white"
          >
            <Download size={12} /> Download SVG
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 px-3.5">
        <div className="mb-2 flex items-center justify-between gap-2">
        <p className="truncate text-[11px] font-semibold text-[#cccccc]">
          {activeCategory?.label || 'Icons'}
          <span className="ml-1.5 font-normal text-[#666666]">
            {(ICON_COUNTS[category] || icons.length).toLocaleString()}
          </span>
        </p>
        <span className="shrink-0 rounded-full border border-[#262626] bg-[#0d0d0d] px-2 py-0.5 text-[9px] text-[#888888]">
          {(visibleCategories?.length ? totalInView : ICON_TOTAL).toLocaleString()} total
        </span>
      </div>

      {categoryMetas.length > 1 && (
        <HorizontalPillScroll
          ariaLabel="Icon pack categories"
          arrowVariant="plain"
          className="mb-2"
          stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {categoryMetas.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setCategory(item.id)}
              aria-pressed={category === item.id}
              title={item.description}
              className={`studio-no-focus-ring inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-3 text-[12px] font-medium tracking-[-0.01em] whitespace-nowrap transition-colors active:scale-[0.98] ${
                category === item.id
                  ? 'bg-white font-semibold text-[#0a0a0a]'
                  : 'bg-[#1c1c1c] text-[#999999] hover:bg-[#262626] hover:text-white'
              }`}
            >
              {item.short}
            </button>
          ))}
        </HorizontalPillScroll>
      )}

      {subTags.length > 2 && (
        <HorizontalPillScroll
          ariaLabel="Icon pack sub-categories"
          arrowVariant="plain"
          className="mb-2"
          stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {subTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => {
                setSubTag(tag);
                setVisible(PAGE_SIZE);
              }}
              aria-pressed={subTag === tag}
              className={`studio-no-focus-ring inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-3 text-[12px] font-medium tracking-[-0.01em] whitespace-nowrap transition-colors active:scale-[0.98] ${
                subTag === tag
                  ? 'bg-white font-semibold text-[#0a0a0a]'
                  : 'bg-[#1c1c1c] text-[#999999] hover:bg-[#262626] hover:text-white'
              }`}
            >
              {tag === 'All' ? 'All' : tag.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
            </button>
          ))}
        </HorizontalPillScroll>
      )}

      {!hideSearch && (
        <div className="mb-2 flex h-9 items-center gap-2 rounded-[10px] border border-[#262626] bg-[#090909] px-2.5 transition-colors focus-within:border-[#0099ff]">
          <Search size={13} className="shrink-0 text-[#999999]" />
          <input
            value={localSearch}
            onChange={(event) => {
              setLocalSearch(event.target.value);
              setVisible(PAGE_SIZE);
            }}
            placeholder={`Search ${activeCategory?.label || 'icons'}`}
            className="studio-no-focus-ring min-w-0 flex-1 bg-transparent text-[12px] text-white outline-none placeholder:text-[#666666]"
          />
        </div>
      )}
      </div>

      <div ref={listScrollRef} className="studio-templates-scroll min-h-0 flex-1 overflow-y-auto px-3.5 pb-2">
        {loading ? (
          <AssetGridSkeleton count={24} columns={4} showLabel={false} />
        ) : error ? (
          <AssetErrorNotice
            isOnline={isOnline}
            assetLabel="this icon pack"
            onRetry={() => setReloadToken((value) => value + 1)}
          />
        ) : filtered.length === 0 ? (
          <div className="rounded-[10px] border border-dashed border-[#2a2a2a] px-4 py-8 text-center text-[11px] text-[#777777]">
            <LayoutGrid size={16} className="mx-auto mb-2 text-[#555555]" />
            No icons match “{needle}”.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-4 gap-1.5">
              {filtered.slice(0, visible).map((icon) => (
                <button
                  key={icon.id}
                  type="button"
                  onClick={() => setSelected(icon)}
                  title={icon.label}
                  className="group grid aspect-square place-items-center rounded-[9px] border border-[#262626] bg-[#1a1a1a] p-1.5 transition hover:border-[#0099ff]/60 hover:bg-[#222222]"
                >
                  <img
                    src={svgToDataUri(buildThumbSvg(icon, 64, '#e4e4e7'))}
                    alt={icon.label}
                    loading="lazy"
                    draggable={false}
                    className="h-full w-full object-contain opacity-90 transition group-hover:opacity-100"
                  />
                </button>
              ))}
            </div>
            {filtered.length > visible ? (
              <button
                type="button"
                onClick={() => setVisible((count) => count + PAGE_SIZE)}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-[8px] border border-[#262626] py-1.5 text-[10.5px] text-[#999999] hover:border-[#3a3a3a] hover:text-white"
              >
                <Layers size={12} /> Show more ({filtered.length - visible})
              </button>
            ) : null}
          </>
        )}
      </div>

      <p className="shrink-0 border-t border-[#262626] px-3.5 py-2 text-[9px] leading-4 text-[#666666]">
        {activeCategory && ICON_PACKS[activeCategory.pack]
          ? `${ICON_PACKS[activeCategory.pack].name} · ${ICON_PACKS[activeCategory.pack].license}`
          : 'Open-source vector icon library · cached locally per pack.'}
      </p>
    </div>
  );
}
