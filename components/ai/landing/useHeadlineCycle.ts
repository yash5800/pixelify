'use client';
import { useEffect, useState } from 'react';

/** Replay counter for landing headlines: increments every `totalMs`. */
export function useHeadlineCycle(totalMs: number): number {
  const [cycle, setCycle] = useState(0);
  useEffect(() => {
    // Reduced-motion headlines are static (CSS animation:none) — don't remount on a timer.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setTimeout(() => setCycle((c) => c + 1), totalMs);
    return () => window.clearTimeout(id);
  }, [cycle, totalMs]);
  return cycle;
}
