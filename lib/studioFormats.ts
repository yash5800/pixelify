import type { SizePresetGroup } from './sizePresetTaxonomy';

export type StudioFormatPlatform =
  | 'instagram'
  | 'youtube'
  | 'facebook'
  | 'whatsapp'
  | 'x'
  | 'pinterest'
  | 'linkedin'
  | 'presentation'
  | 'resume'
  | 'docs'
  | 'photo'
  | 'print';

export type StudioFormatCategory =
  | 'social'
  | 'presentation'
  | 'docs-resume'
  | 'photo'
  | 'print';

export type StudioSafeZoneKind =
  | 'youtube-banner'
  | 'story-ui'
  | 'circle-avatar'
  | 'cover-avatar-left'
  | 'facebook-cover';

export interface StudioFormatPreset {
  id: string;
  title: string;
  shortTitle?: string;
  platform: StudioFormatPlatform;
  category: StudioFormatCategory;
  width: number;
  height: number;
  ratio: string;
  description: string;
  colors: [string, string];
  badge: string;
  docMode?: 'auto';
  safeZone?: StudioSafeZoneKind;
  defaultTemplate?: string;
  featured?: boolean;
}

export const DEFAULT_STUDIO_WIDTH = 1200;
export const DEFAULT_STUDIO_HEIGHT = 900;
export const MAX_STUDIO_SIDE = 8192;
export const MAX_STUDIO_PIXELS = 24_000_000;

export const STUDIO_PLATFORM_LABELS: Record<StudioFormatPlatform, string> = {
  instagram: 'Instagram',
  youtube: 'YouTube',
  facebook: 'Facebook',
  whatsapp: 'WhatsApp',
  x: 'X (Twitter)',
  pinterest: 'Pinterest',
  linkedin: 'LinkedIn',
  presentation: 'Presentation',
  resume: 'Resume',
  docs: 'Docs',
  photo: 'Photo',
  print: 'Print',
};

export const STUDIO_FORMAT_PRESETS: StudioFormatPreset[] = [
  // ── Instagram ───────────────────────────────────────────────────────────
  {
    id: 'instagram-post',
    title: 'Instagram Post (Square)',
    shortTitle: 'IG Post',
    platform: 'instagram',
    category: 'social',
    width: 1080,
    height: 1080,
    ratio: '1:1',
    description: '1080 × 1080 px · Square feed post',
    colors: ['#f43f5e', '#d946ef'],
    badge: 'IG 1:1',
    featured: true,
  },
  {
    id: 'instagram-portrait',
    title: 'Instagram Post (4:5)',
    shortTitle: 'IG Portrait',
    platform: 'instagram',
    category: 'social',
    width: 1080,
    height: 1350,
    ratio: '4:5',
    description: '1080 × 1350 px · Tall feed portrait',
    colors: ['#d44df0', '#ff7a3d'],
    badge: 'IG 4:5',
  },
  {
    id: 'instagram-story',
    title: 'Instagram Story',
    shortTitle: 'IG Story',
    platform: 'instagram',
    category: 'social',
    width: 1080,
    height: 1920,
    ratio: '9:16',
    description: '1080 × 1920 px · Full-screen vertical story',
    colors: ['#8b5cf6', '#ec4899'],
    badge: 'STORY',
    safeZone: 'story-ui',
    featured: true,
  },
  {
    id: 'instagram-reel-cover',
    title: 'Instagram Reel Cover',
    shortTitle: 'Reel Cover',
    platform: 'instagram',
    category: 'social',
    width: 1080,
    height: 1920,
    ratio: '9:16',
    description: '1080 × 1920 px · Vertical cover with center crop',
    colors: ['#ec4899', '#f97316'],
    badge: 'REEL',
    safeZone: 'story-ui',
  },
  {
    id: 'instagram-landscape',
    title: 'Instagram Landscape Post',
    shortTitle: 'IG Landscape',
    platform: 'instagram',
    category: 'social',
    width: 1080,
    height: 566,
    ratio: '1.91:1',
    description: '1080 × 566 px · Wide feed post',
    colors: ['#fb7185', '#f59e0b'],
    badge: 'WIDE',
  },
  {
    id: 'instagram-profile',
    title: 'Instagram Profile Picture',
    shortTitle: 'IG Avatar',
    platform: 'instagram',
    category: 'social',
    width: 1080,
    height: 1080,
    ratio: '1:1',
    description: '1080 × 1080 px · Circular profile badge',
    colors: ['#c026d3', '#3b82f6'],
    badge: 'DP',
    safeZone: 'circle-avatar',
  },

  // ── YouTube ─────────────────────────────────────────────────────────────
  {
    id: 'youtube-thumbnail',
    title: 'YouTube Thumbnail',
    shortTitle: 'YT Thumb',
    platform: 'youtube',
    category: 'social',
    width: 1280,
    height: 720,
    ratio: '16:9',
    description: '1280 × 720 px · High-CTR video thumbnail',
    colors: ['#ff3b5c', '#ff7a3d'],
    badge: 'YT 16:9',
    featured: true,
  },
  {
    id: 'youtube-banner',
    title: 'YouTube Banner',
    shortTitle: 'YT Banner',
    platform: 'youtube',
    category: 'social',
    width: 2560,
    height: 1440,
    ratio: '16:9',
    description: '2560 × 1440 px · Channel art with 1546×423 safe zone',
    colors: ['#dc2626', '#991b1b'],
    badge: 'BANNER',
    safeZone: 'youtube-banner',
  },
  {
    id: 'youtube-shorts',
    title: 'YouTube Shorts',
    shortTitle: 'YT Shorts',
    platform: 'youtube',
    category: 'social',
    width: 1080,
    height: 1920,
    ratio: '9:16',
    description: '1080 × 1920 px · Vertical Shorts frame',
    colors: ['#ef4444', '#f97316'],
    badge: 'SHORTS',
    safeZone: 'story-ui',
  },
  {
    id: 'youtube-profile',
    title: 'YouTube Profile Picture',
    shortTitle: 'YT Avatar',
    platform: 'youtube',
    category: 'social',
    width: 800,
    height: 800,
    ratio: '1:1',
    description: '800 × 800 px · Channel avatar icon',
    colors: ['#b91c1c', '#ef4444'],
    badge: 'YT DP',
    safeZone: 'circle-avatar',
  },
  {
    id: 'youtube-community',
    title: 'YouTube Community Post',
    shortTitle: 'YT Post',
    platform: 'youtube',
    category: 'social',
    width: 1080,
    height: 1080,
    ratio: '1:1',
    description: '1080 × 1080 px · Square community update',
    colors: ['#e11d48', '#fb7185'],
    badge: 'YT POST',
  },

  // ── Facebook ────────────────────────────────────────────────────────────
  {
    id: 'facebook-post',
    title: 'Facebook Post',
    shortTitle: 'FB Post',
    platform: 'facebook',
    category: 'social',
    width: 940,
    height: 788,
    ratio: '940:788',
    description: '940 × 788 px · Standard feed post',
    colors: ['#2563eb', '#0099ff'],
    badge: 'FB POST',
  },
  {
    id: 'facebook-cover',
    title: 'Facebook Cover (Landscape)',
    shortTitle: 'FB Cover',
    platform: 'facebook',
    category: 'social',
    width: 851,
    height: 315,
    ratio: '851:315',
    description: '851 × 315 px · Page & profile cover banner',
    colors: ['#1d4ed8', '#38bdf8'],
    badge: 'COVER',
    safeZone: 'facebook-cover',
  },
  {
    id: 'facebook-event',
    title: 'Facebook Event Cover',
    shortTitle: 'FB Event',
    platform: 'facebook',
    category: 'social',
    width: 1920,
    height: 1005,
    ratio: '1.91:1',
    description: '1920 × 1005 px · High-res event banner',
    colors: ['#1e40af', '#0ea5e9'],
    badge: 'EVENT',
  },
  {
    id: 'facebook-story',
    title: 'Facebook Story',
    shortTitle: 'FB Story',
    platform: 'facebook',
    category: 'social',
    width: 1080,
    height: 1920,
    ratio: '9:16',
    description: '1080 × 1920 px · Full-screen story',
    colors: ['#2563eb', '#6366f1'],
    badge: 'FB 9:16',
    safeZone: 'story-ui',
  },
  {
    id: 'facebook-profile',
    title: 'Facebook Profile Picture',
    shortTitle: 'FB Avatar',
    platform: 'facebook',
    category: 'social',
    width: 1080,
    height: 1080,
    ratio: '1:1',
    description: '1080 × 1080 px · Circular profile picture',
    colors: ['#1d4ed8', '#60a5fa'],
    badge: 'FB DP',
    safeZone: 'circle-avatar',
  },
  {
    id: 'facebook-ad',
    title: 'Facebook Link / Ad Image',
    shortTitle: 'FB Ad',
    platform: 'facebook',
    category: 'social',
    width: 1200,
    height: 628,
    ratio: '1.91:1',
    description: '1200 × 628 px · Link preview & ad card',
    colors: ['#0284c7', '#2563eb'],
    badge: 'FB AD',
  },

  // ── WhatsApp ────────────────────────────────────────────────────────────
  {
    id: 'whatsapp-status',
    title: 'WhatsApp Status',
    shortTitle: 'WA Status',
    platform: 'whatsapp',
    category: 'social',
    width: 1080,
    height: 1920,
    ratio: '9:16',
    description: '1080 × 1920 px · Vertical Status update',
    colors: ['#16a34a', '#22c55e'],
    badge: 'STATUS',
    safeZone: 'story-ui',
  },
  {
    id: 'whatsapp-profile',
    title: 'WhatsApp Profile Photo',
    shortTitle: 'WA Avatar',
    platform: 'whatsapp',
    category: 'social',
    width: 800,
    height: 800,
    ratio: '1:1',
    description: '800 × 800 px · Circular profile DP',
    colors: ['#15803d', '#4ade80'],
    badge: 'WA DP',
    safeZone: 'circle-avatar',
  },

  // ── X (Twitter) ─────────────────────────────────────────────────────────
  {
    id: 'x-post',
    title: 'X Post',
    shortTitle: 'X Post',
    platform: 'x',
    category: 'social',
    width: 1600,
    height: 900,
    ratio: '16:9',
    description: '1600 × 900 px · Landscape timeline image',
    colors: ['#18181b', '#3f3f46'],
    badge: 'X 16:9',
  },
  {
    id: 'x-square-post',
    title: 'X Square Post',
    shortTitle: 'X Square',
    platform: 'x',
    category: 'social',
    width: 1080,
    height: 1080,
    ratio: '1:1',
    description: '1080 × 1080 px · Square feed card',
    colors: ['#09090b', '#27272a'],
    badge: 'X 1:1',
  },
  {
    id: 'x-header',
    title: 'X Header Banner',
    shortTitle: 'X Header',
    platform: 'x',
    category: 'social',
    width: 1500,
    height: 500,
    ratio: '3:1',
    description: '1500 × 500 px · Profile header with avatar safe zone',
    colors: ['#111827', '#334155'],
    badge: 'X 3:1',
    safeZone: 'cover-avatar-left',
  },
  {
    id: 'x-profile',
    title: 'X Profile Picture',
    shortTitle: 'X Avatar',
    platform: 'x',
    category: 'social',
    width: 400,
    height: 400,
    ratio: '1:1',
    description: '400 × 400 px · Circular profile photo',
    colors: ['#18181b', '#52525b'],
    badge: 'X DP',
    safeZone: 'circle-avatar',
  },

  // ── Pinterest ───────────────────────────────────────────────────────────
  {
    id: 'pinterest-pin',
    title: 'Pinterest Pin',
    shortTitle: 'Pin 2:3',
    platform: 'pinterest',
    category: 'social',
    width: 1000,
    height: 1500,
    ratio: '2:3',
    description: '1000 × 1500 px · Standard 2:3 vertical Pin',
    colors: ['#e11d48', '#be123c'],
    badge: 'PIN 2:3',
    featured: true,
  },
  {
    id: 'pinterest-long-pin',
    title: 'Pinterest Long Pin',
    shortTitle: 'Long Pin',
    platform: 'pinterest',
    category: 'social',
    width: 1000,
    height: 2100,
    ratio: '10:21',
    description: '1000 × 2100 px · Tall infographic Pin',
    colors: ['#be123c', '#f43f5e'],
    badge: 'LONG PIN',
  },
  {
    id: 'pinterest-square',
    title: 'Pinterest Square Pin',
    shortTitle: 'Square Pin',
    platform: 'pinterest',
    category: 'social',
    width: 1000,
    height: 1000,
    ratio: '1:1',
    description: '1000 × 1000 px · Square Pin',
    colors: ['#dc2626', '#fb7185'],
    badge: 'PIN 1:1',
  },
  {
    id: 'pinterest-board-cover',
    title: 'Pinterest Board Cover',
    shortTitle: 'Board Cover',
    platform: 'pinterest',
    category: 'social',
    width: 600,
    height: 600,
    ratio: '1:1',
    description: '600 × 600 px · Board thumbnail cover',
    colors: ['#9f1239', '#e11d48'],
    badge: 'BOARD',
  },

  // ── LinkedIn ────────────────────────────────────────────────────────────
  {
    id: 'linkedin-background',
    title: 'LinkedIn Background Photo',
    shortTitle: 'LI Banner',
    platform: 'linkedin',
    category: 'social',
    width: 1584,
    height: 396,
    ratio: '4:1',
    description: '1584 × 396 px · Personal banner with avatar guide',
    colors: ['#0a66c2', '#0284c7'],
    badge: 'LI 4:1',
    safeZone: 'cover-avatar-left',
  },
  {
    id: 'linkedin-post',
    title: 'LinkedIn Post (Landscape)',
    shortTitle: 'LI Post',
    platform: 'linkedin',
    category: 'social',
    width: 1200,
    height: 627,
    ratio: '1.91:1',
    description: '1200 × 627 px · Feed share & article image',
    colors: ['#0369a1', '#0ea5e9'],
    badge: 'LI POST',
  },
  {
    id: 'linkedin-square',
    title: 'LinkedIn Square Post',
    shortTitle: 'LI Square',
    platform: 'linkedin',
    category: 'social',
    width: 1200,
    height: 1200,
    ratio: '1:1',
    description: '1200 × 1200 px · High-visibility square post',
    colors: ['#0a66c2', '#38bdf8'],
    badge: 'LI 1:1',
  },
  {
    id: 'linkedin-carousel',
    title: 'LinkedIn Carousel Slide',
    shortTitle: 'LI Carousel',
    platform: 'linkedin',
    category: 'social',
    width: 1080,
    height: 1350,
    ratio: '4:5',
    description: '1080 × 1350 px · Multi-slide PDF carousel',
    colors: ['#075985', '#0099ff'],
    badge: 'SLIDE',
  },
  {
    id: 'linkedin-company-cover',
    title: 'LinkedIn Company Cover',
    shortTitle: 'LI Company',
    platform: 'linkedin',
    category: 'social',
    width: 1128,
    height: 191,
    ratio: '5.9:1',
    description: '1128 × 191 px · Company page header',
    colors: ['#1d4ed8', '#0a66c2'],
    badge: 'CO COVER',
  },
  {
    id: 'linkedin-profile',
    title: 'LinkedIn Profile Photo',
    shortTitle: 'LI Avatar',
    platform: 'linkedin',
    category: 'social',
    width: 800,
    height: 800,
    ratio: '1:1',
    description: '800 × 800 px · Circular portrait avatar',
    colors: ['#0a66c2', '#60a5fa'],
    badge: 'LI DP',
    safeZone: 'circle-avatar',
  },

  // ── Presentations ───────────────────────────────────────────────────────
  {
    id: 'presentation-16-9',
    title: 'Presentation (16:9)',
    shortTitle: 'Slides 16:9',
    platform: 'presentation',
    category: 'presentation',
    width: 1920,
    height: 1080,
    ratio: '16:9',
    description: '1920 × 1080 px · Widescreen HD deck',
    colors: ['#4f46e5', '#0099ff'],
    badge: '16:9',
    featured: true,
  },
  {
    id: 'presentation-4-3',
    title: 'Presentation (4:3)',
    shortTitle: 'Slides 4:3',
    platform: 'presentation',
    category: 'presentation',
    width: 1600,
    height: 1200,
    ratio: '4:3',
    description: '1600 × 1200 px · Classic projector format',
    colors: ['#6366f1', '#8b5cf6'],
    badge: '4:3',
  },
  {
    id: 'presentation-mobile',
    title: 'Mobile Presentation (9:16)',
    shortTitle: 'Mobile Deck',
    platform: 'presentation',
    category: 'presentation',
    width: 1080,
    height: 1920,
    ratio: '9:16',
    description: '1080 × 1920 px · Phone-first pitch deck',
    colors: ['#7c3aed', '#0099ff'],
    badge: '9:16',
  },

  // ── Resume & Docs ───────────────────────────────────────────────────────
  {
    id: 'doc-a4',
    title: 'Document (A4, Portrait)',
    shortTitle: 'Doc A4',
    platform: 'docs',
    category: 'docs-resume',
    width: 2480,
    height: 3508,
    ratio: 'A4',
    description: '21 × 29.7 cm · A4 Portrait (300 DPI)',
    colors: ['#5b2eff', '#00d4ff'],
    badge: 'A4',
    featured: true,
  },
  {
    id: 'resume-a4',
    title: 'Resume (A4, Portrait)',
    shortTitle: 'Resume A4',
    platform: 'resume',
    category: 'docs-resume',
    width: 2480,
    height: 3508,
    ratio: 'A4',
    description: '21 × 29.7 cm · A4 Portrait (300 DPI)',
    colors: ['#6d28ff', '#06d6f5'],
    badge: 'RESUME',
    featured: true,
  },
  {
    id: 'resume-letter',
    title: 'Resume (US Letter)',
    shortTitle: 'Letter CV',
    platform: 'resume',
    category: 'docs-resume',
    width: 2550,
    height: 3300,
    ratio: '8.5:11',
    description: '2550 × 3300 px · Print-ready US Letter resume',
    colors: ['#047857', '#10b981'],
    badge: 'LETTER',
  },
  {
    id: 'docs-auto',
    title: 'Create Docs (Auto size)',
    shortTitle: 'Auto Doc',
    platform: 'docs',
    category: 'docs-resume',
    width: 1240,
    height: 1600,
    ratio: 'doc',
    description: 'Auto-growing page height · Vertical flow & Fit-to-Content',
    colors: ['#0099ff', '#00ff85'],
    badge: 'AUTO DOC',
    docMode: 'auto',
    featured: true,
  },

  // ── Photo & Printables ──────────────────────────────────────────────────
  {
    id: 'logo',
    title: 'Logo',
    shortTitle: 'Logo',
    platform: 'photo',
    category: 'photo',
    width: 1080,
    height: 1080,
    ratio: '1:1',
    description: '1080 × 1080 px · Brand mark & icon canvas',
    colors: ['#0099ff', '#6a4cf5'],
    badge: 'CO',
  },
  {
    id: 'photo-edit',
    title: 'Photo Editor',
    shortTitle: 'Photo',
    platform: 'photo',
    category: 'photo',
    width: 1200,
    height: 900,
    ratio: '4:3',
    description: 'Open an image on the Pixelify canvas',
    colors: ['#d44df0', '#6a4cf5'],
    badge: 'PHOTO',
  },
  {
    id: 'flyer-a4',
    title: 'Flyer (A4 Portrait)',
    shortTitle: 'Flyer',
    platform: 'print',
    category: 'print',
    width: 2480,
    height: 3508,
    ratio: 'A4',
    description: '2480 × 3508 px · Promotional print layout',
    colors: ['#d44df0', '#ff5577'],
    badge: 'FLYER',
  },
  {
    id: 'business-card',
    title: 'Business Card',
    shortTitle: 'Card',
    platform: 'print',
    category: 'print',
    width: 1050,
    height: 600,
    ratio: '7:4',
    description: '1050 × 600 px · 3.5 × 2 in print card (300 DPI)',
    colors: ['#0099ff', '#00ff85'],
    badge: 'CARD',
  },
];

export function findStudioFormatById(id?: string | null): StudioFormatPreset | undefined {
  if (!id) return undefined;
  return STUDIO_FORMAT_PRESETS.find((preset) => preset.id === id);
}

export function findMatchingStudioFormat(
  width: number,
  height: number,
  formatId?: string | null
): StudioFormatPreset | undefined {
  if (formatId) {
    const exact = findStudioFormatById(formatId);
    if (exact && exact.width === width && exact.height === height) return exact;
  }
  return STUDIO_FORMAT_PRESETS.find(
    (preset) => preset.width === width && preset.height === height
  );
}

export function isValidStudioDimensions(width: number, height: number): boolean {
  return (
    Number.isInteger(width) &&
    Number.isInteger(height) &&
    width >= 64 &&
    height >= 64 &&
    width <= MAX_STUDIO_SIDE &&
    height <= MAX_STUDIO_SIDE &&
    width * height <= MAX_STUDIO_PIXELS
  );
}

export function resolveStudioDimensionsFromSearch(search: URLSearchParams): {
  width: number;
  height: number;
  formatId: string | null;
  docMode: 'auto' | null;
} {
  const formatId = search.get('format');
  const docParam = search.get('docMode') === 'auto' ? 'auto' : null;
  const widthParam = Number(search.get('width'));
  const heightParam = Number(search.get('height'));

  if (isValidStudioDimensions(widthParam, heightParam)) {
    const matched = findMatchingStudioFormat(widthParam, heightParam, formatId);
    return {
      width: widthParam,
      height: heightParam,
      formatId: matched?.id ?? formatId,
      docMode: docParam || matched?.docMode || null,
    };
  }

  const preset = findStudioFormatById(formatId);
  if (preset) {
    return {
      width: preset.width,
      height: preset.height,
      formatId: preset.id,
      docMode: docParam || preset.docMode || null,
    };
  }

  const ratio = search.get('ratio');
  if (ratio === '4:5') return { width: 1080, height: 1350, formatId: 'instagram-portrait', docMode: null };
  if (ratio === '16:9') return { width: 1920, height: 1080, formatId: 'presentation-16-9', docMode: null };
  if (ratio === '9:16') return { width: 1080, height: 1920, formatId: 'instagram-story', docMode: null };
  if (ratio === 'A4') return { width: 2480, height: 3508, formatId: 'resume-a4', docMode: null };
  if (ratio === '1:1') return { width: 1080, height: 1080, formatId: 'instagram-post', docMode: null };

  return {
    width: DEFAULT_STUDIO_WIDTH,
    height: DEFAULT_STUDIO_HEIGHT,
    formatId: null,
    docMode: docParam,
  };
}

/** Drawer tabs a `?tab=` deep-link may open on editor mount (final-fix2
 *  Item 2): the /create sidebar Templates / Brand Kit / Apps & AI entries.
 *  Values match the ToolTab ids in lib/studioTypes.ts. */
export type StudioDeepLinkTab = 'templates' | 'brand' | 'apps';

/** Pure `?tab=` parser (mirrors resolveStudioDimensionsFromSearch): only
 *  the three deep-linkable drawers resolve; unknown/absent values return
 *  null so the editor keeps its default Elements drawer. */
export function resolveStudioTabFromSearch(search: URLSearchParams): StudioDeepLinkTab | null {
  const tab = search.get('tab');
  return tab === 'templates' || tab === 'brand' || tab === 'apps' ? tab : null;
}

// Task 8 taxonomy (curated grouped presets, ids disjoint from the 43 above)
// lives in lib/sizePresetTaxonomy.ts as a data-only module: the Task 9 picker
// must lazy-`import()` it rather than importing it here through a value
// re-export, which would pull the data into every eager studioFormats
// consumer chunk (verified in the Task 8 build). Only the group type is
// re-exported (erased at runtime). See the taxonomy module header for the
// source basis and the platform/category mapping rationale.
export type { SizePresetGroup };

export const QUICK_PRESET_GROUP_SLUG = 'quick';

function presetSearchText(
  preset: StudioFormatPreset,
  groupLabel: string,
  groupSlug: string,
  includePlatformLabel: boolean
): string {
  const tags = (preset as { tags?: unknown }).tags;
  const tagText = Array.isArray(tags) ? tags.join(' ') : typeof tags === 'string' ? tags : '';
  return [
    groupLabel,
    groupSlug,
    preset.title,
    preset.shortTitle ?? '',
    preset.id,
    preset.description,
    preset.badge,
    preset.ratio,
    `${preset.width}x${preset.height}`,
    `${preset.width}×${preset.height}`,
    tagText,
    includePlatformLabel ? STUDIO_PLATFORM_LABELS[preset.platform] ?? preset.platform : '',
  ]
    .join(' ')
    .toLocaleLowerCase();
}

/**
 * Pure filter for the grouped format picker. The quick group (existing 43)
 * always comes first. An empty/whitespace query returns the quick group
 * followed by every supplied taxonomy group untouched; a non-empty query
 * matches group label/slug, preset title/shortTitle/id/description/badge/
 * ratio/dimensions, and any optional `tags`. Quick presets also match on
 * their platform label (existing behavior); taxonomy presets deliberately
 * do not — their `platform` is a lossy nearest-union mapping (e.g. Twitch
 * -> youtube), so picker UI must label them by title/group, not platform.
 * Empty groups are dropped. `groups` defaults to [] so callers that have
 * not lazily loaded the taxonomy yet still get the quick group.
 */
export function filterPresetGroups(
  query: string,
  groups: SizePresetGroup[] = []
): SizePresetGroup[] {
  const needle = query.trim().toLocaleLowerCase();
  const quickGroup: SizePresetGroup = {
    slug: QUICK_PRESET_GROUP_SLUG,
    label: 'Quick picks',
    presets: STUDIO_FORMAT_PRESETS,
  };
  if (!needle) {
    return [quickGroup, ...groups];
  }
  const result: SizePresetGroup[] = [];
  const quickMatches = STUDIO_FORMAT_PRESETS.filter((preset) =>
    presetSearchText(preset, quickGroup.label, quickGroup.slug, true).includes(needle)
  );
  if (quickMatches.length > 0) {
    result.push({ ...quickGroup, presets: quickMatches });
  }
  for (const group of groups) {
    const matches = group.presets.filter((preset) =>
      presetSearchText(preset, group.label, group.slug, false).includes(needle)
    );
    if (matches.length > 0) {
      result.push({ slug: group.slug, label: group.label, presets: matches });
    }
  }
  return result;
}

/** Pure lookup across the quick set and any supplied taxonomy groups. */
export function findPresetInGroups(
  id: string | null | undefined,
  groups: SizePresetGroup[] = []
): StudioFormatPreset | undefined {
  if (!id) return undefined;
  return findStudioFormatById(id) ?? groups.flatMap((g) => g.presets).find((p) => p.id === id);
}

/**
 * Lazily load the curated taxonomy (Task 8 data module). The dynamic
 * `import()` keeps the preset data out of every eager studioFormats chunk;
 * callers should invoke this only after user interaction (expanding the
 * grouped picker / typing a search), never on first paint.
 */
export async function loadSizePresetGroups(): Promise<SizePresetGroup[]> {
  const mod = await import('./sizePresetTaxonomy');
  return mod.SIZE_PRESET_GROUPS;
}

export function buildStudioEditorUrlParams(options: {
  width: number;
  height: number;
  formatId?: string | null;
  docMode?: 'auto' | null;
  template?: string | null;
}): URLSearchParams {
  const params = new URLSearchParams();
  params.set('width', String(Math.round(options.width)));
  params.set('height', String(Math.round(options.height)));
  if (options.formatId) params.set('format', options.formatId);
  if (options.docMode === 'auto') params.set('docMode', 'auto');
  if (options.template) params.set('template', options.template);
  return params;
}
