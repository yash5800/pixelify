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
  Hand,
  Image as ImageIcon,
  Images,
  RotateCcw,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { AiJobStatus } from '@/hooks/useAiJobs';
import { formatDuration, type SourceImage } from '@/utils/ai/image';
import {
  isSoundEnabled,
  playSuccessChime,
  primeAudio,
  setSoundEnabled,
} from '@/utils/notifications';
import AiJobStrip, { type AiJobStripItem } from './AiJobStrip';

interface AiWorkspaceFrameProps {
  /** Rail header identity. */
  title: string;
  subtitle: string;
  icon?: ReactNode;

  activeSource: SourceImage;
  status: AiJobStatus;
  processingLabel: string;
  completedLabel: string;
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
        {completedLabel}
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
  title,
  subtitle,
  icon,
  activeSource,
  status,
  processingLabel,
  completedLabel,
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
        {statusBadge(status, processingLabel, completedLabel, durationMs)}
      </div>

      <div className="flex h-8 shrink-0 items-center gap-0.5 rounded-full border border-[#262626] bg-[#141414] p-px">
        <button
          type="button"
          onClick={() => applyZoom(zoom - 0.25)}
          disabled={zoom <= 0.5}
          aria-label="Zoom out"
          title="Zoom out"
          className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-[#ffffff] disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ZoomOut size={15} />
        </button>
        <button
          type="button"
          onClick={() => applyZoom(1)}
          aria-label="Reset zoom"
          title="Reset zoom"
          className="h-7 min-w-11 cursor-pointer rounded-full px-2 text-center text-[12px] font-medium tabular-nums text-[#ffffff] transition-colors hover:bg-[#1c1c1c]"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => applyZoom(zoom + 0.25)}
          disabled={zoom >= 3}
          aria-label="Zoom in"
          title="Zoom in"
          className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-[#ffffff] disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ZoomIn size={15} />
        </button>
        <span className="mx-0.5 h-4 w-px bg-[#262626]" />
        <button
          type="button"
          onClick={() => {
            setPanEnabled((current) => !current);
            setIsPanning(false);
            panOriginRef.current = null;
          }}
          disabled={zoom <= 1}
          aria-label="Pan image"
          aria-pressed={panEnabled}
          title={
            zoom <= 1
              ? 'Zoom in to move the image'
              : panEnabled
                ? 'Pan enabled — drag to move'
                : 'Pan image'
          }
          className={`grid h-7 w-7 cursor-pointer place-items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
            panEnabled
              ? 'bg-[#262626] text-[#ffffff]'
              : 'text-[#999999] hover:bg-[#1c1c1c] hover:text-[#ffffff]'
          }`}
        >
          <Hand size={14} />
        </button>
        <button
          type="button"
          onClick={() => applyZoom(1)}
          aria-label="Reset zoom"
          title="Reset zoom"
          className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-[#ffffff]"
        >
          <RotateCcw size={15} />
        </button>
      </div>
    </div>
  );

  return (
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
          RIGHT: sticky control rail
         ============================================================ */}
      <aside className="flex w-full shrink-0 flex-col gap-6 rounded-[20px] border border-[#262626] bg-[#141414] p-5 sm:p-6 lg:sticky lg:top-24 lg:max-h-[calc(100vh-120px)] lg:w-[400px] lg:overflow-y-auto">
        <div>
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#262626] bg-[#1c1c1c] text-[#ffffff]">
                {icon ?? <Images className="h-[18px] w-[18px]" />}
              </div>
              <div className="min-w-0">
                <div
                  className="truncate text-[22px] font-bold leading-[1.2] tracking-[-0.8px] text-[#ffffff]"
                  title={title}
                >
                  {title}
                </div>
                <div
                  className="mt-0.5 truncate text-[12px] font-normal leading-[1.2] tracking-[-0.12px] text-[#999999]"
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
                className={`grid h-9 w-9 cursor-pointer place-items-center rounded-full border transition-colors ${
                  soundOn
                    ? 'border-[#262626] bg-[#1c1c1c] text-[#ffffff]'
                    : 'border-transparent bg-[#090909] text-[#999999] hover:bg-[#1c1c1c] hover:text-[#ffffff]'
                }`}
              >
                {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
              </button>

              <button
                type="button"
                onClick={onReset}
                disabled={status === 'processing'}
                title="Reset the tool controls to their defaults"
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#1c1c1c] px-3 text-[12px] font-medium tracking-[-0.12px] text-[#ffffff] transition-colors hover:bg-[#262626] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-5 border-b border-[#262626] pb-5">
          {panel}
        </div>

        <div className="mt-auto">{action}</div>
      </aside>
    </div>
  );
}
