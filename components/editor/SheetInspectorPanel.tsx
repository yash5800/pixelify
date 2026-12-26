'use client';

import { useRef } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Download,
  Expand,
  FileSpreadsheet,
  Italic,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { SheetCellFormat, SheetSpec } from '../bgremove/elementSpecs';
import { exportSheetCsv, parseSheetCsv } from '@/lib/studioSheets';
import {
  evaluateSheetCellDisplay,
  formatCellAddress,
  getRawCellInput,
} from '@/lib/studioSheetEval';

interface SheetInspectorPanelProps {
  spec: SheetSpec;
  selectedCell: { row: number; col: number } | null;
  onChange: (next: SheetSpec) => void;
  onClose: () => void;
  onExpandUniver?: () => void;
}

export default function SheetInspectorPanel({
  spec,
  selectedCell,
  onChange,
  onClose,
  onExpandUniver,
}: SheetInspectorPanelProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const active = selectedCell || { row: 1, col: 0 };
  const cellKey = `${active.row}:${active.col}`;
  const rawInput = getRawCellInput(spec, active.row, active.col);
  const evaluated = evaluateSheetCellDisplay(spec, active.row, active.col);
  const cellFmt = spec.cellFormats?.[cellKey] || {};

  const updateActiveInput = (value: string) => {
    const nextFormulas = { ...(spec.formulas || {}) };
    if (value.trim().startsWith('=')) {
      nextFormulas[cellKey] = value.trim();
    } else {
      delete nextFormulas[cellKey];
    }

    if (active.row === 0) {
      const nextCols = [...spec.columns];
      nextCols[active.col] = value;
      onChange({ ...spec, columns: nextCols, formulas: nextFormulas });
      return;
    }

    const nextRows = spec.rows.map((r) => [...r]);
    while (nextRows.length < active.row) {
      nextRows.push(Array.from({ length: spec.columns.length }, () => ''));
    }
    const target = [...(nextRows[active.row - 1] || Array.from({ length: spec.columns.length }, () => ''))];
    target[active.col] = value;
    nextRows[active.row - 1] = target;
    onChange({ ...spec, rows: nextRows, formulas: nextFormulas });
  };

  const updateCellFormat = (patch: Partial<SheetCellFormat>) => {
    onChange({
      ...spec,
      cellFormats: {
        ...(spec.cellFormats || {}),
        [cellKey]: { ...cellFmt, ...patch },
      },
    });
  };

  const addRow = () => {
    onChange({
      ...spec,
      rows: [...spec.rows, Array.from({ length: spec.columns.length }, () => '')],
    });
  };

  const addColumn = () => {
    const nextIdx = spec.columns.length;
    onChange({
      ...spec,
      columns: [...spec.columns, `Col ${nextIdx + 1}`],
      rows: spec.rows.map((r) => [...r, '']),
      colWidths: [...(spec.colWidths || spec.columns.map(() => 110)), 110],
    });
  };

  const deleteLastRow = () => {
    if (spec.rows.length <= 1) return;
    onChange({ ...spec, rows: spec.rows.slice(0, -1) });
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const txt = await f.text();
    const parsed = parseSheetCsv(txt);
    if (parsed) {
      onChange({
        ...spec,
        columns: parsed.columns,
        rows: parsed.rows,
        univerSnapshot: undefined,
      });
    }
    e.target.value = '';
  };

  const handleExport = () => {
    const csv = exportSheetCsv(spec);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(spec.title || 'sheet').toLowerCase().replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full flex-col bg-[#141414] text-neutral-100 select-none">
      <div className="flex items-center justify-between border-b border-[#262626] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4 text-[#22c55e]" />
          <span className="text-[13px] font-semibold">Spreadsheet</span>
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
        {/* Sheet Title */}
        <div>
          <div className="mb-1 text-[11px] text-neutral-400">Title</div>
          <input
            value={spec.title || ''}
            placeholder="Spreadsheet title"
            onChange={(e) => onChange({ ...spec, title: e.target.value })}
            className="w-full rounded-lg border border-[#303038] bg-[#1b1b20] px-2.5 py-1.5 text-[12px] text-white outline-none focus:border-[#0099ff]"
          />
        </div>

        {/* Formula Bar (fx) */}
        <div className="space-y-1.5 rounded-lg border border-[#2d2d36] bg-[#18181f] p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-mono font-semibold text-[#38bdf8]">
              {formatCellAddress(active.row, active.col)}
            </span>
            {rawInput.trim().startsWith('=') && (
              <span className="text-[10.5px] text-emerald-400 tabular-nums">= {evaluated}</span>
            )}
          </div>
          <div className="flex items-center gap-1.5 rounded-md border border-[#303038] bg-[#111216] px-2 py-1">
            <span className="font-serif italic text-xs text-neutral-400">fx</span>
            <input
              value={rawInput}
              onChange={(e) => updateActiveInput(e.target.value)}
              placeholder="Value or =SUM(B2:B5)"
              className="w-full bg-transparent text-[12px] text-white outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1 pt-0.5">
            {['=SUM(B2:B5)', '=AVERAGE(B2:B5)', '=MAX(B2:B5)', '=COUNTIF(B2:B5,"Done")', '=IFERROR(B2,0)'].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => updateActiveInput(sample)}
                className="rounded border border-[#2f2f38] bg-[#202028] px-1.5 py-0.5 text-[10px] font-mono text-neutral-300 hover:border-[#0099ff] hover:text-white"
              >
                {sample.slice(0, sample.indexOf('('))}
              </button>
            ))}
          </div>
        </div>

        {/* Selected Cell Formatting */}
        <div className="space-y-2 border-t border-[#262626] pt-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
            Cell Format
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => updateCellFormat({ bold: !cellFmt.bold })}
              className={`rounded-md border px-2 py-1.5 ${
                cellFmt.bold
                  ? 'border-[#0099ff] bg-[#0099ff]/20 text-white'
                  : 'border-[#303038] bg-[#1b1b20] text-neutral-300'
              }`}
              title="Bold"
            >
              <Bold className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => updateCellFormat({ italic: !cellFmt.italic })}
              className={`rounded-md border px-2 py-1.5 ${
                cellFmt.italic
                  ? 'border-[#0099ff] bg-[#0099ff]/20 text-white'
                  : 'border-[#303038] bg-[#1b1b20] text-neutral-300'
              }`}
              title="Italic"
            >
              <Italic className="h-3.5 w-3.5" />
            </button>
            {(['left', 'center', 'right'] as const).map((al) => (
              <button
                key={al}
                type="button"
                onClick={() => updateCellFormat({ align: al })}
                className={`rounded-md border px-2 py-1.5 ${
                  cellFmt.align === al
                    ? 'border-[#0099ff] bg-[#0099ff]/20 text-white'
                    : 'border-[#303038] bg-[#1b1b20] text-neutral-300'
                }`}
              >
                {al === 'left' ? (
                  <AlignLeft className="h-3.5 w-3.5" />
                ) : al === 'center' ? (
                  <AlignCenter className="h-3.5 w-3.5" />
                ) : (
                  <AlignRight className="h-3.5 w-3.5" />
                )}
              </button>
            ))}
          </div>

          <select
            value={cellFmt.type || 'text'}
            onChange={(e) =>
              updateCellFormat({ type: e.target.value as SheetCellFormat['type'] })
            }
            className="w-full rounded-lg border border-[#303038] bg-[#1b1b20] px-2.5 py-1.5 text-[12px] text-white outline-none focus:border-[#0099ff]"
          >
            <option value="text">Auto / Text</option>
            <option value="number">Number (1,234)</option>
            <option value="currency">Currency ($1,234)</option>
            <option value="percent">Percent (24.0%)</option>
            <option value="date">Date (Dec 25, 2026)</option>
          </select>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-neutral-400 mr-1">Fill:</span>
            {[undefined, '#1e3a8a', '#065f46', '#7c2d12', '#3f3f46'].map((bg, i) => (
              <button
                key={i}
                type="button"
                onClick={() => updateCellFormat({ bgColor: bg })}
                className={`h-5 w-5 rounded border ${cellFmt.bgColor === bg ? 'border-[#0099ff] ring-1 ring-[#0099ff]' : 'border-white/20'}`}
                style={{ backgroundColor: bg || '#18181b' }}
              />
            ))}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-neutral-400">Status pill</span>
              {cellFmt.badgeColor && (
                <button
                  type="button"
                  onClick={() => updateCellFormat({ badgeColor: undefined })}
                  className="cursor-pointer text-[10px] text-neutral-400 hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { color: '#16a34a', label: 'Done' },
                { color: '#d97706', label: 'In progress' },
                { color: '#dc2626', label: 'Blocked' },
                { color: '#2563eb', label: 'Review' },
                { color: '#7c3aed', label: 'Scheduled' },
              ].map((pill) => (
                <button
                  key={pill.color}
                  type="button"
                  title={pill.label}
                  onClick={() =>
                    updateCellFormat({
                      badgeColor: cellFmt.badgeColor === pill.color ? undefined : pill.color,
                    })
                  }
                  className={`flex cursor-pointer items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9.5px] font-semibold transition ${
                    cellFmt.badgeColor === pill.color
                      ? 'border-white/60 ring-1 ring-white/30'
                      : 'border-transparent hover:border-white/25'
                  }`}
                  style={{ backgroundColor: pill.color, color: '#ffffff' }}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Rows / Columns & Theme */}
        <div className="space-y-2 border-t border-[#262626] pt-3">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={addRow}
              className="flex items-center justify-center gap-1 rounded-md border border-[#303038] bg-[#1b1b20] py-1.5 hover:bg-[#26262e]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Row
            </button>
            <button
              type="button"
              onClick={addColumn}
              className="flex items-center justify-center gap-1 rounded-md border border-[#303038] bg-[#1b1b20] py-1.5 hover:bg-[#26262e]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Col
            </button>
          </div>
          <button
            type="button"
            onClick={deleteLastRow}
            disabled={spec.rows.length <= 1}
            className="flex w-full items-center justify-center gap-1 rounded-md border border-[#303038] bg-[#1b1b20] py-1.5 text-neutral-300 hover:bg-red-500/15 hover:text-red-300 disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" /> Remove Last Row
          </button>

          <label className="flex items-center justify-between pt-1 cursor-pointer">
            <span>A/B/C &amp; Row Headers</span>
            <input
              type="checkbox"
              checked={spec.showGridLetters !== false}
              onChange={(e) => onChange({ ...spec, showGridLetters: e.target.checked })}
              className="h-4 w-4 accent-[#0099ff]"
            />
          </label>

          <div className="flex items-center justify-between">
            <span>Sheet Theme</span>
            <select
              value={spec.theme || 'auto'}
              onChange={(e) => onChange({ ...spec, theme: e.target.value as SheetSpec['theme'] })}
              className="rounded-md border border-[#303038] bg-[#1b1b20] px-2 py-1 text-[11.5px]"
            >
              <option value="auto">Auto (Canvas)</option>
              <option value="dark">Dark</option>
              <option value="light">Light</option>
              <option value="accent">Accent Navy</option>
            </select>
          </div>
        </div>

        {/* CSV & Univer */}
        <div className="space-y-2 border-t border-[#262626] pt-3">
          <input ref={fileRef} type="file" accept=".csv,.tsv" className="hidden" onChange={handleImport} />
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex flex-1 items-center justify-center gap-1 rounded-md border border-[#303038] bg-[#1b1b20] py-1.5 hover:bg-[#26262e]"
            >
              <Upload className="h-3.5 w-3.5" /> Import
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="flex flex-1 items-center justify-center gap-1 rounded-md border border-[#303038] bg-[#1b1b20] py-1.5 hover:bg-[#26262e]"
            >
              <Download className="h-3.5 w-3.5" /> Export
            </button>
          </div>
          {onExpandUniver && (
            <button
              type="button"
              onClick={onExpandUniver}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#22c55e]/15 border border-[#22c55e]/40 py-2 text-[12px] font-semibold text-[#4ade80] hover:bg-[#22c55e]/25"
            >
              <Expand className="h-3.5 w-3.5" /> Open Univer in Canvas
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
