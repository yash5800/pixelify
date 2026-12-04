import { NextRequest, NextResponse } from 'next/server';
import { supabaseGet, supabaseRpc } from '@/lib/supabase-admin';
import { verifiedVisitorId } from '@/lib/visitor-auth';

export const dynamic = 'force-dynamic';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type PlayerRow = { id: string; created_at?: string; country_code?: string | null; score?: number; rank?: number };
type LegacyLeaderboardRow = { user_id: string; score: number; users: Omit<PlayerRow, 'score' | 'rank'> & { username: string | null; display_name: string; avatar_url: string | null } };
type LeaderboardData = {
  top: PlayerRow[];
  position: PlayerRow | null;
  stats: { participants: number };
  page?: number;
  pageSize?: number;
  totalPlayers?: number;
  totalPages?: number;
};

export async function GET(request: NextRequest) {
  try {
    const visitorId = verifiedVisitorId(request);
    const requestedPeriod = new URL(request.url).searchParams.get('period');
    const period = requestedPeriod === 'week' || requestedPeriod === 'month' ? requestedPeriod : 'all';
    const requestedPage = Number(new URL(request.url).searchParams.get('page'));
    const page = Number.isFinite(requestedPage) ? Math.max(1, Math.floor(requestedPage)) : 1;
    const pageSize = 100;
    const rawCountryCode = request.headers.get('x-vercel-ip-country')?.toUpperCase();
    const requestCountryCode = rawCountryCode && /^[A-Z]{2}$/.test(rawCountryCode) && rawCountryCode !== 'XX'
      ? rawCountryCode
      : null;
    let data: LeaderboardData;
    try {
      data = await supabaseRpc<LeaderboardData>('get_leaderboard_page_data', {
        p_visitor_id: visitorId,
        p_period: period,
        p_page: page,
        p_page_size: pageSize,
      });
    } catch (error) {
      // Keep the board live while the new pagination migration is being rolled
      // out. The legacy RPC still supplies the visitor's global position and
      // participant count; fetch all-time page rows directly so its old 101-row
      // cap cannot truncate users from later pages.
      if (!(error instanceof Error) || !error.message.includes('(404)')) throw error;
      let legacy: LeaderboardData;
      try {
        legacy = await supabaseRpc<LeaderboardData>('get_leaderboard_data', { p_visitor_id: visitorId, p_period: period });
      } catch (legacyError) {
        if (!(legacyError instanceof Error) || !legacyError.message.includes('(404)') || period !== 'all') throw legacyError;
        legacy = await supabaseRpc<LeaderboardData>('get_leaderboard_data', { p_visitor_id: visitorId });
      }
      const participantCount = Number(legacy.stats?.participants) || legacy.top.length;
      const totalPlayers = period === 'all' ? participantCount : legacy.top.length;
      const pageRows = period === 'all'
        ? await supabaseGet<LegacyLeaderboardRow[]>(
          `leaderboard?select=user_id,score,users!inner(id,username,display_name,avatar_url,country_code,created_at)&score=gt.0&order=score.desc,users(created_at).asc,user_id.asc&limit=${pageSize}&offset=${(page - 1) * pageSize}`,
        )
        : legacy.top.slice((page - 1) * pageSize, page * pageSize);
      data = {
        ...legacy,
        top: period === 'all'
          ? (pageRows as LegacyLeaderboardRow[]).map((row, index) => ({
            ...row.users,
            score: row.score,
            rank: (page - 1) * pageSize + index + 1,
          }))
          : pageRows as PlayerRow[],
        page,
        pageSize,
        totalPlayers,
        totalPages: Math.max(1, Math.ceil(totalPlayers / pageSize)),
      };
    }
    const playerIds = [...new Set([...data.top.map((player) => player.id), ...(data.position ? [data.position.id] : [])])]
      .filter((id) => UUID.test(id));

    if (playerIds.length) {
      try {
        const profileRows = await supabaseGet<Array<{ id: string; created_at: string }>>(
          `users?select=id,created_at&id=in.(${playerIds.map(encodeURIComponent).join(',')})`,
        );
        const createdAtById = new Map(profileRows.map((profile) => [profile.id, profile.created_at]));
        data.top = data.top.map((player) => ({ ...player, created_at: createdAtById.get(player.id) ?? player.created_at }));
        if (data.position) {
          data.position = { ...data.position, created_at: createdAtById.get(data.position.id) ?? data.position.created_at };
        }
      } catch {
        // The rankings remain available if profile dates cannot be fetched.
      }
    }

    // Keep presentation order deterministic; SQL ranks are already unique
    // (score desc, join date asc, id asc) so this mirrors the SQL ordering.
    data.top = data.top.slice().sort((a, b) =>
      (b.score ?? 0) - (a.score ?? 0) ||
      (a.created_at ?? '').localeCompare(b.created_at ?? '') || a.id.localeCompare(b.id));

    if (visitorId && requestCountryCode && period === 'all') {
      data.top = data.top.map((player) => player.id === visitorId && !player.country_code
        ? { ...player, country_code: requestCountryCode }
        : player);
      if (data.position?.id === visitorId && !data.position.country_code) {
        data.position = { ...data.position, country_code: requestCountryCode };
      }
    }

    if (data.position) {
      const topPosition = data.top.find((player) => player.id === data.position?.id);
      if (topPosition) data.position = topPosition;
    }

    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[api/leaderboard] Failed to load leaderboard:', error);
    return NextResponse.json({ error: 'Leaderboard is temporarily unavailable.' }, { status: 503 });
  }
}
