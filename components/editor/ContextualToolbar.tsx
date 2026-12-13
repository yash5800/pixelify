'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronRight,
  Crop,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  Grid3x3,
  Group,
  ImagePlus,
  Italic,
  Layers,
  MoreHorizontal,
  PaintRoller,
  Plus,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Strikethrough,
  Trash2,
  Underline,
  Ungroup,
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
  onToggleStyleCopy: () => void;
  onGroupSelected: () => void;
  onUngroupSelected: () => void;
  onReplaceImage: () => void;
  onResetSlot: () => void;
  onRemoveBg: () => void;
  onOpenAiTool: (tool: 'upscaler' | 'face-enhancer' | 'object-remover' | 'photo-colorizer') => void;
  onOpenPixelEraser: () => void;
  onOpenCrop: () => void;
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
  | 'lineStyle'
  | 'tableFill'
  | 'tableBorders'
  | 'tableSpacing'
  | 'tableMenu'
  | 'more'
  | null;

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
  onToggleStyleCopy,
  onGroupSelected,
  onUngroupSelected,
  onReplaceImage,
  onResetSlot,
  onRemoveBg,
  onOpenAiTool,
  onOpenPixelEraser,
  onOpenCrop,
  onDelete,
}: ContextualToolbarProps) {
  const [popover, setPopover] = useState<PopoverId>(null);
  const [widthTier, setWidthTier] = useState<'compact' | 'medium' | 'wide'>('wide');
  const [, setIconCapTick] = useState(0);
  const barRef = useRef<HTMLDivElement>(null);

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
    onPopoverChange?.(popover !== null);
  }, [onPopoverChange, popover]);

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
    const onPointerDown = (e: PointerEvent) => {
      if (!barRef.current?.contains(e.target as Node)) setPopover(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopover(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const toggle = (id: PopoverId) => setPopover((cur) => (cur === id ? null : id));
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
      className="pointer-events-auto relative z-40 mx-auto flex max-w-full flex-nowrap items-center gap-0.5 rounded-[12px] border border-[#262626] bg-[#141414]/95 px-1.5 py-0.5 text-[11px] text-white shadow-[0_12px_34px_rgba(0,0,0,0.72)] backdrop-blur-xl"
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
            <span className="text-[12px] font-bold" style={{ color: activeCell?.textColor || '#ffffff' }}>
              A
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
        </>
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
            <button
              type="button"
              onClick={onResetSlot}
              title="Reset slot to its placeholder frame"
              className={`${btnBase} px-1.5 font-medium hover:bg-[#1c1c1c]`}
            >
              <RotateCcw size={12} />
              <span>Reset photo</span>
            </button>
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
        </>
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

          <FontSizeControl
            compact
            value={Math.round(layer.fontSize || 48)}
            onChange={(sz) => onUpdate({ fontSize: sz })}
          />

          <button
            type="button"
            onClick={() => toggle('color')}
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
              onClick={() => toggle('bgPill')}
              title={layer.isStickyNote ? 'Sticky note background color' : 'Highlight / Background fill'}
              className={`${btnBase} px-1.5 font-medium hover:bg-[#1c1c1c] ${
                layer.bgPill && layer.bgPill !== 'none' ? 'text-[#0099ff]' : 'text-[#cccccc]'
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
        !(layer.elementKind === 'studio-icon' && layer.studioIcon?.icon.color) && (
        <>
          <button
            type="button"
            onClick={() => toggle('color')}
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
            <input
              value={layer.badgeText ?? layer.name}
              onFocus={onBeginHistoryStep}
              onChange={(e) => onUpdate({ badgeText: e.target.value })}
              aria-label="Badge label text"
              className="h-6 w-24 rounded-[7px] border border-[#262626] bg-[#090909] px-1.5 text-[10.5px] text-white outline-none focus:border-[#0099ff]"
            />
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
          onClick={() => toggle('effects')}
          className={`${btnBase} px-1.5 font-medium ${
            popover === 'effects' || layer.shadow || layer.glow || (layer.depth && layer.depth > 0)
              ? 'bg-[#0099ff]/15 text-[#0099ff]'
              : 'text-[#cccccc] hover:bg-[#1c1c1c]'
          }`}
        >
          <Sparkles size={12} />
          <span>Effects</span>
        </button>
      )}

      {showAnimateInline && (
        <button
          type="button"
          onClick={() => toggle('animate')}
          className={`${btnBase} px-1.5 font-medium ${
            popover === 'animate' || layer.animation
              ? 'bg-[#0099ff]/15 text-[#0099ff]'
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
        onClick={() => toggle('more')}
        title="More options"
        aria-label="More formatting options"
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
        <div className="studio-popover origin-top-right absolute right-0 top-[calc(100%+8px)] z-50 w-56 space-y-0.5 rounded-[15px] border border-[#262626] bg-[#141414] p-1.5 text-[11.5px] shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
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
              onClick={() => setPopover('effects')}
              className="flex w-full cursor-pointer items-center justify-between rounded-[9px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
            >
              <span className="flex items-center gap-2"><Sparkles size={13} className="text-[#0099ff]" /> Effects &amp; Depth</span>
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
              onClick={() => setPopover('animate')}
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
        </div>
      )}

      {/* POPOVERS */}
      {popover === 'tableFill' && tableData && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 rounded-[15px] border border-[#262626] bg-[#141414] p-3 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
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
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-72 -translate-x-1/2 rounded-[15px] border border-[#262626] bg-[#141414] p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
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
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 space-y-3 rounded-[15px] border border-[#262626] bg-[#141414] p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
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
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-56 -translate-x-1/2 space-y-0.5 rounded-[15px] border border-[#262626] bg-[#141414] p-1.5 text-[11.5px] shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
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

      {popover === 'lineStyle' && layer.kind === 'line' && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 space-y-3 rounded-[15px] border border-[#262626] bg-[#141414] p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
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
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 rounded-[15px] border border-[#262626] bg-[#141414] p-3 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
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
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 space-y-3 rounded-[15px] border border-[#262626] bg-[#141414] p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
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
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-68 -translate-x-1/2 space-y-3 rounded-[15px] border border-[#262626] bg-[#141414] p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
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
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 rounded-[15px] border border-[#262626] bg-[#141414] p-3 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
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
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 space-y-3 rounded-[15px] border border-[#262626] bg-[#141414] p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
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
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 space-y-3 rounded-[15px] border border-[#262626] bg-[#141414] p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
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
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-56 -translate-x-1/2 rounded-[15px] border border-[#262626] bg-[#141414] p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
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
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 space-y-2.5 rounded-[15px] border border-[#262626] bg-[#141414] p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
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
            <div className="border-t border-[#262626] pt-2">
              <div className="flex justify-between text-[11px] text-[#999999]">
                <span>3D Depth extrusion</span>
                <span className="text-white">{layer.depth || 0}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={20}
                step={1}
                value={layer.depth || 0}
                onPointerDown={onBeginHistoryStep}
                onChange={(e) => onUpdate({ depth: Number(e.target.value) })}
                className="mt-1 w-full accent-[#0099ff]"
              />
            </div>
          )}
        </div>
      )}

      {popover === 'animate' && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-64 -translate-x-1/2 rounded-[15px] border border-[#262626] bg-[#141414] p-3 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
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
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-48 -translate-x-1/2 space-y-1 rounded-[15px] border border-[#262626] bg-[#141414] p-1.5 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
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

      {popover === 'adjust' && layer.kind === 'image' && (
        <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+8px)] z-50 w-72 -translate-x-1/2 space-y-2.5 rounded-[15px] border border-[#262626] bg-[#141414] p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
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
                        src={layer.src}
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
  );
}
