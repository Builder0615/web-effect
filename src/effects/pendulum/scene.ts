import type { PendulumOptions } from './options';

const TAU = Math.PI * 2;
const DEG_TO_RAD = Math.PI / 180;
const MIN_COUNT = 3;
const MAX_COUNT = 36;
const MIN_SWING = 0;
const MAX_SWING = 42;
const MIN_SPEED = 0.2;
const MAX_SPEED = 3.5;
const MIN_DAMPING = 0.02;
const MAX_DAMPING = 2.5;
const MIN_POINTER_RADIUS = 32;
const MAX_POINTER_RADIUS = 420;
const MAX_STRENGTH = 3;
const MAX_PULSES = 8;
const MAX_DELTA_SECONDS = 0.05;

export interface Pendulum {
  index: number;
  anchorX: number;
  anchorY: number;
  length: number;
  angle: number;
  velocity: number;
  bobX: number;
  bobY: number;
  radius: number;
  depth: number;
  phase: number;
  frequency: number;
  maxAngle: number;
  energy: number;
  lastPulseId: number;
  seed: number;
}

export interface PendulumPointer {
  x: number;
  y: number;
  lastX: number;
  lastY: number;
  lastTime: number;
  vx: number;
  vy: number;
  active: boolean;
  dragging: boolean;
}

export interface PendulumPulse {
  id: number;
  x: number;
  y: number;
  age: number;
  life: number;
  maxLife: number;
  maxRadius: number;
  radius: number;
  intensity: number;
  strength: number;
  phase: number;
}

export interface PendulumLayout {
  readonly width: number;
  readonly height: number;
  readonly count: number;
  readonly compact: boolean;
  readonly marginX: number;
  readonly spacing: number;
  readonly railY: number;
  readonly railArc: number;
  readonly rodLengthPeak: number;
  readonly bobRadius: number;
  readonly maxAngle: number;
}

export interface PendulumScene {
  width: number;
  height: number;
  time: number;
  seed: number;
  count: number;
  swingAmount: number;
  speed: number;
  damping: number;
  pointerRadius: number;
  pointerStrength: number;
  surgeStrength: number;
  autoWave: boolean;
  nextPulseId: number;
  layout: PendulumLayout;
  pendulums: Pendulum[];
  pulses: PendulumPulse[];
  pointer: PendulumPointer;
}

export interface CreatePendulumSceneOptions {
  readonly width: number;
  readonly height: number;
  readonly options: PendulumOptions;
}

export interface PendulumSurgeResult {
  readonly radius: number;
  readonly strength: number;
  readonly pulses: number;
}

export interface PendulumSample {
  readonly index: number;
  readonly anchorX: number;
  readonly anchorY: number;
  readonly bobX: number;
  readonly bobY: number;
  readonly angle: number;
  readonly velocity: number;
  readonly radius: number;
  readonly energy: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function sanitizeSwing(value: number): number {
  return clamp(finiteOr(value, 18), MIN_SWING, MAX_SWING);
}

function sanitizeSpeed(value: number): number {
  return clamp(finiteOr(value, 1), MIN_SPEED, MAX_SPEED);
}

function sanitizeDamping(value: number): number {
  return clamp(finiteOr(value, 0.24), MIN_DAMPING, MAX_DAMPING);
}

function normalizeSeed(seed: number): number {
  return Math.abs(Math.trunc(seed)) % 997;
}

function createRandom(seed: number): () => number {
  let state =
    (Math.imul((Math.trunc(seed) ^ 0x9e3779b9) >>> 0, 1_664_525) + 1_013_904_223) >>>
    0;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

export function getPendulumCount(width: number, requestedCount: number): number {
  const safeWidth = Math.max(1, finiteOr(width, 640));
  const safeRequested = clamp(
    Math.trunc(finiteOr(requestedCount, 15)),
    MIN_COUNT,
    MAX_COUNT,
  );
  const widthLimit =
    safeWidth < 480
      ? clamp(Math.floor(safeWidth / 42), 4, 10)
      : safeWidth < 720
        ? clamp(Math.floor(safeWidth / 42), 10, 16)
        : MAX_COUNT;
  return clamp(Math.min(safeRequested, widthLimit), MIN_COUNT, MAX_COUNT);
}

export function getPendulumLayout(
  width: number,
  height: number,
  requestedCount: number,
  swingAmount: number,
): PendulumLayout {
  const safeWidth = Math.max(1, finiteOr(width, 640));
  const safeHeight = Math.max(1, finiteOr(height, 360));
  const count = getPendulumCount(safeWidth, requestedCount);
  const compact = safeWidth < 480 || safeHeight < 280;
  const marginX = compact
    ? clamp(safeWidth * 0.105, 18, 52)
    : clamp(safeWidth * 0.085, 34, 78);
  const spacing =
    count > 1 ? Math.max(1, (safeWidth - marginX * 2) / (count - 1)) : 0;
  const railY = clamp(safeHeight * 0.13, 24, 76);
  const railArc = clamp(safeHeight * 0.038, 8, 20);
  const rodLengthPeak = clamp(safeHeight * 0.54, 68, 260) * (compact ? 0.86 : 1);
  const baseRadius = clamp(
    Math.min(spacing * 0.25, safeHeight * 0.03),
    4,
    12.5,
  );
  const bobRadius = baseRadius * (compact ? 0.8 : 1);
  const maxAngle = clamp(
    sanitizeSwing(swingAmount) * DEG_TO_RAD * 1.65 + 0.12,
    0.32,
    0.9,
  );

  return {
    width: safeWidth,
    height: safeHeight,
    count,
    compact,
    marginX,
    spacing,
    railY,
    railArc,
    rodLengthPeak,
    bobRadius,
    maxAngle,
  };
}

function limitAngleForPendulum(
  width: number,
  anchorX: number,
  length: number,
  radius: number,
  globalLimit: number,
): number {
  const horizontalRoom = Math.max(
    8,
    Math.min(anchorX, width - anchorX) - radius * 1.35,
  );
  const safeAngle = Math.asin(clamp(horizontalRoom / Math.max(1, length), 0.2, 0.95));
  return Math.min(globalLimit, Math.max(0.24, safeAngle));
}

function setBobPosition(pendulum: Pendulum): void {
  pendulum.bobX = pendulum.anchorX + Math.sin(pendulum.angle) * pendulum.length;
  pendulum.bobY = pendulum.anchorY + Math.cos(pendulum.angle) * pendulum.length;
}

function autoTargetAt(scene: PendulumScene, pendulum: Pendulum, time: number): number {
  const swingRadians = scene.swingAmount * DEG_TO_RAD;
  if (!scene.autoWave || swingRadians <= 0) {
    return 0;
  }

  const seedPhase = (normalizeSeed(scene.seed) / 997) * TAU;
  const driveTime = time * scene.speed;
  const globalWave = Math.sin(driveTime * 0.83 + seedPhase);
  const localWave = Math.sin(
    driveTime * (0.72 + pendulum.depth * 0.18) +
      pendulum.phase +
      pendulum.index * 0.17,
  );
  const travellingWave = Math.sin(
    driveTime * 1.17 -
      pendulum.index * 0.43 +
      seedPhase * 0.7 +
      pendulum.phase * 0.18,
  );
  const envelope =
    0.68 +
    0.32 *
      Math.sin(driveTime * 0.27 + seedPhase * 0.35 + pendulum.index * 0.17);
  return (
    swingRadians *
    (globalWave * 0.31 + localWave * 0.34 + travellingWave * 0.23) *
    envelope *
    0.78
  );
}

function buildPendulums(scene: PendulumScene): Pendulum[] {
  const random = createRandom(scene.seed);
  const layout = scene.layout;
  const seedPhase = (normalizeSeed(scene.seed) / 997) * TAU;
  const pendulums: Pendulum[] = [];

  for (let index = 0; index < layout.count; index += 1) {
    const normalized = layout.count > 1 ? index / (layout.count - 1) : 0.5;
    const span = Math.sin(normalized * Math.PI);
    const anchorX = layout.marginX + normalized * (layout.width - layout.marginX * 2);
    const anchorY =
      layout.railY +
      span * layout.railArc +
      (random() - 0.5) * (layout.compact ? 3 : 6);
    const depth = 0.45 + random() * 0.55;
    const length =
      layout.rodLengthPeak *
      (0.58 + span * 0.42) *
      (0.94 + random() * 0.12);
    const radius = layout.bobRadius * (0.82 + random() * 0.34) * (0.82 + depth * 0.22);
    const frequency = 1.86 + depth * 0.56 + (random() - 0.5) * 0.16;
    const phase = random() * TAU;
    const renderSeed = Math.floor(random() * 1_000_000);
    const maxAngle = limitAngleForPendulum(
      layout.width,
      anchorX,
      length,
      radius,
      layout.maxAngle,
    );
    const pendulum: Pendulum = {
      index,
      anchorX,
      anchorY,
      length,
      angle: 0,
      velocity: 0,
      bobX: anchorX,
      bobY: anchorY + length,
      radius,
      depth,
      phase,
      frequency,
      maxAngle,
      energy: 0,
      lastPulseId: 0,
      seed: renderSeed,
    };
    const dynamicAngle = scene.autoWave
      ? autoTargetAt(scene, pendulum, 0)
      : scene.swingAmount *
        DEG_TO_RAD *
        0.14 *
        Math.sin(seedPhase * 0.45 + index * 1.27 + phase * 0.35);
    pendulum.angle = clamp(dynamicAngle, -maxAngle, maxAngle);
    setBobPosition(pendulum);
    pendulums.push(pendulum);
  }

  return pendulums;
}

function createEmptyPointer(width: number, height: number): PendulumPointer {
  return {
    x: width / 2,
    y: height / 2,
    lastX: width / 2,
    lastY: height / 2,
    lastTime: 0,
    vx: 0,
    vy: 0,
    active: false,
    dragging: false,
  };
}

export function createPendulumScene({
  width,
  height,
  options,
}: CreatePendulumSceneOptions): PendulumScene {
  const safeWidth = Math.max(1, Math.round(finiteOr(width, 640)));
  const safeHeight = Math.max(1, Math.round(finiteOr(height, 360)));
  const seed = Math.trunc(finiteOr(options.seed, 1996));
  const swingAmount = sanitizeSwing(options.swingAmount);
  const layout = getPendulumLayout(
    safeWidth,
    safeHeight,
    finiteOr(options.count, 15),
    swingAmount,
  );
  const scene: PendulumScene = {
    width: safeWidth,
    height: safeHeight,
    time: 0,
    seed,
    count: layout.count,
    swingAmount,
    speed: sanitizeSpeed(options.speed),
    damping: sanitizeDamping(options.damping),
    pointerRadius: clamp(
      finiteOr(options.pointerRadius, 140),
      MIN_POINTER_RADIUS,
      MAX_POINTER_RADIUS,
    ),
    pointerStrength: clamp(finiteOr(options.pointerStrength, 1), 0, MAX_STRENGTH),
    surgeStrength: clamp(finiteOr(options.surgeStrength, 1), 0, MAX_STRENGTH),
    autoWave: Boolean(options.autoWave),
    nextPulseId: 1,
    layout,
    pendulums: [],
    pulses: [],
    pointer: createEmptyPointer(safeWidth, safeHeight),
  };
  scene.pendulums = buildPendulums(scene);
  return scene;
}

function rebuildScenePendulums(
  scene: PendulumScene,
  previous: Pendulum[],
  preserveState: boolean,
): void {
  const next = buildPendulums(scene);
  if (!preserveState) {
    scene.pendulums = next;
    return;
  }

  for (const pendulum of next) {
    const sourceIndex =
      previous.length === next.length
        ? pendulum.index
        : Math.round(
            pendulum.index * Math.max(0, previous.length - 1) /
              Math.max(1, next.length - 1),
          );
    const source = previous[sourceIndex];
    if (!source) {
      continue;
    }
    pendulum.angle = clamp(source.angle, -pendulum.maxAngle, pendulum.maxAngle);
    pendulum.velocity = source.velocity * 0.7;
    pendulum.energy = source.energy;
    pendulum.lastPulseId = previous.length === next.length ? source.lastPulseId : 0;
    setBobPosition(pendulum);
  }
  scene.pendulums = next;
}

export function syncPendulumScene(
  scene: PendulumScene,
  width: number,
  height: number,
  options: PendulumOptions,
): void {
  const nextWidth = Math.max(1, Math.round(finiteOr(width, scene.width)));
  const nextHeight = Math.max(1, Math.round(finiteOr(height, scene.height)));
  const nextSeed = Math.trunc(finiteOr(options.seed, scene.seed));
  const nextCountRequest = finiteOr(options.count, scene.count);
  const nextSwing = sanitizeSwing(options.swingAmount);
  const widthChanged = nextWidth !== scene.width;
  const heightChanged = nextHeight !== scene.height;
  const seedChanged = nextSeed !== scene.seed;
  const previousCount = scene.pendulums.length;
  const nextLayout = getPendulumLayout(
    nextWidth,
    nextHeight,
    nextCountRequest,
    nextSwing,
  );
  const layoutChanged =
    widthChanged || heightChanged || nextLayout.count !== previousCount;

  if (widthChanged || heightChanged) {
    const scaleX = nextWidth / Math.max(1, scene.width);
    const scaleY = nextHeight / Math.max(1, scene.height);
    const scaleRadius = Math.sqrt(scaleX * scaleY);
    scene.pointer.x *= scaleX;
    scene.pointer.y *= scaleY;
    scene.pointer.lastX *= scaleX;
    scene.pointer.lastY *= scaleY;
    for (const pulse of scene.pulses) {
      pulse.x *= scaleX;
      pulse.y *= scaleY;
      pulse.radius *= scaleRadius;
      pulse.maxRadius *= scaleRadius;
    }
  }

  scene.width = nextWidth;
  scene.height = nextHeight;
  scene.seed = nextSeed;
  scene.count = nextLayout.count;
  scene.layout = nextLayout;
  scene.swingAmount = nextSwing;
  scene.speed = sanitizeSpeed(options.speed);
  scene.damping = sanitizeDamping(options.damping);
  scene.pointerRadius = clamp(
    finiteOr(options.pointerRadius, scene.pointerRadius),
    MIN_POINTER_RADIUS,
    MAX_POINTER_RADIUS,
  );
  scene.pointerStrength = clamp(
    finiteOr(options.pointerStrength, scene.pointerStrength),
    0,
    MAX_STRENGTH,
  );
  scene.surgeStrength = clamp(
    finiteOr(options.surgeStrength, scene.surgeStrength),
    0,
    MAX_STRENGTH,
  );
  scene.autoWave = Boolean(options.autoWave);

  if (seedChanged) {
    scene.time = 0;
    scene.nextPulseId = 1;
    scene.pulses = [];
    scene.pointer = createEmptyPointer(nextWidth, nextHeight);
    rebuildScenePendulums(scene, [], false);
    return;
  }

  if (layoutChanged) {
    rebuildScenePendulums(scene, scene.pendulums, true);
    return;
  }

  for (const pendulum of scene.pendulums) {
    pendulum.maxAngle = limitAngleForPendulum(
      nextWidth,
      pendulum.anchorX,
      pendulum.length,
      pendulum.radius,
      nextLayout.maxAngle,
    );
    pendulum.angle = clamp(pendulum.angle, -pendulum.maxAngle, pendulum.maxAngle);
    setBobPosition(pendulum);
  }
}

function distanceFromPointer(scene: PendulumScene, pendulum: Pendulum): number {
  const bobDistance = Math.hypot(
    pendulum.bobX - scene.pointer.x,
    pendulum.bobY - scene.pointer.y,
  );
  const midX = pendulum.anchorX + Math.sin(pendulum.angle) * pendulum.length * 0.58;
  const midY = pendulum.anchorY + Math.cos(pendulum.angle) * pendulum.length * 0.58;
  const rodDistance = Math.hypot(midX - scene.pointer.x, midY - scene.pointer.y);
  return Math.min(bobDistance, rodDistance);
}

function pointerAngleTarget(scene: PendulumScene, pendulum: Pendulum): number {
  const deltaX = scene.pointer.x - pendulum.anchorX;
  const deltaY = Math.max(
    1,
    scene.pointer.y - pendulum.anchorY,
    pendulum.length * 0.35,
  );
  return clamp(Math.atan2(deltaX, deltaY), -pendulum.maxAngle, pendulum.maxAngle);
}

function applyPointerPull(
  scene: PendulumScene,
  pendulum: Pendulum,
  falloff: number,
  immediate: boolean,
): void {
  const strength = Math.min(2, scene.pointerStrength);
  if (strength <= 0 || falloff <= 0) {
    return;
  }

  const target = pointerAngleTarget(scene, pendulum);
  if (immediate) {
    pendulum.angle = clamp(
      pendulum.angle + (target - pendulum.angle) * 0.13 * falloff * strength,
      -pendulum.maxAngle,
      pendulum.maxAngle,
    );
  }

  if (!scene.pointer.dragging) {
    return;
  }

  const normalizedOffset = clamp(
    (pendulum.anchorX - scene.pointer.x) / Math.max(1, scene.pointerRadius * 0.55),
    -1.2,
    1.2,
  );
  const ripple = Math.sin(
    normalizedOffset * 2.4 - scene.time * 5.1 + pendulum.index * 0.19,
  );
  const dragVelocity = clamp(scene.pointer.vx / 760, -1.25, 1.25);
  const impulse =
    dragVelocity *
    falloff *
    strength *
    (0.72 + ripple * 0.28) *
    (immediate ? 1 : 0.42);
  pendulum.velocity += impulse * (immediate ? 1.75 : 1.1);
  pendulum.angle = clamp(
    pendulum.angle + impulse * 0.075,
    -pendulum.maxAngle,
    pendulum.maxAngle,
  );
  pendulum.energy = clamp(
    Math.max(pendulum.energy, Math.abs(impulse) * 1.2),
    0,
    1,
  );
}

export function handlePendulumPointerMove(
  scene: PendulumScene,
  x: number,
  y: number,
  eventTime = scene.time,
  dragging?: boolean,
): void {
  const nextX = finiteOr(x, scene.pointer.x);
  const nextY = finiteOr(y, scene.pointer.y);
  const safeTime = finiteOr(eventTime, scene.time);
  const moved =
    Math.abs(nextX - scene.pointer.lastX) > 0.001 ||
    Math.abs(nextY - scene.pointer.lastY) > 0.001;
  const wasActive = scene.pointer.active;
  const deltaTime =
    scene.pointer.lastTime > 0 && safeTime > scene.pointer.lastTime
      ? clamp(safeTime - scene.pointer.lastTime, 0.004, 0.24)
      : wasActive && moved
        ? 0.016
        : 0;
  const deltaX = nextX - scene.pointer.lastX;
  const deltaY = nextY - scene.pointer.lastY;

  scene.pointer.x = nextX;
  scene.pointer.y = nextY;
  scene.pointer.vx =
    deltaTime > 0 ? clamp(deltaX / deltaTime, -2_400, 2_400) : 0;
  scene.pointer.vy =
    deltaTime > 0 ? clamp(deltaY / deltaTime, -2_400, 2_400) : 0;
  scene.pointer.lastX = nextX;
  scene.pointer.lastY = nextY;
  scene.pointer.lastTime = safeTime;
  scene.pointer.active = true;
  if (typeof dragging === 'boolean') {
    scene.pointer.dragging = dragging;
  }

  if (scene.pointerStrength <= 0 || scene.pointerRadius <= 0) {
    return;
  }

  for (const pendulum of scene.pendulums) {
    const distance = distanceFromPointer(scene, pendulum);
    if (distance >= scene.pointerRadius) {
      continue;
    }
    const falloff = (1 - distance / scene.pointerRadius) ** 2;
    applyPointerPull(scene, pendulum, falloff, true);
    if (pendulum.energy < 0.12 && falloff > 0.35) {
      pendulum.energy = clamp(falloff * scene.pointerStrength * 0.22, 0, 1);
    }
    setBobPosition(pendulum);
  }
}

export function handlePendulumPointerDown(
  scene: PendulumScene,
  x: number,
  y: number,
  eventTime = scene.time,
): void {
  scene.pointer.lastTime = 0;
  scene.pointer.dragging = true;
  handlePendulumPointerMove(scene, x, y, eventTime, true);
}

export function handlePendulumPointerLeave(scene: PendulumScene): void {
  scene.pointer.active = false;
  scene.pointer.dragging = false;
  scene.pointer.vx = 0;
  scene.pointer.vy = 0;
  scene.pointer.lastTime = 0;
}

function applyPulseHit(scene: PendulumScene, pulse: PendulumPulse, pendulum: Pendulum): void {
  pendulum.lastPulseId = pulse.id;
  const offset = pendulum.anchorX - pulse.x;
  const direction =
    Math.abs(offset) < 1.5
      ? pendulum.index % 2 === 0
        ? 1
        : -1
      : Math.sign(offset);
  const swingRadians = Math.max(0.16, scene.swingAmount * DEG_TO_RAD);
  const variation =
    0.88 +
    0.12 * Math.sin(pendulum.index * 0.73 + pulse.phase + pendulum.depth * 1.4);
  const decayedStrength = pulse.strength * (0.62 + 0.38 * Math.min(1.35, pulse.intensity));
  const kick = swingRadians * decayedStrength * variation;
  pendulum.angle = clamp(
    pendulum.angle + direction * kick * 0.46,
    -pendulum.maxAngle,
    pendulum.maxAngle,
  );
  pendulum.velocity += direction * kick * 5.1;
  pendulum.energy = 1;
  setBobPosition(pendulum);
}

function applyPulseHits(scene: PendulumScene, pulse: PendulumPulse, initial = false): void {
  const initialReach = Math.max(24, scene.width * 0.028);
  for (const pendulum of scene.pendulums) {
    if (pendulum.lastPulseId === pulse.id) {
      continue;
    }
    const tolerance = initial
      ? initialReach
      : Math.max(10, pendulum.radius * 1.5);
    if (Math.abs(pendulum.anchorX - pulse.x) <= pulse.radius + tolerance) {
      applyPulseHit(scene, pulse, pendulum);
    }
  }
}

export function triggerPendulumSurge(
  scene: PendulumScene,
  x: number,
  y: number,
  strength = scene.surgeStrength,
): PendulumSurgeResult {
  const safeStrength = clamp(finiteOr(strength, 0), 0, MAX_STRENGTH);
  if (safeStrength <= 0) {
    return { radius: 0, strength: 0, pulses: scene.pulses.length };
  }

  const pulseX = clamp(finiteOr(x, scene.width / 2), 0, scene.width);
  const pulseY = clamp(finiteOr(y, scene.height / 2), 0, scene.height);
  const maxRadius = clamp(
    Math.hypot(scene.width, scene.height) * 1.08,
    180,
    1_200,
  );
  const maxLife = clamp(1.2 + maxRadius / 1_600, 1.35, 2.1);
  const phase =
    ((normalizeSeed(scene.seed) * 0.021 + scene.nextPulseId * 1.71) % TAU + TAU) %
    TAU;
  const pulse: PendulumPulse = {
    id: scene.nextPulseId,
    x: pulseX,
    y: pulseY,
    age: 0,
    life: maxLife,
    maxLife,
    maxRadius,
    radius: 0,
    intensity: safeStrength,
    strength: safeStrength,
    phase,
  };
  scene.nextPulseId += 1;
  scene.pulses.push(pulse);
  if (scene.pulses.length > MAX_PULSES) {
    scene.pulses.splice(0, scene.pulses.length - MAX_PULSES);
  }
  applyPulseHits(scene, pulse, true);

  return {
    radius: maxRadius,
    strength: safeStrength,
    pulses: scene.pulses.length,
  };
}

function updatePulses(scene: PendulumScene, deltaSeconds: number): void {
  for (let index = scene.pulses.length - 1; index >= 0; index -= 1) {
    const pulse = scene.pulses[index];
    if (!pulse) {
      continue;
    }
    pulse.age += deltaSeconds;
    const progress = clamp(pulse.age / Math.max(0.001, pulse.maxLife), 0, 1);
    pulse.radius = pulse.maxRadius * (1 - (1 - progress) ** 2.25);
    pulse.intensity = pulse.strength * (1 - progress) ** 1.35;
    applyPulseHits(scene, pulse);
    if (pulse.age >= pulse.maxLife) {
      scene.pulses.splice(index, 1);
    }
  }
}

export function updatePendulumScene(scene: PendulumScene, deltaSeconds: number): void {
  const delta = clamp(finiteOr(deltaSeconds, 0), 0, MAX_DELTA_SECONDS);
  if (delta <= 0) {
    return;
  }

  scene.time += delta;
  updatePulses(scene, delta);

  const pointerVelocityDecay = Math.exp(-delta * 17);
  scene.pointer.vx *= pointerVelocityDecay;
  scene.pointer.vy *= pointerVelocityDecay;

  const speed = scene.speed;
  const dampingCoefficient = (0.42 + scene.damping * 2.3) * speed;
  const coupling = 2.1 + Math.min(1.2, scene.pointerStrength * 0.12);
  const pointerLimit = Math.min(2, scene.pointerStrength);

  for (const pendulum of scene.pendulums) {
    const omega = pendulum.frequency * speed;
    const autoTarget = autoTargetAt(scene, pendulum, scene.time);
    let driveTarget = autoTarget;
    let dragAcceleration = 0;

    if (
      scene.pointer.active &&
      pointerLimit > 0 &&
      scene.pointerRadius > 0
    ) {
      const distance = distanceFromPointer(scene, pendulum);
      if (distance < scene.pointerRadius) {
        const falloff = (1 - distance / scene.pointerRadius) ** 2;
        const pull = falloff * pointerLimit;
        driveTarget += pointerAngleTarget(scene, pendulum) * Math.min(1, pull * 0.92);
        if (scene.pointer.dragging) {
          dragAcceleration =
            clamp(scene.pointer.vx / 860, -1.15, 1.15) *
            pull *
            Math.sin(
              clamp(
                (pendulum.anchorX - scene.pointer.x) /
                  Math.max(1, scene.pointerRadius * 0.55),
                -1.2,
                1.2,
              ) *
                2.4 -
                scene.time * 5.1 +
                pendulum.index * 0.19,
            ) *
            2.4;
        }
      }
    }

    driveTarget = clamp(driveTarget, -pendulum.maxAngle, pendulum.maxAngle);
    const previous = scene.pendulums[pendulum.index - 1];
    const next = scene.pendulums[pendulum.index + 1];
    const leftDifference = previous
      ? Math.sin(previous.angle - pendulum.angle)
      : 0;
    const rightDifference = next ? Math.sin(next.angle - pendulum.angle) : 0;
    const restoring = -omega * omega * Math.sin(pendulum.angle);
    const drive = omega * omega * driveTarget;
    const neighbours = (leftDifference + rightDifference) * coupling;
    const acceleration =
      restoring + drive + neighbours + dragAcceleration;

    pendulum.velocity += acceleration * delta;
    pendulum.velocity *= Math.exp(-dampingCoefficient * delta);
    pendulum.angle += pendulum.velocity * delta;
    if (pendulum.angle > pendulum.maxAngle) {
      pendulum.angle = pendulum.maxAngle;
      if (pendulum.velocity > 0) {
        pendulum.velocity *= -0.18;
      }
    } else if (pendulum.angle < -pendulum.maxAngle) {
      pendulum.angle = -pendulum.maxAngle;
      if (pendulum.velocity < 0) {
        pendulum.velocity *= -0.18;
      }
    }

    const motionEnergy = Math.abs(pendulum.velocity) / (1.15 + scene.swingAmount * DEG_TO_RAD * 2);
    pendulum.energy = clamp(
      Math.max(pendulum.energy - delta * 1.9, motionEnergy),
      0,
      1,
    );
    setBobPosition(pendulum);
  }
}

export function samplePendulum(scene: PendulumScene, index: number): PendulumSample | null {
  const pendulum = scene.pendulums[index];
  if (!pendulum) {
    return null;
  }
  return {
    index: pendulum.index,
    anchorX: pendulum.anchorX,
    anchorY: pendulum.anchorY,
    bobX: pendulum.bobX,
    bobY: pendulum.bobY,
    angle: pendulum.angle,
    velocity: pendulum.velocity,
    radius: pendulum.radius,
    energy: pendulum.energy,
  };
}
