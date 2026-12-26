'use client';

import { useMemo, useRef, useState } from 'react';
import { AgGridReact } from 'ag-grid-react';
import {
  AllCommunityModule,
  ModuleRegistry,
  colorSchemeDark,
  themeQuartz,
  type ColDef,
  type GridApi,
} from 'ag-grid-community';
import { Download, Plus, Search, Table2, Trash2, Upload, X } from 'lucide-react';
import {
  addTableCol,
  addTableRow,
  cellKey,
  deleteTableRow,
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

interface DataTableModalProps {
  table: StudioTableData;
  onSave: (next: StudioTableData) => void;
  onClose: () => void;
}

interface GridRowItem {
  __rowIndex: number;
  [colField: string]: string | number;
}

export default function DataTableModal({
  table,
  onSave,
  onClose,
}: DataTableModalProps) {
  const [draft, setDraft] = useState<StudioTableData>(() => ({
    ...table,
    dataMode: true,
    cells: { ...table.cells },
  }));
  const [quickFilter, setQuickFilter] = useState('');
  const [selectedRowIdx, setSelectedRowIdx] = useState<number | null>(null);
  const gridApiRef = useRef<GridApi<GridRowItem> | null>(null);
  const csvFileRef = useRef<HTMLInputElement>(null);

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
        minWidth: 110,
        flex: 1,
      });
    }
    return cols;
  }, [draft.cols, draft.cells]);

  const rowData = useMemo<GridRowItem[]>(() => {
    const rows: GridRowItem[] = [];
    // Row 0 is treated as column header in data mode when rows > 1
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
    setDraft((prev) => ({
      ...prev,
      rows: totalRows,
      cols: totalCols,
      colWidths: Array.from({ length: totalCols }, () => 1 / totalCols),
      rowHeights: Array.from({ length: totalRows }, () => 1 / totalRows),
      cells,
    }));
  };

  return (
    <div
      className="fixed inset-0 z-[130] grid place-items-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Data Table Editor"
        className="flex h-[84vh] w-full max-w-[1060px] flex-col overflow-hidden rounded-[20px] border border-[#262626] bg-[#141414] text-white shadow-[0_30px_90px_rgba(0,0,0,0.88)]"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262626] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#0099ff]/15 text-[#0099ff]">
              <Table2 size={16} />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[14px] font-semibold">Structured Data Table</h2>
                <span className="rounded-full border border-[#262626] bg-[#1c1c1c] px-2 py-0.5 text-[10px] text-[#0099ff]">
                  AG Grid
                </span>
              </div>
              <p className="text-[11px] text-[#888888]">
                Inline cell editing, sorting, filtering, global search &amp; CSV sync
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close data table editor"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-[#999999] hover:bg-[#1c1c1c] hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262626] bg-[#111111] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="flex h-8 w-56 items-center gap-1.5 rounded-[9px] border border-[#262626] bg-[#090909] px-2.5 focus-within:border-[#0099ff]">
              <Search size={13} className="text-[#888888]" />
              <input
                value={quickFilter}
                onChange={(e) => setQuickFilter(e.target.value)}
                placeholder="Search rows…"
                className="min-w-0 flex-1 bg-transparent text-[12px] text-white outline-none placeholder:text-[#666666]"
              />
            </label>
            <button
              type="button"
              onClick={() => setDraft((prev) => addTableRow(prev))}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2.5 text-[11.5px] font-medium hover:border-[#0099ff]"
            >
              <Plus size={12} /> Row
            </button>
            <button
              type="button"
              onClick={() => setDraft((prev) => addTableCol(prev))}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2.5 text-[11.5px] font-medium hover:border-[#0099ff]"
            >
              <Plus size={12} /> Column
            </button>
            <button
              type="button"
              disabled={selectedRowIdx === null || draft.rows <= 2}
              onClick={() => {
                if (selectedRowIdx === null) return;
                setDraft((prev) => deleteTableRow(prev, selectedRowIdx));
                setSelectedRowIdx(null);
              }}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2.5 text-[11.5px] text-[#ff5577] hover:bg-[#ff5577]/15 disabled:opacity-35"
            >
              <Trash2 size={12} /> Delete row
            </button>
          </div>

          <div className="flex items-center gap-1.5">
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
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2.5 text-[11.5px] text-[#cccccc] hover:border-[#0099ff] hover:text-white"
            >
              <Upload size={12} /> Import CSV
            </button>
            <button
              type="button"
              onClick={() =>
                gridApiRef.current?.exportDataAsCsv({
                  fileName: 'pixelify-table.csv',
                })
              }
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2.5 text-[11.5px] text-[#cccccc] hover:border-[#0099ff] hover:text-white"
            >
              <Download size={12} /> Export CSV
            </button>
          </div>
        </div>

        {/* AG Grid Surface */}
        <div className="min-h-0 flex-1 p-3">
          <AgGridReact<GridRowItem>
            theme={darkAgTheme}
            rowData={rowData}
            columnDefs={columnDefs}
            quickFilterText={quickFilter}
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
              setDraft((prev) => ({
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

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#262626] px-5 py-3">
          <span className="text-[11px] text-[#777777]">
            Double-click any cell to edit · Click column headers to sort or open filter menu
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 cursor-pointer rounded-[10px] border border-[#262626] bg-[#1c1c1c] px-4 text-[12px] font-medium text-white hover:border-[#3a3a3a]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="h-9 cursor-pointer rounded-[10px] bg-white px-5 text-[12px] font-semibold text-black hover:bg-white/90"
            >
              Apply to table
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
