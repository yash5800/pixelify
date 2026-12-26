'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { resolveMigratedAssetUrl } from '@/lib/studioAssetsCdn';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { updateModel3DFill } from '@/lib/model3dFill';
import { createModel3DLookRenderer, type Model3DLookRenderer } from '@/lib/model3dLookRenderer';
import {
  getEnvPreset,
  normalizeFill,
  resolveModel3DScene,
  type EnvPresetDef,
} from '@/lib/model3dPresets';
import { resolveEffectiveLayer, type EffectiveLayerSettings } from '@/lib/model3dResolve';
import type {
  Model3DFillSettings,
  Model3DTextureRef,
  StudioModel3DSpec,
} from '@/lib/studioTypes';

interface Model3DLayerProps {
  spec: StudioModel3DSpec;
  widthPx: number;
  heightPx: number;
  interactive: boolean;
  onChangePose?: (patch: Partial<StudioModel3DSpec>) => void;
  onLayersDiscovered?: (names: string[], baseColors: Record<string, string>) => void;
  onSnapshot?: (dataUrl: string) => void;
  onBeginHistoryStep?: () => void;
}

/** Slight downward tilt of the studio camera at rest (matches 3dicons front view). */
const ORBIT_BASE_ELEVATION_RAD = THREE.MathUtils.degToRad(2.64);

/* -------------------------------------------------------------------------- */
/*  Shared FBX template cache                                                  */
/* -------------------------------------------------------------------------- */

const fbxObjectCache = new Map<string, Promise<THREE.Group>>();

function loadFbxModel(url: string): Promise<THREE.Group> {
  const resolvedUrl = resolveMigratedAssetUrl(url);
  const cached = fbxObjectCache.get(resolvedUrl);
  if (cached) return cached;

  const loader = new FBXLoader();
  loader.setCrossOrigin('anonymous');
  const promise = new Promise<THREE.Group>((resolve, reject) => {
    loader.load(
      resolvedUrl,
      (group) => resolve(group),
      undefined,
      (err) => {
        fbxObjectCache.delete(resolvedUrl);
        reject(err instanceof Error ? err : new Error('Failed to load 3D FBX model'));
      }
    );
  });
  fbxObjectCache.set(resolvedUrl, promise);
  return promise;
}

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Blender FBX exports store sRGB colors that Three.js FBXLoader reads into linear space,
 * crushing vibrant tones. Convert back to sRGB hex once so editor colors match the source.
 */
function extractCorrectedSrgbHex(color: THREE.Color | undefined, fallback = '#b9bec8'): string {
  if (color instanceof THREE.Color) {
    const c = color.clone().convertLinearToSRGB();
    return `#${c.getHexString()}`;
  }
  return fallback;
}

function materialBaseInfo(mat: THREE.Material | undefined): Partial<EffectiveLayerSettings> {
  if (!mat) return {};
  const m = mat as THREE.Material & {
    color?: THREE.Color;
    emissive?: THREE.Color;
    roughness?: number;
    metalness?: number;
    shininess?: number;
    emissiveIntensity?: number;
    clearcoat?: number;
    clearcoatRoughness?: number;
    iridescence?: number;
    transmission?: number;
    opacity?: number;
    thickness?: number;
    attenuationColor?: THREE.Color;
    attenuationDistance?: number;
    dispersion?: number;
  };
  const base: Partial<EffectiveLayerSettings> = {};
  if (m.color) base.color = extractCorrectedSrgbHex(m.color);
  if (typeof m.roughness === 'number') base.roughness = clamp01(m.roughness);
  else if (typeof m.shininess === 'number') base.roughness = clamp01(1 - Math.min(1, m.shininess / 100));
  if (typeof m.metalness === 'number') base.metalness = clamp01(m.metalness);
  if (m.emissive) base.emissive = extractCorrectedSrgbHex(m.emissive, '#000000');
  if (typeof m.emissiveIntensity === 'number') base.emissiveIntensity = m.emissiveIntensity;
  if (typeof m.clearcoat === 'number') base.clearcoat = m.clearcoat;
  if (typeof m.clearcoatRoughness === 'number') base.clearcoatRoughness = m.clearcoatRoughness;
  if (typeof m.iridescence === 'number') base.iridescence = m.iridescence;
  if (typeof m.transmission === 'number') base.transmission = m.transmission;
  if (typeof m.opacity === 'number') base.opacity = m.opacity;
  if (typeof m.thickness === 'number') base.thickness = m.thickness;
  if (m.attenuationColor) base.attenuationColor = extractCorrectedSrgbHex(m.attenuationColor, '#ffffff');
  if (typeof m.attenuationDistance === 'number') base.attenuationDistance = m.attenuationDistance;
  if (typeof m.dispersion === 'number') base.dispersion = m.dispersion;
  return base;
}

function createContactBlobTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.04, size / 2, size / 2, size * 0.5);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
    grad.addColorStop(0.35, 'rgba(0, 0, 0, 0.34)');
    grad.addColorStop(0.7, 'rgba(0, 0, 0, 0.1)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/* -------------------------------------------------------------------------- */
/*  Runtime objects                                                            */
/* -------------------------------------------------------------------------- */

interface TextureEntry {
  colorTex?: THREE.Texture;
  surfaceTex?: THREE.Texture;
  aspect: number;
  colorTried: boolean;
  surfaceTried: boolean;
}

interface MaterialRecord {
  mesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  layerName: string;
  base: Partial<EffectiveLayerSettings>;
  originalMaterial: THREE.Material;
  featureKey: string;
}

interface Runtime {
  disposed: boolean;
  ready: boolean;
  specRef: React.MutableRefObject<StudioModel3DSpec>;
  onChangePoseRef: React.MutableRefObject<Model3DLayerProps['onChangePose']>;
  onSnapshotRef: React.MutableRefObject<Model3DLayerProps['onSnapshot']>;
  onBeginHistoryStepRef: React.MutableRefObject<(() => void) | undefined>;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  lookRenderer: Model3DLookRenderer;
  perspCam: THREE.PerspectiveCamera;
  orthoCam: THREE.OrthographicCamera;
  keyLight: THREE.DirectionalLight;
  shadowCatcher: THREE.Mesh;
  contactBlob: THREE.Mesh;
  contactBlobMaterial: THREE.MeshBasicMaterial;
  contactBlobTexture: THREE.CanvasTexture;
  shadowPlaneGeometry: THREE.PlaneGeometry;
  roomTarget: THREE.WebGLRenderTarget;
  envCache: Map<string, Promise<THREE.WebGLRenderTarget | null>>;
  envTargets: THREE.WebGLRenderTarget[];
  currentEnvUrl: string;
  appliedEnvUrl: string;
  bounds: THREE.Box3;
  boundsSize: THREE.Vector3;
  records: MaterialRecord[];
  textureCache: Map<string, TextureEntry>;
  snapTimer: ReturnType<typeof setTimeout> | null;
  lastSnapshot: string;
  width: number;
  height: number;
}

function createMaterialForRecord(original: THREE.Material, layerName: string): THREE.MeshPhysicalMaterial {
  const src = original as THREE.Material & {
    map?: THREE.Texture | null;
    normalMap?: THREE.Texture | null;
    roughnessMap?: THREE.Texture | null;
    metalnessMap?: THREE.Texture | null;
    aoMap?: THREE.Texture | null;
    emissiveMap?: THREE.Texture | null;
    alphaMap?: THREE.Texture | null;
    side?: THREE.Side;
    vertexColors?: boolean;
  };
  const mat = new THREE.MeshPhysicalMaterial();
  mat.name = layerName;
  // Exported FBX meshes can carry inverted winding/normals on some parts (e.g.
  // the 3dicons Threads logo). Double-sided rendering keeps every shell visible
  // and lets three.js flip the normal for back-facing triangles.
  mat.side = THREE.DoubleSide;
  mat.shadowSide = THREE.DoubleSide;
  // Preserve any authored texture maps from the source FBX material.
  if (src.map) mat.map = src.map;
  if (src.normalMap) mat.normalMap = src.normalMap;
  if (src.roughnessMap) mat.roughnessMap = src.roughnessMap;
  if (src.metalnessMap) mat.metalnessMap = src.metalnessMap;
  if (src.aoMap) mat.aoMap = src.aoMap;
  if (src.emissiveMap) mat.emissiveMap = src.emissiveMap;
  if (src.alphaMap) mat.alphaMap = src.alphaMap;
  if (src.vertexColors) mat.vertexColors = true;
  mat.needsUpdate = true;
  return mat;
}

function buildCatalog(runtime: Runtime, template: THREE.Group) {
  const clone = template.clone(true);
  // Compute original bounds & normalize to a consistent ~1.9 unit studio footprint.
  clone.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(clone);
  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  rawBox.getSize(rawSize);
  rawBox.getCenter(rawCenter);
  const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
  const scale = 1.9 / maxDim;

  const holder = new THREE.Group();
  holder.name = 'pixelify-model3d-holder';
  clone.position.sub(rawCenter);
  holder.scale.setScalar(scale);
  holder.add(clone);
  runtime.scene.add(holder);
  holder.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(holder);
  const size = new THREE.Vector3();
  box.getSize(size);
  runtime.bounds = box;
  runtime.boundsSize = size;

  // Place contact shadow machinery under the normalized model.
  runtime.contactBlob.position.set(
    (box.min.x + box.max.x) / 2,
    box.min.y - 0.004,
    (box.min.z + box.max.z) / 2
  );
  runtime.contactBlob.scale.set(
    Math.max(1.6, size.x * 1.5),
    Math.max(1.6, size.z * 1.5),
    1
  );
  runtime.shadowCatcher.position.set(0, box.min.y - 0.006, 0);
  runtime.shadowCatcher.scale.setScalar(Math.max(4, Math.max(size.x, size.z) * 3));

  const matNameByUuid = new Map<string, string>();
  const baseColors: Record<string, string> = {};
  const discoveredNames: string[] = [];
  const records: MaterialRecord[] = [];
  let autoIdx = 1;

  clone.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    if (obj.geometry && !obj.geometry.getAttribute('normal')) {
      obj.geometry.computeVertexNormals();
    }
    const origMats: THREE.Material[] = Array.isArray(obj.material) ? obj.material : [obj.material];
    const nextMats: THREE.MeshPhysicalMaterial[] = [];
    for (const orig of origMats) {
      if (!orig) continue;
      const uuid = orig.uuid || `anon-${autoIdx}`;
      let layerName = matNameByUuid.get(uuid);
      if (!layerName) {
        const rawName = (orig.name || '').trim();
        layerName = rawName || `Material ${autoIdx++}`;
        matNameByUuid.set(uuid, layerName);
        const base = materialBaseInfo(orig);
        if (!discoveredNames.includes(layerName)) {
          discoveredNames.push(layerName);
          baseColors[layerName] = base.color || '#b9bec8';
        }
        const mat = createMaterialForRecord(orig, layerName);
        records.push({
          mesh: obj,
          material: mat,
          layerName,
          base,
          originalMaterial: orig,
          featureKey: '',
        });
        nextMats.push(mat);
      } else {
        const found = records.find((r) => r.layerName === layerName);
        if (found) nextMats.push(found.material);
      }
    }
    obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
  });

  runtime.records = records;
  return { discoveredNames, baseColors };
}

function requestTexture(
  runtime: Runtime,
  ref: Model3DTextureRef,
  onAssetChange: () => void
): { colorTex: THREE.Texture | null; surfaceTex: THREE.Texture | null; aspect: number } {
  const key = `${ref.id}|${ref.url}|${ref.surfaceUrl || ''}`;
  let entry = runtime.textureCache.get(key);
  if (!entry) {
    entry = { aspect: 1, colorTried: false, surfaceTried: false };
    runtime.textureCache.set(key, entry);
  }
  const loaded = entry;

  if (!loaded.colorTried && ref.url) {
    loaded.colorTried = true;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      resolveMigratedAssetUrl(ref.url),
      (tex) => {
        if (runtime.disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = Math.min(8, runtime.renderer.capabilities.getMaxAnisotropy());
        tex.needsUpdate = true;
        loaded.colorTex = tex;
        const img = tex.image as { width?: number; height?: number } | undefined;
        if (img?.width && img?.height) loaded.aspect = img.width / img.height;
        onAssetChange();
      },
      undefined,
      () => {
        loaded.colorTried = true;
      }
    );
  }

  if (!loaded.surfaceTried && ref.surfaceUrl) {
    loaded.surfaceTried = true;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      resolveMigratedAssetUrl(ref.surfaceUrl),
      (tex) => {
        if (runtime.disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.NoColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = Math.min(8, runtime.renderer.capabilities.getMaxAnisotropy());
        tex.needsUpdate = true;
        loaded.surfaceTex = tex;
        const img = tex.image as { width?: number; height?: number } | undefined;
        if ((!loaded.colorTex || loaded.aspect === 1) && img?.width && img?.height) {
          loaded.aspect = img.width / img.height;
        }
        onAssetChange();
      },
      undefined,
      () => {
        loaded.surfaceTried = true;
      }
    );
  }

  return {
    colorTex: loaded.colorTex || null,
    surfaceTex: loaded.surfaceTex || null,
    aspect: loaded.aspect,
  };
}

function applyEffectiveToRecord(
  runtime: Runtime,
  rec: MaterialRecord,
  effective: EffectiveLayerSettings,
  onAssetChange: () => void
) {
  const mat = rec.material;
  const needUpdateBefore = mat.version;
  mat.color.set(effective.color);
  mat.roughness = clamp01(effective.roughness);
  mat.metalness = clamp01(effective.metalness);
  mat.reflectivity = clamp01(effective.reflectivity);
  mat.emissive.set(effective.emissive);
  mat.emissiveIntensity = Math.max(0, effective.emissiveIntensity);
  mat.clearcoat = clamp01(effective.clearcoat);
  mat.clearcoatRoughness = clamp01(effective.clearcoatRoughness);
  mat.iridescence = clamp01(effective.iridescence);
  mat.transmission = clamp01(effective.transmission);
  mat.dispersion = Math.max(0, effective.dispersion);

  const extent = Math.max(
    0.001,
    runtime.boundsSize.x,
    runtime.boundsSize.y,
    runtime.boundsSize.z
  );
  const modelSpace = effective.volumeSpace === 'model';
  mat.thickness = Math.max(0, effective.thickness) * (modelSpace ? extent : 1);
  mat.attenuationColor.set(effective.attenuationColor);
  mat.attenuationDistance = Number.isFinite(effective.attenuationDistance)
    ? Math.max(0.0001, effective.attenuationDistance * (modelSpace ? extent : 1))
    : Infinity;
  const opacity = mat.transmission > 0 ? 1 : Math.max(0.02, Math.min(1, effective.opacity));
  mat.opacity = opacity;
  const transparent = opacity < 0.999;
  mat.transparent = transparent;

  // Glass needs stronger studio reflections on light backgrounds so edges & bevels read clearly.
  mat.envMapIntensity = mat.transmission > 0 ? 1.65 : 1;
  if (mat.transmission > 0) {
    mat.ior = Math.max(1.5, mat.ior || 1.5);
  }

  const fill: Model3DFillSettings = normalizeFill(effective.fill);
  let textureInfo: { colorTex: THREE.Texture | null; surfaceTex: THREE.Texture | null; aspect: number } | null =
    null;
  if (fill.type === 'texture' && effective.texture) {
    textureInfo = requestTexture(runtime, effective.texture, onAssetChange);
  }

  updateModel3DFill(mat, {
    color: mat.color,
    fill: {
      type: fill.type,
      color2: fill.color2,
      angle: fill.angle,
      scale: fill.scale,
      gradientScale: fill.gradientScale,
      gradientOffset: fill.gradientOffset,
      relief: fill.relief,
      noise: fill.noise,
    },
    textureColor: textureInfo?.colorTex ?? null,
    textureAspect: textureInfo?.aspect ?? 1,
    surfaceTexture: textureInfo?.surfaceTex ?? null,
    boundsMin: runtime.bounds.min,
    boundsSize: runtime.boundsSize,
  });

  const featureKey = [
    mat.clearcoat > 0 ? 1 : 0,
    mat.transmission > 0 ? 1 : 0,
    mat.iridescence > 0 ? 1 : 0,
    mat.dispersion > 0 ? 1 : 0,
    mat.transparent ? 1 : 0,
    mat.map ? 1 : 0,
    mat.normalMap ? 1 : 0,
  ].join('');
  if (rec.featureKey !== featureKey) {
    rec.featureKey = featureKey;
    mat.needsUpdate = true;
  } else if (mat.version === needUpdateBefore && mat.transmission > 0) {
    // transmission uniforms update per-frame without recompiling.
  }
}

function syncMaterials(runtime: Runtime) {
  if (!runtime.records.length) return;
  const spec = runtime.specRef.current;
  const onAssetChange = () => {
    if (runtime.disposed || !runtime.ready) return;
    syncMaterials(runtime);
    renderNow(runtime, true);
  };
  for (const rec of runtime.records) {
    const override = spec.layerOverrides?.[rec.layerName];
    const layerSpec: StudioModel3DSpec = {
      ...spec,
      layerBaseColors: spec.layerBaseColors || {},
    };
    const effective = resolveEffectiveLayer(rec.layerName, override, layerSpec, rec.base);
    applyEffectiveToRecord(runtime, rec, effective, onAssetChange);
  }
}

/* -------------------------------------------------------------------------- */
/*  Scene, lighting, environment & camera sync                                */
/* -------------------------------------------------------------------------- */

function applyEnvTarget(runtime: Runtime, target: THREE.WebGLRenderTarget | null) {
  runtime.scene.environment = target ? target.texture : runtime.roomTarget.texture;
}

function requestEnvironment(runtime: Runtime, env: EnvPresetDef | null, customUrl: string | undefined) {
  const url = customUrl || env?.hdr || '';
  if (!url) {
    runtime.appliedEnvUrl = '';
    applyEnvTarget(runtime, null);
    return;
  }
  if (runtime.currentEnvUrl === url && (runtime.appliedEnvUrl === url || runtime.envCache.has(url))) {
    if (runtime.appliedEnvUrl !== url) {
      const pending = runtime.envCache.get(url);
      if (pending) {
        // Still loading; avoid duplicate requests.
        runtime.currentEnvUrl = url;
      }
    }
    return;
  }
  runtime.currentEnvUrl = url;
  let promise = runtime.envCache.get(url);
  if (!promise) {
    promise = new Promise<THREE.WebGLRenderTarget | null>((resolve) => {
      const loader = new RGBELoader();
      loader.setCrossOrigin('anonymous');
      loader.load(
        resolveMigratedAssetUrl(url),
        (hdrTex) => {
          if (runtime.disposed) {
            hdrTex.dispose();
            resolve(null);
            return;
          }
          try {
            hdrTex.mapping = THREE.EquirectangularReflectionMapping;
            const pmrem = new THREE.PMREMGenerator(runtime.renderer);
            const target = pmrem.fromEquirectangular(hdrTex);
            pmrem.dispose();
            hdrTex.dispose();
            runtime.envTargets.push(target);
            resolve(target);
          } catch {
            hdrTex.dispose();
            resolve(null);
          }
        },
        undefined,
        () => resolve(null)
      );
    });
    runtime.envCache.set(url, promise);
  }
  const requestedUrl = url;
  void promise.then((target) => {
    if (runtime.disposed) return;
    if (runtime.currentEnvUrl !== requestedUrl) return;
    runtime.appliedEnvUrl = requestedUrl;
    if (target) {
      applyEnvTarget(runtime, target);
      renderNow(runtime, true);
    }
  });
}

function syncCamera(runtime: Runtime, spec: StudioModel3DSpec) {
  const aspect = Math.max(0.05, runtime.width / Math.max(1, runtime.height));
  const zoom = Math.max(0.3, Math.min(3, spec.zoom || 1));
  const yaw = THREE.MathUtils.degToRad(spec.yawDeg || 0);
  const pitch = THREE.MathUtils.clamp(
    THREE.MathUtils.degToRad(spec.pitchDeg || 0) + ORBIT_BASE_ELEVATION_RAD,
    -Math.PI / 2 + 0.02,
    Math.PI / 2 - 0.02
  );
  const roll = THREE.MathUtils.degToRad(spec.rollDeg || 0);
  const target = new THREE.Vector3(0, 0, 0);
  const baseDist = 3.38 / Math.max(0.25, Math.min(1, aspect));
  const dist = baseDist / zoom;
  const dir = new THREE.Vector3(
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(yaw) * Math.cos(pitch)
  );

  const persp = runtime.perspCam;
  persp.aspect = aspect;
  persp.near = 0.05;
  persp.far = 100;
  persp.position.copy(target).addScaledVector(dir, dist);
  persp.up.set(0, 1, 0);
  persp.lookAt(target);
  if (roll) persp.rotateZ(roll);
  persp.updateProjectionMatrix();

  const ortho = runtime.orthoCam;
  const halfH = Math.max(1.07, 1.07 / aspect) / zoom;
  ortho.left = -halfH * aspect;
  ortho.right = halfH * aspect;
  ortho.top = halfH;
  ortho.bottom = -halfH;
  ortho.near = 0.05;
  ortho.far = 100;
  ortho.position.copy(persp.position);
  ortho.up.set(0, 1, 0);
  ortho.lookAt(target);
  if (roll) ortho.rotateZ(roll);
  ortho.updateProjectionMatrix();
}

function getActiveCamera(runtime: Runtime, spec: StudioModel3DSpec): THREE.Camera {
  const sceneCfg = resolveModel3DScene(spec.scene);
  return sceneCfg.cameraType === 'isometric' ? runtime.orthoCam : runtime.perspCam;
}

function syncScene(runtime: Runtime, spec: StudioModel3DSpec) {
  const sceneCfg = resolveModel3DScene(spec.scene);
  const scene = runtime.scene;

  // Background / transparency
  const bg = sceneCfg.backgroundColor;
  const transparent = !bg || bg === 'transparent';
  if (transparent) {
    scene.background = null;
    // White RGB with zero alpha keeps glass transmission bright while staying transparent.
    runtime.renderer.setClearColor(0xffffff, 0);
  } else {
    scene.background = new THREE.Color(bg);
    runtime.renderer.setClearColor(new THREE.Color(bg), 1);
  }

  runtime.renderer.toneMappingExposure = Math.pow(2, sceneCfg.exposure ?? 0);
  scene.environmentIntensity = sceneCfg.envIntensity ?? 1;
  scene.environmentRotation.y = THREE.MathUtils.degToRad(sceneCfg.envRotationDeg ?? 0);

  // Key light
  const directional = sceneCfg.directional;
  const keyLight = runtime.keyLight;
  keyLight.visible = Boolean(directional.enabled);
  keyLight.color.set(directional.color || '#ffffff');
  keyLight.intensity = directional.enabled ? directional.intensity : 0;
  const pad = directional.pad || { x: 0.35, y: 0.45 };
  const padAzimuth = pad.x * Math.PI;
  const padElevation = ((pad.y + 1) / 2) * (0.45 * Math.PI) + 0.15;
  const dist = 6;
  keyLight.position.set(
    dist * Math.sin(padAzimuth) * Math.cos(padElevation),
    dist * Math.sin(padElevation),
    dist * Math.cos(padAzimuth) * Math.cos(padElevation)
  );
  keyLight.target.position.set(0, 0, 0);
  keyLight.target.updateMatrixWorld();

  const quality = sceneCfg.previewQuality === 'low' ? 'low' : 'high';
  const shadowSize = quality === 'high' ? 2048 : 1024;
  if (keyLight.shadow.mapSize.x !== shadowSize) {
    keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    if (keyLight.shadow.map) {
      keyLight.shadow.map.dispose();
      keyLight.shadow.map = null;
    }
  }
  keyLight.shadow.camera.left = -2.6;
  keyLight.shadow.camera.right = 2.6;
  keyLight.shadow.camera.top = 2.6;
  keyLight.shadow.camera.bottom = -2.6;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 16;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.02;
  keyLight.shadow.radius = 3;
  keyLight.shadow.camera.updateProjectionMatrix();

  runtime.shadowCatcher.visible = Boolean(directional.enabled);
  runtime.contactBlob.visible = sceneCfg.contactShadow !== false;

  // Environment
  const env = sceneCfg.customEnvUrl ? null : getEnvPreset(sceneCfg.envPreset);
  requestEnvironment(runtime, env, sceneCfg.customEnvUrl);
  if (runtime.appliedEnvUrl && runtime.appliedEnvUrl !== (sceneCfg.customEnvUrl || env?.hdr || '')) {
    // Keep the old env while the new one loads.
  }
}

function currentLookSettings(spec: StudioModel3DSpec) {
  const sceneCfg = resolveModel3DScene(spec.scene);
  const base = sceneCfg.lookSettings ? { ...sceneCfg.lookSettings } : {};
  return { ...base, preset: sceneCfg.look };
}

function renderNow(runtime: Runtime, capture: boolean) {
  if (runtime.disposed || !runtime.ready) return;
  const spec = runtime.specRef.current;
  try {
    syncScene(runtime, spec);
    syncCamera(runtime, spec);
    const sceneCfg = resolveModel3DScene(spec.scene);
    const camera = getActiveCamera(runtime, spec);
    runtime.lookRenderer.render(
      runtime.renderer,
      runtime.scene,
      camera,
      sceneCfg.look,
      currentLookSettings(spec)
    );
  } catch (err) {
    // Fallback to a direct render if a post-processing step fails on this GPU.
    try {
      const camera = getActiveCamera(runtime, spec);
      runtime.renderer.setRenderTarget(null);
      runtime.renderer.render(runtime.scene, camera);
    } catch {
      // ignore
    }
    if (process.env.NODE_ENV !== 'production') {
      console.warn('[Model3DLayer] render failed', err);
    }
  }
  if (capture) scheduleSnapshot(runtime);
}

function scheduleSnapshot(runtime: Runtime) {
  if (runtime.snapTimer) clearTimeout(runtime.snapTimer);
  runtime.snapTimer = setTimeout(() => {
    runtime.snapTimer = null;
    if (runtime.disposed || !runtime.ready) return;
    try {
      // Refresh the drawing buffer right before reading it.
      renderNow(runtime, false);
      const url = runtime.renderer.domElement.toDataURL('image/png');
      if (!url || url === 'data:,' || url === runtime.lastSnapshot) return;
      runtime.lastSnapshot = url;
      runtime.onSnapshotRef.current?.(url);
    } catch {
      // Ignore canvas read failures
    }
  }, 90);
}

/* -------------------------------------------------------------------------- */
/*  Component                                                                  */
/* -------------------------------------------------------------------------- */

export default function Model3DLayer({
  spec,
  widthPx,
  heightPx,
  interactive,
  onChangePose,
  onLayersDiscovered,
  onSnapshot,
  onBeginHistoryStep,
}: Model3DLayerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<Runtime | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; yaw: number; pitch: number } | null>(null);
  const specRef = useRef(spec);
  const onChangePoseRef = useRef(onChangePose);
  const onSnapshotRef = useRef(onSnapshot);
  const onLayersDiscoveredRef = useRef(onLayersDiscovered);
  const onBeginHistoryStepRef = useRef(onBeginHistoryStep);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  specRef.current = spec;
  onChangePoseRef.current = onChangePose;
  onSnapshotRef.current = onSnapshot;
  onLayersDiscoveredRef.current = onLayersDiscovered;
  onBeginHistoryStepRef.current = onBeginHistoryStep;

  const safeW = Math.max(64, Math.round(widthPx));
  const safeH = Math.max(64, Math.round(heightPx));

  // Mount WebGL scene once per modelUrl
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setStatus('error');
      return;
    }

    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(safeW, safeH, false);
    renderer.setClearColor(0xffffff, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = true;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    host.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = null;

    // Fallback studio IBL while the selected HDR loads.
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const roomTarget = pmrem.fromScene(roomEnv, 0.04);
    pmrem.dispose();
    roomEnv.dispose();
    scene.environment = roomTarget.texture;
    scene.environmentIntensity = 1;

    const aspect = safeW / safeH;
    const perspCam = new THREE.PerspectiveCamera(35, aspect, 0.05, 100);
    perspCam.position.set(0, 0.156, 3.38);
    const orthoCam = new THREE.OrthographicCamera(-1.07 * aspect, 1.07 * aspect, 1.07, -1.07, 0.05, 100);
    orthoCam.position.set(0, 0.156, 3.38);

    const keyLight = new THREE.DirectionalLight(0xffffff, 0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -2.6;
    keyLight.shadow.camera.right = 2.6;
    keyLight.shadow.camera.top = 2.6;
    keyLight.shadow.camera.bottom = -2.6;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    keyLight.shadow.radius = 3;
    scene.add(keyLight);
    scene.add(keyLight.target);

    // Real directional shadow catcher (only visible when key light is on).
    const shadowPlaneGeometry = new THREE.PlaneGeometry(1, 1);
    const shadowCatcher = new THREE.Mesh(
      shadowPlaneGeometry,
      new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.24, transparent: true })
    );
    shadowCatcher.rotation.x = -Math.PI / 2;
    shadowCatcher.receiveShadow = true;
    shadowCatcher.renderOrder = 0;
    shadowCatcher.userData.pixelifyModel3dHelper = true;
    scene.add(shadowCatcher);

    // Soft ambient contact shadow blob under the model.
    const contactBlobTexture = createContactBlobTexture();
    const contactBlobMaterial = new THREE.MeshBasicMaterial({
      map: contactBlobTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
      toneMapped: false,
    });
    const contactBlob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), contactBlobMaterial);
    contactBlob.rotation.x = -Math.PI / 2;
    contactBlob.renderOrder = 1;
    contactBlob.userData.pixelifyModel3dHelper = true;
    scene.add(contactBlob);

    const lookRenderer = createModel3DLookRenderer();

    const runtime: Runtime = {
      disposed: false,
      ready: false,
      specRef,
      onChangePoseRef,
      onSnapshotRef,
      onBeginHistoryStepRef,
      renderer,
      scene,
      lookRenderer,
      perspCam,
      orthoCam,
      keyLight,
      shadowCatcher,
      contactBlob,
      contactBlobMaterial,
      contactBlobTexture,
      shadowPlaneGeometry,
      roomTarget,
      envCache: new Map(),
      envTargets: [],
      currentEnvUrl: '',
      appliedEnvUrl: '',
      bounds: new THREE.Box3(),
      boundsSize: new THREE.Vector3(1.9, 1.9, 1.9),
      records: [],
      textureCache: new Map(),
      snapTimer: null,
      lastSnapshot: '',
      width: safeW,
      height: safeH,
    };
    runtimeRef.current = runtime;

    setStatus('loading');
    void loadFbxModel(spec.modelUrl)
      .then((template) => {
        if (disposed) return;
        const { discoveredNames, baseColors } = buildCatalog(runtime, template);
        syncMaterials(runtime);
        runtime.ready = true;
        renderNow(runtime, true);
        setStatus('ready');

        if (onLayersDiscoveredRef.current) {
          const prevNames = specRef.current.layerNames || [];
          if (
            prevNames.join('|') !== discoveredNames.join('|') ||
            !specRef.current.layerBaseColors
          ) {
            onLayersDiscoveredRef.current(discoveredNames, baseColors);
          }
        }
      })
      .catch(() => {
        if (!disposed) setStatus('error');
      });

    return () => {
      disposed = true;
      runtime.disposed = true;
      if (runtime.snapTimer) clearTimeout(runtime.snapTimer);
      runtimeRef.current = null;

      for (const rec of runtime.records) {
        rec.material.dispose();
      }
      runtime.records = [];
      for (const tex of runtime.textureCache.values()) {
        tex.colorTex?.dispose();
        tex.surfaceTex?.dispose();
      }
      runtime.textureCache.clear();
      runtime.envCache.clear();
      for (const target of runtime.envTargets) target.dispose();
      runtime.envTargets = [];
      roomTarget.dispose();

      // Remove model meshes from scene (shared template geometries stay cached).
      for (const child of [...scene.children]) {
        if (child === keyLight || keyLight.target === child) continue;
        if (child === shadowCatcher || child === contactBlob) continue;
        scene.remove(child);
      }
      scene.environment = null;

      lookRenderer.dispose();
      contactBlobTexture.dispose();
      contactBlobMaterial.dispose();
      (contactBlob.geometry as THREE.BufferGeometry).dispose();
      (shadowCatcher.material as THREE.Material).dispose();
      shadowPlaneGeometry.dispose();
      renderer.dispose();
      host.replaceChildren();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec.modelUrl]);

  // Keep renderer sized to the layer box without rebuilding the WebGL context.
  useEffect(() => {
    const runtime = runtimeRef.current;
    if (!runtime) return;
    runtime.width = safeW;
    runtime.height = safeH;
    runtime.renderer.setSize(safeW, safeH, false);
    if (runtime.ready) renderNow(runtime, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeW, safeH]);

  // Live updates for materials, look, lighting, shadow, and camera pose.
  useEffect(() => {
    const runtime = runtimeRef.current;
    if (!runtime || !runtime.ready) return;
    syncMaterials(runtime);
    renderNow(runtime, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    status,
    spec.material,
    spec.tintColor,
    spec.layerOverrides,
    spec.layerBaseColors,
    spec.yawDeg,
    spec.pitchDeg,
    spec.rollDeg,
    spec.zoom,
    spec.scene,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || !onChangePoseRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    onBeginHistoryStepRef.current?.();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      yaw: specRef.current.yawDeg || 0,
      pitch: specRef.current.pitchDeg || 0,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !interactive || !onChangePoseRef.current) return;
    e.stopPropagation();
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    onChangePoseRef.current({
      yawDeg: Math.max(-180, Math.min(180, Math.round(drag.yaw - dx * 0.9))),
      pitchDeg: Math.max(-85, Math.min(85, Math.round(drag.pitch + dy * 0.7))),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    e.stopPropagation();
    dragRef.current = null;
    const runtime = runtimeRef.current;
    if (runtime?.ready) renderNow(runtime, true);
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative h-full w-full select-none ${
        interactive ? 'cursor-grab active:cursor-grabbing touch-none' : 'pointer-events-none'
      }`}
    >
      <div ref={hostRef} className="h-full w-full" />
      {status !== 'ready' && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={spec.cachedSnapshot || spec.previewUrl}
          alt={spec.label}
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
        />
      )}
    </div>
  );
}
