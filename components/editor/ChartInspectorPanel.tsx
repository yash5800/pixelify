'use client';

import { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Expand,
  Link2,
  Plus,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { CHART_PALETTES, type ChartKind, type ChartSpec } from '../bgremove/elementSpecs';
import {
  CHART_TYPE_CATALOG,
  normalizeRawChartSpec,
  parseChartCsv,
  syncLegacyChartFields,
  transposeChartSpec,
  type ChartAggregationMode,
} from '@/lib/studioCharts';

interface ChartInspectorPanelProps {
  spec: ChartSpec;
  onChange: (next: ChartSpec, commitHistory?: boolean) => void;
  onClose: () => void;
  onExpandFull?: () => void;
}

export default function ChartInspectorPanel({
  spec,
  onChange,
  onClose,
  onExpandFull,
}: ChartInspectorPanelProps) {
  const [tab, setTab] = useState<'data' | 'customize'>('data');
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    text: true,
    xaxis: false,
    yaxis: false,
    settings: false,
  });
  const [selectedCell, setSelectedCell] = useState<{ r: number; c: number } | null>({ r: 0, c: 1 });
  const [editingCell, setEditingCell] = useState<{ r: number; c: number } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const norm = normalizeRawChartSpec(spec);
  const { categories, series, palette } = norm;

  const commit = (patch: Partial<ChartSpec>, saveHistory = true) => {
    onChange(syncLegacyChartFields({ ...spec, ...patch }), saveHistory);
  };

  const toggleSection = (key: string) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const updateCategory = (idx: number, value: string, saveHistory = true) => {
    const nextCats = [...categories];
    nextCats[idx] = value;
    commit({ categories: nextCats }, saveHistory);
  };

  const updateSeriesName = (sIdx: number, name: string, saveHistory = true) => {
    const nextSeries = series.map((s, i) => (i === sIdx ? { ...s, name } : s));
    commit({ series: nextSeries }, saveHistory);
  };

  const updateCellValue = (rIdx: number, sIdx: number, raw: string, saveHistory = true) => {
    const parsed = Number(raw.replace(/[$,%\s]/g, ''));
    const nextSeries = series.map((s, i) => {
      if (i !== sIdx) return s;
      const nextData = [...s.data];
      nextData[rIdx] = Number.isFinite(parsed) ? parsed : 0;
      return { ...s, data: nextData };
    });
    commit({ series: nextSeries }, saveHistory);
  };

  const addRow = () => {
    const nextCats = [...categories, `Item ${categories.length + 1}`];
    const nextSeries = series.map((s) => ({
      ...s,
      data: [...s.data, Math.round(25 + Math.random() * 55)],
    }));
    commit({ categories: nextCats, series: nextSeries });
  };

  const addColumn = () => {
    const idx = series.length;
    const color = palette[idx % palette.length];
    commit({
      series: [
        ...series,
        {
          id: `series-${idx + 1}`,
          name: `Series ${idx + 1}`,
          color,
          data: categories.map(() => Math.round(20 + Math.random() * 60)),
        },
      ],
    });
  };

  const handleClearData = () => {
    commit({
      categories: ['Item 1', 'Item 2', 'Item 3'],
      series: [{ id: 'series-1', name: 'Values', color: palette[0], data: [0, 0, 0] }],
      aggregateData: 'none',
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseChartCsv(text);
    if (parsed) {
      commit({ categories: parsed.categories, series: parsed.series });
    }
    e.target.value = '';
  };

  return (
    <div className="flex h-full flex-col bg-[#141414] text-neutral-100 select-none">
      {/* Header matching Canva left rail */}
      <div className="flex items-center justify-between border-b border-[#262626] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[#38bdf8]" />
          <span className="text-[13px] font-semibold">Chart</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-neutral-400 hover:bg-[#242424] hover:text-white"
          aria-label="Close chart inspector"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Chart Type selector */}
      <div className="px-3.5 pt-3 pb-2">
        <select
          value={spec.kind}
          onChange={(e) => commit({ kind: e.target.value as ChartKind })}
          className="w-full rounded-lg border border-[#303036] bg-[#1b1b20] px-3 py-2 text-[12.5px] font-medium text-white outline-none focus:border-[#0099ff]"
        >
          {CHART_TYPE_CATALOG.map((item) => (
            <option key={item.kind} value={item.kind}>
              {item.label} ({item.group})
            </option>
          ))}
        </select>
      </div>

      {/* Data / Customize Tabs */}
      <div className="flex border-b border-[#262626] px-3.5">
        {(['data', 'customize'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`flex-1 py-2 text-[12.5px] font-medium capitalize transition-colors border-b-2 ${
              tab === t
                ? 'border-[#0099ff] text-white'
                : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4">
        {tab === 'data' ? (
          <>
            {/* Canva-style Mini-Grid with abc / 123 pills */}
            <div className="relative rounded-lg border border-[#2d2d34] bg-[#1a1a1f] overflow-hidden">
              <div className="max-h-[250px] overflow-auto">
                <table className="w-full border-collapse text-[11.5px]">
                  <thead className="sticky top-0 z-10 bg-[#222229]">
                    <tr className="border-b border-[#2e2e36] text-[10px] text-neutral-400">
                      <th className="border-r border-[#2e2e36] px-2 py-1 text-left font-medium">
                        abc
                      </th>
                      {series.map((s, sIdx) => (
                        <th key={s.id} className="border-r border-[#2e2e36] px-2 py-1 text-left font-medium">
                          <span className="inline-flex items-center gap-1">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: s.color || palette[sIdx % palette.length] }}
                            />
                            123
                          </span>
                        </th>
                      ))}
                    </tr>
                    <tr className="border-b border-[#2e2e36] bg-[#1e1e24]">
                      <th className="border-r border-[#2e2e36] p-0 text-left">
                        <input
                          value={spec.labelColumnTitle ?? 'Label'}
                          onChange={(e) => commit({ labelColumnTitle: e.target.value }, false)}
                          onBlur={(e) => commit({ labelColumnTitle: e.target.value }, true)}
                          className="w-full min-w-[76px] bg-transparent px-2 py-1.5 text-[11.5px] font-semibold text-white outline-none focus:bg-[#0099ff]/10"
                        />
                      </th>
                      {series.map((s, sIdx) => (
                        <th key={s.id} className="border-r border-[#2e2e36] p-0 text-left">
                          <input
                            value={s.name}
                            onChange={(e) => updateSeriesName(sIdx, e.target.value, false)}
                            onBlur={(e) => updateSeriesName(sIdx, e.target.value, true)}
                            className="w-full min-w-[68px] bg-transparent px-2 py-1.5 text-[11.5px] font-semibold text-white outline-none focus:bg-[#0099ff]/10"
                          />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((cat, rIdx) => (
                      <tr key={rIdx} className="group/row border-b border-[#27272e] last:border-b-0">
                        {(() => {
                          const isSel = selectedCell?.r === rIdx && selectedCell?.c === 0;
                          const isEd = editingCell?.r === rIdx && editingCell?.c === 0;
                          return (
                            <td
                              onClick={() => {
                                setSelectedCell({ r: rIdx, c: 0 });
                                setEditingCell({ r: rIdx, c: 0 });
                              }}
                              className={`cursor-text border-r border-[#27272e] p-0 ${
                                isSel ? 'bg-[#0099ff]/10' : ''
                              }`}
                            >
                              {isEd ? (
                                <input
                                  autoFocus
                                  value={cat}
                                  onFocus={(e) => e.currentTarget.select()}
                                  onChange={(e) => updateCategory(rIdx, e.target.value, false)}
                                  onBlur={() => setEditingCell(null)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === 'Escape') {
                                      setEditingCell(null);
                                    } else if (e.key === 'Tab') {
                                      e.preventDefault();
                                      const nextC = e.shiftKey ? 0 : Math.min(series.length, 1);
                                      setSelectedCell({ r: rIdx, c: nextC });
                                      setEditingCell({ r: rIdx, c: nextC });
                                    }
                                  }}
                                  className="studio-no-focus-ring w-full bg-[#101824] px-2 py-1.5 text-[11.5px] text-white outline-none"
                                />
                              ) : (
                                <div className="flex items-center justify-between gap-1 px-2 py-1.5 text-neutral-200">
                                  <span className="max-w-[78px] truncate">{cat}</span>
                                  {categories.length > 1 && (
                                    <button
                                      type="button"
                                      title="Delete row"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        commit({
                                          categories: categories.filter((_, i) => i !== rIdx),
                                          series: series.map((s) => ({
                                            ...s,
                                            data: s.data.filter((_, i) => i !== rIdx),
                                          })),
                                        });
                                      }}
                                      className="hidden shrink-0 rounded p-0.5 text-neutral-500 hover:text-red-400 group-hover/row:inline-flex"
                                    >
                                      <Trash2 className="h-2.5 w-2.5" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                          );
                        })()}
                        {series.map((s, sIdx) => {
                          const colIdx = sIdx + 1;
                          const isSel = selectedCell?.r === rIdx && selectedCell?.c === colIdx;
                          const isEd = editingCell?.r === rIdx && editingCell?.c === colIdx;
                          return (
                            <td
                              key={s.id}
                              onClick={() => {
                                setSelectedCell({ r: rIdx, c: colIdx });
                                setEditingCell({ r: rIdx, c: colIdx });
                              }}
                              className={`cursor-text border-r border-[#27272e] p-0 text-right ${
                                isSel ? 'bg-[#0099ff]/10' : ''
                              }`}
                            >
                              {isEd ? (
                                <input
                                  autoFocus
                                  type="number"
                                  value={s.data[rIdx] ?? 0}
                                  onFocus={(e) => e.currentTarget.select()}
                                  onChange={(e) => updateCellValue(rIdx, sIdx, e.target.value, false)}
                                  onBlur={() => setEditingCell(null)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === 'Escape') {
                                      setEditingCell(null);
                                    } else if (e.key === 'Tab') {
                                      e.preventDefault();
                                      const nextC = e.shiftKey
                                        ? Math.max(0, colIdx - 1)
                                        : colIdx + 1 <= series.length
                                          ? colIdx + 1
                                          : 0;
                                      const nextR =
                                        !e.shiftKey && colIdx + 1 > series.length
                                          ? Math.min(categories.length - 1, rIdx + 1)
                                          : rIdx;
                                      setSelectedCell({ r: nextR, c: nextC });
                                      setEditingCell({ r: nextR, c: nextC });
                                    }
                                  }}
                                  className="studio-no-focus-ring w-full bg-[#101824] px-2 py-1.5 text-right text-[11.5px] text-white outline-none"
                                />
                              ) : (
                                <div className="px-2 py-1.5 tabular-nums text-neutral-100">
                                  {s.data[rIdx] ?? 0}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Bottom-right Expand Grid Button */}
              {onExpandFull && (
                <button
                  type="button"
                  onClick={onExpandFull}
                  title="Expand wide Chart Editor"
                  className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-md bg-black/75 text-white border border-white/15 hover:bg-black"
                >
                  <Expand className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* + Row / + Col */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={addRow}
                className="flex flex-1 items-center justify-center gap-1 rounded-md border border-[#2d2d34] bg-[#1b1b20] py-1.5 text-[11px] font-medium text-neutral-200 hover:bg-[#25252c]"
              >
                <Plus className="h-3 w-3" /> Row
              </button>
              <button
                type="button"
                onClick={addColumn}
                className="flex flex-1 items-center justify-center gap-1 rounded-md border border-[#2d2d34] bg-[#1b1b20] py-1.5 text-[11px] font-medium text-neutral-200 hover:bg-[#25252c]"
              >
                <Plus className="h-3 w-3" /> Column
              </button>
            </div>

            {/* Import data / Transpose / Clear row */}
            <div className="flex items-center gap-1.5">
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.tsv,.txt"
                className="hidden"
                onChange={handleImportFile}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#303038] bg-[#1b1b20] py-2 text-[12px] font-medium text-white hover:bg-[#25252c]"
              >
                <Upload className="h-3.5 w-3.5" /> Import data
              </button>
              <button
                type="button"
                onClick={() => onChange(transposeChartSpec(spec), true)}
                title="Swap rows & columns (Transpose)"
                className="rounded-lg border border-[#303038] bg-[#1b1b20] p-2 text-neutral-200 hover:bg-[#25252c] hover:text-white"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleClearData}
                title="Clear data"
                className="rounded-lg border border-[#303038] bg-[#1b1b20] p-2 text-neutral-300 hover:bg-red-500/15 hover:text-red-300"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            {/* Chart setup matching Canva Screenshots 1 & 2 */}
            <div className="space-y-3 border-t border-[#262626] pt-3">
              <div className="text-[12px] font-semibold text-white">Chart setup</div>

              <div>
                <div className="mb-1 text-[11px] text-neutral-400">Labels — What to show</div>
                <input
                  value={spec.labelColumnTitle ?? 'Category'}
                  onChange={(e) => commit({ labelColumnTitle: e.target.value }, false)}
                  onBlur={(e) => commit({ labelColumnTitle: e.target.value }, true)}
                  className="w-full rounded-lg border border-[#303038] bg-[#1b1b20] px-2.5 py-1.5 text-[12px] text-white outline-none focus:border-[#0099ff]"
                />
              </div>

              <div>
                <div className="mb-1 text-[11px] text-neutral-400">Values — Active Series</div>
                <div className="flex flex-wrap gap-1.5">
                  {series.map((s) => (
                    <span
                      key={s.id}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#303038] bg-[#1b1b20] px-2 py-1 text-[11px] text-neutral-100"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: s.color || palette[0] }}
                      />
                      {s.name}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 text-[11px] text-neutral-400">Color by</div>
                <select
                  value={spec.colorBy || (series.length === 1 ? 'category' : 'series')}
                  onChange={(e) =>
                    commit({ colorBy: e.target.value as ChartSpec['colorBy'] })
                  }
                  className="w-full rounded-lg border border-[#303038] bg-[#1b1b20] px-2.5 py-1.5 text-[12px] text-white outline-none focus:border-[#0099ff]"
                >
                  <option value="category">Category (Each bar colored)</option>
                  <option value="series">Series (Multi-series colors)</option>
                  <option value="primary">Single Brand Color</option>
                </select>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-neutral-200">Aggregate data</span>
                <select
                  value={spec.aggregateData || 'none'}
                  onChange={(e) =>
                    commit({ aggregateData: e.target.value as ChartAggregationMode })
                  }
                  className="w-[132px] rounded-lg border border-[#303038] bg-[#1b1b20] px-2.5 py-1.5 text-[12px] text-white outline-none focus:border-[#0099ff]"
                >
                  <option value="none">None</option>
                  <option value="sum">Sum</option>
                  <option value="avg">Average</option>
                  <option value="count">Count</option>
                  <option value="min">Min</option>
                  <option value="max">Max</option>
                </select>
              </div>
            </div>
          </>
        ) : (
          /* Customize Tab — Accordions matching Canva Screenshot 3 */
          <div className="space-y-2">
            {/* TEXT ACCORDION */}
            <div className="rounded-lg border border-[#26262e] bg-[#18181d]">
              <button
                type="button"
                onClick={() => toggleSection('text')}
                className="flex w-full items-center justify-between px-3 py-2.5 text-[12.5px] font-semibold text-white"
              >
                <span className="flex items-center gap-2">
                  <Type className="h-3.5 w-3.5 text-neutral-400" /> Text
                </span>
                {openSections.text ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {openSections.text && (
                <div className="space-y-2.5 border-t border-[#26262e] px-3 py-3 text-[12px]">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-neutral-200">Legend</span>
                    <input
                      type="checkbox"
                      checked={spec.showLegend ?? series.length > 1}
                      onChange={(e) => commit({ showLegend: e.target.checked })}
                      className="h-4 w-4 accent-[#0099ff]"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-neutral-200">Data labels</span>
                    <input
                      type="checkbox"
                      checked={Boolean(spec.showValues)}
                      onChange={(e) => commit({ showValues: e.target.checked })}
                      className="h-4 w-4 accent-[#0099ff]"
                    />
                  </label>
                  <div>
                    <div className="mb-1 text-[11px] text-neutral-400">Title</div>
                    <input
                      placeholder="Add title"
                      value={spec.title || ''}
                      onChange={(e) => commit({ title: e.target.value }, false)}
                      onBlur={(e) => commit({ title: e.target.value }, true)}
                      className="w-full rounded-lg border border-[#303038] bg-[#121216] px-2.5 py-1.5 text-[12px] text-white outline-none focus:border-[#0099ff]"
                    />
                  </div>
                  <div>
                    <div className="mb-1 text-[11px] text-neutral-400">Subtitle</div>
                    <input
                      placeholder="Add subtitle"
                      value={spec.subtitle || ''}
                      onChange={(e) => commit({ subtitle: e.target.value }, false)}
                      onBlur={(e) => commit({ subtitle: e.target.value }, true)}
                      className="w-full rounded-lg border border-[#303038] bg-[#121216] px-2.5 py-1.5 text-[12px] text-white outline-none focus:border-[#0099ff]"
                    />
                  </div>
                  <div>
                    <div className="mb-1 text-[11px] text-neutral-400">Source</div>
                    <input
                      placeholder="Add source text"
                      value={spec.footnote || ''}
                      onChange={(e) => commit({ footnote: e.target.value }, false)}
                      onBlur={(e) => commit({ footnote: e.target.value }, true)}
                      className="w-full rounded-lg border border-[#303038] bg-[#121216] px-2.5 py-1.5 text-[12px] text-white outline-none focus:border-[#0099ff]"
                    />
                  </div>
                  <div className="relative">
                    <Link2 className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-neutral-500" />
                    <input
                      placeholder="https://source-link"
                      value={spec.sourceUrl || ''}
                      onChange={(e) => commit({ sourceUrl: e.target.value }, false)}
                      onBlur={(e) => commit({ sourceUrl: e.target.value }, true)}
                      className="w-full rounded-lg border border-[#303038] bg-[#121216] pl-8 pr-2.5 py-1.5 text-[12px] text-white outline-none focus:border-[#0099ff]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* X AXIS */}
            <div className="rounded-lg border border-[#26262e] bg-[#18181d]">
              <button
                type="button"
                onClick={() => toggleSection('xaxis')}
                className="flex w-full items-center justify-between px-3 py-2.5 text-[12.5px] font-semibold text-white"
              >
                <span>X Axis</span>
                {openSections.xaxis ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {openSections.xaxis && (
                <div className="space-y-2.5 border-t border-[#26262e] px-3 py-3 text-[12px]">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-neutral-200">Show X axis</span>
                    <input
                      type="checkbox"
                      checked={spec.showXAxis ?? spec.showAxes ?? true}
                      onChange={(e) => commit({ showXAxis: e.target.checked })}
                      className="h-4 w-4 accent-[#0099ff]"
                    />
                  </label>
                  <input
                    placeholder="X axis title"
                    value={spec.xAxisTitle || ''}
                    onChange={(e) => commit({ xAxisTitle: e.target.value }, false)}
                    onBlur={(e) => commit({ xAxisTitle: e.target.value }, true)}
                    className="w-full rounded-lg border border-[#303038] bg-[#121216] px-2.5 py-1.5 text-[12px] text-white outline-none focus:border-[#0099ff]"
                  />
                </div>
              )}
            </div>

            {/* Y AXIS */}
            <div className="rounded-lg border border-[#26262e] bg-[#18181d]">
              <button
                type="button"
                onClick={() => toggleSection('yaxis')}
                className="flex w-full items-center justify-between px-3 py-2.5 text-[12.5px] font-semibold text-white"
              >
                <span>Y Axis</span>
                {openSections.yaxis ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {openSections.yaxis && (
                <div className="space-y-2.5 border-t border-[#26262e] px-3 py-3 text-[12px]">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-neutral-200">Show Y axis</span>
                    <input
                      type="checkbox"
                      checked={spec.showYAxis ?? spec.showAxes ?? true}
                      onChange={(e) => commit({ showYAxis: e.target.checked })}
                      className="h-4 w-4 accent-[#0099ff]"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-neutral-200">Gridlines</span>
                    <input
                      type="checkbox"
                      checked={spec.showGridlines ?? true}
                      onChange={(e) => commit({ showGridlines: e.target.checked })}
                      className="h-4 w-4 accent-[#0099ff]"
                    />
                  </label>
                  <input
                    placeholder="Y axis title"
                    value={spec.yAxisTitle || ''}
                    onChange={(e) => commit({ yAxisTitle: e.target.value }, false)}
                    onBlur={(e) => commit({ yAxisTitle: e.target.value }, true)}
                    className="w-full rounded-lg border border-[#303038] bg-[#121216] px-2.5 py-1.5 text-[12px] text-white outline-none focus:border-[#0099ff]"
                  />
                </div>
              )}
            </div>

            {/* SETTINGS */}
            <div className="rounded-lg border border-[#26262e] bg-[#18181d]">
              <button
                type="button"
                onClick={() => toggleSection('settings')}
                className="flex w-full items-center justify-between px-3 py-2.5 text-[12.5px] font-semibold text-white"
              >
                <span>Settings</span>
                {openSections.settings ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {openSections.settings && (
                <div className="space-y-3 border-t border-[#26262e] px-3 py-3 text-[12px]">
                  <div>
                    <div className="mb-1.5 text-[11px] text-neutral-400">Palette Presets</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {Object.entries(CHART_PALETTES).map(([name, colors]) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() =>
                            commit({
                              palette: colors,
                              series: series.map((s, idx) => ({
                                ...s,
                                color: colors[idx % colors.length],
                              })),
                            })
                          }
                          className="flex items-center justify-between rounded-md border border-[#303038] bg-[#121216] px-2 py-1.5 text-[11px] capitalize hover:border-[#0099ff]"
                        >
                          <span>{name}</span>
                          <span className="flex gap-0.5">
                            {colors.slice(0, 4).map((c) => (
                              <span
                                key={c}
                                className="h-2.5 w-2.5 rounded-full"
                                style={{ backgroundColor: c }}
                              />
                            ))}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-neutral-200">Smooth curves</span>
                    <input
                      type="checkbox"
                      checked={spec.smooth ?? true}
                      onChange={(e) => commit({ smooth: e.target.checked })}
                      className="h-4 w-4 accent-[#0099ff]"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-neutral-200">Stacked</span>
                    <input
                      type="checkbox"
                      checked={Boolean(spec.stacked)}
                      onChange={(e) => commit({ stacked: e.target.checked })}
                      className="h-4 w-4 accent-[#0099ff]"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-neutral-200">Gradient fill</span>
                    <input
                      type="checkbox"
                      checked={Boolean(spec.gradient)}
                      onChange={(e) => commit({ gradient: e.target.checked })}
                      className="h-4 w-4 accent-[#0099ff]"
                    />
                  </label>
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-neutral-400">
                      <span>Bar roundness</span>
                      <span>{spec.barCornerRadius ?? 4}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={18}
                      value={spec.barCornerRadius ?? 4}
                      onChange={(e) => commit({ barCornerRadius: Number(e.target.value) }, false)}
                      onMouseUp={(e) =>
                        commit({ barCornerRadius: Number((e.target as HTMLInputElement).value) }, true)
                      }
                      className="w-full accent-[#0099ff]"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-300">Text color</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => commit({ textColor: undefined })}
                        className={`rounded px-1.5 py-0.5 text-[10px] ${
                          !spec.textColor
                            ? 'bg-[#0099ff]/20 font-medium text-[#38bdf8]'
                            : 'text-neutral-400 hover:text-white'
                        }`}
                      >
                        Auto
                      </button>
                      <input
                        type="color"
                        value={
                          spec.textColor && spec.textColor.startsWith('#')
                            ? spec.textColor
                            : '#f4f4f5'
                        }
                        onChange={(e) => commit({ textColor: e.target.value })}
                        className="h-6 w-8 cursor-pointer rounded border border-[#303038] bg-transparent"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-300">Background</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => commit({ background: 'transparent' })}
                        className={`rounded px-1.5 py-0.5 text-[10px] ${
                          !spec.background || spec.background === 'transparent'
                            ? 'bg-[#0099ff]/20 font-medium text-[#38bdf8]'
                            : 'text-neutral-400 hover:text-white'
                        }`}
                      >
                        None
                      </button>
                      <input
                        type="color"
                        value={
                          spec.background && spec.background.startsWith('#')
                            ? spec.background
                            : '#141418'
                        }
                        onChange={(e) => commit({ background: e.target.value })}
                        className="h-6 w-8 cursor-pointer rounded border border-[#303038] bg-transparent"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
