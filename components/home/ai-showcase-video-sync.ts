/** Maximum allowed drift between a card video and the shared showcase clock. */
export const SHOWCASE_VIDEO_DRIFT_TOLERANCE = 0.08;

/**
 * Timeline position for a looping video after `elapsedSeconds` on the shared
 * clock. Non-finite or non-positive inputs collapse to the loop start.
 */
export function expectedVideoTime(elapsedSeconds: number, durationSeconds: number): number {
  if (
    !Number.isFinite(elapsedSeconds) ||
    !Number.isFinite(durationSeconds) ||
    elapsedSeconds <= 0 ||
    durationSeconds <= 0
  ) {
    return 0;
  }
  return elapsedSeconds % durationSeconds;
}

/**
 * True when a video's current position is more than `toleranceSeconds` away
 * from the expected timeline position, measured around the loop so a video
 * just before the end is adjacent to the expected loop start.
 */
export function videoNeedsSync(
  currentTime: number,
  expectedTime: number,
  durationSeconds: number,
  toleranceSeconds: number = SHOWCASE_VIDEO_DRIFT_TOLERANCE,
): boolean {
  if (
    !Number.isFinite(currentTime) ||
    !Number.isFinite(expectedTime) ||
    !Number.isFinite(durationSeconds) ||
    durationSeconds <= 0
  ) {
    return false;
  }
  const raw = Math.abs(currentTime - expectedTime);
  const diff = Math.min(raw, Math.abs(durationSeconds - raw));
  return diff > toleranceSeconds;
}
