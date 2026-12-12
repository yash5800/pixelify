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
  Image as ImageIcon,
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
import StageZoomControls from '@/components/StageZoomControls';
import WorkspaceChrome from '@/components/workspace/WorkspaceChrome';
import type { WorkspaceId } from '@/components/workspace/tools';
import AiJobStrip, { type AiJobStripItem } from './AiJobStrip';

interface AiWorkspaceFrameProps {
  /** Which workspace this frame belongs to; enables the shared chrome. */
  workspace?: WorkspaceId;
  /** Finished canvas, offered to Share / Present / Send to. */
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
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#0099ff]/30 bg-[#0099ff]/10 h-8 px-2.5 text-[11px] font-medium leading-none tracking-[-0.11px] text-[#0099ff]">
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0099ff] opacity-60 motion-reduce:hidden" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#0099ff]" />
        </span>
        {processingLabel}
      </span>
    );
  }
  if (status === 'completed') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#262626] bg-[#141414] h-8 px-2.5 text-[11px] font-medium leading-none tracking-[-0.11px] text-[#22c55e]">
        <Check size={11} strokeWidth={2.6} />
        <span>
          {completedLabel}
          {modelName ? ` with ${modelName}` : ''}
        </span>
        {durationMs != null && durationMs > 0 ? (
          <span className="tabular-nums text-[#999999]">
            · {formatDuration(durationMs)}
          </span>
        ) : null}
      </span>
    );
  }
  if (status === 'error') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#ff5577]/25 bg-[#ff5577]/10 h-8 px-2.5 text-[11px] font-medium leading-none tracking-[-0.11px] text-[#ff5577]">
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
  workspace,
  resultCanvas,
  onApplyToCanvas,
  inlineMode = false,
  title,
  subtitle,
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
  stage,
  overlay,
  panel,
  action,
}: AiWorkspaceFrameProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [panEnabled, setPanEnabled] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [applying, setApplying] = useState(false);

  const clipRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const panOriginRef = useRef<{
    pointerX: number;
    pointerY: number;
    panX: number;
    panY: number;
  } | null>(null);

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
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="inline-flex h-8 min-w-0 max-w-[180px] items-center gap-1.5 rounded-full border border-[#262626] bg-[#141414] px-2.5 text-[12px] font-medium leading-none tracking-[-0.12px] text-[#999999] sm:max-w-xs">
          <ImageIcon size={12} className="shrink-0" />
          <span className="truncate">{activeSource.name}</span>
        </span>
        {statusBadge(status, processingLabel, completedLabel, modelName, durationMs)}
      </div>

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
    </div>
  );

  return (
    <div className="flex w-full flex-col gap-4">
      {workspace && !inlineMode ? (
        <WorkspaceChrome
          workspace={workspace}
          image={{
            fileName: activeSource.name,
            url: activeSource.url,
            canvas: resultCanvas ?? null,
          }}
        >
          {onApplyToCanvas && resultCanvas ? (
            <button
              type="button"
              onClick={() => void applyToCanvas()}
              disabled={applying || status === 'processing'}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-3 text-[11px] font-semibold text-black transition hover:bg-white/90 disabled:opacity-50"
            >
              <Check size={13} /> {applying ? 'Applying…' : 'Apply to canvas'}
            </button>
          ) : null}
        </WorkspaceChrome>
      ) : null}

      {inlineMode && onApplyToCanvas && resultCanvas ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void applyToCanvas()}
            disabled={applying || status === 'processing'}
            className="inline-flex h-9 items-center gap-2 rounded-full bg-white px-4 text-[12px] font-semibold text-black transition hover:bg-white/90 disabled:opacity-50"
          >
            <Check size={14} /> {applying ? 'Applying…' : 'Apply to canvas'}
          </button>
        </div>
      ) : null}

      <div className="flex w-full flex-col gap-5 lg:flex-row lg:items-start">
      {/* ============================================================
          LEFT: stage + filmstrip
         ============================================================ */}
      <div className="flex w-full min-w-0 flex-1 flex-col gap-4">
        {stageHeader}

        <div
          ref={clipRef}
          onWheel={handleWheel}
          onPointerDown={handlePanPointerDown}
          onPointerMove={handlePanPointerMove}
          onPointerUp={endPan}
          onPointerCancel={endPan}
          className={`relative isolate flex min-h-[320px] w-full select-none items-center justify-center overflow-hidden rounded-[20px] border border-[#262626] bg-[#090909] p-3 sm:p-4 lg:h-[860px] lg:max-h-[88vh] ${
            panActive
              ? isPanning
                ? 'cursor-grabbing touch-none'
                : 'cursor-grab touch-none'
              : ''
          }`}
        >
          <div
            ref={contentRef}
            data-stage-zoom={zoom}
            className={`relative flex h-full w-full origin-center items-center justify-center ${
              isPanning ? '' : 'transition-transform duration-150'
            } ${panActive ? 'pointer-events-none' : ''}`}
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            }}
          >
            {stage}
          </div>

          {overlay}
        </div>

        <div className="flex w-full items-center justify-center pt-1">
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
      <aside className="flex w-full shrink-0 flex-col rounded-[20px] border border-[#262626] bg-[#141414] p-5 sm:p-6 lg:sticky lg:top-24 lg:max-h-[calc(100vh-120px)] lg:w-[400px] lg:overflow-hidden">
        <div className="shrink-0 border-b border-[#262626] pb-4">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#262626] bg-[#1c1c1c] text-[#0099ff]">
                {icon ?? <Images className="h-4 w-4" />}
              </div>
              <div className="min-w-0">
                <div
                  className="text-[15px] font-semibold leading-tight tracking-[-0.02em] text-[#ffffff] sm:text-base"
                  title={title}
                >
                  {title}
                </div>
                <div
                  className="mt-0.5 text-[11.5px] font-normal leading-snug tracking-[-0.01em] text-[#999999]"
                  title={subtitle}
                >
                  {subtitle}
                </div>
              </div>
            </div>

            {/* Sound preference is shared with the rest of the app. */}
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={toggleSound}
                aria-label="Toggle sound effect"
                title={
                  soundOn
                    ? 'Sound chime enabled (click to mute)'
                    : 'Sound chime muted (click to enable)'
                }
                className={`grid h-8 w-8 cursor-pointer place-items-center rounded-full border transition-colors active:scale-[0.97] ${
                  soundOn
                    ? 'border-[#262626] bg-[#1c1c1c] text-[#ffffff]'
                    : 'border-transparent bg-[#090909] text-[#999999] hover:bg-[#1c1c1c] hover:text-[#ffffff]'
                }`}
              >
                {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
              </button>

              <button
                type="button"
                onClick={onReset}
                disabled={status === 'processing'}
                title="Reset the tool controls to their defaults"
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#1c1c1c] px-2.5 text-[11.5px] font-medium tracking-[-0.12px] text-[#ffffff] transition-colors hover:bg-[#262626] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <RotateCcw size={12} />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto py-4 pr-0.5 [&>section:first-child]:border-t-0 [&>section:first-child]:pt-0">
          {panel}
        </div>

        <div className="mt-auto shrink-0 border-t border-[#262626] pt-4">
          {action}
        </div>
        </aside>
      </div>
    </div>
  );
}
