'use client';

import { useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crop,
  Maximize2,
  RectangleHorizontal,
  RectangleVertical,
  Sparkles,
  Square,
  X,
} from 'lucide-react';

export type CropAspectId = 'free' | 'original' | '1:1' | '16:9' | '9:16' | '4:3' | '4:5';

export interface CropDraft {
  layerId: string;
  /** Crop rectangle inside the image in 0..1 normalized coordinates. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Straighten rotation in degrees (-45..45). */
  rotation: number;
  aspectId: CropAspectId;
}

interface CropPanelProps {
  draft: CropDraft;
  naturalAspect: number;
  busy?: boolean;
  onChange: (next: CropDraft) => void;
  onSmartCrop: () => void;
  onCancel: () => void;
  onDone: () => void;
}

const ASPECT_OPTIONS: {
  id: CropAspectId;
  label: string;
  ratio: number | null;
  Icon: typeof Crop;
}[] = [
  { id: 'free', label: 'Freeform', ratio: null, Icon: Crop },
  { id: 'original', label: 'Original', ratio: -1, Icon: Maximize2 },
  { id: '1:1', label: '1:1', ratio: 1, Icon: Square },
  { id: '16:9', label: '16:9', ratio: 16 / 9, Icon: RectangleHorizontal },
  { id: '9:16', label: '9:16', ratio: 9 / 16, Icon: RectangleVertical },
  { id: '4:3', label: '4:3', ratio: 4 / 3, Icon: RectangleHorizontal },
  { id: '4:5', label: '4:5', ratio: 4 / 5, Icon: RectangleVertical },
];

export default function CropPanel({
  draft,
  naturalAspect,
  busy = false,
  onChange,
  onSmartCrop,
  onCancel,
  onDone,
}: CropPanelProps) {
  const ratioRowRef = useRef<HTMLDivElement | null>(null);

  const applyAspect = (aspectId: CropAspectId, ratioVal: number | null) => {
    if (ratioVal === null) {
      onChange({ ...draft, aspectId });
      return;
    }
    const targetDisplayRatio = ratioVal === -1 ? Math.max(0.1, naturalAspect) : ratioVal;
    // Convert target visual width/height ratio into normalized UV fractions (w * naturalAspect / h === targetDisplayRatio)
    const uvRatio = targetDisplayRatio / Math.max(0.1, naturalAspect);
    let nextW = 0.88;
    let nextH = nextW / uvRatio;
    if (nextH > 0.88) {
      nextH = 0.88;
      nextW = nextH * uvRatio;
    }
    nextW = Math.max(0.12, Math.min(1, nextW));
    nextH = Math.max(0.12, Math.min(1, nextH));
    onChange({
      ...draft,
      aspectId,
      x: Math.max(0, Math.min(1 - nextW, (1 - nextW) / 2)),
      y: Math.max(0, Math.min(1 - nextH, (1 - nextH) / 2)),
      w: nextW,
      h: nextH,
    });
  };

  return (
    <div className="flex h-full flex-col bg-[#141414]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#262626] px-4 py-3.5">
        <h2 className="text-[15px] font-semibold tracking-tight text-white">Crop</h2>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel crop"
          className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-[#999999] transition hover:bg-[#1c1c1c] hover:text-white"
        >
          <X size={15} />
        </button>
      </div>

      {/* Body */}
      <div className="studio-hover-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        {/* Smart Crop CTA */}
        <button
          type="button"
          onClick={onSmartCrop}
          className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-[11px] bg-[#0099ff] text-[12.5px] font-semibold text-black shadow-sm transition hover:bg-[#33adff] active:scale-[0.98]"
        >
          <Sparkles size={14} />
          <span>Smart Crop</span>
        </button>

        {/* Aspect Ratio Selector with Horizontal Arrows */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[12px] font-semibold text-white">Aspect ratio</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => ratioRowRef.current?.scrollBy({ left: -120, behavior: 'smooth' })}
                aria-label="Scroll aspect ratios left"
                className="grid h-6 w-6 cursor-pointer place-items-center rounded-full border border-[#262626] bg-[#090909] text-[#cccccc] hover:border-[#0099ff] hover:text-white"
              >
                <ChevronLeft size={12} />
              </button>
              <button
                type="button"
                onClick={() => ratioRowRef.current?.scrollBy({ left: 120, behavior: 'smooth' })}
                aria-label="Scroll aspect ratios right"
                className="grid h-6 w-6 cursor-pointer place-items-center rounded-full border border-[#262626] bg-[#090909] text-[#cccccc] hover:border-[#0099ff] hover:text-white"
              >
                <ChevronRight size={12} />
              </button>
            </div>
          </div>

          <div
            ref={ratioRowRef}
            className="flex gap-2 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {ASPECT_OPTIONS.map(({ id, label, ratio, Icon }) => {
              const active = draft.aspectId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => applyAspect(id, ratio)}
                  className={`flex w-[64px] shrink-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[12px] border py-2.5 text-[10.5px] font-medium transition ${
                    active
                      ? 'border-[#0099ff] bg-[#0099ff]/15 text-white'
                      : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:border-[#3a3a3a] hover:text-white'
                  }`}
                >
                  <Icon size={16} className={active ? 'text-[#0099ff]' : 'text-[#999999]'} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Straighten / Rotate Slider */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[12px] font-semibold text-white">Rotate</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChange({ ...draft, rotation: 0 })}
                className="cursor-pointer rounded-[8px] border border-[#262626] bg-[#090909] px-2.5 py-1 text-[11px] font-medium text-[#cccccc] hover:border-[#0099ff] hover:text-white"
              >
                Auto
              </button>
              <input
                type="number"
                min={-45}
                max={45}
                value={Math.round(draft.rotation)}
                onChange={(e) => {
                  const val = Math.max(-45, Math.min(45, Number(e.target.value) || 0));
                  onChange({ ...draft, rotation: val });
                }}
                aria-label="Rotation angle"
                className="h-7 w-12 rounded-[8px] border border-[#262626] bg-[#090909] text-center font-mono text-[11px] text-white outline-none focus:border-[#0099ff]"
              />
            </div>
          </div>
          <input
            type="range"
            min={-45}
            max={45}
            step={1}
            value={draft.rotation}
            onChange={(e) => onChange({ ...draft, rotation: Number(e.target.value) })}
            aria-label="Rotate slider"
            className="w-full cursor-pointer accent-[#0099ff]"
          />
          <p className="mt-2 text-[10.5px] leading-relaxed text-[#777777]">
            Drag the corner or edge handles on the canvas to adjust your frame. Changes apply only when you click Done.
          </p>
        </div>
      </div>

      {/* Bottom Cancel / Done Footer */}
      <div className="flex items-center gap-2.5 border-t border-[#262626] p-4">
        <button
          type="button"
          onClick={onCancel}
          className="flex h-10 flex-1 cursor-pointer items-center justify-center rounded-[11px] border border-[#262626] bg-[#1c1c1c] text-[12.5px] font-medium text-white transition hover:border-[#3a3a3a]"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onDone}
          className="flex h-10 flex-1 cursor-pointer items-center justify-center rounded-[11px] bg-white text-[12.5px] font-semibold text-black transition hover:bg-white/90 disabled:opacity-50"
        >
          {busy ? 'Applying…' : 'Done'}
        </button>
      </div>
    </div>
  );
}
