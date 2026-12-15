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
  Crop,
  Download,
  Eye,
  Info,
  Maximize,
  RotateCcw,
  ScanFace,
  Trash2,
  Undo2,
} from 'lucide-react';
import { AI_ACCEPTED_TYPES, AI_TOOLS } from '@/lib/aiTools';
import { useAiTool } from '@/hooks/useAiTool';
import { useAiJobs } from '@/hooks/useAiJobs';
import { useApp } from '@/components/AppProvider';
import { useWorkspaceHandoff } from '@/hooks/useWorkspaceHandoff';
import AiStudioUpload from '@/components/ai/AiStudioUpload';
import ImageStage from '@/components/ai/ImageStage';
import CompareSlider from '@/components/ai/CompareSlider';
import AiGenerationOverlay from '@/components/ai/AiGenerationOverlay';
import { RailSection } from '@/components/ai/RailSection';
import ErrorNote from '@/components/ai/ErrorNote';
import AiWorkspaceFrame from '@/components/ai/AiWorkspaceFrame';
import AiActionBar from '@/components/ai/AiActionBar';
import { useHeadlineCycle } from '@/components/ai/landing/useHeadlineCycle';
import {
  runFaceEnhancer,
  PipelineError,
  type FaceEnhancerMode,
  type FaceEnhancerOutput,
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

interface Point {
  x: number;
  y: number;
}

interface FaceEnhancerJobSettings {
  mode: FaceEnhancerMode;
  boxes: Rect[];
}

const MODES: {
  key: FaceEnhancerMode;
  label: string;
  hint: string;
  Icon: typeof ScanFace;
}[] = [
  {
    key: 'auto',
    label: 'Auto detect',
    hint: 'Face detection finds every face and aligns it before Visage Model restores detail.',
    Icon: ScanFace,
  },
  {
    key: 'manual',
    label: 'Manual boxes',
    hint: 'Draw a box around each face. Best for tiny, stylized or partly hidden faces.',
    Icon: Crop,
  },
  {
    key: 'full',
    label: 'Full image',
    hint: 'Restore the whole frame in tiles. Best for group photos and non-face detail.',
    Icon: Maximize,
  },
];

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.';
}

/** Blur → sharp focus pull; "focus." locks in last with its glow. */
function FaceHeadline() {
  const cycle = useHeadlineCycle(1400 + 800 + 5000);
  const word = (delay: string): CSSProperties =>
    ({ '--pxup-word-delay': delay }) as CSSProperties;
  return (
    <span className="pxup-face-title-muted" key={cycle}>
      <span className="pxup-face-word" style={word('0ms')}>Bring</span>{' '}
      <span className="pxup-face-word" style={word('150ms')}>faces</span>
      <br />
      <span className="pxup-face-word" style={word('350ms')}>back</span>{' '}
      <span className="pxup-face-word" style={word('550ms')}>into</span>{' '}
      <span className="pxup-face-focus-word pxup-focus" style={word('800ms')}>focus.</span>
    </span>
  );
}

function normalizedRect(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
  };
}

/**
 * Visage Model face restoration with three deliberate modes:
 * auto (face detection alignment), manual (padded square boxes) and full-frame tiles.
 *
 * Every uploaded image keeps its own mode and box selection, and can hold a
 * finished result while another image in the filmstrip is being processed.
 */
interface FaceEnhancerWorkspaceProps {
  initialFile?: File;
  onApplyToCanvas?: (result: Blob) => void | Promise<void>;
  inlineMode?: boolean;
  landing?: ReactNode;
}

export default function FaceEnhancerWorkspace({ initialFile, onApplyToCanvas, inlineMode, landing }: FaceEnhancerWorkspaceProps = {}) {
  const meta = AI_TOOLS.faceEnhancer;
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
  } = useAiJobs<FaceEnhancerOutput, FaceEnhancerJobSettings>({
    storeKey: 'faceEnhancer',
    maxSide: meta.maxSourceSide,
    maxFileMB: meta.maxFileMB,
    createSettings: () => ({ mode: 'auto', boxes: [] }),
  });
  const faceEnhancer = useAiTool(meta.model);
  const detector = useAiTool('faceDetect');

  // Warm both models on mount: the detector is tiny, and Visage (162 MB)
  // downloads in the background while the user picks a mode or draws boxes.
  useEffect(() => {
    detector.prewarm();
    faceEnhancer.prewarm();
  }, [detector.prewarm, faceEnhancer.prewarm]);

  // Latest model states for the progress ticker's pause check. Either model
  // downloading owns the bar while it streams bytes.
  const faceEnhancerStateRef = useRef(faceEnhancer.state);
  const detectorStateRef = useRef(detector.state);
  faceEnhancerStateRef.current = faceEnhancer.state;
  detectorStateRef.current = detector.state;

  const imageRef = useRef<HTMLImageElement>(null);
  const dragStartRef = useRef<Point | null>(null);
  const draftRef = useRef<Rect | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const progressRef = useRef<AiProgressTicker | null>(null);
  /** Job that should start without a Run click once it is active and idle. */
  const [autoRunJobId, setAutoRunJobId] = useState<string | null>(null);

  const [draftBox, setDraftBox] = useState<Rect | null>(null);
  const [editingJobs, setEditingJobs] = useState<Set<string>>(new Set());

  const settings = activeJob?.settings;
  const mode = settings?.mode ?? 'auto';
  const boxes = settings?.boxes ?? [];
  const isEditing = activeJob ? editingJobs.has(activeJob.id) : false;

  const processing = activeJob?.status === 'processing';
  const anyProcessing = jobs.some((job) => job.status === 'processing');
  const otherProcessing = anyProcessing && !processing;
  const hasResult = Boolean(activeJob?.result);
  const viewingResult = hasResult && !isEditing;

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

  // A fresh image or filmstrip selection always starts with a clean drag.
  useEffect(() => {
    dragStartRef.current = null;
    draftRef.current = null;
    setDraftBox(null);
  }, [activeJob?.id, activeJob?.source.url]);

  const handleAddFiles = useCallback(
    (files: FileList | File[]) => {
      void addFiles(files).then(({ ids, errors }) => {
        for (const message of errors) addToast('error', message);
        const first = ids[0];
        if (!first) return;
        // Show the new image, then let the auto-run effect start it. A new
        // image is what the user just asked for, even when older ones remain
        // in the filmstrip.
        setAutoRunJobId(first);
        selectJob(first);
      });
    },
    [addFiles, addToast, selectJob]
  );

  // Picks up an image sent from another workspace (URL handoff token).
  useWorkspaceHandoff((file) => handleAddFiles([file]));

  useEffect(() => {
    if (initialFile) handleAddFiles([initialFile]);
  }, [initialFile, handleAddFiles]);

  const handleSelectJob = useCallback(
    (id: string | null) => {
      const job = jobs.find((entry) => entry.id === id);
      if (job && job.status === 'idle' && !job.result) {
        setAutoRunJobId(job.id);
      }
      selectJob(id);
    },
    [jobs, selectJob]
  );

  const handleRemoveJob = useCallback(
    (id: string) => {
      const job = jobs.find((entry) => entry.id === id);
      if (job?.status === 'processing') {
        addToast('info', 'Wait for this run to finish before removing it.');
        return;
      }
      setEditingJobs((previous) => {
        if (!previous.has(id)) return previous;
        const next = new Set(previous);
        next.delete(id);
        return next;
      });
      removeJob(id);
    },
    [jobs, removeJob, addToast]
  );

  const toSource = useCallback(
    (clientX: number, clientY: number): Point | null => {
      const image = imageRef.current;
      if (!image || !activeJob) return null;
      const rect = image.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      return {
        x: Math.min(
          activeJob.source.width,
          Math.max(0, ((clientX - rect.left) / rect.width) * activeJob.source.width)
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

  const setDraft = useCallback((rect: Rect | null) => {
    draftRef.current = rect;
    setDraftBox(rect);
  }, []);

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (
        !activeJob ||
        mode !== 'manual' ||
        processing ||
        (activeJob.result && !isEditing)
      ) {
        return;
      }
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const point = toSource(event.clientX, event.clientY);
      if (!point) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      dragStartRef.current = point;
      setDraft({ x: point.x, y: point.y, width: 0, height: 0 });
    },
    [activeJob, mode, processing, isEditing, toSource, setDraft]
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const start = dragStartRef.current;
      if (!start) return;
      const point = toSource(event.clientX, event.clientY);
      if (!point) return;
      setDraft(normalizedRect(start, point));
    },
    [toSource, setDraft]
  );

  const endBox = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!dragStartRef.current) return;
      dragStartRef.current = null;
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        /* capture may already be released */
      }

      const draft = draftRef.current;
      setDraft(null);
      const job = activeJob;
      if (!draft || !job || job.settings.mode !== 'manual') return;

      const image = imageRef.current;
      if (!image) return;
      const rect = image.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const displayWidth = (draft.width / job.source.width) * rect.width;
      const displayHeight = (draft.height / job.source.height) * rect.height;
      if (displayWidth < 8 || displayHeight < 8) return;

      updateJob(job.id, (current) => ({
        settings: {
          ...current.settings,
          boxes: [
            ...current.settings.boxes,
            {
              x: Math.round(draft.x),
              y: Math.round(draft.y),
              width: Math.max(1, Math.round(draft.width)),
              height: Math.max(1, Math.round(draft.height)),
            },
          ],
        },
        status: current.result ? 'completed' : 'idle',
        error: null,
        errorCode: null,
      }));
    },
    [activeJob, setDraft, updateJob]
  );

  const updateBoxes = useCallback(
    (update: (boxes: Rect[]) => Rect[]) => {
      const job = activeJob;
      if (!job) return;
      updateJob(job.id, (current) => ({
        settings: {
          ...current.settings,
          boxes: update(current.settings.boxes),
        },
        status: current.result ? 'completed' : 'idle',
        error: null,
        errorCode: null,
      }));
    },
    [activeJob, updateJob]
  );

  const undoBox = useCallback(() => {
    if (processing) return;
    updateBoxes((previous) => previous.slice(0, -1));
  }, [processing, updateBoxes]);

  const clearBoxes = useCallback(() => {
    if (processing) return;
    updateBoxes(() => []);
  }, [processing, updateBoxes]);

  const changeMode = useCallback(
    (next: FaceEnhancerMode) => {
      const job = activeJob;
      if (!job || job.status === 'processing') return;
      updateJob(job.id, {
        settings: { ...job.settings, mode: next },
        status: job.result ? 'completed' : 'idle',
        error: null,
        errorCode: null,
      });
      if (job.result) {
        setEditingJobs((previous) => {
          if (previous.has(job.id)) return previous;
          const copy = new Set(previous);
          copy.add(job.id);
          return copy;
        });
      }
    },
    [activeJob, updateJob]
  );

  const handleReset = useCallback(() => {
    const job = activeJob;
    if (!job || job.status === 'processing') return;
    // One functional patch so clearing boxes and switching mode cannot race
    // each other through a stale settings snapshot.
    updateJob(job.id, (current) => ({
      settings: { ...current.settings, mode: 'auto', boxes: [] },
      status: current.result ? 'completed' : 'idle',
      error: null,
      errorCode: null,
    }));
    dragStartRef.current = null;
    setDraft(null);
  }, [activeJob, updateJob, setDraft]);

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

  const handleRun = useCallback(() => {
    const job = activeJob;
    if (!job || job.status === 'processing') return;
    if (jobs.some((entry) => entry.status === 'processing')) return;

    const { mode: runMode, boxes: runBoxes } = job.settings;
    if (runMode === 'manual' && runBoxes.length === 0) {
      addToast('error', 'Draw at least one box around a face first.');
      return;
    }

    // Unlock audio on the click that starts the run so the chime can play.
    primeAudio();

    const controller = new AbortController();
    abortRef.current = controller;

    const startText =
      runMode === 'auto'
        ? 'Finding faces with face detection'
        : runMode === 'manual'
          ? 'Preparing selections'
          : 'Preparing tiles';

    const progress = createAiProgressTicker(
      (percent, text) => {
        updateJob(job.id, { progress: percent, progressText: text });
      },
      {
        download: () => {
          if (detectorStateRef.current.phase === 'downloading') {
            return detectorStateRef.current.progress;
          }
          if (faceEnhancerStateRef.current.phase === 'downloading') {
            return faceEnhancerStateRef.current.progress;
          }
          return null;
        },
        warming: () =>
          faceEnhancerStateRef.current.phase !== 'ready' ||
          (runMode === 'auto' && detectorStateRef.current.phase !== 'ready'),
      }
    );
    progressRef.current = progress;

    void (async () => {
      updateJob(job.id, {
        status: 'processing',
        progress: 2,
        progressText: startText,
        error: null,
        errorCode: null,
      });
      progress.start(2, startText);

      try {
        if (runMode === 'auto') {
          faceEnhancer.prewarm();
        }
        const output = await runFaceEnhancer(
          job.source.canvas,
          { mode: runMode, boxes: runBoxes },
          faceEnhancer.run,
          detector.run,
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
          progressText: runMode === 'full' ? 'Full image restored' : 'Faces restored',
          error: null,
          errorCode: null,
        });
        void awardPoint('face_enhancement', window.crypto.randomUUID());
        setEditingJobs((previous) => {
          if (!previous.has(job.id)) return previous;
          const next = new Set(previous);
          next.delete(job.id);
          return next;
        });
        addToast(
          'success',
          runMode === 'full'
            ? 'Full image restored.'
            : `${output.faces} ${output.faces === 1 ? 'face' : 'faces'} restored.`
        );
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
            : 'Face restoration failed.';
        updateJob(job.id, {
          status: 'error',
          progress: 0,
          progressText: '',
          error: message,
          errorCode:
            runError instanceof PipelineError ? runError.code : null,
        });
        addToast('error', message);
      } finally {
        progress.stop();
        if (progressRef.current === progress) progressRef.current = null;
        if (abortRef.current === controller) abortRef.current = null;
      }
    })();
  }, [activeJob, jobs, updateJob, faceEnhancer.run, detector.run, addToast]);

  // Uploading or picking an unprocessed image runs it automatically. The id
  // stays queued while another image is processing, then starts once the models
  // are free instead of being silently dropped. Manual mode still waits for a
  // box so the run has faces to restore.
  useEffect(() => {
    const job = activeJob;
    if (!autoRunJobId || !job || job.id !== autoRunJobId) return;
    if (job.status !== 'idle' || job.result) {
      setAutoRunJobId(null);
      return;
    }
    if (job.settings.mode === 'manual' && job.settings.boxes.length === 0) {
      setAutoRunJobId(null);
      return;
    }
    if (jobs.some((entry) => entry.status === 'processing')) return;
    setAutoRunJobId(null);
    handleRun();
  }, [activeJob, jobs, autoRunJobId, handleRun]);

  const cancelRun = useCallback(() => {
    abortRef.current?.abort();
    progressRef.current?.stop();
    // Cancel also drops any auto-run queued behind another image.
    setAutoRunJobId(null);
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

  const errorAction =
    activeJob?.errorCode === 'NO_FACES'
      ? {
          label: 'Switch to manual boxes',
          run: () => changeMode('manual'),
        }
      : activeJob?.errorCode === 'NO_BOXES'
        ? {
            label: 'Switch to auto detect',
            run: () => changeMode('auto'),
          }
        : null;

  const actionLabel =
    mode === 'auto'
      ? 'Restore faces'
      : mode === 'manual'
        ? 'Restore selections'
        : 'Restore full image';

  const stageHint =
    mode === 'auto'
      ? 'Face detection will find every face automatically.'
      : mode === 'manual'
        ? 'Drag a box around a face. Add one box per face.'
        : 'The whole frame will be restored in tiles.';

  /* ----------------------------------------------------------
     EMPTY STATE: upload hero + marketing sections
     ---------------------------------------------------------- */
  if (!activeJob) {
    return (
      <div className="w-full">
        <AiStudioUpload
          title={<FaceHeadline />}
          lede="The detector finds every face, aligns it, and Visage restores detail, clarity and natural skin texture. All in your browser. Nothing uploaded."
          leftShot={{
            src: '/face-enhancer/face.webp',
            alt: 'Portrait before Visage restoration, softer detail',
            label: 'Source frame',
            badge: 'Detected',
          }}
          rightShot={{
            src: '/face-enhancer/face-restored.webp',
            alt: 'Portrait after Visage restoration with detailed skin and eyes',
            label: 'Visage pass',
            badge: 'Restored',
            check: true,
          }}
          samples={[
            { src: '/face-enhancer/sample1.webp', name: 'portrait' },
            { src: '/face-enhancer/sample2.webp', name: 'bearded portrait' },
            { src: '/face-enhancer/sample3.webp', name: 'blond portrait' },
          ]}
          onFile={(file) => handleAddFiles([file])}
          onFiles={handleAddFiles}
          multiple
          accept={AI_ACCEPTED_TYPES}
          isLoading={loading}
          maxSizeMB={meta.maxFileMB}
          trust={['Runs locally', 'Natural texture', 'Free to try']}
        />
        {landing}
      </div>
    );
  }

  const downloadingModel =
    faceEnhancer.state.phase === 'downloading'
      ? { label: 'Visage Model', progress: faceEnhancer.state.progress }
      : detector.state.phase === 'downloading'
        ? { label: 'Face detection', progress: detector.state.progress }
        : null;
  const preparingModel =
    faceEnhancer.state.phase === 'preparing'
      ? { label: 'Visage Model', progress: faceEnhancer.state.progress }
      : detector.state.phase === 'preparing'
        ? { label: 'Face detection', progress: detector.state.progress }
        : null;
  const modelLoading = processing && Boolean(downloadingModel || preparingModel);
  const overlayProgress = modelLoading
    ? (downloadingModel ?? preparingModel)!.progress
    : activeJob.progress;
  const overlayTitle = downloadingModel
    ? `Downloading ${downloadingModel.label}`
    : preparingModel
      ? `Preparing ${preparingModel.label}`
      : activeJob.progressText || 'Restoring faces';

  // The stage overlay owns the warm-up progress (real download bytes, then
  // preparation). Mirror it on the active thumbnail so the two percentages
  // never disagree while the models are loading.
  const stripJobs = modelLoading
    ? jobs.map((job) =>
        job.id === activeJob.id ? { ...job, progress: overlayProgress } : job
      )
    : jobs;

  const primaryLabel = viewingResult
    ? 'Download'
    : hasResult
      ? 'Restore again'
      : actionLabel;

  const actionHint =
    mode === 'manual' && boxes.length === 0
      ? 'Draw at least one box around a face to enable the run.'
      : undefined;

  return (
    <AiWorkspaceFrame
      workspace="face-enhancer"
      onApplyToCanvas={onApplyToCanvas}
      inlineMode={inlineMode}
      resultCanvas={activeJob.result?.canvas ?? null}
      title={meta.label}
      subtitle="Sharpen faces & natural skin detail"
      icon={<ScanFace className="h-[18px] w-[18px]" />}
      activeSource={activeJob.source}
      status={activeJob.status}
      processingLabel="Restoring…"
      completedLabel="Restored"
      modelName="Visage"
      durationMs={activeJob.result?.elapsedMs}
      jobs={stripJobs}
      selectedId={selectedId}
      onSelectJob={handleSelectJob}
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
            afterLabel="Restored"
          />
        ) : (
          <ImageStage
            src={activeJob.source.url}
            alt="Photo with faces to restore"
            imageRef={imageRef}
            cursor={mode === 'manual' ? 'crosshair' : 'default'}
            ariaLabel={
              mode === 'manual'
                ? 'Manual face selection. Drag a box around each face.'
                : 'Face restoration preview.'
            }
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endBox}
            onPointerCancel={endBox}
          >
            {mode === 'manual' ? (
              <svg
                viewBox={`0 0 ${activeJob.source.width} ${activeJob.source.height}`}
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                {boxes.map((box, index) => (
                  <rect
                    key={`${box.x}-${box.y}-${box.width}-${box.height}-${index}`}
                    x={box.x}
                    y={box.y}
                    width={box.width}
                    height={box.height}
                    fill="rgba(0,153,255,0.12)"
                    stroke="#0099ff"
                    strokeWidth={1.5}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                {draftBox ? (
                  <rect
                    x={draftBox.x}
                    y={draftBox.y}
                    width={draftBox.width}
                    height={draftBox.height}
                    fill="rgba(255,255,255,0.06)"
                    stroke="#ffffff"
                    strokeWidth={1.5}
                    strokeDasharray="6 4"
                    vectorEffect="non-scaling-stroke"
                  />
                ) : null}
              </svg>
            ) : null}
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
          <RailSection title="Mode">
            <div className="grid gap-1.5">
              {MODES.map(({ key, label, hint, Icon }) => {
                const active = mode === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => changeMode(key)}
                    aria-pressed={active}
                    disabled={Boolean(processing)}
                    className={`flex items-start gap-2.5 rounded-[10px] border px-3 py-2.5 text-left transition-colors disabled:cursor-wait disabled:opacity-40 ${
                      active
                        ? 'border-[#0099ff]/60 bg-[#1c1c1c] shadow-[0_0_0_3px_rgba(0,153,255,0.12)]'
                        : 'border-[#262626] bg-[#141414] hover:border-[#3a3a3a] hover:bg-[#1c1c1c]'
                    }`}
                  >
                    <Icon
                      size={14}
                      className={`mt-0.5 shrink-0 ${
                        active ? 'text-[#0099ff]' : 'text-[#999999]'
                      }`}
                    />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium leading-[1.3] tracking-[-0.13px] text-[#ffffff]">
                        {label}
                      </span>
                      <span className="mt-1 block text-[12px] font-normal leading-[1.3] tracking-[-0.12px] text-[#999999]">
                        {hint}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </RailSection>

          {mode === 'manual' ? (
            <RailSection
              title="Selections"
              aside={
                <span className="text-[12px] font-normal tabular-nums tracking-[-0.12px] text-[#999999]">
                  {boxes.length} {boxes.length === 1 ? 'box' : 'boxes'}
                </span>
              }
            >
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={undoBox}
                  disabled={boxes.length === 0 || Boolean(processing)}
                  className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#1c1c1c] text-[13px] font-medium tracking-[-0.13px] text-[#ffffff] transition-colors hover:bg-[#262626] disabled:pointer-events-none disabled:opacity-30"
                >
                  <Undo2 size={13} />
                  Undo
                </button>
                <button
                  type="button"
                  onClick={clearBoxes}
                  disabled={boxes.length === 0 || Boolean(processing)}
                  className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#1c1c1c] text-[13px] font-medium tracking-[-0.13px] text-[#ffffff] transition-colors hover:bg-[#262626] disabled:pointer-events-none disabled:opacity-30"
                >
                  <Trash2 size={13} />
                  Clear
                </button>
              </div>
              <p className="mt-4 flex items-start gap-1.5 text-[12px] font-normal leading-[1.4] tracking-[-0.12px] text-[#999999]">
                <Info size={12} className="mt-0.5 shrink-0 text-[#999999]" />
                {stageHint}
              </p>
            </RailSection>
          ) : null}

          {activeJob.error ? (
            <ErrorNote
              message={activeJob.error}
              actionLabel={errorAction?.label}
              onAction={errorAction?.run}
            />
          ) : null}
        </>
      }
      action={
        <AiActionBar
          primaryLabel={primaryLabel}
          primaryIcon={viewingResult ? Download : ScanFace}
          onPrimary={
            viewingResult ? () => handleDownload('png') : handleRun
          }
          primaryDisabled={
            viewingResult
              ? false
              : otherProcessing ||
                (mode === 'manual' && boxes.length === 0)
          }
          busy={Boolean(processing)}
          busyLabel="Restoring…"
          onCancel={processing ? cancelRun : undefined}
          secondaryLabel={
            hasResult
              ? isEditing
                ? 'View result'
                : 'Retry'
              : undefined
          }
          secondaryIcon={isEditing ? Eye : RotateCcw}
          onSecondary={
            hasResult
              ? isEditing
                ? toggleEditing
                : handleRun
              : undefined
          }
          secondaryDisabled={otherProcessing}
          onDownloadAs={viewingResult ? handleDownload : undefined}
          hint={actionHint}
        />
      }
    />
  );
}
