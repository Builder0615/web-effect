import type { InkOptions } from './options';

const TAU = Math.PI * 2;
const MAX_BLOOMS = 14;
const MAX_MARKS = 150;
const MAX_RINGS = 12;
const MIN_POINTER_SAMPLE = 0.008;
const MAX_POINTER_SAMPLE = 0.25;

export type InkBloomKind = 'ambient' | 'pointer';

export interface InkLobe {
  angle: number;
  distance: number;
  radius: number;
  density: number;
  phase: number;
  drift: number;
}

export interface InkBloom {
  id: number;
  x: number;
  y: number;
  baseRadius: number;
  age: number;
  life: number;
  expandDuration: number;
  opacity: number;
  rotation: number;
  rotationSpeed: number;
  kind: InkBloomKind;
  lobes: InkLobe[];
  seed: number;
}

export interface InkSatellite {
  angle: number;
  distance: number;
  radius: number;
}

export interface InkMark {
  id: number;
  x: number;
  y: number;
  radius: number;
  age: number;
  life: number;
  opacity: number;
  angle: number;
  tailLength: number;
  spread: number;
  driftX: number;
  driftY: number;
  phase: number;
  satellites: InkSatellite[];
}

export interface InkRing {
  x: number;
  y: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  strength: number;
  seed: number;
}

export interface InkPointer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: boolean;
  lastX: number;
  lastY: number;
  lastTime: number;
  lastMarkX: number;
  lastMarkY: number;
  lastMarkTime: number;
}

export interface InkScene {
  width: number;
  height: number;
  time: number;
  rngState: number;
  nextId: number;
  seed: number;
  density: number;
  speed: number;
  spread: number;
  fade: number;
  autoBloom: boolean;
  bloomStrength: number;
  trailStrength: number;
  blooms: InkBloom[];
  marks: InkMark[];
  rings: InkRing[];
  pointer: InkPointer;
  autoTimer: number;
  markTimer: number;
}

export interface CreateInkSceneOptions {
  readonly width: number;
  readonly height: number;
  readonly options: InkOptions;
}

export interface InkBloomResult {
  readonly radius: number;
  readonly strength: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function nextRandom(scene: InkScene): number {
  scene.rngState = (Math.imul(1_664_525, scene.rngState) + 1_013_904_223) >>> 0;
  return scene.rngState / 0x1_0000_0000;
}

function randomRange(scene: InkScene, min: number, max: number): number {
  return min + nextRandom(scene) * (max - min);
}

function randomInt(scene: InkScene, min: number, max: number): number {
  return Math.floor(randomRange(scene, min, max + 1));
}

function resetPointer(scene: InkScene): void {
  const x = scene.width / 2;
  const y = scene.height / 2;
  scene.pointer = {
    x,
    y,
    vx: 0,
    vy: 0,
    active: false,
    lastX: x,
    lastY: y,
    lastTime: 0,
    lastMarkX: x,
    lastMarkY: y,
    lastMarkTime: 0,
  };
}

export function getInkBloomTarget(width: number, height: number, density: number): number {
  const safeDensity = Number.isFinite(density) ? clamp(density, 0, 3) : 0;
  if (safeDensity === 0) {
    return 0;
  }
  const area = Math.max(1, width) * Math.max(1, height);
  return clamp(Math.round((area / 110_000 + 2.2) * safeDensity), 1, 8);
}

export function getInkMarkTarget(width: number, height: number, density: number): number {
  const safeDensity = Number.isFinite(density) ? clamp(density, 0, 3) : 0;
  if (safeDensity === 0) {
    return 0;
  }
  const scale = clamp(Math.min(Math.max(1, width), Math.max(1, height)) / 330, 0.55, 1.5);
  return clamp(Math.round((10 + safeDensity * 12) * scale), 6, 72);
}

function getBaseBloomRadius(width: number, height: number): number {
  return clamp(Math.min(Math.max(1, width), Math.max(1, height)) * 0.105, 22, 82);
}

function createLobes(scene: InkScene, count: number): InkLobe[] {
  const lobes: InkLobe[] = [];
  for (let index = 0; index < count; index += 1) {
    const angle =
      (index / count) * TAU + randomRange(scene, -0.24, 0.24);
    lobes.push({
      angle,
      distance: randomRange(scene, 0.26, 0.72),
      radius: randomRange(scene, 0.34, 0.68),
      density: randomRange(scene, 0.68, 1.14),
      phase: randomRange(scene, 0, TAU),
      drift: randomRange(scene, -0.18, 0.18),
    });
  }
  return lobes;
}

function createSatellites(scene: InkScene, count: number): InkSatellite[] {
  const satellites: InkSatellite[] = [];
  for (let index = 0; index < count; index += 1) {
    satellites.push({
      angle: randomRange(scene, 0, TAU),
      distance: randomRange(scene, 1.8, 4.6),
      radius: randomRange(scene, 0.18, 0.46),
    });
  }
  return satellites;
}

function createBloom(
  scene: InkScene,
  x: number,
  y: number,
  baseRadius: number,
  age: number,
  life: number,
  kind: InkBloomKind,
  opacity: number,
): InkBloom {
  const lobeCount = kind === 'pointer' ? randomInt(scene, 8, 11) : randomInt(scene, 6, 9);
  return {
    id: scene.nextId,
    x,
    y,
    baseRadius,
    age,
    life,
    expandDuration: randomRange(scene, 0.68, 0.96),
    opacity,
    rotation: randomRange(scene, 0, TAU),
    rotationSpeed: randomRange(scene, -0.022, 0.022),
    kind,
    lobes: createLobes(scene, lobeCount),
    seed: randomInt(scene, 1, 1_000_000),
  };
}

function createMark(
  scene: InkScene,
  x: number,
  y: number,
  radius: number,
  age: number,
  life: number,
  angle: number,
  tailLength: number,
  spread: number,
  opacity: number,
  driftX: number,
  driftY: number,
  satelliteCount: number,
): InkMark {
  return {
    id: scene.nextId,
    x,
    y,
    radius,
    age,
    life,
    opacity,
    angle,
    tailLength,
    spread,
    driftX,
    driftY,
    phase: randomRange(scene, 0, TAU),
    satellites: createSatellites(scene, satelliteCount),
  };
}

function trimBlooms(scene: InkScene): void {
  const target = Math.max(8, getInkBloomTarget(scene.width, scene.height, scene.density) + 6);
  while (scene.blooms.length > Math.min(MAX_BLOOMS, target)) {
    scene.blooms.shift();
  }
}

function trimMarks(scene: InkScene): void {
  while (scene.marks.length > MAX_MARKS) {
    scene.marks.shift();
  }
}

function trimRings(scene: InkScene): void {
  while (scene.rings.length > MAX_RINGS) {
    scene.rings.shift();
  }
}

function addRing(
  scene: InkScene,
  x: number,
  y: number,
  maxRadius: number,
  strength: number,
  remainingRatio = 1,
): InkRing {
  const maxLife = clamp(maxRadius / 40, 1.9, 4.4) / scene.fade;
  const ring: InkRing = {
    x,
    y,
    maxRadius,
    life: maxLife * clamp(remainingRatio, 0.15, 1),
    maxLife,
    strength: clamp(strength, 0, 2),
    seed: randomRange(scene, 0, 1000),
  };
  scene.rings.push(ring);
  trimRings(scene);
  return ring;
}

function addSplashMarks(
  scene: InkScene,
  x: number,
  y: number,
  sourceRadius: number,
  count: number,
  initial = false,
): void {
  const minDim = Math.min(scene.width, scene.height);
  const baseMarkRadius = clamp(minDim * 0.012, 1.5, 7);
  for (let index = 0; index < count; index += 1) {
    const angle = randomRange(scene, 0, TAU);
    const distance = sourceRadius * randomRange(scene, 0.42, 1.28);
    const radius = baseMarkRadius * randomRange(scene, 0.55, 1.25);
    const life = randomRange(scene, 7, 12) / scene.fade;
    const age = initial
      ? randomRange(scene, 0.4, Math.max(0.8, life * 0.62))
      : 0;
    const mark = createMark(
      scene,
      clamp(x + Math.cos(angle) * distance, -radius * 2, scene.width + radius * 2),
      clamp(y + Math.sin(angle) * distance, -radius * 2, scene.height + radius * 2),
      radius,
      age,
      life,
      angle + randomRange(scene, -0.7, 0.7),
      radius * randomRange(scene, 2.2, 5.4),
      randomRange(scene, 1.3, 2.05),
      randomRange(scene, 0.56, 0.92),
      Math.cos(angle) * randomRange(scene, 1.2, 3.8) / scene.fade,
      Math.sin(angle) * randomRange(scene, 1.2, 3.8) / scene.fade,
      randomInt(scene, 1, 2),
    );
    scene.nextId += 1;
    scene.marks.push(mark);
  }
  trimMarks(scene);
}

function spawnAmbientMark(scene: InkScene): void {
  const minDim = Math.min(scene.width, scene.height);
  const radius = clamp(minDim * 0.0085, 1.4, 5.6) * randomRange(scene, 0.68, 1.3);
  const angle = randomRange(scene, 0, TAU);
  const life = randomRange(scene, 6.5, 10.5) / scene.fade;
  const mark = createMark(
    scene,
    randomRange(scene, 0.08, 0.92) * scene.width,
    randomRange(scene, 0.1, 0.9) * scene.height,
    radius,
    randomRange(scene, 0, 0.5),
    life,
    angle,
    radius * randomRange(scene, 2.2, 5.8),
    randomRange(scene, 1.25, 2.05),
    randomRange(scene, 0.48, 0.84),
    randomRange(scene, -3.5, 3.5) / scene.fade,
    randomRange(scene, -2.8, 2.8) / scene.fade,
    randomInt(scene, 1, 2),
  );
  scene.nextId += 1;
  scene.marks.push(mark);
  trimMarks(scene);
}

function spawnAmbientBloom(scene: InkScene): InkBloom {
  const minDim = Math.min(scene.width, scene.height);
  const radius =
    getBaseBloomRadius(scene.width, scene.height) * randomRange(scene, 0.66, 1.08);
  const life = randomRange(scene, 14, 22) / scene.fade;
  const bloom = createBloom(
    scene,
    randomRange(scene, 0.12, 0.88) * scene.width,
    randomRange(scene, 0.14, 0.86) * scene.height,
    radius,
    0,
    life,
    'ambient',
    randomRange(scene, 0.64, 0.94),
  );
  scene.nextId += 1;
  scene.blooms.push(bloom);
  trimBlooms(scene);
  addRing(scene, bloom.x, bloom.y, radius * randomRange(scene, 1.75, 2.15), 0.46);
  addSplashMarks(scene, bloom.x, bloom.y, radius, randomInt(scene, 2, 4) + (minDim < 240 ? 0 : 1));
  return bloom;
}

function seedInkScene(scene: InkScene): void {
  const minDim = Math.min(scene.width, scene.height);
  const baseRadius = getBaseBloomRadius(scene.width, scene.height);
  const bloomTarget = getInkBloomTarget(scene.width, scene.height, scene.density);

  for (let index = 0; index < bloomTarget; index += 1) {
    const radius = baseRadius * randomRange(scene, 0.72, 1.22);
    const life = randomRange(scene, 15, 24) / scene.fade;
    const age = randomRange(scene, Math.min(1.05, life * 0.16), Math.max(1.1, life * 0.56));
    const bloom = createBloom(
      scene,
      randomRange(scene, 0.12, 0.88) * scene.width,
      randomRange(scene, minDim < 240 ? 0.18 : 0.14, minDim < 240 ? 0.82 : 0.86) * scene.height,
      radius,
      age,
      life,
      'ambient',
      randomRange(scene, 0.7, 0.98),
    );
    scene.nextId += 1;
    scene.blooms.push(bloom);

    const ringRatio = randomRange(scene, 0.22, 0.58);
    addRing(
      scene,
      bloom.x,
      bloom.y,
      radius * randomRange(scene, 1.65, 2.12),
      randomRange(scene, 0.35, 0.62),
      ringRatio,
    );
  }

  const markTarget = getInkMarkTarget(scene.width, scene.height, scene.density);
  for (let index = 0; index < markTarget; index += 1) {
    let x = randomRange(scene, 0.08, 0.92) * scene.width;
    let y = randomRange(scene, 0.1, 0.9) * scene.height;
    if (scene.blooms.length > 0 && nextRandom(scene) < 0.72) {
      const bloom = scene.blooms[randomInt(scene, 0, scene.blooms.length - 1)];
      if (bloom) {
        const angle = randomRange(scene, 0, TAU);
        const distance = bloom.baseRadius * randomRange(scene, 0.48, 1.45);
        x = clamp(bloom.x + Math.cos(angle) * distance, 0, scene.width);
        y = clamp(bloom.y + Math.sin(angle) * distance, 0, scene.height);
      }
    }
    const radius = clamp(minDim * 0.012, 1.4, 7) * randomRange(scene, 0.58, 1.35);
    const life = randomRange(scene, 7.5, 13.5) / scene.fade;
    const age = randomRange(scene, 0.25, Math.max(0.6, life * 0.72));
    const mark = createMark(
      scene,
      x,
      y,
      radius,
      age,
      life,
      randomRange(scene, 0, TAU),
      radius * randomRange(scene, 2.4, 6.6),
      randomRange(scene, 1.2, 2.1),
      randomRange(scene, 0.55, 0.96),
      randomRange(scene, -2.4, 2.4) / scene.fade,
      randomRange(scene, -2.1, 2.1) / scene.fade,
      randomInt(scene, 1, 2),
    );
    scene.nextId += 1;
    scene.marks.push(mark);
  }

  trimBlooms(scene);
  trimMarks(scene);
  trimRings(scene);
  scene.autoTimer = randomRange(scene, 1.25, 2.15);
  scene.markTimer = randomRange(scene, 0.85, 1.65);
}

export function createInkScene({
  width,
  height,
  options,
}: CreateInkSceneOptions): InkScene {
  const safeWidth = Math.max(1, Math.round(width));
  const safeHeight = Math.max(1, Math.round(height));
  const scene: InkScene = {
    width: safeWidth,
    height: safeHeight,
    time: 0,
    rngState: (options.seed >>> 0) || 1,
    nextId: 1,
    seed: options.seed,
    density: options.density,
    speed: options.speed,
    spread: options.spread,
    fade: options.fade,
    autoBloom: options.autoBloom,
    bloomStrength: options.bloomStrength,
    trailStrength: options.trailStrength,
    blooms: [],
    marks: [],
    rings: [],
    pointer: {
      x: safeWidth / 2,
      y: safeHeight / 2,
      vx: 0,
      vy: 0,
      active: false,
      lastX: safeWidth / 2,
      lastY: safeHeight / 2,
      lastTime: 0,
      lastMarkX: safeWidth / 2,
      lastMarkY: safeHeight / 2,
      lastMarkTime: 0,
    },
    autoTimer: 0,
    markTimer: 0,
  };
  seedInkScene(scene);
  return scene;
}

export function syncInkScene(
  scene: InkScene,
  width: number,
  height: number,
  options: InkOptions,
): void {
  const nextWidth = Math.max(1, Math.round(width));
  const nextHeight = Math.max(1, Math.round(height));
  const invalidSize = scene.width <= 1 || scene.height <= 1;
  const needsRebuild =
    invalidSize ||
    scene.seed !== options.seed ||
    scene.density !== options.density ||
    scene.autoBloom !== options.autoBloom;

  const previousWidth = scene.width;
  const previousHeight = scene.height;

  scene.speed = options.speed;
  scene.spread = options.spread;
  scene.fade = options.fade;
  scene.bloomStrength = options.bloomStrength;
  scene.trailStrength = options.trailStrength;

  if (needsRebuild) {
    scene.width = nextWidth;
    scene.height = nextHeight;
    scene.seed = options.seed;
    scene.density = options.density;
    scene.autoBloom = options.autoBloom;
    scene.rngState = (options.seed >>> 0) || 1;
    scene.nextId = 1;
    scene.time = 0;
    scene.blooms = [];
    scene.marks = [];
    scene.rings = [];
    resetPointer(scene);
    seedInkScene(scene);
    return;
  }

  if (nextWidth === previousWidth && nextHeight === previousHeight) {
    return;
  }

  const scaleX = nextWidth / Math.max(1, previousWidth);
  const scaleY = nextHeight / Math.max(1, previousHeight);
  const scaleRadius = (scaleX + scaleY) / 2;

  for (const bloom of scene.blooms) {
    bloom.x *= scaleX;
    bloom.y *= scaleY;
    bloom.baseRadius *= scaleRadius;
    bloom.expandDuration = Math.max(0.2, bloom.expandDuration);
  }
  for (const mark of scene.marks) {
    mark.x *= scaleX;
    mark.y *= scaleY;
    mark.radius *= scaleRadius;
    mark.tailLength *= scaleRadius;
  }
  for (const ring of scene.rings) {
    ring.x *= scaleX;
    ring.y *= scaleY;
    ring.maxRadius *= scaleRadius;
  }

  scene.width = nextWidth;
  scene.height = nextHeight;
  scene.pointer.x *= scaleX;
  scene.pointer.y *= scaleY;
  scene.pointer.lastX = scene.pointer.x;
  scene.pointer.lastY = scene.pointer.y;
  scene.pointer.lastMarkX = scene.pointer.x;
  scene.pointer.lastMarkY = scene.pointer.y;
  scene.pointer.vx = 0;
  scene.pointer.vy = 0;
}

export function updateInkScene(scene: InkScene, deltaSeconds: number): void {
  const rawDelta = clamp(Number.isFinite(deltaSeconds) ? deltaSeconds : 0, 0, 0.05);
  if (rawDelta <= 0) {
    return;
  }

  const dt = rawDelta * scene.speed;
  scene.time += dt;

  const pointerDecay = Math.exp(-4.4 * dt);
  scene.pointer.vx *= pointerDecay;
  scene.pointer.vy *= pointerDecay;

  for (let index = scene.blooms.length - 1; index >= 0; index -= 1) {
    const bloom = scene.blooms[index];
    if (!bloom) {
      continue;
    }
    bloom.age += dt;
    bloom.rotation += bloom.rotationSpeed * dt;
    if (bloom.age >= bloom.life) {
      scene.blooms.splice(index, 1);
    }
  }

  for (let index = scene.marks.length - 1; index >= 0; index -= 1) {
    const mark = scene.marks[index];
    if (!mark) {
      continue;
    }
    mark.age += dt;
    mark.x += mark.driftX * dt;
    mark.y += mark.driftY * dt;
    const margin = mark.radius * 5 + 24;
    if (
      mark.age >= mark.life ||
      mark.x < -margin ||
      mark.x > scene.width + margin ||
      mark.y < -margin ||
      mark.y > scene.height + margin
    ) {
      scene.marks.splice(index, 1);
    }
  }

  for (let index = scene.rings.length - 1; index >= 0; index -= 1) {
    const ring = scene.rings[index];
    if (!ring) {
      continue;
    }
    ring.life -= dt;
    if (ring.life <= 0) {
      scene.rings.splice(index, 1);
    }
  }

  if (!scene.autoBloom || scene.density <= 0) {
    return;
  }

  scene.autoTimer -= dt;
  if (scene.autoTimer <= 0) {
    const ambientTarget = getInkBloomTarget(scene.width, scene.height, scene.density);
    if (scene.blooms.length < ambientTarget + 2) {
      spawnAmbientBloom(scene);
    }
    scene.autoTimer = randomRange(
      scene,
      Math.max(0.9, 2.7 - scene.density * 0.34),
      Math.max(1.4, 3.9 - scene.density * 0.38),
    );
  }

  scene.markTimer -= dt;
  if (scene.markTimer <= 0) {
    const markTarget = getInkMarkTarget(scene.width, scene.height, scene.density);
    if (scene.marks.length < markTarget) {
      spawnAmbientMark(scene);
    }
    scene.markTimer = randomRange(
      scene,
      Math.max(0.45, 1.3 - scene.density * 0.18),
      Math.max(0.8, 2.05 - scene.density * 0.2),
    );
  }
}

export function handleInkPointerMove(
  scene: InkScene,
  x: number,
  y: number,
  timeSeconds?: number,
): void {
  const pointer = scene.pointer;
  const now = finiteOr(timeSeconds ?? scene.time, scene.time);

  if (!pointer.active) {
    pointer.active = true;
    pointer.x = x;
    pointer.y = y;
    pointer.vx = 0;
    pointer.vy = 0;
    pointer.lastX = x;
    pointer.lastY = y;
    pointer.lastTime = now;
    pointer.lastMarkX = x;
    pointer.lastMarkY = y;
    pointer.lastMarkTime = now;

    if (scene.trailStrength > 0) {
      const minDim = Math.min(scene.width, scene.height);
      const radius = clamp(
        minDim * 0.0075 * (0.8 + scene.trailStrength * 0.24),
        1.2,
        7.6,
      );
      const angle = randomRange(scene, 0, TAU);
      const mark = createMark(
        scene,
        x,
        y,
        radius,
        0,
        randomRange(scene, 4.8, 7.8) / scene.fade,
        angle,
        radius * randomRange(scene, 2.1, 5.2),
        randomRange(scene, 1.2, 1.95) * (0.85 + scene.trailStrength * 0.15),
        randomRange(scene, 0.6, 0.88),
        0,
        0,
        randomInt(scene, 1, 2),
      );
      scene.nextId += 1;
      scene.marks.push(mark);
      trimMarks(scene);
    }
    return;
  }

  const elapsed = now - pointer.lastTime;
  const dt = clamp(
    elapsed > 0 ? elapsed : MIN_POINTER_SAMPLE,
    MIN_POINTER_SAMPLE,
    MAX_POINTER_SAMPLE,
  );
  const vx = clamp((x - pointer.lastX) / dt, -1100, 1100);
  const vy = clamp((y - pointer.lastY) / dt, -1100, 1100);

  pointer.vx = pointer.vx * 0.58 + vx * 0.42;
  pointer.vy = pointer.vy * 0.58 + vy * 0.42;
  pointer.x = x;
  pointer.y = y;
  pointer.lastX = x;
  pointer.lastY = y;
  pointer.lastTime = now;

  const distance = Math.hypot(x - pointer.lastMarkX, y - pointer.lastMarkY);
  const markElapsed = now - pointer.lastMarkTime;
  if (scene.trailStrength <= 0 || (distance < 5 && markElapsed < 0.085)) {
    return;
  }

  const speed = Math.hypot(pointer.vx, pointer.vy);
  const minDim = Math.min(scene.width, scene.height);
  const radius = clamp(
    minDim * 0.0075 * (0.76 + Math.min(speed, 240) / 240 * 0.62) * scene.trailStrength,
    1.2,
    8.4,
  );
  const angle = speed > 3 ? Math.atan2(pointer.vy, pointer.vx) : randomRange(scene, 0, TAU);
  const tailLength = clamp(speed * 0.055, radius * 1.7, radius * 6.6);
  const mark = createMark(
    scene,
    x,
    y,
    radius,
    0,
    randomRange(scene, 4.6, 8.2) / scene.fade,
    angle,
    tailLength,
    randomRange(scene, 1.2, 1.95) * (0.85 + scene.trailStrength * 0.15),
    randomRange(scene, 0.58, 0.9),
    pointer.vx * 0.018,
    pointer.vy * 0.018,
    randomInt(scene, 1, 2),
  );
  scene.nextId += 1;
  scene.marks.push(mark);
  trimMarks(scene);
  pointer.lastMarkX = x;
  pointer.lastMarkY = y;
  pointer.lastMarkTime = now;
}

export function handleInkPointerLeave(scene: InkScene): void {
  scene.pointer.active = false;
  scene.pointer.vx = 0;
  scene.pointer.vy = 0;
}

export function applyInkBloom(
  scene: InkScene,
  x: number,
  y: number,
  strength = scene.bloomStrength,
  timeSeconds?: number,
): InkBloomResult {
  const safeStrength = clamp(finiteOr(strength, scene.bloomStrength), 0, 3);
  if (safeStrength <= 0) {
    return { radius: 0, strength: 0 };
  }

  const now = finiteOr(timeSeconds ?? scene.time, scene.time);
  const baseRadius = getBaseBloomRadius(scene.width, scene.height);
  const radius =
    baseRadius *
    (0.72 + safeStrength * 0.4) *
    (0.78 + scene.spread * 0.22);
  const life = randomRange(scene, 14, 20) / scene.fade;
  const bloom = createBloom(
    scene,
    x,
    y,
    radius,
    0,
    life,
    'pointer',
    randomRange(scene, 0.86, 1),
  );
  scene.nextId += 1;
  scene.blooms.push(bloom);
  trimBlooms(scene);

  addRing(scene, x, y, radius * 2.08, 0.72 + safeStrength * 0.24);
  addSplashMarks(
    scene,
    x,
    y,
    radius,
    clamp(Math.round(3 + safeStrength * 3), 3, 9),
  );

  scene.pointer.x = x;
  scene.pointer.y = y;
  scene.pointer.active = true;
  scene.pointer.lastX = x;
  scene.pointer.lastY = y;
  scene.pointer.lastTime = now;
  scene.pointer.lastMarkX = x;
  scene.pointer.lastMarkY = y;
  scene.pointer.lastMarkTime = now;

  return { radius, strength: safeStrength };
}
