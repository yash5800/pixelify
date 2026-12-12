import React, { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { MODELS, buildPresetOptions } from "../lib/constants";
import { formatBytes } from "../lib/bgUtils";
import { useTranslation } from '@/locales';
import type {
  ModelKey,
  Step,
  EnhancementOptions,
  ScaleFactor,
  UpscaleItem,
} from "../types";
import ParameterSlider from "./ParameterSlider";
import GenerationOverlay, {
  GENERATION_FADE_MS,
  useMediaQuery,
} from "./GenerationOverlay";
import {
  Sparkles,
  RotateCcw,
  ChevronDown,
  Check,
  Download,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
  Images,
} from "lucide-react";
import StageZoomControls from "./StageZoomControls";
import WorkspaceChrome from "./workspace/WorkspaceChrome";
import {
  isSoundEnabled,
  setSoundEnabled,
  playSuccessChime,
  primeAudio,
} from "../utils/notifications";

/* ============================================================
   IMAGE CIRCLE ICON (Replacement for header star)
   Derived from public/image-circle.svg
   ============================================================ */
function ImageCircleIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <path
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        d="M22 12a9.966 9.966 0 0 1-.832 4M12 22a9.966 9.966 0 0 0 7.071-2.929M2 12a9.966 9.966 0 0 1 2.929-7.071M12 2a9.966 9.966 0 0 0-4 .832m0 18.336A10.02 10.02 0 0 1 2.832 16m13-13A10.02 10.02 0 0 1 21 8.168"
      />
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M7.545 12.095a4.55 4.55 0 0 1 9.068-.54c-2.271.051-3.942.557-5.143 1.284 1.085.378 2.17 1.018 3.007 2.059a.75.75 0 0 1-1.169.94c-.79-.981-1.907-1.524-3.049-1.789a8.265 8.265 0 0 0-2.359-.19 4.535 4.535 0 0 1-.355-1.764zm4.55-6.36a6.36 6.36 0 1 0 0 12.72 6.36 6.36 0 0 0 0-12.72zm-1.909 3.087c-.224 0-.547.063-.83.267-.31.224-.534.592-.534 1.097s.223.873.534 1.097c.283.204.606.267.83.267.224 0 .547-.063.83-.267.311-.224.534-.592.534-1.097s-.223-.873-.534-1.097a1.459 1.459 0 0 0-.83-.267z"
        clipRule="evenodd"
      />
    </svg>
  );
}

interface UpscaleWorkspaceProps {
  items: UpscaleItem[];
  selectedId: string;
  onSelectId: (id: string) => void;
  onRemoveId: (id: string) => void;
  onAddFile: (file: File) => void;

  /** Blocking model load only (the run's own download); prefetches stay silent. */
  isLoading: boolean;
  /** 0–100 real progress of the blocking neural model load (null when idle). */
  modelProgress?: number | null;

  onModelChange: (id: string, key: ModelKey) => void;
  onOptionsChange: (id: string, options: EnhancementOptions) => void;
  onResetSettings: (id: string) => void;

  onUpscale: (id: string) => void;
  /** Aborts the in-flight enhancement for the active item (Cancel button while processing). */
  onCancel?: (id: string) => void;
  onDownload: (id: string, format?: "png" | "webp" | "jpeg") => Promise<void> | void;
  onReset?: () => void;

  /** MOBILE: close the editor and return to the upscaler home (upload step) */
  onExitWorkspace?: () => void;
  /** Apply the active finished result to the editor that opened this workspace. */
  onApplyToCanvas?: (result: Blob) => void | Promise<void>;
  /** Hide route-switching chrome when this workspace is embedded in the editor. */
  inlineMode?: boolean;
}

/* ============================================================
   DEFAULT ENHANCEMENT SETTINGS
   All advanced enhancement controls start at 50.
   ============================================================ */

const DEFAULT_ENHANCEMENT_SETTINGS = {
  sharpness: 50,
  denoise: 50,
  faceEnhancement: 50,
  colorLevel: 50,
  hdrLevel: 50,
  brightness: 50,
  contrast: 50,
};

/* ============================================================
   MODEL GLYPH ICONS (image-2 style tile icons)
   Simple monochrome glyphs rendered inside a rounded tile.
   ============================================================ */

function ModelGlyph({ model, className = "h-4.5 w-4.5" }: { model: ModelKey; className?: string }) {
  if (model === "vitality") {
    /* Crisp diagonal edges */
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <rect x="3" y="3" width="7" height="7" rx="1.6" />
        <rect x="14" y="14" width="7" height="7" rx="1.6" />
        <rect x="12.5" y="8" width="4" height="4" rx="1" opacity="0.5" />
        <rect x="7.5" y="12" width="4" height="4" rx="1" opacity="0.5" />
      </svg>
    );
  }

  if (model === "pixel-dance") {
    /* Rising detail bars */
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <rect x="4" y="13.5" width="3.6" height="6.5" rx="1" opacity="0.55" />
        <rect x="10.2" y="9" width="3.6" height="11" rx="1" opacity="0.8" />
        <rect x="16.4" y="4" width="3.6" height="16" rx="1" />
      </svg>
    );
  }

  /* alpha-satoru - layered restoration stack */
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <rect x="3" y="14" width="7" height="7" rx="1.6" opacity="0.5" />
      <rect x="8.5" y="8.5" width="7" height="7" rx="1.6" opacity="0.75" />
      <rect x="14" y="3" width="7" height="7" rx="1.6" />
    </svg>
  );
}

interface ModelDropdownProps {
  selectedKey: ModelKey;
  onChange: (key: ModelKey) => void;
  disabled?: boolean;
}

function ModelDropdown({
  selectedKey,
  onChange,
  disabled,
}: ModelDropdownProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const MODEL_METADATA: Record<
    ModelKey,
    { label: string; full: string; desc: string; popular?: boolean }
  > = {
    vitality: {
      label: "Vitality",
      full: MODELS.vitality?.name || "Vitality",
      desc: t.upscaleWorkspace?.modelVitalityDesc || "Fastest model, crisp clean edges.",
      popular: true,
    },
    'pixel-dance': {
      label: "Pixel-Dance",
      full: MODELS['pixel-dance']?.name || "Pixel-Dance",
      desc: t.upscaleWorkspace?.modelPixelDanceDesc || "Max detail, up to 8K output.",
    },
    'alpha-satoru': {
      label: "Alpha-Satoru",
      full: MODELS['alpha-satoru']?.name || "Alpha-Satoru",
      desc: t.upscaleWorkspace?.modelAlphaSatoruDesc || "Natural detail for portraits & photos.",
    },
  };

  const renderRow = (key: ModelKey, isSelected: boolean, onClick: () => void) => {
    const meta = MODEL_METADATA[key];

    return (
      <button
        key={key}
        type="button"
        role="option"
        aria-selected={isSelected}
        onClick={onClick}
        className={`
          group flex w-full cursor-pointer items-center gap-3 rounded-xl p-3 text-left transition-colors duration-150
          ${isSelected
            ? "bg-[#0099ff]/[0.1]"
            : "hover:bg-[#1c1c1c]"
          }
        `}
      >
        {/* ICON TILE */}
        <div
          className={`
            flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors duration-150
            ${isSelected
              ? "border-[#0099ff]/40 bg-[#0099ff]/15 text-[#0099ff]"
              : "border-[#262626] bg-[#1c1c1c] text-white/85 group-hover:text-white"
            }
          `}
        >
          <ModelGlyph model={key} className="h-4 w-4" />
        </div>

        {/* NAME + SIMPLE 1-LINE DESCRIPTION */}
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-semibold text-white" title={meta.full}>
            {meta.label}
          </div>
          <div className="mt-0.5 truncate text-[11px] text-[#999999]">
            {meta.desc}
          </div>
        </div>

        {/* RIGHT: POPULAR TAG (top right) + CHECK */}
        {meta.popular && (
          <span className="shrink-0 rounded-full border border-[#262626] bg-[#1c1c1c] px-2 py-0.5 text-[9.5px] font-semibold text-white/90">
            {t.upscaleWorkspace?.popular || "Popular"}
          </span>
        )}
        {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#0099ff]" />}
      </button>
    );
  };

  return (
    <div className="relative w-full" ref={dropdownRef}>
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`
          flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-[border-color,background-color,box-shadow] duration-150
          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099ff]
          ${open
            ? "border-[#0099ff] bg-[#1c1c1c]"
            : "border-[#262626] bg-[#141414] hover:border-[#383838] hover:bg-[#1c1c1c]"
          }
          ${disabled ? "opacity-40 cursor-not-allowed pointer-events-none" : "cursor-pointer"}
        `}
      >
        {/* ICON TILE */}
        <div
          className={`
            flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border
            ${selectedKey === "vitality"
              ? "border-[#0099ff]/40 bg-[#0099ff]/15 text-[#0099ff]"
              : "border-[#262626] bg-[#1c1c1c] text-white/85"
            }
          `}
        >
          <ModelGlyph model={selectedKey} className="h-4 w-4" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-semibold text-white" title={MODEL_METADATA[selectedKey].full}>
            {MODEL_METADATA[selectedKey].label}
          </div>
          <div className="mt-0.5 truncate text-[11px] text-[#999999]">
            {MODEL_METADATA[selectedKey].desc}
          </div>
        </div>

        {MODEL_METADATA[selectedKey].popular && (
          <span className="shrink-0 rounded-full border border-[#262626] bg-[#1c1c1c] px-2 py-0.5 text-[9.5px] font-semibold text-white/90">
            {t.upscaleWorkspace?.popular || "Popular"}
          </span>
        )}

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#999999] transition-transform duration-200 ${open ? "rotate-180 text-[#0099ff]" : ""
            }`}
        />
      </button>

      {/* Popover Menu */}
      {open && (
        <div
          role="listbox"
          className="origin-top absolute left-0 right-0 top-full z-50 mt-2 flex flex-col gap-0.5 rounded-2xl border border-[#262626] bg-[#141414] p-2 shadow-2xl animate-in fade-in slide-in-from-top-2 duration-150"
        >
          {(Object.keys(MODELS) as ModelKey[]).map((key) =>
            renderRow(key, key === selectedKey, () => {
              onChange(key);
              setOpen(false);
            })
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================
   MAIN UPSCALE WORKSPACE
   ============================================================ */

export default function UpscaleWorkspace({
  items,
  selectedId,
  onSelectId,
  onRemoveId,
  onAddFile,
  isLoading,
  modelProgress,
  onModelChange,
  onOptionsChange,
  onResetSettings,
  onUpscale,
  onCancel,
  onDownload,
  onReset,
  onExitWorkspace,
  onApplyToCanvas,
  inlineMode = false,
}: UpscaleWorkspaceProps) {
  const { t } = useTranslation();
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());

  // Download-format menu (WebP default, PNG/JPEG on demand) and its busy flag
  // so a large re-encode cannot be triggered twice from a double click.
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [applyingToCanvas, setApplyingToCanvas] = useState(false);
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);
  const downloadingRef = useRef(false);

  useEffect(() => {
    if (!downloadMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!downloadMenuRef.current?.contains(event.target as Node)) {
        setDownloadMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [downloadMenuOpen]);

  const handleToggleSound = () => {
    primeAudio();
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) {
      playSuccessChime();
    }
  };

  const activeItem = items.find((i) => i.id === selectedId) || items[0];
  if (!activeItem) return null;

  // Viewport Zoom & Pan state (hand tool mirrors the other AI workspaces)
  const [viewportZoom, setViewportZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [panEnabled, setPanEnabled] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const panOriginRef = useRef<{
    pointerX: number;
    pointerY: number;
    panX: number;
    panY: number;
  } | null>(null);
  const mobileStageRef = useRef<HTMLDivElement | null>(null);
  const desktopStageRef = useRef<HTMLDivElement | null>(null);

  // A new item always starts at a neutral zoom with the hand tool off.
  useEffect(() => {
    setViewportZoom(1);
    setPan({ x: 0, y: 0 });
    setPanEnabled(false);
    setIsPanning(false);
    panOriginRef.current = null;
  }, [activeItem?.id]);

  const getActiveStage = () => {
    const mobile = mobileStageRef.current;
    if (mobile && mobile.getBoundingClientRect().width > 0) return mobile;
    const desktop = desktopStageRef.current;
    if (desktop && desktop.getBoundingClientRect().width > 0) return desktop;
    return mobile || desktop;
  };

  /**
   * Keep the image inside its stage: panning can only move it by the amount
   * the scaled media overflows the clipping frame on each axis.
   */
  const clampPan = (
    next: { x: number; y: number },
    nextZoom: number
  ): { x: number; y: number } => {
    if (nextZoom <= 1) return { x: 0, y: 0 };
    const stage = getActiveStage();
    if (!stage) return next;
    const rect = stage.getBoundingClientRect();
    const wrapper = stage.firstElementChild as HTMLElement | null;
    const boxWidth = wrapper?.offsetWidth || rect.width;
    const boxHeight = wrapper?.offsetHeight || rect.height;
    const media = wrapper?.querySelector("img") as HTMLImageElement | null;
    let contentWidth = boxWidth;
    let contentHeight = boxHeight;
    if (media?.naturalWidth && media?.naturalHeight) {
      const fit = Math.min(
        boxWidth / media.naturalWidth,
        boxHeight / media.naturalHeight
      );
      contentWidth = media.naturalWidth * fit;
      contentHeight = media.naturalHeight * fit;
    }
    const maxX = Math.max(0, (contentWidth * nextZoom - rect.width) / 2);
    const maxY = Math.max(0, (contentHeight * nextZoom - rect.height) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, next.x)),
      y: Math.max(-maxY, Math.min(maxY, next.y)),
    };
  };

  const updateViewportZoom = (next: number) => {
    const value = Math.min(3, Math.max(0.5, Math.round(next * 100) / 100));
    setViewportZoom(value);
    setPan((current) => clampPan(current, value));
    if (value <= 1) {
      setPanEnabled(false);
      setIsPanning(false);
      panOriginRef.current = null;
    }
  };

  const panActive = panEnabled && viewportZoom > 1;

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!panActive) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.tagName === "INPUT" || target.tagName === "BUTTON") return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    panOriginRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    setIsPanning(true);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = panOriginRef.current;
    if (!origin) return;
    setPan(
      clampPan(
        {
          x: origin.panX + (e.clientX - origin.pointerX),
          y: origin.panY + (e.clientY - origin.pointerY),
        },
        viewportZoom
      )
    );
  };

  const endStagePan = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!panOriginRef.current) return;
    panOriginRef.current = null;
    setIsPanning(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* pointer capture may already be released */
    }
  };

  /* ----------------------------------------------------------
     GENERATION OVERLAY STATE (CSS churn / hold / fade)
     ---------------------------------------------------------- */
  const isLargeScreen = useMediaQuery("(min-width: 1024px)");
  const [generationHold, setGenerationHold] = useState(false);
  const [handoffUrl, setHandoffUrl] = useState<string | null>(null);
  const lastResultRef = useRef("");
  const prevStatusRef = useRef<string>("");

  // Track the newest result and, when a run starts, capture the previous
  // one as the boil handoff. The hold keeps the overlay mounted through
  // the completion ceremony (reveal -> hold -> fade).
  useEffect(() => {
    const status = activeItem?.status;
    if (!status) return;
    if (status === "completed" && activeItem?.result) {
      lastResultRef.current = activeItem.result.blobUrl || "";
    }
    if (status === "processing" && prevStatusRef.current !== "processing") {
      setHandoffUrl(lastResultRef.current || null);
      setGenerationHold(true);
    }
    if (status === "error" || status === "idle") {
      setGenerationHold(false);
      setHandoffUrl(null);
    }
    prevStatusRef.current = status;
  }, [activeItem?.status, activeItem?.result, activeItem?.id]);

  // Switching items resets the overlay to the new item's state.
  useEffect(() => {
    prevStatusRef.current = activeItem?.status ?? "";
    lastResultRef.current = activeItem?.result?.blobUrl || "";
    setHandoffUrl(null);
    setGenerationHold(activeItem?.status === "processing");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeItem?.id]);

  const handleGenerationFinished = useCallback(() => {
    setGenerationHold(false);
  }, []);

  /* Backstop: once the result is on the stage the churn must not outlive it.
     Release the hold right after the fade even if the overlay's own callback
     never lands (busy main thread, aborted effect). */
  const resultReady = activeItem?.status === "completed" && !!activeItem?.result;
  useEffect(() => {
    if (!resultReady) return;
    const id = setTimeout(() => setGenerationHold(false), GENERATION_FADE_MS + 80);
    return () => clearTimeout(id);
  }, [resultReady, activeItem?.result]);

  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.25 : -0.25;
      updateViewportZoom(viewportZoom + delta);
    } else if (panActive) {
      setPan((current) =>
        clampPan(
          {
            x: current.x - e.deltaX,
            y: current.y - e.deltaY,
          },
          viewportZoom
        )
      );
    }
  };

  // Stage header bar matching BGRemoveWorkspace style (compact on mobile)
  const stageHeaderBar = (
    <div className="flex w-full items-center justify-between gap-2 px-1 sm:px-2 pt-1 pb-0">
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
        <span className="text-[10.5px] sm:text-xs font-mono px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full bg-[#141414] text-white border border-[#262626] font-semibold truncate max-w-[130px] sm:max-w-xs">
          📁 {activeItem?.name || "Untitled Image"}
        </span>
        {activeItem.status === "completed" && !!activeItem.result && (
          <span className="text-[9.5px] sm:text-[11px] font-mono px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[#22c55e]/15 text-[#22c55e] border border-[#22c55e]/30 font-semibold shrink-0">
            ✓ {t.upscaleWorkspace?.enhancedBadge || "Enhanced"} {activeItem?.options?.scale ? `${activeItem.options.scale}x` : ""}{(() => {
              const ms = activeItem.result?.time;
              if (!ms || ms <= 0) return "";
              const totalSeconds = ms / 1000;
              if (totalSeconds < 60) return ` · ${totalSeconds.toFixed(1)}s`;
              const minutes = Math.floor(totalSeconds / 60);
              const seconds = Math.round(totalSeconds % 60);
              return ` · ${minutes}m ${seconds}s`;
            })()}
          </span>
        )}
        {activeItem.status === "processing" && (
          <span className="text-[9.5px] sm:text-[11px] font-mono px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[#0099ff]/15 text-[#0099ff] border border-[#0099ff]/30 font-semibold shrink-0 animate-pulse">
            ⚡ {t.upscaleWorkspace?.enhancingBadge || "Enhancing..."}
          </span>
        )}
      </div>

      <StageZoomControls
        zoom={viewportZoom}
        onZoomChange={updateViewportZoom}
        panEnabled={panEnabled}
        onPanEnabledChange={(enabled) => {
          setPanEnabled(enabled);
          setIsPanning(false);
          panOriginRef.current = null;
        }}
      />
    </div>
  );

  const isProcessing = activeItem.status === "processing";
  const hasResult = activeItem.status === "completed" && !!activeItem.result;
  const resultUrl = activeItem.result?.blobUrl || "";
  const imageUrl = activeItem.url;
  const modelKey = activeItem.modelKey;
  const options = activeItem.options;
  const busy = isProcessing || isLoading;
  const model = MODELS[modelKey];

  /* ----------------------------------------------------------
     GENERATION OVERLAY PROPS
     ---------------------------------------------------------- */
  // `isLoading` here is the blocking flag only: an enhancement run waiting on
  // its model. Background prefetches (upload, page idle warmup, model switch)
  // never raise it, so browsing the workspace with an image uploaded stays
  // calm instead of showing "Loading AI model" before Enhance is clicked.
  const modelLoading = isLoading;
  const generationActive = isProcessing || modelLoading || generationHold;
  const generationLabel = modelLoading
    ? (t.upscaleWorkspace?.loadingModel || "Loading AI model").replace(/\s*\.{2,}$/, "")
    : t.upscaleWorkspace?.enhancingImage || "Enhancing";
  const generationPercent = modelLoading
    ? modelProgress
    : (activeItem.progress?.percent ?? null);
  const generationRevealUrl = hasResult ? resultUrl : null;
  // The churn blurs the previous result underneath on a re-run; otherwise
  // it sits over the image being upscaled.
  const generationImages = useMemo(
    () => (handoffUrl ? [handoffUrl] : [activeItem.url]),
    [handoffUrl, activeItem.url]
  );

  /* ----------------------------------------------------------
     RESET ADVANCED SETTINGS
     ---------------------------------------------------------- */
  const resetEnhancementSettings = () => {
    if (busy) return;
    onResetSettings(activeItem.id);
  };

  /* ----------------------------------------------------------
     SCALE SELECTION
     ---------------------------------------------------------- */
  const selectScale = (scale: ScaleFactor) => {
    if (busy) return;

    onOptionsChange(activeItem.id, {
      ...options,
      scale,
    });
  };

  /* ----------------------------------------------------------
     CANCEL PROCESSING → aborts the in-flight upscale run
     ---------------------------------------------------------- */
  const handleCancelProcessing = () => {
    if (isProcessing && onCancel) {
      setGenerationHold(false);
      setHandoffUrl(null);
      onCancel(activeItem.id);
    }
  };

  /* ----------------------------------------------------------
     MOBILE: CANCEL (X) → back to the upscaler home
     ---------------------------------------------------------- */
  const handleExitWorkspace = () => {
    if (onExitWorkspace) {
      onExitWorkspace();
    } else {
      onReset?.();
    }
  };

  /* ----------------------------------------------------------
     SHARED ADVANCED CONTROLS (presets + sliders)
     Rendered inside the desktop collapsible and - on mobile -
     inside the scrollable advanced view of the same card.
     ---------------------------------------------------------- */
  const advancedControls = (
    <>
      {/* Presets - each preset applies real enhancement values. Moving any
          slider manually clears the active preset selection. */}
      {model?.presets && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs font-medium text-[#999999]">
              {t.upscaleWorkspace?.preset || "Preset"}
            </div>
            {options.preset && (
              <span className="rounded-full bg-[#0099ff]/15 border border-[#0099ff]/30 px-2 py-0.5 text-[10px] font-semibold text-[#0099ff]">
                {options.preset}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {model.presets.map((p: string) => {
              const active = options.preset === p;

              return (
                <button
                  key={p}
                  type="button"
                  disabled={busy}
                  aria-pressed={active}
                  onClick={() =>
                    onOptionsChange(
                      activeItem.id,
                      buildPresetOptions(modelKey, p, options)
                    )
                  }
                  className={`
                    rounded-full
                    px-3
                    py-1.5
                    text-xs
                    font-medium
                    transition-[background-color,border-color,color,transform] duration-150
                    active:scale-[0.97]
                    disabled:opacity-30
                    cursor-pointer
                    ${active
                      ? "border border-[#0099ff] bg-[#0099ff]/15 text-white font-semibold"
                      : "border border-[#262626] bg-[#141414] text-[#999999] hover:border-[#383838] hover:bg-[#1c1c1c] hover:text-white"
                    }
                  `}
                >
                  {p}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Sliders with disabled={busy} and fixed tooltips.
          Moving a slider clears the active preset (custom tuning). */}
      <ParameterSlider
        label={t.upscaleWorkspace?.sharpness || "Sharpness"}
        value={options.sharpness ?? options.sharpenLevel ?? 50}
        min={0}
        max={100}
        disabled={busy}
        onChange={(value) => onOptionsChange(activeItem.id, { ...options, preset: undefined, sharpness: value, sharpenLevel: value, sharpen: true })}
        info={t.upscaleWorkspace?.sharpnessDesc || "Controls how strongly fine edges and details are enhanced."}
      />

      <ParameterSlider
        label={t.upscaleWorkspace?.denoise || "Denoise"}
        value={options.denoise ?? options.removeNoiseLevel ?? 50}
        min={0}
        max={100}
        disabled={busy}
        onChange={(value) => onOptionsChange(activeItem.id, { ...options, preset: undefined, denoise: value, removeNoiseLevel: value, removeNoise: true })}
        info={t.upscaleWorkspace?.denoiseDesc || "Reduces noise, grain and compression artifacts."}
      />

      {model?.features?.faceRestore && (
        <ParameterSlider
          label={t.upscaleWorkspace?.faceEnhance || "Face enhancement"}
          value={options.faceEnhancement ?? options.faceRestoreLevel ?? 50}
          min={0}
          max={100}
          disabled={busy}
          onChange={(value) => onOptionsChange(activeItem.id, { ...options, preset: undefined, faceEnhancement: value, faceRestoreLevel: value, faceRestore: true } as EnhancementOptions)}
          info={t.upscaleWorkspace?.faceEnhanceDesc || "Controls the strength of facial detail restoration."}
        />
      )}

      {model?.features?.colorEnhance && (
        <ParameterSlider
          label={t.upscaleWorkspace?.colorEnhance || "Color enhancement"}
          value={options.colorLevel ?? 50}
          min={0}
          max={100}
          disabled={busy}
          onChange={(value) => onOptionsChange(activeItem.id, { ...options, preset: undefined, colorLevel: value, colorEnhance: value !== 50 } as EnhancementOptions)}
          info={t.upscaleWorkspace?.colorEnhanceDesc || "Enhances color richness, vibrancy and overall color balance."}
        />
      )}

      {model?.features?.hdrBoost && (
        <ParameterSlider
          label={t.upscaleWorkspace?.hdr || "HDR"}
          value={options.hdrLevel ?? 50}
          min={0}
          max={100}
          disabled={busy}
          onChange={(value) => onOptionsChange(activeItem.id, { ...options, preset: undefined, hdrLevel: value, hdrBoost: value !== 50 } as EnhancementOptions)}
          info={t.upscaleWorkspace?.hdrDesc || "Enhances dynamic range, highlights and shadow details."}
        />
      )}

      <ParameterSlider
        label={t.upscaleWorkspace?.brightness || "Brightness"}
        value={options.brightness ?? 50}
        min={0}
        max={100}
        disabled={busy}
        onChange={(value) => onOptionsChange(activeItem.id, { ...options, preset: undefined, brightness: value } as EnhancementOptions)}
        info={t.upscaleWorkspace?.brightnessDesc || "Adjusts the overall brightness of the image."}
      />

      <ParameterSlider
        label={t.upscaleWorkspace?.contrast || "Contrast"}
        value={options.contrast ?? 50}
        min={0}
        max={100}
        disabled={busy}
        onChange={(value) => onOptionsChange(activeItem.id, { ...options, preset: undefined, contrast: value } as EnhancementOptions)}
        info={t.upscaleWorkspace?.contrastDesc || "Controls the difference between light and dark areas."}
      />
    </>
  );

  /* ----------------------------------------------------------
     MOBILE: ADVANCED SETTINGS TOGGLE ROW (label left, icon right
     - matches the reference design). Toggles between the basic
     controls (Model / Scale factor) and the advanced sliders.
     ---------------------------------------------------------- */
  const advancedToggleRow = (
    <button
      type="button"
      onClick={() => setAdvancedOpen((v) => !v)}
      disabled={busy}
      aria-expanded={advancedOpen}
      className={`
        flex
        w-full
        items-center
        justify-between
        rounded-xl
        border
        p-3.5
        text-left
        text-sm
        font-semibold
        transition-colors duration-150
        cursor-pointer
        disabled:opacity-40
        ${advancedOpen
          ? "border-[#0099ff]/50 bg-[#1c1c1c] text-white"
          : "border-[#262626] bg-[#141414] text-white/90 hover:bg-[#1c1c1c]"
        }
      `}
    >
      <span>{t.upscaleWorkspace?.advancedSettings || "Advanced Settings"}</span>

      <SlidersHorizontal
        className={`h-4 w-4 ${advancedOpen ? "text-[#0099ff]" : "text-[#999999]"}`}
      />
    </button>
  );

  /* ----------------------------------------------------------
     DOWNLOAD FORMAT
     The in-memory master is a lossless PNG (~1 byte/pixel — a 48 MP
     upscale is ~50 MB). Photos are re-encoded to WebP on download by
     default, with PNG kept for archival use and JPEG for the smallest file.
     ---------------------------------------------------------- */
  const downloadOptions = [
    {
      format: "webp" as const,
      label: t.upscaleWorkspace?.fmtWebp || "WebP",
      badge: t.upscaleWorkspace?.fmtRecommended || "Recommended",
      hint: t.upscaleWorkspace?.fmtWebpHint || "~7x smaller · no visible loss",
    },
    {
      format: "jpeg" as const,
      label: t.upscaleWorkspace?.fmtJpeg || "JPEG",
      badge: t.upscaleWorkspace?.fmtSmallest || "Smallest",
      hint: t.upscaleWorkspace?.fmtJpegHint || "No transparency · photos only",
    },
    {
      format: "png" as const,
      label: t.upscaleWorkspace?.fmtPng || "PNG",
      badge: t.upscaleWorkspace?.fmtLossless || "Lossless",
      hint: activeItem.result?.bytes
        ? `Master · ${formatBytes(activeItem.result.bytes)}`
        : "Master · large file",
    },
  ];

  const handleDownload = async (format: "png" | "webp" | "jpeg") => {
    if (downloadingRef.current) return;
    downloadingRef.current = true;
    setDownloadMenuOpen(false);
    setDownloading(true);
    try {
      await onDownload(activeItem.id, format);
    } finally {
      downloadingRef.current = false;
      setDownloading(false);
    }
  };

  /* ----------------------------------------------------------
     SHARED PRIMARY ACTION BUTTON - identical on mobile and desktop
     (idle → "Upscale {scale}x" · completed → "Download Result").
     While processing, the same row gains a Cancel button next to
     the disabled Enhancing… button.
     ---------------------------------------------------------- */
  const actionArea = (
    <div className="shrink-0">
      {hasResult ? (
        <div className="flex items-center gap-2">
          <div
            className="relative flex-1"
            ref={downloadMenuRef}
            onKeyDown={(event) => {
              if (event.key === "Escape") setDownloadMenuOpen(false);
            }}
          >
            <div className="flex items-stretch overflow-hidden rounded-full bg-[#ffffff] shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
              <button
                type="button"
                onClick={() => handleDownload("webp")}
                disabled={downloading}
                className="
                  flex flex-1 cursor-pointer items-center justify-center gap-2
                  whitespace-nowrap px-4 py-3 text-sm font-semibold text-black
                  transition-[background-color,transform] duration-150 hover:bg-[#ededed] active:scale-[0.97]
                  disabled:opacity-60 sm:px-5
                "
              >
                <Download className="h-4 w-4" />
                <span>
                  {downloading
                    ? t.upscaleWorkspace?.btnPreparing || "Preparing..."
                    : t.common?.download || "Download"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setDownloadMenuOpen((open) => !open)}
                disabled={downloading}
                aria-label={t.upscaleWorkspace?.downloadFormat || "Download format"}
                aria-expanded={downloadMenuOpen}
                aria-haspopup="menu"
                className="flex cursor-pointer items-center justify-center border-l border-black/15 px-3 text-black transition-colors duration-150 hover:bg-[#ededed] disabled:opacity-60"
              >
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${downloadMenuOpen ? "rotate-180" : ""}`}
                />
              </button>
            </div>

            {downloadMenuOpen && (
              <div
                role="menu"
                className="origin-bottom absolute bottom-full left-0 right-0 z-50 mb-2 flex flex-col gap-0.5 rounded-2xl border border-[#262626] bg-[#141414] p-2 shadow-2xl animate-in fade-in slide-in-from-bottom-2 duration-150"
              >
                {downloadOptions.map((option) => (
                  <button
                    key={option.format}
                    type="button"
                    role="menuitem"
                    onClick={() => handleDownload(option.format)}
                    className="flex w-full cursor-pointer flex-col gap-0.5 rounded-xl px-3 py-2 text-left transition-colors duration-150 hover:bg-[#1c1c1c]"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-white">{option.label}</span>
                      <span className="rounded-full bg-[#22c55e]/15 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-[#22c55e]">
                        {option.badge}
                      </span>
                    </span>
                    <span className="text-[11px] text-[#999999]">{option.hint}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onUpscale(activeItem.id)}
            disabled={busy}
            title="Run the enhancement again"
            className="
              flex cursor-pointer items-center justify-center gap-2 rounded-full
              border border-[#262626] bg-[#1c1c1c] px-4 py-3 text-sm
              font-semibold text-white transition-[background-color,transform] duration-150
              hover:bg-[#262626] active:scale-[0.97] disabled:opacity-30
            "
          >
            <RotateCcw className="h-4 w-4" />
            <span>{t.upscaleWorkspace?.btnReEnhance || "Re-enhance"}</span>
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onUpscale(activeItem.id)}
            disabled={busy}
            className="
              flex flex-1 cursor-pointer items-center justify-center gap-2
              rounded-full bg-[#ffffff] px-5 py-3 text-sm font-semibold text-black
              shadow-[0_8px_24px_rgba(0,0,0,0.45)]
              transition-[background-color,transform,opacity] duration-150 hover:bg-[#ededed]
              active:scale-[0.97] disabled:cursor-wait disabled:opacity-40
            "
          >
            <ImageCircleIcon className="h-5 w-5 text-black" />
            <span>{busy ? (t.upscaleWorkspace?.btnEnhancing || "Enhancing…") : `${t.upscaleWorkspace?.btnUpscale || t.uploadArea?.upscaleTitle || "Upscale"} ${options.scale}x`}</span>
          </button>

          {isProcessing && (
            <button
              type="button"
              onClick={handleCancelProcessing}
              title="Cancel the current enhancement"
              className="
                flex cursor-pointer items-center justify-center gap-1.5 rounded-xl
                border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm
                font-semibold text-red-300 transition-all duration-200
                hover:bg-red-500/20 hover:text-red-200 active:scale-[0.98]
              "
            >
              <X className="h-4 w-4" />
              <span>{t.upscaleWorkspace?.btnCancel || t.common.cancel || "Cancel"}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* ========================================================
          MOBILE LAYOUT (< lg):
          - Global view scroll for image, thumbnails and settings
          - Docked bottom action bar: Enhance button is ALWAYS visible!
          - No nested internal scrolling cards.
         ======================================================== */}
      <div className="lg:hidden fixed inset-x-0 top-[58px] bottom-0 z-40 flex w-full flex-col bg-[#090909]">
        {/* Workspace status · Sound toggle + exit (the shared studio bar sits above) */}
        <div className="flex h-12 w-full shrink-0 items-center justify-between px-3 border-b border-[#1a1a1a] bg-[#090909]/95 backdrop-blur-md">
          <span className="min-w-0 truncate text-[12px] font-medium text-white/70">{activeItem.name || 'Untitled image'}</span>

          <div className="flex items-center gap-2">
            {/* SOUND EFFECT TOGGLE */}
            <button
              type="button"
              onClick={handleToggleSound}
              title={soundOn ? "Sound enabled" : "Sound muted"}
              aria-label="Toggle sound effect"
              className={`
                flex h-9 w-9 items-center justify-center rounded-full border transition-[background-color,border-color,color,transform] duration-150 active:scale-95 cursor-pointer
                ${soundOn
                  ? "border-[#0099ff]/50 bg-[#0099ff]/15 text-[#0099ff]"
                  : "border-[#262626] bg-[#141414] text-[#999999]"
                }
              `}
            >
              {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>

            {/* CANCEL / EXIT */}
            <button
              type="button"
              onClick={handleExitWorkspace}
              title="Back to upscaler home"
              aria-label="Close and return to upscaler home"
              className="
                flex h-9 w-9 cursor-pointer items-center justify-center rounded-full
                border border-[#262626] bg-[#141414] text-white
                transition-[background-color,transform] duration-150 active:scale-95 hover:bg-[#1c1c1c]
              "
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* MAIN SCROLLABLE CONTENT - GLOBAL SCROLL */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2 space-y-3">
          {/* STAGE HEADER BAR */}
          <div className="w-full">
            {stageHeaderBar}
          </div>

          {/* IMAGE SHOWCASE */}
          <div className="w-full">
            <div
              ref={mobileStageRef}
              onWheel={handleStageWheel}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={endStagePan}
              onPointerCancel={endStagePan}
              className={`relative h-[32vh] max-h-[300px] min-h-[200px] w-full overflow-hidden rounded-[20px] border border-[#262626] bg-[#090909] shadow-2xl isolate select-none ${panActive ? (isPanning ? "cursor-grabbing touch-none" : "cursor-grab touch-none") : ""}`}
            >
              <div
                className={`relative flex h-full w-full items-center justify-center origin-center ${isPanning ? "" : "transition-transform duration-150"} ${panActive ? "pointer-events-none" : ""}`}
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${viewportZoom})`,
                }}
              >
                {hasResult && resultUrl ? (
                  <BeforeAfterSlider
                    before={imageUrl}
                    after={resultUrl}
                    isZoomed={viewportZoom > 1}
                  />
                ) : (
                  <div className="relative flex h-full w-full items-center justify-center pointer-events-none">
                    <img
                      src={imageUrl}
                      alt={activeItem.name || "Uploaded preview"}
                      className="block h-full w-full object-contain select-none"
                      draggable={false}
                    />
                  </div>
                )}
              </div>

              {/* GENERATION OVERLAY — CSS churn / fade */}
              {!isLargeScreen && generationActive && (
                <GenerationOverlay
                  images={generationImages}
                  revealUrl={generationRevealUrl}
                  label={generationLabel}
                  percent={generationPercent}
                  phase={modelLoading ? 'loading' : 'processing'}
                  borderRadius={16}
                  onFinished={handleGenerationFinished}
                />
              )}
            </div>
          </div>

          {/* THUMBNAIL STRIP */}
          <div className="w-full flex items-center justify-center py-0.5">
            <UploadStrip
              items={items}
              selectedId={activeItem.id}
              onSelectId={onSelectId}
              onRemoveId={onRemoveId}
              onAddFile={onAddFile}
            />
          </div>

          {/* ADJUSTMENTS CARD - Flows naturally with the page, no nested internal scrolling */}
          <div className="w-full rounded-[20px] border border-[#262626] bg-[#141414] p-4 shadow-xl space-y-4">
            {/* INLINE ERROR */}
            {activeItem.status === "error" && activeItem.error && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px] font-medium text-red-300">
                {activeItem.error}
              </div>
            )}

            {/* MODEL SELECTOR */}
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#999999]">
                {t.upscaleWorkspace?.modelLabel || "Model"}
              </div>
              <ModelDropdown
                selectedKey={modelKey}
                onChange={(key) => onModelChange(activeItem.id, key)}
                disabled={busy}
              />
            </div>

            {/* SCALE FACTOR */}
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#999999]">
                {t.upscaleWorkspace?.scaleFactor || "Scale factor"}
              </div>
              <div className="flex rounded-full border border-[#262626] bg-[#090909] p-1">
                {[2, 4, 8].map((s) => {
                  if (s === 8 && model?.maxScale && model.maxScale < 8) return null;
                  const active = options.scale === (s as ScaleFactor);
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => selectScale(s as ScaleFactor)}
                      disabled={busy}
                      className={`
                        flex-1 rounded-full py-2 text-sm font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.97]
                        ${active ? "bg-white text-black shadow-lg" : "text-[#999999] hover:text-white"}
                        disabled:opacity-30
                      `}
                    >
                      {s}x
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ADVANCED SETTINGS COLLAPSIBLE */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setAdvancedOpen((v) => !v)}
                disabled={busy}
                aria-expanded={advancedOpen}
                className={`
                  flex w-full items-center justify-between rounded-xl border p-3 text-left text-sm font-semibold transition-colors duration-150 cursor-pointer disabled:opacity-40
                  ${advancedOpen
                    ? "border-[#0099ff]/50 bg-[#1c1c1c] text-white"
                    : "border-[#262626] bg-[#141414] text-white/90 hover:bg-[#1c1c1c]"
                  }
                `}
              >
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className={`h-4 w-4 ${advancedOpen ? "text-[#0099ff]" : "text-[#999999]"}`} />
                  <span>{t.upscaleWorkspace?.advancedSettings || "Advanced Settings"}</span>
                </div>
                <div className="flex items-center gap-2">
                  {advancedOpen && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        resetEnhancementSettings();
                      }}
                      disabled={busy}
                      title="Reset settings"
                      className="flex items-center gap-1 rounded-md px-2 py-0.5 text-xs text-[#999999] hover:text-white hover:bg-[#262626]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>{t.upscaleWorkspace?.btnReset || t.common.reset || "Reset"}</span>
                    </button>
                  )}
                  <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${advancedOpen ? "rotate-180 text-[#0099ff]" : "text-[#999999]"}`} />
                </div>
              </button>

              {advancedOpen && (
                <div className="mt-3 space-y-4 rounded-xl border border-[#262626] bg-[#090909] p-3.5">
                  {advancedControls}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* DOCKED BOTTOM ACTION BAR: Enhance button is ALWAYS visible */}
        <div className="shrink-0 w-full border-t border-[#1a1a1a] bg-[#090909]/95 backdrop-blur-xl px-4 py-3 z-30 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.5)]">
          {actionArea}
        </div>
      </div>

      {/* Shared workspace chrome: switch tools, send the result onward, share */}
      {!inlineMode ? <div className="w-full">
        <WorkspaceChrome
          workspace="upscaler"
          image={{
            fileName: activeItem.name,
            url: resultUrl || imageUrl || null,
          }}
          slides={items
            .filter((item) => Boolean(item.result?.blobUrl))
            .map((item) => ({
              id: item.id,
              label: item.name,
              src: item.result?.blobUrl as string,
            }))}
        >
          {onApplyToCanvas && resultUrl ? (
            <button
              type="button"
              disabled={applyingToCanvas}
              onClick={async () => {
                if (applyingToCanvas) return;
                setApplyingToCanvas(true);
                try {
                  const response = await fetch(resultUrl);
                  if (!response.ok) throw new Error('Could not read the upscaled image.');
                  await onApplyToCanvas(await response.blob());
                } catch (error) {
                  console.error('Could not apply upscale result to the editor:', error);
                } finally {
                  setApplyingToCanvas(false);
                }
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-3 text-[11px] font-semibold text-black transition hover:bg-white/90 disabled:opacity-50"
            >
              <Check size={13} /> {applyingToCanvas ? 'Applying…' : 'Apply to canvas'}
            </button>
          ) : null}
        </WorkspaceChrome>
      </div> : null}
      {inlineMode && onApplyToCanvas && resultUrl ? (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={applyingToCanvas}
            onClick={async () => {
              if (applyingToCanvas) return;
              setApplyingToCanvas(true);
              try {
                const response = await fetch(resultUrl);
                if (!response.ok) throw new Error('Could not read the upscaled image.');
                await onApplyToCanvas(await response.blob());
              } catch (error) {
                console.error('Could not apply upscale result to the editor:', error);
              } finally {
                setApplyingToCanvas(false);
              }
            }}
            className="inline-flex h-9 items-center gap-2 rounded-full bg-white px-4 text-[12px] font-semibold text-black transition hover:bg-white/90 disabled:opacity-50"
          >
            <Check size={14} /> {applyingToCanvas ? 'Applying…' : 'Apply to canvas'}
          </button>
        </div>
      ) : null}

      {/* ========================================================
          DESKTOP LAYOUT (lg+): unchanged two-column workspace
         ======================================================== */}
      <div className="hidden lg:flex lg:flex-row w-full gap-6 items-start">
        {/* ======================================================
          LEFT SECTION: IMAGE CANVAS + INDIVIDUAL ADD/THUMB STRIP BELOW (Req 5 & 6)
         ====================================================== */}
        <div className="flex-1 min-w-0 flex flex-col gap-4 w-full">
          {/* STAGE HEADER BAR */}
          {stageHeaderBar}

          {/* 5. IMAGE SHOWCASE DIV (Big, properly fits uploaded image in view) */}
          <div
            ref={desktopStageRef}
            onWheel={handleStageWheel}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={endStagePan}
            onPointerCancel={endStagePan}
            className={`relative w-full h-[620px] lg:h-[760px] max-h-[82vh] rounded-[20px] border border-[#262626] bg-[#090909] flex items-center justify-center overflow-hidden p-3 sm:p-6 shadow-2xl isolate select-none ${panActive ? (isPanning ? "cursor-grabbing touch-none" : "cursor-grab touch-none") : ""}`}
          >
            {/* Authentic stage canvas */}

            <div
              className={`relative flex h-full w-full items-center justify-center origin-center ${isPanning ? "" : "transition-transform duration-150"} ${panActive ? "pointer-events-none" : ""}`}
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${viewportZoom})`,
              }}
            >
              {hasResult && resultUrl ? (
                <BeforeAfterSlider
                  before={imageUrl}
                  after={resultUrl}
                  isZoomed={viewportZoom > 1}
                />
              ) : (
                <div className="relative flex h-full w-full items-center justify-center pointer-events-none">
                  <img
                    src={imageUrl}
                    alt={activeItem.name || "Uploaded preview"}
                    className="
                    block
                    h-full
                    w-full
                    object-contain
                    select-none
                  "
                    draggable={false}
                  />
                </div>
              )}
            </div>

            {/* GENERATION OVERLAY — CSS churn / fade */}
            {isLargeScreen && generationActive && (
              <GenerationOverlay
                images={generationImages}
                revealUrl={generationRevealUrl}
                label={generationLabel}
                percent={generationPercent}
                phase={modelLoading ? 'loading' : 'processing'}
                borderRadius={16}
                onFinished={handleGenerationFinished}
              />
            )}
          </div>

          {/* 6. INDIVIDUAL '+ ADD' SECTION (Stays still & in middle of image below section) */}
          <div className="w-full flex items-center justify-center py-1">
            <UploadStrip
              items={items}
              selectedId={activeItem.id}
              onSelectId={onSelectId}
              onRemoveId={onRemoveId}
              onAddFile={onAddFile}
            />
          </div>
        </div>

        {/* ======================================================
          4. RIGHT CONTROL PANEL (Separate container on right)
         ====================================================== */}
        <aside
          className="
          w-full
          lg:w-[410px]
          shrink-0
          rounded-2xl
          border
          border-[#262626]
          bg-[#141414]
          p-5
          sm:p-6
          shadow-2xl
          flex
          flex-col
          gap-6
          sticky
          top-24
          max-h-[calc(100vh-120px)]
          overflow-y-auto
        "
        >
          {/* HEADER (With image-circle.svg icon to the left of Upscale) */}
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center">
                <Images className="h-7 w-7 text-white" />
              </div>
              <div>
                <div className="text-base font-bold text-white tracking-wide">
                  {t.upscaleWorkspace?.headerTitle || t.uploadArea?.upscaleTitle || "Upscale"}
                </div>
                <div className="text-[11px] text-white/45">
                  {t.upscaleWorkspace?.headerSubtitle || "AI Resolution & Details"}
                </div>
              </div>
            </div>

            {/* ACTIONS: SOUND TOGGLE + RESET */}
            <div className="flex items-center gap-1.5">
              {/* SOUND EFFECT TOGGLE */}
              <button
                type="button"
                onClick={handleToggleSound}
                title={soundOn ? "Sound chime enabled (click to mute)" : "Sound chime muted (click to enable)"}
                className={`
                flex
                h-7
                w-7
                items-center
                justify-center
                rounded-lg
                border
                transition-all
                cursor-pointer
                ${soundOn
                    ? "border-[#0099ff]/50 bg-[#0099ff]/15 text-[#0099ff]"
                    : "border-[#262626] bg-[#1c1c1c] text-[#999999] hover:text-white"
                  }
              `}
                aria-label="Toggle sound effect"
              >
                {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              </button>

              {/* RESET BUTTON */}
              <button
                type="button"
                onClick={resetEnhancementSettings}
                disabled={busy}
                title="Reset enhancement controls to 50"
                className="
                flex
                items-center
                gap-1.5
                rounded-lg
                border
                border-white/10
                bg-white/[0.03]
                px-2.5
                py-1.5
                text-xs
                font-medium
                text-white/60
                transition-colors
                hover:bg-white/[0.06]
                hover:text-white
                disabled:opacity-30
                cursor-pointer
              "
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t.upscaleWorkspace?.btnReset || t.common.reset || "Reset"}</span>
              </button>
            </div>
          </div>

          {/* 2. MODEL SELECTION (Custom Dropdown with 1-line description) */}
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/50">
              {t.upscaleWorkspace?.modelLabel || "Model"}
            </div>

            <ModelDropdown
              selectedKey={modelKey}
              onChange={(key) => onModelChange(activeItem.id, key)}
              disabled={busy}
            />
          </div>

          {/* SCALE FACTOR */}
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/50">
              {t.upscaleWorkspace?.scaleFactor || "Scale factor"}
            </div>

            <div className="flex gap-2">
              {[2, 4, 8].map((s) => {
                if (s === 8 && model?.maxScale && model.maxScale < 8) {
                  return null;
                }

                const active = options.scale === (s as ScaleFactor);

                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => selectScale(s as ScaleFactor)}
                    disabled={busy}
                    className={`
                    flex-1
                    rounded-xl
                    py-2.5
                    text-sm
                    font-bold
                    transition-all
                    ${active
                        ? "bg-white text-black shadow-lg"
                        : "bg-white/[0.03] border border-white/10 text-white/70 hover:bg-white/[0.08] hover:text-white"
                      }
                    disabled:opacity-30
                  `}
                  >
                    {s}x
                  </button>
                );
              })}
            </div>
          </div>

          {/* 7. ADVANCED SETTINGS (Disabled when busy, Requirement 7 & 9) */}
          <div>
            <button
              type="button"
              onClick={() => setAdvancedOpen((v) => !v)}
              disabled={busy}
              className="
              flex
              w-full
              items-center
              justify-between
              rounded-xl
              border
              border-white/[0.08]
              bg-white/[0.02]
              p-3.5
              text-left
              text-sm
              font-semibold
              text-white/90
              transition-colors
              hover:bg-white/[0.05]
              disabled:opacity-40
            "
            >
              <div className="flex items-center gap-2">
                <SlidersHorizontal className={`h-4 w-4 ${advancedOpen ? "text-[#0099ff]" : "text-[#999999]"}`} />
                <span>{t.upscaleWorkspace?.advancedSettings || "Advanced Settings"}</span>
              </div>

              <ChevronDown
                className={`
                h-4
                w-4
                text-white/50
                transition-transform
                duration-200
                ${advancedOpen ? "rotate-180 text-[#0099ff]" : "text-[#999999]"}
              `}
              />
            </button>

            {advancedOpen && (
              <div className={`mt-4 space-y-5 rounded-xl border border-white/[0.06] bg-black/20 p-4 transition-opacity ${busy ? "opacity-50 pointer-events-none" : ""}`}>
                {advancedControls}
              </div>
            )}
          </div>

          {/* 3. ACTIONS (Upscale & Download Buttons with brand mint color) */}
          <div className="mt-auto pt-4 border-t border-white/[0.08]">
            {actionArea}
          </div>
        </aside>
      </div>
    </>
  );
}

/* ============================================================
   BEFORE / AFTER SLIDER

   LEFT  = ORIGINAL / OLD
   RIGHT = UPSCALED / NEW

   The images remain exactly the same size.
   Only the visible portion of the original changes.
   ============================================================ */

function BeforeAfterSlider({
  before,
  after,
  isZoomed = false,
}: {
  before: string;
  after: string;
  isZoomed?: boolean;
  onStartPan?: (e: React.PointerEvent<HTMLDivElement>) => void;
}) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  /* The result lands with the divider in the middle: equal halves of the
     original and the enhanced image, and the handle sits where the eye
     expects it for the before/after drag. */
  const [pos, setPos] = useState(50);
  const draggingRef = useRef(false);

  /* ----------------------------------------------------------
     Update slider position
     ---------------------------------------------------------- */
  const updatePosition = (clientX: number) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (!rect.width) return;
    const x = clientX - rect.left;
    const percentage = (x / rect.width) * 100;
    setPos(Math.min(100, Math.max(0, percentage)));
  };

  /* ----------------------------------------------------------
     Global pointer movement
     ---------------------------------------------------------- */
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      updatePosition(e.clientX);
    };

    const handlePointerUp = () => {
      draggingRef.current = false;
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  });

  /* ----------------------------------------------------------
     Start dragging - clicking anywhere controls the slider
     ---------------------------------------------------------- */
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (!container) return;

    e.preventDefault();
    draggingRef.current = true;
    updatePosition(e.clientX);
  };

  /* ----------------------------------------------------------
     Keyboard support
     ---------------------------------------------------------- */
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    let next = pos;
    switch (e.key) {
      case "ArrowLeft":
        next = Math.max(0, pos - 2);
        break;
      case "ArrowRight":
        next = Math.min(100, pos + 2);
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = 100;
        break;
      default:
        return;
    }
    e.preventDefault();
    setPos(next);
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      className="
        relative
        h-full
        w-full
        overflow-hidden
        rounded-xl
        touch-none
        select-none
        cursor-ew-resize
      "
    >
      <div className="relative h-full w-full flex items-center justify-center">
        {/* NEW / UPSCALED IMAGE */}
        <img
          src={after}
          alt="Enhanced result"
          draggable={false}
          className="block h-full w-full object-contain select-none"
        />

        {/* OLD / ORIGINAL IMAGE */}
        <img
          src={before}
          alt="Original"
          draggable={false}
          className="absolute inset-0 block h-full w-full object-contain select-none"
          style={{
            clipPath: `inset(0 ${100 - pos}% 0 0)`,
          }}
        />

        {/* SLIDER LINE — thin original sliver keeps it discoverable */}
        <div
          className="pointer-events-none absolute inset-y-0 z-20 w-[1.5px] sm:w-[2px] -translate-x-1/2 bg-white shadow-[0_0_10px_rgba(0,0,0,.5)]"
          style={{
            left: `${pos}%`,
          }}
        >
          {/* HIT AREA FOR SLIDER DRAGGING */}
          <div
            className="absolute inset-y-0 -left-6 -right-6 pointer-events-auto cursor-ew-resize"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              draggingRef.current = true;
              updatePosition(e.clientX);
            }}
          />

          {/* HANDLE */}
          <div
            className="absolute left-1/2 top-1/2 flex h-7 w-7 sm:h-11 sm:w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-lg sm:rounded-[14px] bg-white shadow-[0_4px_20px_rgba(0,0,0,.4)] sm:shadow-[0_8px_30px_rgba(0,0,0,.4)] pointer-events-auto cursor-ew-resize"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              draggingRef.current = true;
              updatePosition(e.clientX);
            }}
          >
            <div className="flex items-center gap-1 sm:gap-[5px] text-black">
              <svg className="w-1.5 h-2.5 sm:w-[7px] sm:h-3" viewBox="0 0 7 12" fill="none">
                <path d="M6 1L1 6L6 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <svg className="w-1.5 h-2.5 sm:w-[7px] sm:h-3" viewBox="0 0 7 12" fill="none">
                <path d="M1 1L6 6L1 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* ORIGINAL LABEL — only meaningful once the divider reveals it */}
      {pos > 8 && (
        <div className="pointer-events-none absolute left-2 sm:left-3 top-2 sm:top-3 z-30 rounded-md bg-black/60 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
          {t.upscaleWorkspace?.labelOriginal || "Original"}
        </div>
      )}

      {/* ENHANCED LABEL */}
      <div className="pointer-events-none absolute right-2 sm:right-3 top-2 sm:top-3 z-30 rounded-md bg-black/60 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
        {t.upscaleWorkspace?.labelEnhanced || "Enhanced"}
      </div>

      {/* =====================================================
          ACCESSIBLE SLIDER

          Invisible interaction layer over divider.
         ===================================================== */}

      <div
        role="slider"
        aria-label="Before and after comparison"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pos)}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className="
          absolute
          inset-y-0
          z-40
          w-4
          -translate-x-1/2
          outline-none
        "
        style={{
          left: `${pos}%`,
        }}
      />
    </div>
  );
}

/* ============================================================
   RANGE CONTROL

   Kept here for compatibility with the existing workspace.
   The advanced settings currently use ParameterSlider instead.
   ============================================================ */

function RangeControl({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs text-white/70">
        <div>{label}</div>

        <div className="font-semibold">
          {value}
        </div>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) =>
          onChange(
            Number(e.target.value)
          )
        }
        className="
          mt-2
          w-full
          accent-[#0099ff]
        "
      />
    </div>
  );
}

/* ============================================================
   TOGGLE

   Kept for compatibility with existing code.
   ============================================================ */

function ToggleRow({
  label,
  enabled,
  onClick,
  disabled,
}: {
  label: string;
  enabled: boolean;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <div className="text-sm text-white/80">
        {label}
      </div>

      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-pressed={enabled}
        className={`
          h-7
          w-12
          rounded-full
          p-1
          transition-colors duration-150

          ${enabled
            ? "bg-[#0099ff]"
            : "bg-[#262626]"
          }

          disabled:opacity-30
        `}
      >
        <div
          className={`
            h-5
            w-5
            rounded-full
            bg-white
            transition-transform
            duration-200

            ${enabled
              ? "translate-x-5"
              : "translate-x-0"
            }
          `}
        />
      </button>
    </div>
  );
}

/* ============================================================
   UPLOAD STRIP
   ============================================================ */

interface UploadStripProps {
  items: UpscaleItem[];
  selectedId: string;
  onSelectId: (id: string) => void;
  onRemoveId: (id: string) => void;
  onAddFile: (file: File) => void;
}

function UploadStrip({
  items,
  selectedId,
  onSelectId,
  onRemoveId,
  onAddFile,
}: UploadStripProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement | null>(null);

  /* ----------------------------------------------------------
     Open file picker
     ---------------------------------------------------------- */
  const handleClick = () => {
    inputRef.current?.click();
  };

  /* ----------------------------------------------------------
     New file(s)
     ---------------------------------------------------------- */
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      for (let i = 0; i < files.length; i++) {
        onAddFile(files[i]);
      }
    }
    e.target.value = "";
  };

  return (
    <div className="relative flex flex-col items-center justify-center w-full">
      {/* FILE INPUT */}
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        onChange={handleChange}
        className="hidden"
      />

      <div className="flex items-center justify-center gap-3 px-4 py-1.5 max-w-full overflow-x-auto rounded-2xl border border-[#262626] bg-[#141414]/90 backdrop-blur-xl shadow-lg">
        {/* ==================================================
            ADD BUTTON - Stays still in the middle / anchor
           ================================================== */}
        <button
          type="button"
          onClick={handleClick}
          title="Add another image"
          className="
            flex
            h-[68px]
            w-[68px]
            shrink-0
            flex-col
            items-center
            justify-center
            rounded-xl
            border
            border-dashed
            border-[#262626]
            bg-[#1c1c1c]
            text-[#999999]
            transition-[border-color,background-color,color,transform] duration-150
            hover:border-[#0099ff]
            hover:bg-[#0099ff]/10
            hover:text-[#0099ff]
            active:scale-[0.97]
            cursor-pointer
            group
          "
        >
          <span className="text-2xl leading-none font-light group-hover:scale-110 transition-transform duration-150">
            +
          </span>
          <span className="mt-1 text-[10.5px] font-bold tracking-wider uppercase">
            {t.upscaleWorkspace?.btnAdd || "Add"}
          </span>
        </button>

        {/* ==================================================
            THUMBNAILS
           ================================================== */}
        {items.length > 0 && (
          <div className="flex items-center gap-2.5 py-1 overflow-x-auto px-2 ">
            {items.map((item) => {
              const isSelected = item.id === selectedId;
              const isProcessing = item.status === "processing";
              const isCompleted = item.status === "completed";
              const isError = item.status === "error";

              return (
                <div key={item.id} className="relative shrink-0 group">
                  <div
                    onClick={() => onSelectId(item.id)}
                    className={`
                      relative
                      h-[68px]
                      w-[68px]
                      cursor-pointer
                      rounded-xl
                      overflow-hidden
                      transition-[border-color,opacity,transform,box-shadow] duration-150
                      ${isSelected
                        ? "border-2 border-[#0099ff] shadow-[0_0_14px_rgba(0,153,255,0.28)] scale-[1.02]"
                        : "border border-[#262626] opacity-75 hover:opacity-100 hover:border-[#404040]"
                      }
                    `}
                  >
                    <img
                      src={item.url}
                      className="h-full w-full object-cover select-none bg-[#090909]"
                      alt={item.name}
                      draggable={false}
                    />

                    {/* PROCESSING BADGE / SPINNER */}
                    {isProcessing && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 backdrop-blur-[1px]">
                        <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#0099ff]/30 border-t-[#0099ff]" />
                        <span className="mt-1 text-[8px] font-bold text-[#0099ff] tracking-wider uppercase">
                          AI
                        </span>
                      </div>
                    )}

                    {/* COMPLETED BADGE */}
                    {isCompleted && (
                      <div className="absolute bottom-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#22c55e] text-black shadow-md">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </div>
                    )}

                    {/* ERROR BADGE */}
                    {isError && (
                      <div className="absolute bottom-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-white font-bold text-[9px] shadow-md">
                        !
                      </div>
                    )}
                  </div>

                  {/* REMOVE BUTTON */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveId(item.id);
                    }}
                    className="
                      absolute
                      -right-1.5
                      -top-1.5
                      flex
                      h-5
                      w-5
                      items-center
                      justify-center
                      rounded-full
                      bg-black/90
                      border border-white/20
                      text-xs
                      text-white/80
                      opacity-0
                      group-hover:opacity-100
                      transition-all
                      hover:bg-red-500
                      hover:text-white
                      z-10
                    "
                    aria-label={`Remove ${item.name}`}
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
