import type { FerrofieldOptions, FerrofieldPolarity } from './options';

const MIN_SPACING = 14;
const MAX_SPACING = 72;
const MIN_SEGMENT_LENGTH = 3;
const MAX_SEGMENT_LENGTH = 44;
const MIN_POINTER_RADIUS = 36;
const MAX_POINTER_RADIUS = 480;
const MAX_SEGMENTS = 2400;
const MAX_PULSES = 10;
const PULSE_LIFE = 1.35;

export interface FerrofieldPointer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: boolean;
  pressed: boolean;
  dragging: boolean;
  drag: number;
  travel: number;
  lastX: number;
  lastY: number;
}

export interface FerrofieldPulse {
  x: number;
  y: number;
  age: number;
  life: number;
  maxLife: number;
  radius: number;
  maxRadius: number;
  intensity: number;
  strength: number;
  progress: number;
  polarity: FerrofieldPolarity;
}

export interface FerrofieldScene {
  width: number;
  height: number;
  time: number;
  fieldTime: number;
  seed: number;
  spacing: number;
  segmentLength: number;
  fieldStrength: number;
  pointerRadius: number;
  pulseStrength: number;
  autoField: boolean;
  polarity: FerrofieldPolarity;
  pointer: FerrofieldPointer;
  pulses: FerrofieldPulse[];
}

export interface FerrofieldGrid {
  readonly columns: number;
  readonly rows: number;
  readonly spacing: number;
  readonly offsetX: number;
  readonly offsetY: number;
}

export interface FerrofieldSample {
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly length: number;
  readonly opacity: number;
  readonly weight: number;
  readonly drag: number;
  readonly pulse: number;
}

export interface FerrofieldPole {
  readonly x: number;
  readonly y: number;
  readonly active: boolean;
}

export interface CreateFerrofieldSceneOptions {
  readonly width: number;
  readonly height: number;
  readonly options: FerrofieldOptions;
}

export interface FerrofieldPulseResult {
  readonly radius: number;
  readonly strength: number;
  readonly pulses: number;
}

export interface FerrofieldFlipResult extends FerrofieldPulseResult {
  readonly polarity: FerrofieldPolarity;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function normalizeSeed(seed: number): number {
  return Math.abs(Math.trunc(finiteOr(seed, 1996))) % 997;
}

function getInitialFieldTime(seed: number): number {
  return 0.72 + (normalizeSeed(seed) / 997) * 0.62;
}

function hashUnit(seed: number, column: number, row: number, salt: number): number {
  let value =
    Math.imul((seed >>> 0) ^ 0x9e3779b1, 0x85ebca6b) ^
    Math.imul(column + 17, 0xc2b2ae35) ^
    Math.imul(row + 31, 0x27d4eb2f) ^
    Math.imul(salt + 13, 0x165667b1);
  value ^= value >>> 16;
  value = Math.imul(value, 0x7feb352d);
  value ^= value >>> 15;
  value = Math.imul(value, 0x846ca68b);
  value ^= value >>> 16;
  return (value >>> 0) / 0x1_0000_0000;
}

function clampSpacing(value: number): number {
  return clamp(value, MIN_SPACING, MAX_SPACING);
}

function clampSegmentLength(value: number, spacing: number): number {
  return Math.min(clamp(value, MIN_SEGMENT_LENGTH, MAX_SEGMENT_LENGTH), spacing * 0.78);
}

function clampPointerRadius(value: number): number {
  return clamp(value, MIN_POINTER_RADIUS, MAX_POINTER_RADIUS);
}

function resetPointer(scene: FerrofieldScene): void {
  const x = scene.width / 2;
  const y = scene.height / 2;
  scene.pointer = {
    x,
    y,
    vx: 0,
    vy: 0,
    active: false,
    pressed: false,
    dragging: false,
    drag: 0,
    travel: 0,
    lastX: x,
    lastY: y,
  };
}

function axisDelta(from: number, to: number): number {
  let delta = (to - from) * 2;
  while (delta > Math.PI) {
    delta -= Math.PI * 2;
  }
  while (delta < -Math.PI) {
    delta += Math.PI * 2;
  }
  return delta / 2;
}

export function getFerrofieldGrid(scene: FerrofieldScene): FerrofieldGrid {
  const width = Math.max(1, finiteOr(scene.width, 1));
  const height = Math.max(1, finiteOr(scene.height, 1));
  let spacing = clampSpacing(finiteOr(scene.spacing, 22));

  const layout = (cell: number): { columns: number; rows: number } => ({
    columns: Math.max(1, Math.floor(width / cell)),
    rows: Math.max(1, Math.floor(height / cell)),
  });

  let dimensions = layout(spacing);
  if (dimensions.columns * dimensions.rows > MAX_SEGMENTS) {
    spacing *= Math.sqrt(
      (dimensions.columns * dimensions.rows) / MAX_SEGMENTS,
    ) * 1.002;
    dimensions = layout(spacing);
  }
  while (dimensions.columns * dimensions.rows > MAX_SEGMENTS) {
    spacing *= 1.015;
    dimensions = layout(spacing);
  }

  return {
    columns: dimensions.columns,
    rows: dimensions.rows,
    spacing,
    offsetX: width / 2,
    offsetY: height / 2,
  };
}

export function getFerrofieldSegmentCount(scene: FerrofieldScene): number {
  const grid = getFerrofieldGrid(scene);
  return grid.columns * grid.rows;
}

export function getFerrofieldPole(scene: FerrofieldScene): FerrofieldPole {
  if (scene.pointer.active) {
    return {
      x: scene.pointer.x,
      y: scene.pointer.y,
      active: true,
    };
  }

  const phase = normalizeSeed(scene.seed) * 0.0713;
  const time = scene.fieldTime;
  return {
    x:
      scene.width *
      (0.5 +
        Math.sin(time * 0.21 + phase) * 0.12 +
        Math.sin(time * 0.37 + phase * 1.7) * 0.038),
    y:
      scene.height *
      (0.5 +
        Math.cos(time * 0.19 + phase * 0.74) * 0.1 +
        Math.sin(time * 0.31 + phase * 1.31) * 0.032),
    active: false,
  };
}

function getFieldAxis(scene: FerrofieldScene): number {
  const phase = normalizeSeed(scene.seed) * 0.0713;
  const base =
    -0.52 +
    Math.sin(phase) * 0.18 +
    (scene.autoField ? Math.sin(scene.fieldTime * 0.13 + phase) * 0.34 : 0);

  if (!scene.pointer.active) {
    return base;
  }

  const steering = clamp(scene.pointer.vx * 0.0025, -0.56, 0.56);
  return base + steering * (scene.pointer.pressed ? 1 : 0.24);
}

function getDragFactor(scene: FerrofieldScene): number {
  if (!scene.pointer.active) {
    return 0;
  }
  if (scene.pointer.pressed) {
    return clamp(0.38 + scene.pointer.drag * 0.78, 0, 1.16);
  }
  return clamp(scene.pointer.drag * 0.3, 0, 0.3);
}

export function createFerrofieldScene({
  width,
  height,
  options,
}: CreateFerrofieldSceneOptions): FerrofieldScene {
  const safeWidth = Math.max(1, Math.round(finiteOr(width, 1)));
  const safeHeight = Math.max(1, Math.round(finiteOr(height, 1)));
  const seed = Math.trunc(finiteOr(options.seed, 1996));
  const spacing = clampSpacing(finiteOr(options.spacing, 22));
  const pointerRadius = clampPointerRadius(
    finiteOr(options.pointerRadius, 170),
  );
  const scene: FerrofieldScene = {
    width: safeWidth,
    height: safeHeight,
    time: 0,
    fieldTime: getInitialFieldTime(seed),
    seed,
    spacing,
    segmentLength: clampSegmentLength(
      finiteOr(options.segmentLength, 12),
      spacing,
    ),
    fieldStrength: clamp(finiteOr(options.fieldStrength, 1), 0, 3),
    pointerRadius,
    pulseStrength: clamp(finiteOr(options.pulseStrength, 1), 0, 3),
    autoField: Boolean(options.autoField),
    polarity: 1,
    pointer: {
      x: safeWidth / 2,
      y: safeHeight / 2,
      vx: 0,
      vy: 0,
      active: false,
      pressed: false,
      dragging: false,
      drag: 0,
      travel: 0,
      lastX: safeWidth / 2,
      lastY: safeHeight / 2,
    },
    pulses: [],
  };
  resetPointer(scene);
  return scene;
}

export function syncFerrofieldScene(
  scene: FerrofieldScene,
  width: number,
  height: number,
  options: FerrofieldOptions,
): void {
  const nextWidth = Math.max(1, Math.round(finiteOr(width, scene.width)));
  const nextHeight = Math.max(1, Math.round(finiteOr(height, scene.height)));
  const nextSeed = Math.trunc(finiteOr(options.seed, scene.seed));
  const seedChanged = nextSeed !== scene.seed;
  const sizeChanged = nextWidth !== scene.width || nextHeight !== scene.height;

  if (seedChanged) {
    scene.width = nextWidth;
    scene.height = nextHeight;
    scene.seed = nextSeed;
    scene.time = 0;
    scene.fieldTime = getInitialFieldTime(nextSeed);
    scene.pulses = [];
    scene.polarity = 1;
    resetPointer(scene);
  } else if (sizeChanged) {
    const scaleX = nextWidth / Math.max(1, scene.width);
    const scaleY = nextHeight / Math.max(1, scene.height);
    const radiusScale = (scaleX + scaleY) / 2;

    scene.pointer.x *= scaleX;
    scene.pointer.y *= scaleY;
    scene.pointer.lastX *= scaleX;
    scene.pointer.lastY *= scaleY;
    scene.pointer.vx *= scaleX;
    scene.pointer.vy *= scaleY;
    for (const pulse of scene.pulses) {
      pulse.x *= scaleX;
      pulse.y *= scaleY;
      pulse.radius *= radiusScale;
      pulse.maxRadius *= radiusScale;
    }
    scene.width = nextWidth;
    scene.height = nextHeight;
  }

  const spacing = clampSpacing(finiteOr(options.spacing, scene.spacing));
  scene.spacing = spacing;
  scene.segmentLength = clampSegmentLength(
    finiteOr(options.segmentLength, scene.segmentLength),
    spacing,
  );
  scene.fieldStrength = clamp(
    finiteOr(options.fieldStrength, scene.fieldStrength),
    0,
    3,
  );
  scene.pointerRadius = clampPointerRadius(
    finiteOr(options.pointerRadius, scene.pointerRadius),
  );
  scene.pulseStrength = clamp(
    finiteOr(options.pulseStrength, scene.pulseStrength),
    0,
    3,
  );
  scene.autoField = Boolean(options.autoField);
}

export function updateFerrofieldScene(
  scene: FerrofieldScene,
  deltaSeconds: number,
): void {
  const dt = clamp(finiteOr(deltaSeconds, 0), 0, 0.05);
  if (dt <= 0) {
    return;
  }

  scene.time += dt;
  if (scene.autoField && !scene.pointer.active) {
    scene.fieldTime += dt;
  }

  if (scene.pointer.active && !scene.pointer.pressed) {
    scene.pointer.drag = Math.max(0, scene.pointer.drag - dt * 2.8);
    scene.pointer.vx *= Math.exp(-dt * 7.5);
    scene.pointer.vy *= Math.exp(-dt * 7.5);
    if (scene.pointer.drag <= 0.001) {
      scene.pointer.drag = 0;
      scene.pointer.dragging = false;
    }
  } else if (!scene.pointer.active) {
    scene.pointer.drag = 0;
    scene.pointer.vx = 0;
    scene.pointer.vy = 0;
  }

  for (let index = scene.pulses.length - 1; index >= 0; index -= 1) {
    const pulse = scene.pulses[index];
    if (!pulse) {
      continue;
    }

    pulse.age += dt;
    pulse.life -= dt;
    if (pulse.life <= 0) {
      scene.pulses.splice(index, 1);
      continue;
    }

    pulse.progress = clamp(pulse.age / Math.max(0.001, pulse.maxLife), 0, 1);
    pulse.radius =
      pulse.maxRadius * (1 - (1 - pulse.progress) ** 2.55);
    pulse.intensity =
      pulse.strength * (1 - pulse.progress) ** 1.42;
  }
}

export function handleFerrofieldPointerMove(
  scene: FerrofieldScene,
  x: number,
  y: number,
  dragging?: boolean,
): void {
  const safeX = clamp(finiteOr(x, scene.pointer.x), 0, scene.width);
  const safeY = clamp(finiteOr(y, scene.pointer.y), 0, scene.height);
  const deltaX = safeX - scene.pointer.x;
  const deltaY = safeY - scene.pointer.y;
  const distance = Math.hypot(deltaX, deltaY);

  if (dragging === true && !scene.pointer.active) {
    scene.pointer.active = true;
    scene.pointer.pressed = true;
    scene.pointer.travel = 0;
  } else if (dragging === false && !scene.pointer.pressed) {
    scene.pointer.dragging = false;
  }

  scene.pointer.x = safeX;
  scene.pointer.y = safeY;
  scene.pointer.vx = scene.pointer.vx * 0.42 + deltaX * 1.8;
  scene.pointer.vy = scene.pointer.vy * 0.42 + deltaY * 1.8;
  scene.pointer.active = true;

  if (scene.pointer.pressed) {
    scene.pointer.travel += distance;
    scene.pointer.dragging =
      scene.pointer.dragging || scene.pointer.travel >= 3;
    const responseDistance = clamp(scene.pointerRadius * 0.48, 32, 140);
    const nextDrag = clamp(
      scene.pointer.travel / responseDistance,
      0,
      1,
    );
    scene.pointer.drag = Math.max(scene.pointer.drag, nextDrag);
  }

  scene.pointer.lastX = safeX;
  scene.pointer.lastY = safeY;
}

export function flipFerrofieldPolarity(
  scene: FerrofieldScene,
): FerrofieldPolarity {
  scene.polarity = scene.polarity === 1 ? -1 : 1;
  return scene.polarity;
}

export function triggerFerrofieldPulse(
  scene: FerrofieldScene,
  x: number,
  y: number,
  strength = scene.pulseStrength,
): FerrofieldPulseResult {
  const safeStrength = clamp(finiteOr(strength, scene.pulseStrength), 0, 3);
  if (safeStrength <= 0) {
    return { radius: 0, strength: 0, pulses: scene.pulses.length };
  }

  const pulseX = clamp(finiteOr(x, scene.width / 2), 0, scene.width);
  const pulseY = clamp(finiteOr(y, scene.height / 2), 0, scene.height);
  const maxRadius = clamp(
    Math.hypot(scene.width, scene.height) * 0.78,
    180,
    960,
  );
  const pulse: FerrofieldPulse = {
    x: pulseX,
    y: pulseY,
    age: 0,
    life: PULSE_LIFE,
    maxLife: PULSE_LIFE,
    radius: 0,
    maxRadius,
    intensity: safeStrength,
    strength: safeStrength,
    progress: 0,
    polarity: scene.polarity,
  };

  scene.pulses.push(pulse);
  if (scene.pulses.length > MAX_PULSES) {
    scene.pulses.splice(0, scene.pulses.length - MAX_PULSES);
  }

  return {
    radius: maxRadius,
    strength: safeStrength,
    pulses: scene.pulses.length,
  };
}

export function handleFerrofieldPointerDown(
  scene: FerrofieldScene,
  x: number,
  y: number,
): FerrofieldFlipResult {
  const safeX = clamp(finiteOr(x, scene.width / 2), 0, scene.width);
  const safeY = clamp(finiteOr(y, scene.height / 2), 0, scene.height);
  scene.pointer.x = safeX;
  scene.pointer.y = safeY;
  scene.pointer.lastX = safeX;
  scene.pointer.lastY = safeY;
  scene.pointer.vx = 0;
  scene.pointer.vy = 0;
  scene.pointer.active = true;
  scene.pointer.pressed = true;
  scene.pointer.dragging = false;
  scene.pointer.drag = 0;
  scene.pointer.travel = 0;

  const polarity = flipFerrofieldPolarity(scene);
  const result = triggerFerrofieldPulse(
    scene,
    safeX,
    safeY,
    scene.pulseStrength,
  );
  return {
    ...result,
    polarity,
  };
}

export function handleFerrofieldPointerUp(
  scene: FerrofieldScene,
  pointerType?: string,
): void {
  scene.pointer.pressed = false;
  scene.pointer.dragging = false;
  scene.pointer.vx = 0;
  scene.pointer.vy = 0;
  if (pointerType === 'touch') {
    scene.pointer.active = false;
    scene.pointer.drag = 0;
    scene.pointer.travel = 0;
  }
}

export function handleFerrofieldPointerLeave(scene: FerrofieldScene): void {
  scene.pointer.active = false;
  scene.pointer.pressed = false;
  scene.pointer.dragging = false;
  scene.pointer.drag = 0;
  scene.pointer.travel = 0;
  scene.pointer.vx = 0;
  scene.pointer.vy = 0;
}

export function sampleFerrofieldSegment(
  scene: FerrofieldScene,
  column: number,
  row: number,
  grid: FerrofieldGrid = getFerrofieldGrid(scene),
): FerrofieldSample {
  const hashA = hashUnit(scene.seed, column, row, 1);
  const hashB = hashUnit(scene.seed, column, row, 2);
  const hashC = hashUnit(scene.seed, column, row, 3);
  const baseX =
    grid.offsetX +
    (column - (grid.columns - 1) / 2) * grid.spacing +
    (hashA - 0.5) * grid.spacing * 0.16;
  const baseY =
    grid.offsetY +
    (row - (grid.rows - 1) / 2) * grid.spacing +
    (hashB - 0.5) * grid.spacing * 0.16;

  let x = baseX;
  let y = baseY;
  const pole = getFerrofieldPole(scene);
  const pointerDistanceX = x - pole.x;
  const pointerDistanceY = y - pole.y;
  const pointerDistance = Math.hypot(pointerDistanceX, pointerDistanceY);
  const pointerUnitX =
    pointerDistance > 0.001 ? pointerDistanceX / pointerDistance : 1;
  const pointerUnitY =
    pointerDistance > 0.001 ? pointerDistanceY / pointerDistance : 0;
  const phase = normalizeSeed(scene.seed) * 0.0713;
  const worldScale = clamp(Math.min(scene.width, scene.height) / 360, 0.62, 2.2);
  const fieldTime = scene.fieldTime;
  const axis = getFieldAxis(scene);
  const dragFactor = getDragFactor(scene);

  const ambientAngle =
    axis +
    Math.sin(x / (112 * worldScale) + fieldTime * 0.31 + phase) * 0.39 +
    Math.cos(y / (94 * worldScale) - fieldTime * 0.27 + phase * 0.61) * 0.27 +
    (hashC - 0.5) * 0.16;

  const normalizedRadius = pointerDistance / Math.max(1, scene.pointerRadius);
  const falloff = 0.12 + 0.88 * Math.exp(-(normalizedRadius ** 2) * 1.25);
  const activeScale = pole.active
    ? 1.16 + (scene.pointer.pressed ? 0.42 : 0) + dragFactor * 0.55
    : 0.9;
  const weight = clamp(
    falloff * scene.fieldStrength * activeScale,
    0,
    1.45,
  );

  const delta = Math.atan2(pointerDistanceY, pointerDistanceX) - axis;
  const cosDelta = Math.cos(delta);
  const localX = 3 * cosDelta * cosDelta - 1;
  const localY = 3 * cosDelta * Math.sin(delta);
  const cosAxis = Math.cos(axis);
  const sinAxis = Math.sin(axis);
  const dipoleX = localX * cosAxis - localY * sinAxis;
  const dipoleY = localX * sinAxis + localY * cosAxis;
  const nearCore = Math.exp(
    -(pointerDistance / Math.max(1, scene.pointerRadius * 0.72)) * 0.68,
  );
  const dipoleAngle =
    Math.atan2(dipoleY, dipoleX) +
    scene.polarity * (0.2 + dragFactor * 0.27) * nearCore;

  let angle =
    ambientAngle +
    axisDelta(ambientAngle, dipoleAngle) * clamp(weight, 0, 1);
  let pulseEnergy = 0;

  for (const pulse of scene.pulses) {
    if (pulse.intensity <= 0.001) {
      continue;
    }

    const pulseX = baseX - pulse.x;
    const pulseY = baseY - pulse.y;
    const distance = Math.hypot(pulseX, pulseY);
    const band = grid.spacing * 1.45 + 5;
    const distanceFromRing = distance - pulse.radius;
    if (Math.abs(distanceFromRing) > band * 2.8) {
      continue;
    }

    const influence =
      Math.exp(-((distanceFromRing / band) ** 2)) * pulse.intensity;
    pulseEnergy += influence;
    angle +=
      pulse.polarity *
      influence *
      (0.62 + Math.sin(pulse.age * 8 + hashA * 5) * 0.12);
    angle += Math.sin(pulse.age * 5.4 + hashB * Math.PI * 2) * influence * 0.14;

    if (distance > 0.001) {
      const radialPush = grid.spacing * 0.34 * influence;
      x += (pulseX / distance) * radialPush;
      y += (pulseY / distance) * radialPush;
    }
  }

  if (pole.active && dragFactor > 0) {
    const radialShift =
      grid.spacing * 0.17 * dragFactor * -scene.polarity * falloff;
    x += pointerUnitX * radialShift;
    y += pointerUnitY * radialShift;
  }

  const adaptiveLengthScale = clamp(grid.spacing / scene.spacing, 1, 2.35);
  const length = clamp(
    scene.segmentLength *
      adaptiveLengthScale *
      (0.68 +
        hashC * 0.34 +
        clamp(weight, 0, 1) * 0.14 +
        Math.min(0.7, pulseEnergy) * 0.3 +
        dragFactor * 0.14),
    2.2,
    grid.spacing * 0.82,
  );
  const opacity = clamp(
    0.25 +
      clamp(weight, 0, 1) * 0.35 +
      Math.min(0.6, pulseEnergy) * 0.31 +
      dragFactor * 0.12 +
      (hashB - 0.5) * 0.13,
    0.12,
    0.96,
  );

  return {
    x,
    y,
    angle,
    length,
    opacity,
    weight,
    drag: dragFactor,
    pulse: pulseEnergy,
  };
}
