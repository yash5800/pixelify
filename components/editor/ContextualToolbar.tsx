'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { resolveMigratedAssetUrl } from '@/lib/studioAssetsCdn';
import { createPortal } from 'react-dom';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  BarChart3,
  Bold,
  Box,
  ChevronRight,
  ClipboardList,
  Copy,
  Crop,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  Grid3x3,
  Group,
  ImagePlus,
  Italic,
  Layers,
  LayoutGrid,
  Lock,
  LockOpen,
  MessageSquarePlus,
  MoreHorizontal,
  PaintRoller,
  Plus,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Strikethrough,
  Table2,
  Trash2,
  Underline,
  Ungroup,
  X,
} from 'lucide-react';
import {
  COLOR_PALETTE,
  type FontPreset,
} from '@/components/bgremove/DesignAssets';
import {
  FontSizeControl,
  ModernFontPicker,
} from '@/components/bgremove/ModernDesignControls';
import type { ElementAnimation } from '@/components/bgremove/elementSpecs';
import {
  BADGE_FONT_PAIRINGS,
  BADGE_STYLES,
  buildBadgeSvgString,
  getBadgeStyle,
} from '@/lib/studioBadges';
import {
  addTableCol,
  addTableRow,
  applyImageFilterPreset,
  buildImageFilterCss,
  cellKey,
  DEFAULT_IMAGE_FILTERS,
  deleteTableCol,
  deleteTableRow,
  equalizeTableSizes,
  getVignetteIntensity,
  IMAGE_FILTER_PRESETS,
  isSlotLayer,
  mergeTableCells,
  moveTableCol,
  moveTableRow,
  scaleTableLayerGeometry,
  unmergeTableCells,
  type StudioLayer,
  type StudioTableData,
  type TableBorderPreset,
  type TableCellData,
} from '@/lib/studioTypes';
import {
  getAnimatedIconColorCapabilities,
  getCachedKineticonDef,
  getCachedKubaiIconData,
  loadKineticonDef,
  loadKubaiIconData,
} from '@/lib/animatedIcons';
import { extractSvgPaletteColors, loadShapePack, type ShapePackKey } from '@/lib/studioShapes';
import { CHART_TYPE_CATALOG } from '@/lib/studioCharts';
import { COLLAGE_LAYOUT_PRESETS, changeCollageLayout } from '@/lib/studioCollageGrids';
import type { TableSelectionRange } from './TableElement';

interface ContextualToolbarProps {
  layer: StudioLayer;
  multiSelectionCount: number;
  hasGroup: boolean;
  fonts: FontPreset[];
  isStyleCopyActive: boolean;
  backgroundRemovalRunning: boolean;
  tableSelection: TableSelectionRange | null;
  onBeginHistoryStep?: () => void;
  onPopoverChange?: (isOpen: boolean) => void;
  onUpdate: (changes: Partial<StudioLayer>) => void;
  onStartInlineEdit: () => void;
  onUploadFontClick: () => void;
  onDeleteCustomFont: (fontId: string) => void;
  onOpenPosition: () => void;
  onOpenFontDrawer?: () => void;
  onOpenColorDrawer?: (target: 'text' | 'fill' | 'bg' | 'stroke') => void;
  onOpenAnimateDrawer?: () => void;
  onOpenEffectsDrawer?: () => void;
  onToggleStyleCopy: () => void;
  onGroupSelected: () => void;
  onUngroupSelected: () => void;
  onReplaceImage: () => void;
  onResetSlot: () => void;
  onRemoveBg: () => void;
  onOpenAiTool: (tool: 'upscaler' | 'face-enhancer' | 'object-remover' | 'photo-colorizer') => void;
  onOpenPixelEraser: () => void;
  onOpenCrop: () => void;
  onOpenChartEditor?: () => void;
  onOpenSheetEditor?: () => void;
  onOpenFormEditor?: () => void;
  onOpenMockupEditor?: () => void;
  onOpenCollageEditor?: () => void;
  onOpenDataTableEditor?: () => void;
  onConvertTableToSheet?: () => void;
  is3DRotating?: boolean;
  onToggle3DRotate?: () => void;
  isModel3DStudioOpen?: boolean;
  onOpenModel3DStudio?: () => void;
  onCloseModel3DStudio?: () => void;
  isToolbarRailOpen?: boolean;
  onOpenToolbarRail?: () => void;
  onCloseToolbarRail?: () => void;
  onDuplicate?: () => void;
  onToggleLock?: () => void;
  onAddComment?: () => void;
  onReorderLayer?: (direction: 'forward' | 'backward' | 'front' | 'back') => void;
  onDelete: () => void;
}

type PopoverId =
  | 'color'
  | 'iconStyle'
  | 'shapeStyle'
  | 'bgPill'
  | 'spacing'
  | 'stroke'
  | 'opacity'
  | 'effects'
  | 'animate'
  | 'flip'
  | 'adjust'
  | 'tilt'
  | 'model3dAngle'
  | 'model3dStyle'
  | 'lineStyle'
  | 'tableFill'
  | 'tableBorders'
  | 'tableSpacing'
  | 'tableTheme'
  | 'tableMenu'
  | 'chartType'
  | 'slotFrame'
  | 'collageLayout'
  | 'collageSpacing'
  | 'badgeDesign'
  | 'more'
  | null;

const POPOVER_TITLES: Record<Exclude<PopoverId, null | 'more'>, string> = {
  color: 'Color',
  iconStyle: 'Icon Style',
  shapeStyle: 'Shape Style',
  bgPill: 'Background Pill',
  spacing: 'Spacing',
  stroke: 'Border & Corners',
  opacity: 'Transparency',
  effects: 'Effects',
  animate: 'Animate',
  flip: 'Flip',
  adjust: 'Adjust Image',
  tilt: '2.5D Tilt',
  model3dAngle: '3D Angle',
  model3dStyle: '3D Style',
  lineStyle: 'Line Style',
  tableFill: 'Table Fill',
  tableBorders: 'Table Borders',
  tableSpacing: 'Table Spacing',
  tableTheme: 'Table Theme',
  tableMenu: 'Table Actions',
  chartType: 'Chart Type',
  slotFrame: 'Photo Frame',
  collageLayout: 'Collage Layout',
  collageSpacing: 'Collage Spacing',
  badgeDesign: 'Badge Design',
};

const ANIMATIONS: { id: ElementAnimation | 'none'; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'fade', label: 'Fade' },
  { id: 'float', label: 'Float' },
  { id: 'pulse', label: 'Pulse' },
  { id: 'spin', label: 'Spin' },
  { id: 'bounce', label: 'Bounce' },
  { id: 'slide', label: 'Slide' },
  { id: 'blink', label: 'Blink' },
];

const BORDER_PRESETS: { id: TableBorderPreset; label: string }[] = [
  { id: 'all', label: 'All borders' },
  { id: 'outer', label: 'Outer borders' },
  { id: 'none', label: 'No borders' },
  { id: 'top', label: 'Top border' },
  { id: 'inner-h', label: 'Inner horizontal' },
  { id: 'bottom', label: 'Bottom border' },
  { id: 'left', label: 'Left border' },
  { id: 'inner-v', label: 'Inner vertical' },
  { id: 'right', label: 'Right border' },
];

const btnBase =
  'inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded-[8px] transition-[transform,background-color,color] duration-150 active:scale-[0.97]';

export default function ContextualToolbar({
  layer,
  multiSelectionCount,
  hasGroup,
  fonts,
  isStyleCopyActive,
  backgroundRemovalRunning,
  tableSelection,
  onBeginHistoryStep,
  onPopoverChange,
  onUpdate,
  onStartInlineEdit,
  onUploadFontClick,
  onDeleteCustomFont,
  onOpenPosition,
  onOpenFontDrawer,
  onOpenColorDrawer,
  onOpenAnimateDrawer,
  onOpenEffectsDrawer,
  onToggleStyleCopy,
  onGroupSelected,
  onUngroupSelected,
  onReplaceImage,
  onResetSlot,
  onRemoveBg,
  onOpenAiTool,
  onOpenPixelEraser,
  onOpenCrop,
  onOpenChartEditor,
  onOpenSheetEditor,
  onOpenFormEditor,
  onOpenMockupEditor,
  onOpenCollageEditor,
  onOpenDataTableEditor,
  onConvertTableToSheet,
  is3DRotating,
  onToggle3DRotate,
  isModel3DStudioOpen,
  onOpenModel3DStudio,
  onCloseModel3DStudio,
  isToolbarRailOpen,
  onOpenToolbarRail,
  onCloseToolbarRail,
  onDuplicate,
  onToggleLock,
  onAddComment,
  onReorderLayer,
  onDelete,
}: ContextualToolbarProps) {
  const [popover, setPopover] = useState<PopoverId>(null);
  const [railSlotEl, setRailSlotEl] = useState<HTMLElement | null>(null);
  const [widthTier, setWidthTier] = useState<'compact' | 'medium' | 'wide'>('wide');
  const [, setIconCapTick] = useState(0);
  const barRef = useRef<HTMLDivElement>(null);
  const isRailPopover = popover !== null && popover !== 'more';

  useEffect(() => {
    const icon = layer.animatedIcon;
    if (!icon) return;
    let cancelled = false;
    if (icon.source === 'kineticons' && !getCachedKineticonDef(icon.packageKey)) {
      void loadKineticonDef(icon.packageKey).then(() => {
        if (!cancelled) setIconCapTick((t) => t + 1);
      });
    } else if (icon.source === 'kubai' && !getCachedKubaiIconData(icon.packageKey)) {
      void loadKubaiIconData(icon.packageKey).then(() => {
        if (!cancelled) setIconCapTick((t) => t + 1);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [layer.animatedIcon]);

  useEffect(() => {
    // Only hide the canvas selection pill when a floating menu ('more') covers the canvas;
    // left-rail edit panels leave the canvas completely unobstructed.
    onPopoverChange?.(popover === 'more');
  }, [onPopoverChange, popover]);

  useEffect(() => {
    if (!isRailPopover || !isToolbarRailOpen) {
      setRailSlotEl(null);
      return undefined;
    }
    const findSlot = () => {
      const slots = Array.from(
        document.querySelectorAll<HTMLElement>('[data-toolbar-rail-slot="true"]')
      );
      return slots.find((el) => el.offsetParent !== null) || slots[0] || null;
    };
    const found = findSlot();
    if (found) {
      setRailSlotEl(found);
      return undefined;
    }
    const raf = window.requestAnimationFrame(() => setRailSlotEl(findSlot()));
    return () => window.cancelAnimationFrame(raf);
  }, [isRailPopover, isToolbarRailOpen, layer.id]);

  // If the user closes or switches away from the left-rail toolbar slot, clear local rail popover.
  useEffect(() => {
    if (isToolbarRailOpen === false && isRailPopover) {
      setPopover(null);
    }
  }, [isToolbarRailOpen, isRailPopover]);

  // When switching layers, reset the active popover so stale panels never stay open.
  const prevLayerIdRef = useRef(layer.id);
  const popoverRef = useRef<PopoverId>(popover);
  popoverRef.current = popover;
  useEffect(() => {
    if (prevLayerIdRef.current === layer.id) return;
    prevLayerIdRef.current = layer.id;
    const prevPopover = popoverRef.current;
    if (prevPopover !== null) setPopover(null);
    if (prevPopover && prevPopover !== 'more') onCloseToolbarRail?.();
  }, [layer.id, onCloseToolbarRail]);

  useEffect(() => {
    return () => onPopoverChange?.(false);
  }, [onPopoverChange]);

  useEffect(() => {
    const parent = barRef.current?.parentElement;
    if (!parent || typeof ResizeObserver === 'undefined') return;
    const evaluate = (w: number) => {
      if (w < 680) setWidthTier('compact');
      else if (w < 960) setWidthTier('medium');
      else setWidthTier('wide');
    };
    evaluate(parent.clientWidth);
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) evaluate(entry.contentRect.width);
    });
    ro.observe(parent);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const isInsideStudioModal = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest('[data-studio-modal-root]'));
    const onPointerDown = (e: PointerEvent) => {
      if (isInsideStudioModal(e.target)) return;
      // Only auto-dismiss the floating '...' menu on outside click; docked left-rail
      // edit panels stay open while interacting with the canvas or sliders.
      setPopover((cur) => (cur === 'more' && !barRef.current?.contains(e.target as Node) ? null : cur));
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[data-studio-modal-root]')) {
        const cur = popoverRef.current;
        if (cur !== null) setPopover(null);
        if (cur && cur !== 'more') onCloseToolbarRail?.();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onCloseToolbarRail]);

  const closePopover = () => {
    if (popover && popover !== 'more') onCloseToolbarRail?.();
    setPopover(null);
  };

  const toggle = (id: PopoverId) => {
    if (id === 'more' || id === null) {
      setPopover((cur) => (cur === id ? null : id));
      return;
    }
    if (popover === id && isToolbarRailOpen) {
      setPopover(null);
      onCloseToolbarRail?.();
    } else {
      setPopover(id);
      onOpenToolbarRail?.();
    }
  };
  const opacityPct = Math.round((layer.opacity ?? 1) * 100);
  const filters = layer.filters || DEFAULT_IMAGE_FILTERS;

  const commitUpdate = (changes: Partial<StudioLayer>) => {
    onBeginHistoryStep?.();
    onUpdate(changes);
  };

  const iconColorCaps = layer.animatedIcon
    ? getAnimatedIconColorCapabilities(layer.animatedIcon)
    : null;

  const isIllustrationShape =
    layer.elementKind === 'vector-shape' && layer.shapeSpec?.source === 'illustration';

  const illustrationPalette = useMemo(() => {
    if (!isIllustrationShape || !layer.shapeSpec?.svgMarkup) return [];
    return extractSvgPaletteColors(layer.shapeSpec.svgMarkup, 10);
  }, [isIllustrationShape, layer.shapeSpec?.shapeId, layer.shapeSpec?.svgMarkup]);

  const applyLayerPrimaryColor = (hex: string, commit: boolean) => {
    const patch: Partial<StudioLayer> =
      iconColorCaps?.requiresMonoSwitch && layer.animatedIcon
        ? {
            color: hex,
            animatedIcon: { ...layer.animatedIcon, variant: 'outline' },
          }
        : layer.elementKind === 'vector-shape' && layer.shapeSpec
          ? {
              color: hex,
              gradientFill: undefined,
              shapeSpec: { ...layer.shapeSpec, colorMode: 'solid' },
            }
          : { color: hex };
    if (commit) commitUpdate(patch);
    else onUpdate(patch);
  };

  // Determine overflow into `...` More based on available width tier
  const showAllTextFormatting = widthTier === 'wide';
  const showMediumShared = widthTier !== 'compact';
  const showPositionInline = widthTier === 'wide' && layer.kind !== 'text' && layer.kind !== 'table';
  const showAnimateInline = widthTier === 'wide' && layer.kind !== 'text' && layer.kind !== 'table';
  const showFlipInline = widthTier !== 'compact' && layer.kind !== 'text' && layer.kind !== 'table';
  const showBorderInline = widthTier === 'wide' && layer.kind !== 'table' && layer.kind !== 'line' && !layer.animatedIcon;
  const showEffectsInline = widthTier !== 'compact' && layer.kind !== 'table';
  const showStyleCopyInline = widthTier === 'wide' && layer.kind !== 'table';

  // Table cell helpers
  const tableData = layer.table;
  const activeR = tableSelection ? Math.min(tableSelection.startRow, tableSelection.endRow) : 0;
  const activeC = tableSelection ? Math.min(tableSelection.startCol, tableSelection.endCol) : 0;
  const activeMaxR = tableSelection ? Math.max(tableSelection.startRow, tableSelection.endRow) : 0;
  const activeMaxC = tableSelection ? Math.max(tableSelection.startCol, tableSelection.endCol) : 0;
  const activeCell = tableData?.cells[cellKey(activeR, activeC)];
  const isMultiCell = tableSelection !== null && (activeR !== activeMaxR || activeC !== activeMaxC);
  const isMergedCell = Boolean(activeCell && ((activeCell.colSpan || 1) > 1 || (activeCell.rowSpan || 1) > 1));

  const updateTable = (next: StudioTableData, rowScale?: number, colScale?: number) => {
    onBeginHistoryStep?.();
    if (tableData && (next.rows !== tableData.rows || next.cols !== tableData.cols)) {
      const nextBounds = scaleTableLayerGeometry(
        layer.w,
        layer.h,
        tableData.rows,
        tableData.cols,
        next.rows,
        next.cols,
        rowScale,
        colScale
      );
      onUpdate({ table: next, ...nextBounds });
    } else {
      onUpdate({ table: next });
    }
  };

  const updateSelectedCells = (patch: Partial<TableCellData>) => {
    if (!tableData) return;
    const cells = { ...tableData.cells };
    const r0 = tableSelection ? activeR : 0;
    const r1 = tableSelection ? activeMaxR : tableData.rows - 1;
    const c0 = tableSelection ? activeC : 0;
    const c1 = tableSelection ? activeMaxC : tableData.cols - 1;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const k = cellKey(r, c);
        cells[k] = { ...(cells[k] || { text: '' }), ...patch };
      }
    }
    updateTable({ ...tableData, cells });
  };

  return (
    <div
      ref={barRef}
      className="pointer-events-auto relative z-40 mx-auto flex max-w-full select-none flex-nowrap items-center gap-0.5 rounded-[12px] border border-[#2c2c32] bg-[#141418]/95 px-1.5 py-0.5 text-[11px] text-white backdrop-blur-xl"
    >
      {/* GROUP / UNGROUP */}
      {multiSelectionCount > 1 && !hasGroup && (
        <button
          type="button"
          onClick={onGroupSelected}
          className={`${btnBase} border border-[#0099ff]/40 bg-[#0099ff]/15 px-2 font-medium text-[#66c2ff] hover:bg-[#0099ff]/25`}
        >
          <Group size={12} />
          <span className="whitespace-nowrap">Group ({multiSelectionCount})</span>
        </button>
      )}
      {hasGroup && (
        <button
          type="button"
          onClick={onUngroupSelected}
          className={`${btnBase} border border-[#0099ff]/40 bg-[#0099ff]/15 px-2 font-medium text-[#66c2ff] hover:bg-[#0099ff]/25`}
          title="Ungroup into separate editable boxes"
        >
          <Ungroup size={12} />
          <span>Ungroup</span>
        </button>
      )}

      {/* TABLE CONTEXTUAL CONTROLS */}
      {layer.kind === 'table' && tableData && (
        <>
          <button
            type="button"
            onClick={() => toggle('tableFill')}
            title="Cell / Table fill color"
            className={`${btnBase} w-7 hover:bg-[#1c1c1c]`}
          >
            <span
              className="h-4 w-4 rounded-full border border-white/25"
              style={{
                background:
                  (activeCell?.bgColor || tableData.defaultBgColor) === 'transparent'
                    ? 'linear-gradient(135deg, transparent 44%, #ff5577 45%, #ff5577 55%, transparent 56%)'
                    : activeCell?.bgColor || tableData.defaultBgColor,
              }}
            />
          </button>

          <button
            type="button"
            onClick={() => toggle('tableBorders')}
            title="Table borders & weight"
            className={`${btnBase} w-7 ${
              popover === 'tableBorders' ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'hover:bg-[#1c1c1c]'
            }`}
          >
            <Grid3x3 size={13} />
          </button>

          {showMediumShared && (
            <button
              type="button"
              onClick={() => toggle('tableSpacing')}
              title="Table & Cell spacing"
              className={`${btnBase} px-1.5 font-medium ${
                popover === 'tableSpacing' ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'hover:bg-[#1c1c1c]'
              }`}
            >
              Spacing
            </button>
          )}

          <span className="mx-0.5 h-4 w-px shrink-0 bg-[#262626]" />

          <div className="w-[116px] shrink-0">
            <ModernFontPicker
              compact
              selectedFontId={activeCell?.fontFamily || 'Inter'}
              fonts={fonts}
              onSelectFont={(fontId) => updateSelectedCells({ fontFamily: fontId })}
              onUploadClick={onUploadFontClick}
              onDeleteFont={onDeleteCustomFont}
            />
          </div>

          <FontSizeControl
            compact
            value={Math.round(activeCell?.fontSize || 16)}
            onChange={(sz) => updateSelectedCells({ fontSize: sz })}
          />

          <label
            title="Cell text color"
            className={`${btnBase} relative w-7 hover:bg-[#1c1c1c]`}
          >
            <span className="flex flex-col items-center justify-center leading-none">
              <span className="text-[11px] font-bold text-white">A</span>
              <span
                className="mt-[1px] h-[3px] w-3.5 rounded-full ring-1 ring-white/30"
                style={{ backgroundColor: activeCell?.textColor || '#ffffff' }}
              />
            </span>
            <input
              type="color"
              value={activeCell?.textColor || '#090909'}
              onChange={(e) => updateSelectedCells({ textColor: e.target.value })}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>

          <button
            type="button"
            onClick={() => updateSelectedCells({ bold: !activeCell?.bold })}
            className={`${btnBase} w-7 ${
              activeCell?.bold ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'text-[#cccccc] hover:bg-[#1c1c1c]'
            }`}
            title="Bold"
          >
            <Bold size={12} />
          </button>
          <button
            type="button"
            onClick={() => updateSelectedCells({ italic: !activeCell?.italic })}
            className={`${btnBase} w-7 ${
              activeCell?.italic ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'text-[#cccccc] hover:bg-[#1c1c1c]'
            }`}
            title="Italic"
          >
            <Italic size={12} />
          </button>

          {widthTier === 'wide' && (
            <>
              <button
                type="button"
                onClick={() => updateSelectedCells({ underline: !activeCell?.underline })}
                className={`${btnBase} w-7 ${
                  activeCell?.underline ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'text-[#cccccc] hover:bg-[#1c1c1c]'
                }`}
                title="Underline"
              >
                <Underline size={12} />
              </button>
              <button
                type="button"
                onClick={() => {
                  const order: ('left' | 'center' | 'right')[] = ['left', 'center', 'right'];
                  const next = order[(order.indexOf(activeCell?.align || 'left') + 1) % order.length];
                  updateSelectedCells({ align: next });
                }}
                className={`${btnBase} w-7 text-[#cccccc] hover:bg-[#1c1c1c]`}
                title="Cell alignment"
              >
                {activeCell?.align === 'center' ? (
                  <AlignCenter size={12} />
                ) : activeCell?.align === 'right' ? (
                  <AlignRight size={12} />
                ) : (
                  <AlignLeft size={12} />
                )}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => toggle('tableMenu')}
            title="Table rows, columns & merge actions"
            className={`${btnBase} px-1.5 font-medium ${
              popover === 'tableMenu' ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'hover:bg-[#1c1c1c]'
            }`}
          >
            <Grid3x3 size={12} />
            <span>Cells</span>
          </button>

          <button
            type="button"
            onClick={() => toggle('tableTheme')}
            title="Table themes & alternating row colors"
            className={`${btnBase} px-1.5 font-medium ${
              popover === 'tableTheme' ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'hover:bg-[#1c1c1c]'
            }`}
          >
            <span>Themes</span>
          </button>

          {onOpenDataTableEditor && (
            <button
              type="button"
              onClick={onOpenDataTableEditor}
              title="Open AG Grid data table mode (sort, filter, CSV)"
              className={`${btnBase} bg-[#0099ff]/15 px-2 font-medium text-[#66c2ff] hover:bg-[#0099ff]/25`}
            >
              <Table2 size={12} />
              <span>Data Grid</span>
            </button>
          )}
        </>
      )}

      {/* COLLAGE GRID CONTEXTUAL CONTROLS */}
      {layer.kind === 'collage' && layer.collage && (
        <>
          <button
            type="button"
            onClick={() => toggle('collageLayout')}
            className={`${btnBase} px-2 font-medium ${
              popover === 'collageLayout' ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'bg-[#0099ff]/15 text-[#66c2ff] hover:bg-[#0099ff]/25'
            }`}
          >
            <LayoutGrid size={12} />
            <span>Layout</span>
          </button>
          <button
            type="button"
            onClick={() => toggle('collageSpacing')}
            className={`${btnBase} px-2 font-medium ${
              popover === 'collageSpacing' ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'hover:bg-[#1c1c1c]'
            }`}
          >
            <span>Gap &amp; Radius</span>
          </button>
        </>
      )}

      {/* SMART ELEMENT CONTROLS: CHART / SHEET / FORM / MOCKUP */}
      {layer.kind === 'element' && layer.elementKind === 'chart' && layer.chart && (
        <>
          {onOpenChartEditor && (
            <button
              type="button"
              onClick={onOpenChartEditor}
              className={`${btnBase} bg-[#0099ff]/15 px-2 font-medium text-[#66c2ff] hover:bg-[#0099ff]/25`}
            >
              <BarChart3 size={12} />
              <span>Edit Data &amp; Chart</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => toggle('chartType')}
            className={`${btnBase} px-2 font-medium ${
              popover === 'chartType' ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'hover:bg-[#1c1c1c]'
            }`}
          >
            <span className="capitalize">{layer.chart.kind}</span>
          </button>
        </>
      )}

      {layer.kind === 'element' && layer.elementKind === 'sheet' && layer.sheet && onOpenSheetEditor && (
        <button
          type="button"
          onClick={onOpenSheetEditor}
          className={`${btnBase} bg-[#0099ff]/15 px-2 font-medium text-[#66c2ff] hover:bg-[#0099ff]/25`}
        >
          <Grid3x3 size={12} />
          <span>Edit Sheet (Univer)</span>
        </button>
      )}

      {layer.kind === 'element' && layer.elementKind === 'form' && layer.form && (
        <>
          {onOpenFormEditor && (
            <button
              type="button"
              onClick={onOpenFormEditor}
              className={`${btnBase} bg-[#10b981]/15 px-2 font-medium text-[#34d399] hover:bg-[#10b981]/25`}
            >
              <ClipboardList size={12} />
              <span>Edit Form</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              commitUpdate({
                form: {
                  ...layer.form!,
                  tone: layer.form!.tone === 'light' ? 'dark' : 'light',
                },
              })
            }
            className={`${btnBase} px-2 font-medium hover:bg-[#1c1c1c]`}
          >
            <span>{layer.form.tone === 'light' ? 'Light' : 'Dark'}</span>
          </button>
        </>
      )}

      {layer.kind === 'element' && layer.elementKind === 'mockup' && layer.mockup && onOpenMockupEditor && (
        <button
          type="button"
          onClick={onOpenMockupEditor}
          className={`${btnBase} bg-[#06b6d4]/15 px-2 font-medium text-[#22d3ee] hover:bg-[#06b6d4]/25`}
        >
          <Box size={12} />
          <span>{layer.mockup.screenSrc ? 'Edit Mockup' : 'Insert Screen'}</span>
        </button>
      )}

      {layer.kind === 'collage' && layer.collage && onOpenCollageEditor && (
        <button
          type="button"
          onClick={onOpenCollageEditor}
          className={`${btnBase} bg-[#f59e0b]/15 px-2 font-medium text-[#fbbf24] hover:bg-[#f59e0b]/25`}
        >
          <span>Edit Grid</span>
        </button>
      )}

      {/* LINE CONTEXTUAL CONTROLS */}
      {layer.kind === 'line' && (
        <>
          <button
            type="button"
            onClick={() => toggle('color')}
            title="Line color"
            className={`${btnBase} px-1.5 hover:bg-[#1c1c1c]`}
          >
            <span
              className="h-4 w-4 rounded-full border border-white/25"
              style={{ backgroundColor: layer.color || '#0099ff' }}
            />
            <span>Color</span>
          </button>
          <button
            type="button"
            onClick={() => toggle('lineStyle')}
            className={`${btnBase} px-2 font-medium ${
              popover === 'lineStyle' ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'hover:bg-[#1c1c1c]'
            }`}
          >
            Line ({layer.strokeWidth || 4}px)
          </button>
        </>
      )}

      {/* IMAGE-SPECIFIC ACTIONS */}
      {layer.kind === 'image' && (
        <>
          <button
            type="button"
            onClick={() => toggle('adjust')}
            className={`${btnBase} px-1.5 font-medium ${
              popover === 'adjust' ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'hover:bg-[#1c1c1c]'
            }`}
          >
            <SlidersHorizontal size={12} />
            <span>Edit</span>
          </button>
          {showMediumShared && (
            <button
              type="button"
              onClick={onReplaceImage}
              className={`${btnBase} px-1.5 font-medium hover:bg-[#1c1c1c]`}
            >
              <ImagePlus size={12} />
              <span>{isSlotLayer(layer) ? 'Replace photo' : 'Replace'}</span>
            </button>
          )}
          {showMediumShared && isSlotLayer(layer) && layer.src && (
            <>
              <button
                type="button"
                onClick={() => toggle('slotFrame')}
                title="Pan, zoom & rotate photo inside frame"
                className={`${btnBase} px-1.5 font-medium ${
                  popover === 'slotFrame' ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'hover:bg-[#1c1c1c]'
                }`}
              >
                <span>Frame Adjust</span>
              </button>
              <button
                type="button"
                onClick={onResetSlot}
                title="Reset slot to its placeholder frame"
                className={`${btnBase} px-1.5 font-medium hover:bg-[#1c1c1c]`}
              >
                <RotateCcw size={12} />
                <span>Reset photo</span>
              </button>
            </>
          )}
          <button
            type="button"
            disabled={backgroundRemovalRunning}
            onClick={onRemoveBg}
            className={`${btnBase} px-1.5 font-medium text-[#00ff85] hover:bg-[#1c1c1c] disabled:opacity-50`}
          >
            <Scissors size={12} />
            <span className="whitespace-nowrap">{backgroundRemovalRunning ? 'Removing…' : 'BG Remove'}</span>
          </button>
          {showMediumShared && (
            <button
              type="button"
              disabled={backgroundRemovalRunning}
              onClick={onOpenPixelEraser}
              className={`${btnBase} px-1.5 font-medium hover:bg-[#1c1c1c] disabled:opacity-50`}
            >
              <Eraser size={12} />
              <span>Eraser</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenCrop}
            className={`${btnBase} px-1.5 font-medium hover:bg-[#1c1c1c]`}
            title="Crop image"
          >
            <Crop size={12} />
            <span>Crop</span>
          </button>
          <button
            type="button"
            onClick={() => toggle('tilt')}
            className={`${btnBase} px-1.5 font-medium ${
              popover === 'tilt' || layer.tiltX || layer.tiltY
                ? 'bg-[#0099ff]/20 text-[#0099ff]'
                : 'hover:bg-[#1c1c1c]'
            }`}
            title="2.5D Perspective Tilt"
          >
            <Box size={12} />
            <span>Tilt</span>
          </button>
        </>
      )}

      {/* 3D ICON ACTIONS (Blender PNG default + full 3D Studio PBR mode) */}
      {layer.kind === 'model3d' && layer.model3d && (() => {
        const isFbx = layer.model3d.renderMode === 'fbx';
        return (
          <>
            {!isFbx ? (
              <>
                <button
                  type="button"
                  onClick={() => toggle('model3dAngle')}
                  className={`${btnBase} px-1.5 font-medium ${
                    popover === 'model3dAngle' ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'hover:bg-[#1c1c1c]'
                  }`}
                >
                  <span>Angle</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggle('model3dStyle')}
                  className={`${btnBase} px-1.5 font-medium ${
                    popover === 'model3dStyle' ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'hover:bg-[#1c1c1c]'
                  }`}
                >
                  <span>Style</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggle('tilt')}
                  className={`${btnBase} px-1.5 font-medium ${
                    popover === 'tilt' || layer.tiltX || layer.tiltY
                      ? 'bg-[#0099ff]/20 text-[#0099ff]'
                      : 'hover:bg-[#1c1c1c]'
                  }`}
                  title="2.5D Perspective Tilt"
                >
                  <Box size={12} />
                  <span>Tilt</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    commitUpdate({
                      model3d: {
                        ...layer.model3d!,
                        renderMode: 'fbx',
                        material: 'original',
                      },
                    });
                    if (!is3DRotating) onToggle3DRotate?.();
                    setPopover(null);
                    if (!isModel3DStudioOpen) onOpenModel3DStudio?.();
                  }}
                  className={`${btnBase} border border-[#262626] bg-[#1c1c1c] px-2 font-medium text-[#cccccc] hover:border-[#0099ff]/60 hover:text-white`}
                  title="Open interactive 3D Studio (Materials, Lighting, Camera, Looks)"
                >
                  <span className="whitespace-nowrap">3D Studio</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setPopover(null);
                    onOpenModel3DStudio?.();
                  }}
                  className={`${btnBase} px-2 font-medium ${
                    isModel3DStudioOpen
                      ? 'bg-[#0099ff] text-white'
                      : 'border border-[#0099ff]/40 bg-[#0099ff]/15 text-[#66c2ff] hover:bg-[#0099ff]/25'
                  }`}
                  title="Material, Scene & Look controls"
                >
                  <SlidersHorizontal size={12} />
                  <span className="whitespace-nowrap">3D Studio</span>
                </button>
                <button
                  type="button"
                  onClick={onToggle3DRotate}
                  className={`${btnBase} px-2 font-medium ${
                    is3DRotating
                      ? 'border border-[#0099ff] bg-[#0099ff]/20 text-[#66c2ff]'
                      : 'hover:bg-[#1c1c1c] text-[#cccccc]'
                  }`}
                >
                  <span className="whitespace-nowrap">{is3DRotating ? 'Done rotating' : 'Orbit'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    commitUpdate({
                      model3d: { ...layer.model3d!, renderMode: 'png' },
                    });
                    if (is3DRotating) onToggle3DRotate?.();
                    setPopover(null);
                    onCloseModel3DStudio?.();
                  }}
                  className={`${btnBase} border border-[#262626] bg-[#1c1c1c] px-2 font-medium text-[#cccccc] hover:text-white`}
                  title="Switch back to original Blender Cycles PNG"
                >
                  <span className="whitespace-nowrap">Original PNG</span>
                </button>
              </>
            )}
          </>
        );
      })()}

      {/* VECTOR SHAPE 2.5D TILT (Kitbitz SVGs, Open Doodles, Gophers, etc.) */}
      {layer.kind === 'element' && layer.elementKind === 'vector-shape' && (
        <button
          type="button"
          onClick={() => toggle('tilt')}
          className={`${btnBase} px-1.5 font-medium ${
            popover === 'tilt' || layer.tiltX || layer.tiltY
              ? 'bg-[#0099ff]/20 text-[#0099ff]'
              : 'hover:bg-[#1c1c1c]'
          }`}
          title="2.5D Perspective Tilt"
        >
          <Box size={12} />
          <span>Tilt</span>
        </button>
      )}

      {/* TEXT & STICKY NOTE ACTIONS */}
      {layer.kind === 'text' && (
        <>
          <button
            type="button"
            onClick={onStartInlineEdit}
            className={`${btnBase} px-1.5 font-medium text-[#0099ff] hover:bg-[#1c1c1c]`}
          >
            <span>Edit</span>
          </button>

          {onOpenFontDrawer ? (
            <button
              type="button"
              onClick={() => {
                setPopover(null);
                onOpenFontDrawer();
              }}
              title="Change font family"
              className={`${btnBase} max-w-[128px] border border-[#262626] bg-[#1c1c1c] px-2 text-[11px] font-medium text-white hover:border-[#a855f7]/60`}
            >
              <span className="truncate" style={{ fontFamily: layer.fontFamily || 'Plus Jakarta Sans' }}>
                {layer.fontFamily || 'Plus Jakarta Sans'}
              </span>
            </button>
          ) : (
            <div className="w-[122px] shrink-0">
              <ModernFontPicker
                compact
                selectedFontId={layer.fontFamily || 'Plus Jakarta Sans'}
                fonts={fonts}
                onSelectFont={(fontId) => commitUpdate({ fontFamily: fontId })}
                onUploadClick={onUploadFontClick}
                onDeleteFont={onDeleteCustomFont}
              />
            </div>
          )}

          <FontSizeControl
            compact
            value={Math.round(layer.fontSize || 48)}
            onChange={(sz) => onUpdate({ fontSize: sz })}
          />

          <button
            type="button"
            onClick={() => {
              if (onOpenColorDrawer) {
                setPopover(null);
                onOpenColorDrawer('text');
              } else {
                toggle('color');
              }
            }}
            title="Text color"
            className={`${btnBase} w-7 hover:bg-[#1c1c1c]`}
          >
            <span
              className="h-4 w-4 rounded-full border border-white/25"
              style={{ backgroundColor: layer.color || '#ffffff' }}
            />
          </button>

          {showMediumShared && (
            <button
              type="button"
              onClick={() => {
                if (onOpenColorDrawer) {
                  setPopover(null);
                  onOpenColorDrawer('bg');
                } else {
                  toggle('bgPill');
                }
              }}
              title={layer.isStickyNote ? 'Sticky note background color' : 'Highlight / Background fill'}
              className={`${btnBase} px-1.5 font-medium hover:bg-[#1c1c1c] ${
                layer.bgPill && layer.bgPill !== 'none' ? 'text-[#a855f7]' : 'text-[#cccccc]'
              }`}
            >
              <span>{layer.isStickyNote ? 'Note' : 'Bg'}</span>
            </button>
          )}

          <span className="mx-0.5 h-4 w-px shrink-0 bg-[#262626]" />

          <button
            type="button"
            onClick={() =>
              commitUpdate({
                bold: !layer.bold,
                fontWeight: !layer.bold ? 'bold' : 'normal',
              })
            }
            className={`${btnBase} w-7 ${
              layer.bold ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'text-[#cccccc] hover:bg-[#1c1c1c]'
            }`}
            title="Bold"
          >
            <Bold size={13} />
          </button>
          <button
            type="button"
            onClick={() => commitUpdate({ italic: !layer.italic })}
            className={`${btnBase} w-7 ${
              layer.italic ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'text-[#cccccc] hover:bg-[#1c1c1c]'
            }`}
            title="Italic"
          >
            <Italic size={13} />
          </button>

          {showAllTextFormatting && (
            <>
              <button
                type="button"
                onClick={() => commitUpdate({ underline: !layer.underline })}
                className={`${btnBase} w-7 ${
                  layer.underline ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'text-[#cccccc] hover:bg-[#1c1c1c]'
                }`}
                title="Underline"
              >
                <Underline size={13} />
              </button>
              <button
                type="button"
                onClick={() => commitUpdate({ uppercase: !layer.uppercase })}
                className={`${btnBase} px-1.5 font-semibold ${
                  layer.uppercase ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'text-[#cccccc] hover:bg-[#1c1c1c]'
                }`}
                title="Uppercase"
              >
                Aa
              </button>
              <button
                type="button"
                onClick={() => {
                  const order: ('left' | 'center' | 'right')[] = ['left', 'center', 'right'];
                  const next = order[(order.indexOf(layer.align || 'center') + 1) % order.length];
                  commitUpdate({ align: next });
                }}
                title={`Alignment: ${layer.align || 'center'}`}
                className={`${btnBase} w-7 text-[#cccccc] hover:bg-[#1c1c1c]`}
              >
                {layer.align === 'center' ? (
                  <AlignCenter size={13} />
                ) : layer.align === 'right' ? (
                  <AlignRight size={13} />
                ) : (
                  <AlignLeft size={13} />
                )}
              </button>
            </>
          )}
        </>
      )}

      {/* ELEMENT / SHAPE COLOR & BADGE TEXT */}
      {(layer.kind === 'rect' || layer.kind === 'circle' || layer.kind === 'element') &&
        !(layer.elementKind === 'studio-icon' && layer.studioIcon?.icon.color) &&
        layer.elementKind !== 'chart' &&
        layer.elementKind !== 'sheet' &&
        layer.elementKind !== 'form' &&
        layer.elementKind !== 'mockup' && (
        <>
          <button
            type="button"
            onClick={() => {
              if (onOpenColorDrawer && !iconColorCaps?.requiresMonoSwitch && !isIllustrationShape) {
                setPopover(null);
                onOpenColorDrawer('fill');
              } else {
                toggle('color');
              }
            }}
            title={
              iconColorCaps?.requiresMonoSwitch
                ? 'Full Color uses fixed weather palette — click to switch to Mono & recolor'
                : 'Fill color'
            }
            className={`${btnBase} px-1.5 hover:bg-[#1c1c1c]`}
          >
            <span
              className="h-4 w-4 rounded-full border border-white/25"
              style={{
                background:
                  iconColorCaps?.requiresMonoSwitch ||
                  (isIllustrationShape && layer.shapeSpec?.colorMode === 'original')
                    ? 'conic-gradient(#f59e0b, #38bdf8, #a855f7, #f59e0b)'
                    : layer.color || '#0099ff',
              }}
            />
            <span className="hidden sm:inline">Color</span>
          </button>
          {layer.animatedIcon && (
            <button
              type="button"
              onClick={() => toggle('iconStyle')}
              title="Modify animated icon style, stroke & motion"
              className={`${btnBase} px-1.5 font-medium ${
                popover === 'iconStyle' ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'text-[#cccccc] hover:bg-[#1c1c1c]'
              }`}
            >
              <SlidersHorizontal size={12} />
              <span>Icon</span>
            </button>
          )}
          {layer.elementKind === 'vector-shape' &&
            layer.shapeSpec &&
            (layer.shapeSpec.source === 'coolshapes' || layer.shapeSpec.source === 'shaape') && (
              <button
                type="button"
                onClick={() => toggle('shapeStyle')}
                title="Customize shape style & texture"
                className={`${btnBase} px-1.5 font-medium ${
                  popover === 'shapeStyle' ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'text-[#cccccc] hover:bg-[#1c1c1c]'
                }`}
              >
                <SlidersHorizontal size={12} />
                <span>Shape</span>
              </button>
            )}
          {layer.elementType === 'badge' && (
            <>
              <input
                value={layer.badgeText ?? layer.name}
                onFocus={onBeginHistoryStep}
                onChange={(e) => onUpdate({ badgeText: e.target.value })}
                aria-label="Badge label text"
                className="h-6 w-24 rounded-[7px] border border-[#262626] bg-[#090909] px-1.5 text-[10.5px] text-white outline-none focus:border-[#0099ff]"
              />
              <button
                type="button"
                onClick={() => toggle('badgeDesign')}
                title="Badge design & font pairing"
                className={`${btnBase} px-1.5 font-medium ${
                  popover === 'badgeDesign'
                    ? 'bg-[#0099ff]/20 text-[#0099ff]'
                    : 'text-[#cccccc] hover:bg-[#1c1c1c]'
                }`}
              >
                <SlidersHorizontal size={12} />
                <span>Badge</span>
              </button>
            </>
          )}
        </>
      )}

      {/* SHARED PRIMARY CONTROLS */}
      {showFlipInline && (
        <button
          type="button"
          onClick={() => toggle('flip')}
          className={`${btnBase} px-1.5 font-medium ${
            popover === 'flip' ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'text-[#cccccc] hover:bg-[#1c1c1c]'
          }`}
        >
          <FlipHorizontal2 size={12} />
          <span className="hidden lg:inline">Flip</span>
        </button>
      )}

      {showBorderInline && (
        <button
          type="button"
          onClick={() => toggle('stroke')}
          className={`${btnBase} px-1.5 font-medium ${
            popover === 'stroke' ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'text-[#cccccc] hover:bg-[#1c1c1c]'
          }`}
        >
          Border
        </button>
      )}

      {showMediumShared && (
        <button
          type="button"
          onClick={() => toggle('opacity')}
          className={`${btnBase} px-1.5 font-medium ${
            popover === 'opacity' ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'text-[#cccccc] hover:bg-[#1c1c1c]'
          }`}
          title="Transparency"
        >
          <span className="grid h-3 w-3 grid-cols-2 overflow-hidden rounded-[2px] border border-white/30">
            <span className="bg-white/80" />
            <span className="bg-transparent" />
            <span className="bg-transparent" />
            <span className="bg-white/80" />
          </span>
          <span className="text-[10px] text-[#999999]">{opacityPct}%</span>
        </button>
      )}

      {showEffectsInline && (
        <button
          type="button"
          onClick={() => {
            if (onOpenEffectsDrawer) {
              setPopover(null);
              onOpenEffectsDrawer();
            } else {
              toggle('effects');
            }
          }}
          className={`${btnBase} px-1.5 font-medium ${
            popover === 'effects' || layer.shadow || layer.glow || (layer.depth && layer.depth > 0)
              ? 'bg-[#a855f7]/15 text-[#c084fc]'
              : 'text-[#cccccc] hover:bg-[#1c1c1c]'
          }`}
        >
          <Layers size={12} />
          <span>Effects</span>
        </button>
      )}

      {showAnimateInline && (
        <button
          type="button"
          onClick={() => {
            if (onOpenAnimateDrawer) {
              setPopover(null);
              onOpenAnimateDrawer();
            } else {
              toggle('animate');
            }
          }}
          className={`${btnBase} px-1.5 font-medium ${
            popover === 'animate' || layer.animation
              ? 'bg-[#a855f7]/15 text-[#c084fc]'
              : 'text-[#cccccc] hover:bg-[#1c1c1c]'
          }`}
        >
          Animate
        </button>
      )}

      {showPositionInline && (
        <button
          type="button"
          onClick={onOpenPosition}
          className={`${btnBase} px-1.5 font-medium text-[#cccccc] hover:bg-[#1c1c1c] hover:text-white`}
        >
          <Layers size={12} />
          <span>Position</span>
        </button>
      )}

      {showStyleCopyInline && (
        <button
          type="button"
          onClick={onToggleStyleCopy}
          title={isStyleCopyActive ? 'Click another layer to paste style (Esc to cancel)' : 'Copy style (Paint roller)'}
          className={`${btnBase} w-7 ${
            isStyleCopyActive
              ? 'bg-[#0099ff] text-black'
              : 'text-[#cccccc] hover:bg-[#1c1c1c] hover:text-white'
          }`}
        >
          <PaintRoller size={13} />
        </button>
      )}

      {/* 3-DOTS MORE OVERFLOW BUTTON (Always keeps pill compact & single-line) */}
      <button
        type="button"
        data-popover-trigger="true"
        onClick={(e) => {
          e.stopPropagation();
          toggle('more');
        }}
        title="More options"
        aria-label="More options"
        aria-expanded={popover === 'more'}
        className={`${btnBase} w-7 ${
          popover === 'more' ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'text-[#cccccc] hover:bg-[#1c1c1c] hover:text-white'
        }`}
      >
        <MoreHorizontal size={14} />
      </button>

      <span className="mx-0.5 h-4 w-px shrink-0 bg-[#262626]" />

      <button
        type="button"
        onClick={onDelete}
        title="Delete layer"
        aria-label="Delete selected layer"
        className={`${btnBase} w-7 text-[#ff5577] hover:bg-[#ff5577]/15`}
      >
        <Trash2 size={13} />
      </button>

      {/* ── MORE OVERFLOW POPOVER ── */}
      {popover === 'more' && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="studio-popover studio-hover-scroll origin-top-right absolute right-0 top-[calc(100%+8px)] z-50 max-h-[calc(100dvh-132px)] w-56 space-y-0.5 overflow-y-auto rounded-[13px] border border-[#303036] bg-[#16161a] p-1.5 text-[11.5px]"
        >
          {layer.kind === 'text' && !showAllTextFormatting && (
            <>
              <div className="flex items-center justify-between gap-1 px-1.5 py-1">
                <button
                  type="button"
                  onClick={() => commitUpdate({ underline: !layer.underline })}
                  className={`grid h-7 flex-1 place-items-center rounded-[8px] ${
                    layer.underline ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'bg-[#1c1c1c] text-[#cccccc]'
                  }`}
                  title="Underline"
                >
                  <Underline size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => commitUpdate({ strikethrough: !layer.strikethrough })}
                  className={`grid h-7 flex-1 place-items-center rounded-[8px] ${
                    layer.strikethrough ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'bg-[#1c1c1c] text-[#cccccc]'
                  }`}
                  title="Strikethrough"
                >
                  <Strikethrough size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => commitUpdate({ uppercase: !layer.uppercase })}
                  className={`grid h-7 flex-1 place-items-center rounded-[8px] text-[11px] font-semibold ${
                    layer.uppercase ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'bg-[#1c1c1c] text-[#cccccc]'
                  }`}
                  title="Uppercase"
                >
                  Aa
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const order: ('left' | 'center' | 'right')[] = ['left', 'center', 'right'];
                    const next = order[(order.indexOf(layer.align || 'center') + 1) % order.length];
                    commitUpdate({ align: next });
                  }}
                  className="grid h-7 flex-1 place-items-center rounded-[8px] bg-[#1c1c1c] text-[#cccccc]"
                  title="Text alignment"
                >
                  {layer.align === 'center' ? <AlignCenter size={13} /> : layer.align === 'right' ? <AlignRight size={13} /> : <AlignLeft size={13} />}
                </button>
              </div>
              <div className="my-1 h-px bg-[#262626]" />
            </>
          )}

          {layer.kind === 'text' && (
            <>
              <button
                type="button"
                onClick={() => commitUpdate({ strikethrough: !layer.strikethrough })}
                className="flex w-full cursor-pointer items-center justify-between rounded-[9px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
              >
                <span className="flex items-center gap-2"><Strikethrough size={13} /> Strikethrough</span>
                {layer.strikethrough && <span className="text-[10px] text-[#0099ff]">On</span>}
              </button>
              {!showMediumShared && (
                <button
                  type="button"
                  onClick={() => setPopover('bgPill')}
                  className="flex w-full cursor-pointer items-center justify-between rounded-[9px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
                >
                  <span>{layer.isStickyNote ? 'Note background' : 'Text background fill'}</span>
                  <ChevronRight size={13} className="text-[#666]" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setPopover('spacing')}
                className="flex w-full cursor-pointer items-center justify-between rounded-[9px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
              >
                <span>Letter &amp; line spacing</span>
                <ChevronRight size={13} className="text-[#666]" />
              </button>
            </>
          )}

          {layer.kind === 'image' && !showMediumShared && (
            <>
              <button
                type="button"
                onClick={() => {
                  setPopover(null);
                  onReplaceImage();
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
              >
                <ImagePlus size={13} /> {isSlotLayer(layer) ? 'Replace photo' : 'Replace image'}
              </button>
              {isSlotLayer(layer) && layer.src && (
                <button
                  type="button"
                  onClick={() => {
                    setPopover(null);
                    onResetSlot();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
                >
                  <RotateCcw size={13} /> Reset to placeholder
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setPopover(null);
                  onOpenPixelEraser();
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
              >
                <Eraser size={13} /> Pixel eraser
              </button>
            </>
          )}

          {layer.kind === 'table' && tableData && (
            <>
              <div className="px-2.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-[#777782]">
                Table
              </div>
              <button
                type="button"
                onClick={() => {
                  const sampleW = tableData.colWidths[Math.max(0, Math.min(tableData.cols - 1, activeC))] ?? 1 / Math.max(1, tableData.cols);
                  updateTable(addTableCol(tableData, activeC), undefined, 1 + sampleW);
                  setPopover(null);
                }}
                className="flex w-full cursor-pointer items-center rounded-[9px] px-2.5 py-1.5 text-left text-[#e5e5e8] hover:bg-[#23232a]"
              >
                Add column
              </button>
              <button
                type="button"
                disabled={tableData.cols <= 1}
                onClick={() => {
                  const delW = tableData.colWidths[Math.max(0, Math.min(tableData.cols - 1, activeC))] ?? 1 / Math.max(1, tableData.cols);
                  updateTable(deleteTableCol(tableData, activeC), undefined, Math.max(0.05, 1 - delW));
                  setPopover(null);
                }}
                className="flex w-full cursor-pointer items-center rounded-[9px] px-2.5 py-1.5 text-left text-[#e5e5e8] hover:bg-[#23232a] disabled:opacity-35"
              >
                Delete column
              </button>
              <button
                type="button"
                onClick={() => {
                  const sampleH = tableData.rowHeights[Math.max(0, Math.min(tableData.rows - 1, activeR))] ?? 1 / Math.max(1, tableData.rows);
                  updateTable(addTableRow(tableData, activeR), 1 + sampleH, undefined);
                  setPopover(null);
                }}
                className="flex w-full cursor-pointer items-center rounded-[9px] px-2.5 py-1.5 text-left text-[#e5e5e8] hover:bg-[#23232a]"
              >
                Add row
              </button>
              <button
                type="button"
                disabled={tableData.rows <= 1}
                onClick={() => {
                  const delH = tableData.rowHeights[Math.max(0, Math.min(tableData.rows - 1, activeR))] ?? 1 / Math.max(1, tableData.rows);
                  updateTable(deleteTableRow(tableData, activeR), Math.max(0.05, 1 - delH), undefined);
                  setPopover(null);
                }}
                className="flex w-full cursor-pointer items-center rounded-[9px] px-2.5 py-1.5 text-left text-[#e5e5e8] hover:bg-[#23232a] disabled:opacity-35"
              >
                Delete row
              </button>
              <div className="my-1 h-px bg-[#262626]" />
              <button
                type="button"
                onClick={() => {
                  updateTable(equalizeTableSizes(tableData, 'rows'));
                  setPopover(null);
                }}
                className="flex w-full cursor-pointer items-center rounded-[9px] px-2.5 py-1.5 text-left text-[#e5e5e8] hover:bg-[#23232a]"
              >
                Size rows equally
              </button>
              <button
                type="button"
                onClick={() => {
                  updateTable(equalizeTableSizes(tableData, 'cols'));
                  setPopover(null);
                }}
                className="flex w-full cursor-pointer items-center rounded-[9px] px-2.5 py-1.5 text-left text-[#e5e5e8] hover:bg-[#23232a]"
              >
                Size columns equally
              </button>
              {(isMultiCell || isMergedCell) && (
                <button
                  type="button"
                  onClick={() => {
                    updateTable(
                      isMultiCell
                        ? mergeTableCells(tableData, activeR, activeC, activeMaxR, activeMaxC)
                        : unmergeTableCells(tableData, activeR, activeC)
                    );
                    setPopover(null);
                  }}
                  className="flex w-full cursor-pointer items-center rounded-[9px] px-2.5 py-1.5 text-left text-[#38bdf8] hover:bg-[#23232a]"
                >
                  {isMultiCell ? 'Merge cells' : 'Unmerge cells'}
                </button>
              )}
              {onConvertTableToSheet && (
                <>
                  <div className="my-1 h-px bg-[#262626]" />
                  <button
                    type="button"
                    onClick={() => {
                      setPopover(null);
                      onConvertTableToSheet();
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-left text-[#4ade80] hover:bg-[#23232a]"
                  >
                    <Grid3x3 size={13} />
                    <span>Convert to Sheet (Univer)</span>
                  </button>
                </>
              )}
            </>
          )}

          {layer.kind === 'table' && !showMediumShared && (
            <button
              type="button"
              onClick={() => setPopover('tableSpacing')}
              className="flex w-full cursor-pointer items-center justify-between rounded-[9px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
            >
              <span>Table &amp; cell spacing</span>
              <ChevronRight size={13} className="text-[#666]" />
            </button>
          )}

          {!showMediumShared && (
            <button
              type="button"
              onClick={() => setPopover('opacity')}
              className="flex w-full cursor-pointer items-center justify-between rounded-[9px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
            >
              <span>Transparency ({opacityPct}%)</span>
              <ChevronRight size={13} className="text-[#666]" />
            </button>
          )}

          {!showEffectsInline && layer.kind !== 'table' && (
            <button
              type="button"
              onClick={() => {
                if (onOpenEffectsDrawer) {
                  setPopover(null);
                  onOpenEffectsDrawer();
                } else {
                  setPopover('effects');
                }
              }}
              className="flex w-full cursor-pointer items-center justify-between rounded-[9px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
            >
              <span className="flex items-center gap-2"><Layers size={13} className="text-[#a855f7]" /> Effects &amp; Depth</span>
              <ChevronRight size={13} className="text-[#666]" />
            </button>
          )}

          {!showBorderInline && layer.kind !== 'table' && layer.kind !== 'line' && (
            <button
              type="button"
              onClick={() => setPopover('stroke')}
              className="flex w-full cursor-pointer items-center justify-between rounded-[9px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
            >
              <span>Border &amp; Corner radius</span>
              <ChevronRight size={13} className="text-[#666]" />
            </button>
          )}

          {!showFlipInline && layer.kind !== 'text' && layer.kind !== 'table' && (
            <button
              type="button"
              onClick={() => setPopover('flip')}
              className="flex w-full cursor-pointer items-center justify-between rounded-[9px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
            >
              <span className="flex items-center gap-2"><FlipHorizontal2 size={13} /> Flip</span>
              <ChevronRight size={13} className="text-[#666]" />
            </button>
          )}

          {!showAnimateInline && (
            <button
              type="button"
              onClick={() => {
                if (onOpenAnimateDrawer) {
                  setPopover(null);
                  onOpenAnimateDrawer();
                } else {
                  setPopover('animate');
                }
              }}
              className="flex w-full cursor-pointer items-center justify-between rounded-[9px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
            >
              <span>Animate {layer.animation ? `(${layer.animation})` : ''}</span>
              <ChevronRight size={13} className="text-[#666]" />
            </button>
          )}

          {!showStyleCopyInline && layer.kind !== 'table' && (
            <button
              type="button"
              onClick={() => {
                setPopover(null);
                onToggleStyleCopy();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
            >
              <PaintRoller size={13} className={isStyleCopyActive ? 'text-[#0099ff]' : ''} />
              <span>{isStyleCopyActive ? 'Cancel style copy' : 'Copy style'}</span>
            </button>
          )}

          {!showPositionInline && (
            <button
              type="button"
              onClick={() => {
                setPopover(null);
                onOpenPosition();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-left text-[#0099ff] hover:bg-[#1c1c1c]"
            >
              <Layers size={13} /> Position &amp; Layers
            </button>
          )}

          {/* Always-available Canva-style layer actions (never empty on wide screens!) */}
          <div className="my-1 h-px bg-[#262626]" />

          {onDuplicate && (
            <button
              type="button"
              onClick={() => {
                setPopover(null);
                onDuplicate();
              }}
              className="flex w-full cursor-pointer items-center justify-between rounded-[9px] px-2.5 py-1.5 text-left text-[#e5e5e8] hover:bg-[#23232a]"
            >
              <span className="flex items-center gap-2"><Copy size={13} /> Duplicate</span>
              <kbd className="text-[10px] text-[#777782]">Ctrl+D</kbd>
            </button>
          )}

          {showStyleCopyInline && layer.kind !== 'table' && (
            <button
              type="button"
              onClick={() => {
                setPopover(null);
                onToggleStyleCopy();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-left text-[#e5e5e8] hover:bg-[#23232a]"
            >
              <PaintRoller size={13} className={isStyleCopyActive ? 'text-[#0099ff]' : ''} />
              <span>{isStyleCopyActive ? 'Cancel style copy' : 'Copy style'}</span>
            </button>
          )}

          {onToggleLock && (
            <button
              type="button"
              onClick={() => {
                setPopover(null);
                onToggleLock();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-left text-[#e5e5e8] hover:bg-[#23232a]"
            >
              {layer.locked ? <LockOpen size={13} className="text-[#0099ff]" /> : <Lock size={13} />}
              <span>{layer.locked ? 'Unlock layer' : 'Lock layer'}</span>
            </button>
          )}

          {onAddComment && (
            <button
              type="button"
              onClick={() => {
                setPopover(null);
                onAddComment();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-left text-[#e5e5e8] hover:bg-[#23232a]"
            >
              <MessageSquarePlus size={13} /> Comment
            </button>
          )}

          {onReorderLayer && (
            <>
              <div className="my-1 h-px bg-[#262626]" />
              <div className="px-2.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-[#777782]">
                Layer order
              </div>
              <div className="grid grid-cols-4 gap-1 px-1 pb-0.5">
                <button
                  type="button"
                  title="Bring forward"
                  onClick={() => onReorderLayer('forward')}
                  className="grid h-7 cursor-pointer place-items-center rounded-[7px] bg-[#1e1e24] text-[#d4d4dc] hover:bg-[#2a2a33] hover:text-white"
                >
                  <ArrowUp size={12} />
                </button>
                <button
                  type="button"
                  title="Send backward"
                  onClick={() => onReorderLayer('backward')}
                  className="grid h-7 cursor-pointer place-items-center rounded-[7px] bg-[#1e1e24] text-[#d4d4dc] hover:bg-[#2a2a33] hover:text-white"
                >
                  <ArrowDown size={12} />
                </button>
                <button
                  type="button"
                  title="Bring to front"
                  onClick={() => onReorderLayer('front')}
                  className="grid h-7 cursor-pointer place-items-center rounded-[7px] bg-[#1e1e24] text-[#d4d4dc] hover:bg-[#2a2a33] hover:text-white"
                >
                  <ArrowUpToLine size={12} />
                </button>
                <button
                  type="button"
                  title="Send to back"
                  onClick={() => onReorderLayer('back')}
                  className="grid h-7 cursor-pointer place-items-center rounded-[7px] bg-[#1e1e24] text-[#d4d4dc] hover:bg-[#2a2a33] hover:text-white"
                >
                  <ArrowDownToLine size={12} />
                </button>
              </div>
            </>
          )}

          {showPositionInline && (
            <button
              type="button"
              onClick={() => {
                setPopover(null);
                onOpenPosition();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-left text-[#38bdf8] hover:bg-[#23232a]"
            >
              <Layers size={13} /> Position &amp; Layers
            </button>
          )}
        </div>
      )}

      {/* EDIT POPOVERS — rendered cleanly inside the left-rail drawer */}
      {isRailPopover &&
        railSlotEl &&
        createPortal(
          <div
            data-toolbar-rail-panel={popover}
            className="flex h-full min-h-0 flex-col bg-[#141414] text-white"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#262626] px-4 py-3.5">
              <h2 className="truncate text-[15px] font-semibold tracking-tight text-white">
                {POPOVER_TITLES[popover]}
              </h2>
              <button
                type="button"
                onClick={closePopover}
                aria-label={`Close ${POPOVER_TITLES[popover]}`}
                className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-full text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-white"
              >
                <X size={16} />
              </button>
            </div>
            <div className="studio-templates-scroll min-h-0 flex-1 overflow-y-auto p-3.5">
              <div className="studio-rail-popover-host">
      {popover === 'tableFill' && tableData && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-white">
              {tableSelection ? 'Selected Cell Fill' : 'Table Background'}
            </span>
            <button
              type="button"
              onClick={() =>
                tableSelection
                  ? updateSelectedCells({ bgColor: 'transparent' })
                  : updateTable({ ...tableData, defaultBgColor: 'transparent' })
              }
              className="text-[10.5px] text-[#0099ff] hover:underline"
            >
              Clear fill
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <label className="relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[#262626] bg-gradient-to-tr from-[#ff5577] via-[#f59e0b] to-[#0099ff]">
              <Plus size={13} className="text-white" />
              <input
                type="color"
                value={activeCell?.bgColor || '#1c1c1c'}
                onChange={(e) =>
                  tableSelection
                    ? updateSelectedCells({ bgColor: e.target.value })
                    : updateTable({ ...tableData, defaultBgColor: e.target.value })
                }
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>
            {['transparent', '#ffffff', '#090909', '#1c1c1c', '#0099ff', '#22c55e', '#f59e0b', '#ff5577', '#a855f7'].map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() =>
                  tableSelection
                    ? updateSelectedCells({ bgColor: hex })
                    : updateTable({ ...tableData, defaultBgColor: hex })
                }
                className="h-7 w-7 cursor-pointer rounded-lg border border-[#262626]"
                style={{
                  background:
                    hex === 'transparent'
                      ? 'linear-gradient(135deg, transparent 44%, #ff5577 45%, #ff5577 55%, transparent 56%)'
                      : hex,
                }}
              />
            ))}
          </div>
        </div>
      )}

      {popover === 'tableBorders' && tableData && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-72 -translate-x-1/2 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3.5">
          <div className="flex gap-3">
            <div className="grid grid-cols-3 gap-1.5">
              {BORDER_PRESETS.map((bp) => (
                <button
                  key={bp.id}
                  type="button"
                  onClick={() => updateTable({ ...tableData, borderPreset: bp.id })}
                  title={bp.label}
                  className={`grid h-9 w-9 cursor-pointer place-items-center rounded-[9px] border text-[10px] ${
                    tableData.borderPreset === bp.id
                      ? 'border-[#0099ff] bg-[#0099ff]/20 text-[#0099ff]'
                      : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:text-white'
                  }`}
                >
                  <Grid3x3 size={14} />
                </button>
              ))}
            </div>
            <div className="flex flex-1 flex-col justify-between border-l border-[#262626] pl-3">
              <div>
                <p className="mb-1 text-[10.5px] font-medium text-[#999999]">Border color</p>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={tableData.borderColor || '#1f2937'}
                    onChange={(e) => updateTable({ ...tableData, borderColor: e.target.value })}
                    className="h-7 w-8 cursor-pointer rounded border border-[#262626] bg-transparent"
                  />
                  <span className="font-mono text-[10.5px] text-[#cccccc]">{tableData.borderColor}</span>
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[10.5px] text-[#999999]">
                  <span>Weight</span>
                  <span className="text-white">{tableData.borderWidth}px</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={8}
                  step={0.5}
                  value={tableData.borderWidth}
                  onChange={(e) => updateTable({ ...tableData, borderWidth: Number(e.target.value) })}
                  className="w-full accent-[#0099ff]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {popover === 'tableSpacing' && tableData && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 space-y-3 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3.5">
          <div>
            <div className="flex justify-between text-[11px] text-[#999999]">
              <span>Table spacing</span>
              <span className="text-white">{tableData.tableSpacing}</span>
            </div>
            <input
              type="range"
              min={0}
              max={32}
              value={tableData.tableSpacing}
              onChange={(e) => updateTable({ ...tableData, tableSpacing: Number(e.target.value) })}
              className="mt-1 w-full accent-[#0099ff]"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] text-[#999999]">
              <span>Cell spacing</span>
              <span className="text-white">{tableData.cellSpacing}</span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              value={tableData.cellSpacing}
              onChange={(e) => updateTable({ ...tableData, cellSpacing: Number(e.target.value) })}
              className="mt-1 w-full accent-[#0099ff]"
            />
          </div>
        </div>
      )}

      {popover === 'tableMenu' && tableData && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-56 -translate-x-1/2 space-y-0.5 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-1.5 text-[11.5px]">
          <button
            type="button"
            onClick={() => {
              const sampleH = tableData.rowHeights[Math.max(0, Math.min(tableData.rows - 1, activeR))] ?? 1 / Math.max(1, tableData.rows);
              updateTable(addTableRow(tableData, activeR), 1 + sampleH, undefined);
            }}
            className="flex w-full cursor-pointer items-center rounded-[9px] px-3 py-1.5 text-left hover:bg-[#1c1c1c]"
          >
            + Add row
          </button>
          <button
            type="button"
            disabled={tableData.rows <= 1}
            onClick={() => {
              const delH = tableData.rowHeights[Math.max(0, Math.min(tableData.rows - 1, activeR))] ?? 1 / Math.max(1, tableData.rows);
              updateTable(deleteTableRow(tableData, activeR), Math.max(0.05, 1 - delH), undefined);
            }}
            className="flex w-full cursor-pointer items-center rounded-[9px] px-3 py-1.5 text-left hover:bg-[#1c1c1c] disabled:opacity-35"
          >
            Delete row
          </button>
          <button
            type="button"
            onClick={() => {
              const sampleW = tableData.colWidths[Math.max(0, Math.min(tableData.cols - 1, activeC))] ?? 1 / Math.max(1, tableData.cols);
              updateTable(addTableCol(tableData, activeC), undefined, 1 + sampleW);
            }}
            className="flex w-full cursor-pointer items-center rounded-[9px] px-3 py-1.5 text-left hover:bg-[#1c1c1c]"
          >
            + Add column
          </button>
          <button
            type="button"
            disabled={tableData.cols <= 1}
            onClick={() => {
              const delW = tableData.colWidths[Math.max(0, Math.min(tableData.cols - 1, activeC))] ?? 1 / Math.max(1, tableData.cols);
              updateTable(deleteTableCol(tableData, activeC), undefined, Math.max(0.05, 1 - delW));
            }}
            className="flex w-full cursor-pointer items-center rounded-[9px] px-3 py-1.5 text-left hover:bg-[#1c1c1c] disabled:opacity-35"
          >
            Delete column
          </button>
          <div className="my-1 h-px bg-[#262626]" />
          <button
            type="button"
            onClick={() => updateTable(equalizeTableSizes(tableData, 'rows'))}
            className="flex w-full cursor-pointer items-center rounded-[9px] px-3 py-1.5 text-left hover:bg-[#1c1c1c]"
          >
            Size rows equally
          </button>
          <button
            type="button"
            onClick={() => updateTable(equalizeTableSizes(tableData, 'cols'))}
            className="flex w-full cursor-pointer items-center rounded-[9px] px-3 py-1.5 text-left hover:bg-[#1c1c1c]"
          >
            Size columns equally
          </button>
          <button
            type="button"
            disabled={activeR <= 0}
            onClick={() => updateTable(moveTableRow(tableData, activeR, -1))}
            className="flex w-full cursor-pointer items-center rounded-[9px] px-3 py-1.5 text-left hover:bg-[#1c1c1c] disabled:opacity-35"
          >
            Move row up
          </button>
          <button
            type="button"
            disabled={activeC >= tableData.cols - 1}
            onClick={() => updateTable(moveTableCol(tableData, activeC, 1))}
            className="flex w-full cursor-pointer items-center rounded-[9px] px-3 py-1.5 text-left hover:bg-[#1c1c1c] disabled:opacity-35"
          >
            Move column right
          </button>
          <button
            type="button"
            disabled={!isMultiCell}
            onClick={() => updateTable(mergeTableCells(tableData, activeR, activeC, activeMaxR, activeMaxC))}
            className="flex w-full cursor-pointer items-center rounded-[9px] px-3 py-1.5 text-left text-[#0099ff] hover:bg-[#1c1c1c] disabled:opacity-35"
          >
            Merge cells
          </button>
          <button
            type="button"
            disabled={!isMergedCell}
            onClick={() => updateTable(unmergeTableCells(tableData, activeR, activeC))}
            className="flex w-full cursor-pointer items-center rounded-[9px] px-3 py-1.5 text-left text-[#0099ff] hover:bg-[#1c1c1c] disabled:opacity-35"
          >
            Unmerge cells
          </button>
        </div>
      )}

      {popover === 'tableTheme' && tableData && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-60 -translate-x-1/2 space-y-1 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-2 text-[11.5px]">
          {[
            { id: 'indigo', label: 'Modern Indigo', headerBg: '#4f46e5', headerText: '#ffffff', zebra: '#f8fafc', border: '#e2e8f0' },
            { id: 'dark-saas', label: 'Dark SaaS', headerBg: '#1e293b', headerText: '#ffffff', zebra: '#0f172a', border: '#334155' },
            { id: 'emerald', label: 'Clean Emerald', headerBg: '#059669', headerText: '#ffffff', zebra: '#ecfdf5', border: '#a7f3d0' },
            { id: 'minimal', label: 'Minimal Light', headerBg: '#f1f5f9', headerText: '#0f172a', zebra: '#f8fafc', border: '#cbd5e1' },
            { id: 'clear', label: 'Reset theme', headerBg: undefined, headerText: undefined, zebra: undefined, border: '#1f2937' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                updateTable({
                  ...tableData,
                  themeId: t.id === 'clear' ? undefined : t.id,
                  headerBgColor: t.headerBg,
                  headerTextColor: t.headerText,
                  zebraColor: t.zebra,
                  borderColor: t.border,
                });
                setPopover(null);
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
            >
              <span
                className="h-4 w-4 rounded border border-white/20"
                style={{ backgroundColor: t.headerBg || 'transparent' }}
              />
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      )}

      {popover === 'chartType' && layer.chart && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-72 -translate-x-1/2 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3">
          <p className="mb-2 text-[11px] font-semibold text-[#999999]">Switch Chart Type (keeps data)</p>
          <div className="grid grid-cols-3 gap-1.5">
            {CHART_TYPE_CATALOG.map((item) => (
              <button
                key={item.kind}
                type="button"
                onClick={() => {
                  commitUpdate({ chart: { ...layer.chart!, kind: item.kind } });
                  setPopover(null);
                }}
                className={`cursor-pointer rounded-[8px] border px-2 py-1.5 text-[10.5px] ${
                  layer.chart?.kind === item.kind
                    ? 'border-[#0099ff] bg-[#0099ff]/15 text-white'
                    : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:border-[#3a3a3a]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {popover === 'slotFrame' && isSlotLayer(layer) && layer.slot && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 space-y-2.5 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3.5 text-[11px]">
          <div className="grid grid-cols-2 gap-1.5">
            {(['cover', 'contain'] as const).map((fitMode) => (
              <button
                key={fitMode}
                type="button"
                onClick={() => commitUpdate({ slot: { ...layer.slot!, fit: fitMode } })}
                className={`h-7 cursor-pointer rounded-[8px] border capitalize ${
                  layer.slot?.fit === fitMode
                    ? 'border-[#0099ff] bg-[#0099ff]/15 text-white'
                    : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc]'
                }`}
              >
                {fitMode}
              </button>
            ))}
          </div>
          <label className="block text-[#999999]">
            Zoom ({(layer.slot.zoom ?? 1).toFixed(2)}×)
            <input
              type="range"
              min={0.6}
              max={2.6}
              step={0.05}
              value={layer.slot.zoom ?? 1}
              onPointerDown={onBeginHistoryStep}
              onChange={(e) => onUpdate({ slot: { ...layer.slot!, zoom: Number(e.target.value) } })}
              className="mt-1 w-full accent-[#0099ff]"
            />
          </label>
          <label className="block text-[#999999]">
            Pan X ({Math.round((layer.slot.offsetX ?? 0) * 100)}%)
            <input
              type="range"
              min={-0.45}
              max={0.45}
              step={0.02}
              value={layer.slot.offsetX ?? 0}
              onPointerDown={onBeginHistoryStep}
              onChange={(e) => onUpdate({ slot: { ...layer.slot!, offsetX: Number(e.target.value) } })}
              className="mt-1 w-full accent-[#0099ff]"
            />
          </label>
          <label className="block text-[#999999]">
            Pan Y ({Math.round((layer.slot.offsetY ?? 0) * 100)}%)
            <input
              type="range"
              min={-0.45}
              max={0.45}
              step={0.02}
              value={layer.slot.offsetY ?? 0}
              onPointerDown={onBeginHistoryStep}
              onChange={(e) => onUpdate({ slot: { ...layer.slot!, offsetY: Number(e.target.value) } })}
              className="mt-1 w-full accent-[#0099ff]"
            />
          </label>
          <button
            type="button"
            onClick={() =>
              commitUpdate({
                slot: { ...layer.slot!, offsetX: 0, offsetY: 0, zoom: 1, rotation: 0 },
              })
            }
            className="h-7 w-full cursor-pointer rounded-[8px] border border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:text-white"
          >
            Reset framing
          </button>
        </div>
      )}

      {popover === 'collageLayout' && layer.kind === 'collage' && layer.collage && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-72 -translate-x-1/2 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3">
          <p className="mb-2 text-[11px] font-semibold text-[#999999]">Switch Grid Layout (keeps photos)</p>
          <div className="grid grid-cols-3 gap-1.5">
            {COLLAGE_LAYOUT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  commitUpdate({ collage: changeCollageLayout(layer.collage!, preset.id) });
                  setPopover(null);
                }}
                className={`cursor-pointer rounded-[8px] border px-2 py-1.5 text-[10.5px] ${
                  layer.collage?.layoutId === preset.id
                    ? 'border-[#0099ff] bg-[#0099ff]/15 text-white'
                    : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:border-[#3a3a3a]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {popover === 'collageSpacing' && layer.kind === 'collage' && layer.collage && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-60 -translate-x-1/2 space-y-2.5 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3.5 text-[11px]">
          <label className="block text-[#999999]">
            Cell gap ({layer.collage.gap}px)
            <input
              type="range"
              min={0}
              max={32}
              value={layer.collage.gap}
              onPointerDown={onBeginHistoryStep}
              onChange={(e) =>
                onUpdate({ collage: { ...layer.collage!, gap: Number(e.target.value) } })
              }
              className="mt-1 w-full accent-[#0099ff]"
            />
          </label>
          <label className="block text-[#999999]">
            Outer padding ({layer.collage.padding}px)
            <input
              type="range"
              min={0}
              max={32}
              value={layer.collage.padding}
              onPointerDown={onBeginHistoryStep}
              onChange={(e) =>
                onUpdate({ collage: { ...layer.collage!, padding: Number(e.target.value) } })
              }
              className="mt-1 w-full accent-[#0099ff]"
            />
          </label>
          <label className="block text-[#999999]">
            Corner radius ({layer.collage.borderRadius}px)
            <input
              type="range"
              min={0}
              max={36}
              value={layer.collage.borderRadius}
              onPointerDown={onBeginHistoryStep}
              onChange={(e) =>
                onUpdate({ collage: { ...layer.collage!, borderRadius: Number(e.target.value) } })
              }
              className="mt-1 w-full accent-[#0099ff]"
            />
          </label>
        </div>
      )}

      {popover === 'lineStyle' && layer.kind === 'line' && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 space-y-3 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3.5">
          <div>
            <div className="flex justify-between text-[11px] text-[#999999]">
              <span>Line weight</span>
              <span className="text-white">{layer.strokeWidth || 4}px</span>
            </div>
            <input
              type="range"
              min={1}
              max={24}
              value={layer.strokeWidth || 4}
              onPointerDown={onBeginHistoryStep}
              onChange={(e) => onUpdate({ strokeWidth: Number(e.target.value) })}
              className="mt-1 w-full accent-[#0099ff]"
            />
          </div>
          <div>
            <p className="mb-1 text-[10.5px] text-[#999999]">Shape</p>
            <div className="grid grid-cols-3 gap-1">
              {(['straight', 'curved', 'elbow'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() =>
                    commitUpdate({
                      lineSpec: { ...(layer.lineSpec || { variant: 'straight' }), variant: v },
                    })
                  }
                  className={`cursor-pointer rounded-[8px] border py-1 text-[10.5px] capitalize ${
                    (layer.lineSpec?.variant || 'straight') === v
                      ? 'border-white bg-white text-black'
                      : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc]'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1 text-[10.5px] text-[#999999]">Dash &amp; End cap</p>
            <div className="grid grid-cols-3 gap-1">
              {(['solid', 'dashed', 'dotted'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() =>
                    commitUpdate({
                      lineSpec: { ...(layer.lineSpec || { variant: 'straight' }), dash: d },
                    })
                  }
                  className={`cursor-pointer rounded-[8px] border py-1 text-[10.5px] capitalize ${
                    (layer.lineSpec?.dash || 'solid') === d
                      ? 'border-[#0099ff] bg-[#0099ff]/20 text-[#0099ff]'
                      : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-1">
              {(['none', 'dot', 'arrow'] as const).map((cap) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() =>
                    commitUpdate({
                      lineSpec: { ...(layer.lineSpec || { variant: 'straight' }), endCap: cap },
                    })
                  }
                  className={`cursor-pointer rounded-[8px] border py-1 text-[10.5px] capitalize ${
                    (layer.lineSpec?.endCap || 'none') === cap
                      ? 'border-[#0099ff] bg-[#0099ff]/20 text-[#0099ff]'
                      : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc]'
                  }`}
                >
                  {cap}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {popover === 'color' && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[11px] font-semibold text-white">
              {isIllustrationShape ? 'Illustration Colors' : 'Layer Color'}
            </p>
            {layer.elementKind === 'vector-shape' &&
              layer.shapeSpec &&
              layer.shapeSpec.source !== 'contentshapes' &&
              (layer.shapeSpec.colorMode !== 'original' ||
                Object.keys(layer.shapeSpec.colorReplacements || {}).length > 0) && (
                <button
                  type="button"
                  onClick={() =>
                    commitUpdate({
                      gradientFill: undefined,
                      shapeSpec: {
                        ...layer.shapeSpec!,
                        colorMode: 'original',
                        colorReplacements: undefined,
                      },
                    })
                  }
                  className="cursor-pointer text-[10px] font-medium text-[#0099ff] hover:underline"
                >
                  Original
                </button>
              )}
          </div>
          {isIllustrationShape && illustrationPalette.length > 0 && (
            <div className="mb-3 border-b border-[#262626] pb-3">
              <p className="mb-1.5 text-[10px] text-[#999999]">
                Click any swatch to recolour only that part/tone:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {illustrationPalette.map((origHex) => {
                  const activeHex = layer.shapeSpec?.colorReplacements?.[origHex] || origHex;
                  return (
                    <label
                      key={origHex}
                      title={`Recolour ${origHex}`}
                      className="relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[#3a3a3a] transition-transform hover:scale-105"
                      style={{ backgroundColor: activeHex }}
                    >
                      <input
                        type="color"
                        value={activeHex}
                        onFocus={onBeginHistoryStep}
                        onChange={(e) =>
                          onUpdate({
                            gradientFill: undefined,
                            shapeSpec: {
                              ...layer.shapeSpec!,
                              colorMode: 'original',
                              colorReplacements: {
                                ...(layer.shapeSpec?.colorReplacements || {}),
                                [origHex]: e.target.value,
                              },
                            },
                          })
                        }
                        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          )}
          {isIllustrationShape && (
            <p className="mb-1.5 text-[10px] font-medium text-[#888888]">Solid silhouette override</p>
          )}
          {iconColorCaps?.requiresMonoSwitch && layer.animatedIcon && (
            <div className="mb-2.5 rounded-[10px] border border-[#262626] bg-[#1a1a1a] p-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] leading-tight text-[#b3b3b3]">
                  Full Color &amp; Flat use fixed weather colors.
                </span>
                <button
                  type="button"
                  onClick={() =>
                    commitUpdate({
                      animatedIcon: { ...layer.animatedIcon!, variant: 'outline' },
                    })
                  }
                  className="shrink-0 cursor-pointer rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-black active:scale-95"
                >
                  Use Mono
                </button>
              </div>
              <p className="mt-1 text-[9.5px] text-[#888888]">
                Pick any color below to switch to Mono &amp; tint:
              </p>
            </div>
          )}
          <div className="flex flex-wrap gap-1.5">
            <label className="relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[#262626] bg-gradient-to-tr from-[#ff5577] via-[#f59e0b] to-[#0099ff]">
              <Plus size={13} className="text-white" />
              <input
                type="color"
                value={layer.color || '#ffffff'}
                onFocus={onBeginHistoryStep}
                onChange={(e) => applyLayerPrimaryColor(e.target.value, false)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>
            {[...COLOR_PALETTE, '#0099ff', '#22c55e', '#d44df0', '#ff7a3d'].map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => applyLayerPrimaryColor(hex, true)}
                className={`h-7 w-7 cursor-pointer rounded-lg border border-[#262626] transition-transform active:scale-95 ${
                  !iconColorCaps?.requiresMonoSwitch &&
                  layer.shapeSpec?.colorMode !== 'original' &&
                  layer.shapeSpec?.colorMode !== 'gradient' &&
                  layer.color.toLowerCase() === hex.toLowerCase()
                    ? 'ring-2 ring-[#0099ff] ring-offset-2 ring-offset-[#141414]'
                    : ''
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          {layer.elementKind === 'vector-shape' && layer.shapeSpec && (
            <div className="mt-3 border-t border-[#262626] pt-2.5">
              <p className="mb-1.5 text-[10.5px] font-medium text-[#999999]">Gradient fill</p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'linear-gradient(135deg, #0099ff, #6a4cf5)',
                  'linear-gradient(135deg, #d44df0, #6a4cf5)',
                  'linear-gradient(135deg, #ff5577, #ff7a3d)',
                  'linear-gradient(135deg, #22c55e, #0099ff)',
                  'linear-gradient(135deg, #f59e0b, #ff5577)',
                ].map((grad) => (
                  <button
                    key={grad}
                    type="button"
                    onClick={() =>
                      commitUpdate({
                        gradientFill: grad,
                        shapeSpec: { ...layer.shapeSpec!, colorMode: 'gradient' },
                      })
                    }
                    className={`h-6 w-8 cursor-pointer rounded-md border border-[#262626] transition-transform active:scale-95 ${
                      layer.shapeSpec?.colorMode === 'gradient' && layer.gradientFill === grad
                        ? 'ring-2 ring-[#0099ff] ring-offset-1 ring-offset-[#141414]'
                        : ''
                    }`}
                    style={{ background: grad }}
                    aria-label="Apply gradient fill"
                  />
                ))}
              </div>
            </div>
          )}
          {layer.animatedIcon && iconColorCaps?.secondaryLabel && (
              <div className="mt-3 border-t border-[#262626] pt-2.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[10.5px] font-medium text-[#999999]">
                    {iconColorCaps.secondaryLabel}
                  </span>
                  {layer.animatedIcon.secondaryColor && (
                    <button
                      type="button"
                      onClick={() =>
                        commitUpdate({
                          animatedIcon: { ...layer.animatedIcon!, secondaryColor: undefined },
                        })
                      }
                      className="text-[10px] text-[#0099ff] hover:underline"
                    >
                      Auto
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['#0099ff', '#22c55e', '#f59e0b', '#ff5577', '#a855f7', '#ffffff'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() =>
                        commitUpdate({
                          animatedIcon: { ...layer.animatedIcon!, secondaryColor: hex },
                        })
                      }
                      className={`h-6 w-6 cursor-pointer rounded-md border border-[#262626] active:scale-95 ${
                        layer.animatedIcon?.secondaryColor?.toLowerCase() === hex.toLowerCase()
                          ? 'ring-2 ring-[#0099ff] ring-offset-1 ring-offset-[#141414]'
                          : ''
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            )}
        </div>
      )}

      {popover === 'shapeStyle' && layer.elementKind === 'vector-shape' && layer.shapeSpec && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 space-y-3 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[11px] font-semibold text-white">
              {layer.shapeSpec.label}
            </span>
            <span className="shrink-0 rounded-full bg-[#1c1c1c] px-2 py-0.5 text-[9.5px] capitalize text-[#999999]">
              {layer.shapeSpec.source}
            </span>
          </div>

          {layer.shapeSpec.source === 'coolshapes' && (
            <div>
              <p className="mb-1.5 text-[10.5px] text-[#999999]">Grainy texture</p>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { value: true, label: 'Grain On' },
                  { value: false, label: 'Clean' },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() =>
                      commitUpdate({
                        shapeSpec: { ...layer.shapeSpec!, noise: opt.value },
                      })
                    }
                    className={`cursor-pointer rounded-[8px] border py-1.5 text-[11px] font-medium transition-colors active:scale-[0.97] ${
                      (layer.shapeSpec?.noise ?? true) === opt.value
                        ? 'border-white bg-white font-semibold text-black'
                        : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {layer.shapeSpec.source === 'shaape' && (
            <div>
              <p className="mb-1.5 text-[10.5px] text-[#999999]">Shape style</p>
              <div className="grid grid-cols-3 gap-1">
                {(['grainy', 'gradient', 'normal'] as const).map((variant) => (
                  <button
                    key={variant}
                    type="button"
                    onClick={async () => {
                      const packKey = `shaape-${variant}` as ShapePackKey;
                      const pack = await loadShapePack(packKey);
                      const nextSvg = pack[layer.shapeSpec!.shapeId];
                      if (!nextSvg) return;
                      commitUpdate({
                        gradientFill: undefined,
                        shapeSpec: {
                          ...layer.shapeSpec!,
                          shaapeVariant: variant,
                          svgMarkup: nextSvg,
                          colorMode: 'original',
                        },
                      });
                    }}
                    className={`cursor-pointer rounded-[8px] border py-1.5 text-[10.5px] font-medium capitalize transition-colors active:scale-[0.97] ${
                      (layer.shapeSpec?.shaapeVariant || 'grainy') === variant
                        ? 'border-white bg-white font-semibold text-black'
                        : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:text-white'
                    }`}
                  >
                    {variant}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {popover === 'iconStyle' && layer.animatedIcon && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-68 -translate-x-1/2 space-y-3 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3.5">
          <div className="flex items-center justify-between">
            <span className="truncate text-[11px] font-semibold text-white">
              {layer.animatedIcon.label}
            </span>
            <span className="rounded-full bg-[#1c1c1c] px-2 py-0.5 text-[9.5px] text-[#888888]">
              MIT · {layer.animatedIcon.source.split('-')[0]}
            </span>
          </div>

          {(layer.animatedIcon.source === 'kineticons' ||
            layer.animatedIcon.source === 'kubai' ||
            layer.animatedIcon.source === 'meteocons') && (
            <div>
              <p className="mb-1 text-[10.5px] text-[#999999]">Style Variant</p>
              <div className={`grid gap-1 ${layer.animatedIcon.source === 'kubai' ? 'grid-cols-2' : 'grid-cols-3'}`}>
                {(layer.animatedIcon.source === 'kubai'
                  ? ([
                      { id: 'duotone', label: 'Rich Color' },
                      { id: 'outline', label: 'Soft Tint' },
                    ] as const)
                  : layer.animatedIcon.source === 'meteocons'
                    ? ([
                        { id: 'duotone', label: 'Full Color' },
                        { id: 'filled', label: 'Flat' },
                        { id: 'outline', label: 'Mono' },
                      ] as const)
                    : ([
                        { id: 'outline', label: 'Outline' },
                        { id: 'duotone', label: 'Duotone' },
                        { id: 'filled', label: 'Filled' },
                      ] as const)
                ).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() =>
                      commitUpdate({ animatedIcon: { ...layer.animatedIcon!, variant: v.id } })
                    }
                    className={`cursor-pointer rounded-[8px] border py-1 text-[10.5px] font-medium active:scale-[0.97] ${
                      layer.animatedIcon?.variant === v.id
                        ? 'border-white bg-white text-black'
                        : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:text-white'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
              {iconColorCaps?.requiresMonoSwitch && (
                <p className="mt-1 text-[9.5px] text-[#777777]">
                  Custom colors apply in Mono mode.
                </p>
              )}
            </div>
          )}

          <div>
            <p className="mb-1 text-[10.5px] text-[#999999]">Motion Trigger</p>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'loop', label: 'Loop' },
                  { id: 'hover', label: 'On Hover' },
                  { id: 'none', label: 'Static' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    commitUpdate({ animatedIcon: { ...layer.animatedIcon!, trigger: opt.id } })
                  }
                  className={`cursor-pointer rounded-[8px] border py-1 text-[10.5px] font-medium active:scale-[0.97] ${
                    layer.animatedIcon?.trigger === opt.id
                      ? 'border-[#0099ff] bg-[#0099ff]/20 text-[#0099ff]'
                      : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[10.5px] text-[#999999]">
              <span>Playback Speed</span>
              <span>{layer.animatedIcon.speed.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.5}
              step={0.25}
              value={layer.animatedIcon.speed}
              onPointerDown={onBeginHistoryStep}
              onChange={(e) =>
                onUpdate({
                  animatedIcon: { ...layer.animatedIcon!, speed: Number(e.target.value) },
                })
              }
              className="mt-1 w-full accent-[#0099ff]"
            />
          </div>

          {layer.animatedIcon.source === 'kineticons' && (
            <div>
              <div className="flex justify-between text-[10.5px] text-[#999999]">
                <span>Stroke Weight</span>
                <span>{layer.animatedIcon.strokeWidth.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.75}
                max={3.25}
                step={0.25}
                value={layer.animatedIcon.strokeWidth}
                onPointerDown={onBeginHistoryStep}
                onChange={(e) =>
                  onUpdate({
                    animatedIcon: {
                      ...layer.animatedIcon!,
                      strokeWidth: Number(e.target.value),
                    },
                  })
                }
                className="mt-1 w-full accent-[#0099ff]"
              />
            </div>
          )}
        </div>
      )}

      {popover === 'bgPill' && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3">
          <p className="mb-2 text-[11px] font-semibold text-white">
            {layer.isStickyNote ? 'Sticky Note Color' : 'Text Background Fill'}
          </p>
          <div className="mb-2 flex flex-wrap gap-1.5">
            <label className="relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[#262626] bg-gradient-to-tr from-[#ff5577] via-[#f59e0b] to-[#0099ff]">
              <Plus size={13} className="text-white" />
              <input
                type="color"
                value={layer.bgPill?.startsWith('#') ? layer.bgPill : '#fde047'}
                onFocus={onBeginHistoryStep}
                onChange={(e) => onUpdate({ bgPill: e.target.value })}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>
            {['#fde047', '#fb923c', '#ff5577', '#38bdf8', '#4ade80', '#c084fc', '#090909', '#ffffff'].map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => commitUpdate({ bgPill: hex })}
                className="h-7 w-7 cursor-pointer rounded-lg border border-[#262626] active:scale-95"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          {!layer.isStickyNote && (
            <button
              type="button"
              onClick={() => commitUpdate({ bgPill: 'none' })}
              className="w-full cursor-pointer rounded-full border border-[#262626] bg-[#1c1c1c] py-1 text-[11px] text-[#cccccc] hover:text-white"
            >
              No background fill
            </button>
          )}
        </div>
      )}

      {popover === 'spacing' && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 space-y-3 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3.5">
          <div>
            <div className="flex justify-between text-[11px] text-[#999999]">
              <span>Letter spacing</span>
              <span className="text-white">{layer.letterSpacing || 0}px</span>
            </div>
            <input
              type="range"
              min={-4}
              max={24}
              step={1}
              value={layer.letterSpacing || 0}
              onPointerDown={onBeginHistoryStep}
              onChange={(e) => onUpdate({ letterSpacing: Number(e.target.value) })}
              className="mt-1 w-full accent-[#0099ff]"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] text-[#999999]">
              <span>Line height</span>
              <span className="text-white">{layer.lineHeight || 1.15}×</span>
            </div>
            <input
              type="range"
              min={0.85}
              max={2.4}
              step={0.05}
              value={layer.lineHeight || 1.15}
              onPointerDown={onBeginHistoryStep}
              onChange={(e) => onUpdate({ lineHeight: Number(e.target.value) })}
              className="mt-1 w-full accent-[#0099ff]"
            />
          </div>
        </div>
      )}

      {popover === 'stroke' && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 space-y-3 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3.5">
          <div>
            <div className="flex justify-between text-[11px] text-[#999999]">
              <span>Border / Stroke weight</span>
              <span className="text-white">{layer.strokeWidth || 0}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              step={1}
              value={layer.strokeWidth || 0}
              onPointerDown={onBeginHistoryStep}
              onChange={(e) =>
                onUpdate({
                  strokeWidth: Number(e.target.value),
                  strokeColor: layer.strokeColor || '#0099ff',
                })
              }
              className="mt-1 w-full accent-[#0099ff]"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[#999999]">Stroke color</span>
            <input
              type="color"
              value={layer.strokeColor || '#0099ff'}
              onFocus={onBeginHistoryStep}
              onChange={(e) => onUpdate({ strokeColor: e.target.value })}
              className="h-6 w-8 cursor-pointer rounded border border-[#262626] bg-transparent"
            />
          </div>
          {layer.kind !== 'circle' && (
            <div>
              <div className="flex justify-between text-[11px] text-[#999999]">
                <span>Corner rounding</span>
                <span className="text-white">{layer.borderRadius || 0}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={80}
                step={2}
                value={layer.borderRadius || 0}
                onPointerDown={onBeginHistoryStep}
                onChange={(e) => onUpdate({ borderRadius: Number(e.target.value) })}
                className="mt-1 w-full accent-[#0099ff]"
              />
            </div>
          )}
        </div>
      )}

      {popover === 'opacity' && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-56 -translate-x-1/2 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3.5">
          <div className="flex justify-between text-[11px] text-[#999999]">
            <span>Transparency</span>
            <span className="text-white">{opacityPct}%</span>
          </div>
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.05}
            value={layer.opacity ?? 1}
            onPointerDown={onBeginHistoryStep}
            onChange={(e) => onUpdate({ opacity: Number(e.target.value) })}
            className="mt-1.5 w-full accent-[#0099ff]"
          />
        </div>
      )}

      {popover === 'effects' && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 space-y-2.5 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3.5">
          <p className="text-[11px] font-semibold text-white">Effects &amp; Depth</p>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => commitUpdate({ shadow: !layer.shadow })}
              className={`cursor-pointer rounded-[9px] border py-1.5 text-[11px] font-medium active:scale-[0.97] ${
                layer.shadow
                  ? 'border-[#0099ff] bg-[#0099ff]/15 text-[#0099ff]'
                  : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc]'
              }`}
            >
              Drop Shadow
            </button>
            <button
              type="button"
              onClick={() => commitUpdate({ glow: !layer.glow })}
              className={`cursor-pointer rounded-[9px] border py-1.5 text-[11px] font-medium active:scale-[0.97] ${
                layer.glow
                  ? 'border-[#0099ff] bg-[#0099ff]/15 text-[#0099ff]'
                  : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc]'
              }`}
            >
              Neon Glow
            </button>
          </div>
          {layer.kind === 'text' && (
            <div className="space-y-2 border-t border-[#262626] pt-2">
              <div className="flex justify-between text-[11px] text-[#999999]">
                <span>3D Depth extrusion</span>
                <span className="text-white">{layer.depth || 0}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={40}
                step={1}
                value={layer.depth || 0}
                onPointerDown={onBeginHistoryStep}
                onChange={(e) => onUpdate({ depth: Number(e.target.value) })}
                className="mt-1 w-full accent-[#0099ff]"
              />
              {(layer.depth || 0) > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-[10.5px] text-[#a1a1aa]">
                    <span>Depth color</span>
                    <input
                      type="color"
                      value={
                        /^#[0-9a-f]{6}$/i.test(layer.depthColor || '')
                          ? layer.depthColor
                          : '#3f3f46'
                      }
                      onPointerDown={onBeginHistoryStep}
                      onChange={(e) => onUpdate({ depthColor: e.target.value })}
                      className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {(['solid', 'fade', 'stepped', 'outline', 'rainbow'] as const).map((style) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() =>
                          commitUpdate({
                            depthStyle: style,
                            depthFade: style === 'fade' ? true : layer.depthFade,
                          })
                        }
                        className={`cursor-pointer rounded-[6px] border py-1 text-[9.5px] font-medium capitalize ${
                          (layer.depthStyle || 'solid') === style
                            ? 'border-[#0099ff] bg-[#0099ff]/15 text-[#66c2ff]'
                            : 'border-[#262626] bg-[#1c1c1c] text-[#a1a1aa] hover:text-white'
                        }`}
                      >
                        {style}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {popover === 'animate' && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3">
          <p className="mb-2 text-[11px] font-semibold text-white">Layer Animation</p>
          <div className="grid grid-cols-2 gap-1.5">
            {ANIMATIONS.map((anim) => {
              const active = (layer.animation || 'none') === anim.id;
              return (
                <button
                  key={anim.id}
                  type="button"
                  onClick={() => {
                    commitUpdate({ animation: anim.id === 'none' ? undefined : anim.id });
                    setPopover(null);
                  }}
                  className={`cursor-pointer rounded-[9px] border py-1.5 text-[11px] font-medium active:scale-[0.97] ${
                    active
                      ? 'border-white bg-white text-black'
                      : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:text-white'
                  }`}
                >
                  {anim.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {popover === 'flip' && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-48 -translate-x-1/2 space-y-1 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-1.5">
          <button
            type="button"
            onClick={() => commitUpdate({ flipX: !layer.flipX })}
            className="flex w-full cursor-pointer items-center gap-2 rounded-[10px] px-3 py-2 text-[12px] text-white hover:bg-[#1c1c1c]"
          >
            <FlipHorizontal2 size={14} className="text-[#0099ff]" />
            <span>Flip horizontal</span>
          </button>
          <button
            type="button"
            onClick={() => commitUpdate({ flipY: !layer.flipY })}
            className="flex w-full cursor-pointer items-center gap-2 rounded-[10px] px-3 py-2 text-[12px] text-white hover:bg-[#1c1c1c]"
          >
            <FlipVertical2 size={14} className="text-[#0099ff]" />
            <span>Flip vertical</span>
          </button>
        </div>
      )}

      {popover === 'badgeDesign' && layer.elementType === 'badge' && (() => {
        const activeStyle = getBadgeStyle(layer.badgeStyleId);
        const activeFontId = layer.badgeFontId || activeStyle.defaultFontId;
        return (
          <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-[318px] -translate-x-1/2 space-y-3 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3">
            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8f8f96]">
                Live preview
              </div>
              <div
                className="flex h-[74px] items-center justify-center rounded-[10px] border border-[#26262c] bg-[#0d0d11] p-2 [&>svg]:max-h-full [&>svg]:w-auto [&>svg]:max-w-full"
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
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8f8f96]">
                Badge style <span className="font-normal normal-case text-[#6f6f77]">· 12 open-source vectors</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {BADGE_STYLES.map((s) => {
                  const selected = activeStyle.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      title={`${s.name} · ${s.group}`}
                      onClick={() => commitUpdate({ badgeStyleId: s.id })}
                      className={`group/style flex cursor-pointer flex-col items-center gap-1 rounded-[9px] border p-1.5 transition-colors ${
                        selected
                          ? 'border-[#0099ff] bg-[#0099ff]/10'
                          : 'border-[#27272e] bg-[#111115] hover:border-[#3f3f48]'
                      }`}
                    >
                      <span
                        className="flex h-8 w-full items-center justify-center [&>svg]:max-h-full [&>svg]:w-auto [&>svg]:max-w-full"
                        dangerouslySetInnerHTML={{
                          __html: buildBadgeSvgString({
                            text: s.sampleText,
                            subtext: s.sampleSubtext,
                            color: s.defaultColor,
                            styleId: s.id,
                            fontId: s.defaultFontId,
                          }),
                        }}
                      />
                      <span className="w-full truncate text-center text-[9px] leading-tight text-[#b4b4bc]">
                        {s.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#8f8f96]">
                Font pairing
              </label>
              <select
                value={activeFontId}
                onChange={(e) => commitUpdate({ badgeFontId: e.target.value })}
                className="w-full cursor-pointer rounded-[8px] border border-[#2c2c33] bg-[#101014] px-2 py-1.5 text-[11.5px] text-white outline-none focus:border-[#0099ff]"
              >
                {BADGE_FONT_PAIRINGS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label} — {f.display.family.split(',')[0].replace(/'/g, '')} + {f.support.family.split(',')[0].replace(/'/g, '')}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#8f8f96]">
                Supporting line
              </label>
              <input
                type="text"
                value={layer.badgeSubtext || ''}
                onFocus={onBeginHistoryStep}
                onChange={(e) => onUpdate({ badgeSubtext: e.target.value })}
                placeholder="e.g. LIMITED TIME"
                className="w-full rounded-[8px] border border-[#2c2c33] bg-[#101014] px-2 py-1.5 text-[11.5px] text-white outline-none placeholder:text-[#55555d] focus:border-[#0099ff]"
              />
            </div>
          </div>
        );
      })()}

      {popover === 'tilt' && (layer.kind === 'image' || layer.kind === 'model3d' || (layer.kind === 'element' && layer.elementKind === 'vector-shape')) && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-60 -translate-x-1/2 space-y-2.5 rounded-[13px] border border-[#303036] bg-[#16161a] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-semibold text-white">2.5D Perspective Tilt</span>
            <button
              type="button"
              onClick={() => commitUpdate({ tiltX: 0, tiltY: 0 })}
              className="text-[10.5px] text-[#0099ff] hover:underline"
            >
              Reset
            </button>
          </div>
          <div>
            <div className="flex justify-between text-[10.5px] text-[#999999]">
              <span>Tilt X (Horizontal)</span>
              <span className="text-white">{layer.tiltX ?? 0}°</span>
            </div>
            <input
              type="range"
              min={-45}
              max={45}
              value={layer.tiltX ?? 0}
              onPointerDown={onBeginHistoryStep}
              onChange={(e) => onUpdate({ tiltX: Number(e.target.value) })}
              className="w-full accent-[#0099ff]"
            />
          </div>
          <div>
            <div className="flex justify-between text-[10.5px] text-[#999999]">
              <span>Tilt Y (Vertical)</span>
              <span className="text-white">{layer.tiltY ?? 0}°</span>
            </div>
            <input
              type="range"
              min={-45}
              max={45}
              value={layer.tiltY ?? 0}
              onPointerDown={onBeginHistoryStep}
              onChange={(e) => onUpdate({ tiltY: Number(e.target.value) })}
              className="w-full accent-[#0099ff]"
            />
          </div>
        </div>
      )}

      {popover === 'model3dAngle' && layer.kind === 'model3d' && layer.model3d && (() => {
        const m = layer.model3d;
        const isFbx = m.renderMode === 'fbx';
        const activeStyle = m.style || 'color';
        const activeAngle = m.angle || 'front';
        const hasVariant = (a: 'front' | 'iso' | 'dynamic') =>
          Boolean(m.availableVariants?.[`${activeStyle}:${a}`] || m.availableVariants?.[`color:${a}`]);
        return (
          <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 space-y-2.5 rounded-[13px] border border-[#303036] bg-[#16161a] p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-semibold text-white">
                {isFbx ? '3D Rotation & Zoom' : 'Camera Angle'}
              </span>
              {isFbx && (
                <button
                  type="button"
                  onClick={() =>
                    commitUpdate({
                      model3d: { ...m, yawDeg: 0, pitchDeg: 0, rollDeg: 0, zoom: 1 },
                    })
                  }
                  className="text-[10.5px] text-[#0099ff] hover:underline"
                >
                  Reset
                </button>
              )}
            </div>
            {!isFbx ? (
              <div className="grid grid-cols-3 gap-1.5">
                {(['front', 'iso', 'dynamic'] as const).map((a) => {
                  const ok = hasVariant(a);
                  return (
                    <button
                      key={a}
                      type="button"
                      disabled={!ok}
                      onClick={() =>
                        commitUpdate({
                          model3d: { ...m, angle: a },
                        })
                      }
                      className={`cursor-pointer rounded-[8px] border py-1.5 text-[11px] font-medium capitalize transition disabled:cursor-not-allowed disabled:opacity-35 ${
                        activeAngle === a
                          ? 'border-[#0099ff] bg-[#0099ff]/20 text-white'
                          : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:border-[#0099ff]/60 hover:text-white'
                      }`}
                    >
                      {a}
                    </button>
                  );
                })}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { label: 'Front', yaw: 0, pitch: 0, roll: 0 },
                      { label: 'Iso', yaw: 35, pitch: 22, roll: 0 },
                      { label: 'Dynamic', yaw: -24, pitch: 14, roll: -8 },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        commitUpdate({
                          model3d: {
                            ...m,
                            yawDeg: preset.yaw,
                            pitchDeg: preset.pitch,
                            rollDeg: preset.roll,
                          },
                        })
                      }
                      className="cursor-pointer rounded-[8px] border border-[#262626] bg-[#1c1c1c] py-1 text-[10.5px] font-medium text-[#cccccc] hover:border-[#0099ff] hover:text-white"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                {(
                  [
                    { key: 'yawDeg' as const, label: 'Yaw (Left / Right)', min: -180, max: 180, unit: '°' },
                    { key: 'pitchDeg' as const, label: 'Pitch (Up / Down)', min: -90, max: 90, unit: '°' },
                    { key: 'rollDeg' as const, label: 'Roll (Spin)', min: -180, max: 180, unit: '°' },
                    { key: 'zoom' as const, label: 'Zoom', min: 0.6, max: 1.8, step: 0.05, unit: '×' },
                  ]
                ).map((item) => (
                  <div key={item.key}>
                    <div className="flex justify-between text-[10.5px] text-[#999999]">
                      <span>{item.label}</span>
                      <span className="text-white">
                        {m[item.key]}
                        {item.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={item.min}
                      max={item.max}
                      step={'step' in item ? item.step : 1}
                      value={m[item.key]}
                      onPointerDown={onBeginHistoryStep}
                      onChange={(e) =>
                        onUpdate({
                          model3d: { ...m, [item.key]: Number(e.target.value) },
                        })
                      }
                      className="w-full accent-[#0099ff]"
                    />
                  </div>
                ))}
              </>
            )}
          </div>
        );
      })()}

      {popover === 'model3dStyle' && layer.kind === 'model3d' && layer.model3d && (() => {
        const m = layer.model3d;
        const isFbx = m.renderMode === 'fbx';
        const activeStyle = m.style || 'color';
        const activeAngle = m.angle || 'front';
        return (
          <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-60 -translate-x-1/2 space-y-2.5 rounded-[13px] border border-[#303036] bg-[#16161a] p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-semibold text-white">
                {isFbx ? '3D Mesh Material' : 'Blender Style'}
              </span>
              {isFbx && (
                <button
                  type="button"
                  onClick={() =>
                    commitUpdate({
                      model3d: { ...m, material: 'clay', tintColor: undefined },
                    })
                  }
                  className="text-[10.5px] text-[#0099ff] hover:underline"
                >
                  Reset
                </button>
              )}
            </div>
            {!isFbx ? (
              <div className="grid grid-cols-2 gap-1.5">
                {(['color', 'clay', 'gradient', 'premium'] as const).map((st) => {
                  const ok = Boolean(
                    m.availableVariants?.[`${st}:${activeAngle}`] ||
                      m.availableVariants?.[`${st}:front`] ||
                      m.availableVariants?.[`${st}:dynamic`]
                  );
                  const nextAngle = m.availableVariants?.[`${st}:${activeAngle}`]
                    ? activeAngle
                    : m.availableVariants?.[`${st}:front`]
                      ? 'front'
                      : 'dynamic';
                  return (
                    <button
                      key={st}
                      type="button"
                      disabled={!ok}
                      onClick={() =>
                        commitUpdate({
                          model3d: { ...m, style: st, angle: nextAngle },
                        })
                      }
                      className={`cursor-pointer rounded-[8px] border py-1.5 text-[11px] font-medium capitalize transition disabled:cursor-not-allowed disabled:opacity-35 ${
                        activeStyle === st
                          ? 'border-[#0099ff] bg-[#0099ff]/20 text-white'
                          : 'border-[#262626] bg-[#1c1c1c] text-[#a1a1aa] hover:text-white'
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['clay', 'gradient', 'metallic'] as const).map((mat) => (
                    <button
                      key={mat}
                      type="button"
                      onClick={() =>
                        commitUpdate({
                          model3d: { ...m, material: mat },
                        })
                      }
                      className={`cursor-pointer rounded-[8px] border py-1.5 text-[10.5px] font-medium capitalize transition ${
                        m.material === mat
                          ? 'border-[#0099ff] bg-[#0099ff]/20 text-white'
                          : 'border-[#262626] bg-[#1c1c1c] text-[#a1a1aa] hover:text-white'
                      }`}
                    >
                      {mat}
                    </button>
                  ))}
                </div>
                <label className="flex items-center justify-between rounded-[8px] border border-[#262626] bg-[#1c1c1c] px-2.5 py-1.5 text-[11px] text-[#cccccc]">
                  <span>Tint color</span>
                  <input
                    type="color"
                    value={m.tintColor || '#e4e4e7'}
                    onChange={(e) =>
                      commitUpdate({
                        model3d: { ...m, tintColor: e.target.value },
                      })
                    }
                    className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </label>
              </>
            )}
          </div>
        );
      })()}

      {popover === 'adjust' && layer.kind === 'image' && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-72 -translate-x-1/2 space-y-2.5 rounded-[13px] border border-[#303036] bg-[#16161a] max-h-[calc(100dvh-132px)] overflow-y-auto studio-hover-scroll p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-semibold text-white">Image Adjustments &amp; AI</span>
            <button
              type="button"
              onClick={() => commitUpdate({ filters: DEFAULT_IMAGE_FILTERS })}
              className="text-[10.5px] text-[#0099ff] hover:underline"
            >
              Reset
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {IMAGE_FILTER_PRESETS.map((preset) => {
              const presetFilters = applyImageFilterPreset(preset.id, 100);
              const presetVignette = getVignetteIntensity(presetFilters);
              const isActive = (filters.preset || 'original') === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.label}
                  onClick={() => commitUpdate({ filters: presetFilters })}
                  className={`overflow-hidden rounded-[8px] border text-left transition-colors ${
                    isActive
                      ? 'border-[#0099ff]'
                      : 'border-[#262626] hover:border-[#3a3a3a]'
                  }`}
                >
                  <span className="relative block h-9 w-full overflow-hidden bg-[#1c1c1c]">
                    {layer.src ? (
                      <img
                        src={resolveMigratedAssetUrl(layer.src)}
                        alt=""
                        draggable={false}
                        className="h-full w-full object-cover"
                        style={{
                          filter: buildImageFilterCss(presetFilters) || undefined,
                        }}
                      />
                    ) : (
                      <span className="block h-full w-full bg-gradient-to-br from-[#3a3a3a] to-[#141414]" />
                    )}
                    {presetVignette > 0 && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background: `radial-gradient(ellipse at center, transparent 52%, rgba(0,0,0,${(0.55 * presetVignette) / 100}) 100%)`,
                        }}
                      />
                    )}
                  </span>
                  <span className="block bg-[#1c1c1c] px-1 py-0.5 text-center text-[9px] font-medium text-white">
                    {preset.label}
                  </span>
                </button>
              );
            })}
          </div>
          {filters.preset && (
            <div>
              <div className="flex justify-between text-[10.5px] text-[#999999]">
                <span>Preset intensity</span>
                <span className="text-white">{filters.intensity ?? 100}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={filters.intensity ?? 100}
                onPointerDown={onBeginHistoryStep}
                onChange={(e) =>
                  onUpdate({
                    filters: applyImageFilterPreset(filters.preset as string, Number(e.target.value)),
                  })
                }
                className="w-full accent-[#0099ff]"
              />
            </div>
          )}
          {([
            { key: 'brightness' as const, label: 'Brightness', min: 40, max: 180 },
            { key: 'contrast' as const, label: 'Contrast', min: 40, max: 180 },
            { key: 'saturate' as const, label: 'Saturation', min: 0, max: 200 },
            { key: 'grayscale' as const, label: 'Grayscale', min: 0, max: 100 },
            { key: 'sepia' as const, label: 'Sepia', min: 0, max: 100 },
            { key: 'hueRotate' as const, label: 'Hue rotate', min: -180, max: 180 },
            { key: 'vignette' as const, label: 'Vignette', min: 0, max: 100 },
            { key: 'blur' as const, label: 'Blur', min: 0, max: 20 },
          ]).map((item) => (
            <div key={item.key}>
              <div className="flex justify-between text-[10.5px] text-[#999999]">
                <span>{item.label}</span>
                <span className="text-white">{filters[item.key] ?? 0}</span>
              </div>
              <input
                type="range"
                min={item.min}
                max={item.max}
                value={filters[item.key] ?? 0}
                onPointerDown={onBeginHistoryStep}
                onChange={(e) =>
                  onUpdate({
                    filters: {
                      ...filters,
                      [item.key]: Number(e.target.value),
                      preset: undefined,
                      intensity: undefined,
                    },
                  })
                }
                className="w-full accent-[#0099ff]"
              />
            </div>
          ))}
          <div className="grid grid-cols-3 gap-1 border-t border-[#262626] pt-2">
            <button
              type="button"
              onClick={() => {
                setPopover(null);
                onOpenAiTool('upscaler');
              }}
              className="cursor-pointer rounded-[8px] border border-[#262626] bg-[#1c1c1c] py-1.5 text-[10px] font-medium text-white hover:border-[#0099ff]"
            >
              Upscale 4×
            </button>
            <button
              type="button"
              onClick={() => {
                setPopover(null);
                onOpenAiTool('face-enhancer');
              }}
              className="cursor-pointer rounded-[8px] border border-[#262626] bg-[#1c1c1c] py-1.5 text-[10px] font-medium text-white hover:border-[#0099ff]"
            >
              Face Restore
            </button>
            <button
              type="button"
              onClick={() => {
                setPopover(null);
                onOpenAiTool('photo-colorizer');
              }}
              className="cursor-pointer rounded-[8px] border border-[#262626] bg-[#1c1c1c] py-1.5 text-[10px] font-medium text-white hover:border-[#0099ff]"
            >
              Colorize
            </button>
          </div>
        </div>
      )}
              </div>
            </div>
          </div>,
          railSlotEl
        )}
    </div>
  );
}
