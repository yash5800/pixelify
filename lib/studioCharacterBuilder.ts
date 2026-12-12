import { namespaceSvgIds } from '../components/icons/icon-utils';
import { getAssetUrlPair } from './studioAssetsCdn';
import type { IllustrationItem } from './studioIllustrations';
import { applySvgColorReplacements } from './studioShapes';
import type { StudioShapeSpec } from './studioTypes';

const partSvgCache = new Map<string, string>();
const partPendingCache = new Map<string, Promise<string>>();

export async function fetchIllustrationPartSvg(item: IllustrationItem): Promise<string> {
  const cached = partSvgCache.get(item.id);
  if (cached !== undefined) return cached;

  const inflight = partPendingCache.get(item.id);
  if (inflight) return inflight;

  const req = (async () => {
    const { primary, fallback } = getAssetUrlPair(item.path);
    let res = await fetch(primary).catch(() => null);
    if (!res || !res.ok) {
      res = await fetch(fallback);
    }
    if (!res.ok) {
      throw new Error(`Could not load part ${item.label} (${res.status})`);
    }
    const text = await res.text();
    partSvgCache.set(item.id, text);
    return text;
  })().finally(() => {
    partPendingCache.delete(item.id);
  });

  partPendingCache.set(item.id, req);
  return req;
}

/** Extract inner SVG markup while stripping XML header, comments, title/desc, and outer <svg>. */
export function extractCharacterPartInner(svgText: string, uidPrefix: string): string {
  const noHeader = svgText
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/gi, '')
    .replace(/<title>[\s\S]*?<\/title>/gi, '')
    .replace(/<desc>[\s\S]*?<\/desc>/gi, '')
    .trim();

  const match = noHeader.match(/<svg\b[^>]*>([\s\S]*)<\/svg>/i);
  const inner = (match ? match[1] : noHeader).trim();
  return namespaceSvgIds(inner, uidPrefix);
}

/** Find balanced <g id="Objects/Seat/..."> blocks inside Sitting bottom SVGs and strip them when user swaps seats. */
function stripEmbeddedSeatGroup(bottomInner: string): string {
  const idx = bottomInner.search(/<g\b[^>]*id="[^"]*Objects\/Seat\//i);
  if (idx === -1) return bottomInner;
  let depth = 0;
  let pos = idx;
  const tagRegex = /<\/?g\b[^>]*>/gi;
  tagRegex.lastIndex = idx;
  let m: RegExpExecArray | null;
  while ((m = tagRegex.exec(bottomInner)) !== null) {
    const tag = m[0];
    if (tag.startsWith('</')) {
      depth -= 1;
      if (depth <= 0) {
        pos = m.index + tag.length;
        return bottomInner.slice(0, idx) + bottomInner.slice(pos);
      }
    } else if (!tag.endsWith('/>')) {
      depth += 1;
    }
  }
  return bottomInner;
}

export interface ComposeHumaansInput {
  mode: 'standing' | 'sitting';
  headSvg?: string | null;
  bodySvg?: string | null;
  bottomSvg?: string | null;
  objectSvg?: string | null;
  sceneSvg?: string | null;
  colorReplacements?: Record<string, string>;
}

/**
 * Assemble Humaaans Single Pieces using exact Sketch/Figma artboard offsets.
 */
export function composeHumaansCharacterSpec(
  input: ComposeHumaansInput,
  label = 'Custom Humaaan'
): StudioShapeSpec {
  const isSitting = input.mode === 'sitting';
  const headPos = isSitting ? 'translate(82, 0)' : 'translate(85, 0)';
  const bodyPos = isSitting ? 'translate(22, 82)' : 'translate(22, 85)';
  const bottomPos = isSitting ? 'translate(0, 187)' : 'translate(0, 195)';
  const objectPos = 'translate(10, 229)';

  const layers: string[] = [];
  if (input.headSvg) {
    layers.push(`<g transform="${headPos}">${extractCharacterPartInner(input.headSvg, 'hum_head')}</g>`);
  }
  if (isSitting && input.objectSvg) {
    layers.push(`<g transform="${objectPos}">${extractCharacterPartInner(input.objectSvg, 'hum_obj')}</g>`);
  }
  if (input.bottomSvg) {
    let inner = extractCharacterPartInner(input.bottomSvg, 'hum_btm');
    if (isSitting && input.objectSvg) {
      inner = stripEmbeddedSeatGroup(inner);
    }
    layers.push(`<g transform="${bottomPos}">${inner}</g>`);
  }
  if (input.bodySvg) {
    layers.push(`<g transform="${bodyPos}">${extractCharacterPartInner(input.bodySvg, 'hum_body')}</g>`);
  }

  let viewBox = isSitting ? '-15 -10 385 450' : '-15 -10 365 460';
  let content = layers.join('');

  if (input.sceneSvg) {
    viewBox = '0 0 740 680';
    const sceneInner = extractCharacterPartInner(input.sceneSvg, 'hum_scene');
    content = `<g>${sceneInner}</g><g transform="translate(215, 165)">${content}</g>`;
  }

  let svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${viewBox}" fill="none" fill-rule="evenodd">${content}</svg>`;
  if (input.colorReplacements && Object.keys(input.colorReplacements).length > 0) {
    svgMarkup = applySvgColorReplacements(svgMarkup, input.colorReplacements);
  }

  return {
    source: 'illustration',
    shapeId: `custom-humaans-${input.mode}-${Date.now()}`,
    label,
    category: isSitting ? 'Sitting' : 'Standing',
    viewBox,
    svgMarkup,
    colorMode: 'original',
  };
}

export interface ComposeOpenPeepsInput {
  mode: 'bust' | 'standing' | 'sitting';
  bodyOrPoseSvg?: string | null;
  headSvg?: string | null;
  faceSvg?: string | null;
  facialHairSvg?: string | null;
  accessorySvg?: string | null;
  colorReplacements?: Record<string, string>;
}

const OPENPEEPS_LAYOUT = {
  bust: {
    viewBox: '0 0 1132 1463',
    bodyPos: 'translate(147, 639)',
    headPos: 'translate(372, 180)',
    facePos: 'translate(531, 366)',
    facialHairPos: 'translate(495, 518)',
    accessoryPos: 'translate(419, 421)',
  },
  sitting: {
    viewBox: '-140 0 1860 2520',
    bodyPos: 'translate(-81, 637)',
    headPos: 'translate(345, 180)',
    facePos: 'translate(504, 366)',
    facialHairPos: 'translate(468, 518)',
    accessoryPos: 'translate(392, 421)',
  },
  standing: {
    viewBox: '-150 0 1750 3300',
    bodyPos: 'translate(-121, 634)',
    headPos: 'translate(404, 180)',
    facePos: 'translate(563, 366)',
    facialHairPos: 'translate(527, 518)',
    accessoryPos: 'translate(451, 421)',
  },
} as const;

export const OPENPEEPS_SITTING_POSE_STEMS = new Set([
  'bike',
  'closed_legs-1',
  'closed_legs-2',
  'crossed_legs',
  'hands_back-1',
  'hands_back-2',
  'mid-1',
  'mid-2',
  'one_leg_up-1',
  'one_leg_up-2',
  'wheelchair',
]);

export function isOpenPeepsSittingPose(item: IllustrationItem): boolean {
  const base = item.path.split('/').pop()?.replace(/\.svg$/i, '') || '';
  return OPENPEEPS_SITTING_POSE_STEMS.has(base);
}

/**
 * Assemble Open Peeps atoms using exact `a-person/{bust,sitting,standing}.svg` anchor slots.
 */
export function composeOpenPeepsCharacterSpec(
  input: ComposeOpenPeepsInput,
  label = 'Custom Open Peep'
): StudioShapeSpec {
  const layout = OPENPEEPS_LAYOUT[input.mode];
  const layers: string[] = [];

  if (input.bodyOrPoseSvg) {
    layers.push(
      `<g transform="${layout.bodyPos}">${extractCharacterPartInner(input.bodyOrPoseSvg, 'op_body')}</g>`
    );
  }
  if (input.headSvg) {
    layers.push(
      `<g transform="${layout.headPos}">${extractCharacterPartInner(input.headSvg, 'op_head')}</g>`
    );
  }
  if (input.faceSvg) {
    layers.push(
      `<g transform="${layout.facePos}">${extractCharacterPartInner(input.faceSvg, 'op_face')}</g>`
    );
  }
  if (input.facialHairSvg) {
    layers.push(
      `<g transform="${layout.facialHairPos}">${extractCharacterPartInner(input.facialHairSvg, 'op_fhair')}</g>`
    );
  }
  if (input.accessorySvg) {
    layers.push(
      `<g transform="${layout.accessoryPos}">${extractCharacterPartInner(input.accessorySvg, 'op_acc')}</g>`
    );
  }

  let svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${layout.viewBox}" fill="none" fill-rule="evenodd">${layers.join('')}</svg>`;
  if (input.colorReplacements && Object.keys(input.colorReplacements).length > 0) {
    svgMarkup = applySvgColorReplacements(svgMarkup, input.colorReplacements);
  }

  return {
    source: 'illustration',
    shapeId: `custom-openpeeps-${input.mode}-${Date.now()}`,
    label,
    category: input.mode === 'bust' ? 'Bust' : input.mode === 'sitting' ? 'Sitting' : 'Standing',
    viewBox: layout.viewBox,
    svgMarkup,
    colorMode: 'original',
  };
}
