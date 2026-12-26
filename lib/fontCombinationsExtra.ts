import type { CuratedFontCombo } from './fontCombinationsCatalog';

type ExtraLine = Omit<CuratedFontCombo['lines'][number], 'yOffset'> & { yOffset?: number };
export interface ExtraFontComboDraft extends Omit<CuratedFontCombo, 'lines'> {
  lines: ExtraLine[];
}

/**
 * 192 additional unique, hand-curated font combinations (16 per category
 * across all 12 categories), showcasing both the original 65 fonts and the
 * 12 newly added lazy-loaded SIL OFL Google Fonts.
 */
export const EXTRA_FONT_COMBINATIONS: ExtraFontComboDraft[] = [
  // ── 1. NEON & GLOW (16) ──────────────────────────────────────────────────
  {
    id: 'neon-arcade-84',
    name: 'Arcade 84',
    category: 'neon',
    cardBg: 'linear-gradient(135deg, #0c0424 0%, #190533 100%)',
    lines: [
      { text: 'INSERT COIN', fontFamily: 'Silkscreen', fontSize: 15, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#FDE047', glow: true },
      { text: 'LEVEL 84', fontFamily: 'Chakra Petch', fontSize: 40, fontWeight: '700', italic: true, uppercase: true, letterSpacing: 2, color: '#38BDF8', textShadow: '0 0 18px rgba(56,189,248,0.9)' },
    ],
  },
  {
    id: 'neon-tokyo-drift',
    name: 'Tokyo Drift',
    category: 'neon',
    cardBg: 'linear-gradient(160deg, #090314 0%, #2b0622 100%)',
    lines: [
      { text: 'Midnight', fontFamily: 'Yellowtail', fontSize: 34, fontWeight: 'normal', color: '#FDA4AF', textShadow: '0 0 16px rgba(244,63,94,0.9)' },
      { text: 'SHINJUKU', fontFamily: 'Barlow Condensed', fontSize: 38, fontWeight: '800', uppercase: true, letterSpacing: 5, color: '#FFFFFF', textShadow: '0 0 14px rgba(255,255,255,0.65)' },
    ],
  },
  {
    id: 'neon-voltage-club',
    name: 'Voltage Club',
    category: 'neon',
    cardBg: '#060c0e',
    lines: [
      { text: 'HIGH', fontFamily: 'Rampart One', fontSize: 36, fontWeight: 'normal', uppercase: true, color: '#22D3EE', textShadow: '0 0 16px rgba(34,211,238,0.85)' },
      { text: 'FREQUENCY ONLY', fontFamily: 'IBM Plex Mono', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#A3E635' },
    ],
  },
  {
    id: 'neon-ultraviolet',
    name: 'Ultraviolet Glow',
    category: 'neon',
    cardBg: 'linear-gradient(135deg, #160830 0%, #09090b 100%)',
    lines: [
      { text: 'LIVE SET', fontFamily: 'DM Mono', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#C084FC', bgPill: 'rgba(192,132,252,0.18)' },
      { text: 'UV NIGHTS', fontFamily: 'Unbounded', fontSize: 30, fontWeight: '900', uppercase: true, color: '#F5D0FE', textShadow: '0 0 22px rgba(217,70,239,0.95)' },
    ],
  },
  {
    id: 'neon-hyper-signal',
    name: 'Hyper Signal',
    category: 'neon',
    cardBg: '#050814',
    lines: [
      { text: 'SIGNAL', fontFamily: 'Chakra Petch', fontSize: 38, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#60A5FA', glow: true },
      { text: 'LOCKED · 04:20', fontFamily: 'Silkscreen', fontSize: 13, fontWeight: 'normal', uppercase: true, color: '#34D399' },
    ],
  },
  {
    id: 'neon-electric-peach',
    name: 'Electric Peach',
    category: 'neon',
    cardBg: 'linear-gradient(135deg, #240c18 0%, #12060e 100%)',
    lines: [
      { text: 'Sunset', fontFamily: 'Mr Dafoe', fontSize: 34, fontWeight: 'normal', color: '#FDBA74', textShadow: '0 0 18px rgba(251,146,60,0.9)' },
      { text: 'OVERDRIVE', fontFamily: 'Orbitron', fontSize: 28, fontWeight: '900', uppercase: true, letterSpacing: 3, color: '#FDF2F8', textShadow: '0 0 12px rgba(244,114,182,0.85)' },
    ],
  },
  {
    id: 'neon-laser-maze',
    name: 'Laser Maze',
    category: 'neon',
    cardBg: '#030712',
    lines: [
      { text: 'AFTER', fontFamily: 'Archivo Narrow', fontSize: 24, fontWeight: '700', uppercase: true, letterSpacing: 6, color: '#7DD3FC' },
      { text: 'HOURS', fontFamily: 'Rampart One', fontSize: 40, fontWeight: 'normal', uppercase: true, color: '#F472B6', textShadow: '0 0 20px rgba(244,114,182,0.9)' },
    ],
  },
  {
    id: 'neon-biolum',
    name: 'Bioluminescent',
    category: 'neon',
    cardBg: 'linear-gradient(180deg, #021a20 0%, #040d14 100%)',
    lines: [
      { text: 'Deep Sea', fontFamily: 'Instrument Serif', fontSize: 32, fontWeight: 'normal', italic: true, color: '#99F6E4', glow: true },
      { text: 'BIOGLOW LAB', fontFamily: 'IBM Plex Mono', fontSize: 13, fontWeight: '600', uppercase: true, letterSpacing: 3, color: '#2DD4BF' },
    ],
  },
  {
    id: 'neon-plasma-pop',
    name: 'Plasma Pop',
    category: 'neon',
    cardBg: '#0f0524',
    lines: [
      { text: 'BOOMBOX', fontFamily: 'Bungee', fontSize: 32, fontWeight: '900', uppercase: true, color: '#FDE047', textShadow: '0 0 14px rgba(250,204,21,0.85)' },
      { text: 'Stereo Sound', fontFamily: 'Yellowtail', fontSize: 26, fontWeight: 'normal', color: '#E879F9', glow: true },
    ],
  },
  {
    id: 'neon-synth-grid',
    name: 'Synth Grid',
    category: 'neon',
    cardBg: 'linear-gradient(135deg, #1b0736 0%, #07192f 100%)',
    lines: [
      { text: '1989', fontFamily: 'Silkscreen', fontSize: 18, fontWeight: '700', letterSpacing: 4, color: '#FB7185' },
      { text: 'DREAMWAVE', fontFamily: 'Barlow Condensed', fontSize: 36, fontWeight: '800', italic: true, uppercase: true, letterSpacing: 3, color: '#E0F2FE', textShadow: '0 0 18px rgba(56,189,248,0.85)' },
    ],
  },
  {
    id: 'neon-holo-room',
    name: 'Holo Room',
    category: 'neon',
    cardBg: '#080814',
    lines: [
      { text: 'ENTER THE', fontFamily: 'Space Mono', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#A5B4FC' },
      { text: 'PRISM', fontFamily: 'Syne', fontSize: 40, fontWeight: '900', uppercase: true, letterSpacing: 4, color: '#FFFFFF', strokeColor: '#22D3EE', strokeWidth: 1.5, textShadow: '0 0 20px rgba(34,211,238,0.85)' },
    ],
  },
  {
    id: 'neon-acid-rain',
    name: 'Acid Rain',
    category: 'neon',
    cardBg: '#071409',
    lines: [
      { text: 'WARNING', fontFamily: 'Chakra Petch', fontSize: 14, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#052E16', bgPill: '#A3E635' },
      { text: 'NEON ZONE', fontFamily: 'Russo One', fontSize: 34, fontWeight: '900', uppercase: true, color: '#ECFCCB', textShadow: '0 0 18px rgba(163,230,53,0.9)' },
    ],
  },
  {
    id: 'neon-crimson-wire',
    name: 'Crimson Wire',
    category: 'neon',
    cardBg: '#17040a',
    lines: [
      { text: 'NOIR', fontFamily: 'Gloock', fontSize: 38, fontWeight: 'normal', uppercase: true, letterSpacing: 3, color: '#FFE4E6', textShadow: '0 0 20px rgba(244,63,94,0.9)' },
      { text: 'CINEMA CLUB', fontFamily: 'Archivo Narrow', fontSize: 15, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#FB7185' },
    ],
  },
  {
    id: 'neon-vapor-bar',
    name: 'Vapor Lounge',
    category: 'neon',
    cardBg: 'linear-gradient(135deg, #210e3b 0%, #062a33 100%)',
    lines: [
      { text: 'Open Late', fontFamily: 'Pinyon Script', fontSize: 34, fontWeight: 'normal', color: '#F9A8D4', glow: true },
      { text: 'COCKTAIL BAR', fontFamily: 'Montserrat', fontSize: 16, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#67E8F9' },
    ],
  },
  {
    id: 'neon-electric-blue',
    name: 'Electric Cobalt',
    category: 'neon',
    cardBg: '#03081c',
    lines: [
      { text: 'SONIC', fontFamily: 'Unbounded', fontSize: 34, fontWeight: '900', uppercase: true, color: '#60A5FA', textShadow: '0 0 22px rgba(59,130,246,0.95)' },
      { text: 'FESTIVAL LIVE', fontFamily: 'DM Mono', fontSize: 13, fontWeight: '500', uppercase: true, letterSpacing: 3, color: '#E0F2FE' },
    ],
  },
  {
    id: 'neon-cyber-sushi',
    name: 'Neon Noodle',
    category: 'neon',
    cardBg: '#12081c',
    lines: [
      { text: '24H RAMEN', fontFamily: 'Silkscreen', fontSize: 14, fontWeight: '700', uppercase: true, color: '#FDE047', bgPill: 'rgba(250,204,21,0.16)' },
      { text: 'NIGHT MARKET', fontFamily: 'Barlow Condensed', fontSize: 34, fontWeight: '800', uppercase: true, letterSpacing: 2, color: '#F472B6', textShadow: '0 0 18px rgba(244,114,182,0.85)' },
    ],
  },

  // ── 2. LUXURY & GOLD (16) ────────────────────────────────────────────────
  {
    id: 'lux-maison-noir',
    name: 'Maison Noir',
    category: 'luxury',
    cardBg: '#0a0a0c',
    lines: [
      { text: 'Maison', fontFamily: 'Pinyon Script', fontSize: 36, fontWeight: 'normal', color: '#FCD34D' },
      { text: 'D’OR · PARIS', fontFamily: 'Cinzel', fontSize: 18, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#FEF3C7' },
    ],
  },
  {
    id: 'lux-ivory-atelier',
    name: 'Ivory Atelier',
    category: 'luxury',
    cardBg: '#f6f2ea',
    lines: [
      { text: 'ATELIER', fontFamily: 'Baskervville', fontSize: 32, fontWeight: 'normal', uppercase: true, letterSpacing: 5, color: '#1c1917' },
      { text: 'Bespoke Tailoring', fontFamily: 'Pinyon Script', fontSize: 26, fontWeight: 'normal', color: '#92400e' },
    ],
  },
  {
    id: 'lux-champagne-gala',
    name: 'Champagne Gala',
    category: 'luxury',
    cardBg: 'linear-gradient(160deg, #17140f 0%, #09090b 100%)',
    lines: [
      { text: 'ANNUAL GALA', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '600', uppercase: true, letterSpacing: 5, color: '#D4AF37' },
      { text: 'Gold Soirée', fontFamily: 'Gloock', fontSize: 36, fontWeight: 'normal', color: '#FEF3C7' },
    ],
  },
  {
    id: 'lux-velvet-reserve',
    name: 'Velvet Reserve',
    category: 'luxury',
    cardBg: '#1c0b12',
    lines: [
      { text: 'PRIVATE RESERVE', fontFamily: 'Archivo Narrow', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#FDA4AF' },
      { text: 'CHÂTEAU 1998', fontFamily: 'Cinzel Decorative', fontSize: 26, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#FFF1F2' },
    ],
  },
  {
    id: 'lux-obsidian-watch',
    name: 'Swiss Horology',
    category: 'luxury',
    cardBg: '#09090b',
    lines: [
      { text: 'CHRONOGRAPH', fontFamily: 'Space Grotesk', fontSize: 14, fontWeight: '700', uppercase: true, letterSpacing: 6, color: '#A1A1AA' },
      { text: 'GENÈVE', fontFamily: 'Baskervville', fontSize: 38, fontWeight: 'normal', uppercase: true, letterSpacing: 4, color: '#FAFAFA' },
    ],
  },
  {
    id: 'lux-silk-spa',
    name: 'Silk Spa',
    category: 'luxury',
    cardBg: '#efe9e1',
    lines: [
      { text: 'Sanctuary', fontFamily: 'Allura', fontSize: 38, fontWeight: 'normal', color: '#57534e' },
      { text: 'WELLNESS & SKIN', fontFamily: 'Manrope', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#78716c' },
    ],
  },
  {
    id: 'lux-emerald-estate',
    name: 'Emerald Estate',
    category: 'luxury',
    cardBg: '#06261d',
    lines: [
      { text: 'THE VERDANT', fontFamily: 'Cinzel', fontSize: 22, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#FDE68A' },
      { text: 'Manor Residences', fontFamily: 'Baskervville', fontSize: 20, fontWeight: 'normal', italic: true, color: '#D1FAE5' },
    ],
  },
  {
    id: 'lux-marble-scent',
    name: 'Marble Fragrance',
    category: 'luxury',
    cardBg: '#fafaf9',
    lines: [
      { text: 'EAU DE PARFUM', fontFamily: 'DM Mono', fontSize: 11, fontWeight: '500', uppercase: true, letterSpacing: 4, color: '#78716c' },
      { text: 'SOLSTICE', fontFamily: 'Gloock', fontSize: 38, fontWeight: 'normal', uppercase: true, letterSpacing: 2, color: '#0c0a09' },
    ],
  },
  {
    id: 'lux-royal-jewels',
    name: 'Royal Jewels',
    category: 'luxury',
    cardBg: '#0d0c1d',
    lines: [
      { text: 'Heritage', fontFamily: 'Pinyon Script', fontSize: 36, fontWeight: 'normal', color: '#FDE047' },
      { text: 'FINE JEWELRY', fontFamily: 'Barlow Condensed', fontSize: 22, fontWeight: '600', uppercase: true, letterSpacing: 6, color: '#E2E8F0' },
    ],
  },
  {
    id: 'lux-espresso-club',
    name: 'Espresso Salon',
    category: 'luxury',
    cardBg: '#211510',
    lines: [
      { text: 'ARTISAN ROAST', fontFamily: 'Space Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#FDBA74' },
      { text: 'Roastery', fontFamily: 'Instrument Serif', fontSize: 40, fontWeight: 'normal', italic: true, color: '#FFF7ED' },
    ],
  },
  {
    id: 'lux-haute-couture',
    name: 'Haute Couture',
    category: 'luxury',
    cardBg: '#121214',
    lines: [
      { text: 'AUTUMN / WINTER', fontFamily: 'Archivo Narrow', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 6, color: '#D4D4D8' },
      { text: 'COUTURE', fontFamily: 'Bodoni Moda', fontSize: 34, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#FFFFFF', underline: true },
    ],
  },
  {
    id: 'lux-rose-gold',
    name: 'Rose Gold',
    category: 'luxury',
    cardBg: '#2b191d',
    lines: [
      { text: 'Aurelia', fontFamily: 'Alex Brush', fontSize: 40, fontWeight: 'normal', color: '#FECDD3' },
      { text: 'BRIDAL HOUSE', fontFamily: 'Cinzel', fontSize: 14, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#FDE68A' },
    ],
  },
  {
    id: 'lux-private-jet',
    name: 'Private Aviation',
    category: 'luxury',
    cardBg: 'linear-gradient(135deg, #0b132b 0%, #09090b 100%)',
    lines: [
      { text: 'AERO ONE', fontFamily: 'Unbounded', fontSize: 28, fontWeight: '800', uppercase: true, letterSpacing: 3, color: '#F8FAFC' },
      { text: 'FIRST CLASS CHARTER', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '600', uppercase: true, letterSpacing: 3, color: '#93C5FD' },
    ],
  },
  {
    id: 'lux-gallery-noir',
    name: 'Gallery Monograph',
    category: 'luxury',
    cardBg: '#e7e5e4',
    lines: [
      { text: 'NO. 09', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#57534e' },
      { text: 'Sculpture', fontFamily: 'Baskervville', fontSize: 36, fontWeight: 'normal', italic: true, color: '#1c1917' },
    ],
  },
  {
    id: 'lux-velour-lounge',
    name: 'Velour Suite',
    category: 'luxury',
    cardBg: '#1e1026',
    lines: [
      { text: 'MEMBER ACCESS', fontFamily: 'Plus Jakarta Sans', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#E9D5FF' },
      { text: 'THE VELOUR', fontFamily: 'Gloock', fontSize: 32, fontWeight: 'normal', uppercase: true, letterSpacing: 2, color: '#FEF3C7' },
    ],
  },
  {
    id: 'lux-gold-monogram',
    name: 'Gold Monogram',
    category: 'luxury',
    cardBg: '#09090b',
    lines: [
      { text: 'EST. 1924', fontFamily: 'DM Mono', fontSize: 11, fontWeight: '500', uppercase: true, letterSpacing: 4, color: '#D97706' },
      { text: 'Sovereign', fontFamily: 'Cormorant Garamond', fontSize: 40, fontWeight: '700', italic: true, color: '#FDE68A' },
    ],
  },

  // ── 3. EDITORIAL & MAGAZINE (16) ─────────────────────────────────────────
  {
    id: 'ed-sunday-review',
    name: 'Sunday Review',
    category: 'editorial',
    cardBg: '#f4f1ea',
    lines: [
      { text: 'THE SUNDAY REVIEW', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#b91c1c', underline: true },
      { text: 'New Architecture', fontFamily: 'Gloock', fontSize: 30, fontWeight: 'normal', color: '#18181b' },
    ],
  },
  {
    id: 'ed-issue-seven',
    name: 'Issue Seven',
    category: 'editorial',
    cardBg: '#ffffff',
    lines: [
      { text: 'ISSUE 07', fontFamily: 'Barlow Condensed', fontSize: 18, fontWeight: '800', uppercase: true, letterSpacing: 4, color: '#ffffff', bgPill: '#09090b' },
      { text: 'Quiet Design', fontFamily: 'Baskervville', fontSize: 34, fontWeight: 'normal', italic: true, color: '#09090b' },
    ],
  },
  {
    id: 'ed-modern-press',
    name: 'Modern Press',
    category: 'editorial',
    cardBg: '#ece8e1',
    lines: [
      { text: 'CULTURE', fontFamily: 'Archivo Narrow', fontSize: 38, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#18181b' },
      { text: 'Notes on Visual Craft', fontFamily: 'Instrument Serif', fontSize: 22, fontWeight: 'normal', italic: true, color: '#52525b' },
    ],
  },
  {
    id: 'ed-monograph-vol',
    name: 'Monograph Vol',
    category: 'editorial',
    cardBg: '#111113',
    lines: [
      { text: 'VOLUME IV', fontFamily: 'DM Mono', fontSize: 12, fontWeight: '500', uppercase: true, letterSpacing: 4, color: '#a1a1aa' },
      { text: 'LIGHT & FORM', fontFamily: 'Fraunces', fontSize: 32, fontWeight: '700', uppercase: true, color: '#fafaf9' },
    ],
  },
  {
    id: 'ed-broadsheet',
    name: 'Broadsheet',
    category: 'editorial',
    cardBg: '#faf9f6',
    lines: [
      { text: 'Special Report', fontFamily: 'Baskervville', fontSize: 28, fontWeight: 'normal', italic: true, color: '#18181b' },
      { text: 'FUTURE CITIES', fontFamily: 'Oswald', fontSize: 30, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#1d4ed8' },
    ],
  },
  {
    id: 'ed-poetry-index',
    name: 'Poetry Index',
    category: 'editorial',
    cardBg: '#f5efe6',
    lines: [
      { text: 'Chapter One', fontFamily: 'Pinyon Script', fontSize: 32, fontWeight: 'normal', color: '#7c2d12' },
      { text: 'STILL MORNINGS', fontFamily: 'Lora', fontSize: 18, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#292524' },
    ],
  },
  {
    id: 'ed-photo-essay',
    name: 'Photo Essay',
    category: 'editorial',
    cardBg: '#18181b',
    lines: [
      { text: 'DISPATCH · 2026', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '600', uppercase: true, letterSpacing: 3, color: '#fbbf24' },
      { text: 'Coastal Roads', fontFamily: 'Gloock', fontSize: 32, fontWeight: 'normal', color: '#f4f4f5' },
    ],
  },
  {
    id: 'ed-kinfolk-calm',
    name: 'Slow Living',
    category: 'editorial',
    cardBg: '#efece6',
    lines: [
      { text: 'SLOW', fontFamily: 'Baskervville', fontSize: 36, fontWeight: 'normal', uppercase: true, letterSpacing: 6, color: '#292524' },
      { text: 'LIVING QUARTERLY', fontFamily: 'Work Sans', fontSize: 11, fontWeight: '600', uppercase: true, letterSpacing: 4, color: '#78716c' },
    ],
  },
  {
    id: 'ed-film-journal',
    name: 'Film Journal',
    category: 'editorial',
    cardBg: '#09090b',
    lines: [
      { text: '35MM', fontFamily: 'Barlow Condensed', fontSize: 16, fontWeight: '800', uppercase: true, letterSpacing: 4, color: '#09090b', bgPill: '#f4f4f5' },
      { text: 'Cinema Notes', fontFamily: 'Instrument Serif', fontSize: 34, fontWeight: 'normal', italic: true, color: '#e4e4e7' },
    ],
  },
  {
    id: 'ed-art-quarterly',
    name: 'Art Quarterly',
    category: 'editorial',
    cardBg: '#fefce8',
    lines: [
      { text: 'THE STUDIO', fontFamily: 'Gloock', fontSize: 30, fontWeight: 'normal', uppercase: true, letterSpacing: 1, color: '#0f172a' },
      { text: 'Interviews & Essays', fontFamily: 'EB Garamond', fontSize: 20, fontWeight: 'normal', italic: true, color: '#475569' },
    ],
  },
  {
    id: 'ed-design-annual',
    name: 'Design Annual',
    category: 'editorial',
    cardBg: '#0f172a',
    lines: [
      { text: 'ANNUAL 26', fontFamily: 'Archivo Narrow', fontSize: 14, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#38bdf8' },
      { text: 'Typographica', fontFamily: 'Playfair Display', fontSize: 30, fontWeight: '700', italic: true, color: '#f8fafc' },
    ],
  },
  {
    id: 'ed-food-letter',
    name: 'Table & Hearth',
    category: 'editorial',
    cardBg: '#fff7ed',
    lines: [
      { text: 'SEASONAL MENU', fontFamily: 'DM Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#c2410c' },
      { text: 'Wild Honey', fontFamily: 'Fraunces', fontSize: 34, fontWeight: '700', italic: true, color: '#431407' },
    ],
  },
  {
    id: 'ed-travel-guide',
    name: 'City Dossier',
    category: 'editorial',
    cardBg: '#f1f5f9',
    lines: [
      { text: 'LISBON', fontFamily: 'Ultra', fontSize: 32, fontWeight: 'normal', uppercase: true, color: '#0f172a' },
      { text: '48-Hour Field Guide', fontFamily: 'Baskervville', fontSize: 18, fontWeight: 'normal', italic: true, color: '#334155' },
    ],
  },
  {
    id: 'ed-archive-index',
    name: 'Archive Index',
    category: 'editorial',
    cardBg: '#1c1917',
    lines: [
      { text: 'CATALOGUE RAISONNÉ', fontFamily: 'IBM Plex Mono', fontSize: 10, fontWeight: '600', uppercase: true, letterSpacing: 3, color: '#d6d3d1' },
      { text: 'Works 1990–2026', fontFamily: 'Source Serif 4', fontSize: 26, fontWeight: '700', color: '#fafaf9' },
    ],
  },
  {
    id: 'ed-manifesto-col',
    name: 'Manifesto Column',
    category: 'editorial',
    cardBg: '#fafaf9',
    lines: [
      { text: 'OPINION', fontFamily: 'Barlow Condensed', fontSize: 14, fontWeight: '800', uppercase: true, letterSpacing: 4, color: '#dc2626', underline: true },
      { text: 'Why Craft Wins', fontFamily: 'Gloock', fontSize: 28, fontWeight: 'normal', color: '#09090b' },
    ],
  },
  {
    id: 'ed-lookbook-fall',
    name: 'Lookbook Fall',
    category: 'editorial',
    cardBg: '#d6d3d1',
    lines: [
      { text: 'LOOKBOOK', fontFamily: 'Epilogue', fontSize: 28, fontWeight: '800', uppercase: true, letterSpacing: 3, color: '#1c1917' },
      { text: 'Autumn Silhouettes', fontFamily: 'Baskervville', fontSize: 19, fontWeight: 'normal', italic: true, color: '#44403c' },
    ],
  },

  // ── 4. RETRO & VINTAGE (16) ──────────────────────────────────────────────
  {
    id: 'retro-vinyl-72',
    name: 'Vinyl 72',
    category: 'retro',
    cardBg: '#fef3c7',
    lines: [
      { text: 'Groove', fontFamily: 'Shrikhand', fontSize: 38, fontWeight: 'normal', color: '#c2410c', textShadow: '2px 2px 0 #431407' },
      { text: 'STEREO LP · 1972', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#431407' },
    ],
  },
  {
    id: 'retro-diner-sign',
    name: 'Midnight Diner',
    category: 'retro',
    cardBg: '#7f1d1d',
    lines: [
      { text: 'Open Daily', fontFamily: 'Yellowtail', fontSize: 34, fontWeight: 'normal', color: '#fef08a', textShadow: '2px 2px 0 #450a0a' },
      { text: 'SHAKES & FRIES', fontFamily: 'Ultra', fontSize: 19, fontWeight: 'normal', uppercase: true, color: '#fff7ed' },
    ],
  },
  {
    id: 'retro-surf-club',
    name: 'Surf Club 68',
    category: 'retro',
    cardBg: '#0e7490',
    lines: [
      { text: 'MALIBU', fontFamily: 'Shrikhand', fontSize: 36, fontWeight: 'normal', uppercase: true, color: '#fef9c3', textShadow: '3px 3px 0 #164e63' },
      { text: 'PACIFIC SURF CLUB', fontFamily: 'Barlow Condensed', fontSize: 16, fontWeight: '800', uppercase: true, letterSpacing: 4, color: '#ecfeff' },
    ],
  },
  {
    id: 'retro-8bit-quest',
    name: '8-Bit Quest',
    category: 'retro',
    cardBg: '#1e1b4b',
    lines: [
      { text: 'PLAYER ONE', fontFamily: 'Silkscreen', fontSize: 16, fontWeight: '700', uppercase: true, color: '#fde047' },
      { text: 'START GAME', fontFamily: 'Press Start 2P', fontSize: 18, fontWeight: 'normal', uppercase: true, color: '#4ade80', textShadow: '2px 2px 0 #052e16' },
    ],
  },
  {
    id: 'retro-disco-fever',
    name: 'Disco Fever',
    category: 'retro',
    cardBg: 'linear-gradient(135deg, #4c1d95 0%, #9d174d 100%)',
    lines: [
      { text: 'Saturday', fontFamily: 'Yellowtail', fontSize: 30, fontWeight: 'normal', color: '#fde047' },
      { text: 'DISCO', fontFamily: 'Rampart One', fontSize: 40, fontWeight: 'normal', uppercase: true, color: '#fdf2f8' },
    ],
  },
  {
    id: 'retro-motel-key',
    name: 'Desert Motel',
    category: 'retro',
    cardBg: '#ea580c',
    lines: [
      { text: 'ROUTE 66', fontFamily: 'Ultra', fontSize: 28, fontWeight: 'normal', uppercase: true, color: '#fef3c7', textShadow: '2px 2px 0 #431407' },
      { text: 'VACANCY TONIGHT', fontFamily: 'Archivo Narrow', fontSize: 15, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#431407' },
    ],
  },
  {
    id: 'retro-cassette-mix',
    name: 'Cassette Mix',
    category: 'retro',
    cardBg: '#18181b',
    lines: [
      { text: 'SIDE A · 90 MIN', fontFamily: 'DM Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#18181b', bgPill: '#fbbf24' },
      { text: 'Mixtape', fontFamily: 'Shrikhand', fontSize: 36, fontWeight: 'normal', color: '#f4f4f5' },
    ],
  },
  {
    id: 'retro-roller-rink',
    name: 'Roller Rink',
    category: 'retro',
    cardBg: '#155e75',
    lines: [
      { text: 'BOOGIE', fontFamily: 'Shrikhand', fontSize: 36, fontWeight: 'normal', uppercase: true, color: '#fda4af', textShadow: '2px 2px 0 #083344' },
      { text: 'SKATE NIGHT', fontFamily: 'Righteous', fontSize: 20, fontWeight: '900', uppercase: true, letterSpacing: 2, color: '#fef08a' },
    ],
  },
  {
    id: 'retro-vhs-tracking',
    name: 'VHS Tracking',
    category: 'retro',
    cardBg: '#09090b',
    lines: [
      { text: 'PLAY ▶ SP', fontFamily: 'Silkscreen', fontSize: 14, fontWeight: 'normal', uppercase: true, color: '#4ade80' },
      { text: 'REWIND 94', fontFamily: 'Chakra Petch', fontSize: 32, fontWeight: '700', italic: true, uppercase: true, color: '#f8fafc', textShadow: '-2px 0 0 #00f5ff, 2px 0 0 #ff2e63' },
    ],
  },
  {
    id: 'retro-bowling-club',
    name: 'Bowling Alley',
    category: 'retro',
    cardBg: '#ffedd5',
    lines: [
      { text: 'Strike Zone', fontFamily: 'Yellowtail', fontSize: 32, fontWeight: 'normal', color: '#dc2626' },
      { text: 'EST. 1959', fontFamily: 'Ultra', fontSize: 20, fontWeight: 'normal', uppercase: true, color: '#1c1917' },
    ],
  },
  {
    id: 'retro-coffee-tin',
    name: 'Vintage Tin',
    category: 'retro',
    cardBg: '#365314',
    lines: [
      { text: 'FINEST QUALITY', fontFamily: 'Barlow Condensed', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#fef08a' },
      { text: 'ROASTED', fontFamily: 'Ultra', fontSize: 30, fontWeight: 'normal', uppercase: true, color: '#fffbeb', textShadow: '2px 2px 0 #1a2e05' },
    ],
  },
  {
    id: 'retro-sunbelt',
    name: 'Sunbelt 78',
    category: 'retro',
    cardBg: '#fde68a',
    lines: [
      { text: 'CANYON', fontFamily: 'Righteous', fontSize: 34, fontWeight: '900', uppercase: true, color: '#c2410c', textShadow: '2px 2px 0 #78350f' },
      { text: 'Desert Sessions', fontFamily: 'Shrikhand', fontSize: 20, fontWeight: 'normal', color: '#451a03' },
    ],
  },
  {
    id: 'retro-radio-fm',
    name: 'Stereo FM',
    category: 'retro',
    cardBg: '#1e293b',
    lines: [
      { text: '104.7 FM', fontFamily: 'IBM Plex Mono', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#0f172a', bgPill: '#38bdf8' },
      { text: 'CLASSIC HITS', fontFamily: 'Barlow Condensed', fontSize: 34, fontWeight: '800', uppercase: true, letterSpacing: 2, color: '#f8fafc' },
    ],
  },
  {
    id: 'retro-baseball-card',
    name: 'Pennant 64',
    category: 'retro',
    cardBg: '#1d4ed8',
    lines: [
      { text: 'All-Stars', fontFamily: 'Lobster', fontSize: 34, fontWeight: 'normal', color: '#fde047', textShadow: '2px 2px 0 #1e3a8a' },
      { text: 'CHAMPIONSHIP', fontFamily: 'Archivo Narrow', fontSize: 18, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#ffffff' },
    ],
  },
  {
    id: 'retro-jukebox-gold',
    name: 'Jukebox Gold',
    category: 'retro',
    cardBg: '#450a0a',
    lines: [
      { text: 'JUKEBOX', fontFamily: 'Rampart One', fontSize: 34, fontWeight: 'normal', uppercase: true, color: '#fde047' },
      { text: 'Rock & Soul Night', fontFamily: 'Yellowtail', fontSize: 22, fontWeight: 'normal', color: '#fecdd3' },
    ],
  },
  {
    id: 'retro-polaroid-era',
    name: 'Instant Film',
    category: 'retro',
    cardBg: '#f5f5f4',
    lines: [
      { text: 'Summer 97', fontFamily: 'Mr Dafoe', fontSize: 34, fontWeight: 'normal', color: '#be123c' },
      { text: 'COLOR FILM 400', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#44403c' },
    ],
  },

  // ── 5. SOCIAL & CREATOR (16) ─────────────────────────────────────────────
  {
    id: 'soc-viral-hook',
    name: 'Viral Hook',
    category: 'social',
    cardBg: '#09090b',
    lines: [
      { text: 'WAIT FOR IT', fontFamily: 'Barlow Condensed', fontSize: 16, fontWeight: '800', uppercase: true, letterSpacing: 3, color: '#09090b', bgPill: '#fde047' },
      { text: 'GAME CHANGER', fontFamily: 'Archivo Black', fontSize: 28, fontWeight: '900', uppercase: true, color: '#ffffff' },
    ],
  },
  {
    id: 'soc-daily-vlog',
    name: 'Daily Vlog',
    category: 'social',
    cardBg: '#fff1f2',
    lines: [
      { text: 'Come with me', fontFamily: 'Yellowtail', fontSize: 30, fontWeight: 'normal', color: '#e11d48' },
      { text: 'DAY IN MY LIFE', fontFamily: 'Barlow Condensed', fontSize: 24, fontWeight: '800', uppercase: true, letterSpacing: 3, color: '#1c1917' },
    ],
  },
  {
    id: 'soc-podcast-drop',
    name: 'Podcast Drop',
    category: 'social',
    cardBg: '#1e1b4b',
    lines: [
      { text: 'NEW EPISODE', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#a5b4fc', bgPill: 'rgba(165,180,252,0.18)' },
      { text: 'LET’S TALK', fontFamily: 'Unbounded', fontSize: 28, fontWeight: '900', uppercase: true, color: '#ffffff' },
    ],
  },
  {
    id: 'soc-unboxing',
    name: 'Unboxing Reel',
    category: 'social',
    cardBg: '#fef9c3',
    lines: [
      { text: 'FIRST LOOK', fontFamily: 'Archivo Narrow', fontSize: 15, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#18181b', underline: true },
      { text: 'UNBOXING', fontFamily: 'Shrikhand', fontSize: 30, fontWeight: 'normal', uppercase: true, color: '#b45309' },
    ],
  },
  {
    id: 'soc-grwm-soft',
    name: 'Get Ready With Me',
    category: 'social',
    cardBg: '#fdf2f8',
    lines: [
      { text: 'GRWM', fontFamily: 'Gloock', fontSize: 36, fontWeight: 'normal', uppercase: true, color: '#831843' },
      { text: 'morning edition', fontFamily: 'Pinyon Script', fontSize: 24, fontWeight: 'normal', color: '#db2777' },
    ],
  },
  {
    id: 'soc-youtube-tutorial',
    name: 'How To Guide',
    category: 'social',
    cardBg: '#0f172a',
    lines: [
      { text: 'HOW TO', fontFamily: 'Chakra Petch', fontSize: 20, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#38bdf8' },
      { text: 'BUILD IN 10M', fontFamily: 'Oswald', fontSize: 32, fontWeight: '700', uppercase: true, color: '#ffffff' },
    ],
  },
  {
    id: 'soc-creator-tip',
    name: 'Creator Tip',
    category: 'social',
    cardBg: '#ecfdf5',
    lines: [
      { text: 'PRO TIP #12', fontFamily: 'Silkscreen', fontSize: 12, fontWeight: '700', uppercase: true, color: '#065f46' },
      { text: 'Save This Post', fontFamily: 'Bricolage Grotesque', fontSize: 26, fontWeight: '800', color: '#022c22' },
    ],
  },
  {
    id: 'soc-qa-box',
    name: 'Ask Me Anything',
    category: 'social',
    cardBg: 'linear-gradient(135deg, #4f46e5 0%, #9333ea 100%)',
    lines: [
      { text: 'Q&A LIVE', fontFamily: 'Unbounded', fontSize: 28, fontWeight: '900', uppercase: true, color: '#ffffff' },
      { text: 'Drop your questions', fontFamily: 'Plus Jakarta Sans', fontSize: 14, fontWeight: '600', color: '#e0e7ff' },
    ],
  },
  {
    id: 'soc-swipe-carousel',
    name: 'Carousel Cover',
    category: 'social',
    cardBg: '#18181b',
    lines: [
      { text: '5 SECRETS', fontFamily: 'Barlow Condensed', fontSize: 38, fontWeight: '800', uppercase: true, color: '#fbbf24' },
      { text: 'SWIPE TO LEARN →', fontFamily: 'DM Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#d4d4d8' },
    ],
  },
  {
    id: 'soc-milestone',
    name: 'Milestone Thanks',
    category: 'social',
    cardBg: '#7c2d12',
    lines: [
      { text: 'Thank You', fontFamily: 'Allura', fontSize: 36, fontWeight: 'normal', color: '#fef3c7' },
      { text: '100K COMMUNITY', fontFamily: 'Archivo Narrow', fontSize: 20, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#fed7aa' },
    ],
  },
  {
    id: 'soc-weekend-recap',
    name: 'Photo Dump',
    category: 'social',
    cardBg: '#e7e5e4',
    lines: [
      { text: 'WEEKEND', fontFamily: 'Baskervville', fontSize: 30, fontWeight: 'normal', uppercase: true, letterSpacing: 4, color: '#1c1917' },
      { text: 'photo dump', fontFamily: 'Caveat', fontSize: 28, fontWeight: '700', color: '#b45309' },
    ],
  },
  {
    id: 'soc-live-stream',
    name: 'Going Live',
    category: 'social',
    cardBg: '#111827',
    lines: [
      { text: '● LIVE NOW', fontFamily: 'IBM Plex Mono', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#ffffff', bgPill: '#dc2626' },
      { text: 'JOIN STREAM', fontFamily: 'Chakra Petch', fontSize: 30, fontWeight: '700', uppercase: true, color: '#f9fafb' },
    ],
  },
  {
    id: 'soc-link-bio',
    name: 'Link In Bio',
    category: 'social',
    cardBg: '#0c4a6e',
    lines: [
      { text: 'TAP THE LINK', fontFamily: 'Barlow Condensed', fontSize: 28, fontWeight: '800', uppercase: true, letterSpacing: 2, color: '#ffffff' },
      { text: 'Free Template Pack', fontFamily: 'Yellowtail', fontSize: 24, fontWeight: 'normal', color: '#bae6fd' },
    ],
  },
  {
    id: 'soc-behind-scenes',
    name: 'Behind The Scenes',
    category: 'social',
    cardBg: '#27272a',
    lines: [
      { text: 'BTS · REEL', fontFamily: 'Silkscreen', fontSize: 12, fontWeight: '700', uppercase: true, color: '#f472b6' },
      { text: 'Studio Life', fontFamily: 'Instrument Serif', fontSize: 34, fontWeight: 'normal', italic: true, color: '#fafafa' },
    ],
  },
  {
    id: 'soc-unfiltered',
    name: 'Unfiltered Take',
    category: 'social',
    cardBg: '#facc15',
    lines: [
      { text: 'HOT TAKE', fontFamily: 'Archivo Black', fontSize: 32, fontWeight: '900', uppercase: true, color: '#09090b' },
      { text: 'read the caption', fontFamily: 'IBM Plex Mono', fontSize: 12, fontWeight: '700', color: '#27272a' },
    ],
  },
  {
    id: 'soc-subscribe',
    name: 'Subscribe Alert',
    category: 'social',
    cardBg: '#1c1917',
    lines: [
      { text: 'Don’t Miss Out', fontFamily: 'Satisfy', fontSize: 28, fontWeight: 'normal', color: '#fde047' },
      { text: 'SUBSCRIBE', fontFamily: 'Bungee', fontSize: 28, fontWeight: '900', uppercase: true, color: '#ffffff', bgPill: '#ef4444' },
    ],
  },

  // ── 6. ECOMMERCE & SHOP (16) ─────────────────────────────────────────────
  {
    id: 'shop-flash-deal',
    name: 'Flash Deal 48H',
    category: 'ecommerce',
    cardBg: '#dc2626',
    lines: [
      { text: 'FLASH SALE', fontFamily: 'Barlow Condensed', fontSize: 36, fontWeight: '800', uppercase: true, letterSpacing: 2, color: '#ffffff' },
      { text: '48 HOURS ONLY', fontFamily: 'IBM Plex Mono', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#fef08a' },
    ],
  },
  {
    id: 'shop-new-arrivals',
    name: 'New Arrivals',
    category: 'ecommerce',
    cardBg: '#f8fafc',
    lines: [
      { text: 'JUST LANDED', fontFamily: 'Archivo Narrow', fontSize: 14, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#0284c7' },
      { text: 'New Arrivals', fontFamily: 'Gloock', fontSize: 30, fontWeight: 'normal', color: '#0f172a' },
    ],
  },
  {
    id: 'shop-bestseller',
    name: 'Bestseller Stamp',
    category: 'ecommerce',
    cardBg: '#09090b',
    lines: [
      { text: '★ BESTSELLER', fontFamily: 'DM Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#09090b', bgPill: '#fde047' },
      { text: 'BACK IN STOCK', fontFamily: 'Oswald', fontSize: 28, fontWeight: '700', uppercase: true, color: '#ffffff' },
    ],
  },
  {
    id: 'shop-bundle-save',
    name: 'Bundle & Save',
    category: 'ecommerce',
    cardBg: '#ecfdf5',
    lines: [
      { text: 'BUNDLE & SAVE', fontFamily: 'Bricolage Grotesque', fontSize: 24, fontWeight: '800', uppercase: true, color: '#064e3b' },
      { text: 'Up to 30% off', fontFamily: 'Yellowtail', fontSize: 28, fontWeight: 'normal', color: '#059669' },
    ],
  },
  {
    id: 'shop-summer-drop',
    name: 'Summer Drop',
    category: 'ecommerce',
    cardBg: '#ffedd5',
    lines: [
      { text: 'Summer', fontFamily: 'Shrikhand', fontSize: 34, fontWeight: 'normal', color: '#ea580c' },
      { text: 'CAPSULE DROP', fontFamily: 'Space Grotesk', fontSize: 15, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#431407' },
    ],
  },
  {
    id: 'shop-free-ship',
    name: 'Free Shipping',
    category: 'ecommerce',
    cardBg: '#1e3a8a',
    lines: [
      { text: 'FREE SHIPPING', fontFamily: 'Barlow Condensed', fontSize: 32, fontWeight: '800', uppercase: true, letterSpacing: 2, color: '#fef08a' },
      { text: 'ON ORDERS OVER $50', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '600', uppercase: true, letterSpacing: 2, color: '#dbeafe' },
    ],
  },
  {
    id: 'shop-midnight-drop',
    name: 'Midnight Drop',
    category: 'ecommerce',
    cardBg: '#09090b',
    lines: [
      { text: '00:00 EST', fontFamily: 'Silkscreen', fontSize: 13, fontWeight: '700', color: '#f472b6' },
      { text: 'LIMITED RUN', fontFamily: 'Unbounded', fontSize: 24, fontWeight: '900', uppercase: true, color: '#ffffff' },
    ],
  },
  {
    id: 'shop-gift-guide',
    name: 'Holiday Gift Guide',
    category: 'ecommerce',
    cardBg: '#7f1d1d',
    lines: [
      { text: 'Gift Guide', fontFamily: 'Pinyon Script', fontSize: 36, fontWeight: 'normal', color: '#fde68a' },
      { text: 'FOR EVERYONE', fontFamily: 'Cinzel', fontSize: 14, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#fef2f2' },
    ],
  },
  {
    id: 'shop-clearance',
    name: 'Final Clearance',
    category: 'ecommerce',
    cardBg: '#facc15',
    lines: [
      { text: 'CLEARANCE', fontFamily: 'Ultra', fontSize: 26, fontWeight: 'normal', uppercase: true, color: '#09090b' },
      { text: 'LAST CHANCE · -60%', fontFamily: 'Archivo Narrow', fontSize: 15, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#b91c1c' },
    ],
  },
  {
    id: 'shop-clean-beauty',
    name: 'Clean Beauty',
    category: 'ecommerce',
    cardBg: '#faf5ff',
    lines: [
      { text: 'Pure Glow', fontFamily: 'Instrument Serif', fontSize: 34, fontWeight: 'normal', italic: true, color: '#581c87' },
      { text: 'SKINCARE SET', fontFamily: 'Manrope', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#7e22ce' },
    ],
  },
  {
    id: 'shop-streetwear',
    name: 'Streetwear Tag',
    category: 'ecommerce',
    cardBg: '#18181b',
    lines: [
      { text: 'DROP 004', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#a1a1aa' },
      { text: 'HEAVYWEIGHT', fontFamily: 'Barlow Condensed', fontSize: 34, fontWeight: '800', uppercase: true, letterSpacing: 2, color: '#f4f4f5', underline: true },
    ],
  },
  {
    id: 'shop-cyber-monday',
    name: 'Cyber Deal',
    category: 'ecommerce',
    cardBg: '#020617',
    lines: [
      { text: 'CYBER WEEK', fontFamily: 'Chakra Petch', fontSize: 28, fontWeight: '700', italic: true, uppercase: true, color: '#22d3ee', glow: true },
      { text: 'CODE: PIXEL40', fontFamily: 'Silkscreen', fontSize: 13, fontWeight: '700', uppercase: true, color: '#fde047' },
    ],
  },
  {
    id: 'shop-vip-early',
    name: 'VIP Early Access',
    category: 'ecommerce',
    cardBg: '#1c1917',
    lines: [
      { text: 'VIP ACCESS', fontFamily: 'Cinzel', fontSize: 18, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#f59e0b' },
      { text: 'Shop Before All', fontFamily: 'Baskervville', fontSize: 24, fontWeight: 'normal', italic: true, color: '#fafaf9' },
    ],
  },
  {
    id: 'shop-restock',
    name: 'Restock Alert',
    category: 'ecommerce',
    cardBg: '#e0f2fe',
    lines: [
      { text: 'RESTOCKED', fontFamily: 'Archivo Black', fontSize: 28, fontWeight: '900', uppercase: true, color: '#0c4a6e' },
      { text: 'your favorite is back', fontFamily: 'Quicksand', fontSize: 14, fontWeight: '700', color: '#0284c7' },
    ],
  },
  {
    id: 'shop-preorder',
    name: 'Pre-Order Open',
    category: 'ecommerce',
    cardBg: '#312e81',
    lines: [
      { text: 'PRE-ORDER', fontFamily: 'Unbounded', fontSize: 26, fontWeight: '800', uppercase: true, color: '#e0e7ff' },
      { text: 'SHIPS WORLDWIDE', fontFamily: 'DM Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#a5b4fc' },
    ],
  },
  {
    id: 'shop-handmade',
    name: 'Small Batch',
    category: 'ecommerce',
    cardBg: '#f5f0e6',
    lines: [
      { text: 'Small Batch', fontFamily: 'Lobster', fontSize: 32, fontWeight: 'normal', color: '#78350f' },
      { text: 'HANDMADE GOODS', fontFamily: 'Archivo Narrow', fontSize: 14, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#44403c' },
    ],
  },

  // ── 7. EVENTS & INVITES (16) ─────────────────────────────────────────────
  {
    id: 'ev-save-date',
    name: 'Save The Date',
    category: 'events',
    cardBg: '#faf7f2',
    lines: [
      { text: 'Save the Date', fontFamily: 'Pinyon Script', fontSize: 36, fontWeight: 'normal', color: '#78350f' },
      { text: 'OCTOBER 18 · 2026', fontFamily: 'Baskervville', fontSize: 14, fontWeight: 'normal', uppercase: true, letterSpacing: 4, color: '#292524' },
    ],
  },
  {
    id: 'ev-summit-26',
    name: 'Design Summit',
    category: 'events',
    cardBg: '#09090b',
    lines: [
      { text: 'GLOBAL SUMMIT', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#38bdf8' },
      { text: 'FUTURE 2026', fontFamily: 'Unbounded', fontSize: 28, fontWeight: '900', uppercase: true, color: '#ffffff' },
    ],
  },
  {
    id: 'ev-rooftop-party',
    name: 'Rooftop Party',
    category: 'events',
    cardBg: 'linear-gradient(135deg, #c2410c 0%, #7c2d12 100%)',
    lines: [
      { text: 'ROOFTOP', fontFamily: 'Barlow Condensed', fontSize: 38, fontWeight: '800', uppercase: true, letterSpacing: 3, color: '#fef08a' },
      { text: 'Sunset Sessions', fontFamily: 'Yellowtail', fontSize: 24, fontWeight: 'normal', color: '#ffedd5' },
    ],
  },
  {
    id: 'ev-jazz-night',
    name: 'Blue Note Jazz',
    category: 'events',
    cardBg: '#0b192f',
    lines: [
      { text: 'Live Jazz', fontFamily: 'Instrument Serif', fontSize: 36, fontWeight: 'normal', italic: true, color: '#fde68a' },
      { text: 'EVERY FRIDAY · 9PM', fontFamily: 'DM Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#93c5fd' },
    ],
  },
  {
    id: 'ev-open-mic',
    name: 'Open Mic',
    category: 'events',
    cardBg: '#1c1917',
    lines: [
      { text: 'OPEN MIC', fontFamily: 'Shrikhand', fontSize: 32, fontWeight: 'normal', uppercase: true, color: '#fb923c' },
      { text: 'POETRY & ACOUSTIC', fontFamily: 'Archivo Narrow', fontSize: 14, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#e7e5e4' },
    ],
  },
  {
    id: 'ev-workshop-live',
    name: 'Live Workshop',
    category: 'events',
    cardBg: '#eef2ff',
    lines: [
      { text: 'WORKSHOP', fontFamily: 'Chakra Petch', fontSize: 30, fontWeight: '700', uppercase: true, color: '#312e81' },
      { text: 'Hands-On Masterclass', fontFamily: 'Baskervville', fontSize: 18, fontWeight: 'normal', italic: true, color: '#4338ca' },
    ],
  },
  {
    id: 'ev-pop-up-market',
    name: 'Pop-Up Market',
    category: 'events',
    cardBg: '#fef3c7',
    lines: [
      { text: 'Makers', fontFamily: 'Ultra', fontSize: 28, fontWeight: 'normal', uppercase: true, color: '#78350f' },
      { text: 'WEEKEND POP-UP', fontFamily: 'Barlow Condensed', fontSize: 20, fontWeight: '800', uppercase: true, letterSpacing: 3, color: '#b45309' },
    ],
  },
  {
    id: 'ev-webinar-seat',
    name: 'Webinar Invite',
    category: 'events',
    cardBg: '#0f172a',
    lines: [
      { text: 'FREE WEBINAR', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#0f172a', bgPill: '#38bdf8' },
      { text: 'Scale Smarter', fontFamily: 'Gloock', fontSize: 30, fontWeight: 'normal', color: '#f8fafc' },
    ],
  },
  {
    id: 'ev-film-fest',
    name: 'Film Festival',
    category: 'events',
    cardBg: '#09090b',
    lines: [
      { text: 'OFFICIAL SELECTION', fontFamily: 'Archivo Narrow', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#f59e0b' },
      { text: 'INDIE FEST', fontFamily: 'Oswald', fontSize: 34, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#fafafa' },
    ],
  },
  {
    id: 'ev-brunch-club',
    name: 'Sunday Brunch',
    category: 'events',
    cardBg: '#fff1f2',
    lines: [
      { text: 'Brunch Club', fontFamily: 'Yellowtail', fontSize: 34, fontWeight: 'normal', color: '#be123c' },
      { text: 'SAT & SUN · 10AM–2PM', fontFamily: 'Space Grotesk', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#4c0519' },
    ],
  },
  {
    id: 'ev-hackathon',
    name: 'Hackathon 48H',
    category: 'events',
    cardBg: '#052e16',
    lines: [
      { text: 'HACKATHON', fontFamily: 'Silkscreen', fontSize: 22, fontWeight: '700', uppercase: true, color: '#86efac' },
      { text: 'BUILD · SHIP · WIN', fontFamily: 'IBM Plex Mono', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#fef08a' },
    ],
  },
  {
    id: 'ev-gallery-preview',
    name: 'Private Preview',
    category: 'events',
    cardBg: '#f5f5f4',
    lines: [
      { text: 'YOU’RE INVITED', fontFamily: 'DM Mono', fontSize: 11, fontWeight: '500', uppercase: true, letterSpacing: 4, color: '#57534e' },
      { text: 'Opening Night', fontFamily: 'Gloock', fontSize: 30, fontWeight: 'normal', color: '#18181b' },
    ],
  },
  {
    id: 'ev-wedding-mono',
    name: 'Wedding Invite',
    category: 'events',
    cardBg: '#fefdfb',
    lines: [
      { text: 'Maya & Leo', fontFamily: 'Pinyon Script', fontSize: 38, fontWeight: 'normal', color: '#3f3f46' },
      { text: 'TOGETHER FOREVER', fontFamily: 'Cinzel', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#a16207' },
    ],
  },
  {
    id: 'ev-club-night',
    name: 'Warehouse Set',
    category: 'events',
    cardBg: '#18181b',
    lines: [
      { text: 'WAREHOUSE', fontFamily: 'Rampart One', fontSize: 30, fontWeight: 'normal', uppercase: true, color: '#f4f4f5' },
      { text: 'DOORS 11PM · 21+', fontFamily: 'Chakra Petch', fontSize: 14, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#f43f5e' },
    ],
  },
  {
    id: 'ev-book-launch',
    name: 'Book Launch',
    category: 'events',
    cardBg: '#1f2937',
    lines: [
      { text: 'Author Talk', fontFamily: 'Baskervville', fontSize: 32, fontWeight: 'normal', italic: true, color: '#fef3c7' },
      { text: 'SIGNING & Q&A', fontFamily: 'Barlow Condensed', fontSize: 16, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#d1d5db' },
    ],
  },
  {
    id: 'ev-yoga-retreat',
    name: 'Wellness Retreat',
    category: 'events',
    cardBg: '#d9f99d',
    lines: [
      { text: 'Retreat', fontFamily: 'Allura', fontSize: 40, fontWeight: 'normal', color: '#1a2e05' },
      { text: 'BALI · MAY 2026', fontFamily: 'Space Grotesk', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#365314' },
    ],
  },

  // ── 8. LIFESTYLE & WELLNESS (16) ─────────────────────────────────────────
  {
    id: 'life-morning-ritual',
    name: 'Morning Ritual',
    category: 'lifestyle',
    cardBg: '#fef9ee',
    lines: [
      { text: 'Morning', fontFamily: 'Instrument Serif', fontSize: 36, fontWeight: 'normal', italic: true, color: '#78350f' },
      { text: 'DAILY RITUALS', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '600', uppercase: true, letterSpacing: 4, color: '#a16207' },
    ],
  },
  {
    id: 'life-matcha-club',
    name: 'Matcha Club',
    category: 'lifestyle',
    cardBg: '#ecfccb',
    lines: [
      { text: 'MATCHA', fontFamily: 'Gloock', fontSize: 34, fontWeight: 'normal', uppercase: true, color: '#1a2e05' },
      { text: 'whisk & slow down', fontFamily: 'Caveat', fontSize: 22, fontWeight: '700', color: '#3f6212' },
    ],
  },
  {
    id: 'life-run-club',
    name: 'Run Club',
    category: 'lifestyle',
    cardBg: '#0f172a',
    lines: [
      { text: '5K RUN CLUB', fontFamily: 'Barlow Condensed', fontSize: 34, fontWeight: '800', italic: true, uppercase: true, color: '#a3e635' },
      { text: 'SATURDAYS 7:30 AM', fontFamily: 'DM Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#e2e8f0' },
    ],
  },
  {
    id: 'life-wanderlust',
    name: 'Wanderlust Map',
    category: 'lifestyle',
    cardBg: '#e0f2fe',
    lines: [
      { text: 'Take The Trip', fontFamily: 'Yellowtail', fontSize: 30, fontWeight: 'normal', color: '#0369a1' },
      { text: 'OUT OF OFFICE', fontFamily: 'Archivo Narrow', fontSize: 18, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#0c4a6e' },
    ],
  },
  {
    id: 'life-mindful',
    name: 'Mindful Space',
    category: 'lifestyle',
    cardBg: '#f5f0eb',
    lines: [
      { text: 'Breathe', fontFamily: 'Pinyon Script', fontSize: 38, fontWeight: 'normal', color: '#44403c' },
      { text: 'PRESENT MOMENT', fontFamily: 'Manrope', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#78716c' },
    ],
  },
  {
    id: 'life-home-decor',
    name: 'Warm Interiors',
    category: 'lifestyle',
    cardBg: '#e7dfd5',
    lines: [
      { text: 'CASA', fontFamily: 'Baskervville', fontSize: 36, fontWeight: 'normal', uppercase: true, letterSpacing: 6, color: '#292524' },
      { text: 'Living Objects', fontFamily: 'Instrument Serif', fontSize: 20, fontWeight: 'normal', italic: true, color: '#7c2d12' },
    ],
  },
  {
    id: 'life-coffee-first',
    name: 'Coffee First',
    category: 'lifestyle',
    cardBg: '#3b2416',
    lines: [
      { text: 'Espresso', fontFamily: 'Shrikhand', fontSize: 32, fontWeight: 'normal', color: '#fde68a' },
      { text: 'PLEASE & THANKS', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#fed7aa' },
    ],
  },
  {
    id: 'life-plant-studio',
    name: 'Plant Studio',
    category: 'lifestyle',
    cardBg: '#14532d',
    lines: [
      { text: 'Greenhouse', fontFamily: 'Fraunces', fontSize: 30, fontWeight: '700', italic: true, color: '#dcfce7' },
      { text: 'BOTANICAL LIVING', fontFamily: 'Archivo Narrow', fontSize: 14, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#86efac' },
    ],
  },
  {
    id: 'life-gym-grit',
    name: 'Strength Lab',
    category: 'lifestyle',
    cardBg: '#09090b',
    lines: [
      { text: 'STRONGER', fontFamily: 'Barlow Condensed', fontSize: 38, fontWeight: '800', uppercase: true, letterSpacing: 2, color: '#f97316' },
      { text: 'EVERY SINGLE DAY', fontFamily: 'Space Grotesk', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#f4f4f5' },
    ],
  },
  {
    id: 'life-bakery-warm',
    name: 'Corner Bakery',
    category: 'lifestyle',
    cardBg: '#fff7ed',
    lines: [
      { text: 'Sourdough', fontFamily: 'Lobster', fontSize: 34, fontWeight: 'normal', color: '#9a3412' },
      { text: 'BAKED FRESH DAILY', fontFamily: 'Baskervville', fontSize: 13, fontWeight: 'normal', uppercase: true, letterSpacing: 3, color: '#431407' },
    ],
  },
  {
    id: 'life-surf-sun',
    name: 'Golden Hour',
    category: 'lifestyle',
    cardBg: '#ffedd5',
    lines: [
      { text: 'Salt & Sun', fontFamily: 'Yellowtail', fontSize: 34, fontWeight: 'normal', color: '#c2410c' },
      { text: 'COASTAL LIVING', fontFamily: 'Manrope', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#7c2d12' },
    ],
  },
  {
    id: 'life-book-club',
    name: 'Book Club',
    category: 'lifestyle',
    cardBg: '#f4f1ea',
    lines: [
      { text: 'CHAPTER BY CHAPTER', fontFamily: 'IBM Plex Mono', fontSize: 10, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#57534e' },
      { text: 'Reading List', fontFamily: 'Gloock', fontSize: 30, fontWeight: 'normal', color: '#1c1917' },
    ],
  },
  {
    id: 'life-skincare-glow',
    name: 'Dewy Skin',
    category: 'lifestyle',
    cardBg: '#fce7f3',
    lines: [
      { text: 'Soft Glow', fontFamily: 'Allura', fontSize: 36, fontWeight: 'normal', color: '#9d174d' },
      { text: 'CLEAN ROUTINE', fontFamily: 'Quicksand', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#831843' },
    ],
  },
  {
    id: 'life-weekend-bake',
    name: 'Sunday Table',
    category: 'lifestyle',
    cardBg: '#fef3c7',
    lines: [
      { text: 'SUNDAY', fontFamily: 'Ultra', fontSize: 28, fontWeight: 'normal', uppercase: true, color: '#78350f' },
      { text: 'gather & eat well', fontFamily: 'Baskervville', fontSize: 18, fontWeight: 'normal', italic: true, color: '#92400e' },
    ],
  },
  {
    id: 'life-alpine-camp',
    name: 'Alpine Camp',
    category: 'lifestyle',
    cardBg: '#1e293b',
    lines: [
      { text: 'BASECAMP', fontFamily: 'Archivo Narrow', fontSize: 34, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#f8fafc' },
      { text: 'ELEV. 2,840M', fontFamily: 'IBM Plex Mono', fontSize: 12, fontWeight: '600', uppercase: true, letterSpacing: 3, color: '#fbbf24' },
    ],
  },
  {
    id: 'life-self-care',
    name: 'Self Care Sunday',
    category: 'lifestyle',
    cardBg: '#ede9fe',
    lines: [
      { text: 'Unplug', fontFamily: 'Satisfy', fontSize: 34, fontWeight: 'normal', color: '#5b21b6' },
      { text: 'RECHARGE TODAY', fontFamily: 'Space Grotesk', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#4c1d95' },
    ],
  },

  // ── 9. MINIMAL & CLEAN (16) ──────────────────────────────────────────────
  {
    id: 'min-swiss-zero',
    name: 'Swiss Zero',
    category: 'minimal',
    cardBg: '#ffffff',
    lines: [
      { text: '01', fontFamily: 'IBM Plex Mono', fontSize: 12, fontWeight: '700', letterSpacing: 4, color: '#a1a1aa' },
      { text: 'LESS NOISE', fontFamily: 'Inter', fontSize: 28, fontWeight: '900', uppercase: true, letterSpacing: -0.5, color: '#09090b' },
    ],
  },
  {
    id: 'min-clarity-mono',
    name: 'Clarity Mono',
    category: 'minimal',
    cardBg: '#09090b',
    lines: [
      { text: 'Clarity.', fontFamily: 'Gloock', fontSize: 36, fontWeight: 'normal', color: '#fafafa' },
      { text: 'SIMPLE BY DESIGN', fontFamily: 'DM Mono', fontSize: 11, fontWeight: '500', uppercase: true, letterSpacing: 4, color: '#71717a' },
    ],
  },
  {
    id: 'min-paper-note',
    name: 'Paper Note',
    category: 'minimal',
    cardBg: '#f4f4f5',
    lines: [
      { text: 'FOCUS', fontFamily: 'Archivo Narrow', fontSize: 34, fontWeight: '700', uppercase: true, letterSpacing: 6, color: '#18181b' },
      { text: 'Do one thing well', fontFamily: 'Baskervville', fontSize: 18, fontWeight: 'normal', italic: true, color: '#52525b' },
    ],
  },
  {
    id: 'min-grid-rule',
    name: 'Grid Rule',
    category: 'minimal',
    cardBg: '#fafafa',
    lines: [
      { text: 'SYSTEM', fontFamily: 'Space Grotesk', fontSize: 30, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#09090b', underline: true },
      { text: 'INDEX · 2026', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '500', uppercase: true, letterSpacing: 3, color: '#71717a' },
    ],
  },
  {
    id: 'min-pure-serif',
    name: 'Pure Serif',
    category: 'minimal',
    cardBg: '#18181b',
    lines: [
      { text: 'Quiet', fontFamily: 'Instrument Serif', fontSize: 40, fontWeight: 'normal', italic: true, color: '#f4f4f5' },
      { text: 'CONFIDENCE', fontFamily: 'Manrope', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 6, color: '#a1a1aa' },
    ],
  },
  {
    id: 'min-slate-studio',
    name: 'Slate Studio',
    category: 'minimal',
    cardBg: '#e2e8f0',
    lines: [
      { text: 'STUDIO', fontFamily: 'Barlow Condensed', fontSize: 36, fontWeight: '800', uppercase: true, letterSpacing: 4, color: '#0f172a' },
      { text: 'BRAND & PRODUCT', fontFamily: 'Inter', fontSize: 11, fontWeight: '600', uppercase: true, letterSpacing: 4, color: '#475569' },
    ],
  },
  {
    id: 'min-nordic-air',
    name: 'Nordic Air',
    category: 'minimal',
    cardBg: '#f8fafc',
    lines: [
      { text: 'Stillness', fontFamily: 'Baskervville', fontSize: 32, fontWeight: 'normal', italic: true, color: '#1e293b' },
      { text: 'NORDIC OBJECTS', fontFamily: 'Space Grotesk', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#64748b' },
    ],
  },
  {
    id: 'min-dot-matrix',
    name: 'Index Card',
    category: 'minimal',
    cardBg: '#f5f5f4',
    lines: [
      { text: 'INDEX 04', fontFamily: 'DM Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#09090b', bgPill: '#e4e4e7' },
      { text: 'Essentials', fontFamily: 'Plus Jakarta Sans', fontSize: 28, fontWeight: '800', color: '#18181b' },
    ],
  },
  {
    id: 'min-ink-white',
    name: 'Ink On Paper',
    category: 'minimal',
    cardBg: '#ffffff',
    lines: [
      { text: 'CRAFT', fontFamily: 'Gloock', fontSize: 36, fontWeight: 'normal', uppercase: true, letterSpacing: 3, color: '#09090b' },
      { text: 'EVERY DETAIL MATTERS', fontFamily: 'IBM Plex Mono', fontSize: 10, fontWeight: '500', uppercase: true, letterSpacing: 3, color: '#52525b' },
    ],
  },
  {
    id: 'min-carbon-clean',
    name: 'Carbon Clean',
    category: 'minimal',
    cardBg: '#121212',
    lines: [
      { text: 'MODULAR', fontFamily: 'Epilogue', fontSize: 26, fontWeight: '800', uppercase: true, letterSpacing: 4, color: '#f4f4f5' },
      { text: 'DESIGN SYSTEM', fontFamily: 'DM Mono', fontSize: 11, fontWeight: '500', uppercase: true, letterSpacing: 4, color: '#71717a' },
    ],
  },
  {
    id: 'min-bauhaus-lite',
    name: 'Bauhaus Lite',
    category: 'minimal',
    cardBg: '#f4f1ea',
    lines: [
      { text: 'FORM', fontFamily: 'Unbounded', fontSize: 30, fontWeight: '800', uppercase: true, color: '#18181b' },
      { text: 'FOLLOWS FUNCTION', fontFamily: 'Archivo Narrow', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#dc2626' },
    ],
  },
  {
    id: 'min-soft-sand',
    name: 'Soft Sand',
    category: 'minimal',
    cardBg: '#ebe6dc',
    lines: [
      { text: 'Harmony', fontFamily: 'Lora', fontSize: 30, fontWeight: '700', italic: true, color: '#292524' },
      { text: 'SIMPLE LIVING', fontFamily: 'Inter', fontSize: 11, fontWeight: '600', uppercase: true, letterSpacing: 5, color: '#78716c' },
    ],
  },
  {
    id: 'min-mono-quote',
    name: 'Mono Note',
    category: 'minimal',
    cardBg: '#09090b',
    lines: [
      { text: 'NOTE TO SELF', fontFamily: 'IBM Plex Mono', fontSize: 10, fontWeight: '600', uppercase: true, letterSpacing: 4, color: '#a1a1aa' },
      { text: 'Keep Shipping', fontFamily: 'Bricolage Grotesque', fontSize: 28, fontWeight: '800', color: '#fafafa' },
    ],
  },
  {
    id: 'min-thin-serif',
    name: 'Refined Print',
    category: 'minimal',
    cardBg: '#ffffff',
    lines: [
      { text: 'ARCHIVE', fontFamily: 'Cinzel', fontSize: 26, fontWeight: '700', uppercase: true, letterSpacing: 6, color: '#18181b' },
      { text: 'selected works', fontFamily: 'Baskervville', fontSize: 17, fontWeight: 'normal', italic: true, color: '#71717a' },
    ],
  },
  {
    id: 'min-clean-tech',
    name: 'Clean Product',
    category: 'minimal',
    cardBg: '#f1f5f9',
    lines: [
      { text: 'Version 2', fontFamily: 'Space Grotesk', fontSize: 30, fontWeight: '700', color: '#0f172a' },
      { text: 'FASTER · LIGHTER', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '600', uppercase: true, letterSpacing: 3, color: '#0284c7' },
    ],
  },
  {
    id: 'min-stone-calm',
    name: 'Stone Calm',
    category: 'minimal',
    cardBg: '#292524',
    lines: [
      { text: 'PAUSE', fontFamily: 'Barlow Condensed', fontSize: 38, fontWeight: '600', uppercase: true, letterSpacing: 8, color: '#f5f5f4' },
      { text: 'just a moment', fontFamily: 'Instrument Serif', fontSize: 18, fontWeight: 'normal', italic: true, color: '#d6d3d1' },
    ],
  },

  // ── 10. TECH & SAAS (16) ─────────────────────────────────────────────────
  {
    id: 'tech-ai-launch',
    name: 'AI Launch',
    category: 'tech',
    cardBg: 'linear-gradient(135deg, #020617 0%, #1e1b4b 100%)',
    lines: [
      { text: 'AI ENGINE 4.0', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#38bdf8', bgPill: 'rgba(56,189,248,0.16)' },
      { text: 'BUILT FOR SPEED', fontFamily: 'Chakra Petch', fontSize: 28, fontWeight: '700', uppercase: true, color: '#f8fafc' },
    ],
  },
  {
    id: 'tech-dev-docs',
    name: 'Dev Release',
    category: 'tech',
    cardBg: '#09090b',
    lines: [
      { text: 'v3.2.0', fontFamily: 'Silkscreen', fontSize: 16, fontWeight: '700', color: '#4ade80' },
      { text: 'SHIP FASTER', fontFamily: 'Unbounded', fontSize: 28, fontWeight: '800', uppercase: true, color: '#ffffff' },
    ],
  },
  {
    id: 'tech-cloud-ops',
    name: 'Cloud Native',
    category: 'tech',
    cardBg: '#0f172a',
    lines: [
      { text: 'ZERO DOWNTIME', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '600', uppercase: true, letterSpacing: 3, color: '#22d3ee' },
      { text: 'Cloud Scale', fontFamily: 'Bricolage Grotesque', fontSize: 30, fontWeight: '800', color: '#f8fafc' },
    ],
  },
  {
    id: 'tech-hardware-drop',
    name: 'Hardware Spec',
    category: 'tech',
    cardBg: '#18181b',
    lines: [
      { text: 'SERIES X', fontFamily: 'Chakra Petch', fontSize: 36, fontWeight: '700', italic: true, uppercase: true, letterSpacing: 3, color: '#e4e4e7' },
      { text: 'M-CLASS SILICON', fontFamily: 'DM Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#f59e0b' },
    ],
  },
  {
    id: 'tech-api-first',
    name: 'API First',
    category: 'tech',
    cardBg: '#042f2e',
    lines: [
      { text: 'GET /V2/DATA', fontFamily: 'IBM Plex Mono', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#5eead4' },
      { text: 'OPEN API', fontFamily: 'Space Grotesk', fontSize: 34, fontWeight: '700', uppercase: true, color: '#f0fdfa' },
    ],
  },
  {
    id: 'tech-security-ops',
    name: 'Cyber Shield',
    category: 'tech',
    cardBg: '#020617',
    lines: [
      { text: 'ENCRYPTED', fontFamily: 'Silkscreen', fontSize: 14, fontWeight: '700', uppercase: true, color: '#38bdf8' },
      { text: 'ZERO TRUST', fontFamily: 'Archivo Narrow', fontSize: 34, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#ffffff' },
    ],
  },
  {
    id: 'tech-startup-pitch',
    name: 'Pitch Deck Hero',
    category: 'tech',
    cardBg: '#1e1b4b',
    lines: [
      { text: 'SERIES A · 2026', fontFamily: 'DM Mono', fontSize: 11, fontWeight: '600', uppercase: true, letterSpacing: 4, color: '#a5b4fc' },
      { text: 'Next Frontier', fontFamily: 'Unbounded', fontSize: 26, fontWeight: '800', color: '#ffffff' },
    ],
  },
  {
    id: 'tech-terminal-ui',
    name: 'CLI Tool',
    category: 'tech',
    cardBg: '#052e16',
    lines: [
      { text: '$ npm create', fontFamily: 'IBM Plex Mono', fontSize: 16, fontWeight: '700', color: '#86efac' },
      { text: 'PIXELIFY CLI', fontFamily: 'Silkscreen', fontSize: 20, fontWeight: '700', uppercase: true, color: '#dcfce7' },
    ],
  },
  {
    id: 'tech-analytics',
    name: 'Data Pulse',
    category: 'tech',
    cardBg: '#0c192c',
    lines: [
      { text: 'REAL-TIME', fontFamily: 'Chakra Petch', fontSize: 14, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#38bdf8' },
      { text: 'ANALYTICS', fontFamily: 'Barlow Condensed', fontSize: 36, fontWeight: '800', uppercase: true, letterSpacing: 3, color: '#f8fafc' },
    ],
  },
  {
    id: 'tech-quantum-lab',
    name: 'Quantum Lab',
    category: 'tech',
    cardBg: '#0b0618',
    lines: [
      { text: 'QUANTUM', fontFamily: 'Orbitron', fontSize: 30, fontWeight: '900', uppercase: true, letterSpacing: 3, color: '#c084fc' },
      { text: 'RESEARCH UNIT', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '600', uppercase: true, letterSpacing: 4, color: '#e9d5ff' },
    ],
  },
  {
    id: 'tech-gpu-power',
    name: 'Compute Node',
    category: 'tech',
    cardBg: '#09090b',
    lines: [
      { text: '120 TFLOPS', fontFamily: 'Chakra Petch', fontSize: 32, fontWeight: '700', uppercase: true, color: '#a3e635' },
      { text: 'ON-DEVICE WEBGPU', fontFamily: 'DM Mono', fontSize: 11, fontWeight: '600', uppercase: true, letterSpacing: 3, color: '#a1a1aa' },
    ],
  },
  {
    id: 'tech-open-source',
    name: 'Open Source',
    category: 'tech',
    cardBg: '#f8fafc',
    lines: [
      { text: 'MIT LICENSED', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#059669' },
      { text: 'Open Source', fontFamily: 'Bricolage Grotesque', fontSize: 30, fontWeight: '800', color: '#0f172a' },
    ],
  },
  {
    id: 'tech-beta-invite',
    name: 'Private Beta',
    category: 'tech',
    cardBg: '#171717',
    lines: [
      { text: 'EARLY ACCESS', fontFamily: 'Silkscreen', fontSize: 12, fontWeight: 'normal', uppercase: true, color: '#fbbf24' },
      { text: 'BETA 2026', fontFamily: 'Unbounded', fontSize: 28, fontWeight: '900', uppercase: true, color: '#ffffff' },
    ],
  },
  {
    id: 'tech-design-tokens',
    name: 'Design Tokens',
    category: 'tech',
    cardBg: '#1e293b',
    lines: [
      { text: '--radius-lg', fontFamily: 'Fira Code', fontSize: 15, fontWeight: '700', color: '#38bdf8' },
      { text: 'TOKEN SPEC', fontFamily: 'Space Grotesk', fontSize: 28, fontWeight: '700', uppercase: true, color: '#f1f5f9' },
    ],
  },
  {
    id: 'tech-saas-light',
    name: 'SaaS Hero Light',
    category: 'tech',
    cardBg: '#eef2ff',
    lines: [
      { text: 'WORKFLOW OS', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#4f46e5' },
      { text: 'Ship Together', fontFamily: 'Epilogue', fontSize: 30, fontWeight: '800', color: '#1e1b4b' },
    ],
  },
  {
    id: 'tech-edge-net',
    name: 'Edge Network',
    category: 'tech',
    cardBg: '#030712',
    lines: [
      { text: 'GLOBAL EDGE', fontFamily: 'Barlow Condensed', fontSize: 34, fontWeight: '800', uppercase: true, letterSpacing: 3, color: '#67e8f9' },
      { text: '< 20MS LATENCY', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#cbd5e1' },
    ],
  },

  // ── 11. BOLD POSTER (16) ─────────────────────────────────────────────────
  {
    id: 'bold-loud-clear',
    name: 'Loud & Clear',
    category: 'bold',
    cardBg: '#ef4444',
    lines: [
      { text: 'LOUD', fontFamily: 'Ultra', fontSize: 36, fontWeight: 'normal', uppercase: true, color: '#fef08a' },
      { text: 'AND CRYSTAL CLEAR', fontFamily: 'Barlow Condensed', fontSize: 18, fontWeight: '800', uppercase: true, letterSpacing: 3, color: '#ffffff' },
    ],
  },
  {
    id: 'bold-brutal-yellow',
    name: 'Brutal Yellow',
    category: 'bold',
    cardBg: '#facc15',
    lines: [
      { text: 'BREAK', fontFamily: 'Unbounded', fontSize: 34, fontWeight: '900', uppercase: true, color: '#09090b' },
      { text: 'THE TEMPLATE', fontFamily: 'IBM Plex Mono', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#facc15', bgPill: '#09090b' },
    ],
  },
  {
    id: 'bold-block-poster',
    name: 'Block Poster',
    category: 'bold',
    cardBg: '#09090b',
    lines: [
      { text: 'MAKE IT', fontFamily: 'Archivo Narrow', fontSize: 22, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#a1a1aa' },
      { text: 'HUGE', fontFamily: 'Rampart One', fontSize: 44, fontWeight: 'normal', uppercase: true, color: '#ffffff' },
    ],
  },
  {
    id: 'bold-heavy-impact',
    name: 'Heavy Impact',
    category: 'bold',
    cardBg: '#1d4ed8',
    lines: [
      { text: 'NO EXCUSES', fontFamily: 'Barlow Condensed', fontSize: 36, fontWeight: '800', italic: true, uppercase: true, color: '#ffffff' },
      { text: 'JUST RESULTS', fontFamily: 'Archivo Black', fontSize: 18, fontWeight: '900', uppercase: true, letterSpacing: 2, color: '#fde047' },
    ],
  },
  {
    id: 'bold-strike-gold',
    name: 'Strike Gold',
    category: 'bold',
    cardBg: '#09090b',
    lines: [
      { text: 'BIG', fontFamily: 'Ultra', fontSize: 42, fontWeight: 'normal', uppercase: true, color: '#f59e0b' },
      { text: 'AMBITION ONLY', fontFamily: 'Space Grotesk', fontSize: 14, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#fafafa' },
    ],
  },
  {
    id: 'bold-neon-slab',
    name: 'Concrete Slab',
    category: 'bold',
    cardBg: '#d4d4d8',
    lines: [
      { text: 'BOLD', fontFamily: 'Shrikhand', fontSize: 40, fontWeight: 'normal', uppercase: true, color: '#09090b' },
      { text: 'BY NATURE', fontFamily: 'Barlow Condensed', fontSize: 18, fontWeight: '800', uppercase: true, letterSpacing: 5, color: '#dc2626' },
    ],
  },
  {
    id: 'bold-stadium',
    name: 'Stadium Cry',
    category: 'bold',
    cardBg: '#14532d',
    lines: [
      { text: 'GAME DAY', fontFamily: 'Barlow Condensed', fontSize: 38, fontWeight: '800', uppercase: true, letterSpacing: 2, color: '#fef08a' },
      { text: 'FINALS · 2026', fontFamily: 'Archivo Narrow', fontSize: 16, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#bbf7d0' },
    ],
  },
  {
    id: 'bold-riot-pink',
    name: 'Riot Pink',
    category: 'bold',
    cardBg: '#ec4899',
    lines: [
      { text: 'ACT', fontFamily: 'Unbounded', fontSize: 38, fontWeight: '900', uppercase: true, color: '#ffffff' },
      { text: 'NOW OR NEVER', fontFamily: 'Chakra Petch', fontSize: 16, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#09090b' },
    ],
  },
  {
    id: 'bold-print-shop',
    name: 'Risograph Bold',
    category: 'bold',
    cardBg: '#fef9c3',
    lines: [
      { text: 'PRINT', fontFamily: 'Archivo Black', fontSize: 38, fontWeight: '900', uppercase: true, color: '#1d4ed8', textShadow: '3px 3px 0 #f43f5e' },
      { text: 'IS NOT DEAD', fontFamily: 'IBM Plex Mono', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#09090b' },
    ],
  },
  {
    id: 'bold-power-play',
    name: 'Power Play',
    category: 'bold',
    cardBg: '#3b0764',
    lines: [
      { text: 'LEVEL UP', fontFamily: 'Chakra Petch', fontSize: 34, fontWeight: '700', italic: true, uppercase: true, color: '#facc15' },
      { text: 'UNSTOPPABLE', fontFamily: 'Archivo Narrow', fontSize: 16, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#e9d5ff' },
    ],
  },
  {
    id: 'bold-swiss-red',
    name: 'Swiss Red',
    category: 'bold',
    cardBg: '#fafaf9',
    lines: [
      { text: 'ALERT', fontFamily: 'Barlow Condensed', fontSize: 40, fontWeight: '800', uppercase: true, letterSpacing: 2, color: '#dc2626' },
      { text: 'NEW ISSUE LIVE', fontFamily: 'Inter', fontSize: 12, fontWeight: '800', uppercase: true, letterSpacing: 4, color: '#09090b' },
    ],
  },
  {
    id: 'bold-mega-headline',
    name: 'Mega Headline',
    category: 'bold',
    cardBg: '#0f172a',
    lines: [
      { text: 'BUILD', fontFamily: 'Unbounded', fontSize: 34, fontWeight: '900', uppercase: true, color: '#38bdf8' },
      { text: 'SOMETHING REAL', fontFamily: 'Barlow Condensed', fontSize: 18, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#e2e8f0' },
    ],
  },
  {
    id: 'bold-garage-rock',
    name: 'Garage Poster',
    category: 'bold',
    cardBg: '#ea580c',
    lines: [
      { text: 'NOISE', fontFamily: 'Ultra', fontSize: 36, fontWeight: 'normal', uppercase: true, color: '#09090b' },
      { text: 'LIVE TONIGHT', fontFamily: 'Silkscreen', fontSize: 13, fontWeight: '700', uppercase: true, color: '#fef3c7' },
    ],
  },
  {
    id: 'bold-heavy-metal',
    name: 'Iron Frame',
    category: 'bold',
    cardBg: '#18181b',
    lines: [
      { text: 'FORGED', fontFamily: 'Russo One', fontSize: 36, fontWeight: '900', uppercase: true, letterSpacing: 2, color: '#e4e4e7', textShadow: '3px 3px 0 #52525b' },
      { text: 'EST. MMXXVI', fontFamily: 'IBM Plex Mono', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#f97316' },
    ],
  },
  {
    id: 'bold-headline-stack',
    name: 'Headline Stack',
    category: 'bold',
    cardBg: '#0284c7',
    lines: [
      { text: 'THINK', fontFamily: 'Archivo Narrow', fontSize: 24, fontWeight: '700', uppercase: true, letterSpacing: 6, color: '#e0f2fe' },
      { text: 'BIGGER', fontFamily: 'Ultra', fontSize: 34, fontWeight: 'normal', uppercase: true, color: '#ffffff' },
    ],
  },
  {
    id: 'bold-acid-banner',
    name: 'Acid Banner',
    category: 'bold',
    cardBg: '#a3e635',
    lines: [
      { text: 'GO HARD', fontFamily: 'Barlow Condensed', fontSize: 38, fontWeight: '800', uppercase: true, color: '#052e16' },
      { text: 'NO SHORTCUTS', fontFamily: 'IBM Plex Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#14532d' },
    ],
  },

  // ── 12. HANDWRITTEN & SCRIPT (16) ────────────────────────────────────────
  {
    id: 'scr-love-letter',
    name: 'Love Letter',
    category: 'handwritten',
    cardBg: '#fff1f2',
    lines: [
      { text: 'Yours Truly', fontFamily: 'Pinyon Script', fontSize: 38, fontWeight: 'normal', color: '#9f1239' },
      { text: 'WITH LOVE ALWAYS', fontFamily: 'Baskervville', fontSize: 12, fontWeight: 'normal', uppercase: true, letterSpacing: 4, color: '#881337' },
    ],
  },
  {
    id: 'scr-sunlit-note',
    name: 'Sunlit Note',
    category: 'handwritten',
    cardBg: '#fefce8',
    lines: [
      { text: 'Hello Sunshine', fontFamily: 'Yellowtail', fontSize: 32, fontWeight: 'normal', color: '#ca8a04' },
      { text: 'GOOD DAYS AHEAD', fontFamily: 'Quicksand', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#713f12' },
    ],
  },
  {
    id: 'scr-brush-studio',
    name: 'Brush Studio',
    category: 'handwritten',
    cardBg: '#18181b',
    lines: [
      { text: 'Handmade', fontFamily: 'Yellowtail', fontSize: 36, fontWeight: 'normal', color: '#fde047' },
      { text: 'CRAFT & SOUL', fontFamily: 'Barlow Condensed', fontSize: 16, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#f4f4f5' },
    ],
  },
  {
    id: 'scr-florist-tag',
    name: 'Florist Tag',
    category: 'handwritten',
    cardBg: '#f0fdf4',
    lines: [
      { text: 'Wildflowers', fontFamily: 'Allura', fontSize: 38, fontWeight: 'normal', color: '#166534' },
      { text: 'BOTANICAL SHOP', fontFamily: 'Archivo Narrow', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#14532d' },
    ],
  },
  {
    id: 'scr-cafe-chalk',
    name: 'Cafe Chalk',
    category: 'handwritten',
    cardBg: '#1f2937',
    lines: [
      { text: 'Fresh Brew', fontFamily: 'Yellowtail', fontSize: 34, fontWeight: 'normal', color: '#fed7aa' },
      { text: 'SERVED ALL DAY', fontFamily: 'Caveat', fontSize: 18, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#f9fafb' },
    ],
  },
  {
    id: 'scr-sweet-dreams',
    name: 'Sweet Dreams',
    category: 'handwritten',
    cardBg: '#312e81',
    lines: [
      { text: 'Dream Big', fontFamily: 'Alex Brush', fontSize: 40, fontWeight: 'normal', color: '#e0e7ff' },
      { text: 'SLEEP UNDER STARS', fontFamily: 'DM Mono', fontSize: 10, fontWeight: '500', uppercase: true, letterSpacing: 4, color: '#a5b4fc' },
    ],
  },
  {
    id: 'scr-marker-zine',
    name: 'Marker Zine',
    category: 'handwritten',
    cardBg: '#facc15',
    lines: [
      { text: 'STAY WILD', fontFamily: 'Permanent Marker', fontSize: 30, fontWeight: 'normal', uppercase: true, color: '#09090b' },
      { text: 'NO LIMITS EVER', fontFamily: 'IBM Plex Mono', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#27272a' },
    ],
  },
  {
    id: 'scr-vintage-bakery',
    name: 'Patisserie',
    category: 'handwritten',
    cardBg: '#fdf2f8',
    lines: [
      { text: 'La Pâtisserie', fontFamily: 'Pinyon Script', fontSize: 34, fontWeight: 'normal', color: '#831843' },
      { text: 'PARIS · 1962', fontFamily: 'Cinzel', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#be185d' },
    ],
  },
  {
    id: 'scr-ice-cream',
    name: 'Gelato Sign',
    category: 'handwritten',
    cardBg: '#cffafe',
    lines: [
      { text: 'Sweet Treats', fontFamily: 'Lobster', fontSize: 32, fontWeight: 'normal', color: '#0e7490' },
      { text: 'GELATO & SORBET', fontFamily: 'Fredoka', fontSize: 14, fontWeight: '600', uppercase: true, letterSpacing: 2, color: '#155e75' },
    ],
  },
  {
    id: 'scr-calligraphy',
    name: 'Ink Calligraphy',
    category: 'handwritten',
    cardBg: '#faf7f2',
    lines: [
      { text: 'Sincerely', fontFamily: 'Pinyon Script', fontSize: 40, fontWeight: 'normal', color: '#1c1917' },
      { text: 'PERSONAL NOTES', fontFamily: 'Baskervville', fontSize: 11, fontWeight: 'normal', uppercase: true, letterSpacing: 5, color: '#78716c' },
    ],
  },
  {
    id: 'scr-coastal-script',
    name: 'Coastal Script',
    category: 'handwritten',
    cardBg: '#0c4a6e',
    lines: [
      { text: 'Ocean Air', fontFamily: 'Satisfy', fontSize: 36, fontWeight: 'normal', color: '#bae6fd' },
      { text: 'ISLAND VIBES', fontFamily: 'Space Grotesk', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#e0f2fe' },
    ],
  },
  {
    id: 'scr-groovy-script',
    name: 'Groovy Script',
    category: 'handwritten',
    cardBg: '#7c2d12',
    lines: [
      { text: 'Peace & Love', fontFamily: 'Shrikhand', fontSize: 28, fontWeight: 'normal', color: '#fde047' },
      { text: 'GOOD ENERGY ONLY', fontFamily: 'Barlow Condensed', fontSize: 14, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#fed7aa' },
    ],
  },
  {
    id: 'scr-studio-sign',
    name: 'Artist Signature',
    category: 'handwritten',
    cardBg: '#09090b',
    lines: [
      { text: 'Signed Edition', fontFamily: 'Allura', fontSize: 36, fontWeight: 'normal', color: '#f4f4f5' },
      { text: 'NUMBERED 1 OF 50', fontFamily: 'IBM Plex Mono', fontSize: 10, fontWeight: '600', uppercase: true, letterSpacing: 3, color: '#a1a1aa' },
    ],
  },
  {
    id: 'scr-notebook-doodle',
    name: 'Field Notes',
    category: 'handwritten',
    cardBg: '#f4f4f5',
    lines: [
      { text: 'Ideas Log', fontFamily: 'Caveat', fontSize: 36, fontWeight: '700', color: '#1d4ed8' },
      { text: 'SKETCHBOOK VOL. 3', fontFamily: 'DM Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#3f3f46' },
    ],
  },
  {
    id: 'scr-summer-postcard',
    name: 'Summer Postcard',
    category: 'handwritten',
    cardBg: '#fb7185',
    lines: [
      { text: 'Wish You Were Here', fontFamily: 'Yellowtail', fontSize: 26, fontWeight: 'normal', color: '#fff1f2' },
      { text: 'AMALFI COAST', fontFamily: 'Ultra', fontSize: 18, fontWeight: 'normal', uppercase: true, color: '#4c0519' },
    ],
  },
  {
    id: 'scr-thanks-card',
    name: 'Thank You Card',
    category: 'handwritten',
    cardBg: '#ecfdf5',
    lines: [
      { text: 'With Gratitude', fontFamily: 'Alex Brush', fontSize: 36, fontWeight: 'normal', color: '#065f46' },
      { text: 'SO APPRECIATED', fontFamily: 'Montserrat', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#047857' },
    ],
  },
];
