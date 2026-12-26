'use client';

import { useMemo, useState } from 'react';
import {
  BarChart3,
  BadgePercent,
  Box,
  ClipboardList,
  Grid3x3,
  ImagePlus,
  PenLine,
  Play,
  Search,
  Shapes,
  Sparkles,
  Table2,
  Type,
} from 'lucide-react';
import { ELEMENT_PRESETS, type ElementPreset } from './DesignAssets';
import { DEPTH_TEXT_PRESETS, type DepthTextPreset } from './ElementShelves';
import { elementArtwork } from './elementArtwork';
import { ANIMATION_CLASS } from './elementSpecs';
import SignaturePad, { type SignatureResult } from './SignaturePad';
import IconScoutLibrary, { type IconScoutAsset } from './IconScoutLibrary';

interface ElementsLibraryProps {
  onAdd: (preset: ElementPreset) => void;
  onAddDepthText?: (preset: DepthTextPreset) => void;
  onAddSignature?: (result: SignatureResult) => void;
  onAddIconScout?: (asset: IconScoutAsset, imageDataUrl: string) => void;
}

type SectionId =
  | 'depth'
  | 'shapes'
  | 'graphics'
  | 'badges'
  | 'charts'
  | 'tables'
  | 'forms'
  | 'sheets'
  | 'mockups'
  | 'animation'
  | 'iconscout'
  | 'signature';

const SECTIONS: { id: SectionId; label: string; Icon: typeof Shapes }[] = [
  { id: 'depth', label: 'Depth text', Icon: Type },
  { id: 'shapes', label: 'Shapes', Icon: Shapes },
  { id: 'graphics', label: 'Graphics', Icon: Sparkles },
  { id: 'badges', label: 'Badges', Icon: BadgePercent },
  { id: 'charts', label: 'Charts', Icon: BarChart3 },
  { id: 'tables', label: 'Tables', Icon: Table2 },
  { id: 'forms', label: 'Forms', Icon: ClipboardList },
  { id: 'sheets', label: 'Sheets', Icon: Grid3x3 },
  { id: 'mockups', label: '3D & mockups', Icon: Box },
  { id: 'animation', label: 'Animation', Icon: Play },
  { id: 'iconscout', label: 'IconScout', Icon: ImagePlus },
  { id: 'signature', label: 'Signature', Icon: PenLine },
];

function sectionOf(preset: ElementPreset): SectionId {
  if (preset.section === 'badges' || preset.category === 'badges') return 'badges';
  if (preset.section === 'shapes' || preset.category === 'shapes') return 'shapes';
  if (preset.section) return preset.section;
  return 'graphics';
}

// The original presets predate categories; file them where they belong.
const LEGACY_GROUPS: Record<string, string> = {
  star: 'Stars',
  heart: 'Hearts',
  bubble: 'Speech bubbles',
  arrow: 'Arrows',
  sparkle: 'Stars',
};

function groupOf(preset: ElementPreset): string {
  if (preset.group) return preset.group;
  if (LEGACY_GROUPS[preset.key]) return LEGACY_GROUPS[preset.key];
  if (preset.category === 'badges') return 'Offer badges';
  if (preset.category === 'stickers') return 'Stickers';
  return 'Basic';
}

const SECTION_NOTE: Partial<Record<SectionId, string>> = {
  charts: 'Charts are live vector data: place one, then adjust its size and colour like any element.',
  tables: 'Tables stay editable as artwork; duplicate one per slide.',
  forms: 'Forms are design mock-ups. Capture submissions on your own form service.',
  sheets: 'Spreadsheet grids render as crisp vector artwork at any export size.',
  mockups: 'Device frames are drawn in pure vector, so they stay sharp in 4K exports.',
  animation: 'Animations play on the canvas. Image exports are stills — the motion is for presenting.',
  depth: 'Depth text creates an editable text layer with an extruded 3D face.',
};

/**
 * The elements shelf: every element type, grouped alphabetically.
 *
 * The rail is a two-level picker like the design tools it replaces: a shelf,
 * then a category, then a dense grid of previews that add straight to canvas.
 */
export default function ElementsLibrary({
  onAdd,
  onAddDepthText,
  onAddSignature,
  onAddIconScout,
}: ElementsLibraryProps) {
  const [section, setSection] = useState<SectionId>('shapes');
  const [group, setGroup] = useState<string>('All');
  const [query, setQuery] = useState('');

  const shelf = useMemo(
    () => ELEMENT_PRESETS.filter((preset) => sectionOf(preset) === section),
    [section]
  );

  const groups = useMemo(() => {
    const unique = new Set(shelf.map(groupOf));
    return ['All', ...Array.from(unique).sort((a, b) => a.localeCompare(b))];
  }, [shelf]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return shelf
      .filter((preset) => (group === 'All' ? true : groupOf(preset) === group))
      .filter((preset) => (needle ? preset.name.toLowerCase().includes(needle) : true))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [shelf, group, query]);

  const depthVisible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return DEPTH_TEXT_PRESETS.filter((preset) =>
      needle ? preset.name.toLowerCase().includes(needle) : true
    );
  }, [query]);

  const changeSection = (next: SectionId) => {
    setSection(next);
    setGroup('All');
    setQuery('');
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Shelf picker */}
      <div role="tablist" aria-label="Element type" className="flex flex-wrap gap-1">
        {SECTIONS.map(({ id, label, Icon }) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => changeSection(id)}
              className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border px-2 text-[10.5px] font-medium transition-colors ${
                active
                  ? 'border-[#0099ff]/45 bg-[#0099ff]/12 text-white'
                  : 'border-[#262626] bg-[#0f0f0f] text-[#999999] hover:text-white'
              }`}
            >
              {id === 'signature' ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src="/pen-svgrepo-com.svg"
                  alt=""
                  aria-hidden="true"
                  className="h-3.5 w-3.5 object-contain [filter:drop-shadow(0_0_1.5px_rgba(255,255,255,0.6))]"
                />
              ) : (
                <Icon size={11} className={active ? 'text-[#0099ff]' : ''} />
              )}
              {label}
            </button>
          );
        })}
      </div>

      {section === 'iconscout' && onAddIconScout ? (
        <IconScoutLibrary onAdd={onAddIconScout} />
      ) : section === 'signature' && onAddSignature ? (
        <SignaturePad onInsert={onAddSignature} />
      ) : (
        <>
          {/* Search */}
          <div className="relative">
            <Search
              size={13}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#666666]"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Search ${section === 'depth' ? 'depth text' : section}`}
              aria-label={`Search ${section}`}
              className="h-9 w-full rounded-[10px] border border-[#262626] bg-[#0f0f0f] pl-8 pr-3 text-[12px] text-white outline-none transition-colors placeholder:text-[#555555] focus:border-[#0099ff]/60"
            />
          </div>

          {/* Alphabetical categories */}
          {section !== 'depth' && groups.length > 2 && (
            <div className="-mx-0.5 flex items-center gap-1.5 overflow-x-auto px-0.5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {groups.map((entry) => (
                <button
                  key={entry}
                  type="button"
                  onClick={() => setGroup(entry)}
                  className={`shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    group === entry
                      ? 'bg-white text-black'
                      : 'bg-[#1c1c1c] text-[#999999] hover:text-white'
                  }`}
                >
                  {entry}
                </button>
              ))}
            </div>
          )}

          {/* Depth text: text styles rather than vector shapes */}
          {section === 'depth' ? (
            depthVisible.length === 0 ? (
              <p className="rounded-[12px] border border-dashed border-[#262626] px-3 py-8 text-center text-[11.5px] text-[#777777]">
                No depth styles match “{query}”.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {depthVisible.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onAddDepthText?.(preset)}
                    title={`Add ${preset.name} text`}
                    className="group flex cursor-pointer flex-col items-center justify-center gap-1 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2.5 transition-[background-color,border-color,transform] duration-150 hover:border-[#3a3a3a] hover:bg-[#242424] active:scale-[0.97]"
                  >
                    <span
                      className="text-[15px] font-black leading-none tracking-tight"
                      style={{
                        color: preset.color,
                        textShadow: Array.from(
                          { length: Math.min(8, preset.depth) },
                          (_, index) => `${index + 1}px ${index + 1}px 0 ${preset.depthColor}`
                        ).join(', '),
                        WebkitTextStroke: preset.strokeColor
                          ? `${Math.min(1, preset.strokeWidth || 1)}px ${preset.strokeColor}`
                          : undefined,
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
            )
          ) : visible.length === 0 ? (
            <p className="rounded-[12px] border border-dashed border-[#262626] px-3 py-8 text-center text-[11.5px] text-[#777777]">
              No {section} match “{query}”.
            </p>
          ) : (
            <div className="grid max-h-60 grid-cols-3 gap-2 overflow-y-auto pr-1">
              {visible.map((preset) => {
                const art = elementArtwork(preset);
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => onAdd(preset)}
                    title={`Add ${preset.name}`}
                    className="group flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2.5 text-center transition-[background-color,border-color,transform] duration-150 hover:border-[#3a3a3a] hover:bg-[#242424] active:scale-[0.97]"
                  >
                    <span
                      className={`flex h-8 w-full items-center justify-center ${
                        preset.animation ? ANIMATION_CLASS[preset.animation] : ''
                      }`}
                    >
                      {preset.type === 'badge' ? (
                        <span
                          className="rounded-full border px-2 py-0.5 text-[10px] font-bold shadow"
                          style={{
                            borderColor: preset.defaultColor,
                            color: preset.defaultColor,
                          }}
                        >
                          {preset.badgeText || preset.name}
                        </span>
                      ) : art ? (
                        <span
                          className="flex h-8 w-full items-center justify-center [&>svg]:h-full [&>svg]:w-auto [&>svg]:max-w-full"
                          dangerouslySetInnerHTML={{
                            __html: `<svg viewBox="0 0 ${art.width} ${art.height}" preserveAspectRatio="xMidYMid meet">${art.svg}</svg>`,
                          }}
                        />
                      ) : preset.path ? (
                        <svg
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                          className="h-6 w-6 transition-transform duration-150 group-hover:scale-110"
                          fill={preset.defaultColor}
                        >
                          <path d={preset.path} />
                        </svg>
                      ) : null}
                    </span>
                    <span className="max-w-full truncate text-[10px] font-medium text-[#999999] group-hover:text-white">
                      {preset.name}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      <p className="text-[10.5px] leading-snug text-[#666666]">
        {SECTION_NOTE[section] ||
          'Click an element to add it to the canvas, then drag it into place.'}
      </p>
    </div>
  );
}
