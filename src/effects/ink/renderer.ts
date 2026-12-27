import type { InkBloom, InkMark, InkRing, InkScene } from './scene';

const TAU = Math.PI * 2;

export interface InkRenderOptions {
  readonly color: string;
}

interface CanvasLikeContext {
  globalAlpha: number;
  globalCompositeOperation: GlobalCompositeOperation;
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  lineWidth: number;
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  createRadialGradient(
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number,
  ): CanvasGradient;
  beginPath(): void;
  arc(x: number, y: number, radius: number, startAngle: number, endAngle: number): void;
  moveTo(x: number, y: number): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  fill(): void;
  stroke(): void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function easeOutCubic(value: number): number {
  const clamped = clamp(value, 0, 1);
  return 1 - (1 - clamped) ** 3;
}

function drawSoftWash(
  ctx: CanvasLikeContext,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number,
): void {
  if (radius <= 0.25 || alpha <= 0.002) {
    return;
  }

  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(0.42, color);
  gradient.addColorStop(0.76, color);
  gradient.addColorStop(1, 'transparent');

  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}

function drawInkCurve(
  ctx: CanvasLikeContext,
  startX: number,
  startY: number,
  controlX: number,
  controlY: number,
  endX: number,
  endY: number,
  color: string,
  width: number,
  alpha: number,
): void {
  if (alpha <= 0.002) {
    return;
  }

  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.55, width);
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.quadraticCurveTo(controlX, controlY, endX, endY);
  ctx.stroke();
}

function drawRing(ctx: CanvasLikeContext, ring: InkRing, color: string): void {
  const progress = clamp(1 - ring.life / Math.max(0.001, ring.maxLife), 0, 1);
  const radius = ring.maxRadius * (1 - (1 - progress) ** 2.6);
  const fade = (1 - progress) ** 1.45 * clamp(ring.strength, 0, 2);
  if (radius <= 1 || fade <= 0.002) {
    return;
  }

  ctx.strokeStyle = color;
  ctx.lineCap = 'round';

  ctx.globalAlpha = clamp(fade * 0.09, 0, 1);
  ctx.lineWidth = Math.max(2.2, radius * 0.055);
  ctx.beginPath();
  ctx.arc(ring.x, ring.y, radius, 0, TAU);
  ctx.stroke();

  ctx.globalAlpha = clamp(fade * 0.18, 0, 1);
  ctx.lineWidth = Math.max(1, radius * 0.018);
  ctx.beginPath();
  ctx.arc(ring.x, ring.y, radius * 0.9, 0, TAU);
  ctx.stroke();

  ctx.globalAlpha = clamp(fade * 0.12, 0, 1);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(ring.x, ring.y, radius * 0.74, 0, TAU);
  ctx.stroke();

  for (let index = 0; index < 3; index += 1) {
    const start = ring.seed * 0.01 + index * 2.14 + progress * 0.75;
    const sweep = 0.38 + ((ring.seed + index * 37) % 10) * 0.035;
    ctx.globalAlpha = clamp(fade * (0.14 - index * 0.025), 0, 1);
    ctx.lineWidth = Math.max(0.7, radius * 0.012);
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, radius * (0.98 - index * 0.08), start, start + sweep);
    ctx.stroke();
  }
}

function drawMark(ctx: CanvasLikeContext, mark: InkMark, color: string): void {
  const progress = clamp(mark.age / Math.max(0.001, mark.life), 0, 1);
  const fadeIn = clamp(mark.age / 0.18, 0, 1);
  const fadeOut = (1 - progress) ** 1.3;
  const alpha = mark.opacity * fadeIn * fadeOut;
  if (alpha <= 0.002) {
    return;
  }

  const expansion = easeOutCubic(clamp(mark.age / 0.58, 0, 1));
  const radius =
    Math.max(0.55, mark.radius * (0.72 + expansion * 0.28) * (0.86 + mark.spread * 0.24 + progress * 0.28));

  const tailFactor = clamp(1 - progress * 0.78, 0.16, 1);
  const tailLength = mark.tailLength * (0.4 + expansion * 0.6) * tailFactor;
  if (tailLength > 1.2) {
    const cos = Math.cos(mark.angle);
    const sin = Math.sin(mark.angle);
    const endX = mark.x - cos * tailLength;
    const endY = mark.y - sin * tailLength;
    const curl = Math.sin(mark.phase + mark.age * 1.35) * tailLength * 0.28;
    const controlX = mark.x - cos * tailLength * 0.5 - sin * curl;
    const controlY = mark.y - sin * tailLength * 0.5 + cos * curl;

    drawInkCurve(
      ctx,
      mark.x,
      mark.y,
      controlX,
      controlY,
      endX,
      endY,
      color,
      radius * 1.95,
      alpha * 0.075,
    );
    drawInkCurve(
      ctx,
      mark.x,
      mark.y,
      controlX,
      controlY,
      endX,
      endY,
      color,
      Math.max(0.65, radius * 0.58),
      alpha * 0.2,
    );
  }

  drawSoftWash(ctx, mark.x, mark.y, radius * 2.55, color, alpha * 0.13);
  drawSoftWash(ctx, mark.x, mark.y, radius * 1.5, color, alpha * 0.24);
  drawSoftWash(ctx, mark.x, mark.y, radius * 0.55, color, alpha * 0.18);

  for (const satellite of mark.satellites) {
    const angle = mark.angle + satellite.angle + progress * 0.22;
    const distance = satellite.distance * radius * (0.88 + progress * 0.28);
    const x = mark.x + Math.cos(angle) * distance;
    const y = mark.y + Math.sin(angle) * distance;
    const satelliteRadius = Math.max(0.45, radius * satellite.radius * (1 + progress * 0.24));
    drawSoftWash(ctx, x, y, satelliteRadius * 2.15, color, alpha * 0.2);
    drawSoftWash(ctx, x, y, satelliteRadius, color, alpha * 0.27);
  }
}

function drawBloom(
  ctx: CanvasLikeContext,
  bloom: InkBloom,
  time: number,
  color: string,
): void {
  const progress = clamp(bloom.age / Math.max(0.001, bloom.life), 0, 1);
  const expansion = easeOutCubic(clamp(bloom.age / Math.max(0.08, bloom.expandDuration), 0, 1));
  const fadeIn = clamp(bloom.age / 0.3, 0, 1);
  const fadeOut =
    progress <= 0.54 ? 1 : (1 - (progress - 0.54) / 0.46) ** 1.35;
  const opacity = bloom.opacity * fadeIn * fadeOut;
  if (opacity <= 0.002 || expansion <= 0.002) {
    return;
  }

  const radius = Math.max(1, bloom.baseRadius * expansion);
  drawSoftWash(ctx, bloom.x, bloom.y, radius * 2.3, color, opacity * 0.045);

  const veins: Array<{ x: number; y: number; angle: number; strength: number }> = [];
  for (let index = 0; index < bloom.lobes.length; index += 1) {
    const lobe = bloom.lobes[index];
    if (!lobe) {
      continue;
    }
    const sway =
      Math.sin(time * (0.44 + lobe.density * 0.2) + lobe.phase) * lobe.drift;
    const angle = bloom.rotation + lobe.angle + sway;
    const distance = radius * lobe.distance * (0.86 + expansion * 0.14);
    const x = bloom.x + Math.cos(angle) * distance;
    const y = bloom.y + Math.sin(angle) * distance;
    const breath = 1 + Math.sin(time * 0.52 + lobe.phase) * 0.055;
    const lobeRadius = radius * lobe.radius * breath;
    const lobeOpacity = opacity * lobe.density;

    drawSoftWash(ctx, x, y, lobeRadius * 1.68, color, lobeOpacity * 0.052);
    drawSoftWash(ctx, x, y, lobeRadius * 1.1, color, lobeOpacity * 0.088);
    drawSoftWash(ctx, x, y, lobeRadius * 0.56, color, lobeOpacity * 0.055);

    if (index % 2 === 0) {
      veins.push({ x, y, angle, strength: lobe.density });
    }
  }

  drawSoftWash(ctx, bloom.x, bloom.y, radius * 0.82, color, opacity * 0.13);
  drawSoftWash(ctx, bloom.x, bloom.y, radius * 0.43, color, opacity * 0.12);

  for (let index = 0; index < Math.min(6, veins.length); index += 1) {
    const vein = veins[index];
    if (!vein) {
      continue;
    }
    const endX = bloom.x + (vein.x - bloom.x) * 0.86;
    const endY = bloom.y + (vein.y - bloom.y) * 0.86;
    const dx = endX - bloom.x;
    const dy = endY - bloom.y;
    const curl =
      Math.sin(bloom.seed * 0.013 + index * 1.7 + bloom.age * 0.34) * radius * 0.14;
    const controlX = bloom.x + dx * 0.52 - (dy / Math.max(1, radius)) * curl;
    const controlY = bloom.y + dy * 0.52 + (dx / Math.max(1, radius)) * curl;

    drawInkCurve(
      ctx,
      bloom.x + dx * 0.08,
      bloom.y + dy * 0.08,
      controlX,
      controlY,
      endX,
      endY,
      color,
      Math.max(0.8, radius * 0.022),
      opacity * 0.11 * vein.strength,
    );
    drawInkCurve(
      ctx,
      bloom.x + dx * 0.18,
      bloom.y + dy * 0.18,
      controlX,
      controlY,
      bloom.x + dx * 0.72,
      bloom.y + dy * 0.72,
      color,
      Math.max(0.55, radius * 0.011),
      opacity * 0.15 * vein.strength,
    );
  }

  for (let index = 0; index < 4; index += 1) {
    const angle =
      bloom.rotation * 0.7 + bloom.seed * 0.001 + index * 1.57 + bloom.age * 0.08;
    const innerLength = radius * (0.18 + ((bloom.seed + index * 19) % 7) * 0.022);
    const startX = bloom.x + Math.cos(angle + 0.6) * radius * 0.06;
    const startY = bloom.y + Math.sin(angle + 0.6) * radius * 0.06;
    const bend = angle + 0.48;
    drawInkCurve(
      ctx,
      startX,
      startY,
      bloom.x + Math.cos(bend) * innerLength * 0.6,
      bloom.y + Math.sin(bend) * innerLength * 0.6,
      bloom.x + Math.cos(angle) * innerLength,
      bloom.y + Math.sin(angle) * innerLength,
      color,
      Math.max(0.6, radius * 0.013),
      opacity * 0.16,
    );
  }
}

export class InkRenderer {
  readonly canvas: HTMLCanvasElement;

  private readonly context: CanvasLikeContext | null;
  private width = 0;
  private height = 0;
  private pixelRatio = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d') as unknown as CanvasLikeContext | null;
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

  render(scene: InkScene, options: InkRenderOptions): void {
    if (!this.context || this.width <= 0 || this.height <= 0) {
      return;
    }

    const ctx = this.context;
    const color = options.color;

    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const mark of scene.marks) {
      drawMark(ctx, mark, color);
    }
    for (const ring of scene.rings) {
      drawRing(ctx, ring, color);
    }
    for (const bloom of scene.blooms) {
      drawBloom(ctx, bloom, scene.time, color);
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
