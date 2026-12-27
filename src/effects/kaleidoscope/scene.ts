import type { KaleidoscopeOptions } from './options';

const TAU = Math.PI * 2;
const MIN_SEGMENTS = 3;
const MAX_SEGMENTS = 24;
const MIN_BRUSH_SIZE = 0.5;
const MAX_BRUSH_SIZE = 24;
const MIN_FADE = 0.25;
const MAX_FADE = 4;
const MAX_BLOOM_STRENGTH = 3;
const MAX_STROKES = 36;
const MAX_BLOOMS = 10;
const MAX_POINTS = 144;
const MIN_POINTER_SAMPLE = 0.008;
const MAX_POINTER_SAMPLE = 0.25;

export type KaleidoscopeStrokeKind = 'ambient' | 'pointer';

export interface KaleidoscopePoint {
  x: number;
  y: number;
  pressure: number;
}

export interface KaleidoscopeStroke {
  id: number;
  kind: KaleidoscopeStrokeKind;
  points: KaleidoscopePoint[];
  age: number;
  life: number;
  opacity: number;
  widthScale: number;
  phase: number;
}

export interface KaleidoscopeBloom {
  id: number;
  x: number;
  y: number;
  age: number;
  life: number;
  baseRadius: number;
  strength: number;
  petals: number;
  phase: number;
  swirl: number;
}

export interface KaleidoscopePointer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: boolean;
  lastX: number;
  lastY: number;
  lastTime: number;
  strokeId: number | null;
}

export interface KaleidoscopeScene {
  width: number;
  height: number;
  time: number;
  rngState: number;
  seed: number;
  segments: number;
  brushSize: number;
  fade: number;
  autoDraw: boolean;
  bloomStrength: number;
  nextId: number;
  nextAmbientAt: number;
  strokes: KaleidoscopeStroke[];
  blooms: KaleidoscopeBloom[];
  pointer: KaleidoscopePointer;
}

export interface CreateKaleidoscopeSceneOptions {
  readonly width: number;
  readonly height: number;
  readonly options: KaleidoscopeOptions;
}

export interface KaleidoscopeBloomResult {
  readonly radius: number;
  readonly strength: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function nextRandom(scene: KaleidoscopeScene): number {
  scene.rngState = (Math.imul(1_664_525, scene.rngState) + 1_013_904_223) >>> 0;
  return scene.rngState / 0x1_0000_0000;
}

function randomRange(scene: KaleidoscopeScene, min: number, max: number): number {
  return min + nextRandom(scene) * (max - min);
}

function randomInt(scene: KaleidoscopeScene, min: number, max: number): number {
  return Math.floor(randomRange(scene, min, max + 1));
}

function getBloomRadius(
  width: number,
  height: number,
  strength: number,
): number {
  const minDim = Math.min(Math.max(1, width), Math.max(1, height));
  const safeStrength = clamp(finiteOr(strength, 1), 0, MAX_BLOOM_STRENGTH);
  return clamp(minDim * (0.065 + safeStrength * 0.025), 16, 96);
}

function createPointer(
  width: number,
  height: number,
): KaleidoscopePointer {
  const x = width / 2;
  const y = height / 2;
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    active: false,
    lastX: x,
    lastY: y,
    lastTime: 0,
    strokeId: null,
  };
}

function trimStrokes(scene: KaleidoscopeScene): void {
  while (scene.strokes.length > MAX_STROKES) {
    let oldestIndex = 0;
    let shortestRemaining = Number.POSITIVE_INFINITY;
    for (let index = 0; index < scene.strokes.length; index += 1) {
      const stroke = scene.strokes[index];
      if (!stroke) {
        continue;
      }
      const remaining = stroke.life - stroke.age;
      if (remaining < shortestRemaining) {
        shortestRemaining = remaining;
        oldestIndex = index;
      }
    }
    scene.strokes.splice(oldestIndex, 1);
  }
}

function trimBlooms(scene: KaleidoscopeScene): void {
  while (scene.blooms.length > MAX_BLOOMS) {
    scene.blooms.shift();
  }
}

function createAmbientStroke(
  scene: KaleidoscopeScene,
  initialIndex?: number,
): KaleidoscopeStroke {
  const minDim = Math.min(scene.width, scene.height);
  const centerX = scene.width / 2;
  const centerY = scene.height / 2;
  const sector = TAU / scene.segments;
  const axis = nextRandom(scene) < 0.58 ? 0 : sector * 0.5;
  const variant = initialIndex ?? randomInt(scene, 0, 3);
  const spanScale =
    variant === 0 ? 1.68 : variant === 1 ? 1.06 : variant === 2 ? 1.42 : 0.74;
  const innerScale =
    variant === 0 ? 0.18 : variant === 1 ? 0.29 : variant === 2 ? 0.11 : 0.36;
  const outerScale =
    variant === 0 ? 0.42 : variant === 1 ? 0.47 : variant === 2 ? 0.29 : 0.48;
  const span = clamp(
    sector * spanScale * randomRange(scene, 0.86, 1.14),
    0.42,
    1.42,
  );
  const innerRadius = innerScale * randomRange(scene, 0.88, 1.15);
  const outerRadius = outerScale * randomRange(scene, 0.9, 1.1);
  const bulge = randomRange(scene, -0.058, 0.062);
  const ripple = randomRange(scene, 0.008, 0.024);
  const pointCount = randomInt(scene, 20, 28);
  const points: KaleidoscopePoint[] = [];

  for (let index = 0; index < pointCount; index += 1) {
    const progress = index / Math.max(1, pointCount - 1);
    const eased = progress * progress * (3 - 2 * progress);
    const arch = Math.sin(Math.PI * progress) ** (0.76 + variant * 0.07);
    const angle =
      axis +
      span * (0.28 * progress + 0.72 * eased) +
      Math.sin(progress * TAU) * ripple * 0.45;
    const radius = clamp(
      innerRadius +
        (outerRadius - innerRadius) * arch +
        Math.sin(Math.PI * progress) * bulge * 0.5 +
        Math.sin(progress * TAU) * ripple,
      0.065,
      0.5,
    );
    const taper = Math.sin(Math.PI * progress);
    points.push({
      x: centerX + Math.cos(angle) * radius * minDim,
      y: centerY + Math.sin(angle) * radius * minDim,
      pressure: clamp(
        (0.48 + taper * 0.56) * randomRange(scene, 0.88, 1.12),
        0.25,
        1.15,
      ),
    });
  }

  const life = randomRange(scene, 9.5, 14) / scene.fade;
  const useInitialAge = initialIndex !== undefined;
  const stroke: KaleidoscopeStroke = {
    id: scene.nextId,
    kind: 'ambient',
    points,
    age: useInitialAge ? life * randomRange(scene, 0.09, 0.22) : 0,
    life,
    opacity: randomRange(scene, 0.5, 0.84),
    widthScale:
      variant === 1 ? randomRange(scene, 0.54, 0.76) : randomRange(scene, 0.78, 1.16),
    phase: randomRange(scene, 0, TAU),
  };
  scene.nextId += 1;
  scene.strokes.push(stroke);
  trimStrokes(scene);
  return stroke;
}

function createAmbientBloom(
  scene: KaleidoscopeScene,
  initialIndex?: number,
): KaleidoscopeBloom {
  const minDim = Math.min(scene.width, scene.height);
  const centerX = scene.width / 2;
  const centerY = scene.height / 2;
  const sector = TAU / scene.segments;
  const strength = clamp(
    scene.bloomStrength *
      (initialIndex === 0 ? 0.72 : initialIndex === 1 ? 0.56 : randomRange(scene, 0.42, 0.66)),
    0,
    MAX_BLOOM_STRENGTH,
  );
  const axis = initialIndex === 1 ? sector * 0.5 : 0;
  const distance =
    minDim *
    (initialIndex === 0
      ? randomRange(scene, 0.3, 0.36)
      : initialIndex === 1
        ? randomRange(scene, 0.4, 0.45)
        : randomRange(scene, 0.22, 0.42));
  const life = randomRange(scene, 9, 13) / scene.fade;
  const useInitialAge = initialIndex !== undefined;
  const bloom: KaleidoscopeBloom = {
    id: scene.nextId,
    x: centerX + Math.cos(axis) * distance,
    y: centerY + Math.sin(axis) * distance,
    age: useInitialAge ? life * randomRange(scene, 0.16, 0.24) : 0,
    life,
    baseRadius: getBloomRadius(scene.width, scene.height, strength),
    strength,
    petals: randomInt(scene, 3, 5),
    phase: randomRange(scene, 0, TAU),
    swirl: randomRange(scene, 0.05, 0.16),
  };
  scene.nextId += 1;
  scene.blooms.push(bloom);
  trimBlooms(scene);
  return bloom;
}

function seedKaleidoscopeScene(scene: KaleidoscopeScene): void {
  const minDim = Math.min(scene.width, scene.height);
  const strokeCount = clamp(Math.round(3 + minDim / 360), 3, 5);

  for (let index = 0; index < strokeCount; index += 1) {
    createAmbientStroke(scene, index);
  }

  if (scene.bloomStrength > 0) {
    const bloomCount = minDim >= 260 ? 2 : 1;
    for (let index = 0; index < bloomCount; index += 1) {
      createAmbientBloom(scene, index);
    }
  }

  scene.nextAmbientAt =
    randomRange(scene, 1.75, 2.85) / scene.fade;
}

function rebuildScene(
  scene: KaleidoscopeScene,
  width: number,
  height: number,
  options: KaleidoscopeOptions,
): void {
  scene.width = width;
  scene.height = height;
  scene.time = 0;
  scene.seed = options.seed;
  scene.segments = options.segments;
  scene.brushSize = options.brushSize;
  scene.fade = options.fade;
  scene.autoDraw = options.autoDraw;
  scene.bloomStrength = options.bloomStrength;
  scene.rngState = (options.seed >>> 0) || 1;
  scene.nextId = 1;
  scene.nextAmbientAt = 0;
  scene.strokes = [];
  scene.blooms = [];
  scene.pointer = createPointer(width, height);
  seedKaleidoscopeScene(scene);
}

export function createKaleidoscopeScene({
  width,
  height,
  options,
}: CreateKaleidoscopeSceneOptions): KaleidoscopeScene {
  const safeWidth = Math.max(1, Math.round(finiteOr(width, 1)));
  const safeHeight = Math.max(1, Math.round(finiteOr(height, 1)));
  const scene: KaleidoscopeScene = {
    width: safeWidth,
    height: safeHeight,
    time: 0,
    rngState: (options.seed >>> 0) || 1,
    seed: options.seed,
    segments: options.segments,
    brushSize: options.brushSize,
    fade: options.fade,
    autoDraw: options.autoDraw,
    bloomStrength: options.bloomStrength,
    nextId: 1,
    nextAmbientAt: 0,
    strokes: [],
    blooms: [],
    pointer: createPointer(safeWidth, safeHeight),
  };
  seedKaleidoscopeScene(scene);
  return scene;
}

export function syncKaleidoscopeScene(
  scene: KaleidoscopeScene,
  width: number,
  height: number,
  options: KaleidoscopeOptions,
): void {
  const nextWidth = Math.max(1, Math.round(finiteOr(width, scene.width)));
  const nextHeight = Math.max(1, Math.round(finiteOr(height, scene.height)));
  const needsRebuild =
    scene.width <= 1 ||
    scene.height <= 1 ||
    scene.seed !== options.seed;
  const previousWidth = scene.width;
  const previousHeight = scene.height;

  if (needsRebuild) {
    rebuildScene(scene, nextWidth, nextHeight, options);
    return;
  }

  scene.segments = options.segments;
  scene.brushSize = options.brushSize;
  scene.fade = options.fade;
  scene.autoDraw = options.autoDraw;
  scene.bloomStrength = options.bloomStrength;

  if (nextWidth === previousWidth && nextHeight === previousHeight) {
    return;
  }

  const scaleX = nextWidth / Math.max(1, previousWidth);
  const scaleY = nextHeight / Math.max(1, previousHeight);
  const averageScale = (scaleX + scaleY) / 2;

  for (const stroke of scene.strokes) {
    for (const point of stroke.points) {
      point.x *= scaleX;
      point.y *= scaleY;
    }
  }
  for (const bloom of scene.blooms) {
    bloom.x *= scaleX;
    bloom.y *= scaleY;
    bloom.baseRadius *= averageScale;
  }

  scene.width = nextWidth;
  scene.height = nextHeight;
  scene.pointer.x *= scaleX;
  scene.pointer.y *= scaleY;
  scene.pointer.lastX = scene.pointer.x;
  scene.pointer.lastY = scene.pointer.y;
  scene.pointer.vx = 0;
  scene.pointer.vy = 0;
}

export function updateKaleidoscopeScene(
  scene: KaleidoscopeScene,
  deltaSeconds: number,
): void {
  const dt = clamp(finiteOr(deltaSeconds, 0), 0, 0.05);
  if (dt <= 0) {
    return;
  }

  scene.time += dt;
  const pointerDecay = Math.exp(-4.8 * dt);
  scene.pointer.vx *= pointerDecay;
  scene.pointer.vy *= pointerDecay;

  for (let index = scene.strokes.length - 1; index >= 0; index -= 1) {
    const stroke = scene.strokes[index];
    if (!stroke) {
      continue;
    }
    stroke.age += dt;
    if (stroke.age >= stroke.life) {
      if (scene.pointer.strokeId === stroke.id) {
        scene.pointer.strokeId = null;
      }
      scene.strokes.splice(index, 1);
    }
  }

  for (let index = scene.blooms.length - 1; index >= 0; index -= 1) {
    const bloom = scene.blooms[index];
    if (!bloom) {
      continue;
    }
    bloom.age += dt;
    if (bloom.age >= bloom.life) {
      scene.blooms.splice(index, 1);
    }
  }

  if (!scene.autoDraw) {
    return;
  }

  scene.nextAmbientAt -= dt;
  if (scene.nextAmbientAt <= 0) {
    const ambientCount = scene.strokes.reduce(
      (count, stroke) => count + (stroke.kind === 'ambient' ? 1 : 0),
      0,
    );
    if (ambientCount < 12) {
      createAmbientStroke(scene);
    }
    scene.nextAmbientAt =
      randomRange(scene, Math.max(1.35, 2.5 - scene.segments * 0.025), Math.max(2.2, 3.8 - scene.segments * 0.035)) /
      scene.fade;
  }
}

function createPointerStroke(
  scene: KaleidoscopeScene,
  x: number,
  y: number,
  pressure: number,
): KaleidoscopeStroke {
  const stroke: KaleidoscopeStroke = {
    id: scene.nextId,
    kind: 'pointer',
    points: [{ x, y, pressure }],
    age: 0,
    life: clamp(8.2 / scene.fade, 1.8, 26),
    opacity: 0.94,
    widthScale: 1,
    phase: randomRange(scene, 0, TAU),
  };
  scene.nextId += 1;
  scene.strokes.push(stroke);
  trimStrokes(scene);
  return stroke;
}

export function handleKaleidoscopePointerMove(
  scene: KaleidoscopeScene,
  x: number,
  y: number,
  timeSeconds?: number,
  pressure = 0.78,
): void {
  const pointer = scene.pointer;
  const safeX = clamp(finiteOr(x, pointer.x), 0, scene.width);
  const safeY = clamp(finiteOr(y, pointer.y), 0, scene.height);
  const safePressure = clamp(finiteOr(pressure, 0.78), 0.25, 1.16);
  const now = finiteOr(timeSeconds ?? scene.time, scene.time);

  if (!pointer.active) {
    const stroke = createPointerStroke(scene, safeX, safeY, safePressure);
    pointer.active = true;
    pointer.x = safeX;
    pointer.y = safeY;
    pointer.vx = 0;
    pointer.vy = 0;
    pointer.lastX = safeX;
    pointer.lastY = safeY;
    pointer.lastTime = now;
    pointer.strokeId = stroke.id;
    return;
  }

  const elapsed = now - pointer.lastTime;
  const dt = clamp(
    elapsed > 0 ? elapsed : MIN_POINTER_SAMPLE,
    MIN_POINTER_SAMPLE,
    MAX_POINTER_SAMPLE,
  );
  const previousX = pointer.lastX;
  const previousY = pointer.lastY;
  const vx = clamp((safeX - previousX) / dt, -1200, 1200);
  const vy = clamp((safeY - previousY) / dt, -1200, 1200);
  pointer.vx = pointer.vx * 0.55 + vx * 0.45;
  pointer.vy = pointer.vy * 0.55 + vy * 0.45;
  pointer.x = safeX;
  pointer.y = safeY;
  const distance = Math.hypot(safeX - previousX, safeY - previousY);
  pointer.lastX = safeX;
  pointer.lastY = safeY;
  pointer.lastTime = now;

  if (distance < 1.1 && elapsed < 0.045) {
    return;
  }

  let stroke = scene.strokes.find((entry) => entry.id === pointer.strokeId);
  if (!stroke) {
    stroke = createPointerStroke(
      scene,
      previousX,
      previousY,
      safePressure,
    );
    pointer.strokeId = stroke.id;
  }

  if (stroke.points.length >= MAX_POINTS) {
    const previous = stroke.points[stroke.points.length - 1];
    stroke = createPointerStroke(
      scene,
      previous?.x ?? safeX,
      previous?.y ?? safeY,
      previous?.pressure ?? safePressure,
    );
    pointer.strokeId = stroke.id;
  }
  stroke.points.push({ x: safeX, y: safeY, pressure: safePressure });
}

export function handleKaleidoscopePointerLeave(
  scene: KaleidoscopeScene,
): void {
  scene.pointer.active = false;
  scene.pointer.vx = 0;
  scene.pointer.vy = 0;
  scene.pointer.strokeId = null;
}

export function applyKaleidoscopeBloom(
  scene: KaleidoscopeScene,
  x: number,
  y: number,
  strength = scene.bloomStrength,
): KaleidoscopeBloomResult {
  const safeStrength = clamp(
    finiteOr(strength, scene.bloomStrength),
    0,
    MAX_BLOOM_STRENGTH,
  );
  if (safeStrength <= 0) {
    return { radius: 0, strength: 0 };
  }

  const safeX = clamp(finiteOr(x, scene.width / 2), 0, scene.width);
  const safeY = clamp(finiteOr(y, scene.height / 2), 0, scene.height);
  const radius = getBloomRadius(scene.width, scene.height, safeStrength);
  const life = randomRange(scene, 7.2, 10.2) / scene.fade;
  const bloom: KaleidoscopeBloom = {
    id: scene.nextId,
    x: safeX,
    y: safeY,
    age: 0,
    life,
    baseRadius: radius,
    strength: safeStrength,
    petals: randomInt(scene, 4, 6),
    phase: randomRange(scene, 0, TAU),
    swirl: randomRange(scene, 0.06, 0.18),
  };
  scene.nextId += 1;
  scene.blooms.push(bloom);
  trimBlooms(scene);
  scene.pointer.x = safeX;
  scene.pointer.y = safeY;

  return { radius, strength: safeStrength };
}
