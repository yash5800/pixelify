'use client';

import { useEffect, useRef, useState } from 'react';
import ToggleSwitch from './ToggleSwitch';
import {
  Check,
  ChevronDown,
  Download,
  Palette,
  Plus,
  RotateCcw,
  Trash2,
  Type,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { COLOR_PALETTE, type FontPreset } from '@/components/bgremove/DesignAssets';
import { ModernFontPicker } from '@/components/bgremove/ModernDesignControls';
import { RAIL_THEMES } from '@/lib/studioRailTheme';
import { getContrastInk, type StudioLayer } from '@/lib/studioTypes';
import {
  getKitDisplayName,
  hasAnyKitChoice,
  type UserKit,
  type UserKitLogo,
} from '@/lib/yourKit';

const BRAND_THEME = RAIL_THEMES.brand;

interface YourKitDrawerProps {
  kits: UserKit[];
  activeKitId: string;
  kit: UserKit;
  liveSync: boolean;
  onLiveSyncChange: (next: boolean) => void;
  fonts: FontPreset[];
  selectedLayer: StudioLayer | null;
  pageBackground: string;
  savedLabel: string | null;
  onSelectKit: (kitId: string) => void;
  onCreateKit: () => void;
  onDeleteKit: (kitId: string) => void;
  onExportKit: () => void;
  onImportKit: (file: File) => void;
  onApplyKitToPage: () => void;
  onAddLogo: (logo: UserKitLogo) => void;
  onRemoveLogo: (logoId: string) => void;
  onPlaceLogo: (logo: UserKitLogo) => void;
  onRenameKit: (name: string) => void;
  onSetBackground: (bg: string) => void;
  onSetPrimaryColor: (hex: string) => void;
  onSetAccentColor: (hex: string) => void;
  onAddCustomColor: (hex: string) => void;
  onRemoveCustomColor: (hex: string) => void;
  onApplyColorToSelected: (hex: string, target: 'fill' | 'border') => void;
  onSetHeadingFont: (fontId: string) => void;
  onSetBodyFont: (fontId: string) => void;
  onUploadFontClick: () => void;
  onDeleteCustomFont: (fontId: string) => void;
  onAddKitHeadline: (fontFamily: string, color?: string | null) => void;
  onResetKit: () => void;
}

const BACKGROUND_SWATCHES = [
  '#ffffff',
  '#f8fafc',
  '#090909',
  '#141414',
  '#1c1c1c',
  '#0f172a',
  '#1e1b4b',
  '#fef3c7',
];

const QUICK_COLOR_SWATCHES = [
  '#f472b6',
  '#0099ff',
  '#a855f7',
  '#ff5577',
  '#fb923c',
  '#22c55e',
  '#f59e0b',
  '#ffffff',
  '#090909',
  ...COLOR_PALETTE.slice(2, 6),
];

export default function YourKitDrawer({
  kits,
  activeKitId,
  kit,
  liveSync,
  onLiveSyncChange,
  fonts,
  selectedLayer,
  pageBackground,
  savedLabel,
  onSelectKit,
  onCreateKit,
  onDeleteKit,
  onExportKit,
  onImportKit,
  onApplyKitToPage,
  onAddLogo,
  onRemoveLogo,
  onPlaceLogo,
  onRenameKit,
  onSetBackground,
  onSetPrimaryColor,
  onSetAccentColor,
  onAddCustomColor,
  onRemoveCustomColor,
  onApplyColorToSelected,
  onSetHeadingFont,
  onSetBodyFont,
  onUploadFontClick,
  onDeleteCustomFont,
  onAddKitHeadline,
  onResetKit,
}: YourKitDrawerProps) {
  const [kitDropdownOpen, setKitDropdownOpen] = useState(false);
  const [kitNameDraft, setKitNameDraft] = useState(kit.name);
  const [colorApplyTarget, setColorApplyTarget] = useState<'fill' | 'border'>('fill');
  const [headingPickerOpen, setHeadingPickerOpen] = useState(Boolean(kit.headingFont));
  const [bodyPickerOpen, setBodyPickerOpen] = useState(Boolean(kit.bodyFont));

  const dropdownRef = useRef<HTMLDivElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const importKitInputRef = useRef<HTMLInputElement>(null);
  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const colorsSectionRef = useRef<HTMLDivElement>(null);
  const fontsSectionRef = useRef<HTMLDivElement>(null);

  const scrollToSection = (target: HTMLElement | null) => {
    const container = bodyScrollRef.current;
    if (!container || !target) return;
    const top =
      target.getBoundingClientRect().top -
      container.getBoundingClientRect().top +
      container.scrollTop -
      12;
    container.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  };

  useEffect(() => {
    setKitNameDraft(kit.name);
  }, [kit.id, kit.name]);

  useEffect(() => {
    if (kit.headingFont) setHeadingPickerOpen(true);
    if (kit.bodyFont) setBodyPickerOpen(true);
  }, [kit.bodyFont, kit.headingFont]);

  useEffect(() => {
    if (!kitDropdownOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!dropdownRef.current?.contains(e.target as Node)) setKitDropdownOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setKitDropdownOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [kitDropdownOpen]);

  const activeIdx = Math.max(
    0,
    kits.findIndex((k) => k.id === activeKitId)
  );
  const kitTitle = getKitDisplayName(kit, activeIdx);
  const hasChoices = hasAnyKitChoice(kit);
  const previewBg = kit.backgroundColor || pageBackground || '#141414';
  const previewInk = getContrastInk(previewBg);
  const headingColor = kit.primaryColor || previewInk;
  const accentColor = kit.accentColor || kit.primaryColor || BRAND_THEME.color;
  const allColors = Array.from(
    new Set(
      [kit.primaryColor, kit.accentColor, ...kit.colors].filter((c): c is string => Boolean(c))
    )
  );

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl.startsWith('data:image/')) return;
      onAddLogo({
        id: `logo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name.replace(/\.[^.]+$/, '').slice(0, 48) || 'Logo',
        dataUrl,
        mimeType: file.type || 'image/png',
      });
    };
    reader.readAsDataURL(file);
  };

  const handleImportKitFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    onImportKit(file);
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header: Brand Kit Switcher + Create New Kit (NO leaderboard display name) */}
      <div className="border-b border-[#262626] p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-[15px] font-semibold tracking-tight text-white">
            <Palette size={15} style={{ color: BRAND_THEME.color }} />
            <span>Brand Kit</span>
          </h2>
          {savedLabel && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#22c55e]/30 bg-[#22c55e]/10 px-2 py-0.5 text-[10px] font-medium text-[#22c55e]">
              <Check size={10} />
              <span>{savedLabel}</span>
            </span>
          )}
        </div>

        {/* Multi-kit Switcher Dropdown + "+" Create Button */}
        <div ref={dropdownRef} className="relative flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setKitDropdownOpen((v) => !v)}
            aria-haspopup="listbox"
            aria-expanded={kitDropdownOpen}
            className="flex h-9 min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 rounded-[10px] border border-[#323238] bg-[#1c1c1c] px-3 text-left text-[12.5px] font-medium text-white transition hover:border-[#f472b6]/60"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="h-3 w-3 shrink-0 rounded-full border border-white/25"
                style={{ backgroundColor: kit.primaryColor || BRAND_THEME.color }}
              />
              <span className="truncate">{kitTitle}</span>
            </span>
            <ChevronDown
              size={14}
              className={`shrink-0 text-[#999999] transition-transform ${
                kitDropdownOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          <button
            type="button"
            onClick={onCreateKit}
            title="Create new brand kit"
            aria-label="Create new brand kit"
            className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-[10px] border border-[#323238] bg-[#1c1c1c] text-white transition hover:border-[#f472b6] hover:bg-[#f472b6]/15 hover:text-[#f472b6]"
          >
            <Plus size={15} />
          </button>

          {kitDropdownOpen && (
            <div
              role="listbox"
              aria-label="Select brand kit"
              className="studio-popover origin-top absolute inset-x-0 top-[calc(100%+6px)] z-40 max-h-60 space-y-0.5 overflow-y-auto rounded-[12px] border border-[#303036] bg-[#16161a] p-1.5"
            >
              {kits.map((item, idx) => {
                const selected = item.id === activeKitId;
                const label = getKitDisplayName(item, idx);
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      onSelectKit(item.id);
                      setKitDropdownOpen(false);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[9px] px-2.5 py-2 text-left text-[12px] transition-colors ${
                      selected
                        ? 'bg-[#1c1c1c] font-semibold text-white'
                        : 'text-[#a1a1aa] hover:bg-[#1c1c1c] hover:text-white'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full border border-white/20"
                        style={{ backgroundColor: item.primaryColor || '#52525b' }}
                      />
                      <span className="truncate">{label}</span>
                    </span>
                    {selected && <Check size={13} style={{ color: BRAND_THEME.color }} />}
                  </button>
                );
              })}
              <div className="my-1 h-px bg-[#262626]" />
              <button
                type="button"
                onClick={() => {
                  onCreateKit();
                  setKitDropdownOpen(false);
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-[12px] font-medium transition-colors hover:bg-[#1c1c1c]"
                style={{ color: BRAND_THEME.color }}
              >
                <Plus size={13} />
                <span>Create new kit</span>
              </button>
            </div>
          )}
        </div>

        {/* Inline Kit Name Field (updates kit name INSIDE only — left rail stays "Your Kit") */}
        <label className="mt-3 block">
          <span className="mb-1 block text-[11px] font-medium text-[#999999]">Kit name</span>
          <input
            value={kitNameDraft}
            maxLength={36}
            onChange={(e) => setKitNameDraft(e.target.value)}
            onBlur={() => {
              const cleaned = kitNameDraft.replace(/\s+/g, ' ').trim();
              if (cleaned !== kit.name) onRenameKit(cleaned);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              }
            }}
            placeholder="Name your kit (e.g. Acme 2026)"
            className="studio-no-focus-ring h-9 w-full rounded-[10px] border border-[#262626] bg-[#090909] px-3 text-[12.5px] font-medium text-white outline-none transition focus:border-[#f472b6] placeholder:text-[#555555]"
          />
        </label>
      </div>

      {/* Scrollable Body */}
      <div
        ref={bodyScrollRef}
        className="studio-templates-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-3.5"
      >
        {/* Live Preview Strip */}
        <section aria-label="Brand Kit preview">
          {!hasChoices ? (
            <div className="rounded-[14px] border border-dashed border-[#262626] bg-[#090909] p-4 text-center">
              <Palette size={17} className="mx-auto" style={{ color: BRAND_THEME.color }} />
              <p className="mt-2 text-[13px] font-medium text-white">Make this kit yours</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#999999]">
                Add colors, fonts, or logos to apply your brand in one click.
              </p>
              <div className="mt-3 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollToSection(colorsSectionRef.current)}
                  className="studio-no-focus-ring cursor-pointer rounded-full border border-[#262626] bg-[#1c1c1c] px-3 py-1 text-[11px] font-medium text-white transition-colors hover:border-[#f472b6]"
                >
                  Pick a color
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHeadingPickerOpen(true);
                    window.requestAnimationFrame(() => scrollToSection(fontsSectionRef.current));
                  }}
                  className="studio-no-focus-ring cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold text-black transition-colors hover:brightness-110"
                  style={{ backgroundColor: BRAND_THEME.color }}
                >
                  Pick a font
                </button>
              </div>
            </div>
          ) : (
            <div
              className="relative overflow-hidden rounded-[14px] border border-[#262626] p-3.5 transition-colors"
              style={{ background: previewBg }}
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  className="inline-flex items-center rounded-full px-2 py-0.5 text-[9.5px] font-semibold"
                  style={{
                    backgroundColor: accentColor,
                    color: getContrastInk(accentColor),
                  }}
                >
                  {kitTitle}
                </span>
                {allColors.length > 0 && (
                  <div className="flex items-center gap-1">
                    {allColors.slice(0, 5).map((hex) => (
                      <span
                        key={hex}
                        title={hex}
                        className="h-3 w-3 rounded-full border border-white/30 shadow-sm"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                )}
              </div>

              <p
                className="mt-2.5 truncate text-[18px] font-bold leading-tight tracking-tight"
                style={{
                  color: headingColor,
                  fontFamily: kit.headingFont || 'Inter',
                }}
              >
                {kit.headingFont ? kit.headingFont : 'Your headline style'}
              </p>
              <p
                className="mt-1 truncate text-[11.5px]"
                style={{
                  color: previewInk,
                  opacity: 0.78,
                  fontFamily: kit.bodyFont || kit.headingFont || 'Inter',
                }}
              >
                {kit.bodyFont
                  ? `Body in ${kit.bodyFont}`
                  : 'Pair with your body font below'}
              </p>

              <button
                type="button"
                onClick={() =>
                  onAddKitHeadline(
                    kit.headingFont || kit.bodyFont || 'Plus Jakarta Sans',
                    kit.primaryColor
                  )
                }
                className="studio-no-focus-ring mt-3 inline-flex cursor-pointer items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-[10.5px] font-medium text-white backdrop-blur-sm transition-colors hover:bg-black"
              >
                <Plus size={11} />
                <span>Add styled heading</span>
              </button>
            </div>
          )}
        </section>

        {/* Live Canvas Sync Switch — crisp white pill, knob travels FULL left-to-right inside */}
        <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[#262626] bg-[#1c1c1c] px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-white">Live canvas sync</p>
            <p className="text-[10.5px] text-[#999999]">Updates canvas live as you pick</p>
          </div>
          <ToggleSwitch
            checked={liveSync}
            ariaLabel="Toggle live canvas sync"
            onChange={onLiveSyncChange}
          />
        </div>

        {/* Canvas Background Section */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
              <Palette size={13} style={{ color: BRAND_THEME.color }} />
              <span>Your background</span>
            </h3>
            <span className="text-[10px] text-[#777777]">Canvas only</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <label
              title="Pick custom canvas background"
              className="relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[#262626] bg-gradient-to-tr from-[#f472b6] via-[#a855f7] to-[#22c55e]"
            >
              <Plus size={12} className="text-white" />
              <input
                type="color"
                value={
                  (kit.backgroundColor || pageBackground).startsWith('#')
                    ? kit.backgroundColor || pageBackground
                    : '#ffffff'
                }
                onChange={(e) => onSetBackground(e.target.value)}
                aria-label="Pick custom background color"
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>
            {BACKGROUND_SWATCHES.map((hex) => {
              const active =
                (kit.backgroundColor || pageBackground).toLowerCase() === hex.toLowerCase();
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onSetBackground(hex)}
                  title={`Set canvas background to ${hex}`}
                  className={`studio-no-focus-ring h-7 w-7 cursor-pointer rounded-lg border border-[#262626] transition-transform hover:scale-105 ${
                    active ? 'ring-2 ring-[#f472b6] ring-offset-2 ring-offset-[#141414]' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              );
            })}
          </div>
        </section>

        {/* Brand Colors Section */}
        <section ref={colorsSectionRef} className="space-y-3 border-t border-[#262626] pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[12px] font-semibold text-white">Brand colors</h3>
            {selectedLayer && (
              <div className="flex rounded-[8px] border border-[#262626] bg-[#090909] p-0.5 text-[10px]">
                {(['fill', 'border'] as const).map((target) => (
                  <button
                    key={target}
                    type="button"
                    onClick={() => setColorApplyTarget(target)}
                    className={`studio-no-focus-ring cursor-pointer rounded-[6px] px-2 py-0.5 font-medium capitalize transition-colors ${
                      colorApplyTarget === target
                        ? 'bg-white text-black'
                        : 'text-[#999999] hover:text-white'
                    }`}
                  >
                    {target === 'fill' ? 'Font / Fill' : 'Border'}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-[#262626] bg-[#1c1c1c] p-2 transition-colors hover:border-[#f472b6]/50">
              <span className="relative h-6 w-6 shrink-0 overflow-hidden rounded-md border border-white/20">
                <span
                  className="block h-full w-full"
                  style={{
                    background:
                      kit.primaryColor || 'linear-gradient(135deg, #262626 45%, #3a3a3a 55%)',
                  }}
                />
                <input
                  type="color"
                  value={kit.primaryColor || '#f472b6'}
                  onChange={(e) => onSetPrimaryColor(e.target.value)}
                  aria-label="Primary brand color"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[10.5px] font-medium text-white">Primary</span>
                <span className="block truncate font-mono text-[9.5px] text-[#888888]">
                  {kit.primaryColor || 'Pick color'}
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-[#262626] bg-[#1c1c1c] p-2 transition-colors hover:border-[#f472b6]/50">
              <span className="relative h-6 w-6 shrink-0 overflow-hidden rounded-md border border-white/20">
                <span
                  className="block h-full w-full"
                  style={{
                    background:
                      kit.accentColor || 'linear-gradient(135deg, #262626 45%, #3a3a3a 55%)',
                  }}
                />
                <input
                  type="color"
                  value={kit.accentColor || '#a855f7'}
                  onChange={(e) => onSetAccentColor(e.target.value)}
                  aria-label="Accent brand color"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[10.5px] font-medium text-white">Accent</span>
                <span className="block truncate font-mono text-[9.5px] text-[#888888]">
                  {kit.accentColor || 'Pick color'}
                </span>
              </span>
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#999999]">
              <span>Saved swatches</span>
              <span className="text-[10px] text-[#666666]">
                {selectedLayer ? `Click to apply ${colorApplyTarget}` : 'Click to set primary'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <label
                title="Add a color to your kit"
                className="flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-dashed border-[#3a3a3a] bg-[#090909] px-2 text-[10.5px] font-medium text-[#cccccc] transition-colors hover:border-[#f472b6] hover:text-white"
              >
                <Plus size={12} />
                <span>Add</span>
                <input
                  type="color"
                  value={kit.primaryColor || '#f472b6'}
                  onChange={(e) => onAddCustomColor(e.target.value)}
                  aria-label="Add brand swatch color"
                  className="sr-only"
                />
              </label>

              {kit.colors.map((hex) => (
                <div key={hex} className="group relative">
                  <button
                    type="button"
                    onClick={() =>
                      selectedLayer
                        ? onApplyColorToSelected(hex, colorApplyTarget)
                        : onSetPrimaryColor(hex)
                    }
                    title={selectedLayer ? `Apply ${hex}` : `Set ${hex} as primary`}
                    className="studio-no-focus-ring h-7 w-7 cursor-pointer rounded-lg border border-[#262626] transition-transform hover:scale-105"
                    style={{ backgroundColor: hex }}
                  />
                  <button
                    type="button"
                    onClick={() => onRemoveCustomColor(hex)}
                    aria-label={`Remove ${hex}`}
                    className="studio-no-focus-ring absolute -right-1 -top-1 hidden h-3.5 w-3.5 cursor-pointer place-items-center rounded-full bg-[#141414] text-[#cccccc] ring-1 ring-[#262626] hover:text-white group-hover:grid"
                  >
                    <X size={8} />
                  </button>
                </div>
              ))}
            </div>

            {kit.colors.length === 0 && (
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                <span className="mr-1 text-[10px] text-[#777777]">Quick pick:</span>
                {QUICK_COLOR_SWATCHES.slice(0, 7).map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onAddCustomColor(hex)}
                    title={`Save ${hex} to kit`}
                    className="studio-no-focus-ring h-5 w-5 cursor-pointer rounded-md border border-[#262626] transition-transform hover:scale-110"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Brand Fonts Section (with "Import font from computer..." links matching reference image) */}
        <section ref={fontsSectionRef} className="space-y-3 border-t border-[#262626] pt-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
              <Type size={13} style={{ color: BRAND_THEME.color }} />
              <span>Brand fonts</span>
            </h3>
            <span className="text-[10px] text-[#777777]">
              {liveSync ? 'Live sync' : 'Saved to kit'}
            </span>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-[#cccccc]">Heading font</p>
            {!kit.headingFont && !headingPickerOpen ? (
              <button
                type="button"
                onClick={() => setHeadingPickerOpen(true)}
                className="studio-no-focus-ring flex w-full cursor-pointer items-center justify-between rounded-[10px] border border-dashed border-[#323232] bg-[#090909] px-3 py-2.5 text-left text-[12px] text-[#999999] transition-colors hover:border-[#f472b6] hover:text-white"
              >
                <span>Choose heading font</span>
                <Plus size={13} style={{ color: BRAND_THEME.color }} />
              </button>
            ) : (
              <ModernFontPicker
                selectedFontId={kit.headingFont || fonts[0]?.id || 'Plus Jakarta Sans'}
                fonts={fonts}
                onSelectFont={onSetHeadingFont}
                onUploadClick={onUploadFontClick}
                onDeleteFont={onDeleteCustomFont}
                compact
              />
            )}
            <button
              type="button"
              onClick={onUploadFontClick}
              className="cursor-pointer text-[11px] font-medium text-[#d4d4dc] underline decoration-[#52525b] underline-offset-2 transition hover:text-[#f472b6] hover:decoration-[#f472b6]"
            >
              Import font from computer…
            </button>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-[#cccccc]">Body font</p>
            {!kit.bodyFont && !bodyPickerOpen ? (
              <button
                type="button"
                onClick={() => setBodyPickerOpen(true)}
                className="studio-no-focus-ring flex w-full cursor-pointer items-center justify-between rounded-[10px] border border-dashed border-[#323232] bg-[#090909] px-3 py-2.5 text-left text-[12px] text-[#999999] transition-colors hover:border-[#f472b6] hover:text-white"
              >
                <span>Choose body font</span>
                <Plus size={13} style={{ color: BRAND_THEME.color }} />
              </button>
            ) : (
              <ModernFontPicker
                selectedFontId={kit.bodyFont || fonts[1]?.id || 'Inter'}
                fonts={fonts}
                onSelectFont={onSetBodyFont}
                onUploadClick={onUploadFontClick}
                onDeleteFont={onDeleteCustomFont}
                compact
              />
            )}
            <button
              type="button"
              onClick={onUploadFontClick}
              className="cursor-pointer text-[11px] font-medium text-[#d4d4dc] underline decoration-[#52525b] underline-offset-2 transition hover:text-[#f472b6] hover:decoration-[#f472b6]"
            >
              Import font from computer…
            </button>
          </div>
        </section>

        {/* Logos Section (matches reference image: click to place) */}
        <section className="space-y-2.5 border-t border-[#262626] pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[12px] font-semibold text-white">Logos</h3>
            <span className="text-[10px] text-[#777777]">Click to place</span>
          </div>
          <input
            ref={logoInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={handleLogoUpload}
            className="hidden"
          />
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              title="Upload logo to kit"
              className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-[11px] border border-dashed border-[#3a3a3a] bg-[#090909] text-[#a1a1aa] transition hover:border-[#f472b6] hover:text-white"
            >
              <Upload size={15} />
              <span className="text-[9.5px] font-medium">Upload</span>
            </button>
            {kit.logos.map((logo) => (
              <div
                key={logo.id}
                className="group relative aspect-square overflow-hidden rounded-[11px] border border-[#262626] bg-[#1c1c1c]"
              >
                <button
                  type="button"
                  onClick={() => onPlaceLogo(logo)}
                  title={`Place ${logo.name} on canvas`}
                  className="flex h-full w-full cursor-pointer items-center justify-center p-2 transition hover:bg-[#242424]"
                >
                  <img
                    src={logo.dataUrl}
                    alt={logo.name}
                    className="max-h-full max-w-full object-contain"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveLogo(logo.id)}
                  aria-label={`Remove logo ${logo.name}`}
                  className="absolute right-1 top-1 hidden h-5 w-5 cursor-pointer place-items-center rounded-full bg-black/80 text-white hover:bg-[#ff5577] group-hover:grid"
                >
                  <X size={10} />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Apply to this page button */}
        <div className="border-t border-[#262626] pt-4">
          <button
            type="button"
            disabled={!hasChoices}
            onClick={onApplyKitToPage}
            className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full text-[12.5px] font-semibold text-black shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
            style={{ backgroundColor: BRAND_THEME.color }}
          >
            <Wand2 size={14} />
            <span>Apply to this page</span>
          </button>
        </div>

        {/* JSON Export / Import / Delete Kit (matches reference image) */}
        <section className="space-y-2.5 border-t border-[#262626] pt-4">
          <p className="text-[11px] leading-relaxed text-[#888888]">
            Your kit is a portable JSON file. Back it up or share it with a teammate.
          </p>
          <input
            ref={importKitInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportKitFile}
            className="hidden"
          />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onExportKit}
              className="flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-[#323238] bg-[#1c1c1c] text-[12px] font-medium text-white transition hover:border-[#f472b6]/60 hover:bg-[#242424]"
            >
              <Download size={13} />
              <span>Export</span>
            </button>
            <button
              type="button"
              onClick={() => importKitInputRef.current?.click()}
              className="flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-[#323238] bg-[#1c1c1c] text-[12px] font-medium text-white transition hover:border-[#f472b6]/60 hover:bg-[#242424]"
            >
              <Upload size={13} />
              <span>Import</span>
            </button>
            <button
              type="button"
              onClick={() => onDeleteKit(kit.id)}
              title={kits.length > 1 ? 'Delete this kit' : 'Reset kit'}
              aria-label="Delete kit"
              className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-[10px] border border-[#323238] bg-[#1c1c1c] text-[#a1a1aa] transition hover:border-[#ff5577]/60 hover:bg-[#ff5577]/15 hover:text-[#ff7a96]"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </section>

        {/* Styled Clear Kit Choices Button */}
        {(hasChoices || kit.name.trim()) && (
          <div className="pb-2 pt-1">
            <button
              type="button"
              onClick={onResetKit}
              className="studio-no-focus-ring flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#ff5577]/40 bg-[#ff5577]/10 text-[12.5px] font-semibold text-[#ff8aa3] transition hover:border-[#ff5577]/70 hover:bg-[#ff5577]/20 active:scale-[0.98]"
            >
              <RotateCcw size={13} />
              <span>Clear kit choices</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
