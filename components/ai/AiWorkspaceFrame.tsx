'use client';

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type WheelEvent,
} from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Download,
  Images,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AiJobStatus } from '@/hooks/useAiJobs';
import { formatDuration, type SourceImage } from '@/utils/ai/image';
import {
  isSoundEnabled,
  playSuccessChime,
  primeAudio,
  setSoundEnabled,
} from '@/utils/notifications';
import { measureCanvasSizes } from '@/lib/downloadSizes';
import { useFormatSizes } from '@/hooks/useFormatSizes';
import DownloadFormatRow from '@/components/DownloadFormatMenu';
import StageZoomControls from '@/components/StageZoomControls';
import StageShell from '@/components/StageShell';
import AiJobStrip, { type AiJobStripItem } from './AiJobStrip';

interface AiWorkspaceFrameProps {
  /** Finished canvas, applied to the editor canvas in inline mode. */
  resultCanvas?: HTMLCanvasElement | null;
  /** Apply a finished AI result to the editor that opened this tool. */
  onApplyToCanvas?: (result: Blob) => void | Promise<void>;
  /** Hide route-switching chrome when this tool is embedded in the editor. */
  inlineMode?: boolean;

  /** Rail header identity. */
  title: string;
  subtitle: string;
  icon?: ReactNode;

  activeSource: SourceImage;
  status: AiJobStatus;
  processingLabel: string;
  completedLabel: string;
  /** Model display name shown beside the input filename pill once processed. */
  modelName?: string;
  /** Runtime of the finished run, shown beside the completed status. */
  durationMs?: number;

  jobs: AiJobStripItem[];
  selectedId: string | null;
  onSelectJob: (id: string) => void;
  onRemoveJob: (id: string) => void;
  onAddFiles: (files: FileList | File[]) => void;
  accept: string;
  addLabel?: string;
  /** Restores the tool's controls to their defaults. */
  onReset: () => void;
  /** True when every control is already at its default — Reset is disabled. */
  resetDisabled?: boolean;
  /** Header Export pill (standalone pages): downloads the finished result in the chosen format. */
  onExport?: (format: 'png' | 'webp' | 'jpeg') => void;

  /** Media shown inside the zoomable stage. */
  stage: ReactNode;
  /** Stage-level overlay (progress / cancel). */
  overlay?: ReactNode;
  /** Controls and result details for the sticky side rail. */
  panel: ReactNode;
  /** Primary action pinned to the bottom of the rail. */
  action: ReactNode;
}

function statusBadge(
  status: AiJobStatus,
  processingLabel: string,
  completedLabel: string,
  modelName?: string,
  durationMs?: number
) {
  if (status === 'processing') {
    return (
      <span className="inline-flex h-10 shrink-0 items-center rounded-[12px] border border-[#262626] bg-[#141414] px-3.5 text-[12px] font-medium leading-none text-white/75">
        {processingLabel}
      </span>
    );
  }
  if (status === 'completed') {
    return (
      <span className="inline-flex h-10 shrink-0 items-center gap-2 rounded-[12px] border border-[#262626] bg-[#141414] px-3.5 text-[12px] font-medium leading-none text-white/75">
        <span>{completedLabel}</span>
        {modelName ? (
          <span className="text-white/35">· {modelName}</span>
        ) : null}
        {durationMs != null && durationMs > 0 ? (
          <span className="tabular-nums text-white/35">
            · {formatDuration(durationMs)}
          </span>
        ) : null}
      </span>
    );
  }
  if (status === 'error') {
    return (
      <span className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[12px] border border-[#ff5577]/25 bg-[#ff5577]/10 px-3.5 text-[12px] font-medium leading-none text-[#ff5577]">
        <AlertTriangle size={11} strokeWidth={2.4} />
        Failed
      </span>
    );
  }
  return null;
}

/**
 * Shared AI workspace shell: large canvas stage with zoom, thumbnail
 * filmstrip, and a sticky control rail. The tool keeps its own inference and
 * per-image editor state; this component only owns layout and chrome.
 */
export default function AiWorkspaceFrame({
  resultCanvas,
  onApplyToCanvas,
  inlineMode = false,
  title,
  subtitle: _subtitle,
  icon,
  activeSource,
  status,
  processingLabel,
  completedLabel,
  modelName,
  durationMs,
  jobs,
  selectedId,
  onSelectJob,
  onRemoveJob,
  onAddFiles,
  accept,
  addLabel = 'Add',
  onReset,
  resetDisabled = false,
  onExport,
  stage,
  overlay,
  panel,
  action,
}: AiWorkspaceFrameProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [panEnabled, setPanEnabled] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  // Exact per-format file sizes for the Download menu, measured from the
  // result canvas at the same q0.95 downloadCanvas uses. Keyed by canvas
  // identity so a new result re-measures; computed lazily on open.
  const { sizes: formatSizes, measuring: formatSizesMeasuring } = useFormatSizes(
    exportMenuOpen,
    resultCanvas,
    async () => {
      if (!resultCanvas) return {};
      return measureCanvasSizes(resultCanvas, { webp: 0.95, jpeg: 0.95 });
    }
  );
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const [applying, setApplying] = useState(false);

  const clipRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const panOriginRef = useRef<{
    pointerX: number;
    pointerY: number;
    panX: number;
    panY: number;
  } | null>(null);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!exportMenuRef.current?.contains(event.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [exportMenuOpen]);

  // Read the shared preference after mount so the server markup (always
  // "on") can never disagree with the stored value.
  useEffect(() => {
    setSoundOn(isSoundEnabled());
  }, []);

  const toggleSound = () => {
    primeAudio();
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) playSuccessChime();
  };

  const applyToCanvas = async () => {
    if (!onApplyToCanvas || !resultCanvas || applying) return;
    setApplying(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) => {
        try { resultCanvas.toBlob(resolve, 'image/png'); } catch { resolve(null); }
      });
      if (!blob) throw new Error('Could not prepare the edited image.');
      await onApplyToCanvas(blob);
    } catch (error) {
      console.error('Could not apply AI result to the editor:', error);
    } finally {
      setApplying(false);
    }
  };

  // A new image always starts at a neutral zoom and with the hand tool off.
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setPanEnabled(false);
    setIsPanning(false);
    panOriginRef.current = null;
  }, [selectedId]);

  /**
   * Keep the stage inside the viewport: panning can only move it by the amount
   * the scaled media overflows the clipping frame on each axis.
   */
  const clampPan = (
    next: { x: number; y: number },
    nextZoom: number
  ): { x: number; y: number } => {
    if (nextZoom <= 1) return { x: 0, y: 0 };
    const clip = clipRef.current;
    const stageElement = contentRef.current
      ?.firstElementChild as HTMLElement | null;
    if (!clip || !stageElement) return next;

    const clipRect = clip.getBoundingClientRect();
    const maxX = Math.max(
      0,
      (stageElement.offsetWidth * nextZoom - clipRect.width) / 2
    );
    const maxY = Math.max(
      0,
      (stageElement.offsetHeight * nextZoom - clipRect.height) / 2
    );
    return {
      x: Math.max(-maxX, Math.min(maxX, next.x)),
      y: Math.max(-maxY, Math.min(maxY, next.y)),
    };
  };

  const applyZoom = (next: number) => {
    const value = Math.min(
      3,
      Math.max(0.5, Math.round(next * 100) / 100)
    );
    setZoom(value);
    setPan((current) => clampPan(current, value));
    if (value <= 1) {
      setPanEnabled(false);
      setIsPanning(false);
      panOriginRef.current = null;
    }
  };

  const panActive = panEnabled && zoom > 1;

  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    applyZoom(zoom + (event.deltaY < 0 ? 0.25 : -0.25));
  };

  const handlePanPointerDown = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    if (!panActive) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    panOriginRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    setIsPanning(true);
  };

  const handlePanPointerMove = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    const origin = panOriginRef.current;
    if (!origin) return;
    setPan(
      clampPan(
        {
          x: origin.panX + (event.clientX - origin.pointerX),
          y: origin.panY + (event.clientY - origin.pointerY),
        },
        zoom
      )
    );
  };

  const endPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!panOriginRef.current) return;
    panOriginRef.current = null;
    setIsPanning(false);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* pointer capture may already be released */
    }
  };

  const stageHeader = (
    <div className="pw-scale relative z-40 flex w-full shrink-0 flex-wrap items-center justify-center gap-3 px-2 pt-2 pb-1.5 lg:justify-between lg:px-0 lg:pb-1.5 lg:pt-0">
      <div className="flex min-w-0 items-center gap-2">
        <span className="inline-flex h-10 min-w-0 max-w-[180px] items-center rounded-[12px] border border-[#262626] bg-[#141414] px-3.5 text-[12px] font-medium leading-none text-white/85 sm:max-w-xs">
          <span className="truncate">{activeSource.name}</span>
        </span>
        {statusBadge(status, processingLabel, completedLabel, modelName, durationMs)}
      </div>

      <div className="relative z-30 flex shrink-0 items-center gap-2 lg:ml-auto">

        <StageZoomControls
          zoom={zoom}
          onZoomChange={applyZoom}
          panEnabled={panEnabled}
          onPanEnabledChange={(enabled) => {
            setPanEnabled(enabled);
            setIsPanning(false);
            panOriginRef.current = null;
          }}
        />
        {/* Download (desktop standalone pages, BGRemover-style format menu) */}
        {!inlineMode ? (
          <div
            className="relative hidden lg:block"
            ref={exportMenuRef}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setExportMenuOpen(false);
            }}
          >
            <button
              type="button"
              onClick={() => setExportMenuOpen((open) => !open)}
              disabled={status !== 'completed' || !onExport}
              aria-expanded={exportMenuOpen}
              aria-haspopup="menu"
              className="flex h-10 cursor-pointer items-center gap-1.5 rounded-[12px] bg-white px-4 text-[13px] font-medium text-black transition-[background-color,transform,opacity] duration-150 hover:bg-[#ededed] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              Download
              <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${exportMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {exportMenuOpen && (
              <div
                role="menu"
                className="absolute left-1/2 top-full z-[100] mt-1.5 flex w-56 -translate-x-1/2 origin-top flex-col gap-0.5 rounded-[15px] border border-[#454552] bg-[#26262e]/95 p-1.5 text-xs font-medium shadow-[0_20px_50px_rgba(0,0,0,0.75)] ring-1 ring-white/10 backdrop-blur-md"
              >
                {([
                  { format: 'png' as const, label: 'PNG Image', tag: 'HD', tagClass: 'text-[#00FF85]' },
                  { format: 'webp' as const, label: 'WebP Format', tag: 'Web', tagClass: 'text-[#38bdf8]' },
                  { format: 'jpeg' as const, label: 'JPG Photo', tag: 'Solid', tagClass: 'text-[#fbbf24]' },
                ]).map((option) => (
                  <DownloadFormatRow
                    key={option.format}
                    option={option}
                    size={formatSizes[option.format]}
                    measuring={formatSizesMeasuring}
                    onSelect={(format) => {
                      setExportMenuOpen(false);
                      onExport?.(format);
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        ) : null}

      </div>
    </div>
  );

  return (
    <div className={`flex w-full flex-col gap-4 pb-28 lg:pb-0 ${inlineMode ? '' : 'px-4 lg:px-6 lg:pt-2.5'}`}>
      {inlineMode && onApplyToCanvas && resultCanvas ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void applyToCanvas()}
            disabled={applying || status === 'processing'}
            className="inline-flex h-10 items-center gap-2 rounded-[12px] bg-white px-4 text-[13px] font-medium text-black transition hover:bg-[#ededed] disabled:opacity-40"
          >
            <Check size={14} /> {applying ? 'Applying…' : 'Apply to canvas'}
          </button>
        </div>
      ) : null}

      <div className="flex w-full flex-col gap-5 lg:flex-row lg:items-start lg:gap-6">
      {/* ============================================================
          LEFT: stage + filmstrip
         ============================================================ */}
      <div className="flex w-full min-w-0 flex-1 flex-col gap-1.5 lg:sticky lg:z-40 lg:top-[var(--px-workspace-sticky-top)] lg:h-[var(--px-workspace-column-height)]">
        {stageHeader}

        <StageShell
          ref={clipRef}
          onWheel={handleWheel}
          onPointerDown={handlePanPointerDown}
          onPointerMove={handlePanPointerMove}
          onPointerUp={endPan}
          onPointerCancel={endPan}
          padClass="p-2"
          cursorClass={panActive ? (isPanning ? 'cursor-grabbing touch-none' : 'cursor-grab touch-none') : ''}
          className="min-h-[420px] w-full flex-1 lg:min-h-[320px]"
        >
          <div
            ref={contentRef}
            data-stage-zoom={zoom}
            className={`absolute inset-0 flex origin-center items-center justify-center ${
              isPanning ? '' : 'transition-transform duration-150'
            } ${panActive ? 'pointer-events-none' : ''}`}
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            }}
          >
            {stage}
          </div>

          {overlay}
        </StageShell>

        <div className="flex w-full shrink-0 items-center justify-center">
          <AiJobStrip
            jobs={jobs}
            selectedId={selectedId}
            onSelect={onSelectJob}
            onRemove={onRemoveJob}
            onAddFiles={onAddFiles}
            accept={accept}
            addLabel={addLabel}
          />
        </div>
      </div>

      {/* ============================================================
          RIGHT: sticky control rail (fixed header, scrollable panel,
          standalone pinned action footer)
         ============================================================ */}
      <aside className="pw-scale flex w-full shrink-0 flex-col overflow-hidden rounded-[24px] bg-[#101012] shadow-[0_16px_40px_rgba(0,0,0,0.75)] lg:sticky lg:top-[var(--px-workspace-sticky-top)] lg:max-h-[var(--px-workspace-column-height)] lg:w-[var(--px-panel-width)]">
        <div className="flex shrink-0 items-center justify-between gap-3 px-[18px] pb-3 pt-3 lg:pt-4">
          <div className="flex min-w-0 items-center gap-2.5">
            {icon ? (
              <span className="flex shrink-0 items-center justify-center text-[#60a5fa]">
                {icon}
              </span>
            ) : null}
            <div className="truncate text-[16px] font-medium leading-[22px] text-[#60a5fa]" title={title}>
              {title}
            </div>
          </div>

          {/* Sound preference is shared with the rest of the app. */}
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={toggleSound}
              aria-label="Toggle sound effect"
              title={
                soundOn
                  ? 'Sound chime enabled (click to mute)'
                  : 'Sound chime muted (click to enable)'
              }
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 ${
                soundOn ? 'text-white' : 'text-[#9a9aa0]'
              }`}
            >
              {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>

            <button
              type="button"
              onClick={onReset}
              disabled={status === 'processing' || resetDisabled}
              title="Reset the tool controls to their defaults"
              className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2 text-[13px] text-[#9a9aa0] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <RotateCcw size={12} />
              <span>Reset</span>
            </button>
          </div>
        </div>

        <div className="mx-3 mb-3 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain rounded-[18px] bg-[#0a0a0c] p-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {panel}
        </div>

        {/* Mobile: docked bottom bar (always visible, like Upscaler). Desktop: pinned footer of the sticky rail. */}
        <div className="fixed inset-x-0 bottom-0 z-40 shrink-0 border-t border-[#1a1a1a] bg-[#090909]/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.5)] backdrop-blur-xl lg:static lg:border-0 lg:bg-transparent lg:px-3 lg:pb-3 lg:pt-1 lg:shadow-none lg:backdrop-blur-none">
          {action}
        </div>
        </aside>
      </div>
    </div>
  );
}
