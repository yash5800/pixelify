'use client';

import { X } from 'lucide-react';
import {
  STUDIO_DEPTH_TEXT_PRESETS,
  type StudioDepthTextPreset,
} from '@/lib/depthTextCatalog';
import DepthTextPreview from './DepthTextPreview';

interface DepthTextDrawerProps {
  onAddDepthText: (preset: StudioDepthTextPreset) => void;
  onClose: () => void;
}

export default function DepthTextDrawer({
  onAddDepthText,
  onClose,
}: DepthTextDrawerProps) {
  return (
    <div className="flex h-full flex-col">
      {/* Header matching ColorDrawer / EffectsDrawer */}
      <div className="flex items-center justify-between border-b border-[#262626] px-4 py-3.5">
        <div className="flex items-center gap-2">
          <span className="grid h-6 w-6 place-items-center rounded-[7px] bg-gradient-to-br from-[#a855f7] to-[#6366f1] text-[10px] font-black text-white shadow-sm">
            3D
          </span>
          <h2 className="text-[15px] font-semibold tracking-tight text-white">DepthText</h2>
          <span className="rounded-full border border-[#262626] bg-[#16161a] px-2 py-0.5 text-[10px] font-medium text-[#a1a1aa]">
            {STUDIO_DEPTH_TEXT_PRESETS.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close DepthText panel"
          className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-white"
        >
          <X size={16} />
        </button>
      </div>

      <div className="studio-hover-scroll min-h-0 flex-1 overflow-y-auto p-3.5">
        <DepthTextPreview onSelect={onAddDepthText} />
      </div>
    </div>
  );
}
