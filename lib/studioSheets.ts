import type { SheetCellFormat, SheetSpec } from '../components/bgremove/elementSpecs';
import type { FontPreset } from '../components/bgremove/DesignAssets';
import { evaluateSheetCellDisplay } from './studioSheetEval';
import { isLightBackground, type StudioTableData } from './studioTypes';

export interface UniverFontOption {
  value: string;
  label: string;
  category: 'sans-serif' | 'serif' | 'monospace' | 'display' | 'handwriting';
}

export function toUniverFontList(fonts: readonly FontPreset[]): UniverFontOption[] {
  const seen = new Set<string>();
  const out: UniverFontOption[] = [];
  for (const font of fonts) {
    const val = (font.id || '').trim();
    if (!val || seen.has(val.toLowerCase())) continue;
    seen.add(val.toLowerCase());
    const category: UniverFontOption['category'] =
      font.category === 'serif'
        ? 'serif'
        : font.category === 'mono'
          ? 'monospace'
          : font.category === 'display'
            ? 'display'
            : font.category === 'script'
              ? 'handwriting'
              : 'sans-serif';
    out.push({ value: val, label: font.label || val, category });
  }
  return out;
}

export interface UniverCellDataLike {
  v?: string | number | boolean;
  f?: string;
  s?: string | Record<string, unknown>;
}

export interface UniverWorksheetLike {
  id: string;
  name: string;
  rowCount: number;
  columnCount: number;
  cellData: Record<number, Record<number, UniverCellDataLike>>;
  columnData?: Record<number, { w?: number }>;
}

export interface UniverWorkbookLike {
  id: string;
  name: string;
  sheetOrder: string[];
  sheets: Record<string, UniverWorksheetLike>;
  styles?: Record<string, Record<string, unknown>>;
}

function colLetter(index: number): string {
  let n = index;
  let out = '';
  while (n >= 0) {
    out = String.fromCharCode((n % 26) + 65) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

export function sheetSpecToUniverWorkbook(spec: SheetSpec): UniverWorkbookLike {
  if (spec.univerSnapshot && typeof spec.univerSnapshot === 'object') {
    const snap = spec.univerSnapshot as unknown as UniverWorkbookLike;
    if (snap.sheets && snap.sheetOrder?.length) {
      return snap;
    }
  }

  const sheetId = 'sheet-1';
  const cellData: Record<number, Record<number, UniverCellDataLike>> = {};
  const cols = Math.max(1, spec.columns.length);
  const rows = Math.max(1, spec.rows.length + 1);

  // Header row (row 0)
  cellData[0] = {};
  spec.columns.forEach((col, c) => {
    const formula = spec.formulas?.[`0:${c}`];
    cellData[0][c] = {
      v: col,
      ...(formula ? { f: formula } : {}),
      s: { bl: 1 },
    };
  });

  // Data rows (row 1..N)
  spec.rows.forEach((row, rIdx) => {
    const r = rIdx + 1;
    cellData[r] = {};
    for (let c = 0; c < cols; c += 1) {
      const raw = row[c] ?? '';
      const formula = spec.formulas?.[`${r}:${c}`];
      const num = Number(raw);
      const isNum = raw.trim() !== '' && Number.isFinite(num) && !/^0\d/.test(raw.trim());
      const fmt = spec.cellFormats?.[`${r}:${c}`];
      const style: Record<string, unknown> = {};
      if (fmt?.bold) style.bl = 1;
      if (fmt?.italic) style.it = 1;
      if (fmt?.bgColor) style.bg = { rgb: fmt.bgColor };
      if (fmt?.textColor) style.cl = { rgb: fmt.textColor };

      cellData[r][c] = {
        v: isNum ? num : raw,
        ...(formula ? { f: formula } : {}),
        ...(Object.keys(style).length ? { s: style } : {}),
      };
    }
  });

  const columnData: Record<number, { w?: number }> = {};
  if (spec.colWidths?.length) {
    spec.colWidths.forEach((w, idx) => {
      columnData[idx] = { w: Math.max(60, w) };
    });
  }

  return {
    id: 'pixelify-workbook',
    name: spec.title || 'Spreadsheet',
    sheetOrder: [sheetId],
    sheets: {
      [sheetId]: {
        id: sheetId,
        name: spec.title || 'Sheet1',
        rowCount: Math.max(20, rows + 6),
        columnCount: Math.max(8, cols + 2),
        cellData,
        columnData,
      },
    },
  };
}

export function univerWorkbookToSheetSpec(
  workbook: UniverWorkbookLike,
  prevSpec: SheetSpec
): SheetSpec {
  const firstSheetId = workbook.sheetOrder?.[0] || Object.keys(workbook.sheets || {})[0];
  const sheet = firstSheetId ? workbook.sheets?.[firstSheetId] : undefined;
  if (!sheet || !sheet.cellData) {
    return {
      ...prevSpec,
      univerSnapshot: workbook as unknown as Record<string, unknown>,
    };
  }

  const rowIndices = Object.keys(sheet.cellData)
    .map(Number)
    .filter((n) => Number.isFinite(n) && n >= 0);

  let maxR = 0;
  let maxC = Math.max(0, prevSpec.columns.length - 1);

  for (const r of rowIndices) {
    const rowObj = sheet.cellData[r];
    if (!rowObj) continue;
    for (const cKey of Object.keys(rowObj)) {
      const c = Number(cKey);
      const cell = rowObj[c];
      if (!cell) continue;
      const hasContent =
        (cell.v !== undefined && cell.v !== null && String(cell.v).trim() !== '') ||
        Boolean(cell.f);
      if (hasContent) {
        if (r > maxR) maxR = r;
        if (c > maxC) maxC = c;
      }
    }
  }

  const colCount = Math.max(1, Math.min(16, maxC + 1));
  const rowCount = Math.max(1, Math.min(40, maxR + 1));

  const stylesMap = workbook.styles || {};
  const resolveStyle = (s: UniverCellDataLike['s']): Record<string, unknown> | undefined => {
    if (!s) return undefined;
    if (typeof s === 'string') return stylesMap[s];
    return s;
  };

  const columns: string[] = [];
  const rows: string[][] = [];
  const formulas: Record<string, string> = {};
  const cellFormats: Record<string, SheetCellFormat> = {};

  for (let r = 0; r < rowCount; r += 1) {
    const rowVals: string[] = [];
    for (let c = 0; c < colCount; c += 1) {
      const cell = sheet.cellData[r]?.[c];
      const text =
        cell?.v !== undefined && cell?.v !== null
          ? String(cell.v)
          : cell?.f
            ? String(cell.f)
            : '';
      if (cell?.f) formulas[`${r}:${c}`] = cell.f;
      const style = resolveStyle(cell?.s);
      if (style) {
        const bgRgb = (style.bg as { rgb?: string } | undefined)?.rgb;
        const clRgb = (style.cl as { rgb?: string } | undefined)?.rgb;
        const fmt: SheetCellFormat = {};
        if (style.bl === 1) fmt.bold = true;
        if (style.it === 1) fmt.italic = true;
        if (bgRgb) fmt.bgColor = bgRgb;
        if (clRgb) fmt.textColor = clRgb;
        if (Object.keys(fmt).length) cellFormats[`${r}:${c}`] = fmt;
      }
      rowVals.push(text);
    }
    if (r === 0) {
      for (let c = 0; c < colCount; c += 1) {
        columns.push(rowVals[c] || colLetter(c));
      }
    } else {
      rows.push(rowVals);
    }
  }

  const colWidths: number[] = [];
  for (let c = 0; c < colCount; c += 1) {
    colWidths.push(sheet.columnData?.[c]?.w || 100);
  }

  return {
    ...prevSpec,
    columns,
    rows,
    formulas,
    cellFormats,
    colWidths,
    univerSnapshot: workbook as unknown as Record<string, unknown>,
  };
}

export function parseSheetCsv(csvText: string): { columns: string[]; rows: string[][] } | null {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return null;
  const sep = lines[0].includes('\t') ? '\t' : ',';
  const parseLine = (line: string) =>
    line.split(sep).map((cell) => cell.trim().replace(/^["']|["']$/g, ''));
  const header = parseLine(lines[0]);
  if (!header.length) return null;
  const rows = lines.slice(1).map((line) => {
    const cells = parseLine(line);
    return header.map((_, idx) => cells[idx] ?? '');
  });
  return { columns: header, rows };
}

export function studioTableToSheetSpec(
  table: StudioTableData,
  title = 'Converted Sheet'
): SheetSpec {
  const safeRows = Math.max(1, table.rows);
  const safeCols = Math.max(1, table.cols);
  const cellAt = (r: number, c: number) => table.cells[`${r}:${c}`];
  const columns = Array.from({ length: safeCols }, (_, c) => {
    const val = cellAt(0, c)?.text?.trim();
    return val || colLetter(c);
  });
  const rows: string[][] = [];
  const dataStart = safeRows > 1 ? 1 : 0;
  for (let r = dataStart; r < safeRows; r += 1) {
    rows.push(Array.from({ length: safeCols }, (_, c) => cellAt(r, c)?.text ?? ''));
  }
  const cellFormats: Record<string, SheetCellFormat> = {};
  for (let r = 0; r < safeRows; r += 1) {
    for (let c = 0; c < safeCols; c += 1) {
      const cell = cellAt(r, c);
      if (!cell) continue;
      const fmt: SheetCellFormat = {};
      if (cell.bold) fmt.bold = true;
      if (cell.italic) fmt.italic = true;
      if (cell.bgColor && cell.bgColor !== 'transparent') fmt.bgColor = cell.bgColor;
      if (cell.textColor) fmt.textColor = cell.textColor;
      if (cell.align) fmt.align = cell.align;
      if (Object.keys(fmt).length) cellFormats[`${r}:${c}`] = fmt;
    }
  }
  const baseW = safeCols * 140;
  const colWidths = Array.from({ length: safeCols }, (_, c) => {
    const frac = table.colWidths?.[c];
    return Math.max(80, Math.round((frac && frac > 0 ? frac : 1 / safeCols) * baseW));
  });
  return {
    title,
    columns,
    rows,
    showGridLetters: true,
    theme: 'auto',
    colWidths,
    cellFormats: Object.keys(cellFormats).length ? cellFormats : undefined,
  };
}

export function exportSheetCsv(spec: SheetSpec): string {
  const escape = (raw: string) => {
    let v = raw;
    // Neutralise CSV formula injection while keeping plain negative numbers.
    if (/^[=+\-@\t\r]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v)) v = `'${v}`;
    return v.includes(',') || v.includes('"') || v.includes('\n') || v.includes('\r')
      ? `"${v.replace(/"/g, '""')}"`
      : v;
  };
  const header = spec.columns.map((c, i) => escape(evaluateSheetCellDisplay(spec, 0, i) || c));
  const rows = spec.rows.map((r, ri) =>
    spec.columns
      .map((_, ci) => escape(evaluateSheetCellDisplay(spec, ri + 1, ci) || r[ci] || ''))
      .join(',')
  );
  return `\uFEFF${[header.join(','), ...rows].join('\r\n')}`;
}

const xmlEsc = (v: string): string =>
  v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function renderSheetToSvgString(
  spec: SheetSpec,
  width = 560,
  height = 340,
  canvasBg?: string
): string {
  const safeW = Math.max(180, Math.round(width));
  const safeH = Math.max(120, Math.round(height));
  const rawTheme = spec.theme || 'auto';
  const effectiveTheme =
    rawTheme === 'auto'
      ? isLightBackground(canvasBg || '#121318')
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

  const parts: string[] = [];
  parts.push(
    `<rect x="0.5" y="0.5" width="${safeW - 1}" height="${safeH - 1}" rx="10" fill="${bg}" stroke="${gridStroke}"/>`
  );

  let top = 12;
  if (spec.title) {
    parts.push(
      `<text x="16" y="${top + 14}" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="14" font-weight="700" fill="${textMain}">${xmlEsc(spec.title)}</text>`
    );
    top += 28;
  }

  const cols = Math.max(1, spec.columns.length);
  const totalRows = spec.rows.length + 1;
  const letterBand = spec.showGridLetters !== false ? 22 : 0;
  const gutterW = 36;
  const bodyW = safeW - gutterW - 16;
  const bodyH = Math.max(40, safeH - top - 12);
  const rowH = Math.min(34, Math.max(20, (bodyH - letterBand) / Math.max(1, totalRows)));

  const rawColWidths =
    spec.colWidths?.length === cols
      ? spec.colWidths
      : Array.from({ length: cols }, () => 100);
  const colSum = rawColWidths.reduce((a, b) => a + Math.max(30, b), 0) || 1;
  const colStarts: number[] = [8 + gutterW];
  rawColWidths.forEach((cw, idx) => {
    colStarts.push(colStarts[idx] + (Math.max(30, cw) / colSum) * bodyW);
  });

  if (letterBand > 0) {
    parts.push(
      `<rect x="8" y="${top}" width="${gutterW}" height="${letterBand}" fill="${gutterBg}" stroke="${gridStroke}" stroke-width="0.7"/>`
    );
    for (let c = 0; c < cols; c += 1) {
      const cx = colStarts[c];
      const cw = colStarts[c + 1] - cx;
      parts.push(
        `<rect x="${cx}" y="${top}" width="${cw}" height="${letterBand}" fill="${gutterBg}" stroke="${gridStroke}" stroke-width="0.7"/>`,
        `<text x="${cx + cw / 2}" y="${top + letterBand / 2 + 4}" text-anchor="middle" font-family="Inter, sans-serif" font-size="10.5" font-weight="600" fill="${textMuted}">${colLetter(c)}</text>`
      );
    }
  }

  for (let r = 0; r < totalRows; r += 1) {
    const ry = top + letterBand + r * rowH;
    if (ry + rowH > safeH - 4) break;
    parts.push(
      `<rect x="8" y="${ry}" width="${gutterW}" height="${rowH}" fill="${gutterBg}" stroke="${gridStroke}" stroke-width="0.7"/>`,
      `<text x="${8 + gutterW / 2}" y="${ry + rowH / 2 + 4}" text-anchor="middle" font-family="Inter, sans-serif" font-size="10.5" fill="${textMuted}">${r + 1}</text>`
    );

    const rowValues = r === 0 ? spec.columns : spec.rows[r - 1] || [];
    for (let c = 0; c < cols; c += 1) {
      const cx = colStarts[c];
      const cw = colStarts[c + 1] - cx;
      const fmt = spec.cellFormats?.[`${r}:${c}`];
      const cellFill = fmt?.bgColor || (r === 0 ? headerBg : bg);
      const textColorOnBg = fmt?.textColor || (fmt?.bgColor ? (isLightBackground(fmt.bgColor) ? '#0f172a' : '#f4f4f5') : textMain);
      const weight = fmt?.bold || r === 0 ? '700' : '400';
      const italic = fmt?.italic ? ' font-style="italic"' : '';
      const rawVal = rowValues[c] ?? '';
      const displayVal = evaluateSheetCellDisplay(spec, r, c) || rawVal;
      const isRight = fmt?.align === 'right' || (r > 0 && displayVal !== '' && !Number.isNaN(Number(displayVal.replace(/[$,%\s,]/g, ''))));
      const anchor = fmt?.align === 'center' ? 'middle' : isRight ? 'end' : 'start';
      const tx = fmt?.align === 'center' ? cx + cw / 2 : isRight ? cx + cw - 8 : cx + 8;

      parts.push(
        `<rect x="${cx}" y="${ry}" width="${cw}" height="${rowH}" fill="${xmlEsc(cellFill)}" stroke="${gridStroke}" stroke-width="0.7"/>`
      );

      if (fmt?.badgeColor && displayVal !== '') {
        const pillH = Math.min(18, Math.max(12, rowH - 10));
        const estW = Math.max(28, Math.min(cw - 10, displayVal.length * 6.1 + 16));
        const pillX =
          fmt.align === 'center'
            ? cx + (cw - estW) / 2
            : isRight
              ? cx + cw - estW - 6
              : cx + 6;
        const pillY = ry + (rowH - pillH) / 2;
        const pillInk = fmt.textColor || (isLightBackground(fmt.badgeColor) ? '#0f172a' : '#ffffff');
        parts.push(
          `<rect x="${pillX}" y="${pillY}" width="${estW}" height="${pillH}" rx="${pillH / 2}" fill="${xmlEsc(fmt.badgeColor)}"/>`,
          `<text x="${pillX + estW / 2}" y="${pillY + pillH / 2 + 3.6}" text-anchor="middle" font-family="Inter, sans-serif" font-size="10.5" font-weight="700"${italic} fill="${xmlEsc(pillInk)}">${xmlEsc(displayVal)}</text>`
        );
      } else {
        parts.push(
          `<text x="${tx}" y="${ry + rowH / 2 + 4}" text-anchor="${anchor}" font-family="Inter, sans-serif" font-size="11.5" font-weight="${weight}"${italic} fill="${xmlEsc(textColorOnBg)}">${xmlEsc(displayVal)}</text>`
        );
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${safeW}" height="${safeH}" viewBox="0 0 ${safeW} ${safeH}">${parts.join('')}</svg>`;
}
