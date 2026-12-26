'use client';

import { useMemo, useState } from 'react';
import { Palette, Pipette, Plus, Search, X } from 'lucide-react';
import { RAIL_THEMES } from '@/lib/studioRailTheme';
import { getKitDisplayName, type UserKit } from '@/lib/yourKit';

export type ColorDrawerTarget = 'text' | 'fill' | 'bg' | 'stroke' | 'page-bg';

interface ColorDrawerProps {
  target: ColorDrawerTarget;
  currentColor: string;
  currentGradient?: string;
  designColors: string[];
  activeKit: UserKit;
  onSelectColor: (hex: string) => void;
  onSelectGradient?: (gradient: string) => void;
  onClearColor?: () => void;
  onOpenBrandKit: () => void;
  onClose: () => void;
}

const SOLID_COLORS: { hex: string; name: string }[] = [
  { hex: '#000000', name: 'black' },
  { hex: '#404040', name: 'charcoal dark gray' },
  { hex: '#737373', name: 'gray grey' },
  { hex: '#a3a3a3', name: 'silver light gray' },
  { hex: '#d4d4d4', name: 'platinum' },
  { hex: '#e5e5e5', name: 'off white' },
  { hex: '#ffffff', name: 'white' },
  { hex: '#ef4444', name: 'red crimson' },
  { hex: '#fb7185', name: 'coral rose' },
  { hex: '#ec4899', name: 'pink hot' },
  { hex: '#e879f9', name: 'orchid magenta' },
  { hex: '#a855f7', name: 'purple violet' },
  { hex: '#7c3aed', name: 'indigo deep purple' },
  { hex: '#4f46e5', name: 'royal indigo' },
  { hex: '#0ea5e9', name: 'sky blue' },
  { hex: '#0099ff', name: 'electric blue' },
  { hex: '#06b6d4', name: 'cyan aqua' },
  { hex: '#14b8a6', name: 'teal' },
  { hex: '#2563eb', name: 'blue cobalt' },
  { hex: '#1d4ed8', name: 'navy blue' },
  { hex: '#1e1b4b', name: 'midnight blue' },
  { hex: '#22c55e', name: 'green emerald' },
  { hex: '#84cc16', name: 'lime green' },
  { hex: '#a3e635', name: 'acid lime neon' },
  { hex: '#facc15', name: 'yellow gold' },
  { hex: '#f59e0b', name: 'amber orange' },
  { hex: '#f97316', name: 'orange tangerine' },
  { hex: '#ea580c', name: 'burnt orange' },
  // Extra row revealed by "See all"
  { hex: '#7f1d1d', name: 'maroon dark red' },
  { hex: '#831843', name: 'burgundy wine' },
  { hex: '#3b0764', name: 'plum dark purple' },
  { hex: '#0c4a6e', name: 'deep ocean blue' },
  { hex: '#064e3b', name: 'forest green' },
  { hex: '#78350f', name: 'brown espresso' },
  { hex: '#fef3c7', name: 'cream beige warm' },
];

const GRADIENT_PRESETS: { value: string; name: string }[] = [
  { value: 'linear-gradient(135deg, #000000 0%, #525252 100%)', name: 'obsidian' },
  { value: 'linear-gradient(135deg, #334155 0%, #cbd5e1 100%)', name: 'chrome slate' },
  { value: 'linear-gradient(135deg, #84cc16 0%, #22c55e 100%)', name: 'lime mint green' },
  { value: 'linear-gradient(135deg, #78350f 0%, #f59e0b 100%)', name: 'bronze gold' },
  { value: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 55%, #f59e0b 100%)', name: 'sunset purple' },
  { value: 'linear-gradient(135deg, #0ea5e9 0%, #1e1b4b 100%)', name: 'deep sky blue' },
  { value: 'linear-gradient(135deg, #0099ff 0%, #a855f7 100%)', name: 'electric violet' },
  { value: 'linear-gradient(135deg, #ff5577 0%, #fb923c 100%)', name: 'coral flame' },
  { value: 'linear-gradient(135deg, #00ff85 0%, #0ea5e9 100%)', name: 'neon mint aqua' },
  { value: 'linear-gradient(135deg, #f472b6 0%, #c084fc 100%)', name: 'cotton candy pink' },
  { value: 'linear-gradient(135deg, #facc15 0%, #ef4444 100%)', name: 'solar yellow red' },
  { value: 'linear-gradient(135deg, #0f172a 0%, #3b0764 100%)', name: 'midnight plum' },
  { value: 'linear-gradient(135deg, #14b8a6 0%, #2563eb 100%)', name: 'ocean teal blue' },
  { value: 'linear-gradient(135deg, #fef3c7 0%, #fecdd3 100%)', name: 'pastel peach blush' },
];

const TITLES: Record<ColorDrawerTarget, string> = {
  text: 'Text color',
  fill: 'Fill color',
  bg: 'Background fill',
  stroke: 'Border color',
  'page-bg': 'Page background',
};

export default function ColorDrawer({
  target,
  currentColor,
  currentGradient,
  designColors,
  activeKit,
  onSelectColor,
  onSelectGradient,
  onClearColor,
  onOpenBrandKit,
  onClose,
}: ColorDrawerProps) {
  const [query, setQuery] = useState('');
  const [showAllSolids, setShowAllSolids] = useState(false);
  const [showAllGradients, setShowAllGradients] = useState(false);
  const canEyedrop = typeof window !== 'undefined' && 'EyeDropper' in window;
  const brandColors = useMemo(
    () =>
      Array.from(
        new Set(
          [activeKit.primaryColor, activeKit.accentColor, ...activeKit.colors].filter(
            (c): c is string => Boolean(c)
          )
        )
      ),
    [activeKit]
  );

  const filteredSolids = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? SOLID_COLORS.filter((c) => c.name.includes(q) || c.hex.toLowerCase().includes(q))
      : showAllSolids
        ? SOLID_COLORS
        : SOLID_COLORS.slice(0, 28);
    return list;
  }, [query, showAllSolids]);

  const filteredGradients = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? GRADIENT_PRESETS.filter((g) => g.name.includes(q) || g.value.toLowerCase().includes(q))
      : showAllGradients
        ? GRADIENT_PRESETS
        : GRADIENT_PRESETS.slice(0, 7);
    return list;
  }, [query, showAllGradients]);

  const handleEyedropper = async () => {
    try {
      const EyeDropperCtor = (window as unknown as {
        EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
      }).EyeDropper;
      if (!EyeDropperCtor) return;
      const eye = new EyeDropperCtor();
      const res = await eye.open();
      if (res?.sRGBHex) onSelectColor(res.sRGBHex);
    } catch {
      /* user canceled eyedropper */
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#262626] px-4 py-3.5">
        <h2 className="text-[15px] font-semibold tracking-tight text-white">{TITLES[target]}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Color panel"
          className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-white"
        >
          <X size={16} />
        </button>
      </div>

      {/* Body */}
      <div className="studio-hover-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-3.5">
        {/* Search */}
        <label className="flex h-9 items-center gap-2 rounded-[10px] border border-[#262626] bg-[#090909] px-2.5 transition-colors focus-within:border-[#f472b6]">
          <Search size={14} className="shrink-0 text-[#888888]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Try "blue" or "#0099ff"'
            className="studio-no-focus-ring min-w-0 flex-1 border-0 bg-transparent text-[12.5px] text-white outline-none placeholder:text-[#666666]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear color search"
              className="cursor-pointer text-[#888888] hover:text-white"
            >
              <X size={13} />
            </button>
          )}
        </label>

        {/* Active Picker Row */}
        <section className="space-y-2.5">
          <h3 className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
            <Palette size={13} style={{ color: RAIL_THEMES.brand.color }} />
            <span>{TITLES[target]}</span>
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <label
              title="Pick custom color"
              className="relative grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-white/20"
              style={{
                background:
                  'conic-gradient(#ff3b30, #ff9500, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff3b30)',
              }}
            >
              <span className="grid h-5 w-5 place-items-center rounded-full bg-white text-black shadow-sm">
                <Plus size={12} />
              </span>
              <input
                type="color"
                value={currentColor.startsWith('#') ? currentColor : '#0099ff'}
                onChange={(e) => onSelectColor(e.target.value)}
                aria-label="Custom color picker"
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>

            {canEyedrop && (
              <button
                type="button"
                onClick={() => void handleEyedropper()}
                title="Pick color from screen"
                aria-label="Eyedropper"
                className="grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-[#323232] bg-[#1c1c1c] text-white transition hover:border-white"
              >
                <Pipette size={14} />
              </button>
            )}

            {(target === 'bg' || target === 'stroke') && onClearColor && (
              <button
                type="button"
                onClick={onClearColor}
                title="No color / Transparent"
                className="relative grid h-9 w-9 cursor-pointer place-items-center overflow-hidden rounded-full border border-[#3a3a3a] bg-[#090909] text-[10px] font-medium text-[#cccccc] hover:border-white"
              >
                <span className="h-[1.5px] w-10 rotate-45 bg-[#ff5577]" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onSelectColor(currentColor)}
              title={`Current: ${currentColor}`}
              className="h-9 w-9 rounded-full border border-white/25 ring-2 ring-white ring-offset-2 ring-offset-[#141414]"
              style={{ background: currentGradient || currentColor || '#ffffff' }}
            />
          </div>
          {currentColor.startsWith('#') && (
            <p className="font-mono text-[10.5px] uppercase text-[#888888]">{currentColor}</p>
          )}
        </section>

        {/* Colors in this design */}
        {designColors.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-[11.5px] font-semibold text-[#b4b4bc]">Colors in this design</h3>
            <div className="flex flex-wrap gap-2">
              {designColors.slice(0, 14).map((hex) => {
                const active =
                  !currentGradient && currentColor.toLowerCase() === hex.toLowerCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onSelectColor(hex)}
                    title={hex}
                    className={`h-8 w-8 cursor-pointer rounded-full border border-white/15 transition-transform hover:scale-110 ${
                      active ? 'ring-2 ring-white ring-offset-2 ring-offset-[#141414]' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
            </div>
          </section>
        )}

        {/* Brand Kit Colors */}
        <section className="space-y-2 border-t border-[#262626] pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[12px] font-semibold text-white">
              {getKitDisplayName(activeKit)}
            </h3>
            <button
              type="button"
              onClick={onOpenBrandKit}
              className="cursor-pointer text-[11.5px] font-medium hover:underline"
              style={{ color: RAIL_THEMES.brand.color }}
            >
              Edit
            </button>
          </div>
          {brandColors.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {brandColors.map((hex) => {
                const active =
                  !currentGradient && currentColor.toLowerCase() === hex.toLowerCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onSelectColor(hex)}
                    title={`Brand color ${hex}`}
                    className={`h-8 w-8 cursor-pointer rounded-full border border-white/15 transition-transform hover:scale-110 ${
                      active ? 'ring-2 ring-white ring-offset-2 ring-offset-[#141414]' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenBrandKit}
              className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-[#3a3a3a] bg-[#090909] text-[12px] font-medium text-[#d4d4dc] transition hover:border-[#f472b6] hover:text-white"
            >
              <Plus size={13} />
              <span>Add your brand colors</span>
            </button>
          )}
        </section>

        {/* Default solid colors (7-col grid) */}
        <section className="space-y-2.5 border-t border-[#262626] pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[12px] font-semibold text-white">Default solid colors</h3>
            {!query && (
              <button
                type="button"
                onClick={() => setShowAllSolids((v) => !v)}
                className="cursor-pointer text-[11px] font-medium text-[#999999] hover:text-white"
              >
                {showAllSolids ? 'Show less' : 'See all'}
              </button>
            )}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {filteredSolids.map((swatch) => {
              const active =
                !currentGradient && currentColor.toLowerCase() === swatch.hex.toLowerCase();
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  onClick={() => onSelectColor(swatch.hex)}
                  title={`${swatch.hex} (${swatch.name})`}
                  className={`aspect-square w-full cursor-pointer rounded-full border border-white/15 transition-transform hover:scale-110 ${
                    active ? 'ring-2 ring-white ring-offset-2 ring-offset-[#141414]' : ''
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              );
            })}
          </div>
        </section>

        {/* Default gradient colors (7-col grid) */}
        {onSelectGradient && target !== 'stroke' && target !== 'bg' && (
          <section className="space-y-2.5 border-t border-[#262626] pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[12px] font-semibold text-white">Default gradient colors</h3>
              {!query && (
                <button
                  type="button"
                  onClick={() => setShowAllGradients((v) => !v)}
                  className="cursor-pointer text-[11px] font-medium text-[#999999] hover:text-white"
                >
                  {showAllGradients ? 'Show less' : 'See all'}
                </button>
              )}
            </div>
            <div className="grid grid-cols-7 gap-2">
              {filteredGradients.map((g, i) => {
                const active = currentGradient === g.value;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onSelectGradient(g.value)}
                    title={g.name}
                    className={`aspect-square w-full cursor-pointer rounded-full border border-white/15 transition-transform hover:scale-110 ${
                      active ? 'ring-2 ring-white ring-offset-2 ring-offset-[#141414]' : ''
                    }`}
                    style={{ background: g.value }}
                  />
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
