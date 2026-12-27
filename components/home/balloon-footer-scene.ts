import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BALLOON_LETTERS } from './balloon-letter-data';
import { buildBalloonLetter } from './balloon-letter-geometry';

/**
 * Static Three.js scene for the footer balloon wordmark.
 *
 * Uses the same inflated letter meshes and logo palette as the home-page
 * playground, but lays the eight letters out in a single straight line and
 * renders on demand (no animation loop, no interaction). Loaded lazily only
 * when the footer approaches the viewport.
 */

export interface FooterBalloonsSceneOptions {
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  onReady: () => void;
  onFailure: () => void;
}

export interface FooterBalloonsSceneApi {
  dispose(): void;
}

interface FooterLetter {
  group: THREE.Group;
  width: number;
  height: number;
}

export function initFooterBalloons(
  options: FooterBalloonsSceneOptions
): FooterBalloonsSceneApi {
  const { canvas, stage, onReady, onFailure } = options;

  let disposed = false;
  let failed = false;
  let readySent = false;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.04;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-8, 8, 2, -2, 0.1, 100);
  camera.position.set(0, 0, 20);
  camera.lookAt(0, 0, 0);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04).texture;
  room.dispose?.();
  scene.environment = environment;
  if ('environmentIntensity' in scene) {
    (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = 1.05;
  }

  const hemi = new THREE.HemisphereLight(0xffffff, 0x15151c, 0.55);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffffff, 2.5);
  key.position.set(4, 6, 9);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xcfe0ff, 1.7);
  rim.position.set(-7, 3, -4);
  scene.add(rim);

  const fill = new THREE.DirectionalLight(0xffe2c6, 0.85);
  fill.position.set(-4, -3, 7);
  scene.add(fill);

  const balloonMaterial = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.2,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    sheen: 0.35,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color('#ffffff'),
    envMapIntensity: 1.15,
  });

  const letters: FooterLetter[] = BALLOON_LETTERS.map((_, index) => {
    const build = buildBalloonLetter(index, balloonMaterial);
    build.group.position.set(0, 0, 0);
    scene.add(build.group);
    return { group: build.group, width: build.width, height: build.height };
  });

  const GAP = 0.14;
  const VIEW_HEIGHT = 4;
  const totalWidth =
    letters.reduce((sum, letter) => sum + letter.width, 0) +
    GAP * (letters.length - 1);
  const rowHeight = Math.max(...letters.map((letter) => letter.height));

  function layout() {
    if (disposed || failed) return;
    const rect = stage.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);

    const aspect = width / height;
    const worldWidth = VIEW_HEIGHT * aspect;
    camera.left = -worldWidth / 2;
    camera.right = worldWidth / 2;
    camera.top = VIEW_HEIGHT / 2;
    camera.bottom = -VIEW_HEIGHT / 2;
    camera.updateProjectionMatrix();

    // One straight row, centered and kept within the stage on every width.
    const scale = Math.min(
      (worldWidth * 0.94) / totalWidth,
      (VIEW_HEIGHT * 0.78) / rowHeight
    );
    let cursor = -(totalWidth * scale) / 2;
    for (const letter of letters) {
      const w = letter.width * scale;
      letter.group.position.set(cursor + w / 2, 0, 0);
      letter.group.rotation.set(0, 0, 0);
      letter.group.scale.setScalar(scale);
      cursor += w + GAP * scale;
    }
    renderer.render(scene, camera);
  }

  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => layout());
    resizeObserver.observe(stage);
  }
  const onWindowResize = () => layout();
  window.addEventListener('resize', onWindowResize);

  function onContextLost(e: Event) {
    e.preventDefault();
    if (disposed || failed) return;
    failed = true;
    onFailure();
  }
  canvas.addEventListener('webglcontextlost', onContextLost);

  layout();
  if (!readySent) {
    readySent = true;
    onReady();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener('webglcontextlost', onContextLost);
    window.removeEventListener('resize', onWindowResize);
    resizeObserver?.disconnect();
    resizeObserver = null;

    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
    });
    balloonMaterial.dispose();
    environment.dispose();
    pmrem.dispose();
    renderer.dispose();
    scene.clear();
    letters.length = 0;
  }

  return { dispose };
}
