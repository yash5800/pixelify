/**
 * 3dicons-style render look pipeline (post-processing pass).
 *
 * Renders the scene to an HDR color target plus a normal/depth target, then
 * composites through the look shader (Toon, Comic, Pixel, Riso, Line Art,
 * Sketch, Holographic), optional bloom and color adjustments.
 *
 * Ported to work standalone on top of plain three.js.
 */
import * as THREE from 'three';
import {
  MODEL3D_COLOR_CONTROLS,
  MODEL3D_STYLE_MODE,
  hasColorAdjustments,
  normalizeColorAdjustments,
  resolveLookSettings,
} from './model3dPresets';

const FULLSCREEN_VERTEX = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const COLOR_ADJUSTMENT_SHADER = `
uniform float colorAdjustmentsActive;
uniform float brightness, contrast, saturation, vibrance, warmth, tint;
vec3 adjustColor(vec3 color) {
  color *= exp2(brightness * 2.0);
  // Warm/cool and green/magenta balance; neutral settings are exact identity.
  color *= exp2(vec3(warmth * 0.35 + tint * 0.15, -tint * 0.3, -warmth * 0.35 + tint * 0.15));
  color = clamp((color - 0.5) * (1.0 + contrast) + 0.5, 0.0, 1.0);
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  float maximum = max(color.r, max(color.g, color.b));
  float minimum = min(color.r, min(color.g, color.b));
  float chroma = (maximum - minimum) / max(maximum, 0.00001);
  // Vibrance gives muted colors more adjustment than already vivid colors.
  color = mix(vec3(luma), color, 1.0 + vibrance * (1.0 - chroma));
  color = mix(vec3(luma), color, 1.0 + saturation);
  return clamp(color, 0.0, 1.0);
}
`;

const LOOK_FRAGMENT_SHADER = `
uniform sampler2D colorBuffer;
uniform sampler2D normalBuffer;
uniform sampler2D depthBuffer;
uniform vec2 cssSize;
uniform float bands;
uniform float inkWidth;
uniform float dots;
uniform float dotSize;
uniform float dotSpacing;
uniform float dotAngle;
uniform vec3 dotColor;
uniform vec3 inkColor;
uniform float stylized;
uniform float lookMode;
uniform float opaqueBackground;
uniform vec3 sceneColor;
uniform float pixelSize, pixelLevels, pixelDither;
uniform vec3 risoShadow, risoLight, paperColor;
uniform float grain, misregister;
uniform float lineFill, lineBackground;
uniform float hatchSpacing, hatchAngle, sketchColor;
uniform float holoIntensity, holoHue, holoScale, holoEdge;
uniform sampler2D bloomNear, bloomMid, bloomWide;
uniform float bloomStrength, bloomRadius;
uniform vec3 bloomTint;
uniform bool orthographicCamera;
uniform float cameraNear;
uniform float cameraFar;
varying vec2 vUv;
#include <packing>
${COLOR_ADJUSTMENT_SHADER}
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
const vec3 BLUEPRINT = vec3(0.12, 0.29, 0.58);
float viewDepth(vec2 uv) {
  float depth = texture2D(depthBuffer, uv).x;
  return orthographicCamera ? -orthographicDepthToViewZ(depth, cameraNear, cameraFar) : -perspectiveDepthToViewZ(depth, cameraNear, cameraFar);
}
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
float bayer4(vec2 p) {
  vec2 q = mod(p, 4.0);
  int i = int(q.x) + int(q.y) * 4;
  float m[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
  return (m[i] + 0.5) / 16.0;
}
vec3 spectrum(float h) {
  return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
}
// Depth detects silhouettes/occlusion; normal discontinuities find creases.
float inkEdge(vec2 uv, vec3 n, float width) {
  float edge = 0.0;
  float centerDepth = viewDepth(uv);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.78539816339;
    vec2 at = uv + vec2(cos(a), sin(a)) * width / cssSize;
    vec4 other = texture2D(normalBuffer, at);
    float silhouette = 1.0 - step(0.5, other.a);
    float crease = smoothstep(0.18, 0.5, 1.0 - dot(n, other.xyz * 2.0 - 1.0));
    float depthEdge = smoothstep(0.015, 0.05, abs(viewDepth(at) - centerDepth) / max(centerDepth, 0.01));
    edge = max(edge, max(silhouette, max(crease, depthEdge)));
  }
  return edge * step(0.01, width);
}
vec3 blueprintGround(vec2 px) {
  vec2 g = abs(fract(px / 24.0) - 0.5) * 24.0;
  return mix(BLUEPRINT, vec3(1.0), (1.0 - smoothstep(0.0, 1.0, min(g.x, g.y))) * 0.14);
}
void main() {
  vec2 uv = vUv;
  // Pixel: sample one point per block, so silhouettes and alpha are blocky too.
  vec2 block = max(pixelSize, 1.0) / cssSize;
  if (lookMode > 2.5 && lookMode < 3.5) uv = (floor(vUv / block) + 0.5) * block;
  vec4 base = texture2D(colorBuffer, uv);
  vec4 normal = texture2D(normalBuffer, uv);
  float mask = step(0.5, normal.a);
  gl_FragColor = base;
  // Three renders ordinary scene backgrounds without tone mapping.
  if (mask > 0.5) {
    #include <tonemapping_fragment>
  }
  #include <colorspace_fragment>
  vec3 color = gl_FragColor.rgb;
  float outputAlpha = base.a;
  vec2 px = vUv * cssSize;
  if (stylized > 0.5 && mask > 0.5) {
    float luminance = dot(color, LUMA);
    vec3 n = normal.xyz * 2.0 - 1.0;
    if (lookMode < 2.5) {
      float level = floor(luminance * bands) / bands + 0.5 / bands;
      color *= mix(1.0, level / max(luminance, 0.025), 0.8);
      float edge = inkEdge(uv, n, inkWidth);
      if (lookMode > 1.5) {
        // Small registration offset only inside the model; never bleed onto alpha.
        vec2 shift = vec2(1.1 / cssSize.x, 0.0);
        float redEdge = abs(normal.a - texture2D(normalBuffer, uv + shift).a);
        float blueEdge = abs(normal.a - texture2D(normalBuffer, uv - shift).a);
        color = mix(color, vec3(0.96, 0.12, 0.40), redEdge * 0.35);
        color = mix(color, vec3(0.07, 0.77, 0.9), blueEdge * 0.35);
        float c = cos(dotAngle), s = sin(dotAngle);
        vec2 printUv = mat2(c, -s, s, c) * px / dotSpacing;
        float radius = (dotSize * 0.5 / dotSpacing) * mix(0.205, 1.0, 1.0 - smoothstep(0.08, 0.82, luminance));
        float distanceToDot = length(fract(printUv) - 0.5);
        float aa = max(fwidth(distanceToDot), 0.005);
        float dotInk = (1.0 - smoothstep(radius - aa, radius + aa, distanceToDot)) * step(0.001, dotSize);
        color = mix(color, dotColor, dotInk * dots * (1.0 - smoothstep(0.65, 0.95, luminance)));
      }
      color = mix(color, inkColor, edge * 0.9);
    } else if (lookMode < 3.5) {
      // Pixel: per-channel levels with ordered dithering, then a one-block outline.
      float levels = max(pixelLevels, 2.0) - 1.0;
      float dither = (bayer4(floor(vUv / block)) - 0.5) * pixelDither;
      color = clamp(floor(color * levels + 0.5 + dither) / levels, 0.0, 1.0);
      float outside = 0.0;
      for (int i = 0; i < 4; i++) {
        vec2 dir = vec2(i == 0 ? 1.0 : i == 1 ? -1.0 : 0.0, i == 2 ? 1.0 : i == 3 ? -1.0 : 0.0);
        outside = max(outside, 1.0 - step(0.5, texture2D(normalBuffer, uv + dir * block).a));
      }
      color = mix(color, inkColor, outside * step(0.01, inkWidth));
    } else if (lookMode < 4.5) {
      // Riso: two inks overprinted on paper. The shadow layer is offset to mimic misregistration.
      vec4 shifted = texture2D(colorBuffer, uv + vec2(misregister, -misregister * 0.6) / cssSize);
      gl_FragColor = shifted;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      float shadowLum = dot(gl_FragColor.rgb, LUMA);
      float g = (hash(floor(px)) - 0.5) * grain * 0.4;
      // Wide ramps so midtones carry both inks even on light, studio-lit icons.
      float shadowInk = 1.0 - smoothstep(0.3, 0.82, shadowLum + g);
      float lightInk = 1.0 - smoothstep(0.55, 0.98, luminance + g);
      color = paperColor * mix(vec3(1.0), risoLight, lightInk) * mix(vec3(1.0), risoShadow, shadowInk);
    } else if (lookMode < 5.5) {
      // Line art: lines over a faded fill; a transparent export keeps only lines and fill.
      float edge = inkEdge(uv, n, inkWidth);
      vec3 ground = lineBackground > 1.5 ? blueprintGround(px) : lineBackground > 0.5 ? paperColor : sceneColor;
      vec3 lineColor = lineBackground > 1.5 ? vec3(0.94, 0.97, 1.0) : inkColor;
      color = mix(mix(ground, color, lineFill), lineColor, edge);
      if (opaqueBackground < 0.5) {
        outputAlpha = base.a * max(edge, lineFill);
        color = mix(color, lineColor, step(lineFill, edge));
      }
    } else if (lookMode < 6.5) {
      // Sketch: cross-hatching that densifies in shadow, slightly wobbly, with pencil outlines.
      float edge = inkEdge(uv, n, inkWidth);
      float a = radians(hatchAngle);
      vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * px;
      float s = max(hatchSpacing, 1.5);
      float wobble = sin(q.x * 0.07) * 0.8;
      float first = 1.0 - smoothstep(0.08, 0.24, abs(fract((q.y + wobble) / s) - 0.5));
      float second = 1.0 - smoothstep(0.08, 0.24, abs(fract((-q.x + wobble) / s) - 0.5));
      float dark = 1.0 - luminance;
      float hatch = clamp(first * smoothstep(0.28, 0.45, dark) + second * smoothstep(0.58, 0.75, dark), 0.0, 1.0);
      hatch *= 0.7 + 0.3 * hash(floor(px * 0.5));
      color = mix(mix(paperColor, color, sketchColor), inkColor, max(hatch * 0.75, edge * 0.9));
    } else {
      // Holographic: angle-dependent rainbow foil screened over the shaded surface.
      float fresnel = 1.0 - abs(n.z);
      float h = fract(dot(n.xy, vec2(0.5, 0.3)) * holoScale + fresnel * 0.5 + holoHue / 360.0);
      // Replace hue but keep the surface's shading, so light materials still read as foil.
      vec3 foil = mix(spectrum(h), vec3(1.0), 0.2) * (0.45 + 0.6 * luminance);
      float amount = holoIntensity * mix(1.0, smoothstep(0.2, 0.9, fresnel), holoEdge);
      color = mix(color, foil, amount * 0.8);
    }
  } else if (stylized > 0.5 && opaqueBackground > 0.5) {
    // Paper looks replace the scene background; transparent exports stay transparent.
    if (lookMode > 3.5 && lookMode < 4.5) color = paperColor * (1.0 - (hash(floor(px)) - 0.5) * grain * 0.08);
    else if (lookMode > 4.5 && lookMode < 5.5 && lineBackground > 1.5) color = blueprintGround(px);
    else if (lookMode > 4.5 && lookMode < 5.5 && lineBackground > 0.5) color = paperColor;
    else if (lookMode > 5.5 && lookMode < 6.5) color = paperColor;
  }
  if (bloomStrength > 0.0) {
    vec3 glow = texture2D(bloomNear, vUv).rgb * mix(0.65, 0.1, bloomRadius)
      + texture2D(bloomMid, vUv).rgb * 0.25
      + texture2D(bloomWide, vUv).rgb * mix(0.1, 0.65, bloomRadius);
    // Highlight extraction/blur stay HDR; convert the halo once before compositing.
    gl_FragColor = vec4(glow * bloomStrength * bloomTint, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    vec3 halo = clamp(gl_FragColor.rgb, 0.0, 1.0);
    float haloAlpha = max(halo.r, max(halo.g, halo.b));
    float alphaBefore = outputAlpha;
    outputAlpha = alphaBefore + haloAlpha * (1.0 - alphaBefore);
    // Screen the light onto the model. Outside it, use ordinary alpha-over so
    // a transparent PNG composites like the solid preview on any background.
    vec3 basePremultiplied = clamp(color, 0.0, 1.0) * alphaBefore;
    vec3 onSurface = 1.0 - (1.0 - basePremultiplied) * (1.0 - halo);
    vec3 outsideSurface = basePremultiplied * (1.0 - haloAlpha) + halo;
    vec3 premultiplied = mix(outsideSurface, onSurface, mask);
    color = outputAlpha > 0.00001 ? premultiplied / outputAlpha : vec3(0.0);
  }
  if (colorAdjustmentsActive > 0.5 && outputAlpha > 0.00001) color = adjustColor(clamp(color, 0.0, 1.0));
  gl_FragColor = vec4(clamp(color, 0.0, 1.0), outputAlpha);
}
`;

const BLOOM_EXTRACT_FRAGMENT = `
uniform sampler2D colorBuffer, normalBuffer;
uniform float threshold;
varying vec2 vUv;
void main() {
  vec3 color = texture2D(colorBuffer, vUv).rgb;
  float mask = step(0.5, texture2D(normalBuffer, vUv).a);
  float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
  float knee = max(0.1, threshold * 0.25);
  float weight = smoothstep(max(0.0, threshold - knee), threshold + knee, luminance);
  gl_FragColor = vec4(color * weight * mask, 1.0);
}`;

const BLOOM_BLUR_FRAGMENT = `
uniform sampler2D source;
uniform vec2 stepUv;
varying vec2 vUv;
void main() {
  vec3 color = texture2D(source, vUv).rgb * 0.2270270270;
  color += (texture2D(source, vUv + stepUv).rgb + texture2D(source, vUv - stepUv).rgb) * 0.1945945946;
  color += (texture2D(source, vUv + stepUv * 2.0).rgb + texture2D(source, vUv - stepUv * 2.0).rgb) * 0.1216216216;
  color += (texture2D(source, vUv + stepUv * 3.0).rgb + texture2D(source, vUv - stepUv * 3.0).rgb) * 0.0540540541;
  color += (texture2D(source, vUv + stepUv * 4.0).rgb + texture2D(source, vUv - stepUv * 4.0).rgb) * 0.0162162162;
  gl_FragColor = vec4(color, 1.0);
}`;

class FullscreenQuad {
  private mesh: THREE.Mesh;
  private geometry = new THREE.BufferGeometry();
  private orthoCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor(material: THREE.Material) {
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
    this.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
  }

  get material(): THREE.Material {
    return this.mesh.material as THREE.Material;
  }

  set material(m: THREE.Material) {
    this.mesh.material = m;
  }

  render(renderer: THREE.WebGLRenderer) {
    renderer.render(this.mesh, this.orthoCamera);
  }

  dispose() {
    this.geometry.dispose();
  }
}

function makeTarget(): THREE.WebGLRenderTarget {
  return new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
}

class BloomPipeline {
  private bright = makeTarget();
  private horizontal = [makeTarget(), makeTarget(), makeTarget()];
  private vertical = [makeTarget(), makeTarget(), makeTarget()];
  private extract = new THREE.ShaderMaterial({
    uniforms: {
      colorBuffer: { value: null },
      normalBuffer: { value: null },
      threshold: { value: 1 },
    },
    vertexShader: FULLSCREEN_VERTEX,
    fragmentShader: BLOOM_EXTRACT_FRAGMENT,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    toneMapped: false,
  });
  private blur = new THREE.ShaderMaterial({
    uniforms: {
      source: { value: null },
      stepUv: { value: new THREE.Vector2() },
    },
    vertexShader: FULLSCREEN_VERTEX,
    fragmentShader: BLOOM_BLUR_FRAGMENT,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    toneMapped: false,
  });
  private quad = new FullscreenQuad(this.extract);

  get textures(): THREE.Texture[] {
    return this.vertical.map((t) => t.texture);
  }

  render(
    renderer: THREE.WebGLRenderer,
    colorTexture: THREE.Texture,
    normalTexture: THREE.Texture,
    width: number,
    height: number,
    threshold: number
  ) {
    const scale = Math.min(0.5, 1024 / Math.max(width, height, 1));
    let w = Math.max(1, Math.ceil(width * scale));
    let h = Math.max(1, Math.ceil(height * scale));
    this.bright.setSize(w, h);
    this.extract.uniforms.colorBuffer.value = colorTexture;
    this.extract.uniforms.normalBuffer.value = normalTexture;
    this.extract.uniforms.threshold.value = threshold;
    this.quad.material = this.extract;
    renderer.setRenderTarget(this.bright);
    this.quad.render(renderer);
    let source = this.bright.texture;
    for (let i = 0; i < 3; i++) {
      this.horizontal[i].setSize(w, h);
      this.vertical[i].setSize(w, h);
      this.quad.material = this.blur;
      this.blur.uniforms.source.value = source;
      this.blur.uniforms.stepUv.value.set(1.5 / w, 0);
      renderer.setRenderTarget(this.horizontal[i]);
      this.quad.render(renderer);
      this.blur.uniforms.source.value = this.horizontal[i].texture;
      this.blur.uniforms.stepUv.value.set(0, 1.5 / h);
      renderer.setRenderTarget(this.vertical[i]);
      this.quad.render(renderer);
      source = this.vertical[i].texture;
      w = Math.max(1, Math.ceil(w / 2));
      h = Math.max(1, Math.ceil(h / 2));
    }
  }

  dispose() {
    this.bright.dispose();
    [...this.horizontal, ...this.vertical].forEach((t) => t.dispose());
    this.extract.dispose();
    this.blur.dispose();
    this.quad.dispose();
  }
}

export interface LookRenderConfig {
  /** Look id ("studio" | "toon" | "comic" | ... | "wireframe") */
  preset: string;
  bloom: boolean;
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
  bloomTint: string;
  pixelSize: number;
  pixelLevels: number;
  pixelDither: number;
  risoShadow: string;
  risoLight: string;
  grain: number;
  misregister: number;
  paperColor: string;
  wireframeSurface: boolean;
  lineFill: number;
  lineBackground: string;
  hatchSpacing: number;
  hatchAngle: number;
  sketchColor: number;
  holoIntensity: number;
  holoHue: number;
  holoScale: number;
  holoEdge: number;
  colorAdjustments: ReturnType<typeof normalizeColorAdjustments>;
  dotSize: number;
  dotSpacing: number;
  dotAngle: number;
  dotColor: string;
  inkColor: string;
  bands: number;
  outline: number;
  dots: number;
}

export function resolveLookConfig(
  lookId: string | undefined,
  lookSettings: Parameters<typeof resolveLookSettings>[1]
): LookRenderConfig {
  const s = resolveLookSettings(lookId, lookSettings);
  return s as unknown as LookRenderConfig;
}

export class Model3DLookRenderer {
  private color = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  private normals = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  private normalMaterial = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
  private material: THREE.ShaderMaterial;
  private quad: FullscreenQuad;
  private bloom: BloomPipeline | null = null;
  private size = new THREE.Vector2();
  private cssSize = new THREE.Vector2();
  private wireMaterial = new THREE.MeshBasicMaterial({ wireframe: true, side: THREE.DoubleSide });
  private surfaceWireMaterial = new THREE.MeshBasicMaterial({
    wireframe: true,
    side: THREE.FrontSide,
    depthWrite: false,
  });
  private surfaceDepthMaterial = new THREE.MeshDepthMaterial({ colorWrite: false, side: THREE.DoubleSide });

  constructor() {
    this.surfaceWireMaterial.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n gl_Position.z -= 0.00001 * gl_Position.w;'
      );
    };
    this.normals.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        colorBuffer: { value: this.color.texture },
        normalBuffer: { value: this.normals.texture },
        depthBuffer: { value: this.normals.depthTexture },
        cssSize: { value: new THREE.Vector2(1, 1) },
        bloomNear: { value: null },
        bloomMid: { value: null },
        bloomWide: { value: null },
        bloomStrength: { value: 0 },
        bloomRadius: { value: 0.5 },
        bloomTint: { value: new THREE.Color() },
        colorAdjustmentsActive: { value: 0 },
        brightness: { value: 0 },
        contrast: { value: 0 },
        saturation: { value: 0 },
        vibrance: { value: 0 },
        warmth: { value: 0 },
        tint: { value: 0 },
        stylized: { value: 0 },
        lookMode: { value: 0 },
        opaqueBackground: { value: 1 },
        sceneColor: { value: new THREE.Color() },
        pixelSize: { value: 8 },
        pixelLevels: { value: 5 },
        pixelDither: { value: 0.5 },
        risoShadow: { value: new THREE.Color() },
        risoLight: { value: new THREE.Color() },
        paperColor: { value: new THREE.Color() },
        grain: { value: 0 },
        misregister: { value: 0 },
        lineFill: { value: 0 },
        lineBackground: { value: 0 },
        hatchSpacing: { value: 5 },
        hatchAngle: { value: 45 },
        sketchColor: { value: 0 },
        holoIntensity: { value: 0 },
        holoHue: { value: 0 },
        holoScale: { value: 2 },
        holoEdge: { value: 0 },
        bands: { value: 4 },
        inkWidth: { value: 1 },
        dots: { value: 0 },
        dotSize: { value: 4.7 },
        dotSpacing: { value: 6 },
        dotAngle: { value: 0 },
        dotColor: { value: new THREE.Color() },
        inkColor: { value: new THREE.Color() },
        orthographicCamera: { value: false },
        cameraNear: { value: 0.1 },
        cameraFar: { value: 100 },
      },
      vertexShader: FULLSCREEN_VERTEX,
      fragmentShader: LOOK_FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
    });
    this.quad = new FullscreenQuad(this.material);
  }

  render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    lookId: string | undefined,
    lookSettings: Parameters<typeof resolveLookSettings>[1]
  ) {
    const n = resolveLookConfig(lookId, lookSettings);
    // Wireframe look with flat full-triangle wire render path is handled by the layer.
    if (n.preset === 'wireframe' && !n.wireframeSurface) {
      const prevOverride = scene.overrideMaterial;
      const prevShadow = renderer.shadowMap.autoUpdate;
      const hidden = this.hideHelpers(scene);
      this.wireMaterial.color.set(n.inkColor);
      try {
        scene.overrideMaterial = this.wireMaterial;
        renderer.shadowMap.autoUpdate = false;
        this.renderLook(renderer, scene, camera, n, 1024);
      } finally {
        this.restoreHelpers(hidden);
        scene.overrideMaterial = prevOverride;
        renderer.shadowMap.autoUpdate = prevShadow;
      }
      return;
    }
    this.renderLook(renderer, scene, camera, n, 1024);
  }

  /**
   * Shadow-catcher planes and the contact-shadow blob are scene helpers, not
   * model geometry. Hide them while building the normal mask / wireframe
   * overlay so they never get painted as geometry or cast mask artefacts.
   */
  private hideHelpers(scene: THREE.Scene): THREE.Object3D[] {
    const hidden: THREE.Object3D[] = [];
    scene.traverse((obj) => {
      if (obj.userData?.pixelifyModel3dHelper && obj.visible) {
        obj.visible = false;
        hidden.push(obj);
      }
    });
    return hidden;
  }

  private restoreHelpers(hidden: THREE.Object3D[]) {
    for (const obj of hidden) obj.visible = true;
  }

  private renderSurface(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    look: LookRenderConfig
  ) {
    renderer.render(scene, camera);
    if (look.preset !== 'wireframe' || !look.wireframeSurface) return;
    const prevOverride = scene.overrideMaterial;
    const prevBackground = scene.background;
    const prevAutoClear = renderer.autoClear;
    const prevShadow = renderer.shadowMap.autoUpdate;
    const hidden = this.hideHelpers(scene);
    try {
      renderer.autoClear = false;
      renderer.shadowMap.autoUpdate = false;
      scene.background = null;
      scene.overrideMaterial = this.surfaceDepthMaterial;
      renderer.render(scene, camera);
      this.surfaceWireMaterial.color.set(look.inkColor);
      scene.overrideMaterial = this.surfaceWireMaterial;
      renderer.render(scene, camera);
    } finally {
      this.restoreHelpers(hidden);
      scene.overrideMaterial = prevOverride;
      scene.background = prevBackground;
      renderer.autoClear = prevAutoClear;
      renderer.shadowMap.autoUpdate = prevShadow;
    }
  }

  private renderLook(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    look: LookRenderConfig,
    _refractionSize: number
  ) {
    const styleMode = MODEL3D_STYLE_MODE[look.preset] ?? 0;
    const stylized = styleMode > 0;
    const bloomOn = Boolean(look.bloom && look.bloomStrength > 0);
    const adjustments = normalizeColorAdjustments(look.colorAdjustments);
    const hasAdjust = hasColorAdjustments(adjustments);
    if (!stylized && !bloomOn && !hasAdjust) {
      this.renderSurface(renderer, scene, camera, look);
      return;
    }
    renderer.getDrawingBufferSize(this.size);
    renderer.getSize(this.cssSize);
    const width = Math.max(1, Math.round(this.size.x));
    const height = Math.max(1, Math.round(this.size.y));
    this.color.setSize(width, height);
    this.normals.setSize(width, height);

    const u = this.material.uniforms;
    u.cssSize.value.set(Math.max(1, this.cssSize.x), Math.max(1, this.cssSize.y));
    u.colorAdjustmentsActive.value = hasAdjust ? 1 : 0;
    for (const { key } of MODEL3D_COLOR_CONTROLS) {
      u[key].value = adjustments[key] / 100;
    }
    u.stylized.value = stylized ? 1 : 0;
    u.lookMode.value = styleMode;
    const bg = scene.background;
    const opaqueBackground = Boolean(bg);
    u.opaqueBackground.value = opaqueBackground ? 1 : 0;
    if (bg instanceof THREE.Color) {
      u.sceneColor.value.copy(bg).convertLinearToSRGB();
    } else {
      u.sceneColor.value.setRGB(1, 1, 1);
    }
    u.pixelSize.value = look.pixelSize;
    u.pixelLevels.value = look.pixelLevels;
    u.pixelDither.value = look.pixelDither;
    u.grain.value = look.grain;
    u.misregister.value = look.misregister;
    u.lineFill.value = look.lineFill;
    u.lineBackground.value =
      ({ scene: 0, paper: 1, blueprint: 2 } as Record<string, number>)[look.lineBackground] ?? 0;
    u.hatchSpacing.value = look.hatchSpacing;
    u.hatchAngle.value = look.hatchAngle;
    u.sketchColor.value = look.sketchColor;
    u.holoIntensity.value = look.holoIntensity;
    u.holoHue.value = look.holoHue;
    u.holoScale.value = look.holoScale;
    u.holoEdge.value = look.holoEdge;
    u.bloomStrength.value = bloomOn ? look.bloomStrength : 0;
    u.bloomRadius.value = look.bloomRadius;
    u.bloomTint.value.set(look.bloomTint);
    u.bands.value = look.bands;
    u.inkWidth.value = look.outline;
    u.dots.value = look.dots;
    u.dotSize.value = look.dotSize;
    u.dotSpacing.value = look.dotSpacing;
    u.dotAngle.value = THREE.MathUtils.degToRad(look.dotAngle);
    u.dotColor.value.set(look.dotColor).convertLinearToSRGB();
    u.inkColor.value.set(look.inkColor).convertLinearToSRGB();
    u.risoShadow.value.set(look.risoShadow).convertLinearToSRGB();
    u.risoLight.value.set(look.risoLight).convertLinearToSRGB();
    u.paperColor.value.set(look.paperColor).convertLinearToSRGB();
    u.orthographicCamera.value = camera instanceof THREE.OrthographicCamera;
    u.cameraNear.value = (camera as THREE.PerspectiveCamera | THREE.OrthographicCamera).near;
    u.cameraFar.value = (camera as THREE.PerspectiveCamera | THREE.OrthographicCamera).far;

    const prevTarget = renderer.getRenderTarget();
    const prevBackground = scene.background;
    const prevOverride = scene.overrideMaterial;
    const prevClearColor = renderer.getClearColor(new THREE.Color());
    const prevClearAlpha = renderer.getClearAlpha();
    const prevAutoClear = renderer.autoClear;
    const prevShadow = renderer.shadowMap.autoUpdate;
    try {
      renderer.autoClear = true;
      renderer.setRenderTarget(this.color);
      this.renderSurface(renderer, scene, camera, look);
      scene.background = null;
      scene.overrideMaterial = this.normalMaterial;
      renderer.shadowMap.autoUpdate = false;
      renderer.setClearColor(0, 0);
      renderer.setRenderTarget(this.normals);
      const hiddenForMask = this.hideHelpers(scene);
      try {
        renderer.render(scene, camera);
      } finally {
        this.restoreHelpers(hiddenForMask);
      }
      if (bloomOn) {
        if (!this.bloom) this.bloom = new BloomPipeline();
        this.bloom.render(
          renderer,
          this.color.texture,
          this.normals.texture,
          Math.max(1, this.cssSize.x),
          Math.max(1, this.cssSize.y),
          look.bloomThreshold
        );
        [u.bloomNear.value, u.bloomMid.value, u.bloomWide.value] = this.bloom.textures;
      }
      renderer.setRenderTarget(prevTarget);
      this.quad.render(renderer);
    } finally {
      scene.background = prevBackground;
      scene.overrideMaterial = prevOverride;
      renderer.shadowMap.autoUpdate = prevShadow;
      renderer.autoClear = prevAutoClear;
      renderer.setClearColor(prevClearColor, prevClearAlpha);
      renderer.setRenderTarget(prevTarget);
    }
  }

  dispose() {
    this.wireMaterial.dispose();
    this.surfaceWireMaterial.dispose();
    this.surfaceDepthMaterial.dispose();
    this.color.dispose();
    this.normals.dispose();
    this.normalMaterial.dispose();
    this.material.dispose();
    this.quad.dispose();
    this.bloom?.dispose();
  }
}

export function createModel3DLookRenderer(): Model3DLookRenderer {
  return new Model3DLookRenderer();
}
