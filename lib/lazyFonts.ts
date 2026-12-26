/**
 * Lazy loader for extra SIL Open Font License Google Fonts used by
 * SignaturePad cursive styles and the expanded Font Combinations catalog.
 * Fonts are injected via a <link> tag only when actually needed.
 */

const EXTRA_GOOGLE_FONTS: Record<string, string> = {
  'Instrument Serif': 'Instrument+Serif:ital@0;1',
  Oswald: 'Oswald:wght@400;600;700',
  Epilogue: 'Epilogue:ital,wght@0,400;0,600;0,800;1,500',
  Allura: 'Allura',
  'Alex Brush': 'Alex+Brush',
  'Press Start 2P': 'Press+Start+2P',
  Lobster: 'Lobster',
  Rubik: 'Rubik:ital,wght@0,400;0,600;0,800;1,600',
  'Bricolage Grotesque': 'Bricolage+Grotesque:wght@500;700;800',
  Fredoka: 'Fredoka:wght@500;600;700',
  'Permanent Marker': 'Permanent+Marker',
  'Cinzel Decorative': 'Cinzel+Decorative:wght@700;900',
  Unbounded: 'Unbounded:wght@600;800;900',
  'Mr Dafoe': 'Mr+Dafoe',
  Gloock: 'Gloock',
  Shrikhand: 'Shrikhand',
  'Chakra Petch': 'Chakra+Petch:ital,wght@0,500;0,700;1,700',
  Silkscreen: 'Silkscreen:wght@400;700',
  'Pinyon Script': 'Pinyon+Script',
  'Archivo Narrow': 'Archivo+Narrow:ital,wght@0,500;0,700;1,700',
  'IBM Plex Mono': 'IBM+Plex+Mono:wght@400;600;700',
  Yellowtail: 'Yellowtail',
  Ultra: 'Ultra',
  Baskervville: 'Baskervville:ital@0;1',
  'Barlow Condensed': 'Barlow+Condensed:ital,wght@0,600;0,800;1,700',
  'Rampart One': 'Rampart+One',
};

const requestedFamilies = new Set<string>();

export const EXTRA_FONT_PRESETS = [
  { id: 'Instrument Serif', label: 'Instrument Serif', category: 'serif' as const, css: "'Instrument Serif', serif", license: 'SIL OFL 1.1' },
  { id: 'Oswald', label: 'Oswald', category: 'display' as const, css: "'Oswald', sans-serif", license: 'SIL OFL 1.1' },
  { id: 'Epilogue', label: 'Epilogue', category: 'sans' as const, css: "'Epilogue', sans-serif", license: 'SIL OFL 1.1' },
  { id: 'Allura', label: 'Allura', category: 'script' as const, css: "'Allura', cursive", license: 'SIL OFL 1.1' },
  { id: 'Alex Brush', label: 'Alex Brush', category: 'script' as const, css: "'Alex Brush', cursive", license: 'SIL OFL 1.1' },
  { id: 'Press Start 2P', label: 'Press Start 2P', category: 'display' as const, css: "'Press Start 2P', monospace", license: 'SIL OFL 1.1' },
  { id: 'Lobster', label: 'Lobster', category: 'script' as const, css: "'Lobster', cursive", license: 'SIL OFL 1.1' },
  { id: 'Rubik', label: 'Rubik', category: 'sans' as const, css: "'Rubik', sans-serif", license: 'SIL OFL 1.1' },
  { id: 'Bricolage Grotesque', label: 'Bricolage Grotesque', category: 'sans' as const, css: "'Bricolage Grotesque', sans-serif", license: 'SIL OFL 1.1' },
  { id: 'Fredoka', label: 'Fredoka', category: 'display' as const, css: "'Fredoka', sans-serif", license: 'SIL OFL 1.1' },
  { id: 'Permanent Marker', label: 'Permanent Marker', category: 'script' as const, css: "'Permanent Marker', cursive", license: 'Apache 2.0' },
  { id: 'Cinzel Decorative', label: 'Cinzel Decorative', category: 'serif' as const, css: "'Cinzel Decorative', serif", license: 'SIL OFL 1.1' },
  { id: 'Unbounded', label: 'Unbounded', category: 'display' as const, css: "'Unbounded', sans-serif", license: 'SIL OFL 1.1' },
  { id: 'Mr Dafoe', label: 'Mr Dafoe', category: 'script' as const, css: "'Mr Dafoe', cursive", license: 'SIL OFL 1.1' },
  { id: 'Gloock', label: 'Gloock', category: 'serif' as const, css: "'Gloock', serif", license: 'SIL OFL 1.1' },
  { id: 'Shrikhand', label: 'Shrikhand', category: 'display' as const, css: "'Shrikhand', cursive", license: 'SIL OFL 1.1' },
  { id: 'Chakra Petch', label: 'Chakra Petch', category: 'sans' as const, css: "'Chakra Petch', sans-serif", license: 'SIL OFL 1.1' },
  { id: 'Silkscreen', label: 'Silkscreen', category: 'mono' as const, css: "'Silkscreen', monospace", license: 'SIL OFL 1.1' },
  { id: 'Pinyon Script', label: 'Pinyon Script', category: 'script' as const, css: "'Pinyon Script', cursive", license: 'SIL OFL 1.1' },
  { id: 'Archivo Narrow', label: 'Archivo Narrow', category: 'sans' as const, css: "'Archivo Narrow', sans-serif", license: 'SIL OFL 1.1' },
  { id: 'IBM Plex Mono', label: 'IBM Plex Mono', category: 'mono' as const, css: "'IBM Plex Mono', monospace", license: 'SIL OFL 1.1' },
  { id: 'Yellowtail', label: 'Yellowtail', category: 'script' as const, css: "'Yellowtail', cursive", license: 'SIL OFL 1.1' },
  { id: 'Ultra', label: 'Ultra', category: 'serif' as const, css: "'Ultra', serif", license: 'SIL OFL 1.1' },
  { id: 'Baskervville', label: 'Baskervville', category: 'serif' as const, css: "'Baskervville', serif", license: 'SIL OFL 1.1' },
  { id: 'Barlow Condensed', label: 'Barlow Condensed', category: 'sans' as const, css: "'Barlow Condensed', sans-serif", license: 'SIL OFL 1.1' },
  { id: 'Rampart One', label: 'Rampart One', category: 'display' as const, css: "'Rampart One', cursive", license: 'SIL OFL 1.1' },
];

export function ensureFontsLoaded(families: readonly string[]): void {
  if (typeof document === 'undefined') return;
  const toLoad: string[] = [];
  for (const raw of families) {
    const family = raw.trim();
    if (!family || requestedFamilies.has(family)) continue;
    const spec = EXTRA_GOOGLE_FONTS[family];
    if (!spec) continue;
    requestedFamilies.add(family);
    toLoad.push(spec);
  }
  if (toLoad.length === 0) return;

  const query = toLoad.map((s) => `family=${s}`).join('&');
  const href = `https://fonts.googleapis.com/css2?${query}&display=swap`;
  const existing = document.querySelector(`link[href="${href}"]`);
  if (existing) return;

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  link.setAttribute('data-pixelify-lazy-font', 'true');
  document.head.appendChild(link);
}

export function ensureAllExtraFontsLoaded(): void {
  ensureFontsLoaded(Object.keys(EXTRA_GOOGLE_FONTS));
}
