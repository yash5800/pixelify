import { NextResponse } from 'next/server';
import { supabaseRpc } from '@/lib/supabase-admin';
import { normalizeCountryCounts } from '@/lib/country-stats';

export const dynamic = 'force-dynamic';

type CountryCountRow = { country_code: string; count: number | string };

export async function GET() {
  try {
    const rows = await supabaseRpc<CountryCountRow[]>('get_country_user_counts');
    const countries = normalizeCountryCounts(rows);
    const totalUsers = countries.reduce((sum, country) => sum + country.count, 0);
    return NextResponse.json(
      { countries, totalUsers },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    // Keep the leaderboard healthy while the country-counts migration rolls out.
    console.error('[api/country-stats] Failed to load country counts:', error);
    return NextResponse.json(
      { countries: [], totalUsers: 0 },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
