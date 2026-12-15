'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  Download,
  Eye,
  Info,
  Pencil,
  Redo2,
  Trash2,
  Undo2,
  Wand2,
} from 'lucide-react';
import { AI_ACCEPTED_TYPES, AI_TOOLS } from '@/lib/aiTools';
import { useAiTool } from '@/hooks/useAiTool';
import { useAiJobs } from '@/hooks/useAiJobs';
import { useWorkspaceHandoff } from '@/hooks/useWorkspaceHandoff';
import { useApp } from '@/components/AppProvider';
import { RailSection } from '@/components/ai/RailSection';
import AiStudioUpload from '@/components/ai/AiStudioUpload';
import ImageStage from '@/components/ai/ImageStage';
import CompareSlider from '@/components/ai/CompareSlider';
import AiGenerationOverlay from '@/components/ai/AiGenerationOverlay';
import ErrorNote from '@/components/ai/ErrorNote';
import AiWorkspaceFrame from '@/components/ai/AiWorkspaceFrame';
import AiActionBar from '@/components/ai/AiActionBar';
import { useHeadlineCycle } from '@/components/ai/landing/useHeadlineCycle';
import {
  runObjectRemover,
  PipelineError,
  type PipelineOutput,
  type VectorMaskInput,
} from '@/utils/ai/pipelines';
import {
  downloadCanvas,
  downloadFileExtension,
  fileBaseName,
  type ImageDownloadFormat,
  type Rect,
} from '@/utils/ai/image';
import { createAiProgressTicker, type AiProgressTicker } from '@/utils/ai/progress';
import { playSuccessChime, primeAudio } from '@/utils/notifications';
import { awardPoint } from '@/lib/visitor';

const MASK_COLOR = '#0099ff';
const SPARK_CLIP =
  'polygon(50% 0%, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0% 50%, 39% 39%)';
const DEFAULT_BRUSH_SIZE = 36;

interface StrokePoint {
  x: number;
  y: number;
}

interface Stroke {
  /** Brush diameter in source-image pixels. */
  size: number;
  points: StrokePoint[];
}

function configureStroke(ctx: CanvasRenderingContext2D, stroke: Stroke): void {
  ctx.strokeStyle = MASK_COLOR;
  ctx.fillStyle = MASK_COLOR;
  ctx.lineWidth = stroke.size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

function paintStroke(ctx: CanvasRenderingContext2D, stroke: Stroke): void {
  ctx.save();
  configureStroke(ctx, stroke);
  if (stroke.points.length === 1) {
    const point = stroke.points[0];
    ctx.beginPath();
    ctx.arc(point.x, point.y, stroke.size / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let index = 1; index < stroke.points.length; index++) {
      ctx.lineTo(stroke.points[index].x, stroke.points[index].y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function paintSegment(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  from: StrokePoint,
  to: StrokePoint
): void {
  ctx.save();
  configureStroke(ctx, stroke);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.restore();
}

function paintCropMask(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  rect: Rect
): void {
  ctx.save();
  ctx.translate(-rect.x, -rect.y);
  for (const stroke of strokes) paintStroke(ctx, stroke);
  ctx.restore();
}

function buildVectorMask(
  width: number,
  height: number,
  strokes: Stroke[]
): VectorMaskInput {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let hasPoints = false;

  for (const stroke of strokes) {
    const pad = Math.ceil(stroke.size / 2) + 1;
    for (const point of stroke.points) {
      hasPoints = true;
      minX = Math.min(minX, Math.floor(point.x - pad));
      minY = Math.min(minY, Math.floor(point.y - pad));
      maxX = Math.max(maxX, Math.ceil(point.x + pad));
      maxY = Math.max(maxY, Math.ceil(point.y + pad));
    }
  }

  minX = Math.max(0, minX);
  minY = Math.max(0, minY);
  maxX = Math.min(width - 1, maxX);
  maxY = Math.min(height - 1, maxY);

  const valid = hasPoints && maxX >= minX && maxY >= minY;
  return {
    width,
    height,
    count: valid ? 1 : 0,
    bbox: valid
      ? { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 }
      : null,
    paintCrop: (ctx, rect) => paintCropMask(ctx, strokes, rect),
  };
}

/** "Object gone." brush-erases letter by letter, then restores; line 2 never moves. */
function ObjectHeadline() {
  const cycle = useHeadlineCycle(2600 + 4200);
  let letterIndex = 0;
  const eraseWord = (word: string) => (
    <span className="pxup-color-title-word">
      {Array.from(word).map((letter) => {
        const i = letterIndex++;
        return (
          <span
            key={i}
            className="pxup-erase-letter"
            style={{ '--pxup-letter-delay': `${i * 70}ms` } as CSSProperties}
          >
            {letter}
          </span>
        );
      })}
    </span>
  );
  return (
    <span key={cycle}>
      {eraseWord('Object')}{' '}
      {eraseWord('gone.')}
      <br />
      Photo intact.
    </span>
  );
}

/**
 * Eren Model object remover.
 *
 * Masks are stored as vector strokes per job so switching images, undo and
 * memory stay cheap; a source-resolution mask canvas is only rasterized right
 * before inference. This also keeps each image's work intact while the user
 * moves through the filmstrip.
 */
interface ObjectRemoverWorkspaceProps {
  initialFile?: File;
  onApplyToCanvas?: (result: Blob) => void | Promise<void>;
  inlineMode?: boolean;
  landing?: ReactNode;
}

export default function ObjectRemoverWorkspace({ initialFile, onApplyToCanvas, inlineMode, landing }: ObjectRemoverWorkspaceProps = {}) {
  const meta = AI_TOOLS.objectRemover;
  const { addToast, setAiWorkspaceEditing } = useApp();
  const {
    jobs,
    selectedId,
    activeJob,
    loading,
    addFiles,
    updateJob,
    removeJob,
    selectJob,
  } = useAiJobs<PipelineOutput, Record<string, never>>({
    storeKey: 'objectRemover',
    maxSide: meta.maxSourceSide,
    maxFileMB: meta.maxFileMB,
    createSettings: () => ({}),
  });
  const { state, prewarm, run } = useAiTool(meta.model);

  // Pre-warm Eren Model on mount so download/compilation finishes in the
  // background while the user paints the removal mask.
  useEffect(() => { prewarm(); }, [prewarm]);

  // Latest model state for the progress ticker's pause check. A ref keeps the
  // run callback stable while the download emits bytes every frame.
  const stateRef = useRef(state);
  stateRef.current = state;

  const imageRef = useRef<HTMLImageElement>(null);
  const maskRef = useRef<HTMLCanvasElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const sparkLayerRef = useRef<HTMLDivElement>(null);
  const lastSparkPointRef = useRef<StrokePoint | null>(null);
  const reduceMotionRef = useRef(false);
  const strokesByJobRef = useRef<Map<string, Stroke[]>>(new Map());
  const redoByJobRef = useRef<Map<string, Stroke[]>>(new Map());
  const activeStrokeRef = useRef<Stroke | null>(null);
  const drawingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const progressRef = useRef<AiProgressTicker | null>(null);

  const [brushSize, setBrushSize] = useState(DEFAULT_BRUSH_SIZE);
  const [strokeVersion, setStrokeVersion] = useState(0);
  const [editingJobs, setEditingJobs] = useState<Set<string>>(new Set());

  const bumpStrokes = useCallback(() => {
    setStrokeVersion((version) => version + 1);
  }, []);

  const strokesFor = useCallback((jobId: string): Stroke[] => {
    const existing = strokesByJobRef.current.get(jobId);
    if (existing) return existing;
    const next: Stroke[] = [];
    strokesByJobRef.current.set(jobId, next);
    return next;
  }, []);

  const redoFor = useCallback((jobId: string): Stroke[] => {
    const existing = redoByJobRef.current.get(jobId);
    if (existing) return existing;
    const next: Stroke[] = [];
    redoByJobRef.current.set(jobId, next);
    return next;
  }, []);

  const activeStrokes = activeJob
    ? strokesByJobRef.current.get(activeJob.id) ?? []
    : [];
  const hasMask = activeStrokes.length > 0;
  const strokeCount = activeStrokes.length;
  const redoCount = activeJob
    ? redoByJobRef.current.get(activeJob.id)?.length ?? 0
    : 0;
  const isEditing = activeJob ? editingJobs.has(activeJob.id) : false;

  const processing = activeJob?.status === 'processing';
  const anyProcessing = jobs.some((job) => job.status === 'processing');
  const otherProcessing = anyProcessing && !processing;
  const hasResult = Boolean(activeJob?.result);

  // Hide the shared navbar only while an image is open (not on the landing).
  const hasActiveJob = Boolean(activeJob);
  useEffect(() => {
    if (inlineMode) return;
    setAiWorkspaceEditing(hasActiveJob);
    return () => setAiWorkspaceEditing(false);
  }, [hasActiveJob, inlineMode, setAiWorkspaceEditing]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  // Decorative sparks are skipped entirely for reduced-motion users.
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    reduceMotionRef.current = query.matches;
    const sync = (event: MediaQueryListEvent) => {
      reduceMotionRef.current = event.matches;
    };
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  /**
   * The on-screen mask canvas is display-only; repaint it from the active
   * job's strokes whenever the selection or editing mode changes. A fresh
   * canvas is mounted when the editor replaces the compare view.
   */
  useEffect(() => {
    const canvas = maskRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!activeJob) return;
    const strokes = strokesByJobRef.current.get(activeJob.id);
    if (!strokes) return;
    for (const stroke of strokes) paintStroke(ctx, stroke);
  }, [activeJob?.id, activeJob?.source.url, isEditing, strokeVersion]);

  const handleAddFiles = useCallback(
    (files: FileList | File[]) => {
      void addFiles(files).then(({ ids, errors }) => {
        for (const message of errors) addToast('error', message);
        const first = ids[0];
        if (first) selectJob(first);
      });
    },
    [addFiles, addToast, selectJob]
  );

  // Picks up an image sent from another workspace (URL handoff token).
  useWorkspaceHandoff((file) => handleAddFiles([file]));

  useEffect(() => {
    if (initialFile) handleAddFiles([initialFile]);
  }, [initialFile, handleAddFiles]);

  const handleRemoveJob = useCallback(
    (id: string) => {
      const job = jobs.find((entry) => entry.id === id);
      if (job?.status === 'processing') {
        addToast('info', 'Wait for this run to finish before removing it.');
        return;
      }
      strokesByJobRef.current.delete(id);
      redoByJobRef.current.delete(id);
      setEditingJobs((previous) => {
        if (!previous.has(id)) return previous;
        const next = new Set(previous);
        next.delete(id);
        return next;
      });
      removeJob(id);
      bumpStrokes();
    },
    [jobs, removeJob, addToast, bumpStrokes]
  );

  const toSource = useCallback(
    (clientX: number, clientY: number): StrokePoint | null => {
      const image = imageRef.current;
      if (!image || !activeJob) return null;
      const rect = image.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      return {
        x: Math.min(
          activeJob.source.width,
          Math.max(
            0,
            ((clientX - rect.left) / rect.width) * activeJob.source.width
          )
        ),
        y: Math.min(
          activeJob.source.height,
          Math.max(
            0,
            ((clientY - rect.top) / rect.height) * activeJob.source.height
          )
        ),
      };
    },
    [activeJob]
  );

  const updateCursor = useCallback(
    (clientX: number, clientY: number) => {
      const image = imageRef.current;
      const cursor = cursorRef.current;
      if (!image || !cursor) return null;
      const rect = image.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      // The brush cursor lives inside the zoomed stage, so its offset and size
      // must be expressed in unscaled stage pixels to stay under the pointer.
      const zoom =
        Number(
          image
            .closest('[data-stage-zoom]')
            ?.getAttribute('data-stage-zoom')
        ) || 1;
      const diameter = Math.max(6, brushSize) / zoom;
      cursor.style.width = `${diameter}px`;
      cursor.style.height = `${diameter}px`;
      cursor.style.borderWidth = `${2 / zoom}px`;
      cursor.style.left = `${(clientX - rect.left) / zoom}px`;
      cursor.style.top = `${(clientY - rect.top) / zoom}px`;
      cursor.style.opacity = '1';
      return {
        x: (clientX - rect.left) / zoom,
        y: (clientY - rect.top) / zoom,
        scale: zoom,
      };
    },
    [brushSize]
  );

  const hideCursor = useCallback(() => {
    if (cursorRef.current) cursorRef.current.style.opacity = '0';
  }, []);

  /**
   * Golden sparks are a paint-time flourish that lives in its own overlay, so
   * the mask canvas stays inference-only. Elements are created imperatively
   * (pointer moves outpace React renders) and remove themselves on animation
   * end. Sizes and drift are divided by the stage zoom so the effect keeps a
   * constant screen size while the image is zoomed.
   */
  const spawnSpark = useCallback((x: number, y: number, scale: number) => {
    const layer = sparkLayerRef.current;
    if (!layer || reduceMotionRef.current) return;
    if (layer.childElementCount >= 28) return;

    const dot = Math.random() < 0.25;
    const size =
      (dot ? 3 + Math.random() * 3 : 5.5 + Math.random() * 5) / scale;
    const drift = (10 + Math.random() * 24) / scale;
    const angle = Math.random() * Math.PI * 2;
    const spark = document.createElement('span');
    spark.className = 'ai-brush-spark';
    spark.setAttribute('aria-hidden', 'true');
    spark.style.left = `${x}px`;
    spark.style.top = `${y}px`;
    spark.style.width = `${size}px`;
    spark.style.height = `${size}px`;
    spark.style.borderRadius = dot ? '9999px' : '2px';
    spark.style.clipPath = dot ? 'none' : SPARK_CLIP;
    spark.style.animationDuration = `${520 + Math.random() * 320}ms`;
    spark.style.setProperty('--spark-dx', `${Math.cos(angle) * drift}px`);
    // Bias the drift upward so the dust lifts off the stroke.
    spark.style.setProperty(
      '--spark-dy',
      `${Math.sin(angle) * drift - 10 / scale}px`
    );
    spark.style.setProperty(
      '--spark-rot',
      `${(Math.random() - 0.5) * 260}deg`
    );
    spark.addEventListener('animationend', () => spark.remove(), {
      once: true,
    });
    layer.appendChild(spark);
  }, []);

  /** Emit sparks along the pointer segment, capped by screen distance. */
  const emitSparks = useCallback(
    (x: number, y: number, scale: number) => {
      const last = lastSparkPointRef.current;
      if (!last) {
        lastSparkPointRef.current = { x, y };
        spawnSpark(x, y, scale);
        return;
      }
      const dx = x - last.x;
      const dy = y - last.y;
      const distance = Math.hypot(dx, dy) * scale;
      if (distance < 10) return;
      lastSparkPointRef.current = { x, y };
      const steps = Math.min(4, Math.max(1, Math.round(distance / 18)));
      for (let step = 1; step <= steps; step += 1) {
        const t = step / steps;
        spawnSpark(last.x + dx * t, last.y + dy * t, scale);
      }
    },
    [spawnSpark]
  );

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!activeJob || processing || (activeJob.result && !isEditing)) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const point = toSource(event.clientX, event.clientY);
      const image = imageRef.current;
      if (!point || !image) return;
      const rect = image.getBoundingClientRect();
      const scale = rect.width / activeJob.source.width;
      if (scale <= 0) return;

      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      drawingRef.current = true;

      const stroke: Stroke = {
        size: Math.max(1, brushSize / scale),
        points: [point],
      };
      activeStrokeRef.current = stroke;
      strokesFor(activeJob.id).push(stroke);
      // A fresh stroke invalidates the redo branch.
      redoByJobRef.current.delete(activeJob.id);
      bumpStrokes();

      const ctx = maskRef.current?.getContext('2d');
      if (ctx) paintStroke(ctx, stroke);

      const cursorPos = updateCursor(event.clientX, event.clientY);
      lastSparkPointRef.current = null;
      if (cursorPos) emitSparks(cursorPos.x, cursorPos.y, cursorPos.scale);
    },
    [
      activeJob,
      processing,
      isEditing,
      toSource,
      brushSize,
      strokesFor,
      bumpStrokes,
      updateCursor,
      emitSparks,
    ]
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const cursorPos = updateCursor(event.clientX, event.clientY);
      if (!drawingRef.current) return;
      if (cursorPos) emitSparks(cursorPos.x, cursorPos.y, cursorPos.scale);
      const stroke = activeStrokeRef.current;
      if (!stroke) return;
      const point = toSource(event.clientX, event.clientY);
      if (!point) return;
      const previous = stroke.points[stroke.points.length - 1];
      const dx = point.x - previous.x;
      const dy = point.y - previous.y;
      if (dx * dx + dy * dy < 1.5) return;
      stroke.points.push(point);
      const ctx = maskRef.current?.getContext('2d');
      if (ctx) paintSegment(ctx, stroke, previous, point);
    },
    [toSource, updateCursor, emitSparks]
  );

  const endStroke = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    activeStrokeRef.current = null;
    lastSparkPointRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* capture may already be released */
    }
  }, []);

  const undo = useCallback(() => {
    if (!activeJob || processing) return;
    const strokes = strokesFor(activeJob.id);
    if (strokes.length === 0) return;
    const removed = strokes.pop();
    if (removed) redoFor(activeJob.id).push(removed);
    bumpStrokes();
    updateJob(activeJob.id, {
      status: activeJob.result ? 'completed' : 'idle',
      error: null,
      errorCode: null,
    });
  }, [activeJob, processing, strokesFor, redoFor, bumpStrokes, updateJob]);

  const redo = useCallback(() => {
    if (!activeJob || processing) return;
    const redoStack = redoByJobRef.current.get(activeJob.id);
    if (!redoStack || redoStack.length === 0) return;
    const restored = redoStack.pop();
    if (restored) strokesFor(activeJob.id).push(restored);
    bumpStrokes();
    updateJob(activeJob.id, {
      status: activeJob.result ? 'completed' : 'idle',
      error: null,
      errorCode: null,
    });
  }, [activeJob, processing, strokesFor, bumpStrokes, updateJob]);

  const clearMask = useCallback(() => {
    if (!activeJob || processing) return;
    strokesByJobRef.current.set(activeJob.id, []);
    // Clear is a fresh start, so the undo and redo branches both reset.
    redoByJobRef.current.delete(activeJob.id);
    bumpStrokes();
    updateJob(activeJob.id, {
      status: activeJob.result ? 'completed' : 'idle',
      error: null,
      errorCode: null,
    });
  }, [activeJob, processing, bumpStrokes, updateJob]);

  const handleReset = useCallback(() => {
    if (processing) return;
    setBrushSize(DEFAULT_BRUSH_SIZE);
  }, [processing]);

  const handleRun = useCallback(() => {
    const job = activeJob;
    if (!job) return;
    if (jobs.some((entry) => entry.status === 'processing')) return;

    const strokes = strokesByJobRef.current.get(job.id) ?? [];
    if (strokes.length === 0) {
      addToast('error', 'Paint over the object you want to remove first.');
      return;
    }

    const mask = buildVectorMask(job.source.width, job.source.height, strokes);
    if (mask.count === 0 || !mask.bbox) {
      addToast('error', 'Paint over the object you want to remove first.');
      return;
    }

    // The click that starts the run unlocks audio for the completion chime.
    primeAudio();

    const controller = new AbortController();
    abortRef.current = controller;

    const progress = createAiProgressTicker(
      (percent, text) => {
        updateJob(job.id, { progress: percent, progressText: text });
      },
      {
        download: () =>
          stateRef.current.phase === 'downloading'
            ? stateRef.current.progress
            : null,
        warming: () => stateRef.current.phase !== 'ready',
      }
    );
    progressRef.current = progress;

    void (async () => {
      updateJob(job.id, {
        status: 'processing',
        progress: 2,
        progressText: 'Preparing the repair area',
        error: null,
        errorCode: null,
      });
      progress.start(2, 'Preparing the repair area');

      try {
        const output = await runObjectRemover(
          job.source.canvas,
          mask,
          run,
          (percent, text) => {
            progress.report(percent, text);
          },
          controller.signal
        );
        progress.stop();
        updateJob(job.id, {
          status: 'completed',
          result: output,
          progress: 100,
          progressText: 'Object removed',
          error: null,
          errorCode: null,
        });
        void awardPoint('object_removal', window.crypto.randomUUID());
        setEditingJobs((previous) => {
          if (!previous.has(job.id)) return previous;
          const next = new Set(previous);
          next.delete(job.id);
          return next;
        });
        addToast('success', 'Object removed.');
        playSuccessChime();
      } catch (runError) {
        progress.stop();
        if ((runError as { name?: string })?.name === 'AbortError') {
          updateJob(job.id, (current) => ({
            status: current.result ? 'completed' : 'idle',
            progress: 0,
            progressText: '',
            error: null,
            errorCode: null,
          }));
          return;
        }
        const message =
          runError instanceof PipelineError || runError instanceof Error
            ? runError.message
            : 'Object removal failed.';
        updateJob(job.id, {
          status: 'error',
          progress: 0,
          progressText: '',
          error: message,
          errorCode: runError instanceof PipelineError ? runError.code : null,
        });
        addToast('error', message);
      } finally {
        progress.stop();
        if (progressRef.current === progress) progressRef.current = null;
        if (abortRef.current === controller) abortRef.current = null;
      }
    })();
  }, [activeJob, jobs, updateJob, run, addToast]);

  const cancelRun = useCallback(() => {
    abortRef.current?.abort();
    progressRef.current?.stop();
    const job = activeJob;
    if (job) {
      updateJob(job.id, (current) => ({
        status: current.result ? 'completed' : 'idle',
        progress: 0,
        progressText: '',
        error: null,
        errorCode: null,
      }));
    }
    addToast('info', 'Cancelled.');
  }, [activeJob, updateJob, addToast]);

  const handleDownload = useCallback(
    (format: ImageDownloadFormat = 'png') => {
      const job = activeJob;
      if (!job?.result) return;
      downloadCanvas(
        job.result.canvas,
        `${fileBaseName(job.source.name)}-${meta.resultSuffix}.${downloadFileExtension(format)}`,
        format
      );
      addToast('success', 'Download started.');
    },
    [activeJob, meta.resultSuffix, addToast]
  );

  const toggleEditing = useCallback(() => {
    const job = activeJob;
    if (!job) return;
    setEditingJobs((previous) => {
      const next = new Set(previous);
      if (next.has(job.id)) next.delete(job.id);
      else next.add(job.id);
      return next;
    });
    updateJob(job.id, {
      status: job.result ? 'completed' : 'idle',
      error: null,
      errorCode: null,
    });
  }, [activeJob, updateJob]);

  /* ----------------------------------------------------------
     EMPTY STATE: upload hero + marketing sections
     ---------------------------------------------------------- */
  if (!activeJob) {
    return (
      <div className="w-full">
        <AiStudioUpload
          title={<ObjectHeadline />}
          lede="Brush over anything you want gone. Pixelify rebuilds the surface underneath, locally, in full resolution."
          leftShot={{
            src: '/object-remover/landing/chair_before.webp',
            alt: 'A yellow armchair in a sunlit living room ready for removal',
            label: 'Yellow armchair',
            badge: 'Marked',
          }}
          rightShot={{
            src: '/object-remover/landing/chair_after.webp',
            alt: 'The same sunlit living room with the yellow armchair removed',
            label: 'Yellow armchair',
            badge: 'Removed',
            check: true,
          }}
          samples={[
            { src: '/object-remover/landing/cone_before.webp', name: 'street cone' },
            { src: '/object-remover/landing/scooter_before.webp', name: 'tokyo scooter' },
            { src: '/object-remover/landing/flatlay_before.webp', name: 'watch flatlay' },
          ]}
          onFile={(file) => handleAddFiles([file])}
          onFiles={handleAddFiles}
          multiple
          accept={AI_ACCEPTED_TYPES}
          isLoading={loading}
          maxSizeMB={meta.maxFileMB}
          trust={['Runs locally', 'Full resolution', 'Free to try']}
        />
        {landing}
      </div>
    );
  }

  const modelPhase = state.phase;
  const modelLoading =
    processing &&
    (modelPhase === 'downloading' ||
      modelPhase === 'preparing' ||
      modelPhase === 'detecting');
  const modelDownloading = processing && modelPhase === 'downloading';
  const overlayProgress = modelLoading ? state.progress : activeJob.progress;
  const overlayTitle = modelDownloading
    ? 'Downloading Eren Model'
    : modelPhase === 'preparing' && processing
      ? 'Preparing Eren Model'
      : activeJob.progressText || 'Removing object';

  // The stage overlay owns the warm-up progress (real download bytes, then
  // preparation). Mirror it on the active thumbnail so the two percentages
  // never disagree while the model is loading.
  const stripJobs = modelLoading
    ? jobs.map((job) =>
        job.id === activeJob.id ? { ...job, progress: overlayProgress } : job
      )
    : jobs;

  const viewingResult = hasResult && !isEditing;
  const canRun = hasMask && !processing && !otherProcessing;

  return (
    <AiWorkspaceFrame
      workspace="object-remover"
      onApplyToCanvas={onApplyToCanvas}
      inlineMode={inlineMode}
      resultCanvas={activeJob.result?.canvas ?? null}
      title={meta.label}
      subtitle="Erase unwanted clutter seamlessly"
      icon={<Wand2 className="h-[18px] w-[18px]" />}
      activeSource={activeJob.source}
      status={activeJob.status}
      processingLabel="Removing…"
      completedLabel="Removed"
      modelName="Eren"
      durationMs={activeJob.result?.elapsedMs}
      jobs={stripJobs}
      selectedId={selectedId}
      onSelectJob={selectJob}
      onRemoveJob={handleRemoveJob}
      onAddFiles={handleAddFiles}
      accept={AI_ACCEPTED_TYPES}
      onReset={handleReset}
      stage={
        viewingResult && activeJob.result ? (
          <CompareSlider
            beforeSrc={activeJob.source.url}
            after={activeJob.result.canvas}
            beforeLabel="Original"
            afterLabel="Removed"
          />
        ) : (
          <ImageStage
            src={activeJob.source.url}
            alt="Photo with an object to remove"
            imageRef={imageRef}
            cursor="none"
            ariaLabel="Mask editor. Paint over the object you want to remove."
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endStroke}
            onPointerCancel={endStroke}
            onPointerEnter={(event) =>
              updateCursor(event.clientX, event.clientY)
            }
            onPointerLeave={hideCursor}
          >
            <canvas
              ref={maskRef}
              width={activeJob.source.width}
              height={activeJob.source.height}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-60"
            />
            <div
              ref={sparkLayerRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
            />
            <div
              ref={cursorRef}
              aria-hidden="true"
              className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white opacity-0 shadow-[0_0_0_1px_rgba(0,0,0,0.7),0_4px_18px_rgba(0,0,0,0.45)]"
            />
          </ImageStage>
        )
      }
      overlay={
        <AiGenerationOverlay
          jobId={activeJob.id}
          active={processing}
          completed={
            activeJob.status === 'completed' && Boolean(activeJob.result)
          }
          label={overlayTitle}
          percent={overlayProgress}
        />
      }
      panel={
        <>
          <RailSection>
            <p className="mb-4 flex items-start gap-1.5 text-[12px] font-normal leading-[1.4] tracking-[-0.12px] text-[#999999]">
              <Info size={12} className="mt-0.5 shrink-0 text-[#999999]" />
              Paint over the object. Include a little of the surrounding area
              for a cleaner blend.
            </p>

            <label className="block">
              <span className="flex items-center justify-between text-[13px] font-medium tracking-[-0.13px] text-[#999999]">
                <span>Brush size</span>
                <span className="tabular-nums text-[#ffffff]">{brushSize}px</span>
              </span>
              <input
                type="range"
                min={8}
                max={120}
                step={2}
                value={brushSize}
                disabled={processing}
                onChange={(event) => setBrushSize(Number(event.target.value))}
                className="ai-range mt-2"
              />
            </label>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={undo}
                disabled={strokeCount === 0 || processing}
                title="Undo the last brush stroke"
                className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#1c1c1c] text-[13px] font-medium tracking-[-0.13px] text-[#ffffff] transition-colors hover:bg-[#262626] disabled:pointer-events-none disabled:opacity-30"
              >
                <Undo2 size={13} />
                Undo
              </button>
              <button
                type="button"
                onClick={redo}
                disabled={redoCount === 0 || processing}
                title="Redo the last undone stroke"
                className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#1c1c1c] text-[13px] font-medium tracking-[-0.13px] text-[#ffffff] transition-colors hover:bg-[#262626] disabled:pointer-events-none disabled:opacity-30"
              >
                <Redo2 size={13} />
                Redo
              </button>
              <button
                type="button"
                onClick={clearMask}
                disabled={strokeCount === 0 || processing}
                title="Clear the whole mask"
                className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#1c1c1c] text-[13px] font-medium tracking-[-0.13px] text-[#ffffff] transition-colors hover:bg-[#262626] disabled:pointer-events-none disabled:opacity-30"
              >
                <Trash2 size={13} />
                Clear
              </button>
            </div>
          </RailSection>

          {activeJob.error ? <ErrorNote message={activeJob.error} /> : null}
        </>
      }
      action={
        <AiActionBar
          primaryLabel={
            viewingResult
              ? 'Download'
              : hasResult
                ? 'Remove again'
                : 'Remove object'
          }
          primaryIcon={viewingResult ? Download : Wand2}
          onPrimary={
            viewingResult ? () => handleDownload('png') : handleRun
          }
          primaryDisabled={
            viewingResult ? false : !canRun
          }
          busy={Boolean(processing)}
          busyLabel="Removing…"
          onCancel={processing ? cancelRun : undefined}
          secondaryLabel={
            hasResult
              ? isEditing
                ? 'View result'
                : 'Edit mask'
              : undefined
          }
          secondaryIcon={isEditing ? Eye : Pencil}
          onSecondary={hasResult ? toggleEditing : undefined}
          secondaryDisabled={otherProcessing}
          onDownloadAs={viewingResult ? handleDownload : undefined}
          hint={
            viewingResult || hasMask
              ? undefined
              : 'Paint over the object to enable removal.'
          }
        />
      }
    />
  );
}
