'use client';

import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import ToggleSwitch from './ToggleSwitch';
import { ANIMATION_CLASS, type ElementAnimation } from '@/components/bgremove/elementSpecs';
import type { StudioLayer } from '@/lib/studioTypes';

interface AnimateDrawerProps {
  selectedLayer: StudioLayer | null;
  onUpdateLayerAnimation: (changes: {
    animation?: ElementAnimation;
    appearOnClick?: boolean;
    animationDurationMs?: number;
    animationDirection?: 'up' | 'down' | 'left' | 'right';
  }) => void;
  onApplyToAllLayers: (animation?: ElementAnimation) => void;
  onClose: () => void;
}

interface AnimCard {
  id: ElementAnimation;
  label: string;
  group: 'suggested' | 'basic' | 'dynamic';
  glyph: string;
  accent: string;
}

const ANIMATION_CARDS: AnimCard[] = [
  // Suggested (matches Image 3 order)
  { id: 'typewriter', label: 'Typewriter', group: 'suggested', glyph: 'AB|C', accent: '#a855f7' },
  { id: 'ascend', label: 'Ascend', group: 'suggested', glyph: 'ABC↑', accent: '#8b5cf6' },
  { id: 'shift', label: 'Shift', group: 'suggested', glyph: 'ABᶜ', accent: '#7c3aed' },
  { id: 'merge', label: 'Merge', group: 'suggested', glyph: '→AB←', accent: '#a855f7' },
  { id: 'block', label: 'Block', group: 'suggested', glyph: '[ABC]', accent: '#9333ea' },
  { id: 'burst', label: 'Burst', group: 'suggested', glyph: 'AB*C', accent: '#c084fc' },
  { id: 'bounce', label: 'Bounce', group: 'suggested', glyph: 'A∩BC', accent: '#a855f7' },
  { id: 'roll', label: 'Roll', group: 'suggested', glyph: '↻ABC', accent: '#8b5cf6' },
  { id: 'skate', label: 'Skate', group: 'suggested', glyph: 'ABC/', accent: '#7c3aed' },
  // Basic
  { id: 'fade', label: 'Fade', group: 'basic', glyph: 'Abc', accent: '#38bdf8' },
  { id: 'rise', label: 'Rise', group: 'basic', glyph: '▲ABC', accent: '#38bdf8' },
  { id: 'pan', label: 'Pan', group: 'basic', glyph: '⟶AB', accent: '#38bdf8' },
  { id: 'slide', label: 'Slide', group: 'basic', glyph: '⇒ABC', accent: '#38bdf8' },
  { id: 'pop', label: 'Pop', group: 'basic', glyph: '•AB•', accent: '#38bdf8' },
  { id: 'zoom', label: 'Zoom', group: 'basic', glyph: '⊕ABC', accent: '#38bdf8' },
  // Dynamic / Emphasis
  { id: 'float', label: 'Float', group: 'dynamic', glyph: '≈AB≈', accent: '#22c55e' },
  { id: 'breathe', label: 'Breathe', group: 'dynamic', glyph: '◎AB', accent: '#22c55e' },
  { id: 'pulse', label: 'Pulse', group: 'dynamic', glyph: '◉AB', accent: '#22c55e' },
  { id: 'spin', label: 'Spin', group: 'dynamic', glyph: '⟳AB', accent: '#f59e0b' },
  { id: 'tumble', label: 'Tumble', group: 'dynamic', glyph: '⤵AB', accent: '#f59e0b' },
  { id: 'wiggle', label: 'Wiggle', group: 'dynamic', glyph: '∼AB∼', accent: '#fb923c' },
  { id: 'blink', label: 'Blink', group: 'dynamic', glyph: '✦AB', accent: '#ec4899' },
];

export default function AnimateDrawer({
  selectedLayer,
  onUpdateLayerAnimation,
  onApplyToAllLayers,
  onClose,
}: AnimateDrawerProps) {
  const [tab, setTab] = useState<'page' | 'layer'>(selectedLayer ? 'layer' : 'page');
  const [hoveredId, setHoveredId] = useState<ElementAnimation | null>(null);
  const currentAnim = selectedLayer?.animation;
  const appearOnClick = Boolean(selectedLayer?.appearOnClick);
  const durationMs = selectedLayer?.animationDurationMs ?? 700;

  const renderSection = (title: string, group: AnimCard['group']) => {
    const items = ANIMATION_CARDS.filter((c) => c.group === group);
    return (
      <section className="space-y-2">
        <h3 className="text-[12px] font-semibold text-white">{title}</h3>
        <div className="grid grid-cols-3 gap-2">
          {items.map((card) => {
            const active = currentAnim === card.id;
            const previewAnim = hoveredId === card.id ? ANIMATION_CLASS[card.id] : '';
            return (
              <button
                key={card.id}
                type="button"
                onMouseEnter={() => setHoveredId(card.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() =>
                  tab === 'page'
                    ? onApplyToAllLayers(card.id)
                    : onUpdateLayerAnimation({ animation: card.id })
                }
                className={`group flex cursor-pointer flex-col items-center gap-1.5 rounded-[12px] border p-2 text-center transition ${
                  active
                    ? 'border-[#a855f7] bg-[#a855f7]/15'
                    : 'border-[#262626] bg-[#1c1c1c] hover:border-[#3a3a3a] hover:bg-[#242424]'
                }`}
              >
                <span className="grid h-12 w-full place-items-center overflow-hidden rounded-[8px] bg-[#111114]">
                  <span
                    className={`select-none text-[13px] font-bold tracking-tight ${previewAnim}`}
                    style={{ color: card.accent }}
                  >
                    {card.glyph}
                  </span>
                </span>
                <span className="w-full truncate text-[10.5px] font-medium text-[#e5e5e5]">
                  {card.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pb-2 pt-3.5">
        <h2 className="text-[15px] font-semibold tracking-tight text-white">Animate</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Animate panel"
          className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-white"
        >
          <X size={16} />
        </button>
      </div>

      {/* Tabs: Page | Text/Element */}
      <div className="grid grid-cols-2 border-b border-[#262626]">
        {([
          { id: 'page' as const, label: 'Page' },
          {
            id: 'layer' as const,
            label: selectedLayer?.kind === 'text' ? 'Text' : 'Element',
          },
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
                <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#a855f7]" />
              )}
            </button>
          );
        })}
      </div>

      <div className="studio-hover-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-3.5">
        {/* Presentation settings */}
        {tab === 'layer' && selectedLayer && (
          <section className="space-y-2">
            <h3 className="text-[12px] font-semibold text-white">Presentation settings</h3>
            <div className="flex items-center justify-between rounded-[11px] border border-[#262626] bg-[#1c1c1c] px-3 py-2.5">
              <span className="text-[12px] font-medium text-[#e5e5e5]">Appear on click</span>
              <ToggleSwitch
                checked={appearOnClick}
                ariaLabel="Appear on click"
                onChange={(next) => onUpdateLayerAnimation({ appearOnClick: next })}
              />
            </div>
          </section>
        )}

        {/* Speed control when animation active */}
        {tab === 'layer' && currentAnim && (
          <section className="space-y-2 rounded-[12px] border border-[#262626] bg-[#090909] p-3">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="font-medium text-white">Speed</span>
              <span className="font-mono text-[#a855f7]">{(durationMs / 1000).toFixed(2)}s</span>
            </div>
            <input
              type="range"
              min={250}
              max={2500}
              step={50}
              value={durationMs}
              onChange={(e) =>
                onUpdateLayerAnimation({ animationDurationMs: Number(e.target.value) })
              }
              className="w-full cursor-pointer accent-[#a855f7]"
            />
          </section>
        )}

        {/* Info banner for Page tab */}
        {tab === 'page' && (
          <div className="flex items-start gap-2.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-3 text-[11.5px] text-[#cccccc]">
            <Sparkles size={15} className="mt-0.5 shrink-0 text-[#a855f7]" />
            <span>
              Pick a motion preset below to animate all visible layers on this page together.
            </span>
          </div>
        )}

        {renderSection('Suggested', 'suggested')}
        {renderSection('Basic', 'basic')}
        {renderSection('Dynamic & Loop', 'dynamic')}

        <div className="border-t border-[#262626] pt-3">
          <button
            type="button"
            onClick={() =>
              tab === 'page'
                ? onApplyToAllLayers(undefined)
                : onUpdateLayerAnimation({ animation: undefined, appearOnClick: false })
            }
            className="flex h-9 w-full cursor-pointer items-center justify-center rounded-full border border-[#323232] bg-[#1c1c1c] text-[12px] font-medium text-[#d4d4dc] transition hover:border-[#ff5577]/60 hover:bg-[#ff5577]/12 hover:text-[#ff8aa3]"
          >
            Remove animation
          </button>
        </div>
      </div>
    </div>
  );
}
