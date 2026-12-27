import type {
  KaleidoscopeBloom,
  KaleidoscopePoint,
  KaleidoscopeScene,
  KaleidoscopeStroke,
} from './scene';

const TAU = Math.PI * 2;

export interface KaleidoscopeRenderOptions {
  readonly color: string;
}

interface TransformedPoint {
  readonly x: number;
  readonly y: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function easeOutCubic(value: number): number {
  const clamped = clamp(value, 0, 1);
  return 1 - (1 - clamped) ** 3;
}

function transformPoint(
  scene: KaleidoscopeScene,
  x: number,
  y: number,
  rotation: number,
  reflected: boolean,
): TransformedPoint {
  const centerX = scene.width / 2;
  const centerY = scene.height / 2;
  const localX = x - centerX;
  const reflectedY = reflected ? -(y - centerY) : y - centerY;
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  return {
    x: centerX + localX * cos - reflectedY * sin,
    y: centerY + localX * sin + reflectedY * cos,
  };
}

function getStrokeAlpha(stroke: KaleidoscopeStroke): number {
  const progress = clamp(stroke.age / Math.max(0.001, stroke.life), 0, 1);
  const fadeOut = (1 - progress) ** 1.38;
  const fadeIn =
    stroke.kind === 'pointer'
      ? 0.48 + 0.52 * clamp(stroke.age / 0.12, 0, 1)
      : 0.16 + 0.84 * clamp(stroke.age / 0.58, 0, 1);
  return stroke.opacity * fadeIn * fadeOut;
}

function getAveragePressure(points: readonly KaleidoscopePoint[]): number {
  let total = 0;
  for (const point of points) {
    total += point.pressure;
  }
  return total / Math.max(1, points.length);
}

function traceStrokePath(
  ctx: CanvasRenderingContext2D,
  scene: KaleidoscopeScene,
  stroke: KaleidoscopeStroke,
  rotation: number,
  reflected: boolean,
): void {
  const points = stroke.points;
  const first = points[0];
  if (!first) {
    return;
  }

  if (points.length === 1) {
    const point = transformPoint(scene, first.x, first.y, rotation, reflected);
    ctx.moveTo(point.x + 0.1, point.y);
    ctx.arc(point.x, point.y, 0.1, 0, TAU);
    return;
  }

  const start = transformPoint(scene, first.x, first.y, rotation, reflected);
  ctx.moveTo(start.x, start.y);

  for (let index = 1; index < points.length - 1; index += 1) {
    const control = points[index];
    const next = points[index + 1];
    if (!control || !next) {
      continue;
    }
    const transformedControl = transformPoint(
      scene,
      control.x,
      control.y,
      rotation,
      reflected,
    );
    const midpoint = transformPoint(
      scene,
      (control.x + next.x) / 2,
      (control.y + next.y) / 2,
      rotation,
      reflected,
    );
    ctx.quadraticCurveTo(
      transformedControl.x,
      transformedControl.y,
      midpoint.x,
      midpoint.y,
    );
  }

  const penultimate = points[points.length - 2];
  const last = points[points.length - 1];
  if (!penultimate || !last) {
    return;
  }
  const control = transformPoint(
    scene,
    penultimate.x,
    penultimate.y,
    rotation,
    reflected,
  );
  const end = transformPoint(scene, last.x, last.y, rotation, reflected);
  ctx.quadraticCurveTo(control.x, control.y, end.x, end.y);
}

function drawStroke(
  ctx: CanvasRenderingContext2D,
  scene: KaleidoscopeScene,
  stroke: KaleidoscopeStroke,
  color: string,
): void {
  const alpha = getStrokeAlpha(stroke);
  if (alpha <= 0.003 || stroke.points.length === 0) {
    return;
  }

  const scale = clamp(Math.min(scene.width, scene.height) / 380, 0.72, 1.85);
  const pressure = getAveragePressure(stroke.points);
  const width = Math.max(0.55, scene.brushSize * scale * stroke.widthScale * pressure);
  const copies = scene.segments * 2;

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (stroke.points.length === 1) {
    const first = stroke.points[0];
    if (!first) {
      return;
    }
    ctx.globalAlpha = clamp(alpha * 0.2, 0, 1);
    ctx.beginPath();
    for (let copy = 0; copy < copies; copy += 1) {
      const rotation = ((copy % scene.segments) / scene.segments) * TAU;
      const point = transformPoint(
        scene,
        first.x,
        first.y,
        rotation,
        copy >= scene.segments,
      );
      ctx.moveTo(point.x + width * 1.45, point.y);
      ctx.arc(point.x, point.y, width * 1.45, 0, TAU);
    }
    ctx.fill();

    ctx.globalAlpha = clamp(alpha * 0.9, 0, 1);
    ctx.beginPath();
    for (let copy = 0; copy < copies; copy += 1) {
      const rotation = ((copy % scene.segments) / scene.segments) * TAU;
      const point = transformPoint(
        scene,
        first.x,
        first.y,
        rotation,
        copy >= scene.segments,
      );
      ctx.moveTo(point.x + width * 0.62, point.y);
      ctx.arc(point.x, point.y, width * 0.62, 0, TAU);
    }
    ctx.fill();
    return;
  }

  const layers: ReadonlyArray<{ width: number; alpha: number }> = [
    { width: width * 2.75, alpha: alpha * 0.085 },
    { width, alpha: alpha * 0.84 },
    { width: Math.max(0.58, width * 0.26), alpha: alpha * 0.34 },
  ];

  ctx.beginPath();
  for (let copy = 0; copy < copies; copy += 1) {
    const rotation = ((copy % scene.segments) / scene.segments) * TAU;
    traceStrokePath(
      ctx,
      scene,
      stroke,
      rotation,
      copy >= scene.segments,
    );
  }
  for (const layer of layers) {
    ctx.globalAlpha = clamp(layer.alpha, 0, 1);
    ctx.lineWidth = layer.width;
    ctx.stroke();
  }
}

function getBloomOpacity(bloom: KaleidoscopeBloom): number {
  const progress = clamp(bloom.age / Math.max(0.001, bloom.life), 0, 1);
  const fadeIn = 0.24 + 0.76 * clamp(bloom.age / 0.16, 0, 1);
  const fadeOut = (1 - progress) ** 1.5;
  const strength = clamp(bloom.strength, 0, 3);
  const strengthOpacity =
    strength <= 0 ? 0 : 0.42 * (strength / 1.4) ** 0.68;
  return clamp(strengthOpacity * fadeIn * fadeOut, 0, 0.78);
}

function getBloomScale(bloom: KaleidoscopeBloom): number {
  const expandDuration = Math.max(0.16, bloom.life * 0.36);
  return 0.2 + 0.8 * easeOutCubic(clamp(bloom.age / expandDuration, 0, 1));
}

function drawBloom(
  ctx: CanvasRenderingContext2D,
  scene: KaleidoscopeScene,
  bloom: KaleidoscopeBloom,
  color: string,
): void {
  const opacity = getBloomOpacity(bloom);
  if (opacity <= 0.003) {
    return;
  }

  const radius = Math.max(1.5, bloom.baseRadius * getBloomScale(bloom));
  const copies = scene.segments * 2;
  const scale = clamp(Math.min(scene.width, scene.height) / 380, 0.72, 1.85);
  const petalWidth = Math.max(0.62, scene.brushSize * scale * 0.42);

  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let copy = 0; copy < copies; copy += 1) {
    const rotation = ((copy % scene.segments) / scene.segments) * TAU;
    const reflected = copy >= scene.segments;
    const center = transformPoint(scene, bloom.x, bloom.y, rotation, reflected);
    const washRadius = radius * 1.62;
    const wash = ctx.createRadialGradient(
      center.x,
      center.y,
      radius * 0.08,
      center.x,
      center.y,
      washRadius,
    );
    wash.addColorStop(0, color);
    wash.addColorStop(0.38, color);
    wash.addColorStop(0.72, color);
    wash.addColorStop(1, 'transparent');
    ctx.globalAlpha = clamp(opacity * 0.15, 0, 1);
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.arc(center.x, center.y, washRadius, 0, TAU);
    ctx.fill();
  }

  ctx.beginPath();
  for (let copy = 0; copy < copies; copy += 1) {
    const rotation = ((copy % scene.segments) / scene.segments) * TAU;
    const reflected = copy >= scene.segments;
    const center = transformPoint(scene, bloom.x, bloom.y, rotation, reflected);

    for (let petal = 0; petal < bloom.petals; petal += 1) {
      const localAngle =
        bloom.phase +
        (petal / bloom.petals) * TAU +
        Math.sin(scene.time * 0.64 + bloom.phase + petal * 1.7) * bloom.swirl;
      const angle = rotation + (reflected ? -localAngle : localAngle);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const length = radius * (0.88 + (petal % 2) * 0.16);
      const tipX = center.x + cos * length;
      const tipY = center.y + sin * length;
      const spread = 0.46 + bloom.swirl * 1.35;
      const leftAngle = angle - spread;
      const rightAngle = angle + spread;
      const controlRadius = length * 0.52;
      const leftX = center.x + Math.cos(leftAngle) * controlRadius;
      const leftY = center.y + Math.sin(leftAngle) * controlRadius;
      const rightX = center.x + Math.cos(rightAngle) * controlRadius;
      const rightY = center.y + Math.sin(rightAngle) * controlRadius;

      ctx.moveTo(center.x, center.y);
      ctx.quadraticCurveTo(leftX, leftY, tipX, tipY);
      ctx.quadraticCurveTo(rightX, rightY, center.x, center.y);
    }
  }

  ctx.fillStyle = color;
  ctx.globalAlpha = clamp(opacity * 0.1, 0, 1);
  ctx.fill();
  ctx.globalAlpha = clamp(opacity * 0.72, 0, 1);
  ctx.lineWidth = petalWidth;
  ctx.stroke();

  ctx.globalAlpha = clamp(opacity * 0.38, 0, 1);
  ctx.lineWidth = Math.max(0.55, petalWidth * 0.44);
  ctx.beginPath();
  for (let copy = 0; copy < copies; copy += 1) {
    const rotation = ((copy % scene.segments) / scene.segments) * TAU;
    const reflected = copy >= scene.segments;
    const center = transformPoint(scene, bloom.x, bloom.y, rotation, reflected);
    const innerRadius = radius * 0.31;
    ctx.moveTo(center.x + innerRadius, center.y);
    ctx.arc(center.x, center.y, innerRadius, 0, TAU);
    ctx.moveTo(center.x + radius * 0.54, center.y);
    ctx.arc(center.x, center.y, radius * 0.54, 0, TAU);
  }
  ctx.stroke();

  ctx.globalAlpha = clamp(opacity * 0.52, 0, 1);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let copy = 0; copy < copies; copy += 1) {
    const rotation = ((copy % scene.segments) / scene.segments) * TAU;
    const reflected = copy >= scene.segments;
    const center = transformPoint(scene, bloom.x, bloom.y, rotation, reflected);
    const coreRadius = Math.max(1.05, radius * 0.095);
    ctx.moveTo(center.x + coreRadius, center.y);
    ctx.arc(center.x, center.y, coreRadius, 0, TAU);

    for (let petal = 0; petal < bloom.petals; petal += 1) {
      const localAngle =
        bloom.phase +
        ((petal + 0.5) / bloom.petals) * TAU +
        Math.sin(scene.time * 0.64 + bloom.phase + petal * 1.7) * bloom.swirl;
      const angle = rotation + (reflected ? -localAngle : localAngle);
      const dotRadius = Math.max(0.55, radius * 0.036);
      const distance = radius * 0.7;
      const dotX = center.x + Math.cos(angle) * distance;
      const dotY = center.y + Math.sin(angle) * distance;
      ctx.moveTo(dotX + dotRadius, dotY);
      ctx.arc(dotX, dotY, dotRadius, 0, TAU);
    }
  }
  ctx.fill();
}

export class KaleidoscopeRenderer {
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

  render(
    scene: KaleidoscopeScene,
    options: KaleidoscopeRenderOptions,
  ): void {
    if (!this.context || this.width <= 0 || this.height <= 0) {
      return;
    }

    const ctx = this.context;
    const color = options.color;

    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.globalCompositeOperation = 'source-over';

    for (const bloom of scene.blooms) {
      drawBloom(ctx, scene, bloom, color);
    }
    for (const stroke of scene.strokes) {
      drawStroke(ctx, scene, stroke, color);
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  destroy(): void {
    this.canvas.width = 0;
    this.canvas.height = 0;
    this.width = 0;
    this.height = 0;
  }
}
