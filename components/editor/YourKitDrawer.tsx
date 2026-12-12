'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Type,
  UserRound,
  X,
} from 'lucide-react';
import { COLOR_PALETTE, type FontPreset } from '@/components/bgremove/DesignAssets';
import { ModernFontPicker } from '@/components/bgremove/ModernDesignControls';
import { getContrastInk, type StudioLayer } from '@/lib/studioTypes';
import {
  getSavedDisplayName,
  requestDisplayNameEdit,
  VISITOR_PROFILE_UPDATED_EVENT,
} from '@/lib/visitor-profile';
import {
  getKitDisplayName,
  hasAnyKitChoice,
  type UserKit,
} from '@/lib/yourKit';

interface YourKitDrawerProps {
  kit: UserKit;
  liveSync: boolean;
  onLiveSyncChange: (next: boolean) => void;
  fonts: FontPreset[];
  selectedLayer: StudioLayer | null;
  pageBackground: string;
  savedLabel: string | null;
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
  '#0099ff',
  '#6a4cf5',
  '#d44df0',
  '#ff5577',
  '#ff7a3d',
  '#22c55e',
  '#f59e0b',
  '#ffffff',
  '#090909',
  ...COLOR_PALETTE.slice(2, 6),
];

export default function YourKitDrawer({
  kit,
  liveSync,
  onLiveSyncChange,
  fonts,
  selectedLayer,
  pageBackground,
  savedLabel,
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
  const [displayName, setDisplayName] = useState('');
  const [editingKitName, setEditingKitName] = useState(false);
  const [kitNameDraft, setKitNameDraft] = useState(kit.name);
  const [colorApplyTarget, setColorApplyTarget] = useState<'fill' | 'border'>('fill');
  const [headingPickerOpen, setHeadingPickerOpen] = useState(Boolean(kit.headingFont));
  const [bodyPickerOpen, setBodyPickerOpen] = useState(Boolean(kit.bodyFont));

  const colorsSectionRef = useRef<HTMLDivElement>(null);
  const fontsSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const syncName = () => setDisplayName(getSavedDisplayName());
    syncName();
    window.addEventListener(VISITOR_PROFILE_UPDATED_EVENT, syncName);
    return () => window.removeEventListener(VISITOR_PROFILE_UPDATED_EVENT, syncName);
  }, []);

  useEffect(() => {
    if (!editingKitName) setKitNameDraft(kit.name);
  }, [editingKitName, kit.name]);

  useEffect(() => {
    if (kit.headingFont) setHeadingPickerOpen(true);
    if (kit.bodyFont) setBodyPickerOpen(true);
  }, [kit.bodyFont, kit.headingFont]);

  const kitTitle = getKitDisplayName(kit);
  const hasChoices = hasAnyKitChoice(kit);
  const previewBg = kit.backgroundColor || pageBackground || '#141414';
  const previewInk = getContrastInk(previewBg);
  const headingColor = kit.primaryColor || previewInk;
  const accentColor = kit.accentColor || kit.primaryColor || '#0099ff';
  const avatarInitial = displayName ? displayName.slice(0, 1).toUpperCase() : '';
  const allColors = Array.from(
    new Set(
      [kit.primaryColor, kit.accentColor, ...kit.colors].filter((c): c is string => Boolean(c))
    )
  );

  const commitKitName = () => {
    onRenameKit(kitNameDraft.replace(/\s+/g, ' ').trim());
    setEditingKitName(false);
  };

  return (
    <div className="flex h-full flex-col">
      {/* Identity Header: Avatar + Name + Editable Kit Title */}
      <div className="border-b border-[#262626] p-3.5">
        <div className="flex items-center gap-2.5">
          <div
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#262626] text-[13px] font-bold text-white shadow-sm"
            style={{
              background:
                kit.primaryColor && kit.accentColor
                  ? `linear-gradient(135deg, ${kit.primaryColor}, ${kit.accentColor})`
                  : kit.primaryColor || '#1c1c1c',
              color: kit.primaryColor ? getContrastInk(kit.primaryColor) : '#ffffff',
            }}
            aria-hidden="true"
          >
            {avatarInitial || <UserRound size={16} />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1 text-[10.5px] text-[#999999]">
              <span className="truncate font-medium">
                {displayName || 'Your studio'}
              </span>
              <button
                type="button"
                onClick={requestDisplayNameEdit}
                title="Edit your display name"
                aria-label="Edit your display name"
                className="studio-no-focus-ring inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded text-[#777777] transition-colors hover:text-white"
              >
                <Pencil size={10} />
              </button>
            </div>
            {editingKitName ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  commitKitName();
                }}
                className="mt-0.5 flex items-center gap-1"
              >
                <input
                  autoFocus
                  value={kitNameDraft}
                  maxLength={36}
                  onChange={(e) => setKitNameDraft(e.target.value)}
                  onBlur={commitKitName}
                  placeholder="Name your kit (e.g. Acme 2026)"
                  className="studio-no-focus-ring h-6 min-w-0 flex-1 rounded-[7px] border border-[#0099ff] bg-[#090909] px-2 text-[12.5px] font-semibold text-white outline-none placeholder:text-[#666666]"
                />
                <button
                  type="submit"
                  aria-label="Save kit name"
                  className="studio-no-focus-ring grid h-6 w-6 shrink-0 cursor-pointer place-items-center rounded-[7px] bg-white text-black"
                >
                  <Check size={12} />
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-1.5">
                <h2 className="truncate text-[14.5px] font-semibold tracking-tight text-white">
                  {kitTitle}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setKitNameDraft(kit.name);
                    setEditingKitName(true);
                  }}
                  title="Rename your kit"
                  aria-label="Rename your kit"
                  className="studio-no-focus-ring inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-[#777777] transition-colors hover:bg-[#1c1c1c] hover:text-white"
                >
                  <Pencil size={11} />
                </button>
              </div>
            )}
          </div>
        </div>

        {savedLabel && (
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#22c55e]/30 bg-[#22c55e]/10 px-2.5 py-0.5 text-[10.5px] font-medium text-[#22c55e]">
            <Check size={11} />
            <span>{savedLabel}</span>
          </div>
        )}
      </div>

      {/* Scrollable Body */}
      <div className="studio-templates-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-3.5">
        {/* 1. Live Preview Strip — Leads with their choices, or invites first mark */}
        <section aria-label="Your Kit preview">
          {!hasChoices ? (
            <div className="rounded-[14px] border border-dashed border-[#262626] bg-[#090909] p-4 text-center">
              <Sparkles size={16} className="mx-auto text-[#0099ff]" />
              <p className="mt-2 text-[13px] font-medium text-white">
                Make this space yours
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#999999]">
                Pick a font or color to make this yours.
              </p>
              <div className="mt-3 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    colorsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="studio-no-focus-ring cursor-pointer rounded-full border border-[#262626] bg-[#1c1c1c] px-3 py-1 text-[11px] font-medium text-white transition-colors hover:border-[#0099ff]"
                >
                  Pick a color
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHeadingPickerOpen(true);
                    fontsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="studio-no-focus-ring cursor-pointer rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-black transition-colors hover:bg-white/90"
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
                {kit.headingFont ? `${kit.headingFont}` : 'Your headline style'}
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
                  : kit.headingFont
                    ? 'Pair with your body font below'
                    : 'Your colors & fonts live here'}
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

        {/* Live Sync Switch */}
        <div className="flex items-center justify-between rounded-[11px] border border-[#262626] bg-[#141414] px-3 py-2">
          <div className="min-w-0 pr-2">
            <p className="text-[11.5px] font-medium text-white">Live canvas sync</p>
            <p className="text-[10px] text-[#888888]">
              Updates canvas live as you pick
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={liveSync}
            onClick={() => onLiveSyncChange(!liveSync)}
            className={`studio-no-focus-ring relative h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${
              liveSync ? 'bg-[#0099ff]' : 'bg-[#262626]'
            }`}
          >
            <span
              className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                liveSync ? 'translate-x-[18px]' : 'translate-x-[2px]'
              }`}
            />
          </button>
        </div>

        {/* 2. Separated Canvas Background Section (affects ONLY background) */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
              <Palette size={13} className="text-[#0099ff]" />
              <span>Your background</span>
            </h3>
            <span className="text-[10px] text-[#777777]">Canvas only</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <label
              title="Pick custom canvas background"
              className="relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[#262626] bg-gradient-to-tr from-[#0099ff] via-[#d44df0] to-[#22c55e]"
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
                    active ? 'ring-2 ring-[#0099ff] ring-offset-2 ring-offset-[#141414]' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              );
            })}
          </div>
        </section>

        {/* 3. Separated Colors Section (For fonts, borders & shapes) */}
        <section ref={colorsSectionRef} className="space-y-3 border-t border-[#262626] pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[12px] font-semibold text-white">Your colors</h3>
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

          {/* Primary & Accent */}
          <div className="grid grid-cols-2 gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-[#262626] bg-[#1c1c1c] p-2 transition-colors hover:border-[#3a3a3a]">
              <span className="relative h-6 w-6 shrink-0 overflow-hidden rounded-md border border-white/20">
                <span
                  className="block h-full w-full"
                  style={{
                    background:
                      kit.primaryColor ||
                      'linear-gradient(135deg, #262626 45%, #3a3a3a 55%)',
                  }}
                />
                <input
                  type="color"
                  value={kit.primaryColor || '#0099ff'}
                  onChange={(e) => onSetPrimaryColor(e.target.value)}
                  aria-label="Your primary color"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[10.5px] font-medium text-white">
                  Your primary color
                </span>
                <span className="block truncate font-mono text-[9.5px] text-[#888888]">
                  {kit.primaryColor || 'Pick color'}
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-[#262626] bg-[#1c1c1c] p-2 transition-colors hover:border-[#3a3a3a]">
              <span className="relative h-6 w-6 shrink-0 overflow-hidden rounded-md border border-white/20">
                <span
                  className="block h-full w-full"
                  style={{
                    background:
                      kit.accentColor ||
                      'linear-gradient(135deg, #262626 45%, #3a3a3a 55%)',
                  }}
                />
                <input
                  type="color"
                  value={kit.accentColor || '#d44df0'}
                  onChange={(e) => onSetAccentColor(e.target.value)}
                  aria-label="Your accent color"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[10.5px] font-medium text-white">
                  Your accent color
                </span>
                <span className="block truncate font-mono text-[9.5px] text-[#888888]">
                  {kit.accentColor || 'Pick color'}
                </span>
              </span>
            </label>
          </div>

          {/* Add your colors (Saved swatches for fonts, borders, shapes) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#999999]">
              <span>Add your colors</span>
              <span className="text-[10px] text-[#666666]">
                {selectedLayer
                  ? `Click to set ${colorApplyTarget === 'border' ? 'border' : 'color'}`
                  : 'For fonts, borders & shapes'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <label
                title="Add a color to your kit"
                className="flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-dashed border-[#3a3a3a] bg-[#090909] px-2 text-[10.5px] font-medium text-[#cccccc] transition-colors hover:border-[#0099ff] hover:text-white"
              >
                <Plus size={12} />
                <span>Add</span>
                <input
                  type="color"
                  value={kit.primaryColor || '#0099ff'}
                  onChange={(e) => onAddCustomColor(e.target.value)}
                  aria-label="Add your color"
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
                    title={
                      selectedLayer
                        ? `Apply ${hex} to ${colorApplyTarget}`
                        : `Set ${hex} as your primary color`
                    }
                    className="studio-no-focus-ring h-7 w-7 cursor-pointer rounded-lg border border-[#262626] transition-transform hover:scale-105"
                    style={{ backgroundColor: hex }}
                  />
                  <button
                    type="button"
                    onClick={() => onRemoveCustomColor(hex)}
                    aria-label={`Remove ${hex} from your colors`}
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
                    title={`Save ${hex} to your colors`}
                    className="studio-no-focus-ring h-5 w-5 cursor-pointer rounded-md border border-[#262626] transition-transform hover:scale-110"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 4. Your Typography (Live Project Font Propagation) */}
        <section ref={fontsSectionRef} className="space-y-3 border-t border-[#262626] pt-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
              <Type size={13} className="text-[#0099ff]" />
              <span>Your fonts</span>
            </h3>
            <span className="text-[10px] text-[#777777]">
              {liveSync ? 'Shifts project text live' : 'Saved to kit'}
            </span>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-[#cccccc]">Your heading font</p>
            {!kit.headingFont && !headingPickerOpen ? (
              <button
                type="button"
                onClick={() => setHeadingPickerOpen(true)}
                className="studio-no-focus-ring flex w-full cursor-pointer items-center justify-between rounded-[10px] border border-dashed border-[#323232] bg-[#090909] px-3 py-2.5 text-left text-[12px] text-[#999999] transition-colors hover:border-[#0099ff] hover:text-white"
              >
                <span>Pick a font to make this yours.</span>
                <Plus size={13} className="text-[#0099ff]" />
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
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-[#cccccc]">Your body font</p>
            {!kit.bodyFont && !bodyPickerOpen ? (
              <button
                type="button"
                onClick={() => setBodyPickerOpen(true)}
                className="studio-no-focus-ring flex w-full cursor-pointer items-center justify-between rounded-[10px] border border-dashed border-[#323232] bg-[#090909] px-3 py-2.5 text-left text-[12px] text-[#999999] transition-colors hover:border-[#0099ff] hover:text-white"
              >
                <span>Pick a body font to match.</span>
                <Plus size={13} className="text-[#0099ff]" />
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
          </div>
        </section>

        {(hasChoices || kit.name.trim()) && (
          <div className="border-t border-[#262626] pt-3">
            <button
              type="button"
              onClick={onResetKit}
              className="studio-no-focus-ring inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#777777] transition-colors hover:text-[#ff5577]"
            >
              <RotateCcw size={12} />
              <span>Clear kit choices</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
