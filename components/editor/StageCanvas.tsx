'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { resolveMigratedAssetUrl } from '@/lib/studioAssetsCdn';
import dynamic from 'next/dynamic';
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Copy,
  Eye,
  EyeOff,
  FilePlus2,
  Group,
  Image as ImageIcon,
  Layers,
  Lock,
  LockOpen,
  MessageSquarePlus,
  MoreHorizontal,
  Move,
  PaintRoller,
  Plus,
  RotateCw,
  Trash2,
  Ungroup,
} from 'lucide-react';
import {
  ELEMENT_PRESETS,
  FONT_FAMILIES,
  resolveTextBgPillColor,
  shadeColor,
} from '@/components/bgremove/DesignAssets';
import { elementArtwork, elementMarkup } from '@/components/bgremove/elementArtwork';
import { buildStudioIconMarkup } from '@/lib/studioIcons';
import { buildStudioShapeMarkup } from '@/lib/studioShapes';
import { buildBadgeSvgString } from '@/lib/studioBadges';
import {
  buildDepthCssShadows,
  computeDepthSteps,
  needsStackedDomDepth,
} from '@/lib/depthText';
import PhotoMockupView from './PhotoMockupView';
import AnimatedIconRenderer from './AnimatedIconRenderer';

const Model3DLayer = dynamic(() => import('./Model3DLayer'), { ssr: false });
import { ANIMATION_CLASS, BRUSHES, strokePath, type StrokePoint } from '@/components/bgremove/elementSpecs';
import {
  computeRotatedBoxResize,
  getIntersectingLayerIds,
  rotateLayerAroundGroupCenter,
  type BoxHandleDir,
  type BoxRect,
} from '@/lib/studioGeometry';
import type { StudioSafeZoneKind } from '@/lib/studioFormats';
import { resolvePageSize } from '@/lib/studioPageSize';
import { getImageMaskCssClipPath } from '@/lib/studioMasks';
import {
  buildImageFilterCss,
  getContrastInk,
  getGroupBounds,
  getTextCurveRadius,
  getVignetteIntensity,
  getSlotImageSrc,
  isSlotLayer,
  resolveDynamicText,
  scaleTableLayerGeometry,
  type EditorMode,
  type PageFlowMode,
  type StudioComment,
  type StudioLayer,
  type StudioModel3DSpec,
  type StudioPage,
} from '@/lib/studioTypes';
import type { ActiveDrawTool } from './DrawToolsToolbar';
import type { CropDraft } from './CropPanel';
import TableElement, {
  TableSelectionControls,
  type TableSelectionRange,
} from './TableElement';
import CollageElement from './CollageElement';
import SheetElement from './SheetElement';
import FormElement from './FormElement';
import { ERASER_CURSOR, PENCIL_CURSOR } from './ToolIcons';
import { renderChartToSvgString } from '@/lib/studioCharts';
import { renderMockupToSvg } from '@/lib/studioMockups';

interface StageCanvasProps {
  pages: StudioPage[];
  pageIndex: number;
  pageFlow: PageFlowMode;
  width: number;
  height: number;
  zoom: number;
  mode: EditorMode;
  selectedIds: string[];
  inlineEditId: string | null;
  activeDrawTool: ActiveDrawTool | null;
  brushColor: string;
  brushWidth: number;
  styleCopyActive: boolean;
  hideSelectionPill?: boolean;
  safeZone?: StudioSafeZoneKind | null;
  showSafeZones?: boolean;
  docMode?: 'auto' | null;
  comments: StudioComment[];
  showCommentPins: boolean;
  activeCommentId: string | null;
  tableSelection: TableSelectionRange | null;
  selectedSheetCell?: { row: number; col: number } | null;
  selectedFormFieldIdx?: number | null;
  cropDraft: CropDraft | null;
  eraserTargetLayerId: string | null;
  eraserSize: number;
  rotate3DLayerId?: string | null;
  onZoomChange?: (zoom: number) => void;
  onDropImageFiles?: (files: File[]) => void;
  onCreateTextAt?: (xNorm: number, yNorm: number) => void;
  onTextAutoGrow?: (layerId: string, neededHeightNorm: number) => void;
  onToggleStyleCopy?: () => void;
  onGroupSelected?: () => void;
  onUngroupSelected?: () => void;
  onChangeCropDraft: (next: CropDraft) => void;
  onStartCrop: (layerId: string) => void;
  onOpenChartEditor?: (layerId: string) => void;
  onOpenSheetEditor?: (layerId: string) => void;
  onOpenUniverWorkspace?: (layerId: string) => void;
  onOpenFormEditor?: (layerId: string) => void;
  onOpenMockupEditor?: (layerId: string) => void;
  onDropImageIntoLayer?: (layerId: string, fileOrUrl: File | string) => void;
  onEraserPointer: (phase: 'down' | 'move' | 'up', layerId: string, u: number, v: number) => void;
  onSelectTableRange: (range: TableSelectionRange | null) => void;
  onSelectSheetCell?: (cell: { row: number; col: number } | null) => void;
  onSelectFormFieldIdx?: (index: number | null) => void;
  onSelectPage: (index: number) => void;
  onSelectLayers: (ids: string[]) => void;
  onStartInlineEdit: (id: string | null) => void;
  onBeginHistoryStep: () => void;
  onUpdateLayer: (id: string, changes: Partial<StudioLayer>) => void;
  onBatchUpdateLayers: (updates: { id: string; changes: Partial<StudioLayer> }[]) => void;
  onDeleteSelected: () => void;
  onDuplicateSelected: () => void;
  onReorderLayer: (id: string, direction: 'forward' | 'backward' | 'front' | 'back') => void;
  onPasteStyleToLayer: (id: string) => void;
  onOpenPosition: () => void;
  onCommitStroke: (points: StrokePoint[]) => void;
  onEraseStrokeAt: (point: StrokePoint) => void;
  onAddCommentAt: (pageId: string, xPct: number, yPct: number, layerId?: string) => void;
  onSelectComment: (commentId: string) => void;
  onUpdatePageMeta: (pageId: string, changes: Partial<StudioPage>) => void;
  onMovePage: (index: number, direction: -1 | 1) => void;
  onDuplicatePage: (index: number) => void;
  onDeletePage: (index: number) => void;
  onAddPage: () => void;
  onTriggerUpload: () => void;
}

type HandleDir = BoxHandleDir;

interface InteractionState {
  type: 'drag' | 'resize' | 'rotate';
  handle?: HandleDir;
  startX: number;
  startY: number;
  boxOrigX: number;
  boxOrigY: number;
  boxOrigW: number;
  boxOrigH: number;
  origRotation: number;
  aspectLocked: boolean;
  centerXpx: number;
  centerYpx: number;
  canvasW: number;
  canvasH: number;
  snapshots: {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    rotation: number;
    fontSize?: number;
  }[];
  otherBounds?: { x: number; y: number; w: number; h: number }[];
}

interface CropDragState {
  mode: 'move' | HandleDir;
  startX: number;
  startY: number;
  layerWpx: number;
  layerHpx: number;
  orig: CropDraft;
}

interface MarqueeState {
  pageIdx: number;
  canvasRect: DOMRect;
  startClientX: number;
  startClientY: number;
  startNormX: number;
  startNormY: number;
  active: boolean;
}

interface PanState {
  startX: number;
  startY: number;
  scrollLeft: number;
  scrollTop: number;
}

interface ContextMenuState {
  x: number;
  y: number;
  layerId?: string;
}

function SafeZoneOverlay({ kind }: { kind: StudioSafeZoneKind }) {
  if (kind === 'youtube-banner') {
    // 1546x423 centered within 2560x1440 (60.39% x 29.375%)
    return (
      <div className="pointer-events-none absolute inset-0 z-[880]">
        <div
          className="absolute border border-dashed border-[#0099ff]/80 bg-[#0099ff]/[0.04]"
          style={{ left: '19.8%', top: '35.3%', width: '60.4%', height: '29.4%' }}
        >
          <span className="absolute left-1.5 top-1 rounded bg-[#090909]/85 px-1.5 py-0.5 text-[9px] font-semibold text-[#66c2ff]">
            Desktop &amp; Mobile Safe Zone (1546 × 423)
          </span>
        </div>
      </div>
    );
  }
  if (kind === 'circle-avatar') {
    return (
      <div className="pointer-events-none absolute inset-0 z-[880] flex items-center justify-center">
        <div className="h-full w-full rounded-full border-2 border-dashed border-[#0099ff]/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.28)]" />
        <span className="absolute bottom-2 rounded bg-[#090909]/85 px-1.5 py-0.5 text-[9px] font-semibold text-[#66c2ff]">
          Circular Profile Crop
        </span>
      </div>
    );
  }
  if (kind === 'story-ui') {
    return (
      <div className="pointer-events-none absolute inset-0 z-[880]">
        <div className="absolute inset-x-0 top-0 h-[13%] border-b border-dashed border-[#f59e0b]/70 bg-[#f59e0b]/[0.06]">
          <span className="absolute bottom-1 left-2 text-[9px] font-medium text-[#fbbf24]">
            Top UI / Header margin
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-[18%] border-t border-dashed border-[#f59e0b]/70 bg-[#f59e0b]/[0.06]">
          <span className="absolute left-2 top-1 text-[9px] font-medium text-[#fbbf24]">
            Bottom CTA / Reply margin
          </span>
        </div>
      </div>
    );
  }
  if (kind === 'cover-avatar-left' || kind === 'facebook-cover') {
    return (
      <div className="pointer-events-none absolute inset-0 z-[880]">
        <div
          className="absolute rounded-full border-2 border-dashed border-[#f59e0b]/80 bg-[#f59e0b]/10"
          style={{ left: '3%', bottom: '4%', width: '16%', aspectRatio: '1 / 1' }}
        />
        <span className="absolute bottom-2 left-[20%] rounded bg-[#090909]/85 px-1.5 py-0.5 text-[9px] font-medium text-[#fbbf24]">
          Profile Avatar Overlap Area
        </span>
      </div>
    );
  }
  return null;
}

export default function StageCanvas({
  pages,
  pageIndex,
  pageFlow,
  width,
  height,
  zoom,
  mode,
  selectedIds,
  inlineEditId,
  activeDrawTool,
  brushColor,
  brushWidth,
  styleCopyActive,
  hideSelectionPill = false,
  safeZone = null,
  showSafeZones = false,
  docMode = null,
  comments,
  showCommentPins,
  activeCommentId,
  tableSelection,
  selectedSheetCell = null,
  selectedFormFieldIdx = null,
  cropDraft,
  eraserTargetLayerId,
  eraserSize,
  rotate3DLayerId,
  onZoomChange,
  onDropImageFiles,
  onCreateTextAt,
  onTextAutoGrow,
  onToggleStyleCopy,
  onGroupSelected,
  onUngroupSelected,
  onChangeCropDraft,
  onStartCrop,
  onOpenChartEditor,
  onOpenSheetEditor,
  onOpenUniverWorkspace,
  onOpenFormEditor,
  onOpenMockupEditor,
  onDropImageIntoLayer,
  onEraserPointer,
  onSelectTableRange,
  onSelectSheetCell,
  onSelectFormFieldIdx,
  onSelectPage,
  onSelectLayers,
  onStartInlineEdit,
  onBeginHistoryStep,
  onUpdateLayer,
  onBatchUpdateLayers,
  onDeleteSelected,
  onDuplicateSelected,
  onReorderLayer,
  onPasteStyleToLayer,
  onOpenPosition,
  onCommitStroke,
  onEraseStrokeAt,
  onAddCommentAt,
  onSelectComment,
  onUpdatePageMeta,
  onMovePage,
  onDuplicatePage,
  onDeletePage,
  onAddPage,
  onTriggerUpload,
}: StageCanvasProps) {
  const [stageWidth, setStageWidth] = useState(540);
  const [snapGuides, setSnapGuides] = useState<{
    x: number[];
    y: number[];
    dxPx?: number;
    dyPx?: number;
  }>({ x: [], y: [] });
  const [selectedCollageCellId, setSelectedCollageCellId] = useState<string | null>(null);
  const [dropTargetLayerId, setDropTargetLayerId] = useState<string | null>(null);
  const [liveAngle, setLiveAngle] = useState<number | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [tableAxisMenuOpen, setTableAxisMenuOpen] = useState(false);
  const [liveStroke, setLiveStroke] = useState<StrokePoint[] | null>(null);
  const [eraserCursor, setEraserCursor] = useState<{ x: number; y: number } | null>(null);
  const latestModel3DRef = useRef<Record<string, StudioModel3DSpec>>({});
  const [transientUpdates, setTransientUpdates] = useState<Record<string, Partial<StudioLayer>>>({});
  const [marqueeRect, setMarqueeRect] = useState<{ pageIdx: number; rect: BoxRect } | null>(null);
  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [isDragHover, setIsDragHover] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);
  const interactionRef = useRef<InteractionState | null>(null);
  const cropDragRef = useRef<CropDragState | null>(null);
  const marqueeRef = useRef<MarqueeState | null>(null);
  const panRef = useRef<PanState | null>(null);
  const transientLatestRef = useRef<Record<string, Partial<StudioLayer>>>({});
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const computeFit = () => {
      const rectW = el.clientWidth;
      const rectH = el.clientHeight;
      if (rectW <= 0 || rectH <= 0) return;
      // Reserve breathing room for top ContextualToolbar + side/bottom margins
      const availW = Math.max(240, rectW - 72);
      const availH = Math.max(200, rectH - 108);
      const aspect = Math.max(1, width) / Math.max(1, height);
      const fitted = Math.min(availW, availH * aspect);
      setStageWidth(Math.max(220, Math.round(fitted)));
    };
    computeFit();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', computeFit);
      return () => window.removeEventListener('resize', computeFit);
    }
    const ro = new ResizeObserver(computeFit);
    ro.observe(el);
    const raf = window.requestAnimationFrame(computeFit);
    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [width, height]);

  useEffect(() => {
    setMoreMenuOpen(false);
    setContextMenu(null);
  }, [selectedIds, mode]);

  // Track Spacebar for Pan mode & Escape to close context menu
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;
      if (e.code === 'Space' && !typing) {
        e.preventDefault();
        setSpacePressed(true);
      }
      if (e.key === 'Escape') {
        setContextMenu(null);
        setMoreMenuOpen(false);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
        setIsPanning(false);
        panRef.current = null;
      }
    };
    const onWindowBlur = () => {
      setSpacePressed(false);
      setIsPanning(false);
      panRef.current = null;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, []);

  // Ctrl/Cmd + Wheel zoom on stage viewport
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || !onZoomChange) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const delta = -e.deltaY * 0.0018;
      const next = Math.max(0.25, Math.min(2.5, Number((zoomRef.current + delta).toFixed(2))));
      onZoomChange(next);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [onZoomChange]);

  const stageHeight = (stageWidth * Math.max(1, height)) / Math.max(1, width);
  const visualScale = stageWidth / Math.max(1, width);
  const renderWidth = Math.round(stageWidth * zoom);
  const renderHeight = Math.round(stageHeight * zoom);

  const isBrushActive =
    mode === 'editing' && activeDrawTool !== null && activeDrawTool !== 'select';

  const applyTransientLayer = useMemo(() => {
    return (layer: StudioLayer): StudioLayer => {
      const patch = transientUpdates[layer.id];
      return patch ? { ...layer, ...patch } : layer;
    };
  }, [transientUpdates]);

  const clearSelection = () => {
    setMoreMenuOpen(false);
    setContextMenu(null);
    if (selectedIds.length) onSelectLayers([]);
    if (inlineEditId) onStartInlineEdit(null);
    if (tableSelection) onSelectTableRange(null);
  };

  const getSelectionForLayer = (page: StudioPage, layer: StudioLayer, shiftKey: boolean): string[] => {
    if (shiftKey) {
      if (selectedIds.includes(layer.id)) {
        return selectedIds.filter((id) => id !== layer.id);
      }
      return [...selectedIds, layer.id];
    }
    if (layer.groupId) {
      return page.layers.filter((l) => l.groupId === layer.groupId).map((l) => l.id);
    }
    return [layer.id];
  };

  const beginMove = (event: React.PointerEvent, layer: StudioLayer, pIndex: number) => {
    if (spacePressed || event.button === 1) return;
    if (event.button !== 0) return;
    const page = pages[pIndex];
    if (!page) return;
    if (mode === 'viewing') return;
    if (mode === 'commenting') {
      event.stopPropagation();
      const canvas = event.currentTarget.closest('[data-editor-canvas]') as HTMLElement | null;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const xPct = Math.max(2, Math.min(98, ((event.clientX - rect.left) / rect.width) * 100));
      const yPct = Math.max(2, Math.min(98, ((event.clientY - rect.top) / rect.height) * 100));
      onSelectPage(pIndex);
      onAddCommentAt(page.id, xPct, yPct, layer.id);
      return;
    }

    event.stopPropagation();
    setContextMenu(null);
    onSelectPage(pIndex);

    if (styleCopyActive) {
      onPasteStyleToLayer(layer.id);
      return;
    }

    if (inlineEditId === layer.id || cropDraft?.layerId === layer.id || eraserTargetLayerId === layer.id) {
      return;
    }

    const nextSelection =
      selectedIds.includes(layer.id) && !event.shiftKey
        ? selectedIds
        : getSelectionForLayer(page, layer, event.shiftKey);

    onSelectLayers(nextSelection);
    if (layer.kind !== 'table') onSelectTableRange(null);

    const hitInteractiveChild =
      selectedIds.includes(layer.id) &&
      !event.shiftKey &&
      Boolean((event.target as HTMLElement | null)?.closest?.('[data-canvas-interactive="true"]'));
    if (hitInteractiveChild) {
      return;
    }

    const activeLayers = page.layers.filter((l) => nextSelection.includes(l.id));
    if (activeLayers.some((l) => l.locked) || page.locked) return;
    const bounds = getGroupBounds(activeLayers);
    if (!bounds) return;

    const canvas = event.currentTarget.closest('[data-editor-canvas]') as HTMLElement | null;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    onBeginHistoryStep();
    transientLatestRef.current = {};
    interactionRef.current = {
      type: 'drag',
      startX: event.clientX,
      startY: event.clientY,
      boxOrigX: bounds.x,
      boxOrigY: bounds.y,
      boxOrigW: bounds.w,
      boxOrigH: bounds.h,
      origRotation: activeLayers.length === 1 ? activeLayers[0].rotation || 0 : 0,
      aspectLocked: true,
      centerXpx: rect.left + (bounds.x + bounds.w / 2) * rect.width,
      centerYpx: rect.top + (bounds.y + bounds.h / 2) * rect.height,
      canvasW: rect.width,
      canvasH: rect.height,
      snapshots: activeLayers.map((l) => ({
        id: l.id,
        x: l.x,
        y: l.y,
        w: l.w,
        h: l.h,
        rotation: l.rotation || 0,
        fontSize: l.fontSize,
      })),
      otherBounds: page.layers
        .filter((other) => other.visible !== false && !activeLayers.some((active) => active.id === other.id))
        .map(({ x, y, w, h }) => ({ x, y, w, h })),
    };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  };

  const beginBoxResize = (
    event: React.PointerEvent,
    page: StudioPage,
    activeLayers: StudioLayer[],
    bounds: { x: number; y: number; w: number; h: number },
    handle: HandleDir
  ) => {
    if (event.button !== 0 || mode !== 'editing' || activeLayers.some((l) => l.locked)) return;
    event.preventDefault();
    event.stopPropagation();
    const canvas = event.currentTarget.closest('[data-editor-canvas]') as HTMLElement | null;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    onBeginHistoryStep();
    transientLatestRef.current = {};
    const single = activeLayers.length === 1 ? activeLayers[0] : null;
    interactionRef.current = {
      type: 'resize',
      handle,
      startX: event.clientX,
      startY: event.clientY,
      boxOrigX: bounds.x,
      boxOrigY: bounds.y,
      boxOrigW: bounds.w,
      boxOrigH: bounds.h,
      origRotation: single?.rotation || 0,
      aspectLocked:
        handle.length === 2
          ? !event.shiftKey && (single ? (single.aspectLocked ?? true) : true)
          : false,
      centerXpx: rect.left + (bounds.x + bounds.w / 2) * rect.width,
      centerYpx: rect.top + (bounds.y + bounds.h / 2) * rect.height,
      canvasW: rect.width,
      canvasH: rect.height,
      snapshots: activeLayers.map((l) => ({
        id: l.id,
        x: l.x,
        y: l.y,
        w: l.w,
        h: l.h,
        rotation: l.rotation || 0,
        fontSize: l.fontSize,
      })),
    };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  };

  const beginBoxRotate = (
    event: React.PointerEvent,
    activeLayers: StudioLayer[],
    bounds: { x: number; y: number; w: number; h: number },
    handleAtTop: boolean
  ) => {
    if (event.button !== 0 || mode !== 'editing' || activeLayers.some((l) => l.locked)) return;
    event.preventDefault();
    event.stopPropagation();
    const canvas = event.currentTarget.closest('[data-editor-canvas]') as HTMLElement | null;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    onBeginHistoryStep();
    transientLatestRef.current = {};
    const single = activeLayers.length === 1 ? activeLayers[0] : null;
    interactionRef.current = {
      type: 'rotate',
      handle: handleAtTop ? 'n' : 's',
      startX: event.clientX,
      startY: event.clientY,
      boxOrigX: bounds.x,
      boxOrigY: bounds.y,
      boxOrigW: bounds.w,
      boxOrigH: bounds.h,
      origRotation: single?.rotation || 0,
      aspectLocked: true,
      centerXpx: rect.left + (bounds.x + bounds.w / 2) * rect.width,
      centerYpx: rect.top + (bounds.y + bounds.h / 2) * rect.height,
      canvasW: rect.width,
      canvasH: rect.height,
      snapshots: activeLayers.map((l) => ({
        id: l.id,
        x: l.x,
        y: l.y,
        w: l.w,
        h: l.h,
        rotation: l.rotation || 0,
        fontSize: l.fontSize,
      })),
    };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  };

  const onStagePointerDown = (event: React.PointerEvent) => {
    setContextMenu(null);
    if (spacePressed || event.button === 1) {
      const vp = viewportRef.current;
      if (!vp) return;
      event.preventDefault();
      panRef.current = {
        startX: event.clientX,
        startY: event.clientY,
        scrollLeft: vp.scrollLeft,
        scrollTop: vp.scrollTop,
      };
      setIsPanning(true);
      return;
    }
    if (event.button !== 0) return;
    // Clicking anywhere outside [data-editor-canvas] deselects active layers
    const insideCanvas = (event.target as HTMLElement | null)?.closest('[data-editor-canvas]');
    if (!insideCanvas) {
      clearSelection();
    }
  };

  const onStagePointerMove = (event: React.PointerEvent) => {
    const pan = panRef.current;
    if (pan && viewportRef.current) {
      viewportRef.current.scrollLeft = pan.scrollLeft - (event.clientX - pan.startX);
      viewportRef.current.scrollTop = pan.scrollTop - (event.clientY - pan.startY);
      return;
    }

    const marquee = marqueeRef.current;
    if (marquee) {
      const dist = Math.hypot(event.clientX - marquee.startClientX, event.clientY - marquee.startClientY);
      if (!marquee.active && dist > 4) {
        marquee.active = true;
      }
      if (marquee.active) {
        const curNormX = (event.clientX - marquee.canvasRect.left) / Math.max(1, marquee.canvasRect.width);
        const curNormY = (event.clientY - marquee.canvasRect.top) / Math.max(1, marquee.canvasRect.height);
        const rect: BoxRect = {
          x: Math.min(marquee.startNormX, curNormX),
          y: Math.min(marquee.startNormY, curNormY),
          w: Math.abs(curNormX - marquee.startNormX),
          h: Math.abs(curNormY - marquee.startNormY),
        };
        setMarqueeRect({ pageIdx: marquee.pageIdx, rect });
        const page = pages[marquee.pageIdx];
        if (page) {
          onSelectLayers(getIntersectingLayerIds(page.layers, rect));
        }
      }
      return;
    }

    const cropDrag = cropDragRef.current;
    if (cropDrag) {
      const dx = (event.clientX - cropDrag.startX) / Math.max(1, cropDrag.layerWpx);
      const dy = (event.clientY - cropDrag.startY) / Math.max(1, cropDrag.layerHpx);
      const { orig, mode: dragMode } = cropDrag;
      const minFrac = 0.08;
      if (dragMode === 'move') {
        const nextX = Math.max(0, Math.min(1 - orig.w, orig.x + dx));
        const nextY = Math.max(0, Math.min(1 - orig.h, orig.y + dy));
        onChangeCropDraft({ ...orig, x: nextX, y: nextY });
        return;
      }
      let nx = orig.x;
      let ny = orig.y;
      let nw = orig.w;
      let nh = orig.h;
      if (dragMode.includes('w')) {
        const maxShift = orig.w - minFrac;
        const shift = Math.max(-orig.x, Math.min(maxShift, dx));
        nx = orig.x + shift;
        nw = orig.w - shift;
      }
      if (dragMode.includes('e')) {
        nw = Math.max(minFrac, Math.min(1 - orig.x, orig.w + dx));
      }
      if (dragMode.includes('n')) {
        const maxShift = orig.h - minFrac;
        const shift = Math.max(-orig.y, Math.min(maxShift, dy));
        ny = orig.y + shift;
        nh = orig.h - shift;
      }
      if (dragMode.includes('s')) {
        nh = Math.max(minFrac, Math.min(1 - orig.y, orig.h + dy));
      }
      onChangeCropDraft({ ...orig, x: nx, y: ny, w: nw, h: nh });
      return;
    }

    const state = interactionRef.current;
    if (!state) return;

    const dxPx = event.clientX - state.startX;
    const dyPx = event.clientY - state.startY;
    const dxNorm = dxPx / Math.max(1, state.canvasW);
    const dyNorm = dyPx / Math.max(1, state.canvasH);

    if (state.type === 'drag') {
      let nextBoxX = state.boxOrigX + dxNorm;
      let nextBoxY = state.boxOrigY + dyNorm;
      const alignAxis = (start: number, size: number, peers: number[][]) => {
        const edges = [start, start + size / 2, start + size];
        const targets = [0, 0.5, 1, ...peers.flat()];
        let best: { shift: number; target: number; distance: number } | null = null;
        for (const edge of edges) {
          for (const target of targets) {
            const distance = Math.abs(edge - target);
            if (distance <= 0.012 && (!best || distance < best.distance)) {
              best = { shift: target - edge, target, distance };
            }
          }
        }
        return best;
      };
      const xSnap = alignAxis(
        nextBoxX,
        state.boxOrigW,
        (state.otherBounds || []).map((peer) => [peer.x, peer.x + peer.w / 2, peer.x + peer.w])
      );
      const ySnap = alignAxis(
        nextBoxY,
        state.boxOrigH,
        (state.otherBounds || []).map((peer) => [peer.y, peer.y + peer.h / 2, peer.y + peer.h])
      );
      if (xSnap) nextBoxX += xSnap.shift;
      if (ySnap) nextBoxY += ySnap.shift;
      setSnapGuides({
        x: xSnap ? [xSnap.target] : [],
        y: ySnap ? [ySnap.target] : [],
        dxPx: Math.round(nextBoxX * state.canvasW),
        dyPx: Math.round(nextBoxY * state.canvasH),
      });
      const appliedDx = nextBoxX - state.boxOrigX;
      const appliedDy = nextBoxY - state.boxOrigY;
      const patchMap: Record<string, Partial<StudioLayer>> = {};
      for (const s of state.snapshots) {
        patchMap[s.id] = { x: s.x + appliedDx, y: s.y + appliedDy };
      }
      transientLatestRef.current = patchMap;
      setTransientUpdates(patchMap);
      return;
    }

    if (state.type === 'rotate') {
      const startAngle = Math.atan2(state.startY - state.centerYpx, state.startX - state.centerXpx);
      const curAngle = Math.atan2(event.clientY - state.centerYpx, event.clientX - state.centerXpx);
      const rawDeltaDeg = ((curAngle - startAngle) * 180) / Math.PI;
      let targetAngle = Math.round(state.origRotation + rawDeltaDeg);
      // Normalize to [-180, 180]
      while (targetAngle > 180) targetAngle -= 360;
      while (targetAngle < -180) targetAngle += 360;
      for (const snap of [0, 90, 180, -90, -180, 45, -45, 135, -135]) {
        if (Math.abs(targetAngle - snap) <= 3) {
          targetAngle = snap;
          break;
        }
      }
      const deltaApplied = targetAngle - state.origRotation;
      setLiveAngle(targetAngle);
      const patchMap: Record<string, Partial<StudioLayer>> = {};
      if (state.snapshots.length === 1) {
        patchMap[state.snapshots[0].id] = { rotation: targetAngle };
      } else {
        const gCx = state.boxOrigX + state.boxOrigW / 2;
        const gCy = state.boxOrigY + state.boxOrigH / 2;
        for (const s of state.snapshots) {
          patchMap[s.id] = rotateLayerAroundGroupCenter({
            layerX: s.x,
            layerY: s.y,
            layerW: s.w,
            layerH: s.h,
            layerRotation: s.rotation,
            groupCenterX: gCx,
            groupCenterY: gCy,
            deltaDeg: deltaApplied,
            canvasW: state.canvasW,
            canvasH: state.canvasH,
          });
        }
      }
      transientLatestRef.current = patchMap;
      setTransientUpdates(patchMap);
      return;
    }

    if (state.type === 'resize' && state.handle) {
      const nextBox = computeRotatedBoxResize({
        boxX: state.boxOrigX,
        boxY: state.boxOrigY,
        boxW: state.boxOrigW,
        boxH: state.boxOrigH,
        canvasW: state.canvasW,
        canvasH: state.canvasH,
        rotationDeg: state.snapshots.length === 1 ? state.origRotation : 0,
        handle: state.handle,
        dxPx,
        dyPx,
        aspectLocked: state.aspectLocked,
        minSize: 0.025,
      });

      const scaleX = nextBox.w / Math.max(0.001, state.boxOrigW);
      const scaleY = nextBox.h / Math.max(0.001, state.boxOrigH);
      const isMulti = state.snapshots.length > 1;
      const patchMap: Record<string, Partial<StudioLayer>> = {};

      for (const s of state.snapshots) {
        if (!isMulti) {
          patchMap[s.id] = { x: nextBox.x, y: nextBox.y, w: nextBox.w, h: nextBox.h };
        } else {
          const relX = (s.x - state.boxOrigX) / Math.max(0.001, state.boxOrigW);
          const relY = (s.y - state.boxOrigY) / Math.max(0.001, state.boxOrigH);
          const nextChanges: Partial<StudioLayer> = {
            x: nextBox.x + relX * nextBox.w,
            y: nextBox.y + relY * nextBox.h,
            w: s.w * scaleX,
            h: s.h * scaleY,
          };
          if (s.fontSize) {
            nextChanges.fontSize = Math.max(8, Math.round(s.fontSize * Math.min(scaleX, scaleY)));
          }
          patchMap[s.id] = nextChanges;
        }
      }
      transientLatestRef.current = patchMap;
      setTransientUpdates(patchMap);
    }
  };

  const endInteraction = () => {
    if (Object.keys(transientLatestRef.current).length > 0) {
      const updates = Object.entries(transientLatestRef.current).map(([id, changes]) => ({
        id,
        changes,
      }));
      transientLatestRef.current = {};
      setTransientUpdates({});
      onBatchUpdateLayers(updates);
    }
    cropDragRef.current = null;
    interactionRef.current = null;
    marqueeRef.current = null;
    panRef.current = null;
    setIsPanning(false);
    setMarqueeRect(null);
    setSnapGuides({ x: [], y: [] });
    setLiveAngle(null);
  };

  const pagesToRender =
    pageFlow === 'single'
      ? pages[pageIndex]
        ? [{ page: pages[pageIndex], idx: pageIndex }]
        : []
      : pages.map((p, idx) => ({ page: p, idx }));

  const currentPageObj = pages[pageIndex] || pages[0];
  const ctxLayer = contextMenu?.layerId
    ? currentPageObj?.layers.find((l) => l.id === contextMenu.layerId) || null
    : null;

  return (
    <div
      ref={viewportRef}
      onPointerDown={onStagePointerDown}
      onPointerMove={onStagePointerMove}
      onPointerUp={endInteraction}
      onPointerCancel={endInteraction}
      onDragOver={(e) => {
        if (mode !== 'editing' || !onDropImageFiles) return;
        if (Array.from(e.dataTransfer.types).includes('Files')) {
          e.preventDefault();
          setIsDragHover(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragHover(false);
      }}
      onDrop={(e) => {
        setIsDragHover(false);
        if (mode !== 'editing' || !onDropImageFiles) return;
        const files = Array.from(e.dataTransfer.files || []).filter((f) =>
          f.type.startsWith('image/')
        );
        if (files.length) {
          e.preventDefault();
          onDropImageFiles(files);
        }
      }}
      style={{ cursor: isPanning ? 'grabbing' : spacePressed ? 'grab' : undefined }}
      className={`studio-hover-scroll relative z-10 isolate min-h-0 flex-1 overflow-auto px-6 pb-7 pt-[58px] ${
        isDragHover ? 'ring-2 ring-inset ring-[#0099ff]/60 bg-[#0099ff]/[0.03]' : ''
      }`}
    >
      {/* Centering wrapper */}
      <div className="flex min-h-full min-w-full flex-col items-center justify-center gap-8">
        {pagesToRender.map(({ page, idx }) => {
          const isCurrentPage = idx === pageIndex;
          const pageComments = comments.filter((c) => c.pageId === page.id);
          const renderedLayers = page.layers.map(applyTransientLayer);
          // Per-page display size (Task 10): the stage fit stays based on
          // the project size, and each page's artboard scales by its own
          // resolved size relative to the project. Pages without an
          // override multiply by exactly 1, so sizing is unchanged.
          // visualScale (display px per page px) is intentionally shared:
          // pageRenderWidth / pageSize.width equals it for every page.
          const pageSize = resolvePageSize(page, { width, height });
          const pageRenderWidth = Math.round(renderWidth * (pageSize.width / Math.max(1, width)));
          const pageRenderHeight = Math.round(renderHeight * (pageSize.height / Math.max(1, height)));
          const activePageLayers = isCurrentPage
            ? renderedLayers.filter((l) => selectedIds.includes(l.id))
            : [];
          const selectionBounds =
            !cropDraft &&
            !eraserTargetLayerId &&
            mode === 'editing' &&
            activePageLayers.length > 0
              ? getGroupBounds(activePageLayers)
              : null;
          const singleSelected =
            activePageLayers.length === 1 ? activePageLayers[0] : null;
          const allLocked = activePageLayers.every((l) => l.locked);

          // Smart placement for selection quick-action pill & bottom rotate/move handles
          const topSpacePx = selectionBounds ? selectionBounds.y * pageRenderHeight : 0;
          const bottomSpacePx = selectionBounds
            ? (1 - (selectionBounds.y + selectionBounds.h)) * pageRenderHeight
            : 0;
          const pillFlippedToBottom = selectionBounds ? topSpacePx < 48 && bottomSpacePx >= 42 : false;
          const rotateFlippedToTop = selectionBounds ? bottomSpacePx < 44 && topSpacePx >= 44 : false;
          const pillNearTopInside = selectionBounds ? topSpacePx < 48 && bottomSpacePx < 42 : false;
          const selectionCenterPct = selectionBounds
            ? (selectionBounds.x + selectionBounds.w / 2) * 100
            : 50;
          const alignPillLeft = selectionCenterPct < 18;
          const alignPillRight = selectionCenterPct > 82;

          return (
            <div
              key={page.id}
              className="m-auto flex shrink-0 flex-col items-center"
              onPointerDown={(e) => {
                if (!isCurrentPage) onSelectPage(idx);
                if (e.target === e.currentTarget) clearSelection();
              }}
            >
              {/* PAGE HEADER BAR (vertical scroll view) */}
              {pageFlow === 'vertical' && (
                <div
                  className="mb-2 flex items-center justify-between gap-3 px-1 text-[12px]"
                  style={{ width: `${pageRenderWidth}px`, minWidth: '220px' }}
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="shrink-0 font-semibold text-white">Page {idx + 1}</span>
                    <span className="text-[#555555]">-</span>
                    <input
                      value={page.title || ''}
                      placeholder="Add page title"
                      disabled={mode !== 'editing'}
                      onChange={(e) => onUpdatePageMeta(page.id, { title: e.target.value })}
                      aria-label={`Page ${idx + 1} title`}
                      className="min-w-0 flex-1 truncate rounded bg-transparent px-1 py-0.5 text-[12px] text-[#999999] outline-none placeholder:text-[#555555] focus:bg-[#141414] focus:text-white"
                    />
                    {page.locked && <Lock size={12} className="shrink-0 text-[#0099ff]" />}
                    {page.hidden && <EyeOff size={12} className="shrink-0 text-[#f59e0b]" />}
                  </div>

                  {mode === 'editing' && (
                    <div className="flex shrink-0 items-center gap-0.5 text-[#888888]">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMovePage(idx, -1)}
                        title="Move page backward"
                        className="grid h-7 w-7 cursor-pointer place-items-center rounded-[7px] hover:bg-[#1c1c1c] hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === pages.length - 1}
                        onClick={() => onMovePage(idx, 1)}
                        title="Move page forward"
                        className="grid h-7 w-7 cursor-pointer place-items-center rounded-[7px] hover:bg-[#1c1c1c] hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdatePageMeta(page.id, { hidden: !page.hidden })}
                        title={page.hidden ? 'Show page' : 'Hide page'}
                        className={`grid h-7 w-7 cursor-pointer place-items-center rounded-[7px] hover:bg-[#1c1c1c] ${
                          page.hidden ? 'text-[#f59e0b]' : 'hover:text-white'
                        }`}
                      >
                        {page.hidden ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdatePageMeta(page.id, { locked: !page.locked })}
                        title={page.locked ? 'Unlock page' : 'Lock page'}
                        className={`grid h-7 w-7 cursor-pointer place-items-center rounded-[7px] hover:bg-[#1c1c1c] ${
                          page.locked ? 'text-[#0099ff]' : 'hover:text-white'
                        }`}
                      >
                        {page.locked ? <Lock size={13} /> : <LockOpen size={13} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicatePage(idx)}
                        title="Duplicate page"
                        className="grid h-7 w-7 cursor-pointer place-items-center rounded-[7px] hover:bg-[#1c1c1c] hover:text-white"
                      >
                        <Copy size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={pages.length <= 1}
                        onClick={() => onDeletePage(idx)}
                        title="Delete page"
                        className="grid h-7 w-7 cursor-pointer place-items-center rounded-[7px] hover:bg-[#ff5577]/15 hover:text-[#ff5577] disabled:opacity-30"
                      >
                        <Trash2 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={onAddPage}
                        title="Add page"
                        className="grid h-7 w-7 cursor-pointer place-items-center rounded-[7px] hover:bg-[#1c1c1c] hover:text-white"
                      >
                        <FilePlus2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* ARTBOARD STAGE (overflow-visible so blue selection border remains visible outside white canvas) */}
              <div
                data-editor-canvas
                onPointerDown={(e) => {
                  if (spacePressed || e.button === 1) return;
                  onSelectPage(idx);
                  setContextMenu(null);
                  if (mode === 'commenting') {
                    e.stopPropagation();
                    const rect = e.currentTarget.getBoundingClientRect();
                    const xPct = Math.max(2, Math.min(98, ((e.clientX - rect.left) / rect.width) * 100));
                    const yPct = Math.max(2, Math.min(98, ((e.clientY - rect.top) / rect.height) * 100));
                    onAddCommentAt(page.id, xPct, yPct);
                    return;
                  }
                  if (mode === 'editing' && e.button === 0) {
                    const rect = e.currentTarget.getBoundingClientRect();
                    onSelectLayers([]);
                    onStartInlineEdit(null);
                    onSelectTableRange(null);
                    marqueeRef.current = {
                      pageIdx: idx,
                      canvasRect: rect,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      startNormX: (e.clientX - rect.left) / Math.max(1, rect.width),
                      startNormY: (e.clientY - rect.top) / Math.max(1, rect.height),
                      active: false,
                    };
                  }
                }}
                onDoubleClick={(e) => {
                  if (mode !== 'editing' || !onCreateTextAt) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const xNorm = Math.max(0.06, Math.min(0.7, (e.clientX - rect.left) / Math.max(1, rect.width) - 0.15));
                  const yNorm = Math.max(0.06, Math.min(0.84, (e.clientY - rect.top) / Math.max(1, rect.height) - 0.04));
                  onCreateTextAt(xNorm, yNorm);
                }}
                onContextMenu={(e) => {
                  if (mode !== 'editing') return;
                  e.preventDefault();
                  e.stopPropagation();
                  onSelectPage(idx);
                  setContextMenu({ x: e.clientX, y: e.clientY });
                }}
                style={{
                  width: `${pageRenderWidth}px`,
                  height: `${pageRenderHeight}px`,
                  background: page.background || '#ffffff',
                  touchAction: 'none',
                  cursor: spacePressed
                    ? 'grab'
                    : mode === 'commenting'
                      ? 'crosshair'
                      : styleCopyActive
                        ? 'copy'
                        : 'default',
                }}
                className={`relative shrink-0 overflow-visible shadow-[0_22px_70px_rgba(0,0,0,0.65)] ring-1 transition-shadow ${
                  isCurrentPage && pageFlow !== 'single' ? 'ring-[#0099ff]/60' : 'ring-white/10'
                } ${page.hidden ? 'opacity-45' : ''}`}
              >
                {/* CLIPPED LAYER VIEWPORT: Elements dragged out of white canvas are clipped invisibly (matches export) */}
                <div className="absolute inset-0 overflow-hidden">
                  {/* Snap Alignment Guides */}
                  <div className="pointer-events-none absolute inset-0 z-[900] overflow-hidden">
                    {isCurrentPage &&
                      snapGuides.x.map((position, guideIndex) => (
                        <div
                          key={`x-guide-${guideIndex}`}
                          className="absolute inset-y-0 w-px bg-[#0099ff]"
                          style={{ left: `${position * 100}%` }}
                        >
                          {snapGuides.dyPx !== undefined && (
                            <span className="absolute left-1 top-2 rounded bg-[#0099ff] px-1 py-0.5 font-mono text-[9px] font-semibold text-black shadow">
                              {Math.round(position * pageSize.width)}px
                            </span>
                          )}
                        </div>
                      ))}
                    {isCurrentPage &&
                      snapGuides.y.map((position, guideIndex) => (
                        <div
                          key={`y-guide-${guideIndex}`}
                          className="absolute inset-x-0 h-px bg-[#0099ff]"
                          style={{ top: `${position * 100}%` }}
                        >
                          {snapGuides.dxPx !== undefined && (
                            <span className="absolute left-2 top-1 rounded bg-[#0099ff] px-1 py-0.5 font-mono text-[9px] font-semibold text-black shadow">
                              {Math.round(position * pageSize.height)}px
                            </span>
                          )}
                        </div>
                      ))}
                  </div>

                  {/* Platform Safe-Zone Guide Overlay */}
                  {isCurrentPage && showSafeZones && safeZone && <SafeZoneOverlay kind={safeZone} />}

                  {/* STRICT Z-ORDER LAYER RENDERING */}
                  {renderedLayers.map((layer, layerOrderIdx) => {
                    if (layer.visible === false) return null;
                    const zIndex = layerOrderIdx + 1;

                    if (layer.kind === 'element' && layer.elementKind === 'stroke' && layer.stroke) {
                      const brush = BRUSHES.find((b) => b.id === layer.stroke?.brush) || BRUSHES[0];
                      return (
                        <svg
                          key={layer.id}
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 h-full w-full"
                          style={{ zIndex }}
                          viewBox="0 0 100 100"
                          preserveAspectRatio="none"
                        >
                          <path
                            d={strokePath(layer.stroke.points)}
                            fill="none"
                            stroke={layer.color}
                            strokeWidth={Math.max(0.25, ((layer.strokeWidth || 10) / 8) * brush.widthScale)}
                            strokeLinecap={brush.cap}
                            strokeLinejoin="round"
                            strokeOpacity={(layer.opacity ?? 1) * brush.opacity}
                            strokeDasharray={brush.dashed ? '0.6 0.4' : undefined}
                            vectorEffect="non-scaling-stroke"
                            style={{
                              mixBlendMode: brush.blend === 'multiply' ? 'multiply' : 'normal',
                              filter: brush.glow ? `drop-shadow(0 0 6px ${layer.color})` : undefined,
                            }}
                          />
                        </svg>
                      );
                    }

                    const isInlineEditing = mode === 'editing' && inlineEditId === layer.id;
                    const matchedFont = FONT_FAMILIES.find((f) => f.id === layer.fontFamily);
                    const fontCss = matchedFont ? matchedFont.css : `'${layer.fontFamily || 'Inter'}', sans-serif`;
                    const animClass = layer.animation ? ANIMATION_CLASS[layer.animation] : '';
                    const preset = layer.elementKey
                      ? ELEMENT_PRESETS.find((p) => p.key === layer.elementKey)
                      : undefined;
                    const art =
                      layer.kind === 'element' && layer.elementKind
                        ? elementArtwork({
                            kind: layer.elementKind,
                            chart: layer.chart,
                            grid: layer.grid,
                            form: layer.form,
                            sheet: layer.sheet,
                            mockup: layer.mockup,
                            audio: layer.audio,
                          })
                        : null;

                    const filters = layer.filters;
                    const filterCss = buildImageFilterCss(filters, visualScale * zoom) || undefined;
                    const vignetteIntensity = getVignetteIntensity(filters);

                    const isLayerSelected = isCurrentPage && selectedIds.includes(layer.id);

                    const isSlotOrMockupDrop =
                      isSlotLayer(layer) ||
                      (layer.kind === 'element' && layer.elementKind === 'mockup');

                    return (
                      <div
                        key={layer.id}
                        onPointerDown={(e) => beginMove(e, layer, idx)}
                        onClick={(e) => e.stopPropagation()}
                        onDragOver={(e) => {
                          if (mode !== 'editing' || !isSlotOrMockupDrop) return;
                          const hasImg =
                            e.dataTransfer.types.includes('Files') ||
                            e.dataTransfer.types.includes('application/x-pixelify-image');
                          if (hasImg) {
                            e.preventDefault();
                            e.stopPropagation();
                            setDropTargetLayerId(layer.id);
                          }
                        }}
                        onDragLeave={() => {
                          if (dropTargetLayerId === layer.id) setDropTargetLayerId(null);
                        }}
                        onDrop={(e) => {
                          if (dropTargetLayerId === layer.id) setDropTargetLayerId(null);
                          if (mode !== 'editing' || !isSlotOrMockupDrop || !onDropImageIntoLayer) return;
                          const draggedUrl = e.dataTransfer.getData('application/x-pixelify-image');
                          if (draggedUrl) {
                            e.preventDefault();
                            e.stopPropagation();
                            onDropImageIntoLayer(layer.id, draggedUrl);
                            return;
                          }
                          const file = Array.from(e.dataTransfer.files || []).find((f) =>
                            f.type.startsWith('image/')
                          );
                          if (file) {
                            e.preventDefault();
                            e.stopPropagation();
                            onDropImageIntoLayer(layer.id, file);
                          }
                        }}
                        onContextMenu={(e) => {
                          if (mode !== 'editing') return;
                          e.preventDefault();
                          e.stopPropagation();
                          onSelectPage(idx);
                          if (!selectedIds.includes(layer.id)) {
                            onSelectLayers(getSelectionForLayer(page, layer, false));
                          }
                          setContextMenu({ x: e.clientX, y: e.clientY, layerId: layer.id });
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          if (mode === 'editing' && !layer.locked) {
                            if (layer.kind === 'text') {
                              onSelectLayers([layer.id]);
                              onStartInlineEdit(layer.id);
                            } else if (layer.kind === 'image') {
                              onSelectLayers([layer.id]);
                              onStartCrop(layer.id);
                            } else if (layer.kind === 'element' && layer.elementKind === 'chart') {
                              onSelectLayers([layer.id]);
                              onOpenChartEditor?.(layer.id);
                            } else if (layer.kind === 'element' && layer.elementKind === 'sheet') {
                              onSelectLayers([layer.id]);
                              onOpenSheetEditor?.(layer.id);
                            } else if (layer.kind === 'element' && layer.elementKind === 'form') {
                              onSelectLayers([layer.id]);
                              onOpenFormEditor?.(layer.id);
                            } else if (layer.kind === 'element' && layer.elementKind === 'mockup') {
                              onSelectLayers([layer.id]);
                              onOpenMockupEditor?.(layer.id);
                            }
                          }
                        }}
                        style={{
                          zIndex,
                          left: `${layer.x * 100}%`,
                          top: `${layer.y * 100}%`,
                          width: `${layer.w * 100}%`,
                          height: `${layer.h * 100}%`,
                          opacity: layer.opacity ?? 1,
                          transform: `rotate(${layer.rotation || 0}deg)`,
                          touchAction: 'none',
                        }}
                        className={`group absolute select-none ${
                          dropTargetLayerId === layer.id ? 'ring-2 ring-[#22c55e] ring-offset-2 ring-offset-black' : ''
                        } ${
                          mode === 'editing' && !layer.locked ? 'cursor-move' : 'cursor-default'
                        }`}
                      >
                        <div
                          className={`h-full w-full ${animClass}`}
                          style={{
                            transform:
                              layer.flipX || layer.flipY
                                ? `scale(${layer.flipX ? -1 : 1}, ${layer.flipY ? -1 : 1})`
                                : undefined,
                          }}
                        >
                          {(layer.kind === 'rect' || layer.kind === 'circle') && (
                            <div
                              className="h-full w-full"
                              style={{
                                background: layer.gradientFill || layer.color,
                                borderRadius:
                                  layer.kind === 'circle'
                                    ? '9999px'
                                    : `${(layer.borderRadius || 0) * visualScale * zoom}px`,
                                border:
                                  layer.strokeWidth && layer.strokeColor
                                    ? `${Math.max(1, layer.strokeWidth * visualScale * zoom)}px solid ${layer.strokeColor}`
                                    : undefined,
                                boxShadow: layer.glow
                                  ? `0 0 ${22 * visualScale * zoom}px ${layer.color}`
                                  : layer.shadow
                                    ? `0 ${6 * visualScale * zoom}px ${18 * visualScale * zoom}px rgba(0,0,0,0.45)`
                                    : undefined,
                              }}
                            />
                          )}

                          {layer.kind === 'line' && (
                            <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-full w-full overflow-visible">
                              <defs>
                                <marker id={`arrow-${layer.id}`} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                                  <path d="M0,0 L6,3 L0,6 Z" fill={layer.color} />
                                </marker>
                                <marker id={`dot-${layer.id}`} markerWidth="6" markerHeight="6" refX="3" refY="3">
                                  <circle cx="3" cy="3" r="2.2" fill={layer.color} />
                                </marker>
                              </defs>
                              <path
                                d={
                                  layer.lineSpec?.variant === 'curved'
                                    ? 'M 4 30 C 30 0, 70 40, 96 10'
                                    : layer.lineSpec?.variant === 'elbow'
                                      ? 'M 4 30 L 50 30 L 50 10 L 96 10'
                                      : 'M 4 20 L 96 20'
                                }
                                fill="none"
                                stroke={layer.color}
                                strokeWidth={Math.max(1.5, (layer.strokeWidth || 4) * visualScale * zoom)}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                vectorEffect="non-scaling-stroke"
                                strokeDasharray={
                                  layer.lineSpec?.dash === 'dashed'
                                    ? '8 6'
                                    : layer.lineSpec?.dash === 'dotted'
                                      ? '2 6'
                                      : undefined
                                }
                                markerStart={layer.lineSpec?.startCap === 'dot' ? `url(#dot-${layer.id})` : undefined}
                                markerEnd={
                                  layer.lineSpec?.endCap === 'arrow'
                                    ? `url(#arrow-${layer.id})`
                                    : layer.lineSpec?.endCap === 'dot'
                                      ? `url(#dot-${layer.id})`
                                      : undefined
                                }
                              />
                            </svg>
                          )}

                          {layer.kind === 'collage' && layer.collage && (
                            <CollageElement
                              collage={layer.collage}
                              isSelected={isLayerSelected}
                              isEditable={mode === 'editing' && !layer.locked}
                              visualScale={visualScale}
                              zoom={zoom}
                              selectedCellId={isLayerSelected ? selectedCollageCellId : null}
                              onSelectCell={setSelectedCollageCellId}
                              onUpdateCollage={(nextCollage) => {
                                onBeginHistoryStep();
                                onUpdateLayer(layer.id, { collage: nextCollage });
                              }}
                            />
                          )}

                          {layer.kind === 'table' && layer.table && (
                            <TableElement
                              table={layer.table}
                              isSelected={isLayerSelected}
                              isEditable={mode === 'editing' && !layer.locked}
                              visualScale={visualScale}
                              zoom={zoom}
                              pageBackground={page.background}
                              selectionRange={isLayerSelected ? tableSelection : null}
                              onSelectRange={onSelectTableRange}
                              onUpdateTable={(nextTable, meta) => {
                                if (nextTable.rows !== layer.table!.rows || nextTable.cols !== layer.table!.cols) {
                                  const nextBounds = scaleTableLayerGeometry(
                                    layer.w,
                                    layer.h,
                                    layer.table!.rows,
                                    layer.table!.cols,
                                    nextTable.rows,
                                    nextTable.cols,
                                    meta?.rowScale,
                                    meta?.colScale
                                  );
                                  onUpdateLayer(layer.id, { table: nextTable, ...nextBounds });
                                } else {
                                  onUpdateLayer(layer.id, { table: nextTable });
                                }
                              }}
                              onDeleteTable={onDeleteSelected}
                            />
                          )}

                          {layer.kind === 'image' && isSlotLayer(layer) && !layer.src && (
                            getSlotImageSrc(layer) ? (
                              <img
                                src={resolveMigratedAssetUrl(getSlotImageSrc(layer) || '')}
                                alt={layer.name}
                                draggable={false}
                                className="pointer-events-none h-full w-full"
                                style={{
                                  objectFit: layer.slot?.fit || 'cover',
                                  borderRadius:
                                    layer.imageMask === 'rounded'
                                      ? '16%'
                                      : `${(layer.borderRadius || 0) * visualScale * zoom}px`,
                                  clipPath: getImageMaskCssClipPath(layer.imageMask),
                                }}
                              />
                            ) : (
                              <div
                                className="grid h-full w-full place-items-center"
                                style={{
                                  background: layer.color || '#1c1c1c',
                                  // Empty frame follows imageMask like the
                                  // occupied clip above: circle slots must not
                                  // render square (borderRadius 0).
                                  borderRadius:
                                    layer.imageMask === 'circle'
                                      ? '50%'
                                      : layer.imageMask === 'rounded'
                                        ? '16%'
                                        : `${(layer.borderRadius || 0) * visualScale * zoom}px`,
                                  clipPath: getImageMaskCssClipPath(layer.imageMask),
                                  border: `1.5px dashed ${layer.strokeColor || '#262626'}`,
                                }}
                              >
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#999999]">
                                  <ImageIcon size={13} /> Photo slot
                                </span>
                              </div>
                            )
                          )}

                          {layer.kind === 'image' && layer.src && (
                            <div
                              className={`relative h-full w-full ${
                                eraserTargetLayerId === layer.id || cropDraft?.layerId === layer.id
                                  ? 'overflow-hidden'
                                  : ''
                              }`}
                              style={{
                                transform:
                                  layer.tiltX || layer.tiltY
                                    ? `perspective(900px) rotateX(${layer.tiltY ?? 0}deg) rotateY(${layer.tiltX ?? 0}deg)`
                                    : undefined,
                                backgroundImage:
                                  eraserTargetLayerId === layer.id
                                    ? 'repeating-conic-gradient(#d4d4d8 0% 25%, #f4f4f5 0% 50%)'
                                    : undefined,
                                backgroundSize: eraserTargetLayerId === layer.id ? '14px 14px' : undefined,
                              }}
                            >
                              <div
                                className="h-full w-full overflow-hidden"
                                style={{
                                  borderRadius:
                                    layer.imageMask === 'rounded'
                                      ? '16%'
                                      : `${(layer.borderRadius || 0) * visualScale * zoom}px`,
                                  clipPath: getImageMaskCssClipPath(layer.imageMask),
                                  border:
                                    layer.strokeWidth && layer.strokeColor
                                      ? `${Math.max(1, layer.strokeWidth * visualScale * zoom)}px solid ${layer.strokeColor}`
                                      : undefined,
                                }}
                              >
                                <img
                                  src={resolveMigratedAssetUrl(layer.src)}
                                  alt={layer.name}
                                  draggable={false}
                                  className="pointer-events-none h-full w-full"
                                  style={{
                                    objectFit: layer.slot?.fit || layer.objectFit || 'contain',
                                    filter: filterCss || undefined,
                                    transform: [
                                      isSlotLayer(layer) && layer.slot
                                        ? `translate(${(layer.slot.offsetX ?? 0) * 100}%, ${(layer.slot.offsetY ?? 0) * 100}%) scale(${layer.slot.zoom ?? 1}) rotate(${layer.slot.rotation ?? 0}deg)`
                                        : '',
                                      cropDraft?.layerId === layer.id && cropDraft.rotation
                                        ? `rotate(${cropDraft.rotation}deg) scale(${1 + Math.abs(cropDraft.rotation) / 90})`
                                        : '',
                                    ]
                                      .filter(Boolean)
                                      .join(' ') || undefined,
                                  }}
                                />
                              </div>

                              {vignetteIntensity > 0 && (
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-0"
                                  style={{
                                    background: `radial-gradient(ellipse at center, transparent 52%, rgba(0,0,0,${(0.55 * vignetteIntensity) / 100}) 100%)`,
                                    clipPath: getImageMaskCssClipPath(layer.imageMask),
                                  }}
                                />
                              )}

                              {/* Interactive Crop Frame Overlay */}
                              {cropDraft && cropDraft.layerId === layer.id && (
                                <div onPointerDown={(e) => e.stopPropagation()} className="absolute inset-0 z-30">
                                  <div
                                    onPointerDown={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      const parent = e.currentTarget.parentElement;
                                      if (!parent) return;
                                      const r = parent.getBoundingClientRect();
                                      cropDragRef.current = {
                                        mode: 'move',
                                        startX: e.clientX,
                                        startY: e.clientY,
                                        layerWpx: r.width,
                                        layerHpx: r.height,
                                        orig: cropDraft,
                                      };
                                    }}
                                    style={{
                                      left: `${cropDraft.x * 100}%`,
                                      top: `${cropDraft.y * 100}%`,
                                      width: `${cropDraft.w * 100}%`,
                                      height: `${cropDraft.h * 100}%`,
                                      boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.56)',
                                    }}
                                    className="absolute cursor-move border-2 border-[#0099ff]"
                                  >
                                    <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                                      {Array.from({ length: 9 }).map((_, cIdx) => (
                                        <span key={cIdx} className="border border-white/25" />
                                      ))}
                                    </div>
                                    {(['nw', 'ne', 'sw', 'se', 'n', 's', 'e', 'w'] as HandleDir[]).map((dir) => {
                                      const posCls =
                                        dir === 'nw'
                                          ? '-left-1.5 -top-1.5 cursor-nwse-resize'
                                          : dir === 'ne'
                                            ? '-right-1.5 -top-1.5 cursor-nesw-resize'
                                            : dir === 'sw'
                                              ? '-bottom-1.5 -left-1.5 cursor-nesw-resize'
                                              : dir === 'se'
                                                ? '-bottom-1.5 -right-1.5 cursor-nwse-resize'
                                                : dir === 'n'
                                                  ? '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize'
                                                  : dir === 's'
                                                    ? '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize'
                                                    : dir === 'w'
                                                      ? '-left-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize'
                                                      : '-right-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize';
                                      return (
                                        <button
                                          key={dir}
                                          type="button"
                                          aria-label={`Crop handle ${dir}`}
                                          onPointerDown={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            const frameParent = e.currentTarget.parentElement?.parentElement;
                                            if (!frameParent) return;
                                            const r = frameParent.getBoundingClientRect();
                                            cropDragRef.current = {
                                              mode: dir,
                                              startX: e.clientX,
                                              startY: e.clientY,
                                              layerWpx: r.width,
                                              layerHpx: r.height,
                                              orig: cropDraft,
                                            };
                                          }}
                                          className={`absolute h-3.5 w-3.5 rounded-full border-2 border-[#0099ff] bg-white shadow ${posCls}`}
                                        />
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {/* Interactive Pixel Eraser Overlay */}
                              {eraserTargetLayerId === layer.id && (
                                <div
                                  onPointerDown={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    e.currentTarget.setPointerCapture(e.pointerId);
                                    const r = e.currentTarget.getBoundingClientRect();
                                    const u = (e.clientX - r.left) / Math.max(1, r.width);
                                    const v = (e.clientY - r.top) / Math.max(1, r.height);
                                    setEraserCursor({ x: e.clientX - r.left, y: e.clientY - r.top });
                                    onEraserPointer('down', layer.id, u, v);
                                  }}
                                  onPointerMove={(e) => {
                                    const r = e.currentTarget.getBoundingClientRect();
                                    const u = (e.clientX - r.left) / Math.max(1, r.width);
                                    const v = (e.clientY - r.top) / Math.max(1, r.height);
                                    setEraserCursor({ x: e.clientX - r.left, y: e.clientY - r.top });
                                    if (e.buttons & 1) {
                                      e.stopPropagation();
                                      onEraserPointer('move', layer.id, u, v);
                                    }
                                  }}
                                  onPointerUp={(e) => {
                                    e.stopPropagation();
                                    const r = e.currentTarget.getBoundingClientRect();
                                    const u = (e.clientX - r.left) / Math.max(1, r.width);
                                    const v = (e.clientY - r.top) / Math.max(1, r.height);
                                    onEraserPointer('up', layer.id, u, v);
                                  }}
                                  onPointerLeave={() => setEraserCursor(null)}
                                  className="absolute inset-0 z-30 cursor-none touch-none"
                                >
                                  {eraserCursor && (
                                    <span
                                      style={{
                                        left: `${eraserCursor.x}px`,
                                        top: `${eraserCursor.y}px`,
                                        width: `${Math.max(8, eraserSize)}px`,
                                        height: `${Math.max(8, eraserSize)}px`,
                                      }}
                                      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.8)]"
                                    />
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {layer.kind === 'model3d' && layer.model3d && (() => {
                            const m = layer.model3d;
                            latestModel3DRef.current[layer.id] = m;
                            const isFbx = m.renderMode === 'fbx';
                            const variantKey = `${m.style || 'color'}:${m.angle || 'front'}`;
                            const activePng =
                              m.availableVariants?.[variantKey] ||
                              m.availableVariants?.[`color:${m.angle || 'front'}`] ||
                              m.previewUrl;
                            return (
                              <div
                                className="relative h-full w-full"
                                style={{
                                  transform:
                                    !isFbx && (layer.tiltX || layer.tiltY)
                                      ? `perspective(900px) rotateX(${layer.tiltY ?? 0}deg) rotateY(${layer.tiltX ?? 0}deg)`
                                      : undefined,
                                }}
                              >
                                {isFbx && selectedIds.includes(layer.id) ? (
                                  <Model3DLayer
                                    spec={m}
                                    widthPx={layer.w * pageRenderWidth}
                                    heightPx={layer.h * pageRenderHeight}
                                    interactive={rotate3DLayerId === layer.id}
                                    onBeginHistoryStep={onBeginHistoryStep}
                                    onChangePose={(patch) => {
                                      const cur = latestModel3DRef.current[layer.id] || m;
                                      const next = { ...cur, ...patch };
                                      latestModel3DRef.current[layer.id] = next;
                                      onUpdateLayer(layer.id, { model3d: next });
                                    }}
                                    onLayersDiscovered={(names, baseColors) => {
                                      const cur = latestModel3DRef.current[layer.id] || m;
                                      const prevKey = (cur.layerNames || []).join('|');
                                      if (prevKey !== names.join('|') || !cur.layerBaseColors) {
                                        const next = {
                                          ...cur,
                                          layerNames: names,
                                          layerBaseColors: baseColors,
                                        };
                                        latestModel3DRef.current[layer.id] = next;
                                        onUpdateLayer(layer.id, { model3d: next });
                                      }
                                    }}
                                    onSnapshot={(dataUrl) => {
                                      const cur = latestModel3DRef.current[layer.id] || m;
                                      if (cur.cachedSnapshot !== dataUrl) {
                                        const next = { ...cur, cachedSnapshot: dataUrl };
                                        latestModel3DRef.current[layer.id] = next;
                                        onUpdateLayer(layer.id, { model3d: next });
                                      }
                                    }}
                                  />
                                ) : (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={isFbx ? m.cachedSnapshot || activePng : activePng}
                                    alt={layer.name}
                                    draggable={false}
                                    className="pointer-events-none h-full w-full object-contain"
                                  />
                                )}
                              </div>
                            );
                          })()}

                          {layer.kind === 'element' && (
                            <div
                              className={`${
                                layer.elementKind === 'sheet' || layer.elementKind === 'form'
                                  ? 'pointer-events-auto'
                                  : 'pointer-events-none'
                              } flex h-full w-full items-center justify-center`}
                            >
                              {layer.elementKind === 'studio-icon' && layer.studioIcon ? (
                                <div
                                  className="h-full w-full [&>svg]:h-full [&>svg]:w-full [&>svg]:overflow-visible"
                                  dangerouslySetInnerHTML={{
                                    __html: buildStudioIconMarkup(
                                      layer.studioIcon,
                                      layer.color,
                                      Math.round(Math.max(layer.w * pageRenderWidth, layer.h * pageRenderHeight) * 2),
                                      `pf-stage-${layer.id}`
                                    ),
                                  }}
                                />
                              ) : layer.elementKind === 'vector-shape' && layer.shapeSpec ? (
                                <div
                                  className="h-full w-full [&>svg]:h-full [&>svg]:w-full [&>svg]:overflow-visible"
                                  style={{
                                    transform:
                                      layer.tiltX || layer.tiltY
                                        ? `perspective(900px) rotateX(${layer.tiltY ?? 0}deg) rotateY(${layer.tiltX ?? 0}deg)`
                                        : undefined,
                                    filter: layer.glow
                                      ? `drop-shadow(0 0 10px ${layer.color || '#0099ff'})`
                                      : layer.shadow
                                        ? 'drop-shadow(0 4px 10px rgba(0,0,0,0.45))'
                                        : undefined,
                                  }}
                                  dangerouslySetInnerHTML={{
                                    __html: buildStudioShapeMarkup(
                                      layer.shapeSpec,
                                      {
                                        color: layer.color,
                                        gradientFill: layer.gradientFill,
                                        strokeColor: layer.strokeColor,
                                        strokeWidth: layer.strokeWidth,
                                        widthPx: layer.w * pageRenderWidth,
                                      },
                                      `pf-stage-shape-${layer.id}`
                                    ),
                                  }}
                                />
                              ) : layer.elementKind === 'animated-icon' && layer.animatedIcon ? (
                                <AnimatedIconRenderer
                                  spec={layer.animatedIcon}
                                  color={layer.color || '#0099ff'}
                                  sizePx={Math.round(Math.max(layer.w * pageRenderWidth, layer.h * pageRenderHeight))}
                                  layerId={layer.id}
                                  overrideTrigger={mode === 'viewing' ? 'loop' : undefined}
                                />
                              ) : layer.elementKind === 'image' && layer.imageDataUrl ? (
                                <img
                                  src={layer.imageDataUrl}
                                  alt={layer.name}
                                  draggable={false}
                                  className="h-full w-full object-contain"
                                />
                              ) : layer.elementType === 'badge' ? (
                                <div
                                  className="h-full w-full [&>svg]:h-full [&>svg]:w-full [&>svg]:overflow-visible"
                                  dangerouslySetInnerHTML={{
                                    __html: buildBadgeSvgString({
                                      text: layer.badgeText || layer.name,
                                      subtext: layer.badgeSubtext,
                                      color: layer.color,
                                      styleId: layer.badgeStyleId,
                                      fontId: layer.badgeFontId,
                                    }),
                                  }}
                                />
                              ) : layer.elementKind === 'chart' && layer.chart ? (
                                <div
                                  className="h-full w-full [&>svg]:h-full [&>svg]:w-full"
                                  dangerouslySetInnerHTML={{
                                    __html: renderChartToSvgString(
                                      layer.chart,
                                      Math.max(240, layer.w * pageRenderWidth),
                                      Math.max(160, layer.h * pageRenderHeight),
                                      page.background
                                    ),
                                  }}
                                />
                              ) : layer.elementKind === 'sheet' && layer.sheet ? (
                                <SheetElement
                                  sheet={layer.sheet}
                                  isSelected={isLayerSelected}
                                  isEditable={mode === 'editing' && !layer.locked}
                                  visualScale={visualScale}
                                  zoom={zoom}
                                  pageBackground={page.background}
                                  selectedCell={isLayerSelected ? selectedSheetCell : null}
                                  onSelectCell={(cell) => onSelectSheetCell?.(cell)}
                                  onOpenUniver={() => onOpenUniverWorkspace?.(layer.id)}
                                  onUpdateSheet={(nextSheet, growthMeta) => {
                                    onBeginHistoryStep();
                                    const extraH = growthMeta?.addedRows ? growthMeta.addedRows * 0.045 : 0;
                                    const extraW = growthMeta?.addedCols ? growthMeta.addedCols * 0.09 : 0;
                                    onUpdateLayer(layer.id, {
                                      sheet: nextSheet,
                                      ...(extraH ? { h: Math.min(2.5, layer.h + extraH) } : {}),
                                      ...(extraW ? { w: Math.min(1.5, layer.w + extraW) } : {}),
                                    });
                                  }}
                                />
                              ) : layer.elementKind === 'form' && layer.form ? (
                                <FormElement
                                  form={layer.form}
                                  isSelected={isLayerSelected}
                                  isEditable={mode === 'editing' && !layer.locked}
                                  visualScale={visualScale}
                                  zoom={zoom}
                                  pageBackground={page.background}
                                  selectedFieldIndex={isLayerSelected ? selectedFormFieldIdx : null}
                                  onSelectField={(fieldIdx) => {
                                    onSelectFormFieldIdx?.(fieldIdx);
                                  }}
                                  onUpdateForm={(nextForm) => {
                                    onBeginHistoryStep();
                                    onUpdateLayer(layer.id, { form: nextForm });
                                  }}
                                  onRequestHeight={(contentHeightPx) => {
                                    const needed = Math.min(
                                      2.5,
                                      Math.max(0.12, (contentHeightPx + 6) / Math.max(1, pageRenderHeight))
                                    );
                                    if (Math.abs(needed - layer.h) > 0.008) {
                                      onUpdateLayer(layer.id, { h: needed });
                                    }
                                  }}
                                />
                              ) : layer.elementKind === 'mockup' && layer.mockup ? (
                                layer.mockup.mode === 'photo' && layer.mockup.basePhotoSrc ? (
                                  <PhotoMockupView mockup={layer.mockup} />
                                ) : (
                                  <div
                                    className="h-full w-full [&>svg]:h-full [&>svg]:w-full"
                                    style={{
                                      transform:
                                        layer.mockup.tiltX || layer.mockup.tiltY
                                          ? `perspective(900px) rotateX(${layer.mockup.tiltY ?? 0}deg) rotateY(${layer.mockup.tiltX ?? 0}deg)`
                                          : undefined,
                                    }}
                                    dangerouslySetInnerHTML={{
                                      __html: renderMockupToSvg(layer.mockup, { idSuffix: layer.id }).svg,
                                    }}
                                  />
                                )
                              ) : art ? (
                                <div
                                  className="h-full w-full [&>svg]:h-full [&>svg]:w-full"
                                  dangerouslySetInnerHTML={{
                                    __html: elementMarkup({
                                      id: layer.id,
                                      type: layer.elementType === 'sticker' ? 'sticker' : 'shape',
                                      name: layer.name,
                                      key: layer.elementKey || '',
                                      x: 0,
                                      y: 0,
                                      size: 100,
                                      color: layer.color,
                                      rotation: 0,
                                      opacity: 1,
                                      kind: layer.elementKind,
                                      chart: layer.chart,
                                      grid: layer.grid,
                                      form: layer.form,
                                      sheet: layer.sheet,
                                      mockup: layer.mockup,
                                      audio: layer.audio,
                                    }),
                                  }}
                                />
                              ) : layer.elementType === 'signature' && layer.path ? (
                                <svg
                                  viewBox={layer.signatureViewBox || '0 0 240 100'}
                                  preserveAspectRatio="xMidYMid meet"
                                  className="h-full w-full overflow-visible"
                                >
                                  <path
                                    d={layer.path}
                                    fill="none"
                                    stroke={layer.color}
                                    strokeWidth={layer.strokeWidth || 3}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              ) : (layer.path || preset?.path) ? (
                                <svg
                                  viewBox="0 0 24 24"
                                  preserveAspectRatio="none"
                                  className="h-full w-full overflow-visible"
                                  style={{
                                    filter: layer.glow
                                      ? `drop-shadow(0 0 10px ${layer.color})`
                                      : layer.shadow
                                        ? 'drop-shadow(0 4px 10px rgba(0,0,0,0.45))'
                                        : undefined,
                                  }}
                                >
                                  <path
                                    d={layer.path || preset?.path}
                                    fill={layer.color}
                                    stroke={layer.strokeWidth ? layer.strokeColor || '#ffffff' : undefined}
                                    strokeWidth={
                                      layer.strokeWidth
                                        ? (layer.strokeWidth * 24) / Math.max(40, layer.w * pageSize.width)
                                        : undefined
                                    }
                                  />
                                </svg>
                              ) : null}
                            </div>
                          )}

                          {layer.kind === 'text' && (
                            <div
                              className={`flex h-full w-full flex-col justify-center ${
                                isInlineEditing || (layer.depth && layer.depth > 0)
                                  ? 'overflow-visible'
                                  : 'overflow-hidden'
                              }`}
                              style={{
                                backgroundColor:
                                  layer.bgPill && layer.bgPill !== 'none'
                                    ? resolveTextBgPillColor(layer.bgPill)
                                    : undefined,
                                padding:
                                  layer.bgPill && layer.bgPill !== 'none'
                                    ? `${10 * visualScale * zoom}px ${14 * visualScale * zoom}px`
                                    : undefined,
                                borderRadius: layer.isStickyNote
                                  ? `${10 * visualScale * zoom}px`
                                  : `${(layer.borderRadius ?? 12) * visualScale * zoom}px`,
                                boxShadow: layer.isStickyNote
                                  ? `0 ${8 * visualScale * zoom}px ${22 * visualScale * zoom}px rgba(0,0,0,0.28)`
                                  : undefined,
                                border:
                                  layer.bgPill && layer.bgPill !== 'none' && layer.strokeWidth && layer.strokeColor
                                    ? `${Math.max(1, layer.strokeWidth * visualScale * zoom)}px solid ${layer.strokeColor}`
                                    : undefined,
                              }}
                            >
                              {isInlineEditing ? (
                                <textarea
                                  autoFocus
                                  value={layer.text || ''}
                                  rows={Math.max(1, (layer.text || '').split('\n').length)}
                                  onChange={(e) => {
                                    onUpdateLayer(layer.id, { text: e.target.value });
                                    const neededPx = e.currentTarget.scrollHeight;
                                    const currentBoxPx = layer.h * pageRenderHeight;
                                    if (neededPx > currentBoxPx + 4) {
                                      const neededNorm = Math.max(layer.h, (neededPx + 8) / Math.max(1, pageRenderHeight));
                                      if (docMode === 'auto' && onTextAutoGrow) {
                                        onTextAutoGrow(layer.id, neededNorm);
                                      } else {
                                        onUpdateLayer(layer.id, { h: neededNorm });
                                      }
                                    }
                                  }}
                                  onBlur={() => onStartInlineEdit(null)}
                                  onPointerDown={(e) => e.stopPropagation()}
                                  className="studio-no-focus-ring min-h-full w-full resize-none bg-transparent outline-none"
                                  style={{
                                    color: layer.gradientFill ? 'transparent' : layer.color,
                                    backgroundImage: layer.gradientFill,
                                    backgroundClip: layer.gradientFill ? 'text' : undefined,
                                    WebkitBackgroundClip: layer.gradientFill ? 'text' : undefined,
                                    fontFamily: fontCss,
                                    fontWeight: layer.fontWeight || (layer.bold ? '700' : '400'),
                                    fontStyle: layer.italic ? 'italic' : 'normal',
                                    textDecoration:
                                      [
                                        layer.underline ? 'underline' : '',
                                        layer.strikethrough ? 'line-through' : '',
                                      ]
                                        .filter(Boolean)
                                        .join(' ') || 'none',
                                    fontSize: `${Math.max(8, (layer.fontSize || 48) * visualScale * zoom)}px`,
                                    letterSpacing: layer.letterSpacing
                                      ? `${layer.letterSpacing * visualScale * zoom}px`
                                      : undefined,
                                    lineHeight: layer.lineHeight || 1.15,
                                    textAlign: layer.align || 'center',
                                  }}
                                />
                              ) : (() => {
                                const scalePx = visualScale * zoom;
                                const isHollow = Boolean(layer.hollowFace);
                                const useStackedDepth = needsStackedDomDepth(layer);
                                const stackedSteps = useStackedDepth
                                  ? computeDepthSteps(layer, scalePx)
                                  : [];
                                const isCurvedSingleLine = Boolean(
                                  layer.textCurve &&
                                    !resolveDynamicText(layer, idx, pages.length).includes('\n')
                                );
                                const textValue = resolveDynamicText(layer, idx, pages.length);
                                const hasStroke = Boolean(
                                  (!layer.bgPill || layer.bgPill === 'none') &&
                                    ((layer.strokeWidth && layer.strokeColor) || isHollow)
                                );
                                const resolvedStrokeWidth = Math.max(
                                  1,
                                  (layer.strokeWidth || 1.5) * scalePx
                                );
                                const resolvedStrokeColor = layer.strokeColor || layer.color || '#ffffff';
                                const baseShadows =
                                  !useStackedDepth && !isCurvedSingleLine
                                    ? buildDepthCssShadows(
                                        {
                                          ...layer,
                                          depthColor:
                                            layer.depthColor || shadeColor(layer.color, -0.55),
                                        },
                                        scalePx
                                      )
                                    : [];
                                const effectShadow = layer.textShadow
                                  ? layer.textShadow
                                  : layer.glow
                                    ? `0 0 18px ${layer.color}`
                                    : layer.shadow
                                      ? '0 4px 12px rgba(0,0,0,0.72)'
                                      : '';
                                const combinedTextShadow =
                                  [...baseShadows, effectShadow].filter(Boolean).join(', ') ||
                                  undefined;

                                const sharedTypeStyle: React.CSSProperties = {
                                  fontFamily: fontCss,
                                  fontWeight: layer.fontWeight || (layer.bold ? '700' : '400'),
                                  fontStyle: layer.italic ? 'italic' : 'normal',
                                  fontSize: `${Math.max(8, (layer.fontSize || 48) * scalePx)}px`,
                                  letterSpacing: layer.letterSpacing
                                    ? `${layer.letterSpacing * scalePx}px`
                                    : undefined,
                                  lineHeight: layer.lineHeight || 1.15,
                                  textAlign: layer.align || 'center',
                                };

                                const curvedDepthSteps =
                                  isCurvedSingleLine && layer.depth && layer.depth > 0
                                    ? computeDepthSteps(
                                        {
                                          ...layer,
                                          depthColor:
                                            layer.depthColor || shadeColor(layer.color, -0.55),
                                        },
                                        scalePx
                                      )
                                    : [];

                                return (
                                  <div className="relative w-full">
                                    {useStackedDepth &&
                                      !isCurvedSingleLine &&
                                      stackedSteps.map((step, sIdx) => (
                                        <div
                                          key={`depth-step-${sIdx}`}
                                          aria-hidden="true"
                                          className="pointer-events-none absolute inset-0 w-full select-none whitespace-pre-wrap break-words"
                                          style={{
                                            ...sharedTypeStyle,
                                            transform: `translate(${step.dx.toFixed(2)}px, ${step.dy.toFixed(2)}px)`,
                                            color: step.outlineOnly ? 'transparent' : step.cssColor,
                                            opacity: step.outlineOnly ? step.alpha : 1,
                                            WebkitTextStroke: step.outlineOnly
                                              ? `${(step.strokeWidth || 1.25).toFixed(2)}px ${step.color}`
                                              : undefined,
                                          }}
                                        >
                                          {textValue}
                                        </div>
                                      ))}
                                    <div
                                      className="relative w-full whitespace-pre-wrap break-words"
                                      style={{
                                        ...sharedTypeStyle,
                                        color: isHollow
                                          ? 'transparent'
                                          : layer.gradientFill
                                            ? 'transparent'
                                            : layer.color,
                                        backgroundImage: isHollow ? undefined : layer.gradientFill,
                                        backgroundClip:
                                          !isHollow && layer.gradientFill ? 'text' : undefined,
                                        WebkitBackgroundClip:
                                          !isHollow && layer.gradientFill ? 'text' : undefined,
                                        textDecoration:
                                          [
                                            layer.underline ? 'underline' : '',
                                            layer.strikethrough ? 'line-through' : '',
                                          ]
                                            .filter(Boolean)
                                            .join(' ') || 'none',
                                        WebkitTextStroke: hasStroke
                                          ? `${resolvedStrokeWidth}px ${resolvedStrokeColor}`
                                          : undefined,
                                        textShadow: isHollow ? effectShadow || undefined : combinedTextShadow,
                                      }}
                                    >
                                      {isCurvedSingleLine ? (
                                        <span
                                          className="relative block h-full w-full"
                                          aria-label={textValue}
                                        >
                                          {Array.from(textValue).map((glyph, glyphIndex, all) => {
                                            const amount = layer.textCurve || 0;
                                            const angle =
                                              all.length <= 1
                                                ? 0
                                                : -amount / 2 +
                                                  (amount * glyphIndex) / (all.length - 1);
                                            const radius =
                                              getTextCurveRadius(
                                                amount,
                                                layer.w * pageSize.width * scalePx,
                                                18
                                              ) ?? 18;
                                            return (
                                              <span
                                                key={`${glyphIndex}-${glyph}`}
                                                aria-hidden="true"
                                                className="absolute left-1/2 top-1/2 inline-block"
                                                style={{
                                                  transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(${-radius}px) rotate(${-angle}deg)`,
                                                  whiteSpace: 'pre',
                                                  fontSize: `${Math.max(8, (layer.fontSize || 48) * scalePx)}px`,
                                                  color: isHollow
                                                    ? 'transparent'
                                                    : layer.gradientFill
                                                      ? 'transparent'
                                                      : layer.color,
                                                  backgroundImage: isHollow
                                                    ? undefined
                                                    : layer.gradientFill,
                                                  backgroundClip:
                                                    !isHollow && layer.gradientFill
                                                      ? 'text'
                                                      : undefined,
                                                  WebkitBackgroundClip:
                                                    !isHollow && layer.gradientFill
                                                      ? 'text'
                                                      : undefined,
                                                  WebkitTextStroke: hasStroke
                                                    ? `${resolvedStrokeWidth}px ${resolvedStrokeColor}`
                                                    : undefined,
                                                  textShadow:
                                                    curvedDepthSteps.length > 0
                                                      ? [...curvedDepthSteps]
                                                          .reverse()
                                                          .map(
                                                            (s) =>
                                                              `${s.dx.toFixed(2)}px ${s.dy.toFixed(2)}px 0 ${s.cssColor}`
                                                          )
                                                          .join(', ')
                                                      : undefined,
                                                }}
                                              >
                                                {glyph === ' ' ? '\u00a0' : glyph}
                                              </span>
                                            );
                                          })}
                                        </span>
                                      ) : (
                                        textValue
                                      )}
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* MARQUEE SELECTION BOX */}
                {marqueeRect && marqueeRect.pageIdx === idx && (
                  <div
                    className="pointer-events-none absolute z-[940] border border-[#0099ff] bg-[#0099ff]/15"
                    style={{
                      left: `${marqueeRect.rect.x * 100}%`,
                      top: `${marqueeRect.rect.y * 100}%`,
                      width: `${marqueeRect.rect.w * 100}%`,
                      height: `${marqueeRect.rect.h * 100}%`,
                    }}
                  />
                )}

                {/* SELECTION OVERLAY BOX (Outside overflow-hidden layer viewport so border stays visible even off-canvas!) */}
                {selectionBounds && (() => {
                  const firstSel = activePageLayers[0];
                  const isInteractiveContainer =
                    activePageLayers.length === 1 &&
                    firstSel &&
                    (firstSel.kind === 'table' ||
                      firstSel.kind === 'collage' ||
                      (firstSel.kind === 'element' &&
                        (firstSel.elementKind === 'sheet' || firstSel.elementKind === 'form')));
                  return (
                  <div
                    onPointerDown={(e) => {
                      if (
                        firstSel &&
                        !isInteractiveContainer &&
                        !inlineEditId &&
                        !allLocked
                      ) {
                        beginMove(e, firstSel, idx);
                      }
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (singleSelected && mode === 'editing' && !singleSelected.locked) {
                        if (singleSelected.kind === 'text') {
                          onStartInlineEdit(singleSelected.id);
                        } else if (singleSelected.kind === 'image') {
                          onStartCrop(singleSelected.id);
                        }
                      }
                    }}
                    style={{
                      left: `${selectionBounds.x * 100}%`,
                      top: `${selectionBounds.y * 100}%`,
                      width: `${selectionBounds.w * 100}%`,
                      height: `${selectionBounds.h * 100}%`,
                      transform: singleSelected?.rotation
                        ? `rotate(${singleSelected.rotation}deg)`
                        : undefined,
                    }}
                    className={`absolute z-[950] ring-[1.5px] ring-[#0099ff] ${
                      isInteractiveContainer || inlineEditId
                        ? 'pointer-events-none'
                        : allLocked
                          ? 'pointer-events-auto cursor-default'
                          : 'pointer-events-auto cursor-move'
                    }`}
                  >
                    {/* Table active column `...` & row `⋮` pills rendered in z-[950] overlay so menus stay ABOVE handles and blue border */}
                    {mode === 'editing' &&
                      !allLocked &&
                      singleSelected?.kind === 'table' &&
                      singleSelected.table && (
                        <TableSelectionControls
                          table={singleSelected.table}
                          selectionRange={tableSelection}
                          onSelectRange={onSelectTableRange}
                          onDeleteTable={onDeleteSelected}
                          onMenuOpenChange={setTableAxisMenuOpen}
                          onUpdateTable={(nextTable, meta) => {
                            if (
                              nextTable.rows !== singleSelected.table!.rows ||
                              nextTable.cols !== singleSelected.table!.cols
                            ) {
                              const nextBounds = scaleTableLayerGeometry(
                                singleSelected.w,
                                singleSelected.h,
                                singleSelected.table!.rows,
                                singleSelected.table!.cols,
                                nextTable.rows,
                                nextTable.cols,
                                meta?.rowScale,
                                meta?.colScale
                              );
                              onUpdateLayer(singleSelected.id, { table: nextTable, ...nextBounds });
                            } else {
                              onUpdateLayer(singleSelected.id, { table: nextTable });
                            }
                          }}
                        />
                      )}

                    {/* Floating Quick-Action Pill (cleanly lifted above table column pill; hidden while toolbar/axis menu open) */}
                    {!hideSelectionPill && !tableAxisMenuOpen && (
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        className={`pointer-events-auto absolute z-[990] flex select-none items-center gap-0.5 rounded-full border border-[#303036] bg-[#16161a]/95 px-1 py-0.5 text-white backdrop-blur-md ${
                          pillFlippedToBottom
                            ? rotateFlippedToTop
                              ? 'top-[calc(100%+8px)]'
                              : 'top-[calc(100%+36px)]'
                            : pillNearTopInside
                              ? 'top-2'
                              : singleSelected?.kind === 'table'
                                ? rotateFlippedToTop
                                  ? '-top-[92px]'
                                  : '-top-[70px]'
                                : rotateFlippedToTop
                                  ? '-top-16'
                                  : '-top-9'
                        } ${
                          alignPillLeft
                            ? 'left-0'
                            : alignPillRight
                              ? 'right-0'
                              : 'left-1/2 -translate-x-1/2'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onAddCommentAt(
                              page.id,
                              Math.min(96, Math.max(4, (selectionBounds.x + selectionBounds.w / 2) * 100)),
                              Math.min(96, Math.max(4, selectionBounds.y * 100)),
                              singleSelected?.id
                            )
                          }
                          title="Add comment"
                          className="grid h-6 w-6 cursor-pointer place-items-center rounded-full text-[#cccccc] transition-colors hover:bg-[#1c1c1c] hover:text-[#0099ff] active:scale-[0.95]"
                        >
                          <MessageSquarePlus size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onBeginHistoryStep();
                            onBatchUpdateLayers(
                              activePageLayers.map((l) => ({
                                id: l.id,
                                changes: { locked: !allLocked },
                              }))
                            );
                          }}
                          title={allLocked ? 'Unlock' : 'Lock'}
                          className={`grid h-6 w-6 cursor-pointer place-items-center rounded-full transition-colors hover:bg-[#1c1c1c] active:scale-[0.95] ${
                            allLocked ? 'text-[#0099ff]' : 'text-[#cccccc] hover:text-white'
                          }`}
                        >
                          {allLocked ? <Lock size={12} /> : <LockOpen size={12} />}
                        </button>
                        <button
                          type="button"
                          onClick={onDuplicateSelected}
                          title="Duplicate"
                          className="grid h-6 w-6 cursor-pointer place-items-center rounded-full text-[#cccccc] transition-colors hover:bg-[#1c1c1c] hover:text-white active:scale-[0.95]"
                        >
                          <Copy size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={onDeleteSelected}
                          disabled={allLocked}
                          title={allLocked ? 'Unlock to delete' : 'Delete'}
                          aria-label="Delete selected"
                          className="grid h-6 w-6 cursor-pointer place-items-center rounded-full text-[#cccccc] transition-colors hover:bg-red-500/20 hover:text-red-400 active:scale-[0.95] disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Trash2 size={12} />
                        </button>
                        {singleSelected && (
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => setMoreMenuOpen((v) => !v)}
                              title="More actions"
                              className={`grid h-6 w-6 cursor-pointer place-items-center rounded-full transition-colors active:scale-[0.95] ${
                                moreMenuOpen
                                  ? 'bg-[#0099ff]/20 text-[#0099ff]'
                                  : 'text-[#cccccc] hover:bg-[#1c1c1c] hover:text-white'
                              }`}
                            >
                              <MoreHorizontal size={12} />
                            </button>
                            {moreMenuOpen && (
                              <div
                                className={`absolute z-[995] w-44 select-none rounded-[12px] border border-[#303036] bg-[#16161a] p-1 text-[11px] ${
                                  pillFlippedToBottom
                                    ? 'studio-popover-up bottom-7 origin-bottom'
                                    : 'studio-popover top-7 origin-top'
                                } ${alignPillRight ? 'right-0' : 'left-0'}`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMoreMenuOpen(false);
                                    onReorderLayer(singleSelected.id, 'forward');
                                  }}
                                  className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
                                >
                                  <ArrowUp size={12} /> Bring forward
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMoreMenuOpen(false);
                                    onReorderLayer(singleSelected.id, 'backward');
                                  }}
                                  className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
                                >
                                  <ArrowDown size={12} /> Send backward
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMoreMenuOpen(false);
                                    onReorderLayer(singleSelected.id, 'front');
                                  }}
                                  className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
                                >
                                  <ArrowUpToLine size={12} /> Bring to front
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMoreMenuOpen(false);
                                    onReorderLayer(singleSelected.id, 'back');
                                  }}
                                  className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
                                >
                                  <ArrowDownToLine size={12} /> Send to back
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMoreMenuOpen(false);
                                    onOpenPosition();
                                  }}
                                  className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left text-[#0099ff] hover:bg-[#1c1c1c]"
                                >
                                  <Layers size={12} /> Position &amp; Layers
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {!allLocked && !inlineEditId && (
                      <>
                        {/* 4 Circular Corner Handles */}
                        {(
                          [
                            { dir: 'nw' as const, cls: '-left-1.5 -top-1.5 cursor-nwse-resize' },
                            { dir: 'ne' as const, cls: '-right-1.5 -top-1.5 cursor-nesw-resize' },
                            { dir: 'sw' as const, cls: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
                            { dir: 'se' as const, cls: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
                          ]
                        ).map((h) => (
                          <div
                            key={h.dir}
                            onPointerDown={(e) =>
                              beginBoxResize(e, page, activePageLayers, selectionBounds, h.dir)
                            }
                            className={`pointer-events-auto absolute h-3 w-3 rounded-full border-2 border-[#0099ff] bg-white shadow ${h.cls}`}
                          />
                        ))}

                        {/* 4 Edge Pill Handles */}
                        <div
                          onPointerDown={(e) =>
                            beginBoxResize(e, page, activePageLayers, selectionBounds, 'n')
                          }
                          className="pointer-events-auto absolute -top-1 left-1/2 h-1.5 w-4 -translate-x-1/2 cursor-ns-resize rounded-full border border-[#0099ff] bg-white"
                        />
                        <div
                          onPointerDown={(e) =>
                            beginBoxResize(e, page, activePageLayers, selectionBounds, 's')
                          }
                          className="pointer-events-auto absolute -bottom-1 left-1/2 h-1.5 w-4 -translate-x-1/2 cursor-ns-resize rounded-full border border-[#0099ff] bg-white"
                        />
                        <div
                          onPointerDown={(e) =>
                            beginBoxResize(e, page, activePageLayers, selectionBounds, 'w')
                          }
                          className="pointer-events-auto absolute -left-1 top-1/2 h-4 w-1.5 -translate-y-1/2 cursor-ew-resize rounded-full border border-[#0099ff] bg-white"
                        />
                        <div
                          onPointerDown={(e) =>
                            beginBoxResize(e, page, activePageLayers, selectionBounds, 'e')
                          }
                          className="pointer-events-auto absolute -right-1 top-1/2 h-4 w-1.5 -translate-y-1/2 cursor-ew-resize rounded-full border border-[#0099ff] bg-white"
                        />

                        {/* Rotate & Move Handle Pair (automatically flips above box when near bottom edge!) */}
                        <div
                          className={`pointer-events-auto absolute left-1/2 flex -translate-x-1/2 items-center gap-1.5 ${
                            rotateFlippedToTop
                              ? '-top-9'
                              : pillNearTopInside
                                ? 'bottom-2'
                                : '-bottom-8'
                          }`}
                        >
                          <button
                            type="button"
                            onPointerDown={(e) =>
                              beginBoxRotate(e, activePageLayers, selectionBounds, rotateFlippedToTop)
                            }
                            title="Drag to rotate"
                            className="grid h-6 w-6 cursor-grab place-items-center rounded-full border border-[#303036] bg-[#16161a] text-white transition-colors hover:border-[#0099ff] hover:bg-[#0099ff] hover:text-black"
                          >
                            <RotateCw size={11} />
                          </button>
                          <div
                            onPointerDown={(e) =>
                              activePageLayers[0] && beginMove(e, activePageLayers[0], idx)
                            }
                            title="Drag to move"
                            className="grid h-6 w-6 cursor-move place-items-center rounded-full border border-[#303036] bg-[#16161a] text-[#d4d4dc] transition-colors hover:border-[#0099ff] hover:text-white"
                          >
                            <Move size={11} />
                          </div>
                        </div>

                        {liveAngle !== null && (
                          <span
                            className={`pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-full bg-[#090909] px-2 py-0.5 text-[10px] font-semibold text-white ring-1 ring-[#262626] ${
                              rotateFlippedToTop ? '-top-16' : '-bottom-[54px]'
                            }`}
                          >
                            {liveAngle}°
                          </span>
                        )}
                      </>
                    )}
                  </div>
                  );
                })()}

                {/* Freehand Brush Capture Surface */}
                {isBrushActive && isCurrentPage && (
                  <div
                    className="absolute inset-0 z-[980]"
                    style={{
                      touchAction: 'none',
                      cursor: activeDrawTool === 'eraser' ? ERASER_CURSOR : PENCIL_CURSOR,
                    }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      const rect = e.currentTarget.getBoundingClientRect();
                      const pt = {
                        x: ((e.clientX - rect.left) / rect.width) * 100,
                        y: ((e.clientY - rect.top) / rect.height) * 100,
                      };
                      e.currentTarget.setPointerCapture(e.pointerId);
                      if (activeDrawTool === 'eraser') {
                        onEraseStrokeAt(pt);
                        return;
                      }
                      setLiveStroke([pt]);
                    }}
                    onPointerMove={(e) => {
                      if (e.buttons !== 1) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const pt = {
                        x: ((e.clientX - rect.left) / rect.width) * 100,
                        y: ((e.clientY - rect.top) / rect.height) * 100,
                      };
                      if (activeDrawTool === 'eraser') {
                        onEraseStrokeAt(pt);
                        return;
                      }
                      setLiveStroke((prev) => (prev ? [...prev, pt] : [pt]));
                    }}
                    onPointerUp={() => {
                      if (liveStroke && liveStroke.length > 1) onCommitStroke(liveStroke);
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
                          stroke={brushColor}
                          strokeWidth={Math.max(
                            0.25,
                            (brushWidth / 8) *
                              (BRUSHES.find((b) => b.id === activeDrawTool)?.widthScale || 1)
                          )}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          vectorEffect="non-scaling-stroke"
                        />
                      </svg>
                    )}
                  </div>
                )}

                {/* Comment Pins Overlay */}
                {(showCommentPins || mode === 'commenting') &&
                  pageComments.map((comment, cIdx) => {
                    const isActive = activeCommentId === comment.id;
                    return (
                      <button
                        key={comment.id}
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectComment(comment.id);
                        }}
                        title={`${comment.author}: ${comment.text}`}
                        style={{ left: `${comment.x}%`, top: `${comment.y}%` }}
                        className={`absolute z-[990] grid h-6 w-6 -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full border-2 text-[10px] font-bold shadow-lg transition-transform hover:scale-110 ${
                          comment.resolved
                            ? 'border-[#22c55e] bg-[#141414] text-[#22c55e]'
                            : isActive
                              ? 'scale-110 border-white bg-[#0099ff] text-black'
                              : 'border-[#090909] bg-[#0099ff] text-black'
                        }`}
                      >
                        {cIdx + 1}
                      </button>
                    );
                  })}

                {/* Empty Page Prompt (Text-first; double-click anywhere to type instead of forcing image upload) */}
                {page.layers.filter((l) => l.visible !== false).length === 0 && mode === 'editing' && (
                  <div
                    className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6 text-center"
                    style={{ color: getContrastInk(page.background) }}
                  >
                    <p className="text-[13px] font-medium opacity-45">
                      Double-click anywhere to start typing, or press <kbd className="rounded border border-current/25 px-1.5 py-0.5 font-mono text-[11px]">T</kbd>
                    </p>
                    <div className="pointer-events-auto mt-3 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onCreateTextAt?.(0.14, 0.36);
                        }}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-current/20 bg-current/[0.06] px-3.5 text-[11.5px] font-medium opacity-75 transition hover:opacity-100 active:scale-[0.97]"
                      >
                        <Plus size={13} />
                        <span>Add text</span>
                      </button>
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onTriggerUpload();
                        }}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-current/15 px-3.5 text-[11.5px] font-medium opacity-60 transition hover:opacity-100 active:scale-[0.97]"
                      >
                        <ImageIcon size={13} />
                        <span>Upload image</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {pageFlow === 'vertical' && mode === 'editing' && (
          <button
            type="button"
            onClick={onAddPage}
            style={{ width: `${renderWidth}px`, minWidth: '220px' }}
            className="flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-dashed border-[#262626] bg-[#141414] text-[12.5px] font-medium text-[#cccccc] transition-[border-color,background-color,color] duration-150 hover:border-[#0099ff] hover:bg-[#1c1c1c] hover:text-white active:scale-[0.99]"
          >
            <Plus size={15} />
            <span>Add page</span>
          </button>
        )}
      </div>

      {/* RIGHT-CLICK CONTEXT MENU */}
      {contextMenu && mode === 'editing' && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            left: `${Math.min(contextMenu.x, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 210)}px`,
            top: `${Math.min(contextMenu.y, (typeof window !== 'undefined' ? window.innerHeight : 800) - 290)}px`,
          }}
          className="studio-popover origin-top-left fixed z-[1000] w-48 select-none space-y-0.5 rounded-[13px] border border-[#303036] bg-[#16161a]/98 p-1.5 text-[11.5px] text-white backdrop-blur-xl"
        >
          {ctxLayer ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  onDuplicateSelected();
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded-[8px] px-2.5 py-1.5 hover:bg-[#1c1c1c]"
              >
                <span className="flex items-center gap-2"><Copy size={12} /> Duplicate</span>
                <kbd className="text-[10px] text-[#666]">Ctrl+D</kbd>
              </button>
              {onToggleStyleCopy && (
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    onToggleStyleCopy();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 hover:bg-[#1c1c1c]"
                >
                  <PaintRoller size={12} /> Copy style
                </button>
              )}
              {selectedIds.length > 1 && onGroupSelected && (
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    onGroupSelected();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-[#0099ff] hover:bg-[#1c1c1c]"
                >
                  <Group size={12} /> Group layers
                </button>
              )}
              {ctxLayer.groupId && onUngroupSelected && (
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    onUngroupSelected();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-[#0099ff] hover:bg-[#1c1c1c]"
                >
                  <Ungroup size={12} /> Ungroup
                </button>
              )}
              <div className="my-1 h-px bg-[#262626]" />
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  onReorderLayer(ctxLayer.id, 'forward');
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 hover:bg-[#1c1c1c]"
              >
                <ArrowUp size={12} /> Bring forward
              </button>
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  onReorderLayer(ctxLayer.id, 'backward');
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 hover:bg-[#1c1c1c]"
              >
                <ArrowDown size={12} /> Send backward
              </button>
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  onReorderLayer(ctxLayer.id, 'front');
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 hover:bg-[#1c1c1c]"
              >
                <ArrowUpToLine size={12} /> Bring to front
              </button>
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  onReorderLayer(ctxLayer.id, 'back');
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 hover:bg-[#1c1c1c]"
              >
                <ArrowDownToLine size={12} /> Send to back
              </button>
              <div className="my-1 h-px bg-[#262626]" />
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  onBeginHistoryStep();
                  onUpdateLayer(ctxLayer.id, { locked: !ctxLayer.locked });
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 hover:bg-[#1c1c1c]"
              >
                {ctxLayer.locked ? <LockOpen size={12} /> : <Lock size={12} />}
                <span>{ctxLayer.locked ? 'Unlock' : 'Lock'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  onOpenPosition();
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-[#0099ff] hover:bg-[#1c1c1c]"
              >
                <Layers size={12} /> Position &amp; Layers
              </button>
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  onDeleteSelected();
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded-[8px] px-2.5 py-1.5 text-[#ff5577] hover:bg-[#ff5577]/15"
              >
                <span className="flex items-center gap-2"><Trash2 size={12} /> Delete</span>
                <kbd className="text-[10px] text-[#ff5577]/70">Del</kbd>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  onTriggerUpload();
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 hover:bg-[#1c1c1c]"
              >
                <ImageIcon size={12} /> Upload image
              </button>
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  onAddPage();
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 hover:bg-[#1c1c1c]"
              >
                <FilePlus2 size={12} /> Add new page
              </button>
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  onOpenPosition();
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-[#0099ff] hover:bg-[#1c1c1c]"
              >
                <Layers size={12} /> View Layers
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
