/**
 * Progress driver for the on-device image tools.
 *
 * ONNX Runtime exposes no per-layer progress, so the honest signals are the
 * model download bytes and the handful of pipeline stages. Between them the
 * bar would sit still for tens of seconds, which reads as a stall. This ticker
 * bridges those silent windows with a decelerating crawl.
 *
 * The crawl never stops. While the model is still warming up (download +
 * session compile) it moves slowly, so a long first run fills the wait without
 * racing to the cap and then freezing there. Once the model reports itself
 * ready it speeds up for the inference stretch. Real download bytes and stage
 * reports always win: they can jump the value forward at any time, and the
 * ticker only ever moves it up.
 */

export type AiProgressReporter = (percent: number, text: string) => void;

export interface AiProgressTickerOptions {
  /** Emit cadence while the run is in flight. */
  intervalMs?: number;
  /** Highest value the crawl may reach. */
  ceiling?: number;
  /** Value the download band tops out at, so bytes never overclaim. */
  downloadCeiling?: number;
  /** Raw 0–100 model download progress, or null when not downloading. */
  download?: () => number | null;
  /** True while a model download / compile is still in progress. */
  warming?: () => boolean;
}

export interface AiProgressTicker {
  /** Begin reporting at `percent` with an optional status line. */
  start(percent: number, text?: string): void;
  /** Apply a real pipeline stage; never moves the value backwards. */
  report(percent: number, text?: string): void;
  /** Stop emitting forever. Safe to call more than once. */
  stop(): void;
}

const DEFAULT_INTERVAL_MS = 160;
const DEFAULT_CEILING = 96;
const DEFAULT_DOWNLOAD_CEILING = 34;
/** Fraction of the download band a completed download may claim. */
const DOWNLOAD_SHARE = 0.6;
/**
 * Decelerating crawl: ~0.45%/tick early, ~0.04%/tick near the cap. While the
 * model warms up the same curve runs at this fraction of that speed.
 */
const CRAWL_RATE = 0.0045;
const WARM_CRAWL_SHARE = 0.3;
const CRAWL_FLOOR = 0.04;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export function createAiProgressTicker(
  onProgress: AiProgressReporter,
  options: AiProgressTickerOptions = {}
): AiProgressTicker {
  const intervalMs = options.intervalMs ?? DEFAULT_INTERVAL_MS;
  const ceiling = clamp(options.ceiling ?? DEFAULT_CEILING, 1, 99);
  const downloadCeiling = clamp(
    options.downloadCeiling ?? DEFAULT_DOWNLOAD_CEILING,
    1,
    ceiling
  );

  let value = 0;
  let text = '';
  let base = 0;
  let downloadTop = downloadCeiling * DOWNLOAD_SHARE;
  let running = false;
  let timer: ReturnType<typeof setInterval> | null = null;

  const emit = () => {
    if (running) onProgress(clamp(value, 0, 100), text);
  };

  const tick = () => {
    if (!running) return;

    // Real download bytes claim the lower band. The crawl can pass them.
    const downloaded = options.download?.();
    if (downloaded != null && Number.isFinite(downloaded)) {
      value = Math.max(
        value,
        base + (clamp(downloaded, 0, 100) / 100) * (downloadTop - base)
      );
    }

    if (value < ceiling) {
      const warming = options.warming?.() ?? false;
      const rate = CRAWL_RATE * (warming ? WARM_CRAWL_SHARE : 1);
      const remaining = ceiling - value;
      value = Math.min(
        ceiling,
        value + Math.max(CRAWL_FLOOR * (warming ? WARM_CRAWL_SHARE : 1), remaining * rate)
      );
      emit();
    }
  };

  return {
    start(percent, initialText) {
      running = true;
      base = Number.isFinite(percent) ? clamp(percent, 0, 100) : 0;
      value = Math.max(value, base);
      downloadTop = base + (downloadCeiling - base) * DOWNLOAD_SHARE;
      if (initialText !== undefined) text = initialText;
      emit();
      if (timer === null) timer = setInterval(tick, intervalMs);
    },
    report(percent, nextText) {
      if (!running) return;
      if (Number.isFinite(percent)) {
        value = Math.max(value, clamp(percent, 0, 100));
      }
      if (nextText !== undefined) text = nextText;
      emit();
      if (timer === null) timer = setInterval(tick, intervalMs);
    },
    stop() {
      running = false;
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    },
  };
}
