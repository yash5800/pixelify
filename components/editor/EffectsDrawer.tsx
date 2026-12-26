'use client';

import { Sparkles, X } from 'lucide-react';
import {
  DEFAULT_DEPTH_ANGLE,
  DEPTH_DIRECTION_PRESETS,
  MAX_DEPTH_PX,
  type DepthStyle,
} from '@/lib/depthText';
import type { StudioLayer } from '@/lib/studioTypes';

const DEPTH_STYLES: { id: DepthStyle; label: string }[] = [
  { id: 'solid', label: 'Solid' },
  { id: 'fade', label: 'Fade' },
  { id: 'stepped', label: 'Stepped' },
  { id: 'outline', label: 'Outline' },
  { id: 'rainbow', label: 'Rainbow' },
];

interface EffectsDrawerProps {
  layer: StudioLayer;
  onUpdate: (changes: Partial<StudioLayer>, commit?: boolean) => void;
  onClose: () => void;
}

interface EffectPreset {
  id: string;
  label: string;
  previewStyle: React.CSSProperties;
  changes: Partial<StudioLayer>;
}

const BASIC_STYLE_PRESETS: EffectPreset[] = [
  {
    id: 'none',
    label: 'None',
    previewStyle: { color: '#ffffff' },
    changes: {
      shadow: false,
      glow: false,
      depth: 0,
      depthFade: false,
      depthEndColor: undefined,
      depthLayerColors: undefined,
      depthStyle: 'solid',
      hollowFace: false,
      strokeWidth: 0,
      strokeColor: undefined,
      textShadow: undefined,
      bgPill: 'none',
    },
  },
  {
    id: 'shadow',
    label: 'Shadow',
    previewStyle: { color: '#ffffff', textShadow: '3px 3px 6px rgba(0,0,0,0.85)' },
    changes: { shadow: true, glow: false, textShadow: '4px 4px 10px rgba(0,0,0,0.75)' },
  },
  {
    id: 'lift',
    label: 'Lift',
    previewStyle: { color: '#ffffff', textShadow: '0 6px 14px rgba(0,0,0,0.9)' },
    changes: { shadow: true, glow: false, textShadow: '0 10px 24px rgba(0,0,0,0.85)' },
  },
  {
    id: 'hollow',
    label: 'Hollow',
    previewStyle: { color: 'transparent', WebkitTextStroke: '1.5px #ffffff' },
    changes: { strokeColor: '#ffffff', strokeWidth: 2, textShadow: undefined, glow: false },
  },
  {
    id: 'splice',
    label: 'Splice',
    previewStyle: { color: '#ffffff', WebkitTextStroke: '1px #38bdf8', textShadow: '3px 3px 0 #38bdf8' },
    changes: { strokeColor: '#38bdf8', strokeWidth: 1.5, textShadow: '4px 4px 0 #38bdf8' },
  },
  {
    id: 'echo',
    label: 'Echo',
    previewStyle: { color: '#ffffff', textShadow: '3px 2px 0 rgba(255,255,255,0.4), 6px 4px 0 rgba(255,255,255,0.18)' },
    changes: { textShadow: '4px 3px 0 rgba(168,85,247,0.55), 8px 6px 0 rgba(168,85,247,0.28)' },
  },
  {
    id: 'glitch',
    label: 'Glitch',
    previewStyle: { color: '#ffffff', textShadow: '2px 0 0 #00f5ff, -2px 0 0 #ff2e63' },
    changes: { textShadow: '3px 0 0 #00f5ff, -3px 0 0 #ff2e63' },
  },
  {
    id: 'neon',
    label: 'Neon',
    previewStyle: { color: '#ff77e9', textShadow: '0 0 8px #ff77e9, 0 0 18px #c084fc' },
    changes: { glow: true, color: '#ff77e9', textShadow: '0 0 12px #ff77e9, 0 0 28px #c084fc' },
  },
  {
    id: 'background',
    label: 'Background',
    previewStyle: { color: '#0a0a0a', background: '#facc15', padding: '2px 6px', borderRadius: '4px' },
    changes: { bgPill: '#facc15', color: '#0a0a0a' },
  },
];

// Matches attached Image 4 ("Advanced" 3-column grid)
const ADVANCED_EFFECTS: EffectPreset[] = [
  {
    id: 'neon-lights',
    label: 'Neon Lights',
    previewStyle: { color: '#ffd6fb', textShadow: '0 0 8px #f472b6, 0 0 16px #e879f9' },
    changes: { color: '#ffd6fb', glow: true, textShadow: '0 0 10px #f472b6, 0 0 24px #e879f9' },
  },
  {
    id: 'tv-static',
    label: 'TV Static',
    previewStyle: { color: '#2e1065', textShadow: '-2px 0 0 #00f5ff, 2px 0 0 #ff2e63, 0 2px 0 #a855f7' },
    changes: { color: '#f8fafc', textShadow: '-3px 0 0 #00f5ff, 3px 0 0 #ff2e63, 0 3px 0 #7c3aed' },
  },
  {
    id: '70s',
    label: '70s',
    previewStyle: { color: '#fbbf24', textShadow: '2px 2px 0 #b45309, 4px 4px 0 #78350f' },
    changes: { color: '#fbbf24', textShadow: '3px 3px 0 #b45309, 6px 6px 0 #78350f', depth: 4, depthColor: '#78350f' },
  },
  {
    id: 'sci-fi',
    label: 'Sci-fi',
    previewStyle: { color: '#ecfccb', textShadow: '0 0 10px #84cc16, 0 0 20px #22c55e' },
    changes: { color: '#ecfccb', glow: true, textShadow: '0 0 14px #84cc16, 0 0 28px #22c55e' },
  },
  {
    id: 'screenprint',
    label: 'Screenprint',
    previewStyle: { color: '#ffffff', WebkitTextStroke: '1px #be185d', textShadow: '2px 2px 0 #ec4899, 4px 4px 0 #f9a8d4' },
    changes: { color: '#ffffff', strokeColor: '#be185d', strokeWidth: 1.5, textShadow: '3px 3px 0 #ec4899, 6px 6px 0 #f9a8d4' },
  },
  {
    id: 'western',
    label: 'Western',
    previewStyle: { color: '#fb923c', WebkitTextStroke: '1px #7c2d12', textShadow: '2px 2px 0 #451a03' },
    changes: { color: '#fb923c', strokeColor: '#7c2d12', strokeWidth: 1.5, textShadow: '3px 3px 0 #451a03' },
  },
  {
    id: 'graffiti',
    label: 'Graffiti',
    previewStyle: { color: '#dcfce7', WebkitTextStroke: '2px #14532d', textShadow: '3px 3px 0 #052e16' },
    changes: { color: '#dcfce7', strokeColor: '#14532d', strokeWidth: 2.5, textShadow: '4px 4px 0 #052e16' },
  },
  {
    id: 'bubble',
    label: 'Bubble',
    previewStyle: { color: '#38bdf8', WebkitTextStroke: '2px #0c4a6e', textShadow: '0 3px 0 #075985' },
    changes: { color: '#38bdf8', strokeColor: '#0c4a6e', strokeWidth: 2.5, textShadow: '0 4px 0 #075985' },
  },
  {
    id: 'aerobics',
    label: 'Aerobics',
    previewStyle: { color: '#f5d0fe', textShadow: '0 0 8px #f472b6, 0 0 18px #c084fc' },
    changes: { color: '#f5d0fe', glow: true, italic: true, textShadow: '0 0 12px #f472b6, 0 0 26px #c084fc' },
  },
  {
    id: 'arcade',
    label: 'Arcade',
    previewStyle: { color: '#4ade80', textShadow: '2px 2px 0 #166534, 0 0 10px rgba(74,222,128,0.6)' },
    changes: { color: '#4ade80', textShadow: '3px 3px 0 #166534, 0 0 12px rgba(74,222,128,0.75)' },
  },
  {
    id: 'cosmic',
    label: 'Cosmic',
    previewStyle: { color: '#ffffff', textShadow: '0 0 10px #818cf8, 0 0 20px #6366f1' },
    changes: { color: '#ffffff', glow: true, textShadow: '0 0 14px #818cf8, 0 0 28px #4f46e5' },
  },
  {
    id: 'pixel',
    label: 'Pixel',
    previewStyle: { color: '#7e22ce', textShadow: '2px 0 0 #22d3ee, -2px 0 0 #f472b6' },
    changes: { color: '#e9d5ff', textShadow: '3px 0 0 #22d3ee, -3px 0 0 #f472b6' },
  },
];

export default function EffectsDrawer({ layer, onUpdate, onClose }: EffectsDrawerProps) {
  const isText = layer.kind === 'text';

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#262626] px-4 py-3.5">
        <h2 className="text-[15px] font-semibold tracking-tight text-white">Effects</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Effects panel"
          className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-white"
        >
          <X size={16} />
        </button>
      </div>

      <div className="studio-hover-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-3.5">
        {isText ? (
          <>
            {/* Basic Style Grid */}
            <section className="space-y-2">
              <h3 className="text-[12px] font-semibold text-white">Style</h3>
              <div className="grid grid-cols-3 gap-2">
                {BASIC_STYLE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onUpdate(preset.changes, true)}
                    className="flex cursor-pointer flex-col items-center gap-1.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2 text-center transition hover:border-[#a855f7]/60 hover:bg-[#242424] active:scale-[0.97]"
                  >
                    <span className="grid h-12 w-full place-items-center overflow-hidden rounded-[8px] bg-[#111114]">
                      <span
                        className="select-none text-[18px] font-black leading-none"
                        style={preset.previewStyle}
                      >
                        Ag
                      </span>
                    </span>
                    <span className="w-full truncate text-[10.5px] font-medium text-[#e5e5e5]">
                      {preset.label}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* 3D Depth Extrusion Controls */}
            <section className="space-y-3 rounded-[12px] border border-[#262626] bg-[#090909] p-3">
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="font-medium text-white">3D Depth extrusion</span>
                <span className="font-mono text-[#a855f7]">{layer.depth || 0}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={MAX_DEPTH_PX}
                step={1}
                value={layer.depth || 0}
                onChange={(e) => onUpdate({ depth: Number(e.target.value) }, false)}
                className="w-full cursor-pointer accent-[#a855f7]"
              />

              {(layer.depth || 0) > 0 && (
                <>
                  {/* Style chips */}
                  <div className="space-y-1.5 pt-1">
                    <span className="block text-[10.5px] font-medium text-[#a1a1aa]">Style</span>
                    <div className="grid grid-cols-5 gap-1">
                      {DEPTH_STYLES.map((style) => {
                        const active = (layer.depthStyle || 'solid') === style.id;
                        return (
                          <button
                            key={style.id}
                            type="button"
                            onClick={() =>
                              onUpdate(
                                {
                                  depthStyle: style.id,
                                  depthFade: style.id === 'fade' ? true : layer.depthFade,
                                },
                                true
                              )
                            }
                            className={`cursor-pointer rounded-[7px] border py-1 text-[10px] font-medium transition ${
                              active
                                ? 'border-[#a855f7] bg-[#a855f7]/20 text-white'
                                : 'border-[#262626] bg-[#16161a] text-[#a1a1aa] hover:border-[#3f3f46] hover:text-white'
                            }`}
                          >
                            {style.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Color & Gradient Ramp */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <label className="flex items-center justify-between gap-2 rounded-[8px] border border-[#262626] bg-[#16161a] px-2 py-1.5 text-[10.5px] text-[#d4d4d8]">
                      <span>Start</span>
                      <input
                        type="color"
                        value={
                          /^#[0-9a-f]{6}$/i.test(layer.depthColor || '')
                            ? layer.depthColor
                            : '#3f3f46'
                        }
                        onChange={(e) => onUpdate({ depthColor: e.target.value }, false)}
                        className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 rounded-[8px] border border-[#262626] bg-[#16161a] px-2 py-1.5 text-[10.5px] text-[#d4d4d8]">
                      <span>End</span>
                      <input
                        type="color"
                        value={
                          /^#[0-9a-f]{6}$/i.test(layer.depthEndColor || '')
                            ? layer.depthEndColor
                            : '#0f172a'
                        }
                        onChange={(e) => onUpdate({ depthEndColor: e.target.value }, false)}
                        className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                    </label>
                  </div>
                  {layer.depthEndColor && (
                    <button
                      type="button"
                      onClick={() => onUpdate({ depthEndColor: undefined }, true)}
                      className="cursor-pointer text-[10px] text-[#a1a1aa] underline-offset-2 hover:text-white hover:underline"
                    >
                      Clear end color ramp
                    </button>
                  )}

                  {/* Direction presets + angle slider */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="font-medium text-[#a1a1aa]">Direction</span>
                      <span className="font-mono text-[#d4d4d8]">
                        {Math.round(layer.depthAngle ?? DEFAULT_DEPTH_ANGLE)}°
                      </span>
                    </div>
                    <div className="grid grid-cols-8 gap-1">
                      {DEPTH_DIRECTION_PRESETS.map((dir) => {
                        const active =
                          Math.abs((layer.depthAngle ?? DEFAULT_DEPTH_ANGLE) - dir.angle) < 2;
                        return (
                          <button
                            key={dir.angle}
                            type="button"
                            title={dir.title}
                            onClick={() => onUpdate({ depthAngle: dir.angle }, true)}
                            className={`cursor-pointer rounded-[6px] border py-1 text-[11px] leading-none transition ${
                              active
                                ? 'border-[#a855f7] bg-[#a855f7]/20 text-white'
                                : 'border-[#262626] bg-[#16161a] text-[#a1a1aa] hover:border-[#3f3f46] hover:text-white'
                            }`}
                          >
                            {dir.label}
                          </button>
                        );
                      })}
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      step={5}
                      value={Math.round(layer.depthAngle ?? DEFAULT_DEPTH_ANGLE)}
                      onChange={(e) => onUpdate({ depthAngle: Number(e.target.value) }, false)}
                      className="w-full cursor-pointer accent-[#a855f7]"
                    />
                  </div>

                  {/* Fade & Hollow face toggles */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onUpdate({ depthFade: !layer.depthFade }, true)}
                      className={`cursor-pointer rounded-[8px] border py-1.5 text-[10.5px] font-medium transition ${
                        layer.depthFade
                          ? 'border-[#a855f7] bg-[#a855f7]/20 text-white'
                          : 'border-[#262626] bg-[#16161a] text-[#a1a1aa] hover:text-white'
                      }`}
                    >
                      Fade back
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const nextHollow = !layer.hollowFace;
                        onUpdate(
                          {
                            hollowFace: nextHollow,
                            ...(nextHollow && !layer.strokeWidth
                              ? { strokeWidth: 1.75, strokeColor: layer.strokeColor || layer.color }
                              : {}),
                          },
                          true
                        );
                      }}
                      className={`cursor-pointer rounded-[8px] border py-1.5 text-[10.5px] font-medium transition ${
                        layer.hollowFace
                          ? 'border-[#a855f7] bg-[#a855f7]/20 text-white'
                          : 'border-[#262626] bg-[#16161a] text-[#a1a1aa] hover:text-white'
                      }`}
                    >
                      Hollow face
                    </button>
                  </div>
                </>
              )}
            </section>

            {/* Shape: Curve */}
            <section className="space-y-2.5 border-t border-[#262626] pt-4">
              <h3 className="text-[12px] font-semibold text-white">Shape</h3>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onUpdate({ textCurve: 0 }, true)}
                  className={`flex h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-[12px] border transition ${
                    !layer.textCurve
                      ? 'border-[#a855f7] bg-[#a855f7]/15 text-white'
                      : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:bg-[#242424]'
                  }`}
                >
                  <span className="text-[13px] font-bold">ABCD</span>
                  <span className="text-[10.5px]">None</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdate({ textCurve: layer.textCurve ? layer.textCurve : 45 }, true)}
                  className={`flex h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-[12px] border transition ${
                    layer.textCurve
                      ? 'border-[#a855f7] bg-[#a855f7]/15 text-white'
                      : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:bg-[#242424]'
                  }`}
                >
                  <span className="text-[13px] font-bold tracking-widest">⌒</span>
                  <span className="text-[10.5px]">Curve</span>
                </button>
              </div>
              {Boolean(layer.textCurve) && (
                <div className="space-y-1.5 rounded-[12px] border border-[#262626] bg-[#090909] p-3">
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="font-medium text-white">Curve angle</span>
                    <span className="font-mono text-[#a855f7]">{layer.textCurve}°</span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={5}
                    value={layer.textCurve || 0}
                    onChange={(e) => onUpdate({ textCurve: Number(e.target.value) }, false)}
                    className="w-full cursor-pointer accent-[#a855f7]"
                  />
                </div>
              )}
            </section>

            {/* Advanced 3-col visual grid (matches Image 4) */}
            <section className="space-y-2.5 border-t border-[#262626] pt-4">
              <h3 className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
                <Sparkles size={13} className="text-[#a855f7]" />
                <span>Advanced</span>
              </h3>
              <div className="grid grid-cols-3 gap-2">
                {ADVANCED_EFFECTS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onUpdate(preset.changes, true)}
                    className="flex cursor-pointer flex-col items-center gap-1.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2 text-center transition hover:border-[#a855f7]/60 hover:bg-[#242424] active:scale-[0.97]"
                  >
                    <span className="grid h-12 w-full place-items-center overflow-hidden rounded-[8px] bg-[#111114]">
                      <span
                        className="select-none text-[18px] font-black leading-none"
                        style={preset.previewStyle}
                      >
                        Ag
                      </span>
                    </span>
                    <span className="w-full truncate text-[10.5px] font-medium text-[#e5e5e5]">
                      {preset.label}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </>
        ) : (
          <section className="space-y-3">
            <h3 className="text-[12px] font-semibold text-white">Layer Effects</h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdate({ shadow: !layer.shadow }, true)}
                className={`cursor-pointer rounded-[12px] border py-3 text-[12px] font-semibold transition ${
                  layer.shadow
                    ? 'border-[#38bdf8] bg-[#38bdf8]/15 text-[#38bdf8]'
                    : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:text-white'
                }`}
              >
                Drop Shadow
              </button>
              <button
                type="button"
                onClick={() => onUpdate({ glow: !layer.glow }, true)}
                className={`cursor-pointer rounded-[12px] border py-3 text-[12px] font-semibold transition ${
                  layer.glow
                    ? 'border-[#38bdf8] bg-[#38bdf8]/15 text-[#38bdf8]'
                    : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:text-white'
                }`}
              >
                Neon Glow
              </button>
            </div>
            <div className="rounded-[12px] border border-[#262626] bg-[#090909] p-3">
              <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
                <span className="font-medium text-white">Corner radius</span>
                <span className="font-mono text-[#38bdf8]">{layer.borderRadius || 0}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={120}
                step={2}
                value={layer.borderRadius || 0}
                onChange={(e) => onUpdate({ borderRadius: Number(e.target.value) }, false)}
                className="w-full cursor-pointer accent-[#38bdf8]"
              />
            </div>
          </section>
        )}

        <div className="border-t border-[#262626] pt-3">
          <button
            type="button"
            onClick={() =>
              onUpdate(
                {
                  shadow: false,
                  glow: false,
                  depth: 0,
                  textCurve: 0,
                  strokeWidth: 0,
                  strokeColor: undefined,
                  textShadow: undefined,
                  bgPill: 'none',
                },
                true
              )
            }
            className="flex h-9 w-full cursor-pointer items-center justify-center rounded-full border border-[#323232] bg-[#1c1c1c] text-[12px] font-medium text-[#d4d4dc] transition hover:border-[#ff5577]/60 hover:bg-[#ff5577]/12 hover:text-[#ff8aa3]"
          >
            Reset all effects
          </button>
        </div>
      </div>
    </div>
  );
}
