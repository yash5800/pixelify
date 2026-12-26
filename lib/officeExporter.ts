import { mapLegacyLocalAssetToHfPath, resolveAssetCdnUrl, resolveMigratedAssetUrl } from './studioAssetsCdn';
import {
  classifyPptxLayer,
  decodeDataUrlImage,
  exportStudioPagesToNativePptxBlob,
  type PptxBuildStats,
  type PptxMediaAsset,
  type PptxRasterFallback,
} from './pptxExporter';
import { renderStudioPageToCanvas } from './studioRenderer';
import {
  cellKey,
  getSlotImageSrc,
  type StudioLayer,
  type StudioPage,
  type StudioTableData,
} from './studioTypes';
import type { SheetSpec } from '@/components/bgremove/elementSpecs';

function extractRowsFromTable(table: StudioTableData): string[][] {
  const rows: string[][] = [];
  for (let r = 0; r < table.rows; r += 1) {
    const row: string[] = [];
    for (let c = 0; c < table.cols; c += 1) {
      const cell = table.cells[cellKey(r, c)];
      row.push(cell?.mergedInto ? '' : String(cell?.text ?? ''));
    }
    rows.push(row);
  }
  return rows;
}

function extractRowsFromSheet(sheet: SheetSpec): string[][] {
  const header = sheet.columns.map((col, idx) => String(col ?? `Col ${idx + 1}`));
  const body = sheet.rows.map((r) => header.map((_, cIdx) => String(r[cIdx] ?? '')));
  return [header, ...body];
}

function sanitizeSheetTabName(name: string, fallback: string, used: Set<string>): string {
  const base = (name || fallback).replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 28) || fallback;
  let candidate = base;
  let n = 2;
  while (used.has(candidate.toLowerCase())) {
    const suffix = ` ${n}`;
    candidate = `${base.slice(0, Math.max(1, 31 - suffix.length))}${suffix}`;
    n += 1;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

export async function exportStudioSheetsToXlsxBlob(params: {
  pages: readonly StudioPage[];
  selectedLayer?: StudioLayer | null;
}): Promise<{ blob: Blob; sheetCount: number }> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const usedNames = new Set<string>();
  let sheetCount = 0;

  const appendLayer = (layer: StudioLayer, idx: number) => {
    if (layer.elementKind === 'sheet' && layer.sheet) {
      const rows = extractRowsFromSheet(layer.sheet);
      const ws = XLSX.utils.aoa_to_sheet(rows);
      const title = sanitizeSheetTabName(layer.sheet.title || layer.name, `Sheet ${idx + 1}`, usedNames);
      XLSX.utils.book_append_sheet(wb, ws, title);
      sheetCount += 1;
    } else if (layer.kind === 'table' && layer.table) {
      const rows = extractRowsFromTable(layer.table);
      const ws = XLSX.utils.aoa_to_sheet(rows);
      const title = sanitizeSheetTabName(layer.name, `Table ${idx + 1}`, usedNames);
      XLSX.utils.book_append_sheet(wb, ws, title);
      sheetCount += 1;
    }
  };

  if (
    params.selectedLayer &&
    (params.selectedLayer.elementKind === 'sheet' || params.selectedLayer.kind === 'table')
  ) {
    appendLayer(params.selectedLayer, 0);
  } else {
    params.pages.forEach((page) => {
      if (page.hidden) return;
      page.layers.forEach((layer) => {
        if (layer.visible === false) return;
        appendLayer(layer, sheetCount);
      });
    });
  }

  if (sheetCount === 0) {
    const ws = XLSX.utils.aoa_to_sheet([['Empty sheet']]);
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet 1');
    sheetCount = 1;
  }

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  return {
    blob: new Blob([out], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    sheetCount,
  };
}

const MAX_RASTER_DIM = 2400;
const MAX_MEDIA_DIM = 2400;

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  const hfPath = mapLegacyLocalAssetToHfPath(src);
  const primary = resolveMigratedAssetUrl(src);
  const fallback = hfPath ? resolveAssetCdnUrl(hfPath) : null;
  return new Promise((resolve) => {
    const tryLoad = (url: string, allowFallback: boolean) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => {
        if (allowFallback && fallback && fallback !== url) {
          tryLoad(fallback, false);
          return;
        }
        resolve(null);
      };
      img.src = url;
    };
    tryLoad(primary, true);
  });
}

function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array | null> {
  return new Promise((resolve) => {
    canvas.toBlob(async (blob) => {
      if (!blob) {
        resolve(null);
        return;
      }
      try {
        resolve(new Uint8Array(await blob.arrayBuffer()));
      } catch {
        resolve(null);
      }
    }, 'image/png');
  });
}

async function resolveNativeMediaAsset(
  src: string,
  knownWidth?: number,
  knownHeight?: number
): Promise<PptxMediaAsset | null> {
  const inline = decodeDataUrlImage(src);
  if (inline) {
    if (knownWidth && knownHeight) {
      return { ...inline, naturalWidth: knownWidth, naturalHeight: knownHeight };
    }
    const img = await loadHtmlImage(src);
    return {
      ...inline,
      naturalWidth: img?.naturalWidth || knownWidth,
      naturalHeight: img?.naturalHeight || knownHeight,
    };
  }

  const resolvedSrc = resolveMigratedAssetUrl(src);
  const hfPath = mapLegacyLocalAssetToHfPath(src);
  // Prefer raw bytes for PNG/JPEG/GIF (keeps JPEG compression and transparency intact).
  if (!/^data:image\/(webp|avif|svg\+xml)/i.test(resolvedSrc)) {
    const candidates = hfPath && resolveAssetCdnUrl(hfPath) !== resolvedSrc
      ? [resolvedSrc, resolveAssetCdnUrl(hfPath)]
      : [resolvedSrc];
    for (const candidate of candidates) {
      try {
        const resp = await fetch(candidate);
        if (resp.ok) {
          const mime = (resp.headers.get('content-type') || '').toLowerCase();
          const ext: 'png' | 'jpg' | 'gif' | null = mime.includes('image/png')
            ? 'png'
            : mime.includes('image/jpeg') || mime.includes('image/jpg')
              ? 'jpg'
              : mime.includes('image/gif')
                ? 'gif'
                : null;
          if (ext) {
            const bytes = new Uint8Array(await resp.arrayBuffer());
            let nw = knownWidth;
            let nh = knownHeight;
            if (!nw || !nh) {
              const img = await loadHtmlImage(candidate);
              nw = img?.naturalWidth || nw;
              nh = img?.naturalHeight || nh;
            }
            return { bytes, ext, naturalWidth: nw, naturalHeight: nh };
          }
        }
      } catch {
        // Fall through to next candidate or canvas conversion.
      }
    }
  }

  const img = await loadHtmlImage(src);
  if (!img) return null;
  const srcW = Math.max(1, img.naturalWidth || knownWidth || 1);
  const srcH = Math.max(1, img.naturalHeight || knownHeight || 1);
  const scale = Math.min(1, MAX_MEDIA_DIM / Math.max(srcW, srcH));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(srcW * scale));
  canvas.height = Math.max(1, Math.round(srcH * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  try {
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const bytes = await canvasToPngBytes(canvas);
    if (!bytes) return null;
    return { bytes, ext: 'png', naturalWidth: srcW, naturalHeight: srcH };
  } catch {
    // Tainted canvas (CORS blocked)
    return null;
  }
}

function trimTransparentCanvas(
  source: HTMLCanvasElement,
  padPx = 4
): { canvas: HTMLCanvasElement; xPx: number; yPx: number; wPx: number; hPx: number } | null {
  const ctx = source.getContext('2d');
  if (!ctx) return null;
  const { width, height } = source;
  const data = ctx.getImageData(0, 0, width, height).data;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    const row = y * width * 4;
    for (let x = 0; x < width; x += 1) {
      if (data[row + x * 4 + 3] > 2) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  const x0 = Math.max(0, minX - padPx);
  const y0 = Math.max(0, minY - padPx);
  const x1 = Math.min(width, maxX + 1 + padPx);
  const y1 = Math.min(height, maxY + 1 + padPx);
  const cw = Math.max(1, x1 - x0);
  const ch = Math.max(1, y1 - y0);
  const trimmed = document.createElement('canvas');
  trimmed.width = cw;
  trimmed.height = ch;
  const tctx = trimmed.getContext('2d');
  if (!tctx) return null;
  tctx.drawImage(source, x0, y0, cw, ch, 0, 0, cw, ch);
  return { canvas: trimmed, xPx: x0, yPx: y0, wPx: cw, hPx: ch };
}

async function rasterizeLayerFallback(
  page: StudioPage,
  layer: StudioLayer,
  pageIndex: number,
  totalPages: number,
  pageW: number,
  pageH: number
): Promise<PptxRasterFallback | null> {
  try {
    // Freehand strokes store coordinates in 0..100 full-page space.
    if (layer.kind === 'element' && layer.elementKind === 'stroke') {
      const scale = Math.min(1.5, MAX_RASTER_DIM / Math.max(pageW, pageH));
      const renderW = Math.max(1, Math.round(pageW * scale));
      const renderH = Math.max(1, Math.round(pageH * scale));
      const fullCanvas = await renderStudioPageToCanvas(
        { ...page, background: 'transparent', layers: [layer] },
        pageIndex,
        totalPages,
        renderW,
        renderH,
        pageW
      );
      const trimmed = trimTransparentCanvas(fullCanvas, 6);
      if (!trimmed) return null;
      const bytes = await canvasToPngBytes(trimmed.canvas);
      if (!bytes) return null;
      return {
        bytes,
        ext: 'png',
        x: trimmed.xPx / renderW,
        y: trimmed.yPx / renderH,
        w: trimmed.wPx / renderW,
        h: trimmed.hPx / renderH,
      };
    }

    const layerWPx = Math.max(1, layer.w * pageW);
    const layerHPx = Math.max(1, layer.h * pageH);
    const needsBigPad = Boolean(
      layer.glow ||
        layer.shadow ||
        layer.textShadow ||
        layer.depth ||
        layer.kind === 'model3d' ||
        layer.tiltX ||
        layer.tiltY ||
        layer.elementKind === 'mockup' ||
        layer.elementKind === 'badge' ||
        layer.textCurve
    );
    const padPx = needsBigPad
      ? Math.max(24, Math.round(Math.max(layerWPx, layerHPx) * 0.14))
      : Math.max(8, Math.round((layer.strokeWidth || 0) * 2 + 6));
    const tmpW = layerWPx + padPx * 2;
    const tmpH = layerHPx + padPx * 2;
    const scale = Math.min(2, MAX_RASTER_DIM / Math.max(tmpW, tmpH));
    const renderW = Math.max(1, Math.round(tmpW * scale));
    const renderH = Math.max(1, Math.round(tmpH * scale));

    const isolatedLayer: StudioLayer = {
      ...layer,
      x: padPx / tmpW,
      y: padPx / tmpH,
      w: layerWPx / tmpW,
      h: layerHPx / tmpH,
      rotation: 0,
      flipX: false,
      flipY: false,
    };

    const canvas = await renderStudioPageToCanvas(
      { ...page, background: 'transparent', layers: [isolatedLayer] },
      pageIndex,
      totalPages,
      renderW,
      renderH,
      tmpW
    );
    const bytes = await canvasToPngBytes(canvas);
    if (!bytes) return null;
    return {
      bytes,
      ext: 'png',
      x: (layer.x * pageW - padPx) / pageW,
      y: (layer.y * pageH - padPx) / pageH,
      w: tmpW / pageW,
      h: tmpH / pageH,
      rotation: layer.rotation,
      flipX: layer.flipX,
      flipY: layer.flipY,
    };
  } catch {
    return null;
  }
}

export async function exportStudioPagesToPptxBlob(params: {
  pages: readonly StudioPage[];
  width: number;
  height: number;
  title?: string;
  onProgress?: (complete: number, total: number) => void;
}): Promise<{ blob: Blob; slideCount: number; stats: PptxBuildStats }> {
  const { pages, width, height, title = 'Pixelify Presentation', onProgress } = params;
  const visiblePages = pages.filter((p) => !p.hidden);
  const mediaByKey = new Map<string, PptxMediaAsset>();
  const rasterByLayerId = new Map<string, PptxRasterFallback>();

  for (let i = 0; i < visiblePages.length; i += 1) {
    const page = visiblePages[i];
    onProgress?.(i + 1, visiblePages.length);
    const pageW = Math.max(1, page.width || width);
    const pageH = Math.max(1, page.height || height);

    for (const layer of page.layers || []) {
      const cls = classifyPptxLayer(layer);
      if (cls.status === 'hidden') continue;

      if (cls.status === 'raster') {
        const fb = await rasterizeLayerFallback(page, layer, i, visiblePages.length, pageW, pageH);
        if (fb) rasterByLayerId.set(layer.id, fb);
        continue;
      }

      if (layer.kind === 'image') {
        const src = getSlotImageSrc(layer) || layer.imageDataUrl || '';
        if (!src) continue;
        const asset = await resolveNativeMediaAsset(src, layer.naturalWidth, layer.naturalHeight);
        if (asset) {
          mediaByKey.set(`layer:${layer.id}`, asset);
          mediaByKey.set(src, asset);
        } else {
          // If raw native preload failed, fall back to transparent per-layer PNG capture.
          const fb = await rasterizeLayerFallback(page, layer, i, visiblePages.length, pageW, pageH);
          if (fb) rasterByLayerId.set(layer.id, fb);
        }
        continue;
      }

      if (layer.kind === 'collage' && layer.collage) {
        let allLoaded = true;
        for (const cell of layer.collage.cells) {
          if (!cell.src) continue;
          const cached = mediaByKey.get(cell.src);
          const asset = cached || (await resolveNativeMediaAsset(cell.src));
          if (asset) {
            mediaByKey.set(`cell:${layer.id}:${cell.id}`, asset);
            mediaByKey.set(cell.src, asset);
          } else {
            allLoaded = false;
          }
        }
        if (!allLoaded) {
          const fb = await rasterizeLayerFallback(page, layer, i, visiblePages.length, pageW, pageH);
          if (fb) rasterByLayerId.set(layer.id, fb);
        }
      }
    }
  }

  return exportStudioPagesToNativePptxBlob({
    pages: visiblePages,
    width,
    height,
    title,
    mediaByKey,
    rasterByLayerId,
  });
}
