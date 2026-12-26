import type { StudioTemplateDefinition } from './studioTemplates';

type LayerDraft = StudioTemplateDefinition['layers'][number];
type FontWeight = NonNullable<LayerDraft['fontWeight']>;

interface TemplateTheme {
  label: string;
  bg: string;
  ink: string;
  accent: string;
  muted: string;
  soft: string;
  glow: boolean;
}

interface TemplateBrief {
  eyebrow: string;
  headline: string;
  body: string;
  footer: string;
}

interface OpenImage {
  src: string;
  aspect: number;
}

const themes: TemplateTheme[] = [
  { label: 'Linen Editorial', bg: 'linear-gradient(135deg, #F3EDE2 0%, #FAF7F1 58%, #E6D8C3 100%)', ink: '#292720', accent: '#B9543D', muted: '#70665A', soft: '#E6D8C3', glow: false },
  { label: 'Cobalt Modern', bg: 'linear-gradient(145deg, #DFECF7 0%, #C4DDF2 55%, #EDF5FB 100%)', ink: '#172D45', accent: '#236BC7', muted: '#4E6679', soft: '#C4DDF2', glow: false },
  { label: 'After Hours', bg: 'linear-gradient(135deg, #101318 0%, #322A3A 54%, #13283C 100%)', ink: '#F2E9DA', accent: '#FFCA6A', muted: '#C3B9AA', soft: '#34312B', glow: true },
  { label: 'Citrus Press', bg: 'linear-gradient(35deg, #D9EF64 0%, #F2CF75 52%, #F27C50 100%)', ink: '#1E3024', accent: '#C43F2A', muted: '#43583B', soft: '#F2CF75', glow: false },
  { label: 'Rose Editorial', bg: 'linear-gradient(140deg, #F4E3E4 0%, #FFF8F2 55%, #EACBD0 100%)', ink: '#3A2930', accent: '#B64F69', muted: '#765860', soft: '#EACBD0', glow: false },
  { label: 'Terracotta Market', bg: 'linear-gradient(125deg, #D85A3E 0%, #B84A35 100%)', ink: '#FFF0D8', accent: '#F5C568', muted: '#F5D4AC', soft: '#B84A35', glow: true },
  { label: 'Quiet Stone', bg: '#E8E6DE', ink: '#292C29', accent: '#69775E', muted: '#626660', soft: '#D5D0C4', glow: false },
  { label: 'Olive Night', bg: 'linear-gradient(135deg, #2C4338 0%, #1B292B 70%, #3B5A49 100%)', ink: '#F4EBD8', accent: '#E0B36B', muted: '#D0D6C8', soft: '#3B5A49', glow: true },
  { label: 'Butter Ink', bg: '#F3E79C', ink: '#211F1B', accent: '#DB4A32', muted: '#655A42', soft: '#E5D77C', glow: false },
  { label: 'Cloud Modern', bg: 'linear-gradient(140deg, #F4F7F7 0%, #D9E8E7 62%, #DCEBFA 100%)', ink: '#1B2A31', accent: '#167E85', muted: '#54686E', soft: '#D9E8E7', glow: false },
];

const headlineFonts = [
  'Cormorant Garamond',
  'Playfair Display',
  'DM Serif Display',
  'Cinzel',
  'Abril Fatface',
  'Bebas Neue',
  'Anton',
  'Righteous',
  'Bungee',
  'Dancing Script',
];

const supportingFonts = [
  'Inter',
  'Plus Jakarta Sans',
  'Montserrat',
  'Space Grotesk',
  'Space Mono',
  'Poppins',
  'Outfit',
  'Lexend',
  'Caveat',
  'Syne',
];

const briefs: TemplateBrief[] = [
  { eyebrow: 'BRAND NOTES / STUDIO 01', headline: 'Make the everyday\nfeel original.', body: 'Little details. Lasting impressions.', footer: 'MADE WITH CARE' },
  { eyebrow: 'FROM OUR TABLE / OPEN DAILY', headline: 'Good things grow\naround the table.', body: 'Seasonal plates and a place for everyone.', footer: 'COME AS YOU ARE' },
  { eyebrow: 'FIELD NOTES / SPRING EDITION', headline: 'Keep a little\nroom to bloom.', body: 'A slower rhythm for brighter days.', footer: 'GROWN WITH INTENTION' },
  { eyebrow: 'SAVE YOUR DATE / THIS FRIDAY', headline: 'Meet me where\nthe light lands.', body: 'A small gathering with a very good feeling.', footer: 'DOORS OPEN AT SEVEN' },
  { eyebrow: 'THE OBJECT SERIES / NO. 04', headline: 'Useful things,\nbeautifully made.', body: 'Considered forms for ordinary rituals.', footer: 'OBJECTS FOR LIVING' },
  { eyebrow: 'STUDIO NOTES / VOL. 02', headline: 'A quieter kind\nof confidence.', body: 'Built on craft, clarity, and character.', footer: 'EST. FOR THE LONG RUN' },
  { eyebrow: 'ONE NIGHT ONLY / CITY EDITION', headline: 'An evening made\nto remember.', body: 'Music, good company, no rush home.', footer: 'YOU ARE INVITED' },
  { eyebrow: 'INDEPENDENT BY NATURE', headline: 'Make space for\nwhat matters.', body: 'A thoughtful practice for modern life.', footer: 'A PLACE TO BEGIN' },
  { eyebrow: 'NEW IDEAS / NEW MOOD', headline: 'A fresh point\nof view.', body: 'For the curious and the making-minded.', footer: 'LOOK CLOSER' },
  { eyebrow: 'SUNDAY EDITION / ISSUE 10', headline: 'Start with a\nsmall good thing.', body: 'A little beauty for the daily routine.', footer: 'TAKE THE DAY GENTLY' },
];

const images: OpenImage[] = [
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/open-licensed/coffee-cafe.jpg', aspect: 0.78 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/open-licensed/food-lunch.jpg', aspect: 1.5 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/open-licensed/floral-bouquet.jpg', aspect: 1.5 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/open-licensed/loft-interior.jpg', aspect: 1.5 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/open-licensed/produce-market.jpg', aspect: 1.57 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/open-licensed/cosmetic-vessel.jpg', aspect: 1.11 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/open-licensed/barcelona-building.jpg', aspect: 1.78 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/flower-daisies-pink.jpg', aspect: 0.75 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/chrysanthemum-bouquet.jpg', aspect: 0.67 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/red-flowers-yellow.jpg', aspect: 0.67 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/petunias-pink.jpg', aspect: 0.63 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/daisies-spring.jpg', aspect: 0.67 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/yellow-daisies.jpg', aspect: 0.67 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/coffee-sunlight.jpg', aspect: 0.75 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/french-press-coffee.jpg', aspect: 1.29 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/cosmetic-tubes.jpg', aspect: 1.5 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/nail-polish.jpg', aspect: 0.67 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/architecture-monochrome.jpg', aspect: 0.75 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/architecture-white.jpg', aspect: 1.5 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/autumn-still-life.jpg', aspect: 1.5 },
  { src: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/rustic-still-life.jpg', aspect: 1.49 },
];

const layoutNames = [
  'Editorial Split',
  'Image Band',
  'Oversized Poster',
  'Photo Feature',
  'Wordmark Study',
  'Market Menu',
  'Quote Card',
  'Studio Profile',
  'Layered Collage',
  'Slide Cover',
];

const symbolGlyphs = ['✦', '✳', '✷', '✧', '＋', '×', '◈', '⋆', '✺', '★'];

function text(
  name: string,
  content: string,
  x: number,
  y: number,
  w: number,
  h: number,
  fontFamily: string,
  fontSizeScale: number,
  color: string,
  fontWeight: FontWeight = '700',
  extra: Partial<LayerDraft> = {}
): LayerDraft {
  return {
    kind: 'text',
    name,
    text: content,
    x,
    y,
    w,
    h,
    fontFamily,
    fontSize: 24,
    fontSizeScale,
    fontWeight,
    bold: ['700', '800', '900', 'bold'].includes(fontWeight),
    color,
    align: 'left',
    lineHeight: 1.05,
    ...extra,
  };
}

function shape(
  name: string,
  kind: 'rect' | 'circle',
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  extra: Partial<LayerDraft> = {}
): LayerDraft {
  return { kind, name, x, y, w, h, color, ...extra };
}

function photo(name: string, asset: OpenImage, x: number, y: number, w: number, h: number): LayerDraft {
  return {
    kind: 'image',
    name,
    src: asset.src,
    x,
    y,
    w,
    h,
    color: '#ffffff',
    objectFit: 'cover',
    imageAspectRatio: asset.aspect,
  };
}

function layersForLayout(
  layoutIndex: number,
  templateIndex: number,
  theme: TemplateTheme,
  brief: TemplateBrief,
  asset: OpenImage,
  headlineFont: string,
  supportingFont: string,
  includeImage: boolean
): LayerDraft[] {
  const label = (name = 'Eyebrow') => text(name, brief.eyebrow, 0.08, 0.14, 0.72, 0.05, supportingFont, 0.016, theme.accent, '700', { letterSpacing: 0.8 });
  const body = (name = 'Description') => text(name, brief.body, 0.09, 0.68, 0.63, 0.08, supportingFont, 0.019, theme.muted, '500', { lineHeight: 1.25 });
  const footer = () => text('Footer', brief.footer, 0.08, 0.88, 0.68, 0.05, supportingFont, 0.013, theme.muted, '600', { letterSpacing: 0.8 });
  const noPhoto = layoutIndex === 2 || layoutIndex === 4 || layoutIndex === 6;
  const glyph = symbolGlyphs[templateIndex % symbolGlyphs.length];

  switch (layoutIndex) {
    case 0:
      return [
        shape('Soft accent', 'circle', 0.69, 0.13, 0.2, 0.2, theme.soft),
        photo('Open-license photograph', asset, 0.57, 0.24, 0.35, 0.5),
        label(),
        text('Headline', brief.headline, 0.08, 0.31, 0.53, 0.29, headlineFont, 0.06, theme.ink, '700', { lineHeight: 1.02 }),
        body(),
        shape('Rule', 'rect', 0.08, 0.83, 0.84, 0.004, theme.accent),
        footer(),
      ];
    case 1:
      return [
        ...(includeImage
          ? [photo('Open-license image band', asset, 0.08, 0.09, 0.84, 0.42)]
          : [shape('Color-block band', 'rect', 0.08, 0.09, 0.84, 0.42, theme.soft)]),
        label(),
        text('Headline', brief.headline, 0.1, 0.57, 0.8, 0.22, headlineFont, 0.052, theme.ink, '700', { align: 'center', lineHeight: 1.02 }),
        text('Description', brief.body, 0.16, 0.79, 0.68, 0.06, supportingFont, 0.018, theme.muted, '500', { align: 'center' }),
        footer(),
      ];
    case 2:
      return [
        shape('Poster corner', 'circle', 0.72, 0.1, 0.18, 0.18, theme.accent, { glow: theme.glow }),
        shape('Sparkle ray one', 'rect', 0.82, 0.17, 0.016, 0.1, theme.ink, { rotation: 45 }),
        shape('Sparkle ray two', 'rect', 0.82, 0.17, 0.016, 0.1, theme.ink, { rotation: -45 }),
        label(),
        text('Poster symbol', glyph, 0.77, 0.37, 0.13, 0.12, 'Bungee', 0.05, theme.accent, '700', { align: 'center', glow: theme.glow }),
        text('Headline', brief.headline, 0.08, 0.28, 0.58, 0.34, headlineFont, 0.067, theme.ink, '800', { lineHeight: 0.98 }),
        body(),
        footer(),
      ];
    case 3:
      return [
        photo('Feature photograph', asset, 0.08, 0.22, 0.39, 0.55),
        shape('Photo frame', 'rect', 0.105, 0.19, 0.39, 0.55, theme.soft, { opacity: 0.48 }),
        label(),
        text('Headline', brief.headline, 0.54, 0.3, 0.38, 0.3, headlineFont, 0.045, theme.ink, '700', { lineHeight: 1.04 }),
        text('Description', brief.body, 0.55, 0.66, 0.36, 0.1, supportingFont, 0.017, theme.muted, '500'),
        footer(),
      ];
    case 4:
      return [
        shape('Top rule', 'rect', 0.08, 0.12, 0.84, 0.004, theme.accent),
        shape('Outline medallion', 'circle', 0.75, 0.17, 0.13, 0.13, 'transparent', { strokeColor: theme.accent, strokeWidth: 2 }),
        text('Medallion symbol', glyph, 0.765, 0.19, 0.1, 0.09, 'Bungee', 0.035, theme.accent, '700', { align: 'center' }),
        label(),
        text('Wordmark', brief.headline, 0.1, 0.34, 0.78, 0.27, headlineFont, 0.064, theme.ink, '700', { align: 'center', lineHeight: 1.02 }),
        text('Description', brief.body, 0.16, 0.66, 0.68, 0.07, supportingFont, 0.018, theme.muted, '500', { align: 'center' }),
        shape('Bottom rule', 'rect', 0.08, 0.83, 0.84, 0.004, theme.accent),
        footer(),
      ];
    case 5:
      return [
        photo('Menu image', asset, 0.54, 0.13, 0.38, 0.35),
        label(),
        text('Menu headline', brief.headline, 0.08, 0.28, 0.52, 0.27, headlineFont, 0.052, theme.ink, '700', { lineHeight: 1.04 }),
        text('Menu item 1', 'MADE FRESH DAILY', 0.09, 0.61, 0.47, 0.05, supportingFont, 0.016, theme.accent, '700', { letterSpacing: 0.6 }),
        text('Menu item 2', 'SEASONAL AND LOCAL', 0.09, 0.69, 0.47, 0.05, supportingFont, 0.016, theme.ink, '600', { letterSpacing: 0.6 }),
        text('Menu item 3', 'A TABLE FOR EVERYONE', 0.09, 0.77, 0.47, 0.05, supportingFont, 0.016, theme.muted, '600', { letterSpacing: 0.6 }),
        footer(),
      ];
    case 6:
      return [
        shape('Quote halo', 'circle', 0.72, 0.15, 0.16, 0.16, theme.soft),
        shape('Quote left rule', 'rect', 0.12, 0.35, 0.012, 0.31, theme.accent, { glow: theme.glow }),
        text('Quote mark', '“', 0.1, 0.17, 0.16, 0.2, headlineFont, 0.12, theme.accent, '700'),
        text('Quote', brief.headline, 0.18, 0.31, 0.68, 0.29, headlineFont, 0.062, theme.ink, '700', { lineHeight: 1.04, align: 'center' }),
        text('Attribution', brief.body, 0.17, 0.65, 0.57, 0.07, supportingFont, 0.017, theme.muted, '500', { align: 'center' }),
        footer(),
      ];
    case 7:
      return [
        shape('Profile panel', 'rect', 0.68, 0, 0.32, 1, theme.soft),
        ...(includeImage
          ? [photo('Profile image', asset, 0.68, 0.19, 0.28, 0.46)]
          : [
              shape('Monogram halo', 'circle', 0.73, 0.24, 0.19, 0.19, theme.accent, { glow: theme.glow }),
              text('Monogram', glyph, 0.75, 0.25, 0.15, 0.14, 'Bungee', 0.05, theme.bg, '700', { align: 'center' }),
            ]),
        label(),
        text('Name', brief.headline, 0.08, 0.34, 0.58, 0.25, headlineFont, 0.056, theme.ink, '700', { lineHeight: 1.03 }),
        text('Role', brief.body, 0.09, 0.65, 0.56, 0.08, supportingFont, 0.018, theme.muted, '600'),
        text('Contact', 'HELLO@YOURSTUDIO.CO', 0.08, 0.87, 0.56, 0.05, supportingFont, 0.014, theme.accent, '700', { letterSpacing: 0.4 }),
      ];
    case 8:
      return [
        shape('Color block', 'rect', 0.66, 0.1, 0.26, 0.44, theme.accent, { borderRadius: 16 }),
        photo('Collage image', asset, 0.58, 0.18, 0.34, 0.34),
        shape('Small stamp', 'circle', 0.1, 0.72, 0.1, 0.1, theme.soft),
        label(),
        text('Headline', brief.headline, 0.08, 0.38, 0.48, 0.3, headlineFont, 0.052, theme.ink, '700', { lineHeight: 1 }),
        text('Description', brief.body, 0.24, 0.73, 0.62, 0.07, supportingFont, 0.016, theme.muted, '500'),
        footer(),
      ];
    default:
      return [
        shape('Slide panel', 'rect', 0.7, 0, 0.3, 1, theme.soft),
        ...(includeImage
          ? [photo('Presentation image', asset, 0.57, 0.19, 0.38, 0.55)]
          : [
              shape('Slide ornament', 'circle', 0.76, 0.28, 0.16, 0.16, theme.accent, { glow: theme.glow }),
              text('Slide symbol', glyph, 0.77, 0.29, 0.14, 0.13, 'Bungee', 0.045, theme.bg, '700', { align: 'center' }),
            ]),
        label(),
        text('Slide title', brief.headline, 0.08, 0.34, 0.46, 0.34, headlineFont, 0.052, theme.ink, '700', { lineHeight: 1.03 }),
        text('Subtitle', brief.body, 0.09, 0.69, 0.45, 0.08, supportingFont, 0.016, theme.muted, '500'),
        footer(),
      ];
  }
}

const imageLayoutOrder = [0, 3, 5, 8];
const imageLayoutIndexes = new Set(imageLayoutOrder);

function varyTypography(
  layers: LayerDraft[],
  templateIndex: number,
  theme: TemplateTheme,
  headlineFont: string,
  supportingFont: string
): LayerDraft[] {
  const titleNames = new Set(['Headline', 'Poster symbol', 'Wordmark', 'Menu headline', 'Quote mark', 'Quote', 'Name', 'Slide title']);
  const variant = templateIndex % 10;

  return layers.map((layer) => {
    if (layer.kind !== 'text') return layer;
    const isTitle = titleNames.has(layer.name);
    const styled: LayerDraft = {
      ...layer,
      fontFamily: isTitle ? headlineFont : supportingFont,
    };

    if (isTitle && variant === 1) styled.italic = true;
    if (isTitle && variant === 3) styled.uppercase = true;
    if (isTitle && variant === 4) styled.letterSpacing = 1.1;
    if (isTitle && variant === 6) styled.textShadow = `0 2px 5px ${theme.accent}88`;
    if (isTitle && theme.glow && variant % 2 === 0) styled.glow = true;
    if (isTitle && variant === 8) {
      styled.strokeColor = theme.accent;
      styled.strokeWidth = 0.7;
    }

    return styled;
  });
}

export const OPEN_SOURCE_STUDIO_TEMPLATES: StudioTemplateDefinition[] = Array.from(
  { length: 100 },
  (_, index) => {
    const themeIndex = Math.floor(index / 10);
    const layoutIndex = index % 10;
    const theme = themes[themeIndex];
    const brief = briefs[(themeIndex * 3 + layoutIndex) % briefs.length];
    const photoLayoutIndex = imageLayoutOrder.indexOf(layoutIndex);
    const assetIndex = photoLayoutIndex < 0
      ? index % images.length
      : (themeIndex * imageLayoutOrder.length + photoLayoutIndex) % images.length;
    const asset = images[assetIndex];
    const headlineFont = headlineFonts[Math.floor(index / supportingFonts.length)];
    const supportingFont = supportingFonts[index % supportingFonts.length];
    const includesImage = imageLayoutIndexes.has(layoutIndex);
    const layers = layersForLayout(layoutIndex, index, theme, brief, asset, headlineFont, supportingFont, includesImage);
    const decorations: LayerDraft[] = index % 4 === 0
      ? [
          text('Editable symbol', symbolGlyphs[index % symbolGlyphs.length], 0.82, 0.78, 0.1, 0.11, 'Bungee', 0.055, theme.accent, '700', { align: 'center', glow: theme.glow }),
        ]
      : index % 4 === 1
        ? [
            shape('Accent diamond', 'rect', 0.84, 0.17, 0.07, 0.07, theme.accent, { rotation: 45, glow: theme.glow }),
          ]
        : [];
    const styledLayers = varyTypography([...decorations, ...layers], index, theme, headlineFont, supportingFont);

    return {
      id: `opensource-${index + 1}`,
      title: `${theme.label} / ${layoutNames[layoutIndex]}`,
      bg: theme.bg,
      accent: theme.accent,
      eyebrow: brief.eyebrow,
      headline: brief.headline,
      headlineFont,
      ink: theme.ink,
      ...(includesImage ? { previewImage: asset.src } : {}),
      layers: styledLayers,
    };
  }
);

if (OPEN_SOURCE_STUDIO_TEMPLATES.length !== 100) {
  throw new Error('The open-source template set must contain exactly 100 templates.');
}