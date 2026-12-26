/**
 * Time-aware greeting helper using the user's local clock and saved
 * leaderboard display name (fallback: "Sensei").
 */

export type GreetingPeriod = 'morning' | 'afternoon' | 'evening' | 'night';

export interface GreetingResult {
  period: GreetingPeriod;
  salutation: string;
  name: string;
  text: string;
}

export const DEFAULT_GREETING_NAME = 'Sensei';

export function resolveGreetingPeriod(hour: number): GreetingPeriod {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 21) return 'evening';
  return 'night';
}

export function getSalutationForPeriod(period: GreetingPeriod): string {
  switch (period) {
    case 'morning':
      return 'Good morning';
    case 'afternoon':
      return 'Good afternoon';
    case 'evening':
      return 'Good evening';
    case 'night':
      return 'Good night';
  }
}

export function normalizeGreetingName(rawName?: string | null): string {
  const cleaned = (rawName || '').trim().replace(/\s+/g, ' ');
  return cleaned || DEFAULT_GREETING_NAME;
}

export function buildGreeting(date: Date = new Date(), rawName?: string | null): GreetingResult {
  const period = resolveGreetingPeriod(date.getHours());
  const salutation = getSalutationForPeriod(period);
  const name = normalizeGreetingName(rawName);
  return {
    period,
    salutation,
    name,
    text: `${salutation}, ${name}`,
  };
}

export function getLocalTimeRegionLabel(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!tz) return '';
    const city = tz.split('/').pop()?.replace(/_/g, ' ');
    return city || tz;
  } catch {
    return '';
  }
}
