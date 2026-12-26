/**
 * Port of 3dicons' model-space material fill shader for MeshPhysicalMaterial.
 *
 * Supports Solid / Gradient / procedural Noise / triplanar Texture fills,
 * optional surface-map driven roughness/metalness scaling and bump relief.
 */
import * as THREE from 'three';

const HANDLES = new WeakMap<THREE.MeshPhysicalMaterial, FillHandle>();

export interface FillHandle {
  uniforms: Record<string, THREE.IUniform>;
}

function installFill(material: THREE.MeshPhysicalMaterial): FillHandle {
  const existing = HANDLES.get(material);
  if (existing) return existing;

  const uniforms: Record<string, THREE.IUniform> = {
    studioFillMode: { value: 0 },
    studioTexture: { value: null },
    studioTextureAspect: { value: 1 },
    studioSurface: { value: null },
    studioSurfaceActive: { value: 0 },
    studioRelief: { value: 0 },
    studioColorA: { value: material.color.clone() },
    studioColorB: { value: new THREE.Color('#53d8ef') },
    studioAngle: { value: 0 },
    studioScale: { value: 1 },
    studioGradientScale: { value: 1 },
    studioGradientOffset: { value: 0 },
    studioNoiseType: { value: 0 },
    studioNoiseDetail: { value: 4 },
    studioNoiseContrast: { value: 0.35 },
    studioNoiseDistortion: { value: 0.3 },
    studioNoiseSeed: { value: 0 },
    studioNoiseRelief: { value: 0 },
    studioBoundsMin: { value: new THREE.Vector3(-0.95, -0.95, -0.95) },
    studioBoundsSize: { value: new THREE.Vector3(1.9, 1.9, 1.9) },
  };

  const handle: FillHandle = { uniforms };
  HANDLES.set(material, handle);

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
      varying vec3 vStudioPosition;
      varying vec3 vStudioNormal;
    `
      )
      .replace(
        '#include <project_vertex>',
        `
      vec4 studioPosition = vec4(transformed, 1.0);
      #ifdef USE_BATCHING
        studioPosition = batchingMatrix * studioPosition;
      #endif
      #ifdef USE_INSTANCING
        studioPosition = instanceMatrix * studioPosition;
      #endif
      vStudioPosition = (modelMatrix * studioPosition).xyz;
      vStudioNormal = inverseTransformDirection(transformedNormal, viewMatrix);
      #include <project_vertex>
    `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      varying vec3 vStudioPosition;
      varying vec3 vStudioNormal;
      uniform float studioFillMode;
      uniform sampler2D studioTexture;
      uniform float studioTextureAspect;
      uniform sampler2D studioSurface;
      uniform float studioSurfaceActive, studioRelief;
      uniform vec3 studioColorA;
      uniform vec3 studioColorB;
      uniform float studioAngle;
      uniform float studioScale;
      uniform float studioGradientScale;
      uniform float studioGradientOffset;
      uniform float studioNoiseType, studioNoiseDetail, studioNoiseContrast, studioNoiseDistortion, studioNoiseSeed, studioNoiseRelief;
      uniform vec3 studioBoundsMin;
      uniform vec3 studioBoundsSize;
      vec3 studioSample(sampler2D tex) {
        vec3 center = studioBoundsMin + studioBoundsSize * 0.5;
        float extent = max(max(studioBoundsSize.x, studioBoundsSize.y), studioBoundsSize.z);
        vec3 p = (vStudioPosition - center) / extent * studioScale;
        float c = cos(studioAngle), s = sin(studioAngle);
        mat2 rotation = mat2(c, -s, s, c);
        vec2 uvX = rotation * p.zy;
        vec2 uvY = rotation * p.xz;
        vec2 uvZ = rotation * p.xy;
        vec2 aspect = vec2(studioTextureAspect, 1.0);
        vec3 weights = pow(abs(normalize(vStudioNormal)), vec3(4.0));
        weights /= max(dot(weights, vec3(1.0)), 0.0001);
        return texture2D(tex, uvX / aspect + 0.5).rgb * weights.x
             + texture2D(tex, uvY / aspect + 0.5).rgb * weights.y
             + texture2D(tex, uvZ / aspect + 0.5).rgb * weights.z;
      }
      float studioHash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1) * 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      vec3 studioHash3(vec3 p) {
        return fract(sin(vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)),
          dot(p, vec3(113.5, 271.9, 124.6)))) * 43758.5453);
      }
      float studioValueNoise(vec3 x) {
        vec3 i = floor(x), f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(studioHash(i), studioHash(i + vec3(1, 0, 0)), f.x),
                       mix(studioHash(i + vec3(0, 1, 0)), studioHash(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(studioHash(i + vec3(0, 0, 1)), studioHash(i + vec3(1, 0, 1)), f.x),
                       mix(studioHash(i + vec3(0, 1, 1)), studioHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
      float studioFbm(vec3 p) {
        float sum = 0.0, amplitude = 0.5, total = 0.0;
        for (int octave = 0; octave < 6; octave++) {
          if (float(octave) >= studioNoiseDetail) break;
          sum += amplitude * studioValueNoise(p);
          total += amplitude;
          p = p * 2.03 + vec3(1.7, 9.2, 3.4);
          amplitude *= 0.5;
        }
        return sum / max(total, 1e-4);
      }
      vec2 studioCells(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        vec2 d = vec2(8.0);
        for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec3 g = vec3(float(x), float(y), float(z));
          float dist = length(g + studioHash3(i + g) - f);
          if (dist < d.x) d = vec2(dist, d.x); else if (dist < d.y) d.y = dist;
        }
        return d;
      }
      float studioNoise() {
        vec3 center = studioBoundsMin + studioBoundsSize * 0.5;
        float extent = max(max(studioBoundsSize.x, studioBoundsSize.y), studioBoundsSize.z);
        vec3 p = (vStudioPosition - center) / extent;
        float c = cos(studioAngle), s = sin(studioAngle);
        p.xy = mat2(c, s, -s, c) * p.xy;
        p = p * studioScale * 4.0 + studioNoiseSeed * vec3(1.37, 2.11, 0.73);
        vec3 warp = vec3(studioFbm(p + 11.3), studioFbm(p + 27.1), studioFbm(p + 5.7)) - 0.5;
        vec3 q = p + warp * studioNoiseDistortion * 2.5;
        float t;
        if (studioNoiseType < 0.5) {
          t = studioFbm(q);
        } else if (studioNoiseType < 1.5) {
          float wave = abs(sin(q.x * 2.5 + (studioFbm(q) - 0.5) * 10.0));
          t = pow(1.0 - wave, 4.0);
        } else if (studioNoiseType < 2.5) {
          float rings = length(q.xz) * 5.0 + studioFbm(q * 1.5) * 1.2;
          float grain = studioValueNoise(q * vec3(40.0, 1.5, 40.0));
          t = mix(smoothstep(0.0, 0.85, fract(rings)), grain, 0.18);
        } else if (studioNoiseType < 3.5) {
          vec2 d = studioCells(q * 1.5);
          t = 1.0 - clamp((d.y - d.x) * 3.0, 0.0, 1.0);
        } else if (studioNoiseType < 4.5) {
          t = studioValueNoise(q * 14.0) * 0.8 + studioFbm(q * 3.0) * 0.2 - 0.18;
        } else {
          float distanceToPore = studioCells(q * 1.5).x;
          t = 1.0 - smoothstep(0.12, 0.5, distanceToPore);
        }
        float width = mix(0.5, 0.01, studioNoiseContrast);
        return smoothstep(0.5 - width, 0.5 + width, t);
      }
    `
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec3 studioSurfaceData = vec3(0.0, 1.0, 1.0);
      float studioBump = 0.0;
      if (studioFillMode > 2.5) {
        diffuseColor.rgb = studioSample(studioTexture) * studioColorA;
        if (studioSurfaceActive > 0.5) studioSurfaceData = studioSample(studioSurface);
        studioBump = studioSurfaceData.r * studioRelief * 0.015;
      } else if (studioFillMode > 1.5) {
        float t = studioNoise();
        diffuseColor.rgb = mix(studioColorA, studioColorB, t);
        studioBump = (studioNoiseType > 4.5 ? -t : t) * studioNoiseRelief * 0.01;
      } else if (studioFillMode > 0.5) {
        vec3 p = (vStudioPosition - studioBoundsMin) / studioBoundsSize - 0.5;
        vec2 direction = vec2(sin(studioAngle), cos(studioAngle));
        float span = abs(direction.x) + abs(direction.y);
        float axis = dot(p.xy, direction) / span;
        float t = clamp((axis - studioGradientOffset) / studioGradientScale + 0.5, 0.0, 1.0);
        diffuseColor.rgb = mix(studioColorA, studioColorB, t);
      }
    `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
      roughnessFactor *= studioSurfaceData.g;
    `
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
      metalnessFactor *= studioSurfaceData.b;
    `
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
      if ((studioFillMode > 2.5 && studioSurfaceActive > 0.5 && studioRelief > 0.0)
          || (studioFillMode > 1.5 && studioFillMode < 2.5 && studioNoiseRelief > 0.0)) {
        float extent = max(max(studioBoundsSize.x, studioBoundsSize.y), studioBoundsSize.z);
        float height = studioBump * extent;
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec3 r1 = cross(dy, normal), r2 = cross(normal, dx);
        float det = dot(dx, r1) * faceDirection;
        if (abs(det) > 1e-12) normal = normalize(abs(det) * normal - sign(det) * (dFdx(height) * r1 + dFdy(height) * r2));
      }
    `
      );
  };
  material.customProgramCacheKey = () => 'pixelify-studio-material-fill-v1';
  material.needsUpdate = true;
  return handle;
}

export interface FillUpdateArgs {
  /** Effective layer color (linear Three.Color). */
  color: THREE.Color;
  fill: {
    type: string;
    color2: string;
    angle: number;
    scale: number;
    gradientScale: number;
    gradientOffset: number;
    relief: number;
    noise: {
      type: string;
      detail: number;
      contrast: number;
      distortion: number;
      seed: number;
      relief: number;
    };
  };
  textureColor: THREE.Texture | null;
  textureAspect?: number;
  surfaceTexture: THREE.Texture | null;
  boundsMin: THREE.Vector3;
  boundsSize: THREE.Vector3;
}

const NOISE_INDEX: Record<string, number> = {
  clouds: 0,
  marble: 1,
  wood: 2,
  cells: 3,
  speckle: 4,
  pores: 5,
};

export function updateModel3DFill(material: THREE.MeshPhysicalMaterial, args: FillUpdateArgs) {
  const handle = installFill(material);
  const u = handle.uniforms;
  const { fill } = args;
  const hasTexture = Boolean(args.textureColor);
  const mode =
    fill.type === 'texture' && hasTexture
      ? 3
      : fill.type === 'gradient'
        ? 1
        : fill.type === 'noise'
          ? 2
          : 0;
  u.studioSurface.value = args.surfaceTexture;
  u.studioSurfaceActive.value = args.surfaceTexture && fill.type === 'texture' ? 1 : 0;
  u.studioRelief.value = THREE.MathUtils.clamp(fill.relief, 0, 2);
  u.studioTexture.value = args.textureColor;
  u.studioTextureAspect.value = args.textureAspect || 1;
  u.studioFillMode.value = mode;
  (u.studioColorA.value as THREE.Color).copy(args.color);
  (u.studioColorB.value as THREE.Color).set(fill.color2 || '#53d8ef');
  u.studioAngle.value = THREE.MathUtils.degToRad(fill.angle || 0);
  u.studioScale.value = fill.scale || 1;
  u.studioGradientScale.value = THREE.MathUtils.clamp(fill.gradientScale || 1, 0.05, 3);
  u.studioGradientOffset.value = THREE.MathUtils.clamp(fill.gradientOffset || 0, -1, 1);
  const noise = fill.noise;
  u.studioNoiseType.value = NOISE_INDEX[noise.type] ?? 0;
  u.studioNoiseDetail.value = noise.detail;
  u.studioNoiseContrast.value = noise.contrast;
  u.studioNoiseDistortion.value = noise.distortion;
  u.studioNoiseSeed.value = noise.seed;
  u.studioNoiseRelief.value = noise.relief;
  (u.studioBoundsMin.value as THREE.Vector3).copy(args.boundsMin);
  (u.studioBoundsSize.value as THREE.Vector3).copy(args.boundsSize);
}
