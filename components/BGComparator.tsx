import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { Crop as CropIcon } from 'lucide-react';
import GenerationOverlay, { GENERATION_FADE_MS } from './GenerationOverlay';
import { useTranslation } from '@/locales';
import FabricImageEditor, {
  FabricEditMode,
  FabricCropRatio,
  FabricImageEditorHandle,
  SubjectTransform,
  DEFAULT_SUBJECT_TRANSFORM,
} from '../components/bgremove/FabricImageEditor';
import type { BGJob } from '../types';
import type { TextLayer, ElementLayer } from '../components/bgremove/DesignAssets';
import { ELEMENT_PRESETS, resolveTextBgPillColor, shadeColor } from '../components/bgremove/DesignAssets';
import { elementArtwork, elementMarkup } from '../components/bgremove/elementArtwork';
import { ANIMATION_CLASS, BRUSHES, strokePath } from '../components/bgremove/elementSpecs';

/** Layered offsets that fake an extruded side face for depth text. */
function depthShadows(depth?: number, color = 'rgba(0,0,0,0.55)'): string[] {
  if (!depth || depth <= 0) return [];
  const steps = Math.min(24, Math.max(1, Math.round(depth)));
  return Array.from(
    { length: steps },
    (_, index) => `${((index + 1) * 0.9).toFixed(1)}px ${(index + 1).toFixed(1)}px 0 ${color}`
  );
}

export interface ImageAdjustments {
  brightness: number;
  contrast: number;
  saturation: number;
  blur: number;
}

export interface ImageEffects {
  shadow: boolean;
  shadowBlur: number;
  shadowOffsetY?: number;
  shadowOpacity?: number;
  shadowColor?: string;
  stroke: boolean;
  strokeColor: string;
  strokeWidth: number;
  glow?: boolean;
  glowColor?: string;
}

export interface BGComparatorProps {
  job: BGJob;
  activeTab?: 'cutout' | 'background' | 'effects' | 'adjust' | 'design' | 'draw';
  cutoutTool?: 'erase' | 'restore';
  brushSize?: number;
  backgroundStyle?: string;
  customBgColor?: string;
  customBgImage?: string;
  subjectBgBlur?: number;
  bgBlur?: number;
  bgDarken?: number;
  adjustments?: ImageAdjustments;
  effects?: ImageEffects;
  isCompareMode?: boolean;
  scale?: number;
  rotation?: number;
  cropRatio?: FabricCropRatio;
  fabricEditMode?: FabricEditMode | null;
  fabricEditorRef?: React.Ref<FabricImageEditorHandle>;
  subjectTransform?: SubjectTransform;
  cropTarget?: 'frame' | 'image';
  cropZoom?: number;
  onCropTargetChange?: (target: 'frame' | 'image') => void;
  onCropZoomChange?: (zoom: number) => void;
  onRotationChange?: (angle: number) => void;
  onFabricCropRatioChange?: (ratio: FabricCropRatio) => void;
  onFabricEditApply?: (blob: Blob) => void;
  onFabricEditCancel?: () => void;
  onApplyTransform?: (transform: SubjectTransform) => void;
  viewportZoom?: number;
  onViewportZoomChange?: (zoom: number) => void;
  panEnabled?: boolean;
  onResetView?: () => void;
  onScaleChange?: (scale: number) => void;
  // Brush callback & history
  onBrushStroke?: (newBlob: Blob, newUrl: string) => void;
  undoTrigger?: number;
  redoTrigger?: number;
  onHistoryChange?: (canUndo: boolean, canRedo: boolean) => void;
  // Design layers
  textLayers?: TextLayer[];
  elementLayers?: ElementLayer[];
  selectedLayerId?: string | null;
  onSelectLayer?: (id: string | null, openEditor?: boolean) => void;
  onUpdateTextLayerPosition?: (id: string, x: number, y: number) => void;
  onUpdateElementLayerPosition?: (id: string, x: number, y: number) => void;
  onUpdateTextLayer?: (id: string, changes: Partial<TextLayer>) => void;
  onDeleteLayer?: (id: string) => void;
  onResetSubjectPosition?: () => void;
  onArtboardSizeChange?: (width: number, height: number) => void;
  onRetry?: () => void;
  /** Freehand design brush; when set the stage captures drawing gestures. */
  designBrush?: {
    brush: import('../components/bgremove/elementSpecs').BrushId;
    color: string;
    width: number;
    mode: 'paint' | 'erase';
  } | null;
  onDesignStroke?: (points: import('../components/bgremove/elementSpecs').StrokePoint[]) => void;
  onDesignErase?: (point: import('../components/bgremove/elementSpecs').StrokePoint) => void;
}

export default function BGComparator({
  job,
  activeTab = 'cutout',
  cutoutTool = 'erase',
  brushSize = 40,
  backgroundStyle = 'bg-slate-100 dark:bg-neutral-950',
  customBgColor,
  customBgImage,
  subjectBgBlur = 0,
  bgBlur = 0,
  bgDarken = 0,
  adjustments = { brightness: 100, contrast: 100, saturation: 100, blur: 0 },
  effects = { shadow: false, shadowBlur: 15, shadowOffsetY: 15, shadowOpacity: 50, shadowColor: '#000000', stroke: false, strokeColor: '#00FF85', strokeWidth: 4 },
  isCompareMode = false,
  scale = 1,
  rotation = 0,
  cropRatio = 'free',
  fabricEditMode = null,
  fabricEditorRef,
  subjectTransform,
  cropTarget,
  cropZoom,
  onCropTargetChange,
  onCropZoomChange,
  onRotationChange,
  onFabricCropRatioChange,
  onFabricEditApply,
  onFabricEditCancel,
  onApplyTransform,
  viewportZoom = 1,
  onViewportZoomChange,
  panEnabled = false,
  onResetView,
  onScaleChange,
  onBrushStroke,
  undoTrigger = 0,
  redoTrigger = 0,
  onHistoryChange,
  textLayers = [],
  elementLayers = [],
  selectedLayerId = null,
  onSelectLayer,
  onUpdateTextLayerPosition,
  onUpdateElementLayerPosition,
  onUpdateTextLayer,
  onDeleteLayer,
  onResetSubjectPosition,
  onArtboardSizeChange,
  onRetry,
  designBrush = null,
  onDesignStroke,
  onDesignErase,
}: BGComparatorProps) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const artboardRef = useRef<HTMLDivElement | null>(null);
  const [split, setSplit] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [subjectPos, setSubjectPos] = useState({ x: 0, y: 0 });
  const [resultAspectRatio, setResultAspectRatio] = useState<number | null>(null);

  const isProcessing = job.status === 'loading' || job.status === 'processing';

  /* ----------------------------------------------------------
     GENERATION OVERLAY STATE (CSS churn / hold / fade)
     Latched while a run is active (or the job has no result yet);
     onFinished releases the latch after the reveal fade-out.
     ---------------------------------------------------------- */
  const [overlayHold, setOverlayHold] = useState(false);
  const [handoffUrl, setHandoffUrl] = useState<string | null>(null);
  const wasProcessingRef = useRef(false);
  const lastResultRef = useRef<string | null>(null);

  useEffect(() => {
    if (isProcessing || !job.resultUrl) {
      setOverlayHold(true);
      if (isProcessing && !wasProcessingRef.current) {
        // Run just started: capture the previous result as boil handoff.
        setHandoffUrl(lastResultRef.current);
      }
      wasProcessingRef.current = isProcessing;
    }
    if (job.resultUrl && job.resultUrl !== lastResultRef.current) {
      lastResultRef.current = job.resultUrl;
      // Every new result lands with the compare divider centered.
      setSplit(50);
    }
  }, [isProcessing, job.resultUrl]);

  useEffect(() => {
    if (job.status === 'error') setOverlayHold(false);
  }, [job.status]);

  /* Backstop: the cutout is ready, so release the churn right after the fade
     even if the overlay's own callback never lands. */
  useEffect(() => {
    if (!job.resultUrl) return;
    const id = setTimeout(() => setOverlayHold(false), GENERATION_FADE_MS + 80);
    return () => clearTimeout(id);
  }, [job.resultUrl]);

  // Job switched: reset overlay state to the new job's.
  useEffect(() => {
    wasProcessingRef.current = job.status === 'loading' || job.status === 'processing';
    lastResultRef.current = job.resultUrl;
    setHandoffUrl(null);
    setOverlayHold(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job.id]);

  const generationImages = useMemo(() => (handoffUrl ? [handoffUrl] : []), [handoffUrl]);

  // Viewport Zoom & Pan state (applies to artboard across all modes)
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const isPanningRef = useRef(false);
  const startPanRef = useRef({ x: 0, y: 0 });
  const hasPannedRef = useRef(false);
  const [isSpaceHeld, setIsSpaceHeld] = useState(false);
  const isSpaceHeldRef = useRef(false);

  // Cutout section check - spacebar move/pan is strictly enabled only in cutout section
  const isCutoutSection = activeTab === 'cutout' && !fabricEditMode && !isCompareMode;
  const isCutoutSectionRef = useRef(isCutoutSection);
  isCutoutSectionRef.current = isCutoutSection;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        // Spacebar move is only active in the cutout section; disabled automatically in all other sections
        if (!isCutoutSectionRef.current) {
          return;
        }
        const target = e.target as HTMLElement;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
          return;
        }
        e.preventDefault();
        if (!isSpaceHeldRef.current) {
          isSpaceHeldRef.current = true;
          setIsSpaceHeld(true);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        isSpaceHeldRef.current = false;
        setIsSpaceHeld(false);
      }
    };

    const handleBlur = () => {
      isSpaceHeldRef.current = false;
      setIsSpaceHeld(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  // Automatically disable Space-held move & active panning when navigating to other sections
  useEffect(() => {
    if (!isCutoutSection) {
      isSpaceHeldRef.current = false;
      setIsSpaceHeld(false);
      if (isPanningRef.current) {
        isPanningRef.current = false;
        setIsPanning(false);
      }
      if (viewportZoom <= 1) {
        setPan({ x: 0, y: 0 });
      }
    }
  }, [isCutoutSection, viewportZoom]);

  // Reset pan when zoom resets to 1 or job changes
  useEffect(() => {
    if (viewportZoom <= 1) {
      setPan({ x: 0, y: 0 });
    }
  }, [viewportZoom]);

  useEffect(() => {
    setPan({ x: 0, y: 0 });
  }, [job?.id]);

  // Keep artboard centered and kill dragging while processing AI cutout
  useEffect(() => {
    if (isProcessing) {
      setPan({ x: 0, y: 0 });
      setIsPanning(false);
      isPanningRef.current = false;
    }
  }, [isProcessing]);

  // Keep panning inside the stage: the image may only move by the amount it
  // overflows the clipping frame on each axis (same rule as the AI workspaces).
  const clampPan = useCallback(
    (next: { x: number; y: number }, zoom: number): { x: number; y: number } => {
      if (zoom <= 1) return { x: 0, y: 0 };
      const container = containerRef.current;
      const artboard = artboardRef.current;
      if (!container || !artboard) return next;
      const rect = container.getBoundingClientRect();
      const maxX = Math.max(0, (artboard.offsetWidth * zoom - rect.width) / 2);
      const maxY = Math.max(0, (artboard.offsetHeight * zoom - rect.height) / 2);
      return {
        x: Math.max(-maxX, Math.min(maxX, next.x)),
        y: Math.max(-maxY, Math.min(maxY, next.y)),
      };
    },
    []
  );

  // Clamp (or zero) the pan whenever the zoom level changes.
  useEffect(() => {
    setPan((current) => {
      const next = clampPan(current, viewportZoom);
      return next.x === current.x && next.y === current.y ? current : next;
    });
  }, [viewportZoom, clampPan]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isProcessing) return;
    const isMiddleClick = e.button === 1;
    const isLeftClick = e.button === 0;

    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'BUTTON') return;
    if (selectedLayerId && !isMiddleClick) return;

    // Space only pans the cutout stage; the hand tool pans on every tab.
    const isCutoutMoveActive = isCutoutSection && isSpaceHeldRef.current;
    const canPan = isCutoutMoveActive || isMiddleClick || isPanMode;

    if (canPan && (isLeftClick || isMiddleClick)) {
      isPanningRef.current = true;
      hasPannedRef.current = false;
      setIsPanning(true);
      startPanRef.current = {
        x: e.clientX - pan.x,
        y: e.clientY - pan.y,
      };
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isProcessing) return;
    if (!isPanningRef.current) return;
    hasPannedRef.current = true;
    setPan(
      clampPan(
        {
          x: e.clientX - startPanRef.current.x,
          y: e.clientY - startPanRef.current.y,
        },
        viewportZoom
      )
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isProcessing) {
      if (isPanningRef.current) {
        isPanningRef.current = false;
        setIsPanning(false);
      }
      return;
    }
    if (isPanningRef.current) {
      isPanningRef.current = false;
      setIsPanning(false);
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (isProcessing) return;
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.25 : -0.25;
      const nextZoom = Math.min(3, Math.max(0.5, Math.round((viewportZoom + delta) * 100) / 100));
      onViewportZoomChange?.(nextZoom);
    } else if (panEnabled && viewportZoom > 1 && !isPaintingRef.current) {
      setPan((p) =>
        clampPan(
          {
            x: p.x - e.deltaX,
            y: p.y - e.deltaY,
          },
          viewportZoom
        )
      );
    }
  };

  // Measure stage container dimensions to fit artboard cleanly
  const [containerSize, setContainerSize] = useState({ width: 800, height: 540 });
  useEffect(() => {
    if (!containerRef.current) return;
    const updateSize = () => {
      if (containerRef.current) {
        setContainerSize({
          width: containerRef.current.clientWidth || 800,
          height: containerRef.current.clientHeight || 540,
        });
      }
    };
    updateSize();
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry?.contentRect) {
        setContainerSize({
          width: Math.round(entry.contentRect.width),
          height: Math.round(entry.contentRect.height),
        });
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // Track cutout natural dimensions
  const [cutoutDimensions, setCutoutDimensions] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    if (!job.resultUrl) {
      setCutoutDimensions(null);
      setResultAspectRatio(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        if (job.model === 'diablo') {
          console.log(`[Diablo Model] 📐 Loaded Diablo cutout natural dimensions: ${img.naturalWidth}x${img.naturalHeight}px (Aspect ratio: ${(img.naturalWidth / img.naturalHeight).toFixed(3)})`);
        }
        setCutoutDimensions({ width: img.naturalWidth, height: img.naturalHeight });
        setResultAspectRatio(img.naturalWidth / img.naturalHeight);
      }
    };
    img.src = job.resultUrl;
  }, [job.id, job.resultUrl]);

  // Compute adaptive artboard dimensions (contain / fit without cropping)
  const naturalArtboardWidth = cutoutDimensions?.width || 1200;
  const naturalArtboardHeight = cutoutDimensions?.height || 900;

  let artboardRatio = naturalArtboardWidth / naturalArtboardHeight;
  if (cropRatio !== 'free') {
    const [rw, rh] = cropRatio.split(':').map(Number);
    if (rw && rh) artboardRatio = rw / rh;
  }

  const maxW = Math.max(200, containerSize.width - 48);
  const maxH = Math.max(200, containerSize.height - 48);

  let artboardDisplayWidth = maxW;
  let artboardDisplayHeight = Math.round(maxW / artboardRatio);
  if (artboardDisplayHeight > maxH) {
    artboardDisplayHeight = maxH;
    artboardDisplayWidth = Math.round(maxH * artboardRatio);
  }

  // Report artboard display dimensions to parent (so export canvas can accurately scale design layers)
  useEffect(() => {
    if (artboardDisplayWidth > 0 && artboardDisplayHeight > 0) {
      onArtboardSizeChange?.(artboardDisplayWidth, artboardDisplayHeight);
    }
  }, [artboardDisplayWidth, artboardDisplayHeight, onArtboardSizeChange]);

  // Reset subject position when requested or when job changes
  useEffect(() => {
    setSubjectPos({ x: 0, y: 0 });
  }, [job?.id]);

  const isCutoutActive = activeTab === 'cutout' && !fabricEditMode && !!job.resultUrl && !isProcessing;
  const isBrushMode = isCutoutActive && !isCompareMode && (cutoutTool === 'erase' || cutoutTool === 'restore');
  const isCropMode = fabricEditMode === 'crop';
  // The hand tool is the only explicit pan mode; it needs overflow to move.
  const isPanMode = panEnabled && viewportZoom > 1;
  const canPanStage = isPanMode || (isCutoutSection && isSpaceHeld);

  // -------------------------------------------------------------
  // INTERACTIVE BRUSH CANVAS (SINGLE IMAGE STAGE FOR CUTOUT REFINEMENT)
  // -------------------------------------------------------------
  const brushCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseImgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastDrawnCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastInternalStrokeUrlRef = useRef<string | null>(null);
  const isPaintingRef = useRef(false);
  const [brushCursor, setBrushCursor] = useState<{ visible: boolean; x: number; y: number }>({
    visible: false,
    x: 0,
    y: 0,
  });
  // Each snapshot is a full 2048² RGBA ImageData (~16 MB). Keep the history
  // shallow so a long brushing session cannot hold hundreds of MB of pixels.
  const MAX_BRUSH_HISTORY = 8;
  const [undoStack, setUndoStack] = useState<ImageData[]>([]);
  const [redoStack, setRedoStack] = useState<ImageData[]>([]);

  // Notify parent of undo/redo availability
  useEffect(() => {
    onHistoryChange?.(undoStack.length > 0, redoStack.length > 0);
  }, [undoStack.length, redoStack.length, onHistoryChange]);

  // Give back the stage's pixel buffers when it unmounts (tab switch, workspace
  // clear, route change). Zeroing the backing stores matters: a detached canvas
  // can keep its full-resolution buffer alive long after the element is gone.
  useEffect(() => {
    return () => {
      baseImgCanvasRef.current = null;
      lastDrawnCanvasRef.current = null;
      const canvas = brushCanvasRef.current;
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    };
  }, []);

  const activeJobUrlRef = useRef<string | null>(null);
  const lastPaintedUrlRef = useRef<string | null>(null);

  const drawCutoutImageToCanvas = useCallback((c: HTMLCanvasElement, loadedImg: HTMLImageElement, resultUrl: string) => {
    const isDiablo = job?.model === 'diablo';
    if (isDiablo) {
      console.log(`[Diablo Model] 🖌️ Outputting Diablo cutout image to canvas...`, {
        naturalSize: `${loadedImg.naturalWidth || loadedImg.width}x${loadedImg.naturalHeight || loadedImg.height}px`,
        targetCanvas: `${c.width}x${c.height}px`,
        jobId: job.id,
      });
    }

    const maxDim = 2048;
    const s = Math.min(1, maxDim / Math.max(loadedImg.width, loadedImg.height));
    c.width = Math.round(loadedImg.width * s);
    c.height = Math.round(loadedImg.height * s);

    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(loadedImg, 0, 0, c.width, c.height);

    if (isDiablo) {
      console.log(`[Diablo Model] ✅ Diablo cutout image successfully rendered onto canvas! (Canvas resolution: ${c.width}x${c.height}px)`);
    }

    lastDrawnCanvasRef.current = c;
    lastPaintedUrlRef.current = resultUrl;

    // Reset history stacks only when switching to a completely new source image
    if (resultUrl !== lastInternalStrokeUrlRef.current) {
      setUndoStack([]);
      setRedoStack([]);
    }

    // Load original image to base canvas for restore brush
    const orig = new Image();
    if (job.sourceUrl.startsWith('http') && !job.sourceUrl.startsWith('blob:')) {
      orig.crossOrigin = 'anonymous';
    }
    orig.onload = () => {
      const base = document.createElement('canvas');
      base.width = c.width;
      base.height = c.height;
      const bCtx = base.getContext('2d');
      if (bCtx) {
        bCtx.drawImage(orig, 0, 0, base.width, base.height);
        baseImgCanvasRef.current = base;
      }
    };
    orig.src = job.sourceUrl;
  }, [job.id, job?.model, job.sourceUrl]);

  // Sync cutout image to brush canvas when image loads or changes
  useEffect(() => {
    const resultUrl = job?.resultUrl;
    if (!resultUrl) {
      lastPaintedUrlRef.current = null;
      activeJobUrlRef.current = null;
      lastDrawnCanvasRef.current = null;
      const c = brushCanvasRef.current;
      if (c) {
        const ctx = c.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, c.width, c.height);
        c.width = 0;
        c.height = 0;
      }
      baseImgCanvasRef.current = null;
      setUndoStack([]);
      setRedoStack([]);
      return;
    }

    activeJobUrlRef.current = resultUrl;

    // The retry below must die with this effect: when the cutout tab unmounts
    // before the canvas exists, an un-cancelled rAF loop would spin forever.
    let cancelled = false;
    const paint = () => {
      if (cancelled || activeJobUrlRef.current !== resultUrl) return;
      const c = brushCanvasRef.current;
      if (!c) {
        // If canvas is not yet mounted in the DOM, retry on next frame
        requestAnimationFrame(paint);
        return;
      }

      // If already painted on this exact canvas element with this resultUrl, skip
      if (lastDrawnCanvasRef.current === c && lastPaintedUrlRef.current === resultUrl) {
        return;
      }

      const img = new Image();
      if (resultUrl.startsWith('http') && !resultUrl.startsWith('blob:')) {
        img.crossOrigin = 'anonymous';
      }

      img.onload = () => {
        if (cancelled || activeJobUrlRef.current !== resultUrl) return;
        const targetCanvas = brushCanvasRef.current;
        if (!targetCanvas) return;
        drawCutoutImageToCanvas(targetCanvas, img, resultUrl);
      };

      img.onerror = () => {
        if (cancelled) return;
        if (img.crossOrigin) {
          const fallback = new Image();
          fallback.onload = () => {
            if (cancelled || activeJobUrlRef.current !== resultUrl) return;
            const targetCanvas = brushCanvasRef.current;
            if (!targetCanvas) return;
            drawCutoutImageToCanvas(targetCanvas, fallback, resultUrl);
          };
          fallback.src = resultUrl;
        }
      };

      img.src = resultUrl;
    };

    paint();
    return () => {
      cancelled = true;
    };
  }, [job?.id, job?.resultUrl, job?.sourceUrl, isCutoutActive, drawCutoutImageToCanvas]);

  // Handle Undo trigger
  const prevUndoTrigger = useRef(undoTrigger);
  useEffect(() => {
    if (undoTrigger > 0 && undoTrigger !== prevUndoTrigger.current) {
      prevUndoTrigger.current = undoTrigger;
      const canvas = brushCanvasRef.current;
      if (!canvas || undoStack.length === 0) return;
      const prev = undoStack[undoStack.length - 1];
      setUndoStack((s) => s.slice(0, -1));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx && prev) {
        const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
        setRedoStack((s) => [...s.slice(-(MAX_BRUSH_HISTORY - 1)), snap]);
        ctx.putImageData(prev, 0, 0);
        canvas.toBlob((blob) => {
          if (blob && onBrushStroke) {
            const url = URL.createObjectURL(blob);
            lastInternalStrokeUrlRef.current = url;
            onBrushStroke(blob, url);
          }
        }, 'image/png');
      }
    }
  }, [undoTrigger, undoStack, onBrushStroke]);

  // Handle Redo trigger
  const prevRedoTrigger = useRef(redoTrigger);
  useEffect(() => {
    if (redoTrigger > 0 && redoTrigger !== prevRedoTrigger.current) {
      prevRedoTrigger.current = redoTrigger;
      const canvas = brushCanvasRef.current;
      if (!canvas || redoStack.length === 0) return;
      const next = redoStack[redoStack.length - 1];
      setRedoStack((s) => s.slice(0, -1));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx && next) {
        const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
        setUndoStack((s) => [...s.slice(-(MAX_BRUSH_HISTORY - 1)), snap]);
        ctx.putImageData(next, 0, 0);
        canvas.toBlob((blob) => {
          if (blob && onBrushStroke) {
            const url = URL.createObjectURL(blob);
            lastInternalStrokeUrlRef.current = url;
            onBrushStroke(blob, url);
          }
        }, 'image/png');
      }
    }
  }, [redoTrigger, redoStack, onBrushStroke]);

  // Paint onto brush canvas with transform and rotation awareness
  const paintBrush = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = brushCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const currentTf = subjectTransform || DEFAULT_SUBJECT_TRANSFORM;
      const fitFactor = 1.0;
      const baseCutoutFit = cutoutDimensions
        ? Math.min(
          (artboardDisplayWidth * fitFactor) / cutoutDimensions.width,
          (artboardDisplayHeight * fitFactor) / cutoutDimensions.height
        )
        : 1;
      const cutoutW = (cutoutDimensions ? cutoutDimensions.width * baseCutoutFit : artboardDisplayWidth * fitFactor) * currentTf.scale;
      const cutoutH = (cutoutDimensions ? cutoutDimensions.height * baseCutoutFit : artboardDisplayHeight * fitFactor) * currentTf.scale;

      const rect = canvas.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const dx = e.clientX - centerX;
      const dy = e.clientY - centerY;
      const angleRad = (-(currentTf.rotation || 0) * Math.PI) / 180;
      const unrotX = dx * Math.cos(angleRad) - dy * Math.sin(angleRad);
      const unrotY = dx * Math.sin(angleRad) + dy * Math.cos(angleRad);
      const flipXMult = currentTf.flipX ? -1 : 1;
      const flipYMult = currentTf.flipY ? -1 : 1;
      const localX = unrotX * flipXMult;
      const localY = unrotY * flipYMult;

      const displayedW = (cutoutW || 1) * viewportZoom;
      const displayedH = (cutoutH || 1) * viewportZoom;
      const x = (localX / displayedW + 0.5) * canvas.width;
      const y = (localY / displayedH + 0.5) * canvas.height;
      const radius = (brushSize / 2) * (canvas.width / displayedW);

      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1, radius), 0, Math.PI * 2);
      ctx.clip();

      if (cutoutTool === 'erase') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      } else if (cutoutTool === 'restore' && baseImgCanvasRef.current) {
        ctx.drawImage(baseImgCanvasRef.current, 0, 0);
      }
      ctx.restore();
    },
    [
      brushSize,
      cutoutTool,
      subjectTransform,
      customBgImage,
      cutoutDimensions,
      artboardDisplayWidth,
      artboardDisplayHeight,
      viewportZoom,
    ]
  );

  const startBrush = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isCompareMode) return;
    if (isSpaceHeldRef.current || e.button === 1 || isPanMode) {
      isPanningRef.current = true;
      hasPannedRef.current = false;
      setIsPanning(true);
      startPanRef.current = {
        x: e.clientX - pan.x,
        y: e.clientY - pan.y,
      };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }

    if (e.button !== 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    isPaintingRef.current = true;
    const shouldShow = !isSpaceHeld;
    setBrushCursor({ visible: shouldShow, x: e.clientX, y: e.clientY });

    // Save snapshot before stroke
    const canvas = brushCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        setUndoStack((s) => [...s.slice(-(MAX_BRUSH_HISTORY - 1)), ctx.getImageData(0, 0, canvas.width, canvas.height)]);
        setRedoStack([]);
      }
    }

    paintBrush(e);
  };

  const moveBrush = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isCompareMode) return;
    if (isPanningRef.current) {
      hasPannedRef.current = true;
      setPan(
        clampPan(
          {
            x: e.clientX - startPanRef.current.x,
            y: e.clientY - startPanRef.current.y,
          },
          viewportZoom
        )
      );
      return;
    }

    const shouldShow = !isSpaceHeld && !isPanMode;
    setBrushCursor({ visible: shouldShow, x: e.clientX, y: e.clientY });

    if (isPaintingRef.current) {
      paintBrush(e);
    }
  };

  const endBrush = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPanningRef.current) {
      isPanningRef.current = false;
      setIsPanning(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }

    if (!isPaintingRef.current) return;
    isPaintingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    const canvas = brushCanvasRef.current;
    if (!canvas || !onBrushStroke) return;

    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      lastInternalStrokeUrlRef.current = url;
      onBrushStroke(blob, url);
    }, 'image/png');
  };

  // -------------------------------------------------------------
  // CSS STYLES FOR FILTERS AND EFFECTS
  // -------------------------------------------------------------
  const filterCSS = `brightness(${adjustments.brightness}%) contrast(${adjustments.contrast}%) saturate(${adjustments.saturation}%) blur(${adjustments.blur}px)`;

  const shadowAlpha = (effects.shadowOpacity ?? 50) / 100;
  const shadowCol = effects.shadowColor || '#000000';
  const shadowOffsetY = effects.shadowOffsetY ?? 15;
  const shadowCSS = effects.shadow
    ? `drop-shadow(0 ${shadowOffsetY}px ${effects.shadowBlur}px ${shadowCol}${Math.round(shadowAlpha * 255)
      .toString(16)
      .padStart(2, '0')})`
    : 'drop-shadow(0 15px 30px rgba(0, 0, 0, 0.2))';

  const strokeCSS = effects.stroke
    ? `drop-shadow(0 0 ${effects.strokeWidth}px ${effects.strokeColor}) drop-shadow(0 0 1px ${effects.strokeColor})`
    : '';

  const combinedFilter = `${filterCSS} ${shadowCSS} ${strokeCSS}`.trim();
  const cropClipPath = (() => {
    if (!resultAspectRatio || cropRatio === 'free') return undefined;
    const [ratioWidth, ratioHeight] = cropRatio.split(':').map(Number);
    const targetRatio = ratioWidth / ratioHeight;
    if (resultAspectRatio > targetRatio) {
      const horizontalInset = ((1 - targetRatio / resultAspectRatio) * 50).toFixed(3);
      return `inset(0 ${horizontalInset}% 0 ${horizontalInset}%)`;
    }
    const verticalInset = ((1 - resultAspectRatio / targetRatio) * 50).toFixed(3);
    return `inset(${verticalInset}% 0 ${verticalInset}% 0)`;
  })();

  // -------------------------------------------------------------
  // DESIGN OVERLAY LAYERS DRAG & DROP (SMOOTH POINTER EVENTS)
  // -------------------------------------------------------------
  const [draggingLayer, setDraggingLayer] = useState<{
    id: string;
    type: 'text' | 'element';
    x: number;
    y: number;
  } | null>(null);

  // Live freehand stroke while the pointer is down on the design brush.
  const [liveStroke, setLiveStroke] = useState<
    import('../components/bgremove/elementSpecs').StrokePoint[] | null
  >(null);

  const dragStartRef = useRef<{
    id: string;
    type: 'text' | 'element';
    pointerId: number;
    startX: number;
    startY: number;
    layerStartX: number;
    layerStartY: number;
    hasMoved: boolean;
  } | null>(null);

  const handleLayerPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    id: string,
    type: 'text' | 'element',
    currentX: number,
    currentY: number
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    if ((e.target as HTMLElement).closest('button')) return;

    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch (err) {
      // ignore
    }

    dragStartRef.current = {
      id,
      type,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      layerStartX: currentX,
      layerStartY: currentY,
      hasMoved: false,
    };

    setDraggingLayer({
      id,
      type,
      x: currentX,
      y: currentY,
    });
  };

  const handleLayerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStartRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    if (!drag.hasMoved && Math.hypot(dx, dy) > 3) {
      drag.hasMoved = true;
      onSelectLayer?.(drag.id, false);
    }

    if (drag.hasMoved) {
      const artboardRect = artboardRef.current?.getBoundingClientRect();
      if (!artboardRect || artboardRect.width === 0 || artboardRect.height === 0) return;

      const deltaPercentX = (dx / artboardRect.width) * 100;
      const deltaPercentY = (dy / artboardRect.height) * 100;

      const newX = Math.max(0, Math.min(100, drag.layerStartX + deltaPercentX));
      const newY = Math.max(0, Math.min(100, drag.layerStartY + deltaPercentY));

      setDraggingLayer({
        id: drag.id,
        type: drag.type,
        x: Math.round(newX * 10) / 10,
        y: Math.round(newY * 10) / 10,
      });
    }
  };

  const handleLayerPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStartRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch (err) {
      // ignore
    }

    if (drag.hasMoved) {
      const artboardRect = artboardRef.current?.getBoundingClientRect();
      if (artboardRect && artboardRect.width > 0 && artboardRect.height > 0) {
        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;
        const deltaPercentX = (dx / artboardRect.width) * 100;
        const deltaPercentY = (dy / artboardRect.height) * 100;

        const finalX = Math.max(0, Math.min(100, Math.round((drag.layerStartX + deltaPercentX) * 10) / 10));
        const finalY = Math.max(0, Math.min(100, Math.round((drag.layerStartY + deltaPercentY) * 10) / 10));

        if (drag.type === 'text') {
          onUpdateTextLayerPosition?.(drag.id, finalX, finalY);
        } else {
          onUpdateElementLayerPosition?.(drag.id, finalX, finalY);
        }
      }
    } else {
      onSelectLayer?.(drag.id, true);
    }

    dragStartRef.current = null;
    setDraggingLayer(null);
  };

  const handleLayerPointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch (err) {
      // ignore
    }
    dragStartRef.current = null;
    setDraggingLayer(null);
  };

  return (
    <div className="relative w-full flex flex-col items-center justify-center select-none">
      {/* =========================================================
          STAGE CONTAINER (WORKSPACE MATTE)
         ========================================================= */}
      <div
        ref={containerRef}
        onClick={() => {
          if (!hasPannedRef.current) onSelectLayer?.(null);
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className={`relative h-[460px] w-full rounded-3xl overflow-hidden border border-white/[0.08] shadow-2xl flex items-center justify-center p-4 sm:h-[540px] sm:p-6 lg:h-[640px] transition-all duration-300 isolate bg-[#0d0f17] select-none ${canPanStage
            ? isPanning ? 'cursor-grabbing' : 'cursor-grab'
            : ''
          }`}
      >
        {/* Clean, authentic stage canvas without artificial dot or pixel overlays */}

        {/* =========================================================
            STAGE FLOATING STATUS & CONTROLS PILL
           ========================================================= */}
        <div className="absolute top-4 left-4 right-4 z-40 flex items-center justify-between pointer-events-none">
          {/* Active Mode Pill Indicator — the generation overlay owns the
              stage while a run is in flight, so mode hints stay out of the way. */}
          {!isProcessing && (
            <div className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-xl border border-white/10 text-xs font-semibold text-white shadow-lg">
              {isCutoutSection && isSpaceHeld ? (
                <span className="flex items-center gap-1.5 text-blue-400">
                  <span>✋</span> Pan Mode (Space held)
                </span>
              ) : isPanMode ? (
                <span className="flex items-center gap-1.5 text-[#0099ff]">
                  <span>✋</span> Pan Mode
                </span>
              ) : isCutoutActive ? (
                <span className={`flex items-center gap-1.5 ${cutoutTool === 'erase' ? 'text-[#ff5577]' : 'text-[#22c55e]'}`}>
                  <span className={`h-2 w-2 rounded-full animate-pulse ${cutoutTool === 'erase' ? 'bg-[#ff5577]' : 'bg-[#22c55e]'}`} />
                  {cutoutTool === 'erase' ? '✂️ Erase Brush Active' : '✦ Restore Brush Active'}
                </span>
              ) : isCompareMode ? (
                <span className="flex items-center gap-1.5 text-[#0099ff]">
                  <span>[|]</span> Split Compare Active
                </span>
              ) : selectedLayerId ? (
                <span className="flex items-center gap-1.5 text-[#0099ff]">
                  <span>✨</span> Design Element Selected
                </span>
              ) : isCropMode ? (
                <span className="flex items-center gap-1.5 text-[#0099ff]">
                  <span><CropIcon /></span> Crop frame active · {cropRatio}
                </span>
              ) : (fabricEditMode === 'transform' || activeTab === 'adjust') ? (
                <span className="flex items-center gap-1.5 text-[#0099ff]">
                  <span>✋</span> Transform active
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-[#999999]">
                  <span>✋</span> Move & Canvas Active
                </span>
              )}
            </div>
          )}

          {/* Quick Stage Controls */}
          <div className="pointer-events-auto flex items-center gap-2">
            {job.resultUrl && !isProcessing && (
              <button
                type="button"
                onClick={() => {
                  setSubjectPos({ x: 0, y: 0 });
                  onApplyTransform?.(DEFAULT_SUBJECT_TRANSFORM);
                  onResetSubjectPosition?.();
                }}
                className="px-3.5 py-1.5 rounded-full bg-[#141414]/90 hover:bg-[#1c1c1c] active:scale-[0.97] backdrop-blur-xl border border-[#262626] text-[11px] font-medium text-[#999999] hover:text-white transition-[background-color,color,transform] duration-150 shadow-lg flex items-center gap-1.5 cursor-pointer"
                title="Reset Subject Position"
              >
                <span>↺</span> Reset Center
              </button>
            )}
          </div>
        </div>

        {/* =========================================================
            ERROR STATE
           ========================================================= */}
        {job.status === 'error' ? (
          <div
            className="absolute inset-0 z-30 bg-[#090909]/92 backdrop-blur-2xl flex flex-col items-center justify-center p-8 text-center gap-5 select-none"
            onPointerDown={(e) => e.stopPropagation()}
            onPointerMove={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
          >
            <img
              src={job.sourceUrl}
              alt="Source preview"
              className="absolute inset-0 w-full h-full object-cover opacity-15 filter blur-2xl scale-110 pointer-events-none"
            />
            <div className="relative w-16 h-16 rounded-full bg-[#ff5577]/15 border border-[#ff5577]/35 flex items-center justify-center text-2xl">
              ⚠️
            </div>
            <div className="relative z-10 max-w-sm">
              <h4 className="text-xl font-medium text-white mb-1.5 tracking-tight">{t.modelLoading?.processingError || "Processing Error"}</h4>
              <p className="text-xs text-[#999999] font-mono mb-4 leading-relaxed">
                {job.message || t.modelLoading?.errorDefault || 'Could not remove background from this image.'}
              </p>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="px-5 py-2.5 rounded-full bg-white text-black font-medium text-xs hover:bg-[#ededed] transition-[background-color,transform] duration-150 active:scale-[0.97] cursor-pointer"
                >
                  {t.modelLoading?.retryBgRemoval || "↻ Retry Background Removal"}
                </button>
              )}
            </div>
          </div>
        ) : isProcessing || (!job.resultUrl) || overlayHold ? (
          <GenerationOverlay
            images={generationImages}
            revealUrl={job.resultUrl}
            label={job.message || t.modelLoading?.extractingSubject || 'Extracting subject'}
            percent={isProcessing ? job.progress : null}
            phase={job.status === 'loading' ? 'loading' : 'processing'}
            borderRadius={24}
            blockPointerEvents
            onFinished={() => setOverlayHold(false)}
          />
        ) : (
          /* =========================================================
              THE ADAPTIVE ARTBOARD (FULL COVERAGE, ZERO CLIPPING)
             ========================================================= */
          <div
            ref={artboardRef}
            className={`relative rounded-2xl shadow-2xl border border-white/10 select-none flex items-center justify-center origin-center overflow-visible ${isPanning ? 'transition-none' : 'transition-transform duration-150'
              }`}
            style={{
              width: `${artboardDisplayWidth}px`,
              height: `${artboardDisplayHeight}px`,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${viewportZoom})`,
              transformOrigin: 'center center',
            }}
          >
            {/* 1. ARTBOARD BACKGROUND LAYER */}
            <div className="absolute inset-0 w-full h-full overflow-hidden rounded-2xl pointer-events-none z-0">
              {customBgImage ? (
                <>
                  <img
                    src={customBgImage}
                    alt="Custom Background"
                    className="w-full h-full object-cover transition-all select-none"
                    style={{
                      filter: bgBlur > 0 ? `blur(${bgBlur}px)` : undefined,
                      imageRendering: 'auto',
                    }}
                  />
                  {bgDarken > 0 && (
                    <div
                      className="absolute inset-0 bg-black transition-opacity"
                      style={{ opacity: bgDarken / 100 }}
                    />
                  )}
                </>
              ) : customBgColor ? (
                <div className="w-full h-full" style={{ background: customBgColor }} />
              ) : (
                <div className={`w-full h-full ${backgroundStyle}`} />
              )}

              {subjectBgBlur > 0 && (
                <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-2xl">
                  <img
                    src={job.sourceUrl}
                    alt="Blurred original background"
                    className="w-full h-full object-cover"
                    style={{ filter: `blur(${subjectBgBlur}px)` }}
                  />
                </div>
              )}
            </div>

            {/* 2. FOREGROUND CONTENT: FABRIC EDITOR OR SPLIT/BRUSH/CUTOUT DISPLAY */}
            {fabricEditMode && !isProcessing && job.resultUrl ? (
              <div className="relative z-10 flex h-full w-full items-center justify-center overflow-visible">
                <FabricImageEditor
                  key={`${job.id}-${fabricEditMode}`}
                  ref={fabricEditorRef}
                  imageUrl={job.resultUrl}
                  artboardWidth={artboardDisplayWidth}
                  artboardHeight={artboardDisplayHeight}
                  naturalArtboardWidth={naturalArtboardWidth}
                  naturalArtboardHeight={naturalArtboardHeight}
                  mode={(fabricEditMode || 'transform') as FabricEditMode}
                  cropRatio={cropRatio as FabricCropRatio}
                  backgroundStyle={backgroundStyle}
                  customBgColor={customBgColor}
                  hasCustomBg={!!customBgImage}
                  subjectTransform={subjectTransform}
                  rotation={rotation}
                  initialRotation={rotation}
                  cropTarget={cropTarget}
                  cropZoom={cropZoom}
                  onCropTargetChange={onCropTargetChange}
                  onCropZoomChange={onCropZoomChange}
                  onCropRatioChange={(ratio) => onFabricCropRatioChange?.(ratio)}
                  onRotationChange={onRotationChange}
                  onApplyTransform={onApplyTransform}
                  onApply={(blob) => {
                    setSubjectPos({ x: 0, y: 0 });
                    onFabricEditApply?.(blob);
                  }}
                  onCancel={() => onFabricEditCancel?.()}
                />
              </div>
            ) : isCutoutActive ? (
              /* INTERACTIVE CUTOUT BRUSH / PAN CANVAS (PERSISTED ACROSS MOVE, ERASE, RESTORE) */
              (() => {
                const currentTf = subjectTransform || DEFAULT_SUBJECT_TRANSFORM;
                const cutoutCenterX = artboardDisplayWidth / 2 + currentTf.relX * artboardDisplayWidth;
                const cutoutCenterY = artboardDisplayHeight / 2 + currentTf.relY * artboardDisplayHeight;
                const fitFactor = 1.0;
                const baseCutoutFit = cutoutDimensions
                  ? Math.min(
                    (artboardDisplayWidth * fitFactor) / cutoutDimensions.width,
                    (artboardDisplayHeight * fitFactor) / cutoutDimensions.height
                  )
                  : 1;
                const cutoutW = (cutoutDimensions ? cutoutDimensions.width * baseCutoutFit : artboardDisplayWidth * fitFactor) * currentTf.scale;
                const cutoutH = (cutoutDimensions ? cutoutDimensions.height * baseCutoutFit : artboardDisplayHeight * fitFactor) * currentTf.scale;

                return (
                  <div
                    className="absolute inset-0 w-full h-full overflow-hidden rounded-2xl pointer-events-none z-10 flex items-center justify-center"
                    style={{ visibility: isCompareMode ? 'hidden' : 'visible' }}
                  >
                    <canvas
                      ref={(node) => {
                        brushCanvasRef.current = node;
                        if (node && job?.resultUrl && lastPaintedUrlRef.current !== job.resultUrl) {
                          const img = new Image();
                          if (job.resultUrl.startsWith('http') && !job.resultUrl.startsWith('blob:')) {
                            img.crossOrigin = 'anonymous';
                          }
                          img.onload = () => {
                            if (brushCanvasRef.current === node && job?.resultUrl) {
                              drawCutoutImageToCanvas(node, img, job.resultUrl);
                            }
                          };
                          img.src = job.resultUrl;
                        }
                      }}
                      className={`pointer-events-auto rounded-xl shadow-2xl touch-none ${canPanStage
                          ? isPanning ? 'cursor-grabbing' : 'cursor-grab'
                          : 'cursor-crosshair'
                        }`}
                      style={{
                        position: 'absolute',
                        left: `${cutoutCenterX}px`,
                        top: `${cutoutCenterY}px`,
                        width: `${cutoutW}px`,
                        height: `${cutoutH}px`,
                        transform: `translate(-50%, -50%) rotate(${currentTf.rotation}deg) scaleX(${currentTf.flipX ? -1 : 1}) scaleY(${currentTf.flipY ? -1 : 1})`,
                        filter: combinedFilter,
                      }}
                      onPointerDown={startBrush}
                      onPointerEnter={(e) => {
                        const shouldShow = !isSpaceHeld && !isCompareMode && !isPanMode;
                        setBrushCursor({ visible: shouldShow, x: e.clientX, y: e.clientY });
                      }}
                      onPointerMove={moveBrush}
                      onPointerUp={endBrush}
                      onPointerCancel={endBrush}
                      onPointerLeave={() => {
                        if (!isPaintingRef.current && !isPanningRef.current) {
                          setBrushCursor((v) => ({ ...v, visible: false }));
                        }
                      }}
                    />
                  </div>
                );
              })()
            ) : (
              /* CUTOUT DISPLAY (RESTRICTED CLEANLY TO CHESSBOARD ARTBOARD CANVAS) */
              (() => {
                const currentTf = subjectTransform || DEFAULT_SUBJECT_TRANSFORM;
                const cutoutCenterX = artboardDisplayWidth / 2 + currentTf.relX * artboardDisplayWidth;
                const cutoutCenterY = artboardDisplayHeight / 2 + currentTf.relY * artboardDisplayHeight;
                const fitFactor = 1.0;
                const baseCutoutFit = cutoutDimensions
                  ? Math.min(
                    (artboardDisplayWidth * fitFactor) / cutoutDimensions.width,
                    (artboardDisplayHeight * fitFactor) / cutoutDimensions.height
                  )
                  : 1;
                const cutoutW = (cutoutDimensions ? cutoutDimensions.width * baseCutoutFit : artboardDisplayWidth * fitFactor) * currentTf.scale;
                const cutoutH = (cutoutDimensions ? cutoutDimensions.height * baseCutoutFit : artboardDisplayHeight * fitFactor) * currentTf.scale;

                return (
                  <div
                    className="absolute inset-0 w-full h-full overflow-hidden rounded-2xl pointer-events-none z-10 flex items-center justify-center"
                    style={{ visibility: isCompareMode ? 'hidden' : 'visible' }}
                  >
                    <div
                      className="absolute pointer-events-none flex items-center justify-center"
                      style={{
                        left: `${cutoutCenterX}px`,
                        top: `${cutoutCenterY}px`,
                        width: `${cutoutW}px`,
                        height: `${cutoutH}px`,
                        transform: `translate(-50%, -50%) rotate(${currentTf.rotation}deg) scaleX(${currentTf.flipX ? -1 : 1}) scaleY(${currentTf.flipY ? -1 : 1})`,
                      }}
                    >
                      <img
                        src={job.resultUrl || job.sourceUrl}
                        alt={job.name}
                        className="w-full h-full object-contain pointer-events-none select-none"
                        style={{ filter: combinedFilter, clipPath: cropClipPath, imageRendering: 'auto' }}
                        onLoad={() => {
                          if (job?.model === 'diablo') {
                            console.log(`[Diablo Model] 🖼️ Diablo cutout rendered in viewport stage display`);
                          }
                        }}
                      />
                    </div>
                  </div>
                );
              })()
            )}

            {/* BEFORE / AFTER SPLIT COMPARISON SLIDER (OVERLAY) */}
            {isCompareMode && (
              <div className="absolute inset-0 w-full h-full flex items-center justify-center overflow-hidden z-20">
                <img
                  src={job.resultUrl || job.sourceUrl}
                  alt="Result cutout"
                  className="max-h-full max-w-full object-contain transition-all"
                  style={{ filter: combinedFilter }}
                />

                <div
                  className="absolute inset-0 overflow-hidden flex items-center justify-center pointer-events-none"
                  style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
                >
                  <img
                    src={job.sourceUrl}
                    alt="Original photo"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>

                {/* SLIDER LINE & HANDLE (MATCHING UPSCALE COMPARISON SLIDER IN WHITE) */}
                <div
                  className="pointer-events-none absolute inset-y-0 z-20 w-[2px] -translate-x-1/2 bg-white shadow-[0_0_10px_rgba(0,0,0,.5)]"
                  style={{ left: `${split}%` }}
                >
                  <div className="absolute left-1/2 top-1/2 flex h-[48px] w-[48px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[14px] bg-white shadow-[0_8px_30px_rgba(0,0,0,.4)] pointer-events-none">
                    <div className="flex items-center gap-[5px] text-black">
                      <svg width="7" height="12" viewBox="0 0 7 12" fill="none">
                        <path d="M6 1L1 6L6 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <svg width="7" height="12" viewBox="0 0 7 12" fill="none">
                        <path d="M1 1L6 6L1 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                  </div>
                </div>

                {/* CORNER LABELS */}
                <div className="pointer-events-none absolute left-3 top-3 z-30 rounded-md bg-black/60 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                  Original
                </div>
                <div className="pointer-events-none absolute right-3 top-3 z-30 rounded-md bg-black/60 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                  Cutout
                </div>

                <input
                  aria-label="Compare original and cutout"
                  type="range"
                  min="0"
                  max="100"
                  value={split}
                  onChange={(e) => setSplit(Number(e.target.value))}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-30"
                />
              </div>
            )}

            {/* 3. DESIGN OVERLAY LAYERS (TEXT & SHAPES / BADGES / STICKERS) */}
            {!isProcessing && !isCompareMode && !fabricEditMode && (
              <div
                className="absolute inset-0 pointer-events-none z-30 overflow-hidden"
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    onSelectLayer?.(null);
                  }
                }}
              >
                {/* 0. FREEHAND STROKES (drawn in artboard percentage space) */}
                {elementLayers.some((el) => el.kind === 'stroke') && (
                  <svg
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-20 h-full w-full"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                  >
                    {elementLayers
                      .filter((el) => el.kind === 'stroke' && el.stroke)
                      .map((el) => {
                        const brush =
                          BRUSHES.find((entry) => entry.id === el.stroke?.brush) || BRUSHES[0];
                        return (
                          <path
                            key={el.id}
                            d={strokePath(el.stroke?.points || [])}
                            fill="none"
                            stroke={el.color}
                            strokeWidth={Math.max(0.2, el.size * brush.widthScale)}
                            strokeLinecap={brush.cap}
                            strokeLinejoin="round"
                            strokeOpacity={(el.opacity ?? 1) * brush.opacity}
                            strokeDasharray={brush.dashed ? '0.6 0.4' : undefined}
                            vectorEffect="non-scaling-stroke"
                            style={{
                              mixBlendMode: brush.blend === 'multiply' ? 'multiply' : 'normal',
                              filter: brush.glow ? `drop-shadow(0 0 6px ${el.color})` : undefined,
                            }}
                          />
                        );
                      })}
                  </svg>
                )}

                {/* 1. RENDER ELEMENT LAYERS */}
                {elementLayers.map((el) => {
                  const isSelected = selectedLayerId === el.id;
                  const isBeingDragged = draggingLayer?.id === el.id;
                  const posX = isBeingDragged ? draggingLayer.x : el.x;
                  const posY = isBeingDragged ? draggingLayer.y : el.y;
                  const preset = ELEMENT_PRESETS.find((p) => p.key === el.key);
                  const art = elementArtwork(el);
                  if (el.kind === 'stroke') return null;

                  if (el.kind === 'image' && el.imageDataUrl) {
                    const aspect = el.imageAspectRatio && el.imageAspectRatio > 0 ? el.imageAspectRatio : 1;
                    return (
                      <div
                        key={el.id}
                        onPointerDown={(e) => handleLayerPointerDown(e, el.id, 'element', el.x, el.y)}
                        onPointerMove={handleLayerPointerMove}
                        onPointerUp={handleLayerPointerUp}
                        onPointerCancel={handleLayerPointerCancel}
                        onClick={(e) => e.stopPropagation()}
                        onDoubleClick={(e) => { e.stopPropagation(); onSelectLayer?.(el.id, true); }}
                        className={`absolute pointer-events-auto cursor-move select-none rounded-xl p-1 transition-shadow ${isSelected ? 'ring-2 ring-[#0099ff] shadow-2xl z-40' : 'hover:ring-1 hover:ring-white/40 z-30'} ${isBeingDragged ? 'cursor-grabbing opacity-90' : ''}`}
                        style={{
                          left: `${posX}%`, top: `${posY}%`,
                          transform: `translate(-50%, -50%) rotate(${el.rotation || 0}deg)`,
                          opacity: el.opacity ?? 1, touchAction: 'none',
                        }}
                      >
                        <img src={el.imageDataUrl} alt={el.name} draggable={false} className="pointer-events-none block max-w-none object-contain drop-shadow-[0_6px_16px_rgba(0,0,0,.35)]" style={{ width: `${el.size}px`, height: `${el.size / aspect}px` }} />
                        {isSelected && (
                          <button type="button" onClick={(e) => { e.stopPropagation(); onDeleteLayer?.(el.id); }} className="pointer-events-auto absolute -right-3 -top-3 z-50 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white shadow-lg transition-colors hover:bg-rose-700" title="Delete Layer">✕</button>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div
                      key={el.id}
                      onPointerDown={(e) => handleLayerPointerDown(e, el.id, 'element', el.x, el.y)}
                      onPointerMove={handleLayerPointerMove}
                      onPointerUp={handleLayerPointerUp}
                      onPointerCancel={handleLayerPointerCancel}
                      onClick={(e) => {
                        e.stopPropagation();
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onSelectLayer?.(el.id, true);
                      }}
                      className={`absolute pointer-events-auto cursor-move select-none p-1 rounded-xl transition-shadow ${
                        isSelected ? 'ring-2 ring-[#0099ff] shadow-2xl z-40' : 'hover:ring-1 hover:ring-white/40 z-30'
                      } ${isBeingDragged ? 'cursor-grabbing opacity-90' : ''} ${
                        el.animation ? ANIMATION_CLASS[el.animation] : ''
                      }`}
                      style={{
                        left: `${posX}%`,
                        top: `${posY}%`,
                        transform: `translate(-50%, -50%) rotate(${el.rotation || 0}deg)`,
                        opacity: el.opacity ?? 1,
                        touchAction: 'none',
                      }}
                    >
                      {art ? (
                        <div
                          className="pointer-events-none"
                          style={{
                            width: `${el.size}px`,
                            height: `${(el.size * art.height) / art.width}px`,
                            filter: 'drop-shadow(0 6px 16px rgba(0,0,0,0.35))',
                          }}
                          dangerouslySetInnerHTML={{ __html: elementMarkup(el) }}
                        />
                      ) : el.type === 'badge' ? (
                        <div
                          className="px-4 py-2 rounded-full font-black text-sm border-2 shadow-2xl whitespace-nowrap bg-[#09090D] flex items-center justify-center pointer-events-none"
                          style={{
                            borderColor: el.color,
                            color: el.color,
                            fontSize: `${Math.round(el.size * 0.22)}px`,
                            boxShadow: `0 0 20px ${el.color}40`,
                          }}
                        >
                          {el.badgeText || el.name}
                        </div>
                      ) : preset?.path ? (
                        <svg
                          viewBox="0 0 24 24"
                          fill={el.color}
                          className="pointer-events-none"
                          style={{
                            width: `${el.size}px`,
                            height: `${el.size}px`,
                            filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.5))',
                          }}
                        >
                          <path d={preset.path} />
                        </svg>
                      ) : null}

                      {isSelected && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteLayer?.(el.id);
                          }}
                          className="absolute -top-3 -right-3 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center text-[10px] font-bold shadow-lg hover:bg-rose-700 transition z-50 pointer-events-auto cursor-pointer"
                          title="Delete Layer"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  );
                })}

                {/* FREEHAND DESIGN BRUSH CAPTURE LAYER */}
                {designBrush && (
                  <div
                    className="absolute inset-0 z-[60]"
                    style={{ touchAction: 'none', cursor: 'crosshair' }}
                    aria-label="Drawing surface"
                    onPointerDown={(event) => {
                      const rect = event.currentTarget.getBoundingClientRect();
                      const point = {
                        x: ((event.clientX - rect.left) / rect.width) * 100,
                        y: ((event.clientY - rect.top) / rect.height) * 100,
                      };
                      event.currentTarget.setPointerCapture(event.pointerId);
                      if (designBrush.mode === 'erase') {
                        onDesignErase?.(point);
                        return;
                      }
                      event.stopPropagation();
                      setLiveStroke([point]);
                    }}
                    onPointerMove={(event) => {
                      if (event.buttons !== 1) return;
                      const rect = event.currentTarget.getBoundingClientRect();
                      const point = {
                        x: ((event.clientX - rect.left) / rect.width) * 100,
                        y: ((event.clientY - rect.top) / rect.height) * 100,
                      };
                      if (designBrush.mode === 'erase') {
                        onDesignErase?.(point);
                        return;
                      }
                      setLiveStroke((previous) => (previous ? [...previous, point] : [point]));
                    }}
                    onPointerUp={() => {
                      if (liveStroke && liveStroke.length > 1) onDesignStroke?.(liveStroke);
                      setLiveStroke(null);
                    }}
                    onPointerCancel={() => setLiveStroke(null)}
                  >
                    {liveStroke && (
                      <svg
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 h-full w-full"
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                      >
                        <path
                          d={strokePath(liveStroke)}
                          fill="none"
                          stroke={designBrush.color}
                          strokeWidth={Math.max(
                            0.2,
                            designBrush.width *
                              (BRUSHES.find((entry) => entry.id === designBrush.brush)?.widthScale || 1)
                          )}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeOpacity={
                            BRUSHES.find((entry) => entry.id === designBrush.brush)?.opacity ?? 1
                          }
                          vectorEffect="non-scaling-stroke"
                          style={{
                            filter: BRUSHES.find((entry) => entry.id === designBrush.brush)?.glow
                              ? `drop-shadow(0 0 6px ${designBrush.color})`
                              : undefined,
                          }}
                        />
                      </svg>
                    )}
                  </div>
                )}

                {/* 2. RENDER TEXT LAYERS */}
                {textLayers.map((tl) => {
                  const isSelected = selectedLayerId === tl.id;
                  const isBeingDragged = draggingLayer?.id === tl.id;
                  const posX = isBeingDragged ? draggingLayer.x : tl.x;
                  const posY = isBeingDragged ? draggingLayer.y : tl.y;
                  const pillBg = resolveTextBgPillColor(tl.bgPill);

                  return (
                    <div
                      key={tl.id}
                      onPointerDown={(e) => handleLayerPointerDown(e, tl.id, 'text', tl.x, tl.y)}
                      onPointerMove={handleLayerPointerMove}
                      onPointerUp={handleLayerPointerUp}
                      onPointerCancel={handleLayerPointerCancel}
                      onClick={(e) => {
                        e.stopPropagation();
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onSelectLayer?.(tl.id, true);
                      }}
                      className={`absolute pointer-events-auto select-none p-1.5 rounded-xl transition-shadow ${
                        isSelected
                          ? 'ring-2 ring-[#0099ff] shadow-2xl z-40 cursor-move'
                          : 'hover:ring-1 hover:ring-white/40 z-30 cursor-move'
                      } ${isBeingDragged ? 'cursor-grabbing opacity-90' : ''}`}
                      style={{
                        left: `${posX}%`,
                        top: `${posY}%`,
                        transform: 'translate(-50%, -50%)',
                        touchAction: 'none',
                      }}
                    >
                      <div
                        className="px-3 py-1 rounded-xl whitespace-pre-wrap transition-colors leading-tight pointer-events-none"
                        style={{
                          fontFamily: tl.fontFamily,
                          fontSize: `${tl.fontSize}px`,
                          fontWeight: tl.fontWeight,
                          fontStyle: tl.italic ? 'italic' : 'normal',
                          textDecoration: tl.underline ? 'underline' : 'none',
                          letterSpacing: tl.letterSpacing ? `${tl.letterSpacing}px` : undefined,
                          textTransform: tl.uppercase ? 'uppercase' : 'none',
                          lineHeight: tl.lineHeight || 1.25,
                          color: tl.color,
                          textAlign: tl.align,
                          backgroundColor: pillBg,
                          WebkitTextStroke: tl.strokeWidth && tl.strokeColor ? `${tl.strokeWidth}px ${tl.strokeColor}` : undefined,
                          textShadow: [
                            ...depthShadows(tl.depth, tl.depthColor || shadeColor(tl.color, -0.55)),
                            tl.textShadow
                              ? tl.textShadow
                              : tl.glow
                                ? `0 0 20px ${tl.color}`
                                : tl.shadow
                                  ? '0 4px 14px rgba(0,0,0,0.8)'
                                  : '',
                          ]
                            .filter(Boolean)
                            .join(', ') || undefined,
                        }}
                      >
                        {tl.uppercase ? tl.text.toUpperCase() : tl.text}
                      </div>

                      {isSelected && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteLayer?.(tl.id);
                          }}
                          className="absolute -top-3 -right-3 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center text-[10px] font-bold shadow-lg hover:bg-rose-700 transition z-50 pointer-events-auto cursor-pointer"
                          title="Delete Text"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* =========================================================
          BRUSH CURSOR INDICATOR (PORTAL / FIXED)
         ========================================================= */}
      {isCutoutActive && !isCompareMode && brushCursor.visible && !isPanning && !isSpaceHeld && !isPanMode && (
        <span
          className={`fixed pointer-events-none rounded-full border-2 transform -translate-x-1/2 -translate-y-1/2 transition-opacity z-50 ${cutoutTool === 'erase'
              ? 'border-[#ff5577] bg-[#ff5577]/20 shadow-[0_0_12px_rgba(255,85,119,0.5)]'
              : 'border-[#0099ff] bg-[#0099ff]/20 shadow-[0_0_12px_rgba(0,153,255,0.5)]'
            }`}
          style={{
            width: brushSize,
            height: brushSize,
            left: brushCursor.x,
            top: brushCursor.y,
          }}
        />
      )}
    </div>
  );
}

