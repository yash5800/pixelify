import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BALLOON_LETTERS } from './balloon-letter-data';
import { buildBalloonLetter } from './balloon-letter-geometry';

/**
 * Plain Three.js scene shared by the footer balloon wordmark and the generic
 * playground variant.
 *
 * Kept outside React/Virtual DOM so the effect body stays readable: this
 * module owns the renderer, environment, letter meshes, spring simulation,
 * raycasted drag interaction, observers and disposal. The `variant` option
 * controls layout only: the playground uses two rows on narrow stages with
 * playful rest tilt/lift, while the footer always uses one tight straight row
 * with zero rest tilt/lift. Interaction, auto-reset and cleanup are shared.
 */

export type BalloonAnnouncement = 'selected' | 'moved' | 'homed' | 'reset';
export type BalloonSceneVariant = 'playground' | 'footer';

export interface BalloonPlaygroundSceneOptions {
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  interactionRoot?: HTMLElement | null;
  homeAnchor?: HTMLElement | null;
  reduceMotion: boolean;
  variant?: BalloonSceneVariant;
  onReady: () => void;
  onFailure: () => void;
  onAnnounce: (event: BalloonAnnouncement, index?: number) => void;
}

export interface BalloonPlaygroundSceneApi {
  dispose(): void;
}

interface LetterState {
  index: number;
  group: THREE.Group;
  half: THREE.Vector3;
  width: number;
  height: number;
  home: THREE.Vector2;
  pos: THREE.Vector2;
  vel: THREE.Vector2;
  target: THREE.Vector2;
  rot: THREE.Vector3;
  rotVel: THREE.Vector3;
  rotTarget: THREE.Vector3;
  tiltX: number;
  tiltY: number;
  z: number;
  zTarget: number;
  dragLift: number;
  hover: number;
  selected: boolean;
  dragging: boolean;
  moved: boolean;
  dragDistance: number;
  downTime: number;
  grabOffset: THREE.Vector2;
  downX: number;
  downY: number;
  pulse: number;
  pulseDuration: number;
  pendingHome: boolean;
  homeDelay: number;
}

export function initBalloonPlayground(
  options: BalloonPlaygroundSceneOptions
): BalloonPlaygroundSceneApi {
  const { canvas, stage, reduceMotion, onReady, onFailure, onAnnounce } = options;
  const interactionRoot = options.interactionRoot ?? canvas;
  const homeAnchor = options.homeAnchor ?? null;
  const isFooter = options.variant === 'footer';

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
  const camera = new THREE.OrthographicCamera(-8, 8, 5, -5, 0.1, 100);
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

  const letters: LetterState[] = BALLOON_LETTERS.map((def, index) => {
    const build = buildBalloonLetter(index, balloonMaterial);
    build.balloon.userData.letterIndex = index;
    build.group.position.set(0, 0, 0);
    scene.add(build.group);
    const restTilt = isFooter ? 0 : def.restTilt;
    const restLift = isFooter ? 0 : def.restLift;
    return {
      index,
      group: build.group,
      half: build.halfExtents.clone(),
      width: build.width,
      height: build.height,
      home: new THREE.Vector2(restLift * 0.5, restLift),
      pos: new THREE.Vector2(restLift * 0.5, restLift),
      vel: new THREE.Vector2(),
      target: new THREE.Vector2(restLift * 0.5, restLift),
      rot: new THREE.Vector3(0, 0, restTilt),
      rotVel: new THREE.Vector3(),
      rotTarget: new THREE.Vector3(0, 0, restTilt),
      tiltX: 0,
      tiltY: 0,
      z: 0,
      zTarget: 0,
      dragLift: 0,
      hover: 0,
      selected: false,
      dragging: false,
      moved: false,
      dragDistance: 0,
      downTime: 0,
      grabOffset: new THREE.Vector2(),
      downX: 0,
      downY: 0,
      pulse: 0,
      pulseDuration: 0,
      pendingHome: false,
      homeDelay: 0,
    };
  });

  // ---------------------------------------------------------------------
  // Layout, bounds, camera
  // ---------------------------------------------------------------------

  const WORLD_HEIGHT = 10;
  let worldWidth = WORLD_HEIGHT * 1.6;
  let stageWidth = 1;
  let stageHeight = 1;
  let baseScale = 1;
  let narrowMode: boolean | null = null;
  let bounds = { left: -7, right: 7, top: 4.7, bottom: -3.8 };

  function computeScale() {
    for (const letter of letters) {
      const tilt = isFooter ? 0 : BALLOON_LETTERS[letter.index].restTilt;
      const cos = Math.cos(Math.abs(tilt));
      const sin = Math.sin(Math.abs(tilt));
      const hw = letter.half.x * cos + letter.half.y * sin;
      const hh = letter.half.y * cos + letter.half.x * sin;
      letter.half.set(hw, hh, letter.half.z);
    }
  }
  computeScale();

  function clampTarget(letter: LetterState, x: number, y: number) {
    const hx = letter.half.x * baseScale;
    const hy = letter.half.y * baseScale;
    return {
      x: Math.min(Math.max(x, bounds.left + hx), bounds.right - hx),
      y: Math.min(Math.max(y, bounds.bottom + hy), bounds.top - hy),
    };
  }

  function layoutLetters(forceHome: boolean) {
    const intrinsicGap = isFooter ? 0.14 : 0.16;
    const rowGap = 0.5;
    const usableW = bounds.right - bounds.left;
    const usableH = bounds.top - bounds.bottom;
    const aspect = stageWidth / Math.max(1, stageHeight);
    const narrow = !isFooter && aspect < 1.45;
    const modeChanged = narrowMode !== narrow;
    narrowMode = narrow;

    let homes: THREE.Vector2[] = [];
    let scale = 1;
    const centerY = (bounds.top + bounds.bottom) / 2;

    if (isFooter) {
      const total =
        letters.reduce((sum, l) => sum + l.width, 0) +
        intrinsicGap * (letters.length - 1);
      const rowHeight = Math.max(...letters.map((l) => l.half.y * 2));
      const stageRect = stage.getBoundingClientRect();
      const anchorRect = homeAnchor ? homeAnchor.getBoundingClientRect() : null;
      if (anchorRect && anchorRect.width > 0 && anchorRect.height > 0) {
        const pixelsToWorldX = worldWidth / Math.max(1, stageRect.width);
        const pixelsToWorldY = WORLD_HEIGHT / Math.max(1, stageRect.height);
        const anchorWidth = anchorRect.width * pixelsToWorldX;
        const anchorHeight = anchorRect.height * pixelsToWorldY;
        const anchorCenterX =
          (anchorRect.left +
            anchorRect.width / 2 -
            (stageRect.left + stageRect.width / 2)) *
          pixelsToWorldX;
        const anchorCenterY =
          (stageRect.top +
            stageRect.height / 2 -
            (anchorRect.top + anchorRect.height / 2)) *
          pixelsToWorldY;
        scale = Math.min(
          (anchorWidth * 0.96) / total,
          (anchorHeight * 0.98) / rowHeight
        );
        let cursor = anchorCenterX - (total * scale) / 2;
        homes = letters.map((letter) => {
          const w = letter.width * scale;
          const x = cursor + w / 2;
          cursor += w + intrinsicGap * scale;
          return new THREE.Vector2(x, anchorCenterY);
        });
      } else {
        scale = Math.min((usableW * 0.96) / total, (usableH * 0.98) / rowHeight);
        let cursor = -(total * scale) / 2;
        homes = letters.map((letter) => {
          const w = letter.width * scale;
          const x = cursor + w / 2;
          cursor += w + intrinsicGap * scale;
          return new THREE.Vector2(x, centerY);
        });
      }
    } else if (!narrow) {
      const total = letters.reduce((sum, l) => sum + l.width, 0) + intrinsicGap * (letters.length - 1);
      scale = Math.min((usableW * 0.86) / total, (usableH * 0.56) / 3.2, 1.75);
      let cursor = -(total * scale) / 2;
      homes = letters.map((letter, i) => {
        const w = letter.width * scale;
        const x = cursor + w / 2;
        cursor += w + intrinsicGap * scale;
        const lift = BALLOON_LETTERS[i].restLift * scale;
        return new THREE.Vector2(x, centerY + lift);
      });
    } else {
      const rows = [letters.slice(0, 4), letters.slice(4)];
      const rowWidths = rows.map(
        (row) => row.reduce((sum, l) => sum + l.width, 0) + intrinsicGap * (row.length - 1)
      );
      const maxRow = Math.max(...rowWidths);
      scale = Math.min(
        (usableW * 0.88) / maxRow,
        usableH / (2 * 3.15 + rowGap),
        1.55
      );
      const gapWorld = rowGap * scale * 0.5;
      const rowOffset = 1.5 * scale + gapWorld / 2;
      const rowY = [centerY + rowOffset, centerY - rowOffset];
      homes = letters.map((letter, i) => {
        const rowIndex = i < 4 ? 0 : 1;
        const row = rows[rowIndex];
        const rowWidth = rowWidths[rowIndex] * scale;
        let x = -rowWidth / 2;
        const rowPos = i < 4 ? i : i - 4;
        for (let k = 0; k < rowPos; k += 1) {
          x += row[k].width * scale + intrinsicGap * scale;
        }
        x += (letter.width * scale) / 2;
        const lift = BALLOON_LETTERS[i].restLift * scale;
        return new THREE.Vector2(x, rowY[rowIndex] + lift);
      });
    }

    baseScale = scale;
    const resetAllLetters = forceHome || modeChanged;

    letters.forEach((letter, i) => {
      const def = BALLOON_LETTERS[i];
      letter.home.copy(homes[i]);
      letter.rotTarget.set(0, 0, isFooter ? 0 : def.restTilt);
      letter.tiltX = 0;
      letter.tiltY = 0;
      if (resetAllLetters) {
        letter.pos.copy(homes[i]);
        letter.vel.set(0, 0);
        letter.target.copy(homes[i]);
        letter.moved = false;
        letter.pendingHome = false;
        letter.homeDelay = 0;
      } else {
        if (!letter.moved && !letter.dragging) {
          letter.target.copy(homes[i]);
        }
        const clamped = clampTarget(letter, letter.target.x, letter.target.y);
        letter.target.set(clamped.x, clamped.y);
        const clampedPos = clampTarget(letter, letter.pos.x, letter.pos.y);
        letter.pos.set(clampedPos.x, clampedPos.y);
      }
      const cs = clampTarget(letter, letter.pos.x, letter.pos.y);
      letter.pos.set(cs.x, cs.y);
    });
  }

  function resize() {
    const rect = stage.getBoundingClientRect();
    stageWidth = Math.max(1, rect.width);
    stageHeight = Math.max(1, rect.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(stageWidth, stageHeight, false);

    const aspect = stageWidth / stageHeight;
    worldWidth = WORLD_HEIGHT * aspect;
    camera.left = -worldWidth / 2;
    camera.right = worldWidth / 2;
    camera.top = WORLD_HEIGHT / 2;
    camera.bottom = -WORLD_HEIGHT / 2;
    camera.updateProjectionMatrix();

    const sidePad = isFooter ? 0.12 : 0.34;
    const verticalPad = isFooter ? 0.12 : 0.3;
    bounds = {
      left: -worldWidth / 2 + sidePad,
      right: worldWidth / 2 - sidePad,
      top: WORLD_HEIGHT / 2 - verticalPad,
      bottom: -WORLD_HEIGHT / 2 + verticalPad,
    };

    layoutLetters(false);
  }

  // ---------------------------------------------------------------------
  // Interaction state
  // ---------------------------------------------------------------------

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let activePointer: number | null = null;
  let dragIndex = -1;
  let hoverIndex = -1;
  let selectedIndex = -1;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let lastPointerTime = 0;
  let lastTapIndex = -1;
  let lastTapTime = 0;
  let lastBounceTime = 0;

  // Only suppress a link/button click when the pointerdown actually grabbed a
  // balloon. The flag is cleared on the next macrotask so a later real click is
  // never swallowed.
  let suppressClick = false;
  let suppressClickTimer: ReturnType<typeof setTimeout> | null = null;

  function clearClickSuppression() {
    suppressClick = false;
    if (suppressClickTimer !== null) {
      clearTimeout(suppressClickTimer);
      suppressClickTimer = null;
    }
  }

  function armClickSuppression() {
    suppressClick = true;
    if (suppressClickTimer !== null) clearTimeout(suppressClickTimer);
    suppressClickTimer = setTimeout(() => {
      suppressClick = false;
      suppressClickTimer = null;
    }, 0);
  }

  // Letters spring home after five seconds without any interaction.
  const INACTIVITY_RESET_MS = 5000;
  let inactivityTimer: ReturnType<typeof setTimeout> | null = null;

  function cancelInactivityReset() {
    if (inactivityTimer !== null) {
      clearTimeout(inactivityTimer);
      inactivityTimer = null;
    }
  }

  function hasDisplacedLetter() {
    if (selectedIndex >= 0) return true;
    return letters.some(
      (letter) =>
        letter.moved ||
        letter.dragging ||
        letter.pendingHome ||
        Math.abs(letter.pos.x - letter.home.x) > 0.01 ||
        Math.abs(letter.pos.y - letter.home.y) > 0.01 ||
        Math.abs(letter.target.x - letter.home.x) > 0.01 ||
        Math.abs(letter.target.y - letter.home.y) > 0.01
    );
  }

  function scheduleInactivityReset() {
    cancelInactivityReset();
    inactivityTimer = setTimeout(() => {
      inactivityTimer = null;
      if (disposed || failed) return;
      if (activePointer !== null || dragIndex >= 0) {
        scheduleInactivityReset();
        return;
      }
      if (hasDisplacedLetter()) resetAll();
    }, INACTIVITY_RESET_MS);
  }

  function toWorld(clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
    return {
      x: nx * (worldWidth / 2),
      y: ny * (WORLD_HEIGHT / 2),
    };
  }

  function pickLetter(clientX: number, clientY: number): number {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return -1;
    pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -(((clientY - rect.top) / rect.height) * 2 - 1)
    );
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(
      letters.map((l) => l.group),
      true
    );
    if (hits.length === 0) return -1;
    for (const hit of hits) {
      let obj: THREE.Object3D | null = hit.object;
      while (obj) {
        if (typeof obj.userData.letterIndex === 'number') {
          return obj.userData.letterIndex as number;
        }
        obj = obj.parent;
      }
    }
    return -1;
  }

  function updateCursor() {
    const cursor = dragIndex >= 0 ? 'grabbing' : hoverIndex >= 0 ? 'grab' : '';
    if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor;
    interactionRoot.classList.toggle('fb-cursor-grab', cursor === 'grab');
    interactionRoot.classList.toggle('fb-cursor-grabbing', cursor === 'grabbing');
  }

  function setHover(index: number) {
    hoverIndex = index;
    letters.forEach((l, i) => {
      l.hover = i === index ? 1 : 0;
    });
    updateCursor();
  }

  function selectLetter(index: number) {
    if (index < -1 || index >= letters.length) return;
    if (selectedIndex === index) return;
    selectedIndex = index;
    letters.forEach((l, i) => {
      l.selected = i === index;
    });
  }

  function triggerPulse(letter: LetterState, duration = 0.42) {
    if (reduceMotion) return;
    letter.pulse = duration;
    letter.pulseDuration = duration;
  }

  function bounceHome(index: number, announce = true) {
    const letter = letters[index];
    if (!letter) return;
    letter.pendingHome = false;
    letter.homeDelay = 0;
    letter.moved = false;
    letter.target.copy(letter.home);
    triggerPulse(letter, 0.52);
    lastBounceTime = performance.now();
    if (announce) onAnnounce('homed', index);
  }

  function onPointerDown(e: PointerEvent) {
    if (disposed) return;
    if (activePointer !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const index = pickLetter(e.clientX, e.clientY);
    if (index < 0) return;

    cancelInactivityReset();
    e.preventDefault();
    const letter = letters[index];
    activePointer = e.pointerId;
    dragIndex = index;
    letter.dragging = true;
    letter.moved = true;
    letter.dragDistance = 0;
    letter.downTime = performance.now();
    letter.downX = e.clientX;
    letter.downY = e.clientY;
    letter.pendingHome = false;
    letter.homeDelay = 0;
    try {
      interactionRoot.setPointerCapture(e.pointerId);
    } catch {
      /* pointer capture can fail for synthetic events */
    }
    const p = toWorld(e.clientX, e.clientY);
    letter.grabOffset.set(p.x - letter.pos.x, p.y - letter.pos.y);
    lastPointerX = p.x;
    lastPointerY = p.y;
    lastPointerTime = performance.now();
    selectLetter(index);
    hoverIndex = index;
    updateCursor();
  }

  function onPointerMove(e: PointerEvent) {
    if (disposed) return;

    if (activePointer !== null) {
      if (e.pointerId !== activePointer) return;
      const letter = letters[dragIndex];
      if (!letter) return;
      const p = toWorld(e.clientX, e.clientY);
      const now = performance.now();
      const dt = Math.max(0.008, (now - lastPointerTime) / 1000);
      const vx = (p.x - lastPointerX) / dt;
      const vy = (p.y - lastPointerY) / dt;
      lastPointerX = p.x;
      lastPointerY = p.y;
      lastPointerTime = now;

      const dx = p.x - letter.grabOffset.x;
      const dy = p.y - letter.grabOffset.y;
      const clamped = clampTarget(letter, dx, dy);
      letter.target.set(clamped.x, clamped.y);

      if (!reduceMotion) {
        letter.tiltY = Math.max(-0.34, Math.min(0.34, vx * 0.032));
        letter.tiltX = Math.max(-0.28, Math.min(0.28, -vy * 0.032));
      }

      letter.dragDistance = Math.max(
        letter.dragDistance,
        Math.hypot(e.clientX - letter.downX, e.clientY - letter.downY)
      );
      return;
    }

    if (e.pointerType === 'touch') return;
    const index = pickLetter(e.clientX, e.clientY);
    if (index !== hoverIndex) setHover(index);
  }

  function finishDrag(e: PointerEvent, cancelled: boolean) {
    if (activePointer === null || e.pointerId !== activePointer) return;
    const letter = letters[dragIndex];
    activePointer = null;
    dragIndex = -1;
    if (letter) {
      letter.dragging = false;
      letter.tiltX = 0;
      letter.tiltY = 0;
      const nudge = clampTarget(letter, letter.target.x, letter.target.y);
      letter.target.set(nudge.x, nudge.y);
      const notMoved = letter.dragDistance < 8;
      const now = performance.now();
      if (cancelled) {
        triggerPulse(letter, 0.38);
      } else {
        armClickSuppression();
        if (notMoved) {
          if (lastTapIndex === letter.index && now - lastTapTime < 330) {
            lastTapIndex = -1;
            lastTapTime = 0;
            bounceHome(letter.index);
          } else {
            lastTapIndex = letter.index;
            lastTapTime = now;
            selectLetter(letter.index);
            onAnnounce('selected', letter.index);
            triggerPulse(letter, 0.3);
          }
        } else {
          triggerPulse(letter, 0.44);
        }
      }
    }
    try {
      if (activePointer === null) interactionRoot.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    setHover(-1);
    scheduleInactivityReset();
  }

  function onPointerUp(e: PointerEvent) {
    finishDrag(e, false);
  }
  function onPointerCancel(e: PointerEvent) {
    finishDrag(e, true);
  }
  function onPointerLeave(e: PointerEvent) {
    if (activePointer === null && e.pointerType !== 'touch') setHover(-1);
  }

  function onTouchStart(e: TouchEvent) {
    if (disposed) return;
    const touch = e.touches[0];
    if (!touch) return;
    const index = pickLetter(touch.clientX, touch.clientY);
    if (index >= 0) {
      // A touch that starts on a balloon drags it and must not scroll the page.
      if (e.cancelable) e.preventDefault();
    }
  }

  function onDoubleClick(e: MouseEvent) {
    if (disposed) return;
    if (performance.now() - lastBounceTime < 260) return;
    const index = pickLetter(e.clientX, e.clientY);
    if (index < 0) return;
    selectLetter(index);
    bounceHome(index);
    scheduleInactivityReset();
  }

  function onClick(e: MouseEvent) {
    if (!suppressClick) return;
    clearClickSuppression();
    e.preventDefault();
    e.stopPropagation();
  }

  function onContextLost(e: Event) {
    e.preventDefault();
    if (disposed || failed) return;
    failed = true;
    stopLoop();
    onFailure();
  }

  interactionRoot.addEventListener('pointerdown', onPointerDown);
  interactionRoot.addEventListener('pointermove', onPointerMove);
  interactionRoot.addEventListener('pointerup', onPointerUp);
  interactionRoot.addEventListener('pointercancel', onPointerCancel);
  interactionRoot.addEventListener('pointerleave', onPointerLeave);
  interactionRoot.addEventListener('touchstart', onTouchStart, { passive: false });
  interactionRoot.addEventListener('dblclick', onDoubleClick);
  interactionRoot.addEventListener('click', onClick, true);
  canvas.addEventListener('webglcontextlost', onContextLost);

  // ---------------------------------------------------------------------
  // Simulation + render
  // ---------------------------------------------------------------------

  let raf = 0;
  let lastTime = 0;
  let elapsed = 0;
  let inView = true;
  let pageVisible = typeof document !== 'undefined' ? document.visibilityState !== 'hidden' : true;

  function updateLetter(letter: LetterState, dt: number) {
    if (letter.pendingHome) {
      if (letter.homeDelay > 0) {
        letter.homeDelay -= dt;
      } else {
        letter.pendingHome = false;
        letter.target.copy(letter.home);
        triggerPulse(letter, 0.45);
      }
    }

    const stiffness = letter.dragging ? 300 : 150;
    const damping = letter.dragging ? 29 : 16.5;
    const steps = Math.max(1, Math.ceil(dt / (1 / 90)));
    const h = dt / steps;
    for (let s = 0; s < steps; s += 1) {
      if (!reduceMotion) {
        const ax = (letter.target.x - letter.pos.x) * stiffness - letter.vel.x * damping;
        const ay = (letter.target.y - letter.pos.y) * stiffness - letter.vel.y * damping;
        letter.vel.x += ax * h;
        letter.vel.y += ay * h;
        letter.pos.x += letter.vel.x * h;
        letter.pos.y += letter.vel.y * h;

        const rz = letter.rotTarget.z;
        const rx = letter.tiltX;
        const ry = letter.tiltY;
        const rs = 120;
        const rd = 15;
        letter.rotVel.x += ((rx - letter.rot.x) * rs - letter.rotVel.x * rd) * h;
        letter.rotVel.y += ((ry - letter.rot.y) * rs - letter.rotVel.y * rd) * h;
        letter.rotVel.z += ((rz - letter.rot.z) * rs - letter.rotVel.z * rd) * h;
        letter.rot.x += letter.rotVel.x * h;
        letter.rot.y += letter.rotVel.y * h;
        letter.rot.z += letter.rotVel.z * h;
      } else {
        letter.pos.copy(letter.target);
        letter.vel.set(0, 0);
        letter.rot.set(letter.tiltX, letter.tiltY, letter.rotTarget.z);
        letter.rotVel.set(0, 0, 0);
      }
    }

    // Never let a spring overshoot carry a letter outside the stage.
    const clamped = clampTarget(letter, letter.pos.x, letter.pos.y);
    if (clamped.x !== letter.pos.x) {
      letter.pos.x = clamped.x;
      letter.vel.x = 0;
    }
    if (clamped.y !== letter.pos.y) {
      letter.pos.y = clamped.y;
      letter.vel.y = 0;
    }

    letter.dragLift += ((letter.dragging ? 0.95 : 0) - letter.dragLift) * Math.min(1, dt * 14);
    letter.zTarget =
      letter.dragLift +
      (letter.selected ? 0.22 : 0) +
      (letter.hover > 0 && !letter.dragging ? 0.1 * letter.hover : 0);
    letter.z += (letter.zTarget - letter.z) * Math.min(1, dt * 12);

    if (letter.pulse > 0) letter.pulse = Math.max(0, letter.pulse - dt);
  }

  function renderLetter(letter: LetterState, time: number) {
    const def = BALLOON_LETTERS[letter.index];
    const floating = !reduceMotion && !letter.dragging;
    const hoverDamp = 1 - letter.hover * 0.75;
    const idleSin = floating ? Math.sin(time * 0.9 + def.phase) * hoverDamp : 0;
    const idleCos = floating ? Math.cos(time * 0.63 + def.phase * 1.7) * hoverDamp : 0;
    const idleY = idleSin * 0.05;
    const idleX = idleCos * 0.032;

    let pulseXZ = 1;
    let pulseY = 1;
    if (letter.pulse > 0 && letter.pulseDuration > 0) {
      const progress = 1 - letter.pulse / letter.pulseDuration;
      const amount = Math.sin(progress * Math.PI) * Math.exp(-progress * 1.1);
      pulseXZ = 1 + 0.1 * amount;
      pulseY = 1 - 0.16 * amount;
    }

    const base =
      baseScale *
      (1 + letter.hover * 0.04 + (letter.selected ? 0.035 : 0) + (letter.dragging ? 0.055 : 0));

    letter.group.position.set(letter.pos.x + idleX, letter.pos.y + idleY, letter.z);
    letter.group.rotation.set(
      letter.rot.x + idleSin * 0.018,
      letter.rot.y + idleCos * 0.03,
      letter.rot.z + idleSin * 0.022
    );
    letter.group.scale.set(base * pulseXZ, base * pulseY, base * pulseXZ);
  }

  function update(dt: number) {
    for (const letter of letters) updateLetter(letter, dt);
    for (const letter of letters) renderLetter(letter, elapsed);
    if (hoverIndex >= 0) {
      for (const l of letters) l.hover = l.index === hoverIndex ? 1 : 0;
    }
  }

  function frame(now: number) {
    raf = 0;
    if (disposed || failed) return;
    if (!lastTime) lastTime = now;
    const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 1 / 30);
    lastTime = now;
    elapsed += dt;
    update(dt);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  function startLoop() {
    if (raf || disposed || failed || !inView || !pageVisible) return;
    lastTime = 0;
    raf = requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    lastTime = 0;
  }

  function syncLoop() {
    if (disposed || failed) return;
    if (inView && pageVisible) startLoop();
    else stopLoop();
  }

  function onVisibilityChange() {
    pageVisible = document.visibilityState !== 'hidden';
    syncLoop();
  }
  document.addEventListener('visibilitychange', onVisibilityChange);

  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (disposed || failed) return;
      resize();
    });
    resizeObserver.observe(stage);
    if (homeAnchor && homeAnchor !== stage) {
      resizeObserver.observe(homeAnchor);
    }
  }
  const onWindowResize = () => {
    if (disposed || failed) return;
    resize();
  };
  window.addEventListener('resize', onWindowResize);

  let viewObserver: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    viewObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        inView = entry.isIntersecting;
        syncLoop();
      },
      { threshold: 0.01 }
    );
    viewObserver.observe(stage);
  }

  resize();
  layoutLetters(true);
  update(1 / 60);
  renderer.render(scene, camera);
  if (!readySent) {
    readySent = true;
    onReady();
  }
  syncLoop();

  // ---------------------------------------------------------------------
  // Public API + cleanup
  // ---------------------------------------------------------------------

  function resetAll() {
    if (disposed || failed) return;
    letters.forEach((letter, i) => {
      letter.moved = false;
      letter.dragging = false;
      letter.tiltX = 0;
      letter.tiltY = 0;
      if (reduceMotion) {
        letter.pos.copy(letter.home);
        letter.vel.set(0, 0);
        letter.target.copy(letter.home);
        letter.pendingHome = false;
        letter.homeDelay = 0;
      } else {
        letter.pendingHome = true;
        letter.homeDelay = i * 0.03;
      }
    });
    if (activePointer !== null) {
      try {
        interactionRoot.releasePointerCapture(activePointer);
      } catch {
        /* ignore */
      }
      activePointer = null;
      dragIndex = -1;
    }
    setHover(-1);
    selectedIndex = -1;
    letters.forEach((l) => {
      l.selected = false;
    });
    onAnnounce('reset');
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    stopLoop();
    cancelInactivityReset();
    clearClickSuppression();
    interactionRoot.removeEventListener('pointerdown', onPointerDown);
    interactionRoot.removeEventListener('pointermove', onPointerMove);
    interactionRoot.removeEventListener('pointerup', onPointerUp);
    interactionRoot.removeEventListener('pointercancel', onPointerCancel);
    interactionRoot.removeEventListener('pointerleave', onPointerLeave);
    interactionRoot.removeEventListener('touchstart', onTouchStart);
    interactionRoot.removeEventListener('dblclick', onDoubleClick);
    interactionRoot.removeEventListener('click', onClick, true);
    interactionRoot.classList.remove('fb-cursor-grab', 'fb-cursor-grabbing');
    canvas.removeEventListener('webglcontextlost', onContextLost);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('resize', onWindowResize);
    resizeObserver?.disconnect();
    viewObserver?.disconnect();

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
