'use client';

import { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Hash,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import {
  FONT_COMBINATIONS,
  TEXT_PRESETS,
  resolveTextBgPillColor,
  type FontCombination,
  type FontPreset,
} from '@/components/bgremove/DesignAssets';
import { DEPTH_TEXT_PRESETS, type DepthTextPreset } from '@/components/bgremove/ElementShelves';
import type { DynamicTextToken, StudioLayer } from '@/lib/studioTypes';

interface TextDrawerProps {
  fonts: FontPreset[];
  selectedTextLayer: StudioLayer | null;
  recentComboIds: string[];
  onAddTextBox: (text: string, fontSizeRatio: number, options?: Partial<StudioLayer>) => void;
  onAddDynamicText: (token: DynamicTextToken) => void;
  onAddFontCombination: (combo: FontCombination) => void;
  onAddDepthText: (preset: DepthTextPreset) => void;
  onUpdateSelectedText: (changes: Partial<StudioLayer>) => void;
  onUploadFontClick: () => void;
  onDeleteCustomFont: (fontId: string) => void;
}

const COMBO_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'social', label: 'Social' },
  { id: 'ecommerce', label: 'Shop' },
  { id: 'neon', label: 'Neon' },
  { id: 'retro', label: 'Retro' },
  { id: 'luxury', label: 'Luxury' },
  { id: 'events', label: 'Events' },
  { id: 'lifestyle', label: 'Cafe & Food' },
];

export default function TextDrawer({
  fonts,
  selectedTextLayer,
  recentComboIds,
  onAddTextBox,
  onAddDynamicText,
  onAddFontCombination,
  onAddDepthText,
  onUpdateSelectedText,
  onUploadFontClick,
  onDeleteCustomFont,
}: TextDrawerProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [formatterOpen, setFormatterOpen] = useState(false);
  const [appsTab, setAppsTab] = useState<'none' | 'depth' | 'fonts'>('none');
  const categoryTrackRef = useRef<HTMLDivElement | null>(null);

  const scrollCategoryTrack = (dir: -1 | 1) => {
    const el = categoryTrackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 140, behavior: 'smooth' });
  };

  const customFonts = useMemo(() => fonts.filter((f) => f.isCustom), [fonts]);

  const filteredCombos = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return FONT_COMBINATIONS.filter((combo) => {
      const catMatch = category === 'all' || combo.category === category;
      const searchMatch =
        !needle ||
        combo.name.toLowerCase().includes(needle) ||
        combo.lines.some(
          (line) =>
            line.text.toLowerCase().includes(needle) ||
            line.fontFamily.toLowerCase().includes(needle)
        );
      return catMatch && searchMatch;
    });
  }, [category, query]);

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

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#262626] p-4">
        <h2 className="text-[15px] font-semibold tracking-tight text-white">Text</h2>
        <label className="mt-3 flex h-9 items-center gap-2 rounded-[10px] border border-[#262626] bg-[#090909] px-3 focus-within:border-[#0099ff]">
          <Search size={14} className="text-[#666666]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search fonts and combinations"
            className="min-w-0 flex-1 bg-transparent text-[12px] text-white outline-none placeholder:text-[#555555]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="text-[#777777] hover:text-white"
            >
              <X size={13} />
            </button>
          )}
        </label>

        {/* Primary Add text box CTA + Quick Style Formatter (matches Image 3) */}
        <div className="mt-3 space-y-2">
          <button
            type="button"
            onClick={() =>
              onAddTextBox('Add a text box', 0.042, {
                fontFamily: 'Inter',
                fontWeight: '600',
              })
            }
            className="flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white text-[12.5px] font-semibold text-black shadow-sm transition hover:bg-white/90 active:scale-[0.98]"
          >
            <Type size={14} />
            <span>Add a text box</span>
          </button>

          <button
            type="button"
            onClick={() => setFormatterOpen((v) => !v)}
            className={`flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-full border text-[12px] font-medium transition ${
              formatterOpen
                ? 'border-[#0099ff] bg-[#0099ff]/15 text-white'
                : 'border-[#262626] bg-[#1c1c1c] text-white hover:border-[#3a3a3a] hover:bg-[#242424]'
            }`}
          >
            <Sparkles size={13} className="text-[#0099ff]" />
            <span>Quick Text &amp; Badges</span>
          </button>
        </div>

        {formatterOpen && (
          <div className="mt-2.5 space-y-2 rounded-[12px] border border-[#262626] bg-[#090909] p-2.5">
            <p className="text-[10px] font-medium uppercase tracking-wider text-[#777777]">
              Promo &amp; CTA pills
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {TEXT_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    onAddTextBox(preset.text, 0.042, {
                      color: preset.color,
                      bgPill: preset.bgPill,
                      fontWeight: preset.fontWeight as StudioLayer['fontWeight'],
                      bold: preset.fontWeight === 'bold' || preset.fontWeight === '900',
                      align: 'center',
                    })
                  }
                  className="cursor-pointer truncate rounded-[8px] border border-[#262626] bg-[#141414] px-2 py-1.5 text-[10.5px] font-semibold text-white transition hover:border-[#0099ff]"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            {selectedTextLayer && (
              <div className="border-t border-[#262626] pt-2">
                <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-[#777777]">
                  Transform selected text
                </p>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSelectedText({
                        text: (selectedTextLayer.text || '').toUpperCase(),
                        uppercase: true,
                      })
                    }
                    className="rounded-full border border-[#262626] bg-[#141414] px-2 py-1 text-[10px] text-white hover:border-[#0099ff]"
                  >
                    UPPERCASE
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSelectedText({
                        text: (selectedTextLayer.text || '').replace(/\b\w/g, (c) =>
                          c.toUpperCase()
                        ),
                        uppercase: false,
                      })
                    }
                    className="rounded-full border border-[#262626] bg-[#141414] px-2 py-1 text-[10px] text-white hover:border-[#0099ff]"
                  >
                    Title Case
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSelectedText({ glow: !selectedTextLayer.glow })
                    }
                    className="rounded-full border border-[#262626] bg-[#141414] px-2 py-1 text-[10px] text-white hover:border-[#0099ff]"
                  >
                    Toggle Glow
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="studio-hover-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        {/* Matching Fonts when searching */}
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
                  className="flex w-full cursor-pointer items-center justify-between rounded-[10px] border border-[#262626] bg-[#1c1c1c] px-3 py-2 text-left text-white hover:border-[#0099ff]"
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

        {/* Default text styles (matches Image 3) */}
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
              className="w-full cursor-pointer rounded-[12px] border border-[#262626] bg-[#1c1c1c] px-3.5 py-2.5 text-left text-[19px] font-extrabold tracking-tight text-white transition hover:border-[#0099ff]/60 hover:bg-[#242424]"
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
              className="w-full cursor-pointer rounded-[12px] border border-[#262626] bg-[#1c1c1c] px-3.5 py-2 text-left text-[14px] font-semibold text-white transition hover:border-[#0099ff]/60 hover:bg-[#242424]"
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
              className="w-full cursor-pointer rounded-[12px] border border-[#262626] bg-[#1c1c1c] px-3.5 py-2 text-left text-[11.5px] font-normal text-[#cccccc] transition hover:border-[#0099ff]/60 hover:bg-[#242424]"
            >
              Add a little bit of body text
            </button>
          </div>
        </div>

        {/* Dynamic text (matches Image 3: Page numbers) */}
        <div>
          <h3 className="mb-2 text-[12px] font-semibold text-white">Dynamic text</h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onAddDynamicText('page-number')}
              className="flex cursor-pointer items-center gap-2.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2.5 text-left transition hover:border-[#0099ff]/60 hover:bg-[#242424]"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-gradient-to-br from-[#0099ff] to-[#6a4cf5] text-[11px] font-bold text-white">
                1/2
              </span>
              <span className="min-w-0 text-[11.5px] font-medium text-white">Page numbers</span>
            </button>
            <button
              type="button"
              onClick={() => onAddDynamicText('page-of-total')}
              className="flex cursor-pointer items-center gap-2.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2.5 text-left transition hover:border-[#0099ff]/60 hover:bg-[#242424]"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] border border-[#262626] bg-[#090909] text-[#0099ff]">
                <Hash size={14} />
              </span>
              <span className="min-w-0 text-[11.5px] font-medium text-white">Page X of Y</span>
            </button>
          </div>
        </div>

        {/* Apps & Custom Fonts (matches Image 3 Apps strip + custom font management) */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[12px] font-semibold text-white">Text Apps &amp; Fonts</h3>
            <button
              type="button"
              onClick={onUploadFontClick}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#0099ff] hover:underline"
            >
              <Upload size={11} /> Upload font
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setAppsTab(appsTab === 'depth' ? 'none' : 'depth')}
              className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-[12px] border p-2 text-center transition ${
                appsTab === 'depth'
                  ? 'border-[#0099ff] bg-[#0099ff]/12'
                  : 'border-[#262626] bg-[#1c1c1c] hover:bg-[#242424]'
              }`}
            >
              <span className="grid h-10 w-10 place-items-center rounded-[10px] bg-gradient-to-br from-[#0099ff] to-[#6a4cf5] text-[15px] font-black text-white shadow">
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
              className="flex cursor-pointer flex-col items-center gap-1.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2 text-center transition hover:border-[#0099ff]/60 hover:bg-[#242424]"
            >
              <span className="grid h-10 w-10 place-items-center rounded-[10px] bg-gradient-to-br from-[#d44df0] to-[#ff5577] text-[13px] font-black text-white shadow">
                Aa
              </span>
              <span className="text-[10.5px] font-medium text-white">GlowCraft</span>
            </button>
            <button
              type="button"
              onClick={() => setAppsTab(appsTab === 'fonts' ? 'none' : 'fonts')}
              className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-[12px] border p-2 text-center transition ${
                appsTab === 'fonts'
                  ? 'border-[#0099ff] bg-[#0099ff]/12'
                  : 'border-[#262626] bg-[#1c1c1c] hover:bg-[#242424]'
              }`}
            >
              <span className="grid h-10 w-10 place-items-center rounded-[10px] bg-gradient-to-br from-[#f59e0b] to-[#ff7a3d] text-[13px] font-black text-black shadow">
                <Plus size={18} />
              </span>
              <span className="text-[10.5px] font-medium text-white">
                My Fonts ({customFonts.length})
              </span>
            </button>
          </div>

          {appsTab === 'depth' && (
            <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-[12px] border border-[#262626] bg-[#090909] p-2.5">
              {DEPTH_TEXT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onAddDepthText(preset)}
                  className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-[10px] border border-[#262626] bg-[#141414] p-2 hover:border-[#0099ff]"
                >
                  <span
                    className="text-[13px] font-black leading-none"
                    style={{
                      color: preset.color,
                      textShadow: `2px 2px 0 ${preset.depthColor}`,
                    }}
                  >
                    {preset.text}
                  </span>
                  <span className="text-[9.5px] text-[#888888]">{preset.name}</span>
                </button>
              ))}
            </div>
          )}

          {appsTab === 'fonts' && (
            <div className="mt-2.5 space-y-2 rounded-[12px] border border-[#262626] bg-[#090909] p-2.5">
              <button
                type="button"
                onClick={onUploadFontClick}
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-dashed border-[#3a3a3a] bg-[#141414] py-2 text-[11px] font-medium text-white hover:border-[#0099ff]"
              >
                <Upload size={12} className="text-[#0099ff]" />
                Upload .ttf, .otf, .woff, .woff2
              </button>
              {customFonts.length === 0 ? (
                <p className="py-2 text-center text-[10.5px] text-[#666666]">
                  No custom fonts uploaded yet.
                </p>
              ) : (
                <div className="space-y-1">
                  {customFonts.map((font) => (
                    <div
                      key={font.id}
                      className="flex items-center justify-between gap-2 rounded-[8px] border border-[#262626] bg-[#141414] px-2.5 py-1.5"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          selectedTextLayer
                            ? onUpdateSelectedText({ fontFamily: font.id })
                            : onAddTextBox(font.label, 0.055, { fontFamily: font.id })
                        }
                        className="min-w-0 flex-1 cursor-pointer truncate text-left text-[12px] text-white hover:text-[#0099ff]"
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

        {/* Recently used combinations (matches Image 3 & 4) */}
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

        {/* Font combinations (matches Image 4 + bgremove FONT_COMBINATIONS) */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[12px] font-semibold text-white">Font combinations</h3>
            <span className="text-[10px] text-[#777777]">{filteredCombos.length}</span>
          </div>

          <div className="relative mb-3 flex items-center gap-1">
            <button
              type="button"
              onClick={() => scrollCategoryTrack(-1)}
              aria-label="Previous categories"
              title="Scroll categories left"
              className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-full border border-[#262626] bg-[#141414] text-[#cccccc] shadow-sm transition hover:border-[#0099ff] hover:text-white"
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
                  className={`shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[10.5px] font-medium transition-colors ${
                    category === cat.id
                      ? 'bg-white text-black'
                      : 'bg-[#1c1c1c] text-[#999999] hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => scrollCategoryTrack(1)}
              aria-label="More font preset categories"
              title="See more preset categories"
              className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-full border border-[#262626] bg-[#141414] text-[#cccccc] shadow-sm transition hover:border-[#0099ff] hover:text-white"
            >
              <ChevronRight size={13} />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {filteredCombos.map((combo) => (
              <ComboCard
                key={combo.id}
                combo={combo}
                onSelect={() => onAddFontCombination(combo)}
              />
            ))}
          </div>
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
      className="group relative flex min-h-[100px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[14px] border border-[#262626] bg-[#1c1c1c] p-3 text-center transition-[border-color,background-color,transform] duration-150 hover:border-[#0099ff]/60 hover:bg-[#242424] active:scale-[0.97]"
    >
      <div className="pointer-events-none flex select-none flex-col items-center justify-center gap-0.5">
        {combo.lines.map((line, i) => (
          <span
            key={i}
            style={{
              fontFamily: line.fontFamily,
              fontSize: `${Math.max(10, Math.round(line.fontSize * 0.44))}px`,
              fontWeight: line.fontWeight,
              fontStyle: line.italic ? 'italic' : 'normal',
              letterSpacing: line.letterSpacing ? `${line.letterSpacing * 0.45}px` : undefined,
              textTransform: line.uppercase ? 'uppercase' : 'none',
              color: line.color,
              WebkitTextStroke:
                line.strokeWidth && line.strokeColor
                  ? `${Math.max(1, Math.round(line.strokeWidth * 0.55))}px ${line.strokeColor}`
                  : undefined,
              textShadow: line.textShadow
                ? line.textShadow
                : line.glow
                  ? `0 0 10px ${line.color}`
                  : line.shadow
                    ? '0 2px 8px rgba(0,0,0,0.8)'
                    : undefined,
              backgroundColor:
                line.bgPill && line.bgPill !== 'none'
                  ? resolveTextBgPillColor(line.bgPill)
                  : undefined,
              padding: line.bgPill && line.bgPill !== 'none' ? '1px 6px' : undefined,
              borderRadius: line.bgPill && line.bgPill !== 'none' ? '6px' : undefined,
            }}
            className="leading-tight transition-transform duration-150 group-hover:scale-105"
          >
            {line.uppercase ? line.text.toUpperCase() : line.text}
          </span>
        ))}
      </div>
    </button>
  );
}
