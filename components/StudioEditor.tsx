'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Keyboard,
  Lock,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { takeHandoff } from '@/lib/workspaceHandoff';
import { notifyTaskCompleted, primeAudio } from '@/utils/notifications';
import {
  buildStudioEditorUrlParams,
  filterPresetGroups,
  findMatchingStudioFormat,
  isValidStudioDimensions,
  loadSizePresetGroups,
  MAX_STUDIO_PIXELS,
  MAX_STUDIO_SIDE,
  QUICK_PRESET_GROUP_SLUG,
  resolveStudioDimensionsFromSearch,
  resolveStudioTabFromSearch,
  STUDIO_FORMAT_PRESETS,
  STUDIO_PLATFORM_LABELS,
  type SizePresetGroup,
  type StudioFormatPlatform,
} from '@/lib/studioFormats';
import { exportStudioProjectJson, parseStudioProjectJson } from '@/lib/studioBackup';
import {
  buildUserTemplateWorkingPages,
  deleteLocalProject,
  deleteStudioFont,
  deleteStudioUpload,
  findDuplicateStudioProject,
  listLocalProjects,
  listStudioFonts,
  listStudioUploads,
  matchesLocalProjectKind,
  readLocalProject,
  saveAsUserTemplate,
  saveLocalProject,
  saveStudioFont,
  saveStudioUpload,
  resolveVersionState,
  saveVersion,
  trashProject,
  STUDIO_STORAGE_LABEL,
  type LocalProjectSummary,
  type StudioProjectVersion,
  type UserTemplateSnapshot,
} from '@/lib/localProjects';
import {
  adaptColorForBackground,
  computeStudioSignature,
  createDefaultTable,
  customFontToPreset,
  getContrastBorder,
  getContrastInk,
  isSlotLayer,
  moveLayerToIndex,
  pagesHaveNonNeutralImageFilters,
  reorderLayer,
  resetSlotLayer,
  type AnimatedIconSpec,
  type CopiedLayerStyle,
  DEFAULT_STUDIO_DOC_CONTENT,
  type DynamicTextToken,
  type EditorMode,
  type PageFlowMode,
  type StudioComment,
  type StudioDocContent,
  type StudioLayer,
  type StudioModel3DSpec,
  type StudioPage,
  type StudioProjectState,
  type StudioShapeSpec,
  type StudioUploadSummary,
  type ToolTab,
} from '@/lib/studioTypes';
import {
  exportDocToDocx,
  exportDocToHtml,
  exportDocToMarkdown,
  exportDocToPdf,
} from '@/lib/docExporter';
import { resolveAnimatedIconSvgMarkup } from '@/lib/animatedIcons';
import { buildStudioIconDataUri } from '@/lib/studioIcons';
import { buildStudioShapeDataUri } from '@/lib/studioShapes';
import { getBadgeAspect } from '@/lib/studioBadges';
import { renderFormToSvg } from '@/lib/studioFormRenderer';
import type { IconRecord } from '@/data/icons';
import type { IconStyleOptions } from '@/components/icons/icon-utils';
import type { PixabotsInsertPayload } from '@/lib/pixabotsAssets';
import {
  renderStudioPageToSvgBlob,
  renderStudioPageThumbnail,
  renderStudioPageToBlob,
  renderStudioPagesToPdfBlob,
} from '@/lib/studioRenderer';
import { clampPageHeight, resolvePageSize, validatePageSize } from '@/lib/studioPageSize';
import { relayoutPages, type MagicResizePreset } from '@/lib/magicResize';
import MagicResizeDialog from './editor/MagicResizeDialog';
import { PRINT_DPI, printBleedPx } from '@/lib/printMarks';
import { formatBytes } from '@/lib/bgUtils';
import { exportExtensionForBlobType } from '@/lib/studioSvgExport';
import {
  ELEMENT_PRESETS,
  FONT_FAMILIES,
  type ElementPreset,
  type FontCombination,
  type FontPreset,
} from '@/components/bgremove/DesignAssets';
import type { StudioDepthTextPreset } from '@/lib/depthTextCatalog';
import type { SignatureResult } from '@/components/bgremove/SignaturePad';
import type { IconScoutAsset } from '@/components/bgremove/IconScoutLibrary';
import type { StrokePoint } from '@/components/bgremove/elementSpecs';
import { bgRemoverService } from '@/services/bgRemoverService';
import { getAiToolClient } from '@/services/aiToolService';
import { runObjectRemover } from '@/utils/ai/pipelines';
import type { MaskData } from '@/utils/ai/tensor';

import {
  applyKitToPage,
  createNewKit,
  DEFAULT_USER_KIT,
  deleteKitFromCollection,
  exportKitToJson,
  getActiveKit,
  getKitDisplayName,
  importKitFromJson,
  loadUserKitCollection,
  propagateKitBackgroundToPages,
  propagateKitFontToPages,
  propagateKitPrimaryColorToPages,
  saveUserKitCollection,
  type UserKit,
  type UserKitCollection,
  type UserKitLogo,
} from '@/lib/yourKit';
import {
  createUploadFolderRecord,
  loadUploadFolders,
  loadUploadMeta,
  saveUploadFolders,
  saveUploadMeta,
  type UploadFolder,
  type UploadMetaMap,
} from '@/lib/uploadOrganization';
import { hasSheetOrTableLayer, recommendExportFormat } from '@/lib/exportRecommendations';
import { ensureFontsLoaded } from '@/lib/lazyFonts';

import EditorTopBar from './editor/EditorTopBar';
import EditorLeftRail from './editor/EditorLeftRail';
import PositionDrawer from './editor/PositionDrawer';
import ElementsDrawer, { type ElementCategoryId, type FramePreset } from './editor/ElementsDrawer';
import TextDrawer from './editor/TextDrawer';
import FontDrawer from './editor/FontDrawer';
import ColorDrawer, { type ColorDrawerTarget } from './editor/ColorDrawer';
import AnimateDrawer from './editor/AnimateDrawer';
import EffectsDrawer from './editor/EffectsDrawer';
import DepthTextDrawer from './editor/DepthTextDrawer';
import Model3DInspector from './editor/Model3DInspector';
import UploadsDrawer from './editor/UploadsDrawer';
import YourKitDrawer from './editor/YourKitDrawer';
import SignaturePad from '@/components/bgremove/SignaturePad';
import {
  AppsDrawer,
  BulkFillDialog,
  ProjectsDrawer,
  SaveAsTemplateDialog,
  STUDIO_TEMPLATES,
  TemplateFillDialog,
  TemplatesDrawer,
  type StarterTemplateId,
} from './editor/StudioSideDrawers';
import { getTemplateAspectRatio, getTemplatePages, type StudioTemplateDefinition } from '@/Real_Assests/templates/studioTemplates';
import {
  extractTemplateFields,
  fillTemplateFields,
  shouldDeferDeepLinkStarterPages,
  type TemplateField,
} from '@/lib/templateFields';
import { bulkFillProjects, type BulkFillProgress, type BulkFillResult } from '@/lib/csvBulkFill';
import ContextualToolbar from './editor/ContextualToolbar';
import DrawToolsToolbar, {
  type ActiveDrawTool,
  type ToolShapeOption,
} from './editor/DrawToolsToolbar';
import StageCanvas from './editor/StageCanvas';
import DocWorkspace, { type DocWorkspaceHandle } from './editor/DocWorkspace';
import type { UniverCanvasWorkspaceHandle } from './editor/UniverCanvasWorkspace';
import type { TableCanvasWorkspaceHandle } from './editor/TableCanvasWorkspace';
import CropPanel, { type CropDraft } from './editor/CropPanel';
import PixelEraserPanel from './editor/PixelEraserPanel';
import type { TableSelectionRange } from './editor/TableElement';
import ChartInspectorPanel from './editor/ChartInspectorPanel';
import TableInspectorPanel from './editor/TableInspectorPanel';
import SheetInspectorPanel from './editor/SheetInspectorPanel';
import FormInspectorPanel from './editor/FormInspectorPanel';
import MockupInspectorPanel from './editor/MockupInspectorPanel';
import CollageInspectorPanel from './editor/CollageInspectorPanel';
import CommentsPanel from './editor/CommentsPanel';
import CanvasFooter, { PageMiniPreview } from './editor/CanvasFooter';
import ShareDialog from './workspace/ShareDialog';
import PresentMode, { type PresentSlide } from './workspace/PresentMode';
import { createCollageSpec } from '@/lib/studioCollageGrids';
import { studioTableToSheetSpec } from '@/lib/studioSheets';

const InlineUpscalerWorkspace = dynamic(() => import('@/components/ai/InlineUpscalerWorkspace'), { ssr: false });
const FaceEnhancerWorkspace = dynamic(() => import('@/components/ai/FaceEnhancerWorkspace'), { ssr: false });
const ObjectRemoverWorkspace = dynamic(() => import('@/components/ai/ObjectRemoverWorkspace'), { ssr: false });
const PhotoColorizerWorkspace = dynamic(() => import('@/components/ai/PhotoColorizerWorkspace'), { ssr: false });
const ChartEditorModal = dynamic(() => import('./editor/ChartEditorModal'), { ssr: false });
const SheetEditorModal = dynamic(() => import('./editor/SheetEditorModal'), { ssr: false });
const FormEditorModal = dynamic(() => import('./editor/FormEditorModal'), { ssr: false });
const MockupEditorModal = dynamic(() => import('./editor/MockupEditorModal'), { ssr: false });
const DataTableModal = dynamic(() => import('./editor/DataTableModal'), { ssr: false });
const UniverCanvasWorkspace = dynamic(() => import('./editor/UniverCanvasWorkspace'), { ssr: false });
const TableCanvasWorkspace = dynamic(() => import('./editor/TableCanvasWorkspace'), { ssr: false });

type InlineAiTool = 'upscaler' | 'face-enhancer' | 'object-remover' | 'photo-colorizer';

interface HistorySnapshot {
  pages: StudioPage[];
  pageIndex: number;
  width: number;
  height: number;
}

const MAX_SIDE = MAX_STUDIO_SIDE;
const MAX_PIXELS = MAX_STUDIO_PIXELS;
const MAX_IMAGE_PIXELS = 32_000_000;
const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
const RECENT_ELEMENTS_KEY = 'pixelify.studio.recent_elements';
const RECENT_COMBOS_KEY = 'pixelify.studio.recent_combos';

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

function buildStarterPage(template: string | null, width: number): StudioPage {
  const page: StudioPage = { id: uid(), title: '', background: '#ffffff', layers: [] };
  const match = STUDIO_TEMPLATES.find((t) => t.id === template);
  if (!match) return page;

  page.background = match.bg;
  page.title = match.title;
  page.layers = match.layers.map((templateLayer) => {
    const { fontSizeScale, ...layer } = templateLayer;
    return {
      ...layer,
      id: uid(),
      ...(fontSizeScale ? { fontSize: Math.max(14, Math.round(width * fontSizeScale)) } : {}),
    };
  });
  return page;
}

type TemplateDraftLayer = Omit<StudioLayer, 'id'> & { fontSizeScale?: number };

/**
 * Maps template draft pages to StudioPages (fresh ids, fontSizeScale
 * resolved against `width`). Shared by starter-page building (Task 6
 * fill path) and CSV bulk fill (Task 7), whose filled draft pages
 * arrive from lib/csvBulkFill.
 */
function templateDraftPagesToStudioPages(
  draftPages: readonly { background: string; layers: readonly TemplateDraftLayer[] }[],
  width: number,
  title?: string
): StudioPage[] {
  return draftPages.map((draftPage) => ({
    id: uid(),
    title,
    background: draftPage.background,
    layers: draftPage.layers.map((templateLayer) => {
      const { fontSizeScale, ...layer } = templateLayer;
      return {
        ...layer,
        id: uid(),
        ...(fontSizeScale ? { fontSize: Math.max(14, Math.round(width * fontSizeScale)) } : {}),
      };
    }),
  }));
}

/**
 * Builds one StudioPage per template page (R10): page 1 uses the template
 * bg, converted multi-page templates contribute one page per additional
 * page with its own background. Single-page templates resolve to the
 * exact same page `buildStarterPage` produces.
 */
function buildStarterPages(
  template: string | null,
  width: number,
  filledValues?: Record<string, string>
): StudioPage[] {
  const match = STUDIO_TEMPLATES.find((t) => t.id === template);
  if (!match) return [buildStarterPage(template, width)];
  // Smart templates: fill a deep copy of the page layers first; the
  // stored template definition is never written back (Task 6).
  const draftPages = getTemplatePages(match).map((tplPage) => ({
    background: tplPage.background,
    layers: filledValues ? fillTemplateFields(tplPage.layers, filledValues) : tplPage.layers,
  }));
  return templateDraftPagesToStudioPages(draftPages, width, match.title);
}

/**
 * Concrete project size for CSV bulk-filled projects (Task 7):
 * template ratios that already carry pixel dimensions (e.g. 877:620
 * certificates, A4) are used as-is; bare aspect ratios (9:16, 7:4…)
 * scale so the longest side is 1080px. Always within canvas caps.
 */
function resolveBulkFillTemplateSize(template: StudioTemplateDefinition): { width: number; height: number } {
  const { w, h } = getTemplateAspectRatio(template.ratio);
  if (w >= 64 && h >= 64) {
    return { width: Math.min(w, MAX_SIDE), height: Math.min(h, MAX_SIDE) };
  }
  const scale = 1080 / Math.max(w, h);
  return {
    width: Math.max(64, Math.round(w * scale)),
    height: Math.max(64, Math.round(h * scale)),
  };
}

/** Smart fields across every page of a template (declared metadata enriched). */
function getTemplateSmartFields(template: StudioTemplateDefinition): TemplateField[] {
  return extractTemplateFields(
    getTemplatePages(template).flatMap((page) => page.layers),
    template.fields
  );
}

const RESIZE_PLATFORM_FILTERS: { id: 'featured' | StudioFormatPlatform; label: string }[] = [
  { id: 'featured', label: 'Popular' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'x', label: 'X' },
  { id: 'pinterest', label: 'Pinterest' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'presentation', label: 'Slides' },
  { id: 'resume', label: 'Resume' },
  { id: 'docs', label: 'Docs' },
];

export default function StudioEditor() {
  const router = useRouter();
  const pathname = usePathname() || '/editor/';
  const searchParams = useSearchParams();
  const search = useMemo(() => new URLSearchParams(searchParams.toString()), [searchParams]);
  const initialSize = useMemo(() => resolveStudioDimensionsFromSearch(search), [search]);
  const initialTemplateDef = useMemo(
    () => STUDIO_TEMPLATES.find((t) => t.id === search.get('template')) ?? null,
    [search]
  );
  const initialPages = useMemo(() => {
    // Deep-linked SMART templates defer starter-page construction until
    // the fill dialog confirms (Item 6): pages start blank, so cancelling
    // the fill can never leave raw {{markers}} in a savable design.
    if (shouldDeferDeepLinkStarterPages(STUDIO_TEMPLATES.find((t) => t.id === search.get('template')) ?? null)) {
      return [buildStarterPage(null, initialSize.width)];
    }
    return buildStarterPages(search.get('template'), initialSize.width);
  }, [initialSize.width, search]);
  const initialElementCategory = useMemo<ElementCategoryId | null>(() => {
    const value = search.get('elements');
    const photosTabParam = search.get('photosTab');
    if (value === 'photos' && (photosTabParam === 'standard' || photosTabParam === 'iconscout')) {
      return 'icons';
    }
    const allowed: ElementCategoryId[] = [
      'shapes', 'graphics', 'animation', 'photos', 'icons', 'charts', 'forms',
      'sheets', 'tables', 'frames', 'grids', 'mockups', 'depth', 'badges', 'signature',
    ];
    return value && (allowed as string[]).includes(value) ? (value as ElementCategoryId) : null;
  }, [search]);
  const initialIconsSource = useMemo<'standard' | 'iconscout'>(() => {
    const value = search.get('photosTab');
    return value === 'iconscout' ? 'iconscout' : 'standard';
  }, [search]);
  // Sidebar deep-links (?tab=templates|brand|apps from /create) open that
  // drawer on mount; unknown values fall back to the default Elements tab.
  // Width/height/template/project params are unaffected.
  const initialToolTab = useMemo(() => resolveStudioTabFromSearch(search), [search]);

  // Core document state
  const [pages, setPages] = useState<StudioPage[]>(initialPages);
  const [pageIndex, setPageIndex] = useState(0);
  const [width, setWidth] = useState(initialSize.width);
  const [height, setHeight] = useState(initialSize.height);
  const [formatId, setFormatId] = useState<string | null>(initialSize.formatId);
  const [docMode, setDocMode] = useState<'auto' | null>(initialSize.docMode);
  const lastSearchSizeKeyRef = useRef(
    `${initialSize.width}x${initialSize.height}:${initialSize.formatId || ''}:${initialSize.docMode || ''}`
  );
  useEffect(() => {
    const nextKey = `${initialSize.width}x${initialSize.height}:${initialSize.formatId || ''}:${initialSize.docMode || ''}`;
    if (nextKey === lastSearchSizeKeyRef.current) return;
    lastSearchSizeKeyRef.current = nextKey;
    setWidth(initialSize.width);
    setHeight(initialSize.height);
    setFormatId(initialSize.formatId);
    setDocMode(initialSize.docMode);
    setResizeWidth(String(initialSize.width));
    setResizeHeight(String(initialSize.height));
    setResizeFormatId(initialSize.formatId);
    setResizeDocMode(initialSize.docMode);
    setPageFlow(initialSize.docMode === 'auto' ? 'vertical' : 'single');
  }, [initialSize.width, initialSize.height, initialSize.formatId, initialSize.docMode]);
  const [docContent, setDocContent] = useState<StudioDocContent>(
    initialTemplateDef?.docContent || DEFAULT_STUDIO_DOC_CONTENT
  );
  const [docTemplateKey, setDocTemplateKey] = useState(0);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const docWorkspaceRef = useRef<DocWorkspaceHandle>(null);
  const univerWorkspaceRef = useRef<UniverCanvasWorkspaceHandle>(null);
  const tableWorkspaceRef = useRef<TableCanvasWorkspaceHandle>(null);
  const [stageWorkspace, setStageWorkspace] = useState<{
    kind: 'sheet' | 'table' | 'chart' | 'form';
    layerId: string;
  } | null>(null);
  const stageWorkspaceRef = useRef(stageWorkspace);
  stageWorkspaceRef.current = stageWorkspace;
  const [fileName, setFileName] = useState('Untitled design');
  const [comments, setComments] = useState<StudioComment[]>([]);

  // Workspace UI & mode state
  const [mode, setMode] = useState<EditorMode>('editing');
  const [activeTab, setActiveTab] = useState<ToolTab | null>(initialToolTab ?? 'elements');
  const [drawerCollapsed, setDrawerCollapsed] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [tableSelection, setTableSelection] = useState<TableSelectionRange | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pageFlow, setPageFlow] = useState<PageFlowMode>(
    initialSize.docMode === 'auto' ? 'vertical' : 'single'
  );
  const [showSafeZones, setShowSafeZones] = useState<boolean>(() =>
    Boolean(findMatchingStudioFormat(initialSize.width, initialSize.height, initialSize.formatId)?.safeZone)
  );
  const [toolbarPopoverOpen, setToolbarPopoverOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [resizePlatform, setResizePlatform] = useState<'featured' | StudioFormatPlatform>('featured');
  const [gridOpen, setGridOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [presentOpen, setPresentOpen] = useState(false);
  const [presentSlides, setPresentSlides] = useState<PresentSlide[]>([]);
  const [chartEditorLayerId, setChartEditorLayerId] = useState<string | null>(null);
  const [sheetEditorLayerId, setSheetEditorLayerId] = useState<string | null>(null);
  const [formEditorLayerId, setFormEditorLayerId] = useState<string | null>(null);
  const [mockupEditorLayerId, setMockupEditorLayerId] = useState<string | null>(null);
  const [dataTableLayerId, setDataTableLayerId] = useState<string | null>(null);
  const [autoExpand, setAutoExpand] = useState<boolean>(
    search.get('autoExpand') === '1' ||
      ['sheet', 'form', 'table'].includes(search.get('starter') || '')
  );
  const [inspectorTarget, setInspectorTarget] = useState<
    | 'chart'
    | 'sheet'
    | 'table'
    | 'form'
    | 'mockup'
    | 'collage'
    | 'font'
    | 'color'
    | 'animate'
    | 'effects'
    | 'depth'
    | 'model3d'
    | 'toolbar'
    | 'signature'
    | null
  >(null);
  const [colorDrawerTarget, setColorDrawerTarget] = useState<ColorDrawerTarget>('text');
  const [recentFonts, setRecentFonts] = useState<string[]>([]);
  const [uploadFolders, setUploadFolders] = useState<UploadFolder[]>([]);
  const [uploadMeta, setUploadMeta] = useState<UploadMetaMap>({});
  const [signatureBackTab, setSignatureBackTab] = useState<ToolTab | null>(null);
  const [selectedSheetCell, setSelectedSheetCell] = useState<{ row: number; col: number } | null>({
    row: 1,
    col: 0,
  });
  const [selectedFormFieldIdx, setSelectedFormFieldIdx] = useState<number | null>(0);
  const [selectedCollageCellId, setSelectedCollageCellId] = useState<string | null>(null);

  // Drawing / copy style / query state
  const [activeDrawTool, setActiveDrawTool] = useState<ActiveDrawTool>('select');
  const [brushColor, setBrushColor] = useState('#0099ff');
  const [brushWidth, setBrushWidth] = useState(10);
  const [copiedStyle, setCopiedStyle] = useState<CopiedLayerStyle | null>(null);
  const [templateQuery, setTemplateQuery] = useState('');
  const [pendingTemplateId, setPendingTemplateId] = useState<StarterTemplateId | null>(null);
  // Smart-template fill (Task 6): set when an apply targets a template
  // with {{key}} markers; the fill dialog collects values before applying.
  const [pendingFillTemplate, setPendingFillTemplate] = useState<{
    tplId: StarterTemplateId;
    strategy: 'replace' | 'new-page';
    fields: TemplateField[];
    /** True only for the ?template= deep-link open (Item 6): cancelling
     *  discards starter pages entirely instead of leaving them in place. */
    fromDeepLink?: boolean;
  } | null>(null);
  // CSV bulk fill (Task 7): set when the user starts a bulk fill for a
  // smart template; the dialog collects the CSV and runs the fill.
  const [pendingBulkFillTemplate, setPendingBulkFillTemplate] = useState<{
    tplId: StarterTemplateId;
    fields: TemplateField[];
  } | null>(null);
  const [saveAsTemplateOpen, setSaveAsTemplateOpen] = useState(false);
  const [kitCollection, setKitCollection] = useState<UserKitCollection>({
    activeKitId: DEFAULT_USER_KIT.id,
    kits: [DEFAULT_USER_KIT],
  });
  const userKit = useMemo(() => getActiveKit(kitCollection), [kitCollection]);
  const [kitLiveSync, setKitLiveSync] = useState(true);
  const [kitSavedLabel, setKitSavedLabel] = useState<string | null>(null);
  const kitToastTimerRef = useRef<number | null>(null);
  const kitBadgeTimerRef = useRef<number | null>(null);

  // History
  const [history, setHistory] = useState<{ past: HistorySnapshot[]; future: HistorySnapshot[] }>({
    past: [],
    future: [],
  });

  // Persisted libraries & save tracking
  const [localProjects, setLocalProjects] = useState<LocalProjectSummary[]>([]);
  const [uploads, setUploads] = useState<StudioUploadSummary[]>([]);
  const [customFonts, setCustomFonts] = useState<FontPreset[]>([]);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [lastSavedSignature, setLastSavedSignature] = useState<string>('');
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const lastAutoVersionAtRef = useRef(Date.now());
  const [lastSaveMessage, setLastSaveMessage] = useState('');
  const [projectBusy, setProjectBusy] = useState(false);
  const [recentElementKeys, setRecentElementKeys] = useState<string[]>([]);
  const [recentComboIds, setRecentComboIds] = useState<string[]>([]);

  // Modals & AI tools
  const [resizeOpen, setResizeOpen] = useState(false);
  const [resizeWidth, setResizeWidth] = useState(String(initialSize.width));
  const [resizeHeight, setResizeHeight] = useState(String(initialSize.height));
  const [resizeFormatId, setResizeFormatId] = useState<string | null>(initialSize.formatId);
  const [resizeDocMode, setResizeDocMode] = useState<'auto' | null>(initialSize.docMode);
  // Grouped taxonomy picker in the resize dialog (Task 9): loaded lazily via
  // dynamic import only when the user expands it / searches inside it, so
  // the editor's first paint keeps only the existing 43 quick presets.
  const [resizeTaxonomyGroups, setResizeTaxonomyGroups] = useState<SizePresetGroup[] | null>(null);
  const [resizeTaxonomyOpen, setResizeTaxonomyOpen] = useState(false);
  const [resizePresetQuery, setResizePresetQuery] = useState('');
  const [resizeTaxonomyLoading, setResizeTaxonomyLoading] = useState(false);
  const [resizeTaxonomyError, setResizeTaxonomyError] = useState('');
  const [openResizeGroupSlugs, setOpenResizeGroupSlugs] = useState<ReadonlySet<string>>(new Set());
  const [scaleLayersOnResize, setScaleLayersOnResize] = useState(true);
  const [magicResizeOpen, setMagicResizeOpen] = useState(false);

  async function ensureResizeTaxonomy() {
    if (resizeTaxonomyGroups || resizeTaxonomyLoading) return;
    setResizeTaxonomyLoading(true);
    setResizeTaxonomyError('');
    try {
      setResizeTaxonomyGroups(await loadSizePresetGroups());
    } catch {
      setResizeTaxonomyError('Could not load the full size list. The presets above still work.');
    } finally {
      setResizeTaxonomyLoading(false);
    }
  }

  const resizePresetSearching = resizePresetQuery.trim().length > 0;
  const resizeTaxonomyVisible = useMemo(
    () =>
      resizeTaxonomyGroups
        ? filterPresetGroups(resizePresetQuery, resizeTaxonomyGroups).filter(
            (g) => g.slug !== QUICK_PRESET_GROUP_SLUG
          )
        : [],
    [resizePresetQuery, resizeTaxonomyGroups]
  );
  const resizeTaxonomyTotal = useMemo(
    () => (resizeTaxonomyGroups ? resizeTaxonomyGroups.reduce((sum, g) => sum + g.presets.length, 0) : 0),
    [resizeTaxonomyGroups]
  );

  function toggleResizeGroup(slug: string) {
    setOpenResizeGroupSlugs((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  }

  const [cropDraft, setCropDraft] = useState<CropDraft | null>(null);
  const [cropBusy, setCropBusy] = useState(false);
  const [eraserLayerId, setEraserLayerId] = useState<string | null>(null);
  const [rotate3DLayerId, setRotate3DLayerId] = useState<string | null>(null);
  const [eraserMode, setEraserMode] = useState<'erase' | 'restore'>('erase');
  const [eraserSize, setEraserSize] = useState(31);
  const [aiEraserRunning, setAiEraserRunning] = useState(false);
  const [aiEraserProgress, setAiEraserProgress] = useState(0);
  const [aiEraserStatus, setAiEraserStatus] = useState('');
  const [inlineAiTool, setInlineAiTool] = useState<InlineAiTool | null>(null);
  const [inlineAiSourceFile, setInlineAiSourceFile] = useState<File | null>(null);
  const [backgroundRemovalRunning, setBackgroundRemovalRunning] = useState(false);
  const [backgroundRemovalProgress, setBackgroundRemovalProgress] = useState(0);
  const [notice, setNotice] = useState('');

  // Refs
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const fontInputRef = useRef<HTMLInputElement>(null);
  const projectImportRef = useRef<HTMLInputElement>(null);
  const nudgeHistoryActiveRef = useRef(false);
  const nudgeHistoryTimerRef = useRef<number | null>(null);
  const eraserSessionRef = useRef<{
    layerId: string;
    origCanvas: HTMLCanvasElement;
    maskCanvas: HTMLCanvasElement;
    outCanvas: HTMLCanvasElement;
    lastPt: { x: number; y: number } | null;
    lastFlushAt: number;
  } | null>(null);
  const aiEraserAbortRef = useRef<AbortController | null>(null);
  const copiedLayersRef = useRef<StudioLayer[]>([]);

  const activePage = pages[pageIndex] || pages[0];
  // Effective size of the current page (Task 10): its own override when
  // set, otherwise the project size. Layer creation, nudging, previews
  // and single-page exports resolve against this; multi-page PDF/GIF/
  // video exports resolve per page inside their exporters.
  const activePageSize = activePage
    ? resolvePageSize(activePage, { width, height })
    : { width, height };
  const primarySelectedId = selectedIds[0] || null;
  const selectedLayer =
    activePage?.layers.find((layer) => layer.id === primarySelectedId) || null;
  const selectedLayers = useMemo(
    () => (activePage?.layers || []).filter((l) => selectedIds.includes(l.id)),
    [activePage?.layers, selectedIds]
  );
  const hasGroupSelected = selectedLayers.some((l) => Boolean(l.groupId));
  const selectedImageLayer =
    selectedLayer?.kind === 'image'
      ? selectedLayer
      : activePage?.layers.find((layer) => layer.kind === 'image') || null;
  const locale = pathname.split('/').filter(Boolean)[0];
  const homeHref =
    locale && /^[a-z]{2}$/.test(locale) && locale !== 'editor' ? `/${locale}/` : '/';

  const allFonts = useMemo(() => [...customFonts, ...FONT_FAMILIES], [customFonts]);
  const totalLayers = useMemo(
    () => pages.reduce((acc, p) => acc + p.layers.length, 0),
    [pages]
  );
  const unresolvedCommentCount = useMemo(
    () => comments.filter((c) => !c.resolved).length,
    [comments]
  );

  const currentProjectState = useMemo<StudioProjectState>(
    () => ({
      editorType: 'studio',
      pages,
      pageIndex,
      width,
      height,
      autoExpand,
      comments,
      docMode,
      docContent: docMode === 'auto' ? docContent : undefined,
    }),
    [pages, pageIndex, width, height, autoExpand, comments, docMode, docContent]
  );

  const currentSignature = useMemo(
    () => computeStudioSignature(fileName, currentProjectState),
    [fileName, currentProjectState]
  );

  const hasUnsavedChanges = useMemo(() => {
    if (!lastSavedSignature) {
      if (docMode === 'auto') {
        return (
          docContent.bodyHtml !== DEFAULT_STUDIO_DOC_CONTENT.bodyHtml ||
          docContent.headerText !== DEFAULT_STUDIO_DOC_CONTENT.headerText ||
          docContent.footerText !== DEFAULT_STUDIO_DOC_CONTENT.footerText
        );
      }
      return totalLayers > 0 || pages.length > 1 || comments.length > 0;
    }
    return currentSignature !== lastSavedSignature;
  }, [comments.length, currentSignature, docContent, docMode, lastSavedSignature, pages.length, totalLayers]);

  const currentFormat = useMemo(
    () => findMatchingStudioFormat(width, height, formatId),
    [formatId, height, width]
  );

  const syncUrlDimensions = useCallback(
    (nextW: number, nextH: number, nextFormatId?: string | null, nextDocMode?: 'auto' | null) => {
      if (typeof window === 'undefined') return;
      const params = buildStudioEditorUrlParams({
        width: nextW,
        height: nextH,
        formatId: nextFormatId ?? findMatchingStudioFormat(nextW, nextH)?.id ?? null,
        docMode: nextDocMode ?? null,
      });
      window.history.replaceState({}, '', `${window.location.pathname}?${params.toString()}`);
    },
    []
  );

  const pushToast = useCallback(
    (tone: 'success' | 'info' | 'warning' | 'error', title: string, detail?: string) => {
      setNotice(detail ? `${title} — ${detail}` : title);
      toast.add({ title, description: detail, type: tone });
    },
    []
  );

  useEffect(() => {
    void listLocalProjects('studio').then(setLocalProjects);
    const initialMeta = loadUploadMeta();
    setUploadMeta(initialMeta);
    setUploadFolders(loadUploadFolders());
    void listStudioUploads().then((items) => {
      setUploads(
        items.map((item) => ({
          ...item,
          starred: Boolean(initialMeta[item.id]?.starred),
          folderId: initialMeta[item.id]?.folderId ?? null,
          url: URL.createObjectURL(item.blob),
        }))
      );
    });
    void listStudioFonts().then(async (records) => {
      const loaded: FontPreset[] = [];
      for (const rec of records) {
        try {
          const face = new FontFace(rec.id, rec.buffer);
          await face.load();
          (document.fonts as unknown as { add: (f: FontFace) => void }).add(face);
          loaded.push(customFontToPreset(rec));
        } catch {
          // Ignore malformed font entry
        }
      }
      setCustomFonts(loaded);
    });
    try {
      const savedEls = window.localStorage.getItem(RECENT_ELEMENTS_KEY);
      if (savedEls) setRecentElementKeys(JSON.parse(savedEls));
      const savedCombos = window.localStorage.getItem(RECENT_COMBOS_KEY);
      if (savedCombos) setRecentComboIds(JSON.parse(savedCombos));
    } catch {
      // Ignore storage failures
    }
    setKitCollection(loadUserKitCollection());
    try {
      const savedRecentFonts = window.localStorage.getItem('pixelify.studio.recent_fonts.v1');
      if (savedRecentFonts) setRecentFonts(JSON.parse(savedRecentFonts));
    } catch {
      // ignore
    }
    return () => {
      if (kitToastTimerRef.current) window.clearTimeout(kitToastTimerRef.current);
      if (kitBadgeTimerRef.current) window.clearTimeout(kitBadgeTimerRef.current);
    };
  }, []);

  const snapshot = useCallback(
    (): HistorySnapshot => ({ pages, pageIndex, width, height }),
    [pages, pageIndex, width, height]
  );

  const saveHistory = useCallback(() => {
    setHistory((cur) => ({
      past: [...cur.past.slice(-39), snapshot()],
      future: [],
    }));
  }, [snapshot]);

  const undo = useCallback(() => {
    if (mode !== 'editing') return;
    setHistory((cur) => {
      const prev = cur.past[cur.past.length - 1];
      if (!prev) return cur;
      setPages(prev.pages);
      setPageIndex(prev.pageIndex);
      setWidth(prev.width);
      setHeight(prev.height);
      return { past: cur.past.slice(0, -1), future: [snapshot(), ...cur.future] };
    });
  }, [mode, snapshot]);

  const redo = useCallback(() => {
    if (mode !== 'editing') return;
    setHistory((cur) => {
      const next = cur.future[0];
      if (!next) return cur;
      setPages(next.pages);
      setPageIndex(next.pageIndex);
      setWidth(next.width);
      setHeight(next.height);
      return { past: [...cur.past, snapshot()], future: cur.future.slice(1) };
    });
  }, [mode, snapshot]);

  const updateCurrentPage = useCallback(
    (change: (page: StudioPage) => StudioPage) => {
      setPages((cur) => cur.map((p, i) => (i === pageIndex ? change(p) : p)));
    },
    [pageIndex]
  );

  const addLayer = useCallback(
    (layer: Omit<StudioLayer, 'id'>) => {
      if (mode !== 'editing') return;
      saveHistory();
      const next: StudioLayer = { ...layer, id: uid() };
      updateCurrentPage((page) => ({ ...page, layers: [...page.layers, next] }));
      setSelectedIds([next.id]);
      setTableSelection(null);
      return next.id;
    },
    [mode, saveHistory, updateCurrentPage]
  );

  const updateLayer = useCallback(
    (layerId: string, changes: Partial<StudioLayer>) => {
      let growTargetPageIdx = -1;
      let nextPageHeight = height;
      let prevPageHeight = height;
      let pageHasOverride = false;

      setPages((cur) => {
        const mapped = cur.map((page, pIdx) => ({
          ...page,
          layers: page.layers.map((l) => {
            if (l.id !== layerId) return l;
            const updated = { ...l, ...changes };
            if (autoExpand && pIdx === pageIndex && updated.y + updated.h > 0.94) {
              const effSize = resolvePageSize(page, { width, height });
              prevPageHeight = effSize.height;
              pageHasOverride = validatePageSize(page);
              const neededBottomPx = (updated.y + updated.h) * prevPageHeight + 140;
              if (neededBottomPx > prevPageHeight && prevPageHeight < MAX_SIDE) {
                const candidate = Math.min(MAX_SIDE, Math.round(Math.max(prevPageHeight + 220, neededBottomPx)));
                nextPageHeight = pageHasOverride ? clampPageHeight(effSize.width, candidate) : candidate;
                growTargetPageIdx = pIdx;
              }
            }
            return updated;
          }),
        }));

        if (growTargetPageIdx !== -1 && nextPageHeight > prevPageHeight) {
          const yScale = prevPageHeight / Math.max(1, nextPageHeight);
          return mapped.map((page, pIdx) =>
            pIdx === growTargetPageIdx
              ? {
                  ...page,
                  ...(pageHasOverride ? { height: nextPageHeight } : {}),
                  layers: page.layers.map((l) => ({
                    ...l,
                    y: l.y * yScale,
                    h: l.h * yScale,
                  })),
                }
              : page
          );
        }
        return mapped;
      });

      if (growTargetPageIdx !== -1 && nextPageHeight > prevPageHeight && !pageHasOverride) {
        setHeight(nextPageHeight);
      }
    },
    [autoExpand, height, pageIndex, width]
  );

  const batchUpdateLayers = useCallback(
    (updates: { id: string; changes: Partial<StudioLayer> }[]) => {
      if (!updates.length) return;
      const map = new Map(updates.map((u) => [u.id, u.changes]));
      setPages((cur) =>
        cur.map((page) => ({
          ...page,
          layers: page.layers.map((l) => {
            const patch = map.get(l.id);
            return patch ? { ...l, ...patch } : l;
          }),
        }))
      );
    },
    []
  );

  const deleteLayerById = useCallback(
    (layerId: string) => {
      if (mode !== 'editing') return;
      saveHistory();
      setPages((cur) =>
        cur.map((page) => ({
          ...page,
          layers: page.layers.filter((l) => l.id !== layerId),
        }))
      );
      setSelectedIds((cur) => cur.filter((id) => id !== layerId));
      if (inlineEditId === layerId) setInlineEditId(null);
    },
    [inlineEditId, mode, saveHistory]
  );

  const deleteSelectedLayers = useCallback(() => {
    if (mode !== 'editing' || !selectedIds.length) return;
    saveHistory();
    const idSet = new Set(selectedIds);
    setPages((cur) =>
      cur.map((page) => ({
        ...page,
        layers: page.layers.filter((l) => !idSet.has(l.id)),
      }))
    );
    setSelectedIds([]);
    setInlineEditId(null);
    setTableSelection(null);
  }, [mode, saveHistory, selectedIds]);

  const duplicateLayerById = useCallback(
    (layerId: string) => {
      if (mode !== 'editing' || !activePage) return;
      const target = activePage.layers.find((l) => l.id === layerId);
      if (!target) return;
      saveHistory();
      const copy: StudioLayer = {
        ...target,
        id: uid(),
        groupId: undefined,
        name: `${target.name} copy`,
        x: Math.min(0.85, target.x + 0.03),
        y: Math.min(0.85, target.y + 0.03),
        locked: false,
      };
      updateCurrentPage((page) => ({ ...page, layers: [...page.layers, copy] }));
      setSelectedIds([copy.id]);
    },
    [activePage, mode, saveHistory, updateCurrentPage]
  );

  const duplicateSelectedLayers = useCallback(() => {
    if (mode !== 'editing' || !activePage || !selectedIds.length) return;
    const targets = activePage.layers.filter((l) => selectedIds.includes(l.id));
    if (!targets.length) return;
    saveHistory();
    const newGroupId = targets.length > 1 ? uid() : undefined;
    const copies: StudioLayer[] = targets.map((t) => ({
      ...t,
      id: uid(),
      groupId: newGroupId,
      name: `${t.name} copy`,
      x: Math.min(0.85, t.x + 0.03),
      y: Math.min(0.85, t.y + 0.03),
      locked: false,
    }));
    updateCurrentPage((page) => ({ ...page, layers: [...page.layers, ...copies] }));
    setSelectedIds(copies.map((c) => c.id));
  }, [activePage, mode, saveHistory, selectedIds, updateCurrentPage]);

  const copySelectedLayers = useCallback(() => {
    if (!activePage || !selectedIds.length) return;
    copiedLayersRef.current = activePage.layers.filter((layer) => selectedIds.includes(layer.id)).map((layer) => ({ ...layer }));
  }, [activePage, selectedIds]);

  const pasteLayers = useCallback(() => {
    if (mode !== 'editing' || !activePage || !copiedLayersRef.current.length) return;
    saveHistory();
    const groups = new Map<string, string>();
    const pasted = copiedLayersRef.current.map((layer) => {
      const groupId = layer.groupId ? (groups.get(layer.groupId) || uid()) : undefined;
      if (layer.groupId && groupId) groups.set(layer.groupId, groupId);
      return { ...layer, id: uid(), groupId, name: `${layer.name} copy`, x: Math.min(0.94, layer.x + 0.025), y: Math.min(0.94, layer.y + 0.025), locked: false };
    });
    updateCurrentPage((page) => ({ ...page, layers: [...page.layers, ...pasted] }));
    setSelectedIds(pasted.map((layer) => layer.id));
  }, [activePage, mode, saveHistory, updateCurrentPage]);

  const handleGroupSelected = useCallback(() => {
    if (selectedIds.length < 2) return;
    saveHistory();
    const newGroupId = uid();
    batchUpdateLayers(
      selectedIds.map((id) => ({ id, changes: { groupId: newGroupId } }))
    );
    pushToast('success', 'Layers grouped', 'Move or resize them together in one box.');
  }, [batchUpdateLayers, pushToast, saveHistory, selectedIds]);

  const handleUngroupSelected = useCallback(() => {
    if (!selectedLayers.length) return;
    saveHistory();
    batchUpdateLayers(
      selectedLayers.map((l) => ({ id: l.id, changes: { groupId: undefined } }))
    );
    if (selectedLayers[0]) setSelectedIds([selectedLayers[0].id]);
    pushToast('info', 'Group ungrouped', 'Select and edit each item individually.');
  }, [batchUpdateLayers, pushToast, saveHistory, selectedLayers]);

  const handleReorderLayer = useCallback(
    (layerId: string, direction: 'forward' | 'backward' | 'front' | 'back') => {
      if (mode !== 'editing') return;
      saveHistory();
      updateCurrentPage((page) => ({
        ...page,
        layers: reorderLayer(page.layers, layerId, direction),
      }));
    },
    [mode, saveHistory, updateCurrentPage]
  );

  const handleMoveLayer = useCallback((layerId: string, targetIndex: number) => {
    if (mode !== 'editing') return;
    saveHistory();
    updateCurrentPage((page) => ({ ...page, layers: moveLayerToIndex(page.layers, layerId, targetIndex) }));
  }, [mode, saveHistory, updateCurrentPage]);

  const toggleStyleCopy = useCallback(() => {
    if (copiedStyle) {
      setCopiedStyle(null);
      return;
    }
    if (!selectedLayer) return;
    setCopiedStyle({
      color: selectedLayer.color,
      fontFamily: selectedLayer.fontFamily,
      fontSize: selectedLayer.fontSize,
      fontWeight: selectedLayer.fontWeight,
      bold: selectedLayer.bold,
      italic: selectedLayer.italic,
      underline: selectedLayer.underline,
      strikethrough: selectedLayer.strikethrough,
      uppercase: selectedLayer.uppercase,
      letterSpacing: selectedLayer.letterSpacing,
      lineHeight: selectedLayer.lineHeight,
      align: selectedLayer.align,
      bgPill: selectedLayer.bgPill,
      textShadow: selectedLayer.textShadow,
      depth: selectedLayer.depth,
      depthColor: selectedLayer.depthColor,
      depthEndColor: selectedLayer.depthEndColor,
      depthLayerColors: selectedLayer.depthLayerColors,
      depthAngle: selectedLayer.depthAngle,
      depthLayers: selectedLayer.depthLayers,
      depthFade: selectedLayer.depthFade,
      depthStyle: selectedLayer.depthStyle,
      hollowFace: selectedLayer.hollowFace,
      opacity: selectedLayer.opacity,
      borderRadius: selectedLayer.borderRadius,
      strokeColor: selectedLayer.strokeColor,
      strokeWidth: selectedLayer.strokeWidth,
      shadow: selectedLayer.shadow,
      glow: selectedLayer.glow,
      animation: selectedLayer.animation,
    });
    pushToast('info', 'Style copied', 'Click any layer on the canvas to paste this style.');
  }, [copiedStyle, pushToast, selectedLayer]);

  const pasteStyleToLayer = useCallback(
    (targetId: string) => {
      if (!copiedStyle) return;
      saveHistory();
      updateLayer(targetId, copiedStyle);
      setCopiedStyle(null);
      setSelectedIds([targetId]);
      pushToast('success', 'Style applied');
    },
    [copiedStyle, pushToast, saveHistory, updateLayer]
  );

  const addImageFile = useCallback(
    (file: File, replaceLayerId?: string) => {
      if (file.size > MAX_IMAGE_BYTES) {
        pushToast('warning', 'Image too large', 'Choose an image under 25 MB.');
        return;
      }
      const src = URL.createObjectURL(file);
      const probe = new Image();
      probe.onload = async () => {
        probe.onload = null;
        probe.onerror = null;
        if (probe.naturalWidth * probe.naturalHeight > MAX_IMAGE_PIXELS) {
          URL.revokeObjectURL(src);
          pushToast('warning', 'Image exceeds 32 MP limit');
          return;
        }
        const uploadId = uid();
        const uploadSummary: StudioUploadSummary = {
          id: uploadId,
          name: file.name,
          mimeType: file.type || 'image/png',
          width: probe.naturalWidth,
          height: probe.naturalHeight,
          createdAt: Date.now(),
          blob: file,
          url: src,
        };
        await saveStudioUpload(uploadSummary);
        setUploads((prev) => [uploadSummary, ...prev]);

        if (docMode === 'auto' && docWorkspaceRef.current && !replaceLayerId) {
          const reader = new FileReader();
          reader.onload = () => {
            const dataUrl = typeof reader.result === 'string' ? reader.result : src;
            docWorkspaceRef.current?.insertImage(dataUrl, file.name);
            pushToast('success', 'Image inserted into document', file.name);
          };
          reader.readAsDataURL(file);
          return;
        }

        if (replaceLayerId) {
          saveHistory();
          updateLayer(replaceLayerId, {
            src,
            blob: file,
            uploadId,
            name: file.name,
            naturalWidth: probe.naturalWidth,
            naturalHeight: probe.naturalHeight,
          });
          pushToast('success', 'Image replaced', file.name);
        } else {
          const aspect = probe.naturalWidth / Math.max(1, probe.naturalHeight);
          const canvasAspect = activePageSize.width / Math.max(1, activePageSize.height);
          let w = 0.62;
          let h = (w * canvasAspect) / aspect;
          if (h > 0.72) {
            h = 0.72;
            w = (h * aspect) / canvasAspect;
          }
          addLayer({
            kind: 'image',
            name: file.name,
            x: (1 - w) / 2,
            y: (1 - h) / 2,
            w,
            h,
            color: '#ffffff',
            src,
            blob: file,
            uploadId,
            naturalWidth: probe.naturalWidth,
            naturalHeight: probe.naturalHeight,
            aspectLocked: true,
          });
          pushToast('success', 'Image added', file.name);
        }
      };
      probe.onerror = () => {
        URL.revokeObjectURL(src);
        pushToast('error', 'Could not decode image', 'Try PNG, JPEG, WebP, or AVIF.');
      };
      probe.src = src;
    },
    [addLayer, docMode, height, pushToast, saveHistory, updateLayer, width, activePageSize.width, activePageSize.height]
  );

  const starterAppliedRef = useRef(false);
  useEffect(() => {
    if (starterAppliedRef.current) return;
    const starter = search.get('starter');
    const projectParam = search.get('project');
    if (!starter || projectParam) return;
    if (starter !== 'sheet' && starter !== 'form' && starter !== 'table') return;
    starterAppliedRef.current = true;
    setAutoExpand(true);

    const layerId = uid();
    let layer: StudioLayer | null = null;
    if (starter === 'table') {
      layer = {
        id: layerId,
        kind: 'table',
        name: 'Auto-size Data Table',
        x: 0.06,
        y: 0.08,
        w: 0.88,
        h: 0.56,
        color: '#ffffff',
        table: createDefaultTable(6, 4, '#2e3446', '#ffffff'),
        aspectLocked: false,
      };
      setFileName('Untitled Table');
    } else if (starter === 'sheet') {
      const preset = ELEMENT_PRESETS.find((p) => p.kind === 'sheet');
      layer = {
        id: layerId,
        kind: 'element',
        name: preset?.name || 'Auto-size Spreadsheet',
        elementType: 'shape',
        elementKind: 'sheet',
        elementKey: preset?.key || 'sheet-budget',
        x: 0.06,
        y: 0.06,
        w: 0.88,
        h: 0.64,
        color: '#22c55e',
        sheet: preset?.sheet || {
          title: 'Budget & Totals',
          columns: ['Category', 'Q1', 'Q2', 'Total'],
          rows: [
            ['Design', '1200', '1450', '=B2+C2'],
            ['Marketing', '2400', '2900', '=B3+C3'],
            ['Hosting', '480', '520', '=B4+C4'],
            ['Grand Total', '=SUM(B2:B4)', '=SUM(C2:C4)', '=SUM(D2:D4)'],
          ],
          showGridLetters: true,
          theme: 'auto',
        },
        aspectLocked: false,
      };
      setFileName('Untitled Spreadsheet');
    } else if (starter === 'form') {
      const preset = ELEMENT_PRESETS.find((p) => p.kind === 'form');
      layer = {
        id: layerId,
        kind: 'element',
        name: preset?.name || 'Interactive Form',
        elementType: 'shape',
        elementKind: 'form',
        elementKey: preset?.key || 'form-contact',
        x: 0.1,
        y: 0.06,
        w: 0.8,
        h: 0.78,
        color: '#a855f7',
        form: preset?.form || {
          title: 'Lead Registration Form',
          description: 'Design once, publish as a 24-hour hosted link, or export JSON and visual templates.',
          variant: 'card',
          tone: 'auto',
          columns: 1,
          accentColor: '#a855f7',
          borderRadius: 14,
          fields: [
            { id: 'name', kind: 'text', label: 'Full Name', placeholder: 'Enter name', required: true },
            { id: 'email', kind: 'email', label: 'Email Address', placeholder: 'name@company.com', required: true, validation: 'email' },
            { id: 'plan', kind: 'select', label: 'Plan Interest', options: ['Starter', 'Pro', 'Team'], required: true },
            { id: 'notes', kind: 'textarea', label: 'Notes', placeholder: 'Tell us more...' },
            { id: 'submit', kind: 'button', label: 'Submit Response' },
          ],
        },
        aspectLocked: false,
      };
      setFileName('Untitled Form');
    }

    if (layer) {
      setPages([{ id: uid(), title: '', background: '#0e1015', layers: [layer] }]);
      setSelectedIds([layer.id]);
      setInspectorTarget(starter);
      setDrawerCollapsed(starter === 'sheet' || starter === 'table');
      if (starter === 'sheet' || starter === 'table') {
        setStageWorkspace({ kind: starter, layerId: layer.id });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handoffHandledRef = useRef<string | null>(null);
  useEffect(() => {
    const token = search.get('handoff');
    if (!token || handoffHandledRef.current === token) return;
    handoffHandledRef.current = token;
    void takeHandoff(token).then((received) => {
      const url = new URL(window.location.href);
      url.searchParams.delete('handoff');
      window.history.replaceState({}, '', `${url.pathname}${url.search}`);
      if (!received) {
        pushToast('warning', 'Could not restore handoff image', 'Please upload it again.');
        return;
      }
      setFileName(received.name.replace(/\.[^.]+$/, '') || 'Untitled design');
      addImageFile(
        new File([received.blob], received.name, {
          type: received.type || received.blob.type || 'image/png',
        })
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveProject = useCallback(
    async (asCopy = false, silent = false) => {
      if (!activePage || projectBusy) return;
      const activeWs = stageWorkspaceRef.current;
      if (activeWs?.kind === 'sheet' && univerWorkspaceRef.current) {
        const latestSheet = univerWorkspaceRef.current.getSnapshotSpec();
        updateLayer(activeWs.layerId, { sheet: latestSheet });
      } else if (activeWs?.kind === 'table' && tableWorkspaceRef.current) {
        const latestTable = tableWorkspaceRef.current.getTableData();
        updateLayer(activeWs.layerId, { table: latestTable });
      }
      const cleanName = fileName.trim() || 'Untitled design';

      if (!asCopy && currentProjectId && currentSignature === lastSavedSignature) {
        if (!silent) {
          pushToast(
            'info',
            'Already up to date',
            `No new changes to save for “${cleanName}” in ${STUDIO_STORAGE_LABEL}.`
          );
        }
        return;
      }

      setProjectBusy(true);
      try {
        if (!asCopy && !currentProjectId) {
          const duplicate = await findDuplicateStudioProject(cleanName, currentSignature);
          if (duplicate) {
            setCurrentProjectId(duplicate.id);
            setLastSavedSignature(currentSignature);
            setLastSavedAt(duplicate.updatedAt);
            if (!silent) {
              pushToast(
                'warning',
                'Duplicate project prevented',
                `An identical design (“${duplicate.name}”) is already saved in ${STUDIO_STORAGE_LABEL}.`
              );
            }
            return;
          }
        }

        const targetId = asCopy || !currentProjectId ? uid() : currentProjectId;
        const firstImage = pages
          .flatMap((p) => p.layers)
          .find((l) => l.kind === 'image' && l.blob);
        const preview = await renderStudioPageToBlob(
          activePage,
          pageIndex,
          pages.length,
          activePageSize.width,
          activePageSize.height,
          'png'
        );

        const receipt = await saveLocalProject<StudioProjectState>({
          id: targetId,
          name: asCopy && currentProjectId ? `${cleanName} (Copy)` : cleanName,
          sourceName: firstImage?.name || `${cleanName}.png`,
          updatedAt: Date.now(),
          hasResult: true,
          signature: currentSignature,
          width,
          height,
          pageCount: pages.length,
          layerCount: totalLayers,
          source: firstImage?.blob || preview,
          result: preview,
          state: currentProjectState,
        });

        setCurrentProjectId(receipt.id);
        setLastSavedSignature(currentSignature);
        setLastSavedAt(receipt.updatedAt);
        const kb = Math.max(1, Math.round(receipt.byteSize / 1024));
        const whatMsg = `Saved “${receipt.name}” (${pages.length} ${
          pages.length === 1 ? 'page' : 'pages'
        }, ${totalLayers} layers, ${width}×${height} px, ${kb} KB)`;
        setLastSaveMessage(`${whatMsg} → ${receipt.storageLocation}`);
        setLocalProjects(await listLocalProjects('studio'));
        if (!silent) {
          pushToast('success', whatMsg, `Location: ${receipt.storageLocation}`);
        }
      } catch (err) {
        if (!silent) {
          pushToast(
            'error',
            'Save failed',
            err instanceof Error ? err.message : 'Could not save project locally.'
          );
        }
      } finally {
        setProjectBusy(false);
      }
    },
    [
      activePage,
      currentProjectId,
      currentProjectState,
      currentSignature,
      fileName,
      height,
      lastSavedSignature,
      pageIndex,
      pages,
      projectBusy,
      pushToast,
      totalLayers,
      width,
      activePageSize.width,
      activePageSize.height,
    ]
  );

  // Automatic background project save after any meaningful canvas change
  const pageBgForAutoSave = activePage?.background || '#ffffff';
  const hasMeaningfulContent =
    currentProjectId !== null ||
    totalLayers > 0 ||
    pages.length > 1 ||
    pageBgForAutoSave !== '#ffffff' ||
    comments.length > 0 ||
    fileName.trim() !== 'Untitled design';

  useEffect(() => {
    if (!hasMeaningfulContent || projectBusy || cropDraft !== null) return;
    if (currentSignature === lastSavedSignature) return;
    const timer = window.setTimeout(() => {
      void handleSaveProject(false, true);
    }, 750);
    return () => window.clearTimeout(timer);
  }, [
    cropDraft,
    currentSignature,
    handleSaveProject,
    hasMeaningfulContent,
    lastSavedSignature,
    projectBusy,
  ]);

  // Task 17: automatic version snapshots — at most one per 10 minutes of
  // dirty work, taken after the existing autosave cadence above persists
  // a change (lastSavedAt advance gates it). Manual snapshots in the
  // Projects drawer are always kept; oldest autos prune at the cap.
  // Final-fix Item 4: snapshots store the state object natively (IndexedDB
  // structured-clones it, Blobs included) instead of re-exporting the whole
  // project JSON on every autosave; saveVersion applies the byte-cap guard.

  useEffect(() => {
    if (!currentProjectId || !lastSavedAt) return;
    const now = Date.now();
    if (now - lastAutoVersionAtRef.current < 10 * 60 * 1000) return;
    if (lastSavedAt <= lastAutoVersionAtRef.current) return;
    lastAutoVersionAtRef.current = now;
    const projectId = currentProjectId;
    const state = currentProjectState;
    void (async () => {
      try {
        await saveVersion(projectId, `Auto ${new Date(now).toLocaleString()}`, state, { manual: false });
      } catch {
        // Automatic snapshots are best-effort; the project itself is saved.
      }
    })();
  }, [currentProjectId, currentProjectState, fileName, lastSavedAt]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void handleSaveProject(false);
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        if (typing) return;
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'c' && !typing && selectedIds.length) {
        event.preventDefault();
        copySelectedLayers();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'v' && !typing && copiedLayersRef.current.length) {
        event.preventDefault();
        pasteLayers();
        return;
      }
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === 'd' &&
        selectedIds.length > 0 &&
        !typing
      ) {
        event.preventDefault();
        duplicateSelectedLayers();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'g' && !typing && mode === 'editing') {
        event.preventDefault();
        if (event.shiftKey) {
          if (hasGroupSelected) handleUngroupSelected();
        } else if (selectedIds.length > 1) {
          handleGroupSelected();
        }
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'a' && !typing && mode === 'editing' && docMode !== 'auto') {
        event.preventDefault();
        const selectable = (activePage?.layers || [])
          .filter((l) => l.visible !== false && !l.locked)
          .map((l) => l.id);
        setSelectedIds(selectable);
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'l' && !typing && mode === 'editing' && selectedLayers.length > 0) {
        event.preventDefault();
        saveHistory();
        const allLocked = selectedLayers.every((l) => l.locked);
        batchUpdateLayers(selectedLayers.map((l) => ({ id: l.id, changes: { locked: !allLocked } })));
        return;
      }
      if (
        (event.key === 'Backspace' || event.key === 'Delete') &&
        selectedIds.length > 0 &&
        !typing &&
        mode === 'editing'
      ) {
        event.preventDefault();
        deleteSelectedLayers();
        return;
      }
      if (event.key === '?' && !typing) {
        event.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }
      if (
        event.key.toLowerCase() === 't' &&
        !typing &&
        mode === 'editing' &&
        docMode !== 'auto' &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        event.preventDefault();
        const createdId = addTextBoxRef.current('Type here', 0.045, {
          x: 0.14,
          y: 0.36,
        });
        if (createdId) setInlineEditId(createdId);
        return;
      }
      if (event.key === 'Escape') {
        if (pendingTemplateId) {
          setPendingTemplateId(null);
          return;
        }
        if (shortcutsOpen) {
          setShortcutsOpen(false);
          return;
        }
        if (inlineEditId) {
          setInlineEditId(null);
          return;
        }
        setSelectedIds([]);
        setCopiedStyle(null);
        setTableSelection(null);
        return;
      }
      if (
        selectedIds.length > 0 &&
        !typing &&
        mode === 'editing' &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)
      ) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        const dx = event.key === 'ArrowRight' ? step / activePageSize.width : event.key === 'ArrowLeft' ? -step / activePageSize.width : 0;
        const dy = event.key === 'ArrowDown' ? step / activePageSize.height : event.key === 'ArrowUp' ? -step / activePageSize.height : 0;
        const movable = selectedLayers.filter((l) => !l.locked);
        if (movable.length) {
          if (!nudgeHistoryActiveRef.current) {
            saveHistory();
            nudgeHistoryActiveRef.current = true;
          }
          if (nudgeHistoryTimerRef.current) window.clearTimeout(nudgeHistoryTimerRef.current);
          nudgeHistoryTimerRef.current = window.setTimeout(() => {
            nudgeHistoryActiveRef.current = false;
          }, 450);
          batchUpdateLayers(
            movable.map((l) => ({ id: l.id, changes: { x: l.x + dx, y: l.y + dy } }))
          );
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    batchUpdateLayers,
    copySelectedLayers,
    deleteSelectedLayers,
    docMode,
    duplicateSelectedLayers,
    handleSaveProject,
    height,
    activePageSize.height,
    inlineEditId,
    mode,
    pasteLayers,
    pendingTemplateId,
    redo,
    saveHistory,
    selectedIds,
    selectedLayers,
    shortcutsOpen,
    undo,
    width,
    activePageSize.width,
  ]);

  // OS Clipboard paste (images & plain text)
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (mode !== 'editing') return;
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;
      if (typing) return;

      const items = Array.from(event.clipboardData?.items || []);
      const imgItem = items.find((it) => it.type.startsWith('image/'));
      if (imgItem) {
        const file = imgItem.getAsFile();
        if (file) {
          event.preventDefault();
          addImageFile(file);
          return;
        }
      }
      const textData = event.clipboardData?.getData('text/plain')?.trim();
      if (textData && !copiedLayersRef.current.length) {
        event.preventDefault();
        addTextBox(textData, 0.035);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, width, height]);

  // Contrast-aware creation helpers
  const pageBg = activePage?.background || '#ffffff';
  const contrastInk = getContrastInk(pageBg);
  const contrastBorder = getContrastBorder(pageBg);

  const addTextBox = (text: string, fontSizeRatio: number, options?: Partial<StudioLayer>): string => {
    if (docMode === 'auto' && docWorkspaceRef.current) {
      const level = fontSizeRatio >= 0.06 ? 1 : fontSizeRatio >= 0.045 ? 2 : fontSizeRatio >= 0.03 ? 3 : undefined;
      docWorkspaceRef.current.insertTextBlock(text, level);
      return '';
    }
    const fontSize = Math.max(14, Math.round(activePageSize.width * fontSizeRatio));
    const hasBg = Boolean(options?.bgPill && options.bgPill !== 'none');
    return addLayer({
      kind: 'text',
      name: text.slice(0, 24) || 'Text',
      x: 0.14,
      y: 0.36,
      w: 0.72,
      h: Math.max(0.11, fontSizeRatio * 2.3),
      text,
      color: hasBg ? options?.color || '#ffffff' : options?.color || contrastInk,
      fontSize,
      fontFamily: 'Plus Jakarta Sans',
      fontWeight: 'bold',
      bold: true,
      align: 'center',
      lineHeight: 1.15,
      aspectLocked: false,
      ...options,
    }) ?? '';
  };
  const addTextBoxRef = useRef(addTextBox);
  addTextBoxRef.current = addTextBox;

  const addDynamicText = (token: DynamicTextToken) => {
    addLayer({
      kind: 'text',
      name: token === 'page-number' ? 'Page number' : 'Page X of Y',
      x: 0.4,
      y: 0.88,
      w: 0.2,
      h: 0.06,
      text: token === 'page-number' ? '{{page}}' : '{{page_of_total}}',
      dynamicToken: token,
      color: contrastInk,
      opacity: 0.75,
      fontSize: Math.max(16, Math.round(activePageSize.width * 0.022)),
      fontFamily: 'Inter',
      fontWeight: '600',
      bold: true,
      align: 'center',
    });
  };

  const recordRecentCombo = (comboId: string) => {
    setRecentComboIds((prev) => {
      const next = [comboId, ...prev.filter((id) => id !== comboId)].slice(0, 8);
      try {
        window.localStorage.setItem(RECENT_COMBOS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const addFontCombination = (combo: FontCombination) => {
    if (mode !== 'editing') return;
    ensureFontsLoaded(combo.lines.map((l) => l.fontFamily));
    saveHistory();
    // Group multi-line font combinations so they move & resize together as one unit (can be ungrouped anytime)
    const groupId = combo.lines.length > 1 ? uid() : undefined;
    // Compute clean non-overlapping vertical layout based on actual font sizes & line heights
    const lineHeightsNorm = combo.lines.map((line) => {
      const fsPx = Math.max(20, Math.round((line.fontSize / 480) * activePageSize.width));
      const lh = line.lineHeight || 1.18;
      return Math.max(0.06, (fsPx * lh * 1.25) / Math.max(1, activePageSize.height));
    });
    const totalStackH =
      lineHeightsNorm.reduce((acc, h) => acc + h, 0) +
      Math.max(0, combo.lines.length - 1) * 0.012;
    let cursorY = Math.max(0.06, Math.min(0.88 - totalStackH, 0.5 - totalStackH / 2));

    const created: StudioLayer[] = combo.lines.map((line, idx) => {
      const hasBg = Boolean(line.bgPill && line.bgPill !== 'none');
      const adaptedColor = hasBg ? line.color : adaptColorForBackground(line.color, pageBg);
      const lineH = lineHeightsNorm[idx];
      const y = Math.max(0.05, Math.min(0.92 - lineH, cursorY));
      cursorY += lineH + 0.012;
      return {
        id: uid(),
        groupId,
        kind: 'text',
        name: line.text,
        x: 0.12,
        y,
        w: 0.76,
        h: lineH,
        text: line.text,
        fontFamily: line.fontFamily,
        fontSize: Math.max(20, Math.round((line.fontSize / 480) * activePageSize.width)),
        fontWeight: line.fontWeight,
        bold: line.fontWeight === 'bold' || line.fontWeight === '900' || line.fontWeight === '800',
        italic: line.italic,
        underline: line.underline,
        uppercase: line.uppercase,
        letterSpacing: line.letterSpacing,
        lineHeight: line.lineHeight || 1.15,
        color: adaptedColor,
        align: 'center',
        bgPill: line.bgPill || 'none',
        shadow: line.shadow,
        glow: line.glow,
        strokeColor: line.strokeColor,
        strokeWidth: line.strokeWidth,
        textShadow: line.textShadow,
      };
    });
    updateCurrentPage((page) => ({ ...page, layers: [...page.layers, ...created] }));
    setSelectedIds(created.map((c) => c.id));
    recordRecentCombo(combo.id);
    pushToast(
      'success',
      `Added “${combo.name}”`,
      groupId ? 'Grouped as one box — double-click a line to edit or Ungroup.' : undefined
    );
  };

  const addDepthText = (preset: StudioDepthTextPreset) => {
    const hasBg = Boolean(preset.bgPill && preset.bgPill !== 'none');
    const preserveColor =
      hasBg ||
      Boolean(preset.gradientFill) ||
      Boolean(preset.hollowFace) ||
      preset.depthStyle === 'rainbow';
    addLayer({
      kind: 'text',
      name: preset.name,
      x: 0.12,
      y: 0.38,
      w: 0.76,
      h: 0.2,
      text: preset.text,
      fontFamily: preset.fontFamily,
      fontSize: Math.max(28, Math.round((preset.fontSize / 480) * activePageSize.width)),
      fontWeight: preset.fontWeight,
      bold: true,
      italic: preset.italic,
      letterSpacing: preset.letterSpacing,
      uppercase: preset.uppercase,
      color: preserveColor ? preset.color : adaptColorForBackground(preset.color, pageBg),
      gradientFill: preset.gradientFill,
      glow: preset.glow,
      textShadow: preset.textShadow,
      align: 'center',
      bgPill: preset.bgPill || 'none',
      strokeColor: preset.strokeColor,
      strokeWidth: preset.strokeWidth,
      depth: preset.depth,
      depthColor: preset.depthColor,
      depthEndColor: preset.depthEndColor,
      depthLayerColors: preset.depthLayerColors,
      depthAngle: preset.depthAngle,
      depthLayers: preset.depthLayers,
      depthFade: preset.depthFade,
      depthStyle: preset.depthStyle,
      hollowFace: preset.hollowFace,
      animation: preset.animation,
    });
  };

  const recordRecentElement = (key: string) => {
    setRecentElementKeys((prev) => {
      const next = [key, ...prev.filter((k) => k !== key)].slice(0, 12);
      try {
        window.localStorage.setItem(RECENT_ELEMENTS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const addRealTable = (rows = 5, cols = 4) => {
    if (docMode === 'auto' && docWorkspaceRef.current) {
      docWorkspaceRef.current.insertTable(rows, cols);
      return;
    }
    addLayer({
      kind: 'table',
      name: 'Table',
      x: 0.16,
      y: 0.26,
      w: 0.68,
      h: 0.44,
      color: contrastInk,
      table: createDefaultTable(rows, cols, contrastBorder, contrastInk),
      aspectLocked: false,
    });
  };

  const addAnimatedIcon = async (spec: AnimatedIconSpec) => {
    if (docMode === 'auto' && docWorkspaceRef.current) {
      const svg = await resolveAnimatedIconSvgMarkup(spec, contrastInk, 128, true);
      if (svg) {
        const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
        docWorkspaceRef.current.insertImage(dataUrl, spec.label);
        pushToast('success', 'Animated icon inserted', spec.label);
      }
      return;
    }
    const wNorm = 0.2;
    const hNorm = (wNorm * activePageSize.width) / Math.max(1, activePageSize.height);
    addLayer({
      kind: 'element',
      name: spec.label,
      elementType: 'sticker',
      elementKind: 'animated-icon',
      elementKey: spec.iconId,
      x: (1 - wNorm) / 2,
      y: (1 - hNorm) / 2,
      w: wNorm,
      h: hNorm,
      color: contrastInk === '#ffffff' ? '#ffffff' : '#0099ff',
      animatedIcon: spec,
      aspectLocked: true,
    });
    pushToast('success', `Added ${spec.label}`, 'Customize style, color, speed & trigger in the top bar');
  };

  const addStudioIcon = (icon: IconRecord, options: IconStyleOptions, scale: number) => {
    const spec = { icon, options, scale };
    if (docMode === 'auto' && docWorkspaceRef.current) {
      const dataUrl = buildStudioIconDataUri(spec, options.fg, 512, `pf-doc-${Date.now()}`);
      docWorkspaceRef.current.insertImage(dataUrl, icon.label);
      pushToast('success', 'Icon inserted into document', icon.label);
      return;
    }
    const aspect = icon.width / Math.max(1, icon.height);
    const wNorm = Math.max(0.06, Math.min(0.6, scale));
    const hNorm = (wNorm * (activePageSize.width / Math.max(1, activePageSize.height))) / aspect;
    addLayer({
      kind: 'element',
      name: icon.label,
      elementType: 'sticker',
      elementKind: 'studio-icon',
      elementKey: icon.id,
      x: (1 - wNorm) / 2,
      y: (1 - hNorm) / 2,
      w: wNorm,
      h: Math.min(0.9, hNorm),
      color: options.fg,
      studioIcon: spec,
      aspectLocked: true,
    });
    pushToast(
      'success',
      `Added ${icon.label}`,
      icon.color
        ? 'Resize or rotate it from the toolbar'
        : 'Recolour, resize or rotate it from the toolbar'
    );
  };

  const addVectorShape = (spec: StudioShapeSpec) => {
    const initialColor = spec.colorMode === 'solid' ? contrastInk : '#0099ff';
    if (docMode === 'auto' && docWorkspaceRef.current) {
      const dataUrl = buildStudioShapeDataUri(
        spec,
        { color: spec.colorMode === 'solid' ? '#0f172a' : initialColor },
        `pf-doc-shape-${Date.now()}`
      );
      docWorkspaceRef.current.insertImage(dataUrl, spec.label);
      pushToast('success', 'Shape inserted into document', spec.label);
      return;
    }
    const vbParts = spec.viewBox.trim().split(/[\s,]+/).map(Number);
    const vbW = vbParts.length === 4 && vbParts[2] > 0 ? vbParts[2] : 200;
    const vbH = vbParts.length === 4 && vbParts[3] > 0 ? vbParts[3] : 200;
    const aspect = vbW / Math.max(1, vbH);
    const wNorm = 0.28;
    const hNorm = Math.min(0.85, (wNorm * (activePageSize.width / Math.max(1, activePageSize.height))) / aspect);
    addLayer({
      kind: 'element',
      name: spec.label,
      elementType: 'shape',
      elementKind: 'vector-shape',
      elementKey: spec.shapeId,
      x: (1 - wNorm) / 2,
      y: (1 - hNorm) / 2,
      w: wNorm,
      h: hNorm,
      color: initialColor,
      shapeSpec: spec,
      aspectLocked: true,
    });
    pushToast(
      'success',
      `Added ${spec.label}`,
      'Recolor, toggle style, resize or rotate from the canvas toolbar'
    );
  };

  const addPixabotsAsset = (asset: PixabotsInsertPayload) => {
    if (docMode === 'auto' && docWorkspaceRef.current) {
      docWorkspaceRef.current.insertImage(asset.url, asset.label);
      pushToast('success', `Inserted ${asset.label}`, `${asset.kind.toUpperCase()} added to document`);
      return;
    }
    const wNorm = 0.28;
    const hNorm = (wNorm * activePageSize.width) / Math.max(1, activePageSize.height);
    addLayer({
      kind: 'image',
      name: asset.label,
      x: (1 - wNorm) / 2,
      y: (1 - hNorm) / 2,
      w: wNorm,
      h: hNorm,
      color: '#ffffff',
      src: asset.url,
      naturalWidth: asset.width,
      naturalHeight: asset.height,
      objectFit: 'contain',
      aspectLocked: true,
    });
    pushToast(
      'success',
      `Added ${asset.label}`,
      asset.kind === 'gif' ? 'Animated GIF placed on canvas' : '1920px HD PNG placed on canvas'
    );
  };

  const updateModel3DSpec = useCallback(
    (layerId: string, patch: Partial<StudioModel3DSpec>, commit = false) => {
      if (commit) saveHistory();
      setPages((cur) =>
        cur.map((page) => ({
          ...page,
          layers: page.layers.map((l) =>
            l.id === layerId && l.model3d
              ? { ...l, model3d: { ...l.model3d, ...patch } }
              : l
          ),
        }))
      );
    },
    [saveHistory]
  );

  const addModel3D = (spec: StudioModel3DSpec) => {
    const wNorm = 0.28;
    const hNorm = (wNorm * activePageSize.width) / Math.max(1, activePageSize.height);
    addLayer({
      kind: 'model3d',
      name: spec.label,
      x: (1 - wNorm) / 2,
      y: (1 - hNorm) / 2,
      w: wNorm,
      h: hNorm,
      color: '#ffffff',
      aspectLocked: true,
      model3d: spec,
    });
    setRotate3DLayerId(null);
    pushToast('success', `Added ${spec.label}`, 'Switch Angle/Style or click “3D Mesh” to orbit');
  };

  const addRasterIllustration = (payload: {
    item: { label: string; format: string; width: number; height: number };
    url: string;
  }) => {
    if (docMode === 'auto' && docWorkspaceRef.current) {
      docWorkspaceRef.current.insertImage(payload.url, payload.item.label);
      pushToast('success', `Inserted ${payload.item.label}`, 'Illustration added to document');
      return;
    }
    const aspect = payload.item.width / Math.max(1, payload.item.height);
    const wNorm = 0.3;
    const hNorm = Math.min(0.85, (wNorm * (activePageSize.width / Math.max(1, activePageSize.height))) / aspect);
    addLayer({
      kind: 'image',
      name: payload.item.label,
      x: (1 - wNorm) / 2,
      y: (1 - hNorm) / 2,
      w: wNorm,
      h: hNorm,
      color: '#ffffff',
      src: payload.url,
      naturalWidth: payload.item.width,
      naturalHeight: payload.item.height,
      objectFit: 'contain',
      aspectLocked: true,
    });
    pushToast('success', `Added ${payload.item.label}`, `${payload.item.format.toUpperCase()} illustration placed on canvas`);
  };

  const addElementPreset = (preset: ElementPreset) => {
    // Table presets spawn real editable tables instead of static images!
    if (preset.kind === 'table' || preset.section === 'tables') {
      const rows = (preset.grid?.rows?.length || 4) + 1;
      const cols = preset.grid?.columns?.length || 3;
      const table = createDefaultTable(rows, cols, contrastBorder, contrastInk);
      if (preset.grid) {
        preset.grid.columns.forEach((colLabel, c) => {
          table.cells[`0:${c}`] = {
            text: colLabel,
            bold: true,
            textColor: contrastInk,
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 16,
            align: 'left',
          };
        });
        preset.grid.rows.forEach((rowVals, rIdx) => {
          rowVals.forEach((val, c) => {
            table.cells[`${rIdx + 1}:${c}`] = {
              text: val,
              textColor: contrastInk,
              fontFamily: 'Inter',
              fontSize: 15,
              align: 'left',
            };
          });
        });
      }
      addLayer({
        kind: 'table',
        name: preset.name,
        x: 0.16,
        y: 0.26,
        w: 0.68,
        h: 0.42,
        color: contrastInk,
        table,
        aspectLocked: false,
      });
      setInspectorTarget('table');
      setDrawerCollapsed(false);
      recordRecentElement(preset.key);
      return;
    }

    const wNorm = ['chart', 'sheet', 'form', 'mockup'].includes(preset.kind || '')
      ? 0.56
      : Math.min(0.55, Math.max(0.18, preset.defaultSize / 680));
    const canvasAspect = activePageSize.width / Math.max(1, activePageSize.height);
    // Compute natural zero-scroll height for Form elements from renderFormToSvg.
    let hNorm =
      preset.kind === 'form'
        ? 0.68
        : preset.type === 'badge'
          ? wNorm / (preset.badgeAspect || getBadgeAspect(preset.badgeStyleId))
          : Math.min(0.75, wNorm * canvasAspect);
    if (preset.kind === 'form' && preset.form) {
      const targetPxW = Math.max(300, Math.round(wNorm * activePageSize.width));
      const measured = renderFormToSvg(preset.form, targetPxW, pageBg);
      hNorm = Math.min(1.6, Math.max(0.32, (measured.height / Math.max(1, activePageSize.height)) * 1.04));
    }
    addLayer({
      kind: 'element',
      name: preset.name,
      elementType: preset.type,
      elementKey: preset.key,
      elementKind: preset.kind || (preset.type === 'badge' ? 'badge' : 'path'),
      x: (1 - wNorm) / 2,
      y: (1 - hNorm) / 2,
      w: wNorm,
      h: hNorm,
      color: preset.type === 'badge' ? preset.defaultColor : adaptColorForBackground(preset.defaultColor, pageBg),
      badgeText: preset.badgeText,
      badgeSubtext: preset.badgeSubtext,
      badgeStyleId: preset.badgeStyleId,
      badgeFontId: preset.badgeFontId,
      path: preset.path,
      chart: preset.chart,
      grid: preset.grid,
      form: preset.form,
      sheet: preset.sheet,
      mockup: preset.mockup,
      audio: preset.audio,
      animation: preset.animation,
      aspectLocked: !['chart', 'sheet', 'form', 'mockup'].includes(preset.kind || ''),
    });
    if (
      preset.kind === 'chart' ||
      preset.kind === 'sheet' ||
      preset.kind === 'form' ||
      preset.kind === 'mockup'
    ) {
      setInspectorTarget(preset.kind);
      setDrawerCollapsed(false);
    }
    recordRecentElement(preset.key);
  };

  const addToolShape = (shape: ToolShapeOption) => {
    if (shape.kind === 'rect' || shape.kind === 'circle') {
      addLayer({
        kind: shape.kind,
        name: shape.label,
        x: 0.34,
        y: 0.34,
        w: 0.32,
        h: 0.32,
        color: '#0099ff',
        borderRadius: shape.borderRadius || 0,
      });
      return;
    }
    addLayer({
      kind: 'element',
      name: shape.label,
      elementType: 'shape',
      elementKey: shape.elementKey,
      elementKind: 'path',
      path: shape.path,
      x: 0.35,
      y: 0.35,
      w: 0.3,
      h: 0.3,
      color: '#0099ff',
      aspectLocked: true,
    });
  };

  const addToolLine = (variant: 'straight' | 'curved' | 'elbow') => {
    addLayer({
      kind: 'line',
      name: `${variant} line`,
      x: 0.25,
      y: 0.42,
      w: 0.5,
      h: variant === 'straight' ? 0.08 : 0.16,
      color: '#0099ff',
      strokeWidth: 4,
      lineSpec: { variant, dash: 'solid', startCap: 'none', endCap: 'none' },
      aspectLocked: false,
    });
  };

  const addStickyNote = (bgHex: string, textHex: string) => {
    addLayer({
      kind: 'text',
      name: 'Sticky note',
      isStickyNote: true,
      x: 0.32,
      y: 0.32,
      w: 0.34,
      h: 0.32,
      text: 'Sticky note…',
      color: textHex,
      bgPill: bgHex,
      fontSize: Math.max(18, Math.round(activePageSize.width * 0.028)),
      fontFamily: 'Caveat',
      fontWeight: 'bold',
      bold: true,
      align: 'center',
      borderRadius: 12,
      aspectLocked: false,
    });
  };

  const addFrameOrGrid = (preset: FramePreset) => {
    if (preset.kind === 'collage' && preset.collageLayoutId) {
      addLayer({
        kind: 'collage',
        name: preset.name,
        x: 0.14,
        y: 0.16,
        w: 0.72,
        h: 0.68,
        color: '#1c1c1c',
        collage: createCollageSpec(preset.collageLayoutId),
        aspectLocked: false,
      });
      setInspectorTarget('collage');
      setDrawerCollapsed(false);
      return;
    }
    if (preset.slot) {
      // Placeholder photo slot (Task 11): an image layer whose frame stays
      // fixed while the occupant photo swaps via Replace / Reset.
      addLayer({
        kind: 'image',
        name: preset.name || 'Photo slot',
        x: 0.3,
        y: 0.3,
        w: 0.4,
        h: 0.4,
        color: '#1c1c1c',
        strokeColor: '#262626',
        strokeWidth: 2,
        borderRadius: preset.borderRadius || 0,
        imageMask:
          preset.imageMask ??
          (preset.kind === 'circle'
            ? 'circle'
            : preset.borderRadius && preset.borderRadius < 999
              ? 'rounded'
              : undefined),
        objectFit: 'cover',
        slot: { fit: 'cover' },
      });
      return;
    }
    if (preset.kind === 'circle' || preset.kind === 'rect') {
      addLayer({
        kind: preset.kind,
        name: preset.name,
        x: 0.3,
        y: 0.3,
        w: 0.4,
        h: 0.4,
        color: '#1c1c1c',
        strokeColor: '#0099ff',
        strokeWidth: 3,
        borderRadius: preset.borderRadius || 0,
      });
      return;
    }
    if (mode !== 'editing') return;
    saveHistory();
    const cols = preset.kind === 'grid-3' ? 3 : 2;
    const rows = preset.kind === 'grid-4' ? 2 : 1;
    const gap = 0.03;
    const cellW = (0.8 - gap * (cols - 1)) / cols;
    const cellH = (0.6 - gap * (rows - 1)) / rows;
    const cells: StudioLayer[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        cells.push({
          id: uid(),
          kind: 'rect',
          name: `${preset.name} cell`,
          x: 0.1 + c * (cellW + gap),
          y: 0.2 + r * (cellH + gap),
          w: cellW,
          h: cellH,
          color: '#1c1c1c',
          strokeColor: '#3a3a3a',
          strokeWidth: 2,
          borderRadius: 14,
        });
      }
    }
    updateCurrentPage((page) => ({ ...page, layers: [...page.layers, ...cells] }));
    if (cells[0]) setSelectedIds([cells[0].id]);
  };

  // Reset a photo slot to its placeholder frame (occupant photo cleared,
  // frame/fit kept). Pure copy via resetSlotLayer — the stored layer is
  // never mutated in place.
  const resetSelectedSlot = () => {
    if (!selectedLayer || !isSlotLayer(selectedLayer)) return;
    saveHistory();
    updateLayer(selectedLayer.id, resetSlotLayer(selectedLayer));
    pushToast('success', 'Photo slot reset to placeholder');
  };

  const handleDropImageIntoLayer = useCallback(
    (layerId: string, fileOrUrl: File | string) => {
      const target = activePage?.layers.find((l) => l.id === layerId);
      if (!target) return;
      const applyDataUrl = (url: string) => {
        saveHistory();
        if (target.kind === 'image' && isSlotLayer(target)) {
          updateLayer(layerId, {
            src: url,
            slot: { ...(target.slot || { fit: 'cover' }), offsetX: 0, offsetY: 0, zoom: 1, rotation: 0 },
          });
          pushToast('success', 'Photo placed in frame');
        } else if (target.kind === 'element' && target.elementKind === 'mockup' && target.mockup) {
          updateLayer(layerId, {
            mockup: {
              ...target.mockup,
              screenSrc: url,
              screenOffsetX: 0,
              screenOffsetY: 0,
              screenZoom: 1,
            },
          });
          pushToast('success', 'Screen updated in mockup');
        }
      };

      if (typeof fileOrUrl === 'string') {
        applyDataUrl(fileOrUrl);
        return;
      }
      if (target.kind === 'image' && isSlotLayer(target)) {
        addImageFile(fileOrUrl, layerId);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') applyDataUrl(reader.result);
      };
      reader.readAsDataURL(fileOrUrl);
    },
    [activePage?.layers, addImageFile, pushToast, saveHistory, updateLayer]
  );

  const addSignature = (result: SignatureResult) => {
    if (result.imageDataUrl) {
      addLayer({
        kind: 'image',
        name: 'Signature',
        x: 0.3,
        y: 0.65,
        w: 0.4,
        h: 0.16,
        color: '#ffffff',
        src: result.imageDataUrl,
        objectFit: 'contain',
        aspectLocked: true,
      });
      pushToast('success', 'Signature added to canvas');
      return;
    }
    const safeColor = adaptColorForBackground(result.color, pageBg);
    if (result.path) {
      const vbW = result.viewBoxWidth || 240;
      const vbH = result.viewBoxHeight || 100;
      const wNorm = 0.36;
      const hNorm = Math.max(
        0.06,
        Math.min(0.45, (wNorm * (activePageSize.width / Math.max(1, activePageSize.height))) / (vbW / Math.max(1, vbH)))
      );
      addLayer({
        kind: 'element',
        name: 'Signature',
        elementType: 'signature',
        elementKind: 'path',
        path: result.path,
        signatureViewBox: `0 0 ${vbW} ${vbH}`,
        strokeWidth: result.strokeWidth || 3,
        x: (1 - wNorm) / 2,
        y: 0.65,
        w: wNorm,
        h: hNorm,
        color: safeColor,
      });
      pushToast('success', 'Drawn signature added to canvas');
      return;
    }
    ensureFontsLoaded([result.fontFamily || 'Great Vibes']);
    addLayer({
      kind: 'text',
      name: 'Signature',
      x: 0.25,
      y: 0.68,
      w: 0.5,
      h: 0.12,
      text: result.text || 'Signature',
      fontFamily: result.fontFamily || 'Great Vibes',
      fontSize: Math.max(28, Math.round(activePageSize.width * 0.055)),
      color: safeColor,
      align: 'center',
    });
    pushToast('success', 'Signature added to canvas');
  };

  const addIconScout = (asset: IconScoutAsset, imageDataUrl: string) => {
    if (docMode === 'auto' && docWorkspaceRef.current) {
      docWorkspaceRef.current.insertImage(imageDataUrl, asset.name);
      return;
    }
    const iw = Number(asset.dimensions?.width) || 512;
    const ih = Number(asset.dimensions?.height) || 512;
    const aspect = iw / Math.max(1, ih);
    const wNorm = asset.asset === 'icon' ? 0.22 : 0.36;
    const hNorm = (wNorm * (activePageSize.width / Math.max(1, activePageSize.height))) / aspect;
    addLayer({
      kind: 'element',
      name: asset.name,
      elementType: 'sticker',
      elementKind: 'image',
      x: (1 - wNorm) / 2,
      y: (1 - hNorm) / 2,
      w: wNorm,
      h: hNorm,
      color: '#ffffff',
      imageDataUrl,
      imageAspectRatio: aspect,
      imageContributor: asset.contributor,
      imageAttributionRequired: asset.attributionRequired,
      aspectLocked: true,
    });
  };

  const commitBrushStroke = (points: StrokePoint[]) => {
    if (points.length < 2 || mode !== 'editing' || activeDrawTool === 'select' || activeDrawTool === 'eraser') return;
    saveHistory();
    const layer: StudioLayer = {
      id: uid(),
      kind: 'element',
      name: `${activeDrawTool} stroke`,
      elementType: 'sticker',
      elementKind: 'stroke',
      x: 0,
      y: 0,
      w: 1,
      h: 1,
      color: brushColor,
      strokeWidth: brushWidth,
      stroke: { brush: activeDrawTool, points },
    };
    updateCurrentPage((page) => ({ ...page, layers: [...page.layers, layer] }));
  };

  const eraseBrushAt = (point: StrokePoint) => {
    const radius = Math.max(2, brushWidth / 6);
    let removed = false;
    updateCurrentPage((page) => ({
      ...page,
      layers: page.layers.filter((l) => {
        if (l.kind !== 'element' || l.elementKind !== 'stroke' || !l.stroke) return true;
        const hit = l.stroke.points.some((p) => Math.hypot(p.x - point.x, p.y - point.y) < radius);
        if (hit) removed = true;
        return !hit;
      }),
    }));
    if (removed) saveHistory();
  };

  const handleFontUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['ttf', 'otf', 'woff', 'woff2'].includes(ext)) {
      pushToast('error', 'Unsupported font format', 'Upload .ttf, .otf, .woff, or .woff2.');
      return;
    }
    const label = file.name.replace(/\.[^/.]+$/, '').trim().replace(/[^a-zA-Z0-9_\-\s]/g, '') || `CustomFont_${Date.now()}`;
    try {
      const buffer = await file.arrayBuffer();
      const face = new FontFace(label, buffer);
      await face.load();
      (document.fonts as unknown as { add: (f: FontFace) => void }).add(face);
      await saveStudioFont({ id: label, label, format: ext, createdAt: Date.now(), buffer });
      const preset = customFontToPreset({ id: label, label });
      setCustomFonts((prev) => [preset, ...prev.filter((f) => f.id !== label)]);
      if (selectedLayer?.kind === 'text') updateLayer(selectedLayer.id, { fontFamily: label });
      pushToast('success', `Font “${label}” uploaded`, 'Saved locally and available in all designs.');
    } catch {
      pushToast('error', 'Could not load font file');
    } finally {
      e.target.value = '';
    }
  };

  const handleDeleteCustomFont = async (fontId: string) => {
    await deleteStudioFont(fontId);
    setCustomFonts((prev) => prev.filter((f) => f.id !== fontId));
    setPages((cur) =>
      cur.map((page) => ({
        ...page,
        layers: page.layers.map((l) =>
          l.kind === 'text' && l.fontFamily === fontId
            ? { ...l, fontFamily: 'Plus Jakarta Sans' }
            : l
        ),
      }))
    );
    pushToast('info', `Deleted custom font “${fontId}”`);
  };

  const handleDeleteProject = async (projectId: string) => {
    const wasCurrent = currentProjectId === projectId;
    await deleteLocalProject(projectId);
    setLocalProjects(await listLocalProjects('studio'));
    if (wasCurrent) {
      setCurrentProjectId(null);
      setLastSavedSignature('');
      setLastSaveMessage('');
      setLastSavedAt(null);
      setPages([{ id: uid(), title: '', background: '#ffffff', layers: [] }]);
      setPageIndex(0);
      setComments([]);
      setFileName('Untitled design');
      setSelectedIds([]);
      setInlineEditId(null);
      setTableSelection(null);
      setHistory({ past: [], future: [] });
      pushToast('info', 'Open project deleted — canvas reset to a blank design');
      return;
    }
    pushToast('info', 'Project deleted from this device');
  };

  const handleTrashProject = async (projectId: string) => {
    const wasCurrent = currentProjectId === projectId;
    await trashProject(projectId);
    setLocalProjects(await listLocalProjects('studio'));
    if (wasCurrent) {
      setCurrentProjectId(null);
      setLastSavedSignature('');
      setLastSaveMessage('');
      setLastSavedAt(null);
      setPages([{ id: uid(), title: '', background: '#ffffff', layers: [] }]);
      setPageIndex(0);
      setComments([]);
      setFileName('Untitled design');
      setSelectedIds([]);
      setInlineEditId(null);
      setTableSelection(null);
      setHistory({ past: [], future: [] });
      pushToast('info', 'Project moved to trash — restorable for 30 days');
      return;
    }
    pushToast('info', 'Project moved to trash');
  };

  const handleDeleteUpload = async (uploadId: string) => {
    const target = uploads.find((u) => u.id === uploadId);
    if (target?.url) URL.revokeObjectURL(target.url);
    await deleteStudioUpload(uploadId);
    setUploads((prev) => prev.filter((u) => u.id !== uploadId));
    pushToast('info', 'Uploaded image deleted');
  };

  const openProject = async (projectId: string) => {
    if (projectBusy) return;
    setProjectBusy(true);
    try {
      const project = await readLocalProject<StudioProjectState>(projectId);
      // editorType hardening (final-fix2 Item 5): a ?project= id (or drawer
      // row) pointing at a cutout/user-template record must not be cast to
      // studio state — treat it like an unknown id (error toast; the
      // deep-link effect still clears the param).
      if (!project || !matchesLocalProjectKind(project.state, 'studio')) throw new Error('This project could not be opened.');
      const restoredPages = project.state.pages.map((page) => ({
        ...page,
        layers: page.layers.map((layer) =>
          layer.kind === 'image' && layer.blob
            ? { ...layer, src: URL.createObjectURL(layer.blob) }
            : layer
        ),
      }));
      const restoredState: StudioProjectState = {
        editorType: 'studio',
        pages: restoredPages,
        pageIndex: Math.min(project.state.pageIndex || 0, restoredPages.length - 1),
        width: project.state.width,
        height: project.state.height,
        comments: project.state.comments || [],
        docMode: project.state.docMode,
        docContent: project.state.docContent,
      };
      setPages(restoredState.pages);
      setPageIndex(restoredState.pageIndex);
      setWidth(restoredState.width);
      setHeight(restoredState.height);
      if (typeof project.state.autoExpand === 'boolean') {
        setAutoExpand(project.state.autoExpand);
      }
      const matched = findMatchingStudioFormat(restoredState.width, restoredState.height);
      const restoredDocMode = restoredState.docMode ?? matched?.docMode ?? null;
      setFormatId(matched?.id ?? null);
      setDocMode(restoredDocMode);
      if (restoredDocMode === 'auto') setPageFlow('vertical');
      setDocContent(restoredState.docContent || DEFAULT_STUDIO_DOC_CONTENT);
      setDocTemplateKey((k) => k + 1);
      setOutlineOpen(false);
      syncUrlDimensions(restoredState.width, restoredState.height, matched?.id ?? null, restoredDocMode);
      setComments(restoredState.comments || []);
      setFileName(project.name);
      setCurrentProjectId(project.id);
      setLastSavedSignature(computeStudioSignature(project.name, restoredState));
      setLastSavedAt(project.updatedAt);
      setSelectedIds([]);
      setHistory({ past: [], future: [] });
      pushToast('success', `Opened “${project.name}”`, `Loaded from ${STUDIO_STORAGE_LABEL}`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Could not open project');
    } finally {
      setProjectBusy(false);
    }
  };

  // Deep-link open (?project=<id>, used by the /create projects rail):
  // reuses openProject above; the param is cleared after firing so a
  // refresh does not reopen. Unknown ids surface openProject's error toast.
  const deepLinkProjectOpenedRef = useRef(false);
  useEffect(() => {
    if (deepLinkProjectOpenedRef.current) return;
    const projectId = search.get('project');
    if (!projectId) return;
    deepLinkProjectOpenedRef.current = true;
    void openProject(projectId);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('project');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const handleSaveProjectVersion = async (projectId: string, label: string) => {
    const state =
      projectId === currentProjectId
        ? currentProjectState
        : (await readLocalProject<StudioProjectState>(projectId))?.state;
    if (!state?.pages?.length) throw new Error('This project could not be read for a snapshot.');
    await saveVersion(projectId, label, state, { manual: true });
  };

  const handleRestoreProjectVersion = async (projectId: string, version: StudioProjectVersion) => {
    const payload = await readLocalProject<StudioProjectState>(projectId);
    if (!payload) throw new Error('This project could not be opened.');
    // Old state is auto-versioned first, so restoring never destroys it.
    if (payload.state?.pages?.length) {
      await saveVersion(projectId, `Before restore ${new Date().toLocaleString()}`, payload.state, { manual: false });
    }
    let restoredState: StudioProjectState;
    // Object snapshots only here; legacy strings take the parse path below
    // so their data: srcs rehydrate to Blobs as before.
    const objectState = resolveVersionState({ state: version.state, stateJson: undefined });
    if (objectState) {
      // Mirror openProject: fresh object URLs for stored layer Blobs.
      restoredState = {
        ...objectState,
        pages: objectState.pages.map((page) => ({
          ...page,
          layers: page.layers.map((layer) =>
            layer.kind === 'image' && layer.blob
              ? { ...layer, src: URL.createObjectURL(layer.blob) }
              : layer
          ),
        })),
      };
    } else if (typeof version.stateJson === 'string' && version.stateJson) {
      // Legacy string snapshot (Task 16 dev usage): keep the original
      // portable-file parse (data: srcs rehydrate to Blobs) defensively.
      try {
        const parsed = await parseStudioProjectJson(
          new File([version.stateJson], 'version.pixelify.json', { type: 'application/json' })
        );
        restoredState = parsed.state;
      } catch {
        const raw = JSON.parse(version.stateJson) as StudioProjectState & { state?: StudioProjectState };
        restoredState = raw.state || raw;
      }
    } else {
      throw new Error('This snapshot could not be restored.');
    }
    if (!restoredState?.pages?.length) throw new Error('This snapshot could not be restored.');
    // A restored snapshot returns the project to the live list (trashedAt: null).
    await saveLocalProject<StudioProjectState>({
      id: projectId,
      name: payload.name,
      sourceName: payload.sourceName,
      updatedAt: Date.now(),
      hasResult: Boolean(payload.result),
      signature: computeStudioSignature(payload.name, restoredState),
      width: restoredState.width,
      height: restoredState.height,
      pageCount: restoredState.pages.length,
      layerCount: restoredState.pages.reduce((total, page) => total + page.layers.length, 0),
      folderId: payload.folderId,
      starred: payload.starred,
      trashedAt: null,
      source: payload.source,
      result: payload.result,
      customBackground: payload.customBackground,
      state: restoredState,
    });
    setLocalProjects(await listLocalProjects('studio'));
    if (projectId === currentProjectId) {
      await openProject(projectId);
    } else {
      pushToast('success', `Restored “${payload.name}”`, 'The previous design was kept as an automatic version.');
    }
  };

  const openAiTool = async (tool: InlineAiTool) => {
    if (!selectedImageLayer) {
      pushToast('warning', 'Select an image layer first');
      return;
    }
    try {
      const blob =
        selectedImageLayer.blob ||
        (selectedImageLayer.src ? await (await fetch(selectedImageLayer.src)).blob() : null);
      if (!blob) throw new Error('Could not read image.');
      setInlineAiSourceFile(
        new File([blob], selectedImageLayer.name.replace(/\.[^.]+$/, '.png'), {
          type: blob.type || 'image/png',
        })
      );
      setSelectedIds([selectedImageLayer.id]);
      setInlineAiTool(tool);
    } catch {
      pushToast('error', 'Could not open image in AI tool');
    }
  };

  const applyImageBlobToLayer = (blob: Blob, targetId = selectedImageLayer?.id) => {
    if (!targetId) return;
    saveHistory();
    const src = URL.createObjectURL(blob);
    updateLayer(targetId, { blob, src });
    setInlineAiTool(null);
    setInlineAiSourceFile(null);
    setCropDraft(null);
    pushToast('success', 'Edit applied to canvas', 'Use Undo anytime to revert.');
  };

  const loadImageElement = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not decode image'));
      img.src = src;
    });

  const startCropForLayer = (layerId: string) => {
    const target = activePage?.layers.find((l) => l.id === layerId);
    if (!target || target.kind !== 'image' || !target.src) return;
    setEraserLayerId(null);
    eraserSessionRef.current = null;
    setSelectedIds([layerId]);
    setCropDraft({
      layerId,
      x: 0,
      y: 0,
      w: 1,
      h: 1,
      rotation: 0,
      aspectId: 'free',
    });
  };

  const handleSmartCrop = async () => {
    if (!cropDraft) return;
    const target = activePage?.layers.find((l) => l.id === cropDraft.layerId);
    if (!target?.src) return;
    try {
      const img = await loadImageElement(target.src);
      const sw = Math.min(256, img.naturalWidth || 256);
      const sh = Math.min(256, img.naturalHeight || 256);
      const probe = document.createElement('canvas');
      probe.width = sw;
      probe.height = sh;
      const pctx = probe.getContext('2d');
      if (!pctx) return;
      pctx.drawImage(img, 0, 0, sw, sh);
      const { data } = pctx.getImageData(0, 0, sw, sh);
      let minX = sw;
      let maxX = 0;
      let minY = sh;
      let maxY = 0;
      const bgR = data[0];
      const bgG = data[1];
      const bgB = data[2];
      for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
          const i = (y * sw + x) * 4;
          const a = data[i + 3];
          const diff = Math.abs(data[i] - bgR) + Math.abs(data[i + 1] - bgG) + Math.abs(data[i + 2] - bgB);
          if (a > 24 && diff > 28) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX > minX + 8 && maxY > minY + 8) {
        const nx = Math.max(0, minX / sw - 0.04);
        const ny = Math.max(0, minY / sh - 0.04);
        const nw = Math.min(1 - nx, (maxX - minX) / sw + 0.08);
        const nh = Math.min(1 - ny, (maxY - minY) / sh + 0.08);
        setCropDraft({ ...cropDraft, x: nx, y: ny, w: nw, h: nh, aspectId: 'free' });
        return;
      }
      setCropDraft({ ...cropDraft, x: 0.08, y: 0.08, w: 0.84, h: 0.84, aspectId: 'free' });
    } catch {
      setCropDraft({ ...cropDraft, x: 0.08, y: 0.08, w: 0.84, h: 0.84, aspectId: 'free' });
    }
  };

  const applyCropDraft = async () => {
    if (!cropDraft || cropBusy) return;
    const target = activePage?.layers.find((l) => l.id === cropDraft.layerId);
    if (!target?.src) {
      setCropDraft(null);
      return;
    }
    setCropBusy(true);
    try {
      const img = await loadImageElement(target.src);
      const iw = img.naturalWidth || 800;
      const ih = img.naturalHeight || 800;
      const outW = Math.max(24, Math.round(cropDraft.w * iw));
      const outH = Math.max(24, Math.round(cropDraft.h * ih));
      const out = document.createElement('canvas');
      out.width = outW;
      out.height = outH;
      const ctx = out.getContext('2d');
      if (!ctx) return;
      const cropX = cropDraft.x * iw;
      const cropY = cropDraft.y * ih;
      if (cropDraft.rotation) {
        const rad = (cropDraft.rotation * Math.PI) / 180;
        const cx = cropX + outW / 2;
        const cy = cropY + outH / 2;
        const zoomComp = 1 + Math.abs(cropDraft.rotation) / 90;
        ctx.translate(outW / 2, outH / 2);
        ctx.rotate(rad);
        ctx.scale(zoomComp, zoomComp);
        ctx.drawImage(img, -cx, -cy, iw, ih);
      } else {
        ctx.drawImage(img, cropX, cropY, outW, outH, 0, 0, outW, outH);
      }
      const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, 'image/png'));
      if (!blob) return;
      saveHistory();
      const src = URL.createObjectURL(blob);
      updateLayer(target.id, {
        src,
        blob,
        originalSrc: undefined,
        eraseMaskSrc: undefined,
        naturalWidth: outW,
        naturalHeight: outH,
        x: target.x + cropDraft.x * target.w,
        y: target.y + cropDraft.y * target.h,
        w: Math.max(0.04, target.w * cropDraft.w),
        h: Math.max(0.04, target.h * cropDraft.h),
      });
      setCropDraft(null);
      pushToast('success', 'Crop applied', 'Use Undo anytime to revert.');
    } catch {
      pushToast('error', 'Could not apply crop');
    } finally {
      setCropBusy(false);
    }
  };

  const initEraserSession = async (layer: StudioLayer) => {
    const baseSrc = layer.originalSrc || layer.src;
    if (!baseSrc) return null;
    const origImg = await loadImageElement(baseSrc);
    const nw = origImg.naturalWidth || layer.naturalWidth || 800;
    const nh = origImg.naturalHeight || layer.naturalHeight || 800;

    const origCanvas = document.createElement('canvas');
    origCanvas.width = nw;
    origCanvas.height = nh;
    origCanvas.getContext('2d')?.drawImage(origImg, 0, 0, nw, nh);

    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = nw;
    maskCanvas.height = nh;
    const mctx = maskCanvas.getContext('2d');
    if (mctx) {
      if (layer.eraseMaskSrc) {
        try {
          const mImg = await loadImageElement(layer.eraseMaskSrc);
          mctx.drawImage(mImg, 0, 0, nw, nh);
        } catch {
          mctx.fillStyle = '#ffffff';
          mctx.fillRect(0, 0, nw, nh);
        }
      } else {
        mctx.fillStyle = '#ffffff';
        mctx.fillRect(0, 0, nw, nh);
      }
    }

    const outCanvas = document.createElement('canvas');
    outCanvas.width = nw;
    outCanvas.height = nh;

    if (!layer.originalSrc) {
      updateLayer(layer.id, { originalSrc: baseSrc });
    }

    const session = {
      layerId: layer.id,
      origCanvas,
      maskCanvas,
      outCanvas,
      lastPt: null as { x: number; y: number } | null,
      lastFlushAt: 0,
    };
    eraserSessionRef.current = session;
    return session;
  };

  const openPixelEraserForLayer = async (layerId: string) => {
    const target = activePage?.layers.find((l) => l.id === layerId);
    if (!target || target.kind !== 'image' || !target.src) return;
    setCropDraft(null);
    setSelectedIds([layerId]);
    setEraserMode('erase');
    setEraserLayerId(layerId);
    await initEraserSession(target);
  };

  const handleEraserPointer = async (
    phase: 'down' | 'move' | 'up',
    layerId: string,
    u: number,
    v: number
  ) => {
    const target = activePage?.layers.find((l) => l.id === layerId);
    if (!target || aiEraserRunning) return;
    let session = eraserSessionRef.current;
    if (!session || session.layerId !== layerId) {
      session = await initEraserSession(target);
      if (!session) return;
    }

    const { maskCanvas, origCanvas, outCanvas } = session;
    const mctx = maskCanvas.getContext('2d');
    const octx = outCanvas.getContext('2d');
    if (!mctx || !octx) return;

    const px = Math.max(0, Math.min(1, u)) * maskCanvas.width;
    const py = Math.max(0, Math.min(1, v)) * maskCanvas.height;
    // Clamp the effective brush so an oversized size (or a tiny displayed
    // layer) can never exceed half the smaller mask side.
    const maxBrushPx = Math.max(4, Math.floor(Math.min(maskCanvas.width, maskCanvas.height) / 2));
    const brushRadiusPx = Math.min(
      maxBrushPx,
      Math.max(
        4,
        (eraserSize * maskCanvas.width) / Math.max(120, target.w * activePageSize.width)
      )
    );

    if (phase === 'down') {
      saveHistory();
      session.lastPt = { x: px, y: py };
    }

    const from = session.lastPt || { x: px, y: py };
    mctx.save();
    mctx.lineCap = 'round';
    mctx.lineJoin = 'round';
    mctx.lineWidth = brushRadiusPx;
    if (eraserMode === 'erase') {
      mctx.globalCompositeOperation = 'destination-out';
      mctx.strokeStyle = 'rgba(0,0,0,1)';
      mctx.fillStyle = 'rgba(0,0,0,1)';
    } else {
      mctx.globalCompositeOperation = 'source-over';
      mctx.strokeStyle = '#ffffff';
      mctx.fillStyle = '#ffffff';
    }
    mctx.beginPath();
    mctx.moveTo(from.x, from.y);
    mctx.lineTo(px, py);
    mctx.stroke();
    mctx.restore();
    session.lastPt = { x: px, y: py };

    octx.clearRect(0, 0, outCanvas.width, outCanvas.height);
    octx.globalCompositeOperation = 'source-over';
    octx.drawImage(origCanvas, 0, 0);
    octx.globalCompositeOperation = 'destination-in';
    octx.drawImage(maskCanvas, 0, 0);
    octx.globalCompositeOperation = 'source-over';

    const now = performance.now();
    if (phase === 'up') {
      session.lastPt = null;
      const maskUrl = maskCanvas.toDataURL('image/png');
      const blob = await new Promise<Blob | null>((resolve) => outCanvas.toBlob(resolve, 'image/png'));
      if (blob) {
        const src = URL.createObjectURL(blob);
        updateLayer(layerId, { src, blob, eraseMaskSrc: maskUrl });
      }
      return;
    }

    if (now - session.lastFlushAt > 48 || phase === 'down') {
      session.lastFlushAt = now;
      updateLayer(layerId, { src: outCanvas.toDataURL('image/png') });
    }
  };

  const resetPixelEraserEdits = () => {
    if (!eraserLayerId || aiEraserRunning) return;
    const target = activePage?.layers.find((l) => l.id === eraserLayerId);
    if (!target) return;
    const session = eraserSessionRef.current;
    if (session && session.layerId === eraserLayerId) {
      const mctx = session.maskCanvas.getContext('2d');
      if (mctx) {
        mctx.globalCompositeOperation = 'source-over';
        mctx.fillStyle = '#ffffff';
        mctx.fillRect(0, 0, session.maskCanvas.width, session.maskCanvas.height);
      }
    }
    if (target.originalSrc) {
      saveHistory();
      updateLayer(eraserLayerId, {
        src: target.originalSrc,
        eraseMaskSrc: undefined,
      });
    }
  };

  // Brush-eraser ROI flow (Task 20): the painted pixel-eraser keep-mask
  // (white = keep, transparent = painted away) is inverted into the object
  // remover's ROI mask and run on the pristine original canvas kept in the
  // eraser session. Success replaces the layer with an undo snapshot first
  // and clears the mask; failure leaves the pixel-erase composite intact.
  const runAiEraserRemoval = async () => {
    primeAudio();
    const layerId = eraserLayerId;
    if (!layerId || aiEraserRunning) return;
    const target = activePage?.layers.find((l) => l.id === layerId);
    if (!target?.src) return;

    let session = eraserSessionRef.current;
    if (!session || session.layerId !== layerId) {
      session = await initEraserSession(target);
    }
    if (!session) {
      pushToast('error', 'Could not read this image for AI removal');
      return;
    }

    const { maskCanvas, origCanvas } = session;
    const mctx = maskCanvas.getContext('2d');
    if (!mctx) return;

    const { width: maskW, height: maskH } = maskCanvas;
    const maskData = mctx.getImageData(0, 0, maskW, maskH).data;
    const roi = new Uint8Array(maskW * maskH);
    let count = 0;
    let minX = maskW;
    let minY = maskH;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < maskH; y++) {
      const row = y * maskW;
      for (let x = 0; x < maskW; x++) {
        if (maskData[(row + x) * 4 + 3] < 128) {
          roi[row + x] = 1;
          count++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (count === 0 || maxX < 0) {
      pushToast('warning', 'Paint over the object first', 'Use the Erase brush on the canvas, then run AI removal.');
      return;
    }
    const mask: MaskData = {
      data: roi,
      width: maskW,
      height: maskH,
      count,
      bbox: { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 },
    };

    const controller = new AbortController();
    aiEraserAbortRef.current = controller;
    setAiEraserRunning(true);
    setAiEraserProgress(2);
    setAiEraserStatus('Preparing the repair area');
    setNotice('Removing painted area on-device…');
    const client = getAiToolClient('objectRemover');
    const unsubscribe = client.subscribe((s) => {
      if (s.phase === 'downloading') setAiEraserStatus('Downloading Eren Model');
      else if (s.phase === 'preparing') setAiEraserStatus('Preparing Eren Model');
      if (s.phase === 'downloading' || s.phase === 'preparing') {
        setAiEraserProgress((cur) => Math.max(cur, Math.min(15, Math.round(s.progress))));
      }
    });
    try {
      const output = await runObjectRemover(
        origCanvas,
        mask,
        (feeds, outputNames, options) => client.run(feeds, outputNames, options),
        (percent, text) => {
          setAiEraserProgress(percent);
          if (text) setAiEraserStatus(text);
        },
        controller.signal
      );
      const blob = await new Promise<Blob | null>((resolve) => output.canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('Could not encode the AI result.');
      const src = URL.createObjectURL(blob);
      saveHistory();
      updateLayer(layerId, { src, blob, originalSrc: src, eraseMaskSrc: undefined });
      // Re-seed the session from the AI result so further painting (or a
      // reopened panel) starts from the repaired image, not the pre-AI
      // original held by the old session.
      eraserSessionRef.current = null;
      try {
        await initEraserSession({ ...target, src, blob, originalSrc: src, eraseMaskSrc: undefined });
      } catch {
        /* result is already applied; a stale session re-inits on next paint */
      }
      pushToast('success', 'Painted area removed', 'Use Undo anytime to revert.');
      notifyTaskCompleted();
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError' || controller.signal.aborted) {
        pushToast('info', 'AI removal cancelled');
      } else {
        pushToast(
          'error',
          'AI removal failed',
          err instanceof Error ? err.message : undefined
        );
      }
    } finally {
      unsubscribe();
      if (aiEraserAbortRef.current === controller) aiEraserAbortRef.current = null;
      setAiEraserRunning(false);
      setAiEraserProgress(0);
      setAiEraserStatus('');
    }
  };

  const removeBgFromSelected = async () => {
    primeAudio();
    const target = selectedImageLayer;
    if (!target?.src || backgroundRemovalRunning) return;
    setBackgroundRemovalRunning(true);
    setBackgroundRemovalProgress(0);
    setNotice('Removing background on-device…');
    try {
      const res = await bgRemoverService.removeBackground(
        uid(),
        target.src,
        (pct) => setBackgroundRemovalProgress(pct),
        (stage, msg) => setNotice(msg || stage),
        'chopper'
      );
      applyImageBlobToLayer(res.blob, target.id);
      notifyTaskCompleted();
    } catch (err) {
      pushToast('error', 'Background removal failed', err instanceof Error ? err.message : undefined);
    } finally {
      setBackgroundRemovalRunning(false);
      setBackgroundRemovalProgress(0);
      bgRemoverService.recycleIdleWorker();
    }
  };

  const handleExport = async (format: 'png' | 'jpeg' | 'webp' | 'svg' | 'pdf' | 'gif' | 'mp4', quality = 0.94) => {
    if (!activePage) return;
    primeAudio();
    setNotice(
      format === 'pdf'
        ? 'Preparing PDF pages…'
        : format === 'gif'
          ? 'Capturing animated GIF frames…'
          : format === 'mp4'
            ? 'Recording video animation…'
            : `Rendering ${format.toUpperCase()}…`
    );
    try {
      let blob: Blob;
      let ext: string = format === 'jpeg' ? 'jpg' : format;
      let detail = `${width}×${height} px`;

      if (format === 'gif' || format === 'mp4') {
        const {
          exportStudioPagesToGifBlob,
          exportStudioPagesToVideoBlob,
        } = await import('@/lib/studioAnimationExporter');
        if (format === 'gif') {
          blob = await exportStudioPagesToGifBlob(pages, width, height, (p) => {
            if (p.phase === 'capturing') setNotice(`Capturing GIF frame ${p.complete}/${p.total}…`);
            else if (p.phase === 'encoding') setNotice('Encoding GIF palette…');
          });
          ext = 'gif';
          detail = 'Animated GIF loop';
        } else {
          const res = await exportStudioPagesToVideoBlob(pages, width, height, (p) => {
            if (p.phase === 'capturing') setNotice(`Rendering video frame ${p.complete}/${p.total}…`);
            else if (p.phase === 'encoding') setNotice('Finalizing video…');
          });
          blob = res.blob;
          ext = res.extension;
          detail = res.extension === 'mp4' ? 'H.264 MP4 Video' : 'WebM Video';
        }
      } else if (format === 'pdf') {
        blob = await renderStudioPagesToPdfBlob(pages, width, height, (complete, total) =>
          setNotice(`Rendering PDF page ${complete} of ${total}…`)
        );
        detail = `${pages.filter((page) => !page.hidden).length} pages`;
      } else if (format === 'svg') {
        blob = await renderStudioPageToSvgBlob(activePage, pageIndex, pages.length, activePageSize.width, activePageSize.height);
        detail = `${activePageSize.width}×${activePageSize.height} px · ${formatBytes(blob.size)}`;
      } else {
        // Quality preset (Task 12): JPEG/WebP encode at the chosen quality;
        // PNG is lossless and ignores it. Default preserves the old 0.94.
        blob = await renderStudioPageToBlob(activePage, pageIndex, pages.length, activePageSize.width, activePageSize.height, format, quality);
        // Name the download (and toast) after the ACTUAL encoded bytes:
        // canvas.toBlob falls back to PNG when WebP/JPEG encode is
        // unsupported, so `format` alone can mislabel the file.
        ext = exportExtensionForBlobType(blob.type, ext);
        detail = `${activePageSize.width}×${activePageSize.height} px · ${formatBytes(blob.size)}`;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileName || 'pixelify-design'}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      // Item 3: SVG export emits no image filters/vignette — qualify the
      // toast instead of claiming unqualified success when they were dropped.
      if (format === 'svg' && pagesHaveNonNeutralImageFilters([activePage])) {
        pushToast(
          'warning',
          'Exported SVG (filters not applied)',
          `${detail} · Image filters and vignette are not included in SVG — export PNG/JPEG/WebP for the filtered look.`
        );
      } else {
        pushToast('success', `Exported ${ext.toUpperCase()}`, detail);
      }
      if (format === 'gif' || format === 'mp4') notifyTaskCompleted();
    } catch (err) {
      pushToast('error', 'Export failed', err instanceof Error ? err.message : undefined);
    } finally {
      setNotice('');
    }
  };

  // Print PDF (Task 14): the same multi-page render as the screen PDF, but
  // with edge-extended bleed (≈3mm nominal at 300dpi; 35px ≈ 2.96mm
  // encoded), per-page TrimBox/BleedBox, and crop marks in the slug. RGB
  // only — copy must not imply CMYK. The -print filename
  // suffix keeps it distinct from the screen PDF download.
  const handleExportPrintPdf = async () => {
    if (!activePage) return;
    setNotice('Preparing print PDF pages…');
    try {
      const blob = await renderStudioPagesToPdfBlob(
        pages,
        width,
        height,
        (complete, total) => setNotice(`Rendering print PDF page ${complete} of ${total}…`),
        { bleedPx: printBleedPx(PRINT_DPI), cropMarks: true },
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileName || 'pixelify-design'}-print.pdf`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      const visibleCount = pages.filter((page) => !page.hidden).length;
      const bleedMm = ((Math.round(printBleedPx(PRINT_DPI)) / PRINT_DPI) * 25.4).toFixed(2);
      pushToast(
        'success',
        'Exported Print PDF',
        `${visibleCount} ${visibleCount === 1 ? 'page' : 'pages'} · ${bleedMm} mm edge-extended bleed · TrimBox · RGB`,
      );
    } catch (err) {
      pushToast('error', 'Print PDF export failed', err instanceof Error ? err.message : undefined);
    } finally {
      setNotice('');
    }
  };

  // Multi-page ZIP (Task 13): renders every visible page at its RESOLVED
  // per-page size (Task 10) and packs the blobs with structured names
  // (`<title>_<platform>_<preset>_<W>x<H>_pNN.ext`), so mixed-size decks
  // keep each page's own dimensions in its entry name. PDF is a single
  // multi-page blob, so its ZIP holds one simply-named .pdf entry.
  // exportFilenames/fflate loads on demand, like the animation exporter.
  const handleExportAllPagesZip = async (format: 'png' | 'svg' | 'pdf', quality = 0.94) => {
    if (!activePage) return;
    const visible = pages
      .map((page, index) => ({ page, index }))
      .filter(({ page }) => !page.hidden);
    if (!visible.length) {
      pushToast('warning', 'No visible pages to export');
      return;
    }
    setNotice(format === 'pdf' ? 'Preparing PDF…' : 'Preparing all pages (.zip)…');
    try {
      const { simpleExportStem, structuredExportName, uniqueExportNames, zipExportFiles } =
        await import('@/lib/exportFilenames');
      let files: { name: string; blob: Blob }[];
      if (format === 'pdf') {
        const blob = await renderStudioPagesToPdfBlob(pages, width, height, (complete, total) =>
          setNotice(`Rendering PDF page ${complete} of ${total}…`)
        );
        files = [{ name: `${simpleExportStem(fileName || 'pixelify-design')}.pdf`, blob }];
      } else {
        const rendered: { name: string; blob: Blob }[] = [];
        for (let v = 0; v < visible.length; v += 1) {
          const { page, index } = visible[v];
          const size = resolvePageSize(page, { width, height });
          setNotice(`Preparing ZIP page ${v + 1} of ${visible.length}…`);
          const blob =
            format === 'svg'
              ? await renderStudioPageToSvgBlob(page, index, pages.length, size.width, size.height)
              : await renderStudioPageToBlob(page, index, pages.length, size.width, size.height, 'png', quality);
          const matchedFormat = findMatchingStudioFormat(size.width, size.height, formatId);
          rendered.push({
            name: structuredExportName({
              title: page.title?.trim() || fileName,
              platform: matchedFormat?.platform,
              preset: matchedFormat?.id,
              width: size.width,
              height: size.height,
              pageIndex: v,
              totalPages: visible.length,
              ext: format === 'svg' ? 'svg' : exportExtensionForBlobType(blob.type, 'png'),
            }),
            blob,
          });
        }
        const uniqueNames = uniqueExportNames(rendered.map((entry) => entry.name));
        files = rendered.map((entry, i) => ({ name: uniqueNames[i], blob: entry.blob }));
      }
      const zipBlob = await zipExportFiles(files);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${simpleExportStem(fileName || 'pixelify-design')}.zip`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (format === 'svg' && pagesHaveNonNeutralImageFilters(pages)) {
        pushToast(
          'warning',
          'Exported ZIP (SVG filters not applied)',
          `${visible.length} ${visible.length === 1 ? 'page' : 'pages'} · ${formatBytes(zipBlob.size)} · Image filters/vignette are not included in SVG pages.`
        );
      } else {
        pushToast(
          'success',
          'Exported ZIP',
          `${visible.length} ${visible.length === 1 ? 'page' : 'pages'} · ${formatBytes(zipBlob.size)}`
        );
      }
    } catch (err) {
      pushToast('error', 'ZIP export failed', err instanceof Error ? err.message : undefined);
    } finally {
      setNotice('');
    }
  };

  const handleExportXlsx = async () => {
    setNotice('Building Excel workbook (.xlsx)…');
    try {
      const { exportStudioSheetsToXlsxBlob } = await import('@/lib/officeExporter');
      const { blob, sheetCount } = await exportStudioSheetsToXlsxBlob({
        pages,
        selectedLayer,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileName || 'pixelify-sheet'}.xlsx`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      pushToast('success', 'Exported Excel workbook', `${sheetCount} sheet${sheetCount === 1 ? '' : 's'} · ${formatBytes(blob.size)}`);
    } catch (err) {
      pushToast('error', 'Excel export failed', err instanceof Error ? err.message : undefined);
    } finally {
      setNotice('');
    }
  };

  const handleExportPptx = async () => {
    setNotice('Building PowerPoint deck (.pptx)…');
    try {
      const { exportStudioPagesToPptxBlob } = await import('@/lib/officeExporter');
      const { blob, slideCount } = await exportStudioPagesToPptxBlob({
        pages,
        width: activePageSize.width,
        height: activePageSize.height,
        title: fileName || 'Pixelify Presentation',
        onProgress: (c, t) => setNotice(`Rendering slide ${c} of ${t}…`),
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileName || 'pixelify-slides'}.pptx`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      pushToast('success', 'Exported PowerPoint deck', `${slideCount} slide${slideCount === 1 ? '' : 's'} · ${formatBytes(blob.size)}`);
    } catch (err) {
      pushToast('error', 'PowerPoint export failed', err instanceof Error ? err.message : undefined);
    } finally {
      setNotice('');
    }
  };

  const handleExportDoc = async (format: 'docx' | 'pdf' | 'md' | 'html') => {
    const title = fileName.trim() || 'Untitled document';
    const labelMap: Record<typeof format, string> = {
      docx: 'Microsoft Word (.docx)',
      pdf: 'PDF Document (.pdf)',
      md: 'Markdown (.md)',
      html: 'HTML (.html)',
    };
    setNotice(`Preparing ${labelMap[format]}…`);
    try {
      const blob =
        format === 'docx'
          ? await exportDocToDocx(docContent, title)
          : format === 'pdf'
            ? await exportDocToPdf(docContent, title)
            : format === 'md'
              ? exportDocToMarkdown(docContent, title)
              : exportDocToHtml(docContent, title);
      const safeName = title.replace(/[^a-z0-9_\-\s]/gi, '_').trim() || 'document';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeName}.${format}`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      pushToast('success', `Exported ${format.toUpperCase()}`, `${safeName}.${format}`);
    } catch (err) {
      pushToast('error', 'Document export failed', err instanceof Error ? err.message : undefined);
    } finally {
      setNotice('');
    }
  };

  const openPresent = async () => {
    const slides = await Promise.all(
      pages
        .filter((p) => !p.hidden)
        .map(async (p, idx) => ({
          id: p.id,
          label: p.title || `Page ${idx + 1}`,
          src: await renderStudioPageThumbnail(p, idx, pages.length, width, height, 1280),
        }))
    );
    setPresentSlides(slides);
    setPresentOpen(true);
  };

  const addCommentAt = (pageId: string, x: number, y: number, layerId?: string) => {
    const text = window.prompt('Add a comment:');
    if (!text?.trim()) return;
    const comment: StudioComment = {
      id: uid(),
      pageId,
      layerId,
      x,
      y,
      author: 'You',
      text: text.trim(),
      createdAt: Date.now(),
      resolved: false,
      replies: [],
    };
    setComments((prev) => [comment, ...prev]);
    setActiveCommentId(comment.id);
    setCommentsOpen(true);
    pushToast('info', 'Comment pinned');
  };

  const handleExportProjectJson = async () => {
    try {
      const blob = await exportStudioProjectJson({
        name: fileName,
        state: currentProjectState,
        docMode,
        formatId,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(fileName || 'pixelify-project').replace(/[^a-z0-9_\-\s]/gi, '_')}.pixelify.json`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      pushToast('success', 'Project backup exported', 'Import this .pixelify.json file anytime.');
    } catch (err) {
      pushToast('error', 'Backup export failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleImportProjectJson = async (file: File) => {
    try {
      const imported = await parseStudioProjectJson(file);
      saveHistory();
      setPages(imported.state.pages);
      setPageIndex(Math.min(imported.state.pageIndex || 0, Math.max(0, imported.state.pages.length - 1)));
      setWidth(imported.state.width);
      setHeight(imported.state.height);
      setComments(imported.state.comments || []);
      setFileName(imported.name);
      setFormatId(imported.formatId ?? findMatchingStudioFormat(imported.state.width, imported.state.height)?.id ?? null);
      setDocMode(imported.docMode ?? null);
      if (imported.docMode === 'auto') setPageFlow('vertical');
      setDocContent(imported.state.docContent || DEFAULT_STUDIO_DOC_CONTENT);
      setDocTemplateKey((k) => k + 1);
      setOutlineOpen(false);
      setCurrentProjectId(null);
      setSelectedIds([]);
      syncUrlDimensions(imported.state.width, imported.state.height, imported.formatId ?? null, imported.docMode ?? null);
      pushToast('success', `Imported “${imported.name}”`, `${imported.state.pages.length} page(s) restored`);
    } catch (err) {
      pushToast('error', 'Could not import project', err instanceof Error ? err.message : undefined);
    }
  };

  const handleTextAutoGrow = useCallback(
    (layerId: string, neededHeightNorm: number) => {
      const target = activePage?.layers.find((l) => l.id === layerId);
      if (!target) return;
      // Task 10 doc-mode interaction: auto-grow grows the active page's
      // resolved height. A page with a valid size override grows its own
      // override height (project height and other pages untouched); a
      // page without one keeps the legacy behavior of growing the shared
      // project height, layers rescaled the same way in both cases.
      const effectiveSize = resolvePageSize(activePage, { width, height });
      const effectiveHeight = effectiveSize.height;
      const hasSizeOverride = validatePageSize(activePage);
      const bottomPx = (target.y + neededHeightNorm) * effectiveHeight;
      if (docMode === 'auto' && bottomPx > effectiveHeight - 96 && effectiveHeight < MAX_SIDE) {
        const grownH = Math.min(MAX_SIDE, Math.max(effectiveHeight + 240, Math.round(bottomPx + 160)));
        // Override pages: clamp by the 24MP cap for the page width so
        // the written {width, height} pair stays valid — an MP-invalid
        // pair would be rejected by resolvePageSize on the next render,
        // snapping the page back to project size with layers rescaled
        // against the discarded height. The legacy project-height path
        // below keeps the side-only clamp, unchanged.
        const nextH = hasSizeOverride ? clampPageHeight(effectiveSize.width, grownH) : grownH;
        const yScale = effectiveHeight / Math.max(1, nextH);
        setPages((cur) =>
          cur.map((page, pIdx) =>
            pIdx === pageIndex
              ? {
                  ...page,
                  ...(hasSizeOverride ? { height: nextH } : {}),
                  layers: page.layers.map((l) => ({
                    ...l,
                    y: l.y * yScale,
                    h: l.id === layerId ? neededHeightNorm * yScale : l.h * yScale,
                  })),
                }
              : page
          )
        );
        if (!hasSizeOverride) {
          setHeight(nextH);
          syncUrlDimensions(width, nextH, formatId, docMode);
        }
        return;
      }
      updateLayer(layerId, { h: neededHeightNorm });
    },
    [activePage, docMode, formatId, height, pageIndex, syncUrlDimensions, updateLayer, width]
  );

  // Per-page size apply/reset from the footer popover (Task 10). Null
  // clears the override so the page follows the project size again.
  const handleApplyPageSize = (
    size: { width: number; height: number } | null,
    applyToAll: boolean
  ): boolean => {
    if (mode !== 'editing') return false;
    if (size && !validatePageSize(size)) {
      pushToast('warning', 'Invalid page size', 'Use 64–8,192 px per side and under 24 MP.');
      return false;
    }
    saveHistory();
    setPages((cur) =>
      cur.map((page, idx) =>
        applyToAll || idx === pageIndex
          ? {
              ...page,
              width: size ? size.width : undefined,
              height: size ? size.height : undefined,
              unit: size ? ('px' as const) : undefined,
            }
          : page
      )
    );
    pushToast(
      'success',
      size ? 'Page size updated' : 'Page size reset',
      size
        ? `${size.width} × ${size.height} px${applyToAll ? ' · all pages' : ` · page ${pageIndex + 1}`}`
        : `Page ${pageIndex + 1} now follows the project size (${width} × ${height})`
    );
    return true;
  };

  const applyResize = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nextW = Number(resizeWidth);
    const nextH = Number(resizeHeight);
    if (!isValidStudioDimensions(nextW, nextH)) {
      pushToast('warning', 'Invalid canvas dimensions', 'Use 64–8,192 px and under 24 MP.');
      return;
    }
    saveHistory();
    if (scaleLayersOnResize && (nextW !== width || nextH !== height)) {
      setPages((cur) =>
        cur.map((page) => {
          // Per-page (Task 10): typography scales with each page's own
          // resolved width change. Pages with an override keep their
          // size across a project resize, so their fonts stay put;
          // uniform projects get fontScale = nextW / width on every
          // page, exactly as before.
          const beforeW = resolvePageSize(page, { width, height }).width;
          const afterW = resolvePageSize(page, { width: nextW, height: nextH }).width;
          const fontScale = afterW / Math.max(1, beforeW);
          return {
            ...page,
            layers: page.layers.map((l) =>
              l.kind === 'text' && l.fontSize
                ? { ...l, fontSize: Math.max(8, Math.round(l.fontSize * fontScale)) }
                : l
            ),
          };
        })
      );
    }
    const matched = findMatchingStudioFormat(nextW, nextH, resizeFormatId);
    const nextFormatId = matched?.id ?? null;
    const nextDocMode = resizeDocMode || matched?.docMode || null;
    setWidth(nextW);
    setHeight(nextH);
    setFormatId(nextFormatId);
    setDocMode(nextDocMode);
    if (nextDocMode === 'auto') {
      setPageFlow('vertical');
      setDocTemplateKey((k) => k + 1);
    }
    setShowSafeZones(Boolean(matched?.safeZone));
    syncUrlDimensions(nextW, nextH, nextFormatId, nextDocMode);
    setResizeOpen(false);
    pushToast('success', 'Canvas resized', `${nextW} × ${nextH} px`);
  };

  // Magic Resize (Task 19): channel-preset relayout via lib/magicResize.
  // In-place replaces pages + project size; copy writes a new local
  // project through saveLocalProject and leaves the editor untouched.
  const applyMagicResizeInPlace = (preset: MagicResizePreset) => {
    const to = { width: preset.width, height: preset.height };
    if (!validatePageSize(to)) {
      pushToast('warning', 'Invalid Magic Resize target', 'Use 64–8,192 px and under 24 MP.');
      return;
    }
    saveHistory();
    setPages(relayoutPages(pages, { width, height }, to));
    setWidth(to.width);
    setHeight(to.height);
    const matched = findMatchingStudioFormat(to.width, to.height, null);
    setFormatId(matched?.id ?? null);
    setShowSafeZones(Boolean(matched?.safeZone));
    syncUrlDimensions(to.width, to.height, matched?.id ?? null, docMode);
    pushToast('success', 'Magic Resize applied', `${preset.name} · ${to.width} × ${to.height} px`);
  };

  const saveMagicResizeCopy = async (preset: MagicResizePreset): Promise<boolean> => {
    const to = { width: preset.width, height: preset.height };
    if (!validatePageSize(to)) {
      pushToast('warning', 'Invalid Magic Resize target', 'Use 64–8,192 px and under 24 MP.');
      return false;
    }
    if (projectBusy) return false;
    setProjectBusy(true);
    try {
      const nextPages = relayoutPages(pages, { width, height }, to);
      const cleanName = fileName.trim() || 'Untitled design';
      const copyName = `${cleanName} (${preset.short})`;
      const copyPageIndex = Math.min(pageIndex, Math.max(0, nextPages.length - 1));
      const copyState: StudioProjectState = {
        ...currentProjectState,
        pages: nextPages,
        pageIndex: copyPageIndex,
        width: to.width,
        height: to.height,
      };
      const activeNextPage = nextPages[copyPageIndex] || nextPages[0];
      let preview: Blob;
      try {
        preview = await renderStudioPageToBlob(
          activeNextPage,
          copyPageIndex,
          nextPages.length,
          to.width,
          to.height,
          'png'
        );
      } catch {
        preview = new Blob([], { type: 'image/png' });
      }
      const firstImage = nextPages
        .flatMap((p) => p.layers)
        .find((l) => l.kind === 'image' && l.blob);
      const receipt = await saveLocalProject<StudioProjectState>({
        id: uid(),
        name: copyName,
        sourceName: `${cleanName}.png`,
        updatedAt: Date.now(),
        hasResult: true,
        signature: computeStudioSignature(copyName, copyState),
        width: to.width,
        height: to.height,
        pageCount: nextPages.length,
        layerCount: nextPages.reduce((total, p) => total + p.layers.length, 0),
        source: firstImage?.blob || preview,
        result: preview,
        state: copyState,
      });
      setLocalProjects(await listLocalProjects('studio'));
      pushToast('success', `Saved resized copy “${receipt.name}”`, `Location: ${receipt.storageLocation}`);
      return true;
    } catch (err) {
      pushToast(
        'error',
        'Magic Resize copy failed',
        err instanceof Error ? err.message : 'Could not save the resized copy.'
      );
      return false;
    } finally {
      setProjectBusy(false);
    }
  };

  const addPage = () => {
    saveHistory();
    const nextPage: StudioPage = { id: uid(), title: '', background: '#ffffff', layers: [] };
    setPages((cur) => [...cur, nextPage]);
    setPageIndex(pages.length);
    setSelectedIds([]);
  };

  const duplicatePage = (idx: number) => {
    const src = pages[idx];
    if (!src) return;
    saveHistory();
    const copy: StudioPage = {
      ...src,
      id: uid(),
      title: src.title ? `${src.title} (Copy)` : '',
      layers: src.layers.map((l) => ({ ...l, id: uid() })),
    };
    const next = [...pages];
    next.splice(idx + 1, 0, copy);
    setPages(next);
    setPageIndex(idx + 1);
    setSelectedIds([]);
  };

  const deletePage = (idx: number) => {
    if (pages.length <= 1) return;
    saveHistory();
    setPages((cur) => cur.filter((_, i) => i !== idx));
    setPageIndex((cur) => Math.max(0, cur >= idx ? cur - 1 : cur));
    setSelectedIds([]);
  };

  const movePage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= pages.length) return;
    saveHistory();
    const next = [...pages];
    [next[idx], next[target]] = [next[target], next[idx]];
    setPages(next);
    setPageIndex(target);
  };

  const hasActiveCanvasContent = () => {
    if (docMode === 'auto') {
      return (
        docContent.bodyHtml !== DEFAULT_STUDIO_DOC_CONTENT.bodyHtml ||
        docContent.headerText !== DEFAULT_STUDIO_DOC_CONTENT.headerText ||
        docContent.footerText !== DEFAULT_STUDIO_DOC_CONTENT.footerText
      );
    }
    return Boolean(
      activePage &&
        (activePage.layers.length > 0 ||
          (activePage.background || '#ffffff').toLowerCase() !== '#ffffff')
    );
  };

  const openCsvBulkFill = (tplId: StarterTemplateId) => {
    const tpl = STUDIO_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl || tpl.docContent) return;
    const fields = getTemplateSmartFields(tpl);
    if (!fields.length) {
      pushToast('warning', 'Not a fillable template', 'Bulk fill needs a template with {{fields}}.');
      return;
    }
    setPendingBulkFillTemplate({ tplId, fields });
  };

  // CSV bulk fill runner (Task 7): lib/csvBulkFill fills each row
  // sequentially; here each filled project becomes a stored
  // saveLocalProject project (small preview render, falling back to
  // an empty blob so a render issue never blocks creation). Cancel
  // keeps already-created projects — surfaced in the toast + dialog.
  const runCsvBulkFill = async (
    tpl: StudioTemplateDefinition,
    rows: Record<string, string>[],
    controls: {
      onProgress: (progress: BulkFillProgress) => void;
      shouldCancel: () => boolean;
      rowNumbers?: readonly number[];
    }
  ): Promise<BulkFillResult> => {
    const { width: targetWidth, height: targetHeight } = resolveBulkFillTemplateSize(tpl);
    const result = await bulkFillProjects(
      tpl,
      rows,
      async (project) => {
        const pages = templateDraftPagesToStudioPages(project.pages, targetWidth, tpl.title);
        let preview: Blob;
        try {
          const scale = Math.min(1, 480 / Math.max(targetWidth, targetHeight));
          preview = await renderStudioPageToBlob(
            pages[0],
            0,
            pages.length,
            Math.max(1, Math.round(targetWidth * scale)),
            Math.max(1, Math.round(targetHeight * scale)),
            'png'
          );
        } catch {
          preview = new Blob([], { type: 'image/png' });
        }
        await saveLocalProject<StudioProjectState>({
          id: uid(),
          name: project.name,
          sourceName: `${project.name}.png`,
          updatedAt: Date.now(),
          hasResult: true,
          width: targetWidth,
          height: targetHeight,
          pageCount: pages.length,
          layerCount: pages.reduce((total, page) => total + page.layers.length, 0),
          source: preview,
          result: preview,
          state: {
            editorType: 'studio',
            pages,
            pageIndex: 0,
            width: targetWidth,
            height: targetHeight,
            comments: [],
          },
        });
      },
      controls.onProgress,
      controls.shouldCancel,
      controls.rowNumbers
    );
    setLocalProjects(await listLocalProjects('studio'));
    if (result.cancelled) {
      pushToast(
        'warning',
        'Bulk fill cancelled',
        `${result.created} created project(s) remain in Projects.`
      );
    } else if (result.failed.length) {
      pushToast(
        'warning',
        'Bulk fill finished with errors',
        `${result.created} created; ${result.failed.length} row(s) failed.`
      );
    } else {
      pushToast('success', 'Bulk fill complete', `${result.created} project(s) created from “${tpl.title}”.`);
    }
    return result;
  };

  // Apply a saved user template (Item 2): opens its snapshot pages as the
  // working design through the same state path as openProject, but keeps
  // an undo snapshot first (history) instead of clearing it, so applying
  // over current work is reversible. Upload-id image layers rehydrate
  // from the uploads library; blob-only layers stay blank (disclosed in
  // the save dialog). The stored snapshot is never aliased/mutated.
  const applyUserTemplate = async (templateId: string) => {
    if (projectBusy) return;
    setProjectBusy(true);
    try {
      const payload = await readLocalProject<UserTemplateSnapshot>(templateId);
      const snapshot = payload?.state;
      if (!snapshot?.pages?.length) throw new Error('This template could not be opened.');
      const workingPages = buildUserTemplateWorkingPages(snapshot, uploads).map((page) => ({
        ...page,
        layers: page.layers.map((layer) =>
          layer.kind === 'image' && layer.blob && !layer.src
            ? { ...layer, src: URL.createObjectURL(layer.blob) }
            : layer
        ),
      }));
      saveHistory();
      setPages(workingPages);
      setPageIndex(0);
      setSelectedIds([]);
      const nextWidth = Number.isFinite(snapshot.width) && snapshot.width > 0 ? snapshot.width : width;
      const nextHeight = Number.isFinite(snapshot.height) && snapshot.height > 0 ? snapshot.height : height;
      setWidth(nextWidth);
      setHeight(nextHeight);
      const matched = findMatchingStudioFormat(nextWidth, nextHeight);
      const restoredDocMode = snapshot.docMode ?? matched?.docMode ?? null;
      setFormatId(matched?.id ?? null);
      setDocMode(restoredDocMode);
      if (restoredDocMode === 'auto') setPageFlow('vertical');
      setDocContent(snapshot.docContent || DEFAULT_STUDIO_DOC_CONTENT);
      setDocTemplateKey((k) => k + 1);
      setOutlineOpen(false);
      syncUrlDimensions(nextWidth, nextHeight, matched?.id ?? null, restoredDocMode);
      pushToast('success', 'Template applied', snapshot.name);
    } catch (error) {
      pushToast(
        'error',
        'Could not apply template',
        error instanceof Error ? error.message : 'This template could not be opened.'
      );
    } finally {
      setProjectBusy(false);
    }
  };

  const handleSaveAsUserTemplate = async (name: string) => {
    try {
      const receipt = await saveAsUserTemplate(name, currentProjectState);
      pushToast('success', `Saved “${receipt.name}” as a template`, `Location: ${receipt.storageLocation}`);
    } catch (error) {
      pushToast(
        'error',
        'Could not save template',
        error instanceof Error ? error.message : 'Save-as-template failed.'
      );
    }
  };

  const applyTemplateWithStrategy = (
    tplId: StarterTemplateId,
    strategy: 'replace' | 'new-page',
    filledValues?: Record<string, string>
  ) => {
    const tpl = STUDIO_TEMPLATES.find((t) => t.id === tplId);
    // Smart templates open the fill dialog instead of applying directly
    // (Task 6). Doc templates apply via docContent, not layer markers.
    // No history snapshot is taken until values are submitted.
    if (filledValues === undefined && tpl && !tpl.docContent) {
      const smartFields = getTemplateSmartFields(tpl);
      if (smartFields.length) {
        setPendingFillTemplate({ tplId, strategy, fields: smartFields });
        return;
      }
    }
    // Non-blocking degraded notice: any elements the converter could not
    // map 1:1 arrive as editable "(simplified placeholder)" layers.
    if (tpl?.degraded?.length) {
      pushToast(
        'info',
        'Template applied with simplified elements',
        `${tpl.degraded.join(', ')} simplified to editable placeholders`
      );
    }
    if (tpl?.docContent) {
      saveHistory();
      if (strategy === 'new-page' && docMode === 'auto') {
        setDocContent((cur) => ({
          ...cur,
          bodyHtml: `${cur.bodyHtml}<hr />${tpl.docContent!.bodyHtml}`,
          bodyJson: undefined,
        }));
        setDocTemplateKey((k) => k + 1);
        setSelectedIds([]);
        pushToast('success', 'Document template added', tpl.title);
        return;
      }
      setDocMode('auto');
      setFormatId('docs-auto');
      setWidth(816);
      setHeight(1056);
      setPageFlow('vertical');
      setShowSafeZones(false);
      setDocContent(tpl.docContent);
      setDocTemplateKey((k) => k + 1);
      setSelectedIds([]);
      syncUrlDimensions(816, 1056, 'docs-auto', 'auto');
      pushToast('success', 'Document template applied', tpl.title);
      return;
    }

    saveHistory();
    if (docMode === 'auto') {
      const targetPreset = tpl?.platforms?.[0]
        ? STUDIO_FORMAT_PRESETS.find((p) => p.platform === tpl.platforms?.[0] && p.docMode !== 'auto')
        : null;
      const nextW = targetPreset?.width || 1200;
      const nextH = targetPreset?.height || 900;
      setDocMode(null);
      setPageFlow('single');
      setOutlineOpen(false);
      setWidth(nextW);
      setHeight(nextH);
      setFormatId(targetPreset?.id ?? null);
      setShowSafeZones(Boolean(targetPreset?.safeZone));
      syncUrlDimensions(nextW, nextH, targetPreset?.id ?? null, null);
      if (tpl?.additionalPages?.length) {
        setPages(buildStarterPages(tplId, nextW, filledValues));
        setPageIndex(0);
      } else {
        updateCurrentPage(() => buildStarterPages(tplId, nextW, filledValues)[0]);
      }
      setSelectedIds([]);
      pushToast('success', 'Template applied', tpl?.title);
      return;
    }

    let nextW = width;
    let nextH = height;
    let resizedNotice: string | null = null;
    if (strategy === 'replace' && tpl?.ratio === 'A4' && (width !== 2480 || height !== 3508)) {
      nextW = 2480;
      nextH = 3508;
      setWidth(nextW);
      setHeight(nextH);
      setFormatId('doc-a4');
      syncUrlDimensions(nextW, nextH, 'doc-a4', null);
      resizedNotice = 'Switched to A4 Portrait — zoom in to edit any field';
    } else if (
      strategy === 'replace' &&
      tpl?.ratio === '16:9' &&
      (tpl.id.startsWith('sheet-dash-') || tpl.id.startsWith('depth-')) &&
      (width / Math.max(1, height) < 1.65 || width / Math.max(1, height) > 1.9)
    ) {
      nextW = 1920;
      nextH = 1080;
      setWidth(nextW);
      setHeight(nextH);
      setFormatId('yt-thumbnail');
      syncUrlDimensions(nextW, nextH, 'yt-thumbnail', null);
      resizedNotice = 'Switched to 16:9 widescreen';
    }

    const starterPages = buildStarterPages(tplId, nextW, filledValues);
    const starter = starterPages[0];
    if (strategy === 'new-page') {
      setPages((cur) => [...cur, ...starterPages]);
      setPageIndex(pages.length);
      setSelectedIds([]);
      pushToast('success', 'Template added as new page', tpl?.title);
      return;
    }
    if (tpl?.additionalPages?.length) {
      setPages(starterPages);
      setPageIndex(0);
      setSelectedIds([]);
      pushToast('success', 'Template applied', resizedNotice || tpl?.title);
      return;
    }
    updateCurrentPage(() => starter);
    setSelectedIds([]);
    pushToast('success', 'Template applied', resizedNotice || tpl?.title);
  };

  // Deep-linked smart templates (?template=...) open the fill dialog on
  // load. Starter pages were deferred (blank) at init — they are only
  // built from the confirmed values in applyTemplateWithStrategy — and
  // cancelling discards them entirely (back to the blank page), so raw
  // {{markers}} never reach a savable/exportable design (Item 6).
  const smartDeepLinkOpenedRef = useRef(false);
  useEffect(() => {
    if (smartDeepLinkOpenedRef.current) return;
    smartDeepLinkOpenedRef.current = true;
    const tpl = initialTemplateDef;
    if (!tpl || tpl.docContent) return;
    const smartFields = getTemplateSmartFields(tpl);
    if (smartFields.length) {
      setPendingFillTemplate({ tplId: tpl.id, strategy: 'replace', fields: smartFields, fromDeepLink: true });
    }
  }, [initialTemplateDef]);

  const commitKitUpdate = (updater: (prev: UserKit) => UserKit) => {
    setKitCollection((col) => {
      const current = getActiveKit(col);
      const updated: UserKit = { ...updater(current), id: current.id, updatedAt: Date.now() };
      const nextCol = saveUserKitCollection({
        activeKitId: col.activeKitId,
        kits: col.kits.map((k) => (k.id === current.id ? updated : k)),
      });
      const label = `${getKitDisplayName(updated)} updated`;
      setKitSavedLabel(label);
      if (kitBadgeTimerRef.current) window.clearTimeout(kitBadgeTimerRef.current);
      kitBadgeTimerRef.current = window.setTimeout(() => setKitSavedLabel(null), 3500);
      if (kitToastTimerRef.current) window.clearTimeout(kitToastTimerRef.current);
      kitToastTimerRef.current = window.setTimeout(() => {
        pushToast('success', label);
      }, 320);
      return nextCol;
    });
  };

  const recordRecentFont = (fontId: string) => {
    setRecentFonts((prev) => {
      const next = [fontId, ...prev.filter((id) => id !== fontId)].slice(0, 8);
      try {
        window.localStorage.setItem('pixelify.studio.recent_fonts.v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const documentFonts = useMemo(() => {
    const used = new Set<string>();
    pages.forEach((p) =>
      p.layers.forEach((l) => {
        if (l.kind === 'text' && l.fontFamily) used.add(l.fontFamily);
      })
    );
    return Array.from(used);
  }, [pages]);

  const designColors = useMemo(() => {
    const colors = new Set<string>();
    if (pageBg && pageBg.startsWith('#')) colors.add(pageBg.toLowerCase());
    activePage?.layers.forEach((l) => {
      if (l.color && l.color.startsWith('#')) colors.add(l.color.toLowerCase());
      if (l.strokeColor && l.strokeColor.startsWith('#')) colors.add(l.strokeColor.toLowerCase());
      if (l.bgPill && l.bgPill.startsWith('#')) colors.add(l.bgPill.toLowerCase());
    });
    return Array.from(colors);
  }, [activePage?.layers, pageBg]);

  const exportRecommendation = useMemo(
    () =>
      recommendExportFormat({
        pages,
        selectedLayer,
        activeFormat: currentFormat,
        docMode,
        svgFilterWarning: pagesHaveNonNeutralImageFilters(pages),
      }),
    [currentFormat, docMode, pages, selectedLayer]
  );

  const designHasSheetOrTable = useMemo(
    () => hasSheetOrTableLayer(pages, selectedLayer),
    [pages, selectedLayer]
  );

  const activeInspector = (() => {
    if (!inspectorTarget) return null;
    if (inspectorTarget === 'font') return 'font' as const;
    if (inspectorTarget === 'color') return 'color' as const;
    if (inspectorTarget === 'animate') return 'animate' as const;
    if (inspectorTarget === 'effects') return 'effects' as const;
    if (inspectorTarget === 'depth') return 'depth' as const;
    if (inspectorTarget === 'signature') return 'signature' as const;
    if (!selectedLayer) return null;
    if (inspectorTarget === 'toolbar') return 'toolbar' as const;
    if (inspectorTarget === 'model3d' && selectedLayer.kind === 'model3d' && selectedLayer.model3d) {
      return 'model3d' as const;
    }
    if (inspectorTarget === 'chart' && selectedLayer.elementKind === 'chart' && selectedLayer.chart) {
      return 'chart' as const;
    }
    if (inspectorTarget === 'sheet' && selectedLayer.elementKind === 'sheet' && selectedLayer.sheet) {
      return 'sheet' as const;
    }
    if (inspectorTarget === 'form' && selectedLayer.elementKind === 'form' && selectedLayer.form) {
      return 'form' as const;
    }
    if (inspectorTarget === 'mockup' && selectedLayer.elementKind === 'mockup' && selectedLayer.mockup) {
      return 'mockup' as const;
    }
    if (inspectorTarget === 'table' && selectedLayer.kind === 'table' && selectedLayer.table) {
      return 'table' as const;
    }
    if (inspectorTarget === 'collage' && selectedLayer.kind === 'collage' && selectedLayer.collage) {
      return 'collage' as const;
    }
    return null;
  })();

  const showDrawer =
    mode === 'editing' &&
    (cropDraft !== null ||
      eraserLayerId !== null ||
      activeInspector !== null ||
      (activeTab !== null && activeTab !== 'tools' && !drawerCollapsed));

  return (
    <main className="ai-studio fixed inset-0 z-[90] flex h-screen w-screen select-none flex-col overflow-hidden bg-[#090909] text-white">
      <EditorTopBar
        fileName={fileName}
        onFileNameChange={setFileName}
        onHome={() => router.push(homeHref)}
        onNewDesign={() => {
          saveHistory();
          setPages([{ id: uid(), title: '', background: '#ffffff', layers: [] }]);
          setPageIndex(0);
          setComments([]);
          setFileName('Untitled design');
          setCurrentProjectId(null);
          setLastSavedSignature('');
          setSelectedIds([]);
          setStageWorkspace(null);
          setInspectorTarget(null);
          setFormatId(null);
          setDocMode(null);
          setDocContent(DEFAULT_STUDIO_DOC_CONTENT);
          setDocTemplateKey((k) => k + 1);
          setOutlineOpen(false);
          setWidth(1200);
          setHeight(900);
          setPageFlow('single');
          setShowSafeZones(false);
          syncUrlDimensions(1200, 900, null, null);
          pushToast('info', 'Started new blank design', '1200 × 900 px');
        }}
        onOpenResize={() => {
          setResizeWidth(String(width));
          setResizeHeight(String(height));
          setResizeFormatId(formatId);
          setResizeDocMode(docMode);
          setResizeOpen(true);
        }}
        mode={mode}
        onModeChange={(nextMode) => {
          setMode(nextMode);
          setSelectedIds([]);
          setInlineEditId(null);
          setCopiedStyle(null);
          if (nextMode === 'commenting') setCommentsOpen(true);
        }}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        onUndo={undo}
        onRedo={redo}
        hasUnsavedChanges={hasUnsavedChanges}
        isSaving={projectBusy}
        lastSavedAt={lastSavedAt}
        currentProjectId={currentProjectId}
        pageCount={pages.length}
        layerCount={totalLayers}
        width={activePageSize.width}
        height={activePageSize.height}
        onSave={(asCopy) => void handleSaveProject(Boolean(asCopy))}
        docMode={docMode}
        onExport={(fmt, quality) => void handleExport(fmt, quality)}
        onExportAllPagesZip={(fmt, quality) => void handleExportAllPagesZip(fmt, quality)}
        onExportPrintPdf={() => void handleExportPrintPdf()}
        onExportDoc={(fmt) => void handleExportDoc(fmt)}
        onExportXlsx={() => void handleExportXlsx()}
        onExportPptx={() => void handleExportPptx()}
        hasSheetOrTable={designHasSheetOrTable}
        exportRecommendation={exportRecommendation}
        svgFilterWarning={pagesHaveNonNeutralImageFilters(pages)}
        onExportProjectJson={() => void handleExportProjectJson()}
        onImportProjectJson={() => projectImportRef.current?.click()}
        onSaveAsTemplate={() => setSaveAsTemplateOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        commentsOpen={commentsOpen}
        onToggleComments={() => setCommentsOpen((v) => !v)}
        unresolvedCommentCount={unresolvedCommentCount}
        onOpenShare={() => setShareOpen(true)}
        onOpenPresent={() => void openPresent()}
        userKit={userKit}
        onOpenYourKit={() => {
          setCropDraft(null);
          setEraserLayerId(null);
          setActiveTab('brand');
          setDrawerCollapsed(false);
        }}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT RAIL (Isolated, never moves when canvas scrolls) */}
        <EditorLeftRail
          activeTab={activeTab}
          disabled={mode !== 'editing'}
          onSelectTab={(tab) => {
            setCropDraft(null);
            setEraserLayerId(null);
            setInspectorTarget(null);
            if (tab === 'tools') {
              setActiveTab((cur) => (cur === 'tools' ? null : 'tools'));
              setDrawerCollapsed(false);
              return;
            }
            if (activeTab === tab && !drawerCollapsed) {
              setDrawerCollapsed(true);
            } else {
              setActiveTab(tab);
              setDrawerCollapsed(false);
            }
          }}
        />

        {/* EXPANDABLE SIDE DRAWER (Responsive overlay on mobile, docked panel on md+) */}
        {showDrawer && (
          <>
            <div
              onClick={() => {
                if (cropDraft) setCropDraft(null);
                else if (eraserLayerId) {
                  setEraserLayerId(null);
                  eraserSessionRef.current = null;
                } else {
                  setDrawerCollapsed(true);
                }
              }}
              className="fixed inset-0 left-[68px] z-30 bg-black/50 backdrop-blur-[1px] md:hidden"
            />
            <aside
              key={cropDraft ? 'crop' : eraserLayerId ? 'eraser' : activeInspector || activeTab || 'none'}
              className="pw-scale fixed inset-y-12 left-[68px] z-40 flex w-[min(300px,calc(100vw-68px))] shrink-0 flex-col border-r border-[#262626] bg-[#141414] shadow-2xl md:static md:inset-auto md:z-20 md:w-[290px] md:shadow-none lg:w-[320px]"
            >
            {cropDraft ? (
              <CropPanel
                draft={cropDraft}
                naturalAspect={(() => {
                  const target = activePage?.layers.find((l) => l.id === cropDraft.layerId);
                  return (target?.naturalWidth || 1) / Math.max(1, target?.naturalHeight || 1);
                })()}
                busy={cropBusy}
                onChange={setCropDraft}
                onSmartCrop={() => void handleSmartCrop()}
                onCancel={() => setCropDraft(null)}
                onDone={() => void applyCropDraft()}
              />
            ) : eraserLayerId ? (
              <PixelEraserPanel
                mode={eraserMode}
                size={eraserSize}
                hasEdits={Boolean(activePage?.layers.find((l) => l.id === eraserLayerId)?.eraseMaskSrc)}
                aiRunning={aiEraserRunning}
                aiProgress={aiEraserProgress}
                aiStatus={aiEraserStatus}
                onRunAiRemoval={() => void runAiEraserRemoval()}
                onModeChange={setEraserMode}
                onSizeChange={setEraserSize}
                onResetEdits={resetPixelEraserEdits}
                onDone={() => {
                  aiEraserAbortRef.current?.abort();
                  setEraserLayerId(null);
                  eraserSessionRef.current = null;
                }}
              />
            ) : activeInspector === 'chart' && selectedLayer?.chart ? (
              <ChartInspectorPanel
                spec={selectedLayer.chart}
                onChange={(nextChart, commit = true) => {
                  if (commit) saveHistory();
                  updateLayer(selectedLayer.id, { chart: nextChart });
                }}
                onClose={() => setInspectorTarget(null)}
                onExpandFull={() =>
                  setStageWorkspace({ kind: 'chart', layerId: selectedLayer.id })
                }
              />
            ) : activeInspector === 'sheet' && selectedLayer?.sheet ? (
              <SheetInspectorPanel
                spec={selectedLayer.sheet}
                selectedCell={selectedSheetCell}
                onChange={(nextSheet) => {
                  saveHistory();
                  updateLayer(selectedLayer.id, { sheet: nextSheet });
                }}
                onClose={() => setInspectorTarget(null)}
                onExpandUniver={() =>
                  setStageWorkspace({ kind: 'sheet', layerId: selectedLayer.id })
                }
              />
            ) : activeInspector === 'table' && selectedLayer?.table ? (
              <TableInspectorPanel
                tableData={selectedLayer.table}
                selection={tableSelection}
                onChange={(nextTable) => {
                  saveHistory();
                  updateLayer(selectedLayer.id, { table: nextTable });
                }}
                onClose={() => setInspectorTarget(null)}
                onExpandGrid={() =>
                  setStageWorkspace({ kind: 'table', layerId: selectedLayer.id })
                }
              />
            ) : activeInspector === 'form' && selectedLayer?.form ? (
              <FormInspectorPanel
                spec={selectedLayer.form}
                selectedFieldIndex={selectedFormFieldIdx}
                onSelectField={setSelectedFormFieldIdx}
                onChange={(nextForm) => {
                  saveHistory();
                  updateLayer(selectedLayer.id, { form: nextForm });
                }}
                onClose={() => setInspectorTarget(null)}
                onExpandFull={() =>
                  setStageWorkspace({ kind: 'form', layerId: selectedLayer.id })
                }
                onExportVisual={(fmt) => void handleExport(fmt)}
              />
            ) : activeInspector === 'mockup' && selectedLayer?.mockup ? (
              <MockupInspectorPanel
                spec={selectedLayer.mockup}
                onChange={(nextMockup) => {
                  saveHistory();
                  updateLayer(selectedLayer.id, { mockup: nextMockup });
                }}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'collage' && selectedLayer?.collage ? (
              <CollageInspectorPanel
                spec={selectedLayer.collage}
                selectedCellId={selectedCollageCellId}
                onSelectCell={setSelectedCollageCellId}
                onChange={(nextCollage) => {
                  saveHistory();
                  updateLayer(selectedLayer.id, { collage: nextCollage });
                }}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'font' ? (
              <FontDrawer
                fonts={allFonts}
                selectedLayer={selectedLayer}
                documentFonts={documentFonts}
                recentFonts={recentFonts}
                activeKit={userKit}
                onSelectFont={(fontId) => {
                  ensureFontsLoaded([fontId]);
                  recordRecentFont(fontId);
                  if (selectedLayer?.kind === 'text') {
                    saveHistory();
                    updateLayer(selectedLayer.id, { fontFamily: fontId });
                    pushToast('success', `Font changed to ${fontId}`);
                  } else {
                    addTextBox('Your text', 0.048, { fontFamily: fontId });
                  }
                }}
                onApplyDocumentStyle={(style) => {
                  if (selectedLayer?.kind === 'text') {
                    saveHistory();
                    updateLayer(selectedLayer.id, {
                      fontFamily: style.fontFamily,
                      fontSize: Math.max(14, Math.round(activePageSize.width * style.fontSizeRatio)),
                      fontWeight: style.fontWeight,
                      bold: style.bold,
                    });
                    pushToast('success', `Applied ${style.label} style`);
                  } else {
                    addTextBox(style.label, style.fontSizeRatio, {
                      fontFamily: style.fontFamily,
                      fontWeight: style.fontWeight,
                      bold: style.bold,
                    });
                  }
                }}
                onOpenBrandKit={() => {
                  setInspectorTarget(null);
                  setActiveTab('brand');
                  setDrawerCollapsed(false);
                }}
                onUploadFontClick={() => fontInputRef.current?.click()}
                onDeleteCustomFont={(fontId) => void handleDeleteCustomFont(fontId)}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'color' ? (
              <ColorDrawer
                target={colorDrawerTarget}
                currentColor={
                  colorDrawerTarget === 'page-bg'
                    ? pageBg
                    : colorDrawerTarget === 'bg'
                      ? selectedLayer?.bgPill || '#fde047'
                      : colorDrawerTarget === 'stroke'
                        ? selectedLayer?.strokeColor || '#0099ff'
                        : selectedLayer?.color || '#ffffff'
                }
                currentGradient={selectedLayer?.gradientFill}
                designColors={designColors}
                activeKit={userKit}
                onSelectColor={(hex) => {
                  saveHistory();
                  if (colorDrawerTarget === 'page-bg') {
                    updateCurrentPage((p) => ({ ...p, background: hex }));
                    pushToast('success', 'Page background updated', hex);
                  } else if (selectedLayer) {
                    if (colorDrawerTarget === 'bg') {
                      updateLayer(selectedLayer.id, { bgPill: hex });
                      pushToast('success', 'Background fill updated', hex);
                    } else if (colorDrawerTarget === 'stroke') {
                      updateLayer(selectedLayer.id, {
                        strokeColor: hex,
                        strokeWidth: selectedLayer.strokeWidth || 2,
                      });
                      pushToast('success', 'Border color updated', hex);
                    } else {
                      updateLayer(selectedLayer.id, {
                        color: hex,
                        gradientFill: undefined,
                        ...(selectedLayer.elementKind === 'vector-shape' && selectedLayer.shapeSpec
                          ? { shapeSpec: { ...selectedLayer.shapeSpec, colorMode: 'solid' } }
                          : {}),
                      });
                      pushToast('success', 'Color applied', hex);
                    }
                  }
                }}
                onSelectGradient={(gradient) => {
                  if (!selectedLayer) return;
                  saveHistory();
                  updateLayer(selectedLayer.id, { gradientFill: gradient });
                  pushToast('success', 'Gradient applied');
                }}
                onClearColor={() => {
                  if (!selectedLayer) return;
                  saveHistory();
                  if (colorDrawerTarget === 'bg') {
                    updateLayer(selectedLayer.id, { bgPill: 'none' });
                    pushToast('info', 'Background fill cleared');
                  } else if (colorDrawerTarget === 'stroke') {
                    updateLayer(selectedLayer.id, { strokeWidth: 0, strokeColor: undefined });
                    pushToast('info', 'Border removed');
                  }
                }}
                onOpenBrandKit={() => {
                  setInspectorTarget(null);
                  setActiveTab('brand');
                  setDrawerCollapsed(false);
                }}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'animate' ? (
              <AnimateDrawer
                selectedLayer={selectedLayer}
                onUpdateLayerAnimation={(changes) => {
                  if (!selectedLayer) return;
                  saveHistory();
                  updateLayer(selectedLayer.id, changes);
                  if ('animation' in changes) {
                    pushToast(
                      changes.animation ? 'success' : 'info',
                      changes.animation ? `Animation: ${changes.animation}` : 'Animation removed'
                    );
                  } else if ('appearOnClick' in changes) {
                    pushToast('info', changes.appearOnClick ? 'Appear on click enabled' : 'Appear on click disabled');
                  }
                }}
                onApplyToAllLayers={(animation) => {
                  saveHistory();
                  updateCurrentPage((p) => ({
                    ...p,
                    layers: p.layers.map((l) => ({ ...l, animation })),
                  }));
                  pushToast(
                    animation ? 'success' : 'info',
                    animation ? `Page animation: ${animation}` : 'Page animations cleared'
                  );
                }}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'effects' && selectedLayer ? (
              <EffectsDrawer
                layer={selectedLayer}
                onUpdate={(changes, commit = true) => {
                  if (commit) saveHistory();
                  updateLayer(selectedLayer.id, changes);
                  if (commit) pushToast('success', 'Effect applied');
                }}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'depth' ? (
              <DepthTextDrawer
                onAddDepthText={addDepthText}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'model3d' && selectedLayer?.kind === 'model3d' && selectedLayer.model3d ? (
              <Model3DInspector
                spec={selectedLayer.model3d}
                onBeginHistoryStep={saveHistory}
                onUpdateSpec={(patch, commit) => {
                  updateModel3DSpec(selectedLayer.id, patch, commit);
                }}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'toolbar' && selectedLayer ? (
              <div
                data-toolbar-rail-slot="true"
                className="flex h-full min-h-0 flex-col bg-[#141414] text-white"
              />
            ) : activeInspector === 'signature' ? (
              <SignaturePad
                fullBleed
                onBack={() => {
                  setInspectorTarget(null);
                  if (signatureBackTab) {
                    setActiveTab(signatureBackTab);
                    setDrawerCollapsed(false);
                  }
                }}
                onClose={() => setInspectorTarget(null)}
                onInsert={(res) => {
                  addSignature(res);
                  setInspectorTarget(null);
                }}
                onNotify={pushToast}
              />
            ) : (
              <>
            {activeTab === 'templates' && (
              <TemplatesDrawer
                query={templateQuery}
                activeFormat={currentFormat}
                docMode={docMode}
                onQueryChange={setTemplateQuery}
                onApplyTemplate={(tplId: StarterTemplateId) => {
                  if (hasActiveCanvasContent()) {
                    setPendingTemplateId(tplId);
                    return;
                  }
                  applyTemplateWithStrategy(tplId, 'replace');
                }}
                onBulkFillTemplate={openCsvBulkFill}
                onApplyUserTemplate={(id) => void applyUserTemplate(id)}
              />
            )}

            {activeTab === 'elements' && (
              <ElementsDrawer
                recentKeys={recentElementKeys}
                onAddPreset={addElementPreset}
                onAddVectorShape={addVectorShape}
                onAddAnimatedIcon={(spec) => void addAnimatedIcon(spec)}
                onAddPixabotsAsset={addPixabotsAsset}
                onAddRasterIllustration={addRasterIllustration}
                onAddModel3D={addModel3D}
                onAddDepthText={addDepthText}
                onOpenDepthTextDrawer={() => setInspectorTarget('depth')}
                onAddSignature={addSignature}
                onAddIconScout={addIconScout}
                onAddStudioIcon={addStudioIcon}
                onAddFrameOrGrid={addFrameOrGrid}
                initialCategory={initialElementCategory}
                initialIconsSource={initialIconsSource}
                onClearRecent={() => {
                  setRecentElementKeys([]);
                  window.localStorage.removeItem(RECENT_ELEMENTS_KEY);
                }}
              />
            )}

            {activeTab === 'text' && (
              <TextDrawer
                fonts={allFonts}
                selectedTextLayer={selectedLayer?.kind === 'text' ? selectedLayer : null}
                recentComboIds={recentComboIds}
                onAddTextBox={addTextBox}
                onAddDynamicText={addDynamicText}
                onAddFontCombination={addFontCombination}
                onAddDepthText={addDepthText}
                onOpenDepthTextDrawer={() => setInspectorTarget('depth')}
                onUpdateSelectedText={(changes) => {
                  if (selectedLayer?.kind === 'text') {
                    saveHistory();
                    updateLayer(selectedLayer.id, changes);
                  }
                }}
                onUploadFontClick={() => fontInputRef.current?.click()}
                onDeleteCustomFont={(fontId) => void handleDeleteCustomFont(fontId)}
              />
            )}

            {activeTab === 'brand' && (
              <YourKitDrawer
                kits={kitCollection.kits}
                activeKitId={kitCollection.activeKitId}
                kit={userKit}
                liveSync={kitLiveSync}
                onLiveSyncChange={(next) => {
                  setKitLiveSync(next);
                  pushToast('info', next ? 'Live canvas sync enabled' : 'Live canvas sync paused');
                }}
                fonts={allFonts}
                selectedLayer={selectedLayer}
                pageBackground={pageBg}
                savedLabel={kitSavedLabel}
                onSelectKit={(kitId) => {
                  const nextCol = saveUserKitCollection({
                    ...kitCollection,
                    activeKitId: kitId,
                  });
                  setKitCollection(nextCol);
                  const chosen = getActiveKit(nextCol);
                  pushToast('info', `Switched to ${getKitDisplayName(chosen)}`);
                }}
                onCreateKit={() => {
                  const fresh = createNewKit(`Kit ${kitCollection.kits.length + 1}`);
                  const nextCol = saveUserKitCollection({
                    activeKitId: fresh.id,
                    kits: [...kitCollection.kits, fresh],
                  });
                  setKitCollection(nextCol);
                  pushToast('success', `Created ${fresh.name}`);
                }}
                onDeleteKit={(kitId) => {
                  const nextCol = deleteKitFromCollection(kitCollection, kitId);
                  setKitCollection(nextCol);
                  pushToast('info', 'Brand kit removed');
                }}
                onExportKit={() => {
                  const json = exportKitToJson(userKit);
                  const blob = new Blob([json], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${(getKitDisplayName(userKit) || 'brand-kit').toLowerCase().replace(/\s+/g, '-')}.json`;
                  a.click();
                  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
                  pushToast('success', 'Brand kit exported (.json)');
                }}
                onImportKit={(file) => {
                  const reader = new FileReader();
                  reader.onload = () => {
                    const imported = importKitFromJson(String(reader.result || ''));
                    if (!imported) {
                      pushToast('error', 'Invalid kit JSON file');
                      return;
                    }
                    const nextCol = saveUserKitCollection({
                      activeKitId: imported.id,
                      kits: [...kitCollection.kits, imported],
                    });
                    setKitCollection(nextCol);
                    pushToast('success', `Imported ${getKitDisplayName(imported)}`);
                  };
                  reader.readAsText(file);
                }}
                onApplyKitToPage={() => {
                  if (docMode === 'auto') {
                    pushToast('info', 'Kit apply works on canvas designs');
                    return;
                  }
                  saveHistory();
                  setPages((cur) => applyKitToPage(cur, pageIndex, userKit));
                  pushToast('success', `Applied ${getKitDisplayName(userKit)} to this page`);
                }}
                onAddLogo={(logo: UserKitLogo) => {
                  commitKitUpdate((prev) => ({
                    ...prev,
                    logos: [logo, ...prev.logos].slice(0, 12),
                  }));
                  pushToast('success', 'Logo added to kit', logo.name);
                }}
                onRemoveLogo={(logoId) => {
                  commitKitUpdate((prev) => ({
                    ...prev,
                    logos: prev.logos.filter((l) => l.id !== logoId),
                  }));
                  pushToast('info', 'Logo removed from kit');
                }}
                onPlaceLogo={(logo) => {
                  addLayer({
                    kind: 'image',
                    name: logo.name,
                    x: 0.35,
                    y: 0.35,
                    w: 0.3,
                    h: 0.22,
                    color: '#ffffff',
                    src: logo.dataUrl,
                    objectFit: 'contain',
                    aspectLocked: true,
                  });
                  pushToast('success', `Placed ${logo.name} on canvas`);
                }}
                onRenameKit={(name) => commitKitUpdate((prev) => ({ ...prev, name }))}
                onSetBackground={(bg) => {
                  if (kitLiveSync && docMode !== 'auto') {
                    saveHistory();
                    setPages((cur) => propagateKitBackgroundToPages(cur, pageIndex, bg));
                  }
                  commitKitUpdate((prev) => ({ ...prev, backgroundColor: bg }));
                }}
                onSetPrimaryColor={(hex) => {
                  if (kitLiveSync && docMode !== 'auto') {
                    saveHistory();
                    setPages((cur) =>
                      propagateKitPrimaryColorToPages(cur, hex, userKit.primaryColor)
                    );
                  }
                  commitKitUpdate((prev) => ({ ...prev, primaryColor: hex }));
                }}
                onSetAccentColor={(hex) => {
                  commitKitUpdate((prev) => ({ ...prev, accentColor: hex }));
                }}
                onAddCustomColor={(hex) => {
                  commitKitUpdate((prev) => ({
                    ...prev,
                    colors: prev.colors.some((c) => c.toLowerCase() === hex.toLowerCase())
                      ? prev.colors
                      : [...prev.colors, hex].slice(0, 16),
                  }));
                }}
                onRemoveCustomColor={(hex) => {
                  commitKitUpdate((prev) => ({
                    ...prev,
                    colors: prev.colors.filter((c) => c.toLowerCase() !== hex.toLowerCase()),
                  }));
                }}
                onApplyColorToSelected={(hex, target) => {
                  if (!selectedLayer) return;
                  saveHistory();
                  if (target === 'border') {
                    updateLayer(selectedLayer.id, {
                      strokeColor: hex,
                      strokeWidth: selectedLayer.strokeWidth || 2,
                    });
                  } else if (
                    selectedLayer.elementKind === 'vector-shape' &&
                    selectedLayer.shapeSpec
                  ) {
                    updateLayer(selectedLayer.id, {
                      color: hex,
                      gradientFill: undefined,
                      shapeSpec: { ...selectedLayer.shapeSpec, colorMode: 'solid' },
                    });
                  } else {
                    updateLayer(selectedLayer.id, { color: hex });
                  }
                  pushToast('success', `${getKitDisplayName(userKit)} color applied`, hex);
                }}
                onSetHeadingFont={(fontId) => {
                  ensureFontsLoaded([fontId]);
                  if (kitLiveSync && docMode !== 'auto') {
                    saveHistory();
                    setPages((cur) =>
                      propagateKitFontToPages(cur, 'heading', fontId, Boolean(userKit.bodyFont))
                    );
                  }
                  commitKitUpdate((prev) => ({ ...prev, headingFont: fontId }));
                }}
                onSetBodyFont={(fontId) => {
                  ensureFontsLoaded([fontId]);
                  if (kitLiveSync && docMode !== 'auto') {
                    saveHistory();
                    setPages((cur) => propagateKitFontToPages(cur, 'body', fontId, true));
                  }
                  commitKitUpdate((prev) => ({ ...prev, bodyFont: fontId }));
                }}
                onUploadFontClick={() => fontInputRef.current?.click()}
                onDeleteCustomFont={(fontId) => void handleDeleteCustomFont(fontId)}
                onAddKitHeadline={(fontFamily, color) =>
                  addTextBox('Your Headline', 0.068, {
                    fontFamily,
                    bold: true,
                    ...(color ? { color } : {}),
                  })
                }
                onResetKit={() => {
                  commitKitUpdate((prev) => ({
                    ...DEFAULT_USER_KIT,
                    id: prev.id,
                    name: prev.name,
                    updatedAt: Date.now(),
                  }));
                  setKitSavedLabel(null);
                  pushToast('info', 'Kit choices cleared');
                }}
              />
            )}

            {activeTab === 'uploads' && (
              <UploadsDrawer
                uploads={uploads}
                folders={uploadFolders}
                onTriggerUpload={() => uploadInputRef.current?.click()}
                onInsertUpload={(upload) => {
                  if (!upload.url) return;
                  if (docMode === 'auto' && docWorkspaceRef.current) {
                    if (upload.blob) {
                      const reader = new FileReader();
                      reader.onload = () => {
                        const dataUrl = typeof reader.result === 'string' ? reader.result : upload.url || '';
                        if (dataUrl) docWorkspaceRef.current?.insertImage(dataUrl, upload.name);
                      };
                      reader.readAsDataURL(upload.blob);
                    } else {
                      docWorkspaceRef.current.insertImage(upload.url, upload.name);
                    }
                    pushToast('success', 'Image inserted into document', upload.name);
                    return;
                  }
                  const aspect = upload.width / Math.max(1, upload.height);
                  const wNorm = 0.55;
                  const hNorm = (wNorm * (activePageSize.width / Math.max(1, activePageSize.height))) / aspect;
                  addLayer({
                    kind: 'image',
                    name: upload.name,
                    x: (1 - wNorm) / 2,
                    y: (1 - hNorm) / 2,
                    w: wNorm,
                    h: hNorm,
                    color: '#ffffff',
                    src: upload.url,
                    blob: upload.blob,
                    uploadId: upload.id,
                    naturalWidth: upload.width,
                    naturalHeight: upload.height,
                    aspectLocked: true,
                  });
                }}
                onDeleteUpload={(id) => void handleDeleteUpload(id)}
                onBulkDeleteUploads={(ids) => {
                  ids.forEach((id) => void handleDeleteUpload(id));
                  pushToast('info', `Deleted ${ids.length} upload${ids.length === 1 ? '' : 's'}`);
                }}
                onToggleFavorite={(id) => {
                  const nextStar = !uploads.find((u) => u.id === id)?.starred;
                  const nextMeta = {
                    ...uploadMeta,
                    [id]: { ...uploadMeta[id], starred: nextStar },
                  };
                  setUploadMeta(nextMeta);
                  saveUploadMeta(nextMeta);
                  setUploads((prev) =>
                    prev.map((u) => (u.id === id ? { ...u, starred: nextStar } : u))
                  );
                  pushToast('success', nextStar ? 'Added to favorites' : 'Removed from favorites');
                }}
                onCreateFolder={(name) => {
                  const folder = createUploadFolderRecord(name);
                  const nextFolders = [...uploadFolders, folder];
                  setUploadFolders(nextFolders);
                  saveUploadFolders(nextFolders);
                  pushToast('success', `Created folder “${folder.name}”`);
                  return folder;
                }}
                onDeleteFolder={(folderId) => {
                  const nextFolders = uploadFolders.filter((f) => f.id !== folderId);
                  setUploadFolders(nextFolders);
                  saveUploadFolders(nextFolders);
                  const nextMeta: UploadMetaMap = { ...uploadMeta };
                  Object.keys(nextMeta).forEach((k) => {
                    if (nextMeta[k]?.folderId === folderId) {
                      nextMeta[k] = { ...nextMeta[k], folderId: null };
                    }
                  });
                  setUploadMeta(nextMeta);
                  saveUploadMeta(nextMeta);
                  setUploads((prev) =>
                    prev.map((u) => (u.folderId === folderId ? { ...u, folderId: null } : u))
                  );
                  pushToast('info', 'Folder deleted — images kept');
                }}
                onMoveUploadsToFolder={(ids, folderId) => {
                  const nextMeta: UploadMetaMap = { ...uploadMeta };
                  ids.forEach((id) => {
                    nextMeta[id] = { ...nextMeta[id], folderId };
                  });
                  setUploadMeta(nextMeta);
                  saveUploadMeta(nextMeta);
                  setUploads((prev) =>
                    prev.map((u) => (ids.includes(u.id) ? { ...u, folderId } : u))
                  );
                  const folderName = uploadFolders.find((f) => f.id === folderId)?.name || 'Folder';
                  pushToast(
                    'success',
                    folderId
                      ? `Moved ${ids.length} item${ids.length === 1 ? '' : 's'} to “${folderName}”`
                      : `Removed ${ids.length} item${ids.length === 1 ? '' : 's'} from folder`
                  );
                }}
                onCopyToBrandKit={(upload) => {
                  const reader = new FileReader();
                  reader.onload = () => {
                    const dataUrl = typeof reader.result === 'string' ? reader.result : '';
                    if (!dataUrl.startsWith('data:image/')) return;
                    commitKitUpdate((prev) => ({
                      ...prev,
                      logos: [
                        {
                          id: `logo-${Date.now().toString(36)}`,
                          name: upload.name.replace(/\.[^.]+$/, '').slice(0, 48) || 'Logo',
                          dataUrl,
                          mimeType: upload.mimeType || 'image/png',
                        },
                        ...prev.logos,
                      ].slice(0, 12),
                    }));
                    pushToast('success', 'Copied to Brand Kit logos', upload.name);
                  };
                  reader.readAsDataURL(upload.blob);
                }}
                onDownloadUpload={(upload) => {
                  if (!upload.url) return;
                  const a = document.createElement('a');
                  a.href = upload.url;
                  a.download = upload.name || 'pixelify-upload.png';
                  a.click();
                  pushToast('success', 'Downloaded image', upload.name);
                }}
              />
            )}

            {activeTab === 'projects' && (
              <ProjectsDrawer
                projects={localProjects}
                currentProjectId={currentProjectId}
                projectBusy={projectBusy}
                hasUnsavedChanges={hasUnsavedChanges}
                lastSaveMessage={lastSaveMessage}
                onSave={(asCopy) => void handleSaveProject(asCopy)}
                onOpenProject={(id) => void openProject(id)}
                onDeleteProject={(id) => void handleDeleteProject(id)}
                onBulkFillFromCsv={openCsvBulkFill}
                onProjectsRefresh={async () => setLocalProjects(await listLocalProjects('studio'))}
                onTrashProject={(id) => handleTrashProject(id)}
                onSaveProjectVersion={(projectId, label) => handleSaveProjectVersion(projectId, label)}
                onRestoreProjectVersion={(projectId, version) => handleRestoreProjectVersion(projectId, version)}
              />
            )}

            {activeTab === 'apps' && (
              <AppsDrawer
                selectedImageLayer={selectedImageLayer}
                backgroundRemovalRunning={backgroundRemovalRunning}
                backgroundRemovalProgress={backgroundRemovalProgress}
                onRunBackgroundRemoval={() => void removeBgFromSelected()}
                onOpenAiTool={(tool) => void openAiTool(tool)}
                onAddDepthText={addDepthText}
                onOpenDepthTextDrawer={() => setInspectorTarget('depth')}
                onAddSignature={addSignature}
                onAddIconScout={addIconScout}
              />
            )}

            {activeTab === 'position' && (
              <PositionDrawer
                layers={activePage?.layers || []}
                selectedLayer={selectedLayer}
                selectedLayers={selectedLayers}
                canvasWidth={activePageSize.width}
                canvasHeight={activePageSize.height}
                onSelectLayer={(id) => setSelectedIds([id])}
                onSelectLayers={(ids) => setSelectedIds(ids)}
                onReorderLayer={handleReorderLayer}
                onMoveLayer={handleMoveLayer}
                onUpdateLayer={updateLayer}
                onBatchUpdateLayers={batchUpdateLayers}
                onUngroupSelected={handleUngroupSelected}
                onBeginHistoryStep={saveHistory}
                onDuplicateLayer={duplicateLayerById}
                onDeleteLayer={deleteLayerById}
                onClose={() => setActiveTab('elements')}
              />
            )}
              </>
            )}

            {!cropDraft && !eraserLayerId && (
              <button
                type="button"
                onClick={() => setDrawerCollapsed(true)}
                aria-label="Collapse side panel"
                title="Collapse side panel"
                className="absolute -right-3.5 top-1/2 z-30 hidden h-12 w-3.5 -translate-y-1/2 cursor-pointer place-items-center rounded-r-lg border border-l-0 border-[#262626] bg-[#141414] text-[#888888] hover:text-white md:grid"
              >
                <ChevronLeft size={11} />
              </button>
            )}
          </aside>
          </>
        )}

        {mode === 'editing' && drawerCollapsed && activeTab && (
          <button
            type="button"
            onClick={() => setDrawerCollapsed(false)}
            aria-label="Expand side panel"
            title="Expand side panel"
            className="z-20 my-auto hidden h-12 w-3.5 cursor-pointer place-items-center rounded-r-lg border border-l-0 border-[#262626] bg-[#141414] text-[#888888] hover:text-white md:grid"
          >
            <ChevronRight size={11} />
          </button>
        )}

        {/* CENTER STAGE COLUMN (Contextual bar floats over viewport, Footer fixed below, ONLY StageCanvas scrolls!) */}
        <section
          aria-label="Design canvas"
          className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#090909]"
        >
          {/* Isolated Canvas Viewport + Embedded In-Canvas Workspaces */}
          {stageWorkspace ? (
            (() => {
              const target = activePage?.layers.find(
                (l) => l.id === stageWorkspace.layerId
              );
              if (!target) {
                return null;
              }
              if (stageWorkspace.kind === 'sheet' && target.sheet) {
                return (
                  <UniverCanvasWorkspace
                    ref={univerWorkspaceRef}
                    spec={target.sheet}
                    canvasBackground={pageBg}
                    fonts={allFonts}
                    onUploadFontClick={() => fontInputRef.current?.click()}
                    onSync={(nextSheet) =>
                      updateLayer(target.id, { sheet: nextSheet })
                    }
                    onExit={(nextSheet) => {
                      saveHistory();
                      updateLayer(target.id, { sheet: nextSheet });
                      setStageWorkspace(null);
                    }}
                  />
                );
              }
              if (stageWorkspace.kind === 'table' && target.table) {
                return (
                  <TableCanvasWorkspace
                    ref={tableWorkspaceRef}
                    table={target.table}
                    canvasBackground={pageBg}
                    onSync={(nextTable) =>
                      updateLayer(target.id, { table: nextTable })
                    }
                    onExit={(nextTable) => {
                      saveHistory();
                      updateLayer(target.id, { table: nextTable });
                      setStageWorkspace(null);
                    }}
                  />
                );
              }
              if (stageWorkspace.kind === 'chart' && target.chart) {
                return (
                  <ChartEditorModal
                    embedded
                    spec={target.chart}
                    canvasBackground={pageBg}
                    onSave={(nextChart) => {
                      saveHistory();
                      updateLayer(target.id, { chart: nextChart });
                    }}
                    onClose={() => setStageWorkspace(null)}
                  />
                );
              }
              if (stageWorkspace.kind === 'form' && target.form) {
                return (
                  <FormEditorModal
                    embedded
                    spec={target.form}
                    canvasBackground={pageBg}
                    onSave={(nextForm) => {
                      saveHistory();
                      updateLayer(target.id, { form: nextForm });
                    }}
                    onClose={() => setStageWorkspace(null)}
                  />
                );
              }
              return null;
            })()
          ) : docMode === 'auto' ? (
            <DocWorkspace
              ref={docWorkspaceRef}
              docContent={docContent}
              templateKey={String(docTemplateKey)}
              zoom={zoom}
              mode={mode}
              fonts={allFonts}
              outlineOpen={outlineOpen}
              onCloseOutline={() => setOutlineOpen(false)}
              onChange={setDocContent}
              onRequestImageUpload={() => uploadInputRef.current?.click()}
              onUploadFontClick={() => fontInputRef.current?.click()}
              onDeleteCustomFont={(id) => void handleDeleteCustomFont(id)}
            />
          ) : (
          <div className="relative flex min-h-0 flex-1 overflow-hidden">
            {/* Floating Contextual Bar (z-40 above StageCanvas z-10 isolate so popovers never get covered!) */}
            {(selectedLayer && mode === 'editing' && !cropDraft && !eraserLayerId) || mode !== 'editing' ? (
              <div className="pointer-events-none absolute left-1/2 top-1.5 z-40 flex w-full max-w-[calc(100%-16px)] -translate-x-1/2 justify-center px-2">
                {mode === 'editing' && selectedLayer ? (
                  <ContextualToolbar
                    layer={selectedLayer}
                    multiSelectionCount={selectedIds.length}
                    hasGroup={hasGroupSelected}
                    fonts={allFonts}
                    isStyleCopyActive={Boolean(copiedStyle)}
                    backgroundRemovalRunning={backgroundRemovalRunning}
                    tableSelection={tableSelection}
                    onBeginHistoryStep={saveHistory}
                    onPopoverChange={setToolbarPopoverOpen}
                    onUpdate={(changes) => updateLayer(selectedLayer.id, changes)}
                    onStartInlineEdit={() => setInlineEditId(selectedLayer.id)}
                    onUploadFontClick={() => fontInputRef.current?.click()}
                    onDeleteCustomFont={(id) => void handleDeleteCustomFont(id)}
                    onOpenPosition={() => {
                      setInspectorTarget(null);
                      setActiveTab('position');
                      setDrawerCollapsed(false);
                    }}
                    onOpenFontDrawer={() => {
                      setInspectorTarget('font');
                      setDrawerCollapsed(false);
                    }}
                    onOpenColorDrawer={(target) => {
                      setColorDrawerTarget(target);
                      setInspectorTarget('color');
                      setDrawerCollapsed(false);
                    }}
                    onOpenAnimateDrawer={() => {
                      setInspectorTarget('animate');
                      setDrawerCollapsed(false);
                    }}
                    onOpenEffectsDrawer={() => {
                      setInspectorTarget('effects');
                      setDrawerCollapsed(false);
                    }}
                    onToggleStyleCopy={toggleStyleCopy}
                    onGroupSelected={handleGroupSelected}
                    onUngroupSelected={handleUngroupSelected}
                    onReplaceImage={() => replaceInputRef.current?.click()}
                    onResetSlot={resetSelectedSlot}
                    onRemoveBg={() => void removeBgFromSelected()}
                    onOpenAiTool={(tool) => void openAiTool(tool)}
                    onOpenPixelEraser={() => void openPixelEraserForLayer(selectedLayer.id)}
                    onOpenCrop={() => startCropForLayer(selectedLayer.id)}
                    onOpenChartEditor={() => {
                      setInspectorTarget('chart');
                      setDrawerCollapsed(false);
                    }}
                    onOpenSheetEditor={() => {
                      setStageWorkspace({ kind: 'sheet', layerId: selectedLayer.id });
                    }}
                    is3DRotating={rotate3DLayerId === selectedLayer.id}
                    onToggle3DRotate={() =>
                      setRotate3DLayerId((cur) => (cur === selectedLayer.id ? null : selectedLayer.id))
                    }
                    isModel3DStudioOpen={activeInspector === 'model3d'}
                    onOpenModel3DStudio={() => {
                      setInspectorTarget((cur) => (cur === 'model3d' ? null : 'model3d'));
                      setDrawerCollapsed(false);
                    }}
                    onCloseModel3DStudio={() => {
                      setInspectorTarget((cur) => (cur === 'model3d' ? null : cur));
                    }}
                    isToolbarRailOpen={activeInspector === 'toolbar'}
                    onOpenToolbarRail={() => {
                      setInspectorTarget('toolbar');
                      setDrawerCollapsed(false);
                    }}
                    onCloseToolbarRail={() => {
                      setInspectorTarget((cur) => (cur === 'toolbar' ? null : cur));
                    }}
                    onOpenFormEditor={() => {
                      setInspectorTarget('form');
                      setDrawerCollapsed(false);
                    }}
                    onOpenMockupEditor={() => {
                      setInspectorTarget('mockup');
                      setDrawerCollapsed(false);
                    }}
                    onOpenCollageEditor={() => {
                      setInspectorTarget('collage');
                      setDrawerCollapsed(false);
                    }}
                    onOpenDataTableEditor={() => {
                      setStageWorkspace({ kind: 'table', layerId: selectedLayer.id });
                    }}
                    onConvertTableToSheet={() => {
                      if (selectedLayer.kind !== 'table' || !selectedLayer.table) return;
                      saveHistory();
                      const sheetSpec = studioTableToSheetSpec(
                        selectedLayer.table,
                        selectedLayer.name || 'Converted Sheet'
                      );
                      updateLayer(selectedLayer.id, {
                        kind: 'element',
                        elementType: 'shape',
                        elementKind: 'sheet',
                        table: undefined,
                        sheet: sheetSpec,
                      });
                      setInspectorTarget('sheet');
                      setDrawerCollapsed(true);
                      setStageWorkspace({ kind: 'sheet', layerId: selectedLayer.id });
                      pushToast('success', 'Converted to Univer Sheet', 'Opened full-page sheet workspace');
                    }}
                    onDuplicate={duplicateSelectedLayers}
                    onToggleLock={() => {
                      saveHistory();
                      updateLayer(selectedLayer.id, { locked: !selectedLayer.locked });
                    }}
                    onAddComment={() => {
                      if (activePage) {
                        addCommentAt(
                          activePage.id,
                          Math.min(96, Math.max(4, (selectedLayer.x + selectedLayer.w / 2) * 100)),
                          Math.min(96, Math.max(4, selectedLayer.y * 100)),
                          selectedLayer.id
                        );
                      }
                    }}
                    onReorderLayer={(dir) => handleReorderLayer(selectedLayer.id, dir)}
                    onDelete={deleteSelectedLayers}
                  />
                ) : activeInspector === 'font' ? (
              <FontDrawer
                fonts={allFonts}
                selectedLayer={selectedLayer}
                documentFonts={documentFonts}
                recentFonts={recentFonts}
                activeKit={userKit}
                onSelectFont={(fontId) => {
                  ensureFontsLoaded([fontId]);
                  recordRecentFont(fontId);
                  if (selectedLayer?.kind === 'text') {
                    saveHistory();
                    updateLayer(selectedLayer.id, { fontFamily: fontId });
                    pushToast('success', `Font changed to ${fontId}`);
                  } else {
                    addTextBox('Your text', 0.048, { fontFamily: fontId });
                  }
                }}
                onApplyDocumentStyle={(style) => {
                  if (selectedLayer?.kind === 'text') {
                    saveHistory();
                    updateLayer(selectedLayer.id, {
                      fontFamily: style.fontFamily,
                      fontSize: Math.max(14, Math.round(activePageSize.width * style.fontSizeRatio)),
                      fontWeight: style.fontWeight,
                      bold: style.bold,
                    });
                    pushToast('success', `Applied ${style.label} style`);
                  } else {
                    addTextBox(style.label, style.fontSizeRatio, {
                      fontFamily: style.fontFamily,
                      fontWeight: style.fontWeight,
                      bold: style.bold,
                    });
                  }
                }}
                onOpenBrandKit={() => {
                  setInspectorTarget(null);
                  setActiveTab('brand');
                  setDrawerCollapsed(false);
                }}
                onUploadFontClick={() => fontInputRef.current?.click()}
                onDeleteCustomFont={(fontId) => void handleDeleteCustomFont(fontId)}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'color' ? (
              <ColorDrawer
                target={colorDrawerTarget}
                currentColor={
                  colorDrawerTarget === 'page-bg'
                    ? pageBg
                    : colorDrawerTarget === 'bg'
                      ? selectedLayer?.bgPill || '#fde047'
                      : colorDrawerTarget === 'stroke'
                        ? selectedLayer?.strokeColor || '#0099ff'
                        : selectedLayer?.color || '#ffffff'
                }
                currentGradient={selectedLayer?.gradientFill}
                designColors={designColors}
                activeKit={userKit}
                onSelectColor={(hex) => {
                  saveHistory();
                  if (colorDrawerTarget === 'page-bg') {
                    updateCurrentPage((p) => ({ ...p, background: hex }));
                    pushToast('success', 'Page background updated', hex);
                  } else if (selectedLayer) {
                    if (colorDrawerTarget === 'bg') {
                      updateLayer(selectedLayer.id, { bgPill: hex });
                      pushToast('success', 'Background fill updated', hex);
                    } else if (colorDrawerTarget === 'stroke') {
                      updateLayer(selectedLayer.id, {
                        strokeColor: hex,
                        strokeWidth: selectedLayer.strokeWidth || 2,
                      });
                      pushToast('success', 'Border color updated', hex);
                    } else {
                      updateLayer(selectedLayer.id, {
                        color: hex,
                        gradientFill: undefined,
                        ...(selectedLayer.elementKind === 'vector-shape' && selectedLayer.shapeSpec
                          ? { shapeSpec: { ...selectedLayer.shapeSpec, colorMode: 'solid' } }
                          : {}),
                      });
                      pushToast('success', 'Color applied', hex);
                    }
                  }
                }}
                onSelectGradient={(gradient) => {
                  if (!selectedLayer) return;
                  saveHistory();
                  updateLayer(selectedLayer.id, { gradientFill: gradient });
                  pushToast('success', 'Gradient applied');
                }}
                onClearColor={() => {
                  if (!selectedLayer) return;
                  saveHistory();
                  if (colorDrawerTarget === 'bg') {
                    updateLayer(selectedLayer.id, { bgPill: 'none' });
                    pushToast('info', 'Background fill cleared');
                  } else if (colorDrawerTarget === 'stroke') {
                    updateLayer(selectedLayer.id, { strokeWidth: 0, strokeColor: undefined });
                    pushToast('info', 'Border removed');
                  }
                }}
                onOpenBrandKit={() => {
                  setInspectorTarget(null);
                  setActiveTab('brand');
                  setDrawerCollapsed(false);
                }}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'animate' ? (
              <AnimateDrawer
                selectedLayer={selectedLayer}
                onUpdateLayerAnimation={(changes) => {
                  if (!selectedLayer) return;
                  saveHistory();
                  updateLayer(selectedLayer.id, changes);
                  if ('animation' in changes) {
                    pushToast(
                      changes.animation ? 'success' : 'info',
                      changes.animation ? `Animation: ${changes.animation}` : 'Animation removed'
                    );
                  } else if ('appearOnClick' in changes) {
                    pushToast('info', changes.appearOnClick ? 'Appear on click enabled' : 'Appear on click disabled');
                  }
                }}
                onApplyToAllLayers={(animation) => {
                  saveHistory();
                  updateCurrentPage((p) => ({
                    ...p,
                    layers: p.layers.map((l) => ({ ...l, animation })),
                  }));
                  pushToast(
                    animation ? 'success' : 'info',
                    animation ? `Page animation: ${animation}` : 'Page animations cleared'
                  );
                }}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'effects' && selectedLayer ? (
              <EffectsDrawer
                layer={selectedLayer}
                onUpdate={(changes, commit = true) => {
                  if (commit) saveHistory();
                  updateLayer(selectedLayer.id, changes);
                  if (commit) pushToast('success', 'Effect applied');
                }}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'depth' ? (
              <DepthTextDrawer
                onAddDepthText={addDepthText}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'model3d' && selectedLayer?.kind === 'model3d' && selectedLayer.model3d ? (
              <Model3DInspector
                spec={selectedLayer.model3d}
                onBeginHistoryStep={saveHistory}
                onUpdateSpec={(patch, commit) => {
                  updateModel3DSpec(selectedLayer.id, patch, commit);
                }}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'toolbar' && selectedLayer ? (
              <div
                data-toolbar-rail-slot="true"
                className="flex h-full min-h-0 flex-col bg-[#141414] text-white"
              />
            ) : activeInspector === 'signature' ? (
              <SignaturePad
                fullBleed
                onBack={() => {
                  setInspectorTarget(null);
                  if (signatureBackTab) {
                    setActiveTab(signatureBackTab);
                    setDrawerCollapsed(false);
                  }
                }}
                onClose={() => setInspectorTarget(null)}
                onInsert={(res) => {
                  addSignature(res);
                  setInspectorTarget(null);
                }}
                onNotify={pushToast}
              />
            ) : (
                  <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#303036] bg-[#16161a]/95 px-3 py-1 text-[11px] text-[#0099ff] backdrop-blur-xl">
                    <span className="font-medium">
                      {mode === 'viewing'
                        ? 'Viewing mode — edits locked'
                        : 'Commenting mode — click anywhere on a page to pin feedback'}
                    </span>
                  </div>
                )}
              </div>
            ) : null}

            {mode === 'editing' && activeTab === 'tools' && (
              <DrawToolsToolbar
                activeTool={activeDrawTool}
                brushColor={brushColor}
                brushWidth={brushWidth}
                onSelectTool={setActiveDrawTool}
                onBrushColorChange={setBrushColor}
                onBrushWidthChange={setBrushWidth}
                onQuickAddShape={addToolShape}
                onQuickAddLine={addToolLine}
                onQuickAddSticky={addStickyNote}
                onQuickAddText={() => addTextBox('New text', 0.045)}
                onOpenSignature={() => {
                  setSignatureBackTab(activeTab);
                  setInspectorTarget('signature');
                  setDrawerCollapsed(false);
                }}
                onQuickAddTable={() => addRealTable(5, 4)}
                onClose={() => {
                  setActiveDrawTool('select');
                  setActiveTab(null);
                }}
              />
            )}

            <StageCanvas
              pages={pages}
              pageIndex={pageIndex}
              pageFlow={pageFlow}
              width={width}
              height={height}
              zoom={zoom}
              mode={mode}
              selectedIds={selectedIds}
              inlineEditId={inlineEditId}
              activeDrawTool={activeTab === 'tools' ? activeDrawTool : null}
              brushColor={brushColor}
              brushWidth={brushWidth}
              styleCopyActive={Boolean(copiedStyle)}
              hideSelectionPill={toolbarPopoverOpen}
              safeZone={currentFormat?.safeZone ?? null}
              showSafeZones={showSafeZones}
              docMode={docMode}
              comments={comments}
              showCommentPins={commentsOpen}
              activeCommentId={activeCommentId}
              tableSelection={tableSelection}
              selectedSheetCell={selectedSheetCell}
              selectedFormFieldIdx={selectedFormFieldIdx}
              cropDraft={cropDraft}
              eraserTargetLayerId={eraserLayerId}
              eraserSize={eraserSize}
              rotate3DLayerId={rotate3DLayerId}
              onZoomChange={(z) => setZoom(Math.max(0.25, Math.min(2.5, z)))}
              onDropImageFiles={(files) => {
                files.forEach((f) => addImageFile(f));
              }}
              onTextAutoGrow={handleTextAutoGrow}
              onToggleStyleCopy={toggleStyleCopy}
              onGroupSelected={handleGroupSelected}
              onUngroupSelected={handleUngroupSelected}
              onChangeCropDraft={setCropDraft}
              onStartCrop={startCropForLayer}
              onOpenChartEditor={() => {
                setInspectorTarget('chart');
                setDrawerCollapsed(false);
              }}
              onOpenSheetEditor={(layerId) => {
                setStageWorkspace({ kind: 'sheet', layerId });
              }}
              onOpenUniverWorkspace={(layerId) => {
                setStageWorkspace({ kind: 'sheet', layerId });
              }}
              onOpenFormEditor={() => {
                setInspectorTarget('form');
                setDrawerCollapsed(false);
              }}
              onOpenMockupEditor={() => {
                setInspectorTarget('mockup');
                setDrawerCollapsed(false);
              }}
              onDropImageIntoLayer={handleDropImageIntoLayer}
              onEraserPointer={(phase, lId, u, v) => void handleEraserPointer(phase, lId, u, v)}
              onSelectTableRange={setTableSelection}
              onSelectSheetCell={setSelectedSheetCell}
              onSelectFormFieldIdx={setSelectedFormFieldIdx}
              onSelectPage={(idx) => setPageIndex(idx)}
              onSelectLayers={(ids) => {
                setSelectedIds(ids);
                if (ids.length === 0) {
                  setInspectorTarget(null);
                } else if (ids.length === 1) {
                  const clicked = activePage?.layers.find((l) => l.id === ids[0]);
                  if (clicked && inspectorTarget) {
                    const matches =
                      (inspectorTarget === 'chart' && clicked.elementKind === 'chart') ||
                      (inspectorTarget === 'sheet' && clicked.elementKind === 'sheet') ||
                      (inspectorTarget === 'form' && clicked.elementKind === 'form') ||
                      (inspectorTarget === 'mockup' && clicked.elementKind === 'mockup') ||
                      (inspectorTarget === 'table' && clicked.kind === 'table') ||
                      (inspectorTarget === 'collage' && clicked.kind === 'collage') ||
                      (inspectorTarget === 'model3d' && clicked.kind === 'model3d');
                    if (!matches) setInspectorTarget(null);
                  }
                }
              }}
              onStartInlineEdit={(id) => setInlineEditId(id)}
              onCreateTextAt={(xNorm, yNorm) => {
                const createdId = addTextBox('Type here', 0.045, {
                  x: Math.min(0.65, Math.max(0.05, xNorm)),
                  y: Math.min(0.85, Math.max(0.05, yNorm)),
                  align: 'left',
                });
                if (createdId) setInlineEditId(createdId);
              }}
              onBeginHistoryStep={saveHistory}
              onUpdateLayer={updateLayer}
              onBatchUpdateLayers={batchUpdateLayers}
              onDeleteSelected={deleteSelectedLayers}
              onDuplicateSelected={duplicateSelectedLayers}
              onReorderLayer={handleReorderLayer}
              onPasteStyleToLayer={pasteStyleToLayer}
              onOpenPosition={() => {
                setActiveTab('position');
                setDrawerCollapsed(false);
              }}
              onCommitStroke={commitBrushStroke}
              onEraseStrokeAt={eraseBrushAt}
              onAddCommentAt={addCommentAt}
              onSelectComment={(cId) => {
                setActiveCommentId(cId);
                setCommentsOpen(true);
              }}
              onUpdatePageMeta={(pageId, changes) =>
                setPages((cur) => cur.map((p) => (p.id === pageId ? { ...p, ...changes } : p)))
              }
              onMovePage={movePage}
              onDuplicatePage={duplicatePage}
              onDeletePage={deletePage}
              onAddPage={addPage}
              onTriggerUpload={() => uploadInputRef.current?.click()}
            />
          </div>
          )}

          <CanvasFooter
            pages={pages}
            pageIndex={pageIndex}
            pageFlow={pageFlow}
            zoom={zoom}
            mode={mode}
            width={width}
            height={height}
            docMode={docMode}
            hasSafeZone={Boolean(currentFormat?.safeZone)}
            showSafeZones={showSafeZones}
            autoExpand={autoExpand}
            onToggleAutoExpand={() => setAutoExpand((v) => !v)}
            notice={notice}
            onSelectPage={(idx) => {
              setPageIndex(idx);
              setSelectedIds([]);
            }}
            onAddPage={addPage}
            onDeletePage={deletePage}
            onPageFlowChange={setPageFlow}
            onZoomChange={(z) => setZoom(Math.max(0.25, Math.min(2.5, z)))}
            onUpdatePageNotes={(pageId, notes) =>
              setPages((cur) => cur.map((p) => (p.id === pageId ? { ...p, notes } : p)))
            }
            onApplyPageSize={handleApplyPageSize}
            onToggleSafeZones={() => setShowSafeZones((v) => !v)}
            outlineOpen={outlineOpen}
            onToggleOutline={() => setOutlineOpen((v) => !v)}
            onOpenPresent={() => void openPresent()}
            onOpenGrid={() => setGridOpen(true)}
          />
        </section>

        {commentsOpen && (
          <CommentsPanel
            pages={pages}
            activePageId={activePage?.id || ''}
            comments={comments}
            activeCommentId={activeCommentId}
            onSelectComment={(cId, pIdx) => {
              setActiveCommentId(cId);
              setPageIndex(pIdx);
            }}
            onAddComment={(text) => {
              if (!activePage) return;
              const comment: StudioComment = {
                id: uid(),
                pageId: activePage.id,
                x: 50,
                y: 50,
                author: 'You',
                text,
                createdAt: Date.now(),
                resolved: false,
                replies: [],
              };
              setComments((prev) => [comment, ...prev]);
              setActiveCommentId(comment.id);
            }}
            onReplyComment={(commentId, text) =>
              setComments((prev) =>
                prev.map((c) =>
                  c.id === commentId
                    ? {
                        ...c,
                        replies: [
                          ...c.replies,
                          { id: uid(), author: 'You', text, createdAt: Date.now() },
                        ],
                      }
                    : c
                )
              )
            }
            onToggleResolve={(commentId) =>
              setComments((prev) =>
                prev.map((c) => (c.id === commentId ? { ...c, resolved: !c.resolved } : c))
              )
            }
            onDeleteComment={(commentId) =>
              setComments((prev) => prev.filter((c) => c.id !== commentId))
            }
            onClose={() => setCommentsOpen(false)}
          />
        )}
      </div>

      {/* RESIZE MODAL (Expanded with all social, presentation, resume & docs presets) */}
      {resizeOpen && (
        <div
          className="fixed inset-0 z-[105] grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setResizeOpen(false);
          }}
        >
          <form
            onSubmit={applyResize}
            className="studio-modal max-h-[92vh] w-full max-w-[560px] overflow-y-auto rounded-[20px] border border-[#262626] bg-[#141414] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.8)]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="resize-title"
          >
            <div className="mb-3.5 flex items-start justify-between">
              <div>
                <h2 id="resize-title" className="text-[16px] font-semibold text-white">
                  Resize canvas
                </h2>
                <p className="mt-1 text-[11px] text-[#888888]">
                  Choose any platform preset or enter custom pixel dimensions (max 24 MP).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResizeOpen(false)}
                aria-label="Close resize dialog"
                className="grid h-8 w-8 place-items-center rounded-full text-[#999999] hover:bg-[#1c1c1c] hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="studio-hover-scroll mb-2.5 flex gap-1 overflow-x-auto pb-1">
              {RESIZE_PLATFORM_FILTERS.map((plat) => (
                <button
                  key={plat.id}
                  type="button"
                  onClick={() => setResizePlatform(plat.id)}
                  className={`shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[10.5px] font-medium transition-colors active:scale-[0.97] ${
                    resizePlatform === plat.id
                      ? 'bg-white text-black'
                      : 'border border-[#262626] bg-[#090909] text-[#999999] hover:text-white'
                  }`}
                >
                  {plat.label}
                </button>
              ))}
            </div>

            <div className="studio-hover-scroll mb-4 grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
              {STUDIO_FORMAT_PRESETS.filter((p) =>
                resizePlatform === 'featured' ? p.featured : p.platform === resizePlatform
              ).map((p) => {
                const selected = Number(resizeWidth) === p.width && Number(resizeHeight) === p.height && resizeFormatId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setResizeWidth(String(p.width));
                      setResizeHeight(String(p.height));
                      setResizeFormatId(p.id);
                      setResizeDocMode(p.docMode || null);
                    }}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-[10px] border px-2.5 py-2 text-left text-[11px] transition-colors active:scale-[0.98] ${
                      selected
                        ? 'border-[#0099ff] bg-[#0099ff]/15 text-white'
                        : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:border-[#3a3a3a] hover:text-white'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-white">{p.title}</span>
                      <span className="block text-[9.5px] text-[#888888]">
                        {STUDIO_PLATFORM_LABELS[p.platform]} · {p.width}×{p.height}
                      </span>
                    </span>
                    <span className="shrink-0 rounded bg-[#090909] px-1.5 py-0.5 font-mono text-[9.5px] text-[#999999]">
                      {p.ratio}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Grouped taxonomy picker (Task 9): lazy-loaded on expand/search.
                Rows label taxonomy presets by group, never by mapped platform. */}
            <div className="mb-4 border-t border-[#262626] pt-3">
              <button
                type="button"
                aria-expanded={resizeTaxonomyOpen}
                onClick={() => {
                  const next = !resizeTaxonomyOpen;
                  setResizeTaxonomyOpen(next);
                  if (next) void ensureResizeTaxonomy();
                }}
                className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] border border-[#262626] bg-[#090909] px-3 text-left text-[11px] font-medium text-white transition-colors duration-150 hover:border-[#3a3a3a] hover:bg-[#1c1c1c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099ff] active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
              >
                <span>
                  All sizes by group
                  <span className="block text-[9.5px] font-normal text-[#888888]">
                    {resizeTaxonomyLoading
                      ? 'Loading sizes…'
                      : resizeTaxonomyGroups
                        ? `${resizeTaxonomyTotal} sizes — paper, passport, merch and more`
                        : 'Paper, passport, merch and hundreds more'}
                  </span>
                </span>
                <ChevronDown
                  size={15}
                  aria-hidden
                  className={`shrink-0 text-[#999999] transition-transform duration-150 motion-reduce:transition-none ${resizeTaxonomyOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {resizeTaxonomyError ? (
                <p role="alert" className="mt-2 text-[11px] text-[#ff8fa3]">{resizeTaxonomyError}</p>
              ) : null}
              {resizeTaxonomyOpen && (
                <>
                  <label className="mt-2 flex h-[44px] items-center gap-2 rounded-[10px] border border-[#262626] bg-[#090909] px-3 transition focus-within:border-[#0099ff] focus-within:ring-2 focus-within:ring-[#0099ff]/15">
                    <Search size={15} className="shrink-0 text-[#999999]" />
                    <input
                      value={resizePresetQuery}
                      onChange={(e) => {
                        setResizePresetQuery(e.target.value);
                        if (e.target.value.trim() && !resizeTaxonomyGroups) void ensureResizeTaxonomy();
                      }}
                      placeholder="Search all sizes…"
                      className="min-w-0 flex-1 bg-transparent text-[12px] text-white outline-none placeholder:text-[#666666]"
                      aria-label="Search all sizes"
                    />
                    {resizePresetQuery && (
                      <button type="button" onClick={() => setResizePresetQuery('')} aria-label="Clear size search" className="text-[#999999] hover:text-white">
                        <X size={14} />
                      </button>
                    )}
                  </label>
                  <div className="studio-hover-scroll mt-2 max-h-56 space-y-1.5 overflow-y-auto pr-1">
                    {resizeTaxonomyLoading && !resizeTaxonomyGroups ? (
                      <p className="px-1 py-2 text-[11px] text-[#888888]">Loading sizes…</p>
                    ) : null}
                    {resizeTaxonomyVisible.map((group) => {
                      const groupOpen = resizePresetSearching || openResizeGroupSlugs.has(group.slug);
                      const headerContent = (
                        <>
                          <span className="min-w-0 truncate font-medium text-white">{group.label}</span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <span className="text-[9.5px] text-[#888888]">{group.presets.length} sizes</span>
                            <ChevronDown
                              size={13}
                              aria-hidden
                              className={`text-[#999999] transition-transform duration-150 motion-reduce:transition-none ${groupOpen ? 'rotate-180' : ''}`}
                            />
                          </span>
                        </>
                      );
                      return (
                        <div key={group.slug} className="overflow-hidden rounded-[10px] border border-[#262626] bg-[#090909]">
                          {resizePresetSearching ? (
                            <div className="flex min-h-[44px] items-center justify-between gap-2 px-2.5" aria-expanded={groupOpen}>{headerContent}</div>
                          ) : activeInspector === 'font' ? (
              <FontDrawer
                fonts={allFonts}
                selectedLayer={selectedLayer}
                documentFonts={documentFonts}
                recentFonts={recentFonts}
                activeKit={userKit}
                onSelectFont={(fontId) => {
                  ensureFontsLoaded([fontId]);
                  recordRecentFont(fontId);
                  if (selectedLayer?.kind === 'text') {
                    saveHistory();
                    updateLayer(selectedLayer.id, { fontFamily: fontId });
                    pushToast('success', `Font changed to ${fontId}`);
                  } else {
                    addTextBox('Your text', 0.048, { fontFamily: fontId });
                  }
                }}
                onApplyDocumentStyle={(style) => {
                  if (selectedLayer?.kind === 'text') {
                    saveHistory();
                    updateLayer(selectedLayer.id, {
                      fontFamily: style.fontFamily,
                      fontSize: Math.max(14, Math.round(activePageSize.width * style.fontSizeRatio)),
                      fontWeight: style.fontWeight,
                      bold: style.bold,
                    });
                    pushToast('success', `Applied ${style.label} style`);
                  } else {
                    addTextBox(style.label, style.fontSizeRatio, {
                      fontFamily: style.fontFamily,
                      fontWeight: style.fontWeight,
                      bold: style.bold,
                    });
                  }
                }}
                onOpenBrandKit={() => {
                  setInspectorTarget(null);
                  setActiveTab('brand');
                  setDrawerCollapsed(false);
                }}
                onUploadFontClick={() => fontInputRef.current?.click()}
                onDeleteCustomFont={(fontId) => void handleDeleteCustomFont(fontId)}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'color' ? (
              <ColorDrawer
                target={colorDrawerTarget}
                currentColor={
                  colorDrawerTarget === 'page-bg'
                    ? pageBg
                    : colorDrawerTarget === 'bg'
                      ? selectedLayer?.bgPill || '#fde047'
                      : colorDrawerTarget === 'stroke'
                        ? selectedLayer?.strokeColor || '#0099ff'
                        : selectedLayer?.color || '#ffffff'
                }
                currentGradient={selectedLayer?.gradientFill}
                designColors={designColors}
                activeKit={userKit}
                onSelectColor={(hex) => {
                  saveHistory();
                  if (colorDrawerTarget === 'page-bg') {
                    updateCurrentPage((p) => ({ ...p, background: hex }));
                    pushToast('success', 'Page background updated', hex);
                  } else if (selectedLayer) {
                    if (colorDrawerTarget === 'bg') {
                      updateLayer(selectedLayer.id, { bgPill: hex });
                      pushToast('success', 'Background fill updated', hex);
                    } else if (colorDrawerTarget === 'stroke') {
                      updateLayer(selectedLayer.id, {
                        strokeColor: hex,
                        strokeWidth: selectedLayer.strokeWidth || 2,
                      });
                      pushToast('success', 'Border color updated', hex);
                    } else {
                      updateLayer(selectedLayer.id, {
                        color: hex,
                        gradientFill: undefined,
                        ...(selectedLayer.elementKind === 'vector-shape' && selectedLayer.shapeSpec
                          ? { shapeSpec: { ...selectedLayer.shapeSpec, colorMode: 'solid' } }
                          : {}),
                      });
                      pushToast('success', 'Color applied', hex);
                    }
                  }
                }}
                onSelectGradient={(gradient) => {
                  if (!selectedLayer) return;
                  saveHistory();
                  updateLayer(selectedLayer.id, { gradientFill: gradient });
                  pushToast('success', 'Gradient applied');
                }}
                onClearColor={() => {
                  if (!selectedLayer) return;
                  saveHistory();
                  if (colorDrawerTarget === 'bg') {
                    updateLayer(selectedLayer.id, { bgPill: 'none' });
                    pushToast('info', 'Background fill cleared');
                  } else if (colorDrawerTarget === 'stroke') {
                    updateLayer(selectedLayer.id, { strokeWidth: 0, strokeColor: undefined });
                    pushToast('info', 'Border removed');
                  }
                }}
                onOpenBrandKit={() => {
                  setInspectorTarget(null);
                  setActiveTab('brand');
                  setDrawerCollapsed(false);
                }}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'animate' ? (
              <AnimateDrawer
                selectedLayer={selectedLayer}
                onUpdateLayerAnimation={(changes) => {
                  if (!selectedLayer) return;
                  saveHistory();
                  updateLayer(selectedLayer.id, changes);
                  if ('animation' in changes) {
                    pushToast(
                      changes.animation ? 'success' : 'info',
                      changes.animation ? `Animation: ${changes.animation}` : 'Animation removed'
                    );
                  } else if ('appearOnClick' in changes) {
                    pushToast('info', changes.appearOnClick ? 'Appear on click enabled' : 'Appear on click disabled');
                  }
                }}
                onApplyToAllLayers={(animation) => {
                  saveHistory();
                  updateCurrentPage((p) => ({
                    ...p,
                    layers: p.layers.map((l) => ({ ...l, animation })),
                  }));
                  pushToast(
                    animation ? 'success' : 'info',
                    animation ? `Page animation: ${animation}` : 'Page animations cleared'
                  );
                }}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'effects' && selectedLayer ? (
              <EffectsDrawer
                layer={selectedLayer}
                onUpdate={(changes, commit = true) => {
                  if (commit) saveHistory();
                  updateLayer(selectedLayer.id, changes);
                  if (commit) pushToast('success', 'Effect applied');
                }}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'depth' ? (
              <DepthTextDrawer
                onAddDepthText={addDepthText}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'model3d' && selectedLayer?.kind === 'model3d' && selectedLayer.model3d ? (
              <Model3DInspector
                spec={selectedLayer.model3d}
                onBeginHistoryStep={saveHistory}
                onUpdateSpec={(patch, commit) => {
                  updateModel3DSpec(selectedLayer.id, patch, commit);
                }}
                onClose={() => setInspectorTarget(null)}
              />
            ) : activeInspector === 'toolbar' && selectedLayer ? (
              <div
                data-toolbar-rail-slot="true"
                className="flex h-full min-h-0 flex-col bg-[#141414] text-white"
              />
            ) : activeInspector === 'signature' ? (
              <SignaturePad
                fullBleed
                onBack={() => {
                  setInspectorTarget(null);
                  if (signatureBackTab) {
                    setActiveTab(signatureBackTab);
                    setDrawerCollapsed(false);
                  }
                }}
                onClose={() => setInspectorTarget(null)}
                onInsert={(res) => {
                  addSignature(res);
                  setInspectorTarget(null);
                }}
                onNotify={pushToast}
              />
            ) : (
                            <button
                              type="button"
                              aria-expanded={groupOpen}
                              onClick={() => toggleResizeGroup(group.slug)}
                              className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 px-2.5 text-left text-[11px] transition-colors duration-150 hover:bg-[#1c1c1c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0099ff] active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
                            >
                              {headerContent}
                            </button>
                          )}
                          {groupOpen && (
                            <div className="space-y-1.5 px-1.5 pb-1.5">
                              {group.presets.map((p) => {
                                const selected = Number(resizeWidth) === p.width && Number(resizeHeight) === p.height && resizeFormatId === p.id;
                                return (
                                  <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => {
                                      setResizeWidth(String(p.width));
                                      setResizeHeight(String(p.height));
                                      setResizeFormatId(p.id);
                                      setResizeDocMode(p.docMode || null);
                                    }}
                                    className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] border px-2.5 py-2 text-left text-[11px] transition-colors duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 ${
                                      selected
                                        ? 'border-[#0099ff] bg-[#0099ff]/15 text-white'
                                        : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:border-[#3a3a3a] hover:text-white'
                                    }`}
                                  >
                                    <span className="min-w-0">
                                      <span className="block truncate font-medium text-white">{p.title}</span>
                                      <span className="block text-[9.5px] text-[#888888]">
                                        {group.label} · {p.width}×{p.height}
                                      </span>
                                    </span>
                                    <span className="shrink-0 rounded bg-[#090909] px-1.5 py-0.5 font-mono text-[9.5px] text-[#999999]">
                                      {p.ratio}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {resizeTaxonomyGroups && resizeTaxonomyVisible.length === 0 ? (
                      <p className="px-1 py-2 text-[11px] text-[#888888]">No matching sizes. Try another search.</p>
                    ) : null}
                  </div>
                </>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="text-[11px] font-medium text-[#999999]">
                Width (px)
                <input
                  type="number"
                  min={64}
                  max={MAX_SIDE}
                  value={resizeWidth}
                  onChange={(e) => {
                    setResizeWidth(e.target.value);
                    setResizeFormatId(null);
                  }}
                  className="mt-1.5 h-10 w-full rounded-[10px] border border-[#262626] bg-[#090909] px-3 text-sm text-white outline-none focus:border-[#0099ff]"
                />
              </label>
              <label className="text-[11px] font-medium text-[#999999]">
                Height (px)
                <input
                  type="number"
                  min={64}
                  max={MAX_SIDE}
                  value={resizeHeight}
                  onChange={(e) => {
                    setResizeHeight(e.target.value);
                    setResizeFormatId(null);
                  }}
                  className="mt-1.5 h-10 w-full rounded-[10px] border border-[#262626] bg-[#090909] px-3 text-sm text-white outline-none focus:border-[#0099ff]"
                />
              </label>
            </div>

            <label className="mt-3 flex cursor-pointer items-center gap-2 text-[11.5px] text-[#cccccc]">
              <input
                type="checkbox"
                checked={scaleLayersOnResize}
                onChange={(e) => setScaleLayersOnResize(e.target.checked)}
                className="h-4 w-4 accent-[#0099ff]"
              />
              <span>Scale typography proportionally to new width</span>
            </label>

            <button
              type="button"
              onClick={() => {
                setResizeOpen(false);
                setMagicResizeOpen(true);
              }}
              className="mt-3 flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] border border-[#262626] bg-[#090909] px-3 text-left text-[11px] font-medium text-white transition-colors duration-150 hover:border-[#3a3a3a] hover:bg-[#1c1c1c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099ff] active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
            >
              <span>
                Magic Resize…
                <span className="block text-[9.5px] font-normal text-[#888888]">
                  12 channel presets · resize in place or save a copy
                </span>
              </span>
            </button>

            <div className="mt-5 flex items-center gap-2">
              <button
                type="submit"
                className="h-10 flex-1 cursor-pointer rounded-full bg-white text-[12.5px] font-semibold text-black transition hover:bg-white/90 active:scale-[0.98]"
              >
                Apply size
              </button>
            </div>
          </form>
        </div>
      )}

      {/* KEYBOARD SHORTCUTS MODAL */}
      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-[105] grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShortcutsOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Keyboard shortcuts"
            className="studio-modal w-full max-w-[440px] rounded-[20px] border border-[#262626] bg-[#141414] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Keyboard size={16} className="text-[#0099ff]" />
                <h2 className="text-[15px] font-semibold text-white">Keyboard Shortcuts</h2>
              </div>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-full text-[#999999] hover:bg-[#1c1c1c] hover:text-white"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-2 text-[12px]">
              {[
                ['Save locally', 'Ctrl / Cmd + S'],
                ['Undo / Redo', 'Ctrl / Cmd + Z / + Shift + Z'],
                ['Copy / Paste layers', 'Ctrl / Cmd + C / V'],
                ['Duplicate selection', 'Ctrl / Cmd + D'],
                ['Group / Ungroup', 'Ctrl / Cmd + G / + Shift + G'],
                ['Select all layers', 'Ctrl / Cmd + A'],
                ['Lock / Unlock selection', 'Ctrl / Cmd + L'],
                ['Delete selection', 'Delete / Backspace'],
                ['Nudge 1px / 10px', 'Arrow keys / Shift + Arrow'],
                ['Multi-select', 'Shift + Click or Drag Marquee'],
                ['Zoom in / out', 'Ctrl / Cmd + Scroll'],
                ['Pan canvas', 'Hold Space + Drag'],
                ['Exit text edit / Deselect', 'Esc'],
                ['Toggle this guide', '?'],
              ].map(([action, shortcut]) => (
                <div key={action} className="flex items-center justify-between rounded-[9px] bg-[#090909] px-3 py-2">
                  <span className="text-[#cccccc]">{action}</span>
                  <kbd className="rounded border border-[#262626] bg-[#141414] px-2 py-0.5 font-mono text-[10.5px] text-white">
                    {shortcut}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* GRID VIEW MODAL */}
      {gridOpen && (
        <div
          className="fixed inset-0 z-[105] flex flex-col bg-[#090909]/95 p-6 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Pages grid view"
        >
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-[18px] font-semibold text-white">All Pages ({pages.length})</h2>
              <p className="text-[12px] text-[#888888]">
                Click a page to open it, duplicate, or delete unwanted pages.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setGridOpen(false)}
              className="grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-[#262626] bg-[#141414] text-white hover:bg-[#1c1c1c]"
            >
              <X size={18} />
            </button>
          </div>
          <div className="grid flex-1 grid-cols-2 gap-4 overflow-y-auto sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {pages.map((p, idx) => (
              <div
                key={p.id}
                className={`group flex flex-col rounded-[16px] border bg-[#141414] p-3 ${
                  idx === pageIndex ? 'border-[#0099ff]' : 'border-[#262626]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setPageIndex(idx);
                    setGridOpen(false);
                  }}
                  className="relative flex aspect-square w-full cursor-pointer items-center justify-center overflow-hidden rounded-[10px] border border-white/10 bg-[#090909] p-2"
                >
                  <PageMiniPreview page={p} width={width} height={height} className="max-h-full max-w-full" />
                  <span className="absolute bottom-2 left-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white">
                    {p.layers.length} {p.layers.length === 1 ? 'layer' : 'layers'}
                  </span>
                  {p.locked && <Lock size={14} className="absolute right-2 top-2 text-[#0099ff]" />}
                </button>
                <div className="mt-2.5 flex items-center justify-between text-[11.5px]">
                  <span className="truncate font-medium text-white">
                    Page {idx + 1} {p.title ? `· ${p.title}` : ''}
                  </span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => duplicatePage(idx)}
                      title="Duplicate page"
                      className="grid h-6 w-6 cursor-pointer place-items-center rounded text-[#888888] hover:bg-[#1c1c1c] hover:text-white"
                    >
                      <Copy size={12} />
                    </button>
                    {pages.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deletePage(idx)}
                        title="Delete page"
                        className="grid h-6 w-6 cursor-pointer place-items-center rounded text-[#888888] hover:bg-[#ff5577]/20 hover:text-[#ff5577]"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={addPage}
              className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-[16px] border border-dashed border-[#262626] bg-[#141414] text-[#999999] hover:border-[#0099ff] hover:text-white"
            >
              <Plus size={24} />
              <span className="text-[12px] font-medium">Add page</span>
            </button>
          </div>
        </div>
      )}

      {/* INLINE AI TOOLS MODAL */}
      {inlineAiTool && inlineAiSourceFile && (
        <div className="fixed inset-0 z-[110] overflow-y-auto bg-[#090909] text-white">
          <button
            type="button"
            onClick={() => {
              setInlineAiTool(null);
              setInlineAiSourceFile(null);
            }}
            aria-label="Return to design canvas"
            className="fixed right-3 top-3 z-[120] grid h-10 w-10 cursor-pointer place-items-center rounded-[12px] bg-[#1b1b1e] text-[#9a9aa0] shadow-lg transition-colors hover:bg-[#202024] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
          >
            <X size={17} />
          </button>
          <div className="mx-auto min-h-full w-full max-w-[1600px] px-2 pb-8 pt-14 sm:px-4">
            {inlineAiTool === 'upscaler' && (
              <InlineUpscalerWorkspace
                initialFile={inlineAiSourceFile}
                onApplyToCanvas={(blob) => applyImageBlobToLayer(blob)}
              />
            )}
            {inlineAiTool === 'face-enhancer' && (
              <FaceEnhancerWorkspace
                inlineMode
                initialFile={inlineAiSourceFile}
                onApplyToCanvas={(blob) => applyImageBlobToLayer(blob)}
              />
            )}
            {inlineAiTool === 'object-remover' && (
              <ObjectRemoverWorkspace
                inlineMode
                initialFile={inlineAiSourceFile}
                onApplyToCanvas={(blob) => applyImageBlobToLayer(blob)}
              />
            )}
            {inlineAiTool === 'photo-colorizer' && (
              <PhotoColorizerWorkspace
                inlineMode
                initialFile={inlineAiSourceFile}
                onApplyToCanvas={(blob) => applyImageBlobToLayer(blob)}
              />
            )}
          </div>
        </div>
      )}

      {/* TEMPLATE APPLY CONFIRMATION MODAL */}
      {pendingTemplateId && (() => {
        const pendingTpl = STUDIO_TEMPLATES.find((t) => t.id === pendingTemplateId);
        const canAddAsNewPage = (docMode === 'auto') === Boolean(pendingTpl?.docContent);
        return (
          <div
            className="fixed inset-0 z-[108] grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setPendingTemplateId(null);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="template-apply-title"
              className="studio-modal relative w-full max-w-[390px] rounded-[20px] border border-[#262626] bg-[#141414] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
            >
              <button
                type="button"
                onClick={() => setPendingTemplateId(null)}
                aria-label="Cancel adding template"
                className="absolute -right-2.5 -top-2.5 grid h-8 w-8 cursor-pointer place-items-center rounded-full border border-[#262626] bg-[#1c1c1c] text-[#999999] shadow-lg transition-colors hover:border-[#3a3a3a] hover:bg-[#262626] hover:text-white"
              >
                <X size={15} />
              </button>
              <h2
                id="template-apply-title"
                className="text-[18px] font-semibold tracking-tight text-white"
              >
                {canAddAsNewPage ? 'Add template as new page?' : 'Replace current design?'}
              </h2>
              {pendingTpl?.title && (
                <p className="mt-1.5 text-[12.5px] text-[#999999]">
                  Applying <span className="font-medium text-white">{pendingTpl.title}</span>
                </p>
              )}
              <div className="mt-5 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const id = pendingTemplateId;
                    setPendingTemplateId(null);
                    applyTemplateWithStrategy(id, 'replace');
                  }}
                  className="h-10 flex-1 cursor-pointer rounded-full border border-[#262626] bg-[#1c1c1c] px-4 text-[13px] font-medium text-white transition-colors hover:border-[#3a3a3a] hover:bg-[#262626] active:scale-[0.98]"
                >
                  Replace current page
                </button>
                {canAddAsNewPage && (
                  <button
                    type="button"
                    onClick={() => {
                      const id = pendingTemplateId;
                      setPendingTemplateId(null);
                      applyTemplateWithStrategy(id, 'new-page');
                    }}
                    className="h-10 flex-1 cursor-pointer rounded-full bg-white px-4 text-[13px] font-semibold text-black transition-colors hover:bg-white/90 active:scale-[0.98]"
                  >
                    Add as new page
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {pendingFillTemplate && (() => {
        const fillTpl = STUDIO_TEMPLATES.find((t) => t.id === pendingFillTemplate.tplId);
        if (!fillTpl) return null;
        return (
          <TemplateFillDialog
            template={fillTpl}
            fields={pendingFillTemplate.fields}
            onCancel={() => {
              const pending = pendingFillTemplate;
              setPendingFillTemplate(null);
              if (pending.fromDeepLink) {
                // Discard the deep-linked starter pages entirely: back to
                // blank, exactly as if the template was never deep-linked.
                // (Initial pages were already deferred blank; this makes
                // cancel safe even if the canvas was touched meanwhile.)
                setPages([buildStarterPage(null, width)]);
                setPageIndex(0);
                setSelectedIds([]);
              }
            }}
            onApply={(values) => {
              const pending = pendingFillTemplate;
              setPendingFillTemplate(null);
              applyTemplateWithStrategy(pending.tplId, pending.strategy, values);
            }}
          />
        );
      })()}

      {pendingBulkFillTemplate && (() => {
        const bulkTpl = STUDIO_TEMPLATES.find((t) => t.id === pendingBulkFillTemplate.tplId);
        if (!bulkTpl) return null;
        return (
          <BulkFillDialog
            template={bulkTpl}
            fields={pendingBulkFillTemplate.fields}
            onClose={() => setPendingBulkFillTemplate(null)}
            onRunBulkFill={(rows, controls) => runCsvBulkFill(bulkTpl, rows, controls)}
          />
        );
      })()}

      {saveAsTemplateOpen && (
        <SaveAsTemplateDialog
          initialName={fileName}
          onCancel={() => setSaveAsTemplateOpen(false)}
          onSave={(name) => {
            setSaveAsTemplateOpen(false);
            void handleSaveAsUserTemplate(name);
          }}
        />
      )}

      {magicResizeOpen && (
        <MagicResizeDialog
          currentWidth={width}
          currentHeight={height}
          onClose={() => setMagicResizeOpen(false)}
          onResizeInPlace={applyMagicResizeInPlace}
          onSaveCopy={saveMagicResizeCopy}
        />
      )}

      {/* SHARE & PRESENT */}
      <ShareDialog
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title={fileName || 'Pixelify Studio'}
        fileName={`${fileName || 'pixelify-design'}.png`}
        getBlob={() =>
          activePage
            ? renderStudioPageToBlob(activePage, pageIndex, pages.length, activePageSize.width, activePageSize.height, 'png')
            : Promise.resolve(null)
        }
      />

      <PresentMode
        open={presentOpen}
        onClose={() => setPresentOpen(false)}
        slides={presentSlides}
        title={fileName || 'Pixelify Studio'}
        notesKey={`studio:${currentProjectId || fileName}`}
      />

      {(() => {
        const chartTarget = chartEditorLayerId
          ? activePage?.layers.find((l) => l.id === chartEditorLayerId)
          : null;
        if (!chartTarget?.chart) return null;
        return (
          <ChartEditorModal
            spec={chartTarget.chart}
            onSave={(nextChart) => {
              saveHistory();
              updateLayer(chartTarget.id, { chart: nextChart });
            }}
            onClose={() => setChartEditorLayerId(null)}
          />
        );
      })()}

      {(() => {
        const sheetTarget = sheetEditorLayerId
          ? activePage?.layers.find((l) => l.id === sheetEditorLayerId)
          : null;
        if (!sheetTarget?.sheet) return null;
        return (
          <SheetEditorModal
            spec={sheetTarget.sheet}
            fonts={allFonts}
            onUploadFontClick={() => fontInputRef.current?.click()}
            onSave={(nextSheet) => {
              saveHistory();
              updateLayer(sheetTarget.id, { sheet: nextSheet });
            }}
            onClose={() => setSheetEditorLayerId(null)}
          />
        );
      })()}

      {(() => {
        const formTarget = formEditorLayerId
          ? activePage?.layers.find((l) => l.id === formEditorLayerId)
          : null;
        if (!formTarget?.form) return null;
        return (
          <FormEditorModal
            spec={formTarget.form}
            onSave={(nextForm) => {
              saveHistory();
              updateLayer(formTarget.id, { form: nextForm });
            }}
            onClose={() => setFormEditorLayerId(null)}
          />
        );
      })()}

      {(() => {
        const mockupTarget = mockupEditorLayerId
          ? activePage?.layers.find((l) => l.id === mockupEditorLayerId)
          : null;
        if (!mockupTarget?.mockup) return null;
        return (
          <MockupEditorModal
            spec={mockupTarget.mockup}
            uploads={uploads}
            onSave={(nextMockup) => {
              saveHistory();
              updateLayer(mockupTarget.id, { mockup: nextMockup });
            }}
            onClose={() => setMockupEditorLayerId(null)}
          />
        );
      })()}

      {(() => {
        const tableTarget = dataTableLayerId
          ? activePage?.layers.find((l) => l.id === dataTableLayerId)
          : null;
        if (!tableTarget?.table) return null;
        return (
          <DataTableModal
            table={tableTarget.table}
            onSave={(nextTable) => {
              saveHistory();
              updateLayer(tableTarget.id, { table: nextTable });
            }}
            onClose={() => setDataTableLayerId(null)}
          />
        );
      })()}

      {/* Hidden File Inputs */}
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/avif"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) addImageFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/avif"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && selectedImageLayer) addImageFile(f, selectedImageLayer.id);
          e.target.value = '';
        }}
      />
      <input
        ref={fontInputRef}
        type="file"
        accept=".ttf,.otf,.woff,.woff2"
        className="hidden"
        onChange={(e) => void handleFontUpload(e)}
      />
      <input
        ref={projectImportRef}
        type="file"
        accept=".json,.pixelify.json,application/json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportProjectJson(f);
          e.target.value = '';
        }}
      />
    </main>
  );
}
