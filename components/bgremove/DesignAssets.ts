// src/components/bgremove/DesignAssets.ts
// Professional vector elements, badges, stickers, and canvas export helpers

import { RICH_ELEMENT_PRESETS } from './ElementShelves';
import {
  artBox,
  strokePath,
  BRUSHES,
  type AudioSpec,
  type ChartSpec,
  type ElementAnimation,
  type FormSpec,
  type GridSpec,
  type MockupSpec,
  type SheetSpec,
  type StrokeSpec,
} from './elementSpecs';

export type ElementKind =
  | 'path'
  | 'badge'
  | 'chart'
  | 'table'
  | 'form'
  | 'sheet'
  | 'mockup'
  | 'audio'
  | 'image'
  | 'stroke'
  | 'animated-icon'
  | 'studio-icon'
  | 'vector-shape';

export type ElementSection =
  | 'shapes'
  | 'graphics'
  | 'badges'
  | 'depth'
  | 'charts'
  | 'tables'
  | 'forms'
  | 'sheets'
  | 'mockups'
  | 'animation';

export interface TextLayer {
  id: string;
  text: string;
  x: number; // percentage 0 - 100
  y: number; // percentage 0 - 100
  fontSize: number; // px at standard scale (1 - 1000)
  fontFamily: string;
  fontWeight: 'normal' | '500' | '600' | '700' | '800' | 'bold' | '900';
  italic?: boolean;
  underline?: boolean;
  letterSpacing?: number; // px
  lineHeight?: number; // multiplier e.g. 1.25
  uppercase?: boolean;
  color: string;
  align: 'left' | 'center' | 'right';
  bgPill?: 'none' | 'black' | 'mint' | 'white' | 'crimson' | 'sky' | 'amber' | 'purple' | (string & {});
  shadow?: boolean;
  glow?: boolean;
  strokeColor?: string;
  strokeWidth?: number;
  textShadow?: string;
  /** Extrusion depth in px; 0 keeps the text flat. */
  depth?: number;
  /** Colour of the extruded side faces. */
  depthColor?: string;
}

export interface FontCombinationLine {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: 'normal' | '500' | '600' | '700' | '800' | 'bold' | '900';
  italic?: boolean;
  underline?: boolean;
  uppercase?: boolean;
  letterSpacing?: number;
  lineHeight?: number;
  color: string;
  strokeColor?: string;
  strokeWidth?: number;
  textShadow?: string;
  glow?: boolean;
  shadow?: boolean;
  bgPill?: 'none' | 'black' | 'mint' | 'white' | 'crimson' | 'sky' | 'amber' | 'purple' | (string & {});
  yOffset: number; // offset in % from group center (-8 to +8)
}

export function resolveTextBgPillColor(bgPill?: string): string {
  if (!bgPill || bgPill === 'none') return 'transparent';
  switch (bgPill) {
    case 'black':
      return 'rgba(9, 9, 13, 0.85)';
    case 'mint':
      return '#00FF85';
    case 'white':
      return '#FFFFFF';
    case 'crimson':
      return '#F43F5E';
    case 'sky':
      return '#38BDF8';
    case 'amber':
      return '#F59E0B';
    case 'purple':
      return '#A855F7';
    default:
      return bgPill.startsWith('#') || bgPill.startsWith('rgb')
        ? bgPill
        : 'rgba(9, 9, 13, 0.85)';
  }
}

export interface FontCombination {
  id: string;
  name: string;
  category: 'all' | 'social' | 'ecommerce' | 'neon' | 'retro' | 'luxury' | 'events' | 'lifestyle';
  cardBg?: string;
  lines: FontCombinationLine[];
}

export interface FontPreset {
  id: string;
  label: string;
  category: 'sans' | 'serif' | 'display' | 'script' | 'mono' | 'custom';
  css: string;
  isCustom?: boolean;
  /** License of the family when known (Task 21e expansion); see THIRD_PARTY.md. */
  license?: string;
}

export interface ElementLayer {
  id: string;
  type: 'badge' | 'shape' | 'sticker';
  name: string;
  key: string;
  x: number; // percentage 0 - 100
  y: number; // percentage 0 - 100
  size: number; // px width
  color: string;
  rotation: number; // degrees 0 - 360
  opacity: number; // 0 - 1
  badgeText?: string;
  badgeSubtext?: string;
  /** Which artwork branch renders this layer. Defaults to path/badge. */
  kind?: ElementKind;
  /** Custom SVG path (signatures, imported shapes); wins over the preset path. */
  path?: string;
  /** A downloaded, same-origin IconScout image embedded into this design layer. */
  imageDataUrl?: string;
  imageAspectRatio?: number;
  imageContributor?: string;
  imageAttributionRequired?: boolean;
  chart?: ChartSpec;
  grid?: GridSpec;
  form?: FormSpec;
  sheet?: SheetSpec;
  mockup?: MockupSpec;
  audio?: AudioSpec;
  stroke?: StrokeSpec;
  animation?: ElementAnimation;
}

export interface ElementPreset {
  key: string;
  name: string;
  type: 'badge' | 'shape' | 'sticker';
  category: 'badges' | 'shapes' | 'stickers';
  /** Top-level shelf in the library. Badges and stickers predate it. */
  section?: ElementSection;
  /** Artwork branch; defaults to path for shapes and badge for badges. */
  kind?: ElementKind;
  chart?: ChartSpec;
  grid?: GridSpec;
  form?: FormSpec;
  sheet?: SheetSpec;
  mockup?: MockupSpec;
  audio?: AudioSpec;
  /** Preset entrance/loop animation applied to the placed layer. */
  animation?: ElementAnimation;
  /** Shelf category, shown alphabetically. */
  group?: string;
  defaultColor: string;
  defaultSize: number;
  badgeText?: string;
  path?: string; // SVG path d (viewBox 0 0 24 24)
}

export const FONT_FAMILIES: FontPreset[] = [
  // --- MODERN SANS ---
  { id: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans', category: 'sans', css: "'Plus Jakarta Sans', sans-serif" },
  { id: 'Inter', label: 'Inter', category: 'sans', css: "'Inter', sans-serif" },
  { id: 'DM Sans', label: 'DM Sans', category: 'sans', css: "'DM Sans', sans-serif" },
  { id: 'Manrope', label: 'Manrope', category: 'sans', css: "'Manrope', sans-serif" },
  { id: 'Work Sans', label: 'Work Sans', category: 'sans', css: "'Work Sans', sans-serif" },
  { id: 'Outfit', label: 'Outfit', category: 'sans', css: "'Outfit', sans-serif" },
  { id: 'Montserrat', label: 'Montserrat', category: 'sans', css: "'Montserrat', sans-serif" },
  { id: 'Poppins', label: 'Poppins', category: 'sans', css: "'Poppins', sans-serif" },
  { id: 'Space Grotesk', label: 'Space Grotesk', category: 'sans', css: "'Space Grotesk', sans-serif" },
  { id: 'Syne', label: 'Syne', category: 'sans', css: "'Syne', sans-serif" },
  { id: 'Lexend', label: 'Lexend', category: 'sans', css: "'Lexend', sans-serif" },

  // --- LUXURY & EDITORIAL SERIF ---
  { id: 'Playfair Display', label: 'Playfair Display', category: 'serif', css: "'Playfair Display', serif" },
  { id: 'Lora', label: 'Lora', category: 'serif', css: "'Lora', serif" },
  { id: 'Source Serif 4', label: 'Source Serif 4', category: 'serif', css: "'Source Serif 4', serif" },
  { id: 'Cinzel', label: 'Cinzel', category: 'serif', css: "'Cinzel', serif" },
  { id: 'Cormorant Garamond', label: 'Cormorant Garamond', category: 'serif', css: "'Cormorant Garamond', serif" },
  { id: 'Merriweather', label: 'Merriweather', category: 'serif', css: "'Merriweather', serif" },
  { id: 'DM Serif Display', label: 'DM Serif Display', category: 'serif', css: "'DM Serif Display', serif" },

  // --- BOLD & DISPLAY HEADLINE ---
  { id: 'Bebas Neue', label: 'Bebas Neue', category: 'display', css: "'Bebas Neue', Impact, sans-serif" },
  { id: 'Anton', label: 'Anton', category: 'display', css: "'Anton', sans-serif" },
  { id: 'Impact', label: 'Impact', category: 'display', css: "Impact, 'Arial Black', sans-serif" },
  { id: 'Righteous', label: 'Righteous', category: 'display', css: "'Righteous', cursive" },
  { id: 'Bungee', label: 'Bungee', category: 'display', css: "'Bungee', cursive" },
  { id: 'Russo One', label: 'Russo One', category: 'display', css: "'Russo One', sans-serif" },
  { id: 'Orbitron', label: 'Orbitron', category: 'display', css: "'Orbitron', sans-serif" },

  // --- SCRIPT & HANDWRITING ---
  { id: 'Pacifico', label: 'Pacifico', category: 'script', css: "'Pacifico', cursive" },
  { id: 'Dancing Script', label: 'Dancing Script', category: 'script', css: "'Dancing Script', cursive" },
  { id: 'Caveat', label: 'Caveat', category: 'script', css: "'Caveat', cursive" },
  { id: 'Satisfy', label: 'Satisfy', category: 'script', css: "'Satisfy', cursive" },

  // --- DEVELOPER MONOSPACE ---
  { id: 'JetBrains Mono', label: 'JetBrains Mono', category: 'mono', css: "'JetBrains Mono', monospace" },
  { id: 'Space Mono', label: 'Space Mono', category: 'mono', css: "'Space Mono', monospace" },
  { id: 'Fira Code', label: 'Fira Code', category: 'mono', css: "'Fira Code', monospace" },
  { id: 'Courier New', label: 'Courier New', category: 'mono', css: "'Courier New', monospace" },

  // --- WAVE 5 OFL EXPANSION (Task 21e) ---
  // Data-only additions: the exact families Canvix templates use that the
  // converter previously substituted (retires FONT_SUBSTITUTIONS). All are
  // SIL Open Font License 1.1 via Google Fonts; files load through the
  // same stylesheet mechanism as the originals (styles/index.css).
  { id: 'Archivo', label: 'Archivo', category: 'sans', css: "'Archivo', sans-serif", license: 'SIL OFL 1.1' },
  { id: 'Figtree', label: 'Figtree', category: 'sans', css: "'Figtree', sans-serif", license: 'SIL OFL 1.1' },
  { id: 'Quicksand', label: 'Quicksand', category: 'sans', css: "'Quicksand', sans-serif", license: 'SIL OFL 1.1' },
  { id: 'Fraunces', label: 'Fraunces', category: 'serif', css: "'Fraunces', serif", license: 'SIL OFL 1.1' },
  { id: 'Bodoni Moda', label: 'Bodoni Moda', category: 'serif', css: "'Bodoni Moda', serif", license: 'SIL OFL 1.1' },
  { id: 'Prata', label: 'Prata', category: 'serif', css: "'Prata', serif", license: 'SIL OFL 1.1' },
  { id: 'EB Garamond', label: 'EB Garamond', category: 'serif', css: "'EB Garamond', serif", license: 'SIL OFL 1.1' },
  { id: 'Abril Fatface', label: 'Abril Fatface', category: 'serif', css: "'Abril Fatface', serif", license: 'SIL OFL 1.1' },
  { id: 'Archivo Black', label: 'Archivo Black', category: 'display', css: "'Archivo Black', sans-serif", license: 'SIL OFL 1.1' },
  { id: 'Luckiest Guy', label: 'Luckiest Guy', category: 'display', css: "'Luckiest Guy', cursive", license: 'SIL OFL 1.1' },
  { id: 'Monoton', label: 'Monoton', category: 'display', css: "'Monoton', cursive", license: 'SIL OFL 1.1' },
  { id: 'Titan One', label: 'Titan One', category: 'display', css: "'Titan One', cursive", license: 'SIL OFL 1.1' },
  { id: 'Great Vibes', label: 'Great Vibes', category: 'script', css: "'Great Vibes', cursive", license: 'SIL OFL 1.1' },
  { id: 'Kalam', label: 'Kalam', category: 'script', css: "'Kalam', cursive", license: 'SIL OFL 1.1' },
  { id: 'Amatic SC', label: 'Amatic SC', category: 'script', css: "'Amatic SC', cursive", license: 'SIL OFL 1.1' },
  { id: 'Sacramento', label: 'Sacramento', category: 'script', css: "'Sacramento', cursive", license: 'SIL OFL 1.1' },
  { id: 'Indie Flower', label: 'Indie Flower', category: 'script', css: "'Indie Flower', cursive", license: 'SIL OFL 1.1' },
  { id: 'DM Mono', label: 'DM Mono', category: 'mono', css: "'DM Mono', monospace", license: 'SIL OFL 1.1' },
];

export const COLOR_PALETTE = [
  '#FFFFFF', // White
  '#00FF85', // Mint / Brand Green
  '#38BDF8', // Sky Blue
  '#F43F5E', // Rose / Red
  '#F59E0B', // Amber / Gold
  '#A855F7', // Purple
  '#EC4899', // Pink
  '#09090D', // Midnight Black
];

export const TEXT_PRESETS = [
  { label: '50% OFF', text: '50% OFF', fontSize: 42, fontWeight: '900', color: '#00FF85', bgPill: 'black' },
  { label: 'NEW ARRIVAL', text: 'NEW ARRIVAL', fontSize: 32, fontWeight: 'bold', color: '#FFFFFF', bgPill: 'none' },
  { label: 'LIMITED EDITION', text: 'LIMITED EDITION', fontSize: 26, fontWeight: '600', color: '#38BDF8', bgPill: 'black' },
  { label: 'BESTSELLER', text: '★ BESTSELLER', fontSize: 28, fontWeight: 'bold', color: '#F59E0B', bgPill: 'black' },
  { label: 'VERIFIED ✓', text: 'VERIFIED ✓', fontSize: 24, fontWeight: 'bold', color: '#38BDF8', bgPill: 'none' },
  { label: 'PRO STUDIO', text: 'PRO STUDIO', fontSize: 34, fontWeight: '900', color: '#FFFFFF', bgPill: 'mint' },
];

export const FONT_COMBINATIONS: FontCombination[] = [
  // --- NEON & GLOW (Image 2 style) ---
  {
    id: 'creating-magic',
    name: 'Creating Magic',
    category: 'neon',
    lines: [
      {
        text: 'creating',
        fontFamily: 'Dancing Script',
        fontSize: 30,
        fontWeight: 'bold',
        color: '#E9D5FF',
        glow: true,
        yOffset: -4.5,
      },
      {
        text: 'MAGIC',
        fontFamily: 'Syne',
        fontSize: 44,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 3,
        color: '#FFFFFF',
        strokeColor: '#C084FC',
        strokeWidth: 1.5,
        textShadow: '0 0 24px rgba(192, 132, 252, 0.9)',
        yOffset: 4.5,
      },
    ],
  },
  {
    id: 'cyber-week',
    name: 'Cyber Week',
    category: 'neon',
    lines: [
      {
        text: 'CYBER',
        fontFamily: 'Orbitron',
        fontSize: 34,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 4,
        color: '#00FF85',
        glow: true,
        yOffset: -4,
      },
      {
        text: 'WEEK',
        fontFamily: 'Orbitron',
        fontSize: 42,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 6,
        color: '#38BDF8',
        glow: true,
        yOffset: 4,
      },
    ],
  },
  {
    id: 'music-festival',
    name: 'Music Festival',
    category: 'neon',
    lines: [
      {
        text: 'MUSIC',
        fontFamily: 'Syne',
        fontSize: 38,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 3,
        color: '#C084FC',
        glow: true,
        yOffset: -4,
      },
      {
        text: 'FESTIVAL',
        fontFamily: 'Syne',
        fontSize: 32,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 6,
        color: '#F43F5E',
        glow: true,
        yOffset: 4,
      },
    ],
  },

  // --- CREATOR & SOCIAL (Image 2 & 3 style) ---
  {
    id: 'like-and-subscribe',
    name: 'Like & Subscribe',
    category: 'social',
    lines: [
      {
        text: 'LIKE &',
        fontFamily: 'Bungee',
        fontSize: 36,
        fontWeight: '900',
        uppercase: true,
        color: '#FACC15',
        textShadow: '0 4px 0 #CA8A04',
        yOffset: -4.5,
      },
      {
        text: 'SUBSCRIBE',
        fontFamily: 'Righteous',
        fontSize: 34,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 1,
        color: '#EA580C',
        strokeColor: '#EA580C',
        strokeWidth: 1.5,
        textShadow: '0 2px 10px rgba(234, 88, 12, 0.4)',
        yOffset: 4.5,
      },
    ],
  },
  {
    id: 'thank-you-brush',
    name: 'Thank You Brush',
    category: 'social',
    lines: [
      {
        text: 'Thank you!',
        fontFamily: 'Pacifico',
        fontSize: 44,
        fontWeight: 'bold',
        color: '#2563EB',
        textShadow: '2px 4px 12px rgba(37, 99, 235, 0.45)',
        yOffset: 0,
      },
    ],
  },
  {
    id: 'podcast-on-air',
    name: 'Podcast On Air',
    category: 'social',
    lines: [
      {
        text: 'PODCAST',
        fontFamily: 'Space Grotesk',
        fontSize: 34,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 4,
        color: '#FFFFFF',
        shadow: true,
        yOffset: -3.5,
      },
      {
        text: '● LIVE ON AIR',
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 20,
        fontWeight: 'bold',
        uppercase: true,
        letterSpacing: 2,
        color: '#F43F5E',
        bgPill: 'black',
        yOffset: 4.5,
      },
    ],
  },
  {
    id: 'follow-for-more',
    name: 'Follow For More',
    category: 'social',
    lines: [
      {
        text: 'Follow us',
        fontFamily: 'Satisfy',
        fontSize: 32,
        fontWeight: 'bold',
        color: '#38BDF8',
        yOffset: -4,
      },
      {
        text: 'FOR DAILY UPDATES',
        fontFamily: 'Montserrat',
        fontSize: 22,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 2,
        color: '#FFFFFF',
        shadow: true,
        yOffset: 4,
      },
    ],
  },

  // --- E-COMMERCE & RETAIL (Image 2 style) ---
  {
    id: 'order-now',
    name: 'Order Now!',
    category: 'ecommerce',
    lines: [
      {
        text: 'Order',
        fontFamily: 'Satisfy',
        fontSize: 36,
        fontWeight: 'bold',
        italic: true,
        color: '#06B6D4',
        textShadow: '0 2px 8px rgba(6, 182, 212, 0.3)',
        yOffset: -4,
      },
      {
        text: 'Now!',
        fontFamily: 'Anton',
        fontSize: 44,
        fontWeight: '900',
        color: '#EA580C',
        textShadow: '0 3px 0 #C2410C',
        yOffset: 4,
      },
    ],
  },
  {
    id: 'shop-now-gold',
    name: 'Shop Now Luxury',
    category: 'ecommerce',
    lines: [
      {
        text: 'SHOP',
        fontFamily: 'Cinzel',
        fontSize: 36,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 5,
        color: '#CA8A04',
        textShadow: '0 2px 10px rgba(202, 138, 4, 0.3)',
        yOffset: -4,
      },
      {
        text: 'NOW!',
        fontFamily: 'Cinzel',
        fontSize: 42,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 6,
        color: '#EAB308',
        textShadow: '0 3px 12px rgba(234, 179, 8, 0.4)',
        yOffset: 4,
      },
    ],
  },
  {
    id: 'flash-sale-50',
    name: 'Flash Sale 50% Off',
    category: 'ecommerce',
    lines: [
      {
        text: 'FLASH SALE',
        fontFamily: 'Bebas Neue',
        fontSize: 40,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 2,
        color: '#FFFFFF',
        shadow: true,
        yOffset: -4,
      },
      {
        text: '50% OFF',
        fontFamily: 'Bebas Neue',
        fontSize: 46,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 2,
        color: '#00FF85',
        bgPill: 'black',
        yOffset: 4,
      },
    ],
  },
  {
    id: 'limited-drop',
    name: 'Limited Drop',
    category: 'ecommerce',
    lines: [
      {
        text: 'LIMITED EDITION',
        fontFamily: 'Space Grotesk',
        fontSize: 24,
        fontWeight: '700',
        uppercase: true,
        letterSpacing: 4,
        color: '#9CA3AF',
        yOffset: -3.5,
      },
      {
        text: 'EXCLUSIVE DROP',
        fontFamily: 'Bebas Neue',
        fontSize: 46,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 3,
        color: '#00FF85',
        shadow: true,
        yOffset: 4,
      },
    ],
  },

  // --- RETRO & CARTOON 3D (Image 2 & 3 style) ---
  {
    id: 'new-drop',
    name: 'New Drop!',
    category: 'retro',
    lines: [
      {
        text: 'NEW',
        fontFamily: 'Righteous',
        fontSize: 38,
        fontWeight: '900',
        uppercase: true,
        color: '#3B1D0E',
        textShadow: '3px 3px 0 #84CC16',
        yOffset: -4,
      },
      {
        text: 'DROP!',
        fontFamily: 'Righteous',
        fontSize: 44,
        fontWeight: '900',
        uppercase: true,
        color: '#3B1D0E',
        textShadow: '3px 3px 0 #84CC16',
        yOffset: 4,
      },
    ],
  },
  {
    id: 'thank-you-stacked',
    name: 'Thank You 3D',
    category: 'retro',
    lines: [
      {
        text: 'Thank',
        fontFamily: 'Bungee',
        fontSize: 34,
        fontWeight: '900',
        color: '#FEF08A',
        textShadow: '3px 3px 0 #FB7185',
        yOffset: -4,
      },
      {
        text: 'you!',
        fontFamily: 'Bungee',
        fontSize: 34,
        fontWeight: '900',
        color: '#FEF08A',
        textShadow: '3px 3px 0 #FB7185',
        yOffset: 4,
      },
    ],
  },
  {
    id: 'fire-away',
    name: 'Fire Away',
    category: 'retro',
    lines: [
      {
        text: 'FIRE',
        fontFamily: 'Righteous',
        fontSize: 42,
        fontWeight: '900',
        italic: true,
        uppercase: true,
        color: '#EA580C',
        textShadow: '2px 3px 0 #9A3412',
        yOffset: -4,
      },
      {
        text: 'away',
        fontFamily: 'Dancing Script',
        fontSize: 32,
        fontWeight: 'bold',
        italic: true,
        color: '#6B7280',
        yOffset: 3.5,
      },
    ],
  },
  {
    id: 'game-over',
    name: 'Game Over',
    category: 'retro',
    lines: [
      {
        text: 'GAME',
        fontFamily: 'Russo One',
        fontSize: 40,
        fontWeight: '900',
        uppercase: true,
        color: '#38BDF8',
        textShadow: '3px 3px 0 #1E3A8A',
        yOffset: -4,
      },
      {
        text: 'OVER',
        fontFamily: 'Russo One',
        fontSize: 40,
        fontWeight: '900',
        uppercase: true,
        color: '#F43F5E',
        textShadow: '3px 3px 0 #881337',
        yOffset: 4,
      },
    ],
  },
  {
    id: 'vintage-club',
    name: 'Vintage Club',
    category: 'retro',
    lines: [
      {
        text: 'VINTAGE',
        fontFamily: 'DM Serif Display',
        fontSize: 36,
        fontWeight: 'bold',
        uppercase: true,
        letterSpacing: 3,
        color: '#D97706',
        yOffset: -3.5,
      },
      {
        text: 'C L U B',
        fontFamily: 'Space Grotesk',
        fontSize: 22,
        fontWeight: '700',
        uppercase: true,
        letterSpacing: 8,
        color: '#9CA3AF',
        yOffset: 3.5,
      },
    ],
  },

  // --- LUXURY & EDITORIAL (Image 3 style) ---
  {
    id: 'golden-hour',
    name: 'Golden Hour',
    category: 'luxury',
    lines: [
      {
        text: 'GOLDEN',
        fontFamily: 'Playfair Display',
        fontSize: 36,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 4,
        color: '#CA8A04',
        textShadow: '0 2px 12px rgba(202, 138, 4, 0.4)',
        yOffset: -4,
      },
      {
        text: 'HOUR',
        fontFamily: 'Playfair Display',
        fontSize: 36,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 5,
        color: '#EAB308',
        textShadow: '0 2px 14px rgba(234, 179, 8, 0.45)',
        yOffset: 4,
      },
    ],
  },
  {
    id: 'haute-couture',
    name: 'Haute Couture',
    category: 'luxury',
    lines: [
      {
        text: 'HAUTE',
        fontFamily: 'Cormorant Garamond',
        fontSize: 32,
        fontWeight: '600',
        italic: true,
        letterSpacing: 4,
        color: '#D1D5DB',
        yOffset: -3.5,
      },
      {
        text: 'COUTURE',
        fontFamily: 'Cinzel',
        fontSize: 38,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 8,
        color: '#FFFFFF',
        shadow: true,
        yOffset: 4,
      },
    ],
  },
  {
    id: 'grand-collection',
    name: 'Grand Collection',
    category: 'luxury',
    lines: [
      {
        text: 'THE LUXURY',
        fontFamily: 'Cinzel',
        fontSize: 24,
        fontWeight: '700',
        uppercase: true,
        letterSpacing: 6,
        color: '#CA8A04',
        yOffset: -3.5,
      },
      {
        text: 'COLLECTION',
        fontFamily: 'Playfair Display',
        fontSize: 38,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 4,
        color: '#FFFFFF',
        shadow: true,
        yOffset: 4,
      },
    ],
  },

  // --- EVENTS & CELEBRATION (Image 3 style) ---
  {
    id: 'happy-birthday',
    name: 'Happy Birthday',
    category: 'events',
    lines: [
      {
        text: 'Happy',
        fontFamily: 'Caveat',
        fontSize: 38,
        fontWeight: 'bold',
        color: '#FFFFFF',
        yOffset: -4.5,
      },
      {
        text: 'BIRTHDAY',
        fontFamily: 'Montserrat',
        fontSize: 32,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 3,
        color: '#FFFFFF',
        shadow: true,
        yOffset: 4.5,
      },
    ],
  },
  {
    id: 'save-the-date',
    name: 'Save The Date',
    category: 'events',
    lines: [
      {
        text: 'Save the',
        fontFamily: 'Cormorant Garamond',
        fontSize: 30,
        fontWeight: '600',
        italic: true,
        letterSpacing: 2,
        color: '#D1D5DB',
        yOffset: -3.5,
      },
      {
        text: 'DATE',
        fontFamily: 'Cinzel',
        fontSize: 42,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 8,
        color: '#CA8A04',
        textShadow: '0 2px 10px rgba(202, 138, 4, 0.4)',
        yOffset: 4,
      },
    ],
  },
  {
    id: 'party-all-night',
    name: 'Party All Night',
    category: 'events',
    lines: [
      {
        text: 'PARTY',
        fontFamily: 'Bungee',
        fontSize: 38,
        fontWeight: '900',
        uppercase: true,
        color: '#EC4899',
        textShadow: '2px 2px 0 #9D174D',
        yOffset: -4,
      },
      {
        text: 'TONIGHT',
        fontFamily: 'Righteous',
        fontSize: 36,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 2,
        color: '#FACC15',
        yOffset: 4,
      },
    ],
  },

  // --- LIFESTYLE, FOOD & CAFE (Image 3 style) ---
  {
    id: 'coffee-break',
    name: 'Coffee Break',
    category: 'lifestyle',
    lines: [
      {
        text: 'Coffee Break',
        fontFamily: 'DM Serif Display',
        fontSize: 38,
        fontWeight: 'bold',
        color: '#065F46',
        letterSpacing: 1,
        textShadow: '0 2px 10px rgba(6, 95, 70, 0.4)',
        yOffset: 0,
      },
    ],
  },
  {
    id: 'sweet-treats',
    name: 'Sweet Treats',
    category: 'lifestyle',
    lines: [
      {
        text: 'Sweet',
        fontFamily: 'Pacifico',
        fontSize: 36,
        fontWeight: 'bold',
        color: '#F472B6',
        textShadow: '2px 2px 0 #9D174D',
        yOffset: -4,
      },
      {
        text: 'TREATS',
        fontFamily: 'Bungee',
        fontSize: 32,
        fontWeight: '900',
        uppercase: true,
        color: '#FBBF24',
        yOffset: 4,
      },
    ],
  },
  {
    id: 'summer-vibes',
    name: 'Summer Vibes',
    category: 'lifestyle',
    lines: [
      {
        text: 'SUMMER',
        fontFamily: 'Righteous',
        fontSize: 38,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 2,
        color: '#06B6D4',
        textShadow: '2px 3px 0 #0284C7',
        yOffset: -4,
      },
      {
        text: 'Vibes',
        fontFamily: 'Satisfy',
        fontSize: 32,
        fontWeight: 'bold',
        italic: true,
        color: '#F59E0B',
        yOffset: 3.5,
      },
    ],
  },
  {
    id: 'beast-mode',
    name: 'Beast Mode Fitness',
    category: 'lifestyle',
    lines: [
      {
        text: 'BEAST',
        fontFamily: 'Anton',
        fontSize: 48,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 2,
        color: '#F43F5E',
        shadow: true,
        yOffset: -4.5,
      },
      {
        text: 'MODE',
        fontFamily: 'Bebas Neue',
        fontSize: 40,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 4,
        color: '#FFFFFF',
        yOffset: 4.5,
      },
    ],
  },
  {
    id: 'organic-and-fresh',
    name: 'Organic & Fresh',
    category: 'lifestyle',
    lines: [
      {
        text: 'ORGANIC',
        fontFamily: 'Outfit',
        fontSize: 26,
        fontWeight: '900',
        uppercase: true,
        letterSpacing: 3,
        color: '#10B981',
        yOffset: -3.5,
      },
      {
        text: 'Fresh & Pure',
        fontFamily: 'Caveat',
        fontSize: 36,
        fontWeight: 'bold',
        color: '#84CC16',
        yOffset: 3.5,
      },
    ],
  },
];

export const ELEMENT_PRESETS: ElementPreset[] = [
  // --- BADGES ---
  {
    key: 'badge-50-off',
    name: '50% OFF',
    type: 'badge',
    category: 'badges',
    defaultColor: '#00FF85',
    defaultSize: 120,
    badgeText: '50% OFF',
  },
  {
    key: 'badge-new',
    name: 'NEW',
    type: 'badge',
    category: 'badges',
    defaultColor: '#38BDF8',
    defaultSize: 90,
    badgeText: 'NEW',
  },
  {
    key: 'badge-hot',
    name: 'HOT DEAL 🔥',
    type: 'badge',
    category: 'badges',
    defaultColor: '#F43F5E',
    defaultSize: 130,
    badgeText: 'HOT DEAL 🔥',
  },
  {
    key: 'badge-verified',
    name: 'VERIFIED ✓',
    type: 'badge',
    category: 'badges',
    defaultColor: '#38BDF8',
    defaultSize: 120,
    badgeText: 'VERIFIED ✓',
  },
  {
    key: 'badge-bestseller',
    name: '★ BESTSELLER',
    type: 'badge',
    category: 'badges',
    defaultColor: '#F59E0B',
    defaultSize: 140,
    badgeText: '★ BESTSELLER',
  },
  {
    key: 'badge-premium',
    name: 'PREMIUM ✦',
    type: 'badge',
    category: 'badges',
    defaultColor: '#A855F7',
    defaultSize: 125,
    badgeText: 'PREMIUM ✦',
  },

  // --- SHAPES ---
  {
    key: 'star',
    name: '5-Point Star',
    type: 'shape',
    category: 'shapes',
    defaultColor: '#F59E0B',
    defaultSize: 64,
    path: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
  },
  {
    key: 'heart',
    name: 'Heart',
    type: 'shape',
    category: 'shapes',
    defaultColor: '#F43F5E',
    defaultSize: 64,
    path: 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
  },
  {
    key: 'sparkle',
    name: 'Sparkle Burst',
    type: 'shape',
    category: 'shapes',
    defaultColor: '#00FF85',
    defaultSize: 64,
    path: 'M12 0L14.5 9.5L24 12L14.5 14.5L12 24L9.5 14.5L0 12L9.5 9.5L12 0Z',
  },
  {
    key: 'circle',
    name: 'Circle Ring',
    type: 'shape',
    category: 'shapes',
    defaultColor: '#00FF85',
    defaultSize: 64,
    path: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z',
  },
  {
    key: 'hexagon',
    name: 'Hexagon',
    type: 'shape',
    category: 'shapes',
    defaultColor: '#38BDF8',
    defaultSize: 64,
    path: 'M12 2l8.66 5v10L12 22l-8.66-5V7L12 2z',
  },
  {
    key: 'bubble',
    name: 'Speech Bubble',
    type: 'shape',
    category: 'shapes',
    defaultColor: '#FFFFFF',
    defaultSize: 64,
    path: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z',
  },
  {
    key: 'arrow',
    name: 'Arrow Pointer',
    type: 'shape',
    category: 'shapes',
    defaultColor: '#00FF85',
    defaultSize: 64,
    path: 'M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8-8-8z',
  },

  // --- STICKERS ---
  {
    key: 'flame',
    name: 'Flame',
    type: 'sticker',
    category: 'stickers',
    defaultColor: '#F59E0B',
    defaultSize: 64,
    path: 'M12 23c-4.97 0-9-4.03-9-9 0-3.9 2.5-7.3 6-8.5-.2 1.5.3 3 1.5 4 1.2-3 4-5.5 4-8.5 3 2.5 6.5 6.5 6.5 11 0 6.07-4.03 11-9 11z',
  },
  {
    key: 'crown',
    name: 'Crown',
    type: 'sticker',
    category: 'stickers',
    defaultColor: '#F59E0B',
    defaultSize: 64,
    path: 'M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .55-.45 1-1 1H6c-.55 0-1-.45-1-1s.45-1 1-1h12c.55 0 1 .45 1 1z',
  },
  {
    key: 'shield',
    name: 'Shield',
    type: 'sticker',
    category: 'stickers',
    defaultColor: '#38BDF8',
    defaultSize: 64,
    path: 'M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z',
  },
  {
    key: 'lightning',
    name: 'Lightning',
    type: 'sticker',
    category: 'stickers',
    defaultColor: '#F59E0B',
    defaultSize: 64,
    path: 'M7 2v11h3v9l7-12h-4l4-8H7z',
  },
  {
    key: 'trophy',
    name: 'Trophy',
    type: 'sticker',
    category: 'stickers',
    defaultColor: '#00FF85',
    defaultSize: 64,
    path: 'M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.55 1.92 4.63 4.39 4.94A5.01 5.01 0 0011 15.9V19H7v2h10v-2h-4v-3.1c1.86-.46 3.29-1.99 3.61-3.96C19.08 11.63 21 9.55 21 7V6c0-1.1-.9-1-2-1zM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8zm14 0c0 1.3-.84 2.4-2 2.82V7h2v1z',
  },
  {
    key: 'gift',
    name: 'Gift Box',
    type: 'sticker',
    category: 'stickers',
    defaultColor: '#EC4899',
    defaultSize: 64,
    path: 'M20 6h-2.18c.11-.31.18-.65.18-1 0-1.66-1.34-3-3-3-1.05 0-1.96.54-2.5 1.35l-.5.65-.5-.65C10.96 2.54 10.05 2 9 2 7.34 2 6 3.34 6 5c0 .35.07.69.18 1H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-5-2c.55 0 1 .45 1 1s-.45 1-1 1h-2V5c0-.55.45-1 1-1zM9 4c.55 0 1 .45 1 1v1H8c0-.55.45-1 1-1zm11 15H4v-2h16v2zm0-5H4V8h5.08L7 10.83 8.62 12 11 8.76V14h2V8.76L15.38 12 17 10.83 14.92 8H20v6z',
  },

  // --- SHAPES: ABSTRACT ---
  {
    key: 'shape-blob',
    name: 'Soft Blob',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Abstract',
    defaultColor: '#8B5CF6',
    defaultSize: 76,
    path: 'M12.4 2C17.8 2 22 5.5 22 10.4c0 4-3.3 5.8-6.1 7.5-3 1.8-5.2 4.2-8.9 3.1C3.6 20 1.5 16.7 1.8 12.6 2.2 7.1 6.7 2 12.4 2z',
  },
  {
    key: 'shape-wave',
    name: 'Wave',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Abstract',
    defaultColor: '#06B6D4',
    defaultSize: 84,
    path: 'M0 13c3.5 0 3.5-4 7-4s3.5 4 7 4 3.5-4 7-4 3.5 4 3.5 4v6c-3.5 0-3.5 4-7 4s-3.5-4-7-4-3.5 4-7 4-3.5-4-3.5-4z',
  },
  {
    key: 'shape-arch',
    name: 'Arch',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Abstract',
    defaultColor: '#F59E0B',
    defaultSize: 72,
    path: 'M2 22V12a10 10 0 0 1 20 0v10z',
  },

  // --- SHAPES: ARROWS ---
  {
    key: 'shape-arrow-right',
    name: 'Arrow Right',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Arrows',
    defaultColor: '#38BDF8',
    defaultSize: 72,
    path: 'M2 10h11V4l9 8-9 8v-6H2z',
  },
  {
    key: 'shape-arrow-left',
    name: 'Arrow Left',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Arrows',
    defaultColor: '#38BDF8',
    defaultSize: 72,
    path: 'M22 10H11V4l-9 8 9 8v-6h11z',
  },
  {
    key: 'shape-arrow-up',
    name: 'Arrow Up',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Arrows',
    defaultColor: '#38BDF8',
    defaultSize: 64,
    path: 'M10 22V11H4l8-9 8 9h-6v11z',
  },
  {
    key: 'shape-arrow-double',
    name: 'Double Arrow',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Arrows',
    defaultColor: '#38BDF8',
    defaultSize: 84,
    path: 'M2 12l5-6v4h10V6l5 6-5 6v-4H7v4z',
  },
  {
    key: 'shape-chevron',
    name: 'Chevron',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Arrows',
    defaultColor: '#38BDF8',
    defaultSize: 56,
    path: 'M9 4l8 8-8 8-2-2 6-6-6-6z',
  },

  // --- SHAPES: BANNERS ---
  {
    key: 'shape-ribbon',
    name: 'Ribbon Banner',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Banners',
    defaultColor: '#F43F5E',
    defaultSize: 88,
    path: 'M3 4h18v8H3zM3 12l-2 5 5-1.5V12zM21 12l2 5-5-1.5V12z',
  },
  {
    key: 'shape-pennant',
    name: 'Pennant',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Banners',
    defaultColor: '#F97316',
    defaultSize: 80,
    path: 'M3 3h18v9l-9 5-9-5z',
  },
  {
    key: 'shape-tag',
    name: 'Tag',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Banners',
    defaultColor: '#10B981',
    defaultSize: 68,
    path: 'M3 3h9l9 9-9 9-9-9z',
  },

  // --- SHAPES: BASIC ---
  {
    key: 'shape-square',
    name: 'Square',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Basic',
    defaultColor: '#FFFFFF',
    defaultSize: 64,
    path: 'M3 3h18v18H3z',
  },
  {
    key: 'shape-rounded-square',
    name: 'Rounded Square',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Basic',
    defaultColor: '#FFFFFF',
    defaultSize: 64,
    path: 'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z',
  },
  {
    key: 'shape-capsule',
    name: 'Capsule',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Basic',
    defaultColor: '#A855F7',
    defaultSize: 76,
    path: 'M6 4h12a6 6 0 0 1 0 16H6a6 6 0 0 1 0-16z',
  },
  {
    key: 'shape-triangle-up',
    name: 'Triangle Up',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Basic',
    defaultColor: '#FFFFFF',
    defaultSize: 64,
    path: 'M12 3l10 18H2z',
  },
  {
    key: 'shape-triangle-down',
    name: 'Triangle Down',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Basic',
    defaultColor: '#FFFFFF',
    defaultSize: 64,
    path: 'M2 3h20L12 21z',
  },
  {
    key: 'shape-diamond',
    name: 'Diamond',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Basic',
    defaultColor: '#FFFFFF',
    defaultSize: 64,
    path: 'M12 2l10 10-10 10L2 12z',
  },
  {
    key: 'shape-pentagon',
    name: 'Pentagon',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Basic',
    defaultColor: '#FFFFFF',
    defaultSize: 64,
    path: 'M12 2l10 7-4 12H6L2 9z',
  },
  {
    key: 'shape-octagon',
    name: 'Octagon',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Basic',
    defaultColor: '#FFFFFF',
    defaultSize: 64,
    path: 'M7.5 2h9L22 7.5v9L16.5 22h-9L2 16.5v-9z',
  },

  // --- SHAPES: CLOUDS ---
  {
    key: 'shape-cloud',
    name: 'Cloud',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Clouds',
    defaultColor: '#93C5FD',
    defaultSize: 84,
    path: 'M6.5 19a4.5 4.5 0 0 1-.3-8.9 6 6 0 0 1 11.7 1.1A4 4 0 0 1 17.5 19z',
  },
  {
    key: 'shape-cloud-fluffy',
    name: 'Fluffy Cloud',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Clouds',
    defaultColor: '#E0F2FE',
    defaultSize: 88,
    path: 'M5.5 18a4 4 0 0 1-.4-8A5.6 5.6 0 0 1 15.8 9a4.6 4.6 0 0 1 2.7 9z',
  },

  // --- SHAPES: COGS ---
  {
    key: 'shape-cog',
    name: 'Cog',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Cogs',
    defaultColor: '#94A3B8',
    defaultSize: 68,
    path: 'M12 1l2.4 2.4 3.3-.6 1.3 3.1 3.1 1.3-.6 3.3L23.9 12l-2.4 2.5.6 3.3-3.1 1.3-1.3 3.1-3.3-.6L12 23.9l-2.5-2.4-3.3.6-1.3-3.1-3.1-1.3.6-3.3L.1 12l2.4-2.5-.6-3.3 3.1-1.3 1.3-3.1 3.3.6z',
  },

  // --- SHAPES: FLOWCHART ---
  {
    key: 'shape-flow-process',
    name: 'Process',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Flowchart',
    defaultColor: '#60A5FA',
    defaultSize: 84,
    path: 'M2 5h20v14H2z',
  },
  {
    key: 'shape-flow-terminator',
    name: 'Terminator',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Flowchart',
    defaultColor: '#34D399',
    defaultSize: 84,
    path: 'M8 4h8a8 8 0 0 1 0 16H8a8 8 0 0 1 0-16z',
  },
  {
    key: 'shape-flow-document',
    name: 'Document',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Flowchart',
    defaultColor: '#FBBF24',
    defaultSize: 76,
    path: 'M4 2h11l5 5v15H4zM15 2v5h5l-5-5z',
  },
  {
    key: 'shape-flow-data',
    name: 'Data',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Flowchart',
    defaultColor: '#A78BFA',
    defaultSize: 84,
    path: 'M6 4h16l-4 16H2z',
  },

  // --- SHAPES: HEARTS ---
  {
    key: 'shape-heart-simple',
    name: 'Heart Duotone',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Hearts',
    defaultColor: '#EC4899',
    defaultSize: 64,
    path: 'M12 21s-8-4.7-8-10.2A4.8 4.8 0 0 1 12 7a4.8 4.8 0 0 1 8 3.8C20 16.3 12 21 12 21z',
  },

  // --- SHAPES: LINES ---
  {
    key: 'shape-line',
    name: 'Line',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Lines',
    defaultColor: '#FFFFFF',
    defaultSize: 88,
    path: 'M2 11h20v2H2z',
  },
  {
    key: 'shape-line-diagonal',
    name: 'Diagonal Line',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Lines',
    defaultColor: '#FFFFFF',
    defaultSize: 84,
    path: 'M3.5 19.5l16-16 1.4 1.4-16 16z',
  },
  {
    key: 'shape-line-corner',
    name: 'Corner',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Lines',
    defaultColor: '#FFFFFF',
    defaultSize: 72,
    path: 'M3 3h2v16h16v2H3z',
  },

  // --- SHAPES: ORGANIC ---
  {
    key: 'shape-leaf',
    name: 'Leaf',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Organic',
    defaultColor: '#22C55E',
    defaultSize: 72,
    path: 'M20 4C10 4 4 9 4 17c0 2 .6 3.4.6 3.4S11 21 16 16c4-3.8 4-12 4-12z',
  },
  {
    key: 'shape-petal',
    name: 'Petal',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Organic',
    defaultColor: '#F472B6',
    defaultSize: 64,
    path: 'M12 2c4.5 4.4 4.5 8.8 0 13.2C7.5 10.8 7.5 6.4 12 2z',
  },

  // --- SHAPES: SPEECH BUBBLES ---
  {
    key: 'shape-bubble-round',
    name: 'Round Bubble',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Speech bubbles',
    defaultColor: '#F8FAFC',
    defaultSize: 84,
    path: 'M12 3c5.5 0 10 3.4 10 7.6 0 4.2-4.5 7.6-10 7.6-1.2 0-2.4-.2-3.5-.5L4 21l1.2-4.1C3.2 15.5 2 13.3 2 10.6 2 6.4 6.5 3 12 3z',
  },
  {
    key: 'shape-bubble-square',
    name: 'Square Bubble',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Speech bubbles',
    defaultColor: '#F8FAFC',
    defaultSize: 84,
    path: 'M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  },

  // --- SHAPES: SQUARE STARS ---
  {
    key: 'shape-star-4',
    name: 'Square Star',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Square stars',
    defaultColor: '#FDE047',
    defaultSize: 64,
    path: 'M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z',
  },
  {
    key: 'shape-star-4-thin',
    name: 'Thin Square Star',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Square stars',
    defaultColor: '#FACC15',
    defaultSize: 64,
    path: 'M12 2l1.8 8.2L22 12l-8.2 1.8L12 22l-1.8-8.2L2 12l8.2-1.8z',
  },

  // --- SHAPES: STARS ---
  {
    key: 'shape-star-6',
    name: 'Six Point Star',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Stars',
    defaultColor: '#F59E0B',
    defaultSize: 68,
    path: 'M12 1l2.9 6.4 7 .7-5.2 4.7 1.5 6.9L12 16.2l-6.2 3.5 1.5-6.9L2.1 8.1l7-.7z',
  },
  {
    key: 'shape-star-8',
    name: 'Eight Point Star',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Stars',
    defaultColor: '#FCD34D',
    defaultSize: 68,
    path: 'M12 1l2 5 4.4-3-.6 5.3 5.2 1.3-3.7 3.8 3.7 3.8-5.2 1.3.6 5.3-4.4-3-2 5-2-5-4.4 3 .6-5.3-5.2-1.3L5 12 1.3 8.2 6.5 6.9 5.9 1.6 10.2 4.6z',
  },
  {
    key: 'shape-star-badge',
    name: 'Star Badge',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Stars',
    defaultColor: '#FB923C',
    defaultSize: 64,
    path: 'M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.9L12 17.8 5.8 21.1 7 14.2 2 9.3l6.9-1z',
  },

  // --- SHAPES: TEARDROPS ---
  {
    key: 'shape-teardrop',
    name: 'Teardrop',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Teardrops',
    defaultColor: '#38BDF8',
    defaultSize: 64,
    path: 'M12 2s7 8.4 7 13a7 7 0 0 1-14 0c0-4.6 7-13 7-13z',
  },

  // --- SHAPES: OTHER ---
  {
    key: 'shape-plus',
    name: 'Plus',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Other',
    defaultColor: '#FFFFFF',
    defaultSize: 56,
    path: 'M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z',
  },
  {
    key: 'shape-check',
    name: 'Checkmark',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Other',
    defaultColor: '#22C55E',
    defaultSize: 56,
    path: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
  },

  // --- SOCIAL, RESUME & DOC UTILITIES ---
  {
    key: 'badge-subscribe',
    name: 'SUBSCRIBE',
    type: 'badge',
    category: 'badges',
    defaultColor: '#EF4444',
    defaultSize: 130,
    badgeText: 'SUBSCRIBE ▶',
  },
  {
    key: 'badge-live',
    name: '● LIVE NOW',
    type: 'badge',
    category: 'badges',
    defaultColor: '#F43F5E',
    defaultSize: 120,
    badgeText: '● LIVE NOW',
  },
  {
    key: 'badge-open-to-work',
    name: 'OPEN TO WORK',
    type: 'badge',
    category: 'badges',
    defaultColor: '#22C55E',
    defaultSize: 145,
    badgeText: 'OPEN TO WORK',
  },
  {
    key: 'shape-play-button',
    name: 'Play Button',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Social & UI',
    defaultColor: '#EF4444',
    defaultSize: 72,
    path: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z',
  },
  {
    key: 'shape-verified-check',
    name: 'Verified Badge',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Social & UI',
    defaultColor: '#0099FF',
    defaultSize: 64,
    path: 'M12 1L14.9 3.6 18.8 3.2 19.8 7 23 9.3 21.8 13 23 16.7 19.8 19 18.8 22.8 14.9 22.4 12 25 9.1 22.4 5.2 22.8 4.2 19 1 16.7 2.2 13 1 9.3 4.2 7 5.2 3.2 9.1 3.6 12 1zm-1.4 15.6l6.2-6.2-1.4-1.4-4.8 4.8-2.2-2.2-1.4 1.4 3.6 3.6z',
  },
  {
    key: 'shape-bookmark',
    name: 'Bookmark Pin',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Social & UI',
    defaultColor: '#E11D48',
    defaultSize: 64,
    path: 'M6 2h12a2 2 0 0 1 2 2v18l-8-4-8 4V4a2 2 0 0 1 2-2z',
  },
  {
    key: 'shape-divider-bar',
    name: 'Section Divider Bar',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Docs & Resume',
    defaultColor: '#0099FF',
    defaultSize: 120,
    path: 'M1 11h22v2H1z',
  },
  {
    key: 'shape-skill-meter',
    name: 'Skill Meter Track',
    type: 'shape',
    category: 'shapes',
    section: 'shapes',
    group: 'Docs & Resume',
    defaultColor: '#22C55E',
    defaultSize: 120,
    path: 'M2 9h14a3 3 0 0 1 0 6H2a3 3 0 0 1 0-6z',
  },
  // --- CHARTS, TABLES, FORMS, SHEETS, MOCKUPS, AUDIO, ANIMATION ---
  ...RICH_ELEMENT_PRESETS,
];

/**
 * Draws a rounded rectangle path on a canvas 2D context
 */
export function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/** Darkens a #rrggbb colour for the extruded faces of depth text. */
export function shadeColor(color: string, amount: number): string {
  const match = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (!match) return 'rgba(0, 0, 0, 0.55)';
  const value = parseInt(match[1], 16);
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) =>
    Math.max(0, Math.min(255, Math.round(channel * (1 + amount))))
  );
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Renders all design text and element layers onto a target canvas 2D context.
 * Uses baseWidth (the preview artboard width) to scale all dimensions identically
 * to how they appeared on the screen preview.
 */
export function renderDesignLayersToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  textLayers: TextLayer[],
  elementLayers: ElementLayer[],
  baseWidth?: number,
  elementImages?: Map<string, HTMLImageElement>
) {
  // If baseWidth is provided, scale is strictly width / baseWidth.
  // Otherwise fall back to base 800 standard.
  const scale = baseWidth && baseWidth > 0 ? width / baseWidth : Math.max(0.5, width / 800);

  // 1. RENDER ELEMENT LAYERS
  elementLayers.forEach((el) => {
    ctx.save();
    const pixelX = (el.x / 100) * width;
    const pixelY = (el.y / 100) * height;
    const pixelSize = el.size * scale;

    ctx.translate(pixelX, pixelY);
    if (el.rotation) {
      ctx.rotate((el.rotation * Math.PI) / 180);
    }
    ctx.globalAlpha = el.opacity ?? 1;

    if (el.type === 'badge') {
      // Draw badge pill
      const text = el.badgeText || el.name;
      const fontSize = Math.round(el.size * 0.22 * scale);
      ctx.font = `900 ${fontSize}px 'Plus Jakarta Sans', sans-serif`;
      const textWidth = ctx.measureText(text).width;
      const padX = 16 * scale;
      const padY = 8 * scale;
      const pillW = textWidth + padX * 2;
      const pillH = fontSize + padY * 2;
      const radius = pillH / 2;

      // Outer glow / shadow
      ctx.shadowColor = el.color + '66';
      ctx.shadowBlur = 20 * scale;
      ctx.shadowOffsetY = 0;

      // Badge background
      ctx.fillStyle = '#09090D';
      drawRoundRect(ctx, -pillW / 2, -pillH / 2, pillW, pillH, radius);
      ctx.fill();

      // Badge border
      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(1, Math.round(2 * scale));
      ctx.strokeStyle = el.color;
      ctx.stroke();

      // Badge text
      ctx.fillStyle = el.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, 1 * scale);
    } else if (el.kind === 'image') {
      const image = elementImages?.get(el.id);
      if (image) {
        const drawWidth = pixelSize;
        const aspect = el.imageAspectRatio && el.imageAspectRatio > 0 ? el.imageAspectRatio : image.naturalWidth / image.naturalHeight || 1;
        const drawHeight = drawWidth / aspect;
        ctx.drawImage(image, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
      }
    } else if (el.kind === 'stroke' && el.stroke) {
      const brush = BRUSHES.find((entry) => entry.id === el.stroke?.brush) || BRUSHES[0];
      const path = strokePath(el.stroke.points);
      if (path) {
        ctx.save();
        ctx.globalAlpha = (el.opacity ?? 1) * brush.opacity;
        if (brush.blend === 'multiply') ctx.globalCompositeOperation = 'multiply';
        ctx.strokeStyle = el.color;
        ctx.lineWidth = el.size * scale * brush.widthScale;
        ctx.lineCap = brush.cap;
        ctx.lineJoin = 'round';
        // Strokes are authored in artboard percentage space, so they map
        // straight onto the full export canvas rather than a layer box.
        const exact = new Path2D();
        const tokens = path.match(/[MLQ][^MLQ]*/g) || [];
        tokens.forEach((token) => {
          const letter = token[0];
          const values = token
            .slice(1)
            .trim()
            .split(/[\s,]+/)
            .filter(Boolean)
            .map(Number);
          const mapX = (value: number) => (value / 100) * width;
          const mapY = (value: number) => (value / 100) * height;
          if (letter === 'M') exact.moveTo(mapX(values[0]), mapY(values[1]));
          else if (letter === 'L') exact.lineTo(mapX(values[0]), mapY(values[1]));
          else if (letter === 'Q') {
            exact.quadraticCurveTo(
              mapX(values[0]),
              mapY(values[1]),
              mapX(values[2]),
              mapY(values[3])
            );
          }
        });
        if (brush.glow) {
          ctx.shadowColor = el.color;
          ctx.shadowBlur = 18 * scale;
        }
        ctx.stroke(exact);
        ctx.restore();
      }
    } else if (el.kind && el.kind !== 'path' && el.kind !== 'badge') {
      const image = elementImages?.get(el.id);
      const preset = ELEMENT_PRESETS.find((p) => p.key === el.key);
      const spec = el.chart || el.grid || el.form || el.sheet || el.mockup || el.audio || null;
      const box = spec
        ? artBox(el.kind as 'chart' | 'table' | 'form' | 'sheet' | 'mockup' | 'audio', spec as never)
        : { w: 100, h: 100 };
      const drawWidth = pixelSize;
      const drawHeight = (pixelSize * box.h) / box.w;
      if (image) {
        ctx.drawImage(image, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
      } else if (preset && el.kind) {
        // Fallback: rasterise the SVG description on the fly (placeholders,
        // or callers that did not preload the artwork).
        ctx.globalAlpha = el.opacity ?? 1;
      }
    } else {
      // Draw shape / sticker / signature from an SVG path
      const preset = ELEMENT_PRESETS.find((p) => p.key === el.key);
      const pathData = el.path || preset?.path;
      if (pathData) {
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 10 * scale;
        ctx.shadowOffsetY = 4 * scale;

        // Path is in 24x24 box
        const pathScale = pixelSize / 24;
        ctx.scale(pathScale, pathScale);
        ctx.translate(-12, -12); // Center path around 0,0

        const path2d = new Path2D(pathData);
        ctx.fillStyle = el.color;
        ctx.fill(path2d);
      }
    }
    ctx.restore();
  });

  // 2. RENDER TEXT LAYERS
  textLayers.forEach((tl) => {
    ctx.save();
    const pixelX = (tl.x / 100) * width;
    const pixelY = (tl.y / 100) * height;
    const scaledFontSize = Math.round(tl.fontSize * scale);

    const fontFamily = tl.fontFamily?.trim() || 'Plus Jakarta Sans';
    const matchedFont = FONT_FAMILIES.find((f) => f.id === tl.fontFamily);
    const fontCss = matchedFont ? matchedFont.css : `'${fontFamily}', sans-serif`;
    const fontStyle = tl.italic ? 'italic ' : '';
    const fontWeight = tl.fontWeight || 'bold';
    ctx.font = `${fontStyle}${fontWeight} ${scaledFontSize}px ${fontCss}`;

    if (tl.letterSpacing && 'letterSpacing' in ctx) {
      (ctx as any).letterSpacing = `${tl.letterSpacing * scale}px`;
    }

    const textToRender = tl.uppercase ? tl.text.toUpperCase() : tl.text;
    const lines = textToRender.split('\n');
    const lineMultiplier = tl.lineHeight || 1.25;
    const lineHeight = scaledFontSize * lineMultiplier;
    const totalTextHeight = lines.length * lineHeight;

    let maxLineWidth = 0;
    lines.forEach((line) => {
      const w = ctx.measureText(line).width;
      if (w > maxLineWidth) maxLineWidth = w;
    });

    const padX = 12 * scale;
    const padY = 4 * scale;
    const pillW = maxLineWidth + padX * 2;
    const pillH = totalTextHeight + padY * 2;
    const radius = Math.min(pillH / 2, 12 * scale);

    // Optional background pill
    if (tl.bgPill && tl.bgPill !== 'none') {
      ctx.save();
      ctx.fillStyle = resolveTextBgPillColor(tl.bgPill);
      drawRoundRect(ctx, pixelX - pillW / 2, pixelY - pillH / 2, pillW, pillH, radius);
      ctx.fill();
      ctx.restore();
    }

    // Extruded depth faces, drawn behind the face colour.
    if (tl.depth && tl.depth > 0) {
      ctx.save();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.fillStyle = tl.depthColor || shadeColor(tl.color || '#FFFFFF', -0.55);
      const depthPx = tl.depth * scale;
      const steps = Math.min(48, Math.max(2, Math.round(depthPx)));
      for (let step = steps; step >= 1; step -= 1) {
        const offset = (depthPx / steps) * step;
        lines.forEach((line, i) => {
          const lineY = pixelY - totalTextHeight / 2 + (i + 0.5) * lineHeight + offset;
          let lineX = pixelX;
          if (tl.align === 'left') {
            ctx.textAlign = 'left';
            lineX = pixelX - maxLineWidth / 2;
          } else if (tl.align === 'right') {
            ctx.textAlign = 'right';
            lineX = pixelX + maxLineWidth / 2;
          } else {
            ctx.textAlign = 'center';
            lineX = pixelX;
          }
          ctx.fillText(line, lineX + offset * 0.35, lineY);
        });
      }
      ctx.restore();
    }

    // Glow or Shadow
    if (tl.textShadow) {
      const parts = tl.textShadow.trim().split(/\s+/);
      const ox = parseFloat(parts[0]) || 0;
      const oy = parseFloat(parts[1]) || 0;
      const blur = parseFloat(parts[2]) || 0;
      const col = parts.slice(3).join(' ') || 'rgba(0, 0, 0, 0.8)';
      ctx.shadowColor = col;
      ctx.shadowOffsetX = ox * scale;
      ctx.shadowOffsetY = oy * scale;
      ctx.shadowBlur = blur * scale;
    } else if (tl.glow) {
      ctx.shadowColor = tl.color || '#00FF85';
      ctx.shadowBlur = 24 * scale;
      ctx.shadowOffsetY = 0;
      ctx.shadowOffsetX = 0;
    } else if (tl.shadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
      ctx.shadowBlur = 14 * scale;
      ctx.shadowOffsetY = 4 * scale;
      ctx.shadowOffsetX = 0;
    }

    ctx.fillStyle = tl.color || '#FFFFFF';
    ctx.textBaseline = 'middle';

    // Draw each line so that overall block is centered at (pixelX, pixelY)
    lines.forEach((line, i) => {
      const lineY = pixelY - totalTextHeight / 2 + (i + 0.5) * lineHeight;
      const lineWidth = ctx.measureText(line).width;
      let lineX = pixelX;

      if (tl.align === 'left') {
        ctx.textAlign = 'left';
        lineX = pixelX - maxLineWidth / 2;
      } else if (tl.align === 'right') {
        ctx.textAlign = 'right';
        lineX = pixelX + maxLineWidth / 2;
      } else {
        ctx.textAlign = 'center';
        lineX = pixelX;
      }

      if (tl.strokeColor && tl.strokeWidth) {
        ctx.save();
        ctx.strokeStyle = tl.strokeColor;
        ctx.lineWidth = tl.strokeWidth * scale * 2;
        ctx.strokeText(line, lineX, lineY);
        ctx.restore();
      }
      ctx.fillText(line, lineX, lineY);

      // Underline support
      if (tl.underline) {
        ctx.save();
        ctx.fillStyle = tl.color || '#FFFFFF';
        const underlineThickness = Math.max(1, Math.round(scaledFontSize * 0.07));
        const underlineY = lineY + scaledFontSize * 0.45;
        let underlineStartX = lineX;
        if (tl.align === 'center') {
          underlineStartX = lineX - lineWidth / 2;
        } else if (tl.align === 'right') {
          underlineStartX = lineX - lineWidth;
        }
        ctx.fillRect(underlineStartX, underlineY, lineWidth, underlineThickness);
        ctx.restore();
      }
    });

    ctx.restore();
  });
}
