import type { SnowOptions } from './options';

const TAU = Math.PI * 2;
const MAX_FLAKES = 260;
const MIN_POINTER_SAMPLE = 0.008;
const MAX_POINTER_SAMPLE = 0.25;

export type SnowflakeShape = 'dot' | 'crystal';

export interface Snowflake {
  x: number;
  y: number;
  radius: number;
  depth: number;
  opacity: number;
  fallSpeed: number;
  drift: number;
  swayPhase: number;
  swayFrequency: number;
  swayAmplitude: number;
  rotation: number;
  rotateSpeed: number;
  shape: SnowflakeShape;
  pushX: number;
  pushY: number;
}

export interface SnowGustRing {
  x: number;
  y: number;
  maxRadius: number;
  life: number;
  maxLife: number;
}

export interface SnowPointer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: boolean;
  lastX: number;
  lastY: number;
  lastTime: number;
}

export interface SnowScene {
  width: number;
  height: number;
  time: number;
  rngState: number;
  seed: number;
  density: number;
  speed: number;
  wind: number;
  sway: number;
  minSize: number;
  maxSize: number;
  minOpacity: number;
  maxOpacity: number;
  pointerRadius: number;
  gustStrength: number;
  flakes: Snowflake[];
  rings: SnowGustRing[];
  pointer: SnowPointer;
}

export interface CreateSnowSceneOptions {
  readonly width: number;
  readonly height: number;
  readonly options: SnowOptions;
}

export interface SnowGustResult {
  readonly affected: number;
  readonly radius: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function nextRandom(scene: SnowScene): number {
  scene.rngState = (Math.imul(1_664_525, scene.rngState) + 1_013_904_223) >>> 0;
  return scene.rngState / 0x1_0000_0000;
}

function randomRange(scene: SnowScene, min: number, max: number): number {
  return min + nextRandom(scene) * (max - min);
}

export function getSnowflakeTargetCount(
  width: number,
  height: number,
  density: number,
): number {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const safeDensity = Number.isFinite(density) ? clamp(density, 0, 4) : 0;
  if (safeDensity === 0) {
    return 0;
  }

  const baseCount = (safeWidth * safeHeight) / 5200 + safeWidth / 30;
  return Math.min(MAX_FLAKES, Math.max(12, Math.round(baseCount * safeDensity)));
}

function resetPointer(scene: SnowScene): void {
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
  };
}

function createFlake(
  scene: SnowScene,
  depth: number,
  initialY?: number,
): Snowflake {
  const minSize = scene.minSize;
  const maxSize = Math.max(scene.minSize, scene.maxSize);
  const radius = minSize + (maxSize - minSize) * Math.pow(depth, 1.35);
  const opacity =
    scene.minOpacity + (scene.maxOpacity - scene.minOpacity) * (0.3 + depth * 0.7);
  const crystalThreshold = Math.max(
    1.7,
    minSize + (maxSize - minSize) * 0.32,
  );
  const shape: SnowflakeShape =
    radius >= crystalThreshold && nextRandom(scene) < 0.38 ? 'crystal' : 'dot';

  return {
    x: randomRange(scene, 0, Math.max(1, scene.width)),
    y: initialY ?? randomRange(scene, 0, Math.max(1, scene.height)),
    radius,
    depth,
    opacity,
    fallSpeed: (25 + depth * 72) * randomRange(scene, 0.85, 1.15),
    drift: randomRange(scene, -10, 10),
    swayPhase: randomRange(scene, 0, TAU),
    swayFrequency: randomRange(scene, 0.55, 1.45),
    swayAmplitude: randomRange(scene, 7, 17) + depth * 10,
    rotation: randomRange(scene, 0, TAU),
    rotateSpeed: randomRange(scene, -0.9, 0.9),
    shape,
    pushX: 0,
    pushY: 0,
  };
}

function populateFlakes(scene: SnowScene): void {
  const targetCount = getSnowflakeTargetCount(scene.width, scene.height, scene.density);
  const flakes: Snowflake[] = [];
  for (let index = 0; index < targetCount; index += 1) {
    flakes.push(createFlake(scene, nextRandom(scene)));
  }
  flakes.sort((left, right) => left.depth - right.depth);
  scene.flakes = flakes;
}

function adjustFlakeCount(scene: SnowScene): void {
  const targetCount = getSnowflakeTargetCount(scene.width, scene.height, scene.density);
  if (scene.flakes.length > targetCount) {
    scene.flakes.splice(targetCount);
    return;
  }
  if (scene.flakes.length === targetCount) {
    return;
  }

  for (let index = scene.flakes.length; index < targetCount; index += 1) {
    scene.flakes.push(createFlake(scene, nextRandom(scene)));
  }
  scene.flakes.sort((left, right) => left.depth - right.depth);
}

export function createSnowScene({
  width,
  height,
  options,
}: CreateSnowSceneOptions): SnowScene {
  const safeWidth = Math.max(1, Math.round(width));
  const safeHeight = Math.max(1, Math.round(height));
  const scene: SnowScene = {
    width: safeWidth,
    height: safeHeight,
    time: 0,
    rngState: (options.seed >>> 0) || 1,
    seed: options.seed,
    density: options.density,
    speed: options.speed,
    wind: options.wind,
    sway: options.sway,
    minSize: options.minSize,
    maxSize: options.maxSize,
    minOpacity: options.minOpacity,
    maxOpacity: options.maxOpacity,
    pointerRadius: options.pointerRadius,
    gustStrength: options.gustStrength,
    flakes: [],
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
    },
  };

  populateFlakes(scene);
  return scene;
}

export function syncSnowScene(
  scene: SnowScene,
  width: number,
  height: number,
  options: SnowOptions,
): void {
  const nextWidth = Math.max(1, Math.round(width));
  const nextHeight = Math.max(1, Math.round(height));
  const invalidSize = scene.width <= 1 || scene.height <= 1;
  const needsRebuild =
    invalidSize ||
    scene.seed !== options.seed ||
    scene.density !== options.density ||
    scene.minSize !== options.minSize ||
    scene.maxSize !== options.maxSize ||
    scene.minOpacity !== options.minOpacity ||
    scene.maxOpacity !== options.maxOpacity;

  const previousWidth = scene.width;
  const previousHeight = scene.height;

  scene.speed = options.speed;
  scene.wind = options.wind;
  scene.sway = options.sway;
  scene.pointerRadius = options.pointerRadius;
  scene.gustStrength = options.gustStrength;

  if (needsRebuild) {
    scene.width = nextWidth;
    scene.height = nextHeight;
    scene.seed = options.seed;
    scene.density = options.density;
    scene.minSize = options.minSize;
    scene.maxSize = options.maxSize;
    scene.minOpacity = options.minOpacity;
    scene.maxOpacity = options.maxOpacity;
    scene.rngState = (options.seed >>> 0) || 1;
    scene.rings = [];
    resetPointer(scene);
    populateFlakes(scene);
    return;
  }

  if (nextWidth === previousWidth && nextHeight === previousHeight) {
    return;
  }

  const scaleX = nextWidth / Math.max(1, previousWidth);
  const scaleY = nextHeight / Math.max(1, previousHeight);

  for (const flake of scene.flakes) {
    flake.x *= scaleX;
    flake.y *= scaleY;
    flake.pushX = 0;
    flake.pushY = 0;
  }
  for (const ring of scene.rings) {
    ring.x *= scaleX;
    ring.y *= scaleY;
    ring.maxRadius *= (scaleX + scaleY) / 2;
  }

  scene.width = nextWidth;
  scene.height = nextHeight;
  scene.pointer.x *= scaleX;
  scene.pointer.y *= scaleY;
  scene.pointer.lastX = scene.pointer.x;
  scene.pointer.lastY = scene.pointer.y;
  scene.pointer.vx = 0;
  scene.pointer.vy = 0;
  adjustFlakeCount(scene);
}

export function updateSnowScene(scene: SnowScene, deltaSeconds: number): void {
  const dt = clamp(Number.isFinite(deltaSeconds) ? deltaSeconds : 0, 0, 0.05);
  if (dt <= 0) {
    return;
  }

  scene.time += dt;
  const pointer = scene.pointer;
  const pointerDecay = Math.exp(-5.2 * dt);
  pointer.vx *= pointerDecay;
  pointer.vy *= pointerDecay;

  const pushDecay = Math.exp(-2.4 * dt);
  const globalGust =
    Math.sin(scene.time * 0.37 + (scene.seed % 17) * 0.4) * scene.wind * 5;
  const radiusSquared = scene.pointerRadius * scene.pointerRadius;

  for (const flake of scene.flakes) {
    flake.pushX *= pushDecay;
    flake.pushY *= pushDecay;

    if (pointer.active) {
      const deltaX = flake.x - pointer.x;
      const deltaY = flake.y - pointer.y;
      const distanceSquared = deltaX * deltaX + deltaY * deltaY;
      if (distanceSquared > 0.0001 && distanceSquared < radiusSquared) {
        const distance = Math.sqrt(distanceSquared);
        const falloff = (1 - distance / scene.pointerRadius) ** 2;
        flake.pushX +=
          ((deltaX / distance) * 130 * falloff + pointer.vx * 0.32 * falloff) * dt;
        flake.pushY +=
          ((deltaY / distance) * 130 * falloff + pointer.vy * 0.32 * falloff) * dt;
        flake.pushX = clamp(flake.pushX, -380, 380);
        flake.pushY = clamp(flake.pushY, -380, 380);
      }
    }

    const windVelocity =
      flake.drift +
      scene.wind * (18 + flake.depth * 42) +
      globalGust +
      Math.sin(scene.time * flake.swayFrequency + flake.swayPhase) *
        scene.sway *
        flake.swayAmplitude;
    const fallVelocity = flake.fallSpeed * scene.speed;

    flake.x += (windVelocity + flake.pushX) * dt;
    flake.y += (fallVelocity + flake.pushY) * dt;
    flake.rotation += flake.rotateSpeed * dt * (0.5 + scene.speed * 0.5);

    const margin = flake.radius + 10;
    if (flake.y - flake.radius > scene.height + 16) {
      flake.y = -flake.radius - nextRandom(scene) * 24;
      flake.x = nextRandom(scene) * Math.max(1, scene.width);
      flake.pushX = 0;
      flake.pushY = 0;
    } else if (flake.x < -margin) {
      flake.x = scene.width + margin;
    } else if (flake.x > scene.width + margin) {
      flake.x = -margin;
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
}

export function handleSnowPointerMove(
  scene: SnowScene,
  x: number,
  y: number,
  timeSeconds?: number,
): void {
  const pointer = scene.pointer;
  const now = Number.isFinite(timeSeconds) ? (timeSeconds as number) : scene.time;

  if (!pointer.active) {
    pointer.active = true;
    pointer.x = x;
    pointer.y = y;
    pointer.vx = 0;
    pointer.vy = 0;
    pointer.lastX = x;
    pointer.lastY = y;
    pointer.lastTime = now;
    return;
  }

  const elapsed = now - pointer.lastTime;
  const dt = clamp(
    elapsed > 0 ? elapsed : MIN_POINTER_SAMPLE,
    MIN_POINTER_SAMPLE,
    MAX_POINTER_SAMPLE,
  );
  const vx = clamp((x - pointer.lastX) / dt, -900, 900);
  const vy = clamp((y - pointer.lastY) / dt, -900, 900);

  pointer.vx = pointer.vx * 0.55 + vx * 0.45;
  pointer.vy = pointer.vy * 0.55 + vy * 0.45;
  pointer.x = x;
  pointer.y = y;
  pointer.lastX = x;
  pointer.lastY = y;
  pointer.lastTime = now;
}

export function handleSnowPointerLeave(scene: SnowScene): void {
  scene.pointer.active = false;
  scene.pointer.vx = 0;
  scene.pointer.vy = 0;
}

export function applySnowGust(
  scene: SnowScene,
  x: number,
  y: number,
): SnowGustResult {
  const radius = Math.max(72, scene.pointerRadius * 1.55);
  const strength = Math.max(0, scene.gustStrength);
  let affected = 0;

  if (strength > 0) {
    for (const flake of scene.flakes) {
      const deltaX = flake.x - x;
      const deltaY = flake.y - y;
      const distance = Math.hypot(deltaX, deltaY);
      if (distance > radius) {
        continue;
      }

      const falloff = (1 - distance / radius) ** 2;
      const impulse = 280 * strength * falloff;
      if (distance > 0.001) {
        flake.pushX += (deltaX / distance) * impulse;
        flake.pushY += (deltaY / distance) * impulse - 30 * strength * falloff;
      } else {
        const angle = nextRandom(scene) * TAU;
        flake.pushX += Math.cos(angle) * impulse;
        flake.pushY += Math.sin(angle) * impulse - 30 * strength * falloff;
      }
      flake.pushX = clamp(flake.pushX, -520, 520);
      flake.pushY = clamp(flake.pushY, -520, 520);
      affected += 1;
    }

    scene.rings.push({
      x,
      y,
      maxRadius: radius,
      life: 0.55,
      maxLife: 0.55,
    });
  }

  scene.pointer.x = x;
  scene.pointer.y = y;
  scene.pointer.active = true;
  scene.pointer.lastX = x;
  scene.pointer.lastY = y;
  scene.pointer.lastTime = scene.time;

  return { affected, radius };
}
