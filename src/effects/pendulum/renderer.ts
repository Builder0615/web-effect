import type {
  Pendulum,
  PendulumPulse,
  PendulumScene,
} from './scene';

const TAU = Math.PI * 2;

export interface PendulumRenderOptions {
  readonly color: string;
  readonly staticMode?: boolean;
}

interface CanvasLikeContext {
  globalAlpha: number;
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  lineWidth: number;
  setTransform?(a: number, b: number, c: number, d: number, e: number, f: number): void;
  clearRect?(x: number, y: number, width: number, height: number): void;
  beginPath?(): void;
  arc?(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
  ): void;
  moveTo?(x: number, y: number): void;
  quadraticCurveTo?(cpx: number, cpy: number, x: number, y: number): void;
  fill?(): void;
  stroke?(): void;
  createRadialGradient?(
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number,
  ): CanvasGradient | null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function parseHexChannel(value: string): number {
  return parseInt(value.length === 1 ? `${value}${value}` : value, 16);
}

function withAlpha(color: string, alpha: number): string {
  const safeAlpha = clamp(alpha, 0, 1);
  const value = color.trim();
  const shortHex = /^#([\da-f]{3,4})$/i.exec(value);
  if (shortHex?.[1]) {
    const hex = shortHex[1];
    const red = parseHexChannel(hex[0] ?? '0');
    const green = parseHexChannel(hex[1] ?? '0');
    const blue = parseHexChannel(hex[2] ?? '0');
    return `rgba(${red}, ${green}, ${blue}, ${safeAlpha})`;
  }
  const longHex = /^#([\da-f]{6,8})$/i.exec(value);
  if (longHex?.[1]) {
    const hex = longHex[1];
    const red = parseHexChannel(hex.slice(0, 2));
    const green = parseHexChannel(hex.slice(2, 4));
    const blue = parseHexChannel(hex.slice(4, 6));
    return `rgba(${red}, ${green}, ${blue}, ${safeAlpha})`;
  }
  const rgb = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(value);
  if (rgb?.[1] && rgb[2] && rgb[3]) {
    return `rgba(${rgb[1]}, ${rgb[2]}, ${rgb[3]}, ${safeAlpha})`;
  }
  return color;
}

function supportsAlpha(color: string): boolean {
  const value = color.trim();
  return (
    /^#([\da-f]{3,4}|[\da-f]{6,8})$/i.test(value) ||
    /^rgba?\(\s*[\d.]+[,\s]+[\d.]+[,\s]+[\d.]+/i.test(value)
  );
}

function hasDrawingPrimitives(ctx: CanvasLikeContext): boolean {
  return (
    typeof ctx.setTransform === 'function' &&
    typeof ctx.clearRect === 'function' &&
    typeof ctx.beginPath === 'function' &&
    typeof ctx.arc === 'function' &&
    typeof ctx.fill === 'function' &&
    typeof ctx.stroke === 'function'
  );
}

function drawArc(
  ctx: CanvasLikeContext,
  x: number,
  y: number,
  radius: number,
  startAngle: number,
  endAngle: number,
): void {
  if (radius <= 0.05 || !ctx.arc) {
    return;
  }
  ctx.arc(x, y, radius, startAngle, endAngle);
}

function drawQuadraticStroke(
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
  if (
    alpha <= 0.001 ||
    !ctx.beginPath ||
    !ctx.moveTo ||
    !ctx.quadraticCurveTo ||
    !ctx.stroke
  ) {
    return;
  }
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.5, width);
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.quadraticCurveTo(controlX, controlY, endX, endY);
  ctx.stroke();
}

function createRadial(
  ctx: CanvasLikeContext,
  x0: number,
  y0: number,
  r0: number,
  x1: number,
  y1: number,
  r1: number,
): CanvasGradient | null {
  if (typeof ctx.createRadialGradient !== 'function') {
    return null;
  }
  return ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
}

function drawPulse(
  ctx: CanvasLikeContext,
  pulse: PendulumPulse,
  color: string,
): void {
  if (
    pulse.radius <= 0.5 ||
    pulse.intensity <= 0.002 ||
    !ctx.beginPath ||
    !ctx.arc ||
    !ctx.stroke
  ) {
    return;
  }

  const intensity = clamp(pulse.intensity, 0, 3);
  const alpha = clamp(intensity * 0.145, 0, 0.42);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';

  ctx.globalAlpha = alpha;
  ctx.lineWidth = clamp(0.8 + intensity * 0.48, 0.8, 2.4);
  ctx.beginPath();
  ctx.arc(pulse.x, pulse.y, pulse.radius, 0, TAU);
  ctx.stroke();

  ctx.globalAlpha = alpha * 0.62;
  ctx.lineWidth = 0.75;
  for (let segment = 0; segment < 3; segment += 1) {
    const start = pulse.phase + segment * 2.094 + pulse.age * 0.22;
    const span = 0.62 + ((segment + Math.floor(pulse.phase * 10)) % 3) * 0.16;
    ctx.beginPath();
    ctx.arc(pulse.x, pulse.y, pulse.radius * 0.76, start, start + span);
    ctx.stroke();
  }

  const echoRadius = pulse.radius * 0.43;
  if (echoRadius > 2) {
    ctx.globalAlpha = alpha * 0.4;
    ctx.beginPath();
    ctx.arc(pulse.x, pulse.y, echoRadius, 0, TAU);
    ctx.stroke();
  }

  if (ctx.fill) {
    const originRadius = clamp(pulse.radius * 0.035, 1.2, 5.5);
    ctx.globalAlpha = alpha * 0.8;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(pulse.x, pulse.y, originRadius, 0, TAU);
    ctx.fill();
  }
}

function drawPointerRipples(
  ctx: CanvasLikeContext,
  scene: PendulumScene,
  color: string,
): void {
  if (
    !scene.pointer.active ||
    scene.pointerStrength <= 0 ||
    !ctx.beginPath ||
    !ctx.arc ||
    !ctx.stroke
  ) {
    return;
  }
  const speed = Math.hypot(scene.pointer.vx, scene.pointer.vy);
  if (!scene.pointer.dragging && speed < 18) {
    return;
  }

  const activity = clamp(
    (scene.pointer.dragging ? 0.42 : 0) + speed / 1_800,
    0,
    1,
  );
  const baseRadius = clamp(scene.pointerRadius * 0.2, 18, 70);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';

  for (let ring = 0; ring < 3; ring += 1) {
    const radius = baseRadius * (0.56 + ring * 0.38);
    ctx.globalAlpha =
      activity * scene.pointerStrength * (0.095 - ring * 0.018);
    ctx.lineWidth = Math.max(0.55, 1.2 - ring * 0.2);
    for (let segment = 0; segment < 2; segment += 1) {
      const start =
        scene.time * (1.4 + ring * 0.38) +
        ring * 1.08 +
        segment * Math.PI +
        Math.atan2(scene.pointer.vy, scene.pointer.vx);
      ctx.beginPath();
      ctx.arc(scene.pointer.x, scene.pointer.y, radius, start, start + 0.82);
      ctx.stroke();
    }
  }
}

function drawSuspensionRail(
  ctx: CanvasLikeContext,
  scene: PendulumScene,
  color: string,
  staticMode: boolean,
): void {
  const pendulums = scene.pendulums;
  if (pendulums.length === 0 || !ctx.beginPath || !ctx.arc || !ctx.stroke) {
    return;
  }

  const first = pendulums[0];
  if (!first) {
    return;
  }

  for (let index = 0; index < pendulums.length - 1; index += 1) {
    const current = pendulums[index];
    const next = pendulums[index + 1];
    if (!current || !next) {
      continue;
    }
    const middleX = (current.anchorX + next.anchorX) / 2;
    const sag = staticMode ? 4.5 : 4.5 + Math.sin(scene.time * 0.72 + index * 0.45) * 1.2;
    const middleY = (current.anchorY + next.anchorY) / 2 + sag;
    drawQuadraticStroke(
      ctx,
      current.anchorX,
      current.anchorY,
      middleX,
      middleY,
      next.anchorX,
      next.anchorY,
      color,
      3.2,
      0.055,
    );
    drawQuadraticStroke(
      ctx,
      current.anchorX,
      current.anchorY,
      middleX,
      middleY,
      next.anchorX,
      next.anchorY,
      color,
      0.72,
      0.3,
    );
  }

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  for (const pendulum of pendulums) {
    const pivotRadius = clamp(pendulum.radius * 0.32, 2.2, 4.8);
    ctx.globalAlpha = 0.52;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(pendulum.anchorX, pendulum.anchorY, pivotRadius, 0, TAU);
    ctx.stroke();
    if (ctx.fill) {
      ctx.globalAlpha = 0.58;
      ctx.beginPath();
      ctx.arc(
        pendulum.anchorX,
        pendulum.anchorY,
        Math.max(0.8, pivotRadius * 0.28),
        0,
        TAU,
      );
      ctx.fill();
    }
  }
}

function drawMotionArcs(
  ctx: CanvasLikeContext,
  pendulum: Pendulum,
  color: string,
  staticMode: boolean,
): void {
  if (!ctx.beginPath || !ctx.arc || !ctx.stroke) {
    return;
  }
  const radius = pendulum.length;
  const extent = Math.max(0.12, pendulum.maxAngle * (staticMode ? 0.94 : 0.88));
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.globalAlpha = staticMode
    ? 0.055 + pendulum.depth * 0.018
    : 0.04 + pendulum.energy * 0.035;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.arc(
    pendulum.anchorX,
    pendulum.anchorY,
    radius,
    Math.PI / 2 - extent,
    Math.PI / 2 + extent,
  );
  ctx.stroke();

  if (!staticMode && pendulum.energy > 0.08) {
    ctx.globalAlpha = pendulum.energy * 0.05;
    ctx.beginPath();
    ctx.arc(
      pendulum.anchorX,
      pendulum.anchorY,
      radius * 0.985,
      Math.PI / 2 - extent * 0.66,
      Math.PI / 2 + extent * 0.66,
    );
    ctx.stroke();
  }
}

function drawRod(
  ctx: CanvasLikeContext,
  pendulum: Pendulum,
  color: string,
  compact: boolean,
): void {
  const deltaX = pendulum.bobX - pendulum.anchorX;
  const deltaY = pendulum.bobY - pendulum.anchorY;
  const length = Math.max(1, Math.hypot(deltaX, deltaY));
  const bend = clamp(pendulum.velocity * pendulum.length * 0.011, -7, 7);
  const perpendicularX = -deltaY / length;
  const perpendicularY = deltaX / length;
  const controlX = pendulum.anchorX + deltaX * 0.52 + perpendicularX * bend;
  const controlY = pendulum.anchorY + deltaY * 0.52 + perpendicularY * bend;
  const energy = pendulum.energy;
  const widthScale = compact ? 0.88 : 1;

  drawQuadraticStroke(
    ctx,
    pendulum.anchorX + 1.4,
    pendulum.anchorY + 1.8,
    controlX + 1.4,
    controlY + 1.8,
    pendulum.bobX + 1.4,
    pendulum.bobY + 1.8,
    color,
    (2.2 + energy * 0.4) * widthScale,
    0.045 + pendulum.depth * 0.015,
  );
  drawQuadraticStroke(
    ctx,
    pendulum.anchorX,
    pendulum.anchorY,
    controlX,
    controlY,
    pendulum.bobX,
    pendulum.bobY,
    color,
    (2.1 + energy * 0.7) * widthScale,
    0.06,
  );
  drawQuadraticStroke(
    ctx,
    pendulum.anchorX,
    pendulum.anchorY,
    controlX,
    controlY,
    pendulum.bobX,
    pendulum.bobY,
    color,
    (0.72 + energy * 0.28) * widthScale,
    0.38 + pendulum.depth * 0.24 + energy * 0.15,
  );
}

function drawGhosts(
  ctx: CanvasLikeContext,
  pendulum: Pendulum,
  color: string,
): void {
  if (
    Math.abs(pendulum.velocity) < 0.06 ||
    !ctx.beginPath ||
    !ctx.arc ||
    !ctx.fill
  ) {
    return;
  }

  ctx.fillStyle = color;
  for (let echo = 0; echo < 2; echo += 1) {
    const backward = pendulum.velocity * (0.055 + echo * 0.052);
    const echoAngle = clamp(
      pendulum.angle - backward,
      -pendulum.maxAngle * 1.06,
      pendulum.maxAngle * 1.06,
    );
    const x = pendulum.anchorX + Math.sin(echoAngle) * pendulum.length;
    const y = pendulum.anchorY + Math.cos(echoAngle) * pendulum.length;
    const radius = pendulum.radius * (0.77 - echo * 0.14);
    ctx.globalAlpha = (echo === 0 ? 0.075 : 0.04) * pendulum.depth;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
  }
}

function drawBob(
  ctx: CanvasLikeContext,
  pendulum: Pendulum,
  color: string,
  staticMode: boolean,
): void {
  if (!ctx.beginPath || !ctx.arc || !ctx.stroke) {
    return;
  }
  const stretch = staticMode ? 0 : pendulum.energy * 0.085;
  const radius = pendulum.radius * (1 + stretch);
  const opacity = clamp(0.76 + pendulum.depth * 0.2, 0, 1);

  const halo = supportsAlpha(color)
    ? createRadial(
        ctx,
        pendulum.bobX + 1.5,
        pendulum.bobY + 2.2,
        0,
        pendulum.bobX + 1.5,
        pendulum.bobY + 2.2,
        radius * 2.55,
      )
    : null;
  if (halo && typeof halo.addColorStop === 'function') {
    halo.addColorStop(0, withAlpha(color, 0.16 * opacity));
    halo.addColorStop(0.42, withAlpha(color, 0.07 * opacity));
    halo.addColorStop(0.78, withAlpha(color, 0.018));
    halo.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = halo;
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(
      pendulum.bobX + 1.5,
      pendulum.bobY + 2.2,
      radius * 2.55,
      0,
      TAU,
    );
    if (ctx.fill) {
      ctx.fill();
    }
  }

  ctx.strokeStyle = color;
  ctx.globalAlpha = (0.22 + pendulum.depth * 0.14) * opacity;
  ctx.lineWidth = clamp(0.72 + pendulum.depth * 0.28, 0.72, 1.05);
  ctx.beginPath();
  ctx.arc(pendulum.bobX, pendulum.bobY, radius + clamp(radius * 0.14, 1.1, 2.1), 0, TAU);
  ctx.stroke();

  const ink = createRadial(
    ctx,
    pendulum.bobX - radius * 0.34,
    pendulum.bobY - radius * 0.38,
    radius * 0.08,
    pendulum.bobX + radius * 0.08,
    pendulum.bobY + radius * 0.1,
    radius * 1.08,
  );
  if (ink && typeof ink.addColorStop === 'function') {
    ink.addColorStop(0, color);
    ink.addColorStop(0.5, color);
    ink.addColorStop(0.82, withAlpha(color, 0.94));
    ink.addColorStop(1, withAlpha(color, 0.76));
    ctx.fillStyle = ink;
    ctx.globalAlpha = opacity;
  } else if (ctx.fill) {
    ctx.fillStyle = color;
    ctx.globalAlpha = opacity;
  }
  ctx.beginPath();
  ctx.arc(pendulum.bobX, pendulum.bobY, radius, 0, TAU);
  if (ctx.fill) {
    ctx.fill();
  }

  ctx.globalAlpha = (0.2 + pendulum.depth * 0.12) * opacity;
  ctx.strokeStyle = withAlpha(color, 0.65);
  ctx.lineWidth = clamp(radius * 0.075, 0.55, 1);
  ctx.beginPath();
  ctx.arc(pendulum.bobX, pendulum.bobY, radius * 0.64, 0, TAU);
  ctx.stroke();

  const highlightPhase = (pendulum.seed % 31) * 0.035;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.globalAlpha = (0.3 + pendulum.depth * 0.32) * opacity;
  ctx.lineWidth = clamp(radius * 0.12, 0.62, 1.32);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(
    pendulum.bobX,
    pendulum.bobY,
    radius * 0.58,
    3.72 + highlightPhase,
    4.48 + highlightPhase,
  );
  ctx.stroke();
}

function drawPendulum(
  ctx: CanvasLikeContext,
  scene: PendulumScene,
  pendulum: Pendulum,
  color: string,
  staticMode: boolean,
): void {
  drawMotionArcs(ctx, pendulum, color, staticMode);
  if (!staticMode) {
    drawGhosts(ctx, pendulum, color);
  }
  drawRod(ctx, pendulum, color, scene.layout.compact);
  drawBob(ctx, pendulum, color, staticMode);
}

export class PendulumRenderer {
  readonly canvas: HTMLCanvasElement;

  private readonly context: CanvasLikeContext | null;
  private width = 0;
  private height = 0;
  private pixelRatio = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.context =
      (canvas.getContext('2d') as CanvasLikeContext | null) ?? null;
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

  render(scene: PendulumScene, options: PendulumRenderOptions): void {
    if (!this.context || !hasDrawingPrimitives(this.context)) {
      return;
    }

    const ctx = this.context;
    const color = options.color;
    const staticMode = Boolean(options.staticMode);
    const setTransform = ctx.setTransform;
    const clearRect = ctx.clearRect;
    if (!setTransform || !clearRect) {
      return;
    }

    setTransform.call(ctx, this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    clearRect.call(ctx, 0, 0, this.width, this.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;

    for (const pulse of scene.pulses) {
      drawPulse(ctx, pulse, color);
    }
    if (!staticMode) {
      drawPointerRipples(ctx, scene, color);
    }
    drawSuspensionRail(ctx, scene, color, staticMode);

    const ordered = staticMode
      ? scene.pendulums
      : [...scene.pendulums].sort((left, right) => {
          const depthDelta = right.depth - left.depth;
          return Math.abs(depthDelta) > 0.0001 ? depthDelta : left.index - right.index;
        });
    for (const pendulum of ordered) {
      drawPendulum(ctx, scene, pendulum, color, staticMode);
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
