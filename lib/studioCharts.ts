import * as echarts from 'echarts';
import {
  CHART_PALETTES,
  type ChartKind,
  type ChartSeries,
  type ChartSpec,
} from '../components/bgremove/elementSpecs';
import { isLightBackground } from './studioTypes';

function resolveChartSurface(spec: ChartSpec, canvasBg?: string) {
  const hasExplicitBg = Boolean(spec.background && spec.background !== 'transparent');
  const effectiveBg = hasExplicitBg ? spec.background! : canvasBg || '#141418';
  const isLight = isLightBackground(effectiveBg);
  const autoText = isLight ? '#0f172a' : '#f4f4f5';
  const textColor =
    spec.textColor && spec.textColor !== 'auto' ? spec.textColor : autoText;
  const textIsLight = !isLightBackground(textColor);
  const mutedText = textIsLight ? 'rgba(255,255,255,0.68)' : 'rgba(15,23,42,0.68)';
  const gridLineColor = textIsLight ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)';
  const separatorColor = hasExplicitBg
    ? spec.background!
    : canvasBg && canvasBg !== 'transparent'
      ? canvasBg
      : isLight
        ? '#ffffff'
        : '#141418';
  const trackBg = isLight ? 'rgba(15,23,42,0.10)' : 'rgba(255,255,255,0.12)';
  const bg = spec.background || 'transparent';
  return { hasExplicitBg, effectiveBg, isLight, textColor, mutedText, gridLineColor, separatorColor, trackBg, bg };
}

export interface NormalizedChartData {
  categories: string[];
  series: ChartSeries[];
  palette: string[];
}

export const CHART_TYPE_CATALOG: {
  kind: ChartKind;
  label: string;
  group: 'Basic' | 'Circular' | 'Statistical' | 'Business' | 'Advanced';
}[] = [
  { kind: 'column', label: 'Column', group: 'Basic' },
  { kind: 'bar', label: 'Bar', group: 'Basic' },
  { kind: 'line', label: 'Line', group: 'Basic' },
  { kind: 'area', label: 'Area', group: 'Basic' },
  { kind: 'pie', label: 'Pie', group: 'Circular' },
  { kind: 'donut', label: 'Donut', group: 'Circular' },
  { kind: 'gauge', label: 'Gauge', group: 'Circular' },
  { kind: 'scatter', label: 'Scatter', group: 'Statistical' },
  { kind: 'histogram', label: 'Histogram', group: 'Statistical' },
  { kind: 'funnel', label: 'Funnel', group: 'Business' },
  { kind: 'waterfall', label: 'Waterfall', group: 'Business' },
  { kind: 'kpi', label: 'KPI Card', group: 'Business' },
  { kind: 'progress', label: 'Progress', group: 'Business' },
  { kind: 'radar', label: 'Radar', group: 'Advanced' },
  { kind: 'heatmap', label: 'Heatmap', group: 'Advanced' },
  { kind: 'treemap', label: 'Treemap', group: 'Advanced' },
];

export type ChartAggregationMode = NonNullable<ChartSpec['aggregateData']>;

export function aggregateChartData(
  categories: string[],
  series: ChartSeries[],
  mode: ChartAggregationMode = 'none'
): { categories: string[]; series: ChartSeries[] } {
  if (!mode || mode === 'none' || categories.length === 0) {
    return { categories, series };
  }
  const uniqueCats: string[] = [];
  const buckets = new Map<string, number[]>();
  categories.forEach((rawCat, idx) => {
    const key = rawCat.trim() || `Item ${idx + 1}`;
    if (!buckets.has(key)) {
      buckets.set(key, []);
      uniqueCats.push(key);
    }
    buckets.get(key)!.push(idx);
  });

  const nextSeries: ChartSeries[] = series.map((s) => ({
    ...s,
    data: uniqueCats.map((cat) => {
      const indices = buckets.get(cat) || [];
      if (mode === 'count') return indices.length;
      const vals = indices.map((i) => {
        const v = Number(s.data[i] ?? 0);
        return Number.isFinite(v) ? v : 0;
      });
      if (!vals.length) return 0;
      if (mode === 'sum') return Math.round(vals.reduce((a, b) => a + b, 0) * 100) / 100;
      if (mode === 'avg') return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100;
      if (mode === 'min') return Math.min(...vals);
      if (mode === 'max') return Math.max(...vals);
      return vals[0];
    }),
  }));

  return { categories: uniqueCats, series: nextSeries };
}

export function normalizeRawChartSpec(spec: ChartSpec): NormalizedChartData {
  const palette = spec.palette?.length ? spec.palette : CHART_PALETTES.brand;
  const fallbackLabels = spec.labels?.length
    ? spec.labels
    : (spec.values || []).map((_, idx) => `Item ${idx + 1}`);
  const categories = spec.categories?.length ? [...spec.categories] : [...fallbackLabels];

  let series: ChartSeries[];
  if (spec.series?.length) {
    series = spec.series.map((s, idx) => ({
      id: s.id || `series-${idx + 1}`,
      name: s.name || `Series ${idx + 1}`,
      data: categories.map((_, ci) => {
        const val = Number(s.data?.[ci] ?? 0);
        return Number.isFinite(val) ? val : 0;
      }),
      color: s.color || palette[idx % palette.length],
    }));
  } else {
    const rawValues = spec.values?.length ? spec.values : [35, 58, 46, 72];
    const alignedCats = categories.length
      ? categories
      : rawValues.map((_, idx) => `Item ${idx + 1}`);
    series = [
      {
        id: 'series-1',
        name: spec.title || 'Series 1',
        data: alignedCats.map((_, ci) => {
          const val = Number(rawValues[ci] ?? 0);
          return Number.isFinite(val) ? val : 0;
        }),
        color: palette[0],
      },
    ];
    return { categories: alignedCats, series, palette };
  }

  return { categories, series, palette };
}

export function normalizeChartSpec(spec: ChartSpec): NormalizedChartData {
  const raw = normalizeRawChartSpec(spec);
  if (!spec.aggregateData || spec.aggregateData === 'none') {
    return raw;
  }
  const agg = aggregateChartData(raw.categories, raw.series, spec.aggregateData);
  return { categories: agg.categories, series: agg.series, palette: raw.palette };
}

export function transposeChartSpec(spec: ChartSpec): ChartSpec {
  const norm = normalizeRawChartSpec(spec);
  const nextCategories = norm.series.map((s) => s.name);
  const nextSeries: ChartSeries[] = norm.categories.map((cat, cIdx) => ({
    id: `series-${cIdx + 1}`,
    name: cat,
    color: norm.palette[cIdx % norm.palette.length],
    data: norm.series.map((s) => s.data[cIdx] ?? 0),
  }));
  return syncLegacyChartFields({
    ...spec,
    categories: nextCategories,
    series: nextSeries,
  });
}

export function syncLegacyChartFields(spec: ChartSpec): ChartSpec {
  const norm = normalizeRawChartSpec(spec);
  const first = norm.series[0];
  return {
    ...spec,
    categories: norm.categories,
    series: norm.series,
    labels: [...norm.categories],
    values: first ? [...first.data] : [...(spec.values || [])],
    palette: norm.palette,
  };
}

export function parseChartCsv(csvText: string): { categories: string[]; series: ChartSeries[] } | null {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) return null;

  const sep = lines[0].includes('\t') ? '\t' : ',';
  const parseRow = (line: string) =>
    line.split(sep).map((cell) => cell.trim().replace(/^["']|["']$/g, ''));

  const header = parseRow(lines[0]);
  if (header.length < 2) return null;

  const seriesNames = header.slice(1).map((name, i) => name || `Series ${i + 1}`);
  const categories: string[] = [];
  const dataCols: number[][] = seriesNames.map(() => []);

  for (let r = 1; r < lines.length; r += 1) {
    const row = parseRow(lines[r]);
    if (!row[0]) continue;
    categories.push(row[0]);
    for (let c = 0; c < seriesNames.length; c += 1) {
      const numVal = Number((row[c + 1] || '0').replace(/[$,%\s]/g, ''));
      dataCols[c].push(Number.isFinite(numVal) ? numVal : 0);
    }
  }

  if (!categories.length) return null;

  return {
    categories,
    series: seriesNames.map((name, idx) => ({
      id: `series-${idx + 1}`,
      name,
      data: dataCols[idx],
      color: CHART_PALETTES.brand[idx % CHART_PALETTES.brand.length],
    })),
  };
}

export function exportChartCsv(spec: ChartSpec): string {
  const { categories, series } = normalizeChartSpec(spec);
  const header = ['Category', ...series.map((s) => s.name)].join(',');
  const rows = categories.map((cat, idx) =>
    [cat, ...series.map((s) => String(s.data[idx] ?? 0))].join(',')
  );
  return [header, ...rows].join('\n');
}

const xmlEscape = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function renderKpiOrProgressSvg(
  spec: ChartSpec,
  width: number,
  height: number,
  canvasBg?: string
): string {
  const { categories, series, palette } = normalizeChartSpec(spec);
  const surface = resolveChartSurface(spec, canvasBg);
  const isTransparent = spec.background === 'transparent';
  const bg = isTransparent ? 'transparent' : spec.background || (surface.isLight ? 'rgba(255,255,255,0.92)' : 'rgba(20, 20, 24, 0.92)');
  const cardStroke = isTransparent ? 'none' : surface.isLight ? 'rgba(15,23,42,0.10)' : 'rgba(255,255,255,0.12)';
  const radius = spec.borderRadius ?? 14;
  const textColor = surface.textColor;
  const font = spec.fontFamily || 'Plus Jakarta Sans, Inter, sans-serif';
  const primary = series[0]?.color || palette[0] || '#0099ff';

  if (spec.kind === 'kpi') {
    const val = series[0]?.data[0] ?? 0;
    const label = categories[0] || spec.title || 'Metric';
    const sub = categories[1] || spec.subtitle || '';
    const foot = spec.footnote || '';
    const formatted = Number.isFinite(val) ? val.toLocaleString() : String(val);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      ${isTransparent ? '' : `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="${radius}" fill="${xmlEscape(bg)}" stroke="${cardStroke}" stroke-width="1"/>`}
      ${spec.title ? `<text x="24" y="34" font-family="${xmlEscape(font)}" font-size="14" font-weight="600" fill="${xmlEscape(textColor)}" opacity="0.72">${xmlEscape(spec.title)}</text>` : ''}
      <text x="24" y="${Math.round(height * 0.56)}" font-family="${xmlEscape(font)}" font-size="${Math.round(Math.min(54, height * 0.3))}" font-weight="800" fill="${xmlEscape(primary)}">${xmlEscape(formatted)}</text>
      <text x="24" y="${Math.round(height * 0.75)}" font-family="${xmlEscape(font)}" font-size="15" font-weight="600" fill="${xmlEscape(textColor)}" opacity="0.9">${xmlEscape(label)}</text>
      ${sub ? `<text x="24" y="${Math.round(height * 0.88)}" font-family="${xmlEscape(font)}" font-size="12.5" fill="${xmlEscape(palette[1] || '#22c55e')}">${xmlEscape(sub)}</text>` : ''}
      ${foot ? `<text x="${width - 20}" y="${height - 14}" text-anchor="end" font-family="${xmlEscape(font)}" font-size="10.5" fill="${xmlEscape(textColor)}" opacity="0.55">${xmlEscape(foot)}</text>` : ''}
    </svg>`;
  }

  // progress bars
  const values = series[0]?.data || [];
  const topOffset = spec.title ? 48 : 24;
  const rowStep = Math.max(28, (height - topOffset - 24) / Math.max(1, values.length));
  const bars = values
    .map((raw, idx) => {
      const pct = Math.max(0, Math.min(100, raw));
      const y = topOffset + idx * rowStep;
      const color = palette[idx % palette.length];
      const barW = Math.max(40, width - 48);
      return `
        <text x="24" y="${y}" font-family="${xmlEscape(font)}" font-size="13" font-weight="600" fill="${xmlEscape(textColor)}" opacity="0.9">${xmlEscape(categories[idx] || `Item ${idx + 1}`)}</text>
        <text x="${width - 24}" y="${y}" text-anchor="end" font-family="${xmlEscape(font)}" font-size="12.5" font-weight="700" fill="${xmlEscape(color)}">${Math.round(pct)}%</text>
        <rect x="24" y="${y + 8}" width="${barW}" height="10" rx="5" fill="${surface.trackBg}"/>
        <rect x="24" y="${y + 8}" width="${Math.round((pct / 100) * barW)}" height="10" rx="5" fill="${xmlEscape(color)}"/>
      `;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    ${isTransparent ? '' : `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="${radius}" fill="${xmlEscape(bg)}" stroke="${cardStroke}" stroke-width="1"/>`}
    ${spec.title ? `<text x="24" y="30" font-family="${xmlEscape(font)}" font-size="16" font-weight="700" fill="${xmlEscape(textColor)}">${xmlEscape(spec.title)}</text>` : ''}
    ${bars}
    ${spec.footnote ? `<text x="24" y="${height - 10}" font-family="${xmlEscape(font)}" font-size="10.5" fill="${xmlEscape(textColor)}" opacity="0.55">${xmlEscape(spec.footnote)}</text>` : ''}
  </svg>`;
}

export function buildEChartsOption(
  spec: ChartSpec,
  _width = 520,
  _height = 340,
  canvasBg?: string
): echarts.EChartsCoreOption {
  const { categories, series, palette } = normalizeChartSpec(spec);
  const { textColor, mutedText, gridLineColor, separatorColor, bg } = resolveChartSurface(spec, canvasBg);
  const fontFamily = spec.fontFamily || 'Inter, sans-serif';
  const showLegend = spec.showLegend ?? (series.length > 1 || spec.kind === 'pie' || spec.kind === 'donut' || spec.kind === 'funnel');
  const showGrid = spec.showGridlines ?? true;
  const showAxes = spec.showAxes ?? true;
  const showXAxis = spec.showXAxis ?? showAxes;
  const showYAxis = spec.showYAxis ?? showAxes;
  const showLabels = spec.showValues ?? false;
  const legendPos = spec.legendPosition || 'bottom';
  const colorByMode = spec.colorBy || (series.length === 1 && (spec.kind === 'column' || spec.kind === 'bar') ? 'category' : 'series');
  const barCornerRadius = spec.barCornerRadius ?? 4;

  const legendOpt = showLegend
    ? {
        show: true,
        textStyle: { color: mutedText, fontSize: 11, fontFamily },
        ...(legendPos === 'top'
          ? { top: spec.title ? 36 : 8, left: 'center', orient: 'horizontal' as const }
          : legendPos === 'left'
            ? { left: 8, top: 'middle', orient: 'vertical' as const }
            : legendPos === 'right'
              ? { right: 8, top: 'middle', orient: 'vertical' as const }
              : { bottom: spec.footnote ? 20 : 6, left: 'center', orient: 'horizontal' as const }),
      }
    : { show: false };

  const titleOpt =
    spec.title || spec.subtitle
      ? {
          text: spec.title || '',
          subtext: spec.subtitle || '',
          left: 16,
          top: 10,
          textStyle: { color: textColor, fontSize: 15, fontWeight: 700, fontFamily },
          subtextStyle: { color: mutedText, fontSize: 11, fontFamily },
        }
      : undefined;

  const graphicFootnote = spec.footnote
    ? [
        {
          type: 'text',
          right: 14,
          bottom: 4,
          style: {
            text: spec.footnote,
            fill: mutedText,
            font: `10px ${fontFamily}`,
          },
        },
      ]
    : undefined;

  const topPad = spec.title ? (spec.subtitle ? 58 : 42) : 20;
  const bottomPad = (showLegend && legendPos === 'bottom' ? 38 : 22) + (spec.footnote ? 14 : 0);

  const baseGrid = {
    left: spec.kind === 'bar' ? 76 : 44,
    right: 20,
    top: topPad + (showLegend && legendPos === 'top' ? 24 : 0),
    bottom: bottomPad,
    containLabel: true,
  };

  const mkColor = (idx: number, override?: string) => {
    const base = override || palette[idx % palette.length];
    if (!spec.gradient) return base;
    return new echarts.graphic.LinearGradient(0, 0, 0, 1, [
      { offset: 0, color: base },
      { offset: 1, color: `${base}55` },
    ]);
  };

  if (spec.kind === 'pie' || spec.kind === 'donut') {
    const first = series[0];
    return {
      animation: false,
      backgroundColor: bg,
      color: palette,
      title: titleOpt,
      legend: legendOpt,
      graphic: graphicFootnote,
      series: [
        {
          name: first?.name || 'Share',
          type: 'pie',
          radius: spec.kind === 'donut' ? ['44%', '72%'] : ['0%', '72%'],
          center: ['50%', spec.title ? '54%' : '50%'],
          itemStyle: { borderRadius: 6, borderColor: separatorColor, borderWidth: 2 },
          label: {
            show: showLabels || !showLegend,
            color: textColor,
            fontSize: 11,
            fontFamily,
            formatter: '{b}: {d}%',
          },
          data: categories.map((cat, idx) => ({
            name: cat,
            value: Math.max(0, first?.data[idx] ?? 0),
          })),
        },
      ],
    };
  }

  if (spec.kind === 'funnel') {
    const first = series[0];
    return {
      animation: false,
      backgroundColor: bg,
      color: palette,
      title: titleOpt,
      legend: legendOpt,
      graphic: graphicFootnote,
      series: [
        {
          name: first?.name || 'Funnel',
          type: 'funnel',
          left: '12%',
          top: topPad,
          bottom: bottomPad,
          width: '76%',
          sort: 'descending',
          gap: 3,
          label: { show: true, position: 'inside', color: '#ffffff', fontSize: 11, fontFamily },
          data: categories.map((cat, idx) => ({
            name: cat,
            value: Math.max(0, first?.data[idx] ?? 0),
          })),
        },
      ],
    };
  }

  if (spec.kind === 'gauge') {
    const val = Math.max(0, Math.min(100, series[0]?.data[0] ?? 72));
    return {
      animation: false,
      backgroundColor: bg,
      color: palette,
      title: titleOpt,
      graphic: graphicFootnote,
      series: [
        {
          type: 'gauge',
          center: ['50%', spec.title ? '60%' : '56%'],
          radius: '78%',
          startAngle: 200,
          endAngle: -20,
          progress: { show: true, width: 14, roundCap: true, itemStyle: { color: palette[0] } },
          axisLine: { roundCap: true, lineStyle: { width: 14, color: [[1, gridLineColor]] } },
          pointer: { show: false },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: { show: false },
          detail: {
            valueAnimation: false,
            offsetCenter: [0, '0%'],
            fontSize: 28,
            fontWeight: 700,
            color: textColor,
            fontFamily,
            formatter: '{value}%',
          },
          title: { offsetCenter: [0, '30%'], fontSize: 12, color: mutedText, fontFamily },
          data: [{ value: val, name: categories[0] || 'Score' }],
        },
      ],
    };
  }

  if (spec.kind === 'radar') {
    const maxVal = Math.max(10, ...series.flatMap((s) => s.data));
    return {
      animation: false,
      backgroundColor: bg,
      color: palette,
      title: titleOpt,
      legend: legendOpt,
      graphic: graphicFootnote,
      radar: {
        center: ['50%', spec.title ? '55%' : '50%'],
        radius: '62%',
        indicator: categories.map((cat) => ({ name: cat, max: Math.ceil(maxVal * 1.15) })),
        axisName: { color: mutedText, fontSize: 11, fontFamily },
        splitLine: { lineStyle: { color: gridLineColor } },
        splitArea: { areaStyle: { color: ['rgba(255,255,255,0.02)', 'transparent'] } },
      },
      series: [
        {
          type: 'radar',
          data: series.map((s, idx) => ({
            value: s.data,
            name: s.name,
            areaStyle: { opacity: 0.22, color: s.color || palette[idx % palette.length] },
            lineStyle: { width: 2, color: s.color || palette[idx % palette.length] },
            itemStyle: { color: s.color || palette[idx % palette.length] },
          })),
        },
      ],
    };
  }

  if (spec.kind === 'treemap') {
    const first = series[0];
    return {
      animation: false,
      backgroundColor: bg,
      color: palette,
      title: titleOpt,
      graphic: graphicFootnote,
      series: [
        {
          type: 'treemap',
          top: topPad,
          bottom: spec.footnote ? 24 : 10,
          left: 12,
          right: 12,
          roam: false,
          nodeClick: false,
          breadcrumb: { show: false },
          label: { show: true, color: '#ffffff', fontSize: 12, fontFamily },
          itemStyle: { borderColor: separatorColor, borderWidth: 2, gapWidth: 2 },
          data: categories.map((cat, idx) => ({
            name: `${cat}\n${first?.data[idx] ?? 0}`,
            value: Math.max(1, first?.data[idx] ?? 1),
            itemStyle: { color: palette[idx % palette.length] },
          })),
        },
      ],
    };
  }

  if (spec.kind === 'heatmap') {
    const points: [number, number, number][] = [];
    let maxV = 1;
    series.forEach((s, yIdx) => {
      categories.forEach((_, xIdx) => {
        const v = s.data[xIdx] ?? 0;
        if (v > maxV) maxV = v;
        points.push([xIdx, yIdx, v]);
      });
    });
    return {
      animation: false,
      backgroundColor: bg,
      title: titleOpt,
      grid: { ...baseGrid, bottom: bottomPad + 16 },
      graphic: graphicFootnote,
      xAxis: {
        type: 'category',
        data: categories,
        axisLabel: { color: mutedText, fontSize: 10.5, fontFamily },
        splitArea: { show: true },
      },
      yAxis: {
        type: 'category',
        data: series.map((s) => s.name),
        axisLabel: { color: mutedText, fontSize: 10.5, fontFamily },
        splitArea: { show: true },
      },
      visualMap: {
        min: 0,
        max: maxV,
        show: false,
        inRange: { color: ['#1e293b', palette[0], palette[1] || '#22c55e'] },
      },
      series: [
        {
          type: 'heatmap',
          data: points,
          label: { show: showLabels, color: '#ffffff', fontSize: 10 },
        },
      ],
    };
  }

  if (spec.kind === 'waterfall') {
    const first = series[0];
    const raw = first?.data || [];
    const baseData: (number | string)[] = [];
    const positiveData: (number | string)[] = [];
    const negativeData: (number | string)[] = [];
    let running = 0;
    raw.forEach((v, idx) => {
      if (idx === 0) {
        baseData.push(0);
        positiveData.push(v);
        negativeData.push('-');
        running = v;
      } else if (v >= 0) {
        baseData.push(running);
        positiveData.push(v);
        negativeData.push('-');
        running += v;
      } else {
        running += v;
        baseData.push(running);
        positiveData.push('-');
        negativeData.push(Math.abs(v));
      }
    });
    return {
      animation: false,
      backgroundColor: bg,
      title: titleOpt,
      grid: baseGrid,
      graphic: graphicFootnote,
      xAxis: {
        type: 'category',
        show: showAxes,
        data: categories,
        axisLabel: { color: mutedText, fontSize: 11, fontFamily },
        axisLine: { lineStyle: { color: gridLineColor } },
      },
      yAxis: {
        type: 'value',
        show: showAxes,
        axisLabel: { color: mutedText, fontSize: 11, fontFamily },
        splitLine: { show: showGrid, lineStyle: { color: gridLineColor } },
      },
      series: [
        {
          name: 'Offset',
          type: 'bar',
          stack: 'wf',
          itemStyle: { borderColor: 'transparent', color: 'transparent' },
          data: baseData,
        },
        {
          name: 'Increase',
          type: 'bar',
          stack: 'wf',
          itemStyle: { color: palette[1] || '#22c55e', borderRadius: [4, 4, 0, 0] },
          label: { show: showLabels, position: 'top', color: textColor, fontSize: 10 },
          data: positiveData,
        },
        {
          name: 'Decrease',
          type: 'bar',
          stack: 'wf',
          itemStyle: { color: palette[2] || '#ff5577', borderRadius: [4, 4, 0, 0] },
          label: { show: showLabels, position: 'top', color: textColor, fontSize: 10 },
          data: negativeData,
        },
      ],
    };
  }

  // Cartesian: column, bar, line, area, scatter, histogram
  const isHorizontal = spec.kind === 'bar';
  const categoryAxis = {
    type: 'category' as const,
    show: isHorizontal ? showYAxis : showXAxis,
    name: isHorizontal ? spec.yAxisTitle || undefined : spec.xAxisTitle || undefined,
    nameLocation: 'middle' as const,
    nameGap: 24,
    nameTextStyle: { color: mutedText, fontSize: 10.5, fontFamily },
    data: categories,
    axisLabel: { color: mutedText, fontSize: 11, fontFamily },
    axisLine: { lineStyle: { color: gridLineColor } },
    axisTick: { show: false },
  };
  const valueAxis = {
    type: 'value' as const,
    show: isHorizontal ? showXAxis : showYAxis,
    name: isHorizontal ? spec.xAxisTitle || undefined : spec.yAxisTitle || undefined,
    nameLocation: 'middle' as const,
    nameGap: 32,
    nameTextStyle: { color: mutedText, fontSize: 10.5, fontFamily },
    axisLabel: { color: mutedText, fontSize: 11, fontFamily },
    splitLine: { show: showGrid, lineStyle: { color: gridLineColor } },
  };

  return {
    animation: false,
    backgroundColor: bg,
    color: palette,
    title: titleOpt,
    legend: legendOpt,
    grid: baseGrid,
    graphic: graphicFootnote,
    xAxis: isHorizontal ? valueAxis : categoryAxis,
    yAxis: isHorizontal ? categoryAxis : valueAxis,
    series: series.map((s, idx) => {
      const primaryColor = mkColor(0, series[0]?.color);
      const seriesColor = mkColor(idx, s.color);
      const color = colorByMode === 'primary' ? primaryColor : seriesColor;
      const colorEachBarByCategory =
        colorByMode === 'category' && series.length === 1 && (spec.kind === 'column' || spec.kind === 'bar');
      if (spec.kind === 'scatter') {
        return {
          name: s.name,
          type: 'scatter',
          symbolSize: 12,
          itemStyle: { color: colorByMode === 'primary' ? palette[0] : s.color || palette[idx % palette.length] },
          label: { show: showLabels, position: 'top', color: textColor, fontSize: 10 },
          data: colorByMode === 'category' && series.length === 1
            ? s.data.map((val, ci) => ({ value: val, itemStyle: { color: palette[ci % palette.length] } }))
            : s.data,
        };
      }
      if (spec.kind === 'line' || spec.kind === 'area') {
        return {
          name: s.name,
          type: 'line',
          smooth: spec.smooth ?? true,
          stack: spec.stacked ? 'total' : undefined,
          symbolSize: 7,
          lineStyle: { width: 2.5, color: colorByMode === 'primary' ? palette[0] : s.color || palette[idx % palette.length] },
          itemStyle: { color: colorByMode === 'primary' ? palette[0] : s.color || palette[idx % palette.length] },
          areaStyle:
            spec.kind === 'area'
              ? {
                  opacity: 0.28,
                  color: colorByMode === 'primary' ? palette[0] : s.color || palette[idx % palette.length],
                }
              : undefined,
          label: { show: showLabels, position: 'top', color: textColor, fontSize: 10 },
          data: s.data,
        };
      }
      // column, bar, histogram
      const radiusArr =
        spec.kind === 'histogram'
          ? 1
          : isHorizontal
            ? [0, barCornerRadius, barCornerRadius, 0]
            : [barCornerRadius, barCornerRadius, 0, 0];
      return {
        name: s.name,
        type: 'bar',
        stack: spec.stacked ? 'total' : undefined,
        barCategoryGap: spec.kind === 'histogram' ? '4%' : '28%',
        itemStyle: {
          borderRadius: radiusArr,
          color: colorEachBarByCategory ? undefined : color,
        },
        data: colorEachBarByCategory
          ? s.data.map((val, ci) => ({
              value: val,
              itemStyle: { color: mkColor(ci, undefined) },
            }))
          : s.data,
        label: {
          show: showLabels,
          position: isHorizontal ? 'right' : 'top',
          color: textColor,
          fontSize: 10,
        },
      };
    }),
  };
}

const chartSvgCache = new Map<string, string>();

export function renderChartToSvgString(
  spec: ChartSpec,
  width = 520,
  height = 340,
  canvasBg?: string
): string {
  const safeW = Math.max(120, Math.round(width));
  const safeH = Math.max(90, Math.round(height));
  const cacheKey = `${safeW}x${safeH}:${canvasBg || ''}:${JSON.stringify(spec)}`;
  const cached = chartSvgCache.get(cacheKey);
  if (cached) return cached;

  let svg = '';
  if (spec.kind === 'kpi' || spec.kind === 'progress') {
    svg = renderKpiOrProgressSvg(spec, safeW, safeH, canvasBg);
  } else {
    const instance = echarts.init(null, null, {
      renderer: 'svg',
      ssr: true,
      width: safeW,
      height: safeH,
    });
    try {
      instance.setOption(buildEChartsOption(spec, safeW, safeH, canvasBg));
      svg = instance.renderToSVGString();
    } finally {
      instance.dispose();
    }
  }

  if (spec.borderRadius && spec.borderRadius > 0 && svg.startsWith('<svg')) {
    svg = svg.replace(
      '<svg ',
      `<svg style="border-radius:${spec.borderRadius}px;overflow:hidden;" `
    );
  }

  if (chartSvgCache.size > 120) {
    const firstKey = chartSvgCache.keys().next().value;
    if (firstKey) chartSvgCache.delete(firstKey);
  }
  chartSvgCache.set(cacheKey, svg);
  return svg;
}

export function renderChartToDataUri(spec: ChartSpec, width = 520, height = 340, canvasBg?: string): string {
  const svg = renderChartToSvgString(spec, width, height, canvasBg);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
