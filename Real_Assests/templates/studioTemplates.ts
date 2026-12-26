import type { StudioDocContent, StudioLayer, StudioPage } from '@/lib/studioTypes';
import type { TemplateField } from '@/lib/templateFields';
import type { StudioFormatPlatform } from '@/lib/studioFormats';
import { DOC_TEMPLATES } from './docTemplates';
import { MOTION_TEMPLATES } from './motionTemplates';
import { OPEN_SOURCE_STUDIO_TEMPLATES } from './openSourceTemplateSet';
import { PLATFORM_TEMPLATES } from './platformTemplates';
import { PREMIUM_PILOT_TEMPLATES } from './premiumPilot';
import { SMART_REAL_TEMPLATES } from './smartTemplates';
import { DEPTH_SHOWCASE_TEMPLATES } from './depthShowcaseTemplates';
import { A4_FORM_TEMPLATES } from './a4FormTemplates';
import { DOMAIN_SHEET_TEMPLATES } from './domainSheetTemplates';
import { CONVERTED_CANVIX_TEMPLATES } from './convertedCanvixTemplates';
import { withTemplateVariants } from '../../lib/templateVariants';

type TemplateLayer = Omit<StudioLayer, 'id'> & { fontSizeScale?: number };

export type StarterTemplateId =
  | 'dark-launch'
  | 'product-spotlight'
  | 'event-flyer'
  | 'creator-cover'
  | 'promo-sale'
  | 'minimal-quote'
  | 'food-story'
  | 'presentation-cover'
  | 'atelier-identity'
  | 'sunday-market'
  | 'studio-profile'
  | 'gallery-opening'
  | 'soft-ritual'
  | 'color-pop'
  | 'fashion-editorial'
  | 'creative-agency'
  | 'yt-thumbnail-creator'
  | 'yt-banner-studio'
  | 'fb-post-launch'
  | 'fb-cover-brand'
  | 'wa-status-daily'
  | 'x-post-announcement'
  | 'pin-editorial-guide'
  | 'li-banner-exec'
  | 'deck-16-9-pitch'
  | 'resume-a4-modern'
  | 'doc-auto-brief'
  | `doc-${string}`
  | `smart-${string}`
  | `ig-${string}`
  | `yt-${string}`
  | `fb-${string}`
  | `wa-${string}`
  | `x-${string}`
  | `pin-${string}`
  | `li-${string}`
  | `deck-${string}`
  | `resume-${string}`
  | `motion-${string}`
  | `premium-${string}`
  | `depth-${string}`
  | `a4-form-${string}`
  | `sheet-dash-${string}`
  | `opensource-${number}`
  | `canvix-${string}`;

export type StudioTemplateRatio =
  | '1:1'
  | '4:5'
  | '9:16'
  | '16:9'
  | 'A4'
  | '2:3'
  | '3:1'
  | '4:1'
  | '4:3'
  | '940:788'
  | '851:315'
  | 'doc'
  | (string & {});

export interface StudioTemplateAssetSource {
  path: string;
  creator: string;
  source: string;
  license: string;
  licenseUrl: string;
}

/**
 * A page beyond page 1 of a multi-page template. Carries the page's layers
 * plus its source background as a CSS string (same encoding as the
 * template's page-1 `bg`); page 1 itself uses the template `bg`.
 * Per-page size overrides are not carried: the converted corpus has none
 * (verified — no source page declares width/height overrides).
 */
export interface StudioTemplateAdditionalPage {
  layers: TemplateLayer[];
  background?: string;
}

export interface StudioTemplateDefinition {
  id: StarterTemplateId;
  title: string;
  bg: string;
  accent: string;
  eyebrow: string;
  headline: string;
  headlineFont: string;
  ink: string;
  previewImage?: string;
  category?: string;
  tags?: string[];
  ratio?: StudioTemplateRatio;
  platforms?: StudioFormatPlatform[];
  docContent?: StudioDocContent;
  palette?: string[];
  fontDependencies?: string[];
  assetSources?: StudioTemplateAssetSource[];
  layers: TemplateLayer[];
  /**
   * Smart-template field metadata (converted Canvix v17 templates):
   * labels/examples for the `{{key}}` markers in layer text/table
   * cells. Absent = no declared fields; extraction derives labels
   * from keys. The fill flow reads this and never writes back.
   */
  fields?: TemplateField[];
  /** Pages beyond page 1 (multi-page templates, e.g. converted Canvix decks). Absent for single-page templates. */
  additionalPages?: StudioTemplateAdditionalPage[];
  /**
   * Element kinds that were degraded to simplified placeholders during
   * conversion (e.g. 'table'). Absent/empty = nothing degraded. The UI
   * surfaces a non-blocking "simplified elements" notice when present.
   * The converted corpus currently carries none (converter manifest),
   * so this is generic support for future/regenerated entries.
   */
  degraded?: string[];
}

const text = (
  name: string,
  content: string,
  x: number,
  y: number,
  w: number,
  h: number,
  fontFamily: string,
  fontSizeScale: number,
  color: string,
  fontWeight: NonNullable<StudioLayer['fontWeight']> = '700',
  extra: Partial<TemplateLayer> = {}
): TemplateLayer => ({
  kind: 'text',
  name,
  text: content,
  x,
  y,
  w,
  h,
  fontFamily,
  fontSizeScale,
  fontSize: 24,
  fontWeight,
  bold: ['700', '800', '900', 'bold'].includes(fontWeight),
  color,
  align: 'left',
  lineHeight: 1.08,
  ...extra,
});

const rect = (
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  extra: Partial<TemplateLayer> = {}
): TemplateLayer => ({ kind: 'rect', name, x, y, w, h, color, ...extra });

const circle = (
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  extra: Partial<TemplateLayer> = {}
): TemplateLayer => ({ kind: 'circle', name, x, y, w, h, color, ...extra });

const image = (
  name: string,
  src: string,
  x: number,
  y: number,
  w: number,
  h: number
): TemplateLayer => ({
  kind: 'image',
  name,
  src,
  x,
  y,
  w,
  h,
  color: '#ffffff',
  objectFit: 'contain',
  imageAspectRatio: 1,
});

const BASE_STUDIO_TEMPLATES: StudioTemplateDefinition[] = [
  {
    id: 'dark-launch',
    title: 'Pixelify Launch',
    bg: '#101722',
    accent: '#55C8FF',
    eyebrow: 'PIXELIFY / STUDIO',
    headline: 'Ideas,\nmade editable.',
    headlineFont: 'Plus Jakarta Sans',
    ink: '#F6F8FC',
    previewImage: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/presenter-with-dashboard.svg',
    layers: [
      circle('Blue halo', 0.66, 0.13, 0.3, 0.3, '#176A9A', { opacity: 0.5 }),
      image('Dashboard illustration', 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/presenter-with-dashboard.svg', 0.55, 0.2, 0.4, 0.58),
      text('Eyebrow', 'PIXELIFY / STUDIO', 0.08, 0.14, 0.58, 0.06, 'Space Grotesk', 0.022, '#55C8FF', '700', { uppercase: true, letterSpacing: 2 }),
      text('Headline', 'Ideas,\nmade editable.', 0.08, 0.29, 0.58, 0.3, 'Plus Jakarta Sans', 0.068, '#F6F8FC', '800', { lineHeight: 1.02 }),
      text('Supporting line', 'A little more room to create.', 0.08, 0.64, 0.48, 0.08, 'Inter', 0.024, '#BBC7D6', '500'),
      rect('Footer rule', 0.08, 0.83, 0.84, 0.004, '#34475C'),
      text('Footer', 'MAKE SOMETHING GOOD', 0.08, 0.87, 0.55, 0.05, 'Space Grotesk', 0.016, '#C1CBD7', '600', { letterSpacing: 1.5 }),
    ],
  },
  {
    id: 'product-spotlight',
    title: 'Product Spotlight',
    bg: '#F4EFE5',
    accent: '#E96C4B',
    eyebrow: 'OBJECTS / 01',
    headline: 'Small frame.\nBig feeling.',
    headlineFont: 'DM Serif Display',
    ink: '#26354A',
    previewImage: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/instant-camera.svg',
    layers: [
      circle('Warm backdrop', 0.58, 0.2, 0.34, 0.34, '#F2C49A'),
      image('Camera illustration', 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/instant-camera.svg', 0.52, 0.19, 0.43, 0.56),
      text('Eyebrow', 'OBJECTS / 01', 0.09, 0.15, 0.46, 0.05, 'Montserrat', 0.018, '#E96C4B', '700', { letterSpacing: 2 }),
      text('Headline', 'Small frame.\nBig feeling.', 0.09, 0.3, 0.55, 0.27, 'DM Serif Display', 0.062, '#26354A', 'normal', { lineHeight: 1.08 }),
      text('Description', 'Keep the moments\nthat move you.', 0.1, 0.62, 0.4, 0.12, 'Inter', 0.023, '#596677', '500', { lineHeight: 1.3 }),
      rect('Accent tab', 0.09, 0.82, 0.12, 0.018, '#E96C4B', { borderRadius: 9 }),
      text('Edition', 'THE EVERYDAY EDITION', 0.09, 0.87, 0.55, 0.05, 'Montserrat', 0.014, '#596677', '600', { letterSpacing: 1.5 }),
    ],
  },
  {
    id: 'event-flyer',
    title: 'City Event Poster',
    bg: '#241B3A',
    accent: '#F2B84B',
    eyebrow: 'FRIDAY / 9 PM',
    headline: 'CITY\nAFTER DARK',
    headlineFont: 'Bebas Neue',
    ink: '#FFF8EC',
    previewImage: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/skater-in-the-city.svg',
    layers: [
      circle('Moon', 0.72, 0.1, 0.17, 0.17, '#F2B84B'),
      image('City illustration', 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/skater-in-the-city.svg', 0.38, 0.4, 0.58, 0.48),
      text('Eyebrow', 'FRIDAY / 9 PM', 0.08, 0.12, 0.55, 0.05, 'Space Grotesk', 0.021, '#F2B84B', '700', { letterSpacing: 2 }),
      text('Headline', 'CITY\nAFTER DARK', 0.08, 0.24, 0.74, 0.3, 'Bebas Neue', 0.092, '#FFF8EC', '700', { lineHeight: 0.92 }),
      text('Venue', 'THE OLD DEPOT  ·  ALL AGES', 0.08, 0.62, 0.64, 0.06, 'Montserrat', 0.018, '#F6D8A1', '700', { letterSpacing: 1 }),
      text('Address', '12 RIVER STREET  /  DOORS AT 8', 0.08, 0.88, 0.7, 0.05, 'Space Grotesk', 0.014, '#D2C7E0', '500', { letterSpacing: 1 }),
    ],
  },
  {
    id: 'creator-cover',
    title: 'Creator Cover',
    bg: '#DDF56A',
    accent: '#F06449',
    eyebrow: 'THE CREATOR EDITION',
    headline: 'MAKE\nYOUR MARK',
    headlineFont: 'Syne',
    ink: '#172621',
    previewImage: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/phone-content-creator.svg',
    layers: [
      circle('Coral accent', 0.65, 0.16, 0.26, 0.26, '#F06449'),
      image('Creator illustration', 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/phone-content-creator.svg', 0.49, 0.2, 0.47, 0.59),
      text('Eyebrow', 'THE CREATOR EDITION', 0.08, 0.14, 0.62, 0.05, 'Space Grotesk', 0.019, '#334D36', '700', { letterSpacing: 1.5 }),
      text('Headline', 'MAKE\nYOUR MARK', 0.08, 0.31, 0.56, 0.28, 'Syne', 0.077, '#172621', '800', { lineHeight: 0.98 }),
      text('Supporting line', 'Ideas worth putting\nyour name on.', 0.09, 0.66, 0.4, 0.11, 'Inter', 0.023, '#334D36', '500', { lineHeight: 1.25 }),
      text('Issue', 'VOL. 01  /  CREATE MORE', 0.08, 0.88, 0.65, 0.05, 'Space Grotesk', 0.015, '#334D36', '700', { letterSpacing: 1 }),
    ],
  },
  {
    id: 'promo-sale',
    title: 'Weekend Drop',
    bg: '#F6D8C8',
    accent: '#CF4C39',
    eyebrow: 'LIMITED WEEKEND DROP',
    headline: 'FRESH\nON THE MOVE',
    headlineFont: 'Anton',
    ink: '#2A2224',
    previewImage: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/sneaker-studio.svg',
    layers: [
      circle('Sale badge', 0.7, 0.11, 0.22, 0.22, '#CF4C39'),
      text('Sale badge text', '40%\nOFF', 0.73, 0.16, 0.16, 0.11, 'Bebas Neue', 0.036, '#FFF7EB', '700', { align: 'center', lineHeight: 0.9 }),
      image('Sneaker illustration', 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/sneaker-studio.svg', 0.43, 0.4, 0.55, 0.39),
      text('Eyebrow', 'LIMITED WEEKEND DROP', 0.08, 0.14, 0.61, 0.05, 'Montserrat', 0.018, '#CF4C39', '700', { letterSpacing: 1.5 }),
      text('Headline', 'FRESH\nON THE MOVE', 0.08, 0.28, 0.62, 0.27, 'Anton', 0.078, '#2A2224', 'normal', { lineHeight: 0.98 }),
      text('Description', 'Your next favorite\nstarts here.', 0.09, 0.61, 0.42, 0.11, 'Inter', 0.022, '#624D4B', '500', { lineHeight: 1.25 }),
      text('Call to action', 'SHOP THE DROP  →', 0.08, 0.86, 0.55, 0.06, 'Montserrat', 0.018, '#CF4C39', '700', { letterSpacing: 1 }),
    ],
  },
  {
    id: 'minimal-quote',
    title: 'Editorial Note',
    bg: '#F4F2EC',
    accent: '#245BCE',
    eyebrow: 'A NOTE TO SELF',
    headline: 'Make room\nfor good ideas.',
    headlineFont: 'Cormorant Garamond',
    ink: '#1C2637',
    previewImage: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/photographer-on-location.svg',
    layers: [
      rect('Blue edge', 0.08, 0.12, 0.018, 0.75, '#245BCE', { borderRadius: 9 }),
      image('Photographer illustration', 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/photographer-on-location.svg', 0.57, 0.42, 0.36, 0.42),
      text('Eyebrow', 'A NOTE TO SELF', 0.14, 0.16, 0.5, 0.05, 'Space Grotesk', 0.018, '#245BCE', '700', { letterSpacing: 2 }),
      text('Quote', 'Make room\nfor good ideas.', 0.14, 0.31, 0.72, 0.29, 'Cormorant Garamond', 0.074, '#1C2637', '700', { lineHeight: 1.02 }),
      text('Attribution', '— THE CREATIVE PRACTICE', 0.15, 0.68, 0.52, 0.06, 'Montserrat', 0.015, '#667184', '600', { letterSpacing: 1 }),
      circle('Small blue dot', 0.14, 0.81, 0.025, 0.025, '#245BCE'),
    ],
  },
  {
    id: 'food-story',
    title: 'Food Story',
    bg: '#164E45',
    accent: '#F5B45F',
    eyebrow: 'FROM THE KITCHEN',
    headline: 'Good food,\nslow moments.',
    headlineFont: 'Playfair Display',
    ink: '#FFF7E8',
    previewImage: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/chef-finishing-a-dish.svg',
    layers: [
      circle('Golden glow', 0.62, 0.23, 0.29, 0.29, '#387766'),
      image('Chef illustration', 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/chef-finishing-a-dish.svg', 0.53, 0.28, 0.42, 0.52),
      text('Eyebrow', 'FROM THE KITCHEN', 0.08, 0.14, 0.58, 0.05, 'Montserrat', 0.018, '#F5B45F', '700', { letterSpacing: 1.5 }),
      text('Headline', 'Good food,\nslow moments.', 0.08, 0.3, 0.62, 0.27, 'Playfair Display', 0.062, '#FFF7E8', '700', { lineHeight: 1.08 }),
      text('Description', 'Seasonal plates.\nA table for everyone.', 0.09, 0.64, 0.43, 0.12, 'Inter', 0.022, '#D7E6D8', '500', { lineHeight: 1.3 }),
      text('Signature', 'SUNDAY SUPPER CLUB', 0.08, 0.88, 0.55, 0.05, 'Space Grotesk', 0.015, '#F5B45F', '700', { letterSpacing: 1.5 }),
    ],
  },
  {
    id: 'presentation-cover',
    title: 'Presentation Cover',
    bg: '#E9F0F5',
    accent: '#1F71C8',
    eyebrow: 'BRAND STRATEGY  /  2026',
    headline: 'A clearer way\nto grow.',
    headlineFont: 'Space Grotesk',
    ink: '#172B42',
    previewImage: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/presenter-with-dashboard.svg',
    layers: [
      rect('Blue panel', 0.69, 0, 0.31, 1, '#D1E6F3'),
      image('Presenter illustration', 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/presenter-with-dashboard.svg', 0.56, 0.18, 0.42, 0.62),
      text('Eyebrow', 'BRAND STRATEGY  /  2026', 0.08, 0.18, 0.62, 0.06, 'Space Grotesk', 0.019, '#1F71C8', '700', { letterSpacing: 1.4 }),
      text('Headline', 'A clearer way\nto grow.', 0.08, 0.34, 0.62, 0.28, 'Plus Jakarta Sans', 0.064, '#172B42', '800', { lineHeight: 1.04 }),
      text('Subtitle', 'A practical plan for what comes next', 0.09, 0.67, 0.55, 0.08, 'Inter', 0.021, '#536B7D', '500'),
      text('Presenter', 'PREPARED FOR YOUR TEAM', 0.08, 0.86, 0.55, 0.05, 'Montserrat', 0.014, '#536B7D', '600', { letterSpacing: 1.2 }),
    ],
  },
  {
    id: 'atelier-identity',
    title: 'Atelier Identity',
    bg: '#29221F',
    accent: '#D5BFA2',
    eyebrow: 'OBJECTS  /  STUDIO  /  2026',
    headline: 'ATELIER\nORME',
    headlineFont: 'Cinzel',
    ink: '#F3E9D8',
    previewImage: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/creative-director-desk.svg',
    layers: [
      rect('Top rule', 0.08, 0.11, 0.84, 0.003, '#78685A'),
      image('Studio illustration', 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/creative-director-desk.svg', 0.57, 0.22, 0.35, 0.43),
      text('Eyebrow', 'OBJECTS  /  STUDIO  /  2026', 0.08, 0.15, 0.65, 0.05, 'Montserrat', 0.015, '#D5BFA2', '600', { letterSpacing: 1.6 }),
      text('Wordmark', 'ATELIER\nORME', 0.08, 0.31, 0.66, 0.29, 'Cinzel', 0.074, '#F3E9D8', '700', { lineHeight: 0.98, letterSpacing: 2 }),
      text('Descriptor', 'DESIGN WITH INTENTION', 0.09, 0.7, 0.53, 0.05, 'Space Grotesk', 0.015, '#D5BFA2', '500', { letterSpacing: 1.8 }),
      rect('Bottom rule', 0.08, 0.84, 0.84, 0.003, '#78685A'),
      text('Footer', 'PARIS  ·  COPENHAGEN', 0.08, 0.87, 0.55, 0.05, 'Montserrat', 0.014, '#C7B9A8', '500', { letterSpacing: 1.4 }),
    ],
  },
  {
    id: 'sunday-market',
    title: 'Sunday Market',
    bg: '#F5E9C8',
    accent: '#D94E32',
    eyebrow: 'FRESH FINDS  ·  EVERY SUNDAY',
    headline: 'Meet me\nat the market.',
    headlineFont: 'Abril Fatface',
    ink: '#263A2D',
    previewImage: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/chef-finishing-a-dish.svg',
    layers: [
      circle('Sun shape', 0.71, 0.1, 0.2, 0.2, '#E7A449'),
      image('Market maker illustration', 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/chef-finishing-a-dish.svg', 0.54, 0.33, 0.4, 0.48),
      text('Eyebrow', 'FRESH FINDS  ·  EVERY SUNDAY', 0.08, 0.14, 0.72, 0.05, 'Space Grotesk', 0.017, '#D94E32', '700', { letterSpacing: 1 }),
      text('Headline', 'Meet me\nat the market.', 0.08, 0.29, 0.65, 0.29, 'Abril Fatface', 0.065, '#263A2D', 'normal', { lineHeight: 1.06 }),
      text('Details', 'LOCAL FOOD  /  FLOWERS  /  GOOD COMPANY', 0.09, 0.68, 0.72, 0.07, 'Montserrat', 0.014, '#52654B', '700', { letterSpacing: 0.8 }),
      rect('Tomato stripe', 0.08, 0.84, 0.18, 0.018, '#D94E32', { borderRadius: 9 }),
      text('Location', 'RIVER HALL  ·  10 AM—3 PM', 0.08, 0.88, 0.61, 0.05, 'Space Grotesk', 0.015, '#52654B', '600', { letterSpacing: 0.8 }),
    ],
  },
  {
    id: 'studio-profile',
    title: 'Studio Profile Card',
    bg: '#E8F0F1',
    accent: '#D77E63',
    eyebrow: 'CREATIVE DIRECTION  /  PORTFOLIO',
    headline: 'Kimberly\nNguyen',
    headlineFont: 'DM Serif Display',
    ink: '#1C3440',
    previewImage: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/presenter-with-dashboard.svg',
    layers: [
      rect('Portrait panel', 0.68, 0, 0.32, 1, '#CDE0DF'),
      circle('Portrait frame', 0.68, 0.18, 0.25, 0.25, '#E5B9A0'),
      image('Profile illustration', 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/presenter-with-dashboard.svg', 0.63, 0.22, 0.34, 0.5),
      text('Eyebrow', 'CREATIVE DIRECTION  /  PORTFOLIO', 0.08, 0.16, 0.64, 0.05, 'Montserrat', 0.014, '#D77E63', '700', { letterSpacing: 0.7 }),
      text('Name', 'Kimberly\nNguyen', 0.08, 0.34, 0.62, 0.24, 'DM Serif Display', 0.064, '#1C3440', 'normal', { lineHeight: 1.02 }),
      text('Role', 'BRAND DESIGNER & ART DIRECTOR', 0.09, 0.65, 0.59, 0.06, 'Space Grotesk', 0.017, '#42616B', '700', { letterSpacing: 0.7 }),
      text('Contact', 'hello@studio.co  ·  @kimberlycreates', 0.08, 0.86, 0.66, 0.05, 'Montserrat', 0.013, '#42616B', '500'),
    ],
  },
  {
    id: 'gallery-opening',
    title: 'Gallery Opening',
    bg: '#F0EEE8',
    accent: '#E34B32',
    eyebrow: 'EXHIBITION  /  14—28 JUNE',
    headline: 'NEW\nPERSPECTIVES',
    headlineFont: 'Bebas Neue',
    ink: '#191919',
    previewImage: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/artist-painting-mural.svg',
    layers: [
      rect('Orange side bar', 0.08, 0.14, 0.024, 0.65, '#E34B32'),
      image('Artist illustration', 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/artist-painting-mural.svg', 0.53, 0.42, 0.4, 0.4),
      text('Eyebrow', 'EXHIBITION  /  14—28 JUNE', 0.14, 0.16, 0.59, 0.05, 'Space Grotesk', 0.018, '#E34B32', '700', { letterSpacing: 1.2 }),
      text('Headline', 'NEW\nPERSPECTIVES', 0.14, 0.3, 0.76, 0.3, 'Bebas Neue', 0.09, '#191919', 'normal', { lineHeight: 0.94, letterSpacing: 0.5 }),
      text('Venue', 'NORTH ROOM GALLERY', 0.14, 0.68, 0.5, 0.06, 'Montserrat', 0.018, '#323232', '700', { letterSpacing: 1.3 }),
      text('Address', 'OPENING NIGHT  /  6—9 PM', 0.14, 0.87, 0.57, 0.05, 'Space Grotesk', 0.015, '#5F5B55', '500', { letterSpacing: 0.8 }),
    ],
  },
  {
    id: 'soft-ritual',
    title: 'Soft Ritual',
    bg: '#E7E8DD',
    accent: '#B47768',
    eyebrow: 'A LITTLE SPACE FOR YOU',
    headline: 'Slow down.\nCome back.',
    headlineFont: 'Cormorant Garamond',
    ink: '#324138',
    previewImage: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/gardener-at-work.svg',
    layers: [
      circle('Rose accent', 0.69, 0.12, 0.18, 0.18, '#D5AAA0'),
      image('Garden illustration', 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/gardener-at-work.svg', 0.55, 0.32, 0.39, 0.48),
      text('Eyebrow', 'A LITTLE SPACE FOR YOU', 0.08, 0.15, 0.62, 0.05, 'Montserrat', 0.016, '#B47768', '700', { letterSpacing: 1.2 }),
      text('Headline', 'Slow down.\nCome back.', 0.08, 0.31, 0.67, 0.27, 'Cormorant Garamond', 0.074, '#324138', '600', { lineHeight: 1.02 }),
      text('Script accent', 'breathe easy', 0.1, 0.62, 0.4, 0.09, 'Dancing Script', 0.04, '#B47768', '700'),
      text('Details', 'GARDEN STUDIO  ·  BOOK YOUR RESET', 0.08, 0.87, 0.72, 0.05, 'Space Grotesk', 0.014, '#536456', '600', { letterSpacing: 0.7 }),
    ],
  },
  {
    id: 'color-pop',
    title: 'Color Pop Poster',
    bg: '#F4542D',
    accent: '#D6F46A',
    eyebrow: 'MAKE A SCENE  /  ISSUE 01',
    headline: 'GOOD\nIDEAS ONLY',
    headlineFont: 'Bungee',
    ink: '#FFF1D6',
    previewImage: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/phone-content-creator.svg',
    layers: [
      circle('Lime burst', 0.69, 0.11, 0.22, 0.22, '#D6F46A'),
      image('Creator illustration', 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/phone-content-creator.svg', 0.55, 0.39, 0.4, 0.42),
      text('Eyebrow', 'MAKE A SCENE  /  ISSUE 01', 0.08, 0.14, 0.64, 0.05, 'Space Mono', 0.017, '#D6F46A', '700', { letterSpacing: 0.5 }),
      text('Headline', 'GOOD\nIDEAS ONLY', 0.08, 0.28, 0.72, 0.31, 'Bungee', 0.071, '#FFF1D6', 'normal', { lineHeight: 1.02 }),
      text('Supporting line', 'For people who make things happen.', 0.09, 0.66, 0.62, 0.07, 'Outfit', 0.022, '#311E1B', '700'),
      rect('Bottom marker', 0.08, 0.84, 0.23, 0.018, '#D6F46A', { borderRadius: 9 }),
      text('Footer', 'IDEAS  ·  PEOPLE  ·  PLAY', 0.08, 0.88, 0.55, 0.05, 'Space Mono', 0.014, '#FFF1D6', '700', { letterSpacing: 0.7 }),
    ],
  },
  {
    id: 'fashion-editorial',
    title: 'Fashion Editorial',
    bg: '#59371F',
    accent: '#E9D9BD',
    eyebrow: 'THE FORM  /  AUTUMN 2026',
    headline: 'Wear the\nunexpected.',
    headlineFont: 'Playfair Display',
    ink: '#F4EBDD',
    previewImage: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/photographer-on-location.svg',
    layers: [
      image('Photographer illustration', 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/photographer-on-location.svg', 0.56, 0.26, 0.37, 0.53),
      text('Eyebrow', 'THE FORM  /  AUTUMN 2026', 0.08, 0.14, 0.66, 0.05, 'Montserrat', 0.016, '#E9D9BD', '600', { letterSpacing: 1.6 }),
      text('Headline', 'Wear the\nunexpected.', 0.08, 0.3, 0.68, 0.28, 'Playfair Display', 0.065, '#F4EBDD', '700', { lineHeight: 1.02 }),
      text('Subhead', 'A study in shape, texture, and light.', 0.09, 0.64, 0.55, 0.08, 'Cormorant Garamond', 0.028, '#E9D9BD', '600'),
      rect('Footer rule', 0.08, 0.83, 0.84, 0.003, '#9E7C5B'),
      text('Footer', 'STUDIO NOTES  /  VOL. 08', 0.08, 0.87, 0.55, 0.05, 'Space Grotesk', 0.014, '#E9D9BD', '500', { letterSpacing: 1.3 }),
    ],
  },
  {
    id: 'creative-agency',
    title: 'Creative Agency Card',
    bg: '#DCEBFA',
    accent: '#1F71C8',
    eyebrow: 'INDEPENDENT CREATIVE AGENCY',
    headline: 'Make\nuseful noise.',
    headlineFont: 'Syne',
    ink: '#18242F',
    previewImage: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/remote-worker-window.svg',
    layers: [
      rect('Blue frame', 0.72, 0.1, 0.2, 0.78, '#C1DFF7', { borderRadius: 32 }),
      image('Creative team illustration', 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/remote-worker-window.svg', 0.56, 0.27, 0.38, 0.47),
      text('Eyebrow', 'INDEPENDENT CREATIVE AGENCY', 0.08, 0.14, 0.68, 0.05, 'Space Grotesk', 0.016, '#1F71C8', '700', { letterSpacing: 1.2 }),
      text('Headline', 'Make\nuseful noise.', 0.08, 0.31, 0.62, 0.27, 'Syne', 0.07, '#18242F', '800', { lineHeight: 1.02 }),
      text('Services', 'IDENTITY  ·  CAMPAIGNS  ·  DIGITAL', 0.09, 0.65, 0.62, 0.06, 'Montserrat', 0.014, '#445C6C', '700', { letterSpacing: 0.5 }),
      text('Contact', 'HELLO@NORTHSTUDIO.CO', 0.08, 0.87, 0.56, 0.05, 'Space Mono', 0.014, '#1F71C8', '700'),
    ],
  },
  {
    id: 'yt-thumbnail-creator',
    title: 'YouTube Thumbnail · Bold Reveal',
    bg: 'linear-gradient(135deg, #0D111A 0%, #1F122D 55%, #111927 100%)',
    accent: '#FF3B5C',
    eyebrow: 'EPISODE 24 · DEEP DIVE',
    headline: '10X YOUR\nWORKFLOW',
    headlineFont: 'Anton',
    ink: '#FFFFFF',
    category: 'YouTube',
    ratio: '16:9',
    tags: ['youtube', 'thumbnail', '1280x720', 'creator'],
    layers: [
      circle('Glow orb', 0.56, -0.08, 0.48, 0.85, '#FF3B5C', { opacity: 0.22, glow: true }),
      rect('Tag pill', 0.06, 0.1, 0.3, 0.1, '#FF3B5C', { borderRadius: 12 }),
      text('Eyebrow', 'NEW BREAKDOWN', 0.07, 0.115, 0.28, 0.07, 'Plus Jakarta Sans', 0.022, '#FFFFFF', '800', { align: 'center' }),
      text('Headline', '10X YOUR\nWORKFLOW', 0.06, 0.24, 0.56, 0.46, 'Anton', 0.095, '#FFFFFF', '900', { lineHeight: 0.96, shadow: true }),
      text('Subhead', 'ZERO CLOUD · 100% PRIVATE', 0.06, 0.76, 0.46, 0.08, 'Space Mono', 0.02, '#00FF85', '700'),
      rect('Duration badge', 0.76, 0.78, 0.17, 0.11, '#090909', { borderRadius: 10, strokeColor: '#FFFFFF', strokeWidth: 2 }),
      text('Duration', '12:48', 0.76, 0.795, 0.17, 0.08, 'JetBrains Mono', 0.024, '#FFFFFF', '700', { align: 'center' }),
    ],
  },
  {
    id: 'yt-banner-studio',
    title: 'YouTube Channel Banner',
    bg: 'linear-gradient(135deg, #090D16 0%, #161F33 55%, #0F172A 100%)',
    accent: '#0099FF',
    eyebrow: 'NEW VIDEOS EVERY TUESDAY',
    headline: 'DESIGN & AI STUDIO',
    headlineFont: 'Space Grotesk',
    ink: '#FFFFFF',
    category: 'YouTube',
    ratio: '16:9',
    tags: ['youtube', 'banner', '2560x1440', 'channel-art'],
    layers: [
      rect('Safe area band', 0.198, 0.353, 0.604, 0.294, '#111827', { borderRadius: 20, strokeColor: '#0099FF', strokeWidth: 2, opacity: 0.85 }),
      text('Eyebrow', 'NEW VIDEOS EVERY TUESDAY', 0.24, 0.4, 0.52, 0.05, 'Space Mono', 0.014, '#00FF85', '700', { align: 'center', letterSpacing: 1.5 }),
      text('Headline', 'DESIGN & AI STUDIO', 0.22, 0.455, 0.56, 0.11, 'Space Grotesk', 0.036, '#FFFFFF', '700', { align: 'center' }),
      text('Tagline', 'Tutorials · Reviews · Open Workflows', 0.24, 0.565, 0.52, 0.05, 'Inter', 0.015, '#94A3B8', '500', { align: 'center' }),
    ],
  },
  {
    id: 'fb-post-launch',
    title: 'Facebook Community Post',
    bg: 'linear-gradient(135deg, #EEF4FF 0%, #FFFFFF 55%, #DBEAFE 100%)',
    accent: '#2563EB',
    eyebrow: 'PRODUCT UPDATE',
    headline: 'Faster edits,\nzero uploads.',
    headlineFont: 'Plus Jakarta Sans',
    ink: '#0F172A',
    category: 'Facebook',
    ratio: '940:788',
    tags: ['facebook', 'post', '940x788'],
    layers: [
      rect('Accent bar', 0.08, 0.11, 0.16, 0.014, '#2563EB', { borderRadius: 8 }),
      text('Eyebrow', 'PRODUCT UPDATE', 0.08, 0.15, 0.6, 0.05, 'Space Mono', 0.018, '#2563EB', '700', { letterSpacing: 1.4 }),
      text('Headline', 'Faster edits,\nzero uploads.', 0.08, 0.24, 0.84, 0.32, 'Plus Jakarta Sans', 0.072, '#0F172A', '800', { lineHeight: 1.04 }),
      text('Body', 'Run full-resolution cutouts, typography, and layout templates right inside your browser.', 0.08, 0.6, 0.78, 0.14, 'Inter', 0.025, '#475569', '500', { lineHeight: 1.35 }),
      rect('CTA pill', 0.08, 0.79, 0.34, 0.09, '#2563EB', { borderRadius: 999 }),
      text('CTA', 'Try it free →', 0.08, 0.805, 0.34, 0.06, 'Plus Jakarta Sans', 0.022, '#FFFFFF', '700', { align: 'center' }),
    ],
  },
  {
    id: 'fb-cover-brand',
    title: 'Facebook Cover Landscape',
    bg: 'linear-gradient(125deg, #1E1B4B 0%, #312E81 55%, #0F172A 100%)',
    accent: '#38BDF8',
    eyebrow: 'OFFICIAL PAGE',
    headline: 'PIXELIFY CREATIVE LAB',
    headlineFont: 'Outfit',
    ink: '#FFFFFF',
    category: 'Facebook',
    ratio: '851:315',
    tags: ['facebook', 'cover', '851x315', 'landscape'],
    layers: [
      text('Eyebrow', 'OFFICIAL PAGE · STUDIO SUITE', 0.24, 0.22, 0.68, 0.12, 'Space Mono', 0.018, '#38BDF8', '700', { letterSpacing: 1.5 }),
      text('Headline', 'PIXELIFY CREATIVE LAB', 0.24, 0.37, 0.68, 0.28, 'Outfit', 0.052, '#FFFFFF', '800'),
      text('Subhead', 'On-device AI tools & visual design templates', 0.24, 0.68, 0.64, 0.14, 'Inter', 0.022, '#CBD5E1', '500'),
    ],
  },
  {
    id: 'wa-status-daily',
    title: 'WhatsApp Status · Flash Note',
    bg: 'linear-gradient(155deg, #052E16 0%, #064E3B 55%, #09090B 100%)',
    accent: '#22C55E',
    eyebrow: 'TODAY ONLY',
    headline: 'Fresh drop\nis live now.',
    headlineFont: 'Plus Jakarta Sans',
    ink: '#FFFFFF',
    category: 'WhatsApp',
    ratio: '9:16',
    tags: ['whatsapp', 'status', '1080x1920', 'story'],
    layers: [
      rect('Top pill', 0.26, 0.12, 0.48, 0.048, '#22C55E', { borderRadius: 999 }),
      text('Eyebrow', 'TODAY ONLY', 0.26, 0.126, 0.48, 0.036, 'Space Mono', 0.022, '#052E16', '700', { align: 'center' }),
      text('Headline', 'Fresh drop\nis live now.', 0.1, 0.34, 0.8, 0.22, 'Plus Jakarta Sans', 0.088, '#FFFFFF', '800', { align: 'center', lineHeight: 1.04 }),
      text('Body', 'Swipe or message directly to grab early access before midnight.', 0.12, 0.58, 0.76, 0.12, 'Inter', 0.032, '#BBF7D0', '500', { align: 'center', lineHeight: 1.35 }),
      rect('Reply pill', 0.22, 0.82, 0.56, 0.055, '#141414', { borderRadius: 999, strokeColor: '#22C55E', strokeWidth: 2 }),
      text('Reply label', 'Reply to this Status ↑', 0.22, 0.828, 0.56, 0.038, 'Inter', 0.024, '#22C55E', '600', { align: 'center' }),
    ],
  },
  {
    id: 'x-post-announcement',
    title: 'X (Twitter) Feature Card',
    bg: '#09090B',
    accent: '#0099FF',
    eyebrow: 'RELEASE v2.4',
    headline: 'Shipped in one click.',
    headlineFont: 'Space Grotesk',
    ink: '#FFFFFF',
    category: 'X',
    ratio: '16:9',
    tags: ['x', 'twitter', '1600x900', 'post'],
    layers: [
      rect('Card frame', 0.05, 0.08, 0.9, 0.84, '#141414', { borderRadius: 24, strokeColor: '#262626', strokeWidth: 2 }),
      text('Eyebrow', 'RELEASE v2.4 · PIXELIFY', 0.1, 0.18, 0.55, 0.06, 'Space Mono', 0.018, '#0099FF', '700', { letterSpacing: 1.4 }),
      text('Headline', 'Shipped in one click.', 0.1, 0.31, 0.8, 0.26, 'Space Grotesk', 0.072, '#FFFFFF', '700', { lineHeight: 1.02 }),
      text('Body', 'Faster exports, smart safe zones, and crisp typography across every social channel.', 0.1, 0.6, 0.72, 0.14, 'Inter', 0.024, '#A1A1AA', 'normal', { lineHeight: 1.35 }),
      text('Handle', '@pixelifystudio', 0.1, 0.78, 0.4, 0.06, 'JetBrains Mono', 0.018, '#00FF85', '700'),
    ],
  },
  {
    id: 'pin-editorial-guide',
    title: 'Pinterest Pin · Checklist',
    bg: 'linear-gradient(160deg, #FFF7ED 0%, #FFEDD5 55%, #FED7AA 100%)',
    accent: '#C2410C',
    eyebrow: 'CREATOR CHEATSHEET',
    headline: '5 Rules for\nScroll-Stopping\nVisuals',
    headlineFont: 'Playfair Display',
    ink: '#292524',
    category: 'Pinterest',
    ratio: '2:3',
    tags: ['pinterest', 'pin', '1000x1500', 'checklist'],
    layers: [
      text('Eyebrow', 'CREATOR CHEATSHEET', 0.1, 0.08, 0.8, 0.04, 'Montserrat', 0.02, '#C2410C', '700', { align: 'center', letterSpacing: 2 }),
      text('Headline', '5 Rules for\nScroll-Stopping\nVisuals', 0.08, 0.15, 0.84, 0.24, 'Playfair Display', 0.075, '#292524', '700', { align: 'center', lineHeight: 1.04 }),
      rect('Divider', 0.35, 0.41, 0.3, 0.004, '#C2410C'),
      rect('Card 1', 0.1, 0.45, 0.8, 0.11, '#FFFFFF', { borderRadius: 16 }),
      text('Tip 1', '01 · Lead with a single high-contrast focal subject', 0.14, 0.47, 0.72, 0.07, 'DM Sans', 0.026, '#292524', '600'),
      rect('Card 2', 0.1, 0.59, 0.8, 0.11, '#FFFFFF', { borderRadius: 16 }),
      text('Tip 2', '02 · Pair one display serif with a clean sans body', 0.14, 0.61, 0.72, 0.07, 'DM Sans', 0.026, '#292524', '600'),
      rect('Card 3', 0.1, 0.73, 0.8, 0.11, '#FFFFFF', { borderRadius: 16 }),
      text('Tip 3', '03 · Keep safe margins clear of platform UI icons', 0.14, 0.75, 0.72, 0.07, 'DM Sans', 0.026, '#292524', '600'),
      text('Footer', 'SAVE FOR LATER · PIXELIFY.STUDIO', 0.1, 0.9, 0.8, 0.04, 'Space Mono', 0.018, '#9A3412', '700', { align: 'center' }),
    ],
  },
  {
    id: 'li-banner-exec',
    title: 'LinkedIn Background Banner',
    bg: 'linear-gradient(120deg, #0B132B 0%, #1C2541 60%, #0A66C2 100%)',
    accent: '#38BDF8',
    eyebrow: 'PRODUCT & DESIGN SYSTEMS',
    headline: 'Building thoughtful digital tools.',
    headlineFont: 'Manrope',
    ink: '#FFFFFF',
    category: 'LinkedIn',
    ratio: '4:1',
    tags: ['linkedin', 'banner', '1584x396', 'profile'],
    layers: [
      text('Eyebrow', 'PRODUCT · DESIGN SYSTEMS · AI', 0.3, 0.22, 0.64, 0.14, 'Space Mono', 0.014, '#38BDF8', '700', { align: 'right', letterSpacing: 1.6 }),
      text('Headline', 'Building thoughtful digital tools.', 0.28, 0.39, 0.66, 0.28, 'Manrope', 0.036, '#FFFFFF', '800', { align: 'right' }),
      text('Subhead', 'Open to advisory & speaking · hello@studio.dev', 0.32, 0.7, 0.62, 0.14, 'Inter', 0.016, '#CBD5E1', '500', { align: 'right' }),
    ],
  },
  {
    id: 'deck-16-9-pitch',
    title: 'Presentation 16:9 · Pitch Deck',
    bg: '#09090B',
    accent: '#0099FF',
    eyebrow: 'Q4 STRATEGY DECK',
    headline: 'Scale craft\nwithout friction.',
    headlineFont: 'Plus Jakarta Sans',
    ink: '#FFFFFF',
    category: 'Presentation',
    ratio: '16:9',
    tags: ['presentation', '16:9', '1920x1080', 'pitch'],
    layers: [
      rect('Left panel', 0.06, 0.1, 0.56, 0.8, '#141414', { borderRadius: 24, strokeColor: '#262626', strokeWidth: 2 }),
      rect('Right metric 1', 0.65, 0.1, 0.29, 0.38, '#141414', { borderRadius: 24, strokeColor: '#0099FF', strokeWidth: 2 }),
      rect('Right metric 2', 0.65, 0.52, 0.29, 0.38, '#141414', { borderRadius: 24, strokeColor: '#22C55E', strokeWidth: 2 }),
      text('Eyebrow', '01 / OVERVIEW', 0.1, 0.18, 0.4, 0.06, 'Space Mono', 0.016, '#0099FF', '700'),
      text('Headline', 'Scale craft\nwithout friction.', 0.1, 0.28, 0.48, 0.3, 'Plus Jakarta Sans', 0.055, '#FFFFFF', '800', { lineHeight: 1.04 }),
      text('Body', 'On-device editing pipeline with zero upload latency and multi-format export.', 0.1, 0.63, 0.48, 0.16, 'Inter', 0.02, '#A1A1AA', 'normal', { lineHeight: 1.4 }),
      text('Stat 1 num', '4.8×', 0.68, 0.18, 0.23, 0.12, 'Space Grotesk', 0.052, '#0099FF', '700'),
      text('Stat 1 label', 'Faster asset turnaround', 0.68, 0.33, 0.23, 0.08, 'Inter', 0.017, '#CBD5E1', '500'),
      text('Stat 2 num', '100%', 0.68, 0.6, 0.23, 0.12, 'Space Grotesk', 0.052, '#22C55E', '700'),
      text('Stat 2 label', 'Private browser execution', 0.68, 0.75, 0.23, 0.08, 'Inter', 0.017, '#CBD5E1', '500'),
    ],
  },
  {
    id: 'resume-a4-modern',
    title: 'Resume A4 · Modern Two-Column',
    bg: '#FFFFFF',
    accent: '#0F766E',
    eyebrow: 'SENIOR PRODUCT DESIGNER',
    headline: 'Alex Rivera',
    headlineFont: 'Manrope',
    ink: '#0F172A',
    category: 'Resume',
    ratio: 'A4',
    tags: ['resume', 'cv', 'a4', '2480x3508'],
    layers: [
      rect('Left sidebar', 0, 0, 0.33, 1, '#F1F5F9'),
      text('Name', 'Alex Rivera', 0.38, 0.06, 0.56, 0.06, 'Manrope', 0.044, '#0F172A', '800'),
      text('Role', 'SENIOR PRODUCT DESIGNER', 0.38, 0.125, 0.56, 0.03, 'Space Mono', 0.014, '#0F766E', '700', { letterSpacing: 1.2 }),
      rect('Header rule', 0.38, 0.17, 0.56, 0.002, '#CBD5E1'),
      text('Contact heading', 'CONTACT', 0.05, 0.07, 0.23, 0.03, 'Space Mono', 0.013, '#0F766E', '700'),
      text('Contact body', 'alex@rivera.design\n+1 (555) 234-5678\nSan Francisco, CA\nlinkedin.com/in/alex', 0.05, 0.11, 0.24, 0.14, 'Inter', 0.013, '#334155', 'normal', { lineHeight: 1.55 }),
      text('Skills heading', 'CORE SKILLS', 0.05, 0.29, 0.23, 0.03, 'Space Mono', 0.013, '#0F766E', '700'),
      text('Skills body', '• Design Systems\n• Prototyping & Motion\n• User Research\n• Figma & React UI\n• Accessibility (WCAG)', 0.05, 0.33, 0.24, 0.18, 'Inter', 0.013, '#334155', '500', { lineHeight: 1.65 }),
      text('Edu heading', 'EDUCATION', 0.05, 0.56, 0.23, 0.03, 'Space Mono', 0.013, '#0F766E', '700'),
      text('Edu body', 'B.F.A. Interaction Design\nCalifornia College of Arts\n2016 – 2020', 0.05, 0.6, 0.24, 0.12, 'Inter', 0.013, '#334155', 'normal', { lineHeight: 1.5 }),
      text('Summary heading', 'PROFILE', 0.38, 0.2, 0.56, 0.03, 'Space Mono', 0.014, '#0F766E', '700'),
      text('Summary body', 'Product designer with 6+ years shaping creative tools, design systems, and responsive web applications.', 0.38, 0.235, 0.56, 0.09, 'DM Sans', 0.015, '#334155', 'normal', { lineHeight: 1.48 }),
      text('Exp heading', 'EXPERIENCE', 0.38, 0.35, 0.56, 0.03, 'Space Mono', 0.014, '#0F766E', '700'),
      text('Exp 1 title', 'Lead Product Designer · Pixel Labs (2023–Present)', 0.38, 0.39, 0.56, 0.035, 'Manrope', 0.017, '#0F172A', '700'),
      text('Exp 1 body', '• Led end-to-end redesign of canvas editor & export workflows.\n• Increased user task completion by 34% across desktop and tablet.', 0.38, 0.43, 0.56, 0.1, 'DM Sans', 0.014, '#475569', 'normal', { lineHeight: 1.5 }),
      text('Exp 2 title', 'Product Designer · Northwind Studio (2020–2023)', 0.38, 0.56, 0.56, 0.035, 'Manrope', 0.017, '#0F172A', '700'),
      text('Exp 2 body', '• Built reusable multi-brand UI component library for 12 teams.\n• Partnered with engineering on keyboard shortcuts and accessibility.', 0.38, 0.6, 0.56, 0.1, 'DM Sans', 0.014, '#475569', 'normal', { lineHeight: 1.5 }),
    ],
  },
  {
    id: 'doc-auto-brief',
    title: 'Project Brief · Auto-Grow Doc',
    bg: '#FFFFFF',
    accent: '#0099FF',
    eyebrow: 'DOCUMENT BRIEF',
    headline: 'Q4 Creative Direction & Deliverables',
    headlineFont: 'DM Sans',
    ink: '#0F172A',
    category: 'Docs',
    ratio: 'doc',
    platforms: ['docs'],
    tags: ['docs', 'auto-size', 'brief', 'document'],
    docContent: {
      headerText: 'Q4 CREATIVE DIRECTION & DELIVERABLES',
      footerText: 'Pixelify Studio · Page {{page}} of {{total_pages}}',
      showHeader: true,
      showFooter: true,
      pageSize: 'a4',
      bodyHtml: `<h1>Q4 Creative Direction &amp; Deliverables</h1><blockquote>Objective: Unify campaign templates across Instagram, YouTube, LinkedIn, and Pinterest while keeping all brand assets editable on-device.</blockquote><h2>1. Key Milestones</h2><p>Type freely or hit <strong>/</strong> on any blank line to insert headings, checklists, callout boxes, tables, or images.</p>`,
    },
    layers: [
      rect('Top stripe', 0, 0, 1, 0.012, '#0099FF'),
      text('Eyebrow', 'DOCUMENT · AUTO-GROWING PAGE', 0.08, 0.055, 0.84, 0.035, 'Space Mono', 0.015, '#0099FF', '700', { letterSpacing: 1.2 }),
      text('Doc Title', 'Q4 Creative Direction & Deliverables', 0.08, 0.1, 0.84, 0.09, 'DM Sans', 0.044, '#0F172A', '700', { lineHeight: 1.12 }),
      rect('Callout box', 0.08, 0.22, 0.84, 0.11, '#EFF6FF', { borderRadius: 14, strokeColor: '#BFDBFE', strokeWidth: 1 }),
      text('Callout copy', 'Objective: Unify campaign templates across Instagram, YouTube, LinkedIn, and Pinterest while keeping all brand assets editable on-device.', 0.11, 0.24, 0.78, 0.075, 'Inter', 0.018, '#1E3A8A', '500', { lineHeight: 1.4 }),
      text('Section 1', '1. Key Milestones', 0.08, 0.37, 0.84, 0.045, 'DM Sans', 0.026, '#0F172A', '700'),
      text('Body 1', 'Double-click any text block to type freely — in Auto-Grow Doc mode, text blocks and page height expand automatically as your document grows.', 0.08, 0.425, 0.84, 0.12, 'Lora', 0.019, '#334155', 'normal', { lineHeight: 1.55 }),
    ],
  },
  ...DOC_TEMPLATES,
  ...MOTION_TEMPLATES,
  ...PLATFORM_TEMPLATES,
  ...OPEN_SOURCE_STUDIO_TEMPLATES,
  ...PREMIUM_PILOT_TEMPLATES,
  ...SMART_REAL_TEMPLATES,
  ...DEPTH_SHOWCASE_TEMPLATES,
  ...A4_FORM_TEMPLATES,
  ...DOMAIN_SHEET_TEMPLATES,
];

function inferPlatforms(template: StudioTemplateDefinition, ratio: StudioTemplateRatio): StudioFormatPlatform[] {
  if (template.platforms?.length) return template.platforms;
  const cat = (template.category || '').toLowerCase();
  if (cat.includes('youtube') || ratio === '16:9') return ['youtube', 'presentation', 'x'];
  if (cat.includes('facebook') || ratio === '940:788' || ratio === '851:315') return ['facebook'];
  if (cat.includes('whatsapp')) return ['whatsapp', 'instagram'];
  if (cat.includes('pinterest') || ratio === '2:3') return ['pinterest'];
  if (cat.includes('linkedin') || ratio === '4:1') return ['linkedin'];
  if (cat.includes('presentation')) return ['presentation'];
  if (cat.includes('resume') || ratio === 'A4') return ['resume'];
  // Converted Canvix category (lowercase): exact check must precede the
  // `includes('doc')` catch-all below, which would otherwise swallow it
  // ('document' contains 'doc') and drop the resume platform.
  if (cat === 'document') return ['docs', 'resume'];
  if (cat.includes('doc') || ratio === 'doc') return ['docs'];
  if (cat === 'thumbnail') return ['youtube'];
  if (ratio === '9:16') return ['instagram', 'youtube', 'whatsapp', 'facebook'];
  if (ratio === '4:5') return ['instagram', 'linkedin'];
  if (ratio === '3:1') return ['x'];
  return ['instagram', 'facebook', 'x'];
}

const starterCategories: Record<string, string> = {
  'dark-launch': 'Startup announcement',
  'product-spotlight': 'Product advertisement',
  'event-flyer': 'Event poster',
  'creator-cover': 'Social media',
  'promo-sale': 'Product advertisement',
  'minimal-quote': 'Quote graphic',
  'food-story': 'Social media',
  'presentation-cover': 'Presentation',
  'atelier-identity': 'Luxury editorial',
  'sunday-market': 'Event poster',
  'studio-profile': 'Social media',
  'gallery-opening': 'Exhibition invitation',
  'soft-ritual': 'Social media',
  'color-pop': 'Social media',
  'fashion-editorial': 'Luxury editorial',
  'creative-agency': 'Business promotion',
};

function normalizeTemplate(template: StudioTemplateDefinition): StudioTemplateDefinition {
  const generatedLayout = template.title.split('/')[1]?.trim() || 'Editorial';
  const category = template.category || starterCategories[template.id] || (template.id.startsWith('opensource-') ? generatedLayout : 'Social media');
  const ratio = template.ratio || (template.id === 'event-flyer' || template.id === 'gallery-opening' ? '4:5' : template.id === 'presentation-cover' ? '16:9' : '1:1');
  return {
    ...template,
    category,
    tags: template.tags || [category.toLowerCase().replace(/[^a-z0-9]+/g, '-'), 'editable'],
    ratio,
    platforms: inferPlatforms(template, ratio),
    palette: template.palette || [template.bg, template.ink, template.accent],
    fontDependencies: template.fontDependencies || [template.headlineFont],
  };
}

// Assembly (Task 5, rulings R11/R12): the native library stays first and
// untouched; converted Canvix bases follow, then their computed Aurora/Ink
// variants (generated at module load, never stored). Dedupe is by exact id
// (first wins) — the Wave-0 audit found 0 exact slug|title|size collisions
// between the native 185 and the converted 122, so this is a guard, not a
// merge. Semantic near-duplicates (same intent, different layout) are kept.
const CANVIX_VARIANT_TEMPLATES = withTemplateVariants(CONVERTED_CANVIX_TEMPLATES);

function dedupeTemplatesById(templates: StudioTemplateDefinition[]): StudioTemplateDefinition[] {
  const seen = new Set<string>();
  return templates.filter((template) => {
    if (seen.has(template.id)) return false;
    seen.add(template.id);
    return true;
  });
}

export const STUDIO_TEMPLATES: StudioTemplateDefinition[] = dedupeTemplatesById([
  ...BASE_STUDIO_TEMPLATES.map(normalizeTemplate),
  ...CONVERTED_CANVIX_TEMPLATES.map(normalizeTemplate),
  ...CANVIX_VARIANT_TEMPLATES.map(normalizeTemplate),
]);

if (PREMIUM_PILOT_TEMPLATES.length !== 20) {
  throw new Error('The premium pilot must add 20 templates.');
}
if (new Set(STUDIO_TEMPLATES.map((template) => template.id)).size !== STUDIO_TEMPLATES.length) {
  throw new Error('Studio templates must have unique IDs.');
}

/**
 * Resolves a template to its pages for application: page 1 uses the
 * template `bg`; each additional page uses its own `background` when
 * present (falling back to the template bg). Single-page templates
 * (all native ones) resolve to exactly one page — byte-compatible with
 * the previous single-page apply behaviour.
 */
export function getTemplatePages(
  template: StudioTemplateDefinition
): { background: string; layers: TemplateLayer[] }[] {
  return [
    { background: template.bg, layers: template.layers },
    ...(template.additionalPages || []).map((page) => ({
      background: page.background ?? template.bg,
      layers: page.layers,
    })),
  ];
}

/**
 * Deep-clones plain template data (layers are JSON-shaped drafts; non-plain
 * values such as Blob pass through by reference). Preview pages must never
 * share nested objects (table cells, specs) with the stored template.
 */
function cloneTemplatePreviewValue<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => cloneTemplatePreviewValue(item)) as T;
  if (value !== null && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto === Object.prototype || proto === null) {
      const copy: Record<string, unknown> = {};
      for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
        copy[key] = cloneTemplatePreviewValue(entry);
      }
      return copy as T;
    }
  }
  return value;
}

/**
 * Builds the page-1 StudioPage the real renderer paints template previews
 * from (Task 22). Lives here (not lib/studioRenderer) because this module
 * owns the TemplateLayer draft type and stays node-testable without pulling
 * canvas/DOM renderer imports. Mirrors the editor apply path
 * (StudioEditor.buildStarterPage): fresh ids, fontSizeScale resolved
 * against the base width with the same 14px floor, every other field
 * preserved verbatim on a deep clone. additionalPages are ignored.
 */
export function buildTemplatePreviewPage(
  template: StudioTemplateDefinition,
  baseWidth = 1080
): StudioPage {
  const safeBaseWidth = Number.isFinite(baseWidth) && baseWidth > 0 ? baseWidth : 1080;
  return {
    id: `preview-${template.id}`,
    title: template.title,
    background: template.bg,
    layers: template.layers.map((draft, index) => {
      const { fontSizeScale, ...rest } = draft;
      const layer = cloneTemplatePreviewValue(rest);
      return {
        ...layer,
        id: `${template.id}-preview-layer-${index}`,
        ...(fontSizeScale
          ? { fontSize: Math.max(14, Math.round(safeBaseWidth * fontSizeScale)) }
          : {}),
      };
    }),
  };
}

/**
 * Canvas-space size a preview thumbnail renders at: pixel-dimension ratios
 * (A4, doc, certificates) pass through as-is; bare aspect ratios scale so
 * the longest side is 1080px. Mirrors StudioEditor's bulk-fill sizing.
 */
export function getTemplatePreviewSize(template: Pick<StudioTemplateDefinition, 'ratio'>): {
  width: number;
  height: number;
} {
  const { w, h } = getTemplateAspectRatio(template.ratio);
  if (w >= 64 && h >= 64) return { width: w, height: h };
  const scale = 1080 / Math.max(w, h);
  return {
    width: Math.max(64, Math.round(w * scale)),
    height: Math.max(64, Math.round(h * scale)),
  };
}

/** Thumbnail dataURL cache key: one render per template per width bucket. */
export function getTemplatePreviewCacheKey(templateId: string, maxSide: number): string {
  return `${templateId}@${maxSide}`;
}

export const TEMPLATE_SEARCH_FILTER_OPTIONS = [
  'Thumbnail',
  'Motion',
  'Banner',
  'Outro',
] as const;

export function getTemplateAspectRatio(ratio?: StudioTemplateRatio): { w: number; h: number } {
  if (!ratio || ratio === '1:1') return { w: 1, h: 1 };
  if (ratio === 'A4') return { w: 2480, h: 3508 };
  if (ratio === 'doc') return { w: 816, h: 1056 };
  const match = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(ratio.trim());
  if (match) {
    const w = Number(match[1]);
    const h = Number(match[2]);
    if (w > 0 && h > 0) return { w, h };
  }
  return { w: 4, h: 3 };
}

export function matchesTemplateSearchTag(
  template: StudioTemplateDefinition,
  tagFilter: string
): boolean {
  const needle = tagFilter.trim().toLowerCase();
  if (!needle || needle === 'all') return true;
  const haystack = [
    template.title,
    template.headline,
    template.category,
    ...(template.tags || []),
    ...(template.platforms || []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(needle);
}
