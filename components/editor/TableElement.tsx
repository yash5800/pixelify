'use client';

import { useEffect, useRef, useState } from 'react';
import { MoreHorizontal, MoreVertical } from 'lucide-react';
import { FONT_FAMILIES } from '@/components/bgremove/DesignAssets';
import {
  addTableCol,
  addTableRow,
  cellKey,
  deleteTableCol,
  deleteTableRow,
  equalizeTableSizes,
  isLightBackground,
  mergeTableCells,
  moveTableCol,
  moveTableRow,
  unmergeTableCells,
  type StudioTableData,
} from '@/lib/studioTypes';

export interface TableSelectionRange {
  startRow: number;
  startCol: number;
  endRow: number;
  endCol: number;
}

interface TableSelectionControlsProps {
  table: StudioTableData;
  selectionRange: TableSelectionRange | null;
  onSelectRange: (range: TableSelectionRange | null) => void;
  onUpdateTable: (next: StudioTableData, meta?: { rowScale?: number; colScale?: number }) => void;
  onDeleteTable: () => void;
  onMenuOpenChange?: (open: boolean) => void;
}

/**
 * Rendered inside StageCanvas's z-[950] selection overlay so active row/column
 * pills and their dropdown menus ALWAYS sit above the blue selection frame,
 * resize handles, and neighboring layers (exact Canva stacking order).
 */
export function TableSelectionControls({
  table,
  selectionRange,
  onSelectRange,
  onUpdateTable,
  onDeleteTable,
  onMenuOpenChange,
}: TableSelectionControlsProps) {
  const [rowMenuOpen, setRowMenuOpen] = useState(false);
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    onMenuOpenChange?.(rowMenuOpen || colMenuOpen);
  }, [rowMenuOpen, colMenuOpen, onMenuOpenChange]);

  useEffect(() => {
    return () => onMenuOpenChange?.(false);
  }, [onMenuOpenChange]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) {
        setRowMenuOpen(false);
        setColMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRowMenuOpen(false);
        setColMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const minR = selectionRange ? Math.min(selectionRange.startRow, selectionRange.endRow) : -1;
  const maxR = selectionRange ? Math.max(selectionRange.startRow, selectionRange.endRow) : -1;
  const minC = selectionRange ? Math.min(selectionRange.startCol, selectionRange.endCol) : -1;
  const maxC = selectionRange ? Math.max(selectionRange.startCol, selectionRange.endCol) : -1;
  const isMultiCell = selectionRange !== null && (minR !== maxR || minC !== maxC);

  const activeCell = selectionRange ? table.cells[cellKey(minR, minC)] : undefined;
  const isMergedCell = Boolean(
    activeCell && ((activeCell.colSpan || 1) > 1 || (activeCell.rowSpan || 1) > 1)
  );

  const activeRowIndex = minR >= 0 ? Math.min(table.rows - 1, minR) : 0;
  const activeColIndex = minC >= 0 ? Math.min(table.cols - 1, minC) : 0;
  const rowCenterPct =
    (table.rowHeights.slice(0, activeRowIndex).reduce((a, b) => a + b, 0) +
      (table.rowHeights[activeRowIndex] ?? 1 / Math.max(1, table.rows)) / 2) *
    100;
  const colCenterPct =
    (table.colWidths.slice(0, activeColIndex).reduce((a, b) => a + b, 0) +
      (table.colWidths[activeColIndex] ?? 1 / Math.max(1, table.cols)) / 2) *
    100;

  return (
    <div ref={wrapRef} className="pointer-events-none absolute inset-0 z-[998] select-none">
      {/* Active Column `...` Pill */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        style={{ left: `${colCenterPct}%` }}
        className={`pointer-events-auto absolute -top-7 -translate-x-1/2 ${
          colMenuOpen ? 'z-[1005]' : 'z-[996]'
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setRowMenuOpen(false);
            setColMenuOpen((v) => !v);
          }}
          title="Column options"
          aria-label="Column options"
          className={`grid h-5 w-7 cursor-pointer place-items-center rounded-full border transition-colors ${
            colMenuOpen
              ? 'border-[#0099ff] bg-[#16161a] text-[#38bdf8]'
              : 'border-[#303036] bg-[#16161a] text-[#d4d4dc] hover:border-[#0099ff] hover:text-white'
          }`}
        >
          <MoreHorizontal size={12} />
        </button>
        {colMenuOpen && (
          <div className="studio-popover origin-top absolute left-1/2 top-[calc(100%+6px)] z-[1010] w-48 -translate-x-1/2 rounded-[12px] border border-[#303036] bg-[#16161a] p-1 text-[11.5px] text-white">
            <button
              type="button"
              onClick={() => {
                const idx = Math.max(0, activeColIndex - 1);
                const sampleW = table.colWidths[activeColIndex] ?? 1 / Math.max(1, table.cols);
                onUpdateTable(addTableCol(table, idx), { colScale: 1 + sampleW });
                setColMenuOpen(false);
              }}
              className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#23232a]"
            >
              Add column left
            </button>
            <button
              type="button"
              onClick={() => {
                const sampleW = table.colWidths[activeColIndex] ?? 1 / Math.max(1, table.cols);
                onUpdateTable(addTableCol(table, activeColIndex), { colScale: 1 + sampleW });
                setColMenuOpen(false);
              }}
              className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#23232a]"
            >
              Add column right
            </button>
            <div className="my-1 h-px bg-[#26262e]" />
            <button
              type="button"
              disabled={activeColIndex <= 0}
              onClick={() => {
                onUpdateTable(moveTableCol(table, activeColIndex, -1));
                onSelectRange({
                  startRow: activeRowIndex,
                  endRow: activeRowIndex,
                  startCol: Math.max(0, activeColIndex - 1),
                  endCol: Math.max(0, activeColIndex - 1),
                });
                setColMenuOpen(false);
              }}
              className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#23232a] disabled:opacity-35"
            >
              Move column left
            </button>
            <button
              type="button"
              disabled={activeColIndex >= table.cols - 1}
              onClick={() => {
                onUpdateTable(moveTableCol(table, activeColIndex, 1));
                onSelectRange({
                  startRow: activeRowIndex,
                  endRow: activeRowIndex,
                  startCol: Math.min(table.cols - 1, activeColIndex + 1),
                  endCol: Math.min(table.cols - 1, activeColIndex + 1),
                });
                setColMenuOpen(false);
              }}
              className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#23232a] disabled:opacity-35"
            >
              Move column right
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdateTable(equalizeTableSizes(table, 'cols'));
                setColMenuOpen(false);
              }}
              className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#23232a]"
            >
              Size columns equally
            </button>
            {(isMultiCell || isMergedCell) && (
              <>
                <div className="my-1 h-px bg-[#26262e]" />
                {isMultiCell && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateTable(mergeTableCells(table, minR, minC, maxR, maxC));
                      setColMenuOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left text-[#38bdf8] hover:bg-[#23232a]"
                  >
                    Merge cells
                  </button>
                )}
                {isMergedCell && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateTable(unmergeTableCells(table, minR, minC));
                      setColMenuOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left text-[#38bdf8] hover:bg-[#23232a]"
                  >
                    Unmerge cells
                  </button>
                )}
              </>
            )}
            <div className="my-1 h-px bg-[#26262e]" />
            <button
              type="button"
              disabled={table.cols <= 1}
              onClick={() => {
                const delW = table.colWidths[activeColIndex] ?? 1 / Math.max(1, table.cols);
                onUpdateTable(deleteTableCol(table, activeColIndex), {
                  colScale: Math.max(0.05, 1 - delW),
                });
                onSelectRange(null);
                setColMenuOpen(false);
              }}
              className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left text-[#ff6685] hover:bg-[#ff5577]/15 disabled:opacity-35"
            >
              Delete column
            </button>
          </div>
        )}
      </div>

      {/* Active Row `⋮` Pill */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        style={{ top: `${rowCenterPct}%` }}
        className={`pointer-events-auto absolute -left-7 -translate-y-1/2 ${
          rowMenuOpen ? 'z-[1005]' : 'z-[996]'
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setColMenuOpen(false);
            setRowMenuOpen((v) => !v);
          }}
          title="Row options"
          aria-label="Row options"
          className={`grid h-7 w-5 cursor-pointer place-items-center rounded-full border transition-colors ${
            rowMenuOpen
              ? 'border-[#0099ff] bg-[#16161a] text-[#38bdf8]'
              : 'border-[#303036] bg-[#16161a] text-[#d4d4dc] hover:border-[#0099ff] hover:text-white'
          }`}
        >
          <MoreVertical size={12} />
        </button>
        {rowMenuOpen && (
          <div className="studio-popover-right origin-left absolute left-[calc(100%+6px)] top-1/2 z-[1010] w-48 -translate-y-1/2 rounded-[12px] border border-[#303036] bg-[#16161a] p-1 text-[11.5px] text-white">
            <button
              type="button"
              onClick={() => {
                const idx = Math.max(0, activeRowIndex - 1);
                const sampleH = table.rowHeights[activeRowIndex] ?? 1 / Math.max(1, table.rows);
                onUpdateTable(addTableRow(table, idx), { rowScale: 1 + sampleH });
                setRowMenuOpen(false);
              }}
              className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#23232a]"
            >
              Add row above
            </button>
            <button
              type="button"
              onClick={() => {
                const sampleH = table.rowHeights[activeRowIndex] ?? 1 / Math.max(1, table.rows);
                onUpdateTable(addTableRow(table, activeRowIndex), { rowScale: 1 + sampleH });
                setRowMenuOpen(false);
              }}
              className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#23232a]"
            >
              Add row below
            </button>
            <div className="my-1 h-px bg-[#26262e]" />
            <button
              type="button"
              disabled={activeRowIndex <= 0}
              onClick={() => {
                onUpdateTable(moveTableRow(table, activeRowIndex, -1));
                onSelectRange({
                  startRow: Math.max(0, activeRowIndex - 1),
                  endRow: Math.max(0, activeRowIndex - 1),
                  startCol: activeColIndex,
                  endCol: activeColIndex,
                });
                setRowMenuOpen(false);
              }}
              className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#23232a] disabled:opacity-35"
            >
              Move row up
            </button>
            <button
              type="button"
              disabled={activeRowIndex >= table.rows - 1}
              onClick={() => {
                onUpdateTable(moveTableRow(table, activeRowIndex, 1));
                onSelectRange({
                  startRow: Math.min(table.rows - 1, activeRowIndex + 1),
                  endRow: Math.min(table.rows - 1, activeRowIndex + 1),
                  startCol: activeColIndex,
                  endCol: activeColIndex,
                });
                setRowMenuOpen(false);
              }}
              className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#23232a] disabled:opacity-35"
            >
              Move row down
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdateTable(equalizeTableSizes(table, 'rows'));
                setRowMenuOpen(false);
              }}
              className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#23232a]"
            >
              Size rows equally
            </button>
            <div className="my-1 h-px bg-[#26262e]" />
            <button
              type="button"
              disabled={table.rows <= 1}
              onClick={() => {
                const delH = table.rowHeights[activeRowIndex] ?? 1 / Math.max(1, table.rows);
                onUpdateTable(deleteTableRow(table, activeRowIndex), {
                  rowScale: Math.max(0.05, 1 - delH),
                });
                onSelectRange(null);
                setRowMenuOpen(false);
              }}
              className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#23232a] disabled:opacity-35"
            >
              Delete row
            </button>
            <button
              type="button"
              onClick={() => {
                setRowMenuOpen(false);
                onDeleteTable();
              }}
              className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left text-[#ff6685] hover:bg-[#ff5577]/15"
            >
              Delete table
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface TableElementProps {
  table: StudioTableData;
  isSelected: boolean;
  isEditable: boolean;
  visualScale: number;
  zoom: number;
  pageBackground?: string;
  selectionRange: TableSelectionRange | null;
  onSelectRange: (range: TableSelectionRange | null) => void;
  onUpdateTable: (next: StudioTableData, meta?: { rowScale?: number; colScale?: number }) => void;
  onDeleteTable: () => void;
}

export default function TableElement({
  table,
  isSelected,
  isEditable,
  visualScale,
  zoom,
  pageBackground,
  selectionRange,
  onSelectRange,
  onUpdateTable,
}: TableElementProps) {
  const [editingCellKey, setEditingCellKey] = useState<string | null>(null);
  const draggingRangeRef = useRef(false);
  const movedRangeRef = useRef(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onUp = () => {
      draggingRangeRef.current = false;
    };
    window.addEventListener('pointerup', onUp);
    return () => window.removeEventListener('pointerup', onUp);
  }, []);

  useEffect(() => {
    if (!isSelected) setEditingCellKey(null);
  }, [isSelected]);

  const navigateCell = (fromR: number, fromC: number, step: 1 | -1) => {
    const total = table.rows * table.cols;
    let linear = fromR * table.cols + fromC + step;
    for (let guard = 0; guard < total; guard += 1) {
      if (linear < 0) linear = total - 1;
      if (linear >= total) linear = 0;
      const nr = Math.floor(linear / table.cols);
      const nc = linear % table.cols;
      const candidate = table.cells[cellKey(nr, nc)];
      if (!candidate?.mergedInto) {
        onSelectRange({ startRow: nr, startCol: nc, endRow: nr, endCol: nc });
        setEditingCellKey(cellKey(nr, nc));
        return;
      }
      linear += step;
    }
  };

  const beginColResize = (e: React.PointerEvent, colIdx: number) => {
    if (!isEditable || colIdx >= table.cols - 1) return;
    e.preventDefault();
    e.stopPropagation();
    const gridEl = (e.currentTarget as HTMLElement).parentElement;
    if (!gridEl) return;
    const totalW = Math.max(40, gridEl.getBoundingClientRect().width);
    const startX = e.clientX;
    const orig = [...table.colWidths];
    const onMove = (ev: PointerEvent) => {
      const dxFrac = (ev.clientX - startX) / totalW;
      const pairSum = (orig[colIdx] || 0) + (orig[colIdx + 1] || 0);
      const minW = Math.min(0.06, pairSum * 0.25);
      const nextA = Math.max(minW, Math.min(pairSum - minW, orig[colIdx] + dxFrac));
      const nextB = pairSum - nextA;
      const next = [...orig];
      next[colIdx] = nextA;
      next[colIdx + 1] = nextB;
      onUpdateTable({ ...table, colWidths: next });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const beginRowResize = (e: React.PointerEvent, rowIdx: number) => {
    if (!isEditable || rowIdx >= table.rows - 1) return;
    e.preventDefault();
    e.stopPropagation();
    const gridEl = (e.currentTarget as HTMLElement).parentElement;
    if (!gridEl) return;
    const totalH = Math.max(40, gridEl.getBoundingClientRect().height);
    const startY = e.clientY;
    const orig = [...table.rowHeights];
    const onMove = (ev: PointerEvent) => {
      const dyFrac = (ev.clientY - startY) / totalH;
      const pairSum = (orig[rowIdx] || 0) + (orig[rowIdx + 1] || 0);
      const minH = Math.min(0.06, pairSum * 0.25);
      const nextA = Math.max(minH, Math.min(pairSum - minH, orig[rowIdx] + dyFrac));
      const nextB = pairSum - nextA;
      const next = [...orig];
      next[rowIdx] = nextA;
      next[rowIdx + 1] = nextB;
      onUpdateTable({ ...table, rowHeights: next });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const scale = visualScale * zoom;
  const padPx = (table.tableSpacing || 0) * scale;
  const cellPadPx = Math.max(2, (table.cellSpacing ?? 4) * scale);
  const bw = Math.max(1, (table.borderWidth || 1.5) * scale);
  const colTemplate = table.colWidths.map((w) => `${w}fr`).join(' ');
  const rowTemplate = table.rowHeights.map((h) => `${h}fr`).join(' ');

  const minR = selectionRange ? Math.min(selectionRange.startRow, selectionRange.endRow) : -1;
  const maxR = selectionRange ? Math.max(selectionRange.startRow, selectionRange.endRow) : -1;
  const minC = selectionRange ? Math.min(selectionRange.startCol, selectionRange.endCol) : -1;
  const maxC = selectionRange ? Math.max(selectionRange.startCol, selectionRange.endCol) : -1;
  const isMultiCell = selectionRange !== null && (minR !== maxR || minC !== maxC);

  const borderForCell = (r: number, c: number, rSpan: number, cSpan: number) => {
    const preset = table.borderPreset;
    if (preset === 'none') return {};
    const b = `${bw}px solid ${table.borderColor || '#1f2937'}`;
    const isTop = r === 0;
    const isBottom = r + rSpan === table.rows;
    const isLeft = c === 0;
    const isRight = c + cSpan === table.cols;

    return {
      borderTop:
        preset === 'all' || (preset === 'outer' && isTop) || (preset === 'top' && isTop) || (preset === 'inner-h' && !isTop)
          ? b
          : undefined,
      borderBottom:
        preset === 'all' || (preset === 'outer' && isBottom) || (preset === 'bottom' && isBottom) || (preset === 'inner-h' && !isBottom)
          ? b
          : undefined,
      borderLeft:
        preset === 'all' || (preset === 'outer' && isLeft) || (preset === 'left' && isLeft) || (preset === 'inner-v' && !isLeft)
          ? b
          : undefined,
      borderRight:
        preset === 'all' || (preset === 'outer' && isRight) || (preset === 'right' && isRight) || (preset === 'inner-v' && !isRight)
          ? b
          : undefined,
    };
  };

  return (
    <div
      ref={rootRef}
      tabIndex={isSelected ? 0 : -1}
      onKeyDown={(e) => {
        if (!isEditable || !isSelected || editingCellKey) return;
        const r = selectionRange ? Math.min(selectionRange.startRow, selectionRange.endRow) : 0;
        const c = selectionRange ? Math.min(selectionRange.startCol, selectionRange.endCol) : 0;
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          const nr = Math.min(table.rows - 1, r + 1);
          onSelectRange({ startRow: nr, startCol: c, endRow: nr, endCol: c });
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          const nr = Math.max(0, r - 1);
          onSelectRange({ startRow: nr, startCol: c, endRow: nr, endCol: c });
        } else if (e.key === 'ArrowRight' || e.key === 'Tab') {
          e.preventDefault();
          const nc = Math.min(table.cols - 1, c + 1);
          onSelectRange({ startRow: r, startCol: nc, endRow: r, endCol: nc });
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          const nc = Math.max(0, c - 1);
          onSelectRange({ startRow: r, startCol: nc, endRow: r, endCol: nc });
        } else if (e.key === 'Enter' || e.key === 'F2') {
          e.preventDefault();
          onSelectRange({ startRow: r, startCol: c, endRow: r, endCol: c });
          setEditingCellKey(cellKey(r, c));
        } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          const k = cellKey(r, c);
          onSelectRange({ startRow: r, startCol: c, endRow: r, endCol: c });
          onUpdateTable({
            ...table,
            cells: {
              ...table.cells,
              [k]: { ...(table.cells[k] || { text: '' }), text: e.key },
            },
          });
          setEditingCellKey(k);
        }
      }}
      className="studio-no-focus-ring grid h-full w-full overflow-hidden outline-none"
      style={{
        padding: `${padPx}px`,
        gridTemplateColumns: colTemplate,
        gridTemplateRows: rowTemplate,
      }}
    >
      {Array.from({ length: table.rows }).map((_, r) =>
        Array.from({ length: table.cols }).map((__, c) => {
          const key = cellKey(r, c);
          const cell = table.cells[key] || { text: '' };
          if (cell.mergedInto) return null;

          const cSpan = Math.min(table.cols - c, cell.colSpan || 1);
          const rSpan = Math.min(table.rows - r, cell.rowSpan || 1);
          const inRange =
            selectionRange !== null && r >= minR && r <= maxR && c >= minC && c <= maxC;
          const isPrimaryCell =
            isSelected &&
            selectionRange !== null &&
            r === minR &&
            c === minC &&
            !isMultiCell;
          const isEditing = isEditable && editingCellKey === key;
          const matchedFont = FONT_FAMILIES.find((f) => f.id === cell.fontFamily);
          const fontCss = matchedFont
            ? matchedFont.css
            : `'${cell.fontFamily || 'Inter'}', sans-serif`;

          const cellBg =
            cell.bgColor ||
            (r === 0 && table.headerBgColor) ||
            (r > 0 && r % 2 === 1 && table.zebraColor) ||
            (table.defaultBgColor && table.defaultBgColor !== 'transparent'
              ? table.defaultBgColor
              : undefined);
          const effectiveBg = cellBg || pageBackground || '#ffffff';
          const autoInk = isLightBackground(effectiveBg) ? '#0f172a' : '#f4f4f5';
          const resolvedTextColor =
            cell.textColor &&
            (cell.bgColor ||
              (r === 0 && table.headerBgColor) ||
              isLightBackground(effectiveBg) !== isLightBackground(cell.textColor))
              ? cell.textColor
              : r === 0 && table.headerTextColor && table.headerBgColor
                ? table.headerTextColor
                : autoInk;

          return (
            <div
              key={key}
              data-canvas-interactive="true"
              onPointerDown={(e) => {
                if (!isEditable) return;
                if (isSelected) e.stopPropagation();
                draggingRangeRef.current = true;
                movedRangeRef.current = false;
                if (e.shiftKey && selectionRange) {
                  setEditingCellKey(null);
                  onSelectRange({
                    startRow: selectionRange.startRow,
                    startCol: selectionRange.startCol,
                    endRow: r,
                    endCol: c,
                  });
                } else {
                  onSelectRange({ startRow: r, startCol: c, endRow: r, endCol: c });
                }
                rootRef.current?.focus();
              }}
              onPointerEnter={() => {
                if (!isEditable || !draggingRangeRef.current || !selectionRange) return;
                if (r !== selectionRange.startRow || c !== selectionRange.startCol) {
                  movedRangeRef.current = true;
                  setEditingCellKey(null);
                }
                onSelectRange({
                  startRow: selectionRange.startRow,
                  startCol: selectionRange.startCol,
                  endRow: r,
                  endCol: c,
                });
              }}
              onClick={(e) => {
                if (!isEditable || !isSelected || e.shiftKey || movedRangeRef.current) return;
                e.stopPropagation();
                onSelectRange({ startRow: r, startCol: c, endRow: r, endCol: c });
                setEditingCellKey(key);
              }}
              style={{
                gridColumn: `${c + 1} / span ${cSpan}`,
                gridRow: `${r + 1} / span ${rSpan}`,
                backgroundColor: cellBg || 'transparent',
                padding: `${cellPadPx}px`,
                ...borderForCell(r, c, rSpan, cSpan),
                ...(isPrimaryCell
                  ? { boxShadow: 'inset 0 0 0 2px #8b5cf6', zIndex: 20 }
                  : undefined),
              }}
              className={`relative flex min-h-0 min-w-0 cursor-text items-center overflow-hidden ${
                inRange && isSelected && isMultiCell ? 'bg-[#8b5cf6]/12' : ''
              }`}
            >
              {isEditing ? (
                <input
                  autoFocus
                  value={cell.text || ''}
                  onPointerDown={(e) => e.stopPropagation()}
                  onChange={(e) => {
                    onUpdateTable({
                      ...table,
                      cells: {
                        ...table.cells,
                        [key]: { ...cell, text: e.target.value },
                      },
                    });
                  }}
                  onBlur={() => setEditingCellKey(null)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Tab') {
                      e.preventDefault();
                      navigateCell(r, c, e.shiftKey ? -1 : 1);
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      const nextR = Math.min(table.rows - 1, r + 1);
                      if (nextR !== r) {
                        onSelectRange({ startRow: nextR, startCol: c, endRow: nextR, endCol: c });
                        setEditingCellKey(cellKey(nextR, c));
                      } else {
                        setEditingCellKey(null);
                      }
                    } else if (e.key === 'Escape') {
                      setEditingCellKey(null);
                    }
                  }}
                  style={{
                    color: resolvedTextColor,
                    fontFamily: fontCss,
                    fontSize: `${Math.max(8, (cell.fontSize || 16) * scale)}px`,
                    fontWeight: cell.bold ? '700' : '400',
                    fontStyle: cell.italic ? 'italic' : 'normal',
                    textAlign: cell.align || 'left',
                  }}
                  className="studio-no-focus-ring m-0 w-full border-0 bg-transparent p-0 outline-none focus:outline-none"
                />
              ) : (
                <span
                  className={`w-full break-words leading-tight ${
                    cell.badgeColor
                      ? 'inline-flex items-center justify-center rounded-full px-2 py-0.5'
                      : ''
                  }`}
                  style={{
                    backgroundColor: cell.badgeColor || undefined,
                    color: resolvedTextColor,
                    fontFamily: fontCss,
                    fontSize: `${Math.max(8, (cell.fontSize || 16) * scale)}px`,
                    fontWeight: cell.bold ? '700' : '400',
                    fontStyle: cell.italic ? 'italic' : 'normal',
                    textDecoration:
                      [
                        cell.underline ? 'underline' : '',
                        cell.strikethrough ? 'line-through' : '',
                      ]
                        .filter(Boolean)
                        .join(' ') || undefined,
                    textTransform: cell.uppercase ? 'uppercase' : 'none',
                    textAlign: cell.align || 'left',
                  }}
                >
                  {cell.text || ''}
                </span>
              )}
              {isSelected && isEditable && c + cSpan < table.cols && (
                <span
                  onPointerDown={(e) => beginColResize(e, c + cSpan - 1)}
                  title="Drag to resize column"
                  className="absolute inset-y-0 -right-1 z-30 w-2 cursor-col-resize hover:bg-[#0099ff]/60"
                />
              )}
              {isSelected && isEditable && r + rSpan < table.rows && (
                <span
                  onPointerDown={(e) => beginRowResize(e, r + rSpan - 1)}
                  title="Drag to resize row"
                  className="absolute inset-x-0 -bottom-1 z-30 h-2 cursor-row-resize hover:bg-[#0099ff]/60"
                />
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
