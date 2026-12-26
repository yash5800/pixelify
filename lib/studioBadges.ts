/**
 * Original open-source badge vector designs for Pixelify Studio.
 *
 * Every badge is generated from plain SVG so the exact same artwork renders
 * in the live canvas, in SVG exports, and in raster (PNG/JPEG/WebP/PDF)
 * exports. Styles are original compositions (no third-party logo or badge
 * clip-art) built from simple geometric primitives and open-source Google
 * Fonts that ship with the editor.
 */

export interface BadgeFontFace {
  family: string;
  weight: number;
  spacing: number;
  uppercase?: boolean;
}

export interface BadgeFontPairing {
  id: string;
  label: string;
  display: BadgeFontFace;
  support: BadgeFontFace;
}

export interface BadgeStyle {
  id: string;
  name: string;
  group: string;
  /** viewBox width/height used when drawing and exporting. */
  viewW: number;
  viewH: number;
  /** Width / height ratio (used to size layers). */
  aspect: number;
  defaultFontId: string;
  defaultColor: string;
  sampleText: string;
  sampleSubtext?: string;
}

export interface BadgeRenderInput {
  text?: string;
  subtext?: string;
  color?: string;
  styleId?: string;
  fontId?: string;
}

export const BADGE_FONT_PAIRINGS: BadgeFontPairing[] = [
  {
    id: 'editorial-bold',
    label: 'Editorial Bold',
    display: { family: "'Bebas Neue', Impact, 'Arial Narrow', sans-serif", weight: 400, spacing: 1.2 },
    support: { family: "'Plus Jakarta Sans', 'Inter', sans-serif", weight: 700, spacing: 2.4 },
  },
  {
    id: 'street-poster',
    label: 'Street Poster',
    display: { family: "'Anton', 'Arial Black', sans-serif", weight: 400, spacing: 0.4 },
    support: { family: "'Space Grotesk', 'Inter', sans-serif", weight: 700, spacing: 2 },
  },
  {
    id: 'retro-pop',
    label: 'Retro Pop',
    display: { family: "'Righteous', 'Outfit', sans-serif", weight: 400, spacing: 0.6 },
    support: { family: "'Space Grotesk', 'Inter', sans-serif", weight: 600, spacing: 2.2 },
  },
  {
    id: 'luxury-serif',
    label: 'Luxury Serif',
    display: { family: "'Playfair Display', Georgia, serif", weight: 900, spacing: 0.4 },
    support: { family: "'Montserrat', sans-serif", weight: 600, spacing: 2.6 },
  },
  {
    id: 'classic-crest',
    label: 'Classic Crest',
    display: { family: "'Cinzel', Georgia, serif", weight: 700, spacing: 1.8 },
    support: { family: "'Cormorant Garamond', Georgia, serif", weight: 700, spacing: 2.2 },
  },
  {
    id: 'neon-tech',
    label: 'Neon Tech',
    display: { family: "'Orbitron', 'Space Grotesk', sans-serif", weight: 900, spacing: 2 },
    support: { family: "'Space Mono', 'JetBrains Mono', monospace", weight: 700, spacing: 2 },
  },
  {
    id: 'impact-mono',
    label: 'Impact Mono',
    display: { family: "'Russo One', 'Space Grotesk', sans-serif", weight: 400, spacing: 1.4 },
    support: { family: "'JetBrains Mono', 'Space Mono', monospace", weight: 700, spacing: 1.6 },
  },
  {
    id: 'friendly-modern',
    label: 'Friendly Modern',
    display: { family: "'Syne', 'Space Grotesk', sans-serif", weight: 800, spacing: 0.6 },
    support: { family: "'Plus Jakarta Sans', 'Inter', sans-serif", weight: 700, spacing: 2 },
  },
  {
    id: 'playful-script',
    label: 'Playful Script',
    display: { family: "'Caveat', 'Segoe Script', cursive", weight: 700, spacing: 0.2, uppercase: false },
    support: { family: "'Outfit', 'Plus Jakarta Sans', sans-serif", weight: 800, spacing: 2.6 },
  },
  {
    id: 'bubble-display',
    label: 'Bubble Display',
    display: { family: "'Bungee', 'Outfit', sans-serif", weight: 400, spacing: 0.6 },
    support: { family: "'Space Mono', 'JetBrains Mono', monospace", weight: 700, spacing: 1.8 },
  },
];

export const BADGE_STYLES: BadgeStyle[] = [
  {
    id: 'pill-pop',
    name: 'Pop Pill',
    group: 'Classic',
    viewW: 240,
    viewH: 100,
    aspect: 2.4,
    defaultFontId: 'editorial-bold',
    defaultColor: '#00FF85',
    sampleText: '50% OFF',
    sampleSubtext: 'LIMITED TIME',
  },
  {
    id: 'starburst',
    name: 'Starburst Burst',
    group: 'Sale',
    viewW: 240,
    viewH: 108,
    aspect: 240 / 108,
    defaultFontId: 'street-poster',
    defaultColor: '#FF4D6D',
    sampleText: 'FLASH SALE',
    sampleSubtext: '24 HOURS ONLY',
  },
  {
    id: 'ribbon',
    name: 'Swallowtail Ribbon',
    group: 'Classic',
    viewW: 240,
    viewH: 100,
    aspect: 2.4,
    defaultFontId: 'editorial-bold',
    defaultColor: '#F59E0B',
    sampleText: 'NEW DROP',
    sampleSubtext: 'SHOP NOW',
  },
  {
    id: 'shield',
    name: 'Heritage Shield',
    group: 'Trust',
    viewW: 160,
    viewH: 100,
    aspect: 1.6,
    defaultFontId: 'classic-crest',
    defaultColor: '#38BDF8',
    sampleText: 'VERIFIED',
    sampleSubtext: 'AUTHENTIC',
  },
  {
    id: 'ticket',
    name: 'Admit One Ticket',
    group: 'Events',
    viewW: 240,
    viewH: 100,
    aspect: 2.4,
    defaultFontId: 'impact-mono',
    defaultColor: '#A855F7',
    sampleText: 'FREE ENTRY',
    sampleSubtext: 'ADMIT ONE',
  },
  {
    id: 'neon-frame',
    name: 'Neon Sign',
    group: 'Tech',
    viewW: 240,
    viewH: 100,
    aspect: 2.4,
    defaultFontId: 'neon-tech',
    defaultColor: '#00F5FF',
    sampleText: 'LIVE NOW',
    sampleSubtext: 'ON AIR',
  },
  {
    id: 'price-tag',
    name: 'Price Tag',
    group: 'Sale',
    viewW: 200,
    viewH: 100,
    aspect: 2,
    defaultFontId: 'street-poster',
    defaultColor: '#22C55E',
    sampleText: 'BEST VALUE',
    sampleSubtext: 'ONLY $29',
  },
  {
    id: 'hex-tech',
    name: 'Hex Protocol',
    group: 'Tech',
    viewW: 190,
    viewH: 100,
    aspect: 1.9,
    defaultFontId: 'neon-tech',
    defaultColor: '#22D3EE',
    sampleText: 'PRO EDITION',
    sampleSubtext: 'V2.6 // BUILD',
  },
  {
    id: 'stamp',
    name: 'Postage Seal',
    group: 'Trust',
    viewW: 120,
    viewH: 120,
    aspect: 1,
    defaultFontId: 'classic-crest',
    defaultColor: '#E11D48',
    sampleText: 'LIMITED',
    sampleSubtext: 'EDITION 2026',
  },
  {
    id: 'sash',
    name: 'Corner Sash',
    group: 'Classic',
    viewW: 240,
    viewH: 100,
    aspect: 2.4,
    defaultFontId: 'editorial-bold',
    defaultColor: '#7C3AED',
    sampleText: 'JUST IN',
    sampleSubtext: 'FRESH ARRIVALS',
  },
  {
    id: 'sunburst',
    name: 'Retro Sunburst',
    group: 'Retro',
    viewW: 240,
    viewH: 100,
    aspect: 2.4,
    defaultFontId: 'playful-script',
    defaultColor: '#F97316',
    sampleText: 'Summer Sale',
    sampleSubtext: 'UP TO 40% OFF',
  },
  {
    id: 'glass',
    name: 'Glass Minimal',
    group: 'Modern',
    viewW: 240,
    viewH: 100,
    aspect: 2.4,
    defaultFontId: 'friendly-modern',
    defaultColor: '#A78BFA',
    sampleText: 'EARLY ACCESS',
    sampleSubtext: 'MEMBERS ONLY',
  },
];

export function getBadgeStyle(styleId?: string): BadgeStyle {
  return BADGE_STYLES.find((s) => s.id === styleId) || BADGE_STYLES[0];
}

export function getBadgeFontPairing(fontId?: string): BadgeFontPairing {
  return BADGE_FONT_PAIRINGS.find((f) => f.id === fontId) || BADGE_FONT_PAIRINGS[0];
}

export function getBadgeAspect(styleId?: string): number {
  const style = getBadgeStyle(styleId);
  return style.aspect || style.viewW / style.viewH;
}

/* ------------------------------------------------------------------ */
/* Color + text helpers                                                */
/* ------------------------------------------------------------------ */

const XML_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

function xml(value: string): string {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => XML_MAP[ch]);
}

function normalizeHex(input: string | undefined, fallback: string): string {
  const raw = (input || '').trim();
  if (/^#[0-9a-f]{6}$/i.test(raw)) return raw;
  if (/^#[0-9a-f]{3}$/i.test(raw)) {
    return `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`;
  }
  return fallback;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeHex(hex, '#ffffff');
  return {
    r: Number.parseInt(clean.slice(1, 3), 16),
    g: Number.parseInt(clean.slice(3, 5), 16),
    b: Number.parseInt(clean.slice(5, 7), 16),
  };
}

/** Mixes a hex colour toward black (amount < 0) or white (amount > 0). */
function shadeHex(hex: string, amount: number): string {
  const { r, g, b } = hexToRgb(hex);
  const target = amount < 0 ? 0 : 255;
  const t = Math.min(1, Math.abs(amount));
  const mix = (c: number) => Math.round(c + (target - c) * t);
  const toHex = (c: number) => mix(c).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function isLightHex(hex: string): boolean {
  const { r, g, b } = hexToRgb(hex);
  return (r * 299 + g * 587 + b * 114) / 1000 > 155;
}

function contrastInk(hex: string): string {
  return isLightHex(hex) ? '#0b0d12' : '#ffffff';
}

function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

function hashId(input: string): string {
  let h = 5381;
  for (let i = 0; i < input.length; i += 1) {
    h = ((h << 5) + h) ^ input.charCodeAt(i);
  }
  return (h >>> 0).toString(36);
}

interface FittedText {
  text: string;
  size: number;
}

function fitText(
  raw: string,
  maxWidth: number,
  baseSize: number,
  opts: { uppercase?: boolean; spacing?: number; factor?: number; min?: number }
): FittedText {
  const upper = opts.uppercase !== false;
  const text = upper ? raw.toUpperCase() : raw;
  const spacing = opts.spacing ?? 0;
  const factor = opts.factor ?? 0.6;
  const len = Math.max(1, text.length);
  const estimated = len * baseSize * factor + Math.max(0, len - 1) * spacing;
  if (estimated <= maxWidth) return { text, size: baseSize };
  const ratio = maxWidth / estimated;
  return { text, size: Math.max(opts.min ?? 10, baseSize * ratio) };
}

function svgText(
  x: number,
  y: number,
  content: string,
  face: BadgeFontFace,
  size: number,
  fill: string,
  opts: {
    anchor?: 'start' | 'middle' | 'end';
    opacity?: number;
    filter?: string;
    transform?: string;
    weight?: number;
    spacing?: number;
  } = {}
): string {
  const spacing = opts.spacing ?? face.spacing;
  const attrs = [
    `x="${x.toFixed(2)}"`,
    `y="${y.toFixed(2)}"`,
    `text-anchor="${opts.anchor || 'middle'}"`,
    'dominant-baseline="central"',
    `font-family="${face.family}"`,
    `font-weight="${opts.weight ?? face.weight}"`,
    `font-size="${size.toFixed(2)}"`,
    `fill="${fill}"`,
    spacing ? `letter-spacing="${spacing}"` : '',
    opts.opacity !== undefined ? `opacity="${opts.opacity}"` : '',
    opts.filter ? `filter="url(#${opts.filter})"` : '',
    opts.transform ? `transform="${opts.transform}"` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return `<text ${attrs}>${xml(content)}</text>`;
}

function primaryLine(
  text: string,
  maxWidth: number,
  baseSize: number,
  face: BadgeFontFace
): FittedText {
  return fitText(text, maxWidth, baseSize, {
    uppercase: face.uppercase !== false,
    spacing: face.spacing,
    factor: face.uppercase === false ? 0.44 : 0.6,
  });
}

/* ------------------------------------------------------------------ */
/* Individual badge styles                                             */
/* ------------------------------------------------------------------ */

function renderPillPop(
  text: string,
  sub: string,
  accent: string,
  display: BadgeFontFace,
  support: BadgeFontFace
): string {
  const ink = '#f8fafc';
  const main = primaryLine(text, 190, 40, display);
  const subFit = sub ? fitText(sub, 170, 10.5, { uppercase: support.uppercase !== false, spacing: support.spacing, factor: 0.62 }) : null;
  const mainY = subFit ? 44 : 51;
  return `
    <rect x="4" y="7" width="232" height="86" rx="43" fill="#0b0d14" stroke="${accent}" stroke-width="5"/>
    <rect x="12.5" y="15.5" width="215" height="69" rx="34.5" fill="none" stroke="${rgba(accent, 0.35)}" stroke-width="1.5"/>
    <circle cx="28" cy="50" r="4" fill="${accent}" opacity="0.9"/>
    <circle cx="212" cy="50" r="4" fill="${accent}" opacity="0.9"/>
    ${svgText(120, mainY, main.text, display, main.size, ink)}
    ${subFit ? svgText(120, 69, subFit.text, support, subFit.size, accent, { opacity: 0.95 }) : ''}
  `;
}

function renderStarburst(
  text: string,
  sub: string,
  accent: string,
  display: BadgeFontFace,
  support: BadgeFontFace
): string {
  const ink = contrastInk(accent);
  const points: string[] = [];
  const spikes = 26;
  for (let i = 0; i < spikes * 2; i += 1) {
    const angle = (Math.PI * i) / spikes - Math.PI / 2;
    const outer = i % 2 === 0;
    const rx = outer ? 116 : 101;
    const ry = outer ? 50 : 39;
    points.push(`${(120 + Math.cos(angle) * rx).toFixed(2)},${(54 + Math.sin(angle) * ry).toFixed(2)}`);
  }
  const main = primaryLine(text, 150, 34, display);
  const subFit = sub ? fitText(sub, 140, 10.5, { uppercase: support.uppercase !== false, spacing: support.spacing, factor: 0.6 }) : null;
  const mainY = subFit ? 48 : 54;
  return `
    <g transform="rotate(-3 120 54)">
      <polygon points="${points.join(' ')}" fill="${accent}"/>
      <polygon points="${points.join(' ')}" fill="none" stroke="${shadeHex(accent, -0.35)}" stroke-width="2" stroke-linejoin="round" opacity="0.5"/>
      <ellipse cx="120" cy="54" rx="88" ry="27" fill="none" stroke="${ink}" stroke-width="1.4" stroke-dasharray="4 4" opacity="0.35"/>
      ${svgText(120, mainY, main.text, display, main.size, ink)}
      ${subFit ? svgText(120, 72, subFit.text, support, subFit.size, ink, { opacity: 0.82 }) : ''}
    </g>
  `;
}

function renderRibbon(
  text: string,
  sub: string,
  accent: string,
  display: BadgeFontFace,
  support: BadgeFontFace
): string {
  const ink = contrastInk(accent);
  const dark = shadeHex(accent, -0.38);
  const deeper = shadeHex(accent, -0.58);
  const main = primaryLine(text, 160, 36, display);
  const subFit = sub ? fitText(sub, 158, 10, { uppercase: support.uppercase !== false, spacing: support.spacing, factor: 0.62 }) : null;
  const mainY = subFit ? 43 : 50;
  return `
    <polygon points="30,27 4,27 14,50 4,73 30,73" fill="${dark}"/>
    <polygon points="210,27 236,27 226,50 236,73 210,73" fill="${dark}"/>
    <polygon points="22,73 22,86 38,73" fill="${deeper}"/>
    <polygon points="218,73 218,86 202,73" fill="${deeper}"/>
    <rect x="20" y="14" width="200" height="64" fill="${accent}"/>
    <rect x="26" y="20" width="188" height="52" fill="none" stroke="${rgba(ink, 0.38)}" stroke-width="1.4" stroke-dasharray="5 4"/>
    ${svgText(120, mainY, main.text, display, main.size, ink)}
    ${subFit ? svgText(120, 65, subFit.text, support, subFit.size, ink, { opacity: 0.85 }) : ''}
  `;
}

function renderShield(
  text: string,
  sub: string,
  accent: string,
  display: BadgeFontFace,
  support: BadgeFontFace
): string {
  const ink = contrastInk(accent);
  const main = primaryLine(text, 102, 24, display);
  const subFit = sub ? fitText(sub, 96, 8.5, { uppercase: support.uppercase !== false, spacing: support.spacing, factor: 0.62 }) : null;
  const mainY = subFit ? 57 : 61;
  return `
    <path d="M80 4 L148 18 V49 C148 73 117 90 80 97 C43 90 12 73 12 49 V18 Z" fill="#0b0f17" stroke="${accent}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M80 12 L140 24.5 V49 C140 68 113 82 80 88.5 C47 82 20 68 20 49 V24.5 Z" fill="none" stroke="${rgba(accent, 0.5)}" stroke-width="1.4"/>
    <circle cx="80" cy="28" r="9" fill="${accent}"/>
    <path d="M76 28.2 L79.1 31.3 L84.6 25.4" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    ${svgText(80, mainY, main.text, display, main.size, '#f8fafc')}
    ${subFit ? svgText(80, 74, subFit.text, support, subFit.size, accent) : ''}
  `;
}

function renderTicket(
  text: string,
  sub: string,
  accent: string,
  display: BadgeFontFace,
  support: BadgeFontFace
): string {
  const main = primaryLine(text, 130, 28, display);
  const subFit = sub ? fitText(sub, 128, 9.5, { uppercase: support.uppercase !== false, spacing: support.spacing, factor: 0.62 }) : null;
  const mainY = subFit ? 43 : 50;
  return `
    <path d="M18 12 H222 A10 10 0 0 1 232 22 V38 A12 12 0 0 0 232 62 V78 A10 10 0 0 1 222 88 H18 A10 10 0 0 1 8 78 V62 A12 12 0 0 0 8 38 V22 A10 10 0 0 1 18 12 Z" fill="#0c0f16" stroke="${accent}" stroke-width="3"/>
    <path d="M174 19 V81" fill="none" stroke="${rgba(accent, 0.85)}" stroke-width="1.8" stroke-dasharray="4 4"/>
    <circle cx="174" cy="12" r="4" fill="${accent}"/>
    <circle cx="174" cy="88" r="4" fill="${accent}"/>
    ${svgText(94, mainY, main.text, display, main.size, '#f8fafc')}
    ${subFit ? svgText(94, 66, subFit.text, support, subFit.size, accent, { opacity: 0.95 }) : ''}
    <path d="M203 36 L208.5 46.5 L220 48.2 L211.5 56.2 L213.6 67.4 L203 61.9 L192.4 67.4 L194.5 56.2 L186 48.2 L197.5 46.5 Z" fill="${accent}" opacity="0.95"/>
    <text x="203" y="55" text-anchor="middle" dominant-baseline="central" font-family="${support.family}" font-weight="800" font-size="8.5" fill="${contrastInk(accent)}">${xml((sub || 'ADMIT').split(/\s+/)[0].slice(0, 5).toUpperCase())}</text>
  `;
}

function renderNeonFrame(
  text: string,
  sub: string,
  accent: string,
  display: BadgeFontFace,
  support: BadgeFontFace,
  uid: string
): string {
  const glow = `glow-${uid}`;
  const main = primaryLine(text, 176, 32, display);
  const subFit = sub ? fitText(sub, 168, 9.5, { uppercase: support.uppercase !== false, spacing: support.spacing, factor: 0.62 }) : null;
  const mainY = subFit ? 43 : 50;
  return `
    <defs>
      <filter id="${glow}" x="-35%" y="-70%" width="170%" height="240%">
        <feGaussianBlur stdDeviation="3.4" result="blur"/>
        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
    </defs>
    <rect x="13" y="12" width="214" height="76" rx="16" fill="#070b12" opacity="0.94"/>
    <rect x="9" y="10" width="222" height="80" rx="20" fill="none" stroke="${accent}" stroke-width="3" filter="url(#${glow})"/>
    <rect x="16" y="17" width="208" height="66" rx="14" fill="none" stroke="${rgba('#ffffff', 0.16)}" stroke-width="1"/>
    <path d="M24 27 V22 H29 M211 27 V22 H216 M24 73 V78 H29 M211 73 V78 H216" fill="none" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>
    ${svgText(120, mainY, main.text, display, main.size, accent, { filter: glow })}
    ${subFit ? svgText(120, 65, subFit.text, support, subFit.size, '#e8f8ff', { opacity: 0.82 }) : ''}
  `;
}

function renderPriceTag(
  text: string,
  sub: string,
  accent: string,
  display: BadgeFontFace,
  support: BadgeFontFace
): string {
  const ink = contrastInk(accent);
  const dark = shadeHex(accent, -0.42);
  const main = primaryLine(text, 108, 27, display);
  const subFit = sub ? fitText(sub, 108, 9.5, { uppercase: support.uppercase !== false, spacing: support.spacing, factor: 0.62 }) : null;
  const mainY = subFit ? 42 : 51;
  return `
    <g transform="rotate(-8 100 50)">
      <path d="M36 26 H145 L186 54 L145 82 H36 A9 9 0 0 1 27 73 V35 A9 9 0 0 1 36 26 Z" fill="${rgba('#000000', 0.28)}"/>
      <path d="M40 22 C28 5 14 7 5 21" fill="none" stroke="${dark}" stroke-width="3" stroke-linecap="round"/>
      <path d="M34 20 H142 L181 48 L142 76 H34 A8 8 0 0 1 26 68 V28 A8 8 0 0 1 34 20 Z" fill="${accent}" stroke="${dark}" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="46" cy="48" r="7.5" fill="#0c0f16" stroke="${dark}" stroke-width="2"/>
      <path d="M154 34 L166 48 L154 62" fill="none" stroke="${rgba(ink, 0.28)}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      ${svgText(111, mainY, main.text, display, main.size, ink)}
      ${subFit ? svgText(111, 64, subFit.text, support, subFit.size, ink, { opacity: 0.82 }) : ''}
    </g>
  `;
}

function renderHexTech(
  text: string,
  sub: string,
  accent: string,
  display: BadgeFontFace,
  support: BadgeFontFace
): string {
  const main = primaryLine(text, 120, 24, display);
  const subFit = sub ? fitText(sub, 118, 8.5, { uppercase: support.uppercase !== false, spacing: support.spacing, factor: 0.66 }) : null;
  const mainY = subFit ? 42 : 50;
  return `
    <path d="M46 9 H144 L173 50 L144 91 H46 L17 50 Z" fill="${rgba('#000000', 0.28)}"/>
    <path d="M44 7 H146 L181 50 L146 93 H44 L9 50 Z" fill="#071119" stroke="${accent}" stroke-width="3" stroke-linejoin="miter"/>
    <path d="M49 16 H141 L166 50 L141 84 H49 L24 50 Z" fill="none" stroke="${rgba(accent, 0.5)}" stroke-width="1.2" stroke-dasharray="4 3"/>
    <path d="M22 40 H30 M22 60 H30 M160 40 H168 M160 60 H168" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>
    ${svgText(95, mainY, main.text, display, main.size, '#f2fdff')}
    ${subFit ? svgText(95, 63, subFit.text, support, subFit.size, accent, { opacity: 0.9 }) : ''}
  `;
}

function renderStamp(
  text: string,
  sub: string,
  accent: string,
  display: BadgeFontFace,
  support: BadgeFontFace
): string {
  const main = primaryLine(text, 78, 21, display);
  const subFit = sub ? fitText(sub, 76, 8.5, { uppercase: support.uppercase !== false, spacing: support.spacing, factor: 0.62 }) : null;
  const mainY = subFit ? 55 : 61;
  const dots: string[] = [];
  for (let i = 0; i < 16; i += 1) {
    const angle = (Math.PI * 2 * i) / 16;
    const cx = 60 + Math.cos(angle) * 49.4;
    const cy = 60 + Math.sin(angle) * 49.4;
    dots.push(`<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="1.2" fill="${accent}" opacity="0.65"/>`);
  }
  return `
    <circle cx="60" cy="60" r="55" fill="#0a0e16" stroke="${accent}" stroke-width="3.5"/>
    <circle cx="60" cy="60" r="44" fill="none" stroke="${accent}" stroke-width="1.8" stroke-dasharray="3 3.5" opacity="0.85"/>
    ${dots.join('')}
    <text x="60" y="29" text-anchor="middle" dominant-baseline="central" font-family="${support.family}" font-weight="700" font-size="7" letter-spacing="2.2" fill="${accent}">★ ★ ★</text>
    ${svgText(60, mainY, main.text, display, main.size, '#f8fafc')}
    ${subFit ? svgText(60, 71, subFit.text, support, subFit.size, accent, { opacity: 0.95 }) : ''}
    <path d="M38 82 H82" stroke="${accent}" stroke-width="1.4" opacity="0.55"/>
  `;
}

function renderSash(
  text: string,
  sub: string,
  accent: string,
  display: BadgeFontFace,
  support: BadgeFontFace
): string {
  const ink = contrastInk(accent);
  const dark = shadeHex(accent, -0.4);
  const main = primaryLine(text, 144, 34, display);
  const subFit = sub ? fitText(sub, 142, 9.5, { uppercase: support.uppercase !== false, spacing: support.spacing, factor: 0.62 }) : null;
  const mainY = subFit ? 43 : 50;
  return `
    <g transform="rotate(-3 120 50)">
      <polygon points="34,22 8,22 20,50 8,78 34,78" fill="${dark}"/>
      <polygon points="206,22 232,22 220,50 232,78 206,78" fill="${dark}"/>
      <path d="M18 22 H222 L202 50 L222 78 H18 L38 50 Z" fill="${accent}"/>
      <path d="M44 30 H206 M44 70 H206" stroke="${rgba(ink, 0.42)}" stroke-width="1.3" stroke-dasharray="5 4"/>
      ${svgText(123, mainY, main.text, display, main.size, ink)}
      ${subFit ? svgText(123, 65, subFit.text, support, subFit.size, ink, { opacity: 0.82 }) : ''}
    </g>
  `;
}

function renderSunburst(
  text: string,
  sub: string,
  accent: string,
  display: BadgeFontFace,
  support: BadgeFontFace,
  uid: string
): string {
  const clip = `clip-${uid}`;
  const bg = shadeHex(accent, -0.72);
  const rays: string[] = [];
  for (let i = 0; i < 11; i += 1) {
    const a0 = ((-80 + i * 16) * Math.PI) / 180;
    const a1 = ((-72 + i * 16) * Math.PI) / 180;
    const cx = 120;
    const cy = 118;
    const r = 190;
    const x0 = cx + Math.cos(a0) * r;
    const y0 = cy + Math.sin(a0) * r;
    const x1 = cx + Math.cos(a1) * r;
    const y1 = cy + Math.sin(a1) * r;
    rays.push(`<polygon points="${cx},${cy} ${x0.toFixed(1)},${y0.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}" fill="${accent}" opacity="${i % 2 === 0 ? 0.55 : 0.28}"/>`);
  }
  const main = primaryLine(text, 178, 35, display);
  const subFit = sub ? fitText(sub, 172, 10, { uppercase: support.uppercase !== false, spacing: support.spacing, factor: 0.62 }) : null;
  const mainY = subFit ? 44 : 50;
  return `
    <defs>
      <clipPath id="${clip}">
        <rect x="6" y="6" width="228" height="88" rx="18"/>
      </clipPath>
    </defs>
    <rect x="6" y="6" width="228" height="88" rx="18" fill="${bg}"/>
    <g clip-path="url(#${clip})">
      ${rays.join('')}
      <rect x="6" y="58" width="228" height="40" fill="${shadeHex(accent, -0.52)}" opacity="0.85"/>
      <path d="M6 62 Q120 50 234 62" fill="none" stroke="${rgba('#ffffff', 0.45)}" stroke-width="1.5"/>
    </g>
    <rect x="9" y="9" width="222" height="82" rx="16" fill="none" stroke="${accent}" stroke-width="4"/>
    <rect x="15" y="15" width="210" height="70" rx="11" fill="none" stroke="${rgba('#ffffff', 0.28)}" stroke-width="1"/>
    ${svgText(120, mainY, main.text, display, main.size, '#fff8ec')}
    ${subFit ? svgText(120, 68, subFit.text, support, subFit.size, '#fff3d6', { opacity: 0.95 }) : ''}
    <path d="M33 21 l1.8 4.2 4.2 1.8 -4.2 1.8 -1.8 4.2 -1.8 -4.2 -4.2 -1.8 4.2 -1.8 Z" fill="#fff4d0" opacity="0.9"/>
    <path d="M207 65 l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5 Z" fill="#fff4d0" opacity="0.8"/>
  `;
}

function renderGlass(
  text: string,
  sub: string,
  accent: string,
  display: BadgeFontFace,
  support: BadgeFontFace
): string {
  const main = primaryLine(text, 164, 26, display);
  const subFit = sub ? fitText(sub, 160, 9, { uppercase: support.uppercase !== false, spacing: support.spacing, factor: 0.64 }) : null;
  const mainY = subFit ? 43 : 50;
  return `
    <rect x="10" y="12" width="220" height="76" rx="22" fill="#0b101b" opacity="0.78"/>
    <rect x="8" y="10" width="224" height="80" rx="23" fill="none" stroke="${rgba('#ffffff', 0.55)}" stroke-width="1.6"/>
    <path d="M30 19 H210" stroke="${rgba('#ffffff', 0.34)}" stroke-width="1.4" stroke-linecap="round"/>
    <circle cx="28" cy="50" r="4.5" fill="${accent}"/>
    <circle cx="212" cy="50" r="4.5" fill="${accent}" opacity="0.55"/>
    ${svgText(120, mainY, main.text, display, main.size, '#ffffff')}
    ${subFit ? svgText(120, 66, subFit.text, support, subFit.size, accent, { opacity: 0.95 }) : ''}
  `;
}

/**
 * Builds a complete, self-contained SVG badge. Shared by the canvas editor,
 * the shelf preview and every export path so badges stay pixel-identical.
 */
export function buildBadgeSvgString(input: BadgeRenderInput): string {
  const style = getBadgeStyle(input.styleId);
  const font = getBadgeFontPairing(input.fontId || style.defaultFontId);
  const accent = normalizeHex(input.color, style.defaultColor);
  const text = (input.text ?? '').trim() || style.sampleText;
  const sub = (input.subtext ?? '').trim();
  const uid = hashId(`${style.id}|${text}|${sub}|${accent}|${font.id}`);
  let body = '';
  switch (style.id) {
    case 'starburst':
      body = renderStarburst(text, sub, accent, font.display, font.support);
      break;
    case 'ribbon':
      body = renderRibbon(text, sub, accent, font.display, font.support);
      break;
    case 'shield':
      body = renderShield(text, sub, accent, font.display, font.support);
      break;
    case 'ticket':
      body = renderTicket(text, sub, accent, font.display, font.support);
      break;
    case 'neon-frame':
      body = renderNeonFrame(text, sub, accent, font.display, font.support, uid);
      break;
    case 'price-tag':
      body = renderPriceTag(text, sub, accent, font.display, font.support);
      break;
    case 'hex-tech':
      body = renderHexTech(text, sub, accent, font.display, font.support);
      break;
    case 'stamp':
      body = renderStamp(text, sub, accent, font.display, font.support);
      break;
    case 'sash':
      body = renderSash(text, sub, accent, font.display, font.support);
      break;
    case 'sunburst':
      body = renderSunburst(text, sub, accent, font.display, font.support, uid);
      break;
    case 'glass':
      body = renderGlass(text, sub, accent, font.display, font.support);
      break;
    case 'pill-pop':
    default:
      body = renderPillPop(text, sub, accent, font.display, font.support);
      break;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${style.viewW} ${style.viewH}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${xml(text)}">${body}</svg>`;
}

/** Convenience wrapper for HTML previews that need an <img>/CSS url(). */
export function buildBadgeDataUri(input: BadgeRenderInput): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildBadgeSvgString(input))}`;
}

/* ------------------------------------------------------------------ */
/* Embedded font loading for raster + standalone SVG exports           */
/* ------------------------------------------------------------------ */

interface BadgeFontRequest {
  family: string;
  weight: number;
}

const embeddedFontCssCache = new Map<string, Promise<string>>();
const embeddedPairingCssCache = new Map<string, Promise<string>>();

function familyToken(face: BadgeFontFace): string {
  const first = face.family.split(',')[0]?.trim() || '';
  return first.replace(/^['"]|['"]$/g, '');
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(bytes.length, i + chunk)));
  }
  return btoa(binary);
}

async function fetchEmbeddedFontFaceCss(family: string, weight: number): Promise<string> {
  if (typeof fetch !== 'function' || typeof btoa !== 'function') return '';
  const familyParam = encodeURIComponent(family).replace(/%20/g, '+');
  const cssUrl = `https://fonts.googleapis.com/css2?family=${familyParam}:wght@${weight}&display=swap`;
  const cssRes = await fetch(cssUrl);
  if (!cssRes.ok) return '';
  const cssText = await cssRes.text();
  const blocks = cssText.match(/@font-face\s*\{[\s\S]*?\}/g) || [];
  if (!blocks.length) return '';
  // Keep the Latin subset (covers badge A–Z, digits, punctuation and accents).
  const latinBlocks = blocks.filter((block) =>
    /unicode-range\s*:\s*U\+0000-00FF/i.test(block)
  );
  const chosen = latinBlocks.length ? latinBlocks : blocks.slice(0, 1);
  const parts: string[] = [];
  for (const block of chosen) {
    const urlMatch = block.match(/url\((https:\/\/[^)]+)\)/);
    if (!urlMatch) continue;
    const styleMatch = block.match(/font-style\s*:\s*([^;]+);/);
    const weightMatch = block.match(/font-weight\s*:\s*(\d+)/);
    const fontRes = await fetch(urlMatch[1]);
    if (!fontRes.ok) continue;
    const bytes = await fontRes.arrayBuffer();
    const base64 = arrayBufferToBase64(bytes);
    parts.push(
      `@font-face{font-family:'${family}';font-style:${styleMatch ? styleMatch[1].trim() : 'normal'};font-weight:${weightMatch ? Number(weightMatch[1]) : weight};src:url(data:font/woff2;base64,${base64}) format('woff2');}`
    );
  }
  return parts.join('');
}

/**
 * Loads and embeds the two Google Fonts used by a pairing as data-URI WOFF2
 * faces. SVG images are sandboxed by browsers and cannot read page fonts, so
 * embedding is what keeps PNG/PDF/SVG exports faithful to the live preview.
 */
export async function getBadgeEmbeddedFontCss(fontId?: string): Promise<string> {
  const pairing = getBadgeFontPairing(fontId);
  let pending = embeddedPairingCssCache.get(pairing.id);
  if (!pending) {
    const requests: BadgeFontRequest[] = [
      { family: familyToken(pairing.display), weight: pairing.display.weight },
      { family: familyToken(pairing.support), weight: pairing.support.weight },
    ];
    pending = (async () => {
      const parts = await Promise.all(
        requests.map((req) => {
          const key = `${req.family}|${req.weight}`;
          let face = embeddedFontCssCache.get(key);
          if (!face) {
            face = fetchEmbeddedFontFaceCss(req.family, req.weight).catch(() => '');
            embeddedFontCssCache.set(key, face);
          }
          return face;
        })
      );
      return parts.filter(Boolean).join('');
    })();
    embeddedPairingCssCache.set(pairing.id, pending);
  }
  return pending;
}

/** Same badge artwork with its fonts embedded — use for exports/preloading. */
export async function buildBadgeSvgStringWithEmbeddedFonts(
  input: BadgeRenderInput
): Promise<string> {
  const svg = buildBadgeSvgString(input);
  if (typeof window === 'undefined') return svg;
  try {
    const fontId = input.fontId || getBadgeStyle(input.styleId).defaultFontId;
    const css = await getBadgeEmbeddedFontCss(fontId);
    if (!css) return svg;
    return svg.replace(/^<svg([^>]*)>/, `<svg$1><style>${css}</style>`);
  } catch {
    return svg;
  }
}
