export type CountryUserCount = { countryCode: string; count: number };

const ISO_2 = /^[A-Z]{2}$/;

/** Validates and sorts country count rows returned by get_country_user_counts. */
export function normalizeCountryCounts(rows: unknown): CountryUserCount[] {
  if (!Array.isArray(rows)) return [];

  const countries: CountryUserCount[] = [];
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const { country_code, count } = row as Record<string, unknown>;
    if (typeof country_code !== 'string' || !ISO_2.test(country_code) || country_code === 'XX') continue;

    const value = typeof count === 'number'
      ? count
      : typeof count === 'string' && count.trim() !== ''
        ? Number(count)
        : NaN;
    if (!Number.isSafeInteger(value) || value <= 0) continue;

    countries.push({ countryCode: country_code, count: value });
  }

  return countries.sort((a, b) => b.count - a.count || a.countryCode.localeCompare(b.countryCode));
}
