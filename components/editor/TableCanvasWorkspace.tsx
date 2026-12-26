'use client';

import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { AgGridReact } from 'ag-grid-react';
import {
  AllCommunityModule,
  ModuleRegistry,
  colorSchemeDark,
  colorSchemeLight,
  themeQuartz,
  type ColDef,
  type GridApi,
} from 'ag-grid-community';
import { ArrowLeft, Download, Plus, Search, Table2, Trash2, Upload } from 'lucide-react';
import {
  addTableCol,
  addTableRow,
  cellKey,
  deleteTableRow,
  isLightBackground,
  type StudioTableData,
} from '@/lib/studioTypes';
import { parseSheetCsv } from '@/lib/studioSheets';

ModuleRegistry.registerModules([AllCommunityModule]);

const darkAgTheme = themeQuartz.withPart(colorSchemeDark).withParams({
  backgroundColor: '#0e0f13',
  headerBackgroundColor: '#171920',
  oddRowBackgroundColor: '#121318',
  borderColor: '#262626',
  accentColor: '#0099ff',
  foregroundColor: '#f4f4f5',
});

const lightAgTheme = themeQuartz.withPart(colorSchemeLight).withParams({
  backgroundColor: '#ffffff',
  headerBackgroundColor: '#f1f5f9',
  oddRowBackgroundColor: '#f8fafc',
  borderColor: '#e2e8f0',
  accentColor: '#0099ff',
  foregroundColor: '#0f172a',
});

export interface TableCanvasWorkspaceHandle {
  getTableData: () => StudioTableData;
}

interface TableCanvasWorkspaceProps {
  table: StudioTableData;
  canvasBackground?: string;
  onSync: (next: StudioTableData) => void;
  onExit: (next: StudioTableData) => void;
}

interface GridRowItem {
  __rowIndex: number;
  [colField: string]: string | number;
}

const TableCanvasWorkspace = forwardRef<
  TableCanvasWorkspaceHandle,
  TableCanvasWorkspaceProps
>(function TableCanvasWorkspace(
  { table, canvasBackground, onSync, onExit },
  ref
) {
  const [draft, setDraft] = useState<StudioTableData>(() => ({
    ...table,
    dataMode: true,
    cells: { ...table.cells },
  }));
  const [quickFilter, setQuickFilter] = useState('');
  const [selectedRowIdx, setSelectedRowIdx] = useState<number | null>(null);
  const gridApiRef = useRef<GridApi<GridRowItem> | null>(null);
  const gridWrapRef = useRef<HTMLDivElement>(null);
  const csvFileRef = useRef<HTMLInputElement>(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  // Refit AG Grid columns cleanly whenever the left rail drawer opens/closes
  useEffect(() => {
    const el = gridWrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        gridApiRef.current?.sizeColumnsToFit();
      });
    });
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  useImperativeHandle(ref, () => ({
    getTableData: () => draftRef.current,
  }));

  const isLight = isLightBackground(
    table.defaultBgColor && table.defaultBgColor !== 'transparent'
      ? table.defaultBgColor
      : canvasBackground || '#0e0f13'
  );

  const columnDefs = useMemo<ColDef<GridRowItem>[]>(() => {
    const cols: ColDef<GridRowItem>[] = [
      {
        headerName: '#',
        field: '__rowIndex',
        width: 56,
        editable: false,
        sortable: false,
        filter: false,
        valueFormatter: (p) => String((p.value ?? 0) + 1),
      },
    ];
    for (let c = 0; c < draft.cols; c += 1) {
      const headerCell = draft.cells[cellKey(0, c)];
      const field = `c${c}`;
      cols.push({
        field,
        headerName: headerCell?.text?.trim() || `Column ${c + 1}`,
        editable: true,
        sortable: true,
        filter: true,
        resizable: true,
        minWidth: 120,
        flex: 1,
      });
    }
    return cols;
  }, [draft.cols, draft.cells]);

  const rowData = useMemo<GridRowItem[]>(() => {
    const rows: GridRowItem[] = [];
    const startR = draft.rows > 1 ? 1 : 0;
    for (let r = startR; r < draft.rows; r += 1) {
      const item: GridRowItem = { __rowIndex: r };
      for (let c = 0; c < draft.cols; c += 1) {
        item[`c${c}`] = draft.cells[cellKey(r, c)]?.text ?? '';
      }
      rows.push(item);
    }
    return rows;
  }, [draft.rows, draft.cols, draft.cells]);

  const updateDraft = (updater: (prev: StudioTableData) => StudioTableData) => {
    setDraft((prev) => {
      const next = updater(prev);
      onSync(next);
      return next;
    });
  };

  const handleImportCsv = async (file: File) => {
    const parsed = parseSheetCsv(await file.text());
    if (!parsed) return;
    const totalRows = Math.max(2, parsed.rows.length + 1);
    const totalCols = Math.max(1, parsed.columns.length);
    const cells: StudioTableData['cells'] = {};
    parsed.columns.forEach((h, c) => {
      cells[cellKey(0, c)] = {
        ...(draft.cells[cellKey(0, c)] || {}),
        text: h,
        bold: true,
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 15,
      };
    });
    parsed.rows.forEach((row, rIdx) => {
      row.forEach((val, c) => {
        cells[cellKey(rIdx + 1, c)] = {
          ...(draft.cells[cellKey(rIdx + 1, c)] || {}),
          text: val,
          fontFamily: 'Inter',
          fontSize: 14,
        };
      });
    });
    updateDraft((prev) => ({
      ...prev,
      rows: totalRows,
      cols: totalCols,
      colWidths: Array.from({ length: totalCols }, () => 1 / totalCols),
      rowHeights: Array.from({ length: totalRows }, () => 1 / totalRows),
      cells,
    }));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#090909] text-white">
      {/* Integrated In-Canvas Toolbar Header */}
      <div className="flex shrink-0 select-none flex-wrap items-center justify-between gap-2 border-b border-[#262626] bg-[#141418] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onExit(draftRef.current)}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] border border-[#2f2f38] bg-[#1e1e24] px-2.5 text-[12px] font-medium text-white transition-colors hover:border-[#0099ff]/60 hover:bg-[#25252e]"
          >
            <ArrowLeft size={13} />
            <span>Back to Canvas</span>
          </button>

          <span className="h-4 w-px bg-[#2c2c34]" />

          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] bg-[#0099ff]/15 text-[#38bdf8]">
            <Table2 size={14} />
          </span>
          <span className="text-[13px] font-semibold">Data Table Grid</span>
          <span className="hidden rounded-full border border-[#2c2c34] bg-[#1b1b22] px-2 py-0.5 text-[10px] font-medium text-[#38bdf8] md:inline">
            AG Grid Live
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <label className="flex h-8 w-44 items-center gap-1.5 rounded-[8px] border border-[#2e2e36] bg-[#0d0d11] px-2.5 focus-within:border-[#0099ff] sm:w-52">
            <Search size={12} className="text-[#888888]" />
            <input
              value={quickFilter}
              onChange={(e) => setQuickFilter(e.target.value)}
              placeholder="Search rows…"
              className="min-w-0 flex-1 bg-transparent text-[11.5px] text-white outline-none placeholder:text-[#666666]"
            />
          </label>
          <button
            type="button"
            onClick={() => updateDraft((prev) => addTableRow(prev))}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] border border-[#2e2e36] bg-[#1a1a20] px-2.5 text-[11.5px] font-medium hover:border-[#0099ff]"
          >
            <Plus size={12} /> Row
          </button>
          <button
            type="button"
            onClick={() => updateDraft((prev) => addTableCol(prev))}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] border border-[#2e2e36] bg-[#1a1a20] px-2.5 text-[11.5px] font-medium hover:border-[#0099ff]"
          >
            <Plus size={12} /> Col
          </button>
          <button
            type="button"
            disabled={selectedRowIdx === null || draft.rows <= 2}
            onClick={() => {
              if (selectedRowIdx === null) return;
              updateDraft((prev) => deleteTableRow(prev, selectedRowIdx));
              setSelectedRowIdx(null);
            }}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] border border-[#2e2e36] bg-[#1a1a20] px-2.5 text-[11.5px] text-[#ff6685] hover:bg-[#ff5577]/15 disabled:opacity-35"
          >
            <Trash2 size={12} /> <span className="hidden sm:inline">Delete</span>
          </button>

          <input
            ref={csvFileRef}
            type="file"
            accept=".csv,.tsv,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportCsv(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => csvFileRef.current?.click()}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] border border-[#2e2e36] bg-[#1a1a20] px-2.5 text-[11.5px] text-[#d4d4dc] hover:border-[#0099ff] hover:text-white"
          >
            <Upload size={12} /> <span className="hidden sm:inline">Import</span>
          </button>
          <button
            type="button"
            onClick={() =>
              gridApiRef.current?.exportDataAsCsv({
                fileName: 'pixelify-table.csv',
              })
            }
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] border border-[#2e2e36] bg-[#1a1a20] px-2.5 text-[11.5px] text-[#d4d4dc] hover:border-[#0099ff] hover:text-white"
          >
            <Download size={12} /> <span className="hidden sm:inline">Export</span>
          </button>
        </div>
      </div>

      {/* Real AG Grid Canvas Surface */}
      <div ref={gridWrapRef} className="min-h-0 flex-1">
        <AgGridReact<GridRowItem>
          theme={isLight ? lightAgTheme : darkAgTheme}
          rowData={rowData}
          columnDefs={columnDefs}
          quickFilterText={quickFilter}
          singleClickEdit
          stopEditingWhenCellsLoseFocus
          rowSelection={{ mode: 'singleRow', checkboxes: false }}
          onGridReady={(e) => {
            gridApiRef.current = e.api;
          }}
          onRowSelected={(e) => {
            if (e.node.isSelected() && e.data) {
              setSelectedRowIdx(e.data.__rowIndex);
            }
          }}
          onCellValueChanged={(e) => {
            if (!e.data || !e.colDef.field?.startsWith('c')) return;
            const colIdx = Number(e.colDef.field.slice(1));
            const rowIdx = e.data.__rowIndex;
            const k = cellKey(rowIdx, colIdx);
            updateDraft((prev) => ({
              ...prev,
              cells: {
                ...prev.cells,
                [k]: {
                  ...(prev.cells[k] || { text: '' }),
                  text: String(e.newValue ?? ''),
                },
              },
            }));
          }}
        />
      </div>
    </div>
  );
});

export default TableCanvasWorkspace;
