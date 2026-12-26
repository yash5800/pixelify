/**
 * Data model + artwork for the "smart" elements: charts, tables, forms,
 * spreadsheet grids, device mockups and audio visuals.
 *
 * Every element is drawn in a 100-unit-wide box so the same description works
 * for the on-canvas preview, the export renderer and the library thumbnails.
 * All artwork here is original: pure geometry generated from the spec, no
 * third-party assets, no licence obligations.
 */

export type ChartKind =
  | 'column'
  | 'bar'
  | 'line'
  | 'area'
  | 'pie'
  | 'donut'
  | 'scatter'
  | 'radar'
  | 'funnel'
  | 'gauge'
  | 'heatmap'
  | 'histogram'
  | 'waterfall'
  | 'treemap'
  | 'progress'
  | 'kpi';

export interface ChartSeries {
  id: string;
  name: string;
  data: number[];
  color?: string;
}

export interface ChartSpec {
  kind: ChartKind;
  values: number[];
  labels: string[];
  palette: string[];
  title?: string;
  subtitle?: string;
  footnote?: string;
  /** Multi-series dataset (takes precedence over legacy values/labels when set). */
  categories?: string[];
  series?: ChartSeries[];
  stacked?: boolean;
  smooth?: boolean;
  /** Show the value on each mark. */
  showValues?: boolean;
  showLegend?: boolean;
  legendPosition?: 'top' | 'bottom' | 'left' | 'right';
  showGridlines?: boolean;
  showAxes?: boolean;
  showXAxis?: boolean;
  showYAxis?: boolean;
  xAxisTitle?: string;
  yAxisTitle?: string;
  labelColumnTitle?: string;
  sourceUrl?: string;
  colorBy?: 'series' | 'category' | 'primary';
  aggregateData?: 'none' | 'sum' | 'avg' | 'count' | 'min' | 'max';
  barCornerRadius?: number;
  gradient?: boolean;
  background?: string;
  borderRadius?: number;
  textColor?: string;
  fontFamily?: string;
}

export type GridVariant = 'plain' | 'striped' | 'lines' | 'cards';

export interface GridSpec {
  title?: string;
  columns: string[];
  rows: string[][];
  variant: GridVariant;
}

export type FormFieldKind =
  | 'text'
  | 'email'
  | 'phone'
  | 'number'
  | 'date'
  | 'time'
  | 'textarea'
  | 'select'
  | 'checkbox'
  | 'multiselect'
  | 'radio'
  | 'scale'
  | 'radio-grid'
  | 'checkbox-grid'
  | 'toggle'
  | 'rating'
  | 'file'
  | 'heading'
  | 'button'
  | 'signature'
  | 'divider';

export type FormValidationRule = 'none' | 'email' | 'phone' | 'numeric' | 'minLength';

export interface FormField {
  id?: string;
  kind: FormFieldKind;
  label: string;
  placeholder?: string;
  helperText?: string;
  options?: string[];
  rows?: string[];
  scaleMin?: number;
  scaleMax?: number;
  scaleMinLabel?: string;
  scaleMaxLabel?: string;
  required?: boolean;
  colSpan?: 1 | 2;
  validation?: FormValidationRule;
  errorMessage?: string;
  defaultValue?: string | boolean;
}

export interface FormSpec {
  title?: string;
  description?: string;
  fields: FormField[];
  variant: 'card' | 'minimal' | 'split';
  tone?: 'auto' | 'dark' | 'light' | 'custom';
  columns?: 1 | 2;
  accentColor?: string;
  backgroundColor?: string;
  borderColor?: string;
  textColor?: string;
  borderRadius?: number;
  spacing?: 'compact' | 'normal' | 'relaxed';
  showValidationPreview?: boolean;
  submitLabel?: string;
  /** Optional Canva-grade printable/editorial document styling tokens. */
  templateStyle?: 'modern' | 'pastel-gradient' | 'corporate-sections' | 'editorial-serif' | 'minimal-lines';
  headerBg?: string;
  bodyGradient?: string;
  sectionBarColor?: string;
  fieldLayout?: 'stacked' | 'inline' | 'dotted';
  titleFont?: string;
  bodyFont?: string;
  titleSize?: number;
  fontSize?: number;
  ephemeralShare?: {
    slug: string;
    expiresAt: string;
    ownerToken?: string;
    notifyEmail?: string | null;
  };
}

export interface SheetCellFormat {
  type?: 'text' | 'number' | 'currency' | 'percent' | 'date';
  currency?: string;
  decimals?: number;
  bold?: boolean;
  italic?: boolean;
  bgColor?: string;
  textColor?: string;
  align?: 'left' | 'center' | 'right';
  /** Status-pill background behind the cell text (Canva-style chips). */
  badgeColor?: string;
}

export interface SheetSpec {
  title?: string;
  columns: string[];
  rows: string[][];
  /** Show the A/B/C column header row. */
  showGridLetters?: boolean;
  /** Optional raw Univer IWorkbookData snapshot for full fidelity round-trip editing. */
  univerSnapshot?: Record<string, unknown>;
  /** Optional cell formats keyed by "r:c" (row 0 = header, row 1+ = data rows). */
  cellFormats?: Record<string, SheetCellFormat>;
  /** Optional formulas keyed by "r:c". */
  formulas?: Record<string, string>;
  colWidths?: number[];
  theme?: 'auto' | 'dark' | 'light' | 'accent';
}

export type MockupDeviceKind =
  | 'phone'
  | 'android'
  | 'tablet'
  | 'laptop'
  | 'desktop'
  | 'watch'
  | 'browser'
  | 'social-post'
  | 'dashboard'
  | 'slide'
  | 'card'
  | 'poster'
  | 'magazine'
  | 'book'
  | 'packaging'
  | 'tshirt'
  | 'label';

export interface MockupPoint {
  x: number; // normalized 0..1 relative to photo width
  y: number; // normalized 0..1 relative to photo height
}

export interface MockupSpec {
  device: MockupDeviceKind;
  tone: 'light' | 'dark' | 'silver' | 'gold' | 'custom';
  label?: string;
  frameColor?: string;
  screenSrc?: string;
  screenFit?: 'cover' | 'contain';
  screenOffsetX?: number;
  screenOffsetY?: number;
  screenZoom?: number;
  screenBackground?: string;
  reflection?: boolean;
  dropShadow?: boolean;
  tiltX?: number;
  tiltY?: number;
  backdrop?: string;
  /** Optional photo-backed real-life mockup fields. */
  mode?: 'vector' | 'photo';
  basePhotoSrc?: string;
  overlayMaskSrc?: string;
  photoQuad?: [MockupPoint, MockupPoint, MockupPoint, MockupPoint]; // TL, TR, BR, BL
  screenBlendMode?: 'normal' | 'multiply' | 'overlay' | 'screen';
  lightingOpacity?: number;
}

export type AudioMotif =
  | 'waveform'
  | 'equalizer'
  | 'note'
  | 'vinyl'
  | 'mic'
  | 'headphones'
  | 'sound-on'
  | 'sound-off';

export interface AudioSpec {
  motif: AudioMotif;
  caption?: string;
}

export type ElementAnimation =
  | 'fade'
  | 'float'
  | 'pulse'
  | 'spin'
  | 'bounce'
  | 'slide'
  | 'blink'
  | 'typewriter'
  | 'ascend'
  | 'shift'
  | 'merge'
  | 'block'
  | 'burst'
  | 'roll'
  | 'skate'
  | 'pan'
  | 'rise'
  | 'pop'
  | 'zoom'
  | 'breathe'
  | 'tumble'
  | 'wiggle';

export type BrushId =
  | 'pen'
  | 'marker'
  | 'highlighter'
  | 'pencil'
  | 'calligraphy'
  | 'neon'
  | 'spray';

export interface StrokePoint {
  /** Percent of artboard width/height. */
  x: number;
  y: number;
}

export interface StrokeSpec {
  brush: BrushId;
  points: StrokePoint[];
}

export const CHART_PALETTES: Record<string, string[]> = {
  brand: ['#0099ff', '#22c55e', '#ff5577', '#a855f7', '#f59e0b', '#38bdf8'],
  sunset: ['#ff5577', '#ff8a3d', '#fbbf24', '#ec4899', '#a855f7', '#6366f1'],
  forest: ['#22c55e', '#0ea5e9', '#84cc16', '#14b8a6', '#eab308', '#64748b'],
  mono: ['#ffffff', '#c7c7c7', '#999999', '#6b6b6b', '#4a4a4a', '#333333'],
};

const escapeXml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const num = (value: number): string => (Math.round(value * 100) / 100).toString();

/** Approximate glyph width for the small labels baked into the artwork. */
const textWidth = (text: string, size: number): number => text.length * size * 0.56;

function roundRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): string {
  const radius = Math.min(r, w / 2, h / 2);
  return [
    `M ${num(x + radius)} ${num(y)}`,
    `H ${num(x + w - radius)}`,
    `Q ${num(x + w)} ${num(y)} ${num(x + w)} ${num(y + radius)}`,
    `V ${num(y + h - radius)}`,
    `Q ${num(x + w)} ${num(y + h)} ${num(x + w - radius)} ${num(y + h)}`,
    `H ${num(x + radius)}`,
    `Q ${num(x)} ${num(y + h)} ${num(x)} ${num(y + h - radius)}`,
    `V ${num(y + radius)}`,
    `Q ${num(x)} ${num(y)} ${num(x + radius)} ${num(y)}`,
    'Z',
  ].join(' ');
}

/** Vertical space the labels need below a data chart. */
function chartLabelHeight(spec: ChartSpec): number {
  if (!spec.labels.length) return 0;
  if (spec.kind === 'pie' || spec.kind === 'donut' || spec.kind === 'progress') return 0;
  return 8;
}

/** Artwork box, in the 100-unit coordinate space. */
export function artBox(
  kind: 'chart' | 'table' | 'form' | 'sheet' | 'mockup' | 'audio',
  spec: ChartSpec | GridSpec | FormSpec | SheetSpec | MockupSpec | AudioSpec
): { w: number; h: number } {
  switch (kind) {
    case 'chart': {
      const chart = spec as ChartSpec;
      if (chart.kind === 'kpi') return { w: 100, h: 36 };
      if (chart.kind === 'progress') return { w: 100, h: 26 + chart.values.length * 12 };
      const titleH = chart.title ? 10 : 0;
      const legend = chart.kind === 'pie' || chart.kind === 'donut' ? 10 : 0;
      return { w: 100, h: 48 + titleH + chartLabelHeight(chart) + legend };
    }
    case 'table': {
      const grid = spec as GridSpec;
      return { w: 100, h: 10 + (grid.title ? 9 : 0) + (grid.rows.length + 1) * 10 };
    }
    case 'form': {
      const form = spec as FormSpec;
      return { w: 100, h: 16 + (form.title ? 10 : 0) + (form.description ? 6 : 0) + form.fields.length * 13 };
    }
    case 'sheet': {
      const sheet = spec as SheetSpec;
      return { w: 100, h: 12 + (sheet.title ? 9 : 0) + (sheet.rows.length + 1) * 8 };
    }
    case 'mockup': {
      const mockup = spec as MockupSpec;
      switch (mockup.device) {
        case 'phone':
          return { w: 46, h: 100 };
        case 'tablet':
          return { w: 74, h: 100 };
        case 'laptop':
          return { w: 100, h: 64 };
        case 'browser':
          return { w: 100, h: 68 };
        case 'poster':
          return { w: 72, h: 100 };
        case 'tshirt':
          return { w: 88, h: 100 };
        default:
          return { w: 100, h: 62 };
      }
    }
    default:
      return { w: 100, h: 100 };
  }
}

function chartArt(spec: ChartSpec): string {
  const palette = spec.palette.length ? spec.palette : CHART_PALETTES.brand;
  const { w, h } = artBox('chart', spec);
  const parts: string[] = [];
  let top = 4;
  if (spec.title) {
    parts.push(
      `<text x="0" y="${num(top + 5.5)}" font-size="5.4" font-weight="700" fill="#ffffff" opacity="0.92">${escapeXml(spec.title)}</text>`
    );
    top += 10;
  }

  const labelH = chartLabelHeight(spec);
  const plotBottom = h - labelH - (spec.kind === 'pie' || spec.kind === 'donut' ? 10 : 0);
  const plotLeft = spec.kind === 'bar' ? 16 : 4;
  const plotRight = w - 4;
  const plotTop = top + 2;
  const plotWidth = plotRight - plotLeft;
  const plotHeight = plotBottom - plotTop;

  if (spec.kind === 'kpi') {
    const value = spec.values[0] ?? 0;
    parts.push(
      `<rect x="0" y="${num(top)}" width="100" height="${num(h - top - 2)}" rx="6" fill="#ffffff14" stroke="#ffffff26"/>`,
      `<text x="6" y="${num(top + 12)}" font-size="11" font-weight="800" fill="${palette[0]}">${escapeXml(String(value))}</text>`,
      `<text x="6" y="${num(top + 19.5)}" font-size="4.6" fill="#ffffffa8">${escapeXml(spec.labels[0] || '')}</text>`,
      `<text x="6" y="${num(top + 25)}" font-size="4.2" fill="#ffffff66">${escapeXml(spec.labels[1] || '')}</text>`
    );
    return parts.join('');
  }

  if (spec.kind === 'progress') {
    spec.values.forEach((value, index) => {
      const clamped = Math.max(0, Math.min(100, value));
      const y = top + index * 12;
      parts.push(
        `<text x="0" y="${num(y + 5)}" font-size="4.4" fill="#ffffffb3">${escapeXml(spec.labels[index] || '')}</text>`,
        `<rect x="0" y="${num(y + 7)}" width="100" height="3" rx="1.5" fill="#ffffff1f"/>`,
        `<rect x="0" y="${num(y + 7)}" width="${num((clamped / 100) * 100)}" height="3" rx="1.5" fill="${palette[index % palette.length]}"/>`,
        `<text x="100" y="${num(y + 5)}" font-size="4.2" text-anchor="end" fill="#ffffff99">${num(clamped)}%</text>`
      );
    });
    return parts.join('');
  }

  if (spec.kind === 'pie' || spec.kind === 'donut') {
    const total = spec.values.reduce((sum, value) => sum + Math.max(0, value), 0) || 1;
    const cx = 34;
    const cy = plotTop + plotHeight / 2;
    const radius = Math.min(plotWidth, plotHeight) / 2 - 2;
    const inner = spec.kind === 'donut' ? radius * 0.58 : 0;
    let angle = -Math.PI / 2;
    spec.values.forEach((value, index) => {
      const sweep = (Math.max(0, value) / total) * Math.PI * 2;
      const end = angle + sweep;
      const large = sweep > Math.PI ? 1 : 0;
      const x1 = cx + Math.cos(angle) * radius;
      const y1 = cy + Math.sin(angle) * radius;
      const x2 = cx + Math.cos(end) * radius;
      const y2 = cy + Math.sin(end) * radius;
      const color = palette[index % palette.length];
      if (inner > 0) {
        const ix2 = cx + Math.cos(end) * inner;
        const iy2 = cy + Math.sin(end) * inner;
        const ix1 = cx + Math.cos(angle) * inner;
        const iy1 = cy + Math.sin(angle) * inner;
        parts.push(
          `<path d="M ${num(x1)} ${num(y1)} A ${num(radius)} ${num(radius)} 0 ${large} 1 ${num(x2)} ${num(y2)} L ${num(ix2)} ${num(iy2)} A ${num(inner)} ${num(inner)} 0 ${large} 0 ${num(ix1)} ${num(iy1)} Z" fill="${color}"/>`
        );
      } else {
        parts.push(
          `<path d="M ${num(cx)} ${num(cy)} L ${num(x1)} ${num(y1)} A ${num(radius)} ${num(radius)} 0 ${large} 1 ${num(x2)} ${num(y2)} Z" fill="${color}"/>`
        );
      }
      angle = end;
    });
    // Legend on the right.
    const legendX = 62;
    spec.labels.slice(0, spec.values.length).forEach((label, index) => {
      const y = plotTop + 6 + index * 8;
      if (y > h - 4) return;
      parts.push(
        `<rect x="${legendX}" y="${num(y - 3)}" width="4" height="4" rx="1" fill="${palette[index % palette.length]}"/>`,
        `<text x="${num(legendX + 6)}" y="${num(y + 0.6)}" font-size="4.2" fill="#ffffffb3">${escapeXml(label)}</text>`
      );
    });
    return parts.join('');
  }

  // Gridlines for cartesian charts.
  for (let i = 0; i <= 3; i += 1) {
    const y = plotTop + (plotHeight / 3) * i;
    parts.push(
      `<line x1="${num(plotLeft)}" y1="${num(y)}" x2="${num(plotRight)}" y2="${num(y)}" stroke="#ffffff" stroke-opacity="${i === 3 ? 0.28 : 0.1}" stroke-width="0.4"/>`
    );
  }

  const max = Math.max(...spec.values.map((value) => Math.max(0, value)), 1);
  const count = Math.max(1, spec.values.length);
  const slot = plotWidth / count;

  if (spec.kind === 'bar') {
    spec.values.forEach((value, index) => {
      const barH = (Math.max(0, value) / max) * plotHeight;
      const y = plotTop + plotHeight - barH;
      parts.push(
        `<rect x="${num(2)}" y="${num(y)}" width="${num(plotLeft - 6)}" height="${num(barH)}" rx="1.2" fill="${palette[index % palette.length]}"/>`,
        `<text x="${num(plotLeft - 2)}" y="${num(y + barH / 2 + 1.6)}" font-size="3.8" fill="#ffffffcc">${escapeXml(String(value))}</text>`,
        `<text x="${num(plotLeft)}" y="${num(y + barH / 2 + 1.6)}" font-size="4" fill="#ffffff99">${escapeXml(spec.labels[index] || '')}</text>`
      );
    });
    return parts.join('');
  }

  const points = spec.values.map((value, index) => {
    const x = plotLeft + slot * index + slot / 2;
    const y = plotTop + plotHeight - (Math.max(0, value) / max) * plotHeight;
    return { x, y };
  });

  if (spec.kind === 'line' || spec.kind === 'area') {
    const line = points
      .map((point, index) => `${index === 0 ? 'M' : 'L'} ${num(point.x)} ${num(point.y)}`)
      .join(' ');
    if (spec.kind === 'area') {
      parts.push(
        `<path d="${line} L ${num(points[points.length - 1].x)} ${num(plotTop + plotHeight)} L ${num(points[0].x)} ${num(plotTop + plotHeight)} Z" fill="${palette[0]}" opacity="0.28"/>`
      );
    }
    parts.push(
      `<path d="${line}" fill="none" stroke="${palette[0]}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`
    );
    points.forEach((point, index) => {
      parts.push(
        `<circle cx="${num(point.x)}" cy="${num(point.y)}" r="1.6" fill="#0b0b0f" stroke="${palette[index % palette.length]}" stroke-width="1.1"/>`
      );
      if (spec.showValues) {
        parts.push(
          `<text x="${num(point.x)}" y="${num(point.y - 3.4)}" font-size="3.6" text-anchor="middle" fill="#ffffffcc">${escapeXml(String(spec.values[index]))}</text>`
        );
      }
    });
  }

  if (spec.kind === 'column') {
    spec.values.forEach((value, index) => {
      const barW = slot * 0.58;
      const x = plotLeft + slot * index + (slot - barW) / 2;
      const barH = (Math.max(0, value) / max) * plotHeight;
      parts.push(
        `<rect x="${num(x)}" y="${num(plotTop + plotHeight - barH)}" width="${num(barW)}" height="${num(barH)}" rx="1.4" fill="${palette[index % palette.length]}"/>`
      );
      if (spec.showValues) {
        parts.push(
          `<text x="${num(x + barW / 2)}" y="${num(plotTop + plotHeight - barH - 2)}" font-size="3.6" text-anchor="middle" fill="#ffffffcc">${escapeXml(String(value))}</text>`
        );
      }
    });
  }

  spec.labels.slice(0, count).forEach((label, index) => {
    const x = plotLeft + slot * index + slot / 2;
    parts.push(
      `<text x="${num(x)}" y="${num(plotBottom + 6)}" font-size="3.9" text-anchor="middle" fill="#ffffff8f">${escapeXml(label)}</text>`
    );
  });

  return parts.join('');
}

function gridArt(spec: GridSpec, extra = 0): string {
  const { w, h } = artBox('table', spec);
  const parts: string[] = [];
  let top = 5 + extra;
  const columns = Math.max(1, spec.columns.length);
  const colWidth = w / columns;
  if (spec.title) {
    parts.push(
      `<text x="0" y="${num(top)}" font-size="5" font-weight="700" fill="#ffffff">${escapeXml(spec.title)}</text>`
    );
    top += 9;
  }
  const rowH = 10;
  const headerY = top;

  if (spec.variant === 'cards') {
    parts.push(
      `<rect x="0" y="${num(top - 2)}" width="100" height="${num((spec.rows.length + 1) * rowH)}" rx="5" fill="#ffffff10" stroke="#ffffff1f"/>`
    );
  }

  // Header row.
  parts.push(
    `<rect x="0" y="${num(headerY)}" width="${num(w)}" height="${num(rowH)}" rx="${spec.variant === 'cards' ? 3 : 1.5}" fill="#ffffff1c"/>`
  );
  spec.columns.forEach((column, index) => {
    parts.push(
      `<text x="${num(colWidth * index + 3)}" y="${num(headerY + rowH / 2 + 1.7)}" font-size="4.1" font-weight="700" fill="#ffffffd9">${escapeXml(column)}</text>`
    );
  });

  spec.rows.forEach((row, rowIndex) => {
    const y = headerY + rowH * (rowIndex + 1);
    if (spec.variant === 'striped' && rowIndex % 2 === 1) {
      parts.push(
        `<rect x="0" y="${num(y)}" width="${num(w)}" height="${num(rowH)}" fill="#ffffff0d"/>`
      );
    }
    if (spec.variant === 'lines' || spec.variant === 'cards') {
      parts.push(
        `<line x1="0" y1="${num(y)}" x2="${num(w)}" y2="${num(y)}" stroke="#ffffff" stroke-opacity="0.12" stroke-width="0.35"/>`
      );
    }
    row.forEach((cell, cellIndex) => {
      parts.push(
        `<text x="${num(colWidth * cellIndex + 3)}" y="${num(y + rowH / 2 + 1.6)}" font-size="3.9" fill="#ffffffa6">${escapeXml(cell)}</text>`
      );
    });
  });

  parts.push(
    `<rect x="0" y="${num(headerY)}" width="${num(w)}" height="${num((spec.rows.length + 1) * rowH)}" rx="${spec.variant === 'cards' ? 5 : 2}" fill="none" stroke="#ffffff" stroke-opacity="0.18" stroke-width="0.4"/>`
  );
  return parts.join('');
}

function formArt(spec: FormSpec): string {
  const { w, h } = artBox('form', spec);
  const parts: string[] = [];
  if (spec.variant === 'card') {
    parts.push(
      `<rect x="0" y="0" width="${num(w)}" height="${num(h)}" rx="5" fill="#ffffff10" stroke="#ffffff24" stroke-width="0.5"/>`
    );
  }
  let y = spec.variant === 'card' ? 7 : 3;
  if (spec.title) {
    parts.push(
      `<text x="5" y="${num(y + 2)}" font-size="5.2" font-weight="700" fill="#ffffff">${escapeXml(spec.title)}</text>`
    );
    y += 8;
  }
  if (spec.description) {
    parts.push(
      `<text x="5" y="${num(y + 1)}" font-size="3.8" fill="#ffffff8c">${escapeXml(spec.description)}</text>`
    );
    y += 5;
  }

  spec.fields.forEach((field) => {
    if (field.kind === 'divider') {
      parts.push(
        `<line x1="5" y1="${num(y + 2)}" x2="${num(w - 5)}" y2="${num(y + 2)}" stroke="#ffffff" stroke-opacity="0.18" stroke-width="0.4"/>`
      );
      y += 6;
      return;
    }
    parts.push(
      `<text x="5" y="${num(y + 3)}" font-size="3.7" fill="#ffffffad">${escapeXml(field.label)}</text>`
    );
    y += 4.6;
    switch (field.kind) {
      case 'textarea':
        parts.push(
          `<rect x="5" y="${num(y)}" width="${num(w - 10)}" height="9" rx="2" fill="#00000040" stroke="#ffffff26" stroke-width="0.4"/>`,
          `<text x="7.5" y="${num(y + 3.6)}" font-size="3.5" fill="#ffffff5c">${escapeXml(field.placeholder || '')}</text>`
        );
        y += 10.4;
        break;
      case 'checkbox':
      case 'radio': {
        const box = field.kind === 'checkbox';
        parts.push(
          `<rect x="5" y="${num(y)}" width="4" height="4" rx="${box ? 1 : 2}" fill="#00000040" stroke="#ffffff40" stroke-width="0.45"/>`,
          `<text x="11" y="${num(y + 3.2)}" font-size="3.5" fill="#ffffff7a">${escapeXml(field.placeholder || field.label)}</text>`
        );
        y += 5.6;
        break;
      }
      case 'select':
        parts.push(
          `<rect x="5" y="${num(y)}" width="${num(w - 10)}" height="6.4" rx="1.8" fill="#00000040" stroke="#ffffff26" stroke-width="0.4"/>`,
          `<line x1="${num(w - 10.5)}" y1="${num(y + 2.6)}" x2="${num(w - 8.5)}" y2="${num(y + 4.2)}" stroke="#ffffff80" stroke-width="0.6"/>`,
          `<line x1="${num(w - 6.5)}" y1="${num(y + 2.6)}" x2="${num(w - 8.5)}" y2="${num(y + 4.2)}" stroke="#ffffff80" stroke-width="0.6"/>`
        );
        y += 7.6;
        break;
      case 'rating':
        for (let star = 0; star < 5; star += 1) {
          const cx = 7 + star * 5.4;
          const cy = y + 2.6;
          const points: string[] = [];
          for (let point = 0; point < 10; point += 1) {
            const angle = (Math.PI / 5) * point - Math.PI / 2;
            const r = point % 2 === 0 ? 2.4 : 1.1;
            points.push(`${num(cx + Math.cos(angle) * r)},${num(cy + Math.sin(angle) * r)}`);
          }
          parts.push(`<polygon points="${points.join(' ')}" fill="#fbbf24"/>`);
        }
        y += 6.2;
        break;
      case 'signature':
        parts.push(
          `<rect x="5" y="${num(y)}" width="${num(w - 10)}" height="10" rx="2" fill="#00000033" stroke="#ffffff30" stroke-width="0.4"/>`,
          `<path d="M 8 ${num(y + 6.4)} C 12 ${num(y + 1.4)} 15 ${num(y + 8.6)} 20 ${num(y + 4.6)} C 24 ${num(y + 1.8)} 27 ${num(y + 7)} 32 ${num(y + 3.6)}" fill="none" stroke="#0099ff" stroke-width="0.8" stroke-linecap="round"/>`
        );
        y += 11.6;
        break;
      case 'button':
        parts.push(
          `<rect x="5" y="${num(y)}" width="${num(w - 10)}" height="7" rx="3.5" fill="#0099ff"/>`,
          `<text x="${num(w / 2)}" y="${num(y + 4.6)}" font-size="3.9" font-weight="700" text-anchor="middle" fill="#05070c">${escapeXml(field.label)}</text>`
        );
        y += 8.6;
        break;
      default:
        parts.push(
          `<rect x="5" y="${num(y)}" width="${num(w - 10)}" height="6.4" rx="1.8" fill="#00000040" stroke="#ffffff26" stroke-width="0.4"/>`,
          `<text x="7.5" y="${num(y + 4.2)}" font-size="3.5" fill="#ffffff5c">${escapeXml(field.placeholder || '')}</text>`
        );
        y += 7.6;
    }
  });
  return parts.join('');
}

function sheetArt(spec: SheetSpec): string {
  const { w, h } = artBox('sheet', spec);
  const parts: string[] = [];
  let top = 2;
  if (spec.title) {
    parts.push(
      `<text x="0" y="${num(top + 4)}" font-size="4.6" font-weight="700" fill="#ffffff">${escapeXml(spec.title)}</text>`
    );
    top += 8;
  }
  const letterBand = spec.showGridLetters ? 5 : 0;
  const columns = Math.max(1, spec.columns.length);
  const rowBand = 6;
  const gutter = 7;
  const colWidth = (w - gutter) / columns;
  const rows = spec.rows.length + 1;

  parts.push(
    `<rect x="0" y="${num(top)}" width="${num(w)}" height="${num(rows * rowBand + letterBand)}" rx="2" fill="#ffffff0a" stroke="#ffffff1f" stroke-width="0.4"/>`
  );

  if (spec.showGridLetters) {
    for (let index = -1; index < columns; index += 1) {
      const x = index === -1 ? 0 : gutter + colWidth * index;
      const cellW = index === -1 ? gutter : colWidth;
      parts.push(
        `<rect x="${num(x)}" y="${num(top)}" width="${num(cellW)}" height="${num(letterBand)}" fill="#ffffff16"/>`,
        index >= 0
          ? `<text x="${num(x + colWidth / 2)}" y="${num(top + 3.6)}" font-size="3" text-anchor="middle" fill="#ffffff80">${String.fromCharCode(65 + index)}</text>`
          : ''
      );
    }
  }

  for (let rowIndex = 0; rowIndex < rows; rowIndex += 1) {
    const y = top + letterBand + rowIndex * rowBand;
    parts.push(
      `<line x1="0" y1="${num(y)}" x2="${num(w)}" y2="${num(y)}" stroke="#ffffff" stroke-opacity="0.12" stroke-width="0.3"/>`
    );
    // Row number gutter.
    parts.push(
      `<rect x="0" y="${num(y)}" width="${num(gutter)}" height="${num(rowBand)}" fill="#ffffff12"/>`,
      `<text x="${num(gutter / 2)}" y="${num(y + 4)}" font-size="2.9" text-anchor="middle" fill="#ffffff73">${rowIndex + 1}</text>`
    );
    const cells = rowIndex === 0 ? spec.columns : spec.rows[rowIndex - 1] || [];
    cells.forEach((cell, cellIndex) => {
      const x = gutter + colWidth * cellIndex;
      parts.push(
        `<line x1="${num(x)}" y1="${num(y)}" x2="${num(x)}" y2="${num(y + rowBand)}" stroke="#ffffff" stroke-opacity="0.1" stroke-width="0.3"/>`,
        `<text x="${num(x + 1.8)}" y="${num(y + 4.1)}" font-size="${rowIndex === 0 ? 3.1 : 2.9}" ${rowIndex === 0 ? 'font-weight="700"' : ''} fill="${rowIndex === 0 ? '#ffffffd9' : '#ffffffa6'}">${escapeXml(cell)}</text>`
      );
    });
  }
  return parts.join('');
}

function mockupArt(spec: MockupSpec): string {
  const { w, h } = artBox('mockup', spec);
  const body = spec.tone === 'light' ? '#f3f4f6' : '#141519';
  const edge = spec.tone === 'light' ? '#d4d4d8' : '#2a2c33';
  const screen = spec.tone === 'light' ? '#e8eaee' : '#0b0c10';
  const parts: string[] = [];

  switch (spec.device) {
    case 'phone':
      parts.push(
        `<rect x="1" y="1" width="${num(w - 2)}" height="${num(h - 2)}" rx="7" fill="${body}" stroke="${edge}" stroke-width="0.8"/>`,
        `<rect x="3.6" y="4.6" width="${num(w - 7.2)}" height="${num(h - 9.2)}" rx="4.6" fill="${screen}"/>`,
        `<rect x="${num(w / 2 - 5)}" y="2.4" width="10" height="1.6" rx="0.8" fill="${edge}"/>`,
        `<circle cx="${num(w / 2)}" cy="${num(h - 3.2)}" r="1.2" fill="none" stroke="${edge}" stroke-width="0.5"/>`
      );
      break;
    case 'tablet':
      parts.push(
        `<rect x="1" y="1" width="${num(w - 2)}" height="${num(h - 2)}" rx="5" fill="${body}" stroke="${edge}" stroke-width="0.8"/>`,
        `<rect x="4" y="4" width="${num(w - 8)}" height="${num(h - 8)}" rx="3" fill="${screen}"/>`
      );
      break;
    case 'laptop':
      parts.push(
        `<rect x="12" y="2" width="${num(w - 24)}" height="${num(h - 16)}" rx="2.4" fill="${body}" stroke="${edge}" stroke-width="0.8"/>`,
        `<rect x="14.4" y="4.2" width="${num(w - 28.8)}" height="${num(h - 20.4)}" rx="1.2" fill="${screen}"/>`,
        `<path d="M 4 ${num(h - 13)} H ${num(w - 4)} L ${num(w - 10)} ${num(h - 3)} H 10 Z" fill="${body}" stroke="${edge}" stroke-width="0.7"/>`,
        `<rect x="${num(w / 2 - 7)}" y="${num(h - 10.6)}" width="14" height="1.4" rx="0.7" fill="${edge}"/>`
      );
      break;
    case 'browser':
      parts.push(
        `<rect x="1" y="2" width="${num(w - 2)}" height="${num(h - 4)}" rx="3" fill="${body}" stroke="${edge}" stroke-width="0.8"/>`,
        `<path d="M 1 ${num(2 + 8)} H ${num(w - 1)}" stroke="${edge}" stroke-width="0.7"/>`,
        `<circle cx="5.5" cy="6" r="1.1" fill="#ff5577"/><circle cx="9.4" cy="6" r="1.1" fill="#fbbf24"/><circle cx="13.3" cy="6" r="1.1" fill="#22c55e"/>`,
        `<rect x="17" y="4.4" width="${num(w - 22)}" height="3.4" rx="1.7" fill="#ffffff12"/>`,
        `<rect x="3" y="${num(2 + 10)}" width="${num(w - 6)}" height="${num(h - 18)}" rx="1.6" fill="${screen}"/>`
      );
      break;
    case 'poster':
      parts.push(
        `<rect x="5" y="3" width="${num(w - 10)}" height="${num(h - 8)}" fill="${body}" stroke="${edge}" stroke-width="0.7"/>`,
        `<rect x="9" y="8" width="${num(w - 18)}" height="${num(h - 18)}" fill="${screen}"/>`,
        `<path d="M ${num(w / 2)} 3 V 8" stroke="${edge}" stroke-width="0.5"/>`
      );
      break;
    case 'tshirt':
      parts.push(
        `<path d="M 22 6 L 66 6 L 74 18 L 62 26 L 62 94 H 26 V 26 L 14 18 Z" fill="${body}" stroke="${edge}" stroke-width="0.8" stroke-linejoin="round"/>`,
        `<path d="M 38 6 Q 44 14 50 6" fill="${screen}" stroke="${edge}" stroke-width="0.6"/>`,
        `<rect x="31" y="38" width="26" height="26" rx="2" fill="${screen}"/>`
      );
      break;
    default:
      parts.push(
        `<rect x="2" y="4" width="${num(w - 4)}" height="${num(h - 8)}" rx="4" fill="${body}" stroke="${edge}" stroke-width="0.8"/>`,
        `<rect x="8" y="10" width="${num(w - 16)}" height="${num(h - 26)}" rx="2" fill="${screen}"/>`,
        `<rect x="8" y="${num(h - 13)}" width="18" height="2" rx="1" fill="${edge}"/>`,
        `<rect x="8" y="${num(h - 9)}" width="12" height="2" rx="1" fill="${edge}"/>`
      );
  }

  if (spec.label) {
    parts.push(
      `<text x="${num(w / 2)}" y="${num(h - 0.8)}" font-size="3.4" text-anchor="middle" fill="#ffffff80">${escapeXml(spec.label)}</text>`
    );
  }
  return parts.join('');
}

function audioArt(spec: AudioSpec): string {
  const parts: string[] = [];
  const accent = '#0099ff';
  switch (spec.motif) {
    case 'waveform': {
      const heights = [12, 26, 44, 30, 58, 38, 66, 48, 72, 42, 60, 34, 48, 24, 36, 18, 26, 12];
      heights.forEach((value, index) => {
        const x = 4 + index * 5.2;
        const barH = (value / 100) * 60;
        parts.push(
          `<rect x="${num(x)}" y="${num(50 - barH / 2)}" width="3" height="${num(barH)}" rx="1.5" fill="${accent}" opacity="${0.45 + (index % 4) * 0.15}"/>`
        );
      });
      break;
    }
    case 'equalizer': {
      [30, 55, 80, 62, 40].forEach((value, index) => {
        const x = 12 + index * 16;
        parts.push(
          `<rect x="${num(x)}" y="16" width="9" height="68" rx="2" fill="#ffffff14"/>`
        );
        const filled = (value / 100) * 68;
        parts.push(
          `<rect x="${num(x)}" y="${num(84 - filled)}" width="9" height="${num(filled)}" rx="2" fill="${index % 2 ? '#22c55e' : accent}"/>`,
          `<circle cx="${num(x + 4.5)}" cy="${num(84 - filled)}" r="3.2" fill="#ffffff"/>`
        );
      });
      break;
    }
    case 'note':
      parts.push(
        `<path d="M 38 74 V 26 L 74 18 V 62" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<ellipse cx="31" cy="76" rx="9" ry="7" fill="${accent}"/>`,
        `<ellipse cx="67" cy="64" rx="9" ry="7" fill="${accent}"/>`
      );
      break;
    case 'vinyl':
      parts.push(
        `<circle cx="50" cy="50" r="38" fill="#101114" stroke="#2a2c33" stroke-width="1"/>`,
        `<circle cx="50" cy="50" r="30" fill="none" stroke="#ffffff" stroke-opacity="0.14" stroke-width="3"/>`,
        `<circle cx="50" cy="50" r="22" fill="none" stroke="#ffffff" stroke-opacity="0.1" stroke-width="2"/>`,
        `<circle cx="50" cy="50" r="10" fill="${accent}"/>`,
        `<circle cx="50" cy="50" r="2.6" fill="#05070c"/>`
      );
      break;
    case 'mic':
      parts.push(
        `<rect x="38" y="14" width="24" height="42" rx="12" fill="${accent}"/>`,
        `<path d="M 28 46 v 4 a 22 22 0 0 0 44 0 v -4" fill="none" stroke="#ffffffcc" stroke-width="3" stroke-linecap="round"/>`,
        `<line x1="50" y1="72" x2="50" y2="86" stroke="#ffffffcc" stroke-width="3" stroke-linecap="round"/>`,
        `<line x1="40" y1="86" x2="60" y2="86" stroke="#ffffffcc" stroke-width="3" stroke-linecap="round"/>`
      );
      break;
    case 'headphones':
      parts.push(
        `<path d="M 18 62 V 48 a 32 32 0 0 1 64 0 V 62" fill="none" stroke="#ffffffd9" stroke-width="4" stroke-linecap="round"/>`,
        `<rect x="10" y="56" width="16" height="28" rx="7" fill="${accent}"/>`,
        `<rect x="74" y="56" width="16" height="28" rx="7" fill="${accent}"/>`
      );
      break;
    case 'sound-off':
      parts.push(
        `<path d="M 16 40 H 30 L 48 26 V 74 L 30 60 H 16 Z" fill="#ffffffb3"/>`,
        `<line x1="60" y1="38" x2="82" y2="62" stroke="#ff5577" stroke-width="5" stroke-linecap="round"/>`,
        `<line x1="82" y1="38" x2="60" y2="62" stroke="#ff5577" stroke-width="5" stroke-linecap="round"/>`
      );
      break;
    default:
      parts.push(
        `<path d="M 16 40 H 30 L 48 26 V 74 L 30 60 H 16 Z" fill="#ffffffd9"/>`,
        `<path d="M 58 36 a 18 18 0 0 1 0 28" fill="none" stroke="${accent}" stroke-width="4.5" stroke-linecap="round"/>`,
        `<path d="M 67 27 a 30 30 0 0 1 0 46" fill="none" stroke="${accent}" stroke-width="4.5" stroke-linecap="round" opacity="0.65"/>`
      );
  }
  if (spec.caption) {
    parts.push(
      `<text x="50" y="96" font-size="5" text-anchor="middle" fill="#ffffffa8">${escapeXml(spec.caption)}</text>`
    );
  }
  return parts.join('');
}

/**
 * Builds the inner markup of an element's SVG. The caller supplies the
 * viewBox from `artBox`, so the same string works at thumbnail and export size.
 */
export function elementArtSvg(
  kind: 'chart' | 'table' | 'form' | 'sheet' | 'mockup' | 'audio',
  spec: ChartSpec | GridSpec | FormSpec | SheetSpec | MockupSpec | AudioSpec
): string {
  switch (kind) {
    case 'chart':
      return chartArt(spec as ChartSpec);
    case 'table':
      return gridArt(spec as GridSpec);
    case 'form':
      return formArt(spec as FormSpec);
    case 'sheet':
      return sheetArt(spec as SheetSpec);
    case 'mockup':
      return mockupArt(spec as MockupSpec);
    default:
      return audioArt(spec as AudioSpec);
  }
}

/** Converts a stroke to a smooth SVG path string in the 100x100 space. */
export function strokePath(points: StrokePoint[]): string {
  if (!points.length) return '';
  if (points.length === 1) {
    const point = points[0];
    return `M ${num(point.x)} ${num(point.y)} l 0.1 0.1`;
  }
  let path = `M ${num(points[0].x)} ${num(points[0].y)}`;
  for (let index = 1; index < points.length - 1; index += 1) {
    const current = points[index];
    const next = points[index + 1];
    const midX = (current.x + next.x) / 2;
    const midY = (current.y + next.y) / 2;
    path += ` Q ${num(current.x)} ${num(current.y)} ${num(midX)} ${num(midY)}`;
  }
  const last = points[points.length - 1];
  return `${path} L ${num(last.x)} ${num(last.y)}`;
}

export const BRUSHES: {
  id: BrushId;
  label: string;
  hint: string;
  /** Multiplier applied to the chosen width. */
  widthScale: number;
  opacity: number;
  cap: 'round' | 'butt' | 'square';
  glow?: boolean;
  spray?: boolean;
  dashed?: boolean;
  blend?: 'normal' | 'multiply';
}[] = [
  { id: 'pen', label: 'Pen', hint: 'Clean, constant-width line', widthScale: 1, opacity: 1, cap: 'round' },
  { id: 'marker', label: 'Marker', hint: 'Bold felt-tip stroke', widthScale: 1.7, opacity: 0.9, cap: 'square' },
  { id: 'highlighter', label: 'Highlighter', hint: 'Wide translucent wash', widthScale: 2.6, opacity: 0.38, cap: 'butt', blend: 'multiply' },
  { id: 'pencil', label: 'Pencil', hint: 'Soft graphite edge', widthScale: 0.7, opacity: 0.72, cap: 'round', dashed: true },
  { id: 'calligraphy', label: 'Calligraphy', hint: 'Angled chisel nib', widthScale: 1.4, opacity: 1, cap: 'butt' },
  { id: 'neon', label: 'Neon', hint: 'Glowing tube light', widthScale: 1.2, opacity: 1, cap: 'round', glow: true },
  { id: 'spray', label: 'Spray', hint: 'Airbrushed speckle', widthScale: 2.2, opacity: 0.85, cap: 'round', spray: true },
];

/** CSS keyframes class per element animation (preview only, export is static). */
export const ANIMATION_CLASS: Record<ElementAnimation, string> = {
  fade: 'pixelify-anim-fade',
  float: 'pixelify-anim-float',
  pulse: 'pixelify-anim-pulse',
  spin: 'pixelify-anim-spin',
  bounce: 'pixelify-anim-bounce',
  slide: 'pixelify-anim-slide',
  blink: 'pixelify-anim-blink',
  typewriter: 'pixelify-anim-typewriter',
  ascend: 'pixelify-anim-ascend',
  shift: 'pixelify-anim-shift',
  merge: 'pixelify-anim-merge',
  block: 'pixelify-anim-block',
  burst: 'pixelify-anim-burst',
  roll: 'pixelify-anim-roll',
  skate: 'pixelify-anim-skate',
  pan: 'pixelify-anim-pan',
  rise: 'pixelify-anim-rise',
  pop: 'pixelify-anim-pop',
  zoom: 'pixelify-anim-zoom',
  breathe: 'pixelify-anim-breathe',
  tumble: 'pixelify-anim-tumble',
  wiggle: 'pixelify-anim-wiggle',
};
