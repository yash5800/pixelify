'use client';

import { Eraser, Paintbrush, RotateCcw, Wand2, X } from 'lucide-react';

interface PixelEraserPanelProps {
  mode: 'erase' | 'restore';
  size: number;
  hasEdits: boolean;
  aiRunning?: boolean;
  aiProgress?: number;
  aiStatus?: string;
  onRunAiRemoval?: () => void;
  onModeChange: (mode: 'erase' | 'restore') => void;
  onSizeChange: (size: number) => void;
  onResetEdits: () => void;
  onDone: () => void;
}

export default function PixelEraserPanel({
  mode,
  size,
  hasEdits,
  aiRunning = false,
  aiProgress = 0,
  aiStatus = '',
  onRunAiRemoval,
  onModeChange,
  onSizeChange,
  onResetEdits,
  onDone,
}: PixelEraserPanelProps) {
  const aiPct = Math.max(0, Math.min(100, Math.round(aiProgress)));
  return (
    <div className="flex h-full flex-col bg-[#141414]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#262626] px-4 py-3.5">
        <h2 className="text-[15px] font-semibold tracking-tight text-white">Pixel Eraser</h2>
        <button
          type="button"
          onClick={onDone}
          aria-label="Close Pixel Eraser"
          className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-[#999999] transition hover:bg-[#1c1c1c] hover:text-white"
        >
          <X size={15} />
        </button>
      </div>

      {/* Controls */}
      <div className="studio-hover-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        {/* Erase / Restore Type Toggle */}
        <div>
          <p className="mb-2 text-[12px] font-semibold text-white">Type</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onModeChange('erase')}
              className={`flex h-10 cursor-pointer items-center justify-center gap-2 rounded-[11px] border text-[12px] font-medium transition ${
                mode === 'erase'
                  ? 'border-[#0099ff] bg-[#0099ff]/15 text-white'
                  : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:border-[#3a3a3a] hover:text-white'
              }`}
            >
              <Eraser size={14} className={mode === 'erase' ? 'text-[#0099ff]' : ''} />
              <span>Erase</span>
            </button>
            <button
              type="button"
              onClick={() => onModeChange('restore')}
              className={`flex h-10 cursor-pointer items-center justify-center gap-2 rounded-[11px] border text-[12px] font-medium transition ${
                mode === 'restore'
                  ? 'border-[#0099ff] bg-[#0099ff]/15 text-white'
                  : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:border-[#3a3a3a] hover:text-white'
              }`}
            >
              <Paintbrush size={14} className={mode === 'restore' ? 'text-[#0099ff]' : ''} />
              <span>Restore</span>
            </button>
          </div>
        </div>

        {/* Brush Size */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[12px] font-semibold text-white">Size</span>
            <input
              type="number"
              min={4}
              max={120}
              value={size}
              onChange={(e) => {
                const next = Math.max(4, Math.min(120, Number(e.target.value) || 4));
                onSizeChange(next);
              }}
              aria-label="Brush size"
              className="h-7 w-14 rounded-[8px] border border-[#262626] bg-[#090909] text-center font-mono text-[11px] text-white outline-none focus:border-[#0099ff]"
            />
          </div>
          <input
            type="range"
            min={4}
            max={120}
            value={size}
            onChange={(e) => onSizeChange(Number(e.target.value))}
            aria-label="Pixel eraser brush size"
            className="w-full cursor-pointer accent-[#0099ff]"
          />
        </div>

        {/* AI object removal over the painted area (Task 20) */}
        {onRunAiRemoval && (
          <div>
            <p className="mb-2 text-[12px] font-semibold text-white">Magic Eraser (AI)</p>
            <button
              type="button"
              disabled={!hasEdits || aiRunning}
              onClick={onRunAiRemoval}
              aria-label="Remove painted area with AI"
              className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-[11px] border border-[#262626] bg-[#1c1c1c] text-[12px] font-medium text-white transition duration-150 hover:border-[#0099ff] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Wand2 size={14} className="text-[#0099ff]" />
              <span>{aiRunning ? `Removing… ${aiPct}%` : 'Remove painted area with AI'}</span>
            </button>
            {aiRunning ? (
              <div className="mt-2" aria-live="polite">
                <span className="block h-1 overflow-hidden rounded-full bg-[#090909]">
                  <span
                    className="block h-full rounded-full bg-[#0099ff] transition-[width] duration-150"
                    style={{ width: `${aiPct}%` }}
                  />
                </span>
                {aiStatus && <p className="mt-1.5 text-[11px] text-[#999999]">{aiStatus}</p>}
              </div>
            ) : (
              <p className="mt-2 text-[11px] leading-relaxed text-[#888888]">
                {hasEdits
                  ? 'On-device AI rebuilds the surface under everything you painted. Use Restore first if the area needs shrinking.'
                  : 'Paint over an unwanted object first, then AI removal rebuilds what was underneath.'}
              </p>
            )}
          </div>
        )}

        <p className="rounded-[10px] border border-[#262626] bg-[#090909] p-3 text-[11px] leading-relaxed text-[#888888]">
          Drag directly over the selected image on the canvas to erase pixels to transparency, or switch to{' '}
          <strong className="text-white">Restore</strong> to paint erased areas back. Closing with{' '}
          <strong className="text-white">Done</strong> keeps the pixel erase; the AI button instead
          rebuilds the painted area and clears the mask.
        </p>
      </div>

      {/* Bottom Reset Edits & Done */}
      <div className="space-y-2 border-t border-[#262626] p-4">
        <button
          type="button"
          disabled={!hasEdits}
          onClick={onResetEdits}
          className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-[#262626] bg-[#1c1c1c] text-[12px] font-medium text-[#cccccc] transition hover:border-[#3a3a3a] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw size={13} />
          <span>Reset Edits</span>
        </button>
        <button
          type="button"
          onClick={onDone}
          className="flex h-10 w-full cursor-pointer items-center justify-center rounded-[11px] bg-white text-[12.5px] font-semibold text-black transition hover:bg-white/90"
        >
          Done
        </button>
      </div>
    </div>
  );
}
