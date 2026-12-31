/**
 * Result frames captured from each model, used as the "after" side of the
 * studio's live comparison. The upscalers share one source frame and differ
 * only in the detail their pass resolves; the cutout models share the
 * headphone frame and differ in how clean the matte's edge is.
 *
 * The source captures live in public/home/results.
 */

export interface ModelResult {
  src: string;
  cutout: boolean;
}

export interface AiDemoResult {
  before: string;
  after: string;
  aspect: string;
  beforeLabel: string;
  afterLabel: string;
  runningLabel: string;
  doneLabel: string;
  alt: string;
}

export const MODEL_RESULTS: Record<string, ModelResult> = {
  Vitality: { src: '/home/results/vitality-4x.webp', cutout: false },
  'Pixel-Dance': { src: '/home/results/pixel-dance-4x.webp', cutout: false },
  'Alpha-Satoru': { src: '/home/results/alpha-satoru-4x.webp', cutout: false },
  Chopper: { src: '/home/results/chopper-cutout.webp', cutout: true },
  Diablo: { src: '/home/results/diablo-cutout.webp', cutout: true },
};

export const AI_DEMO_RESULTS: Record<string, AiDemoResult> = {
  Eren: {
    before: '/home/results/messi.webp',
    after: '/home/results/messi-object-removed.webp',
    aspect: '756 / 605',
    beforeLabel: 'Original',
    afterLabel: 'Removed · Eren',
    runningLabel: 'Removing',
    doneLabel: 'Removed · Eren',
    alt: 'Football portrait with an unwanted object seamlessly removed using Eren in Pixelify Studio',
  },
  Visage: {
    before: '/home/results/poster.webp',
    after: '/home/results/poster-face-enhanced.webp',
    aspect: '1200 / 800',
    beforeLabel: 'Original',
    afterLabel: 'Restored · Visage',
    runningLabel: 'Restoring',
    doneLabel: 'Restored · Visage',
    alt: 'Film poster with faces restored and sharpened using Visage in Pixelify Studio',
  },
  Mjolnir: {
    before: '/home/results/train.webp',
    after: '/home/results/train-colorized.webp',
    aspect: '1600 / 1001',
    beforeLabel: 'Original',
    afterLabel: 'Colorized · Mjolnir',
    runningLabel: 'Colorizing',
    doneLabel: 'Colorized · Mjolnir',
    alt: 'Vintage monochrome train photograph colorized naturally using Mjolnir in Pixelify Studio',
  },
};

const FALLBACK_UPSCALE = '/home/results/live-up-after.webp';
const FALLBACK_CUTOUT = '/home/results/live-cut-after.webp';

/** The result frame for a model, with the neutral demo frame as a fallback. */
export function resultFor(model: string, cutout = false) {
  return MODEL_RESULTS[model]?.src ?? (cutout ? FALLBACK_CUTOUT : FALLBACK_UPSCALE);
}
