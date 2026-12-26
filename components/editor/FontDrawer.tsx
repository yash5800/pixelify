'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  FileText,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { FontPreset } from '@/components/bgremove/DesignAssets';
import { ensureFontsLoaded } from '@/lib/lazyFonts';
import { RAIL_THEMES } from '@/lib/studioRailTheme';
import type { StudioLayer } from '@/lib/studioTypes';
import { getKitDisplayName, type UserKit } from '@/lib/yourKit';

interface FontDrawerProps {
  fonts: FontPreset[];
  selectedLayer: StudioLayer | null;
  documentFonts: string[];
  recentFonts: string[];
  activeKit: UserKit;
  onSelectFont: (fontId: string) => void;
  onApplyDocumentStyle: (style: {
    label: string;
    fontFamily: string;
    fontSizeRatio: number;
    fontWeight: StudioLayer['fontWeight'];
    bold: boolean;
  }) => void;
  onOpenBrandKit: () => void;
  onUploadFontClick: () => void;
  onDeleteCustomFont: (fontId: string) => void;
  onClose: () => void;
}

const TEXT_THEME = RAIL_THEMES.text;

const FONT_STYLE_PILLS = [
  { id: 'all', label: 'All' },
  { id: 'script', label: 'Handwriting' },
  { id: 'sans', label: 'Corporate' },
  { id: 'display', label: 'Display' },
  { id: 'serif', label: 'Serif' },
  { id: 'mono', label: 'Mono' },
  { id: 'custom', label: 'My Fonts' },
] as const;

const RECOMMENDED_FONT_IDS = [
  'Plus Jakarta Sans',
  'Inter',
  'DM Sans',
  'Playfair Display',
  'Syne',
  'Space Grotesk',
  'Instrument Serif',
  'Bebas Neue',
  'Fraunces',
  'Montserrat',
];

const DOCUMENT_TEXT_STYLES = [
  {
    id: 'title',
    label: 'Title',
    fontFamily: 'Plus Jakarta Sans',
    fontSizeRatio: 0.088,
    fontWeight: '800' as const,
    bold: true,
    previewSize: 28,
  },
  {
    id: 'subtitle',
    label: 'Subtitle',
    fontFamily: 'Plus Jakarta Sans',
    fontSizeRatio: 0.056,
    fontWeight: '700' as const,
    bold: true,
    previewSize: 20,
  },
  {
    id: 'heading',
    label: 'Heading',
    fontFamily: 'Inter',
    fontSizeRatio: 0.044,
    fontWeight: '700' as const,
    bold: true,
    previewSize: 16,
  },
  {
    id: 'subheading',
    label: 'Subheading',
    fontFamily: 'Inter',
    fontSizeRatio: 0.034,
    fontWeight: '600' as const,
    bold: true,
    previewSize: 14,
  },
  {
    id: 'section',
    label: 'Section header',
    fontFamily: 'Inter',
    fontSizeRatio: 0.026,
    fontWeight: '600' as const,
    bold: true,
    previewSize: 12,
  },
  {
    id: 'body',
    label: 'Body',
    fontFamily: 'Inter',
    fontSizeRatio: 0.024,
    fontWeight: 'normal' as const,
    bold: false,
    previewSize: 11,
  },
];

export default function FontDrawer({
  fonts,
  selectedLayer,
  documentFonts,
  recentFonts,
  activeKit,
  onSelectFont,
  onApplyDocumentStyle,
  onOpenBrandKit,
  onUploadFontClick,
  onDeleteCustomFont,
  onClose,
}: FontDrawerProps) {
  const [tab, setTab] = useState<'font' | 'styles'>('font');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  const activeFontId = selectedLayer?.fontFamily || 'Plus Jakarta Sans';

  // Lazily ensure extra Google Fonts load when viewing the Font drawer
  useEffect(() => {
    ensureFontsLoaded(fonts.filter((f) => !f.isCustom).map((f) => f.id));
  }, [fonts]);

  useEffect(() => {
    if (!filterMenuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!filterRef.current?.contains(e.target as Node)) setFilterMenuOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [filterMenuOpen]);

  const filteredFonts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return fonts.filter((font) => {
      const catMatch =
        category === 'all' ||
        (category === 'custom' ? Boolean(font.isCustom) : font.category === category);
      const qMatch = !needle || font.label.toLowerCase().includes(needle);
      return catMatch && qMatch;
    });
  }, [category, fonts, query]);

  const docFontPresets = useMemo(
    () =>
      documentFonts
        .map((id) => fonts.find((f) => f.id === id))
        .filter((f): f is FontPreset => Boolean(f)),
    [documentFonts, fonts]
  );

  const recommendedPresets = useMemo(
    () =>
      RECOMMENDED_FONT_IDS.map((id) => fonts.find((f) => f.id === id)).filter(
        (f): f is FontPreset => Boolean(f)
      ),
    [fonts]
  );

  const recentPresets = useMemo(
    () =>
      recentFonts
        .map((id) => fonts.find((f) => f.id === id))
        .filter((f): f is FontPreset => Boolean(f))
        .slice(0, 6),
    [fonts, recentFonts]
  );

  const renderFontRow = (font: FontPreset, keyPrefix: string) => {
    const selected = activeFontId === font.id;
    return (
      <div
        key={`${keyPrefix}-${font.id}`}
        className={`group flex items-center justify-between gap-2 rounded-[10px] px-2.5 py-2 transition-colors ${
          selected ? '' : 'hover:bg-[#1c1c1c]'
        }`}
        style={
          selected
            ? { backgroundColor: TEXT_THEME.softBg, border: `1px solid ${TEXT_THEME.border}` }
            : { border: '1px solid transparent' }
        }
      >
        <button
          type="button"
          onClick={() => onSelectFont(font.id)}
          className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 text-left"
        >
          <span
            className="truncate text-[14px] text-white"
            style={{ fontFamily: font.css }}
          >
            {font.label}
          </span>
          {selected && <Check size={14} className="shrink-0" style={{ color: TEXT_THEME.color }} />}
        </button>
        {font.isCustom && (
          <button
            type="button"
            onClick={() => onDeleteCustomFont(font.id)}
            title={`Delete ${font.label}`}
            aria-label={`Delete custom font ${font.label}`}
            className="grid h-6 w-6 shrink-0 cursor-pointer place-items-center rounded-md text-[#888888] opacity-0 transition hover:bg-[#ff5577]/20 hover:text-[#ff5577] group-hover:opacity-100"
          >
            <Trash2 size={12} />
          </button>
        )}
      </div>
    );
  };

  const showCuratedSections = !query.trim() && category === 'all';

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pb-2 pt-3.5">
        <h2 className="text-[15px] font-semibold tracking-tight text-white">Font</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Font panel"
          className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-white"
        >
          <X size={16} />
        </button>
      </div>

      {/* Tabs: Font | Text styles */}
      <div className="grid grid-cols-2 border-b border-[#262626]">
        {([
          { id: 'font' as const, label: 'Font' },
          { id: 'styles' as const, label: 'Text styles' },
        ]).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`relative cursor-pointer py-2.5 text-[12.5px] font-semibold transition-colors ${
                active ? 'text-white' : 'text-[#888888] hover:text-white'
              }`}
            >
              {item.label}
              {active && (
                <span
                  className="absolute inset-x-0 bottom-0 h-[2px] rounded-full"
                  style={{ backgroundColor: TEXT_THEME.color }}
                />
              )}
            </button>
          );
        })}
      </div>

      {tab === 'font' ? (
        <>
          {/* Search + Category Pills */}
          <div className="space-y-2.5 border-b border-[#262626] p-3.5">
            <div ref={filterRef} className="relative flex items-center gap-1.5">
              <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-[10px] border border-[#262626] bg-[#090909] px-2.5 transition-colors focus-within:border-[#a855f7]">
                <Search size={14} className="shrink-0 text-[#888888]" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder='Try "Playfair" or "Inter"'
                  className="studio-no-focus-ring min-w-0 flex-1 border-0 bg-transparent text-[12.5px] text-white outline-none placeholder:text-[#666666]"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear font search"
                    className="cursor-pointer text-[#888888] hover:text-white"
                  >
                    <X size={13} />
                  </button>
                )}
              </label>
              <button
                type="button"
                onClick={() => setFilterMenuOpen((v) => !v)}
                aria-label="Filter fonts by style"
                className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-[10px] border border-[#262626] bg-[#1c1c1c] text-[#cccccc] transition-colors hover:border-[#a855f7]/60 hover:text-white"
              >
                <SlidersHorizontal size={14} />
              </button>
              {filterMenuOpen && (
                <div className="studio-popover origin-top-right absolute right-0 top-[calc(100%+6px)] z-40 w-44 rounded-[12px] border border-[#303036] bg-[#16161a] p-1">
                  {FONT_STYLE_PILLS.map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => {
                        setCategory(pill.id);
                        setFilterMenuOpen(false);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-[8px] px-2.5 py-1.5 text-left text-[12px] transition-colors ${
                        category === pill.id
                          ? 'bg-[#1c1c1c] font-semibold text-white'
                          : 'text-[#a1a1aa] hover:bg-[#1c1c1c] hover:text-white'
                      }`}
                    >
                      <span>{pill.label}</span>
                      {category === pill.id && (
                        <Check size={12} style={{ color: TEXT_THEME.color }} />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex gap-1.5 overflow-x-auto py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {FONT_STYLE_PILLS.map((pill) => {
                const active = category === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setCategory(pill.id)}
                    className={`shrink-0 cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-transparent text-white'
                        : 'border-[#262626] bg-[#1c1c1c] text-[#a1a1aa] hover:text-white'
                    }`}
                    style={
                      active
                        ? { backgroundColor: TEXT_THEME.softBg, borderColor: TEXT_THEME.border }
                        : undefined
                    }
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Font Lists */}
          <div className="studio-hover-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-3.5">
            {showCuratedSections ? (
              <>
                {docFontPresets.length > 0 && (
                  <section>
                    <h3 className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-semibold text-white">
                      <FileText size={13} style={{ color: TEXT_THEME.color }} />
                      <span>Document fonts</span>
                    </h3>
                    <div className="space-y-0.5">
                      {docFontPresets.map((f) => renderFontRow(f, 'doc'))}
                    </div>
                  </section>
                )}

                {recentPresets.length > 0 && (
                  <section>
                    <h3 className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-semibold text-white">
                      <Clock size={13} className="text-[#999999]" />
                      <span>Recently used</span>
                    </h3>
                    <div className="space-y-0.5">
                      {recentPresets.map((f) => renderFontRow(f, 'recent'))}
                    </div>
                  </section>
                )}

                <section>
                  <h3 className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-semibold text-white">
                    <Sparkles size={13} style={{ color: TEXT_THEME.color }} />
                    <span>Recommended fonts</span>
                  </h3>
                  <div className="space-y-0.5">
                    {recommendedPresets.map((f) => renderFontRow(f, 'rec'))}
                  </div>
                </section>

                <section className="border-t border-[#262626] pt-4">
                  <h3 className="mb-1.5 text-[11.5px] font-semibold text-[#999999]">
                    All fonts ({fonts.length})
                  </h3>
                  <div className="space-y-0.5">
                    {fonts.map((f) => renderFontRow(f, 'all'))}
                  </div>
                </section>
              </>
            ) : (
              <section>
                <div className="mb-2 flex items-center justify-between text-[11px] text-[#888888]">
                  <span>{filteredFonts.length} fonts found</span>
                  {(query || category !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        setCategory('all');
                      }}
                      className="cursor-pointer hover:text-white"
                      style={{ color: TEXT_THEME.color }}
                    >
                      Reset
                    </button>
                  )}
                </div>
                {filteredFonts.length === 0 ? (
                  <div className="rounded-[12px] border border-dashed border-[#262626] bg-[#090909] p-5 text-center text-[11.5px] text-[#777777]">
                    No matching fonts. Upload a custom font below.
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    {filteredFonts.map((f) => renderFontRow(f, 'filt'))}
                  </div>
                )}
              </section>
            )}
          </div>

          {/* Sticky Upload a Font Footer */}
          <div className="border-t border-[#262626] bg-[#141414] p-3">
            <button
              type="button"
              onClick={onUploadFontClick}
              className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full text-[12.5px] font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98]"
              style={{ backgroundColor: TEXT_THEME.color }}
            >
              <Upload size={14} />
              <span>Upload a font</span>
            </button>
          </div>
        </>
      ) : (
        <div className="studio-hover-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-3.5">
          {/* Brand Kit Fonts Block */}
          <section className="rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[12.5px] font-semibold text-white">
                {getKitDisplayName(activeKit)}
              </span>
              <button
                type="button"
                onClick={onOpenBrandKit}
                className="cursor-pointer text-[11.5px] font-medium hover:underline"
                style={{ color: RAIL_THEMES.brand.color }}
              >
                Edit
              </button>
            </div>
            {activeKit.headingFont || activeKit.bodyFont ? (
              <div className="mt-2.5 space-y-1.5">
                {activeKit.headingFont && (
                  <button
                    type="button"
                    onClick={() => onSelectFont(activeKit.headingFont!)}
                    className="flex w-full cursor-pointer items-center justify-between rounded-[9px] border border-[#262626] bg-[#141414] px-3 py-2 text-left text-white hover:border-[#f472b6]"
                  >
                    <span className="truncate text-[13px] font-bold" style={{ fontFamily: activeKit.headingFont }}>
                      {activeKit.headingFont}
                    </span>
                    <span className="text-[10px] text-[#888888]">Heading</span>
                  </button>
                )}
                {activeKit.bodyFont && (
                  <button
                    type="button"
                    onClick={() => onSelectFont(activeKit.bodyFont!)}
                    className="flex w-full cursor-pointer items-center justify-between rounded-[9px] border border-[#262626] bg-[#141414] px-3 py-2 text-left text-white hover:border-[#f472b6]"
                  >
                    <span className="truncate text-[12.5px]" style={{ fontFamily: activeKit.bodyFont }}>
                      {activeKit.bodyFont}
                    </span>
                    <span className="text-[10px] text-[#888888]">Body</span>
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenBrandKit}
                className="mt-2.5 flex h-9 w-full cursor-pointer items-center justify-center rounded-[9px] border border-dashed border-[#3a3a3a] bg-[#141414] text-[11.5px] font-medium text-[#d4d4dc] transition hover:border-[#f472b6] hover:text-white"
              >
                + Add your brand fonts in Your Kit
              </button>
            )}
          </section>

          {/* Document Styles List */}
          <section className="space-y-1.5">
            <h3 className="flex items-center gap-1.5 px-1 text-[11.5px] font-semibold text-white">
              <FileText size={13} style={{ color: TEXT_THEME.color }} />
              <span>Document styles</span>
            </h3>
            <div className="space-y-1">
              {DOCUMENT_TEXT_STYLES.map((style) => (
                <button
                  key={style.id}
                  type="button"
                  onClick={() =>
                    onApplyDocumentStyle({
                      label: style.label,
                      fontFamily: style.fontFamily,
                      fontSizeRatio: style.fontSizeRatio,
                      fontWeight: style.fontWeight,
                      bold: style.bold,
                    })
                  }
                  className="flex w-full cursor-pointer items-center justify-between rounded-[11px] border border-[#262626] bg-[#1c1c1c] px-3.5 py-2.5 text-left text-white transition hover:border-[#a855f7]/60 hover:bg-[#242424]"
                >
                  <span
                    style={{
                      fontFamily: style.fontFamily,
                      fontSize: `${style.previewSize}px`,
                      fontWeight: style.fontWeight,
                    }}
                    className="leading-tight"
                  >
                    {style.label}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
