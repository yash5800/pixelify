/**
 * Create dashboard config + pure filtering (Canva-layout rebuild, Task 1).
 *
 * Pure data/logic only — no React, no DOM — so the config invariants
 * (every nav href is a real route, every quick-action presetId exists in
 * STUDIO_FORMAT_PRESETS) are pinned by scripts/create-dashboard.test.mjs.
 * Icons are mapped in components/CreateHub.tsx by item id.
 */

import type { StudioFormatCategory } from './studioFormats';

export interface CreateNavItem {
  id: string;
  label: string;
  /** Unprefixed route ('/', '/create', '/editor', AI-tool routes) or an
   *  on-page anchor ('#your-projects') when `anchor` is true. Editor drawer
   *  entries carry a `?tab=` deep-link (templates/brand/apps) that
   *  StudioEditor resolves on mount. CreateHub prepends the locale prefix
   *  to routes at render time. */
  href: string;
  section: 'main' | 'ai-tools';
  anchor?: boolean;
}

export const CREATE_NAV_ITEMS: CreateNavItem[] = [
  { id: 'home', label: 'Home', href: '/', section: 'main' },
  { id: 'create', label: 'Create', href: '/create', section: 'main' },
  { id: 'templates', label: 'Templates', href: '/editor?tab=templates', section: 'main' },
  { id: 'projects', label: 'Your projects', href: '#your-projects', section: 'main', anchor: true },
  { id: 'brand-kit', label: 'Brand Kit', href: '/editor?tab=brand', section: 'main' },
  { id: 'apps-ai', label: 'Apps & AI', href: '/editor?tab=apps', section: 'main' },
  { id: 'upscaler', label: 'Upscaler', href: '/upscaler', section: 'ai-tools' },
  { id: 'bg-remover', label: 'BG Remover', href: '/bg_remove', section: 'ai-tools' },
  { id: 'object-remover', label: 'Object Remover', href: '/object-remover', section: 'ai-tools' },
  { id: 'face-enhancer', label: 'Face Enhancer', href: '/face-enhancer', section: 'ai-tools' },
  { id: 'colorizer', label: 'Colorizer', href: '/photo-colorizer', section: 'ai-tools' },
];

export interface CreateQuickAction {
  id: string;
  label: string;
  /** Existing STUDIO_FORMAT_PRESETS id; absent only for the custom-size action. */
  presetId?: string;
  customSize?: boolean;
}

export const CREATE_QUICK_ACTIONS: CreateQuickAction[] = [
  { id: 'quick-instagram-post', label: 'Instagram post', presetId: 'instagram-post' },
  { id: 'quick-instagram-story', label: 'Story', presetId: 'instagram-story' },
  { id: 'quick-youtube-thumbnail', label: 'YouTube thumbnail', presetId: 'youtube-thumbnail' },
  { id: 'quick-presentation', label: 'Presentation', presetId: 'presentation-16-9' },
  { id: 'quick-flyer', label: 'Poster / Flyer', presetId: 'flyer-a4' },
  { id: 'quick-resume', label: 'Resume', presetId: 'resume-a4' },
  { id: 'quick-custom-size', label: 'Custom size', customSize: true },
];

export type DashboardCategoryId = 'for-you' | StudioFormatCategory;

export interface DashboardTemplateLike {
  id: string;
  title: string;
  headline?: string;
  category?: string;
  tags?: string[];
  platforms?: readonly string[];
}

export const TEMPLATE_CATEGORY_PILLS: { id: DashboardCategoryId; label: string }[] = [
  { id: 'for-you', label: 'For you' },
  { id: 'social', label: 'Social media' },
  { id: 'presentation', label: 'Presentations' },
  { id: 'docs-resume', label: 'Resume & Docs' },
  { id: 'photo', label: 'Photo & Logo' },
  { id: 'print', label: 'Printables' },
];

const SOCIAL_PLATFORMS = ['instagram', 'facebook', 'whatsapp', 'x', 'pinterest', 'linkedin'];
const SOCIAL_CATEGORIES = [...SOCIAL_PLATFORMS, 'social media', 'social'];

function templateCategoryText(template: DashboardTemplateLike): string {
  return (template.category || '').trim().toLocaleLowerCase();
}

function templateTagSet(template: DashboardTemplateLike): Set<string> {
  return new Set((template.tags || []).map((tag) => tag.trim().toLocaleLowerCase()));
}

function matchesDashboardCategory(template: DashboardTemplateLike, category: DashboardCategoryId): boolean {
  if (category === 'for-you') return true;
  const cat = templateCategoryText(template);
  const platforms = template.platforms || [];
  const tags = templateTagSet(template);
  switch (category) {
    case 'social':
      return (
        platforms.some((p) => SOCIAL_PLATFORMS.includes(p)) ||
        SOCIAL_CATEGORIES.includes(cat) ||
        SOCIAL_PLATFORMS.some((p) => tags.has(p))
      );
    case 'presentation':
      return platforms.includes('presentation') || cat.includes('presentation') || cat === 'slide cover';
    case 'docs-resume':
      return (
        platforms.includes('docs') ||
        platforms.includes('resume') ||
        cat === 'document' ||
        cat === 'docs' ||
        cat.includes('resume')
      );
    case 'photo':
      return platforms.includes('photo') || cat === 'logo' || cat.includes('photo') || tags.has('photo');
    case 'print':
      return cat === 'print' || cat.includes('print') || tags.has('print');
    default:
      return true;
  }
}

function templateMatchesQuery(template: DashboardTemplateLike, needle: string): boolean {
  if (!needle) return true;
  const haystack = [
    template.id,
    template.title,
    template.headline || '',
    template.category || '',
    ...(template.tags || []),
    ...(template.platforms || []),
  ]
    .join(' ')
    .toLocaleLowerCase();
  return haystack.includes(needle);
}

/**
 * Pure template filter for the dashboard rails: category pill ∩ search
 * query, order preserved. Empty query + 'for-you' returns every template
 * (callers cap the mounted render window — never mount the full library).
 */
/** Max template cards mounted in the recommended rail at once. Broad
 *  searches/categories can match hundreds of the 551 templates; the rail
 *  mounts only this window (plus a "See all" link to the full editor
 *  library) so first paint never mounts the whole corpus. */
export const DASHBOARD_TEMPLATE_RAIL_CAP = 36;
/** Max project cards mounted in the Your projects rail at once. */
export const DASHBOARD_PROJECT_RAIL_CAP = 12;

/** First `cap` items (order preserved, input unmutated); cap <= 0 yields []. */
export function capRenderWindow<T>(items: readonly T[], cap: number): T[] {
  if (!Number.isFinite(cap) || cap <= 0) return [];
  return items.slice(0, Math.floor(cap));
}

export interface DashboardSearchCounts {
  templates: number;
  quickPresets: number;
  taxonomyPresets: number;
  pilotTemplates: number;
  projects: number;
}

/** True when any dashboard surface has a result for the current search —
 *  drives the combined no-results state (query matches nothing anywhere). */
export function dashboardHasAnyResults(counts: DashboardSearchCounts): boolean {
  return (
    counts.templates > 0 ||
    counts.quickPresets > 0 ||
    counts.taxonomyPresets > 0 ||
    counts.pilotTemplates > 0 ||
    counts.projects > 0
  );
}

/** Max taxonomy preset cards mounted while searching. A broad query can
 *  match most of the ~282-preset taxonomy; groups render expanded during
 *  search, so the total across groups is capped (first groups win, in
 *  order) and the UI notes the truncation. */
export const DASHBOARD_TAXONOMY_SEARCH_CAP = 60;

/**
 * Per-group render counts under a TOTAL cap across groups (order
 * preserved): `counts[i]` is how many of group i's presets to mount.
 * cap <= 0 yields all zeros; input groups are never mutated.
 */
export function capGroupedRenderCounts<T extends { presets: readonly unknown[] }>(
  groups: readonly T[],
  cap: number
): number[] {
  if (!Number.isFinite(cap) || cap <= 0) return groups.map(() => 0);
  let remaining = Math.floor(cap);
  return groups.map((group) => {
    const count = Math.min(group.presets.length, remaining);
    remaining -= count;
    return count;
  });
}

export interface AllSizesVisibilityInput {
  /** Manual toggle state (the "All sizes by group" button). */
  manualOpen: boolean;
  /** Search typing / non-default category force the section open. */
  forcedOpen: boolean;
  /** User collapsed the section while it was forced open (override). */
  collapsed: boolean;
}

/**
 * All-sizes section visibility: forced-open (searching or browsing a
 * category) wins unless the user explicitly collapsed it; otherwise the
 * manual toggle decides. Pure so the toggle can never disagree with
 * `aria-expanded` (final-fix2 Item 4).
 */
export function resolveAllSizesVisible(input: AllSizesVisibilityInput): boolean {
  return input.forcedOpen ? !input.collapsed : input.manualOpen;
}

/** Next toggle state: while forced, flip the collapse override; otherwise
 *  flip the manual open flag. The untouched field is carried through. */
export function nextAllSizesToggleState(input: AllSizesVisibilityInput): AllSizesVisibilityInput {
  const nextVisible = !resolveAllSizesVisible(input);
  return input.forcedOpen
    ? { ...input, collapsed: !nextVisible }
    : { ...input, manualOpen: nextVisible };
}

export function filterDashboardTemplates<T extends DashboardTemplateLike>(
  templates: readonly T[],
  query: string,
  category: DashboardCategoryId
): T[] {
  const needle = query.trim().toLocaleLowerCase();
  return templates.filter(
    (template) => matchesDashboardCategory(template, category) && templateMatchesQuery(template, needle)
  );
}
