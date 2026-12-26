'use client';

import { useRef } from 'react';
import { ImagePlus, LayoutGrid, Trash2, X } from 'lucide-react';
import type { StudioCollageSpec } from '@/lib/studioTypes';
import { changeCollageLayout, COLLAGE_LAYOUT_PRESETS } from '@/lib/studioCollageGrids';
import { BUNDLED_PEXELS_AND_CC0_PHOTOS } from '@/lib/studioRealAssets';

interface CollageInspectorPanelProps {
  spec: StudioCollageSpec;
  selectedCellId: string | null;
  onSelectCell: (id: string | null) => void;
  onChange: (next: StudioCollageSpec) => void;
  onClose: () => void;
}

export default function CollageInspectorPanel({
  spec,
  selectedCellId,
  onSelectCell,
  onChange,
  onClose,
}: CollageInspectorPanelProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const activeCell =
    spec.cells.find((c) => c.id === selectedCellId) || spec.cells[0] || null;

  const updateActiveCell = (patch: Partial<StudioCollageSpec['cells'][number]>) => {
    if (!activeCell) return;
    onChange({
      ...spec,
      cells: spec.cells.map((c) => (c.id === activeCell.id ? { ...c, ...patch } : c)),
    });
  };

  const handleUploadCellPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeCell) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateActiveCell({ src: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="flex h-full flex-col bg-[#141414] text-neutral-100 select-none">
      <div className="flex items-center justify-between border-b border-[#262626] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <LayoutGrid className="h-4 w-4 text-[#f59e0b]" />
          <span className="text-[13px] font-semibold">Collage Grid</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-neutral-400 hover:bg-[#242424] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4 text-[12px]">
        {/* Layout Preset Grid */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
            Grid Layout
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {COLLAGE_LAYOUT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange(changeCollageLayout(spec, preset.id))}
                className={`rounded-lg border p-1.5 text-center text-[10.5px] ${
                  spec.layoutId === preset.id
                    ? 'border-[#0099ff] bg-[#0099ff]/15 text-white'
                    : 'border-[#2c2c34] bg-[#1a1a20] text-neutral-300 hover:border-white/25'
                }`}
              >
                <div className="relative mx-auto mb-1 h-8 w-10 rounded bg-[#0d0d12]">
                  {preset.cells.map((c, idx) => (
                    <div
                      key={idx}
                      className="absolute rounded-[1px] bg-[#0099ff]/55 border border-[#141414]"
                      style={{
                        left: `${c.x * 100}%`,
                        top: `${c.y * 100}%`,
                        width: `${c.w * 100}%`,
                        height: `${c.h * 100}%`,
                      }}
                    />
                  ))}
                </div>
                <span className="block truncate">{preset.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Grid Geometry Sliders */}
        <div className="space-y-2.5 border-t border-[#262626] pt-3">
          <div>
            <div className="flex justify-between text-[11px] text-neutral-400">
              <span>Gap</span>
              <span>{spec.gap}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={32}
              value={spec.gap}
              onChange={(e) => onChange({ ...spec, gap: Number(e.target.value) })}
              className="w-full accent-[#0099ff]"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] text-neutral-400">
              <span>Outer padding</span>
              <span>{spec.padding}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={32}
              value={spec.padding}
              onChange={(e) => onChange({ ...spec, padding: Number(e.target.value) })}
              className="w-full accent-[#0099ff]"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] text-neutral-400">
              <span>Cell radius</span>
              <span>{spec.borderRadius}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={28}
              value={spec.borderRadius}
              onChange={(e) => onChange({ ...spec, borderRadius: Number(e.target.value) })}
              className="w-full accent-[#0099ff]"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-neutral-400">Backdrop fill</span>
            <input
              type="color"
              value={spec.backgroundColor && spec.backgroundColor.startsWith('#') ? spec.backgroundColor : '#111115'}
              onChange={(e) => onChange({ ...spec, backgroundColor: e.target.value })}
              className="h-6 w-8 cursor-pointer rounded border border-[#303038] bg-transparent"
            />
          </div>
        </div>

        {/* Selected Cell Inspector */}
        {activeCell && (
          <div className="space-y-2.5 border-t border-[#262626] pt-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  Cell
                </span>
                <select
                  value={activeCell.id}
                  onChange={(e) => onSelectCell(e.target.value)}
                  className="rounded border border-[#303038] bg-[#1b1b20] px-1.5 py-0.5 text-[11px]"
                >
                  {spec.cells.map((c, idx) => (
                    <option key={c.id} value={c.id}>
                      Slot {idx + 1}
                    </option>
                  ))}
                </select>
              </div>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleUploadCellPhoto} />
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded bg-[#0099ff] px-2 py-1 text-[10.5px] font-semibold text-white"
                >
                  <ImagePlus className="h-3 w-3" /> Photo
                </button>
                {activeCell.src && (
                  <button
                    type="button"
                    onClick={() => updateActiveCell({ src: undefined })}
                    className="rounded border border-[#303038] p-1 text-neutral-400 hover:text-red-400"
                    title="Clear slot"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            <div>
              <div className="mb-1 text-[10.5px] text-neutral-400">Quick Fill from Pexels Photos</div>
              <div className="grid grid-cols-4 gap-1 max-h-[96px] overflow-y-auto">
                {BUNDLED_PEXELS_AND_CC0_PHOTOS.slice(0, 8).map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => updateActiveCell({ src: photo.src })}
                    className="overflow-hidden rounded border border-[#2d2d35] hover:border-[#0099ff]"
                    title={photo.title}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo.thumb} alt={photo.title} className="h-10 w-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-neutral-400">
                <span>Zoom</span>
                <span>{(activeCell.zoom ?? 1).toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={1}
                max={2.6}
                step={0.05}
                value={activeCell.zoom ?? 1}
                onChange={(e) => updateActiveCell({ zoom: Number(e.target.value) })}
                className="w-full accent-[#0099ff]"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
