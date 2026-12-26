import {
  DEFAULT_MODEL3D_FILL,
  getLibraryPreset,
  legacyPresetSettings,
  normalizeFill,
} from './model3dPresets';
import type {
  Model3DFillSettings,
  Model3DMaterialOverride,
  Model3DNoiseSettings,
  Model3DTextureRef,
  StudioModel3DSpec,
} from './studioTypes';

export interface EffectiveLayerSettings {
  preset?: string;
  color: string;
  roughness: number;
  metalness: number;
  reflectivity: number;
  emissive: string;
  emissiveIntensity: number;
  clearcoat: number;
  clearcoatRoughness: number;
  iridescence: number;
  transmission: number;
  opacity: number;
  thickness: number;
  volumeSpace: 'local' | 'model';
  attenuationColor: string;
  attenuationDistance: number;
  dispersion: number;
  fill: Model3DFillSettings;
  texture: Model3DTextureRef | null;
}

function mergeFill(
  base: Model3DFillSettings,
  patch?: Model3DMaterialOverride['fill']
): Model3DFillSettings {
  if (!patch) return normalizeFill(base);
  const mergedNoise: Model3DNoiseSettings = {
    ...base.noise,
    ...(patch.noise || {}),
  };
  return normalizeFill({
    ...base,
    ...patch,
    noise: mergedNoise,
  });
}

export function resolveEffectiveLayer(
  layerName: string,
  override: Model3DMaterialOverride | undefined,
  spec: StudioModel3DSpec,
  base?: Partial<EffectiveLayerSettings>
): EffectiveLayerSettings {
  const fallbackHex = base?.color || spec.layerBaseColors?.[layerName] || '#ffffff';
  const presetId = override?.preset || spec.material || 'original';
  const presetPatch =
    (presetId !== 'original' &&
      (getLibraryPreset(presetId)?.override || legacyPresetSettings(presetId))) ||
    {};
  const baseFill: Model3DFillSettings = normalizeFill(base?.fill || DEFAULT_MODEL3D_FILL);
  const presetFill = presetPatch.fill
    ? mergeFill(baseFill, presetPatch.fill as Model3DMaterialOverride['fill'])
    : baseFill;

  const overlay = override || {};
  const fill = mergeFill(presetFill, overlay.fill);

  const color =
    overlay.color ||
    spec.tintColor ||
    presetPatch.color ||
    fallbackHex;

  const texture =
    overlay.texture !== undefined
      ? overlay.texture
      : (presetPatch.texture as Model3DTextureRef | null | undefined) ??
        base?.texture ??
        null;

  const emissive =
    overlay.emissiveColor ??
    overlay.emissive ??
    presetPatch.emissive ??
    presetPatch.emissiveColor ??
    base?.emissive ??
    '#000000';

  return {
    preset: presetId,
    color,
    roughness: overlay.roughness ?? presetPatch.roughness ?? base?.roughness ?? 0.45,
    metalness: overlay.metalness ?? presetPatch.metalness ?? base?.metalness ?? 0,
    reflectivity: overlay.reflectivity ?? presetPatch.reflectivity ?? base?.reflectivity ?? 0.5,
    emissive,
    emissiveIntensity:
      overlay.emissiveIntensity ??
      presetPatch.emissiveIntensity ??
      base?.emissiveIntensity ??
      0,
    clearcoat: overlay.clearcoat ?? presetPatch.clearcoat ?? base?.clearcoat ?? 0,
    clearcoatRoughness:
      overlay.clearcoatRoughness ??
      presetPatch.clearcoatRoughness ??
      base?.clearcoatRoughness ??
      0.1,
    iridescence:
      overlay.iridescence ?? presetPatch.iridescence ?? base?.iridescence ?? 0,
    transmission:
      overlay.transmission ?? presetPatch.transmission ?? base?.transmission ?? 0,
    opacity: overlay.opacity ?? presetPatch.opacity ?? base?.opacity ?? 1,
    thickness: overlay.thickness ?? presetPatch.thickness ?? base?.thickness ?? 0,
    volumeSpace:
      overlay.volumeSpace ?? presetPatch.volumeSpace ?? base?.volumeSpace ?? 'local',
    attenuationColor:
      overlay.attenuationColor ??
      presetPatch.attenuationColor ??
      base?.attenuationColor ??
      '#ffffff',
    attenuationDistance:
      overlay.attenuationDistance ??
      presetPatch.attenuationDistance ??
      base?.attenuationDistance ??
      Infinity,
    dispersion:
      overlay.dispersion ?? presetPatch.dispersion ?? base?.dispersion ?? 0,
    fill,
    texture,
  };
}
