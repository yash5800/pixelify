import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import type { StudioLayer, StudioPage } from './studioTypes';
import { encodeFramesToGifBlob } from './studioAnimationMath';
import { containSize, resolvePageSize } from './studioPageSize';
import {
  preloadStudioPageAssets,
  renderStudioPageFrameToCanvas,
  type StudioImageSource,
} from './studioRenderer';

export interface AnimatedExportProgress {
  phase: 'preparing' | 'capturing' | 'encoding';
  complete: number;
  total: number;
}

export interface VideoExportResult {
  blob: Blob;
  extension: 'mp4' | 'webm';
  mimeType: string;
}

export interface DecodedGifTrack {
  frames: { bitmap: ImageBitmap; startMs: number; endMs: number }[];
  totalMs: number;
}

function loadSvgDataUrl(svgMarkup: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
  });
}

function isGifLayer(layer: StudioLayer): boolean {
  if (layer.kind !== 'image') return false;
  if (layer.blob?.type === 'image/gif') return true;
  const target = `${layer.src || ''} ${layer.name || ''}`.toLowerCase();
  return target.includes('.gif') || target.startsWith('data:image/gif');
}

async function decodeGifLayerFrames(layer: StudioLayer): Promise<DecodedGifTrack | null> {
  if (!isGifLayer(layer)) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const Decoder = (globalThis as any).ImageDecoder;
  if (typeof Decoder !== 'function') return null;

  try {
    let buffer: ArrayBuffer | null = null;
    if (layer.blob) {
      buffer = await layer.blob.arrayBuffer();
    } else if (layer.src) {
      const res = await fetch(layer.src);
      if (!res.ok) return null;
      buffer = await res.arrayBuffer();
    }
    if (!buffer) return null;

    const decoder = new Decoder({ data: buffer, type: 'image/gif' });
    await decoder.tracks.ready;
    const track = decoder.tracks.selectedTrack;
    const frameCount = Math.max(1, Math.min(180, track?.frameCount || 1));
    const frames: { bitmap: ImageBitmap; startMs: number; endMs: number }[] = [];
    let cursorMs = 0;

    for (let i = 0; i < frameCount; i++) {
      const result = await decoder.decode({ frameIndex: i });
      const rawDurationUs = Number(result.image?.duration || 80_000);
      const durationMs = Math.max(20, Math.round(rawDurationUs / 1000));
      const bitmap = await createImageBitmap(result.image);
      result.image.close();
      frames.push({ bitmap, startMs: cursorMs, endMs: cursorMs + durationMs });
      cursorMs += durationMs;
    }
    decoder.close?.();
    if (!frames.length) return null;
    return { frames, totalMs: Math.max(100, cursorMs) };
  } catch {
    return null;
  }
}

function sampleGifTrackAt(track: DecodedGifTrack, elapsedMs: number): ImageBitmap {
  const t = elapsedMs % track.totalMs;
  const found = track.frames.find((f) => t >= f.startMs && t < f.endMs);
  return (found || track.frames[track.frames.length - 1]).bitmap;
}

/**
 * Captures the live SVG element for an animated icon (including CSS transitions/keyframes
 * on Kineticons + inline Motion/Lottie/Kubai DOM attributes) as a crisp rasterizable SVG image.
 */
async function snapshotLiveAnimatedIcon(
  layer: StudioLayer,
  sizePx: number
): Promise<HTMLImageElement | null> {
  if (typeof document === 'undefined' || !layer.animatedIcon) return null;
  const liveSvg = document.querySelector(
    `[data-animated-icon-layer="${layer.id}"] svg`
  ) as SVGSVGElement | null;
  if (!liveSvg) return null;

  const clone = liveSvg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(sizePx));
  clone.setAttribute('height', String(sizePx));

  const srcEls = liveSvg.querySelectorAll<SVGElement>('path, circle, rect, line, polyline, polygon, g, [data-p]');
  const dstEls = clone.querySelectorAll<SVGElement>('path, circle, rect, line, polyline, polygon, g, [data-p]');
  for (let i = 0; i < srcEls.length && i < dstEls.length; i++) {
    const cs = window.getComputedStyle(srcEls[i]);
    const dst = dstEls[i];
    // Capture live SMIL animations (e.g. Meteocons <animateTransform>) via SVGTransformList.animVal
    const svgGraf = srcEls[i] as unknown as SVGGraphicsElement;
    if (svgGraf.transform && svgGraf.transform.animVal && svgGraf.transform.animVal.numberOfItems > 0) {
      try {
        const consolidated = svgGraf.transform.animVal.consolidate();
        if (consolidated) {
          const m = consolidated.matrix;
          dst.setAttribute('transform', `matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e} ${m.f})`);
        }
      } catch {
        // fallback to computed transform
      }
    }
    if (cs.transform && cs.transform !== 'none') {
      dst.style.transform = cs.transform;
      dst.style.transformOrigin = cs.transformOrigin;
      dst.style.transformBox = cs.transformBox || 'fill-box';
    }
    if (cs.opacity && cs.opacity !== '1') dst.style.opacity = cs.opacity;
    if (cs.strokeDasharray && cs.strokeDasharray !== 'none') {
      dst.style.strokeDasharray = cs.strokeDasharray;
    }
    if (cs.strokeDashoffset && cs.strokeDashoffset !== '0px') {
      dst.style.strokeDashoffset = cs.strokeDashoffset;
    }
    if (cs.clipPath && cs.clipPath !== 'none') dst.style.clipPath = cs.clipPath;
  }

  // Strip live SMIL <animate> tags from frozen frame snapshots so matrix transforms apply cleanly
  clone.querySelectorAll('animate, animateTransform, animateMotion').forEach((n) => n.remove());

  let markup = clone.outerHTML.replace(/currentColor/g, layer.color || '#0099ff');
  if (layer.animatedIcon.source === 'kineticons') {
    const extraTone = layer.animatedIcon.secondaryColor
      ? `.ki-tone{fill:${layer.animatedIcon.secondaryColor}!important;fill-opacity:0.36!important;}`
      : `.ki-tone{fill:${layer.color || '#0099ff'};fill-opacity:0.18;stroke:none;}`;
    markup = markup.replace('<svg', `<svg`).replace('>', `><style>${extraTone}</style>`);
  }
  return loadSvgDataUrl(markup);
}

export { encodeFramesToGifBlob } from './studioAnimationMath';

interface AnimationExportTimeline {
  segments: { page: StudioPage; pageIndex: number; durationMs: number }[];
  totalDurationMs: number;
  exportW: number;
  exportH: number;
  /** Resolved size of the basis (first visible) page; segments matching it render direct with no padding. */
  basisWidth: number;
  basisHeight: number;
}

function buildAnimationTimeline(
  pages: StudioPage[],
  width: number,
  height: number,
  maxSide: number,
  evenDims: boolean
): AnimationExportTimeline {
  const visible = pages
    .map((page, pageIndex) => ({ page, pageIndex }))
    .filter(({ page }) => !page.hidden);
  if (!visible.length) {
    throw new Error('No visible pages available to export.');
  }

  // GIF/video frames share one canvas, so a mixed-size deck cannot vary
  // dims per page (Task 10): the frame size follows the first visible
  // page's resolved size, each segment renders with its own page width
  // as the font-scale base, and off-basis segments are contain-fit
  // (aspect-preserved, padded — never stretched) onto the frame in
  // runFrameCaptureLoop. With no per-page overrides the basis is the
  // passed project size and every segment is basis-sized, identical
  // to the pre-Task-10 behavior.
  const basis = resolvePageSize(visible[0].page, { width, height });
  width = basis.width;
  height = basis.height;

  const ratio = Math.min(1, maxSide / Math.max(width, height));
  let exportW = Math.max(16, Math.round(width * ratio));
  let exportH = Math.max(16, Math.round(height * ratio));
  if (evenDims) {
    exportW = Math.max(16, exportW & ~1);
    exportH = Math.max(16, exportH & ~1);
  }

  if (visible.length === 1) {
    const durationMs = Math.max(2000, Math.min(6000, Math.round((visible[0].page.durationSec || 3) * 1000)));
    return {
      segments: [{ ...visible[0], durationMs }],
      totalDurationMs: durationMs,
      exportW,
      exportH,
      basisWidth: width,
      basisHeight: height,
    };
  }

  const maxTotalMs = 15_000;
  let remaining = maxTotalMs;
  const segments: { page: StudioPage; pageIndex: number; durationMs: number }[] = [];
  for (const item of visible) {
    if (remaining <= 0) break;
    const d = Math.min(remaining, Math.max(1200, Math.round((item.page.durationSec || 3) * 1000)));
    segments.push({ ...item, durationMs: d });
    remaining -= d;
  }
  const totalDurationMs = segments.reduce((sum, s) => sum + s.durationMs, 0);
  return { segments, totalDurationMs, exportW, exportH, basisWidth: width, basisHeight: height };
}

function waitAnimationStep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    // requestAnimationFrame is suspended while the tab is hidden or the
    // browser is minimized, so gating frame capture on it freezes the
    // export until the tab is visible again. Skip the pacing wait while
    // hidden (live-icon CSS timelines are frozen then anyway, so waiting
    // cannot advance them) and keep a timer fallback for a tab that
    // hides mid-wait.
    if (typeof document !== 'undefined' && document.hidden) {
      finish();
      return;
    }
    window.setTimeout(() => {
      if (ms <= 0 || (typeof document !== 'undefined' && document.hidden)) {
        finish();
        return;
      }
      window.requestAnimationFrame(() => finish());
      window.setTimeout(finish, 50);
    }, ms);
  });
}

async function runFrameCaptureLoop(
  timeline: AnimationExportTimeline,
  totalPages: number,
  projectSize: { width: number; height: number },
  fps: number,
  forceOpaqueBg: boolean,
  onProgress: ((p: AnimatedExportProgress) => void) | undefined,
  onFrame: (canvas: HTMLCanvasElement, frameIndex: number, timestampMs: number) => Promise<void>
) {
  onProgress?.({ phase: 'preparing', complete: 0, total: 1 });

  const canvas = document.createElement('canvas');
  canvas.width = timeline.exportW;
  canvas.height = timeline.exportH;
  canvas.getContext('2d', { willReadFrequently: true });
  // Off-basis segments render here at their own aspect, then composite
  // contain-fit onto the shared frame (see below).
  const segmentCanvas = document.createElement('canvas');

  const pageAssets = new Map<number, Map<string, StudioImageSource>>();
  const gifTracks = new Map<string, DecodedGifTrack>();

  try {
    for (const seg of timeline.segments) {
      const assets = await preloadStudioPageAssets(seg.page, timeline.exportW, timeline.exportH);
      pageAssets.set(seg.pageIndex, assets);
      for (const layer of seg.page.layers) {
        if (layer.visible !== false && isGifLayer(layer) && !gifTracks.has(layer.id)) {
          const decoded = await decodeGifLayerFrames(layer);
          if (decoded) gifTracks.set(layer.id, decoded);
        }
      }
    }

    const totalFrames = Math.max(2, Math.round((timeline.totalDurationMs / 1000) * fps));
    const frameIntervalMs = 1000 / fps;

    // Determine whether we need real-time stepping to capture live CSS/Lottie/Motion icon frames
    const hasLiveIcons = timeline.segments.some((seg) =>
      seg.page.layers.some(
        (l) => l.visible !== false && l.elementKind === 'animated-icon' && l.animatedIcon?.trigger === 'loop'
      )
    );

    let segIdx = 0;
    let segStartMs = 0;

    for (let f = 0; f < totalFrames; f++) {
      const globalMs = Math.round(f * frameIntervalMs);
      while (
        segIdx < timeline.segments.length - 1 &&
        globalMs >= segStartMs + timeline.segments[segIdx].durationMs
      ) {
        segStartMs += timeline.segments[segIdx].durationMs;
        segIdx += 1;
      }

      const activeSeg = timeline.segments[segIdx];
      const localMs = Math.max(0, globalMs - segStartMs);
      const baseMap = pageAssets.get(activeSeg.pageIndex) || new Map<string, StudioImageSource>();
      const overrides = new Map<string, StudioImageSource>();

      for (const layer of activeSeg.page.layers) {
        if (layer.visible === false) continue;
        const gifTrack = gifTracks.get(layer.id);
        if (gifTrack) {
          overrides.set(layer.id, sampleGifTrackAt(gifTrack, localMs));
        } else if (layer.elementKind === 'animated-icon' && layer.animatedIcon) {
          const iconPx = Math.max(
            64,
            Math.round(Math.max(layer.w * timeline.exportW, layer.h * timeline.exportH))
          );
          const snap = await snapshotLiveAnimatedIcon(layer, iconPx);
          if (snap) overrides.set(layer.id, snap);
        }
      }

      const pageForFrame =
        forceOpaqueBg && activeSeg.page.background === 'transparent'
          ? { ...activeSeg.page, background: '#ffffff' }
          : activeSeg.page;

      // Per-segment font-scale base = the page's own resolved width
      // (Task 10); equals the project width for pages without overrides.
      const segmentSize = resolvePageSize(activeSeg.page, projectSize);
      const segmentBase = segmentSize.width;
      if (segmentSize.width === timeline.basisWidth && segmentSize.height === timeline.basisHeight) {
        // Basis-sized segment (every segment of a uniform deck): render
        // direct onto the shared frame exactly as before.
        await renderStudioPageFrameToCanvas(
          canvas,
          pageForFrame,
          activeSeg.pageIndex,
          totalPages,
          segmentBase,
          baseMap,
          { elapsedMs: localMs, overrideImages: overrides }
        );
      } else {
        // Mixed-size deck: contain-fit this segment at its own aspect
        // onto the shared frame — never stretch. Padding uses the page
        // background when it is a plain color, white for opaque video,
        // otherwise transparent (GIF keeps transparency).
        const fitted = containSize(segmentSize, { width: timeline.exportW, height: timeline.exportH });
        segmentCanvas.width = fitted.width;
        segmentCanvas.height = fitted.height;
        await renderStudioPageFrameToCanvas(
          segmentCanvas,
          pageForFrame,
          activeSeg.pageIndex,
          totalPages,
          segmentBase,
          baseMap,
          { elapsedMs: localMs, overrideImages: overrides }
        );
        const mainCtx = canvas.getContext('2d');
        if (!mainCtx) throw new Error('Canvas 2D context unavailable for animation export.');
        mainCtx.save();
        mainCtx.clearRect(0, 0, canvas.width, canvas.height);
        const pageBg = (pageForFrame.background || '').trim();
        if (pageBg && pageBg !== 'transparent' && (/^#[0-9a-f]{3,8}$/i.test(pageBg) || /^[a-z]+$/i.test(pageBg))) {
          mainCtx.fillStyle = pageBg;
          mainCtx.fillRect(0, 0, canvas.width, canvas.height);
        } else if (forceOpaqueBg) {
          mainCtx.fillStyle = '#ffffff';
          mainCtx.fillRect(0, 0, canvas.width, canvas.height);
        }
        mainCtx.drawImage(
          segmentCanvas,
          Math.round((canvas.width - fitted.width) / 2),
          Math.round((canvas.height - fitted.height) / 2)
        );
        mainCtx.restore();
      }

      await onFrame(canvas, f, globalMs);
      onProgress?.({ phase: 'capturing', complete: f + 1, total: totalFrames });

      if (f < totalFrames - 1) {
        await waitAnimationStep(hasLiveIcons ? Math.round(frameIntervalMs) : 0);
      }
    }
  } finally {
    for (const track of gifTracks.values()) {
      for (const fr of track.frames) {
        fr.bitmap.close();
      }
    }
  }
}

export async function exportStudioPagesToGifBlob(
  pages: StudioPage[],
  width: number,
  height: number,
  onProgress?: (p: AnimatedExportProgress) => void
): Promise<Blob> {
  const fps = 15;
  const delayMs = Math.round(1000 / fps);
  const timeline = buildAnimationTimeline(pages, width, height, 720, false);
  const transparent = timeline.segments.every((s) => s.page.background === 'transparent');
  const captured: { rgba: Uint8ClampedArray; delayMs: number }[] = [];

  await runFrameCaptureLoop(
    timeline,
    pages.length,
    { width, height },
    fps,
    false,
    onProgress,
    async (canvas) => {
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      captured.push({ rgba: new Uint8ClampedArray(imgData.data), delayMs });
    }
  );

  onProgress?.({ phase: 'encoding', complete: 0, total: 1 });
  const blob = encodeFramesToGifBlob(captured, timeline.exportW, timeline.exportH, transparent);
  onProgress?.({ phase: 'encoding', complete: 1, total: 1 });
  return blob;
}

async function resolveSupportedH264Codec(width: number, height: number, fps: number): Promise<string | null> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const VE = (globalThis as any).VideoEncoder;
  if (typeof VE !== 'function' || typeof VideoFrame === 'undefined') return null;

  for (const codec of ['avc1.42001E', 'avc1.4D401F', 'avc1.640028']) {
    try {
      const res = await VE.isConfigSupported({
        codec,
        width,
        height,
        bitrate: 4_000_000,
        framerate: fps,
      });
      if (res?.supported) return codec;
    } catch {
      // try next profile
    }
  }
  return null;
}

export async function exportStudioPagesToVideoBlob(
  pages: StudioPage[],
  width: number,
  height: number,
  onProgress?: (p: AnimatedExportProgress) => void
): Promise<VideoExportResult> {
  const fps = 30;
  const timeline = buildAnimationTimeline(pages, width, height, 1280, true);
  const codec = await resolveSupportedH264Codec(timeline.exportW, timeline.exportH, fps);

  if (codec && typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined') {
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: {
        codec: 'avc',
        width: timeline.exportW,
        height: timeline.exportH,
        frameRate: fps,
      },
      fastStart: 'in-memory',
    });

    let encoderError: Error | null = null;
    const encoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });
    encoder.configure({
      codec,
      width: timeline.exportW,
      height: timeline.exportH,
      bitrate: 4_000_000,
      framerate: fps,
    });

    const frameDurationUs = Math.round(1_000_000 / fps);
    await runFrameCaptureLoop(
      timeline,
      pages.length,
      { width, height },
      fps,
      true,
      onProgress,
      async (canvas, frameIndex) => {
        if (encoderError) throw encoderError;
        const vf = new VideoFrame(canvas, {
          timestamp: frameIndex * frameDurationUs,
          duration: frameDurationUs,
        });
        encoder.encode(vf, { keyFrame: frameIndex % 30 === 0 });
        vf.close();
      }
    );

    onProgress?.({ phase: 'encoding', complete: 0, total: 1 });
    await encoder.flush();
    encoder.close();
    if (encoderError) throw encoderError;
    muxer.finalize();
    onProgress?.({ phase: 'encoding', complete: 1, total: 1 });

    return {
      blob: new Blob([target.buffer], { type: 'video/mp4' }),
      extension: 'mp4',
      mimeType: 'video/mp4',
    };
  }

  // Fallback for browsers without WebCodecs H.264 VideoEncoder
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Video export requires WebCodecs or MediaRecorder in a modern browser.');
  }
  const streamCanvas = document.createElement('canvas');
  streamCanvas.width = timeline.exportW;
  streamCanvas.height = timeline.exportH;
  const sCtx = streamCanvas.getContext('2d');
  if (!sCtx) throw new Error('Canvas 2D context unavailable for video export.');

  const mime = MediaRecorder.isTypeSupported('video/mp4')
    ? 'video/mp4'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
  const extension: 'mp4' | 'webm' = mime.startsWith('video/mp4') ? 'mp4' : 'webm';
  const stream = streamCanvas.captureStream(fps);
  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const donePromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mime }));
  });
  recorder.start();

  await runFrameCaptureLoop(
    timeline,
    pages.length,
    { width, height },
    fps,
    true,
    onProgress,
    async (frameCanvas) => {
      sCtx.clearRect(0, 0, streamCanvas.width, streamCanvas.height);
      sCtx.drawImage(frameCanvas, 0, 0);
    }
  );

  recorder.stop();
  const blob = await donePromise;
  return { blob, extension, mimeType: mime };
}
