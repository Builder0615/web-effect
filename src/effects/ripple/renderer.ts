import type { Ripple, RippleScene, SplashBead } from './scene';

const TAU = Math.PI * 2;

export interface RippleRenderOptions {
  readonly color: string;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function drawRipple(
  ctx: CanvasRenderingContext2D,
  ripple: Ripple,
  color: string,
): void {
  const progress = clamp(ripple.age / Math.max(0.001, ripple.life), 0, 1);
  if (progress >= 1) {
    return;
  }

  const strength = clamp(ripple.strength, 0, 2.5);
  const isWake = ripple.kind === 'wake';
  const expand = 1 - Math.pow(1 - progress, 2.35);
  const fade = Math.pow(1 - progress, 1.08);
  const outerRadius = ripple.radius * expand;

  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  if (!isWake && outerRadius > 1) {
    const sheen = ctx.createRadialGradient(
      ripple.x,
      ripple.y,
      outerRadius * 0.08,
      ripple.x,
      ripple.y,
      outerRadius,
    );
    sheen.addColorStop(0, color);
    sheen.addColorStop(0.58, color);
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = Math.min(0.075, 0.052 * fade * Math.min(1.6, strength));
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(ripple.x, ripple.y, outerRadius, 0, TAU);
    ctx.fill();
    ctx.fillStyle = color;
  }

  if (progress < 0.28) {
    const impact = 1 - progress / 0.28;
    ctx.globalAlpha = impact * (isWake ? 0.36 : 0.56) * Math.min(1.4, strength);
    ctx.beginPath();
    ctx.arc(
      ripple.x,
      ripple.y,
      Math.max(0.65, (isWake ? 1.3 : 2.8) * Math.min(1.3, strength) * (0.45 + impact * 0.55)),
      0,
      TAU,
    );
    ctx.fill();
  }

  for (let ring = 0; ring < ripple.rings; ring += 1) {
    const delay = ring * 0.065;
    const local = (progress - delay) / Math.max(0.001, 1 - delay);
    if (local <= 0) {
      continue;
    }

    const localProgress = clamp(local, 0, 1);
    const localExpand = 1 - Math.pow(1 - localProgress, 2.35);
    const radius = Math.max(0.5, ripple.radius * localExpand * (1 - ring * 0.095));
    const ringFade = Math.pow(1 - localProgress, 0.9);
    const alpha =
      ringFade *
      fade *
      strength *
      (isWake ? 0.5 : 0.88) *
      (1 - ring * 0.085);
    if (alpha <= 0.004) {
      continue;
    }

    const lineWidth = Math.max(
      0.75,
      (isWake ? 1.05 : 1.35) * (1 - ring * 0.07) * (0.82 + 0.34 * (1 - progress)),
    );

    ctx.lineWidth = lineWidth;
    ctx.globalAlpha = Math.min(0.95, alpha);
    ctx.beginPath();
    ctx.arc(ripple.x, ripple.y, radius, 0, TAU);
    ctx.stroke();

    ctx.lineWidth = Math.max(0.65, lineWidth * 0.72);
    ctx.globalAlpha = Math.min(0.48, alpha * 0.34);
    ctx.beginPath();
    ctx.arc(
      ripple.x + Math.cos(ripple.phase) * 0.7,
      ripple.y + Math.sin(ripple.phase) * 0.7,
      radius,
      0,
      TAU,
    );
    ctx.stroke();

    ctx.lineWidth = Math.max(0.78, lineWidth * 0.8);
    ctx.globalAlpha = Math.min(1, alpha * 1.08);
    const upperStart = ripple.phase - 2.46;
    const lowerStart = ripple.phase + 0.58;
    ctx.beginPath();
    ctx.arc(ripple.x, ripple.y, radius, upperStart, upperStart + 0.74);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ripple.x, ripple.y, radius, lowerStart, lowerStart + 0.46);
    ctx.stroke();
  }
}

function drawSplashBeam(
  ctx: CanvasRenderingContext2D,
  bead: SplashBead,
  color: string,
): void {
  const progress = clamp(bead.age / Math.max(0.001, bead.life), 0, 1);
  if (progress >= 1) {
    return;
  }

  const fade = Math.pow(1 - progress, 1.2);
  const radius = Math.max(0.45, bead.radius * (1 - progress * 0.52));

  ctx.fillStyle = color;
  ctx.globalAlpha = Math.min(0.96, fade * 0.86);
  ctx.beginPath();
  ctx.arc(bead.x, bead.y, radius, 0, TAU);
  ctx.fill();

  ctx.globalAlpha = Math.min(0.42, fade * 0.34);
  ctx.beginPath();
  ctx.arc(
    bead.x - bead.vx * 0.026,
    bead.y - bead.vy * 0.026,
    Math.max(0.4, radius * 0.78),
    0,
    TAU,
  );
  ctx.fill();
}

export class RippleRenderer {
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

  render(scene: RippleScene, options: RippleRenderOptions): void {
    if (!this.context || this.width <= 0 || this.height <= 0) {
      return;
    }

    const ctx = this.context;
    const color = options.color;

    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.fillStyle = color;

    for (const ripple of scene.ripples) {
      drawRipple(ctx, ripple, color);
    }
    for (const bead of scene.splashes) {
      drawSplashBeam(ctx, bead, color);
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
