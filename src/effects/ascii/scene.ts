import { SPRITE_DIMENSIONS, type FishSpriteKind } from './sprites';

const TAU = Math.PI * 2;

export type SwimmerReaction = '' | 'hop' | 'spout' | 'puff' | 'pulse' | 'twirl';

export type InteractionKind = 'bubble' | 'creature' | 'chest' | 'crab' | 'fish' | 'feed';

export type SceneEvent =
  | {
      readonly type: 'score';
      readonly score: number;
      readonly combo: number;
      readonly goal: number;
      readonly points: number;
      readonly label: string;
    }
  | {
      readonly type: 'combo';
      readonly combo: number;
    }
  | {
      readonly type: 'interaction';
      readonly kind: InteractionKind;
      readonly label: string;
      readonly points: number;
      readonly score: number;
      readonly combo: number;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'goal';
      readonly score: number;
      readonly goal: number;
    };

export interface SceneSwimmer {
  readonly id: number;
  readonly kind: FishSpriteKind;
  x: number;
  y: number;
  baseY: number;
  baseVx: number;
  vx: number;
  facing: 1 | -1;
  depth: 0 | 1 | 2;
  phase: number;
  bobAmp: number;
  bobFreq: number;
  animSpeed: number;
  scale: number;
  waitTimer: number;
  puffTimer: number;
  reactionTimer: number;
  reactionKind: SwimmerReaction;
  hitCooldown: number;
}

export interface SceneBubble {
  readonly id: number;
  readonly source: 'air' | 'chest' | 'orca' | 'pointer' | 'ambient';
  x: number;
  y: number;
  vy: number;
  size: number;
  wobblePhase: number;
  wobbleAmp: number;
  alpha: number;
}

export interface SceneFood {
  readonly id: number;
  x: number;
  y: number;
  vy: number;
  life: number;
  wobble: number;
}

export interface SceneParticle {
  readonly id: number;
  readonly kind: 'spark' | 'ring';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  readonly maxLife: number;
  readonly color: string;
  readonly size: number;
}

export interface SceneKelp {
  x: number;
  height: number;
  phase: number;
  layer: 'back' | 'front';
  shade: number;
}

export interface SceneCoral {
  x: number;
  kind: 'staghorn' | 'brain' | 'tube';
  color: string;
  highlight: string;
}

export interface ScenePebble {
  x: number;
  yOffset: number;
  width: number;
  color: string;
}

export interface ScenePlankton {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
}

export interface SceneCrab {
  x: number;
  vx: number;
  facing: 1 | -1;
  pauseTimer: number;
  walkPhase: number;
  jumpTimer: number;
  hitCooldown: number;
}

export interface SceneChest {
  x: number;
  isOpen: boolean;
  timer: number;
  bubbleAccum: number;
  hitCooldown: number;
  firstRewardGiven: boolean;
}

export interface AquariumScene {
  width: number;
  height: number;
  time: number;
  seed: number;
  rngState: number;
  nextId: number;
  score: number;
  combo: number;
  comboTimer: number;
  goal: number;
  goalReached: boolean;
  swimmers: SceneSwimmer[];
  bubbles: SceneBubble[];
  foods: SceneFood[];
  particles: SceneParticle[];
  kelp: SceneKelp[];
  corals: SceneCoral[];
  pebbles: ScenePebble[];
  plankton: ScenePlankton[];
  crab: SceneCrab;
  chest: SceneChest;
  castleX: number;
  airstoneX: number;
  starfishX: number;
  airstoneAccum: number;
  orcaSpoutAccum: number;
  pointer: {
    x: number;
    y: number;
    active: boolean;
    trailAccum: number;
  };
}

export interface CreateAquariumSceneOptions {
  readonly width: number;
  readonly height: number;
  readonly seed?: number;
  readonly goal?: number;
}

const FISH_LABELS: Readonly<Record<FishSpriteKind, string>> = {
  orca: 'Orca',
  clownfish: 'Clownfish',
  blueTang: 'Blue tang',
  angelfish: 'Angelfish',
  neonTetra: 'Neon tetra',
  jellyfish: 'Jellyfish',
  seahorse: 'Seahorse',
  puffer: 'Pufferfish',
};

const PEBBLE_COLORS = ['#4d6b7a', '#806b56', '#385669', '#a06d54', '#5f8070'];
const BURST_COLORS = ['#aef8ff', '#ffffff', '#7de7e0', '#ffd479', '#ff9f7d'];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function nextRandom(scene: AquariumScene): number {
  scene.rngState = (Math.imul(1_664_525, scene.rngState) + 1_013_904_223) >>> 0;
  return scene.rngState / 0x1_0000_0000;
}

function randomRange(scene: AquariumScene, min: number, max: number): number {
  return min + nextRandom(scene) * (max - min);
}

function allocateId(scene: AquariumScene): number {
  const id = scene.nextId;
  scene.nextId += 1;
  return id;
}

export function seabedY(scene: Pick<AquariumScene, 'width' | 'height' | 'seed'>, x: number): number {
  const base = Math.max(9, scene.height * 0.105);
  const phase = (scene.seed % 31) * 0.17;
  const normalized = x / Math.max(1, scene.width);
  const wave =
    Math.sin(normalized * Math.PI * 5 + phase) * base * 0.18 +
    Math.sin(x * 0.13 + phase * 2) * base * 0.09;
  return scene.height - base - wave;
}

function addSwimmer(
  scene: AquariumScene,
  kind: FishSpriteKind,
  options: Partial<SceneSwimmer> & Pick<SceneSwimmer, 'baseY' | 'vx' | 'depth' | 'scale'>,
): SceneSwimmer {
  const vx = options.vx;
  const swimmer: SceneSwimmer = {
    id: allocateId(scene),
    kind,
    x: options.x ?? 0,
    y: options.y ?? options.baseY,
    baseY: options.baseY,
    baseVx: vx,
    vx,
    facing: options.facing ?? (vx >= 0 ? 1 : -1),
    depth: options.depth,
    phase: options.phase ?? nextRandom(scene) * TAU,
    bobAmp: options.bobAmp ?? 2.2,
    bobFreq: options.bobFreq ?? 1.2,
    animSpeed: options.animSpeed ?? 5,
    scale: options.scale,
    waitTimer: options.waitTimer ?? 0,
    puffTimer: 0,
    reactionTimer: 0,
    reactionKind: '',
    hitCooldown: 0,
  };
  scene.swimmers.push(swimmer);
  return swimmer;
}

export function createAquariumScene({
  width,
  height,
  seed = 1996,
  goal = 12,
}: CreateAquariumSceneOptions): AquariumScene {
  const safeWidth = Math.max(80, Math.round(width));
  const safeHeight = Math.max(60, Math.round(height));
  const scene: AquariumScene = {
    width: safeWidth,
    height: safeHeight,
    time: 0,
    seed,
    rngState: seed >>> 0 || 1,
    nextId: 1,
    score: 0,
    combo: 0,
    comboTimer: 0,
    goal: Math.max(0, Math.round(goal)),
    goalReached: false,
    swimmers: [],
    bubbles: [],
    foods: [],
    particles: [],
    kelp: [],
    corals: [],
    pebbles: [],
    plankton: [],
    crab: {
      x: Math.round(safeWidth * 0.48),
      vx: 7,
      facing: 1,
      pauseTimer: 0,
      walkPhase: 0,
      jumpTimer: 0,
      hitCooldown: 0,
    },
    chest: {
      x: Math.round(safeWidth * 0.31),
      isOpen: false,
      timer: 7.5,
      bubbleAccum: 0,
      hitCooldown: 0,
      firstRewardGiven: false,
    },
    castleX: Math.round(safeWidth * 0.66),
    airstoneX: Math.round(safeWidth * 0.9),
    starfishX: Math.round(safeWidth * 0.52),
    airstoneAccum: 0,
    orcaSpoutAccum: 0,
    pointer: {
      x: safeWidth / 2,
      y: safeHeight / 2,
      active: false,
      trailAccum: 0,
    },
  };

  const waterTop = safeHeight * 0.13;
  const waterBottom = Math.max(waterTop + 18, seabedY(scene, safeWidth * 0.5) - safeHeight * 0.13);
  const fishScale = clamp(Math.min(safeWidth / 420, safeHeight / 250), 0.72, 1.05);
  const orcaScale = clamp(
    Math.min((safeWidth * 0.25) / SPRITE_DIMENSIONS.orca.width, (safeHeight * 0.36) / SPRITE_DIMENSIONS.orca.height),
    0.48,
    1.9,
  );
  const pickWaterY = (): number => randomRange(scene, waterTop, waterBottom);

  const orcaY = safeHeight * 0.3;
  addSwimmer(scene, 'orca', {
    x: -SPRITE_DIMENSIONS.orca.width * orcaScale - 14,
    baseY: orcaY,
    vx: 17,
    depth: 2,
    scale: orcaScale,
    bobAmp: 3.4,
    bobFreq: 0.72,
    animSpeed: 5.5,
    waitTimer: 0.8,
  });

  for (let index = 0; index < 3; index += 1) {
    const direction = index % 2 === 0 ? 1 : -1;
    addSwimmer(scene, 'clownfish', {
      x: randomRange(scene, safeWidth * 0.1, safeWidth * 0.9),
      baseY: pickWaterY(),
      vx: direction * randomRange(scene, 12, 18),
      depth: index === 0 ? 2 : 1,
      scale: fishScale,
      bobAmp: randomRange(scene, 2, 3.2),
      bobFreq: randomRange(scene, 1.4, 2.1),
      animSpeed: randomRange(scene, 5.2, 6.8),
    });
  }

  for (let index = 0; index < 2; index += 1) {
    const direction = index === 0 ? -1 : 1;
    addSwimmer(scene, 'blueTang', {
      x: randomRange(scene, safeWidth * 0.15, safeWidth * 0.85),
      baseY: pickWaterY(),
      vx: direction * randomRange(scene, 14, 21),
      depth: index === 0 ? 2 : 0,
      scale: fishScale,
      bobAmp: randomRange(scene, 1.8, 3),
      bobFreq: randomRange(scene, 1.1, 1.8),
      animSpeed: randomRange(scene, 4.8, 6.2),
    });
  }

  for (let index = 0; index < 2; index += 1) {
    const direction = index === 0 ? 1 : -1;
    addSwimmer(scene, 'angelfish', {
      x: randomRange(scene, safeWidth * 0.18, safeWidth * 0.82),
      baseY: pickWaterY(),
      vx: direction * randomRange(scene, 8, 12),
      depth: index === 0 ? 1 : 0,
      scale: fishScale,
      bobAmp: randomRange(scene, 1.6, 2.6),
      bobFreq: randomRange(scene, 0.9, 1.4),
      animSpeed: randomRange(scene, 3.4, 4.4),
    });
  }

  const schoolX = safeWidth * (0.28 + nextRandom(scene) * 0.32);
  const schoolY = pickWaterY();
  const tetraCount = safeWidth > 280 ? 6 : 4;
  for (let index = 0; index < tetraCount; index += 1) {
    addSwimmer(scene, 'neonTetra', {
      x: (schoolX + (index - tetraCount / 2) * 10 + randomRange(scene, -3, 3) + safeWidth) % safeWidth,
      baseY: schoolY + (index % 3 - 1) * 5 + randomRange(scene, -2, 2),
      vx: randomRange(scene, 22, 26),
      depth: 0,
      scale: fishScale,
      phase: 0.55 * index,
      bobAmp: 1.2,
      bobFreq: 2,
      animSpeed: 7.2,
    });
  }

  const jellyCount = safeWidth > 300 ? 2 : 1;
  for (let index = 0; index < jellyCount; index += 1) {
    const direction = index === 0 ? 1 : -1;
    addSwimmer(scene, 'jellyfish', {
      x: safeWidth * (0.18 + 0.55 * index + nextRandom(scene) * 0.1),
      baseY: randomRange(scene, waterTop + 4, waterTop + (waterBottom - waterTop) * 0.42),
      vx: direction * randomRange(scene, 3, 5),
      depth: 1,
      scale: fishScale,
      bobAmp: 6,
      bobFreq: 0.85,
      animSpeed: 1.8,
    });
  }

  addSwimmer(scene, 'seahorse', {
    x: safeWidth * 0.16,
    baseY: waterBottom - 2,
    vx: 3.4,
    depth: 2,
    scale: fishScale,
    bobAmp: 3,
    bobFreq: 1.1,
    animSpeed: 4,
  });

  addSwimmer(scene, 'puffer', {
    x: safeWidth * 0.72,
    baseY: waterTop + (waterBottom - waterTop) * 0.68,
    vx: -10,
    depth: 2,
    scale: fishScale,
    bobAmp: 2.2,
    bobFreq: 1.25,
    animSpeed: 3,
  });

  const kelpPositions = [0.04, 0.085, 0.13, 0.86, 0.91, 0.96];
  kelpPositions.forEach((fraction, clusterIndex) => {
    const stalks = 2 + Math.floor(nextRandom(scene) * 2);
    for (let index = 0; index < stalks; index += 1) {
      scene.kelp.push({
        x: Math.round(safeWidth * fraction + (index - (stalks - 1) / 2) * 5),
        height: Math.round(safeHeight * randomRange(scene, 0.2, 0.44)),
        phase: nextRandom(scene) * TAU,
        layer: (clusterIndex + index) % 2 === 0 ? 'back' : 'front',
        shade: (clusterIndex + index) % 3,
      });
    }
  });

  scene.corals.push(
    {
      x: Math.round(safeWidth * 0.22),
      kind: 'staghorn',
      color: '#d95b7a',
      highlight: '#ff9ab3',
    },
    {
      x: Math.round(safeWidth * 0.57),
      kind: 'brain',
      color: '#c97a38',
      highlight: '#f4b56f',
    },
    {
      x: Math.round(safeWidth * 0.79),
      kind: 'tube',
      color: '#9a5cd6',
      highlight: '#d2a8ff',
    },
  );

  const pebbleCount = clamp(Math.round(safeWidth * 0.12), 10, 64);
  for (let index = 0; index < pebbleCount; index += 1) {
    scene.pebbles.push({
      x: Math.floor(nextRandom(scene) * safeWidth),
      yOffset: 2 + Math.floor(nextRandom(scene) * 10),
      width: 2 + Math.floor(nextRandom(scene) * 3),
      color: PEBBLE_COLORS[index % PEBBLE_COLORS.length] ?? PEBBLE_COLORS[0]!,
    });
  }

  const planktonCount = clamp(Math.round((safeWidth * safeHeight) / 1500), 14, 72);
  for (let index = 0; index < planktonCount; index += 1) {
    scene.plankton.push({
      x: nextRandom(scene) * safeWidth,
      y: 8 + nextRandom(scene) * Math.max(10, safeHeight - 30),
      vx: randomRange(scene, -1.8, 1.8),
      vy: randomRange(scene, -2.2, -0.7),
      alpha: randomRange(scene, 0.14, 0.38),
    });
  }

  for (let index = 0; index < 12; index += 1) {
    spawnBubble(
      scene,
      scene.airstoneX + randomRange(scene, -5, 5),
      randomRange(scene, 10, Math.max(20, safeHeight - 28)),
      { source: 'air', size: 2 + Math.floor(nextRandom(scene) * 3), vy: randomRange(scene, 13, 27) },
    );
  }

  return scene;
}

function spawnBubble(
  scene: AquariumScene,
  x: number,
  y: number,
  options: Partial<Pick<SceneBubble, 'source' | 'size' | 'vy' | 'alpha' | 'wobbleAmp'>> = {},
): void {
  if (scene.bubbles.length >= 96) {
    scene.bubbles.shift();
  }

  const size = options.size ?? 2;
  scene.bubbles.push({
    id: allocateId(scene),
    source: options.source ?? 'ambient',
    x,
    y,
    vy: options.vy ?? 16,
    size,
    wobblePhase: scene.time * 3.1 + x * 0.17,
    wobbleAmp: options.wobbleAmp ?? 1.2 + size * 0.45,
    alpha: options.alpha ?? 0.58 + size * 0.1,
  });
}

function spawnBurst(
  scene: AquariumScene,
  x: number,
  y: number,
  count: number,
  colors: readonly string[] = BURST_COLORS,
): void {
  for (let index = 0; index < count; index += 1) {
    const angle = nextRandom(scene) * TAU;
    const speed = randomRange(scene, 8, 26);
    const life = randomRange(scene, 0.45, 1.05);
    scene.particles.push({
      id: allocateId(scene),
      kind: 'spark',
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 6,
      life,
      maxLife: life,
      color: colors[index % colors.length] ?? '#ffffff',
      size: index % 4 === 0 ? 2 : 1,
    });
  }
}

function spawnRing(scene: AquariumScene, x: number, y: number, color = '#baf6ff'): void {
  scene.particles.push({
    id: allocateId(scene),
    kind: 'ring',
    x,
    y,
    vx: 0,
    vy: 0,
    life: 0.46,
    maxLife: 0.46,
    color,
    size: 8,
  });
}

function spawnFood(scene: AquariumScene, x: number, y: number): void {
  if (scene.foods.length >= 10) {
    scene.foods.shift();
  }

  scene.foods.push({
    id: allocateId(scene),
    x: clamp(x, 6, scene.width - 6),
    y: clamp(y, 10, seabedY(scene, x) - 5),
    vy: randomRange(scene, 8, 12),
    life: 9,
    wobble: nextRandom(scene) * TAU,
  });
}

function award(
  scene: AquariumScene,
  points: number,
  kind: InteractionKind,
  label: string,
  emit: (event: SceneEvent) => void,
  x: number,
  y: number,
): void {
  if (points > 0) {
    scene.combo = scene.comboTimer > 0 ? scene.combo + 1 : 1;
    scene.comboTimer = 2.4;
    scene.score += points;
    emit({
      type: 'score',
      score: scene.score,
      combo: scene.combo,
      goal: scene.goal,
      points,
      label,
    });
  }

  emit({
    type: 'interaction',
    kind,
    label,
    points,
    score: scene.score,
    combo: scene.combo,
    x,
    y,
  });

  if (points > 0 && scene.goal > 0 && !scene.goalReached && scene.score >= scene.goal) {
    scene.goalReached = true;
    const centerX = scene.width / 2;
    const centerY = scene.height * 0.42;
    spawnBurst(scene, centerX, centerY, 34);
    for (let index = 0; index < 18; index += 1) {
      spawnBubble(
        scene,
        centerX + randomRange(scene, -scene.width * 0.24, scene.width * 0.24),
        centerY + randomRange(scene, -16, 26),
        {
          source: 'ambient',
          size: 2 + Math.floor(nextRandom(scene) * 3),
          vy: randomRange(scene, 12, 24),
        },
      );
    }
    emit({
      type: 'goal',
      score: scene.score,
      goal: scene.goal,
    });
  }
}

function getSwimmerBounds(scene: AquariumScene, swimmer: SceneSwimmer) {
  const dimensions = SPRITE_DIMENSIONS[swimmer.kind];
  return {
    x: swimmer.x,
    y: swimmer.y,
    width: dimensions.width * swimmer.scale,
    height: dimensions.height * swimmer.scale,
  };
}

function getChestBounds(scene: AquariumScene) {
  const dimensions = SPRITE_DIMENSIONS.chestClosed;
  const ground = seabedY(scene, scene.chest.x + dimensions.width / 2);
  return {
    x: scene.chest.x,
    y: ground - dimensions.height + 3,
    width: dimensions.width,
    height: dimensions.height,
  };
}

function getCrabBounds(scene: AquariumScene) {
  const dimensions = SPRITE_DIMENSIONS.crab;
  const ground = seabedY(scene, scene.crab.x + dimensions.width / 2);
  const jump = scene.crab.jumpTimer > 0 ? Math.sin((scene.crab.jumpTimer / 0.9) * Math.PI) * 8 : 0;
  return {
    x: scene.crab.x,
    y: ground - dimensions.height + 2 + jump,
    width: dimensions.width,
    height: dimensions.height,
  };
}

function pointInBounds(x: number, y: number, bounds: ReturnType<typeof getSwimmerBounds>, pad: number): boolean {
  return (
    x >= bounds.x - pad &&
    x <= bounds.x + bounds.width + pad &&
    y >= bounds.y - pad &&
    y <= bounds.y + bounds.height + pad
  );
}

function openChest(scene: AquariumScene): void {
  scene.chest.isOpen = true;
  scene.chest.timer = 4.5;
  const dimensions = SPRITE_DIMENSIONS.chestOpen;
  const ground = seabedY(scene, scene.chest.x + dimensions.width / 2);
  const x = scene.chest.x + dimensions.width / 2;
  const y = ground - dimensions.height;
  for (let index = 0; index < 9; index += 1) {
    spawnBubble(scene, x + randomRange(scene, -7, 7), y - index * 0.6, {
      source: 'chest',
      size: 2 + (index % 3),
      vy: randomRange(scene, 17, 29),
    });
  }
  spawnBurst(scene, x, y + 4, 12, ['#ffe483', '#fff5b8', '#ffc85a', '#ffffff']);
  spawnRing(scene, x, y + 3, '#ffe483');
}

export function handlePointerDown(
  scene: AquariumScene,
  x: number,
  y: number,
  emit: (event: SceneEvent) => void,
  interactive = true,
): void {
  if (!interactive) {
    return;
  }

  const chestBounds = getChestBounds(scene);
  if (pointInBounds(x, y, chestBounds, 7) && scene.chest.hitCooldown <= 0) {
    scene.chest.hitCooldown = 0.32;
    if (scene.chest.isOpen) {
      scene.chest.isOpen = false;
      scene.chest.timer = 9.5;
      spawnBurst(scene, chestBounds.x + chestBounds.width / 2, chestBounds.y, 8, [
        '#ffe483',
        '#fff5b8',
        '#ffc85a',
      ]);
      if (!scene.chest.firstRewardGiven) {
        scene.chest.firstRewardGiven = true;
        award(scene, 3, 'chest', 'Treasure found! +3', emit, x, y);
      } else {
        award(scene, 0, 'chest', 'Chest closed', emit, x, y);
      }
    } else {
      openChest(scene);
      if (!scene.chest.firstRewardGiven) {
        scene.chest.firstRewardGiven = true;
        award(scene, 3, 'chest', 'Treasure found! +3', emit, x, y);
      } else {
        award(scene, 0, 'chest', 'Chest opened', emit, x, y);
      }
    }
    return;
  }

  const crabBounds = getCrabBounds(scene);
  if (pointInBounds(x, y, crabBounds, 6) && scene.crab.hitCooldown <= 0) {
    scene.crab.hitCooldown = 0.28;
    scene.crab.jumpTimer = 0.9;
    spawnBurst(scene, crabBounds.x + crabBounds.width / 2, crabBounds.y, 8, [
      '#ff9b8f',
      '#ffd1cb',
      '#ffffff',
    ]);
    award(scene, 1, 'crab', 'Crab hopped! +1', emit, x, y);
    return;
  }

  for (let index = scene.swimmers.length - 1; index >= 0; index -= 1) {
    const swimmer = scene.swimmers[index];
    if (!swimmer || swimmer.waitTimer > 0 || swimmer.hitCooldown > 0) {
      continue;
    }

    const bounds = getSwimmerBounds(scene, swimmer);
    const pad = swimmer.kind === 'orca' ? 8 : 5;
    if (!pointInBounds(x, y, bounds, pad)) {
      continue;
    }

    swimmer.hitCooldown = 0.28;
    const centerX = bounds.x + bounds.width / 2;
    const centerY = bounds.y + bounds.height / 2;
    const name = FISH_LABELS[swimmer.kind];

    if (swimmer.kind === 'orca') {
      swimmer.reactionKind = 'spout';
      swimmer.reactionTimer = 1.35;
      const blowholeX = bounds.x + bounds.width * 0.59;
      const blowholeY = bounds.y + bounds.height * 0.18;
      for (let bubbleIndex = 0; bubbleIndex < 11; bubbleIndex += 1) {
        spawnBubble(
          scene,
          blowholeX + randomRange(scene, -3, 4),
          blowholeY + randomRange(scene, -2, 5),
          {
            source: 'orca',
            size: 2 + (bubbleIndex % 3),
            vy: randomRange(scene, 18, 34),
          },
        );
      }
      spawnBurst(scene, centerX, centerY, 10);
      award(scene, 1, 'creature', 'Orca spout! +1', emit, x, y);
    } else if (swimmer.kind === 'puffer') {
      swimmer.reactionKind = 'puff';
      swimmer.reactionTimer = 0.65;
      swimmer.puffTimer = 2.6;
      spawnBurst(scene, centerX, centerY, 8);
      award(scene, 1, 'creature', 'Puffer puffed! +1', emit, x, y);
    } else if (swimmer.kind === 'jellyfish') {
      swimmer.reactionKind = 'pulse';
      swimmer.reactionTimer = 1;
      spawnBurst(scene, centerX, centerY, 8, ['#f5a6ff', '#ffd4ff', '#b977ee']);
      award(scene, 1, 'creature', 'Jellyfish pulsed! +1', emit, x, y);
    } else if (swimmer.kind === 'seahorse') {
      swimmer.reactionKind = 'twirl';
      swimmer.reactionTimer = 0.95;
      swimmer.baseVx = -Math.abs(swimmer.baseVx) * (swimmer.facing > 0 ? 1 : -1);
      swimmer.vx = swimmer.baseVx;
      swimmer.facing = swimmer.baseVx >= 0 ? 1 : -1;
      spawnBurst(scene, centerX, centerY, 8, ['#ffe88e', '#fff7c5', '#ffd14d']);
      award(scene, 1, 'creature', 'Seahorse twirled! +1', emit, x, y);
    } else {
      swimmer.reactionKind = 'hop';
      swimmer.reactionTimer = 0.82;
      spawnBurst(scene, centerX, centerY, 8);
      award(scene, 1, 'fish', `${name} booped! +1`, emit, x, y);
    }
    return;
  }

  for (let index = scene.bubbles.length - 1; index >= 0; index -= 1) {
    const bubble = scene.bubbles[index];
    if (!bubble) {
      continue;
    }
    const distance = Math.hypot(x - bubble.x, y - bubble.y);
    if (distance <= bubble.size * 2 + 6) {
      scene.bubbles.splice(index, 1);
      spawnBurst(scene, bubble.x, bubble.y, 6, ['#c7fbff', '#ffffff', '#7ae7ee']);
      spawnRing(scene, bubble.x, bubble.y);
      award(scene, 1, 'bubble', 'Bubble popped! +1', emit, bubble.x, bubble.y);
      return;
    }
  }

  spawnFood(scene, x, y);
  spawnRing(scene, x, y);
  award(scene, 0, 'feed', 'Plankton dropped — watch them swim!', emit, x, y);
}

export function handlePointerMove(scene: AquariumScene, x: number, y: number): void {
  const pointer = scene.pointer;
  if (!pointer.active) {
    pointer.active = true;
    pointer.x = x;
    pointer.y = y;
    pointer.trailAccum = 0;
    return;
  }

  const distance = Math.hypot(x - pointer.x, y - pointer.y);
  pointer.x = x;
  pointer.y = y;
  pointer.trailAccum += distance;

  if (pointer.trailAccum >= 12) {
    pointer.trailAccum = 0;
    spawnBubble(scene, x + randomRange(scene, -2, 2), y + randomRange(scene, -1, 3), {
      source: 'pointer',
      size: 2 + Math.floor(nextRandom(scene) * 2),
      vy: randomRange(scene, 12, 20),
      alpha: 0.72,
      wobbleAmp: 1.4,
    });
  }
}

export function handlePointerLeave(scene: AquariumScene): void {
  scene.pointer.active = false;
  scene.pointer.trailAccum = 0;
}

export function feedScene(
  scene: AquariumScene,
  x: number,
  y: number,
  emit: (event: SceneEvent) => void,
): void {
  const centerX = clamp(x, 12, scene.width - 12);
  const centerY = clamp(y, 16, seabedY(scene, centerX) - 14);
  for (let index = 0; index < 3; index += 1) {
    spawnFood(
      scene,
      centerX + randomRange(scene, -9, 9),
      centerY + randomRange(scene, -7, 5),
    );
  }
  spawnRing(scene, centerX, centerY);
  award(scene, 0, 'feed', 'Plankton feast!', emit, centerX, centerY);
}

function findNearestFood(scene: AquariumScene, swimmer: SceneSwimmer): SceneFood | null {
  const bounds = getSwimmerBounds(scene, swimmer);
  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;
  const maxDistance = swimmer.kind === 'neonTetra' ? 95 : 145;
  let nearest: SceneFood | null = null;
  let nearestDistance = maxDistance;

  for (const food of scene.foods) {
    const distance = Math.hypot(food.x - centerX, food.y - centerY);
    if (distance < nearestDistance) {
      nearest = food;
      nearestDistance = distance;
    }
  }

  return nearest;
}

function removeById<T extends { readonly id: number }>(items: T[], id: number): void {
  const index = items.findIndex((item) => item.id === id);
  if (index >= 0) {
    items.splice(index, 1);
  }
}

function updateSwimmers(scene: AquariumScene, dt: number, emit: (event: SceneEvent) => void): void {
  for (const swimmer of scene.swimmers) {
    swimmer.hitCooldown = Math.max(0, swimmer.hitCooldown - dt);
    swimmer.puffTimer = Math.max(0, swimmer.puffTimer - dt);
    swimmer.reactionTimer = Math.max(0, swimmer.reactionTimer - dt);
    if (swimmer.reactionTimer === 0) {
      swimmer.reactionKind = '';
    }

    if (swimmer.waitTimer > 0) {
      swimmer.waitTimer = Math.max(0, swimmer.waitTimer - dt);
      swimmer.y = swimmer.baseY;
      continue;
    }

    if (swimmer.kind === 'orca' && swimmer.reactionKind === 'spout' && swimmer.reactionTimer > 0) {
      scene.orcaSpoutAccum += dt;
      if (scene.orcaSpoutAccum >= 0.11) {
        scene.orcaSpoutAccum = 0;
        const bounds = getSwimmerBounds(scene, swimmer);
        spawnBubble(
          scene,
          bounds.x + bounds.width * 0.59 + randomRange(scene, -2, 3),
          bounds.y + bounds.height * 0.18,
          {
            source: 'orca',
            size: 2 + Math.floor(nextRandom(scene) * 2),
            vy: randomRange(scene, 18, 32),
          },
        );
      }
    }

    const canEat = swimmer.kind !== 'orca' && swimmer.kind !== 'jellyfish';
    const targetFood = canEat ? findNearestFood(scene, swimmer) : null;

    if (targetFood) {
      const bounds = getSwimmerBounds(scene, swimmer);
      const centerX = bounds.x + bounds.width / 2;
      const centerY = bounds.y + bounds.height / 2;
      const dx = targetFood.x - centerX;
      const dy = targetFood.y - centerY;
      const distance = Math.max(0.001, Math.hypot(dx, dy));
      const speed = Math.max(Math.abs(swimmer.baseVx), swimmer.kind === 'neonTetra' ? 27 : 23);
      swimmer.facing = dx >= 0 ? 1 : -1;
      swimmer.vx = swimmer.facing * Math.abs(swimmer.baseVx);
      swimmer.x += (dx / distance) * speed * dt;
      swimmer.y += (dy / distance) * speed * dt;

      if (distance <= 7 + swimmer.scale * 3) {
        removeById(scene.foods, targetFood.id);
        spawnBurst(scene, targetFood.x, targetFood.y, 9);
        spawnRing(scene, targetFood.x, targetFood.y);
        swimmer.reactionKind = 'hop';
        swimmer.reactionTimer = 0.6;
        award(
          scene,
          1,
          'fish',
          `${FISH_LABELS[swimmer.kind]} nibbled! +1`,
          emit,
          targetFood.x,
          targetFood.y,
        );
      }
      continue;
    }

    swimmer.x += swimmer.vx * dt;
    let reactionOffset = 0;
    if (swimmer.reactionTimer > 0) {
      if (swimmer.reactionKind === 'hop') {
        reactionOffset = Math.sin(swimmer.reactionTimer * 14) * 3.2;
      } else if (swimmer.reactionKind === 'twirl') {
        reactionOffset = Math.sin(swimmer.reactionTimer * 18) * 4.4;
      } else if (swimmer.reactionKind === 'spout') {
        reactionOffset = Math.sin(swimmer.reactionTimer * 8) * 1.8;
      }
    }
    swimmer.y = swimmer.baseY + Math.sin(scene.time * swimmer.bobFreq + swimmer.phase) * swimmer.bobAmp + reactionOffset;

    if (swimmer.kind === 'puffer' && scene.pointer.active) {
      const bounds = getSwimmerBounds(scene, swimmer);
      const distance = Math.hypot(
        scene.pointer.x - (bounds.x + bounds.width / 2),
        scene.pointer.y - (bounds.y + bounds.height / 2),
      );
      if (distance < 34 * swimmer.scale) {
        swimmer.puffTimer = Math.max(swimmer.puffTimer, 0.7);
      }
    }

    if (swimmer.kind === 'orca') {
      const spriteWidth = SPRITE_DIMENSIONS.orca.width * swimmer.scale;
      if (swimmer.vx > 0 && swimmer.x > scene.width + 24) {
        swimmer.facing = -1;
        swimmer.vx = -Math.abs(swimmer.baseVx);
        swimmer.baseVx = swimmer.vx;
        swimmer.x = scene.width + 18;
        swimmer.baseY = randomRange(scene, scene.height * 0.18, scene.height * 0.42);
        swimmer.waitTimer = 2.2;
      } else if (swimmer.vx < 0 && swimmer.x < -spriteWidth - 24) {
        swimmer.facing = 1;
        swimmer.vx = Math.abs(swimmer.baseVx);
        swimmer.baseVx = swimmer.vx;
        swimmer.x = -spriteWidth - 18;
        swimmer.baseY = randomRange(scene, scene.height * 0.18, scene.height * 0.42);
        swimmer.waitTimer = 2.2;
      }
    } else if (swimmer.kind === 'seahorse') {
      const edge = 20;
      if (swimmer.x > scene.width - edge) {
        swimmer.x = scene.width - edge;
        swimmer.facing = -1;
        swimmer.baseVx = -Math.abs(swimmer.baseVx);
        swimmer.vx = swimmer.baseVx;
      } else if (swimmer.x < edge) {
        swimmer.x = edge;
        swimmer.facing = 1;
        swimmer.baseVx = Math.abs(swimmer.baseVx);
        swimmer.vx = swimmer.baseVx;
      }
    } else {
      const margin = 24;
      const spriteWidth = SPRITE_DIMENSIONS[swimmer.kind].width * swimmer.scale;
      if (swimmer.vx > 0 && swimmer.x > scene.width + margin) {
        swimmer.x = -spriteWidth - margin;
      } else if (swimmer.vx < 0 && swimmer.x < -spriteWidth - margin) {
        swimmer.x = scene.width + margin;
      }
    }
  }
}

export function updateScene(
  scene: AquariumScene,
  deltaSeconds: number,
  emit: (event: SceneEvent) => void,
): void {
  const dt = clamp(deltaSeconds, 0, 0.08);
  scene.time += dt;

  if (scene.comboTimer > 0) {
    scene.comboTimer = Math.max(0, scene.comboTimer - dt);
    if (scene.comboTimer === 0 && scene.combo > 0) {
      scene.combo = 0;
      emit({ type: 'combo', combo: 0 });
    }
  }

  updateSwimmers(scene, dt, emit);

  const crab = scene.crab;
  crab.hitCooldown = Math.max(0, crab.hitCooldown - dt);
  crab.jumpTimer = Math.max(0, crab.jumpTimer - dt);
  if (crab.pauseTimer > 0) {
    crab.pauseTimer = Math.max(0, crab.pauseTimer - dt);
  } else {
    crab.x += crab.vx * dt;
    crab.walkPhase += 7.5 * dt;
    const minX = scene.width * 0.4;
    const maxX = scene.width * 0.78;
    if (crab.x <= minX) {
      crab.x = minX;
      crab.vx = Math.abs(crab.vx);
      crab.facing = 1;
      crab.pauseTimer = 1.5;
    } else if (crab.x >= maxX) {
      crab.x = maxX;
      crab.vx = -Math.abs(crab.vx);
      crab.facing = -1;
      crab.pauseTimer = 1.5;
    }
  }

  const chest = scene.chest;
  chest.hitCooldown = Math.max(0, chest.hitCooldown - dt);
  chest.timer -= dt;
  if (chest.timer <= 0) {
    if (chest.isOpen) {
      chest.isOpen = false;
      chest.timer = 9.5;
    } else {
      openChest(scene);
    }
  }
  if (chest.isOpen) {
    chest.bubbleAccum += dt;
    if (chest.bubbleAccum >= 0.42) {
      chest.bubbleAccum = 0;
      const dimensions = SPRITE_DIMENSIONS.chestOpen;
      const ground = seabedY(scene, chest.x + dimensions.width / 2);
      spawnBubble(
        scene,
        chest.x + dimensions.width / 2 + Math.sin(scene.time * 5) * 4,
        ground - dimensions.height + 2,
        {
          source: 'chest',
          size: 2 + Math.floor(nextRandom(scene) * 2),
          vy: randomRange(scene, 15, 24),
        },
      );
    }
  }

  scene.airstoneAccum += dt;
  if (scene.airstoneAccum >= 0.34) {
    scene.airstoneAccum = 0;
    const ground = seabedY(scene, scene.airstoneX);
    spawnBubble(
      scene,
      scene.airstoneX + Math.sin(scene.time * 4.3) * 2.5,
      ground - 3,
      {
        source: 'air',
        size: 2 + Math.floor(nextRandom(scene) * 3),
        vy: randomRange(scene, 16, 28),
      },
    );
  }

  for (let index = scene.bubbles.length - 1; index >= 0; index -= 1) {
    const bubble = scene.bubbles[index];
    if (!bubble) {
      continue;
    }
    bubble.y -= bubble.vy * dt;
    bubble.wobblePhase += 3.3 * dt;
    if (bubble.y < -6) {
      scene.bubbles.splice(index, 1);
    }
  }

  for (let index = scene.foods.length - 1; index >= 0; index -= 1) {
    const food = scene.foods[index];
    if (!food) {
      continue;
    }
    const ground = seabedY(scene, food.x) - 4;
    if (food.y < ground) {
      food.y = Math.min(ground, food.y + food.vy * dt);
      food.x += Math.sin(scene.time * 2 + food.wobble) * 4 * dt;
      food.life -= dt;
    } else {
      food.y = ground;
      food.life -= dt * 2.2;
    }
    if (food.life <= 0) {
      scene.foods.splice(index, 1);
    }
  }

  for (let index = scene.particles.length - 1; index >= 0; index -= 1) {
    const particle = scene.particles[index];
    if (!particle) {
      continue;
    }
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    if (particle.kind === 'spark') {
      particle.vy += 5 * dt;
    }
    if (particle.life <= 0) {
      scene.particles.splice(index, 1);
    }
  }

  for (const plankton of scene.plankton) {
    plankton.x += plankton.vx * dt;
    plankton.y += plankton.vy * dt;
    if (plankton.x < 0) {
      plankton.x += scene.width;
    } else if (plankton.x >= scene.width) {
      plankton.x -= scene.width;
    }
    if (plankton.y < 6) {
      plankton.y = scene.height - 22;
    }
  }
}

export function resizeScene(scene: AquariumScene, width: number, height: number): void {
  const nextWidth = Math.max(80, Math.round(width));
  const nextHeight = Math.max(60, Math.round(height));
  if (nextWidth === scene.width && nextHeight === scene.height) {
    return;
  }

  const scaleX = nextWidth / scene.width;
  const scaleY = nextHeight / scene.height;

  for (const swimmer of scene.swimmers) {
    swimmer.x *= scaleX;
    swimmer.y *= scaleY;
    swimmer.baseY *= scaleY;
  }
  for (const bubble of scene.bubbles) {
    bubble.x *= scaleX;
    bubble.y *= scaleY;
  }
  for (const food of scene.foods) {
    food.x *= scaleX;
    food.y *= scaleY;
  }
  for (const particle of scene.particles) {
    particle.x *= scaleX;
    particle.y *= scaleY;
  }
  for (const kelp of scene.kelp) {
    kelp.x *= scaleX;
    kelp.height *= scaleY;
  }
  for (const coral of scene.corals) {
    coral.x *= scaleX;
  }
  for (const pebble of scene.pebbles) {
    pebble.x *= scaleX;
  }
  for (const plankton of scene.plankton) {
    plankton.x *= scaleX;
    plankton.y *= scaleY;
  }

  scene.crab.x *= scaleX;
  scene.chest.x *= scaleX;
  scene.castleX *= scaleX;
  scene.airstoneX *= scaleX;
  scene.starfishX *= scaleX;
  scene.pointer.x *= scaleX;
  scene.pointer.y *= scaleY;
  scene.width = nextWidth;
  scene.height = nextHeight;
}
