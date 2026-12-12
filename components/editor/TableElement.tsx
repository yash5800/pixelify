'use client';

import { useState } from 'react';
import { MoreVertical, Plus } from 'lucide-react';
import { FONT_FAMILIES } from '@/components/bgremove/DesignAssets';
import {
  addTableCol,
  addTableRow,
  cellKey,
  deleteTableCol,
  deleteTableRow,
  equalizeTableSizes,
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

interface TableElementProps {
  table: StudioTableData;
  isSelected: boolean;
  isEditable: boolean;
  visualScale: number;
  zoom: number;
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
  selectionRange,
  onSelectRange,
  onUpdateTable,
  onDeleteTable,
}: TableElementProps) {
  const [editingCellKey, setEditingCellKey] = useState<string | null>(null);
  const [cellMenuOpen, setCellMenuOpen] = useState(false);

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

  const activeCell = selectionRange ? table.cells[cellKey(minR, minC)] : undefined;
  const isMergedCell = Boolean(activeCell && ((activeCell.colSpan || 1) > 1 || (activeCell.rowSpan || 1) > 1));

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
    <div className="relative h-full w-full">
      {/* Floating '+' Row & Column Buttons (matches Image 5) */}
      {isSelected && isEditable && (
        <>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              const sampleW = table.colWidths[table.cols - 1] ?? 1 / Math.max(1, table.cols);
              onUpdateTable(addTableCol(table), { colScale: 1 + sampleW });
            }}
            title="Add column"
            aria-label="Add column"
            className="absolute -top-6 left-1 z-40 grid h-5 w-5 cursor-pointer place-items-center rounded-full border border-[#262626] bg-[#141414] text-white shadow hover:border-[#0099ff] hover:text-[#0099ff]"
          >
            <Plus size={11} />
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              const sampleH = table.rowHeights[table.rows - 1] ?? 1 / Math.max(1, table.rows);
              onUpdateTable(addTableRow(table), { rowScale: 1 + sampleH });
            }}
            title="Add row"
            aria-label="Add row"
            className="absolute -left-6 top-1 z-40 grid h-5 w-5 cursor-pointer place-items-center rounded-full border border-[#262626] bg-[#141414] text-white shadow hover:border-[#0099ff] hover:text-[#0099ff]"
          >
            <Plus size={11} />
          </button>
          {selectionRange && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute -left-7 top-1/2 z-50 -translate-y-1/2"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCellMenuOpen((v) => !v);
                }}
                title="Row & column options"
                className="grid h-7 w-5 cursor-pointer place-items-center rounded-md border border-[#262626] bg-[#141414] text-[#cccccc] shadow hover:border-[#0099ff] hover:text-white"
              >
                <MoreVertical size={12} />
              </button>
              {cellMenuOpen && (
                <div className="absolute left-7 top-0 z-50 w-48 rounded-[12px] border border-[#262626] bg-[#141414] p-1.5 text-[11px] text-white shadow-2xl">
                  <button
                    type="button"
                    onClick={() => {
                      const sampleH = table.rowHeights[Math.max(0, Math.min(table.rows - 1, minR))] ?? 1 / Math.max(1, table.rows);
                      onUpdateTable(addTableRow(table, minR), { rowScale: 1 + sampleH });
                      setCellMenuOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
                  >
                    + Add row below
                  </button>
                  <button
                    type="button"
                    disabled={table.rows <= 1}
                    onClick={() => {
                      const delH = table.rowHeights[Math.max(0, Math.min(table.rows - 1, minR))] ?? 1 / Math.max(1, table.rows);
                      onUpdateTable(deleteTableRow(table, minR), { rowScale: Math.max(0.05, 1 - delH) });
                      onSelectRange(null);
                      setCellMenuOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c] disabled:opacity-35"
                  >
                    Delete row
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const sampleW = table.colWidths[Math.max(0, Math.min(table.cols - 1, minC))] ?? 1 / Math.max(1, table.cols);
                      onUpdateTable(addTableCol(table, minC), { colScale: 1 + sampleW });
                      setCellMenuOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
                  >
                    + Add column right
                  </button>
                  <button
                    type="button"
                    disabled={table.cols <= 1}
                    onClick={() => {
                      const delW = table.colWidths[Math.max(0, Math.min(table.cols - 1, minC))] ?? 1 / Math.max(1, table.cols);
                      onUpdateTable(deleteTableCol(table, minC), { colScale: Math.max(0.05, 1 - delW) });
                      onSelectRange(null);
                      setCellMenuOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c] disabled:opacity-35"
                  >
                    Delete column
                  </button>
                  <div className="my-1 h-px bg-[#262626]" />
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateTable(equalizeTableSizes(table, 'both'));
                      setCellMenuOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c]"
                  >
                    Size rows &amp; cols equally
                  </button>
                  <button
                    type="button"
                    disabled={minR <= 0}
                    onClick={() => {
                      onUpdateTable(moveTableRow(table, minR, -1));
                      setCellMenuOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c] disabled:opacity-35"
                  >
                    Move row up
                  </button>
                  <button
                    type="button"
                    disabled={minC >= table.cols - 1}
                    onClick={() => {
                      onUpdateTable(moveTableCol(table, minC, 1));
                      setCellMenuOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left hover:bg-[#1c1c1c] disabled:opacity-35"
                  >
                    Move column right
                  </button>
                  {isMultiCell && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateTable(mergeTableCells(table, minR, minC, maxR, maxC));
                        setCellMenuOpen(false);
                      }}
                      className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left text-[#0099ff] hover:bg-[#1c1c1c]"
                    >
                      Merge selected cells
                    </button>
                  )}
                  {isMergedCell && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateTable(unmergeTableCells(table, minR, minC));
                        setCellMenuOpen(false);
                      }}
                      className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left text-[#0099ff] hover:bg-[#1c1c1c]"
                    >
                      Unmerge cells
                    </button>
                  )}
                  <div className="my-1 h-px bg-[#262626]" />
                  <button
                    type="button"
                    onClick={() => {
                      setCellMenuOpen(false);
                      onDeleteTable();
                    }}
                    className="flex w-full cursor-pointer items-center rounded-[8px] px-2.5 py-1.5 text-left text-[#ff5577] hover:bg-[#ff5577]/15"
                  >
                    Delete table
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* CSS Grid Table */}
      <div
        className="grid h-full w-full overflow-hidden"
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
              selectionRange !== null &&
              r >= minR &&
              r <= maxR &&
              c >= minC &&
              c <= maxC;
            const isEditing = isEditable && editingCellKey === key;
            const matchedFont = FONT_FAMILIES.find((f) => f.id === cell.fontFamily);
            const fontCss = matchedFont
              ? matchedFont.css
              : `'${cell.fontFamily || 'Inter'}', sans-serif`;

            return (
              <div
                key={key}
                onClick={(e) => {
                  if (!isEditable) return;
                  e.stopPropagation();
                  if (e.shiftKey && selectionRange) {
                    onSelectRange({
                      startRow: selectionRange.startRow,
                      startCol: selectionRange.startCol,
                      endRow: r,
                      endCol: c,
                    });
                  } else {
                    onSelectRange({ startRow: r, startCol: c, endRow: r, endCol: c });
                  }
                }}
                onDoubleClick={(e) => {
                  if (!isEditable) return;
                  e.stopPropagation();
                  onSelectRange({ startRow: r, startCol: c, endRow: r, endCol: c });
                  setEditingCellKey(key);
                }}
                style={{
                  gridColumn: `${c + 1} / span ${cSpan}`,
                  gridRow: `${r + 1} / span ${rSpan}`,
                  backgroundColor: cell.bgColor || table.defaultBgColor || 'transparent',
                  padding: `${cellPadPx}px`,
                  ...borderForCell(r, c, rSpan, cSpan),
                }}
                className={`relative flex min-h-0 min-w-0 items-center overflow-hidden ${
                  inRange && isSelected ? 'ring-1 ring-inset ring-[#0099ff] bg-[#0099ff]/10' : ''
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
                      if (e.key === 'Enter' || e.key === 'Escape') {
                        setEditingCellKey(null);
                      }
                    }}
                    style={{
                      color: cell.textColor || '#090909',
                      fontFamily: fontCss,
                      fontSize: `${Math.max(8, (cell.fontSize || 16) * scale)}px`,
                      fontWeight: cell.bold ? '700' : '400',
                      fontStyle: cell.italic ? 'italic' : 'normal',
                      textAlign: cell.align || 'left',
                    }}
                    className="w-full bg-transparent outline-none"
                  />
                ) : (
                  <span
                    className="w-full break-words leading-tight"
                    style={{
                      color: cell.textColor || '#090909',
                      fontFamily: fontCss,
                      fontSize: `${Math.max(8, (cell.fontSize || 16) * scale)}px`,
                      fontWeight: cell.bold ? '700' : '400',
                      fontStyle: cell.italic ? 'italic' : 'normal',
                      textDecoration: [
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
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
