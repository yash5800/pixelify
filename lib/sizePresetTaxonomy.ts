// Task 8 (Canvix+Doory port, Wave 2): curated size-preset taxonomy (data only;
// the picker UI is Task 9 and should lazy-`import()` this module).
//
// Source basis (authored fresh, in Pixelify's own StudioFormatPreset shape):
// every dimension below is a standard, publicly documented size — ISO 216
// A/B/C paper and envelope series, ANSI/ASME and JIS paper sizes, common
// inch-based trim/poster/photo sizes at 300 DPI unless a note says otherwise,
// passport/ID photo regulations (ICAO-style 35×45 mm family and national
// variants), KDP-style book trim sizes, IAB standard ad units, common video /
// screen / wallpaper resolutions, and platform help-center canvas sizes
// (profile, banner, post, cover) for major social and creator platforms.
// Standard dimensions are facts; no third-party preset dataset, file, or
// wording was copied — ids, titles, grouping, and grouping labels are ours.
//
// Taxonomy mapping decision: `platform`/`category` deliberately stay within
// the existing unions in lib/studioFormats.ts (no new union members), so the
// current StudioFormatPreset consumers (platform labels, hub filters, resize
// drawer) keep working unchanged and the existing 43 keep their ids/flags.
// The taxonomy granularity lives in the group slug/label here; each preset's
// platform is the nearest existing channel (e.g. TikTok → instagram,
// Bluesky/Mastodon/Reddit-banners → x, Telegram/KakaoTalk → whatsapp,
// dev/creator platforms → linkedin/youtube, music artwork → photo,
// generic display ads → photo) and category its nearest existing family
// (print for paper/cards/books/merch/posters, photo for photo/UI/store
// imagery, presentation for decks/web/calls, social for ads and social
// posts, docs-resume for documents). Task 9's picker groups by slug.
//
// Caps are enforced by construction and by scripts/size-presets.test.mjs:
// 64–8192 px per side, ≤24 MP per preset. (That floor excludes sub-64 px ad
// units such as 468×60 and 320×50; author those at 2× instead.)
import type {
  StudioFormatCategory,
  StudioFormatPlatform,
  StudioFormatPreset,
  StudioSafeZoneKind,
} from './studioFormats';

export interface SizePresetGroup {
  slug: string;
  label: string;
  presets: StudioFormatPreset[];
}

interface PresetExtra {
  badge?: string;
  note?: string;
  shortTitle?: string;
  platform?: StudioFormatPlatform;
  category?: StudioFormatCategory;
  colors?: [string, string];
  safeZone?: StudioSafeZoneKind;
  featured?: boolean;
}

type PresetRow = [id: string, title: string, width: number, height: number, extra?: PresetExtra];

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

/** Reduced fraction when both parts stay small, else a 2-decimal "n:1" form. */
function ratioOf(width: number, height: number): string {
  const g = gcd(width, height);
  const a = width / g;
  const b = height / g;
  if (a <= 100 && b <= 100) return `${a}:${b}`;
  return `${(width / height).toFixed(2)}:1`;
}

function makePreset(
  platform: StudioFormatPlatform,
  category: StudioFormatCategory,
  colors: [string, string],
  row: PresetRow
): StudioFormatPreset {
  const [id, title, width, height, extra] = row;
  const preset: StudioFormatPreset = {
    id,
    title,
    shortTitle: extra?.shortTitle ?? title.split(' (')[0],
    platform: extra?.platform ?? platform,
    category: extra?.category ?? category,
    width,
    height,
    ratio: ratioOf(width, height),
    description: `${width} × ${height} px · ${extra?.note ?? title}`,
    colors: extra?.colors ?? colors,
    badge: extra?.badge ?? ratioOf(width, height),
  };
  if (extra?.safeZone) preset.safeZone = extra.safeZone;
  if (extra?.featured) preset.featured = true;
  return preset;
}

function group(
  slug: string,
  label: string,
  platform: StudioFormatPlatform,
  category: StudioFormatCategory,
  colors: [string, string],
  rows: PresetRow[]
): SizePresetGroup {
  return { slug, label, presets: rows.map((r) => makePreset(platform, category, colors, r)) };
}

const PHOTO_COLORS: [string, string] = ['#0ea5e9', '#38bdf8'];
const PRINT: Pick<PresetExtra, 'platform' | 'category'> = { platform: 'print', category: 'print' };

export const SIZE_PRESET_GROUPS: SizePresetGroup[] = [
  group('presentations', 'Presentations', 'presentation', 'presentation', ['#6366f1', '#06b6d4'], [
    ['pres-4k-uhd', 'Presentation 4K UHD (16:9)', 3840, 2160, { featured: true }],
    ['pres-qhd-1440p', 'Presentation QHD (16:9)', 2560, 1440],
    ['pres-5k-uhd', 'Presentation 5K UHD (16:9)', 5120, 2880],
    ['pres-720p', 'Presentation HD 720p (16:9)', 1280, 720],
    ['pres-800x450', 'Laptop Deck (800×450)', 800, 450],
    ['pres-1366x768', 'Laptop Deck (1366×768)', 1366, 768],
    ['pres-16-10', 'Presentation 16:10 (1920×1200)', 1920, 1200],
    ['pres-16-10-retina', 'Presentation 16:10 Retina (2560×1600)', 2560, 1600],
    ['pres-1440x900', 'Laptop Deck (1440×900)', 1440, 900],
    ['pres-ultrawide-21-9', 'Ultrawide Deck (21:9)', 2560, 1080, { badge: '21:9' }],
    ['pres-super-ultrawide-32-9', 'Super-Ultrawide Deck (32:9)', 3840, 1080, { badge: '32:9' }],
    ['pres-4k-4-3', 'Classic 4:3 Deck (4096×3072)', 4096, 3072, { badge: '4:3' }],
    ['pres-3-2', 'Photo Deck (3:2)', 1800, 1200, { badge: '3:2' }],
    ['pres-a4-portrait', 'Portrait Deck (A4)', 1240, 1754, { badge: 'A4' }],
    ['pres-letter-portrait', 'Portrait Deck (US Letter)', 1275, 1650, { badge: 'LETTER' }],
    ['pres-mobile-4-5', 'Mobile Deck (4:5)', 1080, 1350],
    ['pres-square', 'Square Deck (1:1)', 1080, 1080],
    ['pres-xga-1024x768', 'Legacy XGA Deck (1024×768)', 1024, 768, { badge: 'XGA' }],
    ['pres-vga-640x480', 'Legacy VGA Deck (640×480)', 640, 480, { badge: 'VGA' }],
  ]),

  group('paper', 'Paper Sizes', 'print', 'print', ['#38bdf8', '#818cf8'], [
    ['paper-a0-portrait', 'A0 Portrait (841×1189 mm)', 3311, 4681, { badge: 'A0', note: '100 DPI large-format page (841 × 1189 mm)' }],
    ['paper-a0-landscape', 'A0 Landscape (1189×841 mm)', 4681, 3311, { badge: 'A0 L', note: '100 DPI large-format page (1189 × 841 mm)' }],
    ['paper-a1-portrait', 'A1 Portrait (594×841 mm)', 3508, 4967, { badge: 'A1', note: '150 DPI poster page (594 × 841 mm)' }],
    ['paper-a1-landscape', 'A1 Landscape (841×594 mm)', 4967, 3508, { badge: 'A1 L', note: '150 DPI poster page (841 × 594 mm)' }],
    ['paper-a2-portrait', 'A2 Portrait (420×594 mm)', 2480, 3508, { badge: 'A2', note: '150 DPI page (420 × 594 mm)' }],
    ['paper-a2-landscape', 'A2 Landscape (594×420 mm)', 3508, 2480, { badge: 'A2 L', note: '150 DPI page (594 × 420 mm)' }],
    ['paper-a3-portrait', 'A3 Portrait (297×420 mm)', 3508, 4961, { badge: 'A3', note: '300 DPI page (297 × 420 mm)' }],
    ['paper-a3-landscape', 'A3 Landscape (420×297 mm)', 4961, 3508, { badge: 'A3 L', note: '300 DPI page (420 × 297 mm)' }],
    ['paper-a4-portrait', 'A4 Portrait (210×297 mm)', 2480, 3508, { badge: 'A4', note: '300 DPI page (210 × 297 mm)' }],
    ['paper-a4-landscape', 'A4 Landscape (297×210 mm)', 3508, 2480, { badge: 'A4 L', note: '300 DPI page (297 × 210 mm)' }],
    ['paper-a4-bleed', 'A4 with Bleed (216×303 mm)', 2551, 3579, { badge: 'A4 BLEED', featured: true, note: '300 DPI incl. 3 mm bleed' }],
    ['paper-a4-bleed-landscape', 'A4 Landscape with Bleed (303×216 mm)', 3579, 2551, { badge: 'A4 BLEED', note: '300 DPI incl. 3 mm bleed' }],
    ['paper-a5-portrait', 'A5 Portrait (148×210 mm)', 1748, 2480, { badge: 'A5', note: '300 DPI page (148 × 210 mm)' }],
    ['paper-a6-portrait', 'A6 Portrait (105×148 mm)', 1240, 1748, { badge: 'A6', note: '300 DPI page (105 × 148 mm)' }],
    ['paper-a7-portrait', 'A7 Portrait (74×105 mm)', 874, 1240, { badge: 'A7', note: '300 DPI page (74 × 105 mm)' }],
    ['paper-b1-portrait', 'B1 Portrait (707×1000 mm)', 2784, 3937, { badge: 'B1', note: '100 DPI large-format page (707 × 1000 mm)' }],
    ['paper-b2-portrait', 'B2 Portrait (500×707 mm)', 2953, 4175, { badge: 'B2', note: '150 DPI page (500 × 707 mm)' }],
    ['paper-b3-portrait', 'B3 Portrait (353×500 mm)', 2085, 2953, { badge: 'B3', note: '150 DPI page (353 × 500 mm)' }],
    ['paper-b4-portrait', 'B4 Portrait (250×353 mm)', 2953, 4169, { badge: 'B4', note: '300 DPI page (250 × 353 mm)' }],
    ['paper-b5-portrait', 'B5 Portrait (176×250 mm)', 2079, 2953, { badge: 'B5', note: '300 DPI page (176 × 250 mm)' }],
    ['paper-letter-portrait', 'US Letter Portrait (8.5×11 in)', 2550, 3300, { badge: 'LETTER', note: '300 DPI page (8.5 × 11 in)' }],
    ['paper-letter-landscape', 'US Letter Landscape (11×8.5 in)', 3300, 2550, { badge: 'LETTER L', note: '300 DPI page (11 × 8.5 in)' }],
    ['paper-letter-bleed', 'US Letter with Bleed (8.75×11.25 in)', 2625, 3375, { badge: 'LETTER BLEED', note: '300 DPI incl. 1/8 in bleed' }],
    ['paper-letter-bleed-landscape', 'US Letter Landscape with Bleed (11.25×8.75 in)', 3375, 2625, { badge: 'LETTER BLEED', note: '300 DPI incl. 1/8 in bleed' }],
    ['paper-legal-portrait', 'US Legal Portrait (8.5×14 in)', 2550, 4200, { badge: 'LEGAL', note: '300 DPI page (8.5 × 14 in)' }],
    ['paper-tabloid-portrait', 'Tabloid Portrait (11×17 in)', 3300, 5100, { badge: 'TABLOID', note: '300 DPI page (11 × 17 in)' }],
    ['paper-ledger-landscape', 'Ledger Landscape (17×11 in)', 5100, 3300, { badge: 'LEDGER', note: '300 DPI page (17 × 11 in)' }],
    ['paper-junior-legal-portrait', 'Junior Legal Portrait (8×12 in)', 2400, 3600, { badge: 'JR LEGAL', note: '300 DPI page (8 × 12 in)' }],
    ['paper-half-letter-portrait', 'Half Letter Portrait (5.5×8.5 in)', 1650, 2550, { badge: 'HALF LETTER', note: '300 DPI page (5.5 × 8.5 in)' }],
    ['paper-ansi-c-portrait', 'ANSI C Portrait (17×22 in)', 3400, 4400, { badge: 'ANSI C', note: '200 DPI engineering page (17 × 22 in)' }],
    ['paper-ansi-d-portrait', 'ANSI D Portrait (22×34 in)', 3300, 5100, { badge: 'ANSI D', note: '150 DPI engineering page (22 × 34 in)' }],
    ['paper-ansi-e-portrait', 'ANSI E Portrait (34×44 in)', 3400, 4400, { badge: 'ANSI E', note: '100 DPI engineering page (34 × 44 in)' }],
    ['paper-jis-b4-portrait', 'JIS B4 Portrait (257×364 mm)', 3035, 4299, { badge: 'JIS B4', note: '300 DPI page (257 × 364 mm)' }],
    ['paper-jis-b5-portrait', 'JIS B5 Portrait (182×257 mm)', 2150, 3035, { badge: 'JIS B5', note: '300 DPI page (182 × 257 mm)' }],
    ['paper-arch-b-portrait', 'ARCH B Portrait (12×18 in)', 3600, 5400, { badge: 'ARCH B', note: '300 DPI architectural page (12 × 18 in)' }],
    ['paper-arch-c-portrait', 'ARCH C Portrait (18×24 in)', 3600, 4800, { badge: 'ARCH C', note: '200 DPI architectural page (18 × 24 in)' }],
    ['paper-super-b-portrait', 'Super B Portrait (13×19 in)', 3900, 5700, { badge: 'SUPER B', note: '300 DPI page (13 × 19 in)' }],
  ]),

  group('cards', 'Cards & Invitations', 'print', 'print', ['#f59e0b', '#f97316'], [
    ['card-business-us', 'Business Card — US (3.5×2 in)', 1050, 600, { badge: '3.5×2', note: '300 DPI (3.5 × 2 in)' }],
    ['card-business-us-bleed', 'Business Card — US with Bleed (3.75×2.25 in)', 1125, 675, { badge: '3.5×2 BLEED', featured: true, note: '300 DPI incl. bleed (3.75 × 2.25 in)' }],
    ['card-business-eu', 'Business Card — EU (85×55 mm)', 1004, 650, { badge: '85×55', note: '300 DPI (85 × 55 mm)' }],
    ['card-business-eu-bleed', 'Business Card — EU with Bleed (91×61 mm)', 1075, 720, { badge: '85×55 BLEED', note: '300 DPI incl. 3 mm bleed (91 × 61 mm)' }],
    ['card-credit-size', 'Credit-Card Size (85.6×54 mm)', 1011, 638, { badge: 'CR80', note: '300 DPI (85.6 × 54 mm)' }],
    ['card-place-tent', 'Place / Tent Card Flat (3.5×2 in)', 1050, 600, { badge: 'TENT', note: '300 DPI flat (3.5 × 2 in)' }],
    ['card-postcard-4x6', 'Postcard (4×6 in)', 1200, 1800, { badge: '4×6', note: '300 DPI (4 × 6 in)' }],
    ['card-postcard-5x7', 'Postcard (5×7 in)', 1500, 2100, { badge: '5×7', note: '300 DPI (5 × 7 in)' }],
    ['card-postcard-a6', 'Postcard A6 Landscape (148×105 mm)', 1748, 1240, { badge: 'A6', note: '300 DPI (148 × 105 mm)' }],
    ['card-invitation-quarter-fold', 'Invitation — Quarter Fold (4.25×5.5 in)', 1275, 1650, { badge: '4.25×5.5', note: '300 DPI (4.25 × 5.5 in)' }],
    ['card-invitation-square-5', 'Square Invitation (5×5 in)', 1500, 1500, { badge: '5×5', note: '300 DPI (5 × 5 in)' }],
    ['card-invitation-square-6', 'Square Invitation (6×6 in)', 1800, 1800, { badge: '6×6', note: '300 DPI (6 × 6 in)' }],
    ['card-invitation-square-7', 'Square Invitation (7×7 in)', 2100, 2100, { badge: '7×7', note: '300 DPI (7 × 7 in)' }],
    ['card-greeting-a2-flat', 'Greeting Card Flat — A2 Side-Fold (8.5×5.5 in)', 2550, 1650, { badge: 'A2 FLAT', note: '300 DPI unfolded side-fold (8.5 × 5.5 in); folds to 4.25 × 5.5 in' }],
    ['card-greeting-a6-flat', 'Greeting Card Flat — US A6 Side-Fold (9×6.25 in)', 2700, 1875, { badge: 'US A6 FLAT', note: '300 DPI unfolded side-fold (9 × 6.25 in); folds to 4.5 × 6.25 in' }],
    ['card-folded-10x7-flat', 'Folded Card Flat (10×7 in)', 3000, 2100, { badge: '10×7', note: '300 DPI flat (10 × 7 in)' }],
    ['card-rsvp-insert', 'RSVP / Insert Card (3.5×5 in)', 1050, 1500, { badge: 'INSERT', note: '300 DPI (3.5 × 5 in)' }],
    ['card-rack', 'Rack Card (4×9 in)', 1200, 2700, { badge: 'RACK', note: '300 DPI (4 × 9 in)' }],
    ['card-envelope-dl', 'Envelope DL (220×110 mm)', 2598, 1299, { badge: 'DL', note: '300 DPI (220 × 110 mm)' }],
    ['card-envelope-c6', 'Envelope C6 (162×114 mm)', 1913, 1346, { badge: 'C6', note: '300 DPI (162 × 114 mm)' }],
    ['card-envelope-c5', 'Envelope C5 (229×162 mm)', 2705, 1913, { badge: 'C5', note: '300 DPI (229 × 162 mm)' }],
    ['card-envelope-c4', 'Envelope C4 (324×229 mm)', 3827, 2705, { badge: 'C4', note: '300 DPI (324 × 229 mm)' }],
    ['card-envelope-10', 'Envelope #10 (9.5×4.125 in)', 2850, 1238, { badge: '#10', note: '300 DPI (9.5 × 4.125 in)' }],
    ['card-envelope-a7', 'Envelope A7 (7.25×5.25 in)', 2175, 1575, { badge: 'A7 ENV', note: '300 DPI (7.25 × 5.25 in)' }],
    ['card-envelope-square-7', 'Square Envelope (7×7 in)', 2100, 2100, { badge: '7×7 ENV', note: '300 DPI (7 × 7 in)' }],
  ]),

  group('flyers-posters', 'Flyers & Posters', 'print', 'print', ['#ec4899', '#f43f5e'], [
    ['flyer-dl', 'DL Flyer (99×210 mm)', 1169, 2480, { badge: 'DL', note: '300 DPI (99 × 210 mm)' }],
    ['flyer-a5', 'A5 Flyer (148×210 mm)', 1748, 2480, { badge: 'A5', note: '300 DPI (148 × 210 mm)' }],
    ['flyer-a4-bleed', 'A4 Flyer with Bleed (216×303 mm)', 2551, 3579, { badge: 'A4', note: '300 DPI incl. 3 mm bleed' }],
    ['flyer-letter-landscape', 'Letter Flyer Landscape (11×8.5 in)', 3300, 2550, { badge: 'LETTER', note: '300 DPI (11 × 8.5 in)' }],
    ['flyer-legal-landscape', 'Legal Flyer Landscape (14×8.5 in)', 4200, 2550, { badge: 'LEGAL', note: '300 DPI (14 × 8.5 in)' }],
    ['flyer-half-letter', 'Half-Letter Flyer (5.5×8.5 in)', 1650, 2550, { badge: 'HALF', note: '300 DPI (5.5 × 8.5 in)' }],
    ['flyer-square-8', 'Square Flyer (8×8 in)', 2400, 2400, { badge: '8×8', note: '300 DPI (8 × 8 in)' }],
    ['flyer-screen-a4', 'Screen Flyer — A4 Ratio (1240×1754)', 1240, 1754, { badge: 'A4', note: '150 DPI screen-share flyer' }],
    ['flyer-concert-tabloid', 'Concert Flyer (11×17 in)', 3300, 5100, { badge: '11×17', note: '300 DPI (11 × 17 in)' }],
    ['poster-half-sheet', 'Half-Sheet Poster (14×22 in)', 2100, 3300, { badge: '14×22', note: '150 DPI (14 × 22 in)' }],
    ['poster-12x18', 'Poster (12×18 in)', 3600, 5400, { badge: '12×18', note: '300 DPI (12 × 18 in)' }],
    ['poster-18x24', 'Poster (18×24 in)', 2700, 3600, { badge: '18×24', featured: true, note: '150 DPI (18 × 24 in)' }],
    ['poster-18x24-landscape', 'Poster Landscape (24×18 in)', 3600, 2700, { badge: '24×18', note: '150 DPI (24 × 18 in)' }],
    ['poster-20x30', 'Poster (20×30 in)', 3000, 4500, { badge: '20×30', note: '150 DPI (20 × 30 in)' }],
    ['poster-24x36', 'Poster (24×36 in)', 2400, 3600, { badge: '24×36', note: '100 DPI (24 × 36 in)' }],
    ['poster-movie-one-sheet', 'Movie One-Sheet (27×40 in)', 2700, 4000, { badge: 'ONE-SHEET', note: '100 DPI (27 × 40 in)' }],
    ['poster-teaser-18x27', 'Teaser Poster (18×27 in)', 2700, 4050, { badge: '18×27', note: '150 DPI (18 × 27 in)' }],
    ['poster-bus-shelter', 'Bus Shelter Poster (48×96 in)', 3456, 6912, { badge: 'SHELTER', note: '72 DPI (48 × 96 in)' }],
  ]),

  group('photo-passport', 'Photo & Passport', 'photo', 'photo', ['#10b981', '#34d399'], [
    ['photo-print-l', 'Photo Print L (3.5×5 in)', 1050, 1500, { badge: 'L', note: '300 DPI (3.5 × 5 in)' }],
    ['photo-print-4x6', 'Photo Print 4R (4×6 in)', 1200, 1800, { badge: '4R', note: '300 DPI (4 × 6 in)' }],
    ['photo-print-5x7', 'Photo Print (5×7 in)', 1500, 2100, { badge: '5×7', note: '300 DPI (5 × 7 in)' }],
    ['photo-print-6r', 'Photo Print 6R (6×8 in)', 1800, 2400, { badge: '6R', note: '300 DPI (6 × 8 in)' }],
    ['photo-print-8x10', 'Photo Print (8×10 in)', 2400, 3000, { badge: '8×10', note: '300 DPI (8 × 10 in)' }],
    ['photo-print-8x12', 'Photo Print (8×12 in)', 2400, 3600, { badge: '8×12', note: '300 DPI (8 × 12 in)' }],
    ['photo-print-10x12', 'Photo Print (10×12 in)', 3000, 3600, { badge: '10×12', note: '300 DPI (10 × 12 in)' }],
    ['photo-print-11x14', 'Photo Print (11×14 in)', 3300, 4200, { badge: '11×14', note: '300 DPI (11 × 14 in)' }],
    ['photo-print-12x18', 'Photo Print (12×18 in)', 3600, 5400, { badge: '12×18', note: '300 DPI (12 × 18 in)' }],
    ['photo-print-16x20', 'Photo Print (16×20 in)', 3200, 4000, { badge: '16×20', note: '200 DPI (16 × 20 in)' }],
    ['photo-print-20x24', 'Photo Print (20×24 in)', 4000, 4800, { badge: '20×24', note: '200 DPI (20 × 24 in)' }],
    ['photo-print-square-5', 'Square Print (5×5 in)', 1500, 1500, { badge: '5×5', note: '300 DPI (5 × 5 in)' }],
    ['photo-print-square-8', 'Square Print (8×8 in)', 2400, 2400, { badge: '8×8', note: '300 DPI (8 × 8 in)' }],
    ['instant-polaroid-classic', 'Instant Photo — Classic (3.5×4.2 in)', 1050, 1260, { badge: 'INSTANT', note: '300 DPI classic instant print, portrait (3.5 × 4.2 in)' }],
    ['instant-instax-mini', 'Instant Photo — Instax Mini Image (46×62 mm)', 543, 732, { badge: 'INSTAX', note: '300 DPI instax mini image area, portrait (46 × 62 mm)' }],
    ['passport-35x45mm', 'Passport Photo (35×45 mm)', 413, 531, { badge: '35×45', featured: true, note: '300 DPI passport photo (35 × 45 mm)' }],
    ['passport-2x2in', 'Passport / Visa Photo (2×2 in)', 600, 600, { badge: '2×2 IN', note: '300 DPI (2 × 2 in)' }],
    ['passport-33x48mm', 'Passport Photo (33×48 mm)', 390, 567, { badge: '33×48', note: '300 DPI passport photo (33 × 48 mm)' }],
    ['id-photo-china-25x35mm', 'ID Photo — China (25×35 mm)', 295, 413, { badge: '25×35', note: '300 DPI ID photo (25 × 35 mm)' }],
    ['passport-canada-50x70mm', 'Passport Photo — Canada (50×70 mm)', 591, 827, { badge: '50×70', note: '300 DPI passport photo (50 × 70 mm)' }],
  ]),

  group('documents', 'Documents', 'docs', 'docs-resume', ['#0099ff', '#00ff85'], [
    ['doc-invoice-a4-200dpi', 'Invoice Page (A4, 200 DPI)', 1654, 2339, { badge: 'A4', note: '200 DPI A4 invoice page' }],
    ['doc-invoice-a4-150dpi', 'Invoice Page (A4, 150 DPI)', 1240, 1754, { badge: 'A4', note: '150 DPI A4 page' }],
    ['doc-a4-landscape', 'Document Page (A4 Landscape)', 1754, 1240, { badge: 'A4 L', note: '150 DPI A4 landscape page' }],
    ['doc-letter-landscape', 'Document Page (Letter Landscape)', 1650, 1275, { badge: 'LETTER L', note: '150 DPI Letter landscape page' }],
    ['doc-legal-portrait', 'Document Page (Legal Portrait)', 1275, 2100, { badge: 'LEGAL', note: '150 DPI Legal portrait page' }],
    ['doc-a5-booklet-page', 'Booklet Page (A5)', 874, 1240, { badge: 'A5', note: '150 DPI A5 page' }],
    ['doc-a5-landscape-page', 'Planner Page (A5 Landscape)', 1240, 874, { badge: 'A5 L', note: '150 DPI A5 landscape page' }],
    ['doc-b5-page', 'Document Page (B5)', 1075, 1518, { badge: 'B5', note: '150 DPI B5 page' }],
    ['doc-certificate-a4', 'Certificate (A4 Landscape, 300 DPI)', 3508, 2480, { badge: 'CERT', note: '300 DPI A4 landscape certificate' }],
    ['doc-certificate-letter', 'Certificate (Letter Landscape, 300 DPI)', 3300, 2550, { badge: 'CERT', note: '300 DPI Letter landscape certificate' }],
    ['doc-receipt-80mm', 'Receipt Print (80 mm wide)', 630, 1440, { badge: '80MM', note: '200 DPI thermal receipt (80 mm)' }],
    ['doc-receipt-58mm', 'Receipt Print (58 mm wide)', 457, 1440, { badge: '58MM', note: '200 DPI thermal receipt (58 mm)' }],
    ['doc-a3-two-page-spread', 'Two-Page Spread (A3)', 4961, 3508, { badge: 'SPREAD', note: '300 DPI two A4 pages side by side' }],
    ['doc-letter-two-page-spread', 'Two-Page Spread (Letter)', 5100, 3300, { badge: 'SPREAD', note: '300 DPI two Letter pages side by side' }],
    ['doc-spreadsheet-16-9', 'Spreadsheet Sheet (16:9)', 1920, 1080, { badge: 'SHEET', note: 'Screen spreadsheet canvas' }],
    ['doc-newspaper-broadsheet', 'Broadsheet Newspaper Page (15×22.75 in)', 2250, 3413, { badge: 'NEWS', note: '150 DPI broadsheet page (15 × 22.75 in)' }],
    ['doc-half-letter-booklet', 'Half-Letter Booklet Page (5.5×8.5 in)', 1100, 1700, { badge: 'BOOKLET', note: '200 DPI half-letter page' }],
    ['doc-recipe-card-4x6', 'Recipe Card (4×6 in)', 1200, 1800, { badge: 'RECIPE', note: '300 DPI (4 × 6 in)' }],
  ]),

  group('books', 'Books & Magazines', 'print', 'print', ['#a855f7', '#ec4899'], [
    ['book-trade-5x8', 'Trade Paperback Trim (5×8 in)', 1500, 2400, { badge: '5×8', note: '300 DPI trim (5 × 8 in)' }],
    ['book-trade-5-25x8', 'Trade Paperback Trim (5.25×8 in)', 1575, 2400, { badge: '5.25×8', note: '300 DPI trim (5.25 × 8 in)' }],
    ['book-trade-5-5x8-5', 'Trade Paperback Trim (5.5×8.5 in)', 1650, 2550, { badge: '5.5×8.5', note: '300 DPI trim (5.5 × 8.5 in)' }],
    ['book-trade-6x9', 'Trade Paperback Trim (6×9 in)', 1800, 2700, { badge: '6×9', note: '300 DPI trim (6 × 9 in)' }],
    ['book-trade-6-14x9-21', 'Trade Paperback Trim (6.14×9.21 in)', 1842, 2763, { badge: '6.14×9.21', note: '300 DPI trim (6.14 × 9.21 in)' }],
    ['book-trade-7x10', 'Trade Paperback Trim (7×10 in)', 2100, 3000, { badge: '7×10', note: '300 DPI trim (7 × 10 in)' }],
    ['book-trade-7-5x9-25', 'Trade Paperback Trim (7.5×9.25 in)', 2250, 2775, { badge: '7.5×9.25', note: '300 DPI trim (7.5 × 9.25 in)' }],
    ['book-square-8-5', 'Square Book (8.5×8.5 in)', 2550, 2550, { badge: '8.5 SQ', note: '300 DPI (8.5 × 8.5 in)' }],
    ['book-square-10', 'Square Book (10×10 in)', 3000, 3000, { badge: '10 SQ', note: '300 DPI (10 × 10 in)' }],
    ['book-square-8', 'Square Book (8×8 in)', 2400, 2400, { badge: '8 SQ', note: '300 DPI (8 × 8 in)' }],
    ['book-square-6', 'Square Book (6×6 in)', 1800, 1800, { badge: '6 SQ', note: '300 DPI (6 × 6 in)' }],
    ['book-eu-a5', 'EU Book Trim (A5)', 1748, 2480, { badge: 'A5', note: '300 DPI trim (148 × 210 mm)' }],
    ['book-manga-jis-b6', 'Manga Trim — JIS B6 (128×182 mm)', 1512, 2150, { badge: 'B6', note: '300 DPI manga trim (128 × 182 mm)' }],
    ['book-comic-trim', 'Comic Book Trim (6.625×10.25 in)', 1988, 3075, { badge: 'COMIC', note: '300 DPI comic trim (6.625 × 10.25 in)' }],
    ['book-photo-landscape-11x8-5', 'Landscape Photo Book (11×8.5 in)', 3300, 2550, { badge: '11×8.5', note: '300 DPI (11 × 8.5 in)' }],
    ['book-workbook-letter-landscape', 'Workbook (Letter Landscape)', 3300, 2550, { badge: 'WORKBOOK', note: '300 DPI Letter landscape workbook' }],
    ['book-coffee-table-12x12', 'Coffee-Table Book (12×12 in)', 1800, 1800, { badge: '12 SQ', note: '150 DPI (12 × 12 in)' }],
    ['book-yearbook-8-5x11', 'Yearbook Trim (8.5×11 in)', 2550, 3300, { badge: 'YEARBOOK', note: '300 DPI (8.5 × 11 in)' }],
  ]),

  group('video-screens', 'Video & Screens', 'youtube', 'social', ['#ef4444', '#f97316'], [
    ['video-4k-uhd-3840x2160', '4K UHD Video (3840×2160)', 3840, 2160, { badge: '4K' }],
    ['video-qhd-2560x1440', 'QHD Video (2560×1440)', 2560, 1440, { badge: '1440p' }],
    ['video-hd-1280x720', 'HD Video (1280×720)', 1280, 720, { badge: '720p' }],
    ['video-sd-854x480', 'SD Video (854×480)', 854, 480, { badge: '480p' }],
    ['video-sd-640x360', 'SD Video (640×360)', 640, 360, { badge: '360p' }],
    ['video-vertical-4k', 'Vertical 4K Video (2160×3840)', 2160, 3840, { badge: '9:16 4K' }],
    ['video-cinemascope-4k', 'CinemaScope 4K (4096×1716)', 4096, 1716, { badge: '2.39:1' }],
    ['video-cinemascope-2k', 'CinemaScope 2K (2048×858)', 2048, 858, { badge: '2.39:1' }],
    ['video-imax-1-43', 'IMAX Frame (2048×1432)', 2048, 1432, { badge: 'IMAX' }],
    ['video-ultrawide-2560x1080', 'Ultrawide Video (2560×1080)', 2560, 1080, { badge: '21:9' }],
    ['wallpaper-desktop-1920x1080', 'Desktop Wallpaper (1920×1080)', 1920, 1080, { platform: 'photo', category: 'photo', colors: PHOTO_COLORS, badge: '1080p' }],
    ['wallpaper-desktop-2560x1440', 'Desktop Wallpaper (2560×1440)', 2560, 1440, { platform: 'photo', category: 'photo', colors: PHOTO_COLORS, badge: '1440p' }],
    ['wallpaper-desktop-4k', 'Desktop Wallpaper 4K (3840×2160)', 3840, 2160, { platform: 'photo', category: 'photo', colors: PHOTO_COLORS, badge: '4K' }],
    ['wallpaper-ultrawide-3440x1440', 'Ultrawide Wallpaper (3440×1440)', 3440, 1440, { platform: 'photo', category: 'photo', colors: PHOTO_COLORS, badge: 'UW' }],
    ['wallpaper-super-ultrawide-5120x1440', 'Super-Ultrawide Wallpaper (5120×1440)', 5120, 1440, { platform: 'photo', category: 'photo', colors: PHOTO_COLORS, badge: 'SUW' }],
    ['wallpaper-iphone-1179x2556', 'iPhone Wallpaper (1179×2556)', 1179, 2556, { platform: 'photo', category: 'photo', colors: PHOTO_COLORS, badge: 'IPHONE' }],
    ['wallpaper-android-1080x2400', 'Android Wallpaper (1080×2400)', 1080, 2400, { platform: 'photo', category: 'photo', colors: PHOTO_COLORS, badge: 'ANDROID' }],
    ['wallpaper-ipad-2048x2732', 'iPad Wallpaper (2048×2732)', 2048, 2732, { platform: 'photo', category: 'photo', colors: PHOTO_COLORS, badge: 'IPAD' }],
    ['wallpaper-android-tablet-1600x2560', 'Android Tablet Wallpaper (1600×2560)', 1600, 2560, { platform: 'photo', category: 'photo', colors: PHOTO_COLORS, badge: 'TABLET' }],
    ['wallpaper-macbook-2880x1800', 'MacBook Wallpaper (2880×1800)', 2880, 1800, { platform: 'photo', category: 'photo', colors: PHOTO_COLORS, badge: 'MACBOOK' }],
    ['stream-overlay-1920x1080', 'Stream Overlay (1920×1080)', 1920, 1080, { badge: 'OVERLAY' }],
    ['stream-webcam-frame-1280x720', 'Webcam Frame (1280×720)', 1280, 720, { badge: 'WEBCAM' }],
  ]),

  group('ui', 'UI & App Screens', 'photo', 'photo', ['#8b5cf6', '#06b6d4'], [
    ['ui-app-icon-source-1024', 'App Icon Source (1024×1024)', 1024, 1024, { badge: '1024' }],
    ['ui-android-adaptive-icon-fg', 'Android Adaptive Icon Foreground (1080×1080)', 1080, 1080, { badge: 'ADAPTIVE' }],
    ['ui-play-feature-graphic', 'Play Store Feature Graphic (1024×500)', 1024, 500, { badge: 'FEATURE' }],
    ['ui-iphone-screen-1170x2532', 'iPhone Screen Mockup (1170×2532)', 1170, 2532, { badge: 'IPHONE' }],
    ['ui-iphone-logical-390x844', 'iPhone Logical Screen (390×844)', 390, 844, { badge: '390pt' }],
    ['ui-iphone-se-screen-750x1334', 'Small iPhone Screen (750×1334)', 750, 1334, { badge: 'SE' }],
    ['ui-android-screen-1080x2340', 'Android Screen Mockup (1080×2340)', 1080, 2340, { badge: 'ANDROID' }],
    ['ui-android-logical-360x640', 'Android Logical Screen (360×640)', 360, 640, { badge: '360pt' }],
    ['ui-ipad-logical-820x1180', 'iPad Logical Screen (820×1180)', 820, 1180, { badge: 'IPAD' }],
    ['ui-android-tablet-2560x1600', 'Android Tablet Screen (2560×1600)', 2560, 1600, { badge: 'TABLET' }],
    ['ui-smartwatch-396x484', 'Smartwatch Screen (396×484)', 396, 484, { badge: 'WATCH' }],
    ['ui-foldable-unfolded-1812x2176', 'Foldable Phone — Unfolded (1812×2176)', 1812, 2176, { badge: 'FOLD' }],
    ['ui-icon-source-512', 'UI Icon Source (512×512)', 512, 512, { badge: '512' }],
    ['ui-desktop-app-window-1440x900', 'Desktop App Window (1440×900)', 1440, 900, { badge: 'APP' }],
    ['ui-car-display-1920x720', 'Car Display UI (1920×720)', 1920, 720, { badge: 'CAR' }],
    ['ui-kiosk-portrait-2160x3840', 'Portrait Kiosk Screen (2160×3840)', 2160, 3840, { badge: 'KIOSK' }],
  ]),

  group('web-email', 'Web & Email', 'presentation', 'presentation', ['#0ea5e9', '#6366f1'], [
    ['web-og-image-1200x630', 'Open Graph Image (1200×630)', 1200, 630, { badge: 'OG' }],
    ['web-hero-desktop-1920x1080', 'Website Hero (1920×1080)', 1920, 1080, { badge: 'HERO' }],
    ['web-hero-mobile-828x1792', 'Mobile Website Hero (828×1792)', 828, 1792, { badge: 'HERO M' }],
    ['web-hero-tablet-1536x2048', 'Tablet Website Hero (1536×2048)', 1536, 2048, { badge: 'HERO T' }],
    ['web-page-frame-1440x900', 'Desktop Web Page Frame (1440×900)', 1440, 900, { badge: 'PAGE' }],
    ['web-header-banner-1600x400', 'Website Header Banner (1600×400)', 1600, 400, { badge: 'HEADER' }],
    ['web-blog-featured-1200x675', 'Blog Featured Image (1200×675)', 1200, 675, { badge: 'BLOG' }],
    ['web-landing-1600x1200', 'Landing Page Canvas (1600×1200)', 1600, 1200, { badge: '4:3' }],
    ['email-header-1200x400', 'Email Header (1200×400)', 1200, 400, { badge: 'EMAIL HD' }],
    ['email-footer-banner-1200x200', 'Email Footer Banner (1200×200)', 1200, 200, { badge: 'EMAIL FT' }],
    ['email-body-canvas-600x1600', 'Email Body Canvas — 600 px Wide (600×1600)', 600, 1600, { badge: '600w' }],
    ['email-hero-1200x900', 'Email Hero Image (1200×900)', 1200, 900, { badge: 'EMAIL' }],
    ['email-square-promo-1080x1080', 'Email Square Promo (1080×1080)', 1080, 1080, { badge: 'SQUARE' }],
    ['email-promo-wide-1200x628', 'Email Promo Wide (1200×628)', 1200, 628, { badge: 'PROMO' }],
  ]),

  group('merch', 'Merchandise', 'print', 'print', ['#f97316', '#eab308'], [
    ['merch-tee-front-print-12x16', 'T-Shirt Front Print (12×16 in)', 3600, 4800, { badge: 'TEE', note: '300 DPI print area (12 × 16 in)' }],
    ['merch-tee-chest-print-11x14', 'T-Shirt Chest Print (11×14 in)', 3300, 4200, { badge: 'CHEST', note: '300 DPI print area (11 × 14 in)' }],
    ['merch-tee-pocket-print-4x4', 'T-Shirt Pocket Print (4×4 in)', 1200, 1200, { badge: 'POCKET', note: '300 DPI print area (4 × 4 in)' }],
    ['merch-hoodie-print-11x13', 'Hoodie Print (11×13 in)', 3300, 3900, { badge: 'HOODIE', note: '300 DPI print area (11 × 13 in)' }],
    ['merch-sweatshirt-print-11x11', 'Sweatshirt Print (11×11 in)', 3300, 3300, { badge: 'CREW', note: '300 DPI print area (11 × 11 in)' }],
    ['merch-tote-bag-print-12x12', 'Tote Bag Print (12×12 in)', 3600, 3600, { badge: 'TOTE', note: '300 DPI print area (12 × 12 in)' }],
    ['merch-mug-wrap-9-25x4', 'Mug Wrap (9.25×4 in)', 2775, 1200, { badge: 'MUG WRAP', note: '300 DPI full wrap (9.25 × 4 in)' }],
    ['merch-mug-front-print', 'Mug Front Print (3.5×3 in)', 1050, 900, { badge: 'MUG', note: '300 DPI print area (3.5 × 3 in)' }],
    ['merch-tumbler-wrap', 'Tumbler Wrap (9.25×8 in)', 2775, 2400, { badge: 'TUMBLER', note: '300 DPI wrap (9.25 × 8 in)' }],
    ['merch-cap-front-print', 'Cap Front Print (4×2.5 in)', 1200, 750, { badge: 'CAP', note: '300 DPI print area (4 × 2.5 in)' }],
    ['merch-phone-case-print', 'Phone Case Print (2.8×5.8 in)', 840, 1740, { badge: 'CASE', note: '300 DPI full print (2.8 × 5.8 in)' }],
    ['merch-laptop-skin-15in', 'Laptop Skin (13.4×9.4 in)', 4020, 2820, { badge: 'SKIN', note: '300 DPI skin (13.4 × 9.4 in)' }],
    ['merch-baby-onesie-print', 'Baby Onesie Print (8×10 in)', 2400, 3000, { badge: 'ONESIE', note: '300 DPI print area (8 × 10 in)' }],
    ['merch-bandana-print-22x22', 'Bandana Print (22×22 in)', 4400, 4400, { badge: 'BANDANA', note: '200 DPI full print (22 × 22 in)' }],
    ['merch-flag-print-3x5ft', 'Print Flag (5×3 ft)', 4320, 2592, { badge: 'FLAG', note: '72 DPI full flag — 5 ft fly × 3 ft hoist' }],
    ['merch-puzzle-print-20x28', 'Jigsaw Puzzle Print (20×28 in)', 3000, 4200, { badge: 'PUZZLE', note: '150 DPI (20 × 28 in)' }],
    ['merch-gallery-canvas-wrap-24x36', 'Gallery Canvas Wrap (24×36 in)', 3600, 5400, { badge: 'CANVAS', note: '150 DPI wrap (24 × 36 in)' }],
    ['merch-sticker-sheet-source', 'Sticker Sheet Source (2400×2400)', 2400, 2400, { badge: 'STICKER' }],
  ]),

  group('logos', 'Logos & Icons', 'photo', 'photo', ['#0099ff', '#6a4cf5'], [
    ['logo-primary-2048', 'Primary Logo (2048×2048)', 2048, 2048, { badge: 'LOGO' }],
    ['logo-app-style-1024', 'App-Style Logo (1024×1024)', 1024, 1024, { badge: '1024' }],
    ['logo-mark-512', 'Logo Mark / Icon (512×512)', 512, 512, { badge: 'MARK' }],
    ['logo-small-icon-256', 'Small Icon Source (256×256)', 256, 256, { badge: '256' }],
    ['logo-wordmark-2400x900', 'Wordmark Logo (2400×900)', 2400, 900, { badge: 'WORDMARK' }],
    ['logo-horizontal-lockup-2000x800', 'Horizontal Logo Lockup (2000×800)', 2000, 800, { badge: 'H-LOCKUP' }],
    ['logo-stacked-lockup-1200x1400', 'Stacked Logo Lockup (1200×1400)', 1200, 1400, { badge: 'STACKED' }],
    ['logo-monogram-800', 'Monogram Logo (800×800)', 800, 800, { badge: 'MONOGRAM' }],
    ['logo-badge-circular-1200', 'Circular Badge Logo (1200×1200)', 1200, 1200, { badge: 'BADGE' }],
    ['logo-wide-banner-2048x512', 'Wide Brand Banner (2048×512)', 2048, 512, { badge: '4:1' }],
    ['logo-brand-avatar-640', 'Brand Avatar Logo (640×640)', 640, 640, { badge: 'AVATAR', safeZone: 'circle-avatar' }],
  ]),

  group('social-extended', 'Social (Extended)', 'instagram', 'social', ['#d946ef', '#8b5cf6'], [
    ['tiktok-video-1080x1920', 'TikTok Video (1080×1920)', 1080, 1920, { badge: 'TIKTOK', featured: true, safeZone: 'story-ui' }],
    ['tiktok-profile-800', 'TikTok Profile Photo (800×800)', 800, 800, { badge: 'TT DP', safeZone: 'circle-avatar' }],
    ['tiktok-photo-1080x1440', 'TikTok Photo Mode (1080×1440)', 1080, 1440, { badge: 'TT 3:4' }],
    ['snapchat-ad-fullscreen', 'Snapchat Full-Screen Ad (1080×1920)', 1080, 1920, { badge: 'SNAP', safeZone: 'story-ui' }],
    ['threads-post-portrait-1080x1350', 'Threads Post Portrait (1080×1350)', 1080, 1350, { badge: 'THREADS' }],
    ['threads-profile-640', 'Threads Profile Photo (640×640)', 640, 640, { badge: 'TH DP', safeZone: 'circle-avatar' }],
    ['bluesky-post-square-2000', 'Bluesky Post — Square (2000×2000)', 2000, 2000, { platform: 'x', badge: 'BSKY 1:1' }],
    ['bluesky-post-portrait-1600x2000', 'Bluesky Post — Portrait (1600×2000)', 1600, 2000, { platform: 'x', badge: 'BSKY 4:5' }],
    ['bluesky-post-landscape-2000x1125', 'Bluesky Post — Landscape (2000×1125)', 2000, 1125, { platform: 'x', badge: 'BSKY 16:9' }],
    ['bluesky-profile-1000', 'Bluesky Profile Photo (1000×1000)', 1000, 1000, { platform: 'x', badge: 'BSKY DP', safeZone: 'circle-avatar' }],
    ['bluesky-banner-1500x500', 'Bluesky Profile Banner (1500×500)', 1500, 500, { platform: 'x', badge: 'BSKY BAN', safeZone: 'cover-avatar-left' }],
    ['mastodon-avatar-400', 'Mastodon Avatar (400×400)', 400, 400, { platform: 'x', badge: 'MAST DP', safeZone: 'circle-avatar' }],
    ['discord-server-icon-512', 'Discord Server Icon (512×512)', 512, 512, { badge: 'DC ICON', safeZone: 'circle-avatar' }],
    ['discord-server-banner-960x540', 'Discord Server Banner (960×540)', 960, 540, { badge: 'DC BAN' }],
    ['discord-avatar-512', 'Discord Profile Avatar (512×512)', 512, 512, { badge: 'DC DP', safeZone: 'circle-avatar' }],
    ['discord-event-cover-800x400', 'Discord Event Cover (800×400)', 800, 400, { badge: 'DC EVENT' }],
    ['twitch-profile-800', 'Twitch Profile Photo (800×800)', 800, 800, { platform: 'youtube', badge: 'TWITCH DP', safeZone: 'circle-avatar' }],
    ['twitch-banner-1200x480', 'Twitch Channel Banner (1200×480)', 1200, 480, { platform: 'youtube', badge: 'TWITCH', note: 'Standard profile banner (5:2)' }],
    ['twitch-panel-320x160', 'Twitch Profile Panel (320×160)', 320, 160, { platform: 'youtube', badge: 'PANEL' }],
    ['twitch-offline-banner-1920x1080', 'Twitch Offline Banner (1920×1080)', 1920, 1080, { platform: 'youtube', badge: 'OFFLINE' }],
    ['kick-banner-1920x1050', 'Kick Channel Banner (1920×1050)', 1920, 1050, { platform: 'youtube', badge: 'KICK' }],
    ['kick-avatar-800', 'Kick Profile Photo (800×800)', 800, 800, { platform: 'youtube', badge: 'KICK DP', safeZone: 'circle-avatar' }],
    ['vimeo-thumbnail-1280x720', 'Vimeo Thumbnail (1280×720)', 1280, 720, { platform: 'youtube', badge: 'VIMEO' }],
    ['telegram-profile-640', 'Telegram Profile Photo (640×640)', 640, 640, { platform: 'whatsapp', badge: 'TG DP', safeZone: 'circle-avatar' }],
    ['telegram-sticker-512', 'Telegram Sticker Pack Art (512×512)', 512, 512, { platform: 'whatsapp', badge: 'TG STK' }],
    ['kakaotalk-channel-profile-640', 'KakaoTalk Channel Profile (640×640)', 640, 640, { platform: 'whatsapp', badge: 'KKT DP', safeZone: 'circle-avatar' }],
    ['kakaotalk-brand-card-1280x720', 'KakaoTalk Brand Card (1280×720)', 1280, 720, { platform: 'whatsapp', badge: 'KKT CARD' }],
    ['reddit-banner-4000x1280', 'Reddit Profile Banner (4000×1280)', 4000, 1280, { platform: 'x', badge: 'REDDIT', safeZone: 'cover-avatar-left' }],
    ['reddit-avatar-512', 'Reddit Avatar (512×512)', 512, 512, { platform: 'x', badge: 'RD DP', safeZone: 'circle-avatar' }],
    ['apple-music-cover-4000', 'Apple Music Cover Art (4000×4000)', 4000, 4000, { platform: 'photo', category: 'photo', colors: ['#fa243c', '#fc5c7d'], badge: 'ALBUM' }],
    ['apple-artist-image-2400', 'Apple Music Artist Image (2400×2400)', 2400, 2400, { platform: 'photo', category: 'photo', colors: ['#fa243c', '#fc5c7d'], badge: 'ARTIST', safeZone: 'circle-avatar' }],
    ['spotify-canvas-720x1280', 'Spotify Canvas Vertical (720×1280)', 720, 1280, { platform: 'youtube', badge: 'CANVAS' }],
    ['spotify-header-2660x1496', 'Spotify Artist Header (2660×1496)', 2660, 1496, { platform: 'photo', category: 'photo', colors: ['#1db954', '#148a3c'], badge: 'SPOTIFY' }],
    ['github-social-preview-1280x640', 'GitHub Social Preview (1280×640)', 1280, 640, { platform: 'linkedin', badge: 'GH PREVIEW' }],
    ['github-avatar-500', 'GitHub Avatar (500×500)', 500, 500, { platform: 'linkedin', badge: 'GH DP', safeZone: 'circle-avatar' }],
    ['behance-project-cover-808x632', 'Behance Project Cover (808×632)', 808, 632, { platform: 'pinterest', badge: 'BEHANCE' }],
    ['dribbble-shot-1600x1200', 'Dribbble Shot (1600×1200)', 1600, 1200, { platform: 'pinterest', badge: 'DRIBBBLE' }],
    ['soundcloud-artwork-1000', 'SoundCloud Artwork (1000×1000)', 1000, 1000, { platform: 'photo', category: 'photo', badge: 'SC ART' }],
    ['medium-article-cover-1200x675', 'Medium Article Cover (1200×675)', 1200, 675, { platform: 'linkedin', badge: 'MEDIUM' }],
    ['devto-cover-1000x420', 'DEV.to Cover Image (1000×420)', 1000, 420, { platform: 'linkedin', badge: 'DEV.TO' }],
    ['facebook-page-cover-hd-1640x924', 'Facebook Page Cover — HD (1640×924)', 1640, 924, { platform: 'facebook', badge: 'FB COVER HD', safeZone: 'facebook-cover' }],
    ['facebook-feed-portrait-1080x1350', 'Facebook Feed Portrait (1080×1350)', 1080, 1350, { platform: 'facebook', badge: 'FB 4:5' }],
    ['instagram-feed-3-4-1080x1440', 'Instagram Feed Portrait 3:4 (1080×1440)', 1080, 1440, { badge: 'IG 3:4' }],
    ['x-large-summary-card-1200x628', 'X Large Summary Card (1200×628)', 1200, 628, { platform: 'x', badge: 'X CARD' }],
  ]),

  group('ads', 'Advertising', 'photo', 'social', ['#f43f5e', '#fb923c'], [
    ['ad-iab-leaderboard-728x90', 'IAB Leaderboard (728×90)', 728, 90, { badge: '728×90' }],
    ['ad-iab-large-leaderboard-970x250', 'IAB Large Leaderboard (970×250)', 970, 250, { badge: '970×250' }],
    ['ad-iab-half-page-300x600', 'IAB Half Page (300×600)', 300, 600, { badge: '300×600' }],
    ['ad-iab-medium-rectangle-300x250', 'IAB Medium Rectangle (300×250)', 300, 250, { badge: '300×250' }],
    ['ad-iab-large-rectangle-336x280', 'IAB Large Rectangle (336×280)', 336, 280, { badge: '336×280' }],
    ['ad-iab-wide-skyscraper-160x600', 'IAB Wide Skyscraper (160×600)', 160, 600, { badge: '160×600' }],
    ['ad-iab-large-mobile-banner-320x100', 'IAB Large Mobile Banner (320×100)', 320, 100, { badge: '320×100' }],
    ['ad-iab-popunder-250x250', 'IAB Pop-Under (250×250)', 250, 250, { badge: '250×250' }],
    ['ad-mobile-interstitial-320x480', 'Mobile Interstitial (320×480)', 320, 480, { badge: 'INTERSTITIAL' }],
    ['ad-google-responsive-1200x628', 'Google Responsive Display (1200×628)', 1200, 628, { platform: 'facebook', badge: 'RESPONSIVE' }],
    ['ad-meta-square-1080x1080', 'Meta Square Ad (1080×1080)', 1080, 1080, { platform: 'facebook', badge: 'META 1:1' }],
    ['ad-meta-portrait-1080x1350', 'Meta Portrait Ad (1080×1350)', 1080, 1350, { platform: 'facebook', badge: 'META 4:5' }],
    ['ad-meta-story-1080x1920', 'Meta Story Ad (1080×1920)', 1080, 1920, { platform: 'instagram', badge: 'META 9:16', safeZone: 'story-ui' }],
    ['ad-linkedin-single-image-1200x627', 'LinkedIn Sponsored Image (1200×627)', 1200, 627, { platform: 'linkedin', badge: 'LI AD' }],
    ['ad-print-magazine-fullpage-bleed', 'Magazine Full-Page Ad with Bleed (8.75×11.375 in)', 2625, 3413, { ...PRINT, badge: 'MAG AD', note: '300 DPI incl. bleed (8.75 × 11.375 in)' }],
    ['ad-newspaper-half-page', 'Newspaper Half-Page Ad (13×11 in)', 1950, 1650, { ...PRINT, badge: 'NEWS AD', note: '150 DPI (13 × 11 in)' }],
    ['ad-billboard-14x48ft', 'Billboard (48×14 ft)', 5760, 1680, { ...PRINT, badge: 'BILLBOARD', note: '10 DPI (48 × 14 ft)' }],
    ['ad-billboard-junior-6x12ft', 'Junior Billboard (12×6 ft)', 5184, 2592, { ...PRINT, badge: 'JR 12×6', note: '36 DPI (12 × 6 ft)' }],
  ]),

  group('stores', 'Stores & Marketplaces', 'photo', 'photo', ['#14b8a6', '#2dd4bf'], [
    ['store-amazon-product-image-2000', 'Amazon Product Image (2000×2000)', 2000, 2000, { badge: 'AMAZON', featured: true }],
    ['store-amazon-aplus-banner-970x600', 'Amazon A+ Content Banner (970×600)', 970, 600, { badge: 'A+ CONTENT' }],
    ['store-amazon-store-hero-3000x1500', 'Amazon Store Hero (3000×1500)', 3000, 1500, { badge: 'AMZ STORE' }],
    ['store-ebay-gallery-1600', 'eBay Gallery Image (1600×1600)', 1600, 1600, { badge: 'EBAY' }],
    ['store-etsy-listing-2700x2025', 'Etsy Listing Photo (2700×2025)', 2700, 2025, { badge: 'ETSY' }],
    ['store-etsy-shop-icon-500', 'Etsy Shop Icon (500×500)', 500, 500, { badge: 'ETSY ICON', safeZone: 'circle-avatar' }],
    ['store-etsy-mini-banner-1200x300', 'Etsy Mini Banner (1200×300)', 1200, 300, { badge: 'ETSY BAN' }],
    ['store-etsy-large-banner-3360x840', 'Etsy Large Banner (3360×840)', 3360, 840, { badge: 'ETSY LG' }],
    ['store-shopify-product-2048', 'Shopify Product Image (2048×2048)', 2048, 2048, { badge: 'SHOPIFY' }],
    ['store-shopify-collection-2048x1152', 'Shopify Collection Banner (2048×1152)', 2048, 1152, { badge: 'COLLECTION' }],
    ['store-woocommerce-product-1000', 'WooCommerce Product Image (1000×1000)', 1000, 1000, { badge: 'WOO' }],
    ['store-walmart-product-2000', 'Walmart Product Image (2000×2000)', 2000, 2000, { badge: 'WALMART' }],
    ['store-poshmark-listing-1620', 'Poshmark Listing Photo (1620×1620)', 1620, 1620, { badge: 'POSHMARK' }],
    ['store-mercari-listing-1080', 'Mercari Listing Photo (1080×1080)', 1080, 1080, { badge: 'MERCARI' }],
    ['store-shopping-bag-print', 'Shopping Bag Print (12×14 in)', 3600, 4200, { ...PRINT, badge: 'BAG', note: '300 DPI print area (12 × 14 in)' }],
    ['store-product-label-4x3', 'Product Label (4×3 in)', 1200, 900, { ...PRINT, badge: 'LABEL', note: '300 DPI (4 × 3 in)' }],
    ['store-hang-tag-2x3-5', 'Hang Tag (2×3.5 in)', 600, 1050, { ...PRINT, badge: 'HANG TAG', note: '300 DPI (2 × 3.5 in)' }],
  ]),

  group('calls', 'Calls & Virtual Backgrounds', 'presentation', 'presentation', ['#6366f1', '#a855f7'], [
    ['call-virtual-background-1920x1080', 'Virtual Background (1920×1080)', 1920, 1080, { badge: 'VBG', featured: true }],
    ['call-virtual-background-portrait-1080x1920', 'Virtual Background — Portrait (1080×1920)', 1080, 1920, { badge: 'VBG P' }],
    ['call-virtual-background-ultrawide-2560x1080', 'Virtual Background — Ultrawide (2560×1080)', 2560, 1080, { badge: 'VBG UW' }],
    ['call-virtual-office-banner-2560x1440', 'Virtual Office Banner (2560×1440)', 2560, 1440, { badge: 'OFFICE' }],
    ['call-webinar-banner-2048x1152', 'Webinar Banner (2048×1152)', 2048, 1152, { badge: 'WEBINAR' }],
    ['call-lower-third-canvas-1280x720', 'Lower-Third Graphic Canvas (1280×720)', 1280, 720, { badge: 'LOWER 3RD' }],
    ['call-phone-video-720x1280', 'Phone Video Call (720×1280)', 720, 1280, { badge: 'PHONE' }],
    ['call-whiteboard-2560x1440', 'Online Whiteboard (2560×1440)', 2560, 1440, { badge: 'BOARD' }],
    ['call-profile-avatar-512', 'Call Profile Avatar (512×512)', 512, 512, { badge: 'CALL DP', safeZone: 'circle-avatar' }],
    ['call-avatar-small-256', 'Call Avatar — Small (256×256)', 256, 256, { badge: 'SMALL DP', safeZone: 'circle-avatar' }],
  ]),
];

/** Flat convenience view for search/filter consumers (Task 9 picker can use either). */
export const SIZE_PRESET_TAXONOMY: StudioFormatPreset[] = SIZE_PRESET_GROUPS.flatMap((g) => g.presets);
