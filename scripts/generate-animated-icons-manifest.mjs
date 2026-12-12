import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ICONS as kiIcons } from '@kineticons/core/icons';
import catalog from 'react-useanimations/catalog.json' with { type: 'json' };
import ruaSvg from 'react-useanimations/svg.json' with { type: 'json' };
import * as aiLucide from '@animateicons/react/lucide';
import * as aiHuge from '@animateicons/react/huge';
import * as kubaiCore from 'kubai-icons';
import kubaiMeta from 'kubai-icons/icons.json' with { type: 'json' };
import meteoconsManifest from '@meteocons/svg/manifest.json' with { type: 'json' };

/**
 * Normalizes an icon identifier for cross-package deduplication.
 * e.g. "BellRingIcon", "bell-ring", "bellRing" -> "bellring"
 */
export function normalizeIconName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/icon$/i, '')
    .replace(/[^a-z0-9]/g, '');
}

function toHumanLabel(raw) {
  return String(raw || '')
    .replace(/Icon$/i, '')
    .replace(/([a-z])([A-Z0-9])/g, '$1 $2')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

const KI_CATEGORY_MAP = {
  actions: 'Actions',
  app: 'UI & App',
  brands: 'Brands',
  charts: 'Charts',
  commerce: 'Commerce',
  communication: 'Communication',
  development: 'Development',
  devices: 'Devices',
  files: 'Files & Docs',
  food: 'Lifestyle',
  health: 'Health',
  media: 'Media',
  nature: 'Weather & Nature',
  navigation: 'Navigation',
  people: 'People',
  shapes: 'Shapes',
  status: 'Alerts & Status',
  text: 'Text & Layout',
  travel: 'Travel',
  weather: 'Weather & Nature',
  window: 'UI & App',
};

const RUA_CATEGORY_MAP = {
  Action: 'Actions',
  Alerts: 'Alerts & Status',
  Charts: 'Charts',
  Commerce: 'Commerce',
  Communication: 'Communication',
  Content: 'Files & Docs',
  'Design & layout': 'Text & Layout',
  Development: 'Development',
  Devices: 'Devices',
  Form: 'UI & App',
  Loading: 'Alerts & Status',
  'Maps & location': 'Navigation',
  Media: 'Media',
  Navigation: 'Navigation',
  Notifications: 'Alerts & Status',
  Other: 'General',
  'Shapes & math': 'Shapes',
  'Social media': 'Brands',
  'Text editing': 'Text & Layout',
  Weather: 'Weather & Nature',
};

function inferCategoryFromLabel(label) {
  const s = label.toLowerCase();
  if (/arrow|chevron|corner|move|route|navigation|map|compass|pin/.test(s)) return 'Navigation';
  if (/play|pause|music|audio|video|volume|mic|headphone|camera|film/.test(s)) return 'Media';
  if (/chart|graph|pie|analytics|trend|gauge|database|server/.test(s)) return 'Charts';
  if (/file|folder|doc|clipboard|book|note|archive|sheet/.test(s)) return 'Files & Docs';
  if (/user|person|people|group|smile|face|hand/.test(s)) return 'People';
  if (/mail|message|chat|phone|send|bell|notification/.test(s)) return 'Communication';
  if (/cart|bag|shop|dollar|euro|coin|credit|tag|percent|ticket|wallet/.test(s)) return 'Commerce';
  if (/code|git|terminal|bug|cpu|braces|command|bot|cloud/.test(s)) return 'Development';
  if (/sun|moon|cloud|rain|wind|snow|tree|flower|leaf|flame/.test(s)) return 'Weather & Nature';
  if (/alert|check|loader|spinner|lock|shield|battery|wifi|signal/.test(s)) return 'Alerts & Status';
  if (/circle|square|triangle|star|heart|hexagon|diamond|shape/.test(s)) return 'Shapes';
  if (/bold|italic|align|text|type|heading|list|table|grid|layout/.test(s)) return 'Text & Layout';
  return 'Actions';
}

const seen = new Set();
// Compact tuple array: [id, sourceCode, packageKey, label, category]
// sourceCode: 'k' = kineticons, 'u' = useanimations, 'l' = animateicons-lucide, 'h' = animateicons-huge, 'b' = kubai-icons, 'm' = meteocons
const entries = [];
const ruaFallbackSvgMap = {};

for (const def of kiIcons) {
  const norm = normalizeIconName(def.name);
  if (!norm || seen.has(norm)) continue;
  seen.add(norm);
  if (def.title) seen.add(normalizeIconName(def.title));
  entries.push([
    `ki-${def.name}`,
    'k',
    def.name,
    def.title || toHumanLabel(def.name),
    KI_CATEGORY_MAP[def.category] || 'General',
  ]);
}

for (const item of catalog) {
  const normName = normalizeIconName(item.name);
  const normId = normalizeIconName(item.id);
  const normTitle = normalizeIconName(item.title);
  if (
    !normName ||
    seen.has(normName) ||
    (normId && seen.has(normId)) ||
    (normTitle && seen.has(normTitle))
  ) {
    continue;
  }
  seen.add(normName);
  if (normId) seen.add(normId);
  if (normTitle) seen.add(normTitle);
  const bucket = ruaSvg[item.name];
  const firstSvg = bucket ? Object.values(bucket)[0] : undefined;
  if (firstSvg) ruaFallbackSvgMap[item.name] = firstSvg;
  entries.push([
    `rua-${item.name}`,
    'u',
    item.name,
    item.title || toHumanLabel(item.name),
    RUA_CATEGORY_MAP[item.category] || inferCategoryFromLabel(item.name),
  ]);
}

for (const exportKey of Object.keys(aiLucide)) {
  if (exportKey.endsWith('Icon')) continue;
  const norm = normalizeIconName(exportKey);
  if (!norm || seen.has(norm)) continue;
  seen.add(norm);
  const label = toHumanLabel(exportKey);
  entries.push([`ail-${exportKey}`, 'l', exportKey, label, inferCategoryFromLabel(label)]);
}

for (const exportKey of Object.keys(aiHuge)) {
  if (exportKey.endsWith('Icon')) continue;
  const norm = normalizeIconName(exportKey);
  if (!norm || seen.has(norm)) continue;
  seen.add(norm);
  const label = toHumanLabel(exportKey);
  entries.push([`aih-${exportKey}`, 'h', exportKey, label, inferCategoryFromLabel(label)]);
}

const kubaiCategoryByName = new Map(
  kubaiMeta.map((m) => [m.name, KI_CATEGORY_MAP[m.category] || toHumanLabel(m.category || 'General')])
);

for (const [exportKey, val] of Object.entries(kubaiCore)) {
  if (!val || typeof val !== 'object' || !('name' in val) || typeof val.name !== 'string') continue;
  const norm = normalizeIconName(val.name);
  const normKey = normalizeIconName(exportKey);
  if (!norm || seen.has(norm) || (normKey && seen.has(normKey))) continue;
  seen.add(norm);
  if (normKey) seen.add(normKey);
  const label = toHumanLabel(val.name);
  const cat = kubaiCategoryByName.get(val.name) || inferCategoryFromLabel(label);
  entries.push([`kb-${val.name}`, 'b', val.name, label, cat]);
}

for (const catGroup of meteoconsManifest.categories) {
  for (const ic of catGroup.icons) {
    const slug = ic.slug || ic.name;
    const norm = normalizeIconName(slug);
    const normName = normalizeIconName(ic.name);
    if (!norm || seen.has(norm) || (normName && seen.has(normName))) continue;
    seen.add(norm);
    if (normName) seen.add(normName);
    const label = toHumanLabel(ic.name || slug);
    entries.push([`mc-${slug}`, 'm', slug, label, 'Weather & Nature']);
  }
}

const outPath = resolve(process.cwd(), 'lib/animatedIconsCatalog.ts');
const tsContent =
  '/* Auto-generated by scripts/generate-animated-icons-manifest.mjs — deduplicated across kineticons, kubai-icons-react, @meteocons/svg, react-useanimations, and @animateicons/react */\n' +
  'export type AnimatedIconTuple = readonly [id: string, sourceCode: "k" | "u" | "l" | "h" | "b" | "m", packageKey: string, label: string, category: string];\n' +
  `export const ANIMATED_ICON_TUPLES: readonly AnimatedIconTuple[] = [\n${entries.map((e) => `  ${JSON.stringify(e)}`).join(',\n')}\n];\n`;
writeFileSync(outPath, tsContent, 'utf8');

const svgOutPath = resolve(process.cwd(), 'lib/useAnimationsSvg.ts');
const svgContent =
  '/* Auto-generated static SVG fallback map for unique react-useanimations entries */\n' +
  `export const USE_ANIMATIONS_SVG_MAP: Record<string, string> = ${JSON.stringify(ruaFallbackSvgMap)};\n`;
writeFileSync(svgOutPath, svgContent, 'utf8');
console.log(`Generated ${entries.length} deduplicated animated icons -> ${outPath}`);
