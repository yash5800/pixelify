#!/usr/bin/env node
/**
 * Build the offline icon library from the official Iconify JSON packages.
 *
 * The generated files live in `public/icon-library/` and are fetched lazily by
 * `data/icons/index.ts` when a category is opened. Nothing is imported into the
 * client bundle, so the editor stays fast even though the full library is large.
 *
 * Run with `npm run copy:icons` (also wired into postinstall/predev/prebuild).
 */
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'public', 'icon-library');
const manifestPath = path.join(root, 'data', 'icons', 'manifest.json');

const PACKAGES = {
  tabler: '@iconify-json/tabler',
  noto: '@iconify-json/noto',
  'circle-flags': '@iconify-json/circle-flags',
  'flat-color-icons': '@iconify-json/flat-color-icons',
  devicon: '@iconify-json/devicon',
  'simple-icons': '@iconify-json/simple-icons',
  logos: '@iconify-json/logos',
  iconmind: '@iconify-json/iconmind',
};

const sets = Object.fromEntries(
  Object.entries(PACKAGES).map(([id, pkg]) => [id, require(`${pkg}/icons.json`)])
);

const notoMeta = require('@iconify-json/noto/metadata.json');
const iconmindMeta = require('@iconify-json/iconmind/metadata.json');
const simpleIconList = require('simple-icons/icons.json');
const countryList = require('country-list');

const BAKED_COLOUR =
  /(?:fill|stroke|stop-color|color|flood-color|lighting-color)="(?:#[0-9a-fA-F]{3,8}|rgb\()/;

const TOKEN_LABELS = {
  ai: 'AI',
  api: 'API',
  aws: 'AWS',
  css: 'CSS',
  cli: 'CLI',
  cpu: 'CPU',
  crm: 'CRM',
  dns: 'DNS',
  eu: 'EU',
  faq: 'FAQ',
  fi: 'Fi',
  gpu: 'GPU',
  html: 'HTML',
  http: 'HTTP',
  https: 'HTTPS',
  ide: 'IDE',
  ios: 'iOS',
  ipad: 'iPad',
  iphone: 'iPhone',
  ipod: 'iPod',
  json: 'JSON',
  jwt: 'JWT',
  kpi: 'KPI',
  llm: 'LLM',
  macos: 'macOS',
  mcp: 'MCP',
  mvp: 'MVP',
  npm: 'npm',
  oauth: 'OAuth',
  orm: 'ORM',
  os: 'OS',
  pdf: 'PDF',
  php: 'PHP',
  png: 'PNG',
  rag: 'RAG',
  roi: 'ROI',
  saas: 'SaaS',
  sdk: 'SDK',
  seo: 'SEO',
  sql: 'SQL',
  sso: 'SSO',
  svg: 'SVG',
  tvos: 'tvOS',
  ui: 'UI',
  uk: 'UK',
  un: 'UN',
  url: 'URL',
  usa: 'USA',
  ux: 'UX',
  vpn: 'VPN',
  watchos: 'watchOS',
  wi: 'Wi',
  xml: 'XML',
  yaml: 'YAML',
  github: 'GitHub',
  gitlab: 'GitLab',
  openai: 'OpenAI',
  chatgpt: 'ChatGPT',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  tiktok: 'TikTok',
  whatsapp: 'WhatsApp',
  paypal: 'PayPal',
  wordpress: 'WordPress',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  nodejs: 'Node.js',
  nextjs: 'Next.js',
};

function humanize(name) {
  return name
    .split('-')
    .filter(Boolean)
    .map((token) => {
      if (TOKEN_LABELS[token]) return TOKEN_LABELS[token];
      if (/^\d/.test(token)) return token;
      return token.charAt(0).toUpperCase() + token.slice(1);
    })
    .join(' ');
}

function labelFor(name) {
  if (name.endsWith('-filled')) {
    return `${humanize(name.slice(0, -7))} (Filled)`;
  }
  return humanize(name);
}

function visibleNames(set) {
  return Object.keys(set.icons).filter((name) => !set.icons[name].hidden);
}

function normalizeBody(icon) {
  const left = icon.left || 0;
  const top = icon.top || 0;
  if (!left && !top) return icon.body;
  return `<g transform="translate(${-left} ${-top})">${icon.body}</g>`;
}

function makeRecord({ set, pack, name, category, label, tags }) {
  const icon = set.icons[name];
  return {
    id: `${pack}:${name}`,
    name,
    label,
    category,
    pack,
    license: pack,
    width: icon.width ?? set.width ?? 16,
    height: icon.height ?? set.height ?? 16,
    color: BAKED_COLOUR.test(icon.body),
    body: normalizeBody(icon),
    tags: [...new Set(tags || [])],
  };
}

function buildSet({ category, pack, names, tags, label = labelFor, sort = true }) {
  const set = sets[pack];
  const records = [];
  const seen = new Set();
  for (const name of names) {
    if (seen.has(name)) continue;
    const icon = set.icons[name];
    if (!icon || icon.hidden) continue;
    seen.add(name);
    records.push(
      makeRecord({
        set,
        pack,
        name,
        category,
        label: label(name),
        tags: typeof tags === 'function' ? tags(name) : tags,
      })
    );
  }
  if (sort) records.sort((a, b) => a.name.localeCompare(b.name));
  return records;
}

/* ------------------------------------------------------------------ */
/* Country / region labels for Circle Flags                            */
/* ------------------------------------------------------------------ */

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });

const FLAG_LABELS = {
  'af-emirate': 'Afghanistan (Emirate)',
  'aq-true-south': 'True South (Antarctica)',
  artsakh: 'Artsakh',
  xx: 'Unknown Flag',
  'au-aboriginal': 'Australian Aboriginal',
  'au-act': 'Australian Capital Territory',
  'au-nsw': 'New South Wales',
  'au-nt': 'Northern Territory',
  'au-qld': 'Queensland',
  'au-sa': 'South Australia',
  'au-tas': 'Tasmania',
  'au-torres-strait-islands': 'Torres Strait Islands',
  'au-vic': 'Victoria',
  'au-wa': 'Western Australia',
  'bq-bo': 'Bonaire',
  'bq-sa': 'Saba',
  'bq-se': 'Sint Eustatius',
  'by-historical': 'Belarus (Historical)',
  'ca-bc': 'British Columbia',
  'ca-qc': 'Quebec',
  'ch-gr': 'Grisons',
  checkered: 'Checkered Flag',
  'cn-xj': 'Xinjiang',
  'cn-xz': 'Tibet',
  earth: 'Earth',
  'east-african-federation': 'East African Federation',
  'easter-island': 'Easter Island',
  'ec-w': 'Ecuador (West)',
  'es-ar': 'Aragon',
  'es-as': 'Asturias',
  'es-ce': 'Ceuta',
  'es-cn': 'Canary Islands',
  'es-ct': 'Catalonia',
  'es-ga': 'Galicia',
  'es-ib': 'Balearic Islands',
  'es-ml': 'Melilla',
  'es-pv': 'Basque Country',
  'es-variant': 'Spain (Variant)',
  'es-vc': 'Valencian Community',
  'et-af': 'Afar',
  'et-am': 'Amhara',
  'et-be': 'Benishangul-Gumuz',
  'et-ga': 'Gambela',
  'et-ha': 'Harari',
  'et-or': 'Oromia',
  'et-si': 'Sidama',
  'et-sn': 'Southern Nations',
  'et-so': 'Somali',
  'et-sw': 'South West Ethiopia',
  'et-ti': 'Tigray',
  'european-union': 'European Union',
  ewe: 'Ewe',
  'fr-20r': 'Corsica',
  'fr-bre': 'Brittany',
  'fr-cp': 'Clipperton Island',
  'gb-con': 'Cornwall',
  'gb-eng': 'England',
  'gb-nir': 'Northern Ireland',
  'gb-ork': 'Orkney',
  'gb-sct': 'Scotland',
  'gb-wls': 'Wales',
  'ge-ab': 'Abkhazia',
  guarani: 'Guaraní',
  hausa: 'Hausa',
  hmong: 'Hmong',
  'id-jb': 'West Java',
  'id-jt': 'Central Java',
  'in-as': 'Assam',
  'in-gj': 'Gujarat',
  'in-ka': 'Karnataka',
  'in-mn': 'Manipur',
  'in-mz': 'Mizoram',
  'in-or': 'Odisha',
  'in-tg': 'Telangana',
  'in-tn': 'Tamil Nadu',
  'iq-kr': 'Kurdistan',
  'it-21': 'Piedmont',
  'it-23': 'Aosta Valley',
  'it-25': 'Lombardy',
  'it-32': 'Trentino-South Tyrol',
  'it-34': 'Veneto',
  'it-36': 'Friuli-Venezia Giulia',
  'it-42': 'Liguria',
  'it-45': 'Emilia-Romagna',
  'it-52': 'Tuscany',
  'it-55': 'Umbria',
  'it-57': 'Marche',
  'it-62': 'Lazio',
  'it-65': 'Abruzzo',
  'it-67': 'Molise',
  'it-72': 'Campania',
  'it-75': 'Apulia',
  'it-77': 'Basilicata',
  'it-78': 'Calabria',
  'it-82': 'Sicily',
  'it-88': 'Sardinia',
  kanuri: 'Kanuri',
  kikuyu: 'Kikuyu',
  klingon: 'Klingon',
  kongo: 'Kongo',
  'lang-ar': 'Arabic',
  'lang-en-au': 'English (Australia)',
  'lang-en-ca': 'English (Canada)',
  'lang-en-gh': 'English (Ghana)',
  'lang-en-hk': 'English (Hong Kong)',
  'lang-en-ie': 'English (Ireland)',
  'lang-en-in': 'English (India)',
  'lang-en-ke': 'English (Kenya)',
  'lang-en-ng': 'English (Nigeria)',
  'lang-en-nz': 'English (New Zealand)',
  'lang-en-ph': 'English (Philippines)',
  'lang-en-sg': 'English (Singapore)',
  'lang-en-tz': 'English (Tanzania)',
  'lang-en-us': 'English (United States)',
  'lang-en-za': 'English (South Africa)',
  'lang-eo': 'Esperanto',
  'lang-es-mx': 'Spanish (Mexico)',
  'lang-ia': 'Interlingua',
  'lang-ie': 'Interlingue',
  'lang-interslavic': 'Interslavic',
  'lang-io': 'Ido',
  'lang-la': 'Latin',
  'lang-mr': 'Marathi',
  'lang-non': 'Old Norse',
  'lang-pt-br': 'Portuguese (Brazil)',
  'lang-vo': 'Volapük',
  'lang-yi': 'Yiddish',
  lgbt: 'LGBT Pride',
  'lgbt-progress': 'LGBT Pride (Progress)',
  'lgbt-transgender': 'Transgender Pride',
  malayali: 'Malayali',
  maori: 'Māori',
  mars: 'Mars',
  'mq-old': 'Martinique (Historical)',
  'mt-civil-ensign': 'Malta (Civil Ensign)',
  nato: 'NATO',
  'nl-fr': 'Friesland',
  'northern-cyprus': 'Northern Cyprus',
  occitania: 'Occitania',
  olympics: 'Olympics',
  otomi: 'Otomi',
  pirate: 'Pirate',
  'pk-jk': 'Azad Kashmir',
  'pk-sd': 'Sindh',
  'pt-20': 'Azores',
  'pt-30': 'Madeira',
  quechua: 'Quechua',
  'ru-ba': 'Bashkortostan',
  'ru-ce': 'Chechnya',
  'ru-cu': 'Chuvashia',
  'ru-da': 'Dagestan',
  'ru-dpr': 'Donetsk (Disputed)',
  'ru-ko': 'Komi',
  'ru-lpr': 'Luhansk (Disputed)',
  'ru-ta': 'Tatarstan',
  'ru-ud': 'Udmurtia',
  sami: 'Sámi',
  sealand: 'Sealand',
  'sh-ac': 'Ascension Island',
  'sh-hl': 'Saint Helena',
  'sh-ta': 'Tristan da Cunha',
  somaliland: 'Somaliland',
  'south-ossetia': 'South Ossetia',
  'soviet-union': 'Soviet Union',
  transnistria: 'Transnistria',
  'tz-zanzibar': 'Zanzibar',
  'ua-bpr': 'Belarusian People’s Republic (Historical)',
  'ua-kpr': 'Kuban People’s Republic (Historical)',
  'united-nations': 'United Nations',
  'us-ak': 'Alaska',
  'us-al': 'Alabama',
  'us-ar': 'Arkansas',
  'us-az': 'Arizona',
  'us-betsy-ross': 'Betsy Ross Flag (Historical)',
  'us-ca': 'California',
  'us-co': 'Colorado',
  'us-confederate-battle': 'Confederate Battle Flag (Historical)',
  'us-dc': 'District of Columbia',
  'us-fl': 'Florida',
  'us-ga': 'Georgia',
  'us-hi': 'Hawaii',
  'us-in': 'Indiana',
  'us-md': 'Maryland',
  'us-mn': 'Minnesota',
  'us-mo': 'Missouri',
  'us-ms': 'Mississippi',
  'us-nc': 'North Carolina',
  'us-nm': 'New Mexico',
  'us-or': 'Oregon',
  'us-ri': 'Rhode Island',
  'us-sc': 'South Carolina',
  'us-tn': 'Tennessee',
  'us-tx': 'Texas',
  'us-wa': 'Washington',
  'us-wi': 'Wisconsin',
  'us-wy': 'Wyoming',
  wiphala: 'Wiphala',
  yorubaland: 'Yorubaland',
};

function regionLabel(code) {
  const upper = code.toUpperCase();
  try {
    const value = regionNames.of(upper);
    if (value && value !== upper && value !== 'Unknown Region') return value;
  } catch {
    // Invalid / historical region code.
  }
  const fromList = countryList.getName(upper);
  if (fromList) return fromList.replace(/\s*\(the\)$/, '');
  return null;
}

function flagLabel(name) {
  if (FLAG_LABELS[name]) return FLAG_LABELS[name];
  if (/^[a-z]{2}$/.test(name)) {
    return regionLabel(name) || name.toUpperCase();
  }
  const [prefix, ...rest] = name.split('-');
  if (rest.length && /^[a-z]{2}$/.test(prefix)) {
    const parent = regionLabel(prefix);
    if (parent) return `${parent} · ${humanize(rest.join('-'))}`;
  }
  return humanize(name);
}

/** Common alternate names so searches like “uk”, “usa” or “burma” still work. */
const FLAG_ALIASES = {
  us: ['usa', 'america', 'united states of america'],
  gb: ['uk', 'britain', 'great britain', 'united kingdom'],
  ae: ['uae', 'emirates'],
  tr: ['turkey', 'türkiye'],
  ci: ['ivory coast', 'cote divoire'],
  mm: ['burma'],
  nl: ['holland'],
  cz: ['czech republic'],
  cd: ['drc', 'democratic republic of the congo', 'zaire'],
  cg: ['republic of the congo', 'congo brazzaville'],
  va: ['vatican', 'vatican city', 'holy see'],
  sz: ['swaziland'],
  mk: ['macedonia'],
  tl: ['east timor', 'timor leste'],
  cv: ['cape verde', 'cabo verde'],
  kr: ['south korea', 'korea'],
  kp: ['north korea'],
  la: ['laos'],
  sy: ['syria'],
  ir: ['iran'],
  ru: ['russia'],
  vn: ['vietnam'],
  bn: ['brunei'],
  fm: ['micronesia'],
  ps: ['palestine', 'palestinian territories'],
  hk: ['hong kong'],
  mo: ['macau', 'macao'],
};

/* ------------------------------------------------------------------ */
/* Labels for Simple Icons                                             */
/* ------------------------------------------------------------------ */

const normalizeKey = (value) =>
  value.toLowerCase().replace(/[^a-z0-9]/g, '');

const simpleByKey = new Map();
for (const icon of simpleIconList) {
  simpleByKey.set(normalizeKey(icon.slug), icon);
  if (icon.title) simpleByKey.set(normalizeKey(icon.title), icon);
}

function simpleLabel(name) {
  const match = simpleByKey.get(normalizeKey(name));
  return match?.title || labelFor(name);
}

/* ------------------------------------------------------------------ */
/* Category builders                                                   */
/* ------------------------------------------------------------------ */

const tablerNames = visibleNames(sets.tabler);
const notoNames = visibleNames(sets.noto).filter(
  (name) => !name.includes('skin-tone')
);
const flagNames = visibleNames(sets['circle-flags']);
const flatColourNames = visibleNames(sets['flat-color-icons']);
const deviconNames = visibleNames(sets.devicon);
const logoNames = visibleNames(sets.logos);
const simpleNames = visibleNames(sets['simple-icons']);

const notoCategories = new Map();
for (const [category, names] of Object.entries(notoMeta.categories)) {
  for (const name of names) {
    if (!name.includes('skin-tone')) notoCategories.set(name, category.toLowerCase());
  }
}

const iconmindNames = visibleNames(sets.iconmind)
  .filter((name) => name.endsWith('-outline-regular'))
  .map((name) => name.slice(0, -'-outline-regular'.length));
const iconmindNameSet = new Set(iconmindNames);

const iconmindCategories = new Map();
for (const [category, names] of Object.entries(iconmindMeta.categories)) {
  for (const fullName of names) {
    const base = fullName.replace(/-(?:outline|duotone)-(?:thin|regular|bold)$/, '');
    if (!iconmindCategories.has(base)) iconmindCategories.set(base, new Set());
    iconmindCategories.get(base).add(category.toLowerCase());
  }
}

const categories = {};

categories.standard = buildSet({
  category: 'standard',
  pack: 'tabler',
  names: tablerNames,
  tags: ['standard', 'ui', 'interface', 'icon'],
});

categories.emoji = buildSet({
  category: 'emoji',
  pack: 'noto',
  names: notoNames,
  tags: (name) => {
    const group = notoCategories.get(name);
    return group ? ['emoji', group] : ['emoji'];
  },
});

categories.location = buildSet({
  category: 'location',
  pack: 'tabler',
  names: [
    'map', 'map-2', 'map-pin', 'map-pins', 'map-search', 'map-route',
    'map-route-filled', 'map-east', 'map-north', 'map-south', 'map-west',
    'map-pin-2', 'map-pin-filled', 'map-pin-heart', 'map-pin-star',
    'pin', 'pin-filled', 'pinned', 'pinned-filled', 'pin-end',
    'current-location', 'current-location-filled', 'location',
    'location-filled', 'location-heart', 'location-star', 'gps', 'gps-filled',
    'compass', 'compass-filled', 'navigation', 'navigation-filled',
    'navigation-north', 'route', 'route-2', 'route-alt-left',
    'route-alt-right', 'route-scan', 'route-square', 'route-square-2',
    'route-x', 'route-x-2', 'road', 'road-sign', 'road-sign-filled',
    'direction-sign', 'direction-sign-filled', 'sign-left',
    'sign-left-filled', 'sign-right', 'sign-right-filled', 'world',
    'world-filled', 'world-map', 'world-latitude', 'world-longitude',
    'world-pin', 'globe', 'globe-filled', 'plane', 'plane-filled',
    'plane-arrival', 'plane-arrival-filled', 'plane-departure',
    'plane-departure-filled', 'plane-inflight', 'plane-tilt',
    'plane-tilt-filled', 'car', 'car-filled', 'car-4wd', 'car-4wd-filled',
    'car-garage', 'car-crash', 'car-off-road', 'bus', 'bus-filled',
    'bus-stop', 'train', 'train-filled', 'ship', 'bike', 'bike-filled',
    'walk', 'parking', 'parking-circle', 'parking-circle-filled',
    'parking-meter', 'gas-station', 'gas-station-filled', 'charging-pile',
    'charging-pile-filled', 'hotel-service', 'hotel-service-filled', 'home',
    'home-2', 'home-filled', 'home-eco', 'home-hand', 'home-heart',
    'home-ribbon', 'home-star', 'school', 'school-filled', 'hospital',
    'hospital-filled', 'hospital-circle', 'hospital-circle-filled', 'tent',
    'campfire', 'campfire-filled', 'mountain', 'mountain-filled', 'beach',
    'tree', 'trees', 'building', 'building-airport', 'building-arch',
    'building-bank', 'building-bridge', 'building-bridge-2',
    'building-broadcast-tower', 'building-burj-al-arab', 'building-carousel',
    'building-castle', 'building-church', 'building-circus',
    'building-community', 'building-cottage', 'building-eiffel-tower',
    'building-estate', 'building-factory', 'building-factory-2',
    'building-fortress', 'building-hospital',
    'building-lighthouse', 'building-monument', 'building-mosque',
    'building-pavilion', 'building-skyscraper', 'building-stadium',
    'building-store', 'building-synagogue', 'building-tunnel',
    'building-warehouse', 'building-wind-turbine',
  ],
  tags: ['location', 'map', 'travel', 'place'],
});

categories.flags = buildSet({
  category: 'flags',
  pack: 'circle-flags',
  names: flagNames,
  label: flagLabel,
  tags: (name) => {
    const parent = name.includes('-') ? name.split('-')[0] : name;
    return ['flag', 'country', name, parent, ...(FLAG_ALIASES[name] || [])];
  },
});

categories.multicolor = buildSet({
  category: 'multicolor',
  pack: 'flat-color-icons',
  names: flatColourNames,
  tags: ['color', 'business'],
});

categories.programming = buildSet({
  category: 'programming',
  pack: 'devicon',
  names: deviconNames,
  tags: ['programming', 'developer', 'code'],
});

categories.logos = buildSet({
  category: 'logos',
  pack: 'logos',
  names: logoNames,
  tags: ['logo', 'brand'],
});

categories.brand = buildSet({
  category: 'brand',
  pack: 'simple-icons',
  names: simpleNames,
  label: simpleLabel,
  tags: ['brand', 'logo', 'brand mark'],
});

categories.social = buildSet({
  category: 'social',
  pack: 'tabler',
  names: [
    'brand-facebook', 'brand-instagram', 'brand-tiktok', 'brand-x',
    'brand-twitter', 'brand-linkedin', 'brand-youtube', 'brand-whatsapp',
    'brand-telegram', 'brand-discord', 'brand-slack', 'brand-reddit',
    'brand-pinterest', 'brand-snapchat', 'brand-twitch', 'brand-vimeo',
    'brand-medium', 'brand-notion', 'brand-openai', 'brand-google',
    'brand-google-drive', 'brand-google-play', 'brand-apple',
    'brand-android', 'brand-windows', 'brand-chrome', 'brand-firefox',
    'brand-safari', 'brand-edge', 'brand-aws', 'brand-azure',
    'brand-docker', 'brand-github', 'brand-gitlab', 'brand-bitbucket',
    'brand-figma', 'brand-dribbble', 'brand-behance', 'brand-spotify',
    'brand-soundcloud', 'brand-netflix', 'brand-paypal', 'brand-stripe',
    'brand-shopify', 'brand-wordpress', 'brand-vercel', 'brand-ubuntu',
    'brand-debian', 'brand-skype', 'brand-messenger', 'brand-line',
    'brand-wechat', 'brand-kick', 'brand-threads', 'brand-bluesky',
    'brand-mastodon', 'brand-patreon', 'brand-substack', 'brand-mailchimp',
    'brand-hubspot', 'brand-salesforce', 'brand-dropbox', 'brand-onedrive',
  ],
  tags: ['social', 'brand', 'platform'],
});

categories.social.push(
  ...buildSet({
    category: 'social',
    pack: 'simple-icons',
    names: [
      'facebook', 'instagram', 'tiktok', 'x', 'linkedin', 'youtube',
      'whatsapp', 'telegram', 'discord', 'slack', 'reddit', 'pinterest',
      'snapchat', 'twitch', 'vimeo', 'medium', 'notion', 'openai',
      'github', 'gitlab', 'bitbucket', 'figma', 'dribbble', 'behance',
      'spotify', 'soundcloud', 'netflix', 'paypal', 'stripe', 'shopify',
      'wordpress', 'vercel', 'threads', 'bluesky', 'mastodon', 'signal',
      'line', 'wechat', 'kick', 'patreon', 'substack', 'mailchimp',
      'hubspot', 'salesforce', 'dropbox', 'google', 'apple', 'android',
      'windows', 'googlechrome', 'firefox', 'safari', 'microsoftedge',
      'amazonaws', 'microsoftazure', 'docker',
    ],
    label: simpleLabel,
    tags: ['social', 'brand', 'platform'],
  })
);
categories.social.sort((a, b) => a.label.localeCompare(b.label));

categories.weather = buildSet({
  category: 'weather',
  pack: 'tabler',
  names: [
    'sun', 'sun-filled', 'sun-high', 'sun-low', 'sun-wind', 'sunrise',
    'sunrise-filled', 'sunset', 'sunset-2', 'sunset-2-filled', 'sun-moon',
    'moon', 'moon-2', 'moon-filled', 'moon-stars', 'cloud', 'cloud-filled',
    'cloud-rain', 'cloud-snow', 'cloud-storm', 'cloud-fog', 'cloud-bolt',
    'cloud-off', 'rainbow', 'snowflake', 'snowflake-sun', 'snowman',
    'snowboarding', 'umbrella', 'umbrella-2', 'umbrella-filled',
    'umbrella-closed', 'umbrella-closed-2', 'umbrella-off', 'haze',
    'haze-moon', 'meteor', 'meteor-filled', 'tornado', 'wind', 'windmill',
    'windmill-filled', 'temperature', 'temperature-celsius',
    'temperature-fahrenheit', 'temperature-snow', 'temperature-sun',
    'thermometer', 'droplet', 'droplet-filled', 'droplets',
    'droplets-filled', 'wave-sine', 'wave-square', 'beach', 'mountain',
    'mountain-filled', 'leaf', 'leaf-2', 'leaf-maple', 'flower',
    'flower-filled', 'tree', 'trees', 'cactus', 'campfire', 'campfire-filled',
    'tent',
  ],
  tags: ['weather', 'nature', 'climate'],
});

categories.weather.push(
  ...buildSet({
    category: 'weather',
    pack: 'noto',
    names: [
      'sun', 'sun-with-face', 'sun-behind-cloud', 'sun-behind-large-cloud',
      'sun-behind-rain-cloud', 'sun-behind-small-cloud', 'sunrise',
      'sunrise-over-mountains', 'sunset', 'cloud', 'cloud-with-lightning',
      'cloud-with-lightning-and-rain', 'cloud-with-rain', 'cloud-with-snow',
      'snowflake', 'snowman', 'snowman-without-snow', 'snowboarder',
      'umbrella', 'umbrella-with-rain-drops', 'umbrella-on-ground',
      'closed-umbrella', 'rainbow', 'tornado', 'wind-face', 'fog', 'foggy',
      'meteor', 'thermometer', 'hot-springs', 'water-wave',
      'beach-with-umbrella', 'desert-island', 'camping', 'tent', 'mountain',
      'snow-capped-mountain', 'deciduous-tree', 'evergreen-tree',
      'palm-tree', 'cactus', 'fallen-leaf', 'maple-leaf',
      'leaf-fluttering-in-wind', 'tulip', 'sunflower', 'cherry-blossom',
      'crescent-moon', 'full-moon', 'new-moon', 'first-quarter-moon',
      'last-quarter-moon', 'waning-crescent-moon', 'waxing-crescent-moon',
      'waning-gibbous-moon', 'waxing-gibbous-moon',
    ],
    label: labelFor,
    tags: ['weather', 'nature', 'climate'],
  })
);
categories.weather.sort((a, b) => a.label.localeCompare(b.label));

/* Holiday & seasonal: curated across Tabler outlines and Noto colour emoji. */

const HOLIDAY_GROUPS = [
  {
    tag: 'christmas',
    tabler: [
      'christmas-tree', 'christmas-tree-filled', 'christmas-ball', 'snowman',
      'snowflake', 'snowflake-sun', 'sleigh', 'deer', 'gift', 'gift-filled',
      'bell', 'bell-filled', 'bell-ringing', 'candle', 'candle-filled',
      'candy', 'cookie', 'cookie-man', 'bow', 'bow-filled', 'star', 'stars',
      'star-filled', 'laurel-wreath', 'tree', 'trees', 'rainbow',
      'home-ribbon',
    ],
    noto: [
      'christmas-tree', 'santa-claus', 'mrs-claus', 'snowman',
      'snowman-without-snow', 'snowflake', 'sled', 'deer', 'bell', 'candle',
      'candy', 'cookie', 'wrapped-gift', 'star', 'shooting-star',
      'glowing-star', 'ribbon', 'rainbow',
    ],
  },
  {
    tag: 'halloween',
    tabler: [
      'pumpkin-scary', 'ghost', 'ghost-2', 'ghost-3', 'ghost-filled', 'bat',
      'bat-filled', 'skull', 'skull-filled', 'bone', 'bone-filled', 'spider',
      'spider-filled', 'coffin', 'grave', 'grave-2', 'moon', 'moon-stars',
      'moon-filled', 'candle', 'candle-filled', 'eye', 'eye-filled', 'candy',
    ],
    noto: [
      'jack-o-lantern', 'ghost', 'skull', 'skull-and-crossbones', 'bat',
      'spider', 'spider-web', 'coffin', 'broom', 'crystal-ball', 'top-hat',
      'crescent-moon', 'full-moon', 'candle', 'candy', 'zombie', 'vampire',
    ],
  },
  {
    tag: 'easter',
    tabler: [
      'egg', 'egg-filled', 'eggs', 'egg-cracked', 'egg-cracked-filled',
      'basket', 'basket-filled', 'carrot', 'butterfly', 'butterfly-filled',
      'flower', 'flower-filled', 'clover', 'clover-filled', 'candle',
      'building-church', 'cross',
    ],
    noto: [
      'egg', 'hatching-chick', 'baby-chick', 'front-facing-baby-chick',
      'rabbit', 'rabbit-face', 'basket', 'carrot', 'tulip', 'sunflower',
      'white-flower', 'butterfly', 'monarch-butterfly', 'church', 'candle',
      'nest-with-eggs',
    ],
  },
  {
    tag: 'valentine',
    tabler: [
      'heart', 'heart-filled', 'heart-broken', 'heart-broken-filled',
      'hearts', 'heart-handshake', 'heart-plus', 'heart-minus', 'heart-star',
      'heart-spark', 'chocolate', 'chocolate-filled', 'gift', 'gift-filled',
      'flower', 'flower-filled', 'rings', 'hand-ring-finger', 'candy',
    ],
    noto: [
      'red-heart', 'pink-heart', 'purple-heart', 'orange-heart',
      'yellow-heart', 'green-heart', 'blue-heart', 'light-blue-heart',
      'brown-heart', 'black-heart', 'white-heart', 'heart-with-arrow',
      'heart-with-ribbon', 'heart-decoration', 'sparkling-heart',
      'growing-heart', 'beating-heart', 'two-hearts', 'revolving-hearts',
      'broken-heart', 'mending-heart', 'love-letter', 'rose', 'bouquet',
      'ring', 'chocolate-bar', 'candy', 'cupcake', 'kiss',
      'face-blowing-a-kiss', 'couple-with-heart',
    ],
  },
  {
    tag: 'new-year',
    tabler: [
      'confetti', 'confetti-filled', 'sparkles', 'sparkles-2', 'sparkle',
      'balloon', 'balloon-filled', 'glass-champagne', 'glass-cocktail',
      'glass-full', 'calendar-event', 'calendar-heart', 'clock', 'rocket',
      'star', 'stars', 'music',
    ],
    noto: [
      'fireworks', 'sparkler', 'party-popper', 'confetti-ball', 'balloon',
      'clinking-glasses', 'wine-glass', 'tumbler-glass', 'cocktail-glass',
      'calendar', 'tear-off-calendar', 'mantelpiece-clock', 'alarm-clock',
      'rocket', 'sparkles', 'star', 'shooting-star', 'partying-face',
      'smiling-face-with-sunglasses',
    ],
  },
  {
    tag: 'thanksgiving',
    tabler: [
      'leaf', 'leaf-2', 'leaf-maple', 'apple', 'bread', 'cake', 'mushroom',
      'wheat', 'chef-hat', 'soup', 'salad', 'meat', 'grill', 'acorn',
    ],
    noto: [
      'turkey', 'roasted-sweet-potato', 'ear-of-corn', 'fallen-leaf',
      'maple-leaf', 'leaf-fluttering-in-wind', 'sheaf-of-rice', 'bread',
      'pie', 'red-apple', 'grapes', 'mushroom', 'cut-of-meat', 'poultry-leg',
      'fork-and-knife-with-plate', 'family', 'potato',
    ],
  },
  {
    tag: 'diwali',
    tabler: [
      'lamp', 'lamp-2', 'candle', 'candle-filled', 'flame', 'flame-filled',
      'gift', 'gift-filled', 'sparkles', 'sparkles-2', 'moon', 'moon-stars',
      'star', 'stars',
    ],
    noto: [
      'diya-lamp', 'red-paper-lantern', 'firecracker', 'fireworks',
      'sparkler', 'sparkles', 'candle', 'wrapped-gift', 'glowing-star',
      'star', 'full-moon',
    ],
  },
  {
    tag: 'eid',
    tabler: [
      'mosque', 'building-mosque', 'moon', 'moon-stars', 'star', 'stars',
      'gift', 'gift-filled', 'lamp', 'lamp-2', 'candle',
    ],
    noto: [
      'mosque', 'kaaba', 'star-and-crescent', 'crescent-moon',
      'prayer-beads', 'red-paper-lantern', 'wrapped-gift', 'star',
      'glowing-star', 'new-moon',
    ],
  },
  {
    tag: 'hanukkah',
    tabler: [
      'menorah', 'jewish-star', 'jewish-star-filled', 'candle',
      'candle-filled', 'flame', 'gift',
    ],
    noto: ['menorah', 'star-of-david', 'synagogue', 'candle', 'wrapped-gift'],
  },
  {
    tag: 'lunar-new-year',
    tabler: [
      'dragon', 'coin', 'gift', 'gift-filled', 'star', 'sparkles', 'cake',
    ],
    noto: [
      'dragon', 'red-envelope', 'red-paper-lantern', 'firecracker',
      'fireworks', 'tiger', 'ox', 'snake', 'horse', 'goat', 'monkey',
      'rooster', 'dog', 'pig', 'rat', 'rabbit', 'coin', 'tangerine', 'knot',
      'moon-cake', 'fortune-cookie', 'folding-hand-fan',
    ],
  },
  {
    tag: 'pride',
    tabler: [
      'rainbow', 'gender-transgender', 'gender-bigender', 'gender-female',
      'gender-male', 'heart', 'hearts', 'sparkles',
    ],
    noto: [
      'rainbow', 'rainbow-flag', 'transgender-flag', 'transgender-symbol',
      'red-heart', 'orange-heart', 'yellow-heart', 'green-heart',
      'blue-heart', 'purple-heart', 'sparkling-heart', 'sparkles',
    ],
  },
  {
    tag: 'birthday',
    tabler: [
      'cake', 'balloon', 'balloon-filled', 'gift', 'gift-filled', 'confetti',
      'confetti-filled', 'candle', 'candle-filled', 'crown', 'music',
      'sparkles', 'ice-cream', 'cookie',
    ],
    noto: [
      'birthday-cake', 'balloon', 'party-popper', 'wrapped-gift',
      'confetti-ball', 'sparkles', 'candle', 'cupcake', 'shortcake', 'crown',
      'pinata', 'partying-face', 'musical-notes',
    ],
  },
  {
    tag: 'wedding',
    tabler: [
      'rings', 'hand-ring-finger', 'building-church', 'glass-champagne',
      'heart', 'hearts', 'flower', 'flower-filled', 'gift', 'diamond',
    ],
    noto: [
      'ring', 'bouquet', 'dress', 'man-in-tuxedo', 'woman-with-veil', 'dove',
      'church', 'wine-glass', 'clinking-glasses', 'wedding',
      'heart-with-ribbon', 'couple-with-heart', 'shortcake', 'white-flower',
    ],
  },
  {
    tag: 'seasons',
    tabler: [
      'sun', 'sun-filled', 'sunrise', 'sunset', 'moon', 'moon-filled',
      'snowflake', 'leaf', 'leaf-2', 'flower', 'flower-filled', 'beach',
      'umbrella', 'umbrella-filled', 'tree', 'trees', 'mountain',
      'mountain-filled', 'cloud', 'cloud-rain', 'cloud-snow', 'cloud-storm',
      'wind', 'tornado', 'cactus', 'campfire', 'tent', 'snowboarding',
      'windmill', 'rainbow',
    ],
    noto: [
      'sun', 'sun-with-face', 'sun-behind-cloud', 'sun-behind-rain-cloud',
      'cloud', 'cloud-with-rain', 'cloud-with-snow', 'cloud-with-lightning',
      'snowflake', 'snowman', 'umbrella', 'umbrella-with-rain-drops',
      'rainbow', 'tornado', 'wind-face', 'fallen-leaf', 'maple-leaf',
      'tulip', 'sunflower', 'cherry-blossom', 'palm-tree', 'cactus',
      'deciduous-tree', 'evergreen-tree', 'mountain',
      'beach-with-umbrella', 'desert-island', 'camping', 'tent', 'sunrise',
      'sunset', 'crescent-moon', 'full-moon', 'thermometer', 'hot-springs',
    ],
  },
];

const holidayByKey = new Map();
for (const group of HOLIDAY_GROUPS) {
  const add = (pack, names) => {
    const set = sets[pack];
    for (const name of names) {
      const icon = set.icons[name];
      if (!icon || icon.hidden) continue;
      const key = `${pack}:${name}`;
      const existing = holidayByKey.get(key);
      if (existing) {
        if (!existing.tags.includes(group.tag)) existing.tags.push(group.tag);
        continue;
      }
      holidayByKey.set(
        key,
        makeRecord({
          set,
          pack,
          name,
          category: 'holiday',
          label: labelFor(name),
          tags: ['holiday', 'seasonal', group.tag],
        })
      );
    }
  };
  add('tabler', group.tabler || []);
  add('noto', group.noto || []);
}
categories.holiday = [...holidayByKey.values()];

/* AI & agents: the curated IconMind subset that started this feature. */

const AI_NAMES = [
  'agent', 'agent-budget', 'agent-checkpoint', 'agent-code', 'agent-consensus',
  'agent-delegate', 'agent-handoff', 'agent-router', 'agent-run',
  'agent-sandbox', 'agent-search', 'agent-swarm', 'agent-terminal',
  'agent-thinking', 'agent-toolbelt', 'agent-trace', 'benchmark', 'chunking',
  'citation', 'context-window', 'agent-critic', 'embedding', 'evaluation',
  'fine-tuning', 'mcp-gateway', 'guardrail', 'hallucination-detect',
  'image-generation', 'llm', 'agent-loop-guard', 'mcp-client', 'mcp-registry',
  'mcp-resource', 'mcp-server', 'mcp-tool', 'mcp-transport', 'model',
  'multimodal', 'agent-planner', 'prompt', 'rag-pipeline', 'reasoning-trace',
  'refusal', 'reranker', 'retriever', 'safety-check', 'speech-to-text',
  'structured-output', 'agent-supervisor', 'text-to-speech', 'token',
  'agent-tool-allow', 'agent-tool-deny', 'vector-database', 'agent-verifier',
  'vision-model',
];

categories.ai = AI_NAMES.filter((name) => iconmindNameSet.has(name)).map((name) =>
  makeRecord({
    set: sets.iconmind,
    pack: 'iconmind',
    name: `${name}-outline-regular`,
    category: 'ai',
    label: labelFor(name),
    tags: [
      'ai',
      'llm',
      'agent',
      'assistant',
      ...(iconmindCategories.get(name) ? [...iconmindCategories.get(name)] : []),
    ],
  })
);
categories.ai.sort((a, b) => a.label.localeCompare(b.label));

categories.iconmind = iconmindNames.map((name) =>
  makeRecord({
    set: sets.iconmind,
    pack: 'iconmind',
    name: `${name}-outline-regular`,
    category: 'iconmind',
    label: labelFor(name),
    tags: [
      'iconmind',
      'icon',
      ...(iconmindCategories.get(name) ? [...iconmindCategories.get(name)] : []),
    ],
  })
);
categories.iconmind.sort((a, b) => a.label.localeCompare(b.label));

/* ------------------------------------------------------------------ */
/* Write                                                               */
/* ------------------------------------------------------------------ */

await mkdir(outDir, { recursive: true });
await mkdir(path.dirname(manifestPath), { recursive: true });

const counts = {};
let total = 0;
const orderedCategories = [
  'standard',
  'emoji',
  'location',
  'flags',
  'multicolor',
  'programming',
  'logos',
  'brand',
  'social',
  'weather',
  'holiday',
  'ai',
  'iconmind',
];

for (const category of orderedCategories) {
  const records = categories[category] || [];
  const file = path.join(outDir, `${category}.json`);
  await writeFile(file, JSON.stringify(records));
  const bytes = Buffer.byteLength(JSON.stringify(records));
  counts[category] = records.length;
  total += records.length;
  console.log(
    `${category.padEnd(12)} ${String(records.length).padStart(6)} icons  ${(bytes / 1024 / 1024).toFixed(1)} MB`
  );
}

await writeFile(manifestPath, `${JSON.stringify(counts, null, 2)}\n`);
console.log(`\n${total.toLocaleString()} icons written to public/icon-library/`);

// Fail loudly if a curated list silently dropped too many icons.
const missingLocation = categories.location.length;
if (missingLocation < 120) {
  console.warn(`Warning: Location only has ${missingLocation} icons; check curated names.`);
}
