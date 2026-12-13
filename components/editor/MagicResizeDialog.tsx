'use client';

import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  MAGIC_RESIZE_PRESETS,
  magicResizeScale,
  type MagicResizePreset,
  type MagicResizePresetGroup,
} from '@/lib/magicResize';

export type MagicResizeMode = 'in-place' | 'copy';

interface MagicResizeDialogProps {
  /** Project size the scale preview is based on. */
  currentWidth: number;
  currentHeight: number;
  onClose: () => void;
  onResizeInPlace: (preset: MagicResizePreset) => void;
  /** Saves a resized copy via local storage; resolve true to close. */
  onSaveCopy: (preset: MagicResizePreset) => Promise<boolean>;
}

const GROUP_LABELS: Record<MagicResizePresetGroup, string> = {
  story: 'Stories & vertical',
  post: 'Posts & thumbnails',
  doc: 'Slides & documents',
  print: 'Print',
};

const GROUP_ORDER: MagicResizePresetGroup[] = ['story', 'post', 'doc', 'print'];

/**
 * Magic Resize dialog (Task 19): pick one of the 12 channel presets and
 * either re-layout this design in place or save a resized copy, leaving
 * the original untouched. Presentational — the relayout (`lib/magicResize`)
 * and the copy write (`saveLocalProject`) live in StudioEditor.
 */
export default function MagicResizeDialog({
  currentWidth,
  currentHeight,
  onClose,
  onResizeInPlace,
  onSaveCopy,
}: MagicResizeDialogProps) {
  const [presetId, setPresetId] = useState(
    () =>
      MAGIC_RESIZE_PRESETS.find((p) => p.width === currentWidth && p.height === currentHeight)?.name ??
      MAGIC_RESIZE_PRESETS[0].name
  );
  const [mode, setMode] = useState<MagicResizeMode>('in-place');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const grouped = useMemo(
    () =>
      GROUP_ORDER.map((group) => ({
        group,
        label: GROUP_LABELS[group],
        presets: MAGIC_RESIZE_PRESETS.filter((p) => p.group === group),
      })).filter((g) => g.presets.length > 0),
    []
  );

  const selected = MAGIC_RESIZE_PRESETS.find((p) => p.name === presetId) ?? MAGIC_RESIZE_PRESETS[0];
  const scale = magicResizeScale(
    { width: currentWidth, height: currentHeight },
    { width: selected.width, height: selected.height }
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const apply = async () => {
    if (busy) return;
    setError('');
    if (mode === 'in-place') {
      onResizeInPlace(selected);
      onClose();
      return;
    }
    setBusy(true);
    try {
      const saved = await onSaveCopy(selected);
      if (saved) onClose();
      else setError('Could not save the resized copy. Your original design is unchanged.');
    } catch {
      setError('Could not save the resized copy. Your original design is unchanged.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[106] grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="magic-resize-title"
        className="studio-modal max-h-[92vh] w-full max-w-[560px] overflow-y-auto rounded-[20px] border border-[#262626] bg-[#141414] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.8)]"
      >
        <div className="mb-1 flex items-start justify-between gap-3">
          <div>
            <h2 id="magic-resize-title" className="text-[16px] font-semibold text-white">
              Magic Resize
            </h2>
            <p className="mt-1 text-[11px] leading-relaxed text-[#999999]">
              Re-layout this design for a channel preset. Type and strokes scale by the
              conservative axis; full-bleed backgrounds keep covering. Current size:{' '}
              {currentWidth} × {currentHeight} px.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close Magic Resize dialog"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[#999999] transition-colors duration-150 hover:bg-[#1c1c1c] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099ff] disabled:opacity-50 motion-reduce:transition-none"
          >
            <X size={16} aria-hidden />
          </button>
        </div>

        <div className="studio-hover-scroll mt-3 max-h-64 space-y-4 overflow-y-auto pr-1">
          {grouped.map((group) => (
            <div key={group.group}>
              <h3 className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#999999]">
                {group.label}
              </h3>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {group.presets.map((preset) => {
                  const isSelected = preset.name === selected.name;
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      aria-pressed={isSelected}
                      disabled={busy}
                      onClick={() => setPresetId(preset.name)}
                      className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-[10px] border px-2.5 py-2 text-left text-[11px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099ff] active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 ${
                        isSelected
                          ? 'border-[#0099ff] bg-[#0099ff]/15 text-white'
                          : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:border-[#3a3a3a] hover:text-white'
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-white">{preset.name}</span>
                        <span className="block text-[9.5px] text-[#999999]">
                          {preset.width}×{preset.height} px
                        </span>
                      </span>
                      <span className="shrink-0 rounded bg-[#090909] px-1.5 py-0.5 font-mono text-[9.5px] text-[#999999]">
                        {preset.short}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 border-t border-[#262626] pt-3" role="radiogroup" aria-label="Magic Resize mode">
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[10px] px-1 text-[12px] text-[#cccccc] transition-colors duration-150 hover:text-white focus-within:ring-2 focus-within:ring-[#0099ff]">
            <input
              type="radio"
              name="magic-resize-mode"
              checked={mode === 'in-place'}
              disabled={busy}
              onChange={() => setMode('in-place')}
              className="h-4 w-4 shrink-0 accent-[#0099ff]"
            />
            <span>
              Resize this design
              <span className="block text-[10px] text-[#999999]">In place — undo restores the previous size.</span>
            </span>
          </label>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[10px] px-1 text-[12px] text-[#cccccc] transition-colors duration-150 hover:text-white focus-within:ring-2 focus-within:ring-[#0099ff]">
            <input
              type="radio"
              name="magic-resize-mode"
              checked={mode === 'copy'}
              disabled={busy}
              onChange={() => setMode('copy')}
              className="h-4 w-4 shrink-0 accent-[#0099ff]"
            />
            <span>
              Save a resized copy
              <span className="block text-[10px] text-[#999999]">Original stays at its current size.</span>
            </span>
          </label>
        </div>

        <p className="mt-2 text-[11px] text-[#999999]" aria-live="polite">
          {selected.name}: {selected.width} × {selected.height} px · type scales ×
          {scale.toFixed(2)}
        </p>
        {error ? (
          <p role="alert" className="mt-2 text-[11px] text-[#ff8fa3]">
            {error}
          </p>
        ) : null}

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onClose()}
            disabled={busy}
            className="min-h-[44px] flex-1 cursor-pointer rounded-full bg-[#1c1c1c] px-4 text-[12.5px] font-medium text-white transition-colors duration-150 hover:bg-[#262626] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099ff] active:scale-[0.97] disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void apply()}
            disabled={busy}
            aria-busy={busy}
            className="min-h-[44px] flex-1 cursor-pointer rounded-full bg-white px-4 text-[12.5px] font-semibold text-black transition duration-150 hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099ff] active:scale-[0.97] disabled:opacity-60 motion-reduce:transition-none motion-reduce:active:scale-100"
          >
            {busy ? 'Saving copy…' : mode === 'copy' ? 'Save resized copy' : 'Magic Resize'}
          </button>
        </div>
      </div>
    </div>
  );
}
