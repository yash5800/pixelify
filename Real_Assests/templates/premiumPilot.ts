import type { StudioLayer } from '@/lib/studioTypes';
import type { StudioTemplateDefinition, StudioTemplateRatio } from './studioTemplates';

type LayerDraft = Omit<StudioLayer, 'id'> & { fontSizeScale?: number };

const ratioOrder: StudioTemplateRatio[] = ['1:1', '4:5', '9:16', '16:9', 'A4'];
const addText = (
  name: string,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  fontFamily: string,
  fontSizeScale: number,
  color: string,
  extra: Partial<LayerDraft> = {}
): LayerDraft => ({
  kind: 'text', name, text, x, y, w, h, fontFamily, fontSizeScale,
  fontSize: 24, color, fontWeight: '700', align: 'left', lineHeight: 0.98, ...extra,
});

const rect = (name: string, x: number, y: number, w: number, h: number, color: string, extra: Partial<LayerDraft> = {}): LayerDraft => ({ kind: 'rect', name, x, y, w, h, color, ...extra });
const circle = (name: string, x: number, y: number, w: number, h: number, color: string, extra: Partial<LayerDraft> = {}): LayerDraft => ({ kind: 'circle', name, x, y, w, h, color, ...extra });
const line = (name: string, x: number, y: number, w: number, h: number, color: string, extra: Partial<LayerDraft> = {}): LayerDraft => ({ kind: 'line', name, x, y, w, h, color, strokeWidth: 2, ...extra });

interface Brief {
  id: string;
  title: string;
  category: string;
  tags: string[];
  ratio: StudioTemplateRatio;
  bg: string;
  ink: string;
  accent: string;
  secondary: string;
  headline: string;
  eyebrow: string;
  detail: string;
  footer: string;
  display: string;
  body: string;
  direction: 'swiss' | 'brutalist' | 'luxury' | 'y2k' | 'geo';
  image?: { path: string; creator: string; source: string };
}

const briefs: Brief[] = [
  { id: 'grid-noise', title: 'Grid Noise', category: 'Typography poster', tags: ['swiss', 'typography', 'poster'], ratio: '4:5', bg: '#F4F3EF', ink: '#171717', accent: '#E51B2B', secondary: '#D8D7D2', headline: 'MAKE\nIT MATTER', eyebrow: 'INDEPENDENT IDEAS / NO. 01', detail: 'A clear signal in a crowded world.', footer: 'FORM FOLLOWS FEELING  /  2026', display: 'Anton', body: 'Space Mono', direction: 'swiss' },
  { id: 'type-system', title: 'Type System', category: 'Presentation cover', tags: ['swiss', 'grid', 'presentation'], ratio: '16:9', bg: '#E8F0F2', ink: '#102A43', accent: '#086B83', secondary: '#A9C8CF', headline: 'DESIGN\nIS A VERB', eyebrow: 'FIELD GUIDE  /  CREATIVE PRACTICE', detail: 'Make the system visible.', footer: 'STUDIO EDITION     01 / 04', display: 'Space Grotesk', body: 'JetBrains Mono', direction: 'swiss' },
  { id: 'red-index', title: 'Red Index', category: 'Event poster', tags: ['swiss', 'editorial', 'event'], ratio: 'A4', bg: '#FCFBF7', ink: '#191919', accent: '#D71920', secondary: '#D6D2CA', headline: 'OPEN\nSTUDIOS', eyebrow: 'CITY ART WEEK  /  18—21 JUNE', detail: 'Four days of work in progress.', footer: 'RIVER DISTRICT  ·  FREE ENTRY', display: 'Bebas Neue', body: 'Inter', direction: 'swiss' },
  { id: 'quiet-grid', title: 'Quiet Grid', category: 'Quote graphic', tags: ['swiss', 'minimal', 'quote'], ratio: '1:1', bg: '#FFFDF8', ink: '#22231F', accent: '#4C735A', secondary: '#D9E0D5', headline: 'LESS,\nBETTER.', eyebrow: 'A NOTE ON MAKING', detail: 'Leave room for the idea to breathe.', footer: 'FIELD NOTES  /  04', display: 'DM Serif Display', body: 'Space Mono', direction: 'swiss' },
  { id: 'ctrl-alt', title: 'CTRL / ALT', category: 'Music poster', tags: ['brutalist', 'collage', 'music'], ratio: '4:5', bg: '#171124', ink: '#F2E8FF', accent: '#F000B8', secondary: '#12D5D1', headline: 'CTRL +\nCREATE', eyebrow: 'NOISE AS A TOOL  /  LIVE 09.12', detail: 'A night for unfinished ideas.', footer: 'WAREHOUSE 08    DOORS 9PM', display: 'Anton', body: 'Space Mono', direction: 'brutalist' },
  { id: 'cut-and-paste', title: 'Cut / Paste', category: 'Creative announcement', tags: ['brutalist', 'experimental', 'launch'], ratio: '1:1', bg: '#F1E83D', ink: '#151515', accent: '#E72E24', secondary: '#2355E8', headline: 'NEW\nENERGY', eyebrow: 'THINGS ARE MOVING', detail: 'A different kind of studio is here.', footer: 'NORTH / SOUTH / EVERYWHERE', display: 'Bungee', body: 'Space Mono', direction: 'brutalist' },
  { id: 'loud-type', title: 'Loud Type', category: 'Product launch', tags: ['brutalist', 'product', 'experimental'], ratio: '9:16', bg: '#171717', ink: '#F7F4EB', accent: '#E9FF00', secondary: '#F13CCB', headline: 'BREAK\nTHE\nPATTERN', eyebrow: 'VOLUME 02  /  LIMITED RUN', detail: 'Designed to be noticed.', footer: 'AVAILABLE NOW  →', display: 'Russo One', body: 'JetBrains Mono', direction: 'brutalist' },
  { id: 'anti-ad', title: 'Anti Ad', category: 'Social campaign', tags: ['brutalist', 'social', 'collage'], ratio: '16:9', bg: '#092D37', ink: '#F8EED9', accent: '#FF4D2D', secondary: '#F6CE28', headline: 'LOOK\nAGAIN.', eyebrow: 'A SMALL INTERRUPTION', detail: 'Some things refuse to scroll by.', footer: 'OBJECTS WITH A POINT OF VIEW', display: 'Syne', body: 'Space Mono', direction: 'brutalist', image: { path: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/architecture-monochrome.jpg', creator: 'Sarah Rucker', source: 'https://www.pexels.com/photo/modern-architectural-facade-in-black-and-white-31024672/' } },
  { id: 'atelier', title: 'Atelier No. 8', category: 'Luxury editorial', tags: ['luxury', 'fashion', 'editorial'], ratio: '4:5', bg: '#F4EFE7', ink: '#211F1B', accent: '#92744D', secondary: '#D8CCB9', headline: 'The art\nof staying.', eyebrow: 'ATELIER  /  AUTUMN COLLECTION', detail: 'Quiet pieces, made to remain.', footer: 'CRAFTED SLOWLY  ·  EST. 1998', display: 'Cormorant Garamond', body: 'Montserrat', direction: 'luxury' },
  { id: 'scent-study', title: 'Scent Study', category: 'Product advertisement', tags: ['luxury', 'product', 'beauty'], ratio: '1:1', bg: '#E8DED2', ink: '#322923', accent: '#9B5D4B', secondary: '#C7A996', headline: 'A softer\nkind of bold.', eyebrow: 'EAU DE PARFUM  /  NO. 04', detail: 'Cedar · iris · warm skin', footer: 'FORMULATED IN SMALL BATCHES', display: 'Playfair Display', body: 'Inter', direction: 'luxury', image: { path: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/cosmetic-tubes.jpg', creator: 'Free Stock Pro', source: 'https://www.pexels.com/photo/tubes-of-cosmetics-to-makeup-and-a-makeup-brush-12969358/' } },
  { id: 'gallery-note', title: 'Gallery Note', category: 'Exhibition invitation', tags: ['luxury', 'gallery', 'invitation'], ratio: 'A4', bg: '#FAF8F3', ink: '#25231F', accent: '#8B332C', secondary: '#DBD5CA', headline: 'Forms of\nattention', eyebrow: 'AN EXHIBITION BY ELIAS ROWE', detail: 'Opening reception · Friday, 7 pm', footer: 'MUSEUM HOUSE  /  14 CEDAR LANE', display: 'DM Serif Display', body: 'Space Grotesk', direction: 'luxury', image: { path: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/architecture-white.jpg', creator: 'Masood Aslami', source: 'https://www.pexels.com/photo/modern-architecture-with-white-geometric-facade-29585706/' } },
  { id: 'slow-living', title: 'Slow Living', category: 'Editorial quote', tags: ['luxury', 'editorial', 'quote'], ratio: '9:16', bg: '#E7E4DA', ink: '#31382D', accent: '#65775C', secondary: '#C9C8B9', headline: 'Make time\nfor the\nordinary.', eyebrow: 'SUNDAY JOURNAL  /  ISSUE 12', detail: 'A life is made of small moments.', footer: 'READ THE NEW EDITION', display: 'Cormorant Garamond', body: 'Montserrat', direction: 'luxury' },
  { id: 'future-form', title: 'Future Form', category: 'Technology launch', tags: ['y2k', 'technology', 'launch'], ratio: '16:9', bg: '#151334', ink: '#F8F8FF', accent: '#FF38BD', secondary: '#38E3F2', headline: 'FUTURE\nIN MOTION', eyebrow: 'SYNTH LAB  /  SYSTEM 01', detail: 'A new interface for new ideas.', footer: 'AVAILABLE 2026  ·  SYNTHLAB.IO', display: 'Orbitron', body: 'Space Mono', direction: 'y2k' },
  { id: 'dream-sequence', title: 'Dream Sequence', category: 'Music cover', tags: ['y2k', 'music', 'experimental'], ratio: '1:1', bg: '#31105D', ink: '#FFF7FF', accent: '#F436C6', secondary: '#33DDF5', headline: 'DREAM\nSEQUENCE', eyebrow: 'LILY ANNE  /  NEW SINGLE', detail: 'An afterimage you can dance to.', footer: 'LISTEN EVERYWHERE  ✳  02:48', display: 'Righteous', body: 'Space Mono', direction: 'y2k', image: { path: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/flower-daisies-pink.jpg', creator: 'Ema Trinh', source: 'https://www.pexels.com/photo/close-up-of-vibrant-african-daisies-in-bloom-40234150/' } },
  { id: 'chrome-club', title: 'Chrome Club', category: 'Event announcement', tags: ['y2k', 'event', 'nightlife'], ratio: '9:16', bg: '#101224', ink: '#FCF8FF', accent: '#B5A8FF', secondary: '#FF4CBC', headline: 'NIGHT\nSHIFT', eyebrow: 'CHROME CLUB  /  EVERY FRIDAY', detail: 'Visuals by Soft Signal.', footer: 'MIDNIGHT → LATE  /  21+', display: 'Bebas Neue', body: 'JetBrains Mono', direction: 'y2k' },
  { id: 'pixel-radio', title: 'Pixel Radio', category: 'Channel cover', tags: ['y2k', 'creator', 'technology'], ratio: '4:5', bg: '#F5E9FF', ink: '#29104C', accent: '#7B3FF2', secondary: '#EC38B7', headline: 'TUNE\nINTO\nTOMORROW', eyebrow: 'PIXEL RADIO  /  BROADCAST 004', detail: 'Signals from the next wave.', footer: 'ON AIR  ·  WEEKLY', display: 'Russo One', body: 'Space Mono', direction: 'y2k' },
  { id: 'shape-language', title: 'Shape Language', category: 'Geometric poster', tags: ['geometric', 'vector', 'poster'], ratio: '4:5', bg: '#26123B', ink: '#F4EEDC', accent: '#FF5A00', secondary: '#51B5D0', headline: 'FORM\nAND PLAY', eyebrow: 'STUDIES IN SIMPLE SHAPES', detail: 'A visual vocabulary in motion.', footer: 'OBJECT / COLOR / RHYTHM', display: 'Outfit', body: 'Inter', direction: 'geo' },
  { id: 'orbit-study', title: 'Orbit Study', category: 'Science explainer', tags: ['geometric', 'education', 'science'], ratio: '16:9', bg: '#0D2936', ink: '#E8F3EE', accent: '#D7F05B', secondary: '#4DB7A8', headline: 'ONE\nCONNECTED\nWORLD', eyebrow: 'CLIMATE SYSTEMS  /  01', detail: 'Everything moves together.', footer: 'LEARN THE CONNECTIONS', display: 'Space Grotesk', body: 'JetBrains Mono', direction: 'geo' },
  { id: 'color-theory', title: 'Color Theory', category: 'Workshop flyer', tags: ['geometric', 'workshop', 'education'], ratio: 'A4', bg: '#FFF6E7', ink: '#252B43', accent: '#F15A38', secondary: '#2867CE', headline: 'COLOR\nHAS A\nVOICE', eyebrow: 'A HANDS-ON WORKSHOP  /  24 MAY', detail: 'Explore contrast, harmony, and mood.', footer: 'REGISTER AT FORM-AND-FIELD.COM', display: 'Syne', body: 'Space Grotesk', direction: 'geo' },
  { id: 'good-energy', title: 'Good Energy', category: 'Social post', tags: ['geometric', 'social', 'quote'], ratio: '1:1', bg: '#F7CF3B', ink: '#1B2430', accent: '#F0543C', secondary: '#468DC1', headline: 'MAKE\nROOM FOR\nGOOD.', eyebrow: 'A BRIGHTER KIND OF DAILY', detail: 'Start anywhere. Start small.', footer: 'PASS IT ON  ↗', display: 'Bebas Neue', body: 'Inter', direction: 'geo' },
];

function compose(brief: Brief, i: number): LayerDraft[] {
  const { direction: d, bg, ink, accent: a, secondary: s, display, body, headline, eyebrow, detail, footer } = brief;
  const tag = addText('Edition label', eyebrow, 0.08, 0.075, 0.84, 0.045, body, 0.014, a, { fontWeight: '700', letterSpacing: 1.2 });
  const desc = addText('Supporting copy', detail, 0.08, 0.78, 0.72, 0.07, body, 0.019, ink, { fontWeight: '500', lineHeight: 1.22 });
  const foot = addText('Footer', footer, 0.08, 0.91, 0.84, 0.035, body, 0.012, a, { fontWeight: '600', letterSpacing: 0.7 });
  const photo: LayerDraft | null = brief.image ? { kind: 'image', name: 'Licensed editorial photograph', src: brief.image.path, x: 0.58, y: 0.19, w: 0.34, h: 0.54, color: '#ffffff', objectFit: 'cover', imageAspectRatio: 1, imageContributor: brief.image.creator, imageAttributionRequired: false } : null;
  if (d === 'swiss') {
    const grid = Array.from({ length: 4 }, (_, n) => line(`Grid line ${n + 1}`, 0.08 + n * 0.21, 0.15, 0.002, 0.75, s, { opacity: 0.7 }));
    const head = addText('Headline', headline, 0.08, i % 2 ? 0.3 : 0.21, 0.84, 0.43, display, 0.105 - (i % 3) * 0.009, a, { lineHeight: 0.83, fontWeight: '900' });
    const blocks = [rect('Signal block', 0.72, 0.66, 0.2, 0.13, a), rect('Small block', 0.51, 0.66, 0.19, 0.13, ink)];
    if (i % 4 === 1) return [tag, line('Header rule', 0.08, 0.16, 0.84, 0.004, ink), addText('Vertical index', '01', 0.08, 0.24, 0.16, 0.48, body, 0.026, a, { rotation: -90, letterSpacing: 2 }), addText('Headline', headline, 0.29, 0.25, 0.62, 0.37, display, 0.08, ink, { lineHeight: 0.86 }), rect('Lower color field', 0.29, 0.67, 0.62, 0.1, a), desc, foot];
    if (i % 4 === 2) return [tag, addText('Oversized numeral', '08', 0.08, 0.22, 0.82, 0.48, 'Anton', 0.23, s, { fontWeight: '900' }), addText('Headline', headline, 0.1, 0.49, 0.78, 0.2, display, 0.055, ink, { fontWeight: '900' }), line('Baseline', 0.08, 0.73, 0.84, 0.003, a), desc, foot];
    if (i % 4 === 3) return [tag, ...grid.slice(0, 2), addText('Headline', headline, 0.1, 0.31, 0.73, 0.31, display, 0.08, ink, { fontWeight: 'normal', italic: true }), rect('Index block', 0.74, 0.29, 0.18, 0.18, a), addText('Side note', 'A / 04', 0.76, 0.33, 0.14, 0.1, body, 0.013, '#ffffff', { align: 'center' }), line('Footer rule', 0.08, 0.72, 0.84, 0.003, s), desc, foot];
    return [tag, ...grid, head, ...blocks, desc, foot];
  }
  if (d === 'brutalist') {
    const words = headline.split('\n');
    const offset = i % 2 ? 0.02 : 0.01;
    const type = words.map((word, n) => addText(`Headline ${n + 1}`, word, 0.02 + (n % 2 ? 0.08 : 0) + offset, 0.17 + n * 0.2, 0.98, 0.23, display, 0.12, n % 2 ? s : a, { fontWeight: '900', lineHeight: 0.8, rotation: n === 1 && i % 2 ? -4 : 0, textShadow: `3px 4px 0 ${ink}` }));
    const stickers = [rect('Red slash', 0.76, 0.11, 0.035, 0.72, a, { rotation: 17 }), circle('Signal dot', 0.78, 0.74, 0.13, 0.13, s), rect('Sticker strip', 0.06, 0.74, 0.3, 0.07, s, { rotation: -4 })];
    if (i % 4 === 1) return [tag, rect('Electric panel', 0, 0.19, 0.7, 0.49, a, { rotation: -3 }), addText('Headline', headline, 0.07, 0.26, 0.82, 0.37, display, 0.09, ink, { rotation: -3, lineHeight: 0.8, textShadow: `4px 4px 0 ${s}` }), rect('Blue tape', 0.64, 0.13, 0.25, 0.06, s, { rotation: 11 }), desc, foot];
    if (i % 4 === 2) return [tag, rect('Split field', 0.53, 0, 0.47, 1, s), addText('Headline', headline, 0.04, 0.28, 0.9, 0.4, display, 0.105, a, { rotation: -7, lineHeight: 0.8, textShadow: `4px 5px 0 ${ink}` }), line('Cross-out', 0.08, 0.54, 0.83, 0.018, ink, { rotation: -5, strokeWidth: 8 }), desc, foot];
    if (i % 4 === 3) return [photo ? { ...photo, x: 0.46, y: 0.14, w: 0.54, h: 0.7, opacity: 0.38 } : rect('Poster slab', 0.46, 0.14, 0.54, 0.7, ink), tag, addText('Repeated signal', 'MAKE / NOISE / MAKE / NOISE', 0.05, 0.21, 0.9, 0.12, body, 0.018, s, { rotation: -5, letterSpacing: 1.2 }), ...type.slice(0, 2), ...stickers, desc, foot];
    return [photo ? { ...photo, x: 0.52, y: 0.1, w: 0.48, h: 0.9, opacity: 0.4 } : rect('Color field', 0, 0.42, 1, 0.22, ink), tag, ...type, ...stickers, desc, foot];
  }
  if (d === 'luxury') {
    const rule = [line('Top hairline', 0.08, 0.15, 0.84, 0.002, a, { strokeWidth: 1 }), line('Bottom hairline', 0.08, 0.73, 0.84, 0.002, a, { strokeWidth: 1 })];
    const title = addText('Headline', headline, i % 2 ? 0.13 : 0.08, 0.27, 0.82, 0.38, display, 0.074, ink, { fontWeight: 'normal', italic: i % 2 === 0, lineHeight: 0.97 });
    const seal = circle('Wax seal', 0.76, 0.76, 0.13, 0.13, 'transparent', { strokeColor: a, strokeWidth: 1.5 });
    if (i % 4 === 1) return [rect('Image field', 0.57, 0.19, 0.35, 0.51, s), ...(photo ? [{ ...photo, x: 0.57, y: 0.19, w: 0.35, h: 0.51 }] : []), tag, line('Fine rule', 0.08, 0.17, 0.4, 0.002, a, { strokeWidth: 1 }), addText('Headline', headline, 0.08, 0.31, 0.48, 0.37, display, 0.068, ink, { fontWeight: 'normal', lineHeight: 0.95 }), desc, foot];
    if (i % 4 === 2) return [tag, photo ? { ...photo, x: 0.69, y: 0.2, w: 0.23, h: 0.52 } : rect('Vertical color panel', 0.69, 0.2, 0.23, 0.52, s), addText('Headline', headline, 0.12, 0.24, 0.75, 0.39, display, 0.067, ink, { italic: true, fontWeight: 'normal', lineHeight: 0.9 }), line('Bottom rule', 0.08, 0.72, 0.84, 0.002, a, { strokeWidth: 1 }), desc, foot];
    if (i % 4 === 3) return [photo ? { ...photo, x: 0.1, y: 0.22, w: 0.4, h: 0.52 } : circle('Soft seal', 0.1, 0.22, 0.4, 0.52, s), tag, addText('Headline', headline, 0.55, 0.29, 0.38, 0.35, display, 0.06, ink, { fontWeight: 'normal', italic: true }), line('Hairline', 0.55, 0.69, 0.38, 0.002, a, { strokeWidth: 1 }), desc, foot];
    return [photo ? { ...photo, x: 0.57, y: 0.21, w: 0.35, h: 0.46 } : rect('Paper tint', 0.57, 0.21, 0.35, 0.46, s), tag, ...rule, title, desc, seal, addText('Seal mark', '✳', 0.785, 0.79, 0.08, 0.07, display, 0.035, a, { align: 'center' }), foot];
  }
  if (d === 'y2k') {
    const halo = [circle('Orbit halo', 0.56, 0.19, 0.37, 0.37, 'transparent', { strokeColor: s, strokeWidth: 3, glow: true }), circle('Orbit core', 0.65, 0.28, 0.19, 0.19, a, { glow: true }), rect('Orbit bar', 0.48, 0.44, 0.5, 0.045, s, { rotation: -21, glow: true })];
    const head = addText('Headline', headline, 0.07, 0.29, 0.78, 0.34, display, 0.075, a, { fontWeight: '900', lineHeight: 0.9, depth: 12, depthColor: s, textShadow: `0px 0px 12px ${a}` });
    const badge = addText('System badge', '✦  SIGNAL / 01', 0.59, 0.65, 0.33, 0.06, body, 0.012, ink, { align: 'center', bgPill: s, letterSpacing: 0.5 });
    if (i % 4 === 1) return [tag, rect('Screen field', 0.08, 0.2, 0.84, 0.49, ink, { borderRadius: 28, strokeColor: s, strokeWidth: 2, glow: true }), addText('Headline', headline, 0.12, 0.27, 0.76, 0.27, display, 0.063, a, { align: 'center', depth: 14, depthColor: s }), line('Scan line', 0.15, 0.61, 0.7, 0.006, s), badge, desc, foot];
    if (i % 4 === 2) return [tag, circle('Planet ring', 0.14, 0.19, 0.68, 0.42, 'transparent', { strokeColor: a, strokeWidth: 6, rotation: -18 }), circle('Planet', 0.58, 0.2, 0.24, 0.24, s, { glow: true }), addText('Headline', headline, 0.08, 0.43, 0.84, 0.25, display, 0.078, ink, { align: 'center', textShadow: `0 0 12px ${a}` }), badge, desc, foot];
    if (i % 4 === 3) return [photo ? { ...photo, x: 0.27, y: 0.2, w: 0.46, h: 0.46, opacity: 0.85, imageMask: 'circle' } : circle('Portal', 0.27, 0.2, 0.46, 0.46, s, { glow: true }), tag, rect('Corner bracket one', 0.1, 0.18, 0.16, 0.018, s), rect('Corner bracket two', 0.1, 0.18, 0.018, 0.14, s), addText('Headline', headline, 0.08, 0.56, 0.84, 0.19, display, 0.048, a, { align: 'center', depth: 9, depthColor: s, lineHeight: 1.16 }), { ...badge, x: 0.68, w: 0.24 }, desc, foot];
    return [photo ? { ...photo, x: 0.18, y: 0.22, w: 0.64, h: 0.52, opacity: 0.55, imageMask: 'circle' } : rect('Glow field', 0.18, 0.22, 0.64, 0.52, ink), tag, ...halo, head, badge, desc, foot];
  }
  const circles = [circle('Primary disc', 0.57, 0.18, 0.31, 0.31, a), circle('Secondary disc', 0.67, 0.29, 0.21, 0.21, s), circle('Small counterform', 0.75, 0.39, 0.08, 0.08, bg)];
  const blocks = [rect('Color field', 0.08, 0.61, 0.34, 0.12, s), rect('Counter block', 0.42, 0.61, 0.34, 0.12, ink), line('Baseline', 0.08, 0.76, 0.84, 0.003, a, { strokeWidth: 2 })];
  const head = addText('Headline', headline, 0.08, 0.3, 0.72, 0.3, display, 0.065, ink, { fontWeight: '800', lineHeight: 0.92 });
  if (i % 4 === 1) return [tag, rect('Upper panel', 0.08, 0.2, 0.84, 0.19, a), circle('Counter disc', 0.62, 0.25, 0.27, 0.27, s), rect('Lower panel', 0.08, 0.48, 0.36, 0.2, ink), addText('Headline', headline, 0.11, 0.46, 0.56, 0.24, display, 0.036, bg, { fontWeight: '800', lineHeight: 0.92 }), line('Divider', 0.08, 0.74, 0.84, 0.003, a), desc, foot];
  if (i % 4 === 2) return [tag, circle('Large disc', 0.08, 0.2, 0.52, 0.52, a), circle('Inner disc', 0.2, 0.32, 0.28, 0.28, bg), rect('Square counterform', 0.59, 0.27, 0.28, 0.28, s, { rotation: 45 }), addText('Headline', headline, 0.14, 0.4, 0.4, 0.18, display, 0.036, ink, { align: 'center' }), desc, foot];
  if (i % 4 === 3) return [tag, rect('Split field', 0.08, 0.2, 0.84, 0.36, s), circle('Accent sun', 0.62, 0.18, 0.3, 0.3, a), addText('Headline', headline, 0.1, 0.57, 0.78, 0.2, display, 0.057, ink, { fontWeight: '800', align: 'right' }), line('Rule', 0.08, 0.8, 0.84, 0.003, a), desc, foot];
  return [tag, ...circles, head, ...blocks, desc, foot];
}

export const PREMIUM_PILOT_TEMPLATES: StudioTemplateDefinition[] = briefs.map((b, i) => ({
  id: `premium-${b.id}` as StudioTemplateDefinition['id'],
  title: b.title,
  bg: b.bg,
  accent: b.accent,
  eyebrow: b.eyebrow,
  headline: b.headline,
  headlineFont: b.display,
  ink: b.ink,
  category: b.category,
  tags: b.tags,
  ratio: b.ratio || ratioOrder[i % ratioOrder.length],
  palette: [b.bg, b.ink, b.accent, b.secondary],
  fontDependencies: [b.display, b.body],
  ...(b.image ? { assetSources: [{ path: b.image.path, creator: b.image.creator, source: b.image.source, license: 'Pexels License', licenseUrl: 'https://www.pexels.com/license/' }] } : {}),
  layers: compose(b, i),
}));
