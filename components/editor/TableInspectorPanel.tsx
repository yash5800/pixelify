'use client';

import { useRef } from 'react';
import { Download, Expand, Plus, Table2, Trash2, Upload, X } from 'lucide-react';
import {
  addTableCol,
  addTableRow,
  cellKey,
  createDefaultTable,
  deleteTableRow,
  type StudioTableData,
} from '@/lib/studioTypes';
import type { TableSelectionRange } from './TableElement';

interface TableInspectorPanelProps {
  tableData: StudioTableData;
  selection: TableSelectionRange | null;
  onChange: (next: StudioTableData) => void;
  onClose: () => void;
  onExpandGrid?: () => void;
}

const TABLE_PRESETS = [
  { id: 'auto', label: 'Auto (Transparent)', headerBg: undefined, headerText: undefined, cellText: undefined, altRowBg: undefined, borderColor: 'rgba(148,163,184,0.35)' },
  { id: 'dark', label: 'Dark SaaS', headerBg: '#1d2230', headerText: '#ffffff', cellText: '#f4f4f5', altRowBg: 'rgba(255,255,255,0.04)', borderColor: '#2e3446' },
  { id: 'indigo', label: 'Modern Indigo', headerBg: '#4f46e5', headerText: '#ffffff', cellText: '#e5e7eb', altRowBg: 'rgba(79,70,229,0.08)', borderColor: '#3730a3' },
  { id: 'emerald', label: 'Emerald Report', headerBg: '#065f46', headerText: '#ecfdf5', cellText: '#f4f4f5', altRowBg: 'rgba(16,185,129,0.07)', borderColor: '#047857' },
  { id: 'light', label: 'Minimal Light', headerBg: '#f1f5f9', headerText: '#0f172a', cellText: '#0f172a', altRowBg: 'rgba(15,23,42,0.03)', borderColor: '#cbd5e1' },
];

export default function TableInspectorPanel({
  tableData,
  selection,
  onChange,
  onClose,
  onExpandGrid,
}: TableInspectorPanelProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const { rows, cols } = tableData;

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const txt = await f.text();
    const lines = txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length) {
      const sep = lines[0].includes('\t') ? '\t' : ',';
      const parsed = lines.map((l) => l.split(sep).map((c) => c.trim().replace(/^["']|["']$/g, '')));
      const maxC = Math.max(...parsed.map((r) => r.length), 1);
      const next = createDefaultTable(
        parsed.length,
        maxC,
        tableData.borderColor,
        tableData.headerTextColor || '#ffffff'
      );
      parsed.forEach((rowVals, r) => {
        rowVals.forEach((val, c) => {
          next.cells[cellKey(r, c)] = {
            ...(next.cells[cellKey(r, c)] || { text: '' }),
            text: val,
            bold: r === 0,
            textColor: r === 0 ? tableData.headerTextColor || '#ffffff' : '#f4f4f5',
          };
        });
      });
      onChange({
        ...tableData,
        rows: parsed.length,
        cols: maxC,
        colWidths: next.colWidths,
        rowHeights: next.rowHeights,
        cells: next.cells,
      });
    }
    e.target.value = '';
  };

  const handleExportCsv = () => {
    const out: string[] = [];
    for (let r = 0; r < rows; r += 1) {
      const rowVals: string[] = [];
      for (let c = 0; c < cols; c += 1) {
        const val = tableData.cells[cellKey(r, c)]?.text || '';
        rowVals.push(val.includes(',') ? `"${val.replace(/"/g, '""')}"` : val);
      }
      out.push(rowVals.join(','));
    }
    const blob = new Blob([out.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'table-data.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const applyThemePreset = (p: (typeof TABLE_PRESETS)[number]) => {
    const nextCells = { ...tableData.cells };
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const k = cellKey(r, c);
        if (nextCells[k]) {
          nextCells[k] = {
            ...nextCells[k],
            textColor: r === 0 ? p.headerText : p.cellText,
          };
        }
      }
    }
    onChange({
      ...tableData,
      themeId: p.id,
      headerBgColor: p.headerBg,
      headerTextColor: p.headerText,
      zebraColor: p.altRowBg,
      borderColor: p.borderColor,
      cells: nextCells,
    });
  };

  const applySelectedCellBg = (bg: string) => {
    if (!selection) return;
    const nextCells = { ...tableData.cells };
    const r0 = Math.min(selection.startRow, selection.endRow);
    const r1 = Math.max(selection.startRow, selection.endRow);
    const c0 = Math.min(selection.startCol, selection.endCol);
    const c1 = Math.max(selection.startCol, selection.endCol);
    for (let r = r0; r <= r1; r += 1) {
      for (let c = c0; c <= c1; c += 1) {
        const key = cellKey(r, c);
        nextCells[key] = {
          ...(nextCells[key] || { text: '' }),
          bgColor: bg === 'transparent' ? undefined : bg,
        };
      }
    }
    onChange({ ...tableData, cells: nextCells });
  };

  return (
    <div className="flex h-full flex-col bg-[#141414] text-neutral-100 select-none">
      <div className="flex items-center justify-between border-b border-[#262626] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Table2 className="h-4 w-4 text-[#0099ff]" />
          <span className="text-[13px] font-semibold">Table</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-neutral-400 hover:bg-[#242424] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4 text-[12px]">
        <div className="text-[11px] leading-relaxed text-neutral-400">
          Single-click any cell to edit inline. Drag across cells to select a range.
        </div>

        {/* Structure Controls */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
            Structure ({rows} × {cols})
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onChange(addTableRow(tableData, rows))}
              className="flex items-center justify-center gap-1 rounded-md border border-[#303038] bg-[#1b1b20] py-1.5 hover:bg-[#26262e]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Row
            </button>
            <button
              type="button"
              onClick={() => onChange(addTableCol(tableData, cols))}
              className="flex items-center justify-center gap-1 rounded-md border border-[#303038] bg-[#1b1b20] py-1.5 hover:bg-[#26262e]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Col
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              const target = selection ? Math.min(selection.startRow, selection.endRow) : rows - 1;
              onChange(deleteTableRow(tableData, target));
            }}
            disabled={rows <= 1}
            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-[#303038] bg-[#1b1b20] py-1.5 text-neutral-300 hover:bg-red-500/15 hover:text-red-300 disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete {selection ? `Row ${Math.min(selection.startRow, selection.endRow) + 1}` : 'Last Row'}
          </button>
        </div>

        {/* Theme Presets */}
        <div className="space-y-2 border-t border-[#262626] pt-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
            Table Themes
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {TABLE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyThemePreset(p)}
                className="flex items-center gap-2 rounded-md border border-[#303038] bg-[#1b1b20] px-2 py-2 text-left text-[11px] hover:border-[#0099ff]"
              >
                <span className="h-3.5 w-3.5 rounded-sm shrink-0" style={{ backgroundColor: p.headerBg }} />
                <span className="truncate">{p.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Styling Options */}
        <div className="space-y-2.5 border-t border-[#262626] pt-3">
          <div className="flex items-center justify-between">
            <span>Header fill</span>
            <input
              type="color"
              value={tableData.headerBgColor || '#1d2230'}
              onChange={(e) => onChange({ ...tableData, headerBgColor: e.target.value })}
              className="h-6 w-8 cursor-pointer rounded border border-[#303038] bg-transparent"
            />
          </div>
          <div className="flex items-center justify-between">
            <span>Border color</span>
            <input
              type="color"
              value={tableData.borderColor || '#2e3446'}
              onChange={(e) => onChange({ ...tableData, borderColor: e.target.value })}
              className="h-6 w-8 cursor-pointer rounded border border-[#303038] bg-transparent"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-[11px] text-neutral-400">
              <span>Border width</span>
              <span>{tableData.borderWidth ?? 1}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={4}
              step={0.5}
              value={tableData.borderWidth ?? 1}
              onChange={(e) => onChange({ ...tableData, borderWidth: Number(e.target.value) })}
              className="w-full accent-[#0099ff]"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-[11px] text-neutral-400">
              <span>Cell spacing</span>
              <span>{tableData.cellSpacing ?? 4}px</span>
            </div>
            <input
              type="range"
              min={2}
              max={20}
              value={tableData.cellSpacing ?? 4}
              onChange={(e) => onChange({ ...tableData, cellSpacing: Number(e.target.value) })}
              className="w-full accent-[#0099ff]"
            />
          </div>
        </div>

        {/* Selected Cell Highlight */}
        {selection && (
          <div className="space-y-2 border-t border-[#262626] pt-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Selected Cell Highlight
            </div>
            <div className="flex items-center gap-1.5">
              {['transparent', '#1e3a8a', '#065f46', '#7c2d12', '#581c87'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => applySelectedCellBg(c)}
                  className="h-6 w-6 rounded-md border border-white/20"
                  style={{ backgroundColor: c === 'transparent' ? '#1b1b20' : c }}
                  title={c === 'transparent' ? 'Clear highlight' : c}
                />
              ))}
            </div>
          </div>
        )}

        {/* Import / Export / AG Grid */}
        <div className="space-y-2 border-t border-[#262626] pt-3">
          <input ref={fileRef} type="file" accept=".csv,.tsv" className="hidden" onChange={handleImportCsv} />
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[#303038] bg-[#1b1b20] py-1.5 hover:bg-[#26262e]"
            >
              <Upload className="h-3.5 w-3.5" /> Import CSV
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[#303038] bg-[#1b1b20] py-1.5 hover:bg-[#26262e]"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          </div>
          {onExpandGrid && (
            <button
              type="button"
              onClick={onExpandGrid}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0099ff]/15 border border-[#0099ff]/40 py-2 text-[12px] font-semibold text-[#38bdf8] hover:bg-[#0099ff]/25"
            >
              <Expand className="h-3.5 w-3.5" /> Open Data Grid in Canvas
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
