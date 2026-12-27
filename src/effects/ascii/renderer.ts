import type { AsciiRenderMode } from './options';
import {
  seabedY,
  type AquariumScene,
  type SceneBubble,
  type SceneCoral,
  type SceneFood,
  type SceneKelp,
  type SceneParticle,
  type SceneSwimmer,
} from './scene';
import {
  createSpriteAtlas,
  SPRITE_DIMENSIONS,
  type SpriteAsset,
  type SpriteAtlas,
  type SpriteKind,
} from './sprites';

const TAU = Math.PI * 2;
const ASCII_RAMP = ' .:-=+*#%@';
const KELP_PALETTES: ReadonlyArray<readonly [string, string, string]> = [
  ['#124f3c', '#1b7858', '#35b986'],
  ['#0e4236', '#166b54', '#2aa77f'],
  ['#165432', '#22824c', '#4bc77a'],
];

interface AsciiGrid {
  readonly columns: number;
  readonly rows: number;
  readonly cellWidth: number;
  readonly cellHeight: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function drawCastle(
  ctx: CanvasRenderingContext2D,
  x: number,
  ground: number,
  scale: number,
): void {
  const px = Math.max(1, Math.round(scale));
  const left = Math.round(x - 16 * px);
  const baseY = Math.round(ground + 2);

  ctx.fillStyle = '#223d4f';
  ctx.fillRect(left, baseY - 14 * px, 34 * px, 14 * px);
  ctx.fillRect(left + 3 * px, baseY - 22 * px, 8 * px, 22 * px);
  ctx.fillRect(left + 23 * px, baseY - 19 * px, 8 * px, 19 * px);

  ctx.fillStyle = '#31536a';
  ctx.fillRect(left + 3 * px, baseY - 24 * px, 2 * px, 3 * px);
  ctx.fillRect(left + 7 * px, baseY - 24 * px, 2 * px, 3 * px);
  ctx.fillRect(left + 13 * px, baseY - 17 * px, 8 * px, 3 * px);
  ctx.fillRect(left + 15 * px, baseY - 19 * px, 4 * px, 2 * px);
  ctx.fillRect(left + 23 * px, baseY - 21 * px, 2 * px, 3 * px);
  ctx.fillRect(left + 27 * px, baseY - 21 * px, 2 * px, 3 * px);

  ctx.fillStyle = '#0b1a27';
  ctx.fillRect(left + 14 * px, baseY - 8 * px, 6 * px, 8 * px);
  ctx.fillRect(left + 16 * px, baseY - 10 * px, 2 * px, 2 * px);
  ctx.fillRect(left + 5 * px, baseY - 15 * px, 2 * px, 3 * px);
  ctx.fillRect(left + 26 * px, baseY - 12 * px, 2 * px, 3 * px);

  ctx.fillStyle = '#d95b63';
  ctx.fillRect(left + 17 * px, baseY - 25 * px, 1 * px, 3 * px);
  ctx.fillRect(left + 18 * px, baseY - 25 * px, 2 * px, 1 * px);
}

function drawCoral(ctx: CanvasRenderingContext2D, coral: SceneCoral, ground: number): void {
  const x = Math.round(coral.x);
  const y = Math.round(ground);
  ctx.fillStyle = coral.color;

  if (coral.kind === 'staghorn') {
    ctx.fillRect(x, y - 10, 2, 10);
    ctx.fillRect(x - 4, y - 14, 2, 7);
    ctx.fillRect(x + 4, y - 13, 2, 7);
    ctx.fillRect(x - 7, y - 17, 2, 4);
    ctx.fillRect(x + 7, y - 16, 2, 4);
    ctx.fillStyle = coral.highlight;
    ctx.fillRect(x - 7, y - 17, 2, 1);
    ctx.fillRect(x + 7, y - 16, 2, 1);
    ctx.fillRect(x, y - 10, 1, 3);
  } else if (coral.kind === 'brain') {
    ctx.fillRect(x - 7, y - 5, 14, 5);
    ctx.fillRect(x - 5, y - 8, 10, 3);
    ctx.fillRect(x - 2, y - 10, 5, 2);
    ctx.fillStyle = coral.highlight;
    ctx.fillRect(x - 4, y - 7, 3, 1);
    ctx.fillRect(x + 1, y - 6, 3, 1);
    ctx.fillRect(x - 1, y - 3, 4, 1);
  } else {
    ctx.fillRect(x - 6, y - 9, 3, 9);
    ctx.fillRect(x - 1, y - 13, 3, 13);
    ctx.fillRect(x + 4, y - 10, 3, 10);
    ctx.fillStyle = coral.highlight;
    ctx.fillRect(x - 6, y - 9, 3, 1);
    ctx.fillRect(x - 1, y - 13, 3, 1);
    ctx.fillRect(x + 4, y - 10, 3, 1);
  }
}

function drawAirstone(ctx: CanvasRenderingContext2D, x: number, ground: number): void {
  const left = Math.round(x - 5);
  const y = Math.round(ground);
  ctx.fillStyle = '#293b4a';
  ctx.fillRect(left, y - 4, 10, 4);
  ctx.fillStyle = '#4b6579';
  ctx.fillRect(left + 1, y - 5, 8, 2);
  ctx.fillStyle = '#8da6b8';
  ctx.fillRect(left + 2, y - 5, 2, 1);
}

function drawLightRays(
  ctx: CanvasRenderingContext2D,
  scene: AquariumScene,
): void {
  const { width, height, time, seed } = scene;
  ctx.save();

  for (let index = 0; index < 5; index += 1) {
    const phase = index * 1.37 + (seed % 17) * 0.07;
    const startX = ((index + 0.5) / 5) * width + Math.sin(time * 0.35 + phase) * 14;
    const topWidth = 10 + (index % 3) * 6;
    const rayLength = height * 0.82;
    const drift = 24 + index * 5;
    const alpha = 0.032 + (Math.sin(time * 0.55 + phase * 1.4) + 1) * 0.014;
    const gradient = ctx.createLinearGradient(startX, 0, startX + drift, rayLength);
    gradient.addColorStop(0, `rgba(128, 237, 255, ${alpha * 1.55})`);
    gradient.addColorStop(0.62, `rgba(74, 193, 220, ${alpha * 0.7})`);
    gradient.addColorStop(1, 'rgba(74, 193, 220, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(startX, 0);
    ctx.lineTo(startX + topWidth, 0);
    ctx.lineTo(startX + drift + topWidth * 2.5, rayLength);
    ctx.lineTo(startX + drift, rayLength);
    ctx.closePath();
    ctx.fill();
  }

  for (let x = 0; x < width; x += 2) {
    const shimmer = Math.sin(x * 0.09 + time * 2.4) + Math.sin(x * 0.04 - time * 1.5);
    if (shimmer > 0.65) {
      ctx.fillStyle = 'rgba(180, 244, 255, 0.26)';
      ctx.fillRect(x, 0, 2, 1);
      ctx.fillStyle = 'rgba(112, 220, 248, 0.13)';
      ctx.fillRect(x, 1, 2, 1);
    } else if (shimmer > -0.1) {
      ctx.fillStyle = 'rgba(96, 204, 236, 0.12)';
      ctx.fillRect(x, 0, 2, 1);
    }
  }

  ctx.restore();
}

function drawKelpLayer(
  ctx: CanvasRenderingContext2D,
  scene: AquariumScene,
  layer: SceneKelp['layer'],
): void {
  for (const kelp of scene.kelp) {
    if (kelp.layer !== layer) {
      continue;
    }

    const palette = KELP_PALETTES[kelp.shade] ?? KELP_PALETTES[0]!;
    const base = Math.round(seabedY(scene, kelp.x));
    const stalkHeight = Math.max(6, Math.round(kelp.height));
    const bodyColor = layer === 'back' ? palette[0] : palette[1];
    const highlightColor = layer === 'back' ? palette[1] : palette[2];

    for (let dy = 0; dy < stalkHeight; dy += 1) {
      const progress = dy / stalkHeight;
      const sway =
        Math.sin(scene.time * 1.45 + kelp.phase + dy * 0.16) * (1.2 + 3.6 * progress);
      const x = Math.round(kelp.x + sway);
      const y = base - dy;
      const width = dy % 5 === 0 && dy > 4 ? 3 : 2;
      ctx.fillStyle = bodyColor;
      ctx.fillRect(x, y, width, 1);
      if (dy % 3 === 0) {
        ctx.fillStyle = highlightColor;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

function getFrame(
  asset: SpriteAsset,
  frameIndex: number,
  facing: 1 | -1,
): HTMLCanvasElement | null {
  const pair = asset.frames[frameIndex % asset.frames.length];
  return pair?.[facing === 1 ? 0 : 1] ?? null;
}

function drawSwimmer(
  ctx: CanvasRenderingContext2D,
  scene: AquariumScene,
  atlas: SpriteAtlas,
  swimmer: SceneSwimmer,
): void {
  const asset = atlas[swimmer.kind];
  let frameIndex = Math.floor(scene.time * swimmer.animSpeed + swimmer.phase) % asset.frames.length;
  if (swimmer.kind === 'puffer' && swimmer.puffTimer > 0) {
    frameIndex = Math.max(0, asset.frames.length - 1);
  } else if (swimmer.kind === 'jellyfish' && swimmer.reactionTimer > 0) {
    frameIndex = 1;
  }

  const frame = getFrame(asset, Math.max(0, frameIndex), swimmer.facing);
  if (!frame) {
    return;
  }

  let scale = swimmer.scale;
  if (swimmer.kind === 'jellyfish') {
    const pulse =
      Math.sin(scene.time * 2.1 + swimmer.phase) * 0.035 +
      (swimmer.reactionTimer > 0 ? 0.11 * Math.sin((swimmer.reactionTimer / 1) * Math.PI) : 0);
    scale *= 1 + pulse;
  }

  const drawWidth = Math.max(1, Math.round(asset.width * scale));
  const drawHeight = Math.max(1, Math.round(asset.height * scale));
  const alpha = swimmer.kind === 'orca' ? 1 : swimmer.depth === 0 ? 0.7 : swimmer.depth === 1 ? 0.88 : 1;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(frame, Math.round(swimmer.x), Math.round(swimmer.y), drawWidth, drawHeight);
  ctx.restore();
}

function drawChest(
  ctx: CanvasRenderingContext2D,
  scene: AquariumScene,
  atlas: SpriteAtlas,
): void {
  const asset = atlas[scene.chest.isOpen ? 'chestOpen' : 'chestClosed'];
  const frame = getFrame(asset, 0, 1);
  if (!frame) {
    return;
  }

  const ground = Math.round(seabedY(scene, scene.chest.x + asset.width / 2));
  const x = Math.round(scene.chest.x);
  const y = ground - asset.height + 3;

  if (scene.chest.isOpen) {
    const glow = ctx.createRadialGradient(x + asset.width / 2, y + 6, 2, x + asset.width / 2, y + 4, 24);
    glow.addColorStop(0, 'rgba(255, 232, 118, 0.38)');
    glow.addColorStop(1, 'rgba(255, 210, 80, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 14, y - 18, asset.width + 28, 34);
  }

  ctx.drawImage(frame, x, y);
}

function drawCrab(
  ctx: CanvasRenderingContext2D,
  scene: AquariumScene,
  atlas: SpriteAtlas,
): void {
  const asset = atlas.crab;
  const frameIndex = scene.crab.jumpTimer > 0 ? 1 : Math.floor(scene.crab.walkPhase) % 2;
  const frame = getFrame(asset, frameIndex, scene.crab.facing);
  if (!frame) {
    return;
  }

  const ground = seabedY(scene, scene.crab.x + asset.width / 2);
  const jump =
    scene.crab.jumpTimer > 0 ? Math.sin((scene.crab.jumpTimer / 0.9) * Math.PI) * 8 : 0;
  const x = Math.round(scene.crab.x);
  const y = Math.round(ground - asset.height + 2 - jump);
  ctx.drawImage(frame, x, y);
}

function drawFood(ctx: CanvasRenderingContext2D, scene: AquariumScene, food: SceneFood): void {
  const pulse = 0.7 + 0.3 * Math.sin(scene.time * 7 + food.wobble);
  const x = Math.round(food.x);
  const y = Math.round(food.y);
  ctx.fillStyle = `rgba(255, 222, 112, ${0.22 * pulse})`;
  ctx.fillRect(x - 2, y - 2, 5, 5);
  ctx.fillStyle = `rgba(255, 242, 166, ${0.92 * pulse})`;
  ctx.fillRect(x, y, 2, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, 1, 1);
}

function drawBubble(ctx: CanvasRenderingContext2D, bubble: SceneBubble): void {
  const x = Math.round(bubble.x + Math.sin(bubble.wobblePhase) * bubble.wobbleAmp);
  const y = Math.round(bubble.y);
  const alpha = clamp(bubble.alpha, 0, 1);

  if (bubble.size <= 2) {
    ctx.fillStyle = `rgba(170, 236, 255, ${alpha * 0.82})`;
    ctx.fillRect(x, y, 2, 2);
    ctx.fillStyle = `rgba(245, 254, 255, ${alpha})`;
    ctx.fillRect(x, y, 1, 1);
    return;
  }

  const size = bubble.size + 1;
  ctx.fillStyle = `rgba(135, 222, 249, ${alpha * 0.72})`;
  ctx.fillRect(x, y, size, 1);
  ctx.fillRect(x, y + size - 1, size, 1);
  ctx.fillRect(x, y, 1, size);
  ctx.fillRect(x + size - 1, y, 1, size);
  ctx.fillStyle = `rgba(238, 253, 255, ${Math.min(1, alpha + 0.18)})`;
  ctx.fillRect(x + 1, y + 1, 1, 1);
}

function drawParticle(ctx: CanvasRenderingContext2D, particle: SceneParticle): void {
  const progress = 1 - particle.life / particle.maxLife;
  const alpha = clamp(particle.life / particle.maxLife, 0, 1);
  const x = Math.round(particle.x);
  const y = Math.round(particle.y);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = particle.color;
  ctx.strokeStyle = particle.color;

  if (particle.kind === 'spark') {
    if (particle.size > 1) {
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
    } else {
      ctx.fillRect(x, y, 1, 1);
    }
  } else {
    const radius = Math.round(particle.size + progress * 12);
    ctx.lineWidth = 1;
    ctx.globalAlpha = alpha * 0.82;
    ctx.strokeRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  ctx.restore();
}

export class AquariumRenderer {
  readonly canvas: HTMLCanvasElement;

  private readonly context: CanvasRenderingContext2D | null;
  private readonly sceneCanvas: HTMLCanvasElement;
  private readonly sceneContext: CanvasRenderingContext2D | null;
  private readonly backdropCanvas: HTMLCanvasElement;
  private readonly backdropContext: CanvasRenderingContext2D | null;
  private readonly atlas: SpriteAtlas;
  private mode: AsciiRenderMode;
  private width = 0;
  private height = 0;
  private grid: AsciiGrid | null = null;
  private backdropSeed = Number.NaN;
  private readonly supported: boolean;

  constructor(canvas: HTMLCanvasElement, mode: AsciiRenderMode) {
    this.canvas = canvas;
    this.mode = mode;
    this.context = canvas.getContext('2d');
    this.sceneCanvas = document.createElement('canvas');
    this.sceneContext = this.sceneCanvas.getContext('2d', { willReadFrequently: true });
    this.backdropCanvas = document.createElement('canvas');
    this.backdropContext = this.backdropCanvas.getContext('2d');
    this.atlas = createSpriteAtlas(document);
    this.supported = Boolean(this.context && this.sceneContext);
  }

  setMode(mode: AsciiRenderMode): void {
    if (this.mode === mode) {
      return;
    }

    this.mode = mode;
    this.configureCanvases();
  }

  resize(width: number, height: number): void {
    const nextWidth = Math.max(80, Math.round(width));
    const nextHeight = Math.max(60, Math.round(height));
    if (nextWidth === this.width && nextHeight === this.height && this.mode === 'pixel') {
      return;
    }

    this.width = nextWidth;
    this.height = nextHeight;
    this.configureCanvases();
  }

  render(scene: AquariumScene): void {
    if (!this.supported || !this.sceneContext || !this.context) {
      return;
    }

    if (scene.width !== this.width || scene.height !== this.height) {
      this.resize(scene.width, scene.height);
    }

    this.drawScene(scene, this.sceneContext);

    if (this.mode === 'pixel') {
      this.presentPixel();
    } else {
      this.presentAscii();
    }
  }

  destroy(): void {
    this.grid = null;
    this.backdropSeed = Number.NaN;
    this.sceneCanvas.width = 0;
    this.sceneCanvas.height = 0;
    this.backdropCanvas.width = 0;
    this.backdropCanvas.height = 0;
    this.canvas.width = 0;
    this.canvas.height = 0;
  }

  private configureCanvases(): void {
    if (!this.width || !this.height) {
      return;
    }

    this.sceneCanvas.width = this.width;
    this.sceneCanvas.height = this.height;
    this.backdropCanvas.width = this.width;
    this.backdropCanvas.height = this.height;
    this.backdropSeed = Number.NaN;
    if (this.sceneContext) {
      this.sceneContext.imageSmoothingEnabled = false;
    }

    if (this.mode === 'pixel') {
      this.grid = null;
      this.canvas.width = this.width;
      this.canvas.height = this.height;
      if (this.context) {
        this.context.imageSmoothingEnabled = false;
      }
    } else {
      const rect = this.canvas.getBoundingClientRect();
      const cssWidth = Math.max(1, rect.width || this.canvas.clientWidth || this.width * 4);
      const cssHeight = Math.max(1, rect.height || this.canvas.clientHeight || this.height * 4);
      const pixelRatio =
        typeof window !== 'undefined' && Number.isFinite(window.devicePixelRatio)
          ? clamp(window.devicePixelRatio, 1, 2)
          : 1;
      const columns = clamp(Math.round(cssWidth / 20), 40, 180);
      const rows = Math.max(20, Math.round(columns * (cssHeight / cssWidth)));
      const backingWidth = Math.max(columns, Math.round(cssWidth * pixelRatio));
      const backingHeight = Math.max(rows, Math.round(cssHeight * pixelRatio));
      this.grid = {
        columns,
        rows,
        cellWidth: backingWidth / columns,
        cellHeight: backingHeight / rows,
      };
      this.canvas.width = backingWidth;
      this.canvas.height = backingHeight;
      if (this.context) {
        this.context.imageSmoothingEnabled = false;
      }
    }

  }

  private buildSceneBackdrop(scene: AquariumScene): void {
    if (!this.backdropContext) {
      return;
    }

    const ctx = this.backdropContext;
    this.backdropCanvas.width = this.width;
    this.backdropCanvas.height = this.height;
    ctx.imageSmoothingEnabled = false;
    const gradient = ctx.createLinearGradient(0, 0, 0, this.height);
    gradient.addColorStop(0, 'rgba(4, 28, 48, 0.96)');
    gradient.addColorStop(0.55, 'rgba(3, 19, 36, 0.98)');
    gradient.addColorStop(1, 'rgba(2, 11, 22, 1)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.width, this.height);

    for (let x = 0; x < this.width; x += 1) {
      const ground = Math.round(seabedY(scene, x));
      ctx.fillStyle = '#183443';
      ctx.fillRect(x, ground - 3, 1, 3);
      ctx.fillStyle = '#8a7a5c';
      ctx.fillRect(x, ground, 1, 1);
      ctx.fillStyle = '#6e5f46';
      ctx.fillRect(x, ground + 1, 1, 2);
      ctx.fillStyle = '#4d4234';
      ctx.fillRect(x, ground + 3, 1, Math.max(0, this.height - ground - 7));
      ctx.fillStyle = '#2b2620';
      ctx.fillRect(x, this.height - 4, 1, 4);
    }

    for (const pebble of scene.pebbles) {
      const ground = Math.round(seabedY(scene, pebble.x));
      ctx.fillStyle = pebble.color;
      ctx.fillRect(pebble.x, Math.min(this.height - 2, ground + pebble.yOffset), pebble.width, 1);
    }

    const castleGround = Math.round(seabedY(scene, scene.castleX));
    drawCastle(ctx, scene.castleX, castleGround, Math.max(1, this.width / 420));
    drawAirstone(ctx, scene.airstoneX, seabedY(scene, scene.airstoneX));

    for (const coral of scene.corals) {
      drawCoral(ctx, coral, seabedY(scene, coral.x));
    }

    const starfish = getFrame(this.atlas.starfish, 0, 1);
    if (starfish) {
      const ground = Math.round(seabedY(scene, scene.starfishX + 5));
      ctx.drawImage(starfish, Math.round(scene.starfishX), ground - starfish.height + 2);
    }
  }

  private drawScene(scene: AquariumScene, ctx: CanvasRenderingContext2D): void {
    if (
      this.backdropCanvas.width !== scene.width ||
      this.backdropCanvas.height !== scene.height ||
      this.backdropSeed !== scene.seed
    ) {
      this.buildSceneBackdrop(scene);
      this.backdropSeed = scene.seed;
    }

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, scene.width, scene.height);
    ctx.drawImage(this.backdropCanvas, 0, 0);

    drawLightRays(ctx, scene);

    for (const plankton of scene.plankton) {
      ctx.fillStyle = `rgba(148, 228, 244, ${plankton.alpha})`;
      ctx.fillRect(Math.round(plankton.x), Math.round(plankton.y), 1, 1);
    }

    drawKelpLayer(ctx, scene, 'back');

    for (const swimmer of scene.swimmers) {
      if (swimmer.depth === 0) {
        drawSwimmer(ctx, scene, this.atlas, swimmer);
      }
    }

    for (const swimmer of scene.swimmers) {
      if (swimmer.depth === 1) {
        drawSwimmer(ctx, scene, this.atlas, swimmer);
      }
    }

    for (const food of scene.foods) {
      drawFood(ctx, scene, food);
    }

    drawChest(ctx, scene, this.atlas);
    drawCrab(ctx, scene, this.atlas);
    drawKelpLayer(ctx, scene, 'front');

    for (const swimmer of scene.swimmers) {
      if (swimmer.depth === 2 && swimmer.kind !== 'orca') {
        drawSwimmer(ctx, scene, this.atlas, swimmer);
      }
    }

    for (const swimmer of scene.swimmers) {
      if (swimmer.kind === 'orca') {
        drawSwimmer(ctx, scene, this.atlas, swimmer);
      }
    }

    for (const bubble of scene.bubbles) {
      drawBubble(ctx, bubble);
    }

    for (const particle of scene.particles) {
      drawParticle(ctx, particle);
    }
  }

  private presentPixel(): void {
    if (!this.context) {
      return;
    }

    this.context.imageSmoothingEnabled = false;
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.context.drawImage(this.sceneCanvas, 0, 0);
  }

  private presentAscii(): void {
    if (!this.context || !this.sceneContext || !this.grid) {
      return;
    }

    const ctx = this.context;
    const { columns, rows, cellWidth, cellHeight } = this.grid;
    const image = this.sceneContext.getImageData(0, 0, this.width, this.height);
    const pixels = image.data;

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#020b14';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const fontSize = Math.max(8, Math.min(cellWidth * 1.05, cellHeight * 0.94));
    ctx.font = `600 ${fontSize}px "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let lastColor = '';

    for (let row = 0; row < rows; row += 1) {
      const sourceY = Math.min(this.height - 1, Math.floor((row * this.height) / rows));
      const sourceYEnd = Math.min(
        this.height,
        Math.max(sourceY + 1, Math.ceil(((row + 1) * this.height) / rows)),
      );
      const centerY = row * cellHeight + cellHeight * 0.54;

      for (let column = 0; column < columns; column += 1) {
        const sourceX = Math.min(this.width - 1, Math.floor((column * this.width) / columns));
        const sourceXEnd = Math.min(
          this.width,
          Math.max(sourceX + 1, Math.ceil(((column + 1) * this.width) / columns)),
        );
        let totalR = 0;
        let totalG = 0;
        let totalB = 0;
        let count = 0;
        let brightestLum = 0;
        let brightR = 0;
        let brightG = 0;
        let brightB = 0;

        for (let y = sourceY; y < sourceYEnd; y += 1) {
          for (let x = sourceX; x < sourceXEnd; x += 1) {
            const offset = (y * this.width + x) * 4;
            const r = pixels[offset] ?? 0;
            const g = pixels[offset + 1] ?? 0;
            const b = pixels[offset + 2] ?? 0;
            totalR += r;
            totalG += g;
            totalB += b;
            count += 1;
            const lum = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 255;
            if (lum > brightestLum) {
              brightestLum = lum;
              brightR = r;
              brightG = g;
              brightB = b;
            }
          }
        }

        const averageR = totalR / count;
        const averageG = totalG / count;
        const averageB = totalB / count;
        const averageLum =
          (averageR * 0.2126 + averageG * 0.7152 + averageB * 0.0722) / 255;
        const useBright = brightestLum > averageLum * 1.55;
        const r = useBright ? brightR : averageR;
        const g = useBright ? brightG : averageG;
        const b = useBright ? brightB : averageB;
        const lum = Math.max(averageLum, brightestLum * 0.72);
        const level = Math.pow(clamp(lum * 1.68, 0, 1), 0.68);
        const charIndex = Math.min(ASCII_RAMP.length - 1, Math.max(0, Math.floor(level * ASCII_RAMP.length)));
        const glyph = ASCII_RAMP[charIndex] ?? ' ';

        if (glyph === ' ') {
          continue;
        }

        const boost = 1.34 + level * 0.46;
        const red = clamp(Math.round(r * boost + 12), 0, 255);
        const green = clamp(Math.round(g * boost + 14), 0, 255);
        const blue = clamp(Math.round(b * boost + 18), 0, 255);
        const color = `rgb(${red},${green},${blue})`;
        if (color !== lastColor) {
          ctx.fillStyle = color;
          lastColor = color;
        }

        ctx.fillText(glyph, column * cellWidth + cellWidth * 0.5, centerY);
      }
    }
  }
}
