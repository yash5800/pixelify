import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Scissors, Image as ImageIcon, Sparkles, SlidersHorizontal, PanelsTopLeft, Columns2, Undo2, Redo2, Download as DownloadIcon, ChevronDown, ChevronRight, RotateCcw, RotateCw, Crop as CropIcon, Plus, FlipHorizontal, FlipVertical, Check, X, Upload, Copy, Trash2, Layers, Type, Brush, Shapes, MousePointer2, Eraser, Move, Focus, Zap, ScanFace, Palette, WandSparkles, Volume2, VolumeX } from 'lucide-react';
import AiStudioUpload from './ai/AiStudioUpload';
import BGComparator, { ImageAdjustments, ImageEffects } from './BGComparator';
import StageZoomControls from './StageZoomControls';
import type { FabricEditMode, FabricCropRatio, FabricImageEditorHandle, SubjectTransform } from './bgremove/FabricImageEditor';
import { DEFAULT_SUBJECT_TRANSFORM } from './bgremove/FabricImageEditor';
import { makeId, downloadName, formatBytes } from '../lib/bgUtils';
import { resolveHfAssetUrl } from '@/lib/studioAssetsCdn';
import { measureCanvasSizes } from '../lib/downloadSizes';
import { useFormatSizes } from '../hooks/useFormatSizes';
import DownloadFormatRow from './DownloadFormatMenu';
import { bgRemoverService } from '../services/bgRemoverService';
import { BG_MODELS, DEFAULT_BG_MODEL } from '../lib/constants';
import type { BGJob, BgModelKey } from '../types';
import { isDiabloModelCached, subscribeToModelCacheCleared, isModelAutoDownloadSuppressed, allowModelAutoDownload } from '../utils/modelCache';
import {
  TextLayer,
  ElementLayer,
  ElementPreset,
  FontPreset,
  FONT_FAMILIES,
  COLOR_PALETTE,
  FONT_COMBINATIONS,
  FontCombination,
  renderDesignLayersToCanvas,
  resolveTextBgPillColor,
} from './bgremove/DesignAssets';
import {
  ModernTextInspector,
  ModernElementInspector,
} from './bgremove/ModernDesignControls';
import { useTranslation } from '@/locales';
import { awardPoint } from '@/lib/visitor';
import { isSoundEnabled, setSoundEnabled, primeAudio, playSuccessChime, notifyTaskCompleted } from '@/utils/notifications';
import ElementsLibrary from './bgremove/ElementsLibrary';
import type { IconScoutAsset } from './bgremove/IconScoutLibrary';
import type { DepthTextPreset } from './bgremove/ElementShelves';
import type { SignatureResult } from './bgremove/SignaturePad';
import { preloadElementArtwork } from './bgremove/elementArtwork';
import { BRUSHES, type BrushId, type StrokePoint } from './bgremove/elementSpecs';
import FaceEnhancerWorkspace from './ai/FaceEnhancerWorkspace';
import { TuneSlider, TuneSwitchRow } from './TuneControls';
import ObjectRemoverWorkspace from './ai/ObjectRemoverWorkspace';
import PhotoColorizerWorkspace from './ai/PhotoColorizerWorkspace';
import InlineUpscalerWorkspace from './ai/InlineUpscalerWorkspace';
import { useHeadlineCycle } from './ai/landing/useHeadlineCycle';

interface BGRemoveWorkspaceProps {
  jobs: BGJob[];
  setJobs: React.Dispatch<React.SetStateAction<BGJob[]>>;
  addToast: (type: 'success' | 'error' | 'info', text: string) => void;
  onOpenPicker: () => void;
  onFileAdd?: (files: FileList | File[]) => void;
  /** Live engine reported by the processing worker ('wasm' | 'webgpu') */
  onEngineReport?: (engine: 'wasm' | 'webgpu', webgpuAvailable: boolean) => void;
}

type TabType = 'cutout' | 'background' | 'effects' | 'adjust' | 'design' | 'draw';
type InlineAiTool = 'upscaler' | 'face-enhancer' | 'object-remover' | 'photo-colorizer';
type BgSubTab = 'photo' | 'color';
type DesignSubTab = 'text' | 'elements' | 'layers';
type CropRatio = FabricCropRatio;

export interface BgPreset {
  id: string;
  label: string;
  style?: string;
  fill?: string | null;
  gradient?: {
    angle: number;
    stops: { offset: number; color: string }[];
    css: string;
  };
}

const COLOR_PRESETS: BgPreset[] = [
  { id: 'transparent', label: 'Transparent', style: 'bg-[repeating-conic-gradient(#26282e_0%_25%,#1b1d22_0%_50%)] [background-size:20px_20px]', fill: null },
  // Monochromatic & Grays (Canva row 1)
  { id: 'white', label: 'Pure White', style: '', fill: '#FFFFFF' },
  { id: 'light-gray', label: 'Light Platinum', style: '', fill: '#E5E7EB' },
  { id: 'silver', label: 'Silver Gray', style: '', fill: '#9CA3AF' },
  { id: 'medium-gray', label: 'Neutral Gray', style: '', fill: '#6B7280' },
  { id: 'charcoal', label: 'Charcoal', style: '', fill: '#374151' },
  { id: 'dark', label: 'Deep Black', style: '', fill: '#09090D' },
  // Reds, Corals, Pinks & Purples (Canva row 2)
  { id: 'crimson', label: 'Crimson Red', style: '', fill: '#EF4444' },
  { id: 'coral', label: 'Coral', style: '', fill: '#F87171' },
  { id: 'hot-pink', label: 'Vibrant Pink', style: '', fill: '#F43F5E' },
  { id: 'pink', label: 'Pastel Pink', style: '', fill: '#F9A8D4' },
  { id: 'lavender', label: 'Soft Lavender', style: '', fill: '#E9D5FF' },
  { id: 'lilac', label: 'Lilac Purple', style: '', fill: '#C084FC' },
  { id: 'violet', label: 'Royal Violet', style: '', fill: '#7C3AED' },
  { id: 'indigo', label: 'Deep Indigo', style: '', fill: '#4338CA' },
  // Cyans, Teals & Blues (Canva row 3)
  { id: 'teal', label: 'Ocean Teal', style: '', fill: '#0891B2' },
  { id: 'cyan', label: 'Bright Cyan', style: '', fill: '#06B6D4' },
  { id: 'sky', label: 'Sky Aqua', style: '', fill: '#38BDF8' },
  { id: 'blue', label: 'Electric Blue', style: '', fill: '#3B82F6' },
  { id: 'cobalt', label: 'Royal Cobalt', style: '', fill: '#1D4ED8' },
  { id: 'navy', label: 'Navy Blue', style: '', fill: '#1E3A8A' },
  { id: 'midnight', label: 'Midnight Blue', style: '', fill: '#0F172A' },
  // Greens, Yellows & Oranges (Canva row 4)
  { id: 'mint', label: 'Mint Studio', style: '', fill: '#00FF85' },
  { id: 'emerald', label: 'Emerald Green', style: '', fill: '#10B981' },
  { id: 'lime', label: 'Bright Lime', style: '', fill: '#84CC16' },
  { id: 'yellow', label: 'Lemon Yellow', style: '', fill: '#FACC15' },
  { id: 'amber', label: 'Warm Amber', style: '', fill: '#FBBF24' },
  { id: 'orange', label: 'Sunset Orange', style: '', fill: '#FB923C' },
  { id: 'tangerine', label: 'Vivid Tangerine', style: '', fill: '#EA580C' },
];

const GRADIENT_PRESETS: BgPreset[] = [
  // --- Monochromatic ---
  {
    id: 'grad-charcoal',
    label: 'Dark Charcoal',
    fill: null,
    gradient: {
      angle: 180,
      css: 'linear-gradient(180deg, #374151 0%, #111827 100%)',
      stops: [{ offset: 0, color: '#374151' }, { offset: 1, color: '#111827' }],
    },
  },
  {
    id: 'grad-silver',
    label: 'Silver Metallic',
    fill: null,
    gradient: {
      angle: 180,
      css: 'linear-gradient(180deg, #4b5563 0%, #d1d5db 100%)',
      stops: [{ offset: 0, color: '#4b5563' }, { offset: 1, color: '#d1d5db' }],
    },
  },
  {
    id: 'grad-smoke',
    label: 'White Studio',
    fill: null,
    gradient: {
      angle: 180,
      css: 'linear-gradient(180deg, #ffffff 0%, #cbd5e1 100%)',
      stops: [{ offset: 0, color: '#ffffff' }, { offset: 1, color: '#cbd5e1' }],
    },
  },
  {
    id: 'grad-obsidian',
    label: 'Soft Obsidian',
    fill: null,
    gradient: {
      angle: 135,
      css: 'linear-gradient(135deg, #18181b 0%, #09090b 100%)',
      stops: [{ offset: 0, color: '#18181b' }, { offset: 1, color: '#09090b' }],
    },
  },

  // --- Cool Tones ---
  {
    id: 'grad-midnight',
    label: 'Midnight Galaxy',
    fill: null,
    gradient: {
      angle: 180,
      css: 'linear-gradient(180deg, #1e1b4b 0%, #030712 100%)',
      stops: [{ offset: 0, color: '#1e1b4b' }, { offset: 1, color: '#030712' }],
    },
  },
  {
    id: 'grad-cyan-blue',
    label: 'Ocean Cyan',
    fill: null,
    gradient: {
      angle: 135,
      css: 'linear-gradient(135deg, #06b6d4 0%, #2563eb 100%)',
      stops: [{ offset: 0, color: '#06b6d4' }, { offset: 1, color: '#2563eb' }],
    },
  },
  {
    id: 'grad-violet-blue',
    label: 'Electric Iris',
    fill: null,
    gradient: {
      angle: 135,
      css: 'linear-gradient(135deg, #8b5cf6 0%, #3b82f6 100%)',
      stops: [{ offset: 0, color: '#8b5cf6' }, { offset: 1, color: '#3b82f6' }],
    },
  },
  {
    id: 'grad-aurora',
    label: 'Northern Lights',
    fill: null,
    gradient: {
      angle: 135,
      css: 'linear-gradient(135deg, #059669 0%, #0284c7 100%)',
      stops: [{ offset: 0, color: '#059669' }, { offset: 1, color: '#0284c7' }],
    },
  },
  {
    id: 'grad-frost',
    label: 'Frost Breeze',
    fill: null,
    gradient: {
      angle: 135,
      css: 'linear-gradient(135deg, #e0f2fe 0%, #7dd3fc 100%)',
      stops: [{ offset: 0, color: '#e0f2fe' }, { offset: 1, color: '#7dd3fc' }],
    },
  },

  // --- Warm Tones ---
  {
    id: 'grad-golden-bronze',
    label: 'Golden Bronze',
    fill: null,
    gradient: {
      angle: 180,
      css: 'linear-gradient(180deg, #451a03 0%, #ca8a04 100%)',
      stops: [{ offset: 0, color: '#451a03' }, { offset: 1, color: '#ca8a04' }],
    },
  },
  {
    id: 'grad-sunset',
    label: 'Sunset Horizon',
    fill: null,
    gradient: {
      angle: 180,
      css: 'linear-gradient(180deg, #831843 0%, #ea580c 50%, #facc15 100%)',
      stops: [{ offset: 0, color: '#831843' }, { offset: 0.5, color: '#ea580c' }, { offset: 1, color: '#facc15' }],
    },
  },
  {
    id: 'grad-lime-citrus',
    label: 'Fresh Lime',
    fill: null,
    gradient: {
      angle: 180,
      css: 'linear-gradient(180deg, #65a30d 0%, #bef264 100%)',
      stops: [{ offset: 0, color: '#65a30d' }, { offset: 1, color: '#bef264' }],
    },
  },
  {
    id: 'grad-peach-sunrise',
    label: 'Peach Sunrise',
    fill: null,
    gradient: {
      angle: 135,
      css: 'linear-gradient(135deg, #fb7185 0%, #fb923c 100%)',
      stops: [{ offset: 0, color: '#fb7185' }, { offset: 1, color: '#fb923c' }],
    },
  },
  {
    id: 'grad-cherry-amber',
    label: 'Cherry Amber',
    fill: null,
    gradient: {
      angle: 135,
      css: 'linear-gradient(135deg, #dc2626 0%, #f59e0b 100%)',
      stops: [{ offset: 0, color: '#dc2626' }, { offset: 1, color: '#f59e0b' }],
    },
  },
  {
    id: 'grad-rose-velvet',
    label: 'Rose Velvet',
    fill: null,
    gradient: {
      angle: 135,
      css: 'linear-gradient(135deg, #9d174d 0%, #f472b6 100%)',
      stops: [{ offset: 0, color: '#9d174d' }, { offset: 1, color: '#f472b6' }],
    },
  },
  {
    id: 'grad-pastel-dream',
    label: 'Pastel Dream',
    fill: null,
    gradient: {
      angle: 135,
      css: 'linear-gradient(135deg, #fbcfe8 0%, #ddd6fe 100%)',
      stops: [{ offset: 0, color: '#fbcfe8' }, { offset: 1, color: '#ddd6fe' }],
    },
  },
];

function drawCanvasGradient(
  ctx: CanvasRenderingContext2D,
  angleDeg: number,
  stops: { offset: number; color: string }[],
  width: number,
  height: number
) {
  let x0 = 0;
  let y0 = 0;
  let x1 = 0;
  let y1 = height;

  if (angleDeg === 180) {
    x0 = 0;
    y0 = 0;
    x1 = 0;
    y1 = height;
  } else if (angleDeg === 135) {
    x0 = 0;
    y0 = 0;
    x1 = width;
    y1 = height;
  } else if (angleDeg === 90) {
    x0 = 0;
    y0 = 0;
    x1 = width;
    y1 = 0;
  } else if (angleDeg === 0) {
    x0 = 0;
    y0 = height;
    x1 = 0;
    y1 = 0;
  } else {
    const angleRad = ((angleDeg - 90) * Math.PI) / 180;
    const cx = width / 2;
    const cy = height / 2;
    const diag = Math.sqrt(width * width + height * height) / 2;
    x0 = cx - Math.cos(angleRad) * diag;
    y0 = cy - Math.sin(angleRad) * diag;
    x1 = cx + Math.cos(angleRad) * diag;
    y1 = cy + Math.sin(angleRad) * diag;
  }

  const grad = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const s of stops) {
    grad.addColorStop(s.offset, s.color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

interface EditorSnapshot {
  selectedBg: BgPreset;
  customBgColor?: string;
  customBgImage?: string;
  subjectBgBlur: number;
  bgBlur: number;
  bgDarken: number;
  adjustments: ImageAdjustments;
  effects: ImageEffects;
  rotation: number;
  cropRatio: CropRatio;
  customCanvasSize?: { width: number; height: number } | null;
  textLayers: TextLayer[];
  elementLayers: ElementLayer[];
  selectedLayerId: string | null;
  selectedJobId: string | null;
  resultBlob: Blob | null;
  subjectTransform?: SubjectTransform;
}

type SavedEditorState = Omit<EditorSnapshot, 'selectedJobId' | 'resultBlob'> & { editorType?: 'cutout' };

const PHOTO_PRESETS = Array.from({ length: 20 }, (_, i) => ({
  id: `stock-${i + 1}`,
  label: `Stock ${i + 1}`,
  url: resolveHfAssetUrl(`bgremove/stock/${i + 1}.webp`),
}));

/** "background." dissolves solid → checkerboard → transparent; subject line never moves. */
function BackgroundHeadline() {
  const cycle = useHeadlineCycle(2800 + 4200);
  return (
    <span key={cycle}>
      Keep the subject.
      <br />
      Lose the <span className="pxup-bg-word">background.</span>
    </span>
  );
}

export default function BGRemoveWorkspace({
  jobs,
  setJobs,
  addToast,
  onOpenPicker,
  onFileAdd,
  onEngineReport,
}: BGRemoveWorkspaceProps) {
  const { t } = useTranslation();
  const [selectedId, setSelectedId] = useState<string | null>(jobs[0]?.id || null);
  const [activeTab, setActiveTab] = useState<TabType>('cutout');
  const [bgSubTab, setBgSubTab] = useState<BgSubTab>('photo');
  const [designSubTab, setDesignSubTab] = useState<DesignSubTab>('text');
  const [fontComboCategory, setFontComboCategory] = useState<string>('all');
  const fontComboStripRef = useRef<HTMLDivElement | null>(null);
  const [fontComboScroll, setFontComboScroll] = useState<{ left: boolean; right: boolean }>({ left: false, right: true });

  const [isCompareMode, setIsCompareMode] = useState(false);
  const [viewportZoom, setViewportZoom] = useState(1);
  const [panEnabled, setPanEnabled] = useState(false);
  const [downloadFormat, setDownloadFormat] = useState<'png' | 'webp' | 'jpeg'>('png');
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [mobileDownloadOpen, setMobileDownloadOpen] = useState(false);
  const mobileDownloadMenuRef = useRef<HTMLDivElement | null>(null);

  // Desktop cold-loads with the settings shelf open (HEAD behaviour);
  // below 1024px the sheet starts closed (old mobile behaviour).
  useEffect(() => {
    if (window.innerWidth >= 1024) setMobileSheetOpen(true);
  }, []);

  // Cutout & edit options
  const [bgModelKey, setBgModelKey] = useState<BgModelKey>(DEFAULT_BG_MODEL);
  const [isDiabloCached, setIsDiabloCached] = useState<boolean>(false);
  const [showDiabloConfirm, setShowDiabloConfirm] = useState<boolean>(false);
  const [cutoutTool, setCutoutTool] = useState<'erase' | 'restore'>('erase');
  const [brushSize, setBrushSize] = useState(40);
  const [canUndoEditor, setCanUndoEditor] = useState(false);
  const [canRedoEditor, setCanRedoEditor] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [cropRatio, setCropRatio] = useState<CropRatio>('free');
  const [customCanvasSize, setCustomCanvasSize] = useState<{ width: number; height: number } | null>(null);
  const [fabricEditMode, setFabricEditMode] = useState<FabricEditMode | null>(null);
  // True only after the user actually changes something in the current
  // crop/transform session — gates Cancel/Done/Apply visibility + toasts.
  const [fabricDirty, setFabricDirty] = useState(false);
  const [fabricCropRatioDraft, setFabricCropRatioDraft] = useState<CropRatio>('free');
  const [cropRotationDraft, setCropRotationDraft] = useState(0);
  const [cropTarget, setCropTarget] = useState<'frame' | 'image'>('frame');
  const [cropZoom, setCropZoom] = useState(100);
  const [subjectTransform, setSubjectTransform] = useState<SubjectTransform>(DEFAULT_SUBJECT_TRANSFORM);
  const fabricEditorRef = useRef<FabricImageEditorHandle | null>(null);
  const savedTransformBeforeEditRef = useRef<SubjectTransform>(DEFAULT_SUBJECT_TRANSFORM);
  const editorHistoryRef = useRef<{ past: EditorSnapshot[]; future: EditorSnapshot[] }>({ past: [], future: [] });
  const artboardDisplaySizeRef = useRef<{ width: number; height: number }>({ width: 800, height: 600 });

  useEffect(() => {
    setSubjectTransform(DEFAULT_SUBJECT_TRANSFORM);
    setViewportZoom(1);
    setPanEnabled(false);
  }, [selectedId]);

  // Detect whether Diablo model weights are cached offline
  useEffect(() => {
    let mounted = true;
    const checkCache = async () => {
      const cached = await isDiabloModelCached();
      if (mounted) setIsDiabloCached(cached);
    };
    void checkCache();
    const unsubscribe = subscribeToModelCacheCleared(() => {
      if (mounted) setIsDiabloCached(false);
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [bgModelKey, selectedId]);

  // Background options
  const [selectedBg, setSelectedBg] = useState<BgPreset>(COLOR_PRESETS[0]);
  const [customBgColor, setCustomBgColor] = useState<string | undefined>(undefined);
  const [customBgImage, setCustomBgImage] = useState<string | undefined>(undefined);
  const [subjectBgBlur, setSubjectBgBlur] = useState(0);
  const [bgBlur, setBgBlur] = useState(0);
  const [bgDarken, setBgDarken] = useState(0);
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);

  // Image adjustments & effects
  const [adjustments, setAdjustments] = useState<ImageAdjustments>({
    brightness: 100,
    contrast: 100,
    saturation: 100,
    blur: 0,
  });

  const [effects, setEffects] = useState<ImageEffects>({
    shadow: false,
    shadowBlur: 16,
    shadowOffsetY: 14,
    shadowOpacity: 50,
    shadowColor: '#000000',
    stroke: false,
    strokeColor: '#00FF85',
    strokeWidth: 4,
    glow: false,
    glowColor: '#00FF85',
  });

  // Panel header sound preference (shared app-wide, same as Upscaler).
  // Start from the muted icon to match server markup, then sync the
  // stored preference after mount (same pattern as AiWorkspaceFrame).
  const [soundOn, setSoundOn] = useState(false);
  useEffect(() => {
    setSoundOn(isSoundEnabled());
  }, []);

  // Design layers (Text and Vector Elements)
  const [textLayers, setTextLayers] = useState<TextLayer[]>([]);
  const [elementLayers, setElementLayers] = useState<ElementLayer[]>([]);
  // Freehand design brush (pen, marker, highlighter, pencil, calligraphy, neon, spray)
  const [activeBrush, setActiveBrush] = useState<BrushId>('pen');
  const [brushColor, setBrushColor] = useState('#ffffff');
  const [brushWidth, setBrushWidth] = useState(10);
  const [brushMode, setBrushMode] = useState<'paint' | 'erase'>('paint');
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [uploadedFonts, setUploadedFonts] = useState<FontPreset[]>([]);
  const [inlineAiTool, setInlineAiTool] = useState<InlineAiTool | null>(null);
  const [inlineAiSourceFile, setInlineAiSourceFile] = useState<File | null>(null);
  const pendingProjectRestoreRef = useRef<{ jobId: string; snapshot: EditorSnapshot } | null>(null);
  const fontFileInputRef = useRef<HTMLInputElement>(null);

  const strokeColorInputRef = useRef<HTMLInputElement>(null);

  const handleOpenStrokeColorPicker = (e?: React.MouseEvent) => {
    if (strokeColorInputRef.current) {
      if (typeof strokeColorInputRef.current.showPicker === 'function') {
        try {
          strokeColorInputRef.current.showPicker();
          e?.preventDefault();
          return;
        } catch {
          // Native click fallback
        }
      }
      strokeColorInputRef.current.click();
    }
  };

  // Subscribe to the app-wide worker; App starts its preload on the first visit.
  useEffect(() => {
    const unsubscribe = bgRemoverService.subscribeEngine((engine, webgpuAvailable) => {
      onEngineReport?.(engine, webgpuAvailable);
    });
    // A mount (or re-render) after the user cleared models must not start the
    // ~192 MB download by itself; the first process request will load it.
    if (!isModelAutoDownloadSuppressed()) {
      void bgRemoverService.init();
    }
    return unsubscribe;
  }, [onEngineReport]);

  const selected = jobs.find((job) => job.id === selectedId) ?? jobs[0];

  // Exact per-format sizes for the Download menus (desktop + mobile),
  // measured by rendering the same composite canvas download() encodes
  // (WebP/JPEG q0.93). Measured lazily on open; the fingerprint covers
  // every input that changes the export so stale sizes re-measure.
  const downloadSizeKey = selected?.resultUrl
    ? JSON.stringify([
        selected.id,
        selected.resultUrl,
        selectedBg,
        customBgColor,
        customBgImage ? `${customBgImage.length}:${customBgImage.slice(0, 64)}` : null,
        subjectBgBlur,
        bgBlur,
        bgDarken,
        adjustments,
        effects,
        cropRatio,
        customCanvasSize,
        textLayers,
        elementLayers,
        subjectTransform,
      ])
    : null;
  const { sizes: formatSizes, measuring: formatSizesMeasuring } = useFormatSizes(
    downloadMenuOpen || mobileDownloadOpen,
    downloadSizeKey,
    async () => {
      if (!selected) return {};
      const canvas = await renderExportCanvas(selected);
      return measureCanvasSizes(canvas, { webp: 0.93, jpeg: 0.93 });
    }
  );

  useEffect(() => {
    if (!downloadMenuOpen && !mobileDownloadOpen) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!downloadMenuRef.current?.contains(event.target as Node)) setDownloadMenuOpen(false);
      if (!mobileDownloadMenuRef.current?.contains(event.target as Node)) setMobileDownloadOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDownloadMenuOpen(false);
        setMobileDownloadOpen(false);
        setMobileSheetOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [downloadMenuOpen, mobileDownloadOpen]);

  // Reset stage settings when switching images
  useEffect(() => {
    if (!selectedId && !pendingProjectRestoreRef.current) return;
    setShowDiabloConfirm(false);
    if (selected?.model) {
      setBgModelKey(selected.model);
    }
    const pending = pendingProjectRestoreRef.current;
    const snapshot = pending?.jobId === selectedId ? pending.snapshot : null;
    let savedRatio: string | null = null;
    if (typeof window !== 'undefined') {
      try { savedRatio = window.sessionStorage.getItem('pixelify_pending_canvas_ratio'); } catch { /* Storage can be disabled in private browsing. */ }
    }
    const ratioQuery = typeof window !== 'undefined'
      ? new URL(window.location.href).searchParams.get('ratio') || savedRatio
      : null;
    const requestedRatio: CropRatio | null = ratioQuery === '1:1' || ratioQuery === '4:5' || ratioQuery === '16:9' || ratioQuery === '9:16'
      ? ratioQuery
      : null;
    const requestedSize = typeof window !== 'undefined' ? (() => {
      const url = new URL(window.location.href);
      let width = Number(url.searchParams.get('width'));
      let height = Number(url.searchParams.get('height'));
      if (!width || !height) {
        try {
          const pending = JSON.parse(window.sessionStorage.getItem('pixelify_pending_canvas_size') || 'null') as { width?: number; height?: number } | null;
          width = Number(pending?.width);
          height = Number(pending?.height);
        } catch { /* Invalid local handoff is ignored. */ }
      }
      return Number.isInteger(width) && Number.isInteger(height) && width >= 64 && height >= 64 && width <= 8192 && height <= 8192 && width * height <= 24_000_000
        ? { width, height }
        : null;
    })() : null;
    const ratio = requestedSize ? `${requestedSize.width}:${requestedSize.height}` as CropRatio : requestedRatio;
    let templateId: string | null = typeof window !== 'undefined'
      ? new URL(window.location.href).searchParams.get('template')
      : null;
    if (!templateId && typeof window !== 'undefined') {
      try { templateId = window.sessionStorage.getItem('pixelify_pending_canvas_template'); } catch { /* Storage can be disabled. */ }
    }
    const templateStyle = templateId === 'product-spotlight'
      ? { label: 'NEW ARRIVAL', headline: 'Made to stand out', background: '#e8f0e8', ink: '#14261d' }
      : templateId === 'event-flyer'
        ? { label: 'SAVE THE DATE', headline: 'A night to remember', background: '#f2e9dc', ink: '#3c211e' }
        : templateId === 'creator-cover'
          ? { label: 'THE CREATOR EDITION', headline: 'Make it memorable', background: '#e9e8f4', ink: '#221d45' }
          : null;
    if (snapshot) {
      pendingProjectRestoreRef.current = null;
      setSelectedBg(snapshot.selectedBg);
      setCustomBgColor(snapshot.customBgColor);
      setCustomBgImage(snapshot.customBgImage);
      setSubjectBgBlur(snapshot.subjectBgBlur);
      setBgBlur(snapshot.bgBlur);
      setBgDarken(snapshot.bgDarken);
      setRotation(snapshot.rotation);
      setCropRatio(snapshot.cropRatio);
      setCustomCanvasSize(snapshot.customCanvasSize || null);
      setFabricCropRatioDraft(snapshot.cropRatio);
      setAdjustments(snapshot.adjustments);
      setEffects(snapshot.effects);
      setTextLayers(snapshot.textLayers);
      setElementLayers(snapshot.elementLayers);
      setSelectedLayerId(snapshot.selectedLayerId);
      if (snapshot.subjectTransform) setSubjectTransform(snapshot.subjectTransform);
      setCutoutTool('erase');
    } else {
      setSelectedBg(COLOR_PRESETS[0]);
      setCustomBgColor(undefined);
      setCustomBgImage(undefined);
      setSubjectBgBlur(0);
      setBgBlur(0);
      setBgDarken(0);
      setRotation(0);
      setCropRatio(ratio || 'free');
      setFabricCropRatioDraft(ratio || 'free');
      setCustomCanvasSize(requestedSize);
      setCutoutTool('erase');
      setAdjustments({ brightness: 100, contrast: 100, saturation: 100, blur: 0 });
      setEffects({
        shadow: false,
        shadowBlur: 16,
        shadowOffsetY: 14,
        shadowOpacity: 50,
        shadowColor: '#000000',
        stroke: false,
        strokeColor: '#00FF85',
        strokeWidth: 4,
        glow: false,
        glowColor: '#00FF85',
      });
      setTextLayers(templateStyle ? [
        {
          id: `text-${makeId()}`,
          text: templateStyle.label,
          x: 50,
          y: 16,
          fontSize: 20,
          fontFamily: 'Inter',
          fontWeight: '800',
          letterSpacing: 2,
          color: templateStyle.ink,
          align: 'center',
          bgPill: 'none',
        },
        {
          id: `text-${makeId()}`,
          text: templateStyle.headline,
          x: 50,
          y: 82,
          fontSize: 46,
          fontFamily: 'Plus Jakarta Sans',
          fontWeight: '800',
          lineHeight: 1,
          color: templateStyle.ink,
          align: 'center',
          bgPill: 'none',
        },
      ] : []);
      setCustomBgColor(templateStyle?.background);
      setElementLayers([]);
      setSelectedLayerId(null);
    }
    if ((requestedRatio || requestedSize || templateStyle) && typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('ratio');
      url.searchParams.delete('width');
      url.searchParams.delete('height');
      url.searchParams.delete('template');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      try {
        window.sessionStorage.removeItem('pixelify_pending_canvas_ratio');
        window.sessionStorage.removeItem('pixelify_pending_canvas_size');
        window.sessionStorage.removeItem('pixelify_pending_canvas_template');
      } catch { /* URL parameters were still consumed. */ }
    }
    editorHistoryRef.current = { past: [], future: [] };
    setCanUndoEditor(false);
    setCanRedoEditor(false);
  }, [selectedId]);

  const updateJob = (id: string, changes: Partial<BGJob>) => {
    setJobs((items) => items.map((item) => {
      if (item.id !== id) return item;
      if (Object.prototype.hasOwnProperty.call(changes, 'resultUrl') && item.resultUrl && item.resultUrl !== changes.resultUrl && item.resultUrl.startsWith('blob:')) {
        URL.revokeObjectURL(item.resultUrl);
      }
      return { ...item, ...changes };
    }));
  };

  async function processJob(job: BGJob, modelKey: BgModelKey = bgModelKey) {
    // Processing is the explicit request that may resume downloads after a
    // cache clear (uploads auto-process through this same path).
    allowModelAutoDownload();
    // Prime audio while still inside the Run click's user activation. A
    // context first created at completion time (often in a background
    // tab) stays suspended, and the success chime would never sound.
    primeAudio();
    const operationId = window.crypto.randomUUID();
    const isDiablo = modelKey === 'diablo';
    if (isDiablo) {
      console.log(`[Diablo Model] 🎯 Taking Diablo model for job "${job.name}" (ID: ${job.id})`);
    }

    // If this job has an existing resultUrl (e.g. from a previous model run), revoke it immediately from RAM
    if (job.resultUrl && job.resultUrl.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(job.resultUrl);
        console.log(`[Pixelify BG] Revoked previous cutout Object URL from RAM.`);
      } catch { /* best effort */ }
    }

    // If switching models, terminate old worker to purge its RAM footprint completely
    if (job.model && job.model !== modelKey) {
      bgRemoverService.switchModel(modelKey);
    }

    const serviceState = bgRemoverService.getState();
    // "Ready" is per model. The pre-warmed Chopper pipeline being ready says
    // nothing about Diablo, which may still have ~200 MB of weights to fetch,
    // so a model switch must count as not-ready even while the service is warm.
    const isModelReady = serviceState.isReady && serviceState.readyModel === modelKey;

    // Progress is split into two strictly exclusive phases so the pill can never
    // show processing while the model is still downloading:
    //   1. loading    — weights transfer / session compile (download % only)
    //   2. processing — inference is actually running (processing % only)
    // The processing ticker is armed only by the worker's 'running-inference'
    // stage, which it emits after the weights are on disk and the session is
    // live. Nothing else may fabricate processing progress.
    let currentProgress = 0;
    let currentMessage = isModelReady
      ? (t.modelLoading?.analyzingContours || 'Analyzing image contours & lighting...')
      : (t.modelLoading?.loadingVisionWeights || 'Loading vision model weights...');
    let lastReportedProgress = currentProgress;
    let lastReportedMessage = currentMessage;

    let downloadingModel = !isModelReady;
    let inferenceStarted = false;
    let weightsStarted = false;

    updateJob(job.id, {
      status: 'loading',
      progress: 0,
      message: currentMessage,
      model: modelKey,
      resultUrl: null,
      resultBlob: null,
    });

    // Cached-but-not-resident models rebuild their session without emitting any
    // download progress ticks, so give that wait a tiny loading creep (0 → 15%)
    // instead of freezing at 0% until inference begins. This is still the
    // loading phase: it must never switch the pill to 'processing'.
    let prepTicker: ReturnType<typeof setInterval> | null = null;
    const stopPrepTicker = () => {
      if (prepTicker !== null) {
        clearInterval(prepTicker);
        prepTicker = null;
      }
    };
    if (!isModelReady) {
      prepTicker = setInterval(() => {
        // Stop as soon as real weight bytes start flowing or we've reached the cap.
        if (inferenceStarted || !downloadingModel || weightsStarted || currentProgress >= 15) {
          stopPrepTicker();
          return;
        }
        currentProgress = Math.min(15, currentProgress + 0.3);
        lastReportedProgress = Math.round(currentProgress);
        updateJob(job.id, {
          status: 'loading',
          progress: lastReportedProgress,
          message: currentMessage,
        });
      }, 500);
    }

    let tickerInterval: ReturnType<typeof setInterval> | null = null;
    const stopTicker = () => {
      if (tickerInterval !== null) {
        clearInterval(tickerInterval);
        tickerInterval = null;
      }
    };

    const startProcessing = () => {
      // Inference is live. Only NOW is processing progress allowed on screen.
      if (inferenceStarted) return;
      inferenceStarted = true;
      downloadingModel = false;
      stopPrepTicker();
      stopTicker();

      currentProgress = 0;
      currentMessage = isDiablo
        ? (t.modelLoading?.diabloEdgeMatting || 'Diablo neural edge matting in progress...')
        : (t.modelLoading?.segmentingSubject || 'Neural network segmenting subject...');
      lastReportedProgress = 0;
      lastReportedMessage = currentMessage;
      updateJob(job.id, {
        status: 'processing',
        progress: 0,
        message: currentMessage,
      });

      tickerInterval = setInterval(() => {
        if (!inferenceStarted) return;
        let increment: number;
        if (currentProgress < 40) {
          increment = isDiablo ? 1.2 : 2.2;
        } else if (currentProgress < 65) {
          increment = isDiablo ? 0.65 : 1.4;
        } else if (currentProgress < 82) {
          increment = isDiablo ? 0.4 : 0.9;
        } else if (currentProgress < 92) {
          increment = isDiablo ? 0.22 : 0.5;
        } else {
          // Keep inching towards 99% so a long inference never freezes the pill.
          // Only the worker's real completion may claim 100%; the old 88% cap
          // left the pill stuck there when the result landed.
          increment = Math.max(0.05, (99 - currentProgress) * (isDiablo ? 0.03 : 0.06));
        }

        currentProgress = Math.min(99, currentProgress + increment);

        let stageMsg: string;
        if (currentProgress < 30) {
          stageMsg = t.modelLoading?.analyzingContours || 'Analyzing image contours & lighting...';
        } else if (currentProgress < 55) {
          stageMsg = isDiablo
            ? (t.modelLoading?.diabloEdgeMatting || 'Diablo neural edge matting in progress...')
            : (t.modelLoading?.segmentingSubject || 'Neural network segmenting subject...');
        } else if (currentProgress < 75) {
          stageMsg = isDiablo
            ? (t.modelLoading?.extractingHairFur || 'Extracting fine hair, fur & edge transparency...')
            : (t.modelLoading?.extractingCutout || 'Extracting clean subject cutout...');
        } else if (currentProgress < 90) {
          stageMsg = t.modelLoading?.refiningAlpha || 'Refining sub-pixel alpha mask...';
        } else {
          stageMsg = t.modelLoading?.finalizingAlpha || 'Finalizing alpha matte transparency...';
        }
        currentMessage = stageMsg;

        const rounded = Math.round(currentProgress);
        if (rounded !== lastReportedProgress || stageMsg !== lastReportedMessage) {
          lastReportedProgress = rounded;
          lastReportedMessage = stageMsg;
          updateJob(job.id, {
            status: 'processing',
            progress: rounded,
            message: stageMsg,
          });
        }
      }, 300);
    };

    try {
      const { blob, elapsedMs } = await bgRemoverService.removeBackground(
        job.id,
        job.sourceUrl,
        (pct, isWeights) => {
          if (isDiablo && isWeights) {
            console.log(`[Diablo Model] 📥 Weights loading progress: ${pct}%`);
          }
          // Tokenizer/config files also emit progress ticks; only the weights
          // transfer should drive the download status pill.
          if (!isWeights) return;
          // A late/duplicate weight tick (transformers.js reports the same .onnx
          // after the custom fetch does) must never yank the pill back from
          // processing to "Downloading".
          if (inferenceStarted) return;

          weightsStarted = true;
          downloadingModel = true;
          stopTicker();
          stopPrepTicker();

          if (pct >= 100) {
            // All bytes received — now the worker compiles the ONNX session.
            // Keep the loading phase, but hold the download at 100% so the user
            // sees the transfer finish before processing begins.
            downloadingModel = false;
            currentProgress = 100;
            currentMessage = isDiablo
              ? 'Diablo weights loaded. Initializing neural session...'
              : 'Model weights loaded. Initializing neural session...';
            lastReportedProgress = 100;
            lastReportedMessage = currentMessage;
            updateJob(job.id, {
              status: 'loading',
              progress: 100,
              message: currentMessage,
            });
            return;
          }

          // Pass the RAW download percentage through — no artificial mapping.
          // The status card renders it as its stat, so the line stays label-only.
          const rawPct = Math.max(0, Math.min(99, Math.round(pct)));
          currentProgress = rawPct;
          // The percent lives in the status card stat, so the line stays clean.
          currentMessage = isDiablo
            ? 'Downloading Diablo model...'
            : 'Downloading AI vision model...';
          lastReportedProgress = rawPct;
          lastReportedMessage = currentMessage;
          updateJob(job.id, {
            status: 'loading',
            progress: rawPct,
            message: currentMessage,
          });
        },
        (stage, msg) => {
          if (isDiablo) {
            console.log(`[Diablo Model] 🔄 Stage: "${stage}" - "${msg || ''}"`);
          }
          // While weights transfer, the download owns the pill. Only the
          // inference/encoding stages may break out of the loading phase.
          if (downloadingModel && !inferenceStarted
            && stage !== 'running-inference' && stage !== 'encoding-output') {
            return;
          }
          stopPrepTicker();
          if (stage === 'reading-image') {
            currentMessage = 'Analyzing image contours & lighting...';
            lastReportedMessage = currentMessage;
            updateJob(job.id, {
              status: 'loading',
              message: currentMessage,
            });
          } else if (stage === 'loading-diablo' || stage === 'loading-model') {
            currentMessage = isDiablo
              ? 'Summoning Diablo inference weights...'
              : (t.modelLoading?.loadingVisionWeights || 'Loading vision model weights...');
            lastReportedMessage = currentMessage;
            updateJob(job.id, {
              status: 'loading',
              message: currentMessage,
            });
          } else if (stage === 'running-inference') {
            startProcessing();
          } else if (stage === 'encoding-output') {
            stopTicker();
            inferenceStarted = true;
            currentProgress = Math.max(currentProgress, 99);
            currentMessage = 'Compositing full-resolution cutout...';
            lastReportedProgress = Math.round(currentProgress);
            lastReportedMessage = currentMessage;
            updateJob(job.id, {
              status: 'processing',
              progress: lastReportedProgress,
              message: currentMessage,
            });
          }
        }, modelKey
      );

      stopPrepTicker();
      stopTicker();

      if (isDiablo) {
        setIsDiabloCached(true);
      }

      // The worker has produced the final blob, so 100% is real. Hold it long
      // enough to be read instead of flashing straight to the result.
      updateJob(job.id, {
        status: 'processing',
        progress: 100,
        message: 'Cutout complete!',
      });
      await new Promise((r) => setTimeout(r, 350));

      const url = URL.createObjectURL(blob);

      if (isDiablo) {
        setIsDiabloCached(true);
        console.log(`[Diablo Model] 📦 Cutout output received for "${job.name}": blob size ${(blob.size / 1024).toFixed(1)} KB, elapsed: ${elapsedMs}ms`);
        console.log(`[Diablo Model] 🔗 Created Object URL:`, url);
      }

      updateJob(job.id, {
        status: 'done',
        progress: 100,
        message: 'Complete',
        resultUrl: url,
        resultBlob: blob,
        elapsedMs,
        model: modelKey,
      });
      void awardPoint('background_removal', operationId);

      addToast('success', `Background removed: ${job.name} (${BG_MODELS[modelKey].label}).`);

      // Completion chime + hidden-tab favicon/title count.
      notifyTaskCompleted();
    } catch (err: any) {
      stopPrepTicker();
      stopTicker();
      console.error('processJob failed:', err);
      const rawMessage = String(err?.message || '').trim();
      // Surface the underlying reason: the generic sentence alone leaves the
      // user guessing whether the model download, the engine or the image failed.
      const reason = rawMessage ? ` (${rawMessage.slice(0, 200)})` : '';
      const modelLabel = BG_MODELS[modelKey]?.label ?? 'the AI model';
      const userMessage = /webgpu|onnxruntime|ortRun|buffer|adapter|device lost/i.test(rawMessage)
        ? 'Background removal failed. Please try again.'
        : `Background removal failed for ${modelLabel}${reason}. Try another image or retry.`;
      updateJob(job.id, {
        status: 'error',
        message: userMessage,
      });
      addToast('error', userMessage);
    }
  }

  const handleModelSwitch = (targetModel: BgModelKey) => {
    if (!selected || selected.status === 'loading' || selected.status === 'processing') return;

    const previousModel: BgModelKey = selected.model || bgModelKey;
    const previousResultUrl = selected.resultUrl;

    console.log(`[Pixelify BG] Switching model from ${previousModel} to ${targetModel}. Freeing previous model and image cache from RAM...`);

    // 1. Immediately revoke previous output image URL from browser RAM
    if (previousResultUrl && previousResultUrl.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(previousResultUrl);
        console.log(`[Pixelify BG] Revoked previous output image Object URL from RAM.`);
      } catch (err) {
        console.warn('Failed to revoke previous cutout Object URL:', err);
      }
    }

    // 2. Terminate active worker to purge its entire RAM footprint (WASM heap + WebGPU buffers)
    bgRemoverService.switchModel(targetModel);

    // 3. Clear previous cutout result from job state to free RAM and reset editor canvas
    updateJob(selected.id, {
      resultUrl: null,
      resultBlob: null,
      status: 'loading',
      progress: 0,
      message: `Switching to ${BG_MODELS[targetModel].label}...`,
      model: targetModel,
    });

    setBgModelKey(targetModel);

    // 4. Trigger processJob with clean state
    const cleanJob: BGJob = {
      ...selected,
      resultUrl: null,
      resultBlob: null,
      model: targetModel,
    };
    processJob(cleanJob, targetModel);
  };

  const autoProcessingIdsRef = useRef<Set<string>>(new Set());

  // Automatic background removal on upload: automatically runs whichever model is active
  useEffect(() => {
    if (!selectedId || !jobs.some((job) => job.id === selectedId)) {
      if (jobs.length > 0) setSelectedId(jobs[0].id);
    }

    const readyJob = jobs.find((j) => j.status === 'ready' && !autoProcessingIdsRef.current.has(j.id));
    if (readyJob) {
      autoProcessingIdsRef.current.add(readyJob.id);
      setSelectedId(readyJob.id);
      setActiveTab('cutout');
      setBgModelKey('chopper');
      processJob(readyJob, 'chopper');
    }
  }, [jobs, bgModelKey, selectedId]);

  function removeJob(id: string) {
    autoProcessingIdsRef.current.delete(id);
    setJobs((items) => {
      const found = items.find((item) => item.id === id);
      if (found) {
        URL.revokeObjectURL(found.sourceUrl);
        if (found.resultUrl) URL.revokeObjectURL(found.resultUrl);
      }
      return items.filter((item) => item.id !== id);
    });
    if (selectedId === id) setSelectedId(null);
    addToast('info', 'Removed image from workspace.');
  }

  // Save manual brush modifications
  async function handleBrushStroke(newBlob: Blob, newUrl: string) {
    if (!selected) return;
    recordEditorEdit();
    const oldUrl = selected.resultUrl;
    updateJob(selected.id, { resultBlob: newBlob, resultUrl: newUrl });

    if (oldUrl && oldUrl !== selected.sourceUrl) {
      URL.revokeObjectURL(oldUrl);
    }
  }

  // -------------------------------------------------------------
  // DESIGN LAYERS: TEXT & ELEMENTS HELPERS
  // -------------------------------------------------------------
  function addCustomText(title = 'Add Your Text Here', fontSize = 36) {
    recordEditorEdit();
    const newLayer: TextLayer = {
      id: `text-${makeId()}`,
      text: title,
      x: 50,
      y: 40 + textLayers.length * 6,
      fontSize,
      fontFamily: 'Plus Jakarta Sans',
      fontWeight: 'bold',
      color: '#FFFFFF',
      align: 'center',
      bgPill: 'black',
      shadow: true,
      italic: false,
      underline: false,
      letterSpacing: 0,
      lineHeight: 1.25,
      uppercase: false,
      glow: false,
    };
    setTextLayers((prev) => [...prev, newLayer]);
    setSelectedLayerId(newLayer.id);
    addToast('success', 'Custom text added to canvas');
  }

  function addFontCombination(combo: FontCombination) {
    recordEditorEdit();
    const newLayers: TextLayer[] = combo.lines.map((line, idx) => ({
      id: `text-${makeId()}-${idx}`,
      text: line.text,
      x: 50,
      y: Math.max(10, Math.min(90, 48 + line.yOffset)),
      fontSize: line.fontSize,
      fontFamily: line.fontFamily,
      fontWeight: line.fontWeight,
      italic: line.italic,
      underline: line.underline,
      uppercase: line.uppercase,
      letterSpacing: line.letterSpacing,
      lineHeight: line.lineHeight || 1.2,
      color: line.color,
      align: 'center',
      bgPill: line.bgPill || 'none',
      shadow: line.shadow,
      glow: line.glow,
      strokeColor: line.strokeColor,
      strokeWidth: line.strokeWidth,
      textShadow: line.textShadow,
    }));

    setTextLayers((prev) => [...prev, ...newLayers]);
    if (newLayers[0]) {
      setSelectedLayerId(newLayers[0].id);
    }
    addToast('success', `Added "${combo.name}" font preset!`);
  }

  /** Commits a finished freehand stroke as a normal, undoable layer. */
  function commitBrushStroke(points: StrokePoint[]) {
    if (points.length < 2) return;
    recordEditorEdit();
    const brush = BRUSHES.find((entry) => entry.id === activeBrush);
    const layer: ElementLayer = {
      id: `el-${makeId()}`,
      type: 'sticker',
      kind: 'stroke',
      name: `${brush?.label || 'Pen'} stroke`,
      key: `stroke-${makeId()}`,
      x: 0,
      y: 0,
      size: brushWidth,
      color: brushColor,
      rotation: 0,
      opacity: 1,
      stroke: { brush: activeBrush, points },
    };
    setElementLayers((prev) => [...prev, layer]);
  }

  /** Eraser: drops every stroke the pointer passes over. */
  function eraseBrushAt(point: StrokePoint) {
    const radius = Math.max(2, brushWidth / 8);
    let removed = false;
    setElementLayers((prev) =>
      prev.filter((layer) => {
        if (layer.kind !== 'stroke' || !layer.stroke) return true;
        const hit = layer.stroke.points.some(
          (entry) => Math.hypot(entry.x - point.x, entry.y - point.y) < radius
        );
        if (hit) removed = true;
        return !hit;
      })
    );
    if (removed) recordEditorEdit();
  }

  function addElementPreset(preset: ElementPreset) {
    recordEditorEdit();
    const newLayer: ElementLayer = {
      id: `el-${makeId()}`,
      type: preset.type,
      name: preset.name,
      key: preset.key,
      x: 50,
      y: 65,
      size: preset.defaultSize,
      color: preset.defaultColor,
      rotation: 0,
      opacity: 1,
      badgeText: preset.badgeText,
      kind: preset.kind || (preset.type === 'badge' ? 'badge' : 'path'),
      chart: preset.chart,
      grid: preset.grid,
      form: preset.form,
      sheet: preset.sheet,
      mockup: preset.mockup,
      audio: preset.audio,
      animation: preset.animation,
    };
    setElementLayers((prev) => [...prev, newLayer]);
    setSelectedLayerId(newLayer.id);
    addToast('success', `Added element: ${preset.name}`);
  }

  function addIconScoutAsset(asset: IconScoutAsset, imageDataUrl: string) {
    recordEditorEdit();
    const width = Number(asset.dimensions?.width) || 512;
    const height = Number(asset.dimensions?.height) || 512;
    const newLayer: ElementLayer = {
      id: `el-${makeId()}`,
      type: 'sticker',
      kind: 'image',
      name: asset.name,
      key: `iconscout-${asset.uuid}`,
      x: 50,
      y: 64,
      size: asset.asset === 'icon' ? 96 : 176,
      color: '#ffffff',
      rotation: 0,
      opacity: 1,
      imageDataUrl,
      imageAspectRatio: width / height,
      imageContributor: asset.contributor,
      imageAttributionRequired: asset.attributionRequired,
    };
    setElementLayers((previous) => [...previous, newLayer]);
    setSelectedLayerId(newLayer.id);
    addToast('success', `Added “${asset.name}” to canvas${asset.attributionRequired ? ' · creator attribution required' : ''}`);
  }

  /** Depth text presets create a normal, editable text layer with extrusion. */
  function addDepthText(preset: DepthTextPreset) {
    recordEditorEdit();
    const newLayer: TextLayer = {
      id: `text-${makeId()}`,
      text: preset.text,
      x: 50,
      y: 46,
      fontSize: preset.fontSize,
      fontFamily: preset.fontFamily,
      fontWeight: preset.fontWeight,
      letterSpacing: preset.letterSpacing,
      lineHeight: 1.15,
      uppercase: preset.uppercase,
      color: preset.color,
      align: 'center',
      bgPill: preset.bgPill || 'none',
      strokeColor: preset.strokeColor,
      strokeWidth: preset.strokeWidth,
      depth: preset.depth,
      depthColor: preset.depthColor,
    };
    setTextLayers((prev) => [...prev, newLayer]);
    setSelectedLayerId(newLayer.id);
    setDesignSubTab('text');
    addToast('success', `Added depth text: ${preset.name}`);
  }

  /** Hand-drawn or typed signatures become regular design layers. */
  function addSignature(result: SignatureResult) {
    recordEditorEdit();
    if (result.path) {
      const newLayer: ElementLayer = {
        id: `el-${makeId()}`,
        type: 'shape',
        kind: 'path',
        name: 'Signature',
        key: `signature-${makeId()}`,
        path: result.path,
        x: 50,
        y: 72,
        size: 220,
        color: result.color,
        rotation: 0,
        opacity: 1,
      };
      setElementLayers((prev) => [...prev, newLayer]);
      setSelectedLayerId(newLayer.id);
      addToast('success', 'Signature added to the design.');
      return;
    }
    const newLayer: TextLayer = {
      id: `text-${makeId()}`,
      text: result.text || 'Signature',
      x: 50,
      y: 72,
      fontSize: 42,
      fontFamily: result.fontFamily || 'Segoe Script',
      fontWeight: 'normal',
      italic: false,
      lineHeight: 1.1,
      color: result.color,
      align: 'center',
      bgPill: 'none',
    };
    setTextLayers((prev) => [...prev, newLayer]);
    setSelectedLayerId(newLayer.id);
    setDesignSubTab('text');
    addToast('success', 'Signature added to the design.');
  }

  function updateTextLayer(id: string, changes: Partial<TextLayer>) {
    recordEditorEdit();
    setTextLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...changes } : l)));
  }

  function updateElementLayer(id: string, changes: Partial<ElementLayer>) {
    recordEditorEdit();
    setElementLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...changes } : l)));
  }

  function deleteLayer(id: string) {
    recordEditorEdit();
    setTextLayers((prev) => prev.filter((l) => l.id !== id));
    setElementLayers((prev) => prev.filter((l) => l.id !== id));
    if (selectedLayerId === id) setSelectedLayerId(null);
  }

  function duplicateLayer(id: string) {
    const textLayer = textLayers.find((l) => l.id === id);
    if (textLayer) {
      recordEditorEdit();
      const duplicated: TextLayer = {
        ...textLayer,
        id: `text-${makeId()}`,
        x: Math.min(88, textLayer.x + 3),
        y: Math.min(88, textLayer.y + 3),
      };
      setTextLayers((prev) => [...prev, duplicated]);
      setSelectedLayerId(duplicated.id);
      addToast('success', 'Duplicated text layer');
      return;
    }
    const elementLayer = elementLayers.find((l) => l.id === id);
    if (elementLayer) {
      recordEditorEdit();
      const duplicated: ElementLayer = {
        ...elementLayer,
        id: `el-${makeId()}`,
        x: Math.min(88, elementLayer.x + 3),
        y: Math.min(88, elementLayer.y + 3),
      };
      setElementLayers((prev) => [...prev, duplicated]);
      setSelectedLayerId(duplicated.id);
      addToast('success', 'Duplicated element layer');
      return;
    }
  }

  const allFonts = React.useMemo(() => {
    return [...uploadedFonts, ...FONT_FAMILIES];
  }, [uploadedFonts]);

  const handleFontFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!['ttf', 'otf', 'woff', 'woff2'].includes(extension || '')) {
      addToast('error', 'Please upload a valid font file (.ttf, .otf, .woff, .woff2)');
      return;
    }

    const rawFontName = file.name.replace(/\.[^/.]+$/, '').trim().replace(/[^a-zA-Z0-9_\-\s]/g, '');
    const fontName = rawFontName || `CustomFont_${Date.now()}`;

    try {
      const buffer = await file.arrayBuffer();
      const fontFace = new FontFace(fontName, buffer);
      await fontFace.load();
      (document.fonts as any).add(fontFace);

      const newPreset: FontPreset = {
        id: fontName,
        label: fontName,
        category: 'custom',
        css: fontName,
        isCustom: true,
      };

      setUploadedFonts((prev) => [newPreset, ...prev.filter((f) => f.id !== fontName)]);

      if (selectedLayerId && textLayers.some((l) => l.id === selectedLayerId)) {
        updateTextLayer(selectedLayerId, { fontFamily: fontName });
      }

      addToast('success', `Font "${fontName}" uploaded & applied!`);
    } catch (err: any) {
      console.error('Failed to load font file:', err);
      addToast('error', 'Failed to load font file. Please try another format.');
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const selectedTextLayer = textLayers.find((l) => l.id === selectedLayerId);
  const selectedElementLayer = elementLayers.find((l) => l.id === selectedLayerId);

  const handleSelectLayer = (id: string | null, openEditor = true) => {
    setSelectedLayerId(id);
    if (!id || isWorkspaceBusy) return;
    const isText = textLayers.some((t) => t.id === id);
    if (isText) {
      setActiveTab('design');
      setDesignSubTab('text');
      if (openEditor) {
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
          setMobileSheetOpen(true);
        }
        setTimeout(() => {
          const textarea = document.getElementById('sidebar-text-layer-editor') as HTMLTextAreaElement | null;
          if (textarea) {
            textarea.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            textarea.focus();
            textarea.select();
          }
        }, 70);
      }
    } else {
      const isElement = elementLayers.some((el) => el.id === id);
      if (isElement) {
        setActiveTab('design');
        setDesignSubTab('elements');
        if (openEditor) {
          if (typeof window !== 'undefined' && window.innerWidth < 1024) {
            setMobileSheetOpen(true);
          }
          setTimeout(() => {
            const badgeInput = document.getElementById('sidebar-element-badge-input') as HTMLInputElement | null;
            const inspector = document.getElementById('sidebar-element-layer-inspector');
            if (badgeInput) {
              badgeInput.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              badgeInput.focus();
              badgeInput.select();
            } else if (inspector) {
              inspector.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
          }, 70);
        }
      }
    }
  };

  function captureEditorSnapshot(): EditorSnapshot {
    return {
      selectedBg,
      customBgColor,
      customBgImage,
      subjectBgBlur,
      bgBlur,
      bgDarken,
      adjustments,
      effects,
      rotation,
      cropRatio,
      customCanvasSize,
      textLayers,
      elementLayers,
      selectedLayerId,
      selectedJobId: selected?.id || null,
      resultBlob: selected?.resultBlob || null,
      subjectTransform,
    };
  }

  function updateEditorHistoryAvailability() {
    setCanUndoEditor(editorHistoryRef.current.past.length > 0);
    setCanRedoEditor(editorHistoryRef.current.future.length > 0);
  }

  function recordEditorEdit() {
    editorHistoryRef.current.past.push(captureEditorSnapshot());
    if (editorHistoryRef.current.past.length > 50) editorHistoryRef.current.past.shift();
    editorHistoryRef.current.future = [];
    updateEditorHistoryAvailability();
  }

  function restoreEditorSnapshot(snapshot: EditorSnapshot) {
    setSelectedBg(snapshot.selectedBg);
    setCustomBgColor(snapshot.customBgColor);
    setCustomBgImage(snapshot.customBgImage);
    setSubjectBgBlur(snapshot.subjectBgBlur);
    setBgBlur(snapshot.bgBlur);
    setBgDarken(snapshot.bgDarken);
    setAdjustments(snapshot.adjustments);
    setEffects(snapshot.effects);
    setRotation(snapshot.rotation);
    setCropRatio(snapshot.cropRatio);
    setCustomCanvasSize(snapshot.customCanvasSize || null);
    setTextLayers(snapshot.textLayers);
    setElementLayers(snapshot.elementLayers);
    setSelectedLayerId(snapshot.selectedLayerId);
    if (snapshot.subjectTransform) setSubjectTransform(snapshot.subjectTransform);
    if (snapshot.selectedJobId) {
      updateJob(snapshot.selectedJobId, snapshot.resultBlob ? {
        resultBlob: snapshot.resultBlob,
        resultUrl: URL.createObjectURL(snapshot.resultBlob),
        status: 'done',
        progress: 100,
      } : {
        resultBlob: null,
        resultUrl: null,
        status: 'ready',
        progress: 0,
      });
    }
  }

  function openInlineAiTool(tool: InlineAiTool) {
    if (!selected || isWorkspaceBusy) return;
    // The cutout worker is idle while another on-device model runs. Releasing
    // its arena avoids keeping two large model runtimes resident together.
    void bgRemoverService.recycleIdleWorker();
    setInlineAiSourceFile(selected.resultBlob
      ? new File([selected.resultBlob], selected.name.replace(/\.[^.]+$/, '.png'), { type: selected.resultBlob.type || 'image/png' })
      : selected.file);
    setInlineAiTool(tool);
  }

  function applyInlineAiResult(blob: Blob) {
    if (!selected) return;
    recordEditorEdit();
    updateJob(selected.id, {
      resultBlob: blob,
      resultUrl: URL.createObjectURL(blob),
      status: 'done',
      progress: 100,
      message: 'AI edit applied to the canvas',
    });
    setInlineAiTool(null);
    setInlineAiSourceFile(null);
    addToast('success', 'AI result applied to the current canvas. Undo to restore the previous image.');
  }

  function undoEditorEdit() {
    const snapshot = editorHistoryRef.current.past.pop();
    if (!snapshot) return;
    editorHistoryRef.current.future.push(captureEditorSnapshot());
    restoreEditorSnapshot(snapshot);
    updateEditorHistoryAvailability();
  }

  function redoEditorEdit() {
    const snapshot = editorHistoryRef.current.future.pop();
    if (!snapshot) return;
    editorHistoryRef.current.past.push(captureEditorSnapshot());
    restoreEditorSnapshot(snapshot);
    updateEditorHistoryAvailability();
  }

  function handleFabricEditApply(blob: Blob) {
    const url = URL.createObjectURL(blob);
    void handleBrushStroke(blob, url);
    setRotation(0);
    setCropRotationDraft(0);
    setCropRatio('free');
    setFabricCropRatioDraft('free');
    setSubjectTransform(DEFAULT_SUBJECT_TRANSFORM);
    setFabricEditMode(null);
    setFabricDirty(false);
  }

  function handleFabricSidebarApply() {
    if (fabricEditorRef.current) {
      fabricEditorRef.current.apply();
    }
    setFabricDirty(false);
    setActiveTab('cutout');
  }

  function handleFabricSidebarCancel() {
    const wasDirty = fabricDirty;
    if (fabricEditorRef.current) {
      fabricEditorRef.current.cancel();
    }
    if (fabricEditMode === 'transform') {
      setSubjectTransform(savedTransformBeforeEditRef.current);
      setRotation(savedTransformBeforeEditRef.current.rotation || 0);
    }
    setCropRotationDraft(0);
    fabricEditorRef.current?.setRotation(0);
    setFabricCropRatioDraft(cropRatio);
    const wasCrop = fabricEditMode === 'crop';
    setFabricEditMode(null);
    setFabricDirty(false);
    if (wasDirty) {
      addToast('info', wasCrop ? 'Crop cancelled' : 'Transform cancelled');
    }
    setActiveTab('cutout');
  }

  // Top pill menu navigation: switching away from Crop first cancels any
  // in-progress fabric crop edit (same as the old back chevron); entering
  // Crop arms a fresh crop draft.
  function selectPanelTab(tab: TabType) {
    if (isWorkspaceBusy) return;
    if (tab === 'adjust') {
      recordEditorEdit();
      setFabricCropRatioDraft(cropRatio);
      setCropRotationDraft(0);
      setFabricDirty(false);
      setFabricEditMode('crop');
      setPanEnabled(false);
      setActiveTab('adjust');
      return;
    }
    if (activeTab === 'adjust' && fabricEditMode) handleFabricSidebarCancel();
    setActiveTab(tab);
  }

  // -------------------------------------------------------------
  // HIGH-RESOLUTION COMPOSITE EXPORT (BACKGROUND + CUTOUT + DESIGN)
  // -------------------------------------------------------------
  async function renderExportCanvas(job: BGJob): Promise<HTMLCanvasElement> {
    {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not create canvas context');

      const cutoutImg = new Image();
      cutoutImg.crossOrigin = 'anonymous';

      await new Promise<void>((resolve, reject) => {
        cutoutImg.onload = () => resolve();
        cutoutImg.onerror = () => reject(new Error('Failed to load cutout image'));
        cutoutImg.src = job.resultUrl!;
      });

      // 1. Determine Artboard Dimensions (Option 2: Native Resolution, Zero Clipping)
      let bgImg: HTMLImageElement | null = null;
      if (customBgImage) {
        bgImg = new Image();
        bgImg.crossOrigin = 'anonymous';
        await new Promise<void>((resolve) => {
          bgImg!.onload = () => resolve();
          bgImg!.onerror = () => {
            bgImg = null;
            resolve();
          };
          bgImg!.src = customBgImage;
        });
      }

      let exportWidth = cutoutImg.width;
      let exportHeight = cutoutImg.height;

      if (cropRatio !== 'free') {
        const [rw, rh] = cropRatio.split(':').map(Number);
        if (rw && rh) {
          const targetRatio = rw / rh;
          if (cutoutImg.width / cutoutImg.height > targetRatio) {
            exportHeight = cutoutImg.naturalHeight;
            exportWidth = Math.round(exportHeight * targetRatio);
          } else {
            exportWidth = cutoutImg.naturalWidth;
            exportHeight = Math.round(exportWidth / targetRatio);
          }
        }
      }
      if (customCanvasSize) {
        exportWidth = customCanvasSize.width;
        exportHeight = customCanvasSize.height;
      }

      canvas.width = exportWidth;
      canvas.height = exportHeight;

      let sourceImg: HTMLImageElement | null = null;
      if (subjectBgBlur > 0) {
        sourceImg = new Image();
        sourceImg.crossOrigin = 'anonymous';
        await new Promise<void>((resolve) => {
          sourceImg!.onload = () => resolve();
          sourceImg!.onerror = () => resolve();
          sourceImg!.src = job.sourceUrl;
        });
      }

      // 1. Draw Background Layer
      if (bgImg) {
        ctx.save();
        if (bgBlur > 0) ctx.filter = `blur(${bgBlur * 2}px)`;

        // Cover the canvas accurately (matching object-cover, centered)
        const bgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
        const targetRatio = exportWidth / exportHeight;
        let sx = 0;
        let sy = 0;
        let sWidth = bgImg.naturalWidth;
        let sHeight = bgImg.naturalHeight;

        if (bgRatio > targetRatio) {
          sWidth = bgImg.naturalHeight * targetRatio;
          sx = (bgImg.naturalWidth - sWidth) / 2;
        } else {
          sHeight = bgImg.naturalWidth / targetRatio;
          sy = (bgImg.naturalHeight - sHeight) / 2;
        }

        ctx.drawImage(bgImg, sx, sy, sWidth, sHeight, 0, 0, exportWidth, exportHeight);
        ctx.restore();

        if (bgDarken > 0) {
          ctx.fillStyle = `rgba(0, 0, 0, ${bgDarken / 100})`;
          ctx.fillRect(0, 0, exportWidth, exportHeight);
        }
      } else if (customBgColor) {
        ctx.fillStyle = customBgColor;
        ctx.fillRect(0, 0, exportWidth, exportHeight);
      } else if (selectedBg.gradient) {
        drawCanvasGradient(ctx, selectedBg.gradient.angle || 135, selectedBg.gradient.stops, exportWidth, exportHeight);
      } else if (selectedBg.fill) {
        ctx.fillStyle = selectedBg.fill;
        ctx.fillRect(0, 0, exportWidth, exportHeight);
      }

      if (sourceImg && subjectBgBlur > 0) {
        const exportBlur = (subjectBgBlur * Math.max(exportWidth, exportHeight)) / 500;
        const bleed = exportBlur * 2;
        ctx.save();
        ctx.filter = `blur(${exportBlur}px)`;
        ctx.drawImage(sourceImg, -bleed, -bleed, exportWidth + bleed * 2, exportHeight + bleed * 2);
        ctx.restore();
      }

      // 2. Draw Subject Layer (Positioned & scaled relative to Artboard)
      const currentTf = fabricEditorRef.current?.getCurrentTransform?.() || subjectTransform || DEFAULT_SUBJECT_TRANSFORM;
      const cutoutCenterX = exportWidth / 2 + currentTf.relX * exportWidth;
      const cutoutCenterY = exportHeight / 2 + currentTf.relY * exportHeight;

      const fitFactor = 1.0;
      const baseFit = Math.min((exportWidth * fitFactor) / cutoutImg.width, (exportHeight * fitFactor) / cutoutImg.height, 1);
      const drawW = cutoutImg.width * baseFit * currentTf.scale;
      const drawH = cutoutImg.height * baseFit * currentTf.scale;

      ctx.save();
      ctx.translate(cutoutCenterX, cutoutCenterY);
      ctx.rotate((currentTf.rotation * Math.PI) / 180);
      ctx.scale(currentTf.flipX ? -1 : 1, currentTf.flipY ? -1 : 1);

      let filterString = `brightness(${adjustments.brightness}%) contrast(${adjustments.contrast}%) saturate(${adjustments.saturation}%) blur(${adjustments.blur}px)`;
      if (effects.stroke) {
        filterString += ` drop-shadow(0 0 ${effects.strokeWidth}px ${effects.strokeColor}) drop-shadow(0 0 1px ${effects.strokeColor})`;
      }
      ctx.filter = filterString;

      if (effects.shadow) {
        const shadowAlpha = (effects.shadowOpacity ?? 50) / 100;
        ctx.shadowColor = effects.shadowColor || 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = effects.shadowBlur * 2;
        ctx.shadowOffsetY = (effects.shadowOffsetY ?? 14) * 2;
      }

      ctx.drawImage(cutoutImg, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      // 3. Render Design Layers (Vector Elements & Text)
      try {
        await (document as any).fonts?.ready;
      } catch (e) {
        // Fallback for environments without document.fonts
      }
      // Rich elements (charts, tables, forms, mockups) are vector artwork:
      // rasterise them at export size before drawing so nothing is blurred.
      const elementImages = await preloadElementArtwork(elementLayers);
      renderDesignLayersToCanvas(
        ctx,
        exportWidth,
        exportHeight,
        textLayers,
        elementLayers,
        artboardDisplaySizeRef.current.width,
        elementImages
      );

      return canvas;
    }
  }

  async function download(job: BGJob, format: 'png' | 'webp' | 'jpeg' = 'png') {
    if (!job?.resultUrl) return;
    setIsDownloading(true);
    addToast('info', 'Rendering full composite artwork...');

    try {
      const canvas = await renderExportCanvas(job);
      // 4. Export Blob
      const mimeType = format === 'jpeg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
      // WebP/JPEG are lossy photo codecs; PNG keeps cutout transparency.
      const quality = format === 'png' ? undefined : 0.93;
      canvas.toBlob(
        (blob) => {
          if (!blob) throw new Error('Blob creation failed');
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = downloadName(job.name).replace(/\.png$/, `.${format}`);
          a.rel = 'noopener';
          document.body.appendChild(a);
          a.click();
          a.remove();
          // Revoking immediately can cancel the save in some browsers.
          setTimeout(() => URL.revokeObjectURL(url), 60_000);
          setIsDownloading(false);
          addToast('success', `Download complete (${formatBytes(blob.size)}).`);
        },
        mimeType,
        quality
      );
    } catch (err: any) {
      console.error('Download export failed:', err);
      setIsDownloading(false);
      addToast('error', `Download failed: ${err.message || 'Unknown error'}.`);
    }
  }

  function handleCustomBgImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      recordEditorEdit();
      const url = URL.createObjectURL(file);
      setCustomBgImage(url);
      setCustomBgColor(undefined);
      setSubjectBgBlur(0);
      addToast('success', 'Custom background photo applied!');
    }
  }

  const handleUpload = (file: File) => {
    if (file.size > 20 * 1024 * 1024) {
      addToast('error', 'Selected file exceeds the 20 MB limit.');
      return;
    }
    if (onFileAdd) {
      onFileAdd([file]);
      return;
    }
    const newJob: BGJob = {
      id: makeId(),
      file,
      name: file.name,
      sourceUrl: URL.createObjectURL(file),
      resultUrl: null,
      resultBlob: null,
      status: 'ready',
      progress: 0,
      message: 'Queued for cutout processing',
      model: 'chopper',
    };
    setBgModelKey('chopper');
    setJobs((prev) => [...prev, newJob]);
    setSelectedId(newJob.id);
    addToast('success', `Image ready: ${file.name}.`);
    setActiveTab('cutout');
  };

  const filteredFontCombinations = FONT_COMBINATIONS.filter((c) => {
    if (fontComboCategory === 'all') return true;
    return c.category === fontComboCategory;
  });

  /* ----------------------------------------------------------
     CUTOUT RUN STATE: Diablo high-precision option & processing status
     ---------------------------------------------------------- */
  const isWorkspaceBusy =
    jobs.some((j) => j.status === 'loading' || j.status === 'processing') ||
    selected?.status === 'ready';
  const hasCutout = selected?.status === 'done' && !!selected.resultUrl;

  const handleToggleSound = () => {
    primeAudio();
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) {
      playSuccessChime();
    }
  };

  // Panel header Reset is disabled when the ACTIVE tab's controls are
  // already at their defaults (nothing to reset on this tab).
  const isPanelAtDefaults =
    activeTab === 'background'
      ? selectedBg.id === COLOR_PRESETS[0].id &&
        !customBgColor &&
        !customBgImage &&
        subjectBgBlur === 0 &&
        bgBlur === 0 &&
        bgDarken === 0
      : activeTab === 'effects'
        ? adjustments.brightness === 100 &&
          adjustments.contrast === 100 &&
          adjustments.saturation === 100 &&
          adjustments.blur === 0 &&
          !effects.shadow &&
          !effects.stroke &&
          !effects.glow
        : activeTab === 'adjust'
          ? cropRatio === 'free' && fabricCropRatioDraft === 'free' && cropRotationDraft === 0 && cropZoom === 100 && cropTarget === 'frame'
          : cutoutTool === 'erase' && brushSize === 40;

  // Panel header Reset: restore ONLY the active tab's controls to their
  // defaults (other tabs keep their edits). Cutout result, model and
  // design layers are untouched; undoable.
  const handleResetPanelSettings = () => {
    if (isWorkspaceBusy || isPanelAtDefaults) return;
    recordEditorEdit();
    if (activeTab === 'background') {
      setSelectedBg(COLOR_PRESETS[0]);
      setCustomBgColor(undefined);
      setCustomBgImage(undefined);
      setSubjectBgBlur(0);
      setBgBlur(0);
      setBgDarken(0);
    } else if (activeTab === 'effects') {
      setAdjustments({ brightness: 100, contrast: 100, saturation: 100, blur: 0 });
      setEffects({
        shadow: false,
        shadowBlur: 16,
        shadowOffsetY: 14,
        shadowOpacity: 50,
        shadowColor: '#000000',
        stroke: false,
        strokeColor: '#00FF85',
        strokeWidth: 4,
        glow: false,
        glowColor: '#00FF85',
      });
    } else if (activeTab === 'adjust') {
      setCropRatio('free');
      setFabricCropRatioDraft('free');
      setCropRotationDraft(0);
      fabricEditorRef.current?.setRotation(0);
      setCropZoom(100);
      fabricEditorRef.current?.setCropZoom(100);
      setCropTarget('frame');
      fabricEditorRef.current?.selectCropFrame();
      setFabricDirty(false);
    } else {
      setCutoutTool('erase');
      setBrushSize(40);
    }
  };

  const updateFontComboScroll = () => {
    const el = fontComboStripRef.current;
    if (!el) return;
    setFontComboScroll({
      left: el.scrollLeft > 4,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
  };

  useEffect(() => {
    if (activeTab === 'design' && designSubTab === 'text') {
      const id = window.requestAnimationFrame(updateFontComboScroll);
      return () => window.cancelAnimationFrame(id);
    }
  }, [activeTab, designSubTab]);

  useEffect(() => {
    window.addEventListener('resize', updateFontComboScroll, { passive: true });
    return () => window.removeEventListener('resize', updateFontComboScroll);
  }, []);

  useEffect(() => {
    if (isWorkspaceBusy) {
      setDownloadMenuOpen(false);
      setMobileDownloadOpen(false);
    }
  }, [isWorkspaceBusy]);

const diabloOptionControl = hasCutout ? (
    bgModelKey === 'diablo' ? (
      /* Diablo active: offer the fast Chopper model instead */
      <div className="shrink-0 rounded-[12px] bg-[#1b1b1e] p-3.5">
        <p className="text-[15px] leading-snug text-[#ececef]">Need a faster cutout?</p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[#8e8e94]">
          Try Chopper model for quick everyday cutouts. It runs in seconds and handles most photos cleanly.
        </p>
        <button
          type="button"
          disabled={isWorkspaceBusy || isDownloading}
          onClick={() => { setShowDiabloConfirm(false); handleModelSwitch('chopper'); }}
          className="group relative mt-2.5 flex h-[40px] w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-full border border-white/10 bg-black px-4 text-[14px] text-white transition-[transform,background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-[#0099ff]/70 hover:bg-[#111c28] hover:shadow-[0_0_24px_rgba(0,153,255,0.24),inset_0_1px_0_rgba(255,255,255,0.08)] hover:-translate-y-[1px] active:scale-[0.97] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:shadow-none"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#0099ff]/20 to-transparent transition-transform duration-500 ease-out group-hover:translate-x-full group-disabled:hidden"
          />
          <Zap className="relative z-10 h-4 w-4 shrink-0 text-[#0099ff] transition-transform duration-200 group-hover:scale-110 group-hover:text-[#38bdf8]" />
          <span className="relative z-10">Switch to Chopper Model</span>
        </button>
      </div>
    ) : showDiabloConfirm ? (
      /* After clicking Refine (model not downloaded): the top matter
         changes to the download notice, with Proceed / Cancel below it.
         Proceed downloads the large model and switches; Cancel returns
         to the before-click card above. */
      <div className="shrink-0 rounded-[12px] bg-[#1b1b1e] p-3.5">
        <p className="text-[15px] leading-snug text-[#ececef]">You haven&apos;t downloaded this model</p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[#8e8e94]">
          We need to download this large model first. It downloads once, then it&apos;s ready whenever you refine.
        </p>
        <div className="mt-2.5 flex gap-2">
          <button
            type="button"
            autoFocus
            disabled={isWorkspaceBusy || isDownloading}
            onClick={() => { setShowDiabloConfirm(false); handleModelSwitch('diablo'); }}
            className="group relative flex h-[40px] flex-1 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-full border border-white/10 bg-black px-4 text-[14px] text-white transition-[transform,background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-[#0099ff]/70 hover:bg-[#111c28] hover:shadow-[0_0_24px_rgba(0,153,255,0.24),inset_0_1px_0_rgba(255,255,255,0.08)] hover:-translate-y-[1px] active:scale-[0.97] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:shadow-none"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#0099ff]/20 to-transparent transition-transform duration-500 ease-out group-hover:translate-x-full group-disabled:hidden"
            />
            <DownloadIcon className="relative z-10 h-4 w-4 shrink-0 text-[#0099ff] transition-transform duration-200 group-hover:scale-110 group-hover:text-[#38bdf8]" />
            <span className="relative z-10">Proceed</span>
          </button>
          <button
            type="button"
            onClick={() => setShowDiabloConfirm(false)}
            className="flex h-[40px] flex-1 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-[#26262a] px-4 text-[14px] text-[#c9c9cd] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
          >
            Cancel
          </button>
        </div>
      </div>
    ) : (
      /* Before clicking Refine: why-Diablo card. A cached model refines
         on click directly; an uncached one swaps the top matter to the
         download notice above. */
      <div className="shrink-0 rounded-[12px] bg-[#1b1b1e] p-3.5">
        <p className="text-[15px] leading-snug text-[#ececef]">Need cleaner hair or complex edges?</p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[#8e8e94]">
          Try Diablo model for studio-grade edge matting on complex portraits, fur &amp; translucent edges.
        </p>
        <button
          type="button"
          disabled={isWorkspaceBusy || isDownloading}
          onClick={() => {
            if (isDiabloCached) handleModelSwitch('diablo');
            else setShowDiabloConfirm(true);
          }}
          className="group relative mt-2.5 flex h-[40px] w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-full border border-white/10 bg-black px-4 text-[14px] text-white transition-[transform,background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-[#0099ff]/70 hover:bg-[#111c28] hover:shadow-[0_0_24px_rgba(0,153,255,0.24),inset_0_1px_0_rgba(255,255,255,0.08)] hover:-translate-y-[1px] active:scale-[0.97] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:shadow-none"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#0099ff]/20 to-transparent transition-transform duration-500 ease-out group-hover:translate-x-full group-disabled:hidden"
          />
          <Focus className="relative z-10 h-4 w-4 shrink-0 text-[#0099ff] transition-transform duration-200 group-hover:scale-110 group-hover:text-[#38bdf8]" />
          <span className="relative z-10">Refine with Diablo Model</span>
        </button>
      </div>
    )
  ) : null;

  if (jobs.length === 0) {
    return (
      <AiStudioUpload
        title={<BackgroundHeadline />}
        lede="Drop a photo and Chopper cuts out the subject in one pass. Hair-level edges, a transparent PNG, and nothing leaves your device."
        leftShot={{
          src: '/bgremove/baby-4.webp',
          alt: 'Stylized portrait of a man in a suit holding a sword before background removal',
          label: 'Source frame',
          badge: 'Detected',
        }}
        rightShot={{
          src: '/bgremove/baby-4-cutout.webp',
          alt: 'The same portrait cut out with a transparent background',
          label: 'Cutout',
          badge: 'Transparent',
          check: true,
        }}
        samples={[
          { src: '/bgremove/samples/s1.webp', name: 'street portrait' },
          { src: '/bgremove/samples/s2.webp', name: 'studio subject' },
          { src: '/bgremove/samples/s3.webp', name: 'wildlife shot' },
        ]}
        onFile={handleUpload}
        isLoading={false}
        maxSizeMB={20}
        trust={['Runs locally', 'Transparent PNG', 'Free to try']}
      />
    );
  }

  const updateViewportZoom = (next: number) => {
    const value = Math.min(3, Math.max(0.5, Math.round(next * 100) / 100));
    setViewportZoom(value);
    if (value <= 1) setPanEnabled(false);
  };

  const selectFeature = (tab: TabType, subTab?: DesignSubTab) => {
    if (isWorkspaceBusy) return;
    if (activeTab === 'adjust' && fabricEditorRef.current?.getCurrentTransform) {
      const currentTransform = fabricEditorRef.current.getCurrentTransform();
      if (currentTransform) setSubjectTransform(currentTransform);
    }
    if (tab === 'adjust') {
      if (!fabricEditMode) {
        recordEditorEdit();
        savedTransformBeforeEditRef.current = subjectTransform;
        setFabricCropRatioDraft(cropRatio);
        setCropRotationDraft(0);
        setFabricDirty(false);
        setFabricEditMode('crop');
        setPanEnabled(false);
      }
    } else if (fabricEditMode) {
      setFabricEditMode(null);
    }
    const sameTool = activeTab === tab && (!subTab || designSubTab === subTab);
    if (sameTool && mobileSheetOpen) {
      setMobileSheetOpen(false);
      return;
    }
    setActiveTab(tab);
    if (subTab) setDesignSubTab(subTab);
    setMobileSheetOpen(true);
  };

  return (
    <div className="flex w-full flex-col items-stretch gap-2 pb-24 lg:pb-0">
      {inlineAiTool && selected && (
        <div className="fixed inset-0 z-[120] overflow-y-auto bg-[#090909] text-white">
          <button
            type="button"
            onClick={() => { setInlineAiTool(null); setInlineAiSourceFile(null); }}
            aria-label="Close AI tool and return to the canvas"
            className="fixed right-3 top-3 z-[130] grid h-10 w-10 cursor-pointer place-items-center rounded-[12px] bg-[#1b1b1e] text-[#9a9aa0] shadow-lg transition-colors hover:bg-[#202024] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
          >
            <X size={17} />
          </button>
          <div className="mx-auto min-h-full w-full max-w-[1600px] px-2 pb-8 pt-14 sm:px-4">
            {inlineAiTool === 'upscaler' ? <InlineUpscalerWorkspace initialFile={inlineAiSourceFile || selected.file} onApplyToCanvas={applyInlineAiResult} /> : null}
            {inlineAiTool === 'face-enhancer' ? <FaceEnhancerWorkspace inlineMode initialFile={inlineAiSourceFile || selected.file} onApplyToCanvas={applyInlineAiResult} /> : null}
            {inlineAiTool === 'object-remover' ? <ObjectRemoverWorkspace inlineMode initialFile={inlineAiSourceFile || selected.file} onApplyToCanvas={applyInlineAiResult} /> : null}
            {inlineAiTool === 'photo-colorizer' ? <PhotoColorizerWorkspace inlineMode initialFile={inlineAiSourceFile || selected.file} onApplyToCanvas={applyInlineAiResult} /> : null}
          </div>
        </div>
      )}

      <div className="bgremove-workspace-grid">

        {/* Left feature rail. Grouped so image repair and design live apart. */}
        

        <div className="bgremove-canvas-column flex min-h-0 flex-col lg:sticky lg:z-40 lg:top-[var(--px-workspace-sticky-top)] lg:h-[var(--px-workspace-column-height)]">
          {/* STAGE HEADER BAR — even rule: every control h-10 / rounded-[12px] */}
          <div className="bgremove-stage-header pw-scale relative z-40 flex w-full shrink-0 flex-wrap items-center justify-center gap-3 px-2 pt-2 pb-1.5 lg:justify-between lg:px-0 lg:pb-1.5 lg:pt-0">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-10 min-w-0 max-w-xs items-center rounded-[12px] border border-[#262626] bg-[#141414] px-3.5">
                <span className="truncate text-[12px] font-medium text-white/85">
                  {selected?.name || 'Untitled Image'}
                </span>
              </span>
              {selected?.status === 'done' && (
                <span className="flex h-10 shrink-0 items-center gap-2 rounded-[12px] border border-[#262626] bg-[#141414] px-3 text-[12px] font-medium text-white/75">
                  <span>{(t.modelLoading?.cleanCutout || 'Clean Cutout').replace(/^[✓◆]\s*/, '')}</span>
                  {selected.model || selected.elapsedMs ? (
                    <span className="text-white/35">
                      {selected.model ? `· ${BG_MODELS[selected.model].label}` : ''}{(() => {
                        const ms = selected.elapsedMs;
                        if (!ms || ms <= 0) return '';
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
              {selected?.status === 'ready' && (
                <span className="flex h-10 shrink-0 items-center gap-2 rounded-[12px] border border-[#262626] bg-[#141414] px-3 text-[12px] font-medium text-white/75">
                  <span>{(t.modelLoading?.removingBg || 'Removing background…').replace(/^[✓◆]\s*/, '')}</span>
                </span>
              )}
            </div>
            <div className="relative z-30 flex shrink-0 items-center gap-2 lg:ml-auto">
              {/* Compare/history pill (all sizes) left of zoom; the desktop
                  Download menu sits at the far right end (after zoom). */}
              <div className="flex items-center gap-1.5">
                {/* Grouped toggles pill: compare + history */}
                <div className="flex h-10 items-center gap-1 rounded-[12px] border border-[#262626] bg-[#141414] p-1">
                  {/* COMPARE SPLIT TOGGLE [|] */}
                  <button
                    type="button"
                    disabled={isWorkspaceBusy}
                    onClick={() => {
                      if (isWorkspaceBusy) return;
                      setIsCompareMode((prev) => !prev);
                    }}
                    className={`grid h-8 w-8 cursor-pointer place-items-center rounded-[8px] transition-[background-color,color,transform,opacity] duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-35 disabled:active:scale-100 ${isCompareMode
                      ? 'bg-white text-black'
                      : 'text-[#999999] hover:bg-[#262626] hover:text-white'
                      }`}
                    title="Toggle Before/After Compare"
                    aria-label="Toggle Before/After Compare"
                  >
                    <Columns2 className="h-4 w-4" />
                  </button>

                  {/* UNDO BUTTON */}
                  <button
                    type="button"
                    disabled={isWorkspaceBusy || !canUndoEditor}
                    onClick={() => {
                      if (isWorkspaceBusy) return;
                      undoEditorEdit();
                    }}
                    className="grid h-8 w-8 cursor-pointer place-items-center rounded-[8px] text-[#999999] transition-[background-color,color,transform,opacity] duration-150 hover:bg-[#262626] hover:text-white active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-30"
                    title={canUndoEditor ? 'Undo Last Modification' : 'No Modifications to Undo'}
                    aria-label="Undo"
                  >
                    <Undo2 className="h-4 w-4" />
                  </button>

                  {/* REDO BUTTON */}
                  <button
                    type="button"
                    disabled={isWorkspaceBusy || !canRedoEditor}
                    onClick={() => {
                      if (isWorkspaceBusy) return;
                      redoEditorEdit();
                    }}
                    className="grid h-8 w-8 cursor-pointer place-items-center rounded-[8px] text-[#999999] transition-[background-color,color,transform,opacity] duration-150 hover:bg-[#262626] hover:text-white active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-30"
                    title={canRedoEditor ? 'Redo Last Modification' : 'No Modifications to Redo'}
                    aria-label="Redo"
                  >
                    <Redo2 className="h-4 w-4" />
                  </button>
                </div>


              </div>

              <StageZoomControls
                zoom={viewportZoom}
                onZoomChange={updateViewportZoom}
                panEnabled={panEnabled}
                onPanEnabledChange={setPanEnabled}
              />
                {/* DOWNLOAD DROPDOWN BUTTON */}
                <div className="relative hidden lg:block" ref={downloadMenuRef}>
                  <button
                    type="button"
                    disabled={!selected?.resultUrl || isDownloading || isWorkspaceBusy}
                    onClick={() => {
                      if (!selected?.resultUrl || isDownloading || isWorkspaceBusy) return;
                      setDownloadMenuOpen((prev) => !prev);
                    }}
                    aria-expanded={downloadMenuOpen}
                    className="h-10 px-4 sm:px-5 rounded-[12px] bg-white hover:bg-[#ededed] active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed text-black font-medium text-[13px] leading-none tracking-[-0.13px] transition-[transform,background-color,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] flex items-center gap-1.5 cursor-pointer"
                  >
                    <DownloadIcon className="h-3.5 w-3.5" />
                    <span>{isDownloading ? (t.common.loading || 'Rendering') : 'Download'}</span>
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-150 ${downloadMenuOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {downloadMenuOpen && !isWorkspaceBusy && (
                    <div className="absolute left-1/2 top-full z-[100] mt-1.5 w-56 -translate-x-1/2 origin-top rounded-[15px] bg-[#26262e]/95 border border-[#454552] shadow-[0_20px_50px_rgba(0,0,0,0.75)] ring-1 ring-white/10 backdrop-blur-md p-1.5 flex flex-col gap-0.5 text-xs font-medium">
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
                            setDownloadFormat(format);
                            setDownloadMenuOpen(false);
                            if (selected) download(selected, format);
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>
            </div>
          </div>

          {/* THE UNIFIED STAGE (NO DUPLICATE IMAGES!) — flexes to the
              column height so the dock below always stays in view */}
          <div className="relative w-full lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
            <BGComparator
              job={selected}
              activeTab={activeTab}
              cutoutTool={cutoutTool}
              brushSize={brushSize}
              backgroundStyle={selectedBg.style}
              customBgColor={customBgColor || selectedBg.gradient?.css || selectedBg.fill || undefined}
              customBgImage={customBgImage}
              subjectBgBlur={subjectBgBlur}
              bgBlur={bgBlur}
              bgDarken={bgDarken}
              adjustments={adjustments}
              effects={effects}
              isCompareMode={isCompareMode}
              rotation={rotation}
              cropRatio={fabricEditMode === 'crop' ? fabricCropRatioDraft : cropRatio}
              fabricEditMode={fabricEditMode}
              fabricEditorRef={fabricEditorRef}
              cropTarget={cropTarget}
              cropZoom={cropZoom}
              subjectTransform={subjectTransform}
              onCropTargetChange={setCropTarget}
              onCropZoomChange={setCropZoom}
              onRotationChange={setRotation}
              onFabricCropRatioChange={setFabricCropRatioDraft}
              onApplyTransform={(tf) => {
                recordEditorEdit();
                setSubjectTransform(tf);
                setFabricEditMode(null);
                setFabricDirty(false);
                setActiveTab('cutout');
              }}
              onFabricEditApply={handleFabricEditApply}
              onFabricEditCancel={() => {
                setSubjectTransform(savedTransformBeforeEditRef.current);
                setFabricCropRatioDraft(cropRatio);
                setFabricEditMode(null);
                setFabricDirty(false);
                setActiveTab('cutout');
              }}
              viewportZoom={viewportZoom}
              onViewportZoomChange={updateViewportZoom}
              panEnabled={panEnabled}
              onBrushStroke={handleBrushStroke}
              textLayers={textLayers}
              elementLayers={elementLayers}
              designBrush={
                activeTab === 'draw'
                  ? {
                      brush: activeBrush,
                      color: brushColor,
                      width: brushWidth,
                      mode: brushMode,
                    }
                  : null
              }
              onDesignStroke={commitBrushStroke}
              onDesignErase={eraseBrushAt}
              selectedLayerId={selectedLayerId}
              onRetry={() => {
                if (selected) {
                  processJob(selected, selected.model || bgModelKey);
                }
              }}
              onSelectLayer={handleSelectLayer}
              onUpdateTextLayerPosition={(id, x, y) => updateTextLayer(id, { x, y })}
              onUpdateElementLayerPosition={(id, x, y) => updateElementLayer(id, { x, y })}
              onUpdateTextLayer={(id, changes) => updateTextLayer(id, changes)}
              onDeleteLayer={deleteLayer}
              onArtboardSizeChange={(w, h) => {
                artboardDisplaySizeRef.current = { width: w, height: h };
              }}
            />
          </div>

          {/* BOTTOM THUMBNAIL DOCK */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="z-20 flex w-full shrink-0 items-center justify-center py-0.5"
          >
            <div className="mx-auto flex w-fit max-w-full items-center gap-3 overflow-x-auto overflow-y-hidden px-4 pb-2 pt-1">
              <button
                type="button"
                onClick={onOpenPicker}
                className="flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center rounded-[15px] border border-[#262626] bg-[#141414] text-2xl font-light text-[#999999] transition-[background-color,border-color,color,transform] duration-150 hover:border-[#363636] hover:bg-[#1c1c1c] hover:text-white active:scale-[0.97] lg:h-[68px] lg:w-[68px]"
                title="Add Image to Workspace"
                aria-label="Add image to workspace"
              >
                <span aria-hidden="true">+</span>
              </button>
              {jobs.map((job) => {
                const isSelected = selected?.id === job.id;
                return (
                  <div
                    key={job.id}
                    className="group relative h-14 w-14 shrink-0 lg:h-[68px] lg:w-[68px]"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(job.id)}
                      aria-label={`Select ${job.name}`}
                      aria-pressed={isSelected}
                      className={`h-full w-full cursor-pointer overflow-hidden rounded-[15px] border transition-[opacity,border-color,box-shadow,transform] duration-150 active:scale-[0.97] ${isSelected
                        ? 'border-[#0099ff] shadow-[0_0_0_1px_rgba(0,153,255,0.45)]'
                        : 'border-[#262626] opacity-70 hover:opacity-100'
                        }`}
                    >
                      <img
                        src={job.resultUrl || job.sourceUrl}
                        alt={job.name}
                        loading="lazy"
                        decoding="async"
                        width={56}
                        height={56}
                        className="h-full w-full rounded-[14px] object-cover bg-[#141414]"
                      />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeJob(job.id);
                      }}
                      className="absolute -right-1.5 -top-1 z-20 flex h-5 w-5 scale-90 items-center justify-center rounded-full border border-[#262626] bg-[#141414] text-xs font-bold text-white/80 opacity-0 shadow-md transition-[opacity,transform,background-color,color] duration-150 group-hover:scale-100 group-hover:opacity-100 hover:bg-[#ff5577] hover:text-white focus:scale-100 focus:opacity-100"
                      title="Delete Image"
                      aria-label={`Remove ${job.name}`}
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </div>

        {/* ========================================================================= */}
        {/* SETTINGS PANEL: DESKTOP RIGHT COLUMN + MOBILE RESPONSIVE POPUP DRAWER */}
        {/* ========================================================================= */}
        <div
          className={`pw-scale bgremove-settings-column ${mobileSheetOpen
              ? 'fixed inset-x-0 bottom-0 z-50 flex max-h-[82dvh] flex-col p-3 shadow-[0_-12px_40px_rgba(0,0,0,0.8)] lg:sticky lg:left-auto lg:right-auto lg:bottom-auto lg:z-auto lg:max-h-none lg:bg-transparent lg:p-0 lg:shadow-none'
              : 'hidden lg:flex lg:sticky lg:left-auto lg:right-auto lg:bottom-auto lg:z-auto lg:max-h-none lg:rounded-none lg:border-none lg:bg-transparent lg:p-0 lg:shadow-none'
            }`}
        >
          {/* BIG FLOATING OUTSIDE CLOSE BUTTON (MATCHING USER SCREENSHOT) */}
          {mobileSheetOpen && (
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              className="lg:hidden absolute -top-14 right-4 z-50 flex h-12 w-12 items-center justify-center rounded-full bg-white text-black shadow-[0_8px_30px_rgba(0,0,0,0.5)] transition hover:bg-[#ededed] active:scale-95 cursor-pointer"
              aria-label="Close settings"
              title="Close"
            >
              <X className="h-6 w-6 text-black" strokeWidth={2.4} />
            </button>
          )}

          <div className="flex max-h-[calc(82dvh-1.5rem)] flex-col overflow-hidden rounded-[24px] bg-[#101012] shadow-[0_16px_40px_rgba(0,0,0,0.75)] lg:max-h-[var(--px-workspace-column-height)]">
            {/* PANEL HEADER — actions row; the tab pills live in the left rail below */}
            <div className="shrink-0 px-[18px] pb-2 pt-3 lg:pt-4">
              <div
                className="mx-auto mb-3 h-1 w-10 cursor-pointer rounded-full bg-[#2c2c30] transition-colors hover:bg-[#3a3a40] lg:hidden"
                onClick={() => setMobileSheetOpen(false)}
              />
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Eraser className="h-5 w-5 shrink-0 text-[#60a5fa]" />
                  <div className="truncate text-[16px] font-medium leading-[22px] tracking-[-0.01em] text-[#60a5fa]">BG Remover</div>
                </div>
                {/* Header actions: sound toggle + reset, ghost-only */}
                <div className="mt-1.5 flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={handleToggleSound}
                    title={soundOn ? 'Sound chime enabled (click to mute)' : 'Sound chime muted (click to enable)'}
                    aria-label="Toggle sound effect"
                    className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 ${soundOn ? 'text-white' : 'text-[#9a9aa0]'}`}
                  >
                    {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                  </button>

                  <button
                    type="button"
                    onClick={handleResetPanelSettings}
                    disabled={isWorkspaceBusy || isPanelAtDefaults}
                    title="Reset panel controls to their defaults"
                    className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2 text-[13px] text-[#9a9aa0] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex min-h-0 flex-1">
              {/* LEFT TAB RAIL — vertical pills (Cutout default = current menu) */}
              <div role="group" aria-label="Panel menus" className="hidden w-[68px] shrink-0 flex-col gap-3 px-1.5 pb-3 pt-1 lg:flex">
                {([
                  { id: 'cutout' as TabType, label: 'Cutout', Icon: Scissors },
                  { id: 'background' as TabType, label: 'Backdrop', Icon: ImageIcon },
                  { id: 'effects' as TabType, label: 'Effects', Icon: SlidersHorizontal },
                  { id: 'adjust' as TabType, label: 'Crop', Icon: CropIcon },
                ]).map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={isActive}
                      disabled={isWorkspaceBusy}
                      onClick={() => selectPanelTab(tab.id)}
                      className="group flex w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[10px] px-1 py-1 text-[12px] leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <span className={`grid h-11 w-11 place-items-center rounded-[12px] transition-colors ${isActive ? 'bg-white' : 'bg-transparent group-hover:bg-[#1b1b1e]'}`}>
                        <tab.Icon className={`h-5 w-5 shrink-0 ${isActive ? 'text-black' : 'text-[#8e8e94]'}`} />
                      </span>
                      <span className={`truncate ${isActive ? 'font-medium text-white' : 'text-[#9a9aa0] group-hover:text-white'}`}>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
            {/* ACTIVE TAB CONTENT — inset well on the outer card (scrollable on all screens) */}
            <div className={`${activeTab === 'background' ? 'bgremove-settings-scroll' : '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden'} ml-1 mr-3 mb-3 flex-1 min-h-[220px] overflow-y-auto overscroll-contain rounded-[18px] bg-[#0a0a0c] p-2.5 lg:min-h-0 ${isWorkspaceBusy ? 'cursor-not-allowed' : ''}`}>
              <div
                aria-disabled={isWorkspaceBusy || undefined}
                onClickCapture={(e) => {
                  if (isWorkspaceBusy) {
                    e.preventDefault();
                    e.stopPropagation();
                  }
                }}
                onPointerDownCapture={(e) => {
                  if (isWorkspaceBusy) {
                    e.preventDefault();
                    e.stopPropagation();
                  }
                }}
                onKeyDownCapture={(e) => {
                  if (isWorkspaceBusy) {
                    e.preventDefault();
                    e.stopPropagation();
                  }
                }}
                className={`${isWorkspaceBusy ? 'pointer-events-none opacity-45 select-none' : ''} transition-opacity duration-200`}
              >
              <AnimatePresence mode="wait">
                {/* TAB 1: CUTOUT */}
                {activeTab === 'cutout' && (
                  <motion.div
                    key="tab-cutout"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="flex flex-col gap-2"
                  >
                    {/* DIABLO OPTION & STATUS */}
                    {diabloOptionControl}

                    {/* Erase / Restore — one Tune-height segmented row, active = grey fill */}
                    <div className="grid shrink-0 grid-cols-2 gap-1 rounded-[10px] bg-[#1b1b1e] p-1">
                      <button
                        type="button"
                        onClick={() => setCutoutTool('erase')}
                        aria-pressed={cutoutTool === 'erase'}
                        className={`h-[36px] cursor-pointer rounded-[8px] text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:opacity-30 ${cutoutTool === 'erase' ? 'bg-[#ef4444] text-white' : 'text-[#9a9aa0] hover:text-white'}`}
                      >
                        Erase
                      </button>
                      <button
                        type="button"
                        onClick={() => setCutoutTool('restore')}
                        aria-pressed={cutoutTool === 'restore'}
                        className={`h-[36px] cursor-pointer rounded-[8px] text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:opacity-30 ${cutoutTool === 'restore' ? 'bg-[#22c55e] text-black' : 'text-[#9a9aa0] hover:text-white'}`}
                      >
                        Restore
                      </button>
                    </div>

                    {/* BRUSH SIZE SLIDER */}
                    {(cutoutTool === 'erase' || cutoutTool === 'restore') && (
                      <TuneSlider
                        id="cutout-brush-size"
                        label="Brush size"
                        value={brushSize}
                        min={10}
                        max={120}
                        valueLabel={`${brushSize}px`}
                        onChange={setBrushSize}
                      />
                    )}

                  </motion.div>
                )}

                {activeTab === 'background' && (
                  <motion.div
                    key="tab-bg"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="flex flex-col gap-2"
                  >
                    {/* Sub-tab switcher — one Tune-height segmented row */}
                    <div className="grid shrink-0 grid-cols-2 gap-1 rounded-[10px] bg-[#1b1b1e] p-1">
                      <button
                        type="button"
                        onClick={() => setBgSubTab('photo')}
                        aria-pressed={bgSubTab === 'photo'}
                        className={`h-[36px] cursor-pointer rounded-[8px] text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:opacity-30 ${bgSubTab === 'photo' ? 'bg-[#333339] text-white' : 'text-[#9a9aa0] hover:text-white'}`}
                      >
                        Photos
                      </button>
                      <button
                        type="button"
                        onClick={() => setBgSubTab('color')}
                        aria-pressed={bgSubTab === 'color'}
                        className={`h-[36px] cursor-pointer rounded-[8px] text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:opacity-30 ${bgSubTab === 'color' ? 'bg-[#333339] text-white' : 'text-[#9a9aa0] hover:text-white'}`}
                      >
                        Colors
                      </button>
                    </div>

                    {bgSubTab === 'photo' && (
                      <div className="flex flex-col gap-2">
                        <input
                          ref={bgFileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleCustomBgImageUpload}
                          className="hidden"
                        />
                        <TuneSwitchRow
                          label="Blur background"
                          checked={subjectBgBlur > 0}
                          onToggle={() => {
                            recordEditorEdit();
                            if (subjectBgBlur > 0) {
                              setSubjectBgBlur(0);
                            } else {
                              setSubjectBgBlur(12);
                              setSelectedBg(COLOR_PRESETS[0]);
                              setCustomBgImage(undefined);
                              setCustomBgColor(undefined);
                            }
                          }}
                        />
                        {subjectBgBlur > 0 && (
                          <TuneSlider
                            id="subject-background-blur"
                            label="Blur intensity"
                            value={subjectBgBlur}
                            min={1}
                            max={30}
                            valueLabel={`${subjectBgBlur}px`}
                            onPointerDown={recordEditorEdit}
                            onChange={setSubjectBgBlur}
                          />
                        )}

                        <div role="group" aria-label="Photos">
                          <div className="grid grid-cols-4 gap-2">
                            <button
                              type="button"
                              onClick={() => bgFileInputRef.current?.click()}
                              className="group flex aspect-square flex-col items-center justify-center gap-0.5 rounded-[10px] border border-dashed border-white/10 bg-transparent text-[#9a9aa0] transition-colors duration-150 hover:border-white/30 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
                              aria-label="Upload a backdrop photo"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                            {PHOTO_PRESETS.map((photo) => (
                              <button
                                key={photo.id}
                                type="button"
                                aria-label={`Use ${photo.label} backdrop`}
                                title={photo.label}
                                onClick={() => {
                                  recordEditorEdit();
                                  setCustomBgImage(photo.url);
                                  setCustomBgColor(undefined);
                                  setSubjectBgBlur(0);
                                }}
                                className={`group relative aspect-square overflow-hidden rounded-[10px] border-2 bg-[#141414] transition-[border-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 ${customBgImage === photo.url
                                  ? 'border-white ring-2 ring-white/15'
                                  : 'border-transparent hover:border-white/30'
                                  }`}
                              >
                                <img
                                  src={photo.url}
                                  alt={photo.label}
                                  loading="lazy"
                                  decoding="async"
                                  className="h-full w-full object-cover transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-105 select-none"
                                  style={{ imageRendering: 'auto' }}
                                />
                              </button>
                            ))}
                          </div>
                        </div>

                        {customBgImage && (
                          <>
                            <TuneSlider
                              id="backdrop-bg-blur"
                              label="Background Blur"
                              value={bgBlur}
                              min={0}
                              max={25}
                              valueLabel={`${bgBlur}px`}
                              onPointerDown={recordEditorEdit}
                              onChange={setBgBlur}
                            />
                            <TuneSlider
                              id="backdrop-bg-darken"
                              label="Darken Overlay"
                              value={bgDarken}
                              min={0}
                              max={80}
                              valueLabel={`${bgDarken}%`}
                              onPointerDown={recordEditorEdit}
                              onChange={setBgDarken}
                            />
                            <button
                              type="button"
                              onClick={() => { recordEditorEdit(); setCustomBgImage(undefined); }}
                              className="flex h-[46px] w-full shrink-0 cursor-pointer items-center rounded-[10px] bg-[#1b1b1e] px-3 text-left text-[14px] text-[#d6d6da] transition-colors hover:bg-[#202024] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
                            >
                              Clear photo
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {bgSubTab === 'color' && (
                      <>
                        {/* 1. SOLID COLORS — well scrolls as one, no nested scrollers/headings */}
                        <div role="group" aria-label="Solid colors" className="grid grid-cols-4 gap-2">
                            {/* 1a. Transparent preset */}
                            <button
                              key={COLOR_PRESETS[0].id}
                              type="button"
                              title={COLOR_PRESETS[0].label}
                              aria-label={`Use ${COLOR_PRESETS[0].label} backdrop`}
                              aria-pressed={selectedBg.id === COLOR_PRESETS[0].id && !customBgColor && !customBgImage}
                              onClick={() => {
                                recordEditorEdit();
                                setSelectedBg(COLOR_PRESETS[0]);
                                setCustomBgColor(undefined);
                                setCustomBgImage(undefined);
                                setSubjectBgBlur(0);
                              }}
                              className={`relative aspect-square rounded-[10px] border-2 transition-[border-color,box-shadow] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 ${selectedBg.id === COLOR_PRESETS[0].id && !customBgColor && !customBgImage
                                  ? 'border-white ring-2 ring-white/15'
                                  : 'border-transparent hover:border-white/30'
                                }`}
                            >
                              <span
                                className={`absolute inset-0 rounded-[8px] border border-white/10 ${COLOR_PRESETS[0].style || ''}`}
                              />
                              <svg className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                <path fillRule="evenodd" clipRule="evenodd" d="M12 3C7.02944 3 3 7.02944 3 12C3 16.9706 7.02944 21 12 21C16.9706 21 21 16.9706 21 12C21 7.02944 16.9706 3 12 3ZM5 12C5 8.13401 8.13401 5 12 5C13.5725 5 15.0239 5.51851 16.1925 6.39389L6.39389 16.1925C5.51851 15.0239 5 13.5725 5 12ZM7.80819 17.6067C8.97671 18.4817 10.4278 19 12 19C15.866 19 19 15.866 19 12C19 10.4278 18.4817 8.97671 17.6067 7.80819L7.80819 17.6067Z" fill="currentColor" />
                              </svg>
                            </button>

                            {/* 1b. Custom Color Picker */}
                            <div className="relative">
                              <div
                                className={`relative aspect-square w-full overflow-hidden rounded-[10px] border-2 transition-[border-color,box-shadow] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 ${customBgColor ? 'border-white ring-2 ring-white/15' : 'border-white/10 hover:border-white/30'
                                  }`}
                              >
                                <span
                                  className="absolute inset-0 rounded-[8px]"
                                  style={{
                                    background: customBgColor || 'linear-gradient(135deg, #f72585 0%, #7b2ff7 22%, #247bff 44%, #00c9a7 66%, #ffb703 84%, #f72585 100%)',
                                  }}
                                />
                                <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-xl font-medium text-white drop-shadow">
                                  +
                                </span>
                                <input
                                  type="color"
                                  value={customBgColor || '#ffffff'}
                                  onChange={(event) => {
                                    recordEditorEdit();
                                    setCustomBgColor(event.target.value);
                                    setCustomBgImage(undefined);
                                    setSubjectBgBlur(0);
                                  }}
                                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                                  aria-label="Open custom backdrop color picker"
                                  title="Pick custom color"
                                />
                              </div>
                            </div>

                            {/* 1c. All Other Solid Colors */}
                            {COLOR_PRESETS.slice(1).map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                title={preset.label}
                                aria-label={`Use ${preset.label} backdrop`}
                                aria-pressed={selectedBg.id === preset.id && !customBgColor && !customBgImage}
                                onClick={() => {
                                  recordEditorEdit();
                                  setSelectedBg(preset);
                                  setCustomBgColor(undefined);
                                  setCustomBgImage(undefined);
                                  setSubjectBgBlur(0);
                                }}
                                className={`relative aspect-square rounded-[10px] border-2 transition-[border-color,box-shadow] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 ${selectedBg.id === preset.id && !customBgColor && !customBgImage
                                    ? 'border-white ring-2 ring-white/15'
                                    : 'border-transparent hover:border-white/30'
                                  }`}
                              >
                                <span
                                  className={`absolute inset-0 rounded-[8px] border border-white/10 ${preset.style || ''}`}
                                  style={preset.fill ? { backgroundColor: preset.fill } : {}}
                                />
                              </button>
                            ))}
                        </div>

                        {/* 2. GRADIENT COLORS */}
                        <div role="group" aria-label="Gradient colors" className="grid grid-cols-4 gap-2">
                            {GRADIENT_PRESETS.map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                title={preset.label}
                                aria-label={`Use ${preset.label} backdrop gradient`}
                                aria-pressed={selectedBg.id === preset.id && !customBgColor && !customBgImage}
                                onClick={() => {
                                  recordEditorEdit();
                                  setSelectedBg(preset);
                                  setCustomBgColor(undefined);
                                  setCustomBgImage(undefined);
                                  setSubjectBgBlur(0);
                                }}
                                className={`relative aspect-square rounded-[10px] border-2 transition-[border-color,box-shadow] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 ${selectedBg.id === preset.id && !customBgColor && !customBgImage
                                    ? 'border-white ring-2 ring-white/15'
                                    : 'border-transparent hover:border-white/30'
                                  }`}
                              >
                                <span
                                  className="absolute inset-0 rounded-[8px] border border-white/10 shadow-inner"
                                  style={{ background: preset.gradient?.css }}
                                />
                              </button>
                            ))}
                        </div>
                      </>
                    )}
                  </motion.div>
                )}


                {activeTab === 'effects' && (
                  <motion.div
                    key="tab-effects"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="flex flex-col gap-2"
                  >
                    {/* 1. SOFT DROP SHADOW */}
                    <TuneSwitchRow
                      label="Shadow"
                      checked={effects.shadow}
                      onToggle={() => {
                        recordEditorEdit();
                        setEffects((prev) => ({ ...prev, shadow: !prev.shadow }));
                      }}
                    />
                    {effects.shadow && (
                      <>
                        <TuneSlider
                          id="effect-shadow-blur"
                          label="Shadow Blur"
                          value={effects.shadowBlur}
                          min={5}
                          max={40}
                          valueLabel={`${effects.shadowBlur}px`}
                          onPointerDown={recordEditorEdit}
                          onChange={(value) => setEffects((prev) => ({ ...prev, shadowBlur: value }))}
                        />
                        <TuneSlider
                          id="effect-shadow-offset-y"
                          label="Offset Y"
                          value={effects.shadowOffsetY ?? 14}
                          min={0}
                          max={35}
                          valueLabel={`${effects.shadowOffsetY ?? 14}px`}
                          onPointerDown={recordEditorEdit}
                          onChange={(value) => setEffects((prev) => ({ ...prev, shadowOffsetY: value }))}
                        />
                      </>
                    )}

                    {/* 2. EDGE STROKE / STICKER */}
                    <TuneSwitchRow
                      label="Stroke"
                      checked={effects.stroke}
                      onToggle={() => {
                        recordEditorEdit();
                        setEffects((prev) => ({ ...prev, stroke: !prev.stroke }));
                      }}
                    />
                    {effects.stroke && (
                      <>
                        <TuneSlider
                          id="effect-stroke-width"
                          label="Stroke Width"
                          value={effects.strokeWidth}
                          min={2}
                          max={16}
                          valueLabel={`${effects.strokeWidth}px`}
                          onPointerDown={recordEditorEdit}
                          onChange={(value) => setEffects((prev) => ({ ...prev, strokeWidth: value }))}
                        />

                        {/* Stroke Color — Tune row, swatch at right */}
                        <div className="relative flex h-[46px] shrink-0 items-center justify-between rounded-[10px] bg-[#1b1b1e] px-4">
                            <input
                              ref={strokeColorInputRef}
                              id="effect-stroke-color"
                              type="color"
                              value={effects.strokeColor || '#ffffff'}
                              onChange={(event) => {
                                recordEditorEdit();
                                setEffects((prev) => ({ ...prev, strokeColor: event.target.value }));
                              }}
                              style={{
                                position: 'absolute',
                                left: '0px',
                                top: '0px',
                                width: '32px',
                                height: '32px',
                                opacity: 0,
                                pointerEvents: 'none',
                                zIndex: 0,
                              }}
                              aria-label="Open custom stroke color picker"
                              tabIndex={-1}
                            />

                            <label
                              htmlFor="effect-stroke-color"
                              onClick={handleOpenStrokeColorPicker}
                              className="cursor-pointer select-none text-[14px] leading-none text-[#d6d6da]"
                            >
                              Stroke Color
                            </label>
                            <div className="flex items-center gap-2.5">
                              <label
                                htmlFor="effect-stroke-color"
                                onClick={handleOpenStrokeColorPicker}
                                className="cursor-pointer text-[13px] uppercase tabular-nums text-[#9a9aa0] transition-colors hover:text-white"
                                title="Click to pick custom stroke color"
                              >
                                {effects.strokeColor || '#ffffff'}
                              </label>

                              <label
                                htmlFor="effect-stroke-color"
                                onClick={handleOpenStrokeColorPicker}
                                className={`relative block h-7 w-7 cursor-pointer overflow-hidden rounded-[8px] border-2 transition-[border-color,box-shadow] focus-within:ring-2 focus-within:ring-white/25 ${effects.strokeColor
                                  ? 'border-white ring-2 ring-white/15'
                                  : 'border-white/10'
                                  }`}
                                title="Open stroke color picker"
                                aria-label="Open custom stroke color picker"
                              >
                                <span
                                  className="absolute inset-0 rounded-[6px]"
                                  style={{
                                    background:
                                      'linear-gradient(135deg, #f72585 0%, #7b2ff7 22%, #247bff 44%, #00c9a7 66%, #ffb703 84%, #f72585 100%)',
                                  }}
                                />
                                <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-lg font-medium text-white drop-shadow">
                                  +
                                </span>
                              </label>
                            </div>
                        </div>
                      </>
                    )}

                    {/* 3. IMAGE ADJUSTMENTS — Tune rows, no section heading/divider */}
                    <TuneSlider
                      id="adjust-brightness"
                      label="Brightness"
                      value={adjustments.brightness}
                      min={50}
                      max={150}
                      valueLabel={`${adjustments.brightness}%`}
                      onPointerDown={recordEditorEdit}
                      onChange={(value) => setAdjustments((prev) => ({ ...prev, brightness: value }))}
                    />
                    <TuneSlider
                      id="adjust-contrast"
                      label="Contrast"
                      value={adjustments.contrast}
                      min={50}
                      max={150}
                      valueLabel={`${adjustments.contrast}%`}
                      onPointerDown={recordEditorEdit}
                      onChange={(value) => setAdjustments((prev) => ({ ...prev, contrast: value }))}
                    />
                    <TuneSlider
                      id="adjust-saturation"
                      label="Saturation"
                      value={adjustments.saturation}
                      min={0}
                      max={200}
                      valueLabel={`${adjustments.saturation}%`}
                      onPointerDown={recordEditorEdit}
                      onChange={(value) => setAdjustments((prev) => ({ ...prev, saturation: value }))}
                    />
                    <TuneSlider
                      id="adjust-blur"
                      label="Blur / Soften"
                      value={adjustments.blur}
                      min={0}
                      max={15}
                      valueLabel={`${adjustments.blur}px`}
                      onPointerDown={recordEditorEdit}
                      onChange={(value) => setAdjustments((prev) => ({ ...prev, blur: value }))}
                    />
                  </motion.div>
                )}


                {activeTab === 'adjust' && (
                  <motion.div
                    key="tab-adjust"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="flex flex-col gap-2"
                  >
                    {/* Transform / Crop — one Tune-height segmented row */}
                    <div className="grid shrink-0 grid-cols-2 gap-1 rounded-[10px] bg-[#1b1b1e] p-1">
                      <button
                        type="button"
                        onClick={() => {
                          recordEditorEdit();
                          savedTransformBeforeEditRef.current = subjectTransform;
                          setFabricDirty(false);
                          setFabricEditMode('transform');
                          setPanEnabled(false);
                        }}
                        aria-pressed={(fabricEditMode ?? 'crop') === 'transform'}
                        className={`flex h-[36px] cursor-pointer items-center justify-center gap-2 rounded-[8px] text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:opacity-30 ${(fabricEditMode ?? 'crop') === 'transform' ? 'bg-[#333339] text-white' : 'text-[#9a9aa0] hover:text-white'}`}
                      >
                        <Move className="h-3.5 w-3.5" /><span>Transform</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { recordEditorEdit(); setFabricCropRatioDraft(cropRatio); setCropRotationDraft(0); setFabricDirty(false); setFabricEditMode('crop'); setPanEnabled(false); }}
                        aria-pressed={(fabricEditMode ?? 'crop') === 'crop'}
                        className={`flex h-[36px] cursor-pointer items-center justify-center gap-2 rounded-[8px] text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:opacity-30 ${(fabricEditMode ?? 'crop') === 'crop' ? 'bg-[#333339] text-white' : 'text-[#9a9aa0] hover:text-white'}`}
                      >
                        <CropIcon className="h-3.5 w-3.5" /><span>Crop</span>
                      </button>
                    </div>

                    {fabricEditMode === 'transform' ? (
                      /* TRANSFORM SECTION UI - FREEFORM */
                      <div className="flex flex-col gap-2">
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => { recordEditorEdit(); setFabricDirty(true); fabricEditorRef.current?.flipX(); }}
                            title="Mirror horizontal"
                            className="flex h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-[#1b1b1e] px-2.5 text-[14px] text-[#c9c9cd] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
                          >
                            <FlipHorizontal className="h-4 w-4 shrink-0 text-[#8e8e94]" />
                            <span>Mirror</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => { recordEditorEdit(); setFabricDirty(true); fabricEditorRef.current?.flipY(); }}
                            title="UpDown vertical"
                            className="flex h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-[#1b1b1e] px-2.5 text-[14px] text-[#c9c9cd] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
                          >
                            <FlipVertical className="h-4 w-4 shrink-0 text-[#8e8e94]" />
                            <span>Flip</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => { recordEditorEdit(); setFabricDirty(true); fabricEditorRef.current?.resetTransform(); }}
                            title="Reset transform"
                            className="flex h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-[#1b1b1e] px-2.5 text-[14px] text-[#c9c9cd] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
                          >
                            <RotateCcw className="h-4 w-4 shrink-0 text-[#8e8e94]" />
                            <span>Reset</span>
                          </button>
                        </div>

                        {/* ACTION BUTTONS — only after an actual change */}
                        {fabricDirty ? (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={handleFabricSidebarCancel}
                            className="group flex h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-[#1b1b1e] px-3 text-[14px] text-[#c9c9cd] transition-colors hover:bg-[#ef4444] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
                          >
                            <X className="h-4 w-4 shrink-0 text-[#8e8e94] transition-colors group-hover:text-white" />
                            <span>Cancel</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleFabricSidebarApply}
                            className="flex h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-[#3d3d44] px-3 text-[13px] text-white transition-colors hover:bg-white hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
                          >
                            <Check className="h-4 w-4 shrink-0" />
                            <span>Apply</span>
                          </button>
                        </div>
                        ) : null}
                      </div>
                    ) : (
                      /* CROP SECTION UI - FREEFORM */
                      <div className="flex flex-col gap-2">
                        {/* CROP TARGET: CROP FRAME VS MOVE IMAGE — segmented Tune row */}
                        <div className="grid shrink-0 grid-cols-2 gap-1 rounded-[10px] bg-[#1b1b1e] p-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (cropTarget !== 'frame') setFabricDirty(true);
                              setCropTarget('frame');
                              fabricEditorRef.current?.selectCropFrame();
                            }}
                            aria-pressed={cropTarget === 'frame'}
                            className={`flex h-[36px] cursor-pointer items-center justify-center rounded-[8px] text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:opacity-30 ${cropTarget === 'frame' ? 'bg-[#333339] text-white' : 'text-[#9a9aa0] hover:text-white'}`}
                          >
                            <span>Crop frame</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (cropTarget !== 'image') setFabricDirty(true);
                              setCropTarget('image');
                              fabricEditorRef.current?.selectCropImage();
                            }}
                            aria-pressed={cropTarget === 'image'}
                            className={`flex h-[36px] cursor-pointer items-center justify-center rounded-[8px] text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:opacity-30 ${cropTarget === 'image' ? 'bg-[#333339] text-white' : 'text-[#9a9aa0] hover:text-white'}`}
                          >
                            <span>Move image</span>
                          </button>
                        </div>

                        {/* CROP ZOOM SLIDER — value is the reset */}
                        <TuneSlider
                          id="crop-zoom"
                          label="Zoom"
                          value={cropZoom}
                          min={50}
                          max={200}
                          valueLabel={`${cropZoom}%`}
                          onChange={(val) => {
                            setFabricDirty(true);
                            setCropZoom(val);
                            fabricEditorRef.current?.setCropZoom(val);
                          }}
                          onReset={() => {
                            if (cropZoom !== 100) setFabricDirty(true);
                            setCropZoom(100);
                            fabricEditorRef.current?.setCropZoom(100);
                          }}
                        />

                        {/* ASPECT RATIO — segmented Tune row */}
                        <div className="grid shrink-0 grid-cols-5 gap-1 rounded-[10px] bg-[#1b1b1e] p-1">
                          {(['free', '1:1', '4:5', '16:9', '9:16'] as const).map((ratio) => (
                            <button
                              key={ratio}
                              type="button"
                              onClick={() => {
                                if (ratio !== fabricCropRatioDraft) setFabricDirty(true);
                                recordEditorEdit();
                                setFabricCropRatioDraft(ratio);
                                setCropRatio(ratio);
                              }}
                              aria-pressed={fabricCropRatioDraft === ratio}
                              className={`h-[36px] cursor-pointer rounded-[8px] text-center text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 disabled:opacity-30 ${fabricCropRatioDraft === ratio ? 'bg-[#333339] text-white' : 'text-[#9a9aa0] hover:text-white'}`}
                            >
                              {ratio === 'free' ? 'Free' : ratio}
                            </button>
                          ))}
                        </div>

                        {/* ROTATE SLIDER — value is the reset */}
                        <TuneSlider
                          id="crop-rotate"
                          label="Rotate"
                          value={cropRotationDraft}
                          min={-180}
                          max={180}
                          step={1}
                          valueLabel={`${cropRotationDraft}°`}
                          onPointerDown={recordEditorEdit}
                          onChange={(angle) => {
                            setFabricDirty(true);
                            setCropRotationDraft(angle);
                            fabricEditorRef.current?.setRotation(angle);
                          }}
                          onReset={() => {
                            if (cropRotationDraft !== 0) setFabricDirty(true);
                            recordEditorEdit();
                            setCropRotationDraft(0);
                            fabricEditorRef.current?.setRotation(0);
                          }}
                        />

                        {/* ACTION BUTTONS (CANCEL & DONE) — only after an actual change */}
                        {fabricDirty ? (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={handleFabricSidebarCancel}
                            className="group flex h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-[#1b1b1e] px-3 text-[14px] text-[#c9c9cd] transition-colors hover:bg-[#ef4444] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
                          >
                            <X className="h-4 w-4 shrink-0 text-[#8e8e94] transition-colors group-hover:text-white" />
                            <span>Cancel</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleFabricSidebarApply}
                            className="flex h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-[#3d3d44] px-3 text-[13px] text-white transition-colors hover:bg-white hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
                          >
                            <Check className="h-4 w-4 shrink-0" />
                            <span>Done</span>
                          </button>
                        </div>
                        ) : null}
                      </div>
                    )}
                  </motion.div>
                )}


                </AnimatePresence>
              </div>
            </div>

            {/* Re-run cutout — fixed pinned at the panel bottom on every menu */}
            <div className="shrink-0 pl-1 pr-3 pb-3">
              <button
                type="button"
                disabled={isWorkspaceBusy || isDownloading}
                onClick={() => { if (selected && !isWorkspaceBusy && !isDownloading) processJob(selected); }}
                className="flex h-[46px] w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-white px-4 text-[14px] font-medium text-black transition-colors hover:bg-[#ededed] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:pointer-events-none disabled:opacity-40"
              >
                <RotateCcw className="h-4 w-4 shrink-0" />
                <span>Re-run cutout</span>
              </button>
            </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MOBILE BACKDROP FOR FEATURE BOTTOM SHEET */}
      {mobileSheetOpen && (
        <div
          onClick={() => setMobileSheetOpen(false)}
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs lg:hidden transition-opacity duration-300"
          aria-hidden="true"
        />
      )}

      {/* ========================================================================= */}
      {/* MOBILE BOTTOM NAVIGATION BAR (IMAGE 2 UI REFERENCE) */}
      {/* ========================================================================= */}
      <div
        style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom, 0px))' }}
        className="fixed bottom-0 left-0 right-0 z-40 bg-[#0E1015]/98 border-t border-white/10 shadow-[0_-8px_30px_rgba(0,0,0,0.7)] backdrop-blur-2xl lg:hidden px-3 pt-2 flex items-center justify-between gap-1"
      >
        {/* PRIMARY DOWNLOAD BUTTON (IMAGE 2 UI REFERENCE) */}
        <div className="relative shrink-0 pr-2 border-r border-[#262626]" ref={mobileDownloadMenuRef}>
          <button
            type="button"
            disabled={!selected?.resultUrl || isDownloading || isWorkspaceBusy}
            onClick={() => {
              if (!selected?.resultUrl || isDownloading || isWorkspaceBusy) return;
              setMobileDownloadOpen((prev) => !prev);
            }}
            className="flex flex-col items-center justify-center gap-1 group cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <div className="h-10 w-10 rounded-full bg-white group-hover:bg-[#ededed] text-black flex items-center justify-center shadow-lg transition-[transform,background-color] duration-150 active:scale-95">
              <DownloadIcon className="h-4 w-4" />
            </div>
            <span className="text-[10px] font-medium text-white">
              {isDownloading ? 'Rendering' : 'Download'}
            </span>
          </button>

          {/* MOBILE DOWNLOAD POPUP - FIXED HIGH Z-INDEX TO NEVER BE CLIPPED */}
          {mobileDownloadOpen && !isWorkspaceBusy && (
            <>
              {/* Tap outside backdrop */}
              <div
                className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-[1px]"
                onClick={() => setMobileDownloadOpen(false)}
              />
              <div className="fixed bottom-20 left-3 w-60 origin-bottom-left rounded-[15px] bg-[#141414] border border-[#262626] shadow-[0_16px_50px_rgba(0,0,0,0.9)] p-1.5 z-[70] flex flex-col gap-0.5 text-xs font-medium">
                <div className="px-2.5 py-1 text-[10px] font-medium text-[#999999] uppercase tracking-wider">
                  Select Format
                </div>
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
                    className="px-2.5 hover:bg-[#1c1c1c] active:bg-[#262626]"
                    onSelect={(format) => {
                      setMobileDownloadOpen(false);
                      if (selected) download(selected, format);
                    }}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* FEATURE TABS: BACKGROUND, CUTOUT, CROP, EFFECTS */}
        <div className="flex min-w-0 flex-1 items-center justify-around gap-0.5 sm:gap-3">
          {[
            { id: 'background' as TabType, subTab: undefined, label: 'Background', Icon: ImageIcon },
            { id: 'cutout' as TabType, subTab: undefined, label: 'Cutout', Icon: Scissors },
            { id: 'adjust' as TabType, subTab: undefined, label: 'Crop', Icon: CropIcon },
            { id: 'effects' as TabType, subTab: undefined, label: 'Effects', Icon: Sparkles },
          ].map((tab) => {
            const isActive = activeTab === tab.id && (!tab.subTab || designSubTab === tab.subTab) && mobileSheetOpen;
            return (
              <button
                key={tab.id}
                type="button"
                disabled={isWorkspaceBusy}
                onClick={() => selectFeature(tab.id, tab.subTab)}
                className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 py-1 px-0.5 rounded-xl transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${isActive ? 'text-white' : 'text-[#999999] hover:text-white'
                  }`}
              >
                <div className={`p-1.5 rounded-full transition-colors ${isActive ? 'bg-[#1c1c1c] text-[#0099ff]' : 'bg-transparent text-[#999999]'}`}>
                  <tab.Icon className="h-4 w-4" />
                </div>
                <span className={`max-w-full truncate text-[9px] tracking-tight sm:text-[10px] ${isActive ? 'font-medium text-white' : 'font-normal text-[#999999]'}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
