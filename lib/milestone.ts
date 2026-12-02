export const MILESTONE_TARGET = 1000;
export const MILESTONE_WINDOW_MS = 24 * 60 * 60 * 1000; // 1 full day (24 hours)

export interface Milestone1000Status {
  target: number;
  reached: boolean;
  reachedAt: string | null;
  expiresAt: string | null;
  active: boolean;
}

export interface PageViewTimestampRow {
  visitor_id: string;
  network_hash: string | null;
  created_at: string;
}

/**
 * Evaluates whether the 1,000 unique-visitor milestone is currently active
 * within its 24-hour window starting from `reachedAt`.
 */
export function evaluateMilestone1000(
  totalUniqueVisitors: number,
  reachedAt: string | null,
  nowMs: number = Date.now(),
): Milestone1000Status {
  if (totalUniqueVisitors < MILESTONE_TARGET) {
    return {
      target: MILESTONE_TARGET,
      reached: false,
      reachedAt: null,
      expiresAt: null,
      active: false,
    };
  }

  const parsed = reachedAt ? Date.parse(reachedAt) : NaN;
  const reachedMs = Number.isFinite(parsed) ? parsed : nowMs;
  const expiresMs = reachedMs + MILESTONE_WINDOW_MS;
  const active = nowMs >= reachedMs && nowMs < expiresMs;

  return {
    target: MILESTONE_TARGET,
    reached: true,
    reachedAt: new Date(reachedMs).toISOString(),
    expiresAt: new Date(expiresMs).toISOString(),
    active,
  };
}

/**
 * Finds the exact chronological `created_at` timestamp when distinct DB visitors
 * first reached `dbThreshold` (e.g. `MILESTONE_TARGET - HISTORICAL_UNIQUE_VISITORS`).
 */
export function findMilestoneReachedAt(
  rows: PageViewTimestampRow[],
  dbThreshold: number,
): string | null {
  if (dbThreshold <= 0) {
    return rows[0]?.created_at ?? null;
  }

  const seenKeys = new Set<string>();
  for (const row of rows) {
    const key = row.network_hash ? `ip:${row.network_hash}` : `browser:${row.visitor_id}`;
    seenKeys.add(key);
    if (seenKeys.size >= dbThreshold) {
      return row.created_at;
    }
  }

  return null;
}
