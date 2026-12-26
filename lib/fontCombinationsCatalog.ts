import type { FontCombination } from '@/components/bgremove/DesignAssets';
import { EXTRA_FONT_COMBINATIONS } from './fontCombinationsExtra';

export type ExtendedComboCategory =
  | 'all'
  | 'social'
  | 'ecommerce'
  | 'neon'
  | 'retro'
  | 'luxury'
  | 'events'
  | 'lifestyle'
  | 'editorial'
  | 'minimal'
  | 'tech'
  | 'bold'
  | 'handwritten';

export interface CuratedFontCombo extends Omit<FontCombination, 'category'> {
  category: ExtendedComboCategory;
}

/**
 * 305 distinct, open-source Google Fonts pairings covering Editorial, Luxury,
 * Neon, Retro, Minimal, Tech, Bold Poster, Social, Ecommerce, Events,
 * Lifestyle, and Handwritten aesthetics (113 core + 192 expanded).
 * Every combination specifies explicit contrast-safe `cardBg` for previews.
 */
const CORE_FONT_COMBINATIONS: CuratedFontCombo[] = [
  // ── 1. NEON & GLOW (10) ──
  {
    id: 'creating-magic',
    name: 'Creating Magic',
    category: 'neon',
    cardBg: 'linear-gradient(135deg, #1b0a2e 0%, #090612 100%)',
    lines: [
      { text: 'creating', fontFamily: 'Dancing Script', fontSize: 30, fontWeight: 'bold', color: '#E9D5FF', glow: true, yOffset: -5 },
      { text: 'MAGIC', fontFamily: 'Syne', fontSize: 44, fontWeight: '900', uppercase: true, letterSpacing: 3, color: '#FFFFFF', strokeColor: '#C084FC', strokeWidth: 1.5, textShadow: '0 0 22px rgba(192,132,252,0.95)', yOffset: 5 },
    ],
  },
  {
    id: 'cyber-pulse',
    name: 'Cyber Pulse',
    category: 'neon',
    cardBg: 'linear-gradient(135deg, #041b2d 0%, #06090f 100%)',
    lines: [
      { text: 'CYBER', fontFamily: 'Orbitron', fontSize: 36, fontWeight: '900', uppercase: true, letterSpacing: 4, color: '#00F5FF', textShadow: '0 0 18px rgba(0,245,255,0.9)', yOffset: -4.5 },
      { text: 'NIGHTS 2026', fontFamily: 'Space Mono', fontSize: 16, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#F472B6', textShadow: '0 0 12px rgba(244,114,182,0.85)', yOffset: 5 },
    ],
  },
  {
    id: 'acid-glow',
    name: 'Acid Glow',
    category: 'neon',
    cardBg: '#07120c',
    lines: [
      { text: 'PURE', fontFamily: 'Bungee', fontSize: 34, fontWeight: '900', uppercase: true, color: '#00FF85', textShadow: '0 0 20px rgba(0,255,133,0.9)', yOffset: -4.5 },
      { text: 'ENERGY', fontFamily: 'Space Grotesk', fontSize: 22, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#FFFFFF', yOffset: 5 },
    ],
  },
  {
    id: 'electric-dream',
    name: 'Electric Dream',
    category: 'neon',
    cardBg: 'linear-gradient(135deg, #160a2a 0%, #2a0a24 100%)',
    lines: [
      { text: 'Electric', fontFamily: 'Mr Dafoe', fontSize: 38, fontWeight: 'normal', color: '#FF77E9', textShadow: '0 0 16px rgba(255,119,233,0.95)', yOffset: -4 },
      { text: 'DREAMS', fontFamily: 'Oswald', fontSize: 26, fontWeight: '700', uppercase: true, letterSpacing: 6, color: '#7DD3FC', textShadow: '0 0 14px rgba(125,211,252,0.9)', yOffset: 5.5 },
    ],
  },
  {
    id: 'synthwave-sun',
    name: 'Synthwave Sun',
    category: 'neon',
    cardBg: 'linear-gradient(180deg, #1f0a3c 0%, #4d113d 100%)',
    lines: [
      { text: 'MIAMI', fontFamily: 'Monoton', fontSize: 32, fontWeight: 'normal', uppercase: true, letterSpacing: 3, color: '#FDE047', textShadow: '0 0 18px rgba(251,146,60,0.9)', yOffset: -4.5 },
      { text: 'OUTRUN', fontFamily: 'Orbitron', fontSize: 18, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#38BDF8', textShadow: '0 0 12px rgba(56,189,248,0.9)', yOffset: 5 },
    ],
  },
  {
    id: 'tokyo-drift',
    name: 'Tokyo Drift',
    category: 'neon',
    cardBg: '#0b0b12',
    lines: [
      { text: 'MIDNIGHT', fontFamily: 'Archivo Black', fontSize: 28, fontWeight: '900', uppercase: true, letterSpacing: 2, color: '#FF2E63', textShadow: '2px 0 0 #08D9D6, -2px 0 0 #FF2E63', yOffset: -4.5 },
      { text: 'TOKYO EDITION', fontFamily: 'DM Mono', fontSize: 14, fontWeight: '500', uppercase: true, letterSpacing: 3, color: '#08D9D6', yOffset: 5 },
    ],
  },
  {
    id: 'laser-focus',
    name: 'Laser Focus',
    category: 'neon',
    cardBg: '#0c111d',
    lines: [
      { text: 'FOCUS', fontFamily: 'Unbounded', fontSize: 30, fontWeight: '900', uppercase: true, color: '#A3E635', textShadow: '0 0 16px rgba(163,230,53,0.75)', yOffset: -4 },
      { text: 'LOCKED IN', fontFamily: 'Inter', fontSize: 14, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#E2E8F0', yOffset: 5 },
    ],
  },
  {
    id: 'arcade-neon',
    name: 'Arcade Neon',
    category: 'neon',
    cardBg: '#090717',
    lines: [
      { text: 'PLAYER 1', fontFamily: 'Press Start 2P', fontSize: 18, fontWeight: 'normal', uppercase: true, color: '#FACC15', textShadow: '0 0 12px rgba(250,204,21,0.85)', yOffset: -4.5 },
      { text: 'READY TO START', fontFamily: 'Fira Code', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#38BDF8', yOffset: 5 },
    ],
  },
  {
    id: 'hyper-violet',
    name: 'Hyper Violet',
    category: 'neon',
    cardBg: 'linear-gradient(135deg, #130b2d 0%, #09090b 100%)',
    lines: [
      { text: 'FUTURE', fontFamily: 'Righteous', fontSize: 32, fontWeight: 'normal', uppercase: true, letterSpacing: 2, color: '#C084FC', textShadow: '0 0 18px rgba(192,132,252,0.9)', yOffset: -4.5 },
      { text: 'IS LOUD', fontFamily: 'Plus Jakarta Sans', fontSize: 18, fontWeight: '800', uppercase: true, letterSpacing: 4, color: '#FFFFFF', bgPill: '#7C3AED', yOffset: 5 },
    ],
  },
  {
    id: 'aurora-glow',
    name: 'Aurora Glow',
    category: 'neon',
    cardBg: 'linear-gradient(135deg, #042f2e 0%, #1e1b4b 100%)',
    lines: [
      { text: 'Aurora', fontFamily: 'Satisfy', fontSize: 36, fontWeight: 'normal', color: '#5EEAD4', textShadow: '0 0 14px rgba(94,234,212,0.85)', yOffset: -4.5 },
      { text: 'SOUND FESTIVAL', fontFamily: 'Montserrat', fontSize: 14, fontWeight: '800', uppercase: true, letterSpacing: 3, color: '#F0FDF4', yOffset: 5 },
    ],
  },

  // ── 2. LUXURY & HIGH FASHION (10) ──
  {
    id: 'vogue-atelier',
    name: 'Vogue Atelier',
    category: 'luxury',
    cardBg: '#0c0b09',
    lines: [
      { text: 'MAISON', fontFamily: 'Cinzel', fontSize: 32, fontWeight: '700', uppercase: true, letterSpacing: 6, color: '#F5D08A', yOffset: -4 },
      { text: 'PARIS · 1924', fontFamily: 'Cormorant Garamond', fontSize: 16, fontWeight: '600', italic: true, letterSpacing: 3, color: '#E7E5E4', yOffset: 5 },
    ],
  },
  {
    id: 'quiet-luxury',
    name: 'Quiet Luxury',
    category: 'luxury',
    cardBg: '#f6f2eb',
    lines: [
      { text: 'TIMELESS', fontFamily: 'Bodoni Moda', fontSize: 30, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#1C1917', yOffset: -4.5 },
      { text: 'Autumn Collection', fontFamily: 'Instrument Serif', fontSize: 22, fontWeight: 'normal', italic: true, color: '#78716C', yOffset: 5 },
    ],
  },
  {
    id: 'gold-estate',
    name: 'Gold Estate',
    category: 'luxury',
    cardBg: '#12100c',
    lines: [
      { text: 'NOIR', fontFamily: 'Cinzel Decorative', fontSize: 32, fontWeight: '900', uppercase: true, letterSpacing: 4, color: '#EAB308', textShadow: '0 2px 10px rgba(234,179,8,0.35)', yOffset: -4.5 },
      { text: 'PRIVATE RESERVE', fontFamily: 'DM Sans', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#D6D3D1', yOffset: 5 },
    ],
  },
  {
    id: 'velvet-rose',
    name: 'Velvet Rose',
    category: 'luxury',
    cardBg: '#271319',
    lines: [
      { text: 'Velvet', fontFamily: 'Great Vibes', fontSize: 40, fontWeight: 'normal', color: '#FECDD3', yOffset: -4 },
      { text: 'COUTURE', fontFamily: 'Playfair Display', fontSize: 20, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#FDE68A', yOffset: 5.5 },
    ],
  },
  {
    id: 'champagne-club',
    name: 'Champagne Club',
    category: 'luxury',
    cardBg: '#191714',
    lines: [
      { text: 'THE', fontFamily: 'Inter', fontSize: 12, fontWeight: '600', uppercase: true, letterSpacing: 6, color: '#D4AF37', yOffset: -6.5 },
      { text: 'SALON', fontFamily: 'Prata', fontSize: 34, fontWeight: 'normal', uppercase: true, letterSpacing: 4, color: '#FAF7F0', yOffset: 1 },
      { text: 'FINE LIVING', fontFamily: 'Inter', fontSize: 11, fontWeight: '500', uppercase: true, letterSpacing: 4, color: '#A8A29E', yOffset: 7.5 },
    ],
  },
  {
    id: 'silk-minimal',
    name: 'Silk Minimal',
    category: 'luxury',
    cardBg: '#ece7e1',
    lines: [
      { text: 'atelier', fontFamily: 'Cormorant Garamond', fontSize: 36, fontWeight: '600', italic: true, color: '#292524', yOffset: -4 },
      { text: 'BOTANICAL STUDIO', fontFamily: 'Work Sans', fontSize: 12, fontWeight: '600', uppercase: true, letterSpacing: 3, color: '#57534E', yOffset: 5.5 },
    ],
  },
  {
    id: 'obsidian-watch',
    name: 'Obsidian Watch',
    category: 'luxury',
    cardBg: '#09090b',
    lines: [
      { text: 'CHRONO', fontFamily: 'Cinzel', fontSize: 28, fontWeight: '900', uppercase: true, letterSpacing: 5, color: '#FFFFFF', yOffset: -4.5 },
      { text: 'SWISS AUTOMATIC', fontFamily: 'JetBrains Mono', fontSize: 12, fontWeight: '500', uppercase: true, letterSpacing: 3, color: '#A1A1AA', yOffset: 5 },
    ],
  },
  {
    id: 'ivory-gala',
    name: 'Ivory Gala',
    category: 'luxury',
    cardBg: '#f9f5ee',
    lines: [
      { text: 'ROYAL', fontFamily: 'Playfair Display', fontSize: 30, fontWeight: '900', uppercase: true, letterSpacing: 3, color: '#1F2937', yOffset: -4.5 },
      { text: 'Soirée', fontFamily: 'Allura', fontSize: 34, fontWeight: 'normal', color: '#B45309', yOffset: 5 },
    ],
  },
  {
    id: 'emerald-jewels',
    name: 'Emerald Jewels',
    category: 'luxury',
    cardBg: '#062c22',
    lines: [
      { text: 'EMERALD', fontFamily: 'DM Serif Display', fontSize: 30, fontWeight: 'normal', uppercase: true, letterSpacing: 2, color: '#FDE68A', yOffset: -4.5 },
      { text: 'Fine Jewelry', fontFamily: 'Alex Brush', fontSize: 28, fontWeight: 'normal', color: '#A7F3D0', yOffset: 5 },
    ],
  },
  {
    id: 'monarch-edition',
    name: 'Monarch Edition',
    category: 'luxury',
    cardBg: '#1c1523',
    lines: [
      { text: 'MONARCH', fontFamily: 'Abril Fatface', fontSize: 28, fontWeight: 'normal', uppercase: true, letterSpacing: 2, color: '#F3E8FF', yOffset: -4.5 },
      { text: 'NUMBERED SERIES', fontFamily: 'Syne', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#C084FC', yOffset: 5 },
    ],
  },

  // ── 3. EDITORIAL & MAGAZINE (10) ──
  {
    id: 'sunday-times',
    name: 'Sunday Issue',
    category: 'editorial',
    cardBg: '#f5f5f0',
    lines: [
      { text: 'THE ISSUE', fontFamily: 'Instrument Serif', fontSize: 38, fontWeight: 'normal', color: '#111111', yOffset: -4 },
      { text: 'Culture · Design · Form', fontFamily: 'Inter', fontSize: 13, fontWeight: '500', letterSpacing: 1, color: '#525252', yOffset: 5.5 },
    ],
  },
  {
    id: 'cormorant-syne',
    name: 'Modern Print',
    category: 'editorial',
    cardBg: '#101012',
    lines: [
      { text: 'Artform', fontFamily: 'Cormorant Garamond', fontSize: 38, fontWeight: '700', italic: true, color: '#FFFFFF', yOffset: -4.5 },
      { text: 'VOL. 04', fontFamily: 'Syne', fontSize: 18, fontWeight: '800', uppercase: true, letterSpacing: 5, color: '#F97316', yOffset: 5 },
    ],
  },
  {
    id: 'fraunces-journal',
    name: 'Warm Journal',
    category: 'editorial',
    cardBg: '#fdf6ec',
    lines: [
      { text: 'Field Notes', fontFamily: 'Fraunces', fontSize: 32, fontWeight: '900', color: '#7C2D12', yOffset: -4 },
      { text: 'ESSAYS ON CRAFT', fontFamily: 'Work Sans', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#B45309', yOffset: 5.5 },
    ],
  },
  {
    id: 'new-wave-mag',
    name: 'New Wave Mag',
    category: 'editorial',
    cardBg: '#ffedd5',
    lines: [
      { text: 'NEW WAVE', fontFamily: 'Archivo Black', fontSize: 28, fontWeight: '900', uppercase: true, color: '#09090B', yOffset: -4.5 },
      { text: 'Architecture Weekly', fontFamily: 'Source Serif 4', fontSize: 17, fontWeight: '600', italic: true, color: '#EA580C', yOffset: 5 },
    ],
  },
  {
    id: 'press-gazette',
    name: 'Press Gazette',
    category: 'editorial',
    cardBg: '#eae8e1',
    lines: [
      { text: 'DAILY', fontFamily: 'Merriweather', fontSize: 28, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#18181B', yOffset: -4.5 },
      { text: 'DISPATCH · 2026', fontFamily: 'DM Mono', fontSize: 13, fontWeight: '500', uppercase: true, letterSpacing: 2, color: '#52525B', yOffset: 5 },
    ],
  },
  {
    id: 'muse-gallery',
    name: 'Muse Gallery',
    category: 'editorial',
    cardBg: '#18181b',
    lines: [
      { text: 'MUSE', fontFamily: 'Bodoni Moda', fontSize: 38, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#F4F4F5', yOffset: -4 },
      { text: 'EXHIBITION CATALOG', fontFamily: 'Plus Jakarta Sans', fontSize: 12, fontWeight: '600', uppercase: true, letterSpacing: 3, color: '#F472B6', yOffset: 5.5 },
    ],
  },
  {
    id: 'ink-serif',
    name: 'Ink & Paper',
    category: 'editorial',
    cardBg: '#fafaf9',
    lines: [
      { text: 'Quiet', fontFamily: 'EB Garamond', fontSize: 36, fontWeight: '700', italic: true, color: '#0F172A', yOffset: -4.5 },
      { text: 'STORIES', fontFamily: 'Oswald', fontSize: 22, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#334155', yOffset: 5 },
    ],
  },
  {
    id: 'folio-press',
    name: 'Folio Press',
    category: 'editorial',
    cardBg: '#1e293b',
    lines: [
      { text: 'FOLIO', fontFamily: 'DM Serif Display', fontSize: 36, fontWeight: 'normal', uppercase: true, letterSpacing: 3, color: '#F8FAFC', yOffset: -4.5 },
      { text: 'Typography Review', fontFamily: 'Lora', fontSize: 16, fontWeight: 'normal', italic: true, color: '#38BDF8', yOffset: 5 },
    ],
  },
  {
    id: 'monograph-09',
    name: 'Monograph 09',
    category: 'editorial',
    cardBg: '#0c0a09',
    lines: [
      { text: 'NO. 09', fontFamily: 'Space Mono', fontSize: 14, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#FACC15', yOffset: -5.5 },
      { text: 'FORMWORK', fontFamily: 'Playfair Display', fontSize: 30, fontWeight: '900', uppercase: true, color: '#FFFFFF', yOffset: 3 },
    ],
  },
  {
    id: 'edition-red',
    name: 'Crimson Edition',
    category: 'editorial',
    cardBg: '#7f1d1d',
    lines: [
      { text: 'SPECIAL', fontFamily: 'Inter', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#FECACA', yOffset: -5.5 },
      { text: 'EDITION', fontFamily: 'Abril Fatface', fontSize: 34, fontWeight: 'normal', uppercase: true, color: '#FFFFFF', yOffset: 3 },
    ],
  },

  // ── 4. RETRO & VINTAGE (10) ──
  {
    id: 'groovy-70s',
    name: 'Groovy 70s',
    category: 'retro',
    cardBg: '#fef3c7',
    lines: [
      { text: 'GROOVY', fontFamily: 'Titan One', fontSize: 32, fontWeight: 'normal', uppercase: true, color: '#EA580C', textShadow: '3px 3px 0 #7C2D12', yOffset: -4 },
      { text: 'SUMMER \'74', fontFamily: 'Pacifico', fontSize: 22, fontWeight: 'normal', color: '#B45309', yOffset: 5.5 },
    ],
  },
  {
    id: 'retro-diner',
    name: 'Retro Diner',
    category: 'retro',
    cardBg: '#1e3a5f',
    lines: [
      { text: 'Classic', fontFamily: 'Lobster', fontSize: 36, fontWeight: 'normal', color: '#FDE047', textShadow: '2px 2px 0 #B91C1C', yOffset: -4 },
      { text: 'BURGERS & SHAKES', fontFamily: 'Bebas Neue', fontSize: 20, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#FFFFFF', yOffset: 5.5 },
    ],
  },
  {
    id: 'disco-fever',
    name: 'Disco Fever',
    category: 'retro',
    cardBg: 'linear-gradient(135deg, #4c1d95 0%, #be185d 100%)',
    lines: [
      { text: 'DISCO', fontFamily: 'Bungee', fontSize: 36, fontWeight: '900', uppercase: true, color: '#FDE047', strokeColor: '#701A75', strokeWidth: 1.5, yOffset: -4.5 },
      { text: 'FEVER NIGHT', fontFamily: 'Righteous', fontSize: 18, fontWeight: 'normal', uppercase: true, letterSpacing: 3, color: '#FFFFFF', yOffset: 5 },
    ],
  },
  {
    id: 'vinyl-club',
    name: 'Vinyl Club',
    category: 'retro',
    cardBg: '#27272a',
    lines: [
      { text: 'ANALOG', fontFamily: 'Archivo Black', fontSize: 30, fontWeight: '900', uppercase: true, color: '#F59E0B', textShadow: '2px 2px 0 #09090B', yOffset: -4.5 },
      { text: 'RECORDS · LP', fontFamily: 'Space Mono', fontSize: 14, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#E4E4E7', yOffset: 5 },
    ],
  },
  {
    id: 'polaroid-days',
    name: 'Polaroid Days',
    category: 'retro',
    cardBg: '#f5efe6',
    lines: [
      { text: 'GOOD TIMES', fontFamily: 'Fraunces', fontSize: 28, fontWeight: '800', uppercase: true, color: '#0F766E', yOffset: -4.5 },
      { text: 'captured on film', fontFamily: 'Caveat', fontSize: 26, fontWeight: '700', color: '#D97706', yOffset: 5 },
    ],
  },
  {
    id: 'vintage-surf',
    name: 'Vintage Surf',
    category: 'retro',
    cardBg: '#0e7490',
    lines: [
      { text: 'SUNSET', fontFamily: 'Luckiest Guy', fontSize: 32, fontWeight: 'normal', uppercase: true, letterSpacing: 2, color: '#FEF08A', textShadow: '2px 3px 0 #164E63', yOffset: -4 },
      { text: 'SURF CLUB', fontFamily: 'Oswald', fontSize: 18, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#FFFFFF', yOffset: 5.5 },
    ],
  },
  {
    id: 'cassette-tape',
    name: 'Cassette Tape',
    category: 'retro',
    cardBg: '#1c1917',
    lines: [
      { text: 'MIXTAPE', fontFamily: 'Bebas Neue', fontSize: 38, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#FB923C', yOffset: -4 },
      { text: 'SIDE A · 90 MIN', fontFamily: 'Courier New', fontSize: 14, fontWeight: '700', uppercase: true, color: '#FDE68A', yOffset: 5.5 },
    ],
  },
  {
    id: 'motown-gold',
    name: 'Motown Gold',
    category: 'retro',
    cardBg: '#3f1d0b',
    lines: [
      { text: 'SOUL', fontFamily: 'Abril Fatface', fontSize: 38, fontWeight: 'normal', uppercase: true, color: '#FBBF24', yOffset: -4.5 },
      { text: 'SATURDAY LIVE', fontFamily: 'DM Sans', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#FED7AA', yOffset: 5.5 },
    ],
  },
  {
    id: 'west-coast-90s',
    name: 'West Coast 90s',
    category: 'retro',
    cardBg: '#fdf2f8',
    lines: [
      { text: 'CHILL', fontFamily: 'Fredoka', fontSize: 36, fontWeight: '700', uppercase: true, color: '#DB2777', textShadow: '2px 2px 0 #0EA5E9', yOffset: -4 },
      { text: 'VIBES ONLY', fontFamily: 'Rubik', fontSize: 15, fontWeight: '800', uppercase: true, letterSpacing: 3, color: '#0F172A', yOffset: 5.5 },
    ],
  },
  {
    id: 'arcade-8bit',
    name: 'Retro 8-Bit',
    category: 'retro',
    cardBg: '#172554',
    lines: [
      { text: 'GAME ON', fontFamily: 'Press Start 2P', fontSize: 18, fontWeight: 'normal', uppercase: true, color: '#4ADE80', yOffset: -4.5 },
      { text: 'HIGH SCORE 9999', fontFamily: 'JetBrains Mono', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 1, color: '#FDE047', yOffset: 5 },
    ],
  },

  // ── 5. SOCIAL MEDIA & CREATORS (10) ──
  {
    id: 'viral-hook',
    name: 'Viral Hook',
    category: 'social',
    cardBg: '#09090b',
    lines: [
      { text: 'STOP', fontFamily: 'Anton', fontSize: 38, fontWeight: 'normal', uppercase: true, color: '#FACC15', yOffset: -4.5 },
      { text: 'SCROLLING', fontFamily: 'Inter', fontSize: 20, fontWeight: '900', uppercase: true, letterSpacing: 2, color: '#FFFFFF', bgPill: '#EF4444', yOffset: 5.5 },
    ],
  },
  {
    id: 'pov-aesthetic',
    name: 'POV Aesthetic',
    category: 'social',
    cardBg: 'linear-gradient(135deg, #312e81 0%, #581c87 100%)',
    lines: [
      { text: 'POV:', fontFamily: 'Space Grotesk', fontSize: 16, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#A5F3FC', yOffset: -5.5 },
      { text: 'Life lately', fontFamily: 'Instrument Serif', fontSize: 36, fontWeight: 'normal', italic: true, color: '#FFFFFF', yOffset: 3 },
    ],
  },
  {
    id: 'day-in-life',
    name: 'Day In My Life',
    category: 'social',
    cardBg: '#fef9c3',
    lines: [
      { text: 'day in', fontFamily: 'Caveat', fontSize: 30, fontWeight: '700', color: '#713F12', yOffset: -5 },
      { text: 'MY LIFE', fontFamily: 'Bricolage Grotesque', fontSize: 30, fontWeight: '800', uppercase: true, color: '#18181B', yOffset: 4.5 },
    ],
  },
  {
    id: 'podcast-drop',
    name: 'Podcast Drop',
    category: 'social',
    cardBg: '#0f172a',
    lines: [
      { text: 'NEW EPISODE', fontFamily: 'DM Mono', fontSize: 12, fontWeight: '500', uppercase: true, letterSpacing: 3, color: '#00FF85', yOffset: -5.5 },
      { text: 'LET\'S TALK', fontFamily: 'Syne', fontSize: 30, fontWeight: '800', uppercase: true, color: '#FFFFFF', yOffset: 3.5 },
    ],
  },
  {
    id: 'story-time',
    name: 'Story Time',
    category: 'social',
    cardBg: '#ec4899',
    lines: [
      { text: 'STORY', fontFamily: 'Archivo Black', fontSize: 32, fontWeight: '900', uppercase: true, color: '#FFFFFF', yOffset: -4.5 },
      { text: 'TIME!!', fontFamily: 'Permanent Marker', fontSize: 28, fontWeight: 'normal', color: '#FEF08A', yOffset: 5 },
    ],
  },
  {
    id: 'hot-take',
    name: 'Hot Take',
    category: 'social',
    cardBg: '#18181b',
    lines: [
      { text: 'UNPOPULAR', fontFamily: 'Bebas Neue', fontSize: 32, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#FFFFFF', yOffset: -4.5 },
      { text: 'OPINION', fontFamily: 'Bebas Neue', fontSize: 36, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#000000', bgPill: '#00FF85', yOffset: 5 },
    ],
  },
  {
    id: 'save-this',
    name: 'Save This Post',
    category: 'social',
    cardBg: '#eff6ff',
    lines: [
      { text: 'SAVE THIS', fontFamily: 'Poppins', fontSize: 28, fontWeight: '900', uppercase: true, color: '#1D4ED8', yOffset: -4.5 },
      { text: 'for later →', fontFamily: 'Playfair Display', fontSize: 22, fontWeight: '600', italic: true, color: '#0F172A', yOffset: 5 },
    ],
  },
  {
    id: 'grwm-soft',
    name: 'GRWM Soft',
    category: 'social',
    cardBg: '#fce7f3',
    lines: [
      { text: 'GRWM', fontFamily: 'Fredoka', fontSize: 36, fontWeight: '700', uppercase: true, color: '#BE185D', yOffset: -4.5 },
      { text: 'morning glow', fontFamily: 'Sacramento', fontSize: 28, fontWeight: 'normal', color: '#831843', yOffset: 5 },
    ],
  },
  {
    id: 'creator-tip',
    name: 'Creator Tip',
    category: 'social',
    cardBg: '#111827',
    lines: [
      { text: 'PRO TIP #07', fontFamily: 'Inter', fontSize: 12, fontWeight: '800', uppercase: true, letterSpacing: 2, color: '#090909', bgPill: '#38BDF8', yOffset: -5.5 },
      { text: 'Level Up', fontFamily: 'Plus Jakarta Sans', fontSize: 30, fontWeight: '800', color: '#FFFFFF', yOffset: 4 },
    ],
  },
  {
    id: 'reels-cover',
    name: 'Reels Cover',
    category: 'social',
    cardBg: 'linear-gradient(135deg, #f97316 0%, #db2777 100%)',
    lines: [
      { text: '3 SECRETS', fontFamily: 'Montserrat', fontSize: 28, fontWeight: '900', uppercase: true, color: '#FFFFFF', textShadow: '0 2px 10px rgba(0,0,0,0.35)', yOffset: -4 },
      { text: 'nobody tells you', fontFamily: 'Dancing Script', fontSize: 26, fontWeight: 'bold', color: '#FEF08A', yOffset: 5 },
    ],
  },

  // ── 6. ECOMMERCE & PROMOS (10) ──
  {
    id: 'flash-sale-50',
    name: 'Flash Sale 50%',
    category: 'ecommerce',
    cardBg: '#dc2626',
    lines: [
      { text: '50% OFF', fontFamily: 'Anton', fontSize: 38, fontWeight: 'normal', uppercase: true, color: '#FEF08A', yOffset: -4.5 },
      { text: 'FLASH SALE', fontFamily: 'Inter', fontSize: 16, fontWeight: '800', uppercase: true, letterSpacing: 4, color: '#FFFFFF', yOffset: 5.5 },
    ],
  },
  {
    id: 'new-drop',
    name: 'New Drop',
    category: 'ecommerce',
    cardBg: '#09090b',
    lines: [
      { text: 'JUST', fontFamily: 'Space Grotesk', fontSize: 16, fontWeight: '700', uppercase: true, letterSpacing: 5, color: '#A1A1AA', yOffset: -5.5 },
      { text: 'DROPPED', fontFamily: 'Syne', fontSize: 32, fontWeight: '800', uppercase: true, color: '#00FF85', yOffset: 3 },
    ],
  },
  {
    id: 'black-friday',
    name: 'Black Friday',
    category: 'ecommerce',
    cardBg: '#000000',
    lines: [
      { text: 'BLACK', fontFamily: 'Bebas Neue', fontSize: 34, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#FFFFFF', yOffset: -5 },
      { text: 'FRIDAY', fontFamily: 'Bebas Neue', fontSize: 38, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#FF5577', yOffset: 4.5 },
    ],
  },
  {
    id: 'limited-edition',
    name: 'Limited Edition',
    category: 'ecommerce',
    cardBg: '#f8fafc',
    lines: [
      { text: 'LIMITED', fontFamily: 'Archivo Black', fontSize: 28, fontWeight: '900', uppercase: true, color: '#0F172A', yOffset: -4.5 },
      { text: 'RELEASE · 250 PCS', fontFamily: 'JetBrains Mono', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#2563EB', yOffset: 5 },
    ],
  },
  {
    id: 'free-shipping',
    name: 'Free Shipping',
    category: 'ecommerce',
    cardBg: '#065f46',
    lines: [
      { text: 'FREE', fontFamily: 'Outfit', fontSize: 36, fontWeight: '900', uppercase: true, color: '#A7F3D0', yOffset: -4.5 },
      { text: 'SHIPPING', fontFamily: 'Outfit', fontSize: 22, fontWeight: '800', uppercase: true, letterSpacing: 4, color: '#FFFFFF', yOffset: 5 },
    ],
  },
  {
    id: 'summer-clearance',
    name: 'Summer Sale',
    category: 'ecommerce',
    cardBg: '#fbbf24',
    lines: [
      { text: 'Summer', fontFamily: 'Pacifico', fontSize: 30, fontWeight: 'normal', color: '#78350F', yOffset: -5 },
      { text: 'CLEARANCE', fontFamily: 'Oswald', fontSize: 28, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#111827', yOffset: 5 },
    ],
  },
  {
    id: 'bestseller-tag',
    name: 'Bestseller Tag',
    category: 'ecommerce',
    cardBg: '#1e1b4b',
    lines: [
      { text: '★ TOP RATED', fontFamily: 'Inter', fontSize: 12, fontWeight: '800', uppercase: true, letterSpacing: 2, color: '#090909', bgPill: '#FACC15', yOffset: -5.5 },
      { text: 'BESTSELLER', fontFamily: 'Montserrat', fontSize: 26, fontWeight: '900', uppercase: true, letterSpacing: 2, color: '#FFFFFF', yOffset: 4 },
    ],
  },
  {
    id: 'shop-now',
    name: 'Shop Now CTA',
    category: 'ecommerce',
    cardBg: '#fdf2f8',
    lines: [
      { text: 'FRESH', fontFamily: 'Fraunces', fontSize: 30, fontWeight: '900', uppercase: true, color: '#BE123C', yOffset: -4.5 },
      { text: 'SHOP NOW →', fontFamily: 'Inter', fontSize: 13, fontWeight: '800', uppercase: true, letterSpacing: 2, color: '#FFFFFF', bgPill: '#111827', yOffset: 5.5 },
    ],
  },
  {
    id: 'cyber-monday',
    name: 'Cyber Monday',
    category: 'ecommerce',
    cardBg: '#020617',
    lines: [
      { text: 'CYBER', fontFamily: 'Orbitron', fontSize: 30, fontWeight: '900', uppercase: true, letterSpacing: 3, color: '#38BDF8', yOffset: -4.5 },
      { text: 'MONDAY · 70%', fontFamily: 'DM Mono', fontSize: 14, fontWeight: '500', uppercase: true, letterSpacing: 2, color: '#A855F7', yOffset: 5 },
    ],
  },
  {
    id: 'bundle-save',
    name: 'Bundle & Save',
    category: 'ecommerce',
    cardBg: '#fff7ed',
    lines: [
      { text: 'BUNDLE', fontFamily: 'Rubik', fontSize: 30, fontWeight: '800', uppercase: true, color: '#C2410C', yOffset: -4.5 },
      { text: '& save $40', fontFamily: 'Instrument Serif', fontSize: 26, fontWeight: 'normal', italic: true, color: '#1C1917', yOffset: 5 },
    ],
  },

  // ── 7. EVENTS & INVITES (10) ──
  {
    id: 'save-the-date',
    name: 'Save The Date',
    category: 'events',
    cardBg: '#fdfaf6',
    lines: [
      { text: 'SAVE THE', fontFamily: 'Inter', fontSize: 12, fontWeight: '600', uppercase: true, letterSpacing: 5, color: '#78716C', yOffset: -5.5 },
      { text: 'Date', fontFamily: 'Great Vibes', fontSize: 44, fontWeight: 'normal', color: '#44403C', yOffset: 3 },
    ],
  },
  {
    id: 'music-fest',
    name: 'Music Festival',
    category: 'events',
    cardBg: 'linear-gradient(135deg, #065f46 0%, #1d4ed8 100%)',
    lines: [
      { text: 'ECHOES', fontFamily: 'Bungee', fontSize: 30, fontWeight: '900', uppercase: true, color: '#FEF08A', yOffset: -4.5 },
      { text: 'LIVE · JULY 18', fontFamily: 'Space Grotesk', fontSize: 15, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#FFFFFF', yOffset: 5 },
    ],
  },
  {
    id: 'birthday-bash',
    name: 'Birthday Bash',
    category: 'events',
    cardBg: '#fef3c7',
    lines: [
      { text: 'HAPPY', fontFamily: 'Fredoka', fontSize: 26, fontWeight: '700', uppercase: true, color: '#DB2777', yOffset: -5 },
      { text: 'Birthday!', fontFamily: 'Pacifico', fontSize: 32, fontWeight: 'normal', color: '#7C3AED', yOffset: 4.5 },
    ],
  },
  {
    id: 'design-summit',
    name: 'Design Summit',
    category: 'events',
    cardBg: '#09090b',
    lines: [
      { text: 'DESIGN', fontFamily: 'Unbounded', fontSize: 26, fontWeight: '900', uppercase: true, color: '#FFFFFF', yOffset: -4.5 },
      { text: 'SUMMIT 2026', fontFamily: 'DM Mono', fontSize: 15, fontWeight: '500', uppercase: true, letterSpacing: 3, color: '#0099FF', yOffset: 5 },
    ],
  },
  {
    id: 'rsvp-wedding',
    name: 'Wedding RSVP',
    category: 'events',
    cardBg: '#f5f0e8',
    lines: [
      { text: 'Maya & Liam', fontFamily: 'Alex Brush', fontSize: 36, fontWeight: 'normal', color: '#3F3A32', yOffset: -4 },
      { text: 'SEPTEMBER 22', fontFamily: 'Cinzel', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#856A3F', yOffset: 5.5 },
    ],
  },
  {
    id: 'dj-night',
    name: 'DJ Night',
    category: 'events',
    cardBg: '#0a0a1a',
    lines: [
      { text: 'AFTER', fontFamily: 'Anton', fontSize: 36, fontWeight: 'normal', uppercase: true, color: '#FFFFFF', yOffset: -5 },
      { text: 'HOURS', fontFamily: 'Anton', fontSize: 36, fontWeight: 'normal', uppercase: true, color: '#38BDF8', textShadow: '0 0 18px rgba(56,189,248,0.85)', yOffset: 5 },
    ],
  },
  {
    id: 'charity-gala',
    name: 'Charity Gala',
    category: 'events',
    cardBg: '#1c1917',
    lines: [
      { text: 'ANNUAL', fontFamily: 'Work Sans', fontSize: 12, fontWeight: '600', uppercase: true, letterSpacing: 5, color: '#FCD34D', yOffset: -5.5 },
      { text: 'Starlight Gala', fontFamily: 'Cormorant Garamond', fontSize: 30, fontWeight: '700', italic: true, color: '#FFFFFF', yOffset: 3.5 },
    ],
  },
  {
    id: 'art-opening',
    name: 'Art Opening',
    category: 'events',
    cardBg: '#f4f4f5',
    lines: [
      { text: 'OPEN', fontFamily: 'Oswald', fontSize: 32, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#09090B', yOffset: -4.5 },
      { text: 'STUDIO NIGHT', fontFamily: 'Space Mono', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#E11D48', yOffset: 5 },
    ],
  },
  {
    id: 'rooftop-party',
    name: 'Rooftop Party',
    category: 'events',
    cardBg: 'linear-gradient(135deg, #fb7185 0%, #f59e0b 100%)',
    lines: [
      { text: 'ROOFTOP', fontFamily: 'Archivo Black', fontSize: 28, fontWeight: '900', uppercase: true, color: '#FFFFFF', yOffset: -4.5 },
      { text: 'SUNDOWNER', fontFamily: 'Righteous', fontSize: 18, fontWeight: 'normal', uppercase: true, letterSpacing: 3, color: '#450A0A', yOffset: 5 },
    ],
  },
  {
    id: 'webinar-live',
    name: 'Live Webinar',
    category: 'events',
    cardBg: '#172554',
    lines: [
      { text: '● LIVE', fontFamily: 'Inter', fontSize: 12, fontWeight: '800', uppercase: true, letterSpacing: 2, color: '#FFFFFF', bgPill: '#EF4444', yOffset: -5.5 },
      { text: 'MASTERCLASS', fontFamily: 'Plus Jakarta Sans', fontSize: 26, fontWeight: '800', uppercase: true, color: '#FFFFFF', yOffset: 4 },
    ],
  },

  // ── 8. LIFESTYLE, CAFE & FOOD (10) ──
  {
    id: 'espresso-bar',
    name: 'Espresso Bar',
    category: 'lifestyle',
    cardBg: '#3c2415',
    lines: [
      { text: 'FRESH', fontFamily: 'Fraunces', fontSize: 30, fontWeight: '800', uppercase: true, color: '#FDE68A', yOffset: -4.5 },
      { text: 'Coffee Bar', fontFamily: 'Satisfy', fontSize: 26, fontWeight: 'normal', color: '#FED7AA', yOffset: 5 },
    ],
  },
  {
    id: 'matcha-club',
    name: 'Matcha Club',
    category: 'lifestyle',
    cardBg: '#ecfccb',
    lines: [
      { text: 'MATCHA', fontFamily: 'Bricolage Grotesque', fontSize: 30, fontWeight: '800', uppercase: true, color: '#365314', yOffset: -4.5 },
      { text: 'morning ritual', fontFamily: 'Instrument Serif', fontSize: 22, fontWeight: 'normal', italic: true, color: '#4D7C0F', yOffset: 5 },
    ],
  },
  {
    id: 'bakery-menu',
    name: 'Artisan Bakery',
    category: 'lifestyle',
    cardBg: '#fef3e2',
    lines: [
      { text: 'Sourdough', fontFamily: 'Playfair Display', fontSize: 30, fontWeight: '700', italic: true, color: '#78350F', yOffset: -4.5 },
      { text: 'BAKED DAILY', fontFamily: 'Work Sans', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#B45309', yOffset: 5 },
    ],
  },
  {
    id: 'yoga-calm',
    name: 'Yoga & Calm',
    category: 'lifestyle',
    cardBg: '#e0f2fe',
    lines: [
      { text: 'Breathe', fontFamily: 'Sacramento', fontSize: 38, fontWeight: 'normal', color: '#0C4A6E', yOffset: -4 },
      { text: 'FLOW STUDIO', fontFamily: 'Lexend', fontSize: 14, fontWeight: '600', uppercase: true, letterSpacing: 4, color: '#0284C7', yOffset: 5.5 },
    ],
  },
  {
    id: 'organic-market',
    name: 'Organic Market',
    category: 'lifestyle',
    cardBg: '#14532d',
    lines: [
      { text: 'FARM', fontFamily: 'Amatic SC', fontSize: 40, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#DCFCE7', yOffset: -4.5 },
      { text: 'TO TABLE', fontFamily: 'Lora', fontSize: 16, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#FDE047', yOffset: 5.5 },
    ],
  },
  {
    id: 'wanderlust',
    name: 'Wanderlust',
    category: 'lifestyle',
    cardBg: '#0c4a6e',
    lines: [
      { text: 'Explore', fontFamily: 'Dancing Script', fontSize: 34, fontWeight: 'bold', color: '#BAE6FD', yOffset: -4.5 },
      { text: 'BEYOND MAPS', fontFamily: 'Montserrat', fontSize: 15, fontWeight: '800', uppercase: true, letterSpacing: 4, color: '#FFFFFF', yOffset: 5 },
    ],
  },
  {
    id: 'gelato-shop',
    name: 'Gelato Shop',
    category: 'lifestyle',
    cardBg: '#fce7f3',
    lines: [
      { text: 'DOLCE', fontFamily: 'Titan One', fontSize: 30, fontWeight: 'normal', uppercase: true, color: '#E11D48', yOffset: -4.5 },
      { text: 'gelato bar', fontFamily: 'Kalam', fontSize: 22, fontWeight: '700', color: '#0284C7', yOffset: 5 },
    ],
  },
  {
    id: 'fitness-club',
    name: 'Fitness Club',
    category: 'lifestyle',
    cardBg: '#111827',
    lines: [
      { text: 'SWEAT', fontFamily: 'Russo One', fontSize: 32, fontWeight: 'normal', uppercase: true, color: '#F97316', yOffset: -4.5 },
      { text: 'REPEAT DAILY', fontFamily: 'Inter', fontSize: 14, fontWeight: '800', uppercase: true, letterSpacing: 4, color: '#FFFFFF', yOffset: 5 },
    ],
  },
  {
    id: 'plant-home',
    name: 'Greenhouse',
    category: 'lifestyle',
    cardBg: '#f0fdf4',
    lines: [
      { text: 'GROW', fontFamily: 'DM Serif Display', fontSize: 34, fontWeight: 'normal', uppercase: true, color: '#166534', yOffset: -4.5 },
      { text: 'slowly & well', fontFamily: 'Caveat', fontSize: 24, fontWeight: '600', color: '#15803D', yOffset: 5 },
    ],
  },
  {
    id: 'pizza-night',
    name: 'Pizza Night',
    category: 'lifestyle',
    cardBg: '#991b1b',
    lines: [
      { text: 'WOOD FIRED', fontFamily: 'Bebas Neue', fontSize: 18, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#FEF08A', yOffset: -5.5 },
      { text: 'PIZZERIA', fontFamily: 'Lobster', fontSize: 32, fontWeight: 'normal', color: '#FFFFFF', yOffset: 3.5 },
    ],
  },

  // ── 9. MINIMAL & CLEAN (9) ──
  {
    id: 'nordic-clean',
    name: 'Nordic Clean',
    category: 'minimal',
    cardBg: '#fafafa',
    lines: [
      { text: 'LESS', fontFamily: 'Plus Jakarta Sans', fontSize: 32, fontWeight: '800', uppercase: true, letterSpacing: 6, color: '#171717', yOffset: -4.5 },
      { text: 'is always more', fontFamily: 'Inter', fontSize: 14, fontWeight: 'normal', letterSpacing: 1, color: '#737373', yOffset: 5 },
    ],
  },
  {
    id: 'swiss-grid',
    name: 'Swiss Grid',
    category: 'minimal',
    cardBg: '#f4f4f5',
    lines: [
      { text: 'FORM', fontFamily: 'Inter', fontSize: 34, fontWeight: '900', uppercase: true, letterSpacing: -1, color: '#09090B', yOffset: -4.5 },
      { text: 'FOLLOWS FUNCTION', fontFamily: 'Inter', fontSize: 11, fontWeight: '600', uppercase: true, letterSpacing: 3, color: '#52525B', yOffset: 5 },
    ],
  },
  {
    id: 'mono-studio',
    name: 'Mono Studio',
    category: 'minimal',
    cardBg: '#090909',
    lines: [
      { text: 'OBJECT', fontFamily: 'Manrope', fontSize: 28, fontWeight: '800', uppercase: true, letterSpacing: 4, color: '#FFFFFF', yOffset: -4.5 },
      { text: 'DESIGN SYSTEM', fontFamily: 'DM Mono', fontSize: 11, fontWeight: 'normal', uppercase: true, letterSpacing: 3, color: '#A1A1AA', yOffset: 5 },
    ],
  },
  {
    id: 'calm-sand',
    name: 'Calm Sand',
    category: 'minimal',
    cardBg: '#efe9df',
    lines: [
      { text: 'Serene', fontFamily: 'DM Serif Display', fontSize: 36, fontWeight: 'normal', color: '#44403C', yOffset: -4.5 },
      { text: 'LIVING SPACES', fontFamily: 'DM Sans', fontSize: 12, fontWeight: '500', uppercase: true, letterSpacing: 4, color: '#78716C', yOffset: 5 },
    ],
  },
  {
    id: 'pure-white',
    name: 'Pure Focus',
    category: 'minimal',
    cardBg: '#ffffff',
    lines: [
      { text: 'Clarity.', fontFamily: 'Epilogue', fontSize: 34, fontWeight: '800', color: '#0A0A0A', yOffset: -4.5 },
      { text: 'Built for modern teams', fontFamily: 'Inter', fontSize: 13, fontWeight: 'normal', color: '#6B7280', yOffset: 5 },
    ],
  },
  {
    id: 'zen-line',
    name: 'Zen Line',
    category: 'minimal',
    cardBg: '#18181b',
    lines: [
      { text: 'STILL', fontFamily: 'Outfit', fontSize: 32, fontWeight: '600', uppercase: true, letterSpacing: 8, color: '#E4E4E7', yOffset: -4.5 },
      { text: 'water runs deep', fontFamily: 'Source Serif 4', fontSize: 15, fontWeight: 'normal', italic: true, color: '#A1A1AA', yOffset: 5 },
    ],
  },
  {
    id: 'soft-slate',
    name: 'Soft Slate',
    category: 'minimal',
    cardBg: '#e2e8f0',
    lines: [
      { text: 'NOTE', fontFamily: 'Space Grotesk', fontSize: 32, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#0F172A', yOffset: -4.5 },
      { text: 'COLLECTION 02', fontFamily: 'Space Mono', fontSize: 12, fontWeight: 'normal', uppercase: true, letterSpacing: 2, color: '#475569', yOffset: 5 },
    ],
  },
  {
    id: 'minimal-bio',
    name: 'Minimal Bio',
    category: 'minimal',
    cardBg: '#141414',
    lines: [
      { text: 'ALEX V.', fontFamily: 'Lexend', fontSize: 28, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#FFFFFF', yOffset: -4.5 },
      { text: 'Art Director', fontFamily: 'Inter', fontSize: 14, fontWeight: 'normal', letterSpacing: 1, color: '#9CA3AF', yOffset: 5 },
    ],
  },
  {
    id: 'architect-label',
    name: 'Architect',
    category: 'minimal',
    cardBg: '#f5f5f4',
    lines: [
      { text: 'STUDIO 12', fontFamily: 'Archivo', fontSize: 26, fontWeight: '800', uppercase: true, letterSpacing: 4, color: '#1C1917', yOffset: -4.5 },
      { text: 'SPATIAL DESIGN', fontFamily: 'Work Sans', fontSize: 11, fontWeight: '500', uppercase: true, letterSpacing: 4, color: '#78716C', yOffset: 5 },
    ],
  },

  // ── 10. TECH & SAAS (9) ──
  {
    id: 'ai-launch',
    name: 'AI Launch',
    category: 'tech',
    cardBg: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
    lines: [
      { text: 'GEN 4.0', fontFamily: 'JetBrains Mono', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#38BDF8', yOffset: -5.5 },
      { text: 'NEXT LEVEL', fontFamily: 'Space Grotesk', fontSize: 28, fontWeight: '700', uppercase: true, color: '#FFFFFF', yOffset: 3.5 },
    ],
  },
  {
    id: 'dev-terminal',
    name: 'Dev Terminal',
    category: 'tech',
    cardBg: '#09090b',
    lines: [
      { text: '> ship_fast', fontFamily: 'Fira Code', fontSize: 24, fontWeight: '700', color: '#22C55E', yOffset: -4.5 },
      { text: 'v2.4.0 PRODUCTION', fontFamily: 'DM Mono', fontSize: 12, fontWeight: '500', uppercase: true, letterSpacing: 2, color: '#71717A', yOffset: 5 },
    ],
  },
  {
    id: 'cloud-saas',
    name: 'Cloud SaaS',
    category: 'tech',
    cardBg: '#0b192c',
    lines: [
      { text: 'Scale', fontFamily: 'Bricolage Grotesque', fontSize: 34, fontWeight: '800', color: '#FFFFFF', yOffset: -4.5 },
      { text: 'WITHOUT LIMITS', fontFamily: 'Inter', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#0099FF', yOffset: 5 },
    ],
  },
  {
    id: 'crypto-quant',
    name: 'Quant Lab',
    category: 'tech',
    cardBg: '#020617',
    lines: [
      { text: 'QUANTUM', fontFamily: 'Orbitron', fontSize: 26, fontWeight: '900', uppercase: true, letterSpacing: 3, color: '#F8FAFC', yOffset: -4.5 },
      { text: 'DATA ENGINE', fontFamily: 'Space Mono', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#22D3EE', yOffset: 5 },
    ],
  },
  {
    id: 'api-docs',
    name: 'API Platform',
    category: 'tech',
    cardBg: '#f8fafc',
    lines: [
      { text: 'BUILD', fontFamily: 'Unbounded', fontSize: 28, fontWeight: '800', uppercase: true, color: '#0F172A', yOffset: -4.5 },
      { text: 'REST · GRAPHQL · SDK', fontFamily: 'JetBrains Mono', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 1.5, color: '#2563EB', yOffset: 5 },
    ],
  },
  {
    id: 'fintech-pro',
    name: 'Fintech Pro',
    category: 'tech',
    cardBg: '#064e3b',
    lines: [
      { text: 'LEDGER', fontFamily: 'Manrope', fontSize: 30, fontWeight: '800', uppercase: true, letterSpacing: 2, color: '#FFFFFF', yOffset: -4.5 },
      { text: 'SMART CAPITAL', fontFamily: 'DM Sans', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#34D399', yOffset: 5 },
    ],
  },
  {
    id: 'robotics-os',
    name: 'Robotics OS',
    category: 'tech',
    cardBg: '#18181b',
    lines: [
      { text: 'UNIT-07', fontFamily: 'Russo One', fontSize: 30, fontWeight: 'normal', uppercase: true, letterSpacing: 2, color: '#E4E4E7', yOffset: -4.5 },
      { text: 'AUTONOMOUS CORE', fontFamily: 'Fira Code', fontSize: 12, fontWeight: '500', uppercase: true, letterSpacing: 2, color: '#F59E0B', yOffset: 5 },
    ],
  },
  {
    id: 'shader-lab',
    name: 'Shader Lab',
    category: 'tech',
    cardBg: 'linear-gradient(135deg, #3b0764 0%, #0f172a 100%)',
    lines: [
      { text: 'WebGL', fontFamily: 'Syne', fontSize: 32, fontWeight: '800', color: '#E879F9', yOffset: -4.5 },
      { text: 'REALTIME MOTION', fontFamily: 'Inter', fontSize: 12, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#CBD5E1', yOffset: 5 },
    ],
  },
  {
    id: 'beta-release',
    name: 'Beta Release',
    category: 'tech',
    cardBg: '#0c111d',
    lines: [
      { text: 'EARLY ACCESS', fontFamily: 'Inter', fontSize: 11, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#090909', bgPill: '#A3E635', yOffset: -5.5 },
      { text: 'JOIN BETA', fontFamily: 'Plus Jakarta Sans', fontSize: 28, fontWeight: '800', uppercase: true, color: '#FFFFFF', yOffset: 4 },
    ],
  },

  // ── 11. BOLD POSTER & IMPACT (8) ──
  {
    id: 'loud-statement',
    name: 'Loud Statement',
    category: 'bold',
    cardBg: '#fde047',
    lines: [
      { text: 'BREAK', fontFamily: 'Anton', fontSize: 38, fontWeight: 'normal', uppercase: true, color: '#09090B', yOffset: -5 },
      { text: 'THE RULES', fontFamily: 'Oswald', fontSize: 24, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#DC2626', yOffset: 5 },
    ],
  },
  {
    id: 'brutalist-box',
    name: 'Brutalist Box',
    category: 'bold',
    cardBg: '#2563eb',
    lines: [
      { text: 'NOISE', fontFamily: 'Archivo Black', fontSize: 34, fontWeight: '900', uppercase: true, color: '#FFFFFF', strokeColor: '#000000', strokeWidth: 1.5, yOffset: -4.5 },
      { text: 'FEST · 2026', fontFamily: 'Space Mono', fontSize: 14, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#000000', bgPill: '#FACC15', yOffset: 5.5 },
    ],
  },
  {
    id: 'street-poster',
    name: 'Street Poster',
    category: 'bold',
    cardBg: '#18181b',
    lines: [
      { text: 'WAKE UP', fontFamily: 'Bungee', fontSize: 30, fontWeight: '900', uppercase: true, color: '#FFFFFF', textShadow: '3px 3px 0 #EF4444', yOffset: -4.5 },
      { text: 'CREATE MORE', fontFamily: 'Bebas Neue', fontSize: 24, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#FACC15', yOffset: 5 },
    ],
  },
  {
    id: 'bold-impact',
    name: 'Bold Impact',
    category: 'bold',
    cardBg: '#ff5577',
    lines: [
      { text: 'BE', fontFamily: 'Syne', fontSize: 20, fontWeight: '800', uppercase: true, letterSpacing: 6, color: '#FFF1F2', yOffset: -5.5 },
      { text: 'UNREAL', fontFamily: 'Archivo Black', fontSize: 32, fontWeight: '900', uppercase: true, color: '#09090B', yOffset: 3.5 },
    ],
  },
  {
    id: 'comic-pop',
    name: 'Comic Pop',
    category: 'bold',
    cardBg: '#0ea5e9',
    lines: [
      { text: 'BOOM!', fontFamily: 'Luckiest Guy', fontSize: 36, fontWeight: 'normal', uppercase: true, color: '#FDE047', strokeColor: '#0F172A', strokeWidth: 2, textShadow: '3px 3px 0 #0F172A', yOffset: -4 },
      { text: 'SUPER DROP', fontFamily: 'Rubik', fontSize: 15, fontWeight: '800', uppercase: true, letterSpacing: 3, color: '#FFFFFF', yOffset: 5.5 },
    ],
  },
  {
    id: 'heavy-press',
    name: 'Heavy Press',
    category: 'bold',
    cardBg: '#f4f4f5',
    lines: [
      { text: 'BIGGER', fontFamily: 'Unbounded', fontSize: 28, fontWeight: '900', uppercase: true, color: '#09090B', yOffset: -4.5 },
      { text: 'AND BOLDER', fontFamily: 'Plus Jakarta Sans', fontSize: 16, fontWeight: '800', uppercase: true, letterSpacing: 3, color: '#7C3AED', yOffset: 5 },
    ],
  },
  {
    id: 'kinetic-type',
    name: 'Kinetic Type',
    category: 'bold',
    cardBg: '#0a0a0a',
    lines: [
      { text: 'MOVE', fontFamily: 'Righteous', fontSize: 36, fontWeight: 'normal', uppercase: true, color: '#FFFFFF', yOffset: -4.5 },
      { text: 'FAST · SHIP', fontFamily: 'DM Mono', fontSize: 14, fontWeight: '500', uppercase: true, letterSpacing: 4, color: '#FB923C', yOffset: 5 },
    ],
  },
  {
    id: 'stadium-title',
    name: 'Stadium Title',
    category: 'bold',
    cardBg: '#1e293b',
    lines: [
      { text: 'GAME', fontFamily: 'Russo One', fontSize: 34, fontWeight: 'normal', uppercase: true, color: '#FFFFFF', yOffset: -4.5 },
      { text: 'DAY LIVE', fontFamily: 'Oswald', fontSize: 24, fontWeight: '700', uppercase: true, letterSpacing: 4, color: '#22C55E', yOffset: 5 },
    ],
  },

  // ── 12. HANDWRITTEN & SCRIPT (7) ──
  {
    id: 'love-note',
    name: 'Love Note',
    category: 'handwritten',
    cardBg: '#fff1f2',
    lines: [
      { text: 'With Love,', fontFamily: 'Great Vibes', fontSize: 36, fontWeight: 'normal', color: '#BE123C', yOffset: -4 },
      { text: 'always & forever', fontFamily: 'Lora', fontSize: 15, fontWeight: 'normal', italic: true, color: '#881337', yOffset: 5.5 },
    ],
  },
  {
    id: 'marker-sketch',
    name: 'Marker Sketch',
    category: 'handwritten',
    cardBg: '#fef9c3',
    lines: [
      { text: 'IDEAS', fontFamily: 'Permanent Marker', fontSize: 34, fontWeight: 'normal', color: '#18181B', yOffset: -4 },
      { text: 'sketchbook notes', fontFamily: 'Indie Flower', fontSize: 20, fontWeight: 'normal', color: '#2563EB', yOffset: 5.5 },
    ],
  },
  {
    id: 'postcard-note',
    name: 'Postcard Note',
    category: 'handwritten',
    cardBg: '#f0f9ff',
    lines: [
      { text: 'Hello from', fontFamily: 'Kalam', fontSize: 22, fontWeight: '700', color: '#0369A1', yOffset: -5 },
      { text: 'Lisbon', fontFamily: 'Allura', fontSize: 40, fontWeight: 'normal', color: '#0C4A6E', yOffset: 4 },
    ],
  },
  {
    id: 'signature-quote',
    name: 'Signature Quote',
    category: 'handwritten',
    cardBg: '#1c1917',
    lines: [
      { text: 'Stay Curious', fontFamily: 'Alex Brush', fontSize: 36, fontWeight: 'normal', color: '#FDE68A', yOffset: -4 },
      { text: '— DAILY REMINDER', fontFamily: 'Inter', fontSize: 11, fontWeight: '600', uppercase: true, letterSpacing: 3, color: '#D6D3D1', yOffset: 5.5 },
    ],
  },
  {
    id: 'journal-title',
    name: 'Journal Title',
    category: 'handwritten',
    cardBg: '#fdf4ff',
    lines: [
      { text: 'Dream Big', fontFamily: 'Caveat', fontSize: 38, fontWeight: '700', color: '#7E22CE', yOffset: -4.5 },
      { text: 'MAKE IT HAPPEN', fontFamily: 'Quicksand', fontSize: 13, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#3B0764', yOffset: 5.5 },
    ],
  },
  {
    id: 'sunshine-script',
    name: 'Sunshine Script',
    category: 'handwritten',
    cardBg: '#fffbeb',
    lines: [
      { text: 'Golden', fontFamily: 'Satisfy', fontSize: 36, fontWeight: 'normal', color: '#D97706', yOffset: -4.5 },
      { text: 'HOUR CLUB', fontFamily: 'Amatic SC', fontSize: 28, fontWeight: '700', uppercase: true, letterSpacing: 3, color: '#78350F', yOffset: 5.5 },
    ],
  },
  {
    id: 'chalk-menu',
    name: 'Chalk Script',
    category: 'handwritten',
    cardBg: '#1f2937',
    lines: [
      { text: 'Good Vibes', fontFamily: 'Mr Dafoe', fontSize: 36, fontWeight: 'normal', color: '#F9FAFB', yOffset: -4 },
      { text: 'OPEN LATE', fontFamily: 'Kalam', fontSize: 17, fontWeight: '700', uppercase: true, letterSpacing: 2, color: '#FDE047', yOffset: 5.5 },
    ],
  },
];

export const CURATED_FONT_COMBINATIONS: CuratedFontCombo[] = [
  ...CORE_FONT_COMBINATIONS,
  ...EXTRA_FONT_COMBINATIONS.map((combo): CuratedFontCombo => ({
    ...combo,
    lines: combo.lines.map((line, i, arr) => ({
      ...line,
      yOffset:
        typeof line.yOffset === 'number'
          ? line.yOffset
          : arr.length === 1
            ? 0
            : i === 0
              ? -4.5
              : 5,
    })),
  })),
];

export const COMBO_CATEGORIES: { id: ExtendedComboCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'neon', label: 'Neon' },
  { id: 'luxury', label: 'Luxury' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'retro', label: 'Retro' },
  { id: 'social', label: 'Social' },
  { id: 'ecommerce', label: 'Shop' },
  { id: 'events', label: 'Events' },
  { id: 'lifestyle', label: 'Lifestyle' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'tech', label: 'Tech' },
  { id: 'bold', label: 'Bold' },
  { id: 'handwritten', label: 'Script' },
];
