import type { Milestone1000Status } from './milestone';

export type PublicStats = {
  uniqueVisitors: number;
  pageViews: number;
  todayVisitors?: number;
  participants?: number;
  milestone1000?: Milestone1000Status;
};

export const VISITOR_STATS_UPDATED_EVENT = 'pixelify:visitor-stats-updated';

let latestStats: PublicStats | null = null;
let inFlightStatsPromise: Promise<PublicStats | null> | null = null;

export function getLatestPublicStats(): PublicStats | null {
  return latestStats;
}

export function publishPublicStats(stats: PublicStats): void {
  latestStats = stats;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<PublicStats>(VISITOR_STATS_UPDATED_EVENT, { detail: stats }));
  }
}

export function fetchPublicStats(forceRefresh = false): Promise<PublicStats | null> {
  if (!forceRefresh && inFlightStatsPromise) {
    return inFlightStatsPromise;
  }

  const request = fetch('/api/stats', { cache: 'no-store' })
    .then((res) => (res.ok ? (res.json() as Promise<PublicStats>) : null))
    .then((data) => {
      if (data && typeof data.uniqueVisitors === 'number') {
        publishPublicStats(data);
        return data;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      if (inFlightStatsPromise === request) {
        inFlightStatsPromise = null;
      }
    });

  inFlightStatsPromise = request;
  return request;
}

export function subscribePublicStats(callback: (stats: PublicStats) => void): () => void {
  if (latestStats) {
    callback(latestStats);
  }
  if (typeof window === 'undefined') {
    return () => {};
  }
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<PublicStats>).detail;
    if (detail) callback(detail);
  };
  window.addEventListener(VISITOR_STATS_UPDATED_EVENT, handler);
  return () => window.removeEventListener(VISITOR_STATS_UPDATED_EVENT, handler);
}
