import type { SnowScene, Snowflake } from './scene';

const TAU = Math.PI * 2;

export interface SnowRenderOptions {
  readonly color: string;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function drawCrystal(
  ctx: CanvasRenderingContext2D,
  flake: Snowflake,
  color: string,
): void {
  const { radius, x, y, rotation } = flake;
  const armLength = radius * 1.18;
  const branchLength = radius * 0.38;
  const branchStart = radius * 0.62;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(0.65, radius * 0.18);
  ctx.beginPath();

  for (let arm = 0; arm < 6; arm += 1) {
    const angle = (arm * Math.PI) / 3;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    ctx.moveTo(0, 0);
    ctx.lineTo(cos * armLength, sin * armLength);

    if (radius >= 2.5) {
      for (const branchAngle of [-0.72, 0.72]) {
        const branchDirection = angle + branchAngle;
        const branchX = cos * branchStart + Math.cos(branchDirection) * branchLength;
        const branchY = sin * branchStart + Math.sin(branchDirection) * branchLength;
        ctx.moveTo(cos * branchStart, sin * branchStart);
        ctx.lineTo(branchX, branchY);
      }
    }
  }
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.55, radius * 0.26), 0, TAU);
  ctx.fill();
  ctx.restore();
}

export class SnowRenderer {
  readonly canvas: HTMLCanvasElement;

  private readonly context: CanvasRenderingContext2D | null;
  private width = 0;
  private height = 0;
  private pixelRatio = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
  }

  resize(width: number, height: number, pixelRatio: number): void {
    const safeWidth = Math.max(1, Math.round(width));
    const safeHeight = Math.max(1, Math.round(height));
    const safeRatio = Number.isFinite(pixelRatio) ? clamp(pixelRatio, 1, 2) : 1;
    const backingWidth = Math.max(1, Math.round(safeWidth * safeRatio));
    const backingHeight = Math.max(1, Math.round(safeHeight * safeRatio));

    this.width = safeWidth;
    this.height = safeHeight;
    this.pixelRatio = safeRatio;

    if (this.canvas.width !== backingWidth) {
      this.canvas.width = backingWidth;
    }
    if (this.canvas.height !== backingHeight) {
      this.canvas.height = backingHeight;
    }
  }

  render(scene: SnowScene, options: SnowRenderOptions): void {
    if (!this.context || this.width <= 0 || this.height <= 0) {
      return;
    }

    const ctx = this.context;
    const color = options.color;

    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.lineCap = 'round';
    ctx.strokeStyle = color;
    ctx.fillStyle = color;

    for (const ring of scene.rings) {
      const progress = clamp(1 - ring.life / ring.maxLife, 0, 1);
      const eased = 1 - (1 - progress) ** 3;
      ctx.globalAlpha = (1 - progress) * 0.32;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, Math.max(0.5, ring.maxRadius * eased), 0, TAU);
      ctx.stroke();
    }

    for (const flake of scene.flakes) {
      ctx.globalAlpha = clamp(flake.opacity, 0, 1);
      if (flake.shape === 'crystal') {
        drawCrystal(ctx, flake, color);
      } else {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, Math.max(0.4, flake.radius), 0, TAU);
        ctx.fill();
      }
    }

    ctx.globalAlpha = 1;
  }

  destroy(): void {
    this.canvas.width = 0;
    this.canvas.height = 0;
    this.width = 0;
    this.height = 0;
  }
}
