import type { HalftoneOptions } from './options';

const MIN_SPACING = 14;
const MAX_SPACING = 96;
const MIN_POINTER_RADIUS = 32;
const MAX_POINTER_RADIUS = 480;
const MAX_DOTS = 3600;
const MAX_PULSES = 12;
const PULSE_LIFE = 1.15;

export interface HalftonePointer {
  x: number;
  y: number;
  active: boolean;
}

export interface HalftonePulse {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  maxRadius: number;
  radius: number;
  intensity: number;
  strength: number;
}

export interface HalftoneScene {
  width: number;
  height: number;
  time: number;
  seed: number;
  spacing: number;
  dotSize: number;
  waveSpeed: number;
  waveAmplitude: number;
  pointerRadius: number;
  pointerStrength: number;
  pulseStrength: number;
  pointer: HalftonePointer;
  pulses: HalftonePulse[];
}

export interface HalftoneGrid {
  readonly columns: number;
  readonly rows: number;
  readonly spacing: number;
  readonly offsetX: number;
  readonly offsetY: number;
}

export interface HalftoneSample {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly opacity: number;
  readonly wave: number;
}

export interface CreateHalftoneSceneOptions {
  readonly width: number;
  readonly height: number;
  readonly options: HalftoneOptions;
}

export interface HalftonePulseResult {
  readonly radius: number;
  readonly strength: number;
  readonly pulses: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function normalizeSeed(seed: number): number {
  const normalized = Math.abs(Math.trunc(seed)) % 997;
  return normalized;
}

function buildGrid(width: number, height: number, desiredSpacing: number): HalftoneGrid {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  let cell = clamp(desiredSpacing, MIN_SPACING, MAX_SPACING);
  let columns = Math.max(1, Math.floor(safeWidth / cell) + 1);
  let rows = Math.max(1, Math.floor(safeHeight / cell) + 1);

  if (columns * rows > MAX_DOTS) {
    cell *= Math.sqrt((columns * rows) / MAX_DOTS);
    columns = Math.max(1, Math.floor(safeWidth / cell) + 1);
    rows = Math.max(1, Math.floor(safeHeight / cell) + 1);
  }

  while (columns * rows > MAX_DOTS) {
    cell *= 1.015;
    columns = Math.max(1, Math.floor(safeWidth / cell) + 1);
    rows = Math.max(1, Math.floor(safeHeight / cell) + 1);
  }

  return {
    columns,
    rows,
    spacing: cell,
    offsetX: (safeWidth - (columns - 1) * cell) / 2,
    offsetY: (safeHeight - (rows - 1) * cell) / 2,
  };
}

export function getHalftoneGrid(scene: HalftoneScene): HalftoneGrid {
  return buildGrid(scene.width, scene.height, scene.spacing);
}

export function getHalftoneDotCount(scene: HalftoneScene): number {
  const grid = getHalftoneGrid(scene);
  return grid.columns * grid.rows;
}

export function createHalftoneScene({
  width,
  height,
  options,
}: CreateHalftoneSceneOptions): HalftoneScene {
  const safeWidth = Math.max(1, Math.round(finiteOr(width, 1)));
  const safeHeight = Math.max(1, Math.round(finiteOr(height, 1)));
  const seed = Math.trunc(finiteOr(options.seed, 1996));
  const normalizedSeed = normalizeSeed(seed);

  return {
    width: safeWidth,
    height: safeHeight,
    time: 0.78 + (normalizedSeed / 997) * 0.48,
    seed,
    spacing: clamp(finiteOr(options.spacing, 24), MIN_SPACING, MAX_SPACING),
    dotSize: clamp(finiteOr(options.dotSize, 5), 0.8, 24),
    waveSpeed: clamp(finiteOr(options.waveSpeed, 1), 0.1, 4),
    waveAmplitude: clamp(finiteOr(options.waveAmplitude, 0.9), 0, 2),
    pointerRadius: clamp(
      finiteOr(options.pointerRadius, 135),
      MIN_POINTER_RADIUS,
      MAX_POINTER_RADIUS,
    ),
    pointerStrength: clamp(finiteOr(options.pointerStrength, 1), 0, 3),
    pulseStrength: clamp(finiteOr(options.pulseStrength, 1), 0, 3),
    pointer: {
      x: safeWidth / 2,
      y: safeHeight / 2,
      active: false,
    },
    pulses: [],
  };
}

export function syncHalftoneScene(
  scene: HalftoneScene,
  width: number,
  height: number,
  options: HalftoneOptions,
): void {
  const nextWidth = Math.max(1, Math.round(finiteOr(width, scene.width)));
  const nextHeight = Math.max(1, Math.round(finiteOr(height, scene.height)));
  const seed = Math.trunc(finiteOr(options.seed, scene.seed));
  const seedChanged = seed !== scene.seed;

  if (nextWidth !== scene.width || nextHeight !== scene.height) {
    const scaleX = nextWidth / Math.max(1, scene.width);
    const scaleY = nextHeight / Math.max(1, scene.height);
    const scaleRadius = (scaleX + scaleY) / 2;

    scene.pointer.x *= scaleX;
    scene.pointer.y *= scaleY;
    for (const pulse of scene.pulses) {
      pulse.x *= scaleX;
      pulse.y *= scaleY;
      pulse.radius *= scaleRadius;
      pulse.maxRadius *= scaleRadius;
    }
    scene.width = nextWidth;
    scene.height = nextHeight;
  }

  scene.seed = seed;
  scene.spacing = clamp(finiteOr(options.spacing, scene.spacing), MIN_SPACING, MAX_SPACING);
  scene.dotSize = clamp(finiteOr(options.dotSize, scene.dotSize), 0.8, 24);
  scene.waveSpeed = clamp(finiteOr(options.waveSpeed, scene.waveSpeed), 0.1, 4);
  scene.waveAmplitude = clamp(finiteOr(options.waveAmplitude, scene.waveAmplitude), 0, 2);
  scene.pointerRadius = clamp(
    finiteOr(options.pointerRadius, scene.pointerRadius),
    MIN_POINTER_RADIUS,
    MAX_POINTER_RADIUS,
  );
  scene.pointerStrength = clamp(
    finiteOr(options.pointerStrength, scene.pointerStrength),
    0,
    3,
  );
  scene.pulseStrength = clamp(
    finiteOr(options.pulseStrength, scene.pulseStrength),
    0,
    3,
  );

  if (seedChanged) {
    scene.pulses = [];
    scene.pointer.active = false;
  }
}

export function updateHalftoneScene(scene: HalftoneScene, deltaSeconds: number): void {
  const dt = clamp(finiteOr(deltaSeconds, 0), 0, 0.05);
  if (dt <= 0) {
    return;
  }

  scene.time += dt;

  for (let index = scene.pulses.length - 1; index >= 0; index -= 1) {
    const pulse = scene.pulses[index];
    if (!pulse) {
      continue;
    }

    pulse.life -= dt;
    if (pulse.life <= 0) {
      scene.pulses.splice(index, 1);
      continue;
    }

    const progress = clamp(1 - pulse.life / pulse.maxLife, 0, 1);
    pulse.radius = pulse.maxRadius * (1 - (1 - progress) ** 2.5);
    pulse.intensity = pulse.strength * (1 - progress) ** 1.65;
  }
}

export function handleHalftonePointerMove(scene: HalftoneScene, x: number, y: number): void {
  scene.pointer.x = finiteOr(x, scene.pointer.x);
  scene.pointer.y = finiteOr(y, scene.pointer.y);
  scene.pointer.active = true;
}

export function handleHalftonePointerLeave(scene: HalftoneScene): void {
  scene.pointer.active = false;
}

export function triggerHalftonePulse(
  scene: HalftoneScene,
  x: number,
  y: number,
): HalftonePulseResult {
  const strength = Math.max(0, scene.pulseStrength);
  if (strength <= 0) {
    return { radius: 0, strength: 0, pulses: scene.pulses.length };
  }

  const maxRadius = clamp(
    Math.max(scene.width, scene.height) * 0.62,
    160,
    720,
  );
  const pulse: HalftonePulse = {
    x: clamp(finiteOr(x, scene.width / 2), 0, scene.width),
    y: clamp(finiteOr(y, scene.height / 2), 0, scene.height),
    life: PULSE_LIFE,
    maxLife: PULSE_LIFE,
    maxRadius,
    radius: 0,
    intensity: strength,
    strength,
  };

  scene.pulses.push(pulse);
  if (scene.pulses.length > MAX_PULSES) {
    scene.pulses.splice(0, scene.pulses.length - MAX_PULSES);
  }
  scene.pointer.x = pulse.x;
  scene.pointer.y = pulse.y;
  scene.pointer.active = true;

  return { radius: maxRadius, strength, pulses: scene.pulses.length };
}

export function sampleHalftonePoint(
  scene: HalftoneScene,
  column: number,
  row: number,
  grid: HalftoneGrid = getHalftoneGrid(scene),
): HalftoneSample {
  const baseX = grid.offsetX + column * grid.spacing;
  const baseY = grid.offsetY + row * grid.spacing;
  const seedPhase = normalizeSeed(scene.seed) * 0.0137;
  const t = scene.time * scene.waveSpeed;

  const alphaPhase = baseX * 0.0175 + baseY * 0.0105 + t * 1.08 + seedPhase;
  const betaPhase = baseX * 0.009 - baseY * 0.0185 - t * 0.74 + seedPhase * 1.6;
  const gammaPhase =
    (baseX + baseY) * 0.0078 - t * 0.46 + seedPhase * 0.55;

  const waveA = Math.sin(alphaPhase);
  const waveB = Math.cos(betaPhase);
  const waveC = Math.sin(gammaPhase);
  const wave01 = clamp((waveA * 0.5 + waveB * 0.32 + waveC * 0.18) * 0.5 + 0.5, 0, 1);

  const flowAmount = grid.spacing * 0.13 * scene.waveAmplitude;
  let x = baseX + Math.cos(betaPhase + waveA * 0.45) * flowAmount;
  let y = baseY + Math.sin(alphaPhase - waveB * 0.45) * flowAmount;
  let radiusScale = 1;
  let opacity = clamp(0.2 + wave01 ** 0.9 * 0.74, 0, 1);

  if (scene.pointer.active && scene.pointerRadius > 0) {
    const deltaX = x - scene.pointer.x;
    const deltaY = y - scene.pointer.y;
    const distance = Math.hypot(deltaX, deltaY);
    if (distance < scene.pointerRadius) {
      const falloff = (1 - distance / scene.pointerRadius) ** 2;
      const fallbackAngle = seedPhase + column * 0.37 + row * 0.23;
      const unitX = distance > 0.001 ? deltaX / distance : Math.cos(fallbackAngle);
      const unitY = distance > 0.001 ? deltaY / distance : Math.sin(fallbackAngle);
      const push = grid.spacing * 0.95 * scene.pointerStrength * falloff;
      const swirl = grid.spacing * 0.34 * scene.pointerStrength * falloff;

      x += unitX * push - unitY * swirl;
      y += unitY * push + unitX * swirl;
      radiusScale += falloff * 0.55 * scene.pointerStrength;
      opacity = clamp(opacity + falloff * 0.18 * Math.min(1, scene.pointerStrength), 0, 1);
    }
  }

  for (const pulse of scene.pulses) {
    if (pulse.intensity <= 0.001) {
      continue;
    }

    const deltaX = x - pulse.x;
    const deltaY = y - pulse.y;
    const distance = Math.hypot(deltaX, deltaY);
    const band = grid.spacing * 1.65 + 5;
    const distanceFromRing = distance - pulse.radius;
    if (Math.abs(distanceFromRing) > band * 2.3) {
      continue;
    }

    const influence =
      Math.exp(-((distanceFromRing / band) ** 2)) * pulse.intensity;
    if (influence <= 0.001) {
      continue;
    }

    const fallbackAngle = seedPhase + column * 0.19 - row * 0.31;
    const unitX = distance > 0.001 ? deltaX / distance : Math.cos(fallbackAngle);
    const unitY = distance > 0.001 ? deltaY / distance : Math.sin(fallbackAngle);
    x += unitX * grid.spacing * 0.68 * influence;
    y += unitY * grid.spacing * 0.68 * influence;
    radiusScale += influence * 0.9;
    opacity = clamp(opacity + influence * 0.22, 0, 1);
  }

  const density = 0.16 + wave01 ** 0.86 * 0.84;
  const radius = clamp(
    scene.dotSize * density * radiusScale,
    0,
    grid.spacing * 0.46,
  );

  return { x, y, radius, opacity, wave: wave01 };
}
