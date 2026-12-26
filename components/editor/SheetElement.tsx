'use client';

import { useEffect, useRef, useState } from 'react';
import { Expand, Plus } from 'lucide-react';
import { isLightBackground } from '@/lib/studioTypes';
import type { SheetSpec } from '../bgremove/elementSpecs';
import {
  colIndexToLetters,
  evaluateSheetCellDisplay,
  formatCellAddress,
  getRawCellInput,
} from '@/lib/studioSheetEval';

interface SheetElementProps {
  sheet: SheetSpec;
  isSelected: boolean;
  isEditable: boolean;
  visualScale: number;
  zoom: number;
  pageBackground?: string;
  selectedCell: { row: number; col: number } | null;
  onSelectCell: (cell: { row: number; col: number }) => void;
  onOpenUniver?: () => void;
  onUpdateSheet: (next: SheetSpec, growthMeta?: { addedRows?: number; addedCols?: number }) => void;
}

export default function SheetElement({
  sheet,
  isSelected,
  isEditable,
  visualScale,
  zoom,
  pageBackground,
  selectedCell,
  onSelectCell,
  onOpenUniver,
  onUpdateSheet,
}: SheetElementProps) {
  const [editingCell, setEditingCell] = useState<{ row: number; col: number } | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [rangeEnd, setRangeEnd] = useState<{ row: number; col: number } | null>(null);
  const [liveColWidths, setLiveColWidths] = useState<number[] | null>(null);
  const dragStartRef = useRef<{ row: number; col: number; x: number; y: number; moved: boolean } | null>(null);
  const resizeRef = useRef<{
    col: number;
    startX: number;
    startWidth: number;
    base: number[];
    latest: number[] | null;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const up = () => {
      dragStartRef.current = null;
    };
    window.addEventListener('pointerup', up);
    return () => window.removeEventListener('pointerup', up);
  }, []);

  // Column-boundary drag resize (commits a single history step on release).
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const r = resizeRef.current;
      if (!r) return;
      const next = [...r.base];
      next[r.col] = Math.max(48, Math.min(420, Math.round(r.startWidth + (e.clientX - r.startX))));
      r.latest = next;
      setLiveColWidths(next);
    };
    const up = () => {
      const r = resizeRef.current;
      if (!r) return;
      resizeRef.current = null;
      if (r.latest) onUpdateSheet({ ...sheet, colWidths: r.latest });
      setLiveColWidths(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, [sheet, onUpdateSheet]);

  useEffect(() => {
    if (!isSelected) {
      setEditingCell(null);
      setEditingTitle(false);
    }
  }, [isSelected]);

  const rawTheme = sheet.theme || 'auto';
  const effectiveTheme =
    rawTheme === 'auto'
      ? isLightBackground(pageBackground || '#121318')
        ? 'light'
        : 'dark'
      : rawTheme;
  const isLight = effectiveTheme === 'light';
  const bg = isLight ? '#ffffff' : '#121318';
  const headerBg = effectiveTheme === 'accent' ? '#0c2742' : isLight ? '#f1f5f9' : '#1e2028';
  const gutterBg = isLight ? '#f8fafc' : '#181a20';
  const gridStroke = isLight ? '#e2e8f0' : 'rgba(255,255,255,0.12)';
  const textMain = isLight ? '#0f172a' : '#f4f4f5';
  const textMuted = isLight ? '#64748b' : '#9ca3af';

  const cols = Math.max(1, sheet.columns.length);
  const totalRows = sheet.rows.length + 1;
  const scale = Math.max(0.55, visualScale * zoom);
  const storedColWidths =
    sheet.colWidths?.length === cols
      ? sheet.colWidths
      : Array.from({ length: cols }, () => 110);
  const colWidths =
    liveColWidths && liveColWidths.length === cols ? liveColWidths : storedColWidths;
  const totalColW = colWidths.reduce((a, b) => a + b, 0) || cols * 110;
  const colFr = colWidths.map((w) => `${Math.max(10, (w / totalColW) * 100)}fr`).join(' ');

  const commitCellValue = (row: number, col: number, value: string) => {
    const key = `${row}:${col}`;
    const nextFormulas = { ...(sheet.formulas || {}) };
    if (value.trim().startsWith('=')) {
      nextFormulas[key] = value.trim();
    } else {
      delete nextFormulas[key];
    }

    if (row === 0) {
      const nextCols = [...sheet.columns];
      nextCols[col] = value;
      onUpdateSheet({ ...sheet, columns: nextCols, formulas: nextFormulas });
      return;
    }

    const nextRows = sheet.rows.map((r) => [...r]);
    while (nextRows.length < row) {
      nextRows.push(Array.from({ length: cols }, () => ''));
    }
    const target = [...(nextRows[row - 1] || Array.from({ length: cols }, () => ''))];
    target[col] = value;
    nextRows[row - 1] = target;
    onUpdateSheet({ ...sheet, rows: nextRows, formulas: nextFormulas });
  };

  const handleContainerKeyDown = (e: React.KeyboardEvent) => {
    if (!isSelected || !isEditable || editingCell || editingTitle) return;
    const cur = selectedCell || { row: 0, col: 0 };
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nr = Math.min(totalRows - 1, cur.row + 1);
      onSelectCell({ row: nr, col: cur.col });
      setRangeEnd({ row: nr, col: cur.col });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const nr = Math.max(0, cur.row - 1);
      onSelectCell({ row: nr, col: cur.col });
      setRangeEnd({ row: nr, col: cur.col });
    } else if (e.key === 'ArrowRight' || e.key === 'Tab') {
      e.preventDefault();
      const nc = Math.min(cols - 1, cur.col + 1);
      onSelectCell({ row: cur.row, col: nc });
      setRangeEnd({ row: cur.row, col: nc });
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const nc = Math.max(0, cur.col - 1);
      onSelectCell({ row: cur.row, col: nc });
      setRangeEnd({ row: cur.row, col: nc });
    } else if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault();
      setEditingCell(cur);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      commitCellValue(cur.row, cur.col, '');
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      commitCellValue(cur.row, cur.col, e.key);
      setEditingCell(cur);
    }
  };

  const r0 = selectedCell ? Math.min(selectedCell.row, rangeEnd?.row ?? selectedCell.row) : -1;
  const r1 = selectedCell ? Math.max(selectedCell.row, rangeEnd?.row ?? selectedCell.row) : -1;
  const c0 = selectedCell ? Math.min(selectedCell.col, rangeEnd?.col ?? selectedCell.col) : -1;
  const c1 = selectedCell ? Math.max(selectedCell.col, rangeEnd?.col ?? selectedCell.col) : -1;

  return (
    <div
      ref={containerRef}
      tabIndex={isSelected ? 0 : -1}
      onKeyDown={handleContainerKeyDown}
      className="relative flex h-full w-full select-none flex-col overflow-hidden rounded-[8px] outline-none"
      style={{
        backgroundColor: bg,
        border: isSelected ? 'none' : `1px solid ${gridStroke}`,
        color: textMain,
        fontSize: `${Math.max(10, 12 * scale)}px`,
      }}
    >
      {/* Title Row — single-click rename when selected */}
      {(sheet.title !== undefined || isSelected) && (
        <div
          className="flex items-center justify-between gap-2 border-b px-3 py-1.5"
          style={{ borderColor: gridStroke }}
        >
          {editingTitle ? (
            <input
              autoFocus
              data-canvas-interactive="true"
              value={sheet.title || ''}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) => onUpdateSheet({ ...sheet, title: e.target.value })}
              onBlur={() => setEditingTitle(false)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter' || e.key === 'Escape') setEditingTitle(false);
              }}
              className="studio-no-focus-ring w-full bg-transparent font-bold outline-none"
              style={{ color: textMain }}
            />
          ) : (
            <span
              data-canvas-interactive="true"
              onClick={(e) => {
                if (!isEditable || !isSelected) return;
                e.stopPropagation();
                setEditingTitle(true);
              }}
              className="cursor-text truncate font-bold"
            >
              {sheet.title || 'Spreadsheet'}
            </span>
          )}
          {isSelected && isEditable && (
            <div className="flex shrink-0 items-center gap-1" data-canvas-interactive="true">
              {onOpenUniver && (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenUniver();
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded bg-[#22c55e]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#16a34a] hover:bg-[#22c55e]/25 dark:text-[#4ade80]"
                  style={{ color: isLight ? '#15803d' : '#4ade80' }}
                >
                  <Expand className="h-2.5 w-2.5" /> Univer
                </button>
              )}
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdateSheet(
                    {
                      ...sheet,
                      rows: [...sheet.rows, Array.from({ length: cols }, () => '')],
                    },
                    { addedRows: 1 }
                  );
                }}
                className="inline-flex cursor-pointer items-center gap-0.5 rounded bg-[#0099ff]/15 px-1.5 py-0.5 text-[10px] font-medium hover:bg-[#0099ff]/25"
                style={{ color: isLight ? '#0369a1' : '#38bdf8' }}
              >
                <Plus className="h-2.5 w-2.5" /> Row
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdateSheet(
                    {
                      ...sheet,
                      columns: [...sheet.columns, `Col ${cols + 1}`],
                      rows: sheet.rows.map((r) => [...r, '']),
                      colWidths: [...colWidths, 110],
                    },
                    { addedCols: 1 }
                  );
                }}
                className="inline-flex cursor-pointer items-center gap-0.5 rounded bg-[#0099ff]/15 px-1.5 py-0.5 text-[10px] font-medium hover:bg-[#0099ff]/25"
                style={{ color: isLight ? '#0369a1' : '#38bdf8' }}
              >
                <Plus className="h-2.5 w-2.5" /> Col
              </button>
            </div>
          )}
        </div>
      )}

      {/* Formula Bar — live fx editor for the selected cell */}
      {isSelected && isEditable && (() => {
        const cur = selectedCell || { row: 0, col: 0 };
        const fxRaw = getRawCellInput(sheet, cur.row, cur.col);
        const fxEvaluated = evaluateSheetCellDisplay(sheet, cur.row, cur.col);
        return (
          <div
            data-canvas-interactive="true"
            onPointerDown={(e) => e.stopPropagation()}
            className="flex items-center gap-1.5 border-b px-2 py-1"
            style={{ borderColor: gridStroke, backgroundColor: isLight ? '#f8fafc' : '#16181e' }}
          >
            <span
              className="w-9 shrink-0 rounded border px-1 py-0.5 text-center font-mono text-[10px] font-semibold"
              style={{ borderColor: gridStroke, color: isLight ? '#0369a1' : '#7dd3fc' }}
            >
              {formatCellAddress(cur.row, cur.col)}
            </span>
            <span className="shrink-0 font-serif text-[11px] italic" style={{ color: textMuted }}>
              fx
            </span>
            <input
              value={fxRaw}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) => {
                if (!selectedCell) onSelectCell(cur);
                commitCellValue(cur.row, cur.col, e.target.value);
              }}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter' || e.key === 'Escape') {
                  e.currentTarget.blur();
                  containerRef.current?.focus();
                }
              }}
              placeholder="Value or =SUM(B2:B5)"
              className="studio-no-focus-ring min-w-0 flex-1 bg-transparent text-[11px] outline-none"
              style={{ color: textMain }}
            />
            {fxRaw.trim().startsWith('=') && (
              <span
                className="max-w-[38%] shrink-0 truncate text-[10px] font-semibold tabular-nums"
                style={{ color: isLight ? '#047857' : '#4ade80' }}
              >
                {fxEvaluated}
              </span>
            )}
          </div>
        );
      })()}

      {/* Spreadsheet Grid */}
      <div className="flex-1 overflow-auto">
        <div
          className="grid w-full"
          style={{
            gridTemplateColumns:
              sheet.showGridLetters !== false ? `34px ${colFr}` : colFr,
          }}
        >
          {sheet.showGridLetters !== false && (
            <>
              <div
                className="border-b border-r px-1 py-1 text-center text-[10px] font-semibold"
                style={{ backgroundColor: gutterBg, borderColor: gridStroke, color: textMuted }}
              />
              {sheet.columns.map((_, cIdx) => (
                <div
                  key={`letter-${cIdx}`}
                  className="group/colhead relative border-b border-r px-2 py-1 text-center text-[10px] font-semibold"
                  style={{ backgroundColor: gutterBg, borderColor: gridStroke, color: textMuted }}
                >
                  {colIndexToLetters(cIdx)}
                  {isEditable && (
                    <span
                      title="Drag to resize column"
                      data-canvas-interactive="true"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        resizeRef.current = {
                          col: cIdx,
                          startX: e.clientX,
                          startWidth: storedColWidths[cIdx] || 110,
                          base: [...storedColWidths],
                          latest: null,
                        };
                      }}
                      className="absolute right-[-3px] top-0 z-10 h-full w-[6px] cursor-col-resize hover:bg-[#0099ff]/50"
                    />
                  )}
                </div>
              ))}
            </>
          )}

          {Array.from({ length: totalRows }).map((_, rIdx) => (
            <div key={`row-wrap-${rIdx}`} className="contents">
              {sheet.showGridLetters !== false && (
                <div
                  className="border-b border-r px-1 py-1.5 text-center text-[10px] font-medium"
                  style={{ backgroundColor: gutterBg, borderColor: gridStroke, color: textMuted }}
                >
                  {rIdx + 1}
                </div>
              )}
              {Array.from({ length: cols }).map((__, cIdx) => {
                const isEditing =
                  isEditable && editingCell?.row === rIdx && editingCell?.col === cIdx;
                const isPrimarySelected =
                  isSelected && selectedCell?.row === rIdx && selectedCell?.col === cIdx;
                const inRange =
                  isSelected && rIdx >= r0 && rIdx <= r1 && cIdx >= c0 && cIdx <= c1;
                const fmt = sheet.cellFormats?.[`${rIdx}:${cIdx}`];
                const rawInput = getRawCellInput(sheet, rIdx, cIdx);
                const display = evaluateSheetCellDisplay(sheet, rIdx, cIdx);
                const isNum =
                  rIdx > 0 &&
                  display !== '' &&
                  !Number.isNaN(Number(display.replace(/[$,%\s,]/g, '')));
                const cellBg = fmt?.bgColor || (rIdx === 0 ? headerBg : bg);
                const autoCellInk =
                  fmt?.textColor ||
                  (fmt?.bgColor
                    ? isLightBackground(fmt.bgColor)
                      ? '#0f172a'
                      : '#f4f4f5'
                    : textMain);

                return (
                  <div
                    key={`${rIdx}:${cIdx}`}
                    data-canvas-interactive="true"
                    onPointerDown={(e) => {
                      if (!isEditable) return;
                      if (isSelected) e.stopPropagation();
                      dragStartRef.current = {
                        row: rIdx,
                        col: cIdx,
                        x: e.clientX,
                        y: e.clientY,
                        moved: false,
                      };
                      onSelectCell({ row: rIdx, col: cIdx });
                      setRangeEnd({ row: rIdx, col: cIdx });
                      containerRef.current?.focus();
                    }}
                    onPointerEnter={(e) => {
                      const ds = dragStartRef.current;
                      if (!ds) return;
                      if (Math.hypot(e.clientX - ds.x, e.clientY - ds.y) > 4) {
                        ds.moved = true;
                        setEditingCell(null);
                        setRangeEnd({ row: rIdx, col: cIdx });
                      }
                    }}
                    onClick={(e) => {
                      if (!isEditable || !isSelected) return;
                      e.stopPropagation();
                      const ds = dragStartRef.current;
                      if (ds?.moved) return;
                      // True single-click inline edit when sheet is already selected!
                      setEditingCell({ row: rIdx, col: cIdx });
                    }}
                    style={{
                      backgroundColor: inRange && !isPrimarySelected
                        ? isLight
                          ? 'rgba(0,153,255,0.10)'
                          : 'rgba(0,153,255,0.18)'
                        : isPrimarySelected && !isEditing
                          ? isLight
                            ? 'rgba(0,153,255,0.10)'
                            : 'rgba(0,153,255,0.16)'
                          : cellBg,
                      borderColor: gridStroke,
                      color: autoCellInk,
                      fontWeight: fmt?.bold || rIdx === 0 ? 700 : 400,
                      fontStyle: fmt?.italic ? 'italic' : 'normal',
                      textAlign: fmt?.align || (isNum && !fmt?.badgeColor ? 'right' : 'left'),
                      boxShadow: isPrimarySelected && !isEditing ? 'inset 0 0 0 2px #0099ff' : undefined,
                    }}
                    className={`relative min-h-[28px] cursor-text truncate border-b border-r px-2 py-1.5 ${
                      isPrimarySelected && !isEditing && fmt?.badgeColor ? 'whitespace-nowrap' : ''
                    }`}
                  >
                    {isEditing ? (
                      <input
                        autoFocus
                        value={rawInput}
                        onPointerDown={(e) => e.stopPropagation()}
                        onChange={(e) => commitCellValue(rIdx, cIdx, e.target.value)}
                        onBlur={() => setEditingCell(null)}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            setEditingCell(null);
                            const nr = Math.min(totalRows - 1, rIdx + 1);
                            onSelectCell({ row: nr, col: cIdx });
                          } else if (e.key === 'Tab') {
                            e.preventDefault();
                            setEditingCell(null);
                            const nc = Math.min(cols - 1, cIdx + 1);
                            onSelectCell({ row: rIdx, col: nc });
                          } else if (e.key === 'Escape') {
                            setEditingCell(null);
                          }
                        }}
                        className="studio-no-focus-ring w-full bg-transparent outline-none"
                        style={{ color: autoCellInk }}
                      />
                    ) : fmt?.badgeColor && display !== '' ? (
                      <span
                        className="inline-block max-w-full truncate rounded-full px-2 py-0.5 align-middle text-[10px] font-semibold leading-tight"
                        style={{
                          backgroundColor: fmt.badgeColor,
                          color:
                            fmt.textColor ||
                            (isLightBackground(fmt.badgeColor) ? '#0f172a' : '#ffffff'),
                        }}
                      >
                        {display}
                      </span>
                    ) : (
                      <span>{display}</span>
                    )}
                    {isPrimarySelected && !isEditing && isEditable && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-0.5 right-0.5 h-1.5 w-1.5 rounded-[1px] border border-white bg-[#0099ff]"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
