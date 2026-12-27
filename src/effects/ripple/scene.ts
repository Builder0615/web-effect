import type { RippleOptions } from './options';

const TAU = Math.PI * 2;
const MAX_RIPPLES = 96;
const MAX_SPLASHES = 160;
const WAKE_DISTANCE = 12;
const WAKE_FAST_DISTANCE = 30;
const WAKE_MIN_INTERVAL = 0.035;

export type RippleKind = 'ambient' | 'pointer' | 'wake';

export interface Ripple {
  id: number;
  kind: RippleKind;
  x: number;
  y: number;
  radius: number;
  age: number;
  life: number;
  strength: number;
  phase: number;
  rings: number;
}

export interface SplashBead {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  age: number;
  life: number;
  phase: number;
}

export interface RipplePointer {
  x: number;
  y: number;
  active: boolean;
  lastX: number;
  lastY: number;
  lastWakeTime: number;
}

export interface RippleScene {
  width: number;
  height: number;
  time: number;
  rngState: number;
  seed: number;
  density: number;
  waveSpeed: number;
  waveScale: number;
  pointerRadius: number;
  nextRippleId: number;
  nextAmbientAt: number;
  ripples: Ripple[];
  splashes: SplashBead[];
  pointer: RipplePointer;
}

export interface CreateRippleSceneOptions {
  readonly width: number;
  readonly height: number;
  readonly options: RippleOptions;
}

export interface RippleDropResult {
  readonly ripple: Ripple;
  readonly radius: number;
  readonly strength: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function nextRandom(scene: RippleScene): number {
  scene.rngState = (Math.imul(1_664_525, scene.rngState) + 1_013_904_223) >>> 0;
  return scene.rngState / 0x1_0000_0000;
}

function randomRange(scene: RippleScene, min: number, max: number): number {
  return min + nextRandom(scene) * (max - min);
}

function getWorldScale(width: number, height: number): number {
  return clamp(Math.min(width, height) / 360, 0.72, 2.4);
}

function resetPointer(scene: RippleScene): void {
  const x = scene.width / 2;
  const y = scene.height / 2;
  scene.pointer = {
    x,
    y,
    active: false,
    lastX: x,
    lastY: y,
    lastWakeTime: -Infinity,
  };
}

function pushRipple(scene: RippleScene, ripple: Ripple): void {
  scene.ripples.push(ripple);
  if (scene.ripples.length > MAX_RIPPLES) {
    scene.ripples.splice(0, scene.ripples.length - MAX_RIPPLES);
  }
}

export function getInitialRippleCount(
  width: number,
  height: number,
  density: number,
): number {
  const safeDensity = Number.isFinite(density) ? clamp(density, 0, 4) : 0;
  if (safeDensity === 0) {
    return 0;
  }

  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const areaFactor = Math.sqrt((safeWidth * safeHeight) / (640 * 360));
  const base = 8 + Math.min(10, areaFactor * 3.6);
  return clamp(Math.round(base * clamp(safeDensity, 0.45, 2.4)), 3, 24);
}

function addAmbientRipple(scene: RippleScene, initialProgress?: number): Ripple {
  const worldScale = getWorldScale(scene.width, scene.height);
  const radius = randomRange(scene, 38, 104) * scene.waveScale * worldScale;
  const marginX = Math.min(scene.width * 0.28, radius * 0.62);
  const marginY = Math.min(scene.height * 0.28, radius * 0.62);
  const x = randomRange(scene, marginX, Math.max(marginX + 1, scene.width - marginX));
  const y = randomRange(scene, marginY, Math.max(marginY + 1, scene.height - marginY));
  const strength = randomRange(scene, 0.72, 1.1);
  const life = randomRange(scene, 2.05, 3.4);
  const ripple: Ripple = {
    id: scene.nextRippleId,
    kind: 'ambient',
    x,
    y,
    radius,
    age: initialProgress === undefined ? 0 : clamp(initialProgress, 0, 0.94) * life,
    life,
    strength,
    phase: randomRange(scene, 0, TAU),
    rings: 4,
  };
  scene.nextRippleId += 1;
  pushRipple(scene, ripple);
  if (initialProgress === undefined) {
    addSplash(scene, x, y, strength * 0.55);
  }
  return ripple;
}

function addSplash(scene: RippleScene, x: number, y: number, strength: number): void {
  const worldScale = getWorldScale(scene.width, scene.height);
  const baseCount = Math.round(6 + Math.min(2, strength) * 3 + Math.max(0, worldScale - 0.75) * 2.5);
  const count = clamp(baseCount, 5, 16);

  for (let index = 0; index < count; index += 1) {
    const angle = randomRange(scene, 0, TAU);
    const startDistance = randomRange(scene, 3, 10) * worldScale;
    const speed = randomRange(scene, 42, 118) * worldScale * (0.75 + Math.min(1.5, strength) * 0.35);
    scene.splashes.push({
      x: x + Math.cos(angle) * startDistance,
      y: y + Math.sin(angle) * startDistance,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: randomRange(scene, 1.1, 2.4) * Math.pow(worldScale, 0.35),
      age: 0,
      life: randomRange(scene, 0.52, 0.92),
      phase: randomRange(scene, 0, TAU),
    });
  }

  if (scene.splashes.length > MAX_SPLASHES) {
    scene.splashes.splice(0, scene.splashes.length - MAX_SPLASHES);
  }
}

export function createRippleScene({
  width,
  height,
  options,
}: CreateRippleSceneOptions): RippleScene {
  const safeWidth = Math.max(1, Math.round(width));
  const safeHeight = Math.max(1, Math.round(height));
  const scene: RippleScene = {
    width: safeWidth,
    height: safeHeight,
    time: 0,
    rngState: (options.seed >>> 0) || 1,
    seed: options.seed,
    density: options.density,
    waveSpeed: options.waveSpeed,
    waveScale: options.waveScale,
    pointerRadius: options.pointerRadius,
    nextRippleId: 1,
    nextAmbientAt: Infinity,
    ripples: [],
    splashes: [],
    pointer: {
      x: safeWidth / 2,
      y: safeHeight / 2,
      active: false,
      lastX: safeWidth / 2,
      lastY: safeHeight / 2,
      lastWakeTime: -Infinity,
    },
  };

  if (scene.density > 0) {
    const initialCount = getInitialRippleCount(safeWidth, safeHeight, scene.density);
    for (let index = 0; index < initialCount; index += 1) {
      addAmbientRipple(scene, randomRange(scene, 0.02, 0.52));
    }
    scene.nextAmbientAt = randomRange(scene, 0.08, 0.28);
  }

  return scene;
}

export function syncRippleScene(
  scene: RippleScene,
  width: number,
  height: number,
  options: RippleOptions,
): void {
  const nextWidth = Math.max(1, Math.round(width));
  const nextHeight = Math.max(1, Math.round(height));
  const invalidSize = scene.width <= 1 || scene.height <= 1;
  const needsRebuild =
    invalidSize || scene.seed !== options.seed || scene.density !== options.density;

  scene.waveSpeed = options.waveSpeed;
  scene.waveScale = options.waveScale;
  scene.pointerRadius = options.pointerRadius;

  if (needsRebuild) {
    Object.assign(scene, createRippleScene({ width: nextWidth, height: nextHeight, options }));
    return;
  }

  if (nextWidth === scene.width && nextHeight === scene.height) {
    return;
  }

  const previousWidth = Math.max(1, scene.width);
  const previousHeight = Math.max(1, scene.height);
  const scaleX = nextWidth / previousWidth;
  const scaleY = nextHeight / previousHeight;
  const radiusScale = (scaleX + scaleY) / 2;

  for (const ripple of scene.ripples) {
    ripple.x *= scaleX;
    ripple.y *= scaleY;
    ripple.radius *= radiusScale;
  }
  for (const bead of scene.splashes) {
    bead.x *= scaleX;
    bead.y *= scaleY;
    bead.vx *= radiusScale;
    bead.vy *= radiusScale;
    bead.radius *= Math.pow(radiusScale, 0.5);
  }

  scene.width = nextWidth;
  scene.height = nextHeight;
  scene.pointer.x *= scaleX;
  scene.pointer.y *= scaleY;
  scene.pointer.lastX *= scaleX;
  scene.pointer.lastY *= scaleY;
}

export function applyRippleDrop(
  scene: RippleScene,
  x: number,
  y: number,
  strength = 1,
): RippleDropResult {
  const safeStrength = clamp(Number.isFinite(strength) ? strength : 1, 0, 3);
  const safeX = clamp(Number.isFinite(x) ? x : scene.width / 2, 0, scene.width);
  const safeY = clamp(Number.isFinite(y) ? y : scene.height / 2, 0, scene.height);
  if (safeStrength <= 0) {
    return {
      ripple: {
        id: scene.nextRippleId,
        kind: 'pointer',
        x: safeX,
        y: safeY,
        radius: 0,
        age: 0,
        life: 0,
        strength: 0,
        phase: 0,
        rings: 0,
      },
      radius: 0,
      strength: 0,
    };
  }

  const worldScale = getWorldScale(scene.width, scene.height);
  const radius = clamp(
    118 * worldScale * scene.waveScale * (0.86 + Math.min(2, safeStrength) * 0.14),
    34,
    520,
  );
  const life = clamp(1.85 + radius / 140, 2.1, 4.2);
  const ripple: Ripple = {
    id: scene.nextRippleId,
    kind: 'pointer',
    x: safeX,
    y: safeY,
    radius,
    age: 0,
    life,
    strength: safeStrength,
    phase: randomRange(scene, 0, TAU),
    rings: 5,
  };
  scene.nextRippleId += 1;
  pushRipple(scene, ripple);
  addSplash(scene, ripple.x, ripple.y, safeStrength);
  return { ripple, radius, strength: safeStrength };
}

function addWakeRipple(
  scene: RippleScene,
  x: number,
  y: number,
  distance: number,
): Ripple {
  const worldScale = getWorldScale(scene.width, scene.height);
  const pointerScale = clamp(scene.pointerRadius / 110, 0.4, 2.2);
  const radius = clamp(
    (18 + distance * 0.2) * worldScale * scene.waveScale * pointerScale,
    12,
    135,
  );
  const ripple: Ripple = {
    id: scene.nextRippleId,
    kind: 'wake',
    x: clamp(x, 0, scene.width),
    y: clamp(y, 0, scene.height),
    radius,
    age: 0,
    life: randomRange(scene, 0.95, 1.48),
    strength: clamp(0.48 + distance / 150, 0.48, 1.05),
    phase: randomRange(scene, 0, TAU),
    rings: 2,
  };
  scene.nextRippleId += 1;
  pushRipple(scene, ripple);
  return ripple;
}

export function handleRipplePointerMove(
  scene: RippleScene,
  x: number,
  y: number,
  time: number,
): Ripple | null {
  const safeX = clamp(Number.isFinite(x) ? x : scene.width / 2, 0, scene.width);
  const safeY = clamp(Number.isFinite(y) ? y : scene.height / 2, 0, scene.height);
  const safeTime = Number.isFinite(time) ? time : scene.time;
  const pointer = scene.pointer;
  pointer.x = safeX;
  pointer.y = safeY;

  if (!pointer.active) {
    pointer.active = true;
    pointer.lastX = safeX;
    pointer.lastY = safeY;
    pointer.lastWakeTime = safeTime;
    return addWakeRipple(scene, safeX, safeY, WAKE_DISTANCE);
  }

  const deltaX = safeX - pointer.lastX;
  const deltaY = safeY - pointer.lastY;
  const distance = Math.hypot(deltaX, deltaY);
  const elapsed = safeTime - pointer.lastWakeTime;
  if (
    distance < WAKE_DISTANCE ||
    (elapsed < WAKE_MIN_INTERVAL && distance < WAKE_FAST_DISTANCE)
  ) {
    return null;
  }

  pointer.lastX = safeX;
  pointer.lastY = safeY;
  pointer.lastWakeTime = safeTime;
  return addWakeRipple(scene, safeX, safeY, distance);
}

export function handleRipplePointerLeave(scene: RippleScene): void {
  const pointer = scene.pointer;
  pointer.active = false;
  pointer.lastX = pointer.x;
  pointer.lastY = pointer.y;
  pointer.lastWakeTime = -Infinity;
}

export function updateRippleScene(scene: RippleScene, deltaSeconds: number): void {
  const dt = clamp(Number.isFinite(deltaSeconds) ? deltaSeconds : 0, 0, 0.05);
  if (dt <= 0) {
    return;
  }

  scene.time += dt;

  if (scene.density > 0) {
    let guard = 0;
    while (scene.time >= scene.nextAmbientAt && guard < 4) {
      const ambientCount = scene.ripples.reduce(
        (count, ripple) => count + (ripple.kind === 'ambient' ? 1 : 0),
        0,
      );
      const maxAmbient = Math.min(40, Math.ceil(18 + scene.density * 15));
      if (ambientCount < maxAmbient) {
        addAmbientRipple(scene);
      }
      scene.nextAmbientAt +=
        randomRange(scene, 0.18, 0.46) / clamp(scene.density, 0.25, 3);
      guard += 1;
    }
  }

  const waveDelta = dt * scene.waveSpeed;
  for (const ripple of scene.ripples) {
    ripple.age += waveDelta;
  }
  scene.ripples = scene.ripples.filter((ripple) => ripple.age < ripple.life);

  const splashSpeed = 0.78 + scene.waveSpeed * 0.22;
  const splashDrag = Math.exp(-2.6 * dt);
  for (const bead of scene.splashes) {
    bead.age += dt * splashSpeed;
    bead.vx *= splashDrag;
    bead.vy *= splashDrag;
    bead.x += bead.vx * dt;
    bead.y += bead.vy * dt;
  }
  scene.splashes = scene.splashes.filter((bead) => bead.age < bead.life);
}
