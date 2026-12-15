import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Scissors, Image as ImageIcon, Sparkles, SlidersHorizontal, PanelsTopLeft, Columns2, Undo2, Redo2, Download as DownloadIcon, ChevronDown, ChevronLeft, ChevronRight, RotateCcw, RotateCw, Crop as CropIcon, Plus, FlipHorizontal, FlipVertical, Check, X, Upload, Copy, Trash2, Layers, Focus, Zap, Type, Brush, Shapes, MousePointer2, Eraser, FolderOpen, Save, ScanFace, Palette, WandSparkles } from 'lucide-react';
import AiStudioUpload from './ai/AiStudioUpload';
import BGComparator, { ImageAdjustments, ImageEffects } from './BGComparator';
import StageZoomControls from './StageZoomControls';
import type { FabricEditMode, FabricCropRatio, FabricImageEditorHandle, SubjectTransform } from './bgremove/FabricImageEditor';
import { DEFAULT_SUBJECT_TRANSFORM } from './bgremove/FabricImageEditor';
import { makeId, downloadName, formatBytes } from '../lib/bgUtils';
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
import WorkspaceChrome from './workspace/WorkspaceChrome';
import ElementsLibrary from './bgremove/ElementsLibrary';
import type { IconScoutAsset } from './bgremove/IconScoutLibrary';
import type { DepthTextPreset } from './bgremove/ElementShelves';
import type { SignatureResult } from './bgremove/SignaturePad';
import { preloadElementArtwork } from './bgremove/elementArtwork';
import { BRUSHES, type BrushId, type StrokePoint } from './bgremove/elementSpecs';
import LocalProjectsDialog from './workspace/LocalProjectsDialog';
import { readLocalProject, saveLocalProject } from '@/lib/localProjects';
import FaceEnhancerWorkspace from './ai/FaceEnhancerWorkspace';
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

const PHOTO_PRESETS = [
  { id: 'stock-1', label: 'Stock 1', url: '/bgremove/stock/1.webp' },
  { id: 'stock-2', label: 'Stock 2', url: '/bgremove/stock/2.webp' },
  { id: 'stock-3', label: 'Stock 3', url: '/bgremove/stock/3.webp' },
  { id: 'stock-4', label: 'Stock 4', url: '/bgremove/stock/4.webp' },
  { id: 'stock-5', label: 'Stock 5', url: '/bgremove/stock/5.webp' },
  { id: 'stock-6', label: 'Stock 6', url: '/bgremove/stock/6.webp' },
  { id: 'stock-7', label: 'Stock 7', url: '/bgremove/stock/7.webp' },
  { id: 'stock-8', label: 'Stock 8', url: '/bgremove/stock/8.webp' },
  { id: 'stock-9', label: 'Stock 9', url: '/bgremove/stock/9.webp' },
  { id: 'stock-10', label: 'Stock 10', url: '/bgremove/stock/10.webp' },
  { id: 'stock-11', label: 'Stock 11', url: '/bgremove/stock/11.webp' },
  { id: 'stock-12', label: 'Stock 12', url: '/bgremove/stock/12.webp' },
  { id: 'stock-13', label: 'Stock 13', url: '/bgremove/stock/13.webp' },
  { id: 'stock-14', label: 'Stock 14', url: '/bgremove/stock/14.webp' },
  { id: 'stock-15', label: 'Stock 15', url: '/bgremove/stock/15.webp' },
  { id: 'stock-16', label: 'Stock 16', url: '/bgremove/stock/16.webp' },
  { id: 'stock-17', label: 'Stock 17', url: '/bgremove/stock/17.webp' },
  { id: 'stock-18', label: 'Stock 18', url: '/bgremove/stock/18.webp' },
  { id: 'stock-19', label: 'Stock 19', url: '/bgremove/stock/19.webp' },
  { id: 'stock-20', label: 'Stock 20', url: '/bgremove/stock/20.webp' },
];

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
  const [mobileSheetOpen, setMobileSheetOpen] = useState(true);
  const [mobileDownloadOpen, setMobileDownloadOpen] = useState(false);
  const mobileDownloadMenuRef = useRef<HTMLDivElement | null>(null);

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
  const [localProjectsOpen, setLocalProjectsOpen] = useState(false);
  const [inlineAiTool, setInlineAiTool] = useState<InlineAiTool | null>(null);
  const [inlineAiSourceFile, setInlineAiSourceFile] = useState<File | null>(null);
  const [localProjectBusy, setLocalProjectBusy] = useState(false);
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

  async function saveCurrentLocalProject(name: string) {
    if (!selected) throw new Error('Open an image in Cutout Studio before saving a project.');
    let customBackground: Blob | undefined;
    if (customBgImage) {
      try {
        const response = await fetch(customBgImage);
        if (response.ok) customBackground = await response.blob();
      } catch {
        // A missing custom background should not prevent saving the rest of the design.
      }
    }
    const snapshot = captureEditorSnapshot();
    const state: SavedEditorState = {
      editorType: 'cutout',
      selectedBg: snapshot.selectedBg,
      customBgColor: snapshot.customBgColor,
      customBgImage: undefined,
      subjectBgBlur: snapshot.subjectBgBlur,
      bgBlur: snapshot.bgBlur,
      bgDarken: snapshot.bgDarken,
      adjustments: snapshot.adjustments,
      effects: snapshot.effects,
      rotation: snapshot.rotation,
      cropRatio: snapshot.cropRatio,
      customCanvasSize: snapshot.customCanvasSize,
      textLayers: snapshot.textLayers,
      elementLayers: snapshot.elementLayers,
      selectedLayerId: snapshot.selectedLayerId,
      subjectTransform: snapshot.subjectTransform,
    };
    await saveLocalProject({
      id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : makeId(),
      name,
      sourceName: selected.name,
      updatedAt: Date.now(),
      hasResult: Boolean(selected.resultBlob),
      source: selected.file,
      result: selected.resultBlob || undefined,
      customBackground,
      state,
    });
    addToast('success', 'Project saved in this browser.');
  }

  async function openLocalProject(projectId: string) {
    setLocalProjectBusy(true);
    try {
      const project = await readLocalProject<SavedEditorState>(projectId);
      if (!project) throw new Error('This local project could not be found. It may have been cleared from browser storage.');
      const file = new File([project.source], project.sourceName, { type: project.source.type || 'image/png' });
      const id = makeId();
      const resultUrl = project.result ? URL.createObjectURL(project.result) : null;
      const customBackgroundUrl = project.customBackground ? URL.createObjectURL(project.customBackground) : undefined;
      const snapshot: EditorSnapshot = {
        ...project.state,
        customBgImage: customBackgroundUrl,
        selectedJobId: id,
        resultBlob: project.result || null,
      };
      pendingProjectRestoreRef.current = { jobId: id, snapshot };
      const job: BGJob = {
        id,
        file,
        name: project.sourceName,
        sourceUrl: URL.createObjectURL(file),
        resultUrl,
        resultBlob: project.result || null,
        status: project.result ? 'done' : 'ready',
        progress: 100,
        message: project.result ? 'Saved project reopened' : 'Saved project reopened; ready to process',
      };
      setJobs((current) => [...current, job]);
      setSelectedId(id);
      setActiveTab('design');
      setDesignSubTab('layers');
      setMobileSheetOpen(true);
      addToast('success', `Opened “${project.name}” from this browser.`);
    } finally {
      setLocalProjectBusy(false);
    }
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
    setFabricEditMode('transform');
  }

  function handleFabricSidebarApply() {
    if (fabricEditorRef.current) {
      fabricEditorRef.current.apply();
    }
  }

  function handleFabricSidebarCancel() {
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
    addToast('info', wasCrop ? 'Crop cancelled' : 'Transform cancelled');
  }

  // -------------------------------------------------------------
  // HIGH-RESOLUTION COMPOSITE EXPORT (BACKGROUND + CUTOUT + DESIGN)
  // -------------------------------------------------------------
  async function download(job: BGJob, format: 'png' | 'webp' | 'jpeg' = 'png') {
    if (!job?.resultUrl) return;
    setIsDownloading(true);
    addToast('info', 'Rendering full composite artwork...');

    try {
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
    <div className="flex flex-col gap-2">
      {bgModelKey === 'diablo' ? (
        /* State 3: Diablo is active */
        <div className="rounded-[15px] border border-[#262626] bg-[#1c1c1c] p-3.5 shadow-sm flex flex-col gap-2.5 transition-colors">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-[10px] bg-[#141414] text-white border border-[#262626] shrink-0">
                <Focus className="h-4 w-4 text-[#0099ff]" />
              </div>
              <div>
                <span className="text-xs font-medium text-white tracking-tight block">Diablo Model Active</span>
                <span className="text-[11px] text-[#999999] block">Studio-grade edge matting</span>
              </div>
            </div>
            <span className="shrink-0 flex items-center gap-1 rounded-full bg-[#141414] border border-[#262626] px-2.5 py-0.5 text-[10px] font-medium text-[#22c55e]">
              Active
            </span>
          </div>

          <p className="text-[12px] text-[#999999] leading-relaxed">
            High-precision neural matting is active, capturing intricate hair, fur, and complex transparent edge details.
          </p>

          <button
            type="button"
            onClick={() => handleModelSwitch('chopper')}
            disabled={isWorkspaceBusy || isDownloading}
            className="w-full py-2.5 px-3 rounded-full border border-[#262626] bg-[#141414] hover:bg-[#242424] active:scale-[0.97] text-white font-medium text-xs transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Zap className="h-3.5 w-3.5 text-[#0099ff] shrink-0" />
            <span>Switch back to Chopper (Fast)</span>
          </button>
        </div>
      ) : (
        /* State 2: Chopper succeeded - offer Diablo */
        <div className="rounded-[15px] border border-[#262626] bg-[#1c1c1c] p-3.5 shadow-sm flex flex-col gap-2.5 transition-colors">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-white">
                <span>Need cleaner hair or complex edges?</span>
              </div>
              <p className="text-[11.5px] text-[#999999] mt-0.5 leading-relaxed">
                Try Diablo model for studio-grade edge matting on complex portraits, fur & translucent edges.
              </p>
            </div>
            {isDiabloCached && (
              <span className="shrink-0 flex items-center gap-1 rounded-full bg-[#141414] border border-[#262626] px-2 py-0.5 text-[10px] font-medium text-[#22c55e]">
                <Check className="h-3 w-3" />
                <span>Downloaded & ready offline</span>
              </span>
            )}
          </div>

          {isDiabloCached ? (
            /* Diablo is already cached - instant switch without download warnings or delays */
            <button
              type="button"
              onClick={() => handleModelSwitch('diablo')}
              disabled={isWorkspaceBusy || isDownloading}
              className="group relative overflow-hidden w-full py-2.5 px-3 rounded-full border border-[#262626] bg-[#141414] hover:border-[#0099ff]/70 hover:bg-[#111c28] hover:shadow-[0_0_24px_rgba(0,153,255,0.24),inset_0_1px_0_rgba(255,255,255,0.08)] hover:-translate-y-[1px] active:scale-[0.97] active:translate-y-0 text-white font-medium text-xs transition-[transform,background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#0099ff]/20 to-transparent transition-transform duration-500 ease-out group-hover:translate-x-full group-disabled:hidden"
              />
              <Focus className="relative z-10 h-4 w-4 text-[#0099ff] shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:text-[#38bdf8]" />
              <span className="relative z-10">{t.bgRemove.refineDiablo}</span>
            </button>
          ) : showDiabloConfirm ? (
            /* Diablo not cached & user clicked Try Diablo - explicit confirmation card */
            <div className="rounded-[12px] border border-[#262626] bg-[#141414] p-3 flex flex-col gap-2.5">
              <div className="flex items-center gap-2 text-white text-xs font-medium">
                <div className="flex h-5 w-5 items-center justify-center rounded-md bg-[#1c1c1c] text-[#0099ff] border border-[#262626] shrink-0">
                  <Focus className="h-3 w-3" />
                </div>
                <span>High-Precision Studio Model</span>
              </div>
              <p className="text-[11.5px] text-[#999999] leading-relaxed">
                Diablo is a high-precision model requiring a one-time download (~220 MB) that will be cached offline in your browser. Processing takes slightly longer but delivers maximum edge fidelity for hair and complex outlines.
              </p>
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowDiabloConfirm(false);
                    handleModelSwitch('diablo');
                  }}
                  disabled={isWorkspaceBusy || isDownloading}
                  className="group relative overflow-hidden flex-1 py-2 px-3 rounded-full bg-white hover:bg-[#f4f9ff] hover:shadow-[0_0_22px_rgba(0,153,255,0.38)] hover:-translate-y-[1px] active:scale-[0.97] active:translate-y-0 text-black font-medium text-xs transition-[transform,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#0099ff]/20 to-transparent transition-transform duration-500 ease-out group-hover:translate-x-full group-disabled:hidden"
                  />
                  <Focus className="relative z-10 h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:text-[#0077cc]" />
                  <span className="relative z-10">{t.bgRemove.refineDiablo}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDiabloConfirm(false)}
                  className="py-2 px-3 rounded-full border border-[#262626] bg-[#1c1c1c] hover:bg-[#262626] active:scale-[0.97] text-white font-medium text-xs transition-[transform,background-color] duration-150 cursor-pointer"
                >
                  {t.common.cancel}
                </button>
              </div>
            </div>
          ) : (
            /* Diablo not cached & confirmation closed - offer Try Diablo */
            <button
              type="button"
              onClick={() => setShowDiabloConfirm(true)}
              disabled={isWorkspaceBusy || isDownloading}
              className="group relative overflow-hidden w-full py-2.5 px-3 rounded-full border border-[#262626] bg-[#141414] hover:border-[#0099ff]/70 hover:bg-[#111c28] hover:shadow-[0_0_24px_rgba(0,153,255,0.24),inset_0_1px_0_rgba(255,255,255,0.08)] hover:-translate-y-[1px] active:scale-[0.97] active:translate-y-0 text-white font-medium text-xs transition-[transform,background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#0099ff]/20 to-transparent transition-transform duration-500 ease-out group-hover:translate-x-full group-disabled:hidden"
              />
              <Focus className="relative z-10 h-4 w-4 text-[#0099ff] shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:text-[#38bdf8]" />
              <span className="relative z-10">{t.bgRemove.refineDiablo}</span>
            </button>
          )}
        </div>
      )}
    </div>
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
        savedTransformBeforeEditRef.current = subjectTransform;
        setFabricEditMode('transform');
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
    <div className="flex w-full flex-col items-stretch gap-2 pb-24 lg:pb-6">
      {inlineAiTool && selected && (
        <div className="fixed inset-0 z-[120] overflow-y-auto bg-[#090909] text-white">
          <button
            type="button"
            onClick={() => { setInlineAiTool(null); setInlineAiSourceFile(null); }}
            aria-label="Close AI tool and return to the canvas"
            className="fixed right-3 top-3 z-[130] grid h-9 w-9 place-items-center rounded-full border border-[#333] bg-[#17181e] text-white/75 shadow-lg transition hover:bg-[#26272e] hover:text-white"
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
      {/* Shared workspace chrome: switch tools, send the cutout onward, share */}
      <div className="w-full">
        <WorkspaceChrome
          workspace="bg_remove"
          image={{
            fileName: selected?.name || 'cutout.png',
            url: selected?.resultUrl || selected?.sourceUrl || null,
            blob: selected?.resultBlob || null,
          }}
          slides={jobs
            .filter((job) => Boolean(job.resultUrl))
            .map((job) => ({
              id: job.id,
              label: job.name,
              src: job.resultUrl as string,
            }))}
        >
          <button
            type="button"
            onClick={() => setLocalProjectsOpen(true)}
            aria-label="Open or save local projects"
            title="Local projects"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#262626] bg-[#141414] px-3 text-[11px] font-medium text-white/75 transition hover:border-[#3a3a3a] hover:bg-[#1c1c1c] hover:text-white"
          >
            <FolderOpen size={13} />
            <span className="hidden sm:inline">Projects</span>
          </button>
          <button
            type="button"
            disabled={!selected || isWorkspaceBusy}
            onClick={() => setLocalProjectsOpen(true)}
            aria-label="Save current design"
            title="Save this design on this device"
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-3 text-[11px] font-semibold text-black transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Save size={13} />
            <span className="hidden sm:inline">Save</span>
          </button>
        </WorkspaceChrome>
      </div>
      <LocalProjectsDialog
        open={localProjectsOpen}
        canSave={Boolean(selected)}
        busy={localProjectBusy || isWorkspaceBusy}
        onClose={() => setLocalProjectsOpen(false)}
        onSave={saveCurrentLocalProject}
        onOpen={openLocalProject}
      />
      {/* ========================================================================= */}
      {/* 1. TOP FLOATING NAVBAR / TOOLBAR PILL - DESKTOP ONLY */}
      {/* ========================================================================= */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
        className="hidden lg:flex sticky top-[58px] z-50 mx-auto w-fit max-w-full items-center justify-between gap-3 rounded-[14px] border border-[#303039] bg-[#17181e]/95 px-3 py-2 text-white shadow-[0_12px_36px_rgba(0,0,0,0.35)] backdrop-blur-2xl"
      >
        {/* CONTEXTUAL ACTIONS: COMPARE, HISTORY + EXPORT */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <span className="px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/40">Edit image</span>
          <div className="hidden sm:block w-px h-5 bg-[#303039]" />

          {/* COMPARE SPLIT TOGGLE [|] */}
          <button
            type="button"
            disabled={isWorkspaceBusy}
            onClick={() => {
              if (isWorkspaceBusy) return;
              setIsCompareMode((prev) => !prev);
            }}
            className={`p-2 rounded-full transition-[background-color,color,transform,box-shadow,opacity] duration-150 active:scale-[0.97] cursor-pointer flex items-center justify-center disabled:opacity-35 disabled:cursor-not-allowed disabled:active:scale-100 ${isCompareMode
              ? 'bg-white text-black shadow-md'
              : 'text-[#999999] hover:text-white hover:bg-[#1c1c1c] disabled:hover:bg-transparent disabled:hover:text-[#999999]'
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
            className="p-2 rounded-full text-[#999999] hover:text-white hover:bg-[#1c1c1c] active:scale-[0.97] disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[#999999] transition-[background-color,color,transform] duration-150 flex items-center justify-center cursor-pointer"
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
            className="p-2 rounded-full text-[#999999] hover:text-white hover:bg-[#1c1c1c] active:scale-[0.97] disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[#999999] transition-[background-color,color,transform] duration-150 flex items-center justify-center cursor-pointer"
            title={canRedoEditor ? 'Redo Last Modification' : 'No Modifications to Redo'}
            aria-label="Redo"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          {/* DOWNLOAD DROPDOWN BUTTON */}
          <div className="relative" ref={downloadMenuRef}>
            <button
              type="button"
              disabled={!selected?.resultUrl || isDownloading || isWorkspaceBusy}
              onClick={() => {
                if (!selected?.resultUrl || isDownloading || isWorkspaceBusy) return;
                setDownloadMenuOpen((prev) => !prev);
              }}
              aria-expanded={downloadMenuOpen}
              className="px-4 sm:px-5 py-2 rounded-full bg-white hover:bg-[#ededed] active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed text-black font-medium text-[13px] tracking-[-0.13px] transition-[transform,background-color,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] flex items-center gap-1.5 cursor-pointer"
            >
              <DownloadIcon className="h-3.5 w-3.5" />
              <span>{isDownloading ? (t.common.loading || 'Rendering') : (t.common.download || 'Download')}</span>
              <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-150 ${downloadMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {downloadMenuOpen && !isWorkspaceBusy && (
              <div className="absolute right-0 mt-2 w-48 origin-top-right rounded-[15px] bg-[#141414] border border-[#262626] shadow-[0_16px_40px_rgba(0,0,0,0.6)] p-1.5 z-50 flex flex-col gap-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setDownloadFormat('png');
                    setDownloadMenuOpen(false);
                    if (selected) download(selected, 'png');
                  }}
                  className="px-3 py-2 rounded-[10px] text-left hover:bg-[#1c1c1c] text-white transition-colors flex items-center justify-between cursor-pointer"
                >
                  <span>PNG Image</span>
                  <span className="text-[10px] font-mono text-[#0099ff] font-medium">HD</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDownloadFormat('webp');
                    setDownloadMenuOpen(false);
                    if (selected) download(selected, 'webp');
                  }}
                  className="px-3 py-2 rounded-[10px] text-left hover:bg-[#1c1c1c] text-white transition-colors flex items-center justify-between cursor-pointer"
                >
                  <span>WebP Format</span>
                  <span className="text-[10px] font-mono text-[#999999]">Web</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDownloadFormat('jpeg');
                    setDownloadMenuOpen(false);
                    if (selected) download(selected, 'jpeg');
                  }}
                  className="px-3 py-2 rounded-[10px] text-left hover:bg-[#1c1c1c] text-white transition-colors flex items-center justify-between cursor-pointer"
                >
                  <span>JPG Photo</span>
                  <span className="text-[10px] font-mono text-[#999999]">Solid</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {/* ========================================================================= */}
      {/* 1b. MOBILE TOP TOOLBAR (IMAGE 2 UI REFERENCE) */}
      {/* ========================================================================= */}
      <div className="flex lg:hidden w-full items-center justify-between px-3.5 py-2 bg-[#141414]/95 border border-[#262626] rounded-[15px] shadow-lg backdrop-blur-xl z-20">
        <span className="min-w-0 max-w-[45%] truncate px-1 text-[11px] font-medium text-white/65">{selected?.name || 'Untitled image'}</span>

        {/* Right: Compare, Undo, Redo */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={isWorkspaceBusy}
            onClick={() => {
              if (isWorkspaceBusy) return;
              setIsCompareMode((prev) => !prev);
            }}
            className={`p-2 rounded-full transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${isCompareMode
                ? 'bg-white text-black shadow-md'
                : 'text-[#999999] hover:text-white hover:bg-[#1c1c1c]'
              }`}
            title="Toggle Compare"
            aria-label="Toggle Compare"
          >
            <Columns2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={isWorkspaceBusy || !canUndoEditor}
            onClick={() => {
              if (isWorkspaceBusy) return;
              undoEditorEdit();
            }}
            className="p-2 rounded-full text-[#999999] hover:text-white hover:bg-[#1c1c1c] disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
            title="Undo"
            aria-label="Undo"
          >
            <Undo2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={isWorkspaceBusy || !canRedoEditor}
            onClick={() => {
              if (isWorkspaceBusy) return;
              redoEditorEdit();
            }}
            className="p-2 rounded-full text-[#999999] hover:text-white hover:bg-[#1c1c1c] disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
            title="Redo"
            aria-label="Redo"
          >
            <Redo2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className={`bgremove-workspace-grid ${mobileSheetOpen ? 'panel-open' : 'panel-closed'}`}>

        {/* Left feature rail. Grouped so image repair and design live apart. */}
        <nav className="bgremove-feature-rail hidden lg:flex" aria-label="Image editing tools">
          {(
            [
              {
                group: 'Image',
                items: [
                  { id: 'cutout' as TabType, subTab: undefined, label: 'Cutout', Icon: MousePointer2 },
                  { id: 'background' as TabType, subTab: undefined, label: 'Background', Icon: ImageIcon },
                  { id: 'adjust' as TabType, subTab: undefined, label: 'Adjust', Icon: SlidersHorizontal },
                  { id: 'effects' as TabType, subTab: undefined, label: 'Effects', Icon: Sparkles },
                ],
              },
              {
                group: 'Design',
                items: [
                  { id: 'design' as TabType, subTab: 'text' as DesignSubTab, label: 'Text', Icon: Type },
                  { id: 'design' as TabType, subTab: 'elements' as DesignSubTab, label: 'Elements', Icon: Shapes },
                  { id: 'design' as TabType, subTab: 'layers' as DesignSubTab, label: 'Layers', Icon: Layers },
                ],
              },
              {
                group: 'Draw',
                items: [
                  { id: 'draw' as TabType, subTab: undefined, label: 'Brushes', Icon: Brush },
                ],
              },
            ]
          ).map(({ group, items }) => (
            <div key={group} className="flex w-full flex-col items-center">
              <span className="w-full px-1 pb-0.5 pt-1.5 text-center text-[8px] font-semibold uppercase tracking-[0.14em] text-[#4d4d4d]">
                {group}
              </span>
              {items.map(({ id, subTab, label, Icon }) => {
                const active =
                  activeTab === id &&
                  (id !== 'design' || !subTab || designSubTab === subTab) &&
                  mobileSheetOpen;
                return (
                  <button
                    key={`${id}-${subTab || 'main'}`}
                    type="button"
                    disabled={isWorkspaceBusy}
                    onClick={() => selectFeature(id, subTab)}
                    aria-label={label}
                    aria-pressed={active}
                    title={label}
                    className={`bgremove-feature-button group ${active ? 'is-active' : ''}`}
                  >
                    <span className="bgremove-feature-icon">
                      <Icon size={19} strokeWidth={active ? 2.2 : 1.8} />
                    </span>
                    <span className="bgremove-feature-label">{label}</span>
                  </button>
                );
              })}
            </div>
          ))}
          <div className="flex w-full flex-col items-center">
            <span className="w-full px-1 pb-0.5 pt-1.5 text-center text-[8px] font-semibold uppercase tracking-[0.14em] text-[#4d4d4d]">AI</span>
            {([
              { id: 'upscaler' as const, label: 'Upscale', Icon: Sparkles },
              { id: 'face-enhancer' as const, label: 'Face restore', Icon: ScanFace },
              { id: 'object-remover' as const, label: 'Object remove', Icon: WandSparkles },
              { id: 'photo-colorizer' as const, label: 'Colorize', Icon: Palette },
            ]).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                disabled={!selected || isWorkspaceBusy}
                onClick={() => openInlineAiTool(id)}
                aria-label={label}
                aria-pressed={inlineAiTool === id}
                title={label}
                className={`bgremove-feature-button group ${inlineAiTool === id ? 'is-active' : ''}`}
              >
                <span className="bgremove-feature-icon"><Icon size={19} strokeWidth={inlineAiTool === id ? 2.2 : 1.8} /></span>
                <span className="bgremove-feature-label">{label}</span>
              </button>
            ))}
          </div>
          <span className="bgremove-feature-divider" />
          <button
            type="button"
            onClick={() => onOpenPicker()}
            aria-label="Upload images"
            title="Uploads"
            className="bgremove-feature-button mt-auto"
          >
            <span className="bgremove-feature-icon"><Upload size={18} /></span>
            <span className="bgremove-feature-label">Uploads</span>
          </button>
        </nav>

        <div className="bgremove-canvas-column">
          {/* STAGE HEADER BAR */}
          <div className="flex w-full flex-wrap items-center justify-between gap-3 px-2 pt-2 pb-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono px-3 py-1.5 rounded-full bg-[#141414] text-white border border-[#262626] font-medium truncate max-w-xs">
                {selected?.name || 'Untitled Image'}
              </span>
              {selected?.status === 'done' && (
                <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-[#141414] text-[#22c55e] border border-[#262626] font-medium">
                  {t.modelLoading?.cleanCutout || '✓ Clean Cutout'}{selected.model ? ` · ${BG_MODELS[selected.model].label}` : ''}{(() => {
                    const ms = selected.elapsedMs;
                    if (!ms || ms <= 0) return '';
                    const totalSeconds = ms / 1000;
                    if (totalSeconds < 60) return ` · ${totalSeconds.toFixed(1)}s`;
                    const minutes = Math.floor(totalSeconds / 60);
                    const seconds = Math.round(totalSeconds % 60);
                    return ` · ${minutes}m ${seconds}s`;
                  })()}
                </span>
              )}
              {selected?.status === 'ready' && (
                <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-[#141414] text-[#0099ff] border border-[#262626] font-medium">
                  {t.modelLoading?.removingBg || '◆ Removing background…'}
                </span>
              )}
            </div>
            <StageZoomControls
              zoom={viewportZoom}
              onZoomChange={updateViewportZoom}
              panEnabled={panEnabled}
              onPanEnabledChange={setPanEnabled}
            />
          </div>

          <div className="flex gap-2 overflow-x-auto px-2 pt-2 lg:hidden" aria-label="AI image tools">
            {([
              { id: 'upscaler' as const, label: 'Upscale', Icon: Sparkles },
              { id: 'face-enhancer' as const, label: 'Face restore', Icon: ScanFace },
              { id: 'object-remover' as const, label: 'Remove object', Icon: WandSparkles },
              { id: 'photo-colorizer' as const, label: 'Colorize', Icon: Palette },
            ]).map(({ id, label, Icon }) => <button key={id} type="button" disabled={!selected || isWorkspaceBusy} onClick={() => openInlineAiTool(id)} className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-[#303039] bg-[#17181e] px-3 text-[11px] font-medium text-white/75 hover:border-[#0099ff]/50 hover:text-white disabled:opacity-40"><Icon size={14} />{label}</button>)}
          </div>

          {/* THE UNIFIED STAGE (NO DUPLICATE IMAGES!) */}
          <div className="w-full relative">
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
                addToast('success', 'Subject transform applied!');
              }}
              onFabricEditApply={handleFabricEditApply}
              onFabricEditCancel={() => {
                setSubjectTransform(savedTransformBeforeEditRef.current);
                setFabricCropRatioDraft(cropRatio);
                setFabricEditMode(null);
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
            className="z-20 flex w-full items-center justify-center py-2"
          >
            <div className="mx-auto flex w-fit max-w-full items-center gap-3 overflow-x-auto px-4 pb-2 pt-3">
              <button
                type="button"
                onClick={onOpenPicker}
                className="flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center rounded-[15px] border border-[#262626] bg-[#141414] text-2xl font-light text-[#999999] transition-[background-color,border-color,color,transform] duration-150 hover:border-[#363636] hover:bg-[#1c1c1c] hover:text-white active:scale-[0.97]"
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
                    className="group relative h-14 w-14 shrink-0"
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
                      className="absolute -right-1.5 -top-1.5 z-20 flex h-5 w-5 scale-90 items-center justify-center rounded-full border border-[#262626] bg-[#141414] text-xs font-bold text-white/80 opacity-0 shadow-md transition-[opacity,transform,background-color,color] duration-150 group-hover:scale-100 group-hover:opacity-100 hover:bg-[#ff5577] hover:text-white focus:scale-100 focus:opacity-100"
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
          className={`bgremove-settings-column ${mobileSheetOpen
              ? 'fixed inset-x-0 bottom-0 z-50 max-h-[82vh] rounded-t-[24px] border-t border-[#262626] bg-[#141414]/98 p-4 pt-3 shadow-[0_-12px_40px_rgba(0,0,0,0.8)] backdrop-blur-2xl flex flex-col lg:relative lg:inset-auto lg:z-auto lg:max-h-none lg:rounded-none lg:border-none lg:bg-transparent lg:p-0 lg:shadow-none'
              : 'hidden'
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

          <div className="flex max-h-[calc(82vh-2rem)] lg:max-h-[calc(100vh-9rem)] flex-col gap-3 overflow-hidden rounded-[20px] border border-[#262626] bg-[#141414] p-4 shadow-2xl">
            {/* MOBILE SHEET HEADER (DRAG HANDLE + TITLE, HIDDEN ON DESKTOP) */}
            <div className="flex flex-col lg:hidden pb-1.5 border-b border-[#262626] shrink-0">
              <div
                className="mx-auto h-1.5 w-12 rounded-full bg-[#262626] mb-1.5 cursor-pointer hover:bg-[#3a3a3a] transition-colors"
                onClick={() => setMobileSheetOpen(false)}
              />
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-medium text-white uppercase tracking-wider flex items-center gap-1.5">
                  {activeTab === 'cutout'
                    ? 'Cutout Tools'
                    : activeTab === 'background'
                      ? 'Background Options'
                      : activeTab === 'effects'
                        ? 'Effects & Shadows'
                        : activeTab === 'adjust'
                          ? 'Adjust & Transform'
                          : activeTab === 'draw'
                            ? 'Brushes & Drawing'
                            : 'Design & Text Layers'}
                </span>
              </div>
            </div>

            {/* ACTIVE TAB CONTENT (SCROLLABLE ON ALL SCREENS) */}
            <div className={`flex-1 min-h-[220px] max-h-[calc(82vh-7rem)] lg:max-h-[calc(100vh-10rem)] overflow-y-auto overscroll-contain pr-1 scrollbar-thin ${isWorkspaceBusy ? 'cursor-not-allowed' : ''}`}>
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
                className={isWorkspaceBusy ? 'pointer-events-none opacity-45 select-none transition-opacity duration-200' : 'transition-opacity duration-200'}
              >
              <AnimatePresence mode="wait">
                {/* TAB 1: CUTOUT */}
                {activeTab === 'cutout' && (
                  <motion.div
                    key="tab-cutout"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="flex flex-col gap-4 text-xs font-semibold"
                  >
                    {/* DIABLO OPTION & STATUS */}
                    {diabloOptionControl}

                    <div>
                      <span className="text-slate-800 dark:text-white font-bold block mb-1.5">
                        Cutout Tools
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setCutoutTool('erase')}
                          className={`py-2.5 px-2 rounded-full border text-xs font-medium transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.97] flex items-center justify-center gap-1.5 cursor-pointer ${cutoutTool === 'erase'
                            ? 'bg-[#ff5577] border-[#ff5577] text-white'
                            : 'border-[#262626] bg-[#1c1c1c] text-[#999999] hover:text-white hover:border-[#363636]'
                            }`}
                        >
                          <span>✂️</span>
                          <span>Erase</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setCutoutTool('restore')}
                          className={`py-2.5 px-2 rounded-full border text-xs font-medium transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.97] flex items-center justify-center gap-1.5 cursor-pointer ${cutoutTool === 'restore'
                            ? 'bg-[#22c55e] border-[#22c55e] text-black font-semibold'
                            : 'border-[#262626] bg-[#1c1c1c] text-[#999999] hover:text-white hover:border-[#363636]'
                            }`}
                        >
                          <span>✦</span>
                          <span>Restore</span>
                        </button>
                      </div>
                    </div>

                    {/* QUICK SHORTCUT HINT */}
                    <div className="flex items-center gap-2 px-3 py-2 rounded-[12px] bg-[#1c1c1c] border border-[#262626] text-[11px] text-[#999999]">
                      <span className="text-sm shrink-0">💡</span>
                      <span>Zoom in and turn on the hand tool to move the image. You can also hold <kbd className="px-1.5 py-0.5 rounded bg-[#090909] border border-[#262626] font-mono text-[10px] font-medium text-white">Space</kbd> + drag while erasing or restoring.</span>
                    </div>

                    {/* BRUSH SIZE SLIDER */}
                    {(cutoutTool === 'erase' || cutoutTool === 'restore') && (
                      <div className="flex flex-col gap-3 rounded-[15px] border border-[#262626] bg-[#1c1c1c] p-4">
                        <div className="flex items-center justify-between text-white">
                          <span className="font-medium">Brush size</span>
                          <output className="rounded-[8px] bg-[#141414] border border-[#262626] px-2.5 py-1 font-mono text-xs font-medium text-white">{brushSize}px</output>
                        </div>
                        <input
                          type="range"
                          min="10"
                          max="120"
                          value={brushSize}
                          onChange={(e) => setBrushSize(Number(e.target.value))}
                          aria-label="Brush size"
                          className={`h-2 w-full cursor-pointer appearance-none rounded-full bg-[#262626] ${cutoutTool === 'erase' ? 'accent-[#ff5577]' : 'accent-[#22c55e]'}`}
                        />
                        <div className="flex justify-between px-0.5 text-[10px] font-medium text-[#999999]"><span>Fine</span><span>Broad</span></div>
                      </div>
                    )}

                    {/* RESET CUTOUT BUTTON */}
                    <div className="pt-2 flex items-center justify-center">
                      <div className="relative group inline-block">
                        <button
                          type="button"
                          disabled={isWorkspaceBusy || isDownloading}
                          onClick={() => { if (selected && !isWorkspaceBusy && !isDownloading) processJob(selected); }}
                          className="px-4 py-2 rounded-full text-white bg-[#1c1c1c] hover:bg-[#262626] border border-[#262626] text-xs font-medium transition-[background-color,transform] duration-150 active:scale-[0.97] flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed disabled:pointer-events-none cursor-pointer"
                        >
                          <span>↺</span> Re-run AI Cutout
                        </button>

                        {/* Custom Tooltip */}
                        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block bg-[#141414] border border-[#262626] text-white text-[11px] px-2.5 py-1 rounded-[8px] whitespace-nowrap shadow-md pointer-events-none">
                          {isWorkspaceBusy || isDownloading ? 'Processing in progress...' : 'Click to process the AI cutout again'}
                        </span>
                      </div>

                    </div>
                  </motion.div>
                )}

                {/* TAB 2: BACKGROUND */}
                {activeTab === 'background' && (
                  <motion.div
                    key="tab-bg"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="flex flex-col gap-4 text-xs font-semibold"
                  >
                    {/* Sub-tab switcher */}
                    <div className="flex items-center bg-[#090909] p-1 rounded-full border border-[#262626]">
                      <button
                        type="button"
                        onClick={() => setBgSubTab('photo')}
                        className={`flex-1 py-1.5 rounded-full font-medium transition-colors cursor-pointer ${bgSubTab === 'photo'
                          ? 'bg-white text-black font-semibold shadow-sm'
                          : 'text-[#999999] hover:text-white'
                          }`}
                      >
                        📷 Photos
                      </button>
                      <button
                        type="button"
                        onClick={() => setBgSubTab('color')}
                        className={`flex-1 py-1.5 rounded-full font-medium transition-colors cursor-pointer ${bgSubTab === 'color'
                          ? 'bg-white text-black font-semibold shadow-sm'
                          : 'text-[#999999] hover:text-white'
                          }`}
                      >
                        🎨 Colors & Solid
                      </button>
                    </div>

                    {bgSubTab === 'photo' && (
                      <div className="flex flex-col gap-3">
                        <div className="flex flex-col gap-3 rounded-[15px] border border-[#262626] bg-[#1c1c1c] p-3">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={subjectBgBlur > 0}
                            onClick={() => {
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
                            className="flex w-full items-center justify-between gap-3 text-left"
                          >
                            <span className="flex flex-col">
                              <span className="font-medium text-white">Blur original background</span>
                              <span className="text-[10.5px] font-normal text-[#999999]">Keeps the detected subject sharp</span>
                            </span>
                            <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${subjectBgBlur > 0 ? 'bg-[#0099ff]' : 'bg-[#262626]'}`}>
                              <span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${subjectBgBlur > 0 ? 'translate-x-6' : 'translate-x-1'}`} />
                            </span>
                          </button>
                          {subjectBgBlur > 0 && (
                            <div className="flex flex-col gap-2 border-t border-[#262626] pt-3">
                              <div className="flex items-center justify-between text-white">
                                <label htmlFor="subject-background-blur" className="font-medium">Blur intensity</label>
                                <output htmlFor="subject-background-blur" className="font-mono font-medium text-[#0099ff]">{subjectBgBlur}px</output>
                              </div>
                              <input
                                id="subject-background-blur"
                                type="range"
                                min="1"
                                max="30"
                                value={subjectBgBlur}
                                onPointerDown={recordEditorEdit}
                                onChange={(e) => setSubjectBgBlur(Number(e.target.value))}
                                aria-label="Background blur intensity"
                                className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#262626] accent-[#0099ff]"
                              />
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="font-medium text-white">Photo Backdrops</span>
                          <input
                            ref={bgFileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleCustomBgImageUpload}
                            className="hidden"
                          />
                        </div>

                        <div className="max-h-[168px] overflow-y-auto overscroll-contain pr-1">
                          <div className="grid grid-cols-4 gap-2">
                            <button
                              type="button"
                              onClick={() => bgFileInputRef.current?.click()}
                              className="group flex aspect-square flex-col items-center justify-center gap-0.5 rounded-[12px] border border-dashed border-[#262626] bg-[#1c1c1c] text-[#999999] transition-[border-color,color,background-color] duration-150 hover:border-[#0099ff]/60 hover:bg-[#242424] hover:text-white"
                              aria-label="Upload a backdrop photo"
                            >
                              <span className="text-xl font-light leading-none">+</span>
                              <span className="text-[10px] font-medium leading-tight">Add photo</span>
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
                                className={`group relative aspect-square overflow-hidden rounded-[12px] border-2 transition-[border-color,box-shadow] bg-[#141414] ${customBgImage === photo.url
                                  ? 'border-[#0099ff] ring-2 ring-[#0099ff]/20'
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
                          <div className="flex flex-col gap-2.5 pt-1">
                            {/* Background Blur & Darken Overlay Sliders */}
                            <div className="flex flex-col gap-2.5 rounded-[15px] border border-[#262626] bg-[#1c1c1c] p-3">
                              {/* Background Blur */}
                              <div className="flex flex-col gap-1.5">
                                <div className="flex items-center justify-between text-white">
                                  <div className="flex items-center gap-2">
                                    <label htmlFor="backdrop-bg-blur" className="font-medium text-xs text-white">Background Blur</label>
                                  </div>
                                  <output htmlFor="backdrop-bg-blur" className="rounded-[8px] bg-[#141414] border border-[#262626] px-2 py-0.5 font-mono text-[11px] font-medium text-white">{bgBlur}px</output>
                                </div>
                                <input
                                  id="backdrop-bg-blur"
                                  type="range"
                                  min="0"
                                  max="25"
                                  value={bgBlur}
                                  onPointerDown={recordEditorEdit}
                                  onChange={(e) => setBgBlur(Number(e.target.value))}
                                  aria-label="Background Blur"
                                  className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#262626] accent-[#0099ff]"
                                />
                                <div className="flex justify-between px-0.5 text-[10px] font-medium text-[#999999]">
                                  <span>0px</span>
                                  <span>25px</span>
                                </div>
                              </div>

                              {/* Darken Overlay */}
                              <div className="flex flex-col gap-1.5">
                                <div className="flex items-center justify-between text-white">
                                  <div className="flex items-center gap-2">
                                    <label htmlFor="backdrop-bg-darken" className="font-medium text-xs text-white">Darken Overlay</label>
                                  </div>
                                  <output htmlFor="backdrop-bg-darken" className="rounded-[8px] bg-[#141414] border border-[#262626] px-2 py-0.5 font-mono text-[11px] font-medium text-white">{bgDarken}%</output>
                                </div>
                                <input
                                  id="backdrop-bg-darken"
                                  type="range"
                                  min="0"
                                  max="80"
                                  value={bgDarken}
                                  onPointerDown={recordEditorEdit}
                                  onChange={(e) => setBgDarken(Number(e.target.value))}
                                  aria-label="Darken Overlay"
                                  className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#262626] accent-[#0099ff]"
                                />
                                <div className="flex justify-between px-0.5 text-[10px] font-medium text-[#999999]">
                                  <span>0%</span>
                                  <span>80%</span>
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => { recordEditorEdit(); setCustomBgImage(undefined); }}
                              className="w-full py-2 px-3 rounded-full border border-[#ff5577]/35 text-[#ff5577] hover:bg-[#ff5577]/10 active:scale-[0.97] font-medium text-xs transition-[background-color,transform] duration-150 flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              Clear Backdrop Photo
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {bgSubTab === 'color' && (
                      <div className="flex flex-col gap-4">
                        {/* 1. SOLID COLORS SECTION */}
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-white flex items-center gap-1.5">
                              <span></span> Solid colors
                            </span>
                          </div>

                          <div className="grid grid-cols-4 gap-2.5">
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
                              className={`relative aspect-square rounded-[12px] border-2 transition-[border-color,box-shadow] cursor-pointer ${selectedBg.id === COLOR_PRESETS[0].id && !customBgColor && !customBgImage
                                  ? 'border-[#0099ff] ring-2 ring-[#0099ff]/20'
                                  : 'border-transparent hover:border-white/30'
                                }`}
                            >
                              <span
                                className={`absolute inset-0 rounded-[10px] border border-[#262626] ${COLOR_PRESETS[0].style || ''}`}
                              />
                              <svg className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                <path fillRule="evenodd" clipRule="evenodd" d="M12 3C7.02944 3 3 7.02944 3 12C3 16.9706 7.02944 21 12 21C16.9706 21 21 16.9706 21 12C21 7.02944 16.9706 3 12 3ZM5 12C5 8.13401 8.13401 5 12 5C13.5725 5 15.0239 5.51851 16.1925 6.39389L6.39389 16.1925C5.51851 15.0239 5 13.5725 5 12ZM7.80819 17.6067C8.97671 18.4817 10.4278 19 12 19C15.866 19 19 15.866 19 12C19 10.4278 18.4817 8.97671 17.6067 7.80819L7.80819 17.6067Z" fill="currentColor" />
                              </svg>
                            </button>

                            {/* 1b. Custom Color Picker */}
                            <div className="relative">
                              <div
                                className={`relative aspect-square w-full overflow-hidden rounded-[12px] border-2 transition-[border-color,box-shadow] cursor-pointer ${customBgColor ? 'border-[#0099ff] ring-2 ring-[#0099ff]/20' : 'border-[#262626] hover:border-white/30'
                                  }`}
                              >
                                <span
                                  className="absolute inset-0 rounded-[10px]"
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
                                className={`relative aspect-square rounded-[12px] border-2 transition-[border-color,box-shadow] cursor-pointer ${selectedBg.id === preset.id && !customBgColor && !customBgImage
                                    ? 'border-[#0099ff] ring-2 ring-[#0099ff]/20'
                                    : 'border-transparent hover:border-white/30'
                                  }`}
                              >
                                <span
                                  className={`absolute inset-0 rounded-[10px] border border-[#262626] ${preset.style || ''}`}
                                  style={preset.fill ? { backgroundColor: preset.fill } : {}}
                                />
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* 2. GRADIENT COLORS SECTION */}
                        <div className="flex flex-col gap-2 pt-2 border-t border-[#262626]">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-white flex items-center gap-1.5">
                              Gradient Colors
                            </span>
                          </div>

                          <div className="grid grid-cols-4 gap-2.5">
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
                                className={`relative aspect-square rounded-[12px] border-2 transition-[border-color,box-shadow] cursor-pointer ${selectedBg.id === preset.id && !customBgColor && !customBgImage
                                    ? 'border-[#0099ff] ring-2 ring-[#0099ff]/20'
                                    : 'border-transparent hover:border-white/30'
                                  }`}
                              >
                                <span
                                  className="absolute inset-0 rounded-[10px] border border-[#262626] shadow-inner"
                                  style={{ background: preset.gradient?.css }}
                                />
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}

                {/* TAB 3: EFFECTS */}
                {activeTab === 'effects' && (
                  <motion.div
                    key="tab-effects"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="flex flex-col gap-4 text-xs font-semibold"
                  >
                    {/* 1. SOFT DROP SHADOW */}
                    <div className="flex flex-col gap-3 rounded-[15px] border border-[#262626] bg-[#1c1c1c] p-3.5">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={effects.shadow}
                        onClick={() => {
                          recordEditorEdit();
                          setEffects((prev) => ({ ...prev, shadow: !prev.shadow }));
                        }}
                        className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <span className="flex flex-col">
                          <span className="font-medium text-white">Soft Drop Shadow</span>
                          <span className="text-[10.5px] font-normal text-[#999999]">Adds realistic depth and ground shadow</span>
                        </span>
                        <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${effects.shadow ? 'bg-[#0099ff]' : 'bg-[#262626]'}`}>
                          <span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${effects.shadow ? 'translate-x-6' : 'translate-x-1'}`} />
                        </span>
                      </button>

                      {effects.shadow && (
                        <div className="flex flex-col gap-3 border-t border-[#262626] pt-3">
                          {/* Shadow Blur Slider */}
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between text-white">
                              <label htmlFor="effect-shadow-blur" className="font-medium text-xs text-white">Shadow Blur</label>
                              <output htmlFor="effect-shadow-blur" className="rounded-[8px] bg-[#141414] border border-[#262626] px-2 py-0.5 font-mono text-[11px] font-medium text-white">
                                {effects.shadowBlur}px
                              </output>
                            </div>
                            <input
                              id="effect-shadow-blur"
                              type="range"
                              min="5"
                              max="40"
                              value={effects.shadowBlur}
                              onPointerDown={recordEditorEdit}
                              onChange={(e) => setEffects((prev) => ({ ...prev, shadowBlur: Number(e.target.value) }))}
                              aria-label="Shadow Blur"
                              className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#262626] accent-[#0099ff]"
                            />
                            <div className="flex justify-between px-0.5 text-[10px] font-medium text-[#999999]">
                              <span>5px</span>
                              <span>40px</span>
                            </div>
                          </div>

                          {/* Shadow Offset Y Slider */}
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between text-white">
                              <label htmlFor="effect-shadow-offset-y" className="font-medium text-xs text-white">Offset Y</label>
                              <output htmlFor="effect-shadow-offset-y" className="rounded-[8px] bg-[#141414] border border-[#262626] px-2 py-0.5 font-mono text-[11px] font-medium text-white">
                                {effects.shadowOffsetY ?? 14}px
                              </output>
                            </div>
                            <input
                              id="effect-shadow-offset-y"
                              type="range"
                              min="0"
                              max="35"
                              value={effects.shadowOffsetY ?? 14}
                              onPointerDown={recordEditorEdit}
                              onChange={(e) => setEffects((prev) => ({ ...prev, shadowOffsetY: Number(e.target.value) }))}
                              aria-label="Shadow Offset Y"
                              className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#262626] accent-[#0099ff]"
                            />
                            <div className="flex justify-between px-0.5 text-[10px] font-medium text-[#999999]">
                              <span>0px</span>
                              <span>35px</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 2. EDGE STROKE / STICKER */}
                    <div className="flex flex-col gap-3 rounded-[15px] border border-[#262626] bg-[#1c1c1c] p-3.5">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={effects.stroke}
                        onClick={() => {
                          recordEditorEdit();
                          setEffects((prev) => ({ ...prev, stroke: !prev.stroke }));
                        }}
                        className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <span className="flex flex-col">
                          <span className="font-medium text-white">Edge Stroke / Sticker</span>
                          <span className="text-[10.5px] font-normal text-[#999999]">Outlines cutout for sticker look</span>
                        </span>
                        <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${effects.stroke ? 'bg-[#0099ff]' : 'bg-[#262626]'}`}>
                          <span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] ${effects.stroke ? 'translate-x-6' : 'translate-x-1'}`} />
                        </span>
                      </button>

                      {effects.stroke && (
                        <div className="flex flex-col gap-3 border-t border-[#262626] pt-3">
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between text-white">
                              <label htmlFor="effect-stroke-width" className="font-medium text-xs text-white">Stroke Width</label>
                              <output htmlFor="effect-stroke-width" className="rounded-[8px] bg-[#141414] border border-[#262626] px-2 py-0.5 font-mono text-[11px] font-medium text-white">
                                {effects.strokeWidth}px
                              </output>
                            </div>
                            <input
                              id="effect-stroke-width"
                              type="range"
                              min="2"
                              max="16"
                              value={effects.strokeWidth}
                              onPointerDown={recordEditorEdit}
                              onChange={(e) => setEffects((prev) => ({ ...prev, strokeWidth: Number(e.target.value) }))}
                              aria-label="Stroke Width"
                              className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#262626] accent-[#0099ff]"
                            />
                            <div className="flex justify-between px-0.5 text-[10px] font-medium text-[#999999]">
                              <span>2px</span>
                              <span>16px</span>
                            </div>
                          </div>

                          {/* Stroke Color */}
                          <div className="relative flex items-center justify-between pt-1">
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
                              className="font-medium text-xs text-white cursor-pointer select-none"
                            >
                              Stroke Color
                            </label>
                            <div className="flex items-center gap-2">
                              <label
                                htmlFor="effect-stroke-color"
                                onClick={handleOpenStrokeColorPicker}
                                className="rounded-[8px] bg-[#141414] border border-[#262626] px-2 py-0.5 font-mono text-[11px] font-medium text-white uppercase cursor-pointer hover:border-[#363636] transition-colors"
                                title="Click to pick custom stroke color"
                              >
                                {effects.strokeColor || '#ffffff'}
                              </label>

                              <label
                                htmlFor="effect-stroke-color"
                                onClick={handleOpenStrokeColorPicker}
                                className={`relative h-8 w-8 overflow-hidden rounded-[10px] border-2 transition-[border-color,box-shadow] cursor-pointer block ${effects.strokeColor
                                  ? 'border-[#0099ff] ring-2 ring-[#0099ff]/20'
                                  : 'border-[#262626]'
                                  }`}
                                title="Open stroke color picker"
                                aria-label="Open custom stroke color picker"
                              >
                                <span
                                  className="absolute inset-0 rounded-[8px]"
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
                        </div>
                      )}
                    </div>

                    {/* 3. IMAGE ADJUSTMENTS */}
                    <div className="flex flex-col gap-3 rounded-[15px] border border-[#262626] bg-[#1c1c1c] p-3.5">
                      <span className="font-medium text-white">Adjustments</span>

                      {/* Brightness */}
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-white">
                          <label htmlFor="adjust-brightness" className="font-medium text-xs text-white">Brightness</label>
                          <output htmlFor="adjust-brightness" className="rounded-[8px] bg-[#141414] border border-[#262626] px-2 py-0.5 font-mono text-[11px] font-medium text-white">
                            {adjustments.brightness}%
                          </output>
                        </div>
                        <input
                          id="adjust-brightness"
                          type="range"
                          min="50"
                          max="150"
                          value={adjustments.brightness}
                          onPointerDown={recordEditorEdit}
                          onChange={(e) => setAdjustments((prev) => ({ ...prev, brightness: Number(e.target.value) }))}
                          aria-label="Brightness"
                          className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#262626] accent-[#0099ff]"
                        />
                        <div className="flex justify-between px-0.5 text-[10px] font-medium text-[#999999]">
                          <span>50%</span>
                          <span>150%</span>
                        </div>
                      </div>

                      {/* Contrast */}
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-white">
                          <label htmlFor="adjust-contrast" className="font-medium text-xs text-white">Contrast</label>
                          <output htmlFor="adjust-contrast" className="rounded-[8px] bg-[#141414] border border-[#262626] px-2 py-0.5 font-mono text-[11px] font-medium text-white">
                            {adjustments.contrast}%
                          </output>
                        </div>
                        <input
                          id="adjust-contrast"
                          type="range"
                          min="50"
                          max="150"
                          value={adjustments.contrast}
                          onPointerDown={recordEditorEdit}
                          onChange={(e) => setAdjustments((prev) => ({ ...prev, contrast: Number(e.target.value) }))}
                          aria-label="Contrast"
                          className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#262626] accent-[#0099ff]"
                        />
                        <div className="flex justify-between px-0.5 text-[10px] font-medium text-[#999999]">
                          <span>50%</span>
                          <span>150%</span>
                        </div>
                      </div>

                      {/* Saturation */}
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-white">
                          <label htmlFor="adjust-saturation" className="font-medium text-xs text-white">Saturation</label>
                          <output htmlFor="adjust-saturation" className="rounded-[8px] bg-[#141414] border border-[#262626] px-2 py-0.5 font-mono text-[11px] font-medium text-white">
                            {adjustments.saturation}%
                          </output>
                        </div>
                        <input
                          id="adjust-saturation"
                          type="range"
                          min="0"
                          max="200"
                          value={adjustments.saturation}
                          onPointerDown={recordEditorEdit}
                          onChange={(e) => setAdjustments((prev) => ({ ...prev, saturation: Number(e.target.value) }))}
                          aria-label="Saturation"
                          className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#262626] accent-[#0099ff]"
                        />
                        <div className="flex justify-between px-0.5 text-[10px] font-medium text-[#999999]">
                          <span>0%</span>
                          <span>200%</span>
                        </div>
                      </div>

                      {/* Blur / Soften */}
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-white">
                          <label htmlFor="adjust-blur" className="font-medium text-xs text-white">Blur / Soften</label>
                          <output htmlFor="adjust-blur" className="rounded-[8px] bg-[#141414] border border-[#262626] px-2 py-0.5 font-mono text-[11px] font-medium text-white">
                            {adjustments.blur}px
                          </output>
                        </div>
                        <input
                          id="adjust-blur"
                          type="range"
                          min="0"
                          max="15"
                          value={adjustments.blur}
                          onPointerDown={recordEditorEdit}
                          onChange={(e) => setAdjustments((prev) => ({ ...prev, blur: Number(e.target.value) }))}
                          aria-label="Blur / Soften"
                          className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#262626] accent-[#0099ff]"
                        />
                        <div className="flex justify-between px-0.5 text-[10px] font-medium text-[#999999]">
                          <span>0px</span>
                          <span>15px</span>
                        </div>
                      </div>
                    </div>

                    {/* RESET EFFECTS BUTTON */}
                    <button
                      type="button"
                      onClick={() => {
                        recordEditorEdit();
                        setEffects({
                          shadow: false,
                          shadowBlur: 16,
                          shadowOffsetY: 14,
                          shadowOpacity: 50,
                          shadowColor: '#000000',
                          stroke: false,
                          strokeColor: '#ffffff',
                          strokeWidth: 4,
                          glow: false,
                          glowColor: '#0099ff',
                        });
                        setAdjustments({
                          brightness: 100,
                          contrast: 100,
                          saturation: 100,
                          blur: 0,
                        });
                      }}
                      className="w-full py-2.5 px-3 rounded-full border border-[#262626] bg-[#1c1c1c] text-[#ff5577] hover:bg-[#262626] active:scale-[0.97] font-medium text-xs transition-[background-color,transform] duration-150 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>↺</span> Reset Effects
                    </button>
                  </motion.div>
                )}

                {/* TAB 4: TRANSFORM & CROP */}
                {activeTab === 'adjust' && (
                  <motion.div
                    key="tab-adjust"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="flex flex-col gap-3.5 text-xs font-semibold"
                  >
                    <div>
                      <span className="mb-1.5 block font-medium text-white">Subject position</span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            recordEditorEdit();
                            savedTransformBeforeEditRef.current = subjectTransform;
                            setFabricEditMode('transform');
                            setPanEnabled(false);
                          }}
                          aria-pressed={fabricEditMode === 'transform'}
                          className={`flex items-center justify-center gap-2 rounded-full border px-3 py-2.5 text-xs font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] cursor-pointer ${fabricEditMode === 'transform'
                            ? 'border-white bg-white text-black font-semibold shadow-sm'
                            : 'border-[#262626] bg-[#1c1c1c] text-[#999999] hover:text-white'
                            }`}
                        >
                          <span aria-hidden="true">✋</span><span>Transform</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { recordEditorEdit(); setFabricCropRatioDraft(cropRatio); setCropRotationDraft(0); setFabricEditMode('crop'); setPanEnabled(false); }}
                          aria-pressed={fabricEditMode === 'crop'}
                          className={`flex items-center justify-center gap-2 rounded-full border px-3 py-2.5 text-xs font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] cursor-pointer ${fabricEditMode === 'crop'
                            ? 'border-white bg-white text-black font-semibold shadow-sm'
                            : 'border-[#262626] bg-[#1c1c1c] text-[#999999] hover:text-white'
                            }`}
                        >
                          <CropIcon className="h-4 w-4" /><span>Crop</span>
                        </button>
                      </div>
                    </div>

                    {fabricEditMode === 'transform' ? (
                      /* TRANSFORM SECTION UI - FREEFORM */
                      <div className="flex flex-col gap-4 py-1">
                        <div className="flex flex-col gap-2">
                          <span className="font-medium text-white">Transform Tools</span>
                          <div className="grid grid-cols-3 gap-2">
                            <button
                              type="button"
                              onClick={() => { recordEditorEdit(); fabricEditorRef.current?.flipX(); }}
                              title="Mirror horizontal"
                              className="flex items-center justify-center gap-1.5 rounded-full border border-[#262626] bg-[#1c1c1c] px-2.5 py-2.5 text-xs font-medium text-[#999999] transition-[background-color,color,transform] duration-150 hover:bg-[#262626] hover:text-white active:scale-[0.97] cursor-pointer"
                            >
                              <FlipHorizontal className="h-4 w-4" />
                              <span>Mirror</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => { recordEditorEdit(); fabricEditorRef.current?.flipY(); }}
                              title="UpDown vertical"
                              className="flex items-center justify-center gap-1.5 rounded-full border border-[#262626] bg-[#1c1c1c] px-2.5 py-2.5 text-xs font-medium text-[#999999] transition-[background-color,color,transform] duration-150 hover:bg-[#262626] hover:text-white active:scale-[0.97] cursor-pointer"
                            >
                              <FlipVertical className="h-4 w-4" />
                              <span>UpDown</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => { recordEditorEdit(); fabricEditorRef.current?.resetTransform(); }}
                              title="Reset transform"
                              className="flex items-center justify-center gap-1.5 rounded-full border border-[#262626] bg-[#1c1c1c] px-2.5 py-2.5 text-xs font-medium text-[#999999] transition-[background-color,color,transform] duration-150 hover:bg-[#262626] hover:text-white active:scale-[0.97] cursor-pointer"
                            >
                              <RotateCcw className="h-4 w-4" />
                              <span>Reset</span>
                            </button>
                          </div>
                        </div>

                        {/* ACTION BUTTONS */}
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={handleFabricSidebarCancel}
                            className="flex items-center justify-center gap-1.5 rounded-full border border-[#262626] bg-[#1c1c1c] px-3 py-2.5 text-xs font-medium text-[#999999] transition-[background-color,color,transform] duration-150 hover:bg-[#262626] hover:text-white active:scale-[0.97] cursor-pointer"
                          >
                            <X className="h-4 w-4" />
                            <span>Cancel</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleFabricSidebarApply}
                            className="flex items-center justify-center gap-1.5 rounded-full bg-white px-3 py-2.5 text-xs font-medium text-black transition-[background-color,transform] duration-150 hover:bg-[#ededed] active:scale-[0.97] cursor-pointer"
                          >
                            <Check className="h-4 w-4" />
                            <span>Apply Transform</span>
                          </button>
                        </div>
                      </div>
                    ) : fabricEditMode === 'crop' ? (
                      /* CROP SECTION UI - FREEFORM */
                      <div className="flex flex-col gap-4 py-1">
                        {/* CROP TARGET: CROP FRAME VS MOVE IMAGE */}
                        <div className="flex flex-col gap-2">
                          <span className="font-medium text-white">Crop Target</span>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setCropTarget('frame');
                                fabricEditorRef.current?.selectCropFrame();
                              }}
                              aria-pressed={cropTarget === 'frame'}
                              className={`flex items-center justify-center gap-2 rounded-full border px-3 py-2.5 text-xs font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] cursor-pointer ${cropTarget === 'frame'
                                ? 'border-white bg-white text-black font-semibold shadow-sm'
                                : 'border-[#262626] bg-[#1c1c1c] text-[#999999] hover:text-white'
                                }`}
                            >
                              <span>Crop frame</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCropTarget('image');
                                fabricEditorRef.current?.selectCropImage();
                              }}
                              aria-pressed={cropTarget === 'image'}
                              className={`flex items-center justify-center gap-2 rounded-full border px-3 py-2.5 text-xs font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] cursor-pointer ${cropTarget === 'image'
                                ? 'border-white bg-white text-black font-semibold shadow-sm'
                                : 'border-[#262626] bg-[#1c1c1c] text-[#999999] hover:text-white'
                                }`}
                            >
                              <span>Move image</span>
                            </button>
                          </div>
                        </div>

                        {/* CROP ZOOM SLIDER */}
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between text-white">
                            <span className="font-medium">Crop zoom</span>
                            <span className="font-mono font-medium text-[#0099ff]">{cropZoom}%</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <input
                              type="range"
                              min="50"
                              max="200"
                              value={cropZoom}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setCropZoom(val);
                                fabricEditorRef.current?.setCropZoom(val);
                              }}
                              className="flex-1 cursor-pointer accent-[#0099ff]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setCropZoom(100);
                                fabricEditorRef.current?.setCropZoom(100);
                              }}
                              className="rounded-full bg-[#1c1c1c] border border-[#262626] px-2.5 py-1 text-[10px] font-medium text-white transition-colors hover:bg-[#262626] cursor-pointer"
                            >
                              100%
                            </button>
                          </div>
                        </div>

                        {/* ASPECT RATIO FEATURES */}
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between text-white">
                            <span className="font-medium">Aspect Ratio</span>
                            <CropIcon className="h-4 w-4 text-[#999999]" />
                          </div>
                          <div className="grid grid-cols-5 gap-1.5 rounded-full bg-[#090909] border border-[#262626] p-1">
                            {(['free', '1:1', '4:5', '16:9', '9:16'] as const).map((ratio) => (
                              <button
                                key={ratio}
                                type="button"
                                onClick={() => {
                                  recordEditorEdit();
                                  setFabricCropRatioDraft(ratio);
                                  setCropRatio(ratio);
                                }}
                                aria-pressed={fabricCropRatioDraft === ratio}
                                className={`rounded-full py-1.5 text-[11px] font-medium transition-colors cursor-pointer text-center ${fabricCropRatioDraft === ratio
                                  ? 'bg-white text-black font-semibold shadow-sm'
                                  : 'text-[#999999] hover:text-white'
                                  }`}
                              >
                                {ratio === 'free' ? 'Free' : ratio}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* ROTATE SLIDER BAR */}
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between text-white">
                            <span className="font-medium">Rotate</span>
                            <span className="font-mono font-medium text-[#0099ff]">{cropRotationDraft}°</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <input
                              type="range"
                              min="-180"
                              max="180"
                              step="1"
                              value={cropRotationDraft}
                              onPointerDown={recordEditorEdit}
                              onChange={(e) => {
                                const angle = Number(e.target.value);
                                setCropRotationDraft(angle);
                                fabricEditorRef.current?.setRotation(angle);
                              }}
                              className="flex-1 cursor-pointer accent-[#0099ff]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                recordEditorEdit();
                                setCropRotationDraft(0);
                                fabricEditorRef.current?.setRotation(0);
                              }}
                              className="rounded-full bg-[#1c1c1c] border border-[#262626] px-2.5 py-1 text-[10px] font-medium text-white transition-colors hover:bg-[#262626] cursor-pointer"
                            >
                              0°
                            </button>
                          </div>
                        </div>

                        {/* ACTION BUTTONS (CANCEL & DONE) */}
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={handleFabricSidebarCancel}
                            className="flex items-center justify-center gap-1.5 rounded-full border border-[#262626] bg-[#1c1c1c] px-3 py-2.5 text-xs font-medium text-[#999999] transition-[background-color,color,transform] duration-150 hover:bg-[#262626] hover:text-white active:scale-[0.97] cursor-pointer"
                          >
                            <X className="h-4 w-4" />
                            <span>Cancel</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleFabricSidebarApply}
                            className="flex items-center justify-center gap-1.5 rounded-full bg-white px-3 py-2.5 text-xs font-medium text-black transition-[background-color,transform] duration-150 hover:bg-[#ededed] active:scale-[0.97] cursor-pointer"
                          >
                            <Check className="h-4 w-4" />
                            <span>Done</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center p-6 text-center rounded-[15px] border border-dashed border-[#262626] bg-[#1c1c1c] gap-2">
                        <span className="text-2xl mb-1">✋</span>
                        <p className="text-xs font-medium text-white">Subject Position</p>
                        <p className="text-[11px] text-[#999999]">Choose Transform to resize and move, or Crop to frame your subject.</p>
                        <button
                          type="button"
                          onClick={() => {
                            recordEditorEdit();
                            savedTransformBeforeEditRef.current = subjectTransform;
                            setFabricEditMode('transform');
                            setPanEnabled(false);
                          }}
                          className="mt-2 px-4 py-2 rounded-full bg-white text-black font-medium text-xs hover:bg-[#ededed] active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer"
                        >
                          Start Transform
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}

                {/* TAB 4b: FREEHAND BRUSHES */}
                {activeTab === 'draw' && (
                  <motion.div
                    key="tab-draw"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="flex flex-col gap-4 text-xs font-semibold"
                  >
                    <div className="flex flex-col gap-2">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-[#999999]">
                        Brush type
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {BRUSHES.map((brush) => {
                          const active = brushMode === 'paint' && activeBrush === brush.id;
                          return (
                            <button
                              key={brush.id}
                              type="button"
                              onClick={() => {
                                setActiveBrush(brush.id);
                                setBrushMode('paint');
                              }}
                              aria-pressed={active}
                              title={brush.hint}
                              className={`flex cursor-pointer flex-col items-start gap-1 rounded-[12px] border px-2.5 py-2 text-left transition-colors ${
                                active
                                  ? 'border-[#0099ff]/60 bg-[#111c28]'
                                  : 'border-[#262626] bg-[#1c1c1c] hover:border-[#363636]'
                              }`}
                            >
                              <span className="flex w-full items-center gap-1.5">
                                <span className="text-[11.5px] font-medium text-white">{brush.label}</span>
                              </span>
                              <svg
                                aria-hidden="true"
                                viewBox="0 0 60 8"
                                className="h-2 w-full"
                                preserveAspectRatio="none"
                              >
                                <path
                                  d="M2 4 Q 16 -1 30 4 T 58 4"
                                  fill="none"
                                  stroke={brushColor}
                                  strokeWidth={Math.max(0.8, brush.widthScale * 2.2)}
                                  strokeLinecap={brush.cap}
                                  strokeOpacity={brush.opacity}
                                  strokeDasharray={brush.dashed ? '2 2' : undefined}
                                />
                              </svg>
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => setBrushMode('erase')}
                          aria-pressed={brushMode === 'erase'}
                          className={`col-span-2 flex cursor-pointer items-center justify-center gap-2 rounded-[12px] border px-2.5 py-2 text-[11.5px] font-medium transition-colors ${
                            brushMode === 'erase'
                              ? 'border-[#ff5577]/60 bg-[#2a1219] text-white'
                              : 'border-[#262626] bg-[#1c1c1c] text-[#999999] hover:text-white'
                          }`}
                        >
                          <Eraser size={12} /> Eraser — drag over a stroke to remove it
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-[#999999]">
                        <span>Stroke width</span>
                        <span className="text-white">{brushWidth}px</span>
                      </div>
                      <input
                        type="range"
                        min={2}
                        max={48}
                        value={brushWidth}
                        onChange={(event) => setBrushWidth(Number(event.target.value))}
                        className="w-full cursor-pointer accent-[#0099ff]"
                        aria-label="Brush width"
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <span className="text-[10px] font-medium uppercase tracking-wider text-[#999999]">
                        Ink colour
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <label
                          className="relative flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border border-[#262626] bg-gradient-to-tr from-rose-500 via-amber-400 via-emerald-400 to-indigo-500 text-white shadow-sm transition-transform hover:scale-110"
                          title="Pick custom ink colour"
                        >
                          <Plus className="h-3.5 w-3.5 stroke-[3] text-white drop-shadow" />
                          <input
                            type="color"
                            value={brushColor}
                            onChange={(event) => setBrushColor(event.target.value)}
                            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                          />
                        </label>
                        {COLOR_PALETTE.map((color) => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => setBrushColor(color)}
                            className={`h-6 w-6 cursor-pointer rounded-lg border border-[#262626] transition-transform hover:scale-110 ${
                              brushColor.toLowerCase() === color.toLowerCase()
                                ? 'ring-2 ring-[#0099ff] ring-offset-2 ring-offset-[#1c1c1c]'
                                : ''
                            }`}
                            style={{ backgroundColor: color }}
                            title={color}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 pt-1 border-t border-[#262626]">
                      <p className="text-[11px] font-normal leading-relaxed text-[#999999]">
                        Draw directly on the artwork. Every stroke is a separate layer, so it can be
                        undone, exported at full resolution, or removed with the eraser.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          recordEditorEdit();
                          setElementLayers((prev) => prev.filter((layer) => layer.kind !== 'stroke'));
                          addToast('info', 'All brush strokes cleared.');
                        }}
                        className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#262626] bg-[#1c1c1c] px-3 py-2 text-[11px] font-medium text-[#999999] transition-colors hover:text-white"
                      >
                        <Trash2 size={12} /> Clear all strokes
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* TAB 5: DESIGN (TEXT & ELEMENTS) */}
                {activeTab === 'design' && (
                  <motion.div
                    key="tab-design"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="flex flex-col gap-4 text-xs font-semibold"
                  >
                    {/* Sub-tab Switcher: Text vs Elements vs Layers */}
                    <div className="flex items-center bg-[#090909] p-1 rounded-full border border-[#262626]">
                      <button
                        type="button"
                        onClick={() => setDesignSubTab('text')}
                        className={`flex-1 py-1.5 rounded-full font-medium transition-colors cursor-pointer ${designSubTab === 'text'
                          ? 'bg-white text-black font-semibold shadow-sm'
                          : 'text-[#999999] hover:text-white'
                          }`}
                      >
                        ✏️ Text
                      </button>
                      <button
                        type="button"
                        onClick={() => setDesignSubTab('elements')}
                        className={`flex-1 py-1.5 rounded-full font-medium transition-colors cursor-pointer ${designSubTab === 'elements'
                          ? 'bg-white text-black font-semibold shadow-sm'
                          : 'text-[#999999] hover:text-white'
                          }`}
                      >
                        🎨 Elements
                      </button>
                      <button
                        type="button"
                        onClick={() => setDesignSubTab('layers')}
                        className={`flex-1 py-1.5 rounded-full font-medium transition-colors cursor-pointer ${designSubTab === 'layers'
                          ? 'bg-white text-black font-semibold shadow-sm'
                          : 'text-[#999999] hover:text-white'
                          }`}
                      >
                        📑 Layers ({textLayers.length + elementLayers.length})
                      </button>
                    </div>

                    {/* DESIGN: TEXT SECTION */}
                    {designSubTab === 'text' && (
                      <div className="flex flex-col gap-4">
                        {/* 1. Quick Add Text Buttons */}
                        <div className="flex flex-col gap-2.5">
                          <button
                            type="button"
                            onClick={() => addCustomText('Your text', 32)}
                            className="flex w-full items-center justify-center gap-2 rounded-full bg-white px-3 py-2.5 text-xs font-medium text-black transition-[background-color,transform] duration-150 hover:bg-[#ededed] active:scale-[0.97] cursor-pointer"
                          >
                            <span className="text-base font-light">+</span>
                            <span>Add text box</span>
                          </button>

                          <div className="grid grid-cols-3 gap-2">
                            <button
                              type="button"
                              onClick={() => addCustomText('Heading text', 44)}
                              className="flex flex-col items-center justify-center rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2.5 text-center transition-[border-color,background-color,transform] duration-150 hover:border-[#363636] hover:bg-[#242424] active:scale-[0.97] cursor-pointer"
                            >
                              <span className="text-sm font-semibold text-white">Heading</span>
                              <span className="text-[10px] text-[#999999]">44px</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => addCustomText('Subheading text', 26)}
                              className="flex flex-col items-center justify-center rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2.5 text-center transition-[border-color,background-color,transform] duration-150 hover:border-[#363636] hover:bg-[#242424] active:scale-[0.97] cursor-pointer"
                            >
                              <span className="text-xs font-medium text-white">Subheading</span>
                              <span className="text-[10px] text-[#999999]">26px</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => addCustomText('Body description text', 18)}
                              className="flex flex-col items-center justify-center rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2.5 text-center transition-[border-color,background-color,transform] duration-150 hover:border-[#363636] hover:bg-[#242424] active:scale-[0.97] cursor-pointer"
                            >
                              <span className="text-[11px] font-medium text-[#999999]">Body</span>
                              <span className="text-[10px] text-[#999999]">18px</span>
                            </button>
                          </div>

                          {/* Quick upload custom font banner */}
                          <button
                            type="button"
                            onClick={() => fontFileInputRef.current?.click()}
                            className="flex items-center justify-center gap-2 rounded-full border border-dashed border-[#262626] bg-[#1c1c1c] px-3 py-2 text-[11px] font-medium text-white transition-colors hover:border-[#0099ff]/60 hover:bg-[#242424] cursor-pointer"
                          >
                            <Upload className="h-3.5 w-3.5 text-[#0099ff]" />
                            <span>Upload custom font (.ttf, .otf, .woff2)</span>
                          </button>
                        </div>

                        {/* 2. Selected Text Layer Inspector */}
                        {selectedTextLayer && (
                          <div className="flex flex-col gap-2 pt-1 border-t border-[#262626]">
                            <span className="text-[11px] font-medium uppercase tracking-wider text-[#999999]">
                              Selected Text Properties
                            </span>
                            <ModernTextInspector
                              layer={selectedTextLayer}
                              fonts={allFonts}
                              onUpdate={(changes) => updateTextLayer(selectedTextLayer.id, changes)}
                              onDelete={() => deleteLayer(selectedTextLayer.id)}
                              onDuplicate={() => duplicateLayer(selectedTextLayer.id)}
                              onUploadFontClick={() => fontFileInputRef.current?.click()}
                            />
                          </div>
                        )}

                        {/* 3. FONT COMBINATIONS */}
                        <div className="flex flex-col gap-2.5 pt-2 border-t border-[#262626]">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-white flex items-center gap-1.5">
                              <Type className="h-3.5 w-3.5 text-white/80" aria-hidden="true" /> Font combinations
                            </span>
                            <span className="text-[10px] font-medium text-[#999999]">
                              {filteredFontCombinations.length} presets
                            </span>
                          </div>

                          {/* Category Filter Pills */}
                          <div className="relative flex items-center">
                            {fontComboScroll.left && (
                              <div className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center bg-gradient-to-r from-[#141414] via-[#141414]/90 to-transparent pr-3 pb-1">
                                <button
                                  type="button"
                                  onClick={() => fontComboStripRef.current?.scrollBy({ left: -120, behavior: 'smooth' })}
                                  aria-label="Scroll font categories left"
                                  title="Previous categories"
                                  className="pointer-events-auto flex h-6 w-6 items-center justify-center rounded-full border border-[#262626] bg-[#1c1c1c] text-white shadow-md transition-[background-color,border-color,transform] duration-150 hover:border-[#0099ff]/60 hover:bg-[#242424] active:scale-90 cursor-pointer"
                                >
                                  <ChevronLeft className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}

                            <div
                              ref={fontComboStripRef}
                              onScroll={updateFontComboScroll}
                              className={`flex w-full items-center gap-1 overflow-x-auto pb-1 scrollbar-none ${fontComboScroll.left ? 'pl-7' : ''} ${fontComboScroll.right ? 'pr-7' : ''}`}
                            >
                              {[
                                { id: 'all', label: 'All' },
                                { id: 'social', label: 'Social' },
                                { id: 'ecommerce', label: 'Shop' },
                                { id: 'neon', label: 'Neon' },
                                { id: 'retro', label: 'Retro' },
                                { id: 'luxury', label: 'Luxury' },
                                { id: 'events', label: 'Events' },
                                { id: 'lifestyle', label: 'Cafe & Food' },
                              ].map((cat) => (
                                <button
                                  key={cat.id}
                                  type="button"
                                  onClick={() => setFontComboCategory(cat.id)}
                                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors shrink-0 cursor-pointer ${fontComboCategory === cat.id
                                      ? 'bg-white text-black'
                                      : 'bg-[#1c1c1c] text-[#999999] hover:text-white'
                                    }`}
                                >
                                  {cat.label}
                                </button>
                              ))}
                            </div>

                            {fontComboScroll.right && (
                              <div className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center bg-gradient-to-l from-[#141414] via-[#141414]/90 to-transparent pl-3 pb-1">
                                <button
                                  type="button"
                                  onClick={() => fontComboStripRef.current?.scrollBy({ left: 120, behavior: 'smooth' })}
                                  aria-label="Scroll font categories right"
                                  title="More categories"
                                  className="pointer-events-auto flex h-6 w-6 items-center justify-center rounded-full border border-[#262626] bg-[#1c1c1c] text-white shadow-md transition-[background-color,border-color,transform] duration-150 hover:border-[#0099ff]/60 hover:bg-[#242424] active:scale-90 cursor-pointer"
                                >
                                  <ChevronRight className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>

                          {/* 2-Column Grid of Font Combination Cards */}
                          <div className="grid grid-cols-2 gap-2.5">
                            {filteredFontCombinations.map((combo) => (
                              <button
                                key={combo.id}
                                type="button"
                                onClick={() => addFontCombination(combo)}
                                className="relative group flex flex-col items-center justify-center p-3.5 rounded-[15px] border border-[#262626] bg-[#1c1c1c] hover:border-[#0099ff]/60 hover:bg-[#242424] transition-[border-color,background-color,transform] duration-150 min-h-[105px] text-center overflow-hidden cursor-pointer active:scale-[0.97]"
                                title={`Add ${combo.name}`}
                              >
                                <div className="flex flex-col items-center justify-center gap-0.5 pointer-events-none select-none">
                                  {combo.lines.map((l, i) => (
                                    <span
                                      key={i}
                                      style={{
                                        fontFamily: l.fontFamily,
                                        fontSize: `${Math.round(l.fontSize * 0.52)}px`,
                                        fontWeight: l.fontWeight,
                                        fontStyle: l.italic ? 'italic' : 'normal',
                                        letterSpacing: l.letterSpacing ? `${l.letterSpacing * 0.5}px` : undefined,
                                        textTransform: l.uppercase ? 'uppercase' : 'none',
                                        color: l.color,
                                        WebkitTextStroke: l.strokeWidth && l.strokeColor ? `${Math.max(1, Math.round(l.strokeWidth * 0.6))}px ${l.strokeColor}` : undefined,
                                        textShadow: l.textShadow
                                          ? l.textShadow
                                          : l.glow
                                            ? `0 0 12px ${l.color}`
                                            : l.shadow
                                              ? '0 2px 8px rgba(0,0,0,0.8)'
                                              : undefined,
                                        backgroundColor: l.bgPill && l.bgPill !== 'none' ? resolveTextBgPillColor(l.bgPill) : undefined,
                                        padding: l.bgPill && l.bgPill !== 'none' ? '1px 6px' : undefined,
                                        borderRadius: l.bgPill && l.bgPill !== 'none' ? '6px' : undefined,
                                      }}
                                      className="leading-tight transition-transform duration-150 group-hover:scale-105"
                                    >
                                      {l.uppercase ? l.text.toUpperCase() : l.text}
                                    </span>
                                  ))}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* DESIGN: ELEMENTS LIBRARY */}
                    {designSubTab === 'elements' && (
                      <div className="flex flex-col gap-3">
                        <ElementsLibrary
                          onAdd={addElementPreset}
                          onAddDepthText={addDepthText}
                          onAddSignature={addSignature}
                          onAddIconScout={addIconScoutAsset}
                        />

                        {/* Selected Element Inspector */}
                        {selectedElementLayer && (
                          <ModernElementInspector
                            layer={selectedElementLayer}
                            onUpdate={(changes) => updateElementLayer(selectedElementLayer.id, changes)}
                            onDelete={() => deleteLayer(selectedElementLayer.id)}
                            onDuplicate={() => duplicateLayer(selectedElementLayer.id)}
                          />
                        )}
                      </div>
                    )}

                    {/* DESIGN: LAYERS MANAGER */}
                    {designSubTab === 'layers' && (
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-white">Active Layers</span>
                          {(textLayers.length > 0 || elementLayers.length > 0) && (
                            <button
                              type="button"
                              onClick={() => {
                                recordEditorEdit();
                                setTextLayers([]);
                                setElementLayers([]);
                                setSelectedLayerId(null);
                                addToast('info', 'All design layers cleared.');
                              }}
                              className="text-[#ff5577] hover:opacity-80 text-[11px] font-medium"
                            >
                              Clear All
                            </button>
                          )}
                        </div>

                        <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pr-1">
                          {textLayers.map((tl) => (
                            <div
                              key={tl.id}
                              onClick={() => setSelectedLayerId(tl.id)}
                              className={`group p-2 rounded-[12px] border flex items-center justify-between cursor-pointer transition-colors ${selectedLayerId === tl.id
                                ? 'border-[#0099ff] bg-[#1c1c1c] font-medium'
                                : 'border-[#262626] bg-[#1c1c1c] hover:border-[#363636]'
                                }`}
                            >
                              <div className="flex items-center gap-2 truncate">
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#141414] border border-[#262626] text-[10px] font-medium text-white">T</span>
                                <span className="truncate text-xs text-white">{tl.text}</span>
                              </div>
                              <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                                <button
                                  type="button"
                                  title="Duplicate"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    duplicateLayer(tl.id);
                                  }}
                                  className="rounded p-1 text-[#999999] hover:bg-[#262626] hover:text-white"
                                >
                                  <Copy className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  title="Delete"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteLayer(tl.id);
                                  }}
                                  className="rounded p-1 text-[#999999] hover:bg-[#ff5577]/15 hover:text-[#ff5577]"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          ))}

                          {elementLayers.map((el) => (
                            <div
                              key={el.id}
                              onClick={() => setSelectedLayerId(el.id)}
                              className={`group p-2 rounded-[12px] border flex items-center justify-between cursor-pointer transition-colors ${selectedLayerId === el.id
                                ? 'border-[#0099ff] bg-[#1c1c1c] font-medium'
                                : 'border-[#262626] bg-[#1c1c1c] hover:border-[#363636]'
                                }`}
                            >
                              <div className="flex items-center gap-2 truncate">
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#141414] border border-[#262626] text-[10px] font-medium text-white">✦</span>
                                <span className="truncate text-xs text-white">{el.badgeText || el.name}</span>
                              </div>
                              <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                                <button
                                  type="button"
                                  title="Duplicate"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    duplicateLayer(el.id);
                                  }}
                                  className="rounded p-1 text-[#999999] hover:bg-[#262626] hover:text-white"
                                >
                                  <Copy className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  title="Delete"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteLayer(el.id);
                                  }}
                                  className="rounded p-1 text-[#999999] hover:bg-[#ff5577]/15 hover:text-[#ff5577]"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          ))}

                          {textLayers.length === 0 && elementLayers.length === 0 && (
                            <p className="text-center text-[#999999] text-xs py-6">
                              No design layers yet. Add text or elements to get started!
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Hidden Font Upload Input */}
                    <input
                      ref={fontFileInputRef}
                      type="file"
                      accept=".ttf,.otf,.woff,.woff2"
                      className="hidden"
                      onChange={handleFontFileUpload}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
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
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-[#0E1015]/98 border-t border-white/10 shadow-[0_-8px_30px_rgba(0,0,0,0.7)] backdrop-blur-2xl lg:hidden px-3 py-2 flex items-center justify-between gap-1">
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
              <div className="fixed bottom-20 left-3 w-48 origin-bottom-left rounded-[15px] bg-[#141414] border border-[#262626] shadow-[0_16px_50px_rgba(0,0,0,0.9)] p-1.5 z-[70] flex flex-col gap-0.5 text-xs font-medium">
                <div className="px-2.5 py-1 text-[10px] font-medium text-[#999999] uppercase tracking-wider">
                  Select Format
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileDownloadOpen(false);
                    if (selected) download(selected, 'png');
                  }}
                  className="px-2.5 py-2 rounded-[10px] text-left hover:bg-[#1c1c1c] active:bg-[#262626] text-white transition-colors flex items-center justify-between cursor-pointer"
                >
                  <div className="flex flex-col">
                    <span className="font-medium">PNG Image</span>
                  </div>
                  <span className="text-[10px] font-mono text-[#0099ff] font-medium">HD</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileDownloadOpen(false);
                    if (selected) download(selected, 'webp');
                  }}
                  className="px-2.5 py-2 rounded-[10px] text-left hover:bg-[#1c1c1c] active:bg-[#262626] text-white transition-colors flex items-center justify-between cursor-pointer"
                >
                  <div className="flex flex-col">
                    <span className="font-medium">WebP Format</span>
                  </div>
                  <span className="text-[10px] font-mono text-[#999999]">Web</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileDownloadOpen(false);
                    if (selected) download(selected, 'jpeg');
                  }}
                  className="px-2.5 py-2 rounded-[10px] text-left hover:bg-[#1c1c1c] active:bg-[#262626] text-white transition-colors flex items-center justify-between cursor-pointer"
                >
                  <div className="flex flex-col">
                    <span className="font-medium">JPG Photo</span>
                  </div>
                  <span className="text-[10px] font-mono text-[#999999]">Solid</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* FEATURE TABS: BACKGROUND, CUTOUT, ADJUST, EFFECTS, DESIGN */}
        <div className="flex items-center gap-1 sm:gap-3 overflow-x-auto scrollbar-none flex-1 justify-around">
          {[
            { id: 'cutout' as TabType, subTab: undefined, label: 'Cutout', Icon: MousePointer2 },
            { id: 'background' as TabType, subTab: undefined, label: 'Background', Icon: ImageIcon },
            { id: 'effects' as TabType, subTab: undefined, label: 'Effects', Icon: Brush },
            { id: 'adjust' as TabType, subTab: undefined, label: 'Adjust', Icon: SlidersHorizontal },
            { id: 'draw' as TabType, subTab: undefined, label: 'Brushes', Icon: Brush },
            { id: 'design' as TabType, subTab: 'text' as DesignSubTab, label: 'Text', Icon: Type },
            { id: 'design' as TabType, subTab: 'elements' as DesignSubTab, label: 'Elements', Icon: Shapes },
            { id: 'design' as TabType, subTab: 'layers' as DesignSubTab, label: 'Layers', Icon: Layers },
          ].map((tab) => {
            const isActive = activeTab === tab.id && (!tab.subTab || designSubTab === tab.subTab) && mobileSheetOpen;
            return (
              <button
                key={tab.id}
                type="button"
                disabled={isWorkspaceBusy}
                onClick={() => selectFeature(tab.id, tab.subTab)}
                className={`flex flex-col items-center justify-center gap-1 py-1 px-2 rounded-xl transition-colors cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed ${isActive ? 'text-white' : 'text-[#999999] hover:text-white'
                  }`}
              >
                <div className={`p-1.5 rounded-full transition-colors ${isActive ? 'bg-[#1c1c1c] text-[#0099ff]' : 'bg-transparent text-[#999999]'}`}>
                  <tab.Icon className="h-4 w-4" />
                </div>
                <span className={`text-[10px] tracking-tight ${isActive ? 'font-medium text-white' : 'font-normal text-[#999999]'}`}>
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
