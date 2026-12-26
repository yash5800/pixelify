import type { MockupDeviceKind, MockupSpec } from '../components/bgremove/elementSpecs';

const xmlEsc = (v: string): string =>
  v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export interface MockupScreenRect {
  x: number;
  y: number;
  w: number;
  h: number;
  rx: number;
}

export interface MockupLayout {
  boxW: number;
  boxH: number;
  screen: MockupScreenRect;
}

export const MOCKUP_DEVICE_CATALOG: {
  device: MockupDeviceKind;
  label: string;
  group: 'Devices' | 'Digital' | 'Print & Product';
}[] = [
  { device: 'phone', label: 'iPhone', group: 'Devices' },
  { device: 'android', label: 'Android', group: 'Devices' },
  { device: 'tablet', label: 'Tablet / iPad', group: 'Devices' },
  { device: 'laptop', label: 'Laptop', group: 'Devices' },
  { device: 'desktop', label: 'Desktop Monitor', group: 'Devices' },
  { device: 'watch', label: 'Smartwatch', group: 'Devices' },
  { device: 'browser', label: 'Browser Window', group: 'Digital' },
  { device: 'social-post', label: 'Social Post', group: 'Digital' },
  { device: 'dashboard', label: 'Dashboard Frame', group: 'Digital' },
  { device: 'slide', label: 'Presentation Slide', group: 'Digital' },
  { device: 'poster', label: 'Framed Poster', group: 'Print & Product' },
  { device: 'card', label: 'Business Card', group: 'Print & Product' },
  { device: 'magazine', label: 'Magazine Cover', group: 'Print & Product' },
  { device: 'book', label: 'Hardcover Book', group: 'Print & Product' },
  { device: 'packaging', label: 'Product Box', group: 'Print & Product' },
  { device: 'tshirt', label: 'T-Shirt Print', group: 'Print & Product' },
  { device: 'label', label: 'Product Label', group: 'Print & Product' },
];

export function getMockupLayout(device: MockupDeviceKind): MockupLayout {
  switch (device) {
    case 'phone':
    case 'android':
      return {
        boxW: 160,
        boxH: 320,
        screen: { x: 10, y: 12, w: 140, h: 296, rx: 18 },
      };
    case 'tablet':
      return {
        boxW: 240,
        boxH: 320,
        screen: { x: 14, y: 14, w: 212, h: 292, rx: 12 },
      };
    case 'watch':
      return {
        boxW: 180,
        boxH: 260,
        screen: { x: 32, y: 56, w: 116, h: 148, rx: 24 },
      };
    case 'laptop':
      return {
        boxW: 360,
        boxH: 230,
        screen: { x: 46, y: 14, w: 268, h: 168, rx: 6 },
      };
    case 'desktop':
      return {
        boxW: 360,
        boxH: 260,
        screen: { x: 18, y: 14, w: 324, h: 182, rx: 6 },
      };
    case 'browser':
      return {
        boxW: 360,
        boxH: 240,
        screen: { x: 6, y: 34, w: 348, h: 200, rx: 4 },
      };
    case 'social-post':
      return {
        boxW: 280,
        boxH: 330,
        screen: { x: 10, y: 50, w: 260, h: 230, rx: 6 },
      };
    case 'dashboard':
    case 'slide':
      return {
        boxW: 360,
        boxH: 220,
        screen: { x: 10, y: 10, w: 340, h: 200, rx: 8 },
      };
    case 'poster':
    case 'magazine':
    case 'book':
      return {
        boxW: 240,
        boxH: 320,
        screen: { x: 20, y: 20, w: 200, h: 280, rx: 4 },
      };
    case 'packaging':
      return {
        boxW: 260,
        boxH: 300,
        screen: { x: 44, y: 54, w: 172, h: 216, rx: 6 },
      };
    case 'tshirt':
      return {
        boxW: 280,
        boxH: 320,
        screen: { x: 96, y: 118, w: 88, h: 112, rx: 4 },
      };
    case 'label':
      return {
        boxW: 300,
        boxH: 180,
        screen: { x: 18, y: 18, w: 264, h: 144, rx: 14 },
      };
    default: // card
      return {
        boxW: 320,
        boxH: 196,
        screen: { x: 10, y: 10, w: 300, h: 176, rx: 8 },
      };
  }
}

function toneColors(spec: MockupSpec) {
  if (spec.tone === 'custom' && spec.frameColor) {
    return { body: spec.frameColor, edge: '#475569', screen: spec.screenBackground || '#0b0c10', ink: '#ffffff' };
  }
  if (spec.tone === 'light') {
    return { body: '#f3f4f6', edge: '#cbd5e1', screen: spec.screenBackground || '#e2e8f0', ink: '#0f172a' };
  }
  if (spec.tone === 'silver') {
    return { body: '#d4d4d8', edge: '#71717a', screen: spec.screenBackground || '#18181b', ink: '#09090b' };
  }
  if (spec.tone === 'gold') {
    return { body: '#e5c17d', edge: '#a16207', screen: spec.screenBackground || '#1c1917', ink: '#1c1917' };
  }
  return { body: '#14151a', edge: '#2d313d', screen: spec.screenBackground || '#090a0f', ink: '#f8fafc' };
}

export function renderMockupToSvg(
  spec: MockupSpec,
  options?: { idSuffix?: string; resolvedScreenDataUri?: string }
): { width: number; height: number; svg: string } {
  const layout = getMockupLayout(spec.device);
  const { boxW: w, boxH: h, screen } = layout;
  const { body, edge, screen: screenBg, ink } = toneColors(spec);
  const uid = xmlEsc(options?.idSuffix || 'm');
  const clipId = `mockup-clip-${uid}`;
  const shadowId = `mockup-shadow-${uid}`;
  const reflId = `mockup-refl-${uid}`;

  const defs: string[] = [
    `<clipPath id="${clipId}"><rect x="${screen.x}" y="${screen.y}" width="${screen.w}" height="${screen.h}" rx="${screen.rx}"/></clipPath>`,
    `<linearGradient id="${reflId}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.22"/><stop offset="48%" stop-color="#ffffff" stop-opacity="0.04"/><stop offset="50%" stop-color="#ffffff" stop-opacity="0"/></linearGradient>`,
  ];
  if (spec.dropShadow !== false) {
    defs.push(
      `<filter id="${shadowId}" x="-15%" y="-15%" width="130%" height="135%"><feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#000000" flood-opacity="0.45"/></filter>`
    );
  }

  const backdropNode = spec.backdrop
    ? `<rect x="0" y="0" width="${w}" height="${h}" rx="16" fill="${xmlEsc(spec.backdrop)}"/>`
    : '';

  const frameNodes: string[] = [];
  const overlayNodes: string[] = [];

  switch (spec.device) {
    case 'phone':
      frameNodes.push(
        `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="24" fill="${body}" stroke="${edge}" stroke-width="2.5"/>`,
        `<rect x="${screen.x}" y="${screen.y}" width="${screen.w}" height="${screen.h}" rx="${screen.rx}" fill="${screenBg}"/>`
      );
      overlayNodes.push(
        `<rect x="${w / 2 - 22}" y="18" width="44" height="10" rx="5" fill="#09090b"/>`,
        `<rect x="${w / 2 - 24}" y="${h - 18}" width="48" height="3" rx="1.5" fill="${edge}"/>`
      );
      break;
    case 'android':
      frameNodes.push(
        `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="18" fill="${body}" stroke="${edge}" stroke-width="2.5"/>`,
        `<rect x="${screen.x}" y="${screen.y}" width="${screen.w}" height="${screen.h}" rx="${screen.rx}" fill="${screenBg}"/>`
      );
      overlayNodes.push(`<circle cx="${w / 2}" cy="20" r="4" fill="#09090b"/>`);
      break;
    case 'tablet':
      frameNodes.push(
        `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="18" fill="${body}" stroke="${edge}" stroke-width="2.5"/>`,
        `<rect x="${screen.x}" y="${screen.y}" width="${screen.w}" height="${screen.h}" rx="${screen.rx}" fill="${screenBg}"/>`
      );
      overlayNodes.push(`<circle cx="${w / 2}" cy="8" r="2.2" fill="${edge}"/>`);
      break;
    case 'watch':
      frameNodes.push(
        `<rect x="46" y="4" width="88" height="52" rx="10" fill="${edge}"/>`,
        `<rect x="46" y="${h - 56}" width="88" height="52" rx="10" fill="${edge}"/>`,
        `<rect x="22" y="44" width="${w - 44}" height="${h - 88}" rx="32" fill="${body}" stroke="${edge}" stroke-width="2.5"/>`,
        `<rect x="${w - 22}" y="96" width="7" height="26" rx="3" fill="${edge}"/>`,
        `<rect x="${screen.x}" y="${screen.y}" width="${screen.w}" height="${screen.h}" rx="${screen.rx}" fill="${screenBg}"/>`
      );
      break;
    case 'laptop':
      frameNodes.push(
        `<rect x="38" y="6" width="${w - 76}" height="${h - 48}" rx="10" fill="${body}" stroke="${edge}" stroke-width="2"/>`,
        `<rect x="${screen.x}" y="${screen.y}" width="${screen.w}" height="${screen.h}" rx="${screen.rx}" fill="${screenBg}"/>`,
        `<path d="M 10 ${h - 38} H ${w - 10} L ${w - 28} ${h - 10} H 28 Z" fill="${body}" stroke="${edge}" stroke-width="2"/>`,
        `<rect x="${w / 2 - 26}" y="${h - 31}" width="52" height="5" rx="2.5" fill="${edge}"/>`
      );
      break;
    case 'desktop':
      frameNodes.push(
        `<rect x="8" y="6" width="${w - 16}" height="${h - 52}" rx="10" fill="${body}" stroke="${edge}" stroke-width="2.5"/>`,
        `<rect x="${screen.x}" y="${screen.y}" width="${screen.w}" height="${screen.h}" rx="${screen.rx}" fill="${screenBg}"/>`,
        `<rect x="${w / 2 - 22}" y="${h - 46}" width="44" height="30" fill="${edge}"/>`,
        `<rect x="${w / 2 - 58}" y="${h - 18}" width="116" height="8" rx="4" fill="${body}" stroke="${edge}" stroke-width="1.5"/>`
      );
      break;
    case 'browser':
      frameNodes.push(
        `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="10" fill="${body}" stroke="${edge}" stroke-width="2"/>`,
        `<line x1="2" y1="28" x2="${w - 2}" y2="28" stroke="${edge}" stroke-width="1.5"/>`,
        `<circle cx="16" cy="15" r="4" fill="#ff5577"/><circle cx="30" cy="15" r="4" fill="#fbbf24"/><circle cx="44" cy="15" r="4" fill="#22c55e"/>`,
        `<rect x="60" y="9" width="${w - 76}" height="12" rx="6" fill="rgba(255,255,255,0.08)"/>`,
        `<rect x="${screen.x}" y="${screen.y}" width="${screen.w}" height="${screen.h}" rx="${screen.rx}" fill="${screenBg}"/>`
      );
      break;
    case 'social-post':
      frameNodes.push(
        `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="14" fill="${body}" stroke="${edge}" stroke-width="2"/>`,
        `<circle cx="24" cy="26" r="11" fill="${edge}"/>`,
        `<rect x="42" y="18" width="82" height="7" rx="3.5" fill="${edge}"/>`,
        `<rect x="42" y="29" width="52" height="5" rx="2.5" fill="${edge}" opacity="0.6"/>`,
        `<rect x="${screen.x}" y="${screen.y}" width="${screen.w}" height="${screen.h}" rx="${screen.rx}" fill="${screenBg}"/>`,
        `<circle cx="22" cy="${h - 24}" r="7" fill="none" stroke="${edge}" stroke-width="2"/>`,
        `<circle cx="44" cy="${h - 24}" r="7" fill="none" stroke="${edge}" stroke-width="2"/>`,
        `<rect x="66" y="${h - 27}" width="70" height="6" rx="3" fill="${edge}" opacity="0.5"/>`
      );
      break;
    case 'tshirt':
      frameNodes.push(
        `<path d="M 70 18 L 210 18 L 244 58 L 204 86 L 204 302 H 76 V 86 L 36 58 Z" fill="${body}" stroke="${edge}" stroke-width="2.5" stroke-linejoin="round"/>`,
        `<path d="M 118 18 Q 140 44 162 18" fill="${screenBg}" stroke="${edge}" stroke-width="2"/>`,
        `<rect x="${screen.x}" y="${screen.y}" width="${screen.w}" height="${screen.h}" rx="${screen.rx}" fill="${screenBg}"/>`
      );
      break;
    case 'book':
      frameNodes.push(
        `<rect x="14" y="10" width="${w - 24}" height="${h - 20}" rx="8" fill="${body}" stroke="${edge}" stroke-width="2.5"/>`,
        `<rect x="14" y="10" width="16" height="${h - 20}" rx="4" fill="${edge}"/>`,
        `<rect x="${screen.x}" y="${screen.y}" width="${screen.w}" height="${screen.h}" rx="${screen.rx}" fill="${screenBg}"/>`
      );
      break;
    case 'packaging':
      frameNodes.push(
        `<polygon points="28,36 232,36 248,54 248,284 28,284" fill="${body}" stroke="${edge}" stroke-width="2"/>`,
        `<polygon points="28,36 44,18 248,18 232,36" fill="${edge}" opacity="0.7"/>`,
        `<rect x="${screen.x}" y="${screen.y}" width="${screen.w}" height="${screen.h}" rx="${screen.rx}" fill="${screenBg}"/>`
      );
      break;
    default:
      frameNodes.push(
        `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="12" fill="${body}" stroke="${edge}" stroke-width="2"/>`,
        `<rect x="${screen.x}" y="${screen.y}" width="${screen.w}" height="${screen.h}" rx="${screen.rx}" fill="${screenBg}"/>`
      );
  }

  const screenSrc = options?.resolvedScreenDataUri || spec.screenSrc;
  let screenContent = '';
  if (screenSrc) {
    const zoom = Math.max(0.5, Math.min(3, spec.screenZoom ?? 1));
    const iw = screen.w * zoom;
    const ih = screen.h * zoom;
    const ix = screen.x + (screen.w - iw) / 2 + (spec.screenOffsetX ?? 0) * screen.w;
    const iy = screen.y + (screen.h - ih) / 2 + (spec.screenOffsetY ?? 0) * screen.h;
    const par = spec.screenFit === 'contain' ? 'xMidYMid meet' : 'xMidYMid slice';
    screenContent = `<g clip-path="url(#${clipId})"><image x="${ix}" y="${iy}" width="${iw}" height="${ih}" preserveAspectRatio="${par}" href="${xmlEsc(screenSrc)}"/></g>`;
  } else {
    screenContent = `<g clip-path="url(#${clipId})">
      <rect x="${screen.x}" y="${screen.y}" width="${screen.w}" height="${screen.h}" fill="none" stroke="${edge}" stroke-dasharray="6 4" stroke-width="1.2" opacity="0.6"/>
      <text x="${screen.x + screen.w / 2}" y="${screen.y + screen.h / 2}" text-anchor="middle" dominant-baseline="middle" font-family="Inter, sans-serif" font-size="11.5" font-weight="600" fill="${ink}" opacity="0.45">${xmlEsc(spec.label || 'Drop screenshot or artwork')}</text>
    </g>`;
  }

  const reflectionNode =
    spec.reflection !== false
      ? `<rect x="${screen.x}" y="${screen.y}" width="${screen.w}" height="${screen.h}" rx="${screen.rx}" fill="url(#${reflId})" pointer-events="none"/>`
      : '';

  const bodyFilter = spec.dropShadow !== false ? ` filter="url(#${shadowId})"` : '';

  return {
    width: w,
    height: h,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <defs>${defs.join('')}</defs>
      ${backdropNode}
      <g${bodyFilter}>
        ${frameNodes.join('')}
        ${screenContent}
        ${reflectionNode}
        ${overlayNodes.join('')}
      </g>
    </svg>`,
  };
}
