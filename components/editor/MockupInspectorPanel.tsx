'use client';

import { useEffect, useRef, useState } from 'react';
import { ImagePlus, MonitorSmartphone, Search, Sparkles, X } from 'lucide-react';
import type { MockupDeviceKind, MockupSpec } from '../bgremove/elementSpecs';
import { MOCKUP_DEVICE_CATALOG } from '@/lib/studioMockups';
import {
  BUNDLED_PEXELS_AND_CC0_PHOTOS,
  PROCEDURAL_UI_SCREENS,
  type RealAssetItem,
} from '@/lib/studioRealAssets';

interface MockupInspectorPanelProps {
  spec: MockupSpec;
  onChange: (next: MockupSpec) => void;
  onClose: () => void;
  onExpandModal?: () => void;
}

export default function MockupInspectorPanel({
  spec,
  onChange,
  onClose,
}: MockupInspectorPanelProps) {
  const [mediaTab, setMediaTab] = useState<'screens' | 'pexels'>('screens');
  const [query, setQuery] = useState('');
  const [pexelsItems, setPexelsItems] = useState<RealAssetItem[]>(BUNDLED_PEXELS_AND_CC0_PHOTOS);
  const [loadingPexels, setLoadingPexels] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (mediaTab !== 'pexels') return;
    let active = true;
    setLoadingPexels(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/pexels/search?query=${encodeURIComponent(query)}&per_page=12`
        );
        if (!res.ok) return;
        const data = (await res.json()) as { items?: RealAssetItem[] };
        if (active && data.items?.length) setPexelsItems(data.items);
      } finally {
        if (active) setLoadingPexels(false);
      }
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, mediaTab]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange({ ...spec, screenSrc: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="flex h-full flex-col bg-[#141414] text-neutral-100 select-none">
      <div className="flex items-center justify-between border-b border-[#262626] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <MonitorSmartphone className="h-4 w-4 text-[#0099ff]" />
          <span className="text-[13px] font-semibold">Mockup</span>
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
        {/* Device Switcher */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
            Device Frame
          </div>
          <select
            value={spec.device}
            onChange={(e) => onChange({ ...spec, device: e.target.value as MockupDeviceKind })}
            className="w-full rounded-lg border border-[#303038] bg-[#1b1b20] px-2.5 py-2 text-[12px] text-white outline-none focus:border-[#0099ff]"
          >
            {MOCKUP_DEVICE_CATALOG.map((item) => (
              <option key={item.device} value={item.device}>
                {item.label} ({item.group})
              </option>
            ))}
          </select>
        </div>

        {/* Screen Source Picker */}
        <div className="space-y-2 border-t border-[#262626] pt-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Screen Content
            </span>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1 rounded bg-[#0099ff] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#0084dc]"
            >
              <ImagePlus className="h-3 w-3" /> Upload
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#1a1a20] p-1 text-[11px]">
            <button
              type="button"
              onClick={() => setMediaTab('screens')}
              className={`rounded-md py-1 font-medium ${
                mediaTab === 'screens' ? 'bg-[#2a2a35] text-white' : 'text-neutral-400'
              }`}
            >
              UI Dashboards
            </button>
            <button
              type="button"
              onClick={() => setMediaTab('pexels')}
              className={`rounded-md py-1 font-medium ${
                mediaTab === 'pexels' ? 'bg-[#2a2a35] text-white' : 'text-neutral-400'
              }`}
            >
              Pexels Photos
            </button>
          </div>

          {mediaTab === 'pexels' && (
            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-neutral-500" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Pexels real photos..."
                className="w-full rounded-lg border border-[#303038] bg-[#18181f] pl-8 pr-2.5 py-1.5 text-[11.5px] text-white outline-none focus:border-[#0099ff]"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5 max-h-[180px] overflow-y-auto pr-0.5">
            {(mediaTab === 'screens' ? PROCEDURAL_UI_SCREENS : pexelsItems).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange({ ...spec, screenSrc: item.src })}
                className={`group relative overflow-hidden rounded-lg border text-left ${
                  spec.screenSrc === item.src
                    ? 'border-[#0099ff] ring-1 ring-[#0099ff]'
                    : 'border-[#2c2c34] hover:border-white/30'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.thumb} alt={item.title} className="h-16 w-full object-cover" />
                <div className="truncate bg-[#141418]/90 px-1.5 py-1 text-[10px] text-neutral-200">
                  {item.title}
                </div>
              </button>
            ))}
          </div>
          {loadingPexels && mediaTab === 'pexels' && (
            <div className="text-[10.5px] text-neutral-400">Searching Pexels...</div>
          )}
          {spec.screenSrc && (
            <button
              type="button"
              onClick={() => onChange({ ...spec, screenSrc: undefined })}
              className="w-full rounded border border-[#303038] py-1 text-[11px] text-neutral-400 hover:text-white"
            >
              Clear Screen Image
            </button>
          )}
        </div>

        {/* Fit / Zoom / Offset */}
        {spec.screenSrc && (
          <div className="space-y-2 border-t border-[#262626] pt-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-neutral-400">Fit mode</span>
              <div className="flex gap-1">
                {(['cover', 'contain'] as const).map((fit) => (
                  <button
                    key={fit}
                    type="button"
                    onClick={() => onChange({ ...spec, screenFit: fit })}
                    className={`rounded border px-2 py-0.5 text-[11px] capitalize ${
                      (spec.screenFit || 'cover') === fit
                        ? 'border-[#0099ff] bg-[#0099ff]/20 text-white'
                        : 'border-[#303038] bg-[#1b1b20] text-neutral-300'
                    }`}
                  >
                    {fit}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[11px] text-neutral-400">
                <span>Zoom</span>
                <span>{(spec.screenZoom ?? 1).toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={2.4}
                step={0.05}
                value={spec.screenZoom ?? 1}
                onChange={(e) => onChange({ ...spec, screenZoom: Number(e.target.value) })}
                className="w-full accent-[#0099ff]"
              />
            </div>
          </div>
        )}

        {/* Finish & 3D Perspective */}
        <div className="space-y-2.5 border-t border-[#262626] pt-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-neutral-400">Hardware Finish</span>
            <select
              value={spec.tone}
              onChange={(e) => onChange({ ...spec, tone: e.target.value as MockupSpec['tone'] })}
              className="rounded border border-[#303038] bg-[#1b1b20] px-2 py-1 text-[11px]"
            >
              <option value="dark">Space Black</option>
              <option value="light">Pearl White</option>
              <option value="silver">Natural Titanium</option>
              <option value="gold">Desert Gold</option>
              <option value="custom">Custom Frame Color</option>
            </select>
          </div>
          {spec.tone === 'custom' && (
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-neutral-400">Frame Color</span>
              <input
                type="color"
                value={spec.frameColor || '#334155'}
                onChange={(e) => onChange({ ...spec, frameColor: e.target.value })}
                className="h-6 w-8 cursor-pointer rounded border border-[#303038] bg-transparent"
              />
            </div>
          )}

          <div className="flex items-center gap-1 pt-1">
            <Sparkles className="h-3.5 w-3.5 text-[#38bdf8]" />
            <span className="text-[11px] font-semibold text-neutral-300">3D Perspective</span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {[
              { label: 'Flat', tx: 0, ty: 0 },
              { label: 'Iso Left', tx: 8, ty: -16 },
              { label: 'Iso Right', tx: 8, ty: 16 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onChange({ ...spec, tiltX: p.tx, tiltY: p.ty })}
                className="rounded border border-[#303038] bg-[#1b1b20] py-1 text-[10.5px] hover:border-[#0099ff]"
              >
                {p.label}
              </button>
            ))}
          </div>
          <div>
            <div className="flex justify-between text-[11px] text-neutral-400">
              <span>Tilt X (Pitch)</span>
              <span>{spec.tiltX ?? 0}°</span>
            </div>
            <input
              type="range"
              min={-28}
              max={28}
              value={spec.tiltX ?? 0}
              onChange={(e) => onChange({ ...spec, tiltX: Number(e.target.value) })}
              className="w-full accent-[#0099ff]"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] text-neutral-400">
              <span>Tilt Y (Yaw)</span>
              <span>{spec.tiltY ?? 0}°</span>
            </div>
            <input
              type="range"
              min={-28}
              max={28}
              value={spec.tiltY ?? 0}
              onChange={(e) => onChange({ ...spec, tiltY: Number(e.target.value) })}
              className="w-full accent-[#0099ff]"
            />
          </div>

          <label className="flex items-center justify-between cursor-pointer pt-1">
            <span>Glass reflection</span>
            <input
              type="checkbox"
              checked={spec.reflection !== false}
              onChange={(e) => onChange({ ...spec, reflection: e.target.checked })}
              className="h-4 w-4 accent-[#0099ff]"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span>Studio shadow</span>
            <input
              type="checkbox"
              checked={spec.dropShadow !== false}
              onChange={(e) => onChange({ ...spec, dropShadow: e.target.checked })}
              className="h-4 w-4 accent-[#0099ff]"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
