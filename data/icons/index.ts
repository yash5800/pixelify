import manifest from './manifest.json';

export type IconCategory =
  | 'standard'
  | 'emoji'
  | 'location'
  | 'flags'
  | 'multicolor'
  | 'programming'
  | 'logos'
  | 'brand'
  | 'social'
  | 'weather'
  | 'holiday'
  | 'ai'
  | 'iconmind'
  | 'audio'
  | 'feather'
  | 'ionicons'
  | 'phosphor-regular'
  | 'phosphor-bold'
  | 'phosphor-duotone'
  | 'phosphor-fill'
  | 'phosphor-light'
  | 'phosphor-thin'
  | 'remix'
  | 'lukasz';

export type IconPackId =
  | 'tabler'
  | 'noto'
  | 'circle-flags'
  | 'flat-color-icons'
  | 'devicon'
  | 'simple-icons'
  | 'logos'
  | 'iconmind'
  | 'pixelify-audio'
  | 'feather'
  | 'ionicons'
  | 'phosphor'
  | 'remix'
  | 'lukasz-icons';

export interface IconRecord {
  id: string;
  name: string;
  label: string;
  category: IconCategory;
  pack: IconPackId;
  license: string;
  width: number;
  height: number;
  /** True when the artwork has its own baked-in colours and cannot be recoloured. */
  color: boolean;
  /** Raw SVG body (paths/groups). Trusted, vendored icon data only. */
  body: string;
  tags: string[];
}

export interface IconPackMeta {
  id: IconPackId;
  name: string;
  license: string;
  licenseUrl: string;
  homepage: string;
  attributionRequired: boolean;
}

export const ICON_PACKS: Record<IconPackId, IconPackMeta> = {
  tabler: {
    id: 'tabler',
    name: 'Tabler Icons',
    license: 'MIT',
    licenseUrl: 'https://github.com/tabler/tabler-icons/blob/master/LICENSE',
    homepage: 'https://tabler.io/icons',
    attributionRequired: false,
  },
  noto: {
    id: 'noto',
    name: 'Noto Emoji',
    license: 'Apache-2.0',
    licenseUrl: 'https://github.com/googlefonts/noto-emoji/blob/main/LICENSE',
    homepage: 'https://github.com/googlefonts/noto-emoji',
    attributionRequired: false,
  },
  'circle-flags': {
    id: 'circle-flags',
    name: 'Circle Flags',
    license: 'MIT',
    licenseUrl: 'https://github.com/HatScripts/circle-flags/blob/gh-pages/LICENSE',
    homepage: 'https://github.com/HatScripts/circle-flags',
    attributionRequired: false,
  },
  'flat-color-icons': {
    id: 'flat-color-icons',
    name: 'Flat Color Icons',
    license: 'MIT',
    licenseUrl: 'https://github.com/icons8/flat-color-icons/blob/master/LICENSE.md',
    homepage: 'https://icons8.com/color-icons',
    attributionRequired: false,
  },
  devicon: {
    id: 'devicon',
    name: 'Devicon',
    license: 'MIT',
    licenseUrl: 'https://github.com/devicons/devicon/blob/master/LICENSE',
    homepage: 'https://devicon.dev/',
    attributionRequired: false,
  },
  'simple-icons': {
    id: 'simple-icons',
    name: 'Simple Icons',
    license: 'CC0-1.0',
    licenseUrl: 'https://github.com/simple-icons/simple-icons/blob/develop/LICENSE.md',
    homepage: 'https://simpleicons.org/',
    attributionRequired: false,
  },
  logos: {
    id: 'logos',
    name: 'SVG Logos',
    license: 'CC0-1.0',
    licenseUrl: 'https://github.com/gilbarbara/logos/blob/main/LICENSE.md',
    homepage: 'https://github.com/gilbarbara/logos',
    attributionRequired: false,
  },
  iconmind: {
    id: 'iconmind',
    name: 'IconMind',
    license: 'MIT',
    licenseUrl: 'https://github.com/Iconmind/iconmind/blob/main/LICENSE',
    homepage: 'https://iconmind.dev/',
    attributionRequired: false,
  },
  'pixelify-audio': {
    id: 'pixelify-audio',
    name: 'Pixelify Audio Vectors',
    license: 'MIT',
    licenseUrl: 'https://opensource.org/licenses/MIT',
    homepage: 'https://pixelify.ai',
    attributionRequired: false,
  },
  feather: {
    id: 'feather',
    name: 'Feather Icons',
    license: 'MIT',
    licenseUrl: 'https://github.com/feathericons/feather/blob/main/LICENSE',
    homepage: 'https://feathericons.com/',
    attributionRequired: false,
  },
  ionicons: {
    id: 'ionicons',
    name: 'Ionicons',
    license: 'MIT',
    licenseUrl: 'https://github.com/ionic-team/ionicons/blob/main/LICENSE',
    homepage: 'https://ionic.io/ionicons',
    attributionRequired: false,
  },
  phosphor: {
    id: 'phosphor',
    name: 'Phosphor Icons',
    license: 'MIT',
    licenseUrl: 'https://github.com/phosphor-icons/core/blob/main/LICENSE',
    homepage: 'https://phosphoricons.com/',
    attributionRequired: false,
  },
  remix: {
    id: 'remix',
    name: 'Remix Icon',
    license: 'Apache-2.0',
    licenseUrl: 'https://github.com/Remix-Design/RemixIcon/blob/master/License',
    homepage: 'https://remixicon.com/',
    attributionRequired: false,
  },
  'lukasz-icons': {
    id: 'lukasz-icons',
    name: 'Lukasz Adam Icons',
    license: 'MIT',
    licenseUrl: 'https://lukaszadam.com/illustrations',
    homepage: 'https://lukaszadam.com/illustrations',
    attributionRequired: false,
  },
};

export interface IconCategoryMeta {
  id: IconCategory;
  label: string;
  short: string;
  description: string;
  /** The pack shown first in the category (used for the credit line). */
  pack: IconPackId;
}

export const ICON_CATEGORIES: IconCategoryMeta[] = [
  {
    id: 'standard',
    label: 'Standard Icons',
    short: 'Standard',
    description: 'Clean 24px outline and filled UI icons you can recolour, resize and export.',
    pack: 'tabler',
  },
  {
    id: 'emoji',
    label: 'Emojis',
    short: 'Emojis',
    description: 'Colour emoji artwork for reactions, cards and social posts.',
    pack: 'noto',
  },
  {
    id: 'holiday',
    label: 'Holiday & Seasonal',
    short: 'Holiday',
    description:
      'Christmas, Halloween, Easter, Valentine’s, New Year, Thanksgiving, Diwali, Eid, Hanukkah, Lunar New Year, Pride, birthdays, weddings and the seasons.',
    pack: 'tabler',
  },
  {
    id: 'location',
    label: 'Location',
    short: 'Location',
    description: 'Maps, pins, routes, travel and place icons for directions and listings.',
    pack: 'tabler',
  },
  {
    id: 'flags',
    label: 'Flags',
    short: 'Flags',
    description: 'Every country plus territories, regions and community flags.',
    pack: 'circle-flags',
  },
  {
    id: 'multicolor',
    label: 'Multi-color',
    short: 'Multi-color',
    description: 'Flat colour business icons and colourful marks.',
    pack: 'flat-color-icons',
  },
  {
    id: 'programming',
    label: 'Programming',
    short: 'Code',
    description: 'Languages, frameworks, databases and developer tools from Devicon.',
    pack: 'devicon',
  },
  {
    id: 'logos',
    label: 'Logos',
    short: 'Logos',
    description: 'Full-colour brand logos from the gilbarbara collection.',
    pack: 'logos',
  },
  {
    id: 'brand',
    label: 'Brand Marks',
    short: 'Brands',
    description: 'Monochrome Simple Icons brand marks that inherit your colour.',
    pack: 'simple-icons',
  },
  {
    id: 'social',
    label: 'Social',
    short: 'Social',
    description: 'Social networks and platform marks in matching stroke and brand styles.',
    pack: 'tabler',
  },
  {
    id: 'weather',
    label: 'Weather',
    short: 'Weather',
    description: 'Sun, cloud, rain, snow, moon and nature glyphs.',
    pack: 'tabler',
  },
  {
    id: 'ai',
    label: 'AI & Agents',
    short: 'AI',
    description: 'LLMs, agents, MCP, RAG and AI workflow icons from IconMind.',
    pack: 'iconmind',
  },
  {
    id: 'iconmind',
    label: 'IconMind',
    short: 'IconMind',
    description:
      'The full IconMind outline set — AI, agents, MCP, RAG, cloud, data, analytics, security and more.',
    pack: 'iconmind',
  },
  {
    id: 'audio',
    label: 'Audio & Sound',
    short: 'Audio',
    description: 'Waveforms, equalizer bars, music notes, headphones, mic and sound state icons.',
    pack: 'pixelify-audio',
  },
  {
    id: 'feather',
    label: 'Feather Icons',
    short: 'Feather',
    description: 'Clean, open-source 24px stroke icons that recolour and adjust stroke thickness.',
    pack: 'feather',
  },
  {
    id: 'ionicons',
    label: 'Ionicons',
    short: 'Ionicons',
    description: 'Outline, filled and sharp mobile & web UI icons from Ionic.',
    pack: 'ionicons',
  },
  {
    id: 'phosphor-regular',
    label: 'Phosphor (Regular)',
    short: 'Regular',
    description: 'Flexible icon family in Regular weight.',
    pack: 'phosphor',
  },
  {
    id: 'phosphor-bold',
    label: 'Phosphor (Bold)',
    short: 'Bold',
    description: 'Flexible icon family in Bold weight.',
    pack: 'phosphor',
  },
  {
    id: 'phosphor-duotone',
    label: 'Phosphor (Duotone)',
    short: 'Duotone',
    description: 'Flexible icon family in Duotone weight.',
    pack: 'phosphor',
  },
  {
    id: 'phosphor-fill',
    label: 'Phosphor (Fill)',
    short: 'Fill',
    description: 'Flexible icon family in Solid Fill weight.',
    pack: 'phosphor',
  },
  {
    id: 'phosphor-light',
    label: 'Phosphor (Light)',
    short: 'Light',
    description: 'Flexible icon family in Light weight.',
    pack: 'phosphor',
  },
  {
    id: 'phosphor-thin',
    label: 'Phosphor (Thin)',
    short: 'Thin',
    description: 'Flexible icon family in Thin weight.',
    pack: 'phosphor',
  },
  {
    id: 'remix',
    label: 'Remix Icon',
    short: 'Remix',
    description: 'Neutral-style open-source system icons across 20 semantic categories.',
    pack: 'remix',
  },
  {
    id: 'lukasz',
    label: 'Lukasz Adam Icons',
    short: 'Lukasz',
    description: 'Hand-crafted web, e-commerce, programming and 80s colour vector icons.',
    pack: 'lukasz-icons',
  },
];

export const ICON_COUNTS = manifest as unknown as Record<IconCategory, number>;

export const ICON_TOTAL = Object.values(ICON_COUNTS).reduce(
  (sum, count) => sum + count,
  0
);

/**
 * Icon packs are large, so they live in `public/icon-library/` and are fetched
 * only when a category is opened. The service worker caches each response, so
 * a category that has been viewed once keeps working offline.
 */
const cache = new Map<IconCategory, IconRecord[]>();
const pending = new Map<IconCategory, Promise<IconRecord[]>>();
const MAX_CACHED = 4;

async function fetchCategory(category: IconCategory): Promise<IconRecord[]> {
  if (typeof window === 'undefined') {
    throw new Error('Icon categories are loaded in the browser.');
  }

  // Let the browser revalidate the file normally. The service worker serves
  // previously opened categories cache-first, so this only hits the network
  // when the category has not been cached yet (or after a cache-name bump).
  const response = await fetch(`/icon-library/${category}.json`);
  if (!response.ok) {
    throw new Error(`Could not load ${category} icons (${response.status}).`);
  }

  const records = (await response.json()) as IconRecord[];
  if (!Array.isArray(records)) {
    throw new Error(`The ${category} icon pack is not a valid list.`);
  }

  cache.set(category, records);
  if (cache.size > MAX_CACHED) {
    const oldest = cache.keys().next().value;
    if (oldest && oldest !== category) cache.delete(oldest);
  }

  return records;
}

export async function loadIconCategory(
  category: IconCategory
): Promise<IconRecord[]> {
  const cached = cache.get(category);
  if (cached) return cached;

  const inflight = pending.get(category);
  if (inflight) return inflight;

  const request = fetchCategory(category).finally(() => {
    pending.delete(category);
  });
  pending.set(category, request);
  return request;
}
