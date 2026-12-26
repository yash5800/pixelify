import { resolveHfAssetUrl } from './studioAssetsCdn';
import type {
  Model3DColorAdjustments,
  Model3DDirectionalLight,
  Model3DFillSettings,
  Model3DLookSettings,
  Model3DMaterialOverride,
  Model3DMaterialPreset,
  Model3DNoiseSettings,
  Model3DNoiseType,
  Model3DSceneSettings,
  Model3DSurfaceMode,
  Model3DTextureRef,
} from './studioTypes';

/* -------------------------------------------------------------------------- */
/*  Material fill defaults (3dicons surface shader)                           */
/* -------------------------------------------------------------------------- */

export const DEFAULT_MODEL3D_NOISE: Model3DNoiseSettings = {
  type: 'clouds',
  detail: 4,
  contrast: 0.35,
  distortion: 0.3,
  seed: 0,
  relief: 0,
};

export const DEFAULT_MODEL3D_FILL: Model3DFillSettings = {
  type: 'solid',
  color2: '#53d8ef',
  angle: 0,
  scale: 1,
  gradientScale: 1,
  gradientOffset: 0,
  relief: 1,
  noise: { ...DEFAULT_MODEL3D_NOISE },
};

export const MODEL3D_NOISE_TYPES: Model3DNoiseType[] = [
  'clouds',
  'marble',
  'wood',
  'cells',
  'speckle',
  'pores',
];

export function normalizeFill(fill?: Partial<Model3DFillSettings> | null): Model3DFillSettings {
  const f = fill || {};
  const type: Model3DSurfaceMode =
    f.type === 'gradient' || f.type === 'noise' || f.type === 'texture' ? f.type : 'solid';
  const n = { ...DEFAULT_MODEL3D_NOISE, ...(f.noise || {}) };
  return {
    type,
    color2: f.color2 || DEFAULT_MODEL3D_FILL.color2,
    angle: Number.isFinite(f.angle) ? (f.angle as number) : 0,
    scale: clampNum(f.scale, 0.05, 12, 1),
    gradientScale: clampNum(f.gradientScale, 0.05, 3, 1),
    gradientOffset: clampNum(f.gradientOffset, -1, 1, 0),
    relief: clampNum(f.relief, 0, 2, 1),
    noise: {
      type: MODEL3D_NOISE_TYPES.includes(n.type) ? n.type : 'clouds',
      detail: Math.round(clampNum(n.detail, 1, 6, 4)),
      contrast: clampNum(n.contrast, 0, 1, 0.35),
      distortion: clampNum(n.distortion, 0, 1, 0.3),
      seed: clampNum(n.seed, 0, 999, 0),
      relief: clampNum(n.relief, 0, 2, 0),
    },
  };
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

/* -------------------------------------------------------------------------- */
/*  Texture surface library (site's public finishes)                          */
/* -------------------------------------------------------------------------- */

export interface SurfaceDef {
  id: string;
  label: string;
  roughness: number;
  metalness: number;
  relief: number;
  repeat: number;
  clearcoat: number;
}

export const MODEL3D_SURFACE_LIBRARY: SurfaceDef[] = [
  { id: 'wood092', label: 'Woodgrain', roughness: 1, metalness: 0, relief: 0.35, repeat: 1, clearcoat: 0.15 },
  { id: 'marble016', label: 'Black marble', roughness: 0.7, metalness: 0, relief: 0.12, repeat: 1, clearcoat: 0.35 },
  { id: 'concrete011', label: 'Concrete', roughness: 1, metalness: 0, relief: 0.55, repeat: 1.5, clearcoat: 0 },
  { id: 'fabric056', label: 'Tartan', roughness: 1, metalness: 0, relief: 0.45, repeat: 1.5, clearcoat: 0 },
  { id: 'leather008', label: 'Scaled leather', roughness: 0.9, metalness: 0, relief: 0.7, repeat: 1.5, clearcoat: 0.1 },
  { id: 'metal006', label: 'Scratched steel', roughness: 0.85, metalness: 1, relief: 0.15, repeat: 1, clearcoat: 0 },
  { id: 'sponge002', label: 'Natural sponge', roughness: 1, metalness: 0, relief: 0.65, repeat: 2, clearcoat: 0 },
  { id: 'cork001', label: 'Cork', roughness: 1, metalness: 0, relief: 0.4, repeat: 2, clearcoat: 0 },
  { id: 'fabric019', label: 'Woven fabric', roughness: 1, metalness: 0, relief: 0.4, repeat: 2.5, clearcoat: 0 },
  { id: 'fabric026', label: 'Ribbed fabric', roughness: 1, metalness: 0, relief: 0.35, repeat: 1.5, clearcoat: 0 },
  { id: 'fabric030', label: 'Grey canvas', roughness: 1, metalness: 0, relief: 0.4, repeat: 1, clearcoat: 0 },
  { id: 'fabric041', label: 'Fine weave', roughness: 1, metalness: 0, relief: 0.3, repeat: 1, clearcoat: 0 },
  { id: 'leather001', label: 'Brown leather', roughness: 0.85, metalness: 0, relief: 0.3, repeat: 1.5, clearcoat: 0.08 },
  { id: 'stylizedgrass', label: 'Stylized grass', roughness: 1, metalness: 0, relief: 0, repeat: 1, clearcoat: 0 },
  { id: 'grass005', label: 'Lawn grass', roughness: 1, metalness: 0, relief: 0.45, repeat: 1.5, clearcoat: 0 },
  { id: 'ground037', label: 'Mossy ground', roughness: 1, metalness: 0, relief: 0.55, repeat: 1, clearcoat: 0 },
  { id: 'ground030', label: 'Pebble ground', roughness: 1, metalness: 0, relief: 0.6, repeat: 1.5, clearcoat: 0 },
  { id: 'ice004', label: 'Cracked ice', roughness: 0.45, metalness: 0, relief: 0.18, repeat: 1, clearcoat: 0.5 },
  { id: 'metal032', label: 'Brushed metal', roughness: 0.75, metalness: 1, relief: 0.18, repeat: 1.5, clearcoat: 0 },
  { id: 'metal046b', label: 'Weathered metal', roughness: 1, metalness: 1, relief: 0.25, repeat: 1, clearcoat: 0 },
  { id: 'uvchecker', label: 'UV checker', roughness: 0.85, metalness: 0, relief: 0, repeat: 1, clearcoat: 0 },
  { id: 'ice003', label: 'Frozen lake', roughness: 0.4, metalness: 0, relief: 0.2, repeat: 1, clearcoat: 0.4 },
  { id: 'ice002', label: 'Ice floor', roughness: 0.55, metalness: 0, relief: 0.25, repeat: 1, clearcoat: 0.3 },
  { id: 'snow014', label: 'Fresh snow', roughness: 1, metalness: 0, relief: 0.4, repeat: 1.5, clearcoat: 0 },
  { id: 'woodfloor051', label: 'Light parquet', roughness: 0.85, metalness: 0, relief: 0.18, repeat: 1, clearcoat: 0.2 },
  { id: 'woodfloor064', label: 'Dark parquet', roughness: 0.8, metalness: 0, relief: 0.2, repeat: 1, clearcoat: 0.25 },
  { id: 'tiles139', label: 'Limestone tiles', roughness: 0.85, metalness: 0, relief: 0.25, repeat: 1.5, clearcoat: 0.1 },
  { id: 'pavingstones151', label: 'Cobblestone', roughness: 1, metalness: 0, relief: 0.6, repeat: 1, clearcoat: 0 },
  { id: 'concrete048', label: 'Smooth concrete', roughness: 1, metalness: 0, relief: 0.2, repeat: 1, clearcoat: 0 },
];

export function surfaceTextureRef(def: SurfaceDef): Model3DTextureRef {
  return {
    id: `surface:${def.id}`,
    name: def.label,
    url: resolveHfAssetUrl(`model3d/materials/${def.id}/color.webp`),
    surfaceUrl: resolveHfAssetUrl(`model3d/materials/${def.id}/surface.webp`),
  };
}

/* -------------------------------------------------------------------------- */
/*  Material preset library (3dicons)                                         */
/* -------------------------------------------------------------------------- */

export type MaterialPresetCategory =
  | 'Surface'
  | 'Metal'
  | 'Glass'
  | 'Texture'
  | 'Noise'
  | 'Gradient'
  | 'Emissive';

export interface MaterialPresetDef {
  id: Model3DMaterialPreset;
  label: string;
  category: MaterialPresetCategory;
  /** Default overrides applied when selecting this preset. */
  override: Omit<Model3DMaterialOverride, 'preset'>;
  /** CSS preview swatch for the preset tile. */
  swatch?: string;
  /** Optional texture image used for the tile sphere. */
  previewUrl?: string;
}

function surfacePreset(def: SurfaceDef): MaterialPresetDef {
  return {
    id: `surface-${def.id}`,
    label: def.label,
    category: 'Texture',
    previewUrl: resolveHfAssetUrl(`model3d/materials/${def.id}/color.webp`),
    swatch: 'linear-gradient(135deg, #d9d9d9, #8f8f8f)',
    override: {
      color: '#ffffff',
      roughness: def.roughness,
      metalness: def.metalness,
      clearcoat: def.clearcoat,
      texture: surfaceTextureRef(def),
      fill: {
        ...DEFAULT_MODEL3D_FILL,
        type: 'texture',
        scale: def.repeat,
        relief: def.relief,
      },
    },
  };
}

const GLASS_PRESETS: Array<{
  id: string;
  label: string;
  patch: Partial<Model3DMaterialOverride>;
}> = [
  {
    id: 'clear',
    label: 'Clear glass',
    patch: {
      roughness: 0.04,
      thickness: 0.38,
      attenuationColor: '#c9e2f5',
      attenuationDistance: 0.75,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      reflectivity: 0.92,
    },
  },
  {
    id: 'frosted',
    label: 'Frosted glass',
    patch: {
      roughness: 0.36,
      thickness: 0.45,
      attenuationColor: '#d7e3ee',
      attenuationDistance: 0.85,
      clearcoat: 0.45,
      reflectivity: 0.75,
    },
  },
  {
    id: 'smoke',
    label: 'Smoke glass',
    patch: { roughness: 0.09, attenuationColor: '#647080', attenuationDistance: 0.6 },
  },
  {
    id: 'amber',
    label: 'Amber glass',
    patch: { roughness: 0.08, attenuationColor: '#ec9b32', attenuationDistance: 0.45 },
  },
  {
    id: 'aqua',
    label: 'Aqua glass',
    patch: { roughness: 0.06, attenuationColor: '#40cfba', attenuationDistance: 0.5 },
  },
  { id: 'prism', label: 'Prism', patch: { roughness: 0.02, dispersion: 1 } },
];

function glassPreset(def: (typeof GLASS_PRESETS)[number]): MaterialPresetDef {
  return {
    id: `glass-${def.id}`,
    label: def.label,
    category: 'Glass',
    swatch: 'radial-gradient(circle at 35% 30%, #ffffff, rgba(210,236,255,0.6) 45%, rgba(140,190,240,0.35) 70%, #8ab4e8)',
    override: {
      color: '#ffffff',
      transmission: 1,
      opacity: 1,
      metalness: 0,
      thickness: 0.4,
      volumeSpace: 'model',
      ...def.patch,
    },
  };
}

function noisePreset(
  id: string,
  label: string,
  base: Omit<Partial<Model3DMaterialOverride>, 'fill'>,
  fill: Partial<Model3DFillSettings>,
  noise: Partial<Model3DNoiseSettings>,
  swatch: string
): MaterialPresetDef {
  return {
    id,
    label,
    category: 'Noise',
    swatch,
    override: {
      ...base,
      fill: {
        ...DEFAULT_MODEL3D_FILL,
        type: 'noise',
        ...fill,
        noise: { ...DEFAULT_MODEL3D_NOISE, ...noise },
      },
    },
  };
}

function gradientPreset(
  id: string,
  label: string,
  base: Omit<Partial<Model3DMaterialOverride>, 'fill'>,
  fill: Partial<Model3DFillSettings>,
  swatch: string
): MaterialPresetDef {
  return {
    id,
    label,
    category: 'Gradient',
    swatch,
    override: {
      ...base,
      fill: { ...DEFAULT_MODEL3D_FILL, type: 'gradient', ...fill },
    },
  };
}

const EXPLICIT_PRESETS: MaterialPresetDef[] = [
  // Surfaces
  {
    id: 'color',
    label: 'Color',
    category: 'Surface',
    swatch: 'radial-gradient(circle at 35% 30%, #9cc2ff, #4f8cff 60%, #2b5fd9)',
    override: { color: '#4f8cff', roughness: 0.45 },
  },
  {
    id: 'plastic',
    label: 'Plastic',
    category: 'Surface',
    swatch: 'radial-gradient(circle at 35% 30%, #8fc0ff, #287ef0 60%, #1454b8)',
    override: { color: '#287ef0', roughness: 0.27, clearcoat: 0.35, metalness: 0 },
  },
  {
    id: 'ceramic',
    label: 'Ceramic',
    category: 'Surface',
    swatch: 'radial-gradient(circle at 35% 30%, #ffffff, #f3f0e9 55%, #cfc9bd)',
    override: { color: '#f3f0e9', roughness: 0.22, clearcoat: 0.7, metalness: 0 },
  },
  {
    id: 'rubber',
    label: 'Rubber',
    category: 'Surface',
    swatch: 'radial-gradient(circle at 35% 30%, #59616b, #30353c 60%, #171a1e)',
    override: { color: '#30353c', roughness: 0.92, reflectivity: 0.22, metalness: 0 },
  },
  {
    id: 'clay',
    label: 'Clay',
    category: 'Surface',
    swatch: 'radial-gradient(circle at 35% 30%, #e4ecf3, #bfcbd6 60%, #96a3b0)',
    override: { color: '#bfcbd6', roughness: 0.95, reflectivity: 0.3, metalness: 0 },
  },
  // Emissive
  {
    id: 'glow',
    label: 'Glow',
    category: 'Emissive',
    swatch: 'radial-gradient(circle at 35% 30%, #b8fdff, #36e5ed 55%, #154449)',
    override: {
      color: '#154449',
      roughness: 0.4,
      emissive: '#36e5ed',
      emissiveColor: '#36e5ed',
      emissiveIntensity: 2.5,
    },
  },
  {
    id: 'tube-light',
    label: 'Tube light',
    category: 'Emissive',
    swatch: 'radial-gradient(circle at 35% 30%, #ffffff, #fff3d6 55%, #d9cba8)',
    override: {
      color: '#f7f5ef',
      roughness: 0.28,
      emissive: '#fff3d6',
      emissiveColor: '#fff3d6',
      emissiveIntensity: 4,
    },
  },
  {
    id: 'neon',
    label: 'Neon',
    category: 'Emissive',
    swatch: 'radial-gradient(circle at 35% 30%, #ff9fc4, #ff387d 55%, #5b1539)',
    override: {
      color: '#5b1539',
      roughness: 0.3,
      emissive: '#ff387d',
      emissiveColor: '#ff387d',
      emissiveIntensity: 3,
    },
  },
  // Metals
  {
    id: 'gold',
    label: 'Gold',
    category: 'Metal',
    swatch: 'radial-gradient(circle at 35% 30%, #fff3c4, #e8b85c 55%, #8f6218)',
    override: { color: '#e8b85c', metalness: 1, roughness: 0.22 },
  },
  {
    id: 'chrome',
    label: 'Chrome',
    category: 'Metal',
    swatch: 'radial-gradient(circle at 35% 30%, #ffffff, #e4e9ef 45%, #8994a3 75%, #dfe5ec)',
    override: { color: '#e4e9ef', metalness: 1, roughness: 0.09 },
  },
  {
    id: 'steel',
    label: 'Steel',
    category: 'Metal',
    swatch: 'radial-gradient(circle at 35% 30%, #eef2f6, #aab5c2 55%, #5c6877)',
    override: { color: '#aab5c2', metalness: 1, roughness: 0.42 },
  },
  {
    id: 'copper',
    label: 'Copper',
    category: 'Metal',
    swatch: 'radial-gradient(circle at 35% 30%, #ffd6bd, #d38b65 55%, #82452a)',
    override: { color: '#d38b65', metalness: 1, roughness: 0.28 },
  },
  // Noise presets
  noisePreset(
    'oak',
    'Oak',
    { color: '#c79659', roughness: 0.62 },
    { color2: '#73502c', angle: 0, scale: 1 },
    { type: 'wood', detail: 4, contrast: 0.2, distortion: 0.25, seed: 0, relief: 0.15 },
    'linear-gradient(135deg, #d3a467, #73502c)'
  ),
  noisePreset(
    'walnut',
    'Walnut',
    { color: '#794c31', roughness: 0.48, clearcoat: 0.15 },
    { color2: '#382317', angle: 0, scale: 1.3 },
    { type: 'wood', detail: 4, contrast: 0.3, distortion: 0.35, seed: 7, relief: 0.1 },
    'linear-gradient(135deg, #8c5a3c, #382317)'
  ),
  noisePreset(
    'marble-swirl',
    'White marble',
    { color: '#f2f1ee', roughness: 0.18, clearcoat: 0.6 },
    { color2: '#8f939b', angle: 35, scale: 0.8 },
    { type: 'marble', detail: 5, contrast: 0.75, distortion: 0.55, seed: 3, relief: 0 },
    'linear-gradient(135deg, #ffffff, #c2c5cb 50%, #8f939b)'
  ),
  noisePreset(
    'granite',
    'Granite',
    { color: '#d9d6d1', roughness: 0.55, clearcoat: 0.3 },
    { color2: '#3b3a3d', angle: 0, scale: 1.4 },
    { type: 'speckle', detail: 3, contrast: 0.85, distortion: 0.1, seed: 11, relief: 0.2 },
    'linear-gradient(135deg, #dedbd6, #6f6d70)'
  ),
  noisePreset(
    'terrazzo',
    'Terrazzo',
    { color: '#efe9e1', roughness: 0.4, clearcoat: 0.4 },
    { color2: '#c86b4f', angle: 0, scale: 1.6 },
    { type: 'cells', detail: 2, contrast: 0.9, distortion: 0.2, seed: 5, relief: 0.25 },
    'linear-gradient(135deg, #f5efe8, #d79580 55%, #c86b4f)'
  ),
  noisePreset(
    'cloud',
    'Cloud',
    { color: '#f4f0ff', roughness: 0.6 },
    { color2: '#a8b8ff', angle: 0, scale: 0.9 },
    { type: 'clouds', detail: 5, contrast: 0.3, distortion: 0.5, seed: 2, relief: 0 },
    'linear-gradient(135deg, #ffffff, #a8b8ff)'
  ),
  noisePreset(
    'sponge',
    'Soft sponge',
    { color: '#f3cb64', roughness: 0.9, reflectivity: 0.25 },
    { color2: '#a27c28', scale: 2.8 },
    { type: 'pores', detail: 3, contrast: 0.35, distortion: 0.4, seed: 8, relief: 0.5 },
    'radial-gradient(circle at 35% 30%, #ffe599, #d9b046 55%, #8a6a20)'
  ),
  noisePreset(
    'foam',
    'Foam',
    { color: '#e5e5df', roughness: 0.9, reflectivity: 0.25 },
    { color2: '#b1b7b2', scale: 4.5 },
    { type: 'pores', detail: 3, contrast: 0.25, distortion: 0.15, seed: 3, relief: 0.35 },
    'radial-gradient(circle at 35% 30%, #ffffff, #cfd4cf 60%, #9aa19b)'
  ),
  noisePreset(
    'pumice',
    'Pumice',
    { color: '#b8afa3', roughness: 0.9, reflectivity: 0.25 },
    { color2: '#625e58', scale: 3.5 },
    { type: 'speckle', detail: 4, contrast: 0.7, distortion: 0.25, seed: 9, relief: 0.5 },
    'linear-gradient(135deg, #c8bfb4, #77726b)'
  ),
  noisePreset(
    'speckled-clay',
    'Speckled clay',
    { color: '#e6c4aa', roughness: 0.9, reflectivity: 0.25 },
    { color2: '#9b6a50', scale: 2.4 },
    { type: 'speckle', detail: 4, contrast: 0.65, distortion: 0.15, seed: 5, relief: 0.2 },
    'linear-gradient(135deg, #f1d3bd, #b28268)'
  ),
  noisePreset(
    'moss',
    'Moss',
    { color: '#79964a', roughness: 0.9, reflectivity: 0.25 },
    { color2: '#304627', scale: 3 },
    { type: 'clouds', detail: 6, contrast: 0.55, distortion: 0.65, seed: 6, relief: 0.45 },
    'linear-gradient(135deg, #93b05f, #304627)'
  ),
  noisePreset(
    'velvet-grain',
    'Velvet grain',
    { color: '#8e526a', roughness: 0.9, reflectivity: 0.25 },
    { color2: '#412336', scale: 6 },
    { type: 'clouds', detail: 5, contrast: 0.25, distortion: 0.2, seed: 14, relief: 0.12 },
    'linear-gradient(135deg, #a56b82, #412336)'
  ),
  // Gradient presets
  gradientPreset(
    'ocean',
    'Ocean',
    { color: '#1460e8', roughness: 0.32, clearcoat: 0.25 },
    { color2: '#5ce4d5', angle: 0, scale: 1 },
    'linear-gradient(135deg, #1460e8, #5ce4d5)'
  ),
  gradientPreset(
    'citrus',
    'Citrus',
    { color: '#f45c32', roughness: 0.36 },
    { color2: '#f5df66', angle: 0, scale: 1 },
    'linear-gradient(135deg, #f45c32, #f5df66)'
  ),
  gradientPreset(
    'rose',
    'Rose',
    { color: '#c92961', roughness: 0.3, clearcoat: 0.3 },
    { color2: '#ffc2b4', angle: 45, scale: 1 },
    'linear-gradient(135deg, #c92961, #ffc2b4)'
  ),
  gradientPreset(
    'mint',
    'Mint',
    { color: '#087d69', roughness: 0.4 },
    { color2: '#d1f2a1', angle: 0, scale: 1 },
    'linear-gradient(135deg, #087d69, #d1f2a1)'
  ),
  gradientPreset(
    'aurora',
    'Aurora',
    { color: '#7549db', roughness: 0.28, clearcoat: 0.35 },
    { color2: '#5aefd0', angle: 35, gradientScale: 0.85 },
    'linear-gradient(135deg, #7549db, #5aefd0)'
  ),
  gradientPreset(
    'peach',
    'Peach',
    { color: '#ee8b70', roughness: 0.45, clearcoat: 0.15 },
    { color2: '#ffe1ac', angle: -25, gradientScale: 0.85 },
    'linear-gradient(135deg, #ee8b70, #ffe1ac)'
  ),
  gradientPreset(
    'berry',
    'Berry',
    { color: '#511b91', roughness: 0.3, clearcoat: 0.3 },
    { color2: '#f475bb', angle: 30, gradientScale: 0.85 },
    'linear-gradient(135deg, #511b91, #f475bb)'
  ),
  gradientPreset(
    'lagoon',
    'Lagoon',
    { color: '#083b83', roughness: 0.3, clearcoat: 0.25 },
    { color2: '#73dfdc', angle: -35, gradientScale: 0.85 },
    'linear-gradient(135deg, #083b83, #73dfdc)'
  ),
  gradientPreset(
    'sunrise',
    'Sunrise',
    { color: '#f081b4', roughness: 0.4, clearcoat: 0.2 },
    { color2: '#ffe28b', angle: 20, gradientScale: 0.85 },
    'linear-gradient(135deg, #f081b4, #ffe28b)'
  ),
  gradientPreset(
    'ice',
    'Ice blue',
    { color: '#6d91cd', roughness: 0.22, clearcoat: 0.45 },
    { color2: '#e6f6ff', angle: 0, gradientScale: 0.85 },
    'linear-gradient(135deg, #6d91cd, #e6f6ff)'
  ),
  gradientPreset(
    'lavender',
    'Lavender',
    { color: '#a28ad0', roughness: 0.55, clearcoat: 0.1 },
    { color2: '#edcfe9', angle: 55, gradientScale: 0.85 },
    'linear-gradient(135deg, #a28ad0, #edcfe9)'
  ),
  gradientPreset(
    'ember',
    'Ember',
    { color: '#762e45', roughness: 0.32, clearcoat: 0.25 },
    { color2: '#f8ae57', angle: -15, gradientScale: 0.85 },
    'linear-gradient(135deg, #762e45, #f8ae57)'
  ),
];

export const MODEL3D_PRESET_LIBRARY: MaterialPresetDef[] = [
  ...MODEL3D_SURFACE_LIBRARY.map(surfacePreset),
  ...GLASS_PRESETS.map(glassPreset),
  ...EXPLICIT_PRESETS,
];

export const MODEL3D_QUICK_PRESET_IDS: string[] = [
  'copper',
  'gold',
  'chrome',
  'glass-clear',
  'glass-frosted',
  'surface-wood092',
  'surface-marble016',
  'surface-leather008',
  'clay',
  'ceramic',
  'plastic',
];

export const MODEL3D_PRESET_CATEGORIES: Array<{ id: string; label: string; match: MaterialPresetCategory[] }> = [
  { id: 'all', label: 'All', match: [] },
  { id: 'metal', label: 'Metal', match: ['Metal'] },
  { id: 'glass', label: 'Glass', match: ['Glass'] },
  { id: 'texture', label: 'Textured', match: ['Texture'] },
  { id: 'noise', label: 'Noise', match: ['Noise'] },
  { id: 'gradient', label: 'Gradient', match: ['Gradient'] },
  { id: 'solid', label: 'Solid', match: ['Surface'] },
  { id: 'emissive', label: 'Glow', match: ['Emissive'] },
];

export function getLibraryPreset(id: string | undefined | null): MaterialPresetDef | undefined {
  if (!id) return undefined;
  return MODEL3D_PRESET_LIBRARY.find((p) => p.id === id);
}

/**
 * Legacy preset definitions kept for previous saved projects & getPresetDef().
 */
export const MODEL3D_MATERIAL_PRESETS: MaterialPresetDef[] = [
  {
    id: 'original',
    label: 'Original',
    category: 'Surface',
    swatch: 'linear-gradient(135deg, #923bda 0%, #38bdf8 100%)',
    override: {},
  },
  {
    id: 'plastic',
    label: 'Plastic',
    category: 'Surface',
    swatch: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
    override: { roughness: 0.28, metalness: 0, clearcoat: 0.65 },
  },
  {
    id: 'ceramic',
    label: 'Ceramic',
    category: 'Surface',
    swatch: 'linear-gradient(135deg, #f8fafc 0%, #cbd5e1 100%)',
    override: { color: '#e5e7eb', roughness: 0.14, metalness: 0, clearcoat: 1 },
  },
  {
    id: 'clay',
    label: 'Clay',
    category: 'Surface',
    swatch: 'linear-gradient(135deg, #d6d3d1 0%, #a8a29e 100%)',
    override: { color: '#b9bec8', roughness: 0.88, metalness: 0 },
  },
  {
    id: 'chrome',
    label: 'Chrome',
    category: 'Metal',
    swatch: 'linear-gradient(135deg, #f8fafc 0%, #64748b 50%, #e2e8f0 100%)',
    override: { color: '#d8dde6', roughness: 0.08, metalness: 1, clearcoat: 0.2 },
  },
  {
    id: 'gold',
    label: 'Gold',
    category: 'Metal',
    swatch: 'linear-gradient(135deg, #fef08a 0%, #ca8a04 100%)',
    override: { color: '#e9b949', roughness: 0.2, metalness: 0.96, clearcoat: 0.25 },
  },
  {
    id: 'copper',
    label: 'Copper',
    category: 'Metal',
    swatch: 'linear-gradient(135deg, #fdba74 0%, #b45309 100%)',
    override: { color: '#c8754a', roughness: 0.26, metalness: 0.92, clearcoat: 0.15 },
  },
  {
    id: 'glass',
    label: 'Glass',
    category: 'Glass',
    swatch: 'linear-gradient(135deg, rgba(186,230,253,0.9) 0%, rgba(125,211,252,0.4) 100%)',
    override: { color: '#cfefff', roughness: 0.06, metalness: 0, transmission: 1, thickness: 0.4, volumeSpace: 'model' },
  },
  {
    id: 'gradient',
    label: 'Gradient',
    category: 'Gradient',
    swatch: 'linear-gradient(135deg, #4f46e5 0%, #ec4899 52%, #38bdf8 100%)',
    override: {
      roughness: 0.28,
      metalness: 0.12,
      clearcoat: 0.4,
      fill: { ...DEFAULT_MODEL3D_FILL, type: 'gradient', color2: '#ec4899' },
    },
  },
];

export function getPresetDef(id?: Model3DMaterialPreset | string): MaterialPresetDef {
  const lib = getLibraryPreset(id);
  if (lib) return lib;
  const legacy = MODEL3D_MATERIAL_PRESETS.find((p) => p.id === id);
  if (legacy) return legacy;
  if (id === 'metallic') return MODEL3D_MATERIAL_PRESETS.find((p) => p.id === 'chrome')!;
  return MODEL3D_MATERIAL_PRESETS[0];
}

/** Legacy preset fallback settings used while resolving old saved overrides. */
export function legacyPresetSettings(id?: string): Partial<Model3DMaterialOverride> | null {
  if (!id || id === 'original') return null;
  const lib = getLibraryPreset(id);
  if (lib) return lib.override;
  if (id === 'metallic') return getPresetDef('chrome').override;
  const legacy = MODEL3D_MATERIAL_PRESETS.find((p) => p.id === id);
  return legacy ? legacy.override : null;
}

/* -------------------------------------------------------------------------- */
/*  Environments (31 studio / urban / sky / abstract HDRIs)                   */
/* -------------------------------------------------------------------------- */

const DREI_HDR: Record<string, string> = {
  studio: 'studio_small_03_1k.hdr',
  lobby: 'st_fagans_interior_1k.hdr',
  warehouse: 'empty_warehouse_01_1k.hdr',
  apartment: 'lebombo_1k.hdr',
  city: 'potsdamer_platz_1k.hdr',
  park: 'rooitou_park_1k.hdr',
  dawn: 'kiara_1_dawn_1k.hdr',
  sunset: 'venice_sunset_1k.hdr',
  night: 'dikhololo_night_1k.hdr',
  forest: 'forest_slope_1k.hdr',
};

export interface EnvPresetDef {
  id: string;
  label: string;
  category: 'studio' | 'urban' | 'sky' | 'abstract';
  hdr: string;
}

export const MODEL3D_ENV_PRESETS: EnvPresetDef[] = (
  [
  { id: 'studio-basic', label: 'Basic studio', category: 'studio', hdr: DREI_HDR.studio },
  { id: 'studio-soft', label: 'Soft studio', category: 'studio', hdr: DREI_HDR.lobby },
  { id: 'studio-contrast', label: 'Contrast studio', category: 'studio', hdr: DREI_HDR.warehouse },
  { id: 'studio-warm', label: 'Warm studio', category: 'studio', hdr: DREI_HDR.apartment },
  { id: 'studio-octabox', label: 'Octabox studio', category: 'studio', hdr: 'studio_small_08_1k.hdr' },
  { id: 'studio-sculpt', label: 'Sculpt studio', category: 'studio', hdr: 'studio_small_09_1k.hdr' },
  { id: 'studio-colorful', label: 'Colorful studio', category: 'studio', hdr: 'colorful_studio_1k.hdr' },
  { id: 'studio-neon', label: 'Neon studio', category: 'studio', hdr: 'neon_photostudio_1k.hdr' },
  { id: 'city-day', label: 'City day', category: 'urban', hdr: DREI_HDR.city },
  { id: 'city-street', label: 'City street', category: 'urban', hdr: DREI_HDR.city },
  { id: 'lobby-day', label: 'Lobby', category: 'urban', hdr: DREI_HDR.lobby },
  { id: 'apartment', label: 'Apartment', category: 'urban', hdr: DREI_HDR.apartment },
  { id: 'sky-clear', label: 'Clear sky', category: 'sky', hdr: DREI_HDR.park },
  { id: 'sky-cloudy', label: 'Cloudy', category: 'sky', hdr: DREI_HDR.warehouse },
  { id: 'dawn', label: 'Dawn', category: 'sky', hdr: DREI_HDR.dawn },
  { id: 'sunset', label: 'Sunset', category: 'sky', hdr: DREI_HDR.sunset },
  { id: 'night', label: 'Night', category: 'sky', hdr: DREI_HDR.night },
  { id: 'park', label: 'Park', category: 'sky', hdr: DREI_HDR.park },
  { id: 'forest', label: 'Forest', category: 'sky', hdr: DREI_HDR.forest },
  { id: 'horizon-dusk', label: 'Horizon dusk', category: 'sky', hdr: DREI_HDR.sunset },
  { id: 'sky-fire', label: 'Fiery sunset', category: 'sky', hdr: 'the_sky_is_on_fire_1k.hdr' },
  { id: 'sky-qwantani', label: 'Pastel sunset', category: 'sky', hdr: 'qwantani_sunset_puresky_1k.hdr' },
  { id: 'sky-kloppenheim', label: 'Cloud sunrise', category: 'sky', hdr: 'kloppenheim_06_puresky_1k.hdr' },
  { id: 'abstract-neon-rim', label: 'Neon rim', category: 'abstract', hdr: 'abstract-neon-rim.hdr' },
  { id: 'abstract-ember-rim', label: 'Ember rim', category: 'abstract', hdr: 'abstract-ember-rim.hdr' },
  { id: 'abstract-ice-rim', label: 'Ice rim', category: 'abstract', hdr: 'abstract-ice-rim.hdr' },
  { id: 'abstract-silver-rim', label: 'Silver rim', category: 'abstract', hdr: 'abstract-silver-rim.hdr' },
  { id: 'abstract-blue', label: 'Abstract blue', category: 'abstract', hdr: 'abstract-blue.hdr' },
  { id: 'abstract-pink', label: 'Abstract pink', category: 'abstract', hdr: 'abstract-pink.hdr' },
  { id: 'abstract-violet', label: 'Abstract violet', category: 'abstract', hdr: 'abstract-violet.hdr' },
  { id: 'abstract-mint', label: 'Abstract mint', category: 'abstract', hdr: 'abstract-mint.hdr' },
  ] as Array<Omit<EnvPresetDef, 'hdr'> & { hdr: string }>
).map((e) => ({ ...e, hdr: resolveHfAssetUrl(`model3d/environments/${e.hdr}`) }));

export const MODEL3D_QUICK_ENV_IDS = [
  'studio-basic',
  'studio-soft',
  'studio-contrast',
  'studio-warm',
  'studio-octabox',
  'studio-sculpt',
];

export function getEnvPreset(id?: string): EnvPresetDef {
  return MODEL3D_ENV_PRESETS.find((e) => e.id === id) || MODEL3D_ENV_PRESETS[0];
}

export const MODEL3D_BACKGROUND_SWATCHES: Array<{ name: string; hex: string }> = [
  { name: 'Mist grey', hex: '#ECECEC' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Paper', hex: '#F4F1EA' },
  { name: 'Stone', hex: '#D6D3CE' },
  { name: 'Ink', hex: '#14161A' },
  { name: 'Electric blue', hex: '#2F6BFF' },
  { name: 'Violet', hex: '#8B5CF6' },
  { name: 'Coral', hex: '#FF6B6B' },
  { name: 'Sunflower', hex: '#FFD43B' },
  { name: 'Mint', hex: '#63E6BE' },
];

/* -------------------------------------------------------------------------- */
/*  Look presets & post-processing defaults                                   */
/* -------------------------------------------------------------------------- */

export const DEFAULT_MODEL3D_COLOR_ADJUSTMENTS: Model3DColorAdjustments = {
  enabled: true,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  vibrance: 0,
  warmth: 0,
  tint: 0,
};

export const MODEL3D_COLOR_CONTROLS: Array<{
  key: Exclude<keyof Model3DColorAdjustments, 'enabled'>;
  label: string;
}> = [
  { key: 'brightness', label: 'Brightness' },
  { key: 'contrast', label: 'Contrast' },
  { key: 'saturation', label: 'Saturation' },
  { key: 'vibrance', label: 'Vibrance' },
  { key: 'warmth', label: 'Warmth' },
  { key: 'tint', label: 'Tint' },
];

export function normalizeColorAdjustments(
  e?: Partial<Model3DColorAdjustments> | null
): Model3DColorAdjustments {
  const out: Model3DColorAdjustments = {
    enabled: e?.enabled ?? true,
    brightness: 0,
    contrast: 0,
    saturation: 0,
    vibrance: 0,
    warmth: 0,
    tint: 0,
  };
  for (const { key } of MODEL3D_COLOR_CONTROLS) {
    const v = e?.[key];
    out[key] = typeof v === 'number' && Number.isFinite(v) ? Math.max(-100, Math.min(100, v)) : 0;
  }
  return out;
}

export function hasColorAdjustments(e: Model3DColorAdjustments): boolean {
  return e.enabled && MODEL3D_COLOR_CONTROLS.some(({ key }) => e[key] !== 0);
}

/** Color adjustments are stored normalized (-1..1) by the shader. */
export const DEFAULT_MODEL3D_LOOK: Required<Omit<Model3DLookSettings, 'preset'>> & {
  preset: string;
  colorAdjustments: Model3DColorAdjustments;
} = {
  preset: 'studio',
  bloom: false,
  bloomStrength: 0.8,
  bloomRadius: 0.5,
  bloomThreshold: 0.8,
  bloomTint: '#ffffff',
  pixelSize: 8,
  pixelLevels: 5,
  pixelDither: 0.5,
  risoShadow: '#2b3a8c',
  risoLight: '#ff5e7e',
  grain: 0.35,
  misregister: 1.5,
  paperColor: '#f6f1e7',
  wireframeSurface: true,
  lineFill: 0.12,
  lineBackground: 'scene',
  hatchSpacing: 5,
  hatchAngle: 45,
  sketchColor: 0.2,
  holoIntensity: 0.7,
  holoHue: 0,
  holoScale: 2,
  holoEdge: 0.35,
  colorAdjustments: { ...DEFAULT_MODEL3D_COLOR_ADJUSTMENTS },
  dotSize: 4.7,
  dotSpacing: 6,
  dotAngle: 30,
  dotColor: '#242033',
  inkColor: '#090b13',
  bands: 4,
  outline: 1,
  dots: 0,
};

export interface LookPresetDef {
  id: string;
  name: string;
  description: string;
  locked?: boolean;
  settings: Partial<Model3DLookSettings> & { preset: string };
}

const baseLook = (): Partial<Model3DLookSettings> => ({
  bloom: false,
  bloomStrength: 0.8,
  bloomRadius: 0.5,
  bloomThreshold: 0.8,
  bloomTint: '#ffffff',
  pixelSize: 8,
  pixelLevels: 5,
  pixelDither: 0.5,
  risoShadow: '#2b3a8c',
  risoLight: '#ff5e7e',
  grain: 0.35,
  misregister: 1.5,
  paperColor: '#f6f1e7',
  wireframeSurface: true,
  lineFill: 0.12,
  lineBackground: 'scene',
  hatchSpacing: 5,
  hatchAngle: 45,
  sketchColor: 0.2,
  holoIntensity: 0.7,
  holoHue: 0,
  holoScale: 2,
  holoEdge: 0.35,
  dotSize: 4.7,
  dotSpacing: 6,
  dotAngle: 30,
  dotColor: '#242033',
  inkColor: '#090b13',
});

export const MODEL3D_LOOK_PRESETS: LookPresetDef[] = [
  {
    id: 'studio',
    name: 'Studio',
    description: 'Original materials and lighting',
    settings: { ...baseLook(), preset: 'studio', bands: 4, outline: 1, dots: 0 },
  },
  {
    id: 'toon',
    name: 'Toon',
    description: 'Shaded color bands and ink edges',
    settings: { ...baseLook(), preset: 'toon', bands: 4, outline: 1.2, dots: 0 },
  },
  {
    id: 'comic',
    name: 'Comic Print',
    description: 'Ink, shadow dots and offset color',
    settings: { ...baseLook(), preset: 'comic', bands: 5, outline: 1.5, dots: 0.65 },
  },
  {
    id: 'soft-glow',
    name: 'Soft Glow',
    description: 'Soft light around bright surfaces',
    settings: {
      ...baseLook(),
      preset: 'soft-glow',
      bands: 4,
      outline: 0,
      dots: 0,
      bloom: true,
      bloomStrength: 0.65,
      bloomRadius: 0.85,
      bloomThreshold: 0.6,
      bloomTint: '#fff1de',
    },
  },
  {
    id: 'neon',
    name: 'Neon',
    description: 'Vivid halos for luminous materials',
    settings: {
      ...baseLook(),
      preset: 'neon',
      bands: 4,
      outline: 0,
      dots: 0,
      bloom: true,
      bloomStrength: 1.6,
      bloomRadius: 0.4,
      bloomThreshold: 1,
      bloomTint: '#b1f4ff',
    },
  },
  {
    id: 'pixel',
    name: 'Pixel',
    description: 'Chunky pixels, a limited palette and retro dithering',
    settings: { ...baseLook(), preset: 'pixel', bands: 4, outline: 1, dots: 0, inkColor: '#16161d' },
  },
  {
    id: 'riso',
    name: 'Riso',
    description: 'Two inks on paper with grain and misregistration',
    settings: { ...baseLook(), preset: 'riso', bands: 4, outline: 0, dots: 0 },
  },
  {
    id: 'line-art',
    name: 'Line Art',
    description: 'Clean edge and crease lines, fill faded out',
    settings: {
      ...baseLook(),
      preset: 'line-art',
      bands: 4,
      outline: 1.2,
      dots: 0,
      inkColor: '#18181b',
    },
  },
  {
    id: 'sketch',
    name: 'Sketch',
    description: 'Pencil hatching and outlines on paper',
    settings: { ...baseLook(), preset: 'sketch', bands: 4, outline: 1, dots: 0, inkColor: '#2a2a30' },
  },
  {
    id: 'holographic',
    name: 'Holographic',
    description: 'Rainbow foil that shifts across the surface',
    settings: { ...baseLook(), preset: 'holographic', bands: 4, outline: 0, dots: 0 },
  },
  {
    id: 'wireframe',
    name: 'Wireframe',
    description: 'Original mesh triangle edges',
    settings: { ...baseLook(), preset: 'wireframe', bands: 4, outline: 0, dots: 0, inkColor: '#24242b' },
  },
];

export const MODEL3D_STYLE_MODE: Record<string, number> = {
  toon: 1,
  comic: 2,
  pixel: 3,
  riso: 4,
  'line-art': 5,
  sketch: 6,
  holographic: 7,
};

/** Resolve look preset + overrides into a complete settings object. */
export function resolveLookSettings(
  lookId?: string,
  overrides?: Model3DLookSettings | null,
  legacyWireframeSurface?: boolean
): Required<Omit<Model3DLookSettings, 'preset' | 'colorAdjustments'>> & {
  preset: string;
  colorAdjustments: Model3DColorAdjustments;
} {
  const id = overrides?.preset || lookId || 'studio';
  const def = MODEL3D_LOOK_PRESETS.find((p) => p.id === id);
  const base = def ? def.settings : MODEL3D_LOOK_PRESETS[0].settings;
  const merged = {
    ...DEFAULT_MODEL3D_LOOK,
    ...base,
    ...(overrides || {}),
    preset: overrides?.preset || id,
    colorAdjustments: normalizeColorAdjustments(
      overrides?.colorAdjustments ?? DEFAULT_MODEL3D_COLOR_ADJUSTMENTS
    ),
  };
  if (
    legacyWireframeSurface === false &&
    id === 'wireframe' &&
    (!overrides || overrides.wireframeSurface === undefined)
  ) {
    merged.wireframeSurface = false;
  }
  return merged;
}

/* -------------------------------------------------------------------------- */
/*  Scene defaults                                                            */
/* -------------------------------------------------------------------------- */

export const DEFAULT_MODEL3D_DIRECTIONAL: Model3DDirectionalLight = {
  enabled: false,
  color: '#ffffff',
  intensity: 1.5,
  pad: { x: 0.35, y: 0.45 },
};

export const DEFAULT_MODEL3D_SCENE: Model3DSceneSettings = {
  cameraType: 'perspective',
  envPreset: 'studio-basic',
  envIntensity: 1,
  envRotationDeg: 0,
  exposure: 0,
  keyLightEnabled: undefined,
  directional: { ...DEFAULT_MODEL3D_DIRECTIONAL, pad: { ...DEFAULT_MODEL3D_DIRECTIONAL.pad } },
  backgroundColor: 'transparent',
  contactShadow: true,
  previewQuality: 'high',
  look: 'studio',
  lookSettings: undefined,
};

export const MODEL3D_ANGLE_PRESETS = [
  { id: 'front', label: 'Front', yawDeg: 0, pitchDeg: 0, rollDeg: 0 },
  { id: 'iso', label: 'Iso', yawDeg: 45, pitchDeg: 32, rollDeg: 0 },
  { id: 'dynamic', label: 'Dynamic', yawDeg: 29, pitchDeg: 17, rollDeg: 0 },
] as const;

export function resolveModel3DScene(scene?: Model3DSceneSettings | null): Required<
  Pick<
    Model3DSceneSettings,
    | 'cameraType'
    | 'envPreset'
    | 'envIntensity'
    | 'envRotationDeg'
    | 'exposure'
    | 'contactShadow'
    | 'previewQuality'
    | 'look'
  >
> & {
  directional: Model3DDirectionalLight;
  backgroundColor: string;
  customEnvUrl?: string;
  lookSettings?: Model3DLookSettings;
  keyLightEnabled: boolean;
} {
  const s = scene || {};
  const directional: Model3DDirectionalLight = {
    ...DEFAULT_MODEL3D_DIRECTIONAL,
    ...(s.directional || {}),
    pad: {
      ...DEFAULT_MODEL3D_DIRECTIONAL.pad,
      ...(s.directional?.pad || {}),
    },
  };
  // Legacy keyLightEnabled flag maps onto the directional light switch.
  if (s.directional?.enabled === undefined && s.keyLightEnabled !== undefined) {
    directional.enabled = s.keyLightEnabled;
  }
  return {
    cameraType: s.cameraType || 'perspective',
    envPreset: s.envPreset || 'studio-basic',
    envIntensity: s.envIntensity ?? 1,
    envRotationDeg: s.envRotationDeg ?? 0,
    customEnvUrl: s.customEnvUrl,
    exposure: s.exposure ?? 0,
    contactShadow: s.contactShadow !== false,
    previewQuality: s.previewQuality || 'high',
    look: s.look || s.lookSettings?.preset || 'studio',
    lookSettings: s.lookSettings,
    backgroundColor: s.backgroundColor ?? 'transparent',
    directional,
    keyLightEnabled: directional.enabled,
  };
}
