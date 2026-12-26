import type {
  ElementKind,
  FontPreset,
} from '@/components/bgremove/DesignAssets';
import type {
  AudioSpec,
  ChartSpec,
  ElementAnimation,
  FormSpec,
  GridSpec,
  MockupSpec,
  SheetSpec,
  StrokeSpec,
} from '@/components/bgremove/elementSpecs';
import type { IconRecord } from '@/data/icons';
import type { IconStyleOptions } from '@/components/icons/icon-utils';
import { getImageMaskPolygonPoints, type NormalizedPoint } from './studioMasks';

/** A static, recolourable SVG icon placed on the studio canvas. */
export interface StudioIconSpec {
  icon: IconRecord;
  options: IconStyleOptions;
  /** Initial placement width as a fraction of the canvas width. */
  scale: number;
}

export type StudioShapeSource =
  | 'basic'
  | 'coolshapes'
  | 'shaape'
  | 'contentshapes'
  | 'svgshapes'
  | 'blobs'
  | 'illustration';

export interface StudioShapeSpec {
  source: StudioShapeSource;
  shapeId: string;
  label: string;
  category: string;
  viewBox: string;
  /** Normalized original SVG markup before per-layer ID namespacing. */
  svgMarkup: string;
  /** Original palette/gradient vs. solid color or custom linear gradient override. */
  colorMode: 'original' | 'solid' | 'gradient';
  /** Per-color overrides for multi-color illustrations (lowercase source #rrggbb -> replacement hex). */
  colorReplacements?: Record<string, string>;
  /** Coolshapes grainy noise overlay toggle. */
  noise?: boolean;
  coolshapeType?: string;
  coolshapeIndex?: number;
  /** Shaape variant selector ('normal' | 'gradient' | 'grainy'). */
  shaapeVariant?: 'normal' | 'gradient' | 'grainy';
  shaapeBaseName?: string;
}

export type EditorMode = 'editing' | 'viewing' | 'commenting';

export type PageFlowMode = 'single' | 'vertical';

export type ToolTab =
  | 'templates'
  | 'elements'
  | 'text'
  | 'brand'
  | 'uploads'
  | 'tools'
  | 'projects'
  | 'apps'
  | 'position';

export type StudioLayerKind = 'text' | 'rect' | 'circle' | 'element' | 'image' | 'table' | 'line' | 'collage' | 'model3d';

export type Model3DMaterialPreset =
  | 'original'
  | 'plastic'
  | 'ceramic'
  | 'clay'
  | 'chrome'
  | 'gold'
  | 'copper'
  | 'glass'
  | 'gradient'
  | 'metallic'
  | (string & {});

export type Model3DRenderLook =
  | 'studio'
  | 'toon'
  | 'wireframe'
  | 'comic'
  | 'soft-glow'
  | 'neon'
  | 'pixel'
  | 'riso'
  | 'line-art'
  | 'sketch'
  | 'holographic'
  | (string & {});
export type Model3DCameraType = 'perspective' | 'isometric';
export type Icon3DRenderMode = 'png' | 'fbx';
export type Icon3DStyle = 'color' | 'clay' | 'gradient' | 'premium';
export type Icon3DAngle = 'front' | 'iso' | 'dynamic';

export type Model3DFillType = 'solid' | 'gradient' | 'noise' | 'texture';
export type Model3DSurfaceMode = Model3DFillType;
export type Model3DNoiseType = 'clouds' | 'marble' | 'wood' | 'cells' | 'speckle' | 'pores';

export interface Model3DNoiseSettings {
  type: Model3DNoiseType;
  detail: number;       // 1..6
  contrast: number;     // 0..1
  distortion: number;   // 0..1
  seed: number;         // 0..999
  relief: number;       // 0..2
}

export interface Model3DFillSettings {
  type: Model3DFillType;
  color2: string;
  angle: number;        // degrees
  scale: number;
  gradientScale: number;
  gradientOffset: number;
  relief: number;
  noise: Model3DNoiseSettings;
}

export interface Model3DTextureRef {
  id: string;
  name?: string;
  /** Color/tint texture URL (or data URL for uploads). */
  url: string;
  /** Optional surface/detail map URL; R = height, G = roughness, B = metalness. */
  surfaceUrl?: string;
}

export interface Model3DMaterialOverride {
  preset?: Model3DMaterialPreset;
  color?: string;
  roughness?: number;          // 0..1
  metalness?: number;          // 0..1
  reflectivity?: number;       // 0..1 (maps to IOR)
  clearcoat?: number;          // 0..1
  clearcoatRoughness?: number; // 0..1
  iridescence?: number;        // 0..1
  opacity?: number;            // 0.1..1
  emissiveColor?: string;
  /** Alias kept in sync with emissiveColor for 3dicons parity. */
  emissive?: string;
  emissiveIntensity?: number;  // 0..10
  transmission?: number;       // 0..1
  thickness?: number;
  volumeSpace?: 'local' | 'model';
  attenuationColor?: string;
  attenuationDistance?: number;
  dispersion?: number;
  /** Procedural / texture surface fill painted by the model-space fill shader. */
  fill?: Partial<Omit<Model3DFillSettings, 'noise'>> & { noise?: Partial<Model3DNoiseSettings> };
  /** Texture finish reference for fill.type === 'texture'. */
  texture?: Model3DTextureRef | null;
}

export interface Model3DColorAdjustments {
  enabled: boolean;
  brightness: number; // -1..1 (UI -100..100)
  contrast: number;
  saturation: number;
  vibrance: number;
  warmth: number;
  tint: number;
}

export interface Model3DLookSettings {
  preset?: string;
  bloom?: boolean;
  bloomStrength?: number;
  bloomRadius?: number;
  bloomThreshold?: number;
  bloomTint?: string;
  pixelSize?: number;
  pixelLevels?: number;
  pixelDither?: number;
  risoShadow?: string;
  risoLight?: string;
  grain?: number;
  misregister?: number;
  paperColor?: string;
  wireframeSurface?: boolean;
  lineFill?: number;
  lineBackground?: 'scene' | 'paper' | 'blueprint' | string;
  hatchSpacing?: number;
  hatchAngle?: number;
  sketchColor?: number;
  holoIntensity?: number;
  holoHue?: number;
  holoScale?: number;
  holoEdge?: number;
  colorAdjustments?: Partial<Model3DColorAdjustments>;
  dotSize?: number;
  dotSpacing?: number;
  dotAngle?: number;
  dotColor?: string;
  inkColor?: string;
  bands?: number;
  outline?: number;
  dots?: number;
}

export interface Model3DDirectionalLight {
  enabled: boolean;
  color: string;
  intensity: number;
  /** Azimuth / elevation pad, both 0..1 (site defaults 0.35 / 0.45). */
  pad: { x: number; y: number };
}

export interface Model3DSceneSettings {
  cameraType?: Model3DCameraType;
  envPreset?: string;
  envIntensity?: number;       // 0..3
  envRotationDeg?: number;     // 0..360
  customEnvUrl?: string;
  exposure?: number;           // -2..2 EV stops
  keyLightEnabled?: boolean;
  directional?: Partial<Model3DDirectionalLight>;
  /** Hex scene background, or 'transparent' to composite over other layers. */
  backgroundColor?: string;
  contactShadow?: boolean;
  previewQuality?: 'low' | 'high';
  look?: Model3DRenderLook;
  lookSettings?: Model3DLookSettings;
}

export interface StudioModel3DSpec {
  iconId: string;
  slug: string;
  label: string;
  /** Default 'png' uses exact Blender Cycles renders; 'fbx' enables live 360° mesh editing & orbit. */
  renderMode?: Icon3DRenderMode;
  /** Active Blender Cycles style when renderMode is 'png'. */
  style?: Icon3DStyle;
  /** Active Blender Cycles camera angle when renderMode is 'png'. */
  angle?: Icon3DAngle;
  /** Available pre-rendered PNG URLs keyed by `${style}:${angle}`. */
  availableVariants?: Record<string, string>;
  /** CC0 FBX model URL on Hugging Face Datasets. */
  modelUrl: string;
  /** Fast 2D preview PNG (color/front) shown while loading or if WebGL is unavailable. */
  previewUrl: string;
  /** Horizontal orbit rotation in degrees (-180..180) when in FBX mode. */
  yawDeg: number;
  /** Vertical pitch tilt in degrees (-90..90) when in FBX mode. */
  pitchDeg: number;
  /** Roll rotation in degrees (-180..180) when in FBX mode. */
  rollDeg: number;
  /** Camera zoom multiplier (0.6..2.0) when in FBX mode. */
  zoom: number;
  /** Fallback global material preset applied when no per-layer override exists. */
  material: Model3DMaterialPreset;
  /** Optional global custom tint hex color override. */
  tintColor?: string;
  /** Discovered material layer names from the FBX file (e.g. ['color-new white', 'Color-Threads Black']). */
  layerNames?: string[];
  /** Discovered default sRGB hex colors per FBX material layer name. */
  layerBaseColors?: Record<string, string>;
  /** Per-layer material/color overrides keyed by FBX material name. */
  layerOverrides?: Record<string, Model3DMaterialOverride>;
  /** Studio scene lighting, camera type, shadow, and render look settings. */
  scene?: Model3DSceneSettings;
  /** Cached transparent PNG data URL matching the current FBX pose for instant export & idle rendering. */
  cachedSnapshot?: string;
}

export type DynamicTextToken = 'page-number' | 'page-of-total';

export type TableBorderPreset =
  | 'all'
  | 'outer'
  | 'none'
  | 'top'
  | 'inner-h'
  | 'bottom'
  | 'left'
  | 'inner-v'
  | 'right';

export interface TableCellData {
  text: string;
  bgColor?: string;
  textColor?: string;
  fontFamily?: string;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  uppercase?: boolean;
  align?: 'left' | 'center' | 'right';
  colSpan?: number;
  rowSpan?: number;
  mergedInto?: string; // "r:c" anchor cell key
  badgeColor?: string;
}

export interface StudioTableData {
  rows: number;
  cols: number;
  colWidths: number[];
  rowHeights: number[];
  cells: Record<string, TableCellData>;
  borderColor: string;
  borderWidth: number;
  borderPreset: TableBorderPreset;
  tableSpacing: number;
  cellSpacing: number;
  defaultBgColor: string;
  zebraColor?: string;
  headerBgColor?: string;
  headerTextColor?: string;
  themeId?: string;
  dataMode?: boolean;
}

export interface StudioLineSpec {
  variant: 'straight' | 'curved' | 'elbow';
  dash?: 'solid' | 'dashed' | 'dotted';
  startCap?: 'none' | 'dot' | 'arrow';
  endCap?: 'none' | 'dot' | 'arrow';
}

export interface ImageFilters {
  brightness: number; // 100 default
  contrast: number;   // 100 default
  saturate: number;   // 100 default
  blur: number;       // 0 default
  /** 0..100, CSS grayscale() amount (Task 21b). Absent = 0 (legacy projects). */
  grayscale?: number;
  /** 0..100, CSS sepia() amount (Task 21b). Absent = 0. */
  sepia?: number;
  /** Degrees, CSS hue-rotate() amount (Task 21b). Absent = 0. */
  hueRotate?: number;
  /** 0..100 vignette darkening rendered as a radial overlay (Task 21b). Absent = 0. */
  vignette?: number;
  /** Active gallery preset id when filters came from a preset (Task 21b). */
  preset?: string;
  /** Intensity 0..100 the preset was applied at (Task 21b). */
  intensity?: number;
}

export const DEFAULT_IMAGE_FILTERS: ImageFilters = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  blur: 0,
};

/** Neutral (no-op) value per numeric filter field, for preset intensity blends. */
const IMAGE_FILTER_NEUTRALS = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  blur: 0,
  grayscale: 0,
  sepia: 0,
  hueRotate: 0,
  vignette: 0,
} as const;

type ImageFilterField = keyof typeof IMAGE_FILTER_NEUTRALS;

export interface ImageFilterPreset {
  id: string;
  label: string;
  values: Partial<Record<ImageFilterField, number>>;
}

/**
 * Filter gallery presets (Task 21b). CSS `filter` has no sharpen kernel,
 * so `sharpen` is the standard contrast/saturation edge-emphasis
 * approximation. Vignette is not a filter function — renderers draw it
 * as a radial-gradient overlay (see getVignetteIntensity).
 */
export const IMAGE_FILTER_PRESETS: ImageFilterPreset[] = [
  { id: 'original', label: 'Original', values: {} },
  { id: 'grayscale', label: 'Grayscale', values: { grayscale: 100 } },
  { id: 'warm', label: 'Warm', values: { sepia: 45, hueRotate: -12, saturate: 125, brightness: 103 } },
  { id: 'cool', label: 'Cool', values: { hueRotate: 18, saturate: 110, brightness: 102, contrast: 103 } },
  { id: 'vintage', label: 'Vintage', values: { sepia: 60, grayscale: 12, contrast: 92, brightness: 96, saturate: 78, vignette: 45 } },
  { id: 'blur', label: 'Blur', values: { blur: 6 } },
  { id: 'sharpen', label: 'Sharpen', values: { contrast: 138, saturate: 122 } },
  { id: 'vignette', label: 'Vignette', values: { vignette: 65, contrast: 104 } },
];

/**
 * Applies a gallery preset at an intensity (0..100): each preset field
 * blends from its neutral value toward the preset value. Unknown ids
 * fall back to the neutral defaults. Pure — inputs are never mutated.
 */
export function applyImageFilterPreset(presetId: string, intensity = 100): ImageFilters {
  const preset = IMAGE_FILTER_PRESETS.find((entry) => entry.id === presetId);
  const result: ImageFilters = { ...DEFAULT_IMAGE_FILTERS };
  if (!preset) return result;
  const clamped = Math.min(100, Math.max(0, intensity));
  const t = clamped / 100;
  (Object.keys(IMAGE_FILTER_NEUTRALS) as ImageFilterField[]).forEach((field) => {
    const neutral = IMAGE_FILTER_NEUTRALS[field];
    const target = preset.values[field] ?? neutral;
    result[field] = Math.round(neutral + (target - neutral) * t);
  });
  if (preset.id !== 'original') {
    result.preset = preset.id;
    result.intensity = Math.round(clamped);
  }
  return result;
}

/**
 * CSS filter string for canvas `ctx.filter` and DOM previews. Only
 * non-neutral fields are emitted (legacy filters without the Task 21b
 * fields read as neutral). `blurPxPerUnit` scales blur to the caller's
 * pixel space (export scale, or visualScale*zoom in the editor).
 * Vignette is intentionally excluded — it is an overlay, not a filter.
 */
export function buildImageFilterCss(
  filters: Pick<ImageFilters, ImageFilterField> | undefined,
  blurPxPerUnit = 1
): string {
  if (!filters) return '';
  const parts: string[] = [];
  if (filters.brightness !== 100) parts.push(`brightness(${filters.brightness}%)`);
  if (filters.contrast !== 100) parts.push(`contrast(${filters.contrast}%)`);
  if (filters.saturate !== 100) parts.push(`saturate(${filters.saturate}%)`);
  if ((filters.grayscale ?? 0) > 0) parts.push(`grayscale(${filters.grayscale}%)`);
  if ((filters.sepia ?? 0) > 0) parts.push(`sepia(${filters.sepia}%)`);
  if ((filters.hueRotate ?? 0) !== 0) parts.push(`hue-rotate(${filters.hueRotate}deg)`);
  if (filters.blur > 0) parts.push(`blur(${filters.blur * blurPxPerUnit}px)`);
  return parts.join(' ');
}

/**
 * True when any numeric filter field (vignette included) differs from its
 * neutral value in IMAGE_FILTER_NEUTRALS — the single source of truth, so
 * detection never diverges from preset blending. Absent fields are neutral
 * (legacy projects). SVG export drops all of these silently, so the export
 * UI warns from this predicate (final-fix Item 3).
 */
export function hasNonNeutralImageFilters(
  filters: Partial<Record<ImageFilterField, number>> | undefined
): boolean {
  if (!filters) return false;
  return (Object.keys(IMAGE_FILTER_NEUTRALS) as ImageFilterField[]).some((field) => {
    const value = filters[field];
    return value !== undefined && Number.isFinite(value) && value !== IMAGE_FILTER_NEUTRALS[field];
  });
}

/** True when any visible page has a visible layer with non-neutral filters. */
export function pagesHaveNonNeutralImageFilters(
  pages: readonly Pick<StudioPage, 'hidden' | 'layers'>[]
): boolean {
  return pages.some(
    (page) =>
      !page.hidden &&
      page.layers.some((layer) => layer.visible !== false && hasNonNeutralImageFilters(layer.filters))
  );
}

/** Clamped 0..100 vignette strength for overlay rendering. */
export function getVignetteIntensity(
  filters: Pick<ImageFilters, 'vignette'> | undefined
): number {
  const value = filters?.vignette ?? 0;
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

/**
 * Placeholder photo slot (Task 11): an `image` layer whose frame (position,
 * size, mask, radius, stroke) stays fixed while the occupant photo swaps.
 * `fit` drives the occupant inside the frame; when no occupant `src` is set,
 * `placeholderSrc` (if any) renders instead, else the bare frame.
 */
export interface StudioSlotSpec {
  fit: 'cover' | 'contain';
  placeholderSrc?: string;
  /** Independent non-destructive pan/zoom/rotate inside the clipped frame. */
  offsetX?: number;
  offsetY?: number;
  zoom?: number;
  rotation?: number;
}

export interface StudioCollageCell {
  id: string;
  /** Normalized 0..1 coordinates inside the collage bounding box. */
  x: number;
  y: number;
  w: number;
  h: number;
  src?: string;
  fit: 'cover' | 'contain';
  offsetX?: number;
  offsetY?: number;
  zoom?: number;
  rotation?: number;
  mask?: StudioLayer['imageMask'];
  bgColor?: string;
}

export interface StudioCollageSpec {
  layoutId: string;
  gap: number;
  padding: number;
  borderRadius: number;
  backgroundColor?: string;
  cells: StudioCollageCell[];
}

export type AnimatedIconSource =
  | 'kineticons'
  | 'useanimations'
  | 'animateicons-lucide'
  | 'animateicons-huge'
  | 'kubai'
  | 'meteocons';

export type AnimatedIconTrigger = 'loop' | 'hover' | 'none';
export type AnimatedIconVariant = 'outline' | 'duotone' | 'filled';

export interface AnimatedIconSpec {
  iconId: string;
  source: AnimatedIconSource;
  packageKey: string;
  label: string;
  variant: AnimatedIconVariant;
  trigger: AnimatedIconTrigger;
  strokeWidth: number;
  speed: number;
  secondaryColor?: string;
}

import type { DepthStyle } from './depthText';

export interface StudioLayer {
  id: string;
  kind: StudioLayerKind;
  name: string;
  /** Optional group ID so multi-line font combinations or grouped objects move & scale together. */
  groupId?: string;
  /** Normalized position 0..1 (top-left of bounding box, or 0..1 for full-canvas stroke). */
  x: number;
  y: number;
  /** Normalized dimensions 0..1 relative to canvas width/height. */
  w: number;
  h: number;
  rotation?: number; // degrees -180..360
  opacity?: number;  // 0..1
  flipX?: boolean;
  flipY?: boolean;
  locked?: boolean;
  visible?: boolean;
  aspectLocked?: boolean;
  borderRadius?: number; // px in canvas-space
  strokeColor?: string;
  strokeWidth?: number;
  shadow?: boolean;
  glow?: boolean;
  animation?: ElementAnimation;
  appearOnClick?: boolean;
  animationDurationMs?: number;
  animationDirection?: 'up' | 'down' | 'left' | 'right';

  // Color (shape fill, text color, element color, sticky note bg, line color)
  color: string;
  /** CSS gradient fill for editable shape or text layers. */
  gradientFill?: string;
  /** Arc amount in degrees for single-line curved text. */
  textCurve?: number;

  // Text properties
  text?: string;
  fontSize?: number; // px in canvas-width space
  fontFamily?: string;
  fontWeight?: 'normal' | '500' | '600' | '700' | '800' | 'bold' | '900';
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  uppercase?: boolean;
  letterSpacing?: number; // px
  lineHeight?: number;    // multiplier
  align?: 'left' | 'center' | 'right';
  bgPill?: string;
  textShadow?: string;
  depth?: number;
  depthColor?: string;
  depthEndColor?: string;
  depthLayerColors?: string[];
  depthAngle?: number;
  depthLayers?: number;
  depthFade?: boolean;
  depthStyle?: DepthStyle;
  hollowFace?: boolean;
  dynamicToken?: DynamicTextToken;
  isStickyNote?: boolean;

  // Line properties
  lineSpec?: StudioLineSpec;

  // Interactive Table properties
  table?: StudioTableData;

  // Interactive Photo Collage Grid properties
  collage?: StudioCollageSpec;

  // Element properties (ported from bgremove)
  elementType?: 'badge' | 'shape' | 'sticker' | 'signature';
  elementKey?: string;
  elementKind?: ElementKind;
  badgeText?: string;
  badgeSubtext?: string;
  /** Badge design style id (see lib/studioBadges). */
  badgeStyleId?: string;
  /** Badge font pairing id (see lib/studioBadges). */
  badgeFontId?: string;
  path?: string;
  signatureViewBox?: string;
  chart?: ChartSpec;
  grid?: GridSpec;
  form?: FormSpec;
  sheet?: SheetSpec;
  mockup?: MockupSpec;
  audio?: AudioSpec;
  stroke?: StrokeSpec;
  animatedIcon?: AnimatedIconSpec;
  studioIcon?: StudioIconSpec;
  shapeSpec?: StudioShapeSpec;
  imageDataUrl?: string;
  imageAspectRatio?: number;
  imageContributor?: string;
  imageAttributionRequired?: boolean;

  // Image properties
  src?: string;
  originalSrc?: string;
  eraseMaskSrc?: string;
  blob?: Blob;
  uploadId?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  objectFit?: 'contain' | 'cover';
  imageMask?:
    | 'none'
    | 'circle'
    | 'rounded'
    | 'hexagon'
    | 'triangle'
    | 'diamond'
    | 'star'
    | 'heart'
    | 'blob'
    | 'arch'
    | 'squircle'
    | 'oval'
    | 'ticket'
    | 'stamp'
    | 'seal';
  filters?: ImageFilters;
  /** Non-destructive 2.5D perspective tilt in degrees (-45..45) for image layers. */
  tiltX?: number;
  tiltY?: number;
  /** Placeholder photo slot flag (image layers only); see StudioSlotSpec. */
  slot?: StudioSlotSpec;
  /** Real-time rotatable 3D FBX model spec (model3d layers only). */
  model3d?: StudioModel3DSpec;
}

export interface StudioPage {
  id: string;
  title?: string;
  background: string;
  /** Per-page size override in px (Task 10). Absent = project width/height. */
  width?: number;
  height?: number;
  unit?: 'px';
  hidden?: boolean;
  locked?: boolean;
  notes?: string;
  durationSec?: number;
  layers: StudioLayer[];
}

export interface StudioCommentReply {
  id: string;
  author: string;
  text: string;
  createdAt: number;
}

export interface StudioComment {
  id: string;
  pageId: string;
  layerId?: string;
  /** Position in 0..100% on the page. */
  x: number;
  y: number;
  author: string;
  text: string;
  createdAt: number;
  resolved: boolean;
  replies: StudioCommentReply[];
}

export interface StudioDocContent {
  headerText: string;
  footerText: string;
  showHeader: boolean;
  showFooter: boolean;
  pageSize: 'a4' | 'letter';
  bodyHtml: string;
  bodyJson?: Record<string, unknown>;
}

export const DEFAULT_STUDIO_DOC_CONTENT: StudioDocContent = {
  headerText: '',
  footerText: 'Page {{page}} of {{total_pages}}',
  showHeader: true,
  showFooter: true,
  pageSize: 'a4',
  bodyHtml: '',
};

export interface StudioProjectState {
  editorType: 'studio';
  pages: StudioPage[];
  pageIndex: number;
  width: number;
  height: number;
  autoExpand?: boolean;
  docMode?: 'auto' | null;
  docContent?: StudioDocContent;
  comments?: StudioComment[];
}

export interface StudioUploadSummary {
  id: string;
  name: string;
  mimeType: string;
  width: number;
  height: number;
  createdAt: number;
  blob: Blob;
  url?: string;
  starred?: boolean;
  folderId?: string | null;
}

export interface StudioCustomFontRecord {
  id: string;
  label: string;
  format: string;
  createdAt: number;
  buffer: ArrayBuffer;
}

export type CopiedLayerStyle = Partial<
  Pick<
    StudioLayer,
    | 'color'
    | 'fontFamily'
    | 'fontSize'
    | 'fontWeight'
    | 'bold'
    | 'italic'
    | 'underline'
    | 'strikethrough'
    | 'uppercase'
    | 'letterSpacing'
    | 'lineHeight'
    | 'align'
    | 'bgPill'
    | 'textShadow'
    | 'depth'
    | 'depthColor'
    | 'depthEndColor'
    | 'depthLayerColors'
    | 'depthAngle'
    | 'depthLayers'
    | 'depthFade'
    | 'depthStyle'
    | 'hollowFace'
    | 'opacity'
    | 'borderRadius'
    | 'strokeColor'
    | 'strokeWidth'
    | 'shadow'
    | 'glow'
    | 'animation'
  >
>;

export function customFontToPreset(record: Pick<StudioCustomFontRecord, 'id' | 'label'>): FontPreset {
  return {
    id: record.id,
    label: record.label,
    category: 'custom',
    css: `'${record.id}', sans-serif`,
    isCustom: true,
  };
}

// ---------------------------------------------------------------------------
// Contrast-Aware Ink Resolution (White canvas -> black ink, Dark canvas -> white ink)
// ---------------------------------------------------------------------------
function parseHexLuminance(hex: string): number | null {
  const clean = hex.trim().replace(/^#/, '');
  let r = 0;
  let g = 0;
  let b = 0;
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    r = parseInt(clean[0] + clean[0], 16);
    g = parseInt(clean[1] + clean[1], 16);
    b = parseInt(clean[2] + clean[2], 16);
  } else if (/^[0-9a-f]{6}$/i.test(clean)) {
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  } else {
    return null;
  }
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

export function isLightBackground(bg?: string): boolean {
  const raw = (bg || '#ffffff').trim().toLowerCase();
  if (!raw || raw === 'transparent') return false;
  if (raw === 'white' || raw === '#fff') return true;
  if (raw === 'black' || raw === '#000') return false;
  const direct = parseHexLuminance(raw);
  if (direct !== null) return direct > 0.52;
  const firstHex = /#([0-9a-f]{3,6})/i.exec(raw);
  if (firstHex) {
    const lum = parseHexLuminance(firstHex[0]);
    if (lum !== null) return lum > 0.52;
  }
  const rgbMatch = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(raw);
  if (rgbMatch) {
    const lum =
      (0.2126 * Number(rgbMatch[1]) +
        0.7152 * Number(rgbMatch[2]) +
        0.0722 * Number(rgbMatch[3])) /
      255;
    return lum > 0.52;
  }
  return true;
}

export function getContrastInk(bg?: string): string {
  return isLightBackground(bg) ? '#090909' : '#ffffff';
}

export function getContrastBorder(bg?: string): string {
  return isLightBackground(bg) ? '#1f2937' : '#e5e7eb';
}

export function adaptColorForBackground(color: string, bg?: string): string {
  const lightBg = isLightBackground(bg);
  const lum = parseHexLuminance(color);
  if (lum === null) return color;
  if (lightBg && lum > 0.92) return '#090909';
  if (!lightBg && lum < 0.08) return '#ffffff';
  return color;
}

// ---------------------------------------------------------------------------
// Dynamic Text, Layer Ordering, Alignment, Dimension & Group Helpers
// ---------------------------------------------------------------------------
/**
 * Signed arc radius for curved text (Task 21c): positive curve arches up,
 * negative mirrors below the baseline. Magnitude is width/arc-angle
 * clamped below by `minRadiusPx`; the sign survives the clamp so the
 * canvas formulas (sin/cos around the radius) mirror exactly. Returns
 * null for a zero/undefined curve (straight text).
 */
export function getTextCurveRadius(
  curveDeg: number | undefined,
  widthPx: number,
  minRadiusPx: number
): number | null {
  if (!curveDeg || !Number.isFinite(curveDeg)) return null;
  const magnitude = Math.max(minRadiusPx, widthPx / (Math.abs(curveDeg) * (Math.PI / 180)));
  return curveDeg < 0 ? -magnitude : magnitude;
}

export function resolveDynamicText(
  layer: Pick<StudioLayer, 'text' | 'dynamicToken' | 'uppercase'>,
  pageIndex: number,
  totalPages: number
): string {
  let raw = layer.text || '';
  if (layer.dynamicToken === 'page-number') {
    raw = String(pageIndex + 1);
  } else if (layer.dynamicToken === 'page-of-total') {
    raw = `Page ${pageIndex + 1} of ${Math.max(1, totalPages)}`;
  } else {
    raw = raw
      .replace(/\{\{page_of_total\}\}/gi, `Page ${pageIndex + 1} of ${Math.max(1, totalPages)}`)
      .replace(/\{\{page\}\}/gi, String(pageIndex + 1))
      .replace(/\{\{total_pages\}\}/gi, String(Math.max(1, totalPages)));
  }
  return layer.uppercase ? raw.toUpperCase() : raw;
}

export function reorderLayer(
  layers: StudioLayer[],
  layerId: string,
  direction: 'forward' | 'backward' | 'front' | 'back'
): StudioLayer[] {
  const index = layers.findIndex((item) => item.id === layerId);
  if (index === -1) return layers;
  const next = [...layers];
  const [item] = next.splice(index, 1);

  if (direction === 'front') {
    next.push(item);
    return next;
  }
  if (direction === 'back') {
    next.unshift(item);
    return next;
  }
  if (direction === 'forward') {
    const target = Math.min(layers.length - 1, index + 1);
    next.splice(target, 0, item);
    return next;
  }
  const target = Math.max(0, index - 1);
  next.splice(target, 0, item);
  return next;
}

export function moveLayerToIndex(layers: StudioLayer[], layerId: string, targetIndex: number): StudioLayer[] {
  const from = layers.findIndex((item) => item.id === layerId);
  if (from < 0 || targetIndex < 0) return layers;
  const next = [...layers];
  const [item] = next.splice(from, 1);
  next.splice(Math.min(targetIndex, next.length), 0, item);
  return next;
}

export function alignLayerToPage(
  layer: Pick<StudioLayer, 'x' | 'y' | 'w' | 'h'>,
  edge: 'top' | 'left' | 'middle' | 'center' | 'bottom' | 'right'
): { x: number; y: number } {
  switch (edge) {
    case 'top':
      return { x: layer.x, y: 0 };
    case 'middle':
      return { x: layer.x, y: Math.max(0, (1 - layer.h) / 2) };
    case 'bottom':
      return { x: layer.x, y: Math.max(0, 1 - layer.h) };
    case 'left':
      return { x: 0, y: layer.y };
    case 'center':
      return { x: Math.max(0, (1 - layer.w) / 2), y: layer.y };
    case 'right':
      return { x: Math.max(0, 1 - layer.w), y: layer.y };
  }
}

export function alignLayersToSelection(
  layers: readonly Pick<StudioLayer, 'id' | 'x' | 'y' | 'w' | 'h' | 'locked'>[],
  edge: 'top' | 'left' | 'middle' | 'center' | 'bottom' | 'right'
): { id: string; changes: { x: number; y: number } }[] {
  const unlocked = layers.filter((l) => !l.locked);
  if (unlocked.length < 2) return [];
  const bounds = getGroupBounds([...unlocked]);
  if (!bounds) return [];
  return unlocked.map((l) => {
    switch (edge) {
      case 'left':
        return { id: l.id, changes: { x: bounds.x, y: l.y } };
      case 'center':
        return { id: l.id, changes: { x: bounds.x + (bounds.w - l.w) / 2, y: l.y } };
      case 'right':
        return { id: l.id, changes: { x: bounds.x + bounds.w - l.w, y: l.y } };
      case 'top':
        return { id: l.id, changes: { x: l.x, y: bounds.y } };
      case 'middle':
        return { id: l.id, changes: { x: l.x, y: bounds.y + (bounds.h - l.h) / 2 } };
      case 'bottom':
        return { id: l.id, changes: { x: l.x, y: bounds.y + bounds.h - l.h } };
    }
  });
}

export function distributeLayers(
  layers: readonly Pick<StudioLayer, 'id' | 'x' | 'y' | 'w' | 'h' | 'locked'>[],
  axis: 'horizontal' | 'vertical'
): { id: string; changes: { x: number; y: number } }[] {
  const unlocked = layers.filter((l) => !l.locked);
  if (unlocked.length < 3) return [];
  if (axis === 'horizontal') {
    const sorted = [...unlocked].sort((a, b) => a.x - b.x);
    const minX = sorted[0].x;
    const maxRight = Math.max(...sorted.map((l) => l.x + l.w));
    const totalW = sorted.reduce((acc, l) => acc + l.w, 0);
    const gap = (maxRight - minX - totalW) / Math.max(1, sorted.length - 1);
    let cursor = minX;
    return sorted.map((l) => {
      const res = { id: l.id, changes: { x: cursor, y: l.y } };
      cursor += l.w + gap;
      return res;
    });
  }
  const sorted = [...unlocked].sort((a, b) => a.y - b.y);
  const minY = sorted[0].y;
  const maxBottom = Math.max(...sorted.map((l) => l.y + l.h));
  const totalH = sorted.reduce((acc, l) => acc + l.h, 0);
  const gap = (maxBottom - minY - totalH) / Math.max(1, sorted.length - 1);
  let cursor = minY;
  return sorted.map((l) => {
    const res = { id: l.id, changes: { x: l.x, y: cursor } };
    cursor += l.h + gap;
    return res;
  });
}

export function resizeLayerDimensions(
  layer: Pick<StudioLayer, 'w' | 'h'>,
  nextWidthPx: number | null,
  nextHeightPx: number | null,
  canvasWidth: number,
  canvasHeight: number,
  keepRatio: boolean
): { w: number; h: number } {
  const safeCanvasW = Math.max(1, canvasWidth);
  const safeCanvasH = Math.max(1, canvasHeight);
  const currentWpx = Math.max(4, layer.w * safeCanvasW);
  const currentHpx = Math.max(4, layer.h * safeCanvasH);
  const ratio = currentWpx / Math.max(1, currentHpx);

  let targetWpx = nextWidthPx !== null ? Math.max(4, nextWidthPx) : currentWpx;
  let targetHpx = nextHeightPx !== null ? Math.max(4, nextHeightPx) : currentHpx;

  if (keepRatio) {
    if (nextWidthPx !== null && nextHeightPx === null) {
      targetHpx = Math.max(4, targetWpx / ratio);
    } else if (nextHeightPx !== null && nextWidthPx === null) {
      targetWpx = Math.max(4, targetHpx * ratio);
    }
  }

  return {
    w: Math.min(2, targetWpx / safeCanvasW),
    h: Math.min(2, targetHpx / safeCanvasH),
  };
}

export function getGroupBounds(
  layers: Pick<StudioLayer, 'x' | 'y' | 'w' | 'h'>[]
): { x: number; y: number; w: number; h: number } | null {
  if (!layers.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const l of layers) {
    minX = Math.min(minX, l.x);
    minY = Math.min(minY, l.y);
    maxX = Math.max(maxX, l.x + l.w);
    maxY = Math.max(maxY, l.y + l.h);
  }
  return {
    x: minX,
    y: minY,
    w: Math.max(0.02, maxX - minX),
    h: Math.max(0.02, maxY - minY),
  };
}

// ---------------------------------------------------------------------------
// Placeholder Photo Slot Helpers (Task 11)
// ---------------------------------------------------------------------------
/** True for image layers carrying the placeholder-slot flag. */
export function isSlotLayer(layer: Pick<StudioLayer, 'kind' | 'slot'>): boolean {
  return layer.kind === 'image' && Boolean(layer.slot);
}

/**
 * Image source a layer should render: the occupant `src` when present,
 * otherwise the slot placeholder (slots only), otherwise undefined.
 */
export function getSlotImageSrc(layer: StudioLayer): string | undefined {
  if (layer.src) return layer.src;
  return isSlotLayer(layer) ? layer.slot?.placeholderSrc : undefined;
}

/**
 * Pure reset-to-placeholder: returns a copy of a slot layer with the occupant
 * photo cleared (`src`/`originalSrc`/`eraseMaskSrc`/`blob`/`uploadId`/
 * `naturalWidth`/`naturalHeight`) while the frame (geometry, mask, radius,
 * stroke) and slot fit/placeholder are kept. Clearing the keep-mask and
 * natural size matters: a stale `eraseMaskSrc` would otherwise resurrect on
 * the next occupant and invert the brush-eraser ROI. The input is never
 * mutated and nested slot/filter objects are copied, not shared. Non-slot
 * layers return as an unchanged copy.
 */
export function resetSlotLayer(layer: StudioLayer): StudioLayer {
  const copy: StudioLayer = {
    ...layer,
    filters: layer.filters ? { ...layer.filters } : layer.filters,
    slot: layer.slot ? { ...layer.slot } : layer.slot,
  };
  if (!isSlotLayer(layer)) return copy;
  copy.src = undefined;
  copy.originalSrc = undefined;
  copy.eraseMaskSrc = undefined;
  copy.blob = undefined;
  copy.uploadId = undefined;
  copy.naturalWidth = undefined;
  copy.naturalHeight = undefined;
  return copy;
}

/**
 * Shape an EMPTY slot frame renders with (Task 11 review fix). Occupied
 * slots clip by `imageMask`; empty frames must follow the same mask or a
 * circle slot (borderRadius 0) renders as a square. `minSidePx` and
 * `borderRadiusPx` are in the caller's pixel space: rounded-mask radius is
 * 0.12*minSidePx (matching the occupied clip), otherwise the caller's
 * borderRadius value passes through unchanged (rect slots byte-identical).
 */
export type SlotFrameShape =
  | { kind: 'ellipse' }
  | { kind: 'hexagon' }
  | { kind: 'polygon'; points: readonly NormalizedPoint[] }
  | { kind: 'rect'; radiusPx: number };

export function getSlotFrameShape(
  layer: Pick<StudioLayer, 'imageMask' | 'borderRadius'>,
  minSidePx: number,
  borderRadiusPx: number
): SlotFrameShape {
  if (layer.imageMask === 'circle') return { kind: 'ellipse' };
  if (layer.imageMask === 'hexagon') return { kind: 'hexagon' };
  // Task 21a polygon masks (triangle/diamond/star/heart/blob/arch) share
  // the same normalized points as the occupied clip.
  const maskPoints = getImageMaskPolygonPoints(layer.imageMask);
  if (maskPoints) return { kind: 'polygon', points: maskPoints };
  if (layer.imageMask === 'rounded') return { kind: 'rect', radiusPx: minSidePx * 0.12 };
  return { kind: 'rect', radiusPx: borderRadiusPx };
}

// ---------------------------------------------------------------------------
// Real Interactive Table Helpers
// ---------------------------------------------------------------------------
export function cellKey(row: number, col: number): string {
  return `${row}:${col}`;
}

export function createDefaultTable(
  rows = 5,
  cols = 4,
  borderColor = '#1f2937',
  textColor = '#090909'
): StudioTableData {
  const cells: Record<string, TableCellData> = {};
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells[cellKey(r, c)] = {
        text: '',
        textColor,
        fontFamily: 'Inter',
        fontSize: 16,
        align: 'left',
      };
    }
  }
  return {
    rows,
    cols,
    colWidths: Array.from({ length: cols }, () => 1 / cols),
    rowHeights: Array.from({ length: rows }, () => 1 / rows),
    cells,
    borderColor,
    borderWidth: 1.5,
    borderPreset: 'all',
    tableSpacing: 0,
    cellSpacing: 4,
    defaultBgColor: 'transparent',
  };
}

function normalizeFractions(values: number[] | undefined, count: number): number[] {
  const safeCount = Math.max(1, count);
  if (!values || values.length !== safeCount) {
    return Array.from({ length: safeCount }, () => 1 / safeCount);
  }
  const positive = values.map((v) => (Number.isFinite(v) && v > 0 ? v : 1 / safeCount));
  const sum = positive.reduce((a, b) => a + b, 0);
  if (sum <= 0) return Array.from({ length: safeCount }, () => 1 / safeCount);
  return positive.map((v) => v / sum);
}

/**
 * Scales a table layer's bounding box proportionally when rows or columns are
 * added/removed so existing cells keep their exact dimensions rather than
 * compressing inside a fixed box.
 */
export function scaleTableLayerGeometry(
  w: number,
  h: number,
  prevRows: number,
  prevCols: number,
  nextRows: number,
  nextCols: number,
  rowScale?: number,
  colScale?: number
): { w: number; h: number } {
  const sy = rowScale && Number.isFinite(rowScale) && rowScale > 0
    ? rowScale
    : Math.max(1, nextRows) / Math.max(1, prevRows);
  const sx = colScale && Number.isFinite(colScale) && colScale > 0
    ? colScale
    : Math.max(1, nextCols) / Math.max(1, prevCols);
  return {
    w: Math.max(0.04, Number((w * sx).toFixed(4))),
    h: Math.max(0.04, Number((h * sy).toFixed(4))),
  };
}

export function addTableRow(table: StudioTableData, afterIndex = table.rows - 1): StudioTableData {
  const insertAt = Math.max(0, Math.min(table.rows, afterIndex + 1));
  const nextRows = table.rows + 1;
  const cells: Record<string, TableCellData> = {};
  for (let r = 0; r < nextRows; r++) {
    for (let c = 0; c < table.cols; c++) {
      if (r < insertAt) {
        cells[cellKey(r, c)] = table.cells[cellKey(r, c)] || { text: '' };
      } else if (r === insertAt) {
        const sample = table.cells[cellKey(Math.max(0, insertAt - 1), c)];
        cells[cellKey(r, c)] = {
          text: '',
          textColor: sample?.textColor,
          fontFamily: sample?.fontFamily,
          fontSize: sample?.fontSize,
          align: sample?.align,
        };
      } else {
        cells[cellKey(r, c)] = table.cells[cellKey(r - 1, c)] || { text: '' };
      }
    }
  }
  const baseHeights = normalizeFractions(table.rowHeights, table.rows);
  const sampleH = baseHeights[Math.max(0, Math.min(table.rows - 1, insertAt - 1))] ?? 1 / Math.max(1, table.rows);
  const expanded = [...baseHeights.slice(0, insertAt), sampleH, ...baseHeights.slice(insertAt)];
  const total = expanded.reduce((a, b) => a + b, 0) || 1;
  return {
    ...table,
    rows: nextRows,
    rowHeights: expanded.map((v) => v / total),
    cells,
  };
}

export function deleteTableRow(table: StudioTableData, rowIndex: number): StudioTableData {
  if (table.rows <= 1) return table;
  const target = Math.max(0, Math.min(table.rows - 1, rowIndex));
  const nextRows = table.rows - 1;
  const cells: Record<string, TableCellData> = {};
  for (let r = 0; r < nextRows; r++) {
    const srcR = r < target ? r : r + 1;
    for (let c = 0; c < table.cols; c++) {
      const cell = { ...(table.cells[cellKey(srcR, c)] || { text: '' }) };
      delete cell.mergedInto;
      delete cell.rowSpan;
      delete cell.colSpan;
      cells[cellKey(r, c)] = cell;
    }
  }
  const baseHeights = normalizeFractions(table.rowHeights, table.rows);
  const remaining = baseHeights.filter((_, idx) => idx !== target);
  const total = remaining.reduce((a, b) => a + b, 0) || 1;
  return {
    ...table,
    rows: nextRows,
    rowHeights: remaining.map((v) => v / total),
    cells,
  };
}

export function addTableCol(table: StudioTableData, afterIndex = table.cols - 1): StudioTableData {
  const insertAt = Math.max(0, Math.min(table.cols, afterIndex + 1));
  const nextCols = table.cols + 1;
  const cells: Record<string, TableCellData> = {};
  for (let r = 0; r < table.rows; r++) {
    for (let c = 0; c < nextCols; c++) {
      if (c < insertAt) {
        cells[cellKey(r, c)] = table.cells[cellKey(r, c)] || { text: '' };
      } else if (c === insertAt) {
        const sample = table.cells[cellKey(r, Math.max(0, insertAt - 1))];
        cells[cellKey(r, c)] = {
          text: '',
          textColor: sample?.textColor,
          fontFamily: sample?.fontFamily,
          fontSize: sample?.fontSize,
          align: sample?.align,
        };
      } else {
        cells[cellKey(r, c)] = table.cells[cellKey(r, c - 1)] || { text: '' };
      }
    }
  }
  const baseWidths = normalizeFractions(table.colWidths, table.cols);
  const sampleW = baseWidths[Math.max(0, Math.min(table.cols - 1, insertAt - 1))] ?? 1 / Math.max(1, table.cols);
  const expanded = [...baseWidths.slice(0, insertAt), sampleW, ...baseWidths.slice(insertAt)];
  const total = expanded.reduce((a, b) => a + b, 0) || 1;
  return {
    ...table,
    cols: nextCols,
    colWidths: expanded.map((v) => v / total),
    cells,
  };
}

export function deleteTableCol(table: StudioTableData, colIndex: number): StudioTableData {
  if (table.cols <= 1) return table;
  const target = Math.max(0, Math.min(table.cols - 1, colIndex));
  const nextCols = table.cols - 1;
  const cells: Record<string, TableCellData> = {};
  for (let r = 0; r < table.rows; r++) {
    for (let c = 0; c < nextCols; c++) {
      const srcC = c < target ? c : c + 1;
      const cell = { ...(table.cells[cellKey(r, srcC)] || { text: '' }) };
      delete cell.mergedInto;
      delete cell.rowSpan;
      delete cell.colSpan;
      cells[cellKey(r, c)] = cell;
    }
  }
  const baseWidths = normalizeFractions(table.colWidths, table.cols);
  const remaining = baseWidths.filter((_, idx) => idx !== target);
  const total = remaining.reduce((a, b) => a + b, 0) || 1;
  return {
    ...table,
    cols: nextCols,
    colWidths: remaining.map((v) => v / total),
    cells,
  };
}

export function moveTableRow(table: StudioTableData, rowIndex: number, dir: -1 | 1): StudioTableData {
  const target = rowIndex + dir;
  if (target < 0 || target >= table.rows) return table;
  const cells = { ...table.cells };
  for (let c = 0; c < table.cols; c++) {
    const k1 = cellKey(rowIndex, c);
    const k2 = cellKey(target, c);
    const tmp = cells[k1] || { text: '' };
    cells[k1] = cells[k2] || { text: '' };
    cells[k2] = tmp;
  }
  const rowHeights = [...table.rowHeights];
  [rowHeights[rowIndex], rowHeights[target]] = [rowHeights[target], rowHeights[rowIndex]];
  return { ...table, cells, rowHeights };
}

export function moveTableCol(table: StudioTableData, colIndex: number, dir: -1 | 1): StudioTableData {
  const target = colIndex + dir;
  if (target < 0 || target >= table.cols) return table;
  const cells = { ...table.cells };
  for (let r = 0; r < table.rows; r++) {
    const k1 = cellKey(r, colIndex);
    const k2 = cellKey(r, target);
    const tmp = cells[k1] || { text: '' };
    cells[k1] = cells[k2] || { text: '' };
    cells[k2] = tmp;
  }
  const colWidths = [...table.colWidths];
  [colWidths[colIndex], colWidths[target]] = [colWidths[target], colWidths[colIndex]];
  return { ...table, cells, colWidths };
}

export function equalizeTableSizes(table: StudioTableData, axis: 'rows' | 'cols' | 'both' = 'both'): StudioTableData {
  return {
    ...table,
    rowHeights:
      axis === 'rows' || axis === 'both'
        ? Array.from({ length: table.rows }, () => 1 / table.rows)
        : table.rowHeights,
    colWidths:
      axis === 'cols' || axis === 'both'
        ? Array.from({ length: table.cols }, () => 1 / table.cols)
        : table.colWidths,
  };
}

export function mergeTableCells(
  table: StudioTableData,
  r1: number,
  c1: number,
  r2: number,
  c2: number
): StudioTableData {
  const minR = Math.max(0, Math.min(r1, r2));
  const maxR = Math.min(table.rows - 1, Math.max(r1, r2));
  const minC = Math.max(0, Math.min(c1, c2));
  const maxC = Math.min(table.cols - 1, Math.max(c1, c2));
  if (minR === maxR && minC === maxC) return table;

  const anchorKey = cellKey(minR, minC);
  const cells = { ...table.cells };
  const combinedTexts: string[] = [];

  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      const k = cellKey(r, c);
      const cell = cells[k];
      if (cell?.text?.trim()) combinedTexts.push(cell.text.trim());
      if (r === minR && c === minC) continue;
      cells[k] = {
        ...(cell || { text: '' }),
        text: '',
        colSpan: 1,
        rowSpan: 1,
        mergedInto: anchorKey,
      };
    }
  }

  cells[anchorKey] = {
    ...(cells[anchorKey] || { text: '' }),
    text: combinedTexts.join(' '),
    colSpan: maxC - minC + 1,
    rowSpan: maxR - minR + 1,
    mergedInto: undefined,
  };

  return { ...table, cells };
}

export function unmergeTableCells(table: StudioTableData, anchorRow: number, anchorCol: number): StudioTableData {
  const anchorKey = cellKey(anchorRow, anchorCol);
  const anchor = table.cells[anchorKey];
  if (!anchor || ((anchor.colSpan || 1) <= 1 && (anchor.rowSpan || 1) <= 1)) return table;

  const cells = { ...table.cells };
  for (const [k, cell] of Object.entries(cells)) {
    if (cell.mergedInto === anchorKey) {
      cells[k] = { ...cell, mergedInto: undefined, colSpan: 1, rowSpan: 1 };
    }
  }
  cells[anchorKey] = { ...anchor, colSpan: 1, rowSpan: 1 };
  return { ...table, cells };
}

/**
 * Produces a deterministic JSON signature of a studio project so identical saves
 * can be detected and duplicate records prevented. Strips ephemeral `blob:` URLs
 * and compares blob byte sizes/types instead.
 */
export function computeStudioSignature(name: string, state: StudioProjectState): string {
  const normalizedPages = state.pages.map((page) => ({
    id: page.id,
    title: page.title || '',
    background: page.background,
    // Per-page size override (Task 10). Undefined drops out of the JSON
    // signature, so projects without overrides sign exactly as before.
    width: page.width,
    height: page.height,
    unit: page.unit,
    hidden: Boolean(page.hidden),
    locked: Boolean(page.locked),
    notes: page.notes || '',
    durationSec: page.durationSec || 5,
    layers: page.layers.map((layer) => {
      const { src, originalSrc, blob, ...rest } = layer;
      return {
        ...rest,
        src: src && !src.startsWith('blob:') ? src : undefined,
        originalSrc: originalSrc && !originalSrc.startsWith('blob:') ? originalSrc : undefined,
        blobMeta: blob ? `${blob.size}:${blob.type}` : undefined,
      };
    }),
  }));

  return JSON.stringify({
    name: name.trim() || 'Untitled design',
    width: state.width,
    height: state.height,
    docMode: state.docMode || null,
    docContent: state.docContent || null,
    pageIndex: state.pageIndex,
    pages: normalizedPages,
    comments: state.comments || [],
  });
}
