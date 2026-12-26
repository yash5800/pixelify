import {
  drawRoundRect,
  ELEMENT_PRESETS,
  FONT_FAMILIES,
  resolveTextBgPillColor,
  shadeColor,
} from '@/components/bgremove/DesignAssets';
import { elementArtwork } from '@/components/bgremove/elementArtwork';
import { resolveAnimatedIconSvgMarkup } from './animatedIcons';
import { buildStudioIconDataUri, buildStudioIconMarkup, placeStudioIconMarkup } from './studioIcons';
import { buildStudioShapeDataUri, buildStudioShapeMarkup, placeStudioShapeMarkup } from './studioShapes';
import {
  buildBadgeSvgStringWithEmbeddedFonts,
  getBadgeAspect,
} from './studioBadges';
import { computeDepthSteps } from './depthText';
import { BRUSHES, strokePath } from '@/components/bgremove/elementSpecs';
import { computeLayerMotionTransform } from './studioAnimationMath';
import { resolvePageSize } from './studioPageSize';
import { PRINT_DPI, bleedExtensionBands, printBleedPx, printLayoutInPoints } from './printMarks';
import { buildSvgLinearGradient, getSvgImageClipShape } from './studioSvgExport';
import { getImageMaskPolygonPoints } from './studioMasks';
import { renderChartToSvgString } from './studioCharts';
import { renderSheetToSvgString } from './studioSheets';
import { renderFormToSvg } from './studioFormRenderer';
import { renderMockupToSvg } from './studioMockups';
import { renderPerspectiveWarpedCanvas, renderQuadWarpedCanvas } from './studioPerspective';
import { computeCollageCellPxRects } from './studioCollageGrids';
import { resolveAssetCdnUrl, mapLegacyLocalAssetToHfPath, resolveMigratedAssetUrl } from './studioAssetsCdn';
import {
  buildImageFilterCss,
  cellKey,
  getSlotFrameShape,
  getTextCurveRadius,
  getVignetteIntensity,
  getSlotImageSrc,
  isSlotLayer,
  resolveDynamicText,
  type StudioLayer,
  type StudioPage,
} from './studioTypes';

function loadImage(src: string): Promise<HTMLImageElement | null> {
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

function paintPageBackground(
  ctx: CanvasRenderingContext2D,
  background: string,
  width: number,
  height: number
) {
  const bg = (background || '#ffffff').trim();
  if (bg === 'transparent') {
    ctx.clearRect(0, 0, width, height);
    return;
  }
  const linearMatch = /^linear-gradient\(\s*([-\d.]+)deg\s*,\s*(.+)\)$/i.exec(bg);
  if (linearMatch) {
    const angleDeg = parseFloat(linearMatch[1]) || 135;
    const stopsRaw = linearMatch[2].split(/,(?![^(]*\))/).map((s) => s.trim());
    const angleRad = ((angleDeg - 90) * Math.PI) / 180;
    const cx = width / 2;
    const cy = height / 2;
    const diag = Math.sqrt(width * width + height * height) / 2;
    const grad = ctx.createLinearGradient(
      cx - Math.cos(angleRad) * diag,
      cy - Math.sin(angleRad) * diag,
      cx + Math.cos(angleRad) * diag,
      cy + Math.sin(angleRad) * diag
    );
    stopsRaw.forEach((stop, index) => {
      const parts = stop.split(/\s+(?=[\d.]+%$)/);
      const color = parts[0];
      const offset = parts[1]
        ? Math.max(0, Math.min(1, parseFloat(parts[1]) / 100))
        : stopsRaw.length === 1
          ? 0
          : index / (stopsRaw.length - 1);
      try {
        grad.addColorStop(offset, color);
      } catch {
        // Ignore invalid stop
      }
    });
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return;
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
}

function gradientForRect(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, w: number, h: number): CanvasGradient | null {
  const match = /^linear-gradient\(\s*([-\d.]+)deg\s*,\s*(.+)\)$/i.exec(value.trim());
  if (!match) return null;
  const angle = ((parseFloat(match[1]) - 90) * Math.PI) / 180;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const reach = Math.sqrt(w * w + h * h) / 2;
  const gradient = ctx.createLinearGradient(cx - Math.cos(angle) * reach, cy - Math.sin(angle) * reach, cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach);
  const stops = match[2].split(/,(?![^()]*\))/).map((item) => item.trim());
  stops.forEach((stop, index) => {
    const parts = stop.match(/^(.*?)(?:\s+([\d.]+)%)?$/);
    if (!parts?.[1]) return;
    const offset = parts[2] ? Math.max(0, Math.min(1, Number(parts[2]) / 100)) : index / Math.max(1, stops.length - 1);
    try { gradient.addColorStop(offset, parts[1].trim()); } catch { /* ignore invalid authored stops */ }
  });
  return gradient;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const rawParagraphs = text.split('\n');
  if (maxWidth <= 0) return rawParagraphs;
  const wrapped: string[] = [];

  for (const paragraph of rawParagraphs) {
    if (!paragraph) {
      wrapped.push('');
      continue;
    }
    const words = paragraph.split(/(\s+)/);
    let currentLine = '';
    for (const token of words) {
      const candidate = currentLine + token;
      if (currentLine && ctx.measureText(candidate.trimEnd()).width > maxWidth) {
        wrapped.push(currentLine.trimEnd());
        currentLine = token.trimStart();
      } else {
        currentLine = candidate;
      }
    }
    wrapped.push(currentLine.trimEnd());
  }
  return wrapped;
}

export type StudioImageSource = HTMLImageElement | ImageBitmap | HTMLCanvasElement;

/** Tracks the flat box size a tilted mockup canvas was rasterised from. */
const tiltedMockupMeta = new WeakMap<
  HTMLCanvasElement,
  { boxW: number; boxH: number }
>();

async function toInlinePngDataUri(src: string): Promise<string | undefined> {
  if (!src) return undefined;
  if (src.startsWith('data:image/')) return src;
  const loaded = await loadImage(src);
  if (!loaded) return undefined;
  const c = document.createElement('canvas');
  c.width = Math.max(1, loaded.naturalWidth || loaded.width);
  c.height = Math.max(1, loaded.naturalHeight || loaded.height);
  c.getContext('2d')?.drawImage(loaded, 0, 0);
  return c.toDataURL('image/png');
}

export async function preloadStudioPageAssets(
  page: StudioPage,
  targetWidth: number,
  targetHeight: number
): Promise<Map<string, StudioImageSource>> {
  const visibleLayers = page.layers.filter((layer) => layer.visible !== false);
  const preloadedImages = new Map<string, StudioImageSource>();

  await Promise.all(
    visibleLayers.map(async (layer) => {
      if (layer.kind === 'collage' && layer.collage) {
        await Promise.all(
          layer.collage.cells.map(async (cell) => {
            if (!cell.src) return;
            const img = await loadImage(cell.src);
            if (img) preloadedImages.set(`${layer.id}:cell:${cell.id}`, img);
          })
        );
        return;
      }
      if (layer.kind === 'image') {
        // Slot layers render their occupant src, else the placeholder (if
        // any); a slot with neither falls back to the drawn frame below —
        // never a missing-image failure.
        const effectiveSrc = getSlotImageSrc(layer);
        if (effectiveSrc) {
          const img = await loadImage(effectiveSrc);
          if (img) {
            const tiltX = layer.tiltX || 0;
            const tiltY = layer.tiltY || 0;
            if (tiltX !== 0 || tiltY !== 0) {
              const mw = Math.max(120, Math.round(layer.w * targetWidth));
              const mh = Math.max(120, Math.round(layer.h * targetHeight));
              const flatCanvas = document.createElement('canvas');
              flatCanvas.width = mw;
              flatCanvas.height = mh;
              const fctx = flatCanvas.getContext('2d');
              if (fctx) {
                const natW = img.naturalWidth || mw;
                const natH = img.naturalHeight || mh;
                const imgAspect = natW / Math.max(1, natH);
                const boxAspect = mw / mh;
                let dw = mw;
                let dh = mh;
                if ((isSlotLayer(layer) ? layer.slot?.fit : layer.objectFit) === 'cover') {
                  if (imgAspect > boxAspect) dw = mh * imgAspect;
                  else dh = mw / imgAspect;
                } else {
                  if (imgAspect > boxAspect) dh = mw / imgAspect;
                  else dw = mh * imgAspect;
                }
                fctx.drawImage(img, (mw - dw) / 2, (mh - dh) / 2, dw, dh);
                const warped = renderPerspectiveWarpedCanvas(flatCanvas, tiltX, tiltY);
                tiltedMockupMeta.set(warped.canvas, {
                  boxW: flatCanvas.width,
                  boxH: flatCanvas.height,
                });
                preloadedImages.set(layer.id, warped.canvas);
                return;
              }
            }
            preloadedImages.set(layer.id, img);
          }
        }
        return;
      }
      if (layer.kind === 'model3d' && layer.model3d) {
        const m = layer.model3d;
        const isFbx = m.renderMode === 'fbx';
        const variantKey = `${m.style || 'color'}:${m.angle || 'front'}`;
        const activePng =
          m.availableVariants?.[variantKey] ||
          m.availableVariants?.[`color:${m.angle || 'front'}`] ||
          m.previewUrl;
        const src = isFbx ? m.cachedSnapshot || activePng : activePng;
        if (src) {
          const img = await loadImage(src);
          if (img) {
            const tiltX = !isFbx ? layer.tiltX || 0 : 0;
            const tiltY = !isFbx ? layer.tiltY || 0 : 0;
            if (tiltX !== 0 || tiltY !== 0) {
              const mw = Math.max(120, Math.round(layer.w * targetWidth));
              const mh = Math.max(120, Math.round(layer.h * targetHeight));
              const flatCanvas = document.createElement('canvas');
              flatCanvas.width = mw;
              flatCanvas.height = mh;
              flatCanvas.getContext('2d')?.drawImage(img, 0, 0, mw, mh);
              const warped = renderPerspectiveWarpedCanvas(flatCanvas, tiltX, tiltY);
              tiltedMockupMeta.set(warped.canvas, {
                boxW: flatCanvas.width,
                boxH: flatCanvas.height,
              });
              preloadedImages.set(layer.id, warped.canvas);
              return;
            }
            preloadedImages.set(layer.id, img);
          }
        }
        return;
      }
      if (layer.kind === 'element') {
        if (layer.elementType === 'badge') {
          const aspect = getBadgeAspect(layer.badgeStyleId);
          const bw = Math.max(160, Math.round(layer.w * targetWidth));
          const bh = Math.max(80, Math.round(bw / aspect));
          const badgeSvg = (
            await buildBadgeSvgStringWithEmbeddedFonts({
              text: layer.badgeText || layer.name,
              subtext: layer.badgeSubtext,
              color: layer.color,
              styleId: layer.badgeStyleId,
              fontId: layer.badgeFontId,
            })
          ).replace('<svg ', `<svg width="${bw}" height="${bh}" `);
          const img = await loadImage(
            `data:image/svg+xml;charset=utf-8,${encodeURIComponent(badgeSvg)}`
          );
          if (img) preloadedImages.set(layer.id, img);
          return;
        }
        if (layer.elementKind === 'chart' && layer.chart) {
          const cw = Math.max(260, Math.round(layer.w * targetWidth));
          const ch = Math.max(180, Math.round(layer.h * targetHeight));
          const svg = renderChartToSvgString(layer.chart, cw, ch, page.background);
          const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
          if (img) preloadedImages.set(layer.id, img);
          return;
        }
        if (layer.elementKind === 'sheet' && layer.sheet) {
          const sw = Math.max(280, Math.round(layer.w * targetWidth));
          const sh = Math.max(180, Math.round(layer.h * targetHeight));
          const svg = renderSheetToSvgString(layer.sheet, sw, sh, page.background);
          const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
          if (img) preloadedImages.set(layer.id, img);
          return;
        }
        if (layer.elementKind === 'form' && layer.form) {
          const fw = Math.max(300, Math.round(layer.w * targetWidth));
          const formSvg = renderFormToSvg(layer.form, fw, page.background);
          const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(formSvg.svg)}`);
          if (img) preloadedImages.set(layer.id, img);
          return;
        }
        if (layer.elementKind === 'mockup' && layer.mockup) {
          if (layer.mockup.mode === 'photo' && layer.mockup.basePhotoSrc) {
            const mw = Math.max(240, Math.round(layer.w * targetWidth));
            const mh = Math.max(240, Math.round(layer.h * targetHeight));
            const comp = document.createElement('canvas');
            comp.width = mw;
            comp.height = mh;
            const cctx = comp.getContext('2d');
            const baseImg = await loadImage(layer.mockup.basePhotoSrc);
            if (cctx && baseImg) {
              cctx.drawImage(baseImg, 0, 0, mw, mh);
              if (layer.mockup.screenSrc && layer.mockup.photoQuad?.length === 4) {
                const screenImg = await loadImage(layer.mockup.screenSrc);
                if (screenImg) {
                  const srcCanvas = document.createElement('canvas');
                  srcCanvas.width = Math.max(200, screenImg.naturalWidth || 600);
                  srcCanvas.height = Math.max(200, screenImg.naturalHeight || 600);
                  srcCanvas.getContext('2d')?.drawImage(screenImg, 0, 0, srcCanvas.width, srcCanvas.height);
                  const warped = renderQuadWarpedCanvas(srcCanvas, layer.mockup.photoQuad, mw, mh, 16);
                  cctx.save();
                  const blend = layer.mockup.screenBlendMode;
                  cctx.globalCompositeOperation = !blend || blend === 'normal' ? 'source-over' : blend;
                  cctx.drawImage(warped, 0, 0);
                  cctx.restore();
                }
              }
              if (layer.mockup.overlayMaskSrc) {
                const maskImg = await loadImage(layer.mockup.overlayMaskSrc);
                if (maskImg) cctx.drawImage(maskImg, 0, 0, mw, mh);
              }
              preloadedImages.set(layer.id, comp);
            }
            return;
          }
          const screenUri = layer.mockup.screenSrc
            ? await toInlinePngDataUri(layer.mockup.screenSrc)
            : undefined;
          const mockupSvg = renderMockupToSvg(layer.mockup, {
            idSuffix: layer.id,
            resolvedScreenDataUri: screenUri,
          });
          const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(mockupSvg.svg)}`);
          if (img) {
            const tiltX = layer.mockup.tiltX || 0;
            const tiltY = layer.mockup.tiltY || 0;
            if (tiltX !== 0 || tiltY !== 0) {
              const mw = Math.max(120, Math.round(layer.w * targetWidth));
              const mh = Math.max(120, Math.round(layer.h * targetHeight));
              const flatCanvas = document.createElement('canvas');
              flatCanvas.width = mw;
              flatCanvas.height = mh;
              flatCanvas.getContext('2d')?.drawImage(img, 0, 0, mw, mh);
              const warped = renderPerspectiveWarpedCanvas(flatCanvas, tiltX, tiltY);
              tiltedMockupMeta.set(warped.canvas, {
                boxW: flatCanvas.width,
                boxH: flatCanvas.height,
              });
              preloadedImages.set(layer.id, warped.canvas);
            } else {
              preloadedImages.set(layer.id, img);
            }
          }
          return;
        }
        if (layer.elementKind === 'studio-icon' && layer.studioIcon) {
          const size = Math.max(128, Math.round(Math.max(layer.w * targetWidth, layer.h * targetHeight) * 2));
          const img = await loadImage(
            buildStudioIconDataUri(layer.studioIcon, layer.color, size, `pf-icon-${layer.id}`)
          );
          if (img) preloadedImages.set(layer.id, img);
          return;
        }
        if (layer.elementKind === 'vector-shape' && layer.shapeSpec) {
          const uri = buildStudioShapeDataUri(
            layer.shapeSpec,
            {
              color: layer.color,
              gradientFill: layer.gradientFill,
              strokeColor: layer.strokeColor,
              strokeWidth: layer.strokeWidth,
              widthPx: layer.w * targetWidth,
            },
            `pf-shape-${layer.id}`
          );
          const img = await loadImage(uri);
          if (img) {
            const tiltX = layer.tiltX || 0;
            const tiltY = layer.tiltY || 0;
            if (tiltX !== 0 || tiltY !== 0) {
              const mw = Math.max(120, Math.round(layer.w * targetWidth));
              const mh = Math.max(120, Math.round(layer.h * targetHeight));
              const flatCanvas = document.createElement('canvas');
              flatCanvas.width = mw;
              flatCanvas.height = mh;
              flatCanvas.getContext('2d')?.drawImage(img, 0, 0, mw, mh);
              const warped = renderPerspectiveWarpedCanvas(flatCanvas, tiltX, tiltY);
              tiltedMockupMeta.set(warped.canvas, {
                boxW: flatCanvas.width,
                boxH: flatCanvas.height,
              });
              preloadedImages.set(layer.id, warped.canvas);
              return;
            }
            preloadedImages.set(layer.id, img);
          }
          return;
        }
        if (layer.elementKind === 'animated-icon' && layer.animatedIcon) {
          const markup = await resolveAnimatedIconSvgMarkup(
            layer.animatedIcon,
            layer.color || '#0099ff',
            Math.max(128, Math.round(Math.max(layer.w * targetWidth, layer.h * targetHeight))),
            false,
            layer.id
          );
          if (markup) {
            const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`);
            if (img) preloadedImages.set(layer.id, img);
          }
          return;
        }
        if (layer.imageDataUrl) {
          const img = await loadImage(layer.imageDataUrl);
          if (img) preloadedImages.set(layer.id, img);
          return;
        }
        if (
          layer.elementKind &&
          layer.elementKind !== 'path' &&
          layer.elementKind !== 'badge' &&
          layer.elementKind !== 'stroke'
        ) {
          const art = elementArtwork({
            kind: layer.elementKind,
            chart: layer.chart,
            grid: layer.grid,
            form: layer.form,
            sheet: layer.sheet,
            mockup: layer.mockup,
            audio: layer.audio,
          });
          if (art) {
            const markup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${art.width} ${art.height}" preserveAspectRatio="xMidYMid meet">${art.svg}</svg>`;
            const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`);
            if (img) preloadedImages.set(layer.id, img);
          }
        }
      }
    })
  );

  const missingImage = visibleLayers.find(
    (layer) => layer.kind === 'image' && layer.src && !preloadedImages.has(layer.id)
  );
  if (missingImage) {
    throw new Error(
      `Could not load image layer “${missingImage.name}”. Replace it or check its source before exporting.`
    );
  }
  return preloadedImages;
}

export async function renderStudioPageFrameToCanvas(
  canvas: HTMLCanvasElement,
  page: StudioPage,
  pageIndex: number,
  totalPages: number,
  canvasWidthBase: number,
  preloadedImages: Map<string, StudioImageSource>,
  options?: { elapsedMs?: number; overrideImages?: Map<string, StudioImageSource> }
): Promise<HTMLCanvasElement> {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D export is unavailable.');

  paintPageBackground(ctx, page.background, canvas.width, canvas.height);

  const scale = canvas.width / Math.max(1, canvasWidthBase);
  const visibleLayers = page.layers.filter((layer) => layer.visible !== false);
  const elapsedMs = options?.elapsedMs;
  const activeMap =
    options?.overrideImages && options.overrideImages.size > 0
      ? new Map([...preloadedImages, ...options.overrideImages])
      : preloadedImages;

  for (const layer of visibleLayers) {
    await drawStudioLayer(
      ctx,
      layer,
      pageIndex,
      totalPages,
      canvas.width,
      canvas.height,
      scale,
      activeMap,
      elapsedMs
    );
  }
  return canvas;
}

export async function renderStudioPageToCanvas(
  page: StudioPage,
  pageIndex: number,
  totalPages: number,
  targetWidth: number,
  targetHeight: number,
  canvasWidthBase: number
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Continue with available fonts
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(targetWidth));
  canvas.height = Math.max(1, Math.round(targetHeight));
  const preloadedImages = await preloadStudioPageAssets(page, canvas.width, canvas.height);
  return renderStudioPageFrameToCanvas(
    canvas,
    page,
    pageIndex,
    totalPages,
    canvasWidthBase,
    preloadedImages
  );
}

async function drawStudioLayer(
  ctx: CanvasRenderingContext2D,
  layer: StudioLayer,
  pageIndex: number,
  totalPages: number,
  canvasWidth: number,
  canvasHeight: number,
  scale: number,
  preloadedImages: Map<string, StudioImageSource>,
  elapsedMs?: number
) {
  // Freehand strokes
  if (layer.kind === 'element' && layer.elementKind === 'stroke' && layer.stroke) {
    const brush = BRUSHES.find((entry) => entry.id === layer.stroke?.brush) || BRUSHES[0];
    const path = strokePath(layer.stroke.points);
    if (!path) return;
    ctx.save();
    ctx.globalAlpha = (layer.opacity ?? 1) * brush.opacity;
    if (brush.blend === 'multiply') ctx.globalCompositeOperation = 'multiply';
    ctx.strokeStyle = layer.color;
    ctx.lineWidth = Math.max(1, (layer.strokeWidth || 10) * scale * brush.widthScale);
    ctx.lineCap = brush.cap;
    ctx.lineJoin = 'round';
    if (brush.dashed) ctx.setLineDash([4 * scale, 6 * scale]);
    const exact = new Path2D();
    const tokens = path.match(/[MLQ][^MLQ]*/g) || [];
    tokens.forEach((token) => {
      const letter = token[0];
      const values = token.slice(1).trim().split(/[\s,]+/).filter(Boolean).map(Number);
      const mapX = (v: number) => (v / 100) * canvasWidth;
      const mapY = (v: number) => (v / 100) * canvasHeight;
      if (letter === 'M') exact.moveTo(mapX(values[0]), mapY(values[1]));
      else if (letter === 'L') exact.lineTo(mapX(values[0]), mapY(values[1]));
      else if (letter === 'Q') exact.quadraticCurveTo(mapX(values[0]), mapY(values[1]), mapX(values[2]), mapY(values[3]));
    });
    if (brush.glow) {
      ctx.shadowColor = layer.color;
      ctx.shadowBlur = 18 * scale;
    }
    ctx.stroke(exact);
    ctx.restore();
    return;
  }

  const x = layer.x * canvasWidth;
  const y = layer.y * canvasHeight;
  const w = Math.max(1, layer.w * canvasWidth);
  const h = Math.max(1, layer.h * canvasHeight);
  const cx = x + w / 2;
  const cy = y + h / 2;

  const motion =
    elapsedMs !== undefined && layer.animation
      ? computeLayerMotionTransform(layer.animation, elapsedMs, scale)
      : null;

  ctx.save();
  ctx.globalAlpha = (layer.opacity ?? 1) * (motion ? motion.alphaMul : 1);
  ctx.translate(cx + (motion ? motion.tx : 0), cy + (motion ? motion.ty : 0));
  if (motion && motion.scaleMul !== 1) ctx.scale(motion.scaleMul, motion.scaleMul);
  if (layer.rotation || motion?.rotateDeg) {
    ctx.rotate((((layer.rotation || 0) + (motion?.rotateDeg || 0)) * Math.PI) / 180);
  }
  if (layer.flipX || layer.flipY) ctx.scale(layer.flipX ? -1 : 1, layer.flipY ? -1 : 1);

  if (layer.kind === 'line') {
    const spec = layer.lineSpec || { variant: 'straight' };
    const lw = Math.max(1.5, (layer.strokeWidth || 4) * scale);
    ctx.strokeStyle = layer.color || '#0099ff';
    ctx.fillStyle = layer.color || '#0099ff';
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (spec.dash === 'dashed') ctx.setLineDash([lw * 3, lw * 2]);
    else if (spec.dash === 'dotted') ctx.setLineDash([lw * 0.5, lw * 2]);

    const x0 = -w / 2 + lw;
    const x1 = w / 2 - lw;
    const y0 = 0;
    ctx.beginPath();
    if (spec.variant === 'curved') {
      ctx.moveTo(x0, h * 0.25);
      ctx.bezierCurveTo(-w * 0.15, -h * 0.45, w * 0.15, h * 0.45, x1, -h * 0.25);
    } else if (spec.variant === 'elbow') {
      ctx.moveTo(x0, h * 0.25);
      ctx.lineTo(0, h * 0.25);
      ctx.lineTo(0, -h * 0.25);
      ctx.lineTo(x1, -h * 0.25);
    } else {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y0);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    const startY = spec.variant === 'straight' ? 0 : h * 0.25;
    const endY = spec.variant === 'straight' ? 0 : -h * 0.25;
    if (spec.startCap === 'dot') {
      ctx.beginPath();
      ctx.arc(x0, startY, lw * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (spec.endCap === 'dot') {
      ctx.beginPath();
      ctx.arc(x1, endY, lw * 1.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (spec.endCap === 'arrow') {
      const sz = lw * 2.6;
      ctx.beginPath();
      ctx.moveTo(x1 + lw * 0.6, endY);
      ctx.lineTo(x1 - sz, endY - sz * 0.65);
      ctx.lineTo(x1 - sz, endY + sz * 0.65);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (layer.kind === 'table' && layer.table) {
    const t = layer.table;
    const pad = (t.tableSpacing || 0) * scale;
    const innerW = Math.max(10, w - pad * 2);
    const innerH = Math.max(10, h - pad * 2);
    const startX = -w / 2 + pad;
    const startY = -h / 2 + pad;

    const colSum = t.colWidths.reduce((a, b) => a + b, 0) || 1;
    const rowSum = t.rowHeights.reduce((a, b) => a + b, 0) || 1;
    const colPx = t.colWidths.map((cw) => (cw / colSum) * innerW);
    const rowPx = t.rowHeights.map((rh) => (rh / rowSum) * innerH);

    const colStarts: number[] = [startX];
    for (let c = 0; c < t.cols; c++) colStarts.push(colStarts[c] + colPx[c]);
    const rowStarts: number[] = [startY];
    for (let r = 0; r < t.rows; r++) rowStarts.push(rowStarts[r] + rowPx[r]);

    const bw = Math.max(0.5, (t.borderWidth || 1.5) * scale);
    const cellPad = Math.max(2, (t.cellSpacing ?? 4) * scale);

    for (let r = 0; r < t.rows; r++) {
      for (let c = 0; c < t.cols; c++) {
        const cell = t.cells[cellKey(r, c)];
        if (cell?.mergedInto) continue;
        const cSpan = Math.min(t.cols - c, cell?.colSpan || 1);
        const rSpan = Math.min(t.rows - r, cell?.rowSpan || 1);
        const cx0 = colStarts[c];
        const cy0 = rowStarts[r];
        const cw = colStarts[c + cSpan] - cx0;
        const ch = rowStarts[r + rSpan] - cy0;

        const fill =
          cell?.bgColor ||
          (r === 0 && t.headerBgColor) ||
          (r > 0 && r % 2 === 1 && t.zebraColor) ||
          t.defaultBgColor;
        if (fill && fill !== 'transparent') {
          ctx.fillStyle = fill;
          ctx.fillRect(cx0, cy0, cw, ch);
        }

        // Borders based on borderPreset
        const preset = t.borderPreset;
        if (preset !== 'none') {
          ctx.strokeStyle = t.borderColor || '#1f2937';
          ctx.lineWidth = bw;
          const isTop = r === 0;
          const isBottom = r + rSpan === t.rows;
          const isLeft = c === 0;
          const isRight = c + cSpan === t.cols;

          const drawLine = (xA: number, yA: number, xB: number, yB: number) => {
            ctx.beginPath();
            ctx.moveTo(xA, yA);
            ctx.lineTo(xB, yB);
            ctx.stroke();
          };

          if (preset === 'all' || (preset === 'outer' && isTop) || (preset === 'top' && isTop) || (preset === 'inner-h' && !isTop)) {
            drawLine(cx0, cy0, cx0 + cw, cy0);
          }
          if (preset === 'all' || (preset === 'outer' && isBottom) || (preset === 'bottom' && isBottom) || (preset === 'inner-h' && !isBottom)) {
            drawLine(cx0, cy0 + ch, cx0 + cw, cy0 + ch);
          }
          if (preset === 'all' || (preset === 'outer' && isLeft) || (preset === 'left' && isLeft) || (preset === 'inner-v' && !isLeft)) {
            drawLine(cx0, cy0, cx0, cy0 + ch);
          }
          if (preset === 'all' || (preset === 'outer' && isRight) || (preset === 'right' && isRight) || (preset === 'inner-v' && !isRight)) {
            drawLine(cx0 + cw, cy0, cx0 + cw, cy0 + ch);
          }
        }

        // Cell Text
        if (cell?.text) {
          const fs = Math.max(6, (cell.fontSize || 16) * scale);
          const fontName = cell.fontFamily || 'Inter';
          const matched = FONT_FAMILIES.find((f) => f.id === fontName);
          const fontCss = matched ? matched.css : `'${fontName}', sans-serif`;
          ctx.font = `${cell.italic ? 'italic ' : ''}${cell.bold ? '700' : '400'} ${fs}px ${fontCss}`;
          const textCol = cell.textColor || (r === 0 && t.headerTextColor) || '#090909';
          const textValue = cell.uppercase ? cell.text.toUpperCase() : cell.text;
          if (cell.badgeColor) {
            const pillW = Math.min(cw - cellPad * 2, ctx.measureText(textValue).width + 14 * scale);
            const pillH = Math.min(ch - 4 * scale, fs * 1.65);
            const px = cx0 + (cw - pillW) / 2;
            const py = cy0 + (ch - pillH) / 2;
            ctx.fillStyle = cell.badgeColor;
            drawRoundRect(ctx, px, py, pillW, pillH, pillH / 2);
            ctx.fill();
          }
          ctx.fillStyle = textCol;
          const lines = wrapTextLines(ctx, textValue, Math.max(8, cw - cellPad * 2));
          const lh = fs * 1.2;
          const totalH = lines.length * lh;
          const align = cell.align || 'left';
          ctx.textAlign = align;
          ctx.textBaseline = 'top';
          const tx = align === 'center' ? cx0 + cw / 2 : align === 'right' ? cx0 + cw - cellPad : cx0 + cellPad;
          const ty = cy0 + Math.max(cellPad, (ch - totalH) / 2);
          lines.forEach((line, idx) => {
            const ly = ty + idx * lh;
            ctx.fillText(line, tx, ly);
            if (cell.underline || cell.strikethrough) {
              const lw = ctx.measureText(line).width;
              const ux = align === 'center' ? tx - lw / 2 : align === 'right' ? tx - lw : tx;
              if (cell.underline) ctx.fillRect(ux, ly + fs * 0.95, lw, Math.max(1, fs * 0.06));
              if (cell.strikethrough) ctx.fillRect(ux, ly + fs * 0.52, lw, Math.max(1, fs * 0.06));
            }
          });
        }
      }
    }
    ctx.restore();
    return;
  }

  if (layer.kind === 'rect' || layer.kind === 'circle') {
    if (layer.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 18 * scale;
      ctx.shadowOffsetY = 6 * scale;
    } else if (layer.glow) {
      ctx.shadowColor = layer.color;
      ctx.shadowBlur = 24 * scale;
    }
    ctx.fillStyle = gradientForRect(ctx, layer.gradientFill || layer.color, -w / 2, -h / 2, w, h) || layer.color;
    if (layer.kind === 'circle') {
      ctx.beginPath();
      ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      if (layer.strokeWidth && layer.strokeColor) {
        ctx.shadowBlur = 0;
        ctx.lineWidth = layer.strokeWidth * scale;
        ctx.strokeStyle = layer.strokeColor;
        ctx.stroke();
      }
    } else {
      const radius = Math.min(w / 2, h / 2, (layer.borderRadius || 0) * scale);
      drawRoundRect(ctx, -w / 2, -h / 2, w, h, radius);
      ctx.fill();
      if (layer.strokeWidth && layer.strokeColor) {
        ctx.shadowBlur = 0;
        ctx.lineWidth = layer.strokeWidth * scale;
        ctx.strokeStyle = layer.strokeColor;
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  if (layer.kind === 'model3d') {
    const img = preloadedImages.get(layer.id);
    if (img) {
      if (layer.shadow) {
        ctx.shadowColor = 'rgba(0,0,0,0.4)';
        ctx.shadowBlur = 18 * scale;
        ctx.shadowOffsetY = 6 * scale;
      }
      const tiltMeta = img instanceof HTMLCanvasElement ? tiltedMockupMeta.get(img) : undefined;
      if (tiltMeta) {
        const drawW = w * (img.width / Math.max(1, tiltMeta.boxW));
        const drawH = h * (img.height / Math.max(1, tiltMeta.boxH));
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      } else {
        const srcW = 'naturalWidth' in img ? img.naturalWidth : img.width;
        const srcH = 'naturalHeight' in img ? img.naturalHeight : img.height;
        const imgAspect = srcW / Math.max(1, srcH);
        const boxAspect = w / h;
        const dw = imgAspect > boxAspect ? w : h * imgAspect;
        const dh = imgAspect > boxAspect ? w / imgAspect : h;
        ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      }
    }
    ctx.restore();
    return;
  }

  if (layer.kind === 'image') {
    const img = preloadedImages.get(layer.id);
    if (img) {
      const filterCss = buildImageFilterCss(layer.filters, scale);
      if (filterCss) ctx.filter = filterCss;
      const radius = Math.min(w / 2, h / 2, (layer.borderRadius || 0) * scale);
      ctx.save();
      const maskPoints = getImageMaskPolygonPoints(layer.imageMask);
      if (layer.imageMask === 'circle') {
        ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.clip();
      } else if (maskPoints) {
        // Shared normalized polygons incl. hexagon (identical coords to
        // the previous hardcoded hexagon path).
        ctx.beginPath();
        maskPoints.forEach(([px, py], index) => index ? ctx.lineTo((px - .5) * w, (py - .5) * h) : ctx.moveTo((px - .5) * w, (py - .5) * h));
        ctx.closePath(); ctx.clip();
      } else if (radius > 0 || layer.imageMask === 'rounded') {
        drawRoundRect(ctx, -w / 2, -h / 2, w, h, layer.imageMask === 'rounded' ? Math.min(w, h) * 0.12 : radius);
        ctx.clip();
      }
      const srcW = 'naturalWidth' in img ? img.naturalWidth : img.width;
      const srcH = 'naturalHeight' in img ? img.naturalHeight : img.height;
      const imgAspect = srcW / Math.max(1, srcH);
      const boxAspect = w / h;
      let dw = w;
      let dh = h;
      // Slot layers fit the occupant by the slot's fit; plain images keep
      // their own objectFit.
      const fit = isSlotLayer(layer) ? layer.slot?.fit : layer.objectFit;
      if (fit === 'cover') {
        if (imgAspect > boxAspect) dw = h * imgAspect;
        else dh = w / imgAspect;
      } else {
        if (imgAspect > boxAspect) dh = w / imgAspect;
        else dw = h * imgAspect;
      }
      const tiltMeta =
        img instanceof HTMLCanvasElement ? tiltedMockupMeta.get(img) : undefined;
      if (tiltMeta) {
        const drawW = w * (img.width / Math.max(1, tiltMeta.boxW));
        const drawH = h * (img.height / Math.max(1, tiltMeta.boxH));
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      } else if (isSlotLayer(layer) && layer.slot) {
        const sZoom = Math.max(0.5, Math.min(3, layer.slot.zoom ?? 1));
        const sOffX = (layer.slot.offsetX ?? 0) * w;
        const sOffY = (layer.slot.offsetY ?? 0) * h;
        const sRot = ((layer.slot.rotation ?? 0) * Math.PI) / 180;
        ctx.save();
        ctx.translate(sOffX, sOffY);
        if (sRot) ctx.rotate(sRot);
        ctx.scale(sZoom, sZoom);
        ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
      } else {
        ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      }
      // Task 21b vignette: radial darkening overlay inside the same clip;
      // filter is cleared first so blur does not soften the gradient.
      const vignette = getVignetteIntensity(layer.filters);
      if (vignette > 0) {
        ctx.filter = 'none';
        const gradient = ctx.createRadialGradient(
          0, 0, Math.min(w, h) * 0.42,
          0, 0, Math.max(w, h) * 0.72
        );
        gradient.addColorStop(0, 'rgba(0,0,0,0)');
        gradient.addColorStop(1, `rgba(0,0,0,${(0.55 * vignette) / 100})`);
        ctx.fillStyle = gradient;
        ctx.fillRect(-w / 2, -h / 2, w, h);
      }
      ctx.restore();

      if (layer.strokeWidth && layer.strokeColor) {
        ctx.lineWidth = layer.strokeWidth * scale;
        ctx.strokeStyle = layer.strokeColor;
        drawRoundRect(ctx, -w / 2, -h / 2, w, h, radius);
        ctx.stroke();
      }
    } else if (isSlotLayer(layer)) {
      // Empty slot (no occupant, no loadable placeholder): export the bare
      // frame instead of nothing — exports must never crash on a slot. The
      // frame shape follows imageMask (circle slots must not render square).
      const shape = getSlotFrameShape(
        layer,
        Math.min(w, h),
        Math.min(w / 2, h / 2, (layer.borderRadius || 0) * scale)
      );
      const traceSlotFrame = () => {
        if (shape.kind === 'ellipse') {
          ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
        } else if (shape.kind === 'hexagon') {
          ctx.beginPath();
          [[-w * .25, -h / 2], [w * .25, -h / 2], [w / 2, 0], [w * .25, h / 2], [-w * .25, h / 2], [-w / 2, 0]].forEach(([px, py], index) => index ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
          ctx.closePath();
        } else if (shape.kind === 'polygon') {
          ctx.beginPath();
          shape.points.forEach(([px, py], index) => index ? ctx.lineTo((px - .5) * w, (py - .5) * h) : ctx.moveTo((px - .5) * w, (py - .5) * h));
          ctx.closePath();
        } else {
          drawRoundRect(ctx, -w / 2, -h / 2, w, h, shape.radiusPx);
        }
      };
      ctx.fillStyle = layer.color || '#1c1c1c';
      traceSlotFrame();
      ctx.fill();
      ctx.setLineDash([7 * scale, 5 * scale]);
      ctx.lineWidth = Math.max(1, (layer.strokeWidth || 2) * scale);
      ctx.strokeStyle = layer.strokeColor || '#262626';
      traceSlotFrame();
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
    return;
  }

  if (layer.kind === 'collage' && layer.collage) {
    const colSpec = layer.collage;
    if (colSpec.backgroundColor && colSpec.backgroundColor !== 'transparent') {
      ctx.fillStyle = colSpec.backgroundColor;
      ctx.fillRect(-w / 2, -h / 2, w, h);
    }
    const rects = computeCollageCellPxRects(colSpec, w, h, scale);
    const cellRadius = Math.max(0, colSpec.borderRadius * scale);
    for (const r of rects) {
      const cx0 = -w / 2 + r.x;
      const cy0 = -h / 2 + r.y;
      ctx.save();
      const maskPts = getImageMaskPolygonPoints(r.cell.mask);
      if (r.cell.mask === 'circle') {
        ctx.beginPath();
        ctx.ellipse(cx0 + r.w / 2, cy0 + r.h / 2, r.w / 2, r.h / 2, 0, 0, Math.PI * 2);
        ctx.clip();
      } else if (maskPts) {
        ctx.beginPath();
        maskPts.forEach(([px, py], i) =>
          i ? ctx.lineTo(cx0 + px * r.w, cy0 + py * r.h) : ctx.moveTo(cx0 + px * r.w, cy0 + py * r.h)
        );
        ctx.closePath();
        ctx.clip();
      } else {
        drawRoundRect(ctx, cx0, cy0, r.w, r.h, Math.min(r.w / 2, r.h / 2, cellRadius));
        ctx.clip();
      }
      const cellImg = preloadedImages.get(`${layer.id}:cell:${r.cell.id}`);
      if (cellImg) {
        const sw = 'naturalWidth' in cellImg ? cellImg.naturalWidth : cellImg.width;
        const sh = 'naturalHeight' in cellImg ? cellImg.naturalHeight : cellImg.height;
        const imgAspect = sw / Math.max(1, sh);
        const boxAspect = r.w / Math.max(1, r.h);
        let dw = r.w;
        let dh = r.h;
        if ((r.cell.fit || 'cover') === 'cover') {
          if (imgAspect > boxAspect) dw = r.h * imgAspect;
          else dh = r.w / imgAspect;
        } else {
          if (imgAspect > boxAspect) dh = r.w / imgAspect;
          else dw = r.h * imgAspect;
        }
        const z = Math.max(0.5, Math.min(3, r.cell.zoom ?? 1));
        ctx.translate(cx0 + r.w / 2 + (r.cell.offsetX ?? 0) * r.w, cy0 + r.h / 2 + (r.cell.offsetY ?? 0) * r.h);
        if (r.cell.rotation) ctx.rotate((r.cell.rotation * Math.PI) / 180);
        ctx.scale(z, z);
        ctx.drawImage(cellImg, -dw / 2, -dh / 2, dw, dh);
      } else {
        ctx.fillStyle = r.cell.bgColor || '#1c1c20';
        ctx.fillRect(cx0, cy0, r.w, r.h);
      }
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  if (layer.kind === 'element') {
    if (layer.elementType === 'badge') {
      const badgeImg = preloadedImages.get(layer.id);
      if (badgeImg && badgeImg !== undefined) {
        // Draw the shared SVG badge art (the exact artwork shown on canvas
        // and in SVG exports) fitted inside the layer box.
        const aspect = getBadgeAspect(layer.badgeStyleId);
        let dw = w;
        let dh = w / aspect;
        if (dh > h) {
          dh = h;
          dw = h * aspect;
        }
        ctx.drawImage(badgeImg as CanvasImageSource, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
        return;
      }
      const text = layer.badgeText || layer.name;
      const fontSize = Math.max(10, Math.round(h * 0.42));
      ctx.font = `900 ${fontSize}px 'Plus Jakarta Sans', 'Inter', sans-serif`;
      const pillW = w;
      const pillH = h;
      const radius = pillH / 2;
      ctx.shadowColor = `${layer.color}66`;
      ctx.shadowBlur = 18 * scale;
      ctx.fillStyle = '#09090D';
      drawRoundRect(ctx, -pillW / 2, -pillH / 2, pillW, pillH, radius);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(1.5, (layer.strokeWidth || 2) * scale);
      ctx.strokeStyle = layer.strokeColor || layer.color;
      ctx.stroke();
      ctx.fillStyle = layer.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, 1 * scale, pillW - 16 * scale);
      ctx.restore();
      return;
    }

    const richImg = preloadedImages.get(layer.id);
    if (richImg) {
      if (layer.shadow) {
        ctx.shadowColor = 'rgba(0,0,0,0.38)';
        ctx.shadowBlur = 14 * scale;
        ctx.shadowOffsetY = 4 * scale;
      }
      // Tilted mockups are pre-warped into a larger padded canvas; draw them
      // at their true aspect ratio (centred on the layer box) instead of
      // squashing the padded warp back into w×h.
      const tiltMeta =
        richImg instanceof HTMLCanvasElement ? tiltedMockupMeta.get(richImg) : undefined;
      if (tiltMeta) {
        const drawW = w * (richImg.width / Math.max(1, tiltMeta.boxW));
        const drawH = h * (richImg.height / Math.max(1, tiltMeta.boxH));
        ctx.drawImage(richImg, -drawW / 2, -drawH / 2, drawW, drawH);
      } else {
        ctx.drawImage(richImg, -w / 2, -h / 2, w, h);
      }
      ctx.restore();
      return;
    }

    const preset = ELEMENT_PRESETS.find((p) => p.key === layer.elementKey);
    const pathData = layer.path || preset?.path;
    if (pathData) {
      if (layer.shadow) {
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 12 * scale;
        ctx.shadowOffsetY = 4 * scale;
      } else if (layer.glow) {
        ctx.shadowColor = layer.color;
        ctx.shadowBlur = 22 * scale;
      }
      ctx.save();
      if (layer.elementType === 'signature') {
        const parts = (layer.signatureViewBox || '0 0 240 100')
          .split(/\s+/)
          .map(Number);
        const vbW = parts[2] > 0 ? parts[2] : 240;
        const vbH = parts[3] > 0 ? parts[3] : 100;
        const s = Math.min(w / vbW, h / vbH);
        ctx.translate((-vbW * s) / 2, (-vbH * s) / 2);
        ctx.scale(s, s);
        const path2d = new Path2D(pathData);
        ctx.strokeStyle = layer.color;
        ctx.lineWidth = layer.strokeWidth || 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke(path2d);
      } else {
        ctx.scale(w / 24, h / 24);
        ctx.translate(-12, -12);
        const path2d = new Path2D(pathData);
        ctx.fillStyle = layer.color;
        ctx.fill(path2d);
        if (layer.strokeWidth && layer.strokeColor) {
          ctx.shadowBlur = 0;
          ctx.lineWidth = (layer.strokeWidth * 24) / Math.max(w, 1);
          ctx.strokeStyle = layer.strokeColor;
          ctx.stroke(path2d);
        }
      }
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  // TEXT & STICKY NOTE LAYER (vertically & horizontally centered inside box)
  if (layer.kind === 'text') {
    const scaledFontSize = Math.max(6, (layer.fontSize || 48) * scale);
    const fontFamily = layer.fontFamily?.trim() || 'Plus Jakarta Sans';
    const matchedFont = FONT_FAMILIES.find((f) => f.id === fontFamily);
    const fontCss = matchedFont ? matchedFont.css : `'${fontFamily}', sans-serif`;
    const fontStyle = layer.italic ? 'italic ' : '';
    const fontWeight = layer.fontWeight || (layer.bold ? '700' : '400');
    ctx.font = `${fontStyle}${fontWeight} ${scaledFontSize}px ${fontCss}`;
    if (layer.letterSpacing && 'letterSpacing' in ctx) {
      (ctx as unknown as { letterSpacing: string }).letterSpacing = `${layer.letterSpacing * scale}px`;
    }

    const renderedText = resolveDynamicText(layer, pageIndex, totalPages);
    const hasBg = Boolean(layer.bgPill && layer.bgPill !== 'none');
    const padX = hasBg ? 14 * scale : 4 * scale;
    const padY = hasBg ? 10 * scale : 2 * scale;
    const lines = wrapTextLines(ctx, renderedText, Math.max(10, w - padX * 2));
    const lineMult = layer.lineHeight || 1.15;
    const lineH = scaledFontSize * lineMult;
    const totalTextH = lines.length * lineH;

    if (hasBg) {
      ctx.save();
      if (layer.isStickyNote) {
        ctx.shadowColor = 'rgba(0,0,0,0.32)';
        ctx.shadowBlur = 14 * scale;
        ctx.shadowOffsetY = 6 * scale;
      }
      ctx.fillStyle = resolveTextBgPillColor(layer.bgPill);
      const pillRadius = layer.isStickyNote
        ? 10 * scale
        : Math.min(h / 2, (layer.borderRadius ?? 12) * scale);
      drawRoundRect(ctx, -w / 2, -h / 2, w, h, pillRadius);
      ctx.fill();
      if (layer.strokeWidth && layer.strokeColor) {
        ctx.shadowBlur = 0;
        ctx.lineWidth = layer.strokeWidth * scale;
        ctx.strokeStyle = layer.strokeColor;
        ctx.stroke();
      }
      ctx.restore();
    }

    const align = layer.align || 'center';
    const textX = align === 'center' ? 0 : align === 'right' ? w / 2 - padX : -w / 2 + padX;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    const startY = Math.max(-h / 2 + padY, -totalTextH / 2);

    const isCurvedSingleLine = Boolean(layer.textCurve && lines.length === 1);
    const depthSteps =
      layer.depth && layer.depth > 0
        ? computeDepthSteps(
            {
              ...layer,
              depthColor: layer.depthColor || shadeColor(layer.color || '#ffffff', -0.55),
            },
            scale
          )
        : [];
    const baseAlpha = ctx.globalAlpha;

    // Render straight-line depth steps only when text is not curved; curved depth draws along the arc below.
    if (depthSteps.length > 0 && !isCurvedSingleLine) {
      ctx.save();
      depthSteps.forEach((step) => {
        ctx.globalAlpha = baseAlpha * step.alpha;
        lines.forEach((line, idx) => {
          const lx = textX + step.dx;
          const ly = startY + idx * lineH + step.dy;
          if (step.outlineOnly) {
            ctx.strokeStyle = step.color;
            ctx.lineWidth = (step.strokeWidth || Math.max(0.75, scale * 1.25)) * 1.25;
            ctx.lineJoin = 'round';
            ctx.strokeText(line, lx, ly);
          } else {
            ctx.fillStyle = step.color;
            ctx.fillText(line, lx, ly);
          }
        });
      });
      ctx.restore();
    }

    if (layer.textShadow) {
      const parts = layer.textShadow.trim().split(/\s+/);
      ctx.shadowOffsetX = (parseFloat(parts[0]) || 0) * scale;
      ctx.shadowOffsetY = (parseFloat(parts[1]) || 0) * scale;
      ctx.shadowBlur = (parseFloat(parts[2]) || 0) * scale;
      ctx.shadowColor = parts.slice(3).join(' ') || 'rgba(0,0,0,0.8)';
    } else if (layer.glow) {
      ctx.shadowColor = layer.color || '#0099ff';
      ctx.shadowBlur = 22 * scale;
    } else if (layer.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.72)';
      ctx.shadowBlur = 12 * scale;
      ctx.shadowOffsetY = 4 * scale;
    }

    const isHollow = Boolean(layer.hollowFace);
    const frontStrokeActive = Boolean(!hasBg && ((layer.strokeColor && layer.strokeWidth) || isHollow));
    const frontStrokeColor = layer.strokeColor || layer.color || '#ffffff';
    const frontStrokeWidth = (layer.strokeWidth || 1.5) * scale * 2;
    ctx.fillStyle =
      gradientForRect(
        ctx,
        layer.gradientFill || layer.color,
        -w / 2,
        startY,
        w,
        Math.max(lineH, totalTextH)
      ) ||
      layer.color ||
      '#090909';

    if (isCurvedSingleLine) {
      const value = lines[0];
      // Signed radius (Task 21c): negative curves mirror the arc below
      // the baseline through the same sin/cos placement formulas.
      const radius = getTextCurveRadius(layer.textCurve, w, scaledFontSize) ?? scaledFontSize;
      const total = ctx.measureText(value).width;

      // Draw curved depth extrusion along the same arc before the front face.
      if (depthSteps.length > 0) {
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';
        depthSteps.forEach((step) => {
          ctx.globalAlpha = baseAlpha * step.alpha;
          let depthCursor = -total / 2;
          for (const glyph of value) {
            const glyphWidth = ctx.measureText(glyph).width;
            const angle = depthCursor / radius;
            ctx.save();
            ctx.translate(
              Math.sin(angle) * radius + step.dx,
              startY + radius - Math.cos(angle) * radius + step.dy
            );
            ctx.rotate(angle);
            ctx.textAlign = 'center';
            if (step.outlineOnly) {
              ctx.strokeStyle = step.color;
              ctx.lineWidth = (step.strokeWidth || Math.max(0.75, scale * 1.25)) * 1.25;
              ctx.lineJoin = 'round';
              ctx.strokeText(glyph, 0, 0);
            } else {
              ctx.fillStyle = step.color;
              ctx.fillText(glyph, 0, 0);
            }
            ctx.restore();
            depthCursor += glyphWidth;
          }
        });
        ctx.restore();
      }

      let cursor = -total / 2;
      for (const glyph of value) {
        const glyphWidth = ctx.measureText(glyph).width;
        const angle = cursor / radius;
        ctx.save();
        ctx.translate(Math.sin(angle) * radius, startY + radius - Math.cos(angle) * radius);
        ctx.rotate(angle);
        ctx.textAlign = 'center';
        if (frontStrokeActive) {
          ctx.save();
          ctx.strokeStyle = frontStrokeColor;
          ctx.lineWidth = frontStrokeWidth;
          ctx.lineJoin = 'round';
          ctx.strokeText(glyph, 0, 0);
          ctx.restore();
        }
        if (!isHollow) {
          ctx.fillText(glyph, 0, 0);
        }
        ctx.restore();
        cursor += glyphWidth;
      }
    } else lines.forEach((line, idx) => {
      const ly = startY + idx * lineH;
      if (frontStrokeActive) {
        ctx.save();
        ctx.strokeStyle = frontStrokeColor;
        ctx.lineWidth = frontStrokeWidth;
        ctx.lineJoin = 'round';
        ctx.strokeText(line, textX, ly);
        ctx.restore();
      }
      if (!isHollow) {
        ctx.fillText(line, textX, ly);
      }

      if ((layer.underline || layer.strikethrough) && line.length > 0) {
        const lw = ctx.measureText(line).width;
        const ux = align === 'center' ? textX - lw / 2 : align === 'right' ? textX - lw : textX;
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.fillStyle = layer.color || '#090909';
        if (layer.underline) ctx.fillRect(ux, ly + scaledFontSize * 0.96, lw, Math.max(1, scaledFontSize * 0.065));
        if (layer.strikethrough) ctx.fillRect(ux, ly + scaledFontSize * 0.52, lw, Math.max(1, scaledFontSize * 0.065));
        ctx.restore();
      }
    });
  }

  ctx.restore();
}

export async function renderStudioPageToBlob(
  page: StudioPage,
  pageIndex: number,
  totalPages: number,
  width: number,
  height: number,
  format: 'png' | 'jpeg' | 'webp' = 'png',
  quality = 0.94
): Promise<Blob> {
  const canvas = await renderStudioPageToCanvas(page, pageIndex, totalPages, width, height, width);
  const mime =
    format === 'jpeg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, quality));
  if (!blob) throw new Error(`Could not export ${format.toUpperCase()} image.`);
  return blob;
}

const xml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Vector-preserving SVG for native text, shape, line, and path layers. Images are embedded when readable. */
export async function renderStudioPageToSvgBlob(page: StudioPage, pageIndex: number, totalPages: number, width: number, height: number): Promise<Blob> {
  if (typeof document !== 'undefined' && 'fonts' in document) await document.fonts.ready;
  const defs: string[] = [];
  // Gradient direction/clip building lives in ./studioSvgExport (pure,
  // node-testable). The old inline rotate(90-deg) mirrored every gradient
  // vs the canvas render — fixed there (Task 12).
  const bgGradient = buildSvgLinearGradient(page.background, 'page-gradient', { x: 0, y: 0, w: width, h: height });
  if (bgGradient) defs.push(bgGradient.def);
  const backgroundFill = bgGradient?.href || (page.background === 'transparent' ? 'none' : xml(page.background));
  const nodes: string[] = [`<rect width="100%" height="100%" fill="${backgroundFill}"/>`];
  for (const layer of page.layers) {
    if (layer.visible === false) continue;
    const opacity = layer.opacity ?? 1;

    if (layer.kind === 'element' && layer.elementKind === 'stroke' && layer.stroke) {
      const brush = BRUSHES.find((entry) => entry.id === layer.stroke?.brush) || BRUSHES[0];
      const rawPath = strokePath(layer.stroke.points);
      if (rawPath) {
        const mapped = rawPath.replace(
          /([MLQ])\s*([-\d.]+)\s+([-\d.]+)(?:\s+([-\d.]+)\s+([-\d.]+))?/g,
          (_all, cmd: string, x1: string, y1: string, x2?: string, y2?: string) => {
            const mx1 = ((Number(x1) / 100) * width).toFixed(2);
            const my1 = ((Number(y1) / 100) * height).toFixed(2);
            if (cmd === 'Q' && x2 !== undefined && y2 !== undefined) {
              const mx2 = ((Number(x2) / 100) * width).toFixed(2);
              const my2 = ((Number(y2) / 100) * height).toFixed(2);
              return `Q ${mx1} ${my1} ${mx2} ${my2}`;
            }
            return `${cmd} ${mx1} ${my1}`;
          }
        );
        const sw = Math.max(1, (layer.strokeWidth || 10) * brush.widthScale);
        const dash = brush.dashed ? ' stroke-dasharray="4 6"' : '';
        nodes.push(`<path d="${mapped}" fill="none" stroke="${xml(layer.color)}" stroke-width="${sw}" stroke-linecap="${brush.cap}" stroke-linejoin="round" opacity="${opacity * brush.opacity}"${dash}/>`);
      }
      continue;
    }

    const x = layer.x * width;
    const y = layer.y * height;
    const w = layer.w * width;
    const h = layer.h * height;
    const transform = layer.rotation ? ` transform="rotate(${layer.rotation} ${x + w / 2} ${y + h / 2})"` : '';
    const layerGradient = buildSvgLinearGradient(layer.gradientFill || layer.color, `gradient-${layer.id}`, { x, y, w, h });
    if (layerGradient) defs.push(layerGradient.def);
    const fill = layerGradient?.href || xml(layer.color || '#000');
    if (layer.kind === 'rect' || layer.kind === 'circle') {
      const strokeAttr = layer.strokeWidth && layer.strokeColor ? ` stroke="${xml(layer.strokeColor)}" stroke-width="${layer.strokeWidth}"` : '';
      nodes.push(layer.kind === 'circle'
        ? `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${fill}" opacity="${opacity}"${strokeAttr}${transform}/>`
        : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${layer.borderRadius || 0}" fill="${fill}" opacity="${opacity}"${strokeAttr}${transform}/>`);
    } else if (layer.kind === 'line') {
      const dash = layer.lineSpec?.dash === 'dashed' ? ' stroke-dasharray="8 6"' : layer.lineSpec?.dash === 'dotted' ? ' stroke-dasharray="2 6"' : '';
      const d =
        layer.lineSpec?.variant === 'curved'
          ? `M ${x + w * 0.04} ${y + h * 0.75} C ${x + w * 0.3} ${y}, ${x + w * 0.7} ${y + h}, ${x + w * 0.96} ${y + h * 0.25}`
          : layer.lineSpec?.variant === 'elbow'
            ? `M ${x + w * 0.04} ${y + h * 0.75} L ${x + w * 0.5} ${y + h * 0.75} L ${x + w * 0.5} ${y + h * 0.25} L ${x + w * 0.96} ${y + h * 0.25}`
            : `M ${x} ${y + h / 2} L ${x + w} ${y + h / 2}`;
      nodes.push(`<path d="${d}" fill="none" stroke="${fill}" stroke-width="${layer.strokeWidth || 4}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"${dash}${transform}/>`);
    } else if (layer.kind === 'table' && layer.table) {
      const t = layer.table;
      const tSpace = t.tableSpacing || 0;
      const cSpace = t.cellSpacing || 0;
      const innerX = x + tSpace;
      const innerY = y + tSpace;
      const innerW = Math.max(4, w - tSpace * 2);
      const innerH = Math.max(4, h - tSpace * 2);
      const colWidths = t.colWidths?.length === t.cols ? t.colWidths : Array.from({ length: t.cols }, () => 1 / Math.max(1, t.cols));
      const rowHeights = t.rowHeights?.length === t.rows ? t.rowHeights : Array.from({ length: t.rows }, () => 1 / Math.max(1, t.rows));
      const colStarts: number[] = [innerX];
      colWidths.forEach((frac, i) => colStarts.push(colStarts[i] + frac * innerW));
      const rowStarts: number[] = [innerY];
      rowHeights.forEach((frac, i) => rowStarts.push(rowStarts[i] + frac * innerH));
      const tableNodes: string[] = [];
      for (let r = 0; r < t.rows; r++) {
        for (let c = 0; c < t.cols; c++) {
          const cell = t.cells[cellKey(r, c)];
          if (cell?.mergedInto) continue;
          const cSpan = Math.min(t.cols - c, cell?.colSpan || 1);
          const rSpan = Math.min(t.rows - r, cell?.rowSpan || 1);
          const cx0 = colStarts[c] + cSpace / 2;
          const cy0 = rowStarts[r] + cSpace / 2;
          const cw = Math.max(2, colStarts[c + cSpan] - colStarts[c] - cSpace);
          const ch = Math.max(2, rowStarts[r + rSpan] - rowStarts[r] - cSpace);
          const cellBg =
            cell?.bgColor ||
            (r === 0 && t.headerBgColor) ||
            (r > 0 && r % 2 === 1 && t.zebraColor) ||
            t.defaultBgColor ||
            'transparent';
          const borderAttr = t.borderPreset !== 'none' ? ` stroke="${xml(t.borderColor || '#cbd5e1')}" stroke-width="${t.borderWidth || 1}"` : '';
          tableNodes.push(`<rect x="${cx0}" y="${cy0}" width="${cw}" height="${ch}" fill="${cellBg === 'transparent' ? 'none' : xml(cellBg)}"${borderAttr}/>`);
          if (cell?.text) {
            const cSize = Math.max(8, cell.fontSize || 14);
            const cColor = xml(cell.textColor || (r === 0 && t.headerTextColor) || '#111827');
            const anchor = cell.align === 'center' ? 'middle' : cell.align === 'right' ? 'end' : 'start';
            const tx = cell.align === 'center' ? cx0 + cw / 2 : cell.align === 'right' ? cx0 + cw - 6 : cx0 + 6;
            if (cell.badgeColor) {
              tableNodes.push(`<rect x="${cx0 + 6}" y="${cy0 + 4}" width="${Math.max(12, cw - 12)}" height="${Math.max(10, ch - 8)}" rx="${Math.max(4, (ch - 8) / 2)}" fill="${xml(cell.badgeColor)}"/>`);
            }
            tableNodes.push(`<text x="${tx}" y="${cy0 + ch / 2}" text-anchor="${anchor}" dominant-baseline="middle" font-family="${xml(cell.fontFamily || 'Inter')}" font-size="${cSize}" font-weight="${cell.bold ? '700' : '400'}" fill="${cColor}">${xml(cell.text)}</text>`);
          }
        }
      }
      nodes.push(`<g opacity="${opacity}"${transform}>${tableNodes.join('')}</g>`);
    } else if (layer.kind === 'collage' && layer.collage) {
      const colSpec = layer.collage;
      const colNodes: string[] = [];
      if (colSpec.backgroundColor && colSpec.backgroundColor !== 'transparent') {
        colNodes.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${xml(colSpec.backgroundColor)}"/>`);
      }
      const rects = computeCollageCellPxRects(colSpec, w, h, 1);
      for (const r of rects) {
        const cx0 = x + r.x;
        const cy0 = y + r.y;
        const clipId = `collage-clip-${xml(layer.id)}-${xml(r.cell.id)}`;
        const maskShape = getSvgImageClipShape(
          { imageMask: r.cell.mask, borderRadius: colSpec.borderRadius },
          cx0,
          cy0,
          r.w,
          r.h
        );
        if (maskShape) defs.push(`<clipPath id="${clipId}">${maskShape}</clipPath>`);
        const clipAttr = maskShape ? ` clip-path="url(#${clipId})"` : '';
        const dataUri = r.cell.src ? await toInlinePngDataUri(r.cell.src) : undefined;
        if (dataUri) {
          const par = (r.cell.fit || 'cover') === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet';
          colNodes.push(`<image x="${cx0}" y="${cy0}" width="${r.w}" height="${r.h}" preserveAspectRatio="${par}" href="${dataUri}"${clipAttr}/>`);
        } else {
          colNodes.push(`<rect x="${cx0}" y="${cy0}" width="${r.w}" height="${r.h}" rx="${colSpec.borderRadius}" fill="${xml(r.cell.bgColor || '#1c1c20')}"/>`);
        }
      }
      nodes.push(`<g opacity="${opacity}"${transform}>${colNodes.join('')}</g>`);
    } else if (layer.kind === 'model3d' && layer.model3d) {
      const m = layer.model3d;
      const isFbx = m.renderMode === 'fbx';
      const variantKey = `${m.style || 'color'}:${m.angle || 'front'}`;
      const activePng =
        m.availableVariants?.[variantKey] ||
        m.availableVariants?.[`color:${m.angle || 'front'}`] ||
        m.previewUrl;
      const mSrc = isFbx ? m.cachedSnapshot || activePng : activePng;
      if (mSrc) {
        try {
          const image = await loadImage(mSrc);
          if (image) {
            const canvas = document.createElement('canvas');
            canvas.width = image.naturalWidth;
            canvas.height = image.naturalHeight;
            canvas.getContext('2d')?.drawImage(image, 0, 0);
            const data = canvas.toDataURL('image/png');
            nodes.push(`<image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" href="${data}" opacity="${opacity}"${transform}/>`);
          }
        } catch {
          // Leave out if unreachable
        }
      }
    } else if (layer.kind === 'image' && (layer.src || layer.slot?.placeholderSrc || isSlotLayer(layer))) {
      // Slot layers embed the occupant src, else the placeholder; an empty
      // slot (or unloadable placeholder) exports the bare dashed frame.
      const effectiveSrc = getSlotImageSrc(layer);
      // Empty frame shape follows imageMask (circle slots must not render
      // as square rects); rect slots keep the exact previous node output.
      const frameShape = getSlotFrameShape(layer, Math.min(w, h), layer.borderRadius || 0);
      const frameAttrs = `fill="${xml(layer.color || '#1c1c1c')}" stroke="${xml(layer.strokeColor || '#262626')}" stroke-width="${layer.strokeWidth || 2}" stroke-dasharray="7 5" opacity="${opacity}"${transform}`;
      const slotFrameNode =
        frameShape.kind === 'ellipse'
          ? `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" ${frameAttrs}/>`
          : frameShape.kind === 'hexagon'
            ? `<polygon points="${x + w * .25},${y} ${x + w * .75},${y} ${x + w},${y + h / 2} ${x + w * .75},${y + h} ${x + w * .25},${y + h} ${x},${y + h / 2}" ${frameAttrs}/>`
            : frameShape.kind === 'polygon'
              ? `<polygon points="${frameShape.points.map(([px, py]) => `${x + px * w},${y + py * h}`).join(' ')}" ${frameAttrs}/>`
              : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${frameShape.radiusPx}" ${frameAttrs}/>`;
      if (!effectiveSrc) {
        nodes.push(slotFrameNode);
      } else {
        try {
          const image = await loadImage(effectiveSrc);
          if (!image) throw new Error(`Could not load image layer “${layer.name}”.`);
          const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
          canvas.getContext('2d')?.drawImage(image, 0, 0);
          const data = canvas.toDataURL('image/png');
          // Clip follows the canvas rules (mask OR borderRadius): pill slots
          // (borderRadius 999, no mask) clipped in PNG but not SVG before
          // Task 12. See getSvgImageClipShape.
          let clip = '';
          const clipShape = getSvgImageClipShape(layer, x, y, w, h);
          if (clipShape) {
            const clipId = `clip-${xml(layer.id)}`;
            defs.push(`<clipPath id="${clipId}">${clipShape}</clipPath>`);
            clip = ` clip-path="url(#${clipId})"`;
          }
          const fit = isSlotLayer(layer) ? layer.slot?.fit : layer.objectFit;
          nodes.push(`<image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="${fit === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet'}" href="${data}" opacity="${opacity}"${transform}${clip}/>`);
        } catch {
          if (isSlotLayer(layer) && !layer.src) nodes.push(slotFrameNode);
          else throw new Error(`Could not embed image layer “${layer.name}” in the SVG export.`);
        }
      }
    } else if (layer.kind === 'text') {
      const text = resolveDynamicText(layer, pageIndex, totalPages);
      const fontSize = layer.fontSize || 48;
      const lineStep = fontSize * (layer.lineHeight || 1.15);
      const anchor = layer.align === 'center' ? 'middle' : layer.align === 'right' ? 'end' : 'start';
      const tx = layer.align === 'center' ? x + w / 2 : layer.align === 'right' ? x + w : x;
      const font = FONT_FAMILIES.find((entry) => entry.id === layer.fontFamily);
      const measure = document.createElement('canvas').getContext('2d');
      if (measure) measure.font = `${layer.italic ? 'italic ' : ''}${layer.fontWeight || '400'} ${fontSize}px ${font?.css || `'${layer.fontFamily || 'sans-serif'}', sans-serif`}`;
      const rows = measure ? wrapTextLines(measure, text, w) : text.split('\n');
      const totalTextH = rows.length * lineStep;
      const startY = y + Math.max(fontSize * 0.5, (h - totalTextH) / 2 + lineStep * 0.5);
      const body = rows.map((row, index) => `<tspan x="${tx}" dy="${index ? lineStep : 0}">${xml(row)}</tspan>`).join('');
      // Mirror the canvas text gradient rect (gradientForRect call in
      // drawStudioLayer): local rect (-w/2, startY, w, max(lineH,totalTextH))
      // with startY = max(-h/2+padY, -totalTextH/2), padY 10/2 (bg pill or
      // not) at export scale 1 — expressed here in page coordinates.
      const textPadY = layer.bgPill && layer.bgPill !== 'none' ? 10 : 2;
      const textGradientBbox = {
        x,
        y: y + h / 2 + Math.max(-h / 2 + textPadY, -totalTextH / 2),
        w,
        h: Math.max(lineStep, totalTextH),
      };
      const textGradient = layer.gradientFill ? buildSvgLinearGradient(layer.gradientFill, `gradient-text-${layer.id}`, textGradientBbox) : null;
      if (textGradient) defs.push(textGradient.def);
      const isHollow = Boolean(layer.hollowFace);
      const hasBgPill = Boolean(layer.bgPill && layer.bgPill !== 'none');
      const color = isHollow ? 'none' : textGradient?.href || xml(layer.color);
      const frontStroke =
        !hasBgPill && ((layer.strokeColor && layer.strokeWidth) || isHollow)
          ? ` stroke="${xml(layer.strokeColor || layer.color || '#ffffff')}" stroke-width="${Math.max(1, (layer.strokeWidth || 1.5) * 2)}" stroke-linejoin="round" paint-order="stroke"`
          : '';
      const depthSteps =
        layer.depth && layer.depth > 0
          ? computeDepthSteps(
              {
                ...layer,
                depthColor: layer.depthColor || shadeColor(layer.color || '#ffffff', -0.55),
              },
              1
            )
          : [];

      if (hasBgPill) {
        const pillColor = xml(resolveTextBgPillColor(layer.bgPill));
        const pillRx = layer.isStickyNote ? 10 : Math.min(h / 2, layer.borderRadius ?? 12);
        const pillStroke =
          layer.strokeColor && layer.strokeWidth
            ? ` stroke="${xml(layer.strokeColor)}" stroke-width="${layer.strokeWidth}"`
            : '';
        nodes.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${pillRx}" fill="${pillColor}" opacity="${opacity}"${pillStroke}${transform}/>`);
      }

      if (layer.textCurve && rows.length === 1) {
        const curveId = `curve-${xml(layer.id)}`;
        const signedRadius = getTextCurveRadius(layer.textCurve, w, fontSize) ?? fontSize;
        const radius = Math.abs(signedRadius);
        const chordY = signedRadius < 0 ? y : y + radius;
        const sweep = signedRadius < 0 ? 0 : 1;
        defs.push(`<path id="${curveId}" d="M ${x} ${chordY} A ${radius} ${radius} 0 0 ${sweep} ${x + w} ${chordY}" fill="none"/>`);
        const curveAttrs = `font-family="${xml(layer.fontFamily || 'sans-serif')}" font-size="${fontSize}" font-weight="${layer.fontWeight || '400'}" font-style="${layer.italic ? 'italic' : 'normal'}" letter-spacing="${layer.letterSpacing || 0}"`;
        depthSteps.forEach((step) => {
          const stepAlpha = (opacity * step.alpha).toFixed(3);
          const stepPaint = step.outlineOnly
            ? `fill="none" stroke="${xml(step.color)}" stroke-width="${(step.strokeWidth || 1.25).toFixed(2)}" stroke-linejoin="round"`
            : `fill="${xml(step.color)}"`;
          nodes.push(`<text ${curveAttrs} ${stepPaint} opacity="${stepAlpha}" transform="${layer.rotation ? `rotate(${layer.rotation} ${x + w / 2} ${y + h / 2}) ` : ''}translate(${step.dx.toFixed(2)} ${step.dy.toFixed(2)})"><textPath href="#${curveId}" startOffset="50%" text-anchor="middle">${xml(rows[0])}</textPath></text>`);
        });
        nodes.push(`<text ${curveAttrs} fill="${color}"${frontStroke} opacity="${opacity}"${transform}><textPath href="#${curveId}" startOffset="50%" text-anchor="middle">${xml(rows[0])}</textPath></text>`);
      } else {
        const textAttrs = `text-anchor="${anchor}" dominant-baseline="middle" font-family="${xml(layer.fontFamily || 'sans-serif')}" font-size="${fontSize}" font-weight="${layer.fontWeight || '400'}" font-style="${layer.italic ? 'italic' : 'normal'}" letter-spacing="${layer.letterSpacing || 0}"`;
        depthSteps.forEach((step) => {
          const stepBody = rows.map((row, index) => `<tspan x="${(tx + step.dx).toFixed(2)}" dy="${index ? lineStep : 0}">${xml(row)}</tspan>`).join('');
          const stepAlpha = (opacity * step.alpha).toFixed(3);
          const stepPaint = step.outlineOnly
            ? `fill="none" stroke="${xml(step.color)}" stroke-width="${(step.strokeWidth || 1.25).toFixed(2)}" stroke-linejoin="round"`
            : `fill="${xml(step.color)}"`;
          nodes.push(`<text x="${(tx + step.dx).toFixed(2)}" y="${(startY + step.dy).toFixed(2)}" ${textAttrs} ${stepPaint} opacity="${stepAlpha}"${transform}>${stepBody}</text>`);
        });
        nodes.push(`<text x="${tx}" y="${startY}" ${textAttrs} fill="${color}"${frontStroke} opacity="${opacity}"${transform}>${body}</text>`);
      }
    } else if (layer.kind === 'element') {
      if (layer.elementType === 'badge') {
        const badgeSvg = await buildBadgeSvgStringWithEmbeddedFonts({
          text: layer.badgeText || layer.name,
          subtext: layer.badgeSubtext,
          color: layer.color,
          styleId: layer.badgeStyleId,
          fontId: layer.badgeFontId,
        });
        const viewBox = badgeSvg.match(/viewBox="([^"]+)"/)?.[1] || '0 0 240 100';
        const inner = badgeSvg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
        nodes.push(`<g opacity="${opacity}"${transform}><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet">${inner}</svg></g>`);
      } else if (layer.elementKind === 'studio-icon' && layer.studioIcon) {
        const iconSvg = buildStudioIconMarkup(
          layer.studioIcon,
          layer.color,
          Math.max(w, h),
          `pf-export-${layer.id}`
        );
        nodes.push(`<g opacity="${opacity}"${transform}>${placeStudioIconMarkup(iconSvg, x, y, w, h)}</g>`);
      } else if (layer.elementKind === 'vector-shape' && layer.shapeSpec) {
        const shapeSvg = buildStudioShapeMarkup(
          layer.shapeSpec,
          {
            color: layer.color,
            gradientFill: layer.gradientFill,
            strokeColor: layer.strokeColor,
            strokeWidth: layer.strokeWidth,
            widthPx: w,
          },
          `pf-export-shape-${layer.id}`
        );
        nodes.push(`<g opacity="${opacity}"${transform}>${placeStudioShapeMarkup(shapeSvg, x, y, w, h)}</g>`);
      } else if (layer.elementKind === 'animated-icon' && layer.animatedIcon) {
        const iconSvg = await resolveAnimatedIconSvgMarkup(
          layer.animatedIcon,
          layer.color || '#0099ff',
          Math.max(64, Math.round(Math.max(w, h))),
          true,
          layer.id
        );
        if (iconSvg) {
          const positioned = iconSvg
            .replace(/\s(width|height|x|y)=["'][^"']*["']/gi, '')
            .replace('<svg', `<svg x="${x}" y="${y}" width="${w}" height="${h}"`);
          nodes.push(`<g opacity="${opacity}"${transform}>${positioned}</g>`);
        }
      } else if (layer.elementKind === 'image' && layer.imageDataUrl) {
        nodes.push(`<image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" href="${xml(layer.imageDataUrl)}" opacity="${opacity}"${transform}/>`);
      } else if (layer.elementKind === 'chart' && layer.chart) {
        const chartSvg = renderChartToSvgString(layer.chart, Math.max(240, w), Math.max(160, h), page.background);
        nodes.push(`<g opacity="${opacity}"${transform}><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${Math.max(240, Math.round(w))} ${Math.max(160, Math.round(h))}">${chartSvg.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg></g>`);
      } else if (layer.elementKind === 'sheet' && layer.sheet) {
        const sheetSvg = renderSheetToSvgString(layer.sheet, Math.max(260, w), Math.max(160, h), page.background);
        nodes.push(`<g opacity="${opacity}"${transform}><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${Math.max(260, Math.round(w))} ${Math.max(160, Math.round(h))}">${sheetSvg.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg></g>`);
      } else if (layer.elementKind === 'form' && layer.form) {
        const formSvg = renderFormToSvg(layer.form, Math.max(280, w), page.background);
        nodes.push(`<g opacity="${opacity}"${transform}><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${formSvg.width} ${formSvg.height}" preserveAspectRatio="xMidYMid meet">${formSvg.svg.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg></g>`);
      } else if (layer.elementKind === 'mockup' && layer.mockup) {
        if (layer.mockup.mode === 'photo' && layer.mockup.basePhotoSrc) {
          const mw = Math.max(240, Math.round(w));
          const mh = Math.max(240, Math.round(h));
          const comp = document.createElement('canvas');
          comp.width = mw;
          comp.height = mh;
          const cctx = comp.getContext('2d');
          const baseImg = await loadImage(layer.mockup.basePhotoSrc);
          if (cctx && baseImg) {
            cctx.drawImage(baseImg, 0, 0, mw, mh);
            if (layer.mockup.screenSrc && layer.mockup.photoQuad?.length === 4) {
              const screenImg = await loadImage(layer.mockup.screenSrc);
              if (screenImg) {
                const srcCanvas = document.createElement('canvas');
                srcCanvas.width = Math.max(200, screenImg.naturalWidth || 600);
                srcCanvas.height = Math.max(200, screenImg.naturalHeight || 600);
                srcCanvas.getContext('2d')?.drawImage(screenImg, 0, 0, srcCanvas.width, srcCanvas.height);
                const warped = renderQuadWarpedCanvas(srcCanvas, layer.mockup.photoQuad, mw, mh, 16);
                cctx.save();
                const blend = layer.mockup.screenBlendMode;
                cctx.globalCompositeOperation = !blend || blend === 'normal' ? 'source-over' : blend;
                cctx.drawImage(warped, 0, 0);
                cctx.restore();
              }
            }
            if (layer.mockup.overlayMaskSrc) {
              const maskImg = await loadImage(layer.mockup.overlayMaskSrc);
              if (maskImg) cctx.drawImage(maskImg, 0, 0, mw, mh);
            }
            nodes.push(`<image x="${x}" y="${y}" width="${w}" height="${h}" href="${comp.toDataURL('image/png')}" opacity="${opacity}"${transform}/>`);
          }
          continue;
        }
        const screenUri = layer.mockup.screenSrc ? await toInlinePngDataUri(layer.mockup.screenSrc) : undefined;
        const mSvg = renderMockupToSvg(layer.mockup, { idSuffix: layer.id, resolvedScreenDataUri: screenUri });
        const tiltX = layer.mockup.tiltX || 0;
        const tiltY = layer.mockup.tiltY || 0;
        if (tiltX !== 0 || tiltY !== 0) {
          const mImg = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(mSvg.svg)}`);
          if (mImg) {
            const flat = document.createElement('canvas');
            flat.width = Math.max(120, Math.round(w));
            flat.height = Math.max(120, Math.round(h));
            flat.getContext('2d')?.drawImage(mImg, 0, 0, flat.width, flat.height);
            const warped = renderPerspectiveWarpedCanvas(flat, tiltX, tiltY);
            const warpedUri = warped.canvas.toDataURL('image/png');
            nodes.push(`<image x="${x - warped.padX}" y="${y - warped.padY}" width="${warped.canvas.width}" height="${warped.canvas.height}" href="${warpedUri}" opacity="${opacity}"${transform}/>`);
          }
        } else {
          nodes.push(`<g opacity="${opacity}"${transform}><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${mSvg.width} ${mSvg.height}" preserveAspectRatio="xMidYMid meet">${mSvg.svg.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg></g>`);
        }
      } else if (layer.elementKind && layer.elementKind !== 'path' && layer.elementKind !== 'stroke') {
        const art = elementArtwork({
          kind: layer.elementKind,
          chart: layer.chart,
          grid: layer.grid,
          form: layer.form,
          sheet: layer.sheet,
          mockup: layer.mockup,
          audio: layer.audio,
        });
        if (art) {
          nodes.push(`<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${art.width} ${art.height}" preserveAspectRatio="xMidYMid meet" opacity="${opacity}">${art.svg}</svg>`);
        }
      } else if (layer.path) {
        nodes.push(`<path d="${xml(layer.path)}" transform="translate(${x} ${y}) scale(${w / 24} ${h / 24})" fill="${fill}" opacity="${opacity}"${transform}/>`);
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs>${defs.join('')}</defs>${nodes.join('')}</svg>`;
  return new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
}

/**
 * Creates a compact multi-page PDF with a high-quality JPEG render for each
 * visible page. Screen PDF (no options): MediaBox at 96dpi sizing, exactly
 * as before. Print PDF (Task 14, `options` supplied): per page at the
 * 300dpi working DPI — trim raster edge-extended by `bleedPx` (default
 * 3mm nominal, 35px ≈ 2.96mm encoded), /TrimBox + /BleedBox set, MediaBox
 * covering bleed (+ slug when marks are on), and crop marks
 * stroked (DeviceRGB black) when `cropMarks` is true. RGB only, no CMYK.
 */
export async function renderStudioPagesToPdfBlob(pages: StudioPage[], width: number, height: number, onProgress?: (complete: number, total: number) => void, options?: { bleedPx?: number; cropMarks?: boolean }): Promise<Blob> {
  const printMode = options !== undefined;
  const bleedPx = printMode ? Math.max(0, Math.round(options?.bleedPx ?? printBleedPx(PRINT_DPI))) : 0;
  const cropMarks = options?.cropMarks ?? false;
  const visible = pages.map((page, index) => ({ page, index })).filter(({ page }) => !page.hidden);
  // Per-page sizes (Task 10): each page renders at its own resolved size
  // and gets its own MediaBox/image dims below. Pages without an override
  // resolve to the passed project size, keeping legacy PDFs identical.
  const pageSizes = visible.map(({ page }) => resolvePageSize(page, { width, height }));
  const images: string[] = [];
  let complete = 0;
  for (let visibleIndex = 0; visibleIndex < visible.length; visibleIndex++) {
    const { page, index } = visible[visibleIndex];
    const size = pageSizes[visibleIndex];
    const canvas = await renderStudioPageToCanvas(page, index, pages.length, size.width, size.height, size.width);
    let exportCanvas = canvas;
    if (printMode && bleedPx > 0) {
      // Edge-extend the trim raster into the bleed (Task 14 review fix):
      // the trim canvas's 1px edge strips and corner pixels stretch into
      // the bleed ring (see bleedExtensionBands), so artwork and gradients
      // continue into the bleed with no white fringe or trim-edge seam;
      // the trim render then draws centred on top. Transparent pages keep
      // the white underlay (their edge pixels carry no colour to extend).
      exportCanvas = document.createElement('canvas');
      exportCanvas.width = canvas.width + bleedPx * 2;
      exportCanvas.height = canvas.height + bleedPx * 2;
      const context = exportCanvas.getContext('2d');
      if (!context) throw new Error('Could not prepare the PDF page.');
      if (page.background === 'transparent') {
        context.fillStyle = '#ffffff'; context.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
      }
      for (const band of bleedExtensionBands(canvas.width, canvas.height, bleedPx)) {
        context.drawImage(canvas, band.sx, band.sy, band.sw, band.sh, band.dx, band.dy, band.dw, band.dh);
      }
      context.drawImage(canvas, bleedPx, bleedPx);
    } else if (page.background === 'transparent') {
      exportCanvas = document.createElement('canvas'); exportCanvas.width = canvas.width; exportCanvas.height = canvas.height;
      const context = exportCanvas.getContext('2d');
      if (!context) throw new Error('Could not prepare the PDF page.');
      context.fillStyle = '#ffffff'; context.fillRect(0, 0, exportCanvas.width, exportCanvas.height); context.drawImage(canvas, 0, 0);
    }
    const blob = await new Promise<Blob | null>((resolve) => exportCanvas.toBlob(resolve, 'image/jpeg', 0.94));
    if (!blob) throw new Error('Could not render a page for PDF export.');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    const step = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += step) binary += String.fromCharCode(...bytes.subarray(offset, offset + step));
    images.push(binary);
    complete += 1;
    onProgress?.(complete, visible.length);
  }
  const objects: string[] = [];
  const pageIds = visible.map((_, i) => 3 + i * 3);
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] >>`;
  const fmtPt = (n: number) => n.toFixed(2);
  const fmtBox = (box: [number, number, number, number]) => `[${box.map(fmtPt).join(' ')}]`;
  visible.forEach((_, i) => {
    const pageId = 3 + i * 3; const imageId = pageId + 1; const contentId = pageId + 2;
    const image = images[i];
    const size = pageSizes[i];
    const pageWidth = size.width * 0.75; const pageHeight = size.height * 0.75;
    let content = `q\n${pageWidth} 0 0 ${pageHeight} 0 0 cm\n/Im0 Do\nQ`;
    let boxes = `/MediaBox [0 0 ${pageWidth} ${pageHeight}]`;
    let imageWidth = size.width;
    let imageHeight = size.height;
    if (printMode) {
      // Per-page print boxes (Task 10 sizes + Task 14 print): MediaBox
      // covers bleed + slug, TrimBox/BleedBox inset within it, the page
      // image placed at the bleed box, marks stroked on top (RGB black).
      const layout = printLayoutInPoints(size.width, size.height, { bleedPx, cropMarks, dpi: PRINT_DPI });
      const bleedW = layout.bleedBox[2] - layout.bleedBox[0];
      const bleedH = layout.bleedBox[3] - layout.bleedBox[1];
      boxes = `/MediaBox ${fmtBox(layout.mediaBox)} /TrimBox ${fmtBox(layout.trimBox)} /BleedBox ${fmtBox(layout.bleedBox)}`;
      content = `q\n${fmtPt(bleedW)} 0 0 ${fmtPt(bleedH)} ${fmtPt(layout.bleedBox[0])} ${fmtPt(layout.bleedBox[1])} cm\n/Im0 Do\nQ`;
      if (layout.segments.length > 0) {
        const strokes = layout.segments
          .map((s) => `${fmtPt(s.x1)} ${fmtPt(s.y1)} m ${fmtPt(s.x2)} ${fmtPt(s.y2)} l`)
          .join('\n');
        content += `\nq\n0 0 0 RG\n0.5 w\n${strokes}\nS\nQ`;
      }
      imageWidth = size.width + bleedPx * 2;
      imageHeight = size.height + bleedPx * 2;
    }
    objects[pageId] = `<< /Type /Page /Parent 2 0 R ${boxes} /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[imageId] = `<< /Type /XObject /Subtype /Image /Width ${imageWidth} /Height ${imageHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n${image}\nendstream`;
    objects[contentId] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });
  let documentText = '%PDF-1.4\n%âãÏÓ\n';
  const offsets = [0];
  for (let id = 1; id < objects.length; id++) { offsets[id] = documentText.length; documentText += `${id} 0 obj\n${objects[id]}\nendobj\n`; }
  const xrefOffset = documentText.length;
  documentText += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) documentText += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  documentText += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  const bytes = Uint8Array.from(documentText, (character) => character.charCodeAt(0) & 0xff);
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return new Blob([buffer], { type: 'application/pdf' });
}

export async function renderStudioPageThumbnail(
  page: StudioPage,
  pageIndex: number,
  totalPages: number,
  width: number,
  height: number,
  maxSide = 320
): Promise<string> {
  // Per-page size (Task 10): thumbnail aspect/base come from the page's
  // resolved size; the passed width/height are the project defaults.
  const size = resolvePageSize(page, { width, height });
  const ratio = size.width / Math.max(1, size.height);
  const thumbW = ratio >= 1 ? maxSide : Math.max(48, Math.round(maxSide * ratio));
  const thumbH = ratio >= 1 ? Math.max(48, Math.round(maxSide / ratio)) : maxSide;
  const canvas = await renderStudioPageToCanvas(page, pageIndex, totalPages, thumbW, thumbH, size.width);
  return canvas.toDataURL('image/png');
}
