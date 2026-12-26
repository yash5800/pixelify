'use client';

import { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  Download,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CHART_PALETTES, type ChartKind, type ChartSpec } from '@/components/bgremove/elementSpecs';
import { FONT_FAMILIES } from '@/components/bgremove/DesignAssets';
import {
  CHART_TYPE_CATALOG,
  exportChartCsv,
  normalizeChartSpec,
  parseChartCsv,
  renderChartToSvgString,
  syncLegacyChartFields,
} from '@/lib/studioCharts';

interface ChartEditorModalProps {
  spec: ChartSpec;
  canvasBackground?: string;
  embedded?: boolean;
  onSave: (nextSpec: ChartSpec) => void;
  onClose: () => void;
}

export default function ChartEditorModal({
  spec,
  canvasBackground,
  embedded = false,
  onSave,
  onClose,
}: ChartEditorModalProps) {
  const [draft, setDraft] = useState<ChartSpec>(() => syncLegacyChartFields(spec));
  const [tab, setTab] = useState<'data' | 'customize'>('data');
  const [pasteText, setPasteText] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [copiedCsv, setCopiedCsv] = useState(false);
  const csvFileRef = useRef<HTMLInputElement>(null);

  const normalized = useMemo(() => normalizeChartSpec(draft), [draft]);
  const previewSvg = useMemo(
    () => renderChartToSvgString(draft, 460, 320, canvasBackground),
    [draft, canvasBackground]
  );

  const updateCategoriesAndSeries = (
    nextCategories: string[],
    nextSeries: typeof normalized.series
  ) => {
    setDraft((prev) =>
      syncLegacyChartFields({
        ...prev,
        categories: nextCategories,
        series: nextSeries,
      })
    );
  };

  const handleCellChange = (rowIdx: number, seriesIdx: number, raw: string) => {
    const val = Number(raw);
    const nextSeries = normalized.series.map((s, idx) =>
      idx === seriesIdx
        ? {
            ...s,
            data: s.data.map((d, ci) => (ci === rowIdx ? (Number.isFinite(val) ? val : 0) : d)),
          }
        : s
    );
    updateCategoriesAndSeries(normalized.categories, nextSeries);
  };

  const handleCategoryChange = (rowIdx: number, label: string) => {
    const nextCats = normalized.categories.map((c, idx) => (idx === rowIdx ? label : c));
    updateCategoriesAndSeries(nextCats, normalized.series);
  };

  const handleAddRow = () => {
    const nextCats = [...normalized.categories, `Item ${normalized.categories.length + 1}`];
    const nextSeries = normalized.series.map((s) => ({
      ...s,
      data: [...s.data, Math.round(25 + Math.random() * 55)],
    }));
    updateCategoriesAndSeries(nextCats, nextSeries);
  };

  const handleDeleteRow = (rowIdx: number) => {
    if (normalized.categories.length <= 1) return;
    const nextCats = normalized.categories.filter((_, idx) => idx !== rowIdx);
    const nextSeries = normalized.series.map((s) => ({
      ...s,
      data: s.data.filter((_, idx) => idx !== rowIdx),
    }));
    updateCategoriesAndSeries(nextCats, nextSeries);
  };

  const handleAddSeries = () => {
    const idx = normalized.series.length;
    const nextSeries = [
      ...normalized.series,
      {
        id: `series-${Date.now()}`,
        name: `Series ${idx + 1}`,
        data: normalized.categories.map(() => Math.round(20 + Math.random() * 60)),
        color: normalized.palette[idx % normalized.palette.length],
      },
    ];
    updateCategoriesAndSeries(normalized.categories, nextSeries);
  };

  const handleDeleteSeries = (seriesIdx: number) => {
    if (normalized.series.length <= 1) return;
    const nextSeries = normalized.series.filter((_, idx) => idx !== seriesIdx);
    updateCategoriesAndSeries(normalized.categories, nextSeries);
  };

  const handleImportCsvText = (rawText: string) => {
    const parsed = parseChartCsv(rawText);
    if (!parsed) return false;
    updateCategoriesAndSeries(parsed.categories, parsed.series);
    setPasteOpen(false);
    setPasteText('');
    return true;
  };

  return (
    <div
      className={
        embedded
          ? 'flex min-h-0 flex-1 flex-col overflow-hidden bg-[#090909] text-white'
          : 'fixed inset-0 z-[130] grid place-items-center bg-black/75 p-4 backdrop-blur-sm'
      }
      onPointerDown={(e) => {
        if (!embedded && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal={!embedded}
        aria-label="Chart Editor"
        className={
          embedded
            ? 'flex min-h-0 flex-1 flex-col overflow-hidden bg-[#141418] text-white'
            : 'flex max-h-[90vh] w-full max-w-[980px] flex-col overflow-hidden rounded-[20px] border border-[#262626] bg-[#141414] text-white'
        }
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#262626] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#0099ff]/15 text-[#0099ff]">
              <BarChart3 size={16} />
            </span>
            <div>
              <h2 className="text-[14px] font-semibold leading-tight">Chart &amp; Data Editor</h2>
              <p className="text-[11px] text-[#888888]">
                Switch chart types without losing your dataset · Powered by Apache ECharts
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chart editor"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-[#999999] hover:bg-[#1c1c1c] hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Left: Data / Customize */}
          <div className="flex min-h-0 flex-col border-b border-[#262626] lg:border-b-0 lg:border-r">
            <div className="flex items-center gap-1 border-b border-[#262626] px-4 py-2">
              {(['data', 'customize'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] font-medium capitalize transition-colors ${
                    tab === t ? 'bg-white text-black' : 'text-[#999999] hover:text-white'
                  }`}
                >
                  {t === 'data' ? 'Data & Series' : 'Type & Style'}
                </button>
              ))}
            </div>

            <div className="studio-hover-scroll min-h-0 flex-1 overflow-y-auto p-4">
              {tab === 'data' ? (
                <div className="space-y-3">
                  {/* CSV actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleAddRow}
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2.5 text-[11.5px] font-medium text-white hover:border-[#0099ff]"
                      >
                        <Plus size={12} /> Add row
                      </button>
                      <button
                        type="button"
                        onClick={handleAddSeries}
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2.5 text-[11.5px] font-medium text-white hover:border-[#0099ff]"
                      >
                        <Plus size={12} /> Add series
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        ref={csvFileRef}
                        type="file"
                        accept=".csv,.tsv,text/csv,text/tab-separated-values"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const text = await file.text();
                          handleImportCsvText(text);
                          e.target.value = '';
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => csvFileRef.current?.click()}
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2.5 text-[11.5px] text-[#cccccc] hover:border-[#3a3a3a] hover:text-white"
                      >
                        <Upload size={12} /> Import CSV
                      </button>
                      <button
                        type="button"
                        onClick={() => setPasteOpen((v) => !v)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2.5 text-[11.5px] text-[#cccccc] hover:border-[#3a3a3a] hover:text-white"
                      >
                        Paste data
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(exportChartCsv(draft));
                          setCopiedCsv(true);
                          window.setTimeout(() => setCopiedCsv(false), 1500);
                        }}
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2.5 text-[11.5px] text-[#cccccc] hover:border-[#3a3a3a] hover:text-white"
                      >
                        {copiedCsv ? <Check size={12} className="text-[#22c55e]" /> : <Copy size={12} />}
                        <span>{copiedCsv ? 'Copied' : 'Copy CSV'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const blob = new Blob([exportChartCsv(draft)], { type: 'text/csv;charset=utf-8' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `${(draft.title || 'chart-data').toLowerCase().replace(/\s+/g, '-')}.csv`;
                          a.click();
                          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                        }}
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2.5 text-[11.5px] text-[#cccccc] hover:border-[#3a3a3a] hover:text-white"
                      >
                        <Download size={12} /> CSV
                      </button>
                    </div>
                  </div>

                  {pasteOpen && (
                    <div className="space-y-2 rounded-[12px] border border-[#262626] bg-[#090909] p-3">
                      <p className="text-[11px] text-[#999999]">
                        Paste CSV or spreadsheet columns (first row = headers, first column = categories):
                      </p>
                      <textarea
                        value={pasteText}
                        onChange={(e) => setPasteText(e.target.value)}
                        rows={4}
                        placeholder={'Month,Revenue,Expenses\nJan,120,80\nFeb,150,95'}
                        className="w-full rounded-[8px] border border-[#262626] bg-[#141414] p-2 font-mono text-[11px] text-white outline-none focus:border-[#0099ff]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setPasteOpen(false)}
                          className="h-7 cursor-pointer rounded-[8px] px-2.5 text-[11px] text-[#999999] hover:text-white"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleImportCsvText(pasteText)}
                          className="h-7 cursor-pointer rounded-[8px] bg-[#0099ff] px-3 text-[11px] font-semibold text-black"
                        >
                          Apply pasted data
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Spreadsheet-style data grid */}
                  <div className="overflow-x-auto rounded-[12px] border border-[#262626] bg-[#090909]">
                    <table className="w-full border-collapse text-[12px]">
                      <thead>
                        <tr className="border-b border-[#262626] bg-[#1a1a1a]">
                          <th className="px-2.5 py-2 text-left text-[11px] font-semibold text-[#999999]">
                            Category / Label
                          </th>
                          {normalized.series.map((s, sIdx) => (
                            <th key={s.id} className="min-w-[120px] px-2 py-1.5 text-left">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="color"
                                  value={s.color || normalized.palette[sIdx % normalized.palette.length]}
                                  onChange={(e) => {
                                    const nextSeries = normalized.series.map((item, idx) =>
                                      idx === sIdx ? { ...item, color: e.target.value } : item
                                    );
                                    updateCategoriesAndSeries(normalized.categories, nextSeries);
                                  }}
                                  title="Series color"
                                  className="h-5 w-5 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                                />
                                <input
                                  value={s.name}
                                  onChange={(e) => {
                                    const nextSeries = normalized.series.map((item, idx) =>
                                      idx === sIdx ? { ...item, name: e.target.value } : item
                                    );
                                    updateCategoriesAndSeries(normalized.categories, nextSeries);
                                  }}
                                  className="min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 py-0.5 text-[11.5px] font-semibold text-white outline-none focus:border-[#0099ff] focus:bg-[#141414]"
                                />
                                {normalized.series.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSeries(sIdx)}
                                    aria-label={`Remove ${s.name}`}
                                    className="grid h-5 w-5 shrink-0 cursor-pointer place-items-center rounded text-[#777777] hover:text-[#ff5577]"
                                  >
                                    <Trash2 size={11} />
                                  </button>
                                )}
                              </div>
                            </th>
                          ))}
                          <th className="w-9" />
                        </tr>
                      </thead>
                      <tbody>
                        {normalized.categories.map((cat, rIdx) => (
                          <tr key={rIdx} className="border-b border-[#1c1c1c] last:border-b-0">
                            <td className="px-2 py-1.5">
                              <input
                                value={cat}
                                onChange={(e) => handleCategoryChange(rIdx, e.target.value)}
                                className="w-full rounded border border-transparent bg-[#141414] px-2 py-1 text-[12px] text-white outline-none focus:border-[#0099ff]"
                              />
                            </td>
                            {normalized.series.map((s, sIdx) => (
                              <td key={s.id} className="px-2 py-1.5">
                                <input
                                  type="number"
                                  step="any"
                                  value={s.data[rIdx] ?? 0}
                                  onChange={(e) => handleCellChange(rIdx, sIdx, e.target.value)}
                                  className="w-full rounded border border-transparent bg-[#141414] px-2 py-1 font-mono text-[12px] text-white outline-none focus:border-[#0099ff]"
                                />
                              </td>
                            ))}
                            <td className="px-1.5 text-center">
                              <button
                                type="button"
                                disabled={normalized.categories.length <= 1}
                                onClick={() => handleDeleteRow(rIdx)}
                                aria-label="Delete row"
                                className="grid h-6 w-6 cursor-pointer place-items-center rounded text-[#777777] hover:text-[#ff5577] disabled:opacity-30"
                              >
                                <Trash2 size={12} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Chart Type Switcher */}
                  <div>
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#888888]">
                      Chart Type (dataset preserved)
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {CHART_TYPE_CATALOG.map((item) => {
                        const active = draft.kind === item.kind;
                        return (
                          <button
                            key={item.kind}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({ ...prev, kind: item.kind as ChartKind }))
                            }
                            className={`cursor-pointer rounded-[9px] border px-2 py-2 text-left text-[11px] transition ${
                              active
                                ? 'border-[#0099ff] bg-[#0099ff]/15 font-semibold text-white'
                                : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:border-[#3a3a3a] hover:text-white'
                            }`}
                          >
                            <span className="block truncate">{item.label}</span>
                            <span className="block text-[9.5px] text-[#777777]">{item.group}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Titles & Annotations */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <label className="block text-[11px] text-[#999999]">
                      Title
                      <input
                        value={draft.title || ''}
                        onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                        placeholder="Chart title"
                        className="mt-1 h-8 w-full rounded-[8px] border border-[#262626] bg-[#090909] px-2.5 text-[12px] text-white outline-none focus:border-[#0099ff]"
                      />
                    </label>
                    <label className="block text-[11px] text-[#999999]">
                      Subtitle
                      <input
                        value={draft.subtitle || ''}
                        onChange={(e) => setDraft((p) => ({ ...p, subtitle: e.target.value }))}
                        placeholder="Optional subtitle"
                        className="mt-1 h-8 w-full rounded-[8px] border border-[#262626] bg-[#090909] px-2.5 text-[12px] text-white outline-none focus:border-[#0099ff]"
                      />
                    </label>
                    <label className="block text-[11px] text-[#999999]">
                      Source / Footnote
                      <input
                        value={draft.footnote || ''}
                        onChange={(e) => setDraft((p) => ({ ...p, footnote: e.target.value }))}
                        placeholder="Source: Q4 2026"
                        className="mt-1 h-8 w-full rounded-[8px] border border-[#262626] bg-[#090909] px-2.5 text-[12px] text-white outline-none focus:border-[#0099ff]"
                      />
                    </label>
                  </div>

                  {/* Palette */}
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#888888]">
                      Color Palette
                    </p>
                    <div className="grid grid-cols-4 gap-2">
                      {Object.entries(CHART_PALETTES).map(([key, colors]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              palette: colors,
                              series: prev.series?.map((s, i) => ({
                                ...s,
                                color: colors[i % colors.length],
                              })),
                            }))
                          }
                          className="flex cursor-pointer flex-col gap-1.5 rounded-[9px] border border-[#262626] bg-[#1c1c1c] p-2 hover:border-[#0099ff]"
                        >
                          <div className="flex gap-1">
                            {colors.slice(0, 4).map((c) => (
                              <span
                                key={c}
                                className="h-3 flex-1 rounded-sm"
                                style={{ backgroundColor: c }}
                              />
                            ))}
                          </div>
                          <span className="text-[10.5px] capitalize text-[#cccccc]">{key}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Toggles */}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {[
                      { key: 'showLegend', label: 'Show legend', val: draft.showLegend ?? normalized.series.length > 1 },
                      { key: 'showValues', label: 'Data labels', val: Boolean(draft.showValues) },
                      { key: 'showGridlines', label: 'Gridlines', val: draft.showGridlines ?? true },
                      { key: 'showAxes', label: 'Show axes', val: draft.showAxes ?? true },
                      { key: 'stacked', label: 'Stacked', val: Boolean(draft.stacked) },
                      { key: 'smooth', label: 'Smooth curve', val: draft.smooth ?? true },
                      { key: 'gradient', label: 'Gradient fill', val: Boolean(draft.gradient) },
                    ].map((opt) => (
                      <label
                        key={opt.key}
                        className="flex cursor-pointer items-center justify-between rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2.5 py-2 text-[11.5px]"
                      >
                        <span className="text-[#cccccc]">{opt.label}</span>
                        <input
                          type="checkbox"
                          checked={opt.val}
                          onChange={(e) =>
                            setDraft((p) => ({ ...p, [opt.key]: e.target.checked }))
                          }
                          className="accent-[#0099ff]"
                        />
                      </label>
                    ))}
                  </div>

                  {/* Typography & Surface */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <label className="text-[11px] text-[#999999]">
                      Legend position
                      <select
                        value={draft.legendPosition || 'bottom'}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            legendPosition: e.target.value as ChartSpec['legendPosition'],
                          }))
                        }
                        className="mt-1 h-8 w-full rounded-[8px] border border-[#262626] bg-[#090909] px-2 text-[11.5px] text-white outline-none"
                      >
                        <option value="bottom">Bottom</option>
                        <option value="top">Top</option>
                        <option value="left">Left</option>
                        <option value="right">Right</option>
                      </select>
                    </label>
                    <label className="text-[11px] text-[#999999]">
                      Font
                      <select
                        value={draft.fontFamily || 'Inter'}
                        onChange={(e) => setDraft((p) => ({ ...p, fontFamily: e.target.value }))}
                        className="mt-1 h-8 w-full rounded-[8px] border border-[#262626] bg-[#090909] px-2 text-[11.5px] text-white outline-none"
                      >
                        {FONT_FAMILIES.slice(0, 12).map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-[11px] text-[#999999]">
                      Text color
                      <div className="mt-1 flex h-8 items-center gap-2 rounded-[8px] border border-[#262626] bg-[#090909] px-2">
                        <input
                          type="color"
                          value={draft.textColor || '#e5e7eb'}
                          onChange={(e) => setDraft((p) => ({ ...p, textColor: e.target.value }))}
                          className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                        />
                        <span className="font-mono text-[10.5px] text-[#cccccc]">
                          {draft.textColor || '#e5e7eb'}
                        </span>
                      </div>
                    </label>
                    <label className="text-[11px] text-[#999999]">
                      Card background
                      <div className="mt-1 flex h-8 items-center gap-2 rounded-[8px] border border-[#262626] bg-[#090909] px-2">
                        <input
                          type="color"
                          value={
                            draft.background && draft.background !== 'transparent'
                              ? draft.background
                              : '#141414'
                          }
                          onChange={(e) => setDraft((p) => ({ ...p, background: e.target.value }))}
                          className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                        />
                        <button
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, background: 'transparent' }))}
                          className="text-[10px] text-[#888888] hover:text-white"
                        >
                          Clear
                        </button>
                      </div>
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Preview */}
          <div className="flex flex-col justify-between bg-[#090909] p-5">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#888888]">
                  Live Canvas Preview
                </span>
                <span className="rounded-full border border-[#262626] bg-[#141414] px-2 py-0.5 text-[10px] text-[#0099ff]">
                  {draft.kind}
                </span>
              </div>
              <div
                className="flex aspect-[460/320] w-full items-center justify-center overflow-hidden rounded-[14px] border border-[#262626] bg-[#141414] p-2 [&>svg]:h-full [&>svg]:w-full"
                dangerouslySetInnerHTML={{ __html: previewSvg }}
              />
            </div>

            <div className="mt-4 flex items-center justify-end gap-2.5 border-t border-[#262626] pt-4">
              <button
                type="button"
                onClick={onClose}
                className="h-9 cursor-pointer rounded-[10px] border border-[#262626] bg-[#1c1c1c] px-4 text-[12px] font-medium text-white hover:border-[#3a3a3a]"
              >
                {embedded ? 'Back to Canvas' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onSave(syncLegacyChartFields(draft));
                  onClose();
                }}
                className="h-9 cursor-pointer rounded-[10px] bg-white px-5 text-[12px] font-semibold text-black hover:bg-white/90"
              >
                Apply chart
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
