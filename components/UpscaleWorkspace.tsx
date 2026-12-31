import React, { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { MODELS, MODEL_PICKER_ORDER, buildPresetOptions, clampScaleForModel, getDefaultPreset, getMaxScaleForModel } from "../lib/constants";
import { formatBytes } from "../lib/bgUtils";
import { measureImageUrlSizes } from "../lib/downloadSizes";
import { useFormatSizes } from "../hooks/useFormatSizes";
import DownloadFormatRow from "./DownloadFormatMenu";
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
  RotateCcw,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  Download,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
  Images,
} from "lucide-react";
import StageZoomControls from "./StageZoomControls";
import StageShell, { STAGE_ARTBOARD_CLASS, useFitSize } from "./StageShell";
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

  if (model === "winky-fast") {
    /* Lightning spark for the fast variant */
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M13.5 2.5 5.5 13h5l-1 8.5L18.5 10h-5l0-7.5Z" />
      </svg>
    );
  }

  if (model === "winky-detailed") {
    /* Detailed frame with corner sparkle */
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M4 4h7v2H6v5H4V4Zm9 0h7v7h-2V6h-5V4ZM4 13h2v5h5v2H4v-7Zm14 0h2v7h-7v-2h5v-5Z" />
        <circle cx="12" cy="12" r="2.4" />
        <rect x="11.2" y="6.8" width="1.6" height="2.2" rx="0.8" opacity="0.65" />
        <rect x="11.2" y="15" width="1.6" height="2.2" rx="0.8" opacity="0.65" />
      </svg>
    );
  }

  if (model === "nomos-webphoto") {
    /* Camera aperture / photo frame */
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="3" opacity="0.3" />
        <circle cx="12" cy="12" r="3.6" />
        <circle cx="17.2" cy="8.2" r="1.1" opacity="0.85" />
      </svg>
    );
  }

  if (model === "realesr-animevideo") {
    /* Crisp cel-line sparkle */
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M12 2.5 14.2 9.8 21.5 12 14.2 14.2 12 21.5 9.8 14.2 2.5 12 9.8 9.8 12 2.5Z" />
      </svg>
    );
  }

  if (model === "modern-spanimation") {
    /* Clean 2x vector/line-art diamond */
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M12 3.5 20.5 12 12 20.5 3.5 12 12 3.5Zm0 4.2L7.7 12 12 16.3 16.3 12 12 7.7Z" />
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
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      // The menu is portalled to <body>, so it lives outside
      // dropdownRef's subtree; treat clicks inside it as inside.
      if (dropdownRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  // Popover is fixed-positioned (anchored to the trigger) and portalled
  // to <body> so the rail well's scrolling/clipping — and the panel's
  // CSS zoom on small screens, which would multiply the measured rect
  // a second time — can't distort it; close on scroll/resize.
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  const toggleOpen = () => {
    if (!open && dropdownRef.current) {
      const rect = dropdownRef.current.getBoundingClientRect();
      const modelCount = MODEL_PICKER_ORDER.length;
      const menuH = Math.min(modelCount * 54 + 14, window.innerHeight - 24);
      const below = rect.bottom + 8 + menuH <= window.innerHeight - 8;
      const top = below ? rect.bottom + 8 : rect.top - menuH - 8;
      setMenuPos({
        top: Math.max(8, top),
        left: rect.left,
        width: rect.width,
      });
    }
    setOpen((v) => !v);
  };

  const MODEL_METADATA: Record<
    ModelKey,
    { label: string; full: string; desc: string; popular?: boolean; tag?: string }
  > = {
    vitality: {
      label: "Vitality",
      full: MODELS.vitality?.name || "Vitality",
      desc: t.upscaleWorkspace?.modelVitalityDesc || "Fastest option for quick previews and edits.",
      popular: true,
    },
    'pixel-dance': {
      label: "Pixel-Dance",
      full: MODELS['pixel-dance']?.name || "Pixel-Dance",
      desc: t.upscaleWorkspace?.modelPixelDanceDesc || "Built for large-format 8K printing.",
    },
    'alpha-satoru': {
      label: "Alpha-Satoru",
      full: MODELS['alpha-satoru']?.name || "Alpha-Satoru",
      desc: t.upscaleWorkspace?.modelAlphaSatoruDesc || "Face-focused restoration for portraits.",
    },
    'winky-detailed': {
      label: "Chameleon Ultra",
      full: MODELS['chameleon-ultra']?.name || "Chameleon Ultra",
      desc: t.upscaleWorkspace?.modelWinkyDetailedDesc || "Recovers fine textures and subtle edges.",
      tag: t.upscaleWorkspace?.new || "New",
    },
    'winky-fast': {
      label: "Chameleon",
      full: MODELS['chameleon']?.name || "Chameleon",
      desc: t.upscaleWorkspace?.modelWinkyFastDesc || "True-to-life color reproduction at 4×.",
      tag: t.upscaleWorkspace?.new || "New",
    },
    'nomos-webphoto': {
      label: "Samo Neo",
      full: MODELS['samo neo']?.name || "Samo Neo",
      desc: t.upscaleWorkspace?.modelNomosWebphotoDesc || "Cleans compressed web photos at 4×.",
      tag: t.upscaleWorkspace?.animeModelTag || "Anime",
    },
    'realesr-animevideo': {
      label: "Alpha-Emina",
      full: MODELS['alpha-emina']?.name || "Alpha-Emina",
      desc: t.upscaleWorkspace?.modelRealesrAnimevideoDesc || "Sharp 4× upscaling for anime and cel art.",
      tag: t.upscaleWorkspace?.animeModelTag || "Anime",
    },
    'modern-spanimation': {
      label: "Sylvie Modern",
      full: MODELS['sylvie modern']?.name || "Sylvie Modern",
      desc: t.upscaleWorkspace?.modelModernSpanimationDesc || "Gentle 2× polish for clean line art.",
      tag: t.upscaleWorkspace?.animeModelTag || "Anime",
    },
  };

  const renderRow = (key: ModelKey, isSelected: boolean, onClick: () => void) => {
    const meta = MODEL_METADATA[key];
    const isAnimeModel = key === 'nomos-webphoto' || key === 'realesr-animevideo' || key === 'modern-spanimation';

    return (
      <button
        key={key}
        type="button"
        role="option"
        aria-selected={isSelected}
        onClick={onClick}
        className={`
          group flex w-full cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25
          ${isSelected
            ? "bg-[#333339]"
            : "hover:bg-[#202024]"
          }
        `}
      >
        <ModelGlyph model={key} className={`h-4 w-4 shrink-0 ${isSelected ? "text-white" : "text-[#8e8e94]"}`} />

        {/* NAME + SIMPLE 1-LINE DESCRIPTION */}
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-bold text-[#ececef]" title={meta.full}>
            {meta.label}
          </div>
          <div className="mt-0.5 truncate text-[11px] text-[#8e8e94]">
            {meta.desc}
          </div>
        </div>

        {/* RIGHT: TAGS (top right) + CHECK */}
        {meta.popular && (
          <span className="shrink-0 rounded-full bg-[#00FF85] px-2 py-0.5 text-[9.5px] font-bold tracking-wide text-[#052e16]">
            {t.upscaleWorkspace?.popular || "Popular"}
          </span>
        )}
        {meta.tag && (
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-bold tracking-wide ${isAnimeModel ? "bg-[#FACC15] text-[#422006]" : "bg-[#38BDF8] text-[#082f49]"}`}>
            {meta.tag}
          </span>
        )}
        {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-white" />}
      </button>
    );
  };

  return (
    <div className="relative w-full" ref={dropdownRef}>
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={toggleOpen}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex h-[46px] w-full items-center gap-3 rounded-[10px] bg-[#1b1b1e] px-3.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 ${open ? "bg-[#202024]" : "hover:bg-[#202024]"} ${disabled ? "opacity-40 cursor-not-allowed pointer-events-none" : "cursor-pointer"}`}
      >
        <ModelGlyph model={selectedKey} className="h-4 w-4 shrink-0 text-white" />

        <div className="min-w-0 flex-1 truncate text-[14px] font-bold leading-none text-[#d6d6da]" title={MODEL_METADATA[selectedKey].full}>
          {MODEL_METADATA[selectedKey].label}
        </div>

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#6b6b71] transition-transform duration-200 ${open ? "rotate-180" : ""
            }`}
        />
      </button>

      {/* Popover Menu — portalled to <body> (see scroll/resize effect) */}
      {open && menuPos && createPortal(
        <div
          ref={menuRef}
          role="listbox"
          style={{ position: "fixed", top: menuPos.top, left: menuPos.left, width: menuPos.width, maxHeight: "calc(100vh - 16px)" }}
          className="fixed z-[90] flex flex-col gap-0.5 overflow-y-auto rounded-[14px] border border-[#262626] bg-[#141414] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.6)] animate-in fade-in slide-in-from-top-2 duration-150"
        >
          {MODEL_PICKER_ORDER.map((key) =>
            renderRow(key, key === selectedKey, () => {
              onChange(key);
              setOpen(false);
            })
          )}
        </div>,
        document.body,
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
  const [soundOn, setSoundOn] = useState(false);

  // Sync the stored preference after mount (server markup is always muted).
  useEffect(() => {
    setSoundOn(isSoundEnabled());
  }, []);

  // Download-format menu (WebP default, PNG/JPEG on demand) and its busy flag
  // so a large re-encode cannot be triggered twice from a double click.
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [headerDownloadOpen, setHeaderDownloadOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [applyingToCanvas, setApplyingToCanvas] = useState(false);
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);
  const headerDownloadRef = useRef<HTMLDivElement | null>(null);
  const downloadingRef = useRef(false);

  // Exact per-format file sizes for the header Download menu, measured by
  // re-encoding the PNG master the same way AppProvider downloads it
  // (WebP q0.93 / JPEG q0.92 white-flattened). Measured lazily on open
  // and cached per result blob.
  const sizesItem = items.find((i) => i.id === selectedId) || items[0];
  const { sizes: headerFormatSizes, measuring: headerSizesMeasuring } = useFormatSizes(
    headerDownloadOpen,
    sizesItem?.result?.blobUrl ? `${sizesItem.id}:${sizesItem.result.blobUrl}` : null,
    async () => {
      const res = sizesItem?.result;
      if (!res?.blobUrl) return {};
      return measureImageUrlSizes(res.blobUrl, {
        width: res.width,
        height: res.height,
        knownPngBytes: res.bytes,
        qualities: { webp: 0.93, jpeg: 0.92 },
      });
    }
  );

  useEffect(() => {
    if (!downloadMenuOpen && !headerDownloadOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!downloadMenuRef.current?.contains(event.target as Node)) {
        setDownloadMenuOpen(false);
      }
      if (!headerDownloadRef.current?.contains(event.target as Node)) {
        setHeaderDownloadOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [downloadMenuOpen, headerDownloadOpen]);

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

  // Stage header bar — same style as BGRemover (compact on mobile)
  const stageHeaderBar = (
    <div className="pw-scale relative z-40 flex w-full shrink-0 flex-wrap items-center justify-center gap-3 px-2 pt-2 pb-1.5 lg:justify-between lg:px-0 lg:pb-1.5 lg:pt-0">
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex h-10 min-w-0 max-w-[130px] sm:max-w-xs items-center rounded-[12px] border border-[#262626] bg-[#141414] px-3.5">
          <span className="truncate text-[12px] font-medium text-white/85">
            {activeItem?.name || "Untitled Image"}
          </span>
        </span>
        {activeItem.status === "completed" && !!activeItem.result && (
          <span className="flex h-10 shrink-0 items-center gap-2 rounded-[12px] border border-[#262626] bg-[#141414] px-3.5 text-[12px] font-medium text-white/75">
            <span>{t.upscaleWorkspace?.enhancedBadge || "Enhanced"}</span>
            {activeItem?.options?.scale || activeItem.result?.time ? (
              <span className="text-white/35">
                {activeItem?.options?.scale ? `${activeItem.options.scale}x` : ""}{(() => {
                  const ms = activeItem.result?.time;
                  if (!ms || ms <= 0) return "";
                  const totalSeconds = ms / 1000;
                  if (totalSeconds < 60) return ` · ${totalSeconds.toFixed(1)}s`;
                  const minutes = Math.floor(totalSeconds / 60);
                  const seconds = Math.round(totalSeconds % 60);
                  return ` · ${minutes}m ${seconds}s`;
                })()}
              </span>
            ) : null}
          </span>
        )}
        {activeItem.status === "processing" && (
          <span className="flex h-10 shrink-0 items-center rounded-[12px] border border-[#262626] bg-[#141414] px-3.5 text-[12px] font-medium text-white/75">
            {t.upscaleWorkspace?.enhancingBadge || "Enhancing..."}
          </span>
        )}
      </div>

      <div className="relative z-30 flex shrink-0 items-center gap-2 lg:ml-auto">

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
        {/* Download (desktop, BGRemover-style): format type menu */}
        <div
          className="relative hidden lg:block"
          ref={headerDownloadRef}
          onKeyDown={(event) => {
            if (event.key === "Escape") setHeaderDownloadOpen(false);
          }}
        >
          <button
            type="button"
            onClick={() => setHeaderDownloadOpen((open) => !open)}
            disabled={activeItem.status !== "completed" || !activeItem.result || downloading || isLoading}
            aria-expanded={headerDownloadOpen}
            aria-haspopup="menu"
            className="flex h-10 cursor-pointer items-center gap-1.5 rounded-[12px] bg-white px-4 text-[13px] font-medium text-black transition-[background-color,transform,opacity] duration-150 hover:bg-[#ededed] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Download
            <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${headerDownloadOpen ? "rotate-180" : ""}`} />
          </button>

          {headerDownloadOpen && (
            <div
              role="menu"
              className="absolute left-1/2 top-full z-[100] mt-1.5 flex w-56 -translate-x-1/2 flex-col gap-0.5 rounded-[15px] border border-[#454552] bg-[#26262e]/95 p-1.5 text-xs font-medium shadow-[0_20px_50px_rgba(0,0,0,0.75)] ring-1 ring-white/10 backdrop-blur-md"
            >
              {([
                { format: "png" as const, label: "PNG Image", tag: "HD", tagClass: "text-[#00FF85]" },
                { format: "webp" as const, label: "WebP Format", tag: "Web", tagClass: "text-[#38bdf8]" },
                { format: "jpeg" as const, label: "JPG Photo", tag: "Solid", tagClass: "text-[#fbbf24]" },
              ]).map((option) => (
                <DownloadFormatRow
                  key={option.format}
                  option={option}
                  size={headerFormatSizes[option.format]}
                  measuring={headerSizesMeasuring}
                  onSelect={(format) => {
                    setHeaderDownloadOpen(false);
                    void handleDownload(format);
                  }}
                />
              ))}
            </div>
          )}
        </div>

      </div>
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
  const maxScale = getMaxScaleForModel(modelKey);
  const effectiveScale = clampScaleForModel(modelKey, options.scale);

  // Header Reset is disabled when enhancement controls already match
  // what Reset would restore (the model's default preset values).
  const enhancementAtDefaults = (() => {
    const presetName = model?.defaultPreset || getDefaultPreset(modelKey);
    const defaults = buildPresetOptions(modelKey, presetName, options);
    return (
      options.preset === presetName &&
      (options.sharpness ?? options.sharpenLevel ?? 50) === defaults.sharpness &&
      (options.denoise ?? options.removeNoiseLevel ?? 50) === defaults.denoise &&
      (options.faceEnhancement ?? options.faceRestoreLevel ?? 50) === defaults.faceEnhancement &&
      (options.colorLevel ?? 50) === defaults.colorLevel &&
      (options.hdrLevel ?? 50) === defaults.hdrLevel &&
      (options.brightness ?? 50) === defaults.brightness &&
      (options.contrast ?? 50) === defaults.contrast
    );
  })();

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
    if (busy || scale > maxScale) return;

    onOptionsChange(activeItem.id, {
      ...options,
      scale,
    });
  };

  const scaleControls = (
    <div className="flex gap-1 rounded-[10px] bg-[#1b1b1e] p-1">
      {([2, 4, 8] as ScaleFactor[]).map((s) => {
        const restricted = s > maxScale;
        const active = effectiveScale === s;
        return (
          <button
            key={s}
            type="button"
            onClick={() => selectScale(s)}
            disabled={busy || restricted}
            aria-pressed={active}
            title={restricted ? `This model only supports up to ${maxScale}×` : undefined}
            className={`h-[36px] flex-1 cursor-pointer rounded-[8px] text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:cursor-not-allowed disabled:opacity-30 ${active ? "bg-[#333339] text-white" : "text-[#9a9aa0] hover:text-white"}`}
          >
            {s}x
          </button>
        );
      })}
    </div>
  );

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
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="text-[13px] font-medium text-[#8e8e94]">
              {t.upscaleWorkspace?.preset || "Preset"}
            </div>
            {options.preset && (
              <span className="rounded-full bg-[#26262a] px-2 py-0.5 text-[10px] font-medium text-[#c9c9cd]">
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
                    h-[32px]
                    cursor-pointer
                    rounded-[8px]
                    px-3
                    text-[13px]
                    transition-colors
                    disabled:cursor-not-allowed
                    disabled:opacity-30
                    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25
                    ${active
                      ? "bg-[#333339] text-white font-medium"
                      : "bg-[#1b1b1e] text-[#9a9aa0] hover:text-white"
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
        className="h-4 w-4 text-[#8e8e94]"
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
        <button
          type="button"
          onClick={() => onUpscale(activeItem.id)}
          disabled={busy}
          title="Run the enhancement again"
          className="flex h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-white px-4 text-[14px] font-medium text-black transition-colors duration-150 hover:bg-[#ededed] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-4 w-4 shrink-0" />
          <span>{t.upscaleWorkspace?.btnReEnhance || "Re-enhance"}</span>
        </button>
      ) : (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onUpscale(activeItem.id)}
            disabled={busy}
            className="
              flex flex-1 cursor-pointer items-center justify-center gap-2
              h-[46px] rounded-[10px] bg-white px-5 text-[14px] font-medium text-black
              
              transition-[background-color,transform,opacity] duration-150 hover:bg-[#ededed]
              active:scale-[0.97] disabled:cursor-wait disabled:opacity-40
            "
          >
            <ImageCircleIcon className="h-4 w-4 text-black" />
            <span>{busy ? (t.upscaleWorkspace?.btnEnhancing || "Enhancing…") : `${t.upscaleWorkspace?.btnUpscale || t.uploadArea?.upscaleTitle || "Upscale"} ${effectiveScale}x`}</span>
          </button>

          {isProcessing && (
            <button
              type="button"
              onClick={handleCancelProcessing}
              title="Cancel the current enhancement"
              className="flex h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-[#26262a] px-4 text-[14px] font-medium text-[#c9c9cd] transition-colors hover:bg-[#ef4444] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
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
      <div className="lg:hidden fixed inset-x-0 top-[72px] bottom-0 z-40 flex w-full flex-col bg-[#090909]">

        {/* MAIN SCROLLABLE CONTENT - GLOBAL SCROLL */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2 space-y-3">
          {/* STAGE HEADER BAR */}
          <div className="w-full">
            {stageHeaderBar}
          </div>

          {/* IMAGE SHOWCASE */}
          <div className="w-full">
            <StageShell
              ref={mobileStageRef}
              onWheel={handleStageWheel}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={endStagePan}
              onPointerCancel={endStagePan}
              padClass="p-2"
              cursorClass={panActive ? (isPanning ? "cursor-grabbing touch-none" : "cursor-grab touch-none") : ""}
              className="h-[52dvh] max-h-[460px] min-h-[300px] w-full"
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
                  <FittedPreviewImage src={imageUrl} alt={activeItem.name || "Uploaded preview"} />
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
            </StageShell>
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
          <div className="w-full flex flex-col gap-2 rounded-[20px] bg-[#101012] p-3 shadow-xl">
            {/* INLINE ERROR */}
            {activeItem.status === "error" && activeItem.error && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px] font-medium text-red-300">
                {activeItem.error}
              </div>
            )}

            <AnimatePresence mode="wait">
            {advancedOpen ? (
                          <motion.div
                            key="advanced"
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            className="flex flex-col gap-3"
                          >
                            <div className="flex items-center justify-between">
                              <button
                                type="button"
                                onClick={() => setAdvancedOpen(false)}
                                disabled={busy}
                                className="flex h-8 cursor-pointer items-center gap-1 rounded-[8px] px-1 text-[13px] text-[#9a9aa0] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:opacity-40"
                              >
                                <ChevronLeft className="h-4 w-4" />
                                <span>Back</span>
                              </button>
                              <button
                                type="button"
                                onClick={resetEnhancementSettings}
                                disabled={busy || enhancementAtDefaults}
                                title="Reset settings"
                                className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2 text-[13px] text-[#9a9aa0] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:cursor-not-allowed disabled:opacity-30"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>{t.upscaleWorkspace?.btnReset || t.common.reset || "Reset"}</span>
                              </button>
                            </div>
                            <div className="flex flex-col gap-3">{advancedControls}</div>
                          </motion.div>
                        ) : (
                          <motion.div
                            key="main"
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            className="flex flex-col gap-3"
                          >
                            <ModelDropdown
                              selectedKey={modelKey}
                              onChange={(key) => onModelChange(activeItem.id, key)}
                              disabled={busy}
                            />
                            {scaleControls}
                            <button
                              type="button"
                              onClick={() => setAdvancedOpen(true)}
                              disabled={busy}
                              className="flex h-[46px] w-full cursor-pointer items-center justify-between rounded-[10px] bg-[#1b1b1e] px-3 text-left text-[14px] text-[#d6d6da] transition-colors hover:bg-[#202024] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <span className="flex items-center gap-2">
                                <SlidersHorizontal className="h-4 w-4 text-[#8e8e94]" />
                                <span>{t.upscaleWorkspace?.advancedSettings || "Advanced Settings"}</span>
                              </span>
                              <ChevronRight className="h-4 w-4 shrink-0 text-[#6b6b71]" />
                            </button>
                          </motion.div>
                        )}
            </AnimatePresence>
          </div>
        </div>

        {/* DOCKED BOTTOM ACTION BAR: Enhance button is ALWAYS visible */}
        <div className="shrink-0 w-full border-t border-[#1a1a1a] bg-[#090909]/95 backdrop-blur-xl px-4 py-3 z-30 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.5)]">
          {actionArea}
        </div>
      </div>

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
            className="inline-flex h-10 items-center gap-2 rounded-[12px] bg-white px-4 text-[13px] font-medium text-black transition hover:bg-white/90 disabled:opacity-50"
          >
            <Check size={14} /> {applyingToCanvas ? 'Applying…' : 'Apply to canvas'}
          </button>
        </div>
      ) : null}

      {/* ========================================================
          DESKTOP LAYOUT (lg+): unchanged two-column workspace
         ======================================================== */}
      <div className="hidden lg:flex lg:flex-row w-full gap-6 items-start px-6 lg:pt-2.5">
        {/* ======================================================
          LEFT SECTION: IMAGE CANVAS + INDIVIDUAL ADD/THUMB STRIP BELOW (Req 5 & 6)
         ====================================================== */}
        <div className="flex-1 min-w-0 flex flex-col gap-1.5 w-full lg:sticky lg:z-40 lg:top-[var(--px-workspace-sticky-top)] lg:h-[var(--px-workspace-column-height)]">
          {/* STAGE HEADER BAR */}
          {stageHeaderBar}

          {/* 5. IMAGE SHOWCASE DIV (Big, properly fits uploaded image in view) */}
          <StageShell
            ref={desktopStageRef}
            onWheel={handleStageWheel}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={endStagePan}
            onPointerCancel={endStagePan}
            padClass="p-2"
            cursorClass={panActive ? (isPanning ? "cursor-grabbing touch-none" : "cursor-grab touch-none") : ""}
            className="w-full flex-1 min-h-[280px]"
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
                <FittedPreviewImage src={imageUrl} alt={activeItem.name || "Uploaded preview"} />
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
          </StageShell>

          {/* 6. INDIVIDUAL '+ ADD' SECTION (Stays still & in middle of image below section) */}
          <div className="w-full flex items-center justify-center py-0.5">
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
          className="pw-scale flex w-full shrink-0 flex-col overflow-hidden rounded-[24px] bg-[#101012] shadow-[0_16px_40px_rgba(0,0,0,0.75)] lg:sticky lg:top-[var(--px-workspace-sticky-top)] lg:max-h-[var(--px-workspace-column-height)] lg:w-[var(--px-panel-width)]"
        >
          {/* HEADER — plain title, ghost sound + reset (BG Remover style) */}
          <div className="flex shrink-0 items-center justify-between gap-3 px-[18px] pb-3 pt-3 lg:pt-4">
            <div className="flex min-w-0 items-center gap-1.5">
              {advancedOpen ? (
                <button
                  type="button"
                  aria-label="Back"
                  onClick={() => setAdvancedOpen(false)}
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-[#9a9aa0] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              ) : null}
              {!advancedOpen && (
                <Images className="h-5 w-5 shrink-0 text-[#60a5fa]" />
              )}
              <div className="truncate text-[16px] font-medium leading-[22px] text-[#60a5fa]">
                {advancedOpen
                  ? t.upscaleWorkspace?.advancedSettings || "Advanced Settings"
                  : t.upscaleWorkspace?.headerTitle || t.uploadArea?.upscaleTitle || "Upscale"}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={handleToggleSound}
                title={soundOn ? "Sound chime enabled (click to mute)" : "Sound chime muted (click to enable)"}
                aria-label="Toggle sound effect"
                className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 ${soundOn ? "text-white" : "text-[#9a9aa0]"}`}
              >
                {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={resetEnhancementSettings}
                disabled={busy || enhancementAtDefaults}
                title="Reset enhancement controls to 50"
                className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2 text-[13px] text-[#9a9aa0] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:cursor-not-allowed disabled:opacity-30"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t.upscaleWorkspace?.btnReset || t.common.reset || "Reset"}</span>
              </button>
            </div>
          </div>

          <div className="mx-3 mb-3 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain rounded-[18px] bg-[#0a0a0c] p-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">

          <AnimatePresence mode="wait">
          {advancedOpen ? (
                          <motion.div
                            key="advanced"
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            className={`flex flex-col gap-2 ${busy ? "opacity-50 pointer-events-none" : ""}`}
                          >
                            {advancedControls}
                          </motion.div>
                        ) : (
                          <motion.div
                            key="main"
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            className="flex flex-col gap-2"
                          >
                            <ModelDropdown
                              selectedKey={modelKey}
                              onChange={(key) => onModelChange(activeItem.id, key)}
                              disabled={busy}
                            />
                            {scaleControls}
                            <button
                              type="button"
                              onClick={() => setAdvancedOpen(true)}
                              disabled={busy}
                              className="flex h-[46px] w-full cursor-pointer items-center justify-between rounded-[10px] bg-[#1b1b1e] px-3 text-left text-[14px] text-[#d6d6da] transition-colors hover:bg-[#202024] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <span className="flex items-center gap-2">
                                <SlidersHorizontal className="h-4 w-4 text-[#8e8e94]" />
                                <span>{t.upscaleWorkspace?.advancedSettings || "Advanced Settings"}</span>
                              </span>
                              <ChevronRight className="h-4 w-4 shrink-0 text-[#6b6b71]" />
                            </button>
                          </motion.div>
                        )}
          </AnimatePresence>
          </div>

          <div className="shrink-0 px-3 pb-3">{actionArea}</div>
        </aside>
      </div>
    </>
  );
}

/* Fitted preview artboard (BG Remover style): scales the image to
   fill the stage content box as a defined card, instead of a bare
   letterboxed img element. */
function FittedPreviewImage({ src, alt }: { src: string; alt: string }) {
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [rootRef, fit] = useFitSize(natural?.w, natural?.h, 0);
  return (
    <div ref={rootRef} className="pointer-events-none relative flex h-full w-full items-center justify-center">
      <div className={STAGE_ARTBOARD_CLASS} style={fit ? { width: fit.w, height: fit.h } : undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          draggable={false}
          onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          className={fit ? "block h-full w-full" : "block h-auto max-h-full w-auto max-w-full"}
        />
      </div>
    </div>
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
  const sizerRef = useRef<HTMLDivElement | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [rootRef, fit] = useFitSize(natural?.w, natural?.h, 0);
  /* The result lands with the divider in the middle: equal halves of the
     original and the enhanced image, and the handle sits where the eye
     expects it for the before/after drag. */
  const [pos, setPos] = useState(50);
  const draggingRef = useRef(false);

  /* ----------------------------------------------------------
     Update slider position
     ---------------------------------------------------------- */
  const updatePosition = (clientX: number) => {
    const container = sizerRef.current;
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
    const container = sizerRef.current;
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
      ref={rootRef}
      onPointerDown={handlePointerDown}
      className="relative flex h-full w-full touch-none select-none items-center justify-center cursor-ew-resize"
    >
      <div
        ref={sizerRef}
        className={STAGE_ARTBOARD_CLASS}
        style={fit ? { width: fit.w, height: fit.h } : undefined}
      >
      <div className="relative h-full w-full flex items-center justify-center">
        {/* NEW / UPSCALED IMAGE */}
        <img
          src={after}
          alt="Enhanced result"
          draggable={false}
          onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          className="block h-full w-full select-none"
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

      <div className="flex items-center justify-center gap-3 px-4 pb-0 pt-1 max-w-full overflow-x-auto overflow-y-hidden rounded-2xl border border-[#262626] bg-[#141414]/90 backdrop-blur-xl shadow-lg lg:border-0 lg:bg-transparent lg:shadow-none lg:backdrop-blur-none">
        {/* ==================================================
            ADD BUTTON - Stays still in the middle / anchor
           ================================================== */}
        <button
          type="button"
          onClick={handleClick}
          title="Add another image"
          className="
            flex
            h-14
            w-14
            shrink-0
            lg:h-[68px]
            lg:w-[68px]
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
            lg:rounded-[15px]
            lg:border-solid
            lg:bg-[#141414]
            lg:hover:border-[#363636]
            lg:hover:bg-[#1c1c1c]
            lg:hover:text-white
          "
        >
          <span className="text-2xl leading-none font-light group-hover:scale-110 transition-transform duration-150">
            +
          </span>
          <span className="mt-1 text-[10.5px] font-bold tracking-wider uppercase lg:hidden">
            {t.upscaleWorkspace?.btnAdd || "Add"}
          </span>
        </button>

        {/* ==================================================
            THUMBNAILS
           ================================================== */}
        {items.length > 0 && (
          <div className="flex items-center gap-2.5 py-1 overflow-x-auto overflow-y-hidden px-2 ">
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
                      h-14
                      w-14
                      cursor-pointer
                      lg:h-[68px]
                      lg:w-[68px]
                      rounded-xl
                      lg:rounded-[15px]
                      overflow-hidden
                      transition-[border-color,opacity,transform,box-shadow] duration-150
                      ${isSelected
                        ? "border-2 border-[#0099ff] shadow-[0_0_14px_rgba(0,153,255,0.28)] scale-[1.02] lg:border lg:shadow-[0_0_0_1px_rgba(0,153,255,0.45)] lg:scale-100"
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
                      -top-1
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
