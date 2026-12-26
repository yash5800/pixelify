'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Hash,
  Plus,
  Search,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import {
  FONT_COMBINATIONS,
  resolveTextBgPillColor,
  type FontCombination,
  type FontPreset,
} from '@/components/bgremove/DesignAssets';
import type { StudioDepthTextPreset } from '@/lib/depthTextCatalog';
import { COMBO_CATEGORIES } from '@/lib/fontCombinationsCatalog';
import { ensureFontsLoaded } from '@/lib/lazyFonts';
import { RAIL_THEMES } from '@/lib/studioRailTheme';
import type { DynamicTextToken, StudioLayer } from '@/lib/studioTypes';

const TEXT_THEME = RAIL_THEMES.text;
const COMBO_BATCH_SIZE = 18;

interface TextDrawerProps {
  fonts: FontPreset[];
  selectedTextLayer: StudioLayer | null;
  recentComboIds: string[];
  onAddTextBox: (text: string, fontSizeRatio: number, options?: Partial<StudioLayer>) => void;
  onAddDynamicText: (token: DynamicTextToken) => void;
  onAddFontCombination: (combo: FontCombination) => void;
  onAddDepthText: (preset: StudioDepthTextPreset) => void;
  onOpenDepthTextDrawer?: () => void;
  onUpdateSelectedText: (changes: Partial<StudioLayer>) => void;
  onUploadFontClick: () => void;
  onDeleteCustomFont: (fontId: string) => void;
}

export default function TextDrawer({
  fonts,
  selectedTextLayer,
  recentComboIds,
  onAddTextBox,
  onAddDynamicText,
  onAddFontCombination,
  onAddDepthText,
  onOpenDepthTextDrawer,
  onUpdateSelectedText,
  onUploadFontClick,
  onDeleteCustomFont,
}: TextDrawerProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [appsTab, setAppsTab] = useState<'none' | 'fonts'>('none');
  const [visibleCount, setVisibleCount] = useState(COMBO_BATCH_SIZE);

  const categoryTrackRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const scrollCategoryTrack = (dir: -1 | 1) => {
    categoryTrackRef.current?.scrollBy({ left: dir * 140, behavior: 'smooth' });
  };

  const customFonts = useMemo(() => fonts.filter((f) => f.isCustom), [fonts]);

  const filteredCombos = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return FONT_COMBINATIONS.filter((combo) => {
      const catMatch = category === 'all' || combo.category === category;
      const searchMatch =
        !needle ||
        combo.name.toLowerCase().includes(needle) ||
        combo.category.toLowerCase().includes(needle) ||
        combo.lines.some(
          (line) =>
            line.text.toLowerCase().includes(needle) ||
            line.fontFamily.toLowerCase().includes(needle)
        );
      return catMatch && searchMatch;
    });
  }, [category, query]);

  // Reset batch when filter/search changes
  useEffect(() => {
    setVisibleCount(COMBO_BATCH_SIZE);
  }, [category, query]);

  const displayedCombos = useMemo(
    () => filteredCombos.slice(0, visibleCount),
    [filteredCombos, visibleCount]
  );

  // Lazy-load Google Fonts only for currently visible combinations
  useEffect(() => {
    const families = new Set<string>();
    displayedCombos.forEach((combo) =>
      combo.lines.forEach((line) => families.add(line.fontFamily))
    );
    if (families.size > 0) ensureFontsLoaded(Array.from(families));
  }, [displayedCombos]);

  // IntersectionObserver for progressive infinite lazy loading of combinations
  useEffect(() => {
    const sentinel = sentinelRef.current;
    const root = scrollRef.current;
    if (!sentinel || visibleCount >= filteredCombos.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) =>
            Math.min(filteredCombos.length, prev + COMBO_BATCH_SIZE)
          );
        }
      },
      { root, rootMargin: '180px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [filteredCombos.length, visibleCount]);

  const recentCombos = useMemo(
    () =>
      recentComboIds
        .map((id) => FONT_COMBINATIONS.find((c) => c.id === id))
        .filter((c): c is FontCombination => Boolean(c))
        .slice(0, 4),
    [recentComboIds]
  );

  const matchingFonts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    return fonts.filter((f) => f.label.toLowerCase().includes(needle)).slice(0, 8);
  }, [fonts, query]);

  const hasMoreCombos = visibleCount < filteredCombos.length;

  return (
    <div className="flex h-full flex-col">
      {/* Top Search & Primary Actions — clean single-box search, no "Text" title above */}
      <div className="border-b border-[#262626] p-3.5">
        <label className="flex h-9 items-center gap-2 rounded-[10px] border border-[#262626] bg-[#090909] px-2.5 transition-colors focus-within:border-[#a855f7]">
          <Search size={14} className="shrink-0 text-[#888888]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search fonts and combinations"
            className="studio-no-focus-ring min-w-0 flex-1 border-0 bg-transparent text-[12.5px] text-white outline-none placeholder:text-[#666666]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="cursor-pointer text-[#888888] hover:text-white"
            >
              <X size={13} />
            </button>
          )}
        </label>

        <div className="mt-3">
          <button
            type="button"
            onClick={() =>
              onAddTextBox('Add a text box', 0.042, {
                fontFamily: 'Inter',
                fontWeight: '600',
              })
            }
            className="flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-full text-[12.5px] font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98]"
            style={{ backgroundColor: TEXT_THEME.color }}
          >
            <Type size={14} />
            <span>Add a text box</span>
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div
        ref={scrollRef}
        className="studio-hover-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-3.5"
      >
        {/* Matching Fonts */}
        {matchingFonts.length > 0 && (
          <div>
            <p className="mb-2 text-[11px] font-semibold text-[#999999]">Matching fonts</p>
            <div className="space-y-1">
              {matchingFonts.map((font) => (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => {
                    if (selectedTextLayer) {
                      onUpdateSelectedText({ fontFamily: font.id });
                    } else {
                      onAddTextBox(font.label, 0.055, { fontFamily: font.id, bold: true });
                    }
                  }}
                  className="flex w-full cursor-pointer items-center justify-between rounded-[10px] border border-[#262626] bg-[#1c1c1c] px-3 py-2 text-left text-white hover:border-[#a855f7]"
                >
                  <span className="truncate text-[13px]" style={{ fontFamily: font.css }}>
                    {font.label}
                  </span>
                  <span className="text-[10px] uppercase text-[#777777]">
                    {selectedTextLayer ? 'Apply' : 'Add'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Default text styles */}
        <div>
          <h3 className="mb-2 text-[12px] font-semibold text-white">Default text styles</h3>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() =>
                onAddTextBox('Add a heading', 0.072, {
                  fontFamily: 'Plus Jakarta Sans',
                  fontWeight: '800',
                  bold: true,
                })
              }
              className="w-full cursor-pointer rounded-[12px] border border-[#262626] bg-[#1c1c1c] px-3.5 py-2.5 text-left text-[19px] font-extrabold tracking-tight text-white transition hover:border-[#a855f7]/60 hover:bg-[#242424]"
            >
              Add a heading
            </button>
            <button
              type="button"
              onClick={() =>
                onAddTextBox('Add a subheading', 0.044, {
                  fontFamily: 'Plus Jakarta Sans',
                  fontWeight: '600',
                  bold: true,
                })
              }
              className="w-full cursor-pointer rounded-[12px] border border-[#262626] bg-[#1c1c1c] px-3.5 py-2 text-left text-[14px] font-semibold text-white transition hover:border-[#a855f7]/60 hover:bg-[#242424]"
            >
              Add a subheading
            </button>
            <button
              type="button"
              onClick={() =>
                onAddTextBox('Add a little bit of body text', 0.026, {
                  fontFamily: 'Inter',
                  fontWeight: 'normal',
                  bold: false,
                })
              }
              className="w-full cursor-pointer rounded-[12px] border border-[#262626] bg-[#1c1c1c] px-3.5 py-2 text-left text-[11.5px] font-normal text-[#cccccc] transition hover:border-[#a855f7]/60 hover:bg-[#242424]"
            >
              Add a little bit of body text
            </button>
          </div>
        </div>

        {/* Dynamic text */}
        <div>
          <h3 className="mb-2 text-[12px] font-semibold text-white">Dynamic text</h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onAddDynamicText('page-number')}
              className="flex cursor-pointer items-center gap-2.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2.5 text-left transition hover:border-[#a855f7]/60 hover:bg-[#242424]"
            >
              <span
                className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] text-[11px] font-bold text-white"
                style={{ background: 'linear-gradient(135deg, #a855f7, #6366f1)' }}
              >
                1/2
              </span>
              <span className="min-w-0 text-[11.5px] font-medium text-white">Page numbers</span>
            </button>
            <button
              type="button"
              onClick={() => onAddDynamicText('page-of-total')}
              className="flex cursor-pointer items-center gap-2.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2.5 text-left transition hover:border-[#a855f7]/60 hover:bg-[#242424]"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] border border-[#262626] bg-[#090909]" style={{ color: TEXT_THEME.color }}>
                <Hash size={14} />
              </span>
              <span className="min-w-0 text-[11.5px] font-medium text-white">Page X of Y</span>
            </button>
          </div>
        </div>

        {/* Text Apps & My Fonts (consolidated — NO redundant duplicate Upload font link!) */}
        <div>
          <h3 className="mb-2 text-[12px] font-semibold text-white">Text Apps &amp; My Fonts</h3>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onOpenDepthTextDrawer?.()}
              className="flex cursor-pointer flex-col items-center gap-1.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2 text-center transition hover:border-[#a855f7]/60 hover:bg-[#242424]"
            >
              <span className="grid h-10 w-10 place-items-center rounded-[10px] bg-gradient-to-br from-[#a855f7] to-[#6366f1] text-[15px] font-black text-white shadow">
                3D
              </span>
              <span className="text-[10.5px] font-medium text-white">DepthText</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onAddTextBox('NEON', 0.075, {
                  fontFamily: 'Orbitron',
                  fontWeight: '900',
                  bold: true,
                  color: '#00ff85',
                  glow: true,
                  uppercase: true,
                  align: 'center',
                })
              }
              className="flex cursor-pointer flex-col items-center gap-1.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2 text-center transition hover:border-[#a855f7]/60 hover:bg-[#242424]"
            >
              <span className="grid h-10 w-10 place-items-center rounded-[10px] bg-gradient-to-br from-[#d44df0] to-[#ff5577] text-[13px] font-black text-white shadow">
                Aa
              </span>
              <span className="text-[10.5px] font-medium text-white">GlowCraft</span>
            </button>
            <button
              type="button"
              onClick={() => setAppsTab(appsTab === 'fonts' ? 'none' : 'fonts')}
              className="flex cursor-pointer flex-col items-center gap-1.5 rounded-[12px] border p-2 text-center transition"
              style={
                appsTab === 'fonts'
                  ? { borderColor: TEXT_THEME.color, backgroundColor: TEXT_THEME.softBg }
                  : { borderColor: '#262626', backgroundColor: '#1c1c1c' }
              }
            >
              <span className="grid h-10 w-10 place-items-center rounded-[10px] bg-gradient-to-br from-[#f59e0b] to-[#ff7a3d] text-[13px] font-black text-black shadow">
                <Plus size={18} />
              </span>
              <span className="text-[10.5px] font-medium text-white">
                My Fonts{customFonts.length > 0 ? ` (${customFonts.length})` : ''}
              </span>
            </button>
          </div>

          {appsTab === 'fonts' && (
            <div className="studio-popover mt-2.5 space-y-2.5 rounded-[12px] border border-[#a855f7]/40 bg-[#0d0b14] p-3">
              <button
                type="button"
                onClick={onUploadFontClick}
                className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full text-[12px] font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98]"
                style={{ backgroundColor: TEXT_THEME.color }}
              >
                <Upload size={14} />
                <span>Upload font (.ttf, .otf, .woff2)</span>
              </button>
              {customFonts.length === 0 ? (
                <p className="py-1.5 text-center text-[11px] text-[#999999]">
                  No custom fonts yet — upload one to use across your designs.
                </p>
              ) : (
                <div className="space-y-1">
                  {customFonts.map((font) => (
                    <div
                      key={font.id}
                      className="flex items-center justify-between gap-2 rounded-[9px] border border-[#262626] bg-[#141414] px-2.5 py-1.5"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          selectedTextLayer
                            ? onUpdateSelectedText({ fontFamily: font.id })
                            : onAddTextBox(font.label, 0.055, { fontFamily: font.id })
                        }
                        className="min-w-0 flex-1 cursor-pointer truncate text-left text-[12.5px] text-white hover:text-[#c084fc]"
                        style={{ fontFamily: font.css }}
                      >
                        {font.label}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCustomFont(font.id)}
                        aria-label={`Delete font ${font.label}`}
                        title="Delete custom font"
                        className="grid h-6 w-6 shrink-0 cursor-pointer place-items-center rounded text-[#888888] hover:bg-[#ff5577]/20 hover:text-[#ff5577]"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Recently used combinations */}
        {recentCombos.length > 0 && (
          <div>
            <h3 className="mb-2 text-[12px] font-semibold text-white">Recently used</h3>
            <div className="grid grid-cols-2 gap-2">
              {recentCombos.map((combo) => (
                <ComboCard
                  key={`recent-${combo.id}`}
                  combo={combo}
                  onSelect={() => onAddFontCombination(combo)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Font combinations (300+ curated pairings, lazy-loaded in batches of 18) */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[12px] font-semibold text-white">Font combinations</h3>
            <span className="text-[10.5px] text-[#888888]">
              {displayedCombos.length} / {filteredCombos.length}
            </span>
          </div>

          <div className="relative mb-3 flex items-center gap-1">
            <button
              type="button"
              onClick={() => scrollCategoryTrack(-1)}
              aria-label="Previous categories"
              className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-full border border-[#262626] bg-[#141414] text-[#cccccc] transition hover:border-[#a855f7] hover:text-white"
            >
              <ChevronLeft size={13} />
            </button>
            <div
              ref={categoryTrackRef}
              className="flex min-w-0 flex-1 gap-1 overflow-x-auto scroll-smooth py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {COMBO_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className="shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[10.5px] font-medium transition-colors"
                  style={
                    category === cat.id
                      ? { backgroundColor: TEXT_THEME.color, color: '#ffffff' }
                      : { backgroundColor: '#1c1c1c', color: '#999999' }
                  }
                >
                  {cat.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => scrollCategoryTrack(1)}
              aria-label="Next categories"
              className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-full border border-[#262626] bg-[#141414] text-[#cccccc] transition hover:border-[#a855f7] hover:text-white"
            >
              <ChevronRight size={13} />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {displayedCombos.map((combo) => (
              <ComboCard
                key={combo.id}
                combo={combo}
                onSelect={() => onAddFontCombination(combo)}
              />
            ))}
          </div>

          {/* Progressive Lazy Load Sentinel + Fallback Button */}
          {hasMoreCombos && (
            <div ref={sentinelRef} className="mt-3 flex justify-center">
              <button
                type="button"
                onClick={() =>
                  setVisibleCount((prev) =>
                    Math.min(filteredCombos.length, prev + COMBO_BATCH_SIZE)
                  )
                }
                className="cursor-pointer rounded-full border border-[#323238] bg-[#1c1c1c] px-4 py-1.5 text-[11px] font-medium text-[#d4d4dc] transition hover:border-[#a855f7] hover:text-white"
              >
                Load more ({filteredCombos.length - visibleCount} left)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ComboCard({
  combo,
  onSelect,
}: {
  combo: FontCombination;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      title={`Add ${combo.name}`}
      style={{ background: combo.cardBg || '#1c1c1c' }}
      className="group relative flex h-[108px] w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[14px] border border-[#2e2e36] px-2 py-2.5 text-center transition-[border-color,transform] duration-150 hover:border-[#a855f7] active:scale-[0.97]"
    >
      <div className="pointer-events-none flex max-h-full w-full select-none flex-col items-center justify-center gap-0.5 transition-transform duration-150 group-hover:scale-[1.04]">
        {combo.lines.map((line, i) => {
          const scaledSize = Math.max(9, Math.min(24, Math.round(line.fontSize * 0.48)));
          const hasBg = Boolean(line.bgPill && line.bgPill !== 'none');
          return (
            <span
              key={i}
              style={{
                fontFamily: `'${line.fontFamily}', sans-serif`,
                fontSize: `${scaledSize}px`,
                fontWeight: line.fontWeight,
                fontStyle: line.italic ? 'italic' : 'normal',
                textDecoration: line.underline ? 'underline' : undefined,
                letterSpacing: line.letterSpacing
                  ? `${Math.min(2.5, line.letterSpacing * 0.4)}px`
                  : undefined,
                textTransform: line.uppercase ? 'uppercase' : 'none',
                color: line.color,
                WebkitTextStroke:
                  line.strokeWidth && line.strokeColor
                    ? `${Math.max(0.75, line.strokeWidth * 0.45)}px ${line.strokeColor}`
                    : undefined,
                textShadow: line.textShadow
                  ? line.textShadow
                  : line.glow
                    ? `0 0 10px ${line.color}`
                    : line.shadow
                      ? '0 2px 8px rgba(0,0,0,0.8)'
                      : undefined,
                backgroundColor: hasBg ? resolveTextBgPillColor(line.bgPill) : undefined,
                padding: hasBg ? '1px 6px' : undefined,
                borderRadius: hasBg ? '5px' : undefined,
              }}
              className="max-w-full break-words leading-[1.08]"
            >
              {line.uppercase ? line.text.toUpperCase() : line.text}
            </span>
          );
        })}
      </div>
    </button>
  );
}
