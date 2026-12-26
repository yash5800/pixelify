'use client';

import { useMemo, useRef, useState } from 'react';
import { Box, ImagePlus, Trash2, Upload, X } from 'lucide-react';
import type { MockupDeviceKind, MockupPoint, MockupSpec } from '@/components/bgremove/elementSpecs';
import type { StudioUploadSummary } from '@/lib/studioTypes';
import { MOCKUP_DEVICE_CATALOG, renderMockupToSvg } from '@/lib/studioMockups';
import PhotoMockupView from './PhotoMockupView';

interface MockupEditorModalProps {
  spec: MockupSpec;
  uploads: StudioUploadSummary[];
  onSave: (nextSpec: MockupSpec) => void;
  onClose: () => void;
}

const BACKDROP_PRESETS: { label: string; value: string }[] = [
  { label: 'None', value: '' },
  { label: 'Midnight', value: '#0f172a' },
  { label: 'Indigo', value: '#312e81' },
  { label: 'Slate', value: '#e2e8f0' },
  { label: 'Sand', value: '#e7dccf' },
];

export default function MockupEditorModal({
  spec,
  uploads,
  onSave,
  onClose,
}: MockupEditorModalProps) {
  const [draft, setDraft] = useState<MockupSpec>(() => ({
    reflection: true,
    dropShadow: true,
    screenFit: 'cover',
    screenZoom: 1,
    screenOffsetX: 0,
    screenOffsetY: 0,
    tiltX: 0,
    tiltY: 0,
    ...spec,
  }));
  const fileRef = useRef<HTMLInputElement>(null);

  const rendered = useMemo(() => renderMockupToSvg(draft, { idSuffix: 'modal' }), [draft]);

  const handleScreenFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((p) => ({
          ...p,
          screenSrc: reader.result as string,
          screenOffsetX: 0,
          screenOffsetY: 0,
          screenZoom: 1,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-[130] grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mockup Studio"
        className="flex max-h-[90vh] w-full max-w-[1000px] flex-col overflow-hidden rounded-[20px] border border-[#262626] bg-[#141414] text-white shadow-[0_28px_90px_rgba(0,0,0,0.85)]"
      >
        <div className="flex items-center justify-between border-b border-[#262626] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#06b6d4]/15 text-[#06b6d4]">
              <Box size={16} />
            </span>
            <div>
              <h2 className="text-[14px] font-semibold">Device &amp; Product Mockup Studio</h2>
              <p className="text-[11px] text-[#888888]">
                Replace screen artwork, switch device frames, adjust 3D tilt, shadows &amp; reflections
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close mockup studio"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-[#999999] hover:bg-[#1c1c1c] hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1.1fr_0.9fr]">
          {/* Controls */}
          <div className="studio-hover-scroll min-h-0 space-y-5 overflow-y-auto border-b border-[#262626] p-5 lg:border-b-0 lg:border-r">
            {/* Screen Content */}
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#888888]">
                Screen / Artwork Content
              </p>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleScreenFile(f);
                  e.target.value = '';
                }}
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] bg-[#0099ff] px-3.5 text-[12px] font-semibold text-black hover:bg-[#33adff]"
                >
                  <Upload size={13} />
                  <span>{draft.screenSrc ? 'Replace screen image' : 'Upload screen image'}</span>
                </button>
                {draft.screenSrc && (
                  <button
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, screenSrc: undefined }))}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#262626] bg-[#1c1c1c] px-3 text-[12px] text-[#ff5577] hover:bg-[#ff5577]/15"
                  >
                    <Trash2 size={13} /> Clear
                  </button>
                )}
              </div>

              {uploads.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] text-[#888888]">Or pick from your Uploads:</p>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {uploads.slice(0, 8).map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={async () => {
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === 'string') {
                              setDraft((p) => ({
                                ...p,
                                screenSrc: reader.result as string,
                                screenOffsetX: 0,
                                screenOffsetY: 0,
                                screenZoom: 1,
                              }));
                            }
                          };
                          reader.readAsDataURL(u.blob);
                        }}
                        className="h-12 w-12 shrink-0 cursor-pointer overflow-hidden rounded-[8px] border border-[#262626] bg-[#090909] hover:border-[#0099ff]"
                        title={u.name}
                      >
                        {u.url ? (
                          <img src={u.url} alt={u.name} className="h-full w-full object-cover" />
                        ) : (
                          <ImagePlus size={14} className="m-auto text-[#666]" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {draft.screenSrc && (
                <div className="grid grid-cols-2 gap-2.5 rounded-[12px] border border-[#262626] bg-[#090909] p-3 sm:grid-cols-4">
                  <label className="text-[10.5px] text-[#999999]">
                    Fit
                    <select
                      value={draft.screenFit || 'cover'}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          screenFit: e.target.value as 'cover' | 'contain',
                        }))
                      }
                      className="mt-1 h-7 w-full rounded bg-[#141414] px-1.5 text-[11px] text-white"
                    >
                      <option value="cover">Fill (Cover)</option>
                      <option value="contain">Fit (Contain)</option>
                    </select>
                  </label>
                  <label className="text-[10.5px] text-[#999999]">
                    Zoom ({(draft.screenZoom ?? 1).toFixed(2)}×)
                    <input
                      type="range"
                      min={0.6}
                      max={2.4}
                      step={0.05}
                      value={draft.screenZoom ?? 1}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, screenZoom: Number(e.target.value) }))
                      }
                      className="mt-2 w-full accent-[#0099ff]"
                    />
                  </label>
                  <label className="text-[10.5px] text-[#999999]">
                    Pan X ({Math.round((draft.screenOffsetX ?? 0) * 100)}%)
                    <input
                      type="range"
                      min={-0.4}
                      max={0.4}
                      step={0.02}
                      value={draft.screenOffsetX ?? 0}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, screenOffsetX: Number(e.target.value) }))
                      }
                      className="mt-2 w-full accent-[#0099ff]"
                    />
                  </label>
                  <label className="text-[10.5px] text-[#999999]">
                    Pan Y ({Math.round((draft.screenOffsetY ?? 0) * 100)}%)
                    <input
                      type="range"
                      min={-0.4}
                      max={0.4}
                      step={0.02}
                      value={draft.screenOffsetY ?? 0}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, screenOffsetY: Number(e.target.value) }))
                      }
                      className="mt-2 w-full accent-[#0099ff]"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Device Frame Switcher (Preserves screenshot) */}
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#888888]">
                Device / Frame Style (keeps screen content)
              </p>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                {MOCKUP_DEVICE_CATALOG.map((item) => (
                  <button
                    key={item.device}
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({ ...p, device: item.device as MockupDeviceKind }))
                    }
                    className={`cursor-pointer rounded-[9px] border px-2 py-1.5 text-left text-[11px] transition ${
                      draft.device === item.device
                        ? 'border-[#0099ff] bg-[#0099ff]/15 font-semibold text-white'
                        : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:border-[#3a3a3a]'
                    }`}
                  >
                    <span className="block truncate">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Finish, Perspective, Lighting */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <label className="text-[11px] text-[#999999]">
                Finish
                <select
                  value={draft.tone}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, tone: e.target.value as MockupSpec['tone'] }))
                  }
                  className="mt-1 h-8 w-full rounded-[8px] border border-[#262626] bg-[#090909] px-2 text-[11.5px] text-white"
                >
                  <option value="dark">Space Black</option>
                  <option value="light">Arctic White</option>
                  <option value="silver">Silver</option>
                  <option value="gold">Champagne Gold</option>
                  <option value="custom">Custom Color</option>
                </select>
              </label>

              {draft.tone === 'custom' && (
                <label className="text-[11px] text-[#999999]">
                  Frame color
                  <div className="mt-1 flex h-8 items-center gap-2 rounded-[8px] border border-[#262626] bg-[#090909] px-2">
                    <input
                      type="color"
                      value={draft.frameColor || '#1e293b'}
                      onChange={(e) => setDraft((p) => ({ ...p, frameColor: e.target.value }))}
                      className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                    />
                    <span className="font-mono text-[10px]">{draft.frameColor || '#1e293b'}</span>
                  </div>
                </label>
              )}

              <label className="text-[11px] text-[#999999]">
                Backdrop
                <select
                  value={draft.backdrop || ''}
                  onChange={(e) => setDraft((p) => ({ ...p, backdrop: e.target.value }))}
                  className="mt-1 h-8 w-full rounded-[8px] border border-[#262626] bg-[#090909] px-2 text-[11.5px] text-white"
                >
                  {BACKDROP_PRESETS.map((b) => (
                    <option key={b.label} value={b.value}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* 3D Perspective Tilt */}
            <div className="space-y-2 rounded-[12px] border border-[#262626] bg-[#090909] p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-white">3D Perspective &amp; Lighting</span>
                <div className="flex gap-1">
                  {[
                    { label: 'Flat', x: 0, y: 0 },
                    { label: 'Left', x: -16, y: 6 },
                    { label: 'Right', x: 16, y: 6 },
                    { label: 'Iso', x: -20, y: 14 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setDraft((d) => ({ ...d, tiltX: p.x, tiltY: p.y }))}
                      className="cursor-pointer rounded bg-[#1c1c1c] px-2 py-0.5 text-[10px] text-[#cccccc] hover:bg-[#0099ff] hover:text-black"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-[10.5px] text-[#999999]">
                  Horizontal Tilt ({draft.tiltX ?? 0}°)
                  <input
                    type="range"
                    min={-28}
                    max={28}
                    value={draft.tiltX ?? 0}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, tiltX: Number(e.target.value) }))
                    }
                    className="mt-1.5 w-full accent-[#0099ff]"
                  />
                </label>
                <label className="text-[10.5px] text-[#999999]">
                  Vertical Tilt ({draft.tiltY ?? 0}°)
                  <input
                    type="range"
                    min={-24}
                    max={24}
                    value={draft.tiltY ?? 0}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, tiltY: Number(e.target.value) }))
                    }
                    className="mt-1.5 w-full accent-[#0099ff]"
                  />
                </label>
              </div>
              <div className="flex gap-4 pt-1 text-[11.5px]">
                <label className="flex cursor-pointer items-center gap-1.5 text-[#cccccc]">
                  <input
                    type="checkbox"
                    checked={draft.reflection !== false}
                    onChange={(e) => setDraft((p) => ({ ...p, reflection: e.target.checked }))}
                    className="accent-[#0099ff]"
                  />
                  Glass reflection
                </label>
                <label className="flex cursor-pointer items-center gap-1.5 text-[#cccccc]">
                  <input
                    type="checkbox"
                    checked={draft.dropShadow !== false}
                    onChange={(e) => setDraft((p) => ({ ...p, dropShadow: e.target.checked }))}
                    className="accent-[#0099ff]"
                  />
                  Drop shadow
                </label>
              </div>

              {/* Photo-Backed Mockup Controls */}
              <div className="space-y-2 border-t border-[#262626] pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#999999]">
                  Real Photo Mode
                </p>
                <label className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[9px] border border-[#2e2e36] bg-[#1c1c1c] text-[11px] font-medium text-white hover:border-[#0099ff]">
                  <Upload size={12} />
                  <span>{draft.mode === 'photo' ? 'Change Scene Photo' : 'Use Custom Scene Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          setDraft((p) => ({
                            ...p,
                            mode: 'photo',
                            basePhotoSrc: reader.result as string,
                            photoQuad: p.photoQuad || [
                              { x: 0.25, y: 0.2 },
                              { x: 0.75, y: 0.2 },
                              { x: 0.75, y: 0.75 },
                              { x: 0.25, y: 0.75 },
                            ],
                          }));
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
                {draft.mode === 'photo' && (
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-4 gap-1">
                      {(['normal', 'multiply', 'overlay', 'screen'] as const).map((bm) => (
                        <button
                          key={bm}
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, screenBlendMode: bm }))}
                          className={`cursor-pointer rounded-[6px] border py-1 text-[9.5px] font-medium capitalize ${
                            (draft.screenBlendMode || 'normal') === bm
                              ? 'border-[#0099ff] bg-[#0099ff]/20 text-white'
                              : 'border-[#262626] bg-[#1c1c1c] text-[#a1a1aa] hover:text-white'
                          }`}
                        >
                          {bm}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, mode: 'vector' }))}
                      className="w-full cursor-pointer rounded-[7px] border border-[#262626] py-1 text-[10px] text-[#a1a1aa] hover:text-white"
                    >
                      Switch back to Vector Frame
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Preview */}
          <div className="flex flex-col justify-between bg-[#090909] p-5">
            <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden rounded-[14px] border border-[#262626] bg-[#141414] p-6">
              {draft.mode === 'photo' && draft.basePhotoSrc ? (
                <div
                  className="relative aspect-[4/3] w-full max-w-[520px] select-none overflow-hidden rounded-[10px]"
                  onPointerMove={(e) => {
                    if (e.buttons !== 1) return;
                    const active = (e.currentTarget as HTMLDivElement).dataset.dragIdx;
                    if (active === undefined || active === '') return;
                    const idx = Number(active);
                    const rect = e.currentTarget.getBoundingClientRect();
                    const nx = Math.min(0.98, Math.max(0.02, (e.clientX - rect.left) / rect.width));
                    const ny = Math.min(0.98, Math.max(0.02, (e.clientY - rect.top) / rect.height));
                    setDraft((prev) => {
                      const q: [MockupPoint, MockupPoint, MockupPoint, MockupPoint] = prev.photoQuad
                        ? ([...prev.photoQuad] as [MockupPoint, MockupPoint, MockupPoint, MockupPoint])
                        : [
                            { x: 0.25, y: 0.2 },
                            { x: 0.75, y: 0.2 },
                            { x: 0.75, y: 0.75 },
                            { x: 0.25, y: 0.75 },
                          ];
                      q[idx] = { x: nx, y: ny };
                      return { ...prev, photoQuad: q };
                    });
                  }}
                  onPointerUp={(e) => {
                    delete (e.currentTarget as HTMLDivElement).dataset.dragIdx;
                  }}
                >
                  <PhotoMockupView mockup={draft} />
                  {(
                    draft.photoQuad || [
                      { x: 0.25, y: 0.2 },
                      { x: 0.75, y: 0.2 },
                      { x: 0.75, y: 0.75 },
                      { x: 0.25, y: 0.75 },
                    ]
                  ).map((pt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      title={`Drag corner ${idx + 1}`}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const parent = e.currentTarget.parentElement;
                        if (parent) parent.dataset.dragIdx = String(idx);
                      }}
                      style={{
                        left: `${pt.x * 100}%`,
                        top: `${pt.y * 100}%`,
                      }}
                      className="absolute z-20 h-4 w-4 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 border-white bg-[#0099ff] shadow-lg active:cursor-grabbing"
                    />
                  ))}
                  <span className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/70 px-2 py-0.5 text-[10px] text-white/90">
                    Drag blue corner pins to align perspective
                  </span>
                </div>
              ) : (
                <div
                  className="max-h-[46vh] max-w-full [&>svg]:max-h-[44vh] [&>svg]:w-auto"
                  style={{
                    transform:
                      draft.tiltX || draft.tiltY
                        ? `perspective(900px) rotateX(${draft.tiltY ?? 0}deg) rotateY(${draft.tiltX ?? 0}deg)`
                        : undefined,
                  }}
                  dangerouslySetInnerHTML={{ __html: rendered.svg }}
                />
              )}
            </div>

            <div className="mt-4 flex items-center justify-end gap-2.5 border-t border-[#262626] pt-4">
              <button
                type="button"
                onClick={onClose}
                className="h-9 cursor-pointer rounded-[10px] border border-[#262626] bg-[#1c1c1c] px-4 text-[12px] font-medium text-white hover:border-[#3a3a3a]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSave(draft);
                  onClose();
                }}
                className="h-9 cursor-pointer rounded-[10px] bg-white px-5 text-[12px] font-semibold text-black hover:bg-white/90"
              >
                Apply mockup
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
