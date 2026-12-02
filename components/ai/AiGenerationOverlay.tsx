'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import GenerationOverlay, {
  GENERATION_FADE_MS,
} from '@/components/GenerationOverlay';

interface AiGenerationOverlayProps {
  /** Job the overlay belongs to; switching jobs dismisses a stale overlay. */
  jobId: string | null;
  /** A run is in flight (job status === 'processing'). */
  active: boolean;
  /** The run finished and has a result: start the fade-out. */
  completed: boolean;
  /** Status pill text. */
  label: string;
  /** 0–100; the pill rounds and clamps it. */
  percent: number;
  /** Corner radius of the stage the overlay covers (default stage radius 20). */
  borderRadius?: number;
}

/**
 * Full-stage generation churn for the on-device image tools, matching the
 * upscaler and background remover: the effect covers the media surface while
 * the model runs and fades out in the commit that carries the result.
 *
 * The tools return canvases rather than blob URLs, so completion is signalled
 * by `completed` instead of a reveal URL.
 */
export default function AiGenerationOverlay({
  jobId,
  active,
  completed,
  label,
  percent,
  borderRadius = 20,
}: AiGenerationOverlayProps) {
  const [visible, setVisible] = useState(active);
  const previousJobRef = useRef(jobId);

  const dismiss = useCallback(() => setVisible(false), []);

  useEffect(() => {
    // An overlay belongs to the run it was started for.
    if (previousJobRef.current !== jobId) {
      previousJobRef.current = jobId;
      setVisible(active);
      return;
    }

    if (active) {
      setVisible(true);
      return;
    }

    // No run in flight: a finished result fades on its own (onFinished), while
    // an error or cancel should clear the stage almost immediately. The timer
    // is the backstop in case the fade callback never fires.
    const timer = setTimeout(
      () => setVisible(false),
      completed ? GENERATION_FADE_MS + 220 : 120
    );
    return () => clearTimeout(timer);
  }, [active, completed, jobId]);

  if (!visible) return null;

  return (
    <GenerationOverlay
      images={[]}
      revealUrl={completed ? true : null}
      label={label}
      percent={percent}
      borderRadius={borderRadius}
      blockPointerEvents
      onFinished={dismiss}
    />
  );
}
