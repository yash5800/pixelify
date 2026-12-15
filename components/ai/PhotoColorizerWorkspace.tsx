'use client';

import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Download, Palette, RotateCcw } from 'lucide-react';
import { AI_ACCEPTED_TYPES, AI_TOOLS } from '@/lib/aiTools';
import { useAiTool } from '@/hooks/useAiTool';
import { useAiJobs } from '@/hooks/useAiJobs';
import { useWorkspaceHandoff } from '@/hooks/useWorkspaceHandoff';
import { useApp } from '@/components/AppProvider';
import AiStudioUpload from '@/components/ai/AiStudioUpload';
import ImageStage from '@/components/ai/ImageStage';
import CompareSlider from '@/components/ai/CompareSlider';
import AiGenerationOverlay from '@/components/ai/AiGenerationOverlay';
import { RailSection } from '@/components/ai/RailSection';
import ErrorNote from '@/components/ai/ErrorNote';
import AiWorkspaceFrame from '@/components/ai/AiWorkspaceFrame';
import AiActionBar from '@/components/ai/AiActionBar';
import {
  applyColorAdjustments,
  runPhotoColorizer,
  DEFAULT_PHOTO_COLORIZER_ADJUSTMENTS,
  PipelineError,
  type PhotoColorizerAdjustments,
  type PhotoColorizerOutput,
} from '@/utils/ai/pipelines';
import {
  downloadCanvas,
  downloadFileExtension,
  fileBaseName,
  type ImageDownloadFormat,
} from '@/utils/ai/image';
import { createAiProgressTicker, type AiProgressTicker } from '@/utils/ai/progress';
import { playSuccessChime, primeAudio } from '@/utils/notifications';
import { awardPoint } from '@/lib/visitor';

type PhotoColorizerJobSettings = PhotoColorizerAdjustments;

const COLORIZER_HEADLINE_WORDS = ['Bring', 'your', 'photos', 'back', 'to', 'life.'];
const COLORIZER_LETTER_STAGGER_MS = 90;
const COLORIZER_WORD_GAP_MS = 220;
const COLORIZER_LETTER_DURATION_MS = 280;
const COLORIZER_PAUSE_MS = 5000;
const COLORIZER_LETTER_COUNT = COLORIZER_HEADLINE_WORDS.join('').length;
const COLORIZER_ANIMATION_MS =
  (COLORIZER_LETTER_COUNT - 1) * COLORIZER_LETTER_STAGGER_MS +
  (COLORIZER_HEADLINE_WORDS.length - 1) * COLORIZER_WORD_GAP_MS +
  COLORIZER_LETTER_DURATION_MS;

/** Colorize each letter in order, then replay after a short pause. */
function ColorizerHeadline() {
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setCycle((current) => current + 1),
      COLORIZER_ANIMATION_MS + COLORIZER_PAUSE_MS
    );
    return () => window.clearTimeout(timeout);
  }, [cycle]);

  let letterIndex = 0;
  let nextLetterDelayMs = 0;

  return (
    <span className="pxup-color-title-cycle" key={cycle}>
      {COLORIZER_HEADLINE_WORDS.map((word, wordIndex) => {
        const letters = Array.from(word).map((letter) => {
          const hue = Math.round((letterIndex / Math.max(COLORIZER_LETTER_COUNT - 1, 1)) * 300);
          const delay = nextLetterDelayMs;
          nextLetterDelayMs += COLORIZER_LETTER_STAGGER_MS;
          letterIndex += 1;
          return (
            <span
              className="pxup-color-title-letter"
              key={`${wordIndex}-${letterIndex}`}
              style={{
                '--pxup-letter-color': `hsl(${hue} 88% 66%)`,
                '--pxup-letter-delay': `${delay}ms`,
              } as CSSProperties}
            >
              {letter}
            </span>
          );
        });
        nextLetterDelayMs += COLORIZER_WORD_GAP_MS;
        return (
          <Fragment key={word}>
            <span className="pxup-color-title-word">{letters}</span>
            {wordIndex < COLORIZER_HEADLINE_WORDS.length - 1 ? ' ' : null}
            {wordIndex === 2 ? <br /> : null}
          </Fragment>
        );
      })}
    </span>
  );
}

interface AdjustmentSliderProps {
  label: string;
  value: number;
  disabled: boolean;
  onChange: (value: number) => void;
}

/** Compact rail slider that matches the existing Color strength control. */
function AdjustmentSlider({
  label,
  value,
  disabled,
  onChange,
}: AdjustmentSliderProps) {
  return (
    <label className="block">
      <span className="mb-2 flex items-center justify-between gap-3">
        <span className="text-[12px] font-medium tracking-[-0.12px] text-[#999999]">
          {label}
        </span>
        <span className="text-[12px] font-medium tabular-nums tracking-[-0.12px] text-[#ffffff]">
          {Math.round(value)}
        </span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={value}
        disabled={disabled}
        aria-label={label}
        onChange={(event) => onChange(Number(event.target.value))}
        className="ai-range"
      />
    </label>
  );
}

/** Older jobs created before the extra controls fall back to neutral values. */
function resolveAdjustments(
  settings: Partial<PhotoColorizerAdjustments> | undefined
): PhotoColorizerAdjustments {
  return {
    strength: settings?.strength ?? DEFAULT_PHOTO_COLORIZER_ADJUSTMENTS.strength,
    brightness:
      settings?.brightness ?? DEFAULT_PHOTO_COLORIZER_ADJUSTMENTS.brightness,
    contrast: settings?.contrast ?? DEFAULT_PHOTO_COLORIZER_ADJUSTMENTS.contrast,
    saturation:
      settings?.saturation ?? DEFAULT_PHOTO_COLORIZER_ADJUSTMENTS.saturation,
  };
}

/**
 * Mjolnir Model photo colorization.
 *
 * The model only predicts chroma; the original luminance is kept at full
 * resolution, so detail and grain survive. Strength scales the predicted ab
 * channels, while brightness, contrast and saturation adjust the cached
 * planes. Every control therefore updates without a second inference.
 */
interface PhotoColorizerWorkspaceProps {
  initialFile?: File;
  onApplyToCanvas?: (result: Blob) => void | Promise<void>;
  inlineMode?: boolean;
  landing?: ReactNode;
}

export default function PhotoColorizerWorkspace({ initialFile, onApplyToCanvas, inlineMode, landing }: PhotoColorizerWorkspaceProps = {}) {
  const meta = AI_TOOLS.photoColorizer;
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
  } = useAiJobs<PhotoColorizerOutput, PhotoColorizerJobSettings>({
    storeKey: 'photoColorizer',
    maxSide: meta.maxSourceSide,
    maxFileMB: meta.maxFileMB,
    createSettings: () => ({ ...DEFAULT_PHOTO_COLORIZER_ADJUSTMENTS }),
  });
  const { state, prewarm, run } = useAiTool(meta.model);

  // Pre-warm Mjolnir Model on mount so the download and session compile are
  // ready by the time the user uploads or auto-runs an image.
  useEffect(() => { prewarm(); }, [prewarm]);

  // Latest model state for the progress ticker's pause check.
  const stateRef = useRef(state);
  stateRef.current = state;

  const abortRef = useRef<AbortController | null>(null);
  const progressRef = useRef<AiProgressTicker | null>(null);
  /** Job that should start without a Run click once it is active and idle. */
  const [autoRunJobId, setAutoRunJobId] = useState<string | null>(null);
  const adjustmentTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );

  const settings = resolveAdjustments(activeJob?.settings);
  const { strength, brightness, contrast, saturation } = settings;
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
    const timers = adjustmentTimers.current;
    return () => {
      abortRef.current?.abort();
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const clearAdjustmentTimer = useCallback((jobId: string) => {
    const timer = adjustmentTimers.current.get(jobId);
    if (timer) {
      clearTimeout(timer);
      adjustmentTimers.current.delete(jobId);
    }
  }, []);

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
      clearAdjustmentTimer(id);
      removeJob(id);
    },
    [jobs, removeJob, addToast, clearAdjustmentTimer]
  );

  const applyAdjustmentsToJob = useCallback(
    (jobId: string, next: PhotoColorizerAdjustments) => {
      updateJob(jobId, (job) => {
        if (!job.result?.chroma) return {};
        return {
          result: {
            ...job.result,
            canvas: applyColorAdjustments(job.result.chroma, next),
            detail: `${Math.round(next.strength)}% color strength`,
          },
        };
      });
    },
    [updateJob]
  );

  const handleAdjustmentInput = useCallback(
    (key: keyof PhotoColorizerAdjustments, next: number) => {
      const job = activeJob;
      if (!job || job.status === 'processing') return;
      const nextSettings = {
        ...resolveAdjustments(job.settings),
        [key]: next,
      };
      updateJob(job.id, {
        settings: nextSettings,
        status: job.result ? 'completed' : 'idle',
        error: null,
        errorCode: null,
      });
      if (!job.result?.chroma) return;
      clearAdjustmentTimer(job.id);
      adjustmentTimers.current.set(
        job.id,
        setTimeout(() => {
          adjustmentTimers.current.delete(job.id);
          applyAdjustmentsToJob(job.id, nextSettings);
        }, 90)
      );
    },
    [activeJob, updateJob, clearAdjustmentTimer, applyAdjustmentsToJob]
  );

  const handleReset = useCallback(() => {
    const job = activeJob;
    if (!job || job.status === 'processing') return;
    const defaults = { ...DEFAULT_PHOTO_COLORIZER_ADJUSTMENTS };
    updateJob(job.id, {
      settings: defaults,
      status: job.result ? 'completed' : 'idle',
      error: null,
      errorCode: null,
    });
    if (!job.result?.chroma) return;
    clearAdjustmentTimer(job.id);
    applyAdjustmentsToJob(job.id, defaults);
  }, [
    activeJob,
    updateJob,
    clearAdjustmentTimer,
    applyAdjustmentsToJob,
  ]);

  const handleRun = useCallback(() => {
    const job = activeJob;
    if (!job || job.status === 'processing') return;
    if (jobs.some((entry) => entry.status === 'processing')) return;

    // A click is a user gesture: unlock the shared AudioContext here so the
    // completion chime can play without an autoplay block.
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
        progressText: 'Preparing color prediction',
        error: null,
        errorCode: null,
      });
      progress.start(2, 'Preparing color prediction');

      try {
        const output = await runPhotoColorizer(
          job.source.canvas,
          run,
          resolveAdjustments(job.settings),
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
          progressText: 'Color restored',
          error: null,
          errorCode: null,
        });
        void awardPoint('photo_colorization', window.crypto.randomUUID());
        addToast('success', 'Color restored.');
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
            : 'Colorization failed.';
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
  }, [activeJob, jobs, updateJob, run, addToast]);

  // Uploading or picking an unprocessed image runs it automatically. The id
  // stays queued while another image is processing, then starts once the model
  // is free instead of being silently dropped.
  useEffect(() => {
    const job = activeJob;
    if (!autoRunJobId || !job || job.id !== autoRunJobId) return;
    if (job.status !== 'idle' || job.result) {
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

      // A slider move can still be waiting for its debounce. Flush it first so
      // the downloaded file always matches the controls shown in the rail.
      clearAdjustmentTimer(job.id);
      let canvas = job.result.canvas;
      if (job.result.chroma) {
        const current = resolveAdjustments(job.settings);
        canvas = applyColorAdjustments(job.result.chroma, current);
        updateJob(job.id, {
          result: {
            ...job.result,
            canvas,
            detail: `${Math.round(current.strength)}% color strength`,
          },
        });
      }

      downloadCanvas(
        canvas,
        `${fileBaseName(job.source.name)}-${meta.resultSuffix}.${downloadFileExtension(format)}`,
        format
      );
      addToast('success', 'Download started.');
    },
    [
      activeJob,
      meta.resultSuffix,
      addToast,
      clearAdjustmentTimer,
      updateJob,
    ]
  );

  /* ----------------------------------------------------------
     EMPTY STATE: upload hero + marketing sections
     ---------------------------------------------------------- */
  if (!activeJob) {
    return (
      <div className="w-full">
        <AiStudioUpload
          title={
            <ColorizerHeadline />
          }
          lede="Drop a black-and-white photograph. Model Mjolnir rebuilds natural color from light and texture, locally, at full resolution, with nothing uploaded."
          leftShot={{
            src: '/photo-colorizer/tree-bw.webp',
            alt: 'Black-and-white photograph of a lone tree in a field under storm clouds',
            label: 'Original',
            badge: 'No color',
          }}
          rightShot={{
            src: '/photo-colorizer/tree.webp',
            alt: 'Colorized photograph of a lone tree in a field under storm clouds',
            label: 'Colorized',
            badge: 'Restored',
            check: true,
          }}
          samples={[
            { src: '/photo-colorizer/horse.webp', name: 'horse' },
            { src: '/photo-colorizer/lady.webp', name: 'lady' },
            { src: '/photo-colorizer/kids.webp', name: 'kids' },
          ]}
          onFile={(file) => handleAddFiles([file])}
          onFiles={handleAddFiles}
          multiple
          accept={AI_ACCEPTED_TYPES}
          isLoading={loading}
          maxSizeMB={meta.maxFileMB}
          trust={['On-device', 'Full resolution', 'No account']}
        />
        {landing}
      </div>
    );
  }

  const modelLoading =
    processing &&
    (state.phase === 'downloading' ||
      state.phase === 'preparing' ||
      state.phase === 'detecting');
  const overlayProgress = modelLoading ? state.progress : activeJob.progress;
  const overlayTitle =
    state.phase === 'downloading' && processing
      ? 'Downloading Mjolnir Model'
      : state.phase === 'preparing' && processing
        ? 'Preparing Mjolnir Model'
        : activeJob.progressText || 'Colorizing photo';

  // The stage overlay owns the warm-up progress (real download bytes, then
  // preparation). Mirror it on the active thumbnail so the two percentages
  // never disagree while the model is loading.
  const stripJobs = modelLoading
    ? jobs.map((job) =>
        job.id === activeJob.id ? { ...job, progress: overlayProgress } : job
      )
    : jobs;

  return (
    <AiWorkspaceFrame
      workspace="photo-colorizer"
      onApplyToCanvas={onApplyToCanvas}
      inlineMode={inlineMode}
      resultCanvas={activeJob.result?.canvas ?? null}
      title={meta.label}
      subtitle="Add natural color to B&W photos"
      icon={<Palette className="h-[18px] w-[18px]" />}
      activeSource={activeJob.source}
      status={activeJob.status}
      processingLabel="Colorizing…"
      completedLabel="Colorized"
      modelName="Mjolnir"
      durationMs={activeJob.result?.elapsedMs}
      jobs={stripJobs}
      selectedId={selectedId}
      onSelectJob={handleSelectJob}
      onRemoveJob={handleRemoveJob}
      onAddFiles={handleAddFiles}
      accept={AI_ACCEPTED_TYPES}
      onReset={handleReset}
      stage={
        activeJob.result ? (
          <CompareSlider
            beforeSrc={activeJob.source.url}
            after={activeJob.result.canvas}
            beforeLabel="Original"
            afterLabel="Colorized"
          />
        ) : (
          <ImageStage
            src={activeJob.source.url}
            alt="Photograph to colorize"
            ariaLabel="Colorization preview. Adjust color strength, brightness, contrast and saturation, then run the model."
          />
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
          <RailSection
            title="Color strength"
            info="Controls how much predicted chroma is blended into the original luminance."
            aside={
              <span className="text-[12px] font-medium tabular-nums tracking-[-0.12px] text-[#ffffff]">
                {Math.round(strength)}%
              </span>
            }
          >
            <label className="block">
              <span className="sr-only">Color strength</span>
              <input
                type="range"
                min={20}
                max={100}
                step={5}
                value={strength}
                disabled={Boolean(processing)}
                aria-label="Color strength"
                onChange={(event) =>
                  handleAdjustmentInput(
                    'strength',
                    Number(event.target.value)
                  )
                }
                className="ai-range"
              />
              <span className="mt-3 flex items-center justify-between text-[12px] font-normal tracking-[-0.12px] text-[#999999]">
                <span>Subtle</span>
                <span>Vivid</span>
              </span>
            </label>
          </RailSection>

          <div className="space-y-4">
            <AdjustmentSlider
              label="Brightness"
              value={brightness}
              disabled={Boolean(processing)}
              onChange={(value) =>
                handleAdjustmentInput('brightness', value)
              }
            />
            <AdjustmentSlider
              label="Contrast"
              value={contrast}
              disabled={Boolean(processing)}
              onChange={(value) =>
                handleAdjustmentInput('contrast', value)
              }
            />
            <AdjustmentSlider
              label="Saturation"
              value={saturation}
              disabled={Boolean(processing)}
              onChange={(value) =>
                handleAdjustmentInput('saturation', value)
              }
            />
          </div>

          {activeJob.error ? <ErrorNote message={activeJob.error} /> : null}
        </>
      }
      action={
        <AiActionBar
          primaryLabel={hasResult ? 'Download' : 'Run Photo Colorizer'}
          primaryIcon={hasResult ? Download : Palette}
          onPrimary={hasResult ? () => handleDownload('png') : handleRun}
          primaryDisabled={hasResult ? false : otherProcessing}
          busy={Boolean(processing)}
          busyLabel="Colorizing…"
          onCancel={processing ? cancelRun : undefined}
          secondaryLabel={hasResult ? 'Run again' : undefined}
          secondaryIcon={RotateCcw}
          onSecondary={hasResult ? handleRun : undefined}
          secondaryDisabled={otherProcessing}
          onDownloadAs={hasResult ? handleDownload : undefined}
        />
      }
    />
  );
}
