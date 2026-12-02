/**
 * WebGL2-accelerated Photo Colorizer post-processor.
 *
 * Replaces multi-million-pixel CPU JS loops (bilinear `ab` upsampling,
 * sRGB -> Lab lightness extraction, tone/saturation adjustments, Lab -> sRGB)
 * with a single GPU fragment shader pass. Falls back cleanly to `null` if
 * WebGL2 or texture size limits are unavailable.
 */
import { createCanvas, get2d } from './image';

export interface PhotoColorizerRenderParams {
  source: HTMLCanvasElement;
  abA: Float32Array;
  abB: Float32Array;
  abWidth: number;
  abHeight: number;
  lightnessOffset: number;
  contrastFactor: number;
  chromaFactor: number;
}

const VERTEX_SHADER = `#version 300 es
precision highp float;
void main() {
  vec2 pos = vec2(
    float((gl_VertexID & 1) << 2) - 1.0,
    float((gl_VertexID & 2) << 1) - 1.0
  );
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform sampler2D uSource;
uniform sampler2D uChroma;
uniform vec2 uTargetSize;
uniform vec2 uAbSize;
uniform float uLightnessOffset;
uniform float uContrastFactor;
uniform float uChromaFactor;

out vec4 outColor;

const float XN = 0.95047;
const float YN = 1.0;
const float ZN = 1.08883;
const float EPSILON = 216.0 / 24389.0;
const float KAPPA = 24389.0 / 27.0;

float srgbToLinear(float c) {
  return c <= 0.04045 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4);
}

float linearToSrgb(float v) {
  float c = clamp(v, 0.0, 1.0);
  return c <= 0.0031308 ? 12.92 * c : 1.055 * pow(c, 1.0 / 2.4) - 0.055;
}

float labF(float t) {
  return t > EPSILON ? pow(t, 1.0 / 3.0) : (KAPPA * t + 16.0) / 116.0;
}

float labFinv(float t) {
  float cube = t * t * t;
  return cube > EPSILON ? cube : (116.0 * t - 16.0) / KAPPA;
}

vec2 sampleAbBilinear(float px, float py) {
  float sx = clamp(px * (uAbSize.x / uTargetSize.x) - 0.5, 0.0, uAbSize.x - 1.0);
  float sy = clamp(py * (uAbSize.y / uTargetSize.y) - 0.5, 0.0, uAbSize.y - 1.0);

  int x0 = int(floor(sx));
  int y0 = int(floor(sy));
  int x1 = min(int(uAbSize.x) - 1, x0 + 1);
  int y1 = min(int(uAbSize.y) - 1, y0 + 1);
  float fx = sx - float(x0);
  float fy = sy - float(y0);

  vec2 c00 = texelFetch(uChroma, ivec2(x0, y0), 0).rg;
  vec2 c10 = texelFetch(uChroma, ivec2(x1, y0), 0).rg;
  vec2 c01 = texelFetch(uChroma, ivec2(x0, y1), 0).rg;
  vec2 c11 = texelFetch(uChroma, ivec2(x1, y1), 0).rg;

  vec2 top = mix(c00, c10, fx);
  vec2 bottom = mix(c01, c11, fx);
  return mix(top, bottom, fy);
}

void main() {
  float px = gl_FragCoord.x;
  float py = uTargetSize.y - gl_FragCoord.y;

  ivec2 srcCoord = ivec2(
    clamp(int(floor(px)), 0, int(uTargetSize.x) - 1),
    clamp(int(floor(py)), 0, int(uTargetSize.y) - 1)
  );
  vec3 srgb = texelFetch(uSource, srcCoord, 0).rgb;

  float lr = srgbToLinear(srgb.r);
  float lg = srgbToLinear(srgb.g);
  float lb = srgbToLinear(srgb.b);
  float y = (0.2126729 * lr + 0.7151522 * lg + 0.072175 * lb) / YN;
  float L = 116.0 * labF(y) - 16.0;

  vec2 ab = sampleAbBilinear(px, py) * uChromaFactor;
  float lightness = 50.0 + (L + uLightnessOffset - 50.0) * uContrastFactor;

  float fy = (lightness + 16.0) / 116.0;
  float fx = fy + ab.x / 500.0;
  float fz = fy - ab.y / 200.0;

  float x = XN * labFinv(fx);
  float yOut = YN * labFinv(fy);
  float z = ZN * labFinv(fz);

  float rLin = 3.2404542 * x - 1.5371385 * yOut - 0.4985314 * z;
  float gLin = -0.969266 * x + 1.8760108 * yOut + 0.041556 * z;
  float bLin = 0.0556434 * x - 0.2040259 * yOut + 1.0572252 * z;

  outColor = vec4(
    linearToSrgb(rLin),
    linearToSrgb(gLin),
    linearToSrgb(bLin),
    1.0
  );
}
`;

interface GlState {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  program: WebGLProgram;
  vao: WebGLVertexArrayObject;
  sourceTex: WebGLTexture;
  chromaTex: WebGLTexture;
  maxTextureSize: number;
  uSource: WebGLUniformLocation | null;
  uChroma: WebGLUniformLocation | null;
  uTargetSize: WebGLUniformLocation | null;
  uAbSize: WebGLUniformLocation | null;
  uLightnessOffset: WebGLUniformLocation | null;
  uContrastFactor: WebGLUniformLocation | null;
  uChromaFactor: WebGLUniformLocation | null;
  lastSource: HTMLCanvasElement | null;
  lastAbA: Float32Array | null;
  lastAbB: Float32Array | null;
  packedAb: Float32Array | null;
}

let cachedGl: GlState | null = null;
let webglDisabled = false;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function getGlState(): GlState | null {
  if (webglDisabled || typeof document === 'undefined') return null;
  if (cachedGl && !cachedGl.gl.isContextLost()) return cachedGl;
  cachedGl = null;

  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  if (!gl) {
    webglDisabled = true;
    return null;
  }

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    webglDisabled = true;
    return null;
  }

  const program = gl.createProgram();
  const vao = gl.createVertexArray();
  const sourceTex = gl.createTexture();
  const chromaTex = gl.createTexture();

  if (!program || !vao || !sourceTex || !chromaTex) {
    if (program) gl.deleteProgram(program);
    if (vao) gl.deleteVertexArray(vao);
    if (sourceTex) gl.deleteTexture(sourceTex);
    if (chromaTex) gl.deleteTexture(chromaTex);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    webglDisabled = true;
    return null;
  }

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    gl.deleteVertexArray(vao);
    gl.deleteTexture(sourceTex);
    gl.deleteTexture(chromaTex);
    webglDisabled = true;
    return null;
  }

  for (const tex of [sourceTex, chromaTex]) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;

  cachedGl = {
    canvas,
    gl,
    program,
    vao,
    sourceTex,
    chromaTex,
    maxTextureSize: maxTextureSize || 4096,
    uSource: gl.getUniformLocation(program, 'uSource'),
    uChroma: gl.getUniformLocation(program, 'uChroma'),
    uTargetSize: gl.getUniformLocation(program, 'uTargetSize'),
    uAbSize: gl.getUniformLocation(program, 'uAbSize'),
    uLightnessOffset: gl.getUniformLocation(program, 'uLightnessOffset'),
    uContrastFactor: gl.getUniformLocation(program, 'uContrastFactor'),
    uChromaFactor: gl.getUniformLocation(program, 'uChromaFactor'),
    lastSource: null,
    lastAbA: null,
    lastAbB: null,
    packedAb: null,
  };

  return cachedGl;
}

/**
 * Render the colorized image on GPU via WebGL2. Returns `null` if WebGL2 is
 * unavailable or exceeds GPU texture bounds so the caller can fall back to CPU.
 */
export function renderColorizedWebGL2(
  params: PhotoColorizerRenderParams
): HTMLCanvasElement | null {
  const state = getGlState();
  if (!state) return null;

  const {
    source,
    abA,
    abB,
    abWidth,
    abHeight,
    lightnessOffset,
    contrastFactor,
    chromaFactor,
  } = params;
  const width = source.width;
  const height = source.height;
  if (
    width > state.maxTextureSize ||
    height > state.maxTextureSize ||
    abWidth > state.maxTextureSize ||
    abHeight > state.maxTextureSize
  ) {
    return null;
  }

  const { gl, canvas } = state;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  gl.viewport(0, 0, width, height);
  gl.useProgram(state.program);
  gl.bindVertexArray(state.vao);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, state.sourceTex);
  if (state.lastSource !== source) {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    state.lastSource = source;
  }

  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, state.chromaTex);
  if (state.lastAbA !== abA || state.lastAbB !== abB) {
    const count = abWidth * abHeight;
    if (!state.packedAb || state.packedAb.length !== count * 2) {
      state.packedAb = new Float32Array(count * 2);
    }
    const packed = state.packedAb;
    for (let i = 0; i < count; i++) {
      packed[i * 2] = abA[i];
      packed[i * 2 + 1] = abB[i];
    }
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RG32F,
      abWidth,
      abHeight,
      0,
      gl.RG,
      gl.FLOAT,
      packed
    );
    state.lastAbA = abA;
    state.lastAbB = abB;
  }

  gl.uniform1i(state.uSource, 0);
  gl.uniform1i(state.uChroma, 1);
  gl.uniform2f(state.uTargetSize, width, height);
  gl.uniform2f(state.uAbSize, abWidth, abHeight);
  gl.uniform1f(state.uLightnessOffset, lightnessOffset);
  gl.uniform1f(state.uContrastFactor, contrastFactor);
  gl.uniform1f(state.uChromaFactor, chromaFactor);

  gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (gl.getError() !== gl.NO_ERROR) {
    cachedGl = null;
    webglDisabled = true;
    return null;
  }

  const out = createCanvas(width, height);
  get2d(out).drawImage(canvas, 0, 0);
  return out;
}
