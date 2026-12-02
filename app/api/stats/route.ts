import { NextResponse } from 'next/server';
import { supabaseGet, supabaseRpc } from '@/lib/supabase-admin';
import {
  evaluateMilestone1000,
  MILESTONE_TARGET,
  type PageViewTimestampRow,
} from '@/lib/milestone';

export const dynamic = 'force-dynamic';

const HISTORICAL_UNIQUE_VISITORS = 77;
const HISTORICAL_PAGE_VIEWS = 77;
const DB_VISITOR_THRESHOLD = MILESTONE_TARGET - HISTORICAL_UNIQUE_VISITORS;

type PublicStatsRpc = {
  uniqueVisitors?: number;
  pageViews?: number;
  todayVisitors?: number;
  participants?: number;
};

let cached1000ReachedAt: string | null = null;
let inFlightMilestoneLookup: Promise<string | null> | null = null;

async function resolveMilestone1000ReachedAt(): Promise<string | null> {
  if (cached1000ReachedAt) return cached1000ReachedAt;
  if (inFlightMilestoneLookup) return inFlightMilestoneLookup;

  inFlightMilestoneLookup = (async () => {
    try {
      const seenKeys = new Set<string>();
      const pageSize = 1000;
      let offset = 0;

      // Scan page_views chronologically in 1,000-row chunks and stop immediately
      // once the 1,000th visitor threshold is hit.
      for (let page = 0; page < 50; page++) {
        const rows = await supabaseGet<PageViewTimestampRow[]>(
          `page_views?select=visitor_id,network_hash,created_at&order=created_at.asc,id.asc&limit=${pageSize}&offset=${offset}`
        );
        if (!Array.isArray(rows) || rows.length === 0) break;

        for (const row of rows) {
          const key = row.network_hash ? `ip:${row.network_hash}` : `browser:${row.visitor_id}`;
          seenKeys.add(key);
          if (seenKeys.size >= DB_VISITOR_THRESHOLD) {
            cached1000ReachedAt = row.created_at;
            return cached1000ReachedAt;
          }
        }

        if (rows.length < pageSize) break;
        offset += pageSize;
      }
    } catch {
      // Fallback below if chronological page_views query is temporarily unavailable.
    }
    cached1000ReachedAt = new Date().toISOString();
    return cached1000ReachedAt;
  })().finally(() => {
    inFlightMilestoneLookup = null;
  });

  return inFlightMilestoneLookup;
}

export async function GET() {
  try {
    const stats = await supabaseRpc<PublicStatsRpc>('get_public_stats');
    const uniqueVisitors = (stats?.uniqueVisitors ?? 0) + HISTORICAL_UNIQUE_VISITORS;
    const pageViews = (stats?.pageViews ?? 0) + HISTORICAL_PAGE_VIEWS;
    const reachedAt = uniqueVisitors >= MILESTONE_TARGET ? await resolveMilestone1000ReachedAt() : null;
    const milestone1000 = evaluateMilestone1000(uniqueVisitors, reachedAt);

    return NextResponse.json(
      {
        ...stats,
        uniqueVisitors,
        pageViews,
        milestone1000,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json({ error: 'Visitor totals are unavailable.' }, { status: 503 });
  }
}
