import {
  getFerrofieldGrid,
  sampleFerrofieldSegment,
  type FerrofieldScene,
} from './scene';

const TAU = Math.PI * 2;
const ALPHA_BUCKETS = 14;
const WIDTH_BUCKETS = 3;

export interface FerrofieldRenderOptions {
  readonly color: string;
}

interface LineSegment {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export class FerrofieldRenderer {
  readonly canvas: HTMLCanvasElement;

  private readonly context: CanvasRenderingContext2D | null;
  private width = 0;
  private height = 0;
  private pixelRatio = 1;
  private readonly underBuckets: LineSegment[][] = Array.from(
    { length: ALPHA_BUCKETS },
    () => [],
  );
  private readonly mainBuckets: LineSegment[][][] = Array.from(
    { length: ALPHA_BUCKETS },
    () => Array.from({ length: WIDTH_BUCKETS }, () => []),
  );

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

  render(scene: FerrofieldScene, options: FerrofieldRenderOptions): void {
    if (!this.context || this.width <= 0 || this.height <= 0) {
      return;
    }

    const context = this.context;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    context.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    context.strokeStyle = options.color;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.globalAlpha = 1;

    const grid = getFerrofieldGrid(scene);
    this.drawPulses(context, scene, grid.spacing);

    for (const bucket of this.underBuckets) {
      bucket.length = 0;
    }
    for (const alphaBucket of this.mainBuckets) {
      for (const widthBucket of alphaBucket) {
        widthBucket.length = 0;
      }
    }

    for (let row = 0; row < grid.rows; row += 1) {
      for (let column = 0; column < grid.columns; column += 1) {
        const sample = sampleFerrofieldSegment(scene, column, row, grid);
        if (sample.length < 0.8 || sample.opacity <= 0.01) {
          continue;
        }

        const halfLength = sample.length / 2;
        const deltaX = Math.cos(sample.angle) * halfLength;
        const deltaY = Math.sin(sample.angle) * halfLength;
        const line: LineSegment = {
          x1: sample.x - deltaX,
          y1: sample.y - deltaY,
          x2: sample.x + deltaX,
          y2: sample.y + deltaY,
        };
        const alphaIndex = Math.min(
          ALPHA_BUCKETS - 1,
          Math.max(0, Math.floor(sample.opacity * ALPHA_BUCKETS)),
        );
        const widthIndex = Math.min(
          WIDTH_BUCKETS - 1,
          Math.max(0, Math.floor(sample.weight * 1.8)),
        );
        this.underBuckets[alphaIndex]?.push(line);
        this.mainBuckets[alphaIndex]?.[widthIndex]?.push(line);
      }
    }

    const baseWidth = clamp(grid.spacing * 0.052, 0.85, 1.75);
    for (let index = 0; index < this.underBuckets.length; index += 1) {
      const bucket = this.underBuckets[index];
      if (!bucket || bucket.length === 0) {
        continue;
      }
      const alpha = (index + 0.55) / ALPHA_BUCKETS;
      context.globalAlpha = clamp(alpha * 0.105, 0, 1);
      context.lineWidth = baseWidth * 3.35;
      this.strokeSegments(context, bucket);
    }

    for (let alphaIndex = 0; alphaIndex < this.mainBuckets.length; alphaIndex += 1) {
      const alphaBucket = this.mainBuckets[alphaIndex];
      if (!alphaBucket) {
        continue;
      }
      const alpha = (alphaIndex + 0.5) / ALPHA_BUCKETS;
      for (let widthIndex = 0; widthIndex < alphaBucket.length; widthIndex += 1) {
        const bucket = alphaBucket[widthIndex];
        if (!bucket || bucket.length === 0) {
          continue;
        }
        context.globalAlpha = alpha;
        context.lineWidth = baseWidth * (0.82 + widthIndex * 0.27);
        this.strokeSegments(context, bucket);
      }
    }

    context.globalAlpha = 1;
  }

  private drawPulses(
    context: CanvasRenderingContext2D,
    scene: FerrofieldScene,
    spacing: number,
  ): void {
    const baseWidth = clamp(spacing * 0.045, 0.8, 1.65);

    for (const pulse of scene.pulses) {
      if (pulse.radius <= 1 || pulse.intensity <= 0.001) {
        continue;
      }

      const direction = pulse.polarity >= 0 ? 1 : -1;
      const alpha = clamp(pulse.intensity * 0.16, 0, 0.24);
      const phase = pulse.age * 1.8 + pulse.x * 0.013 + pulse.y * 0.009;

      context.lineWidth = baseWidth;
      context.globalAlpha = alpha;
      context.beginPath();
      context.arc(pulse.x, pulse.y, pulse.radius, 0, TAU);
      context.stroke();

      const echoRadius = pulse.radius - spacing * 1.28;
      if (echoRadius > 1) {
        context.globalAlpha = alpha * 0.54;
        context.lineWidth = baseWidth * 0.72;
        context.beginPath();
        context.arc(pulse.x, pulse.y, echoRadius, 0, TAU);
        context.stroke();
      }

      const arcRadius = Math.max(1, pulse.radius - spacing * 0.58);
      for (let index = 0; index < 3; index += 1) {
        const start =
          phase + index * 2.07 + (direction > 0 ? pulse.progress * 0.7 : 0);
        const end = start + 0.42 + (index % 2) * 0.22;
        context.globalAlpha = alpha * (0.72 - index * 0.14);
        context.lineWidth = baseWidth * (1.18 - index * 0.15);
        context.beginPath();
        context.arc(pulse.x, pulse.y, arcRadius, start, end, direction < 0);
        context.stroke();
      }
    }
  }

  private strokeSegments(
    context: CanvasRenderingContext2D,
    segments: LineSegment[],
  ): void {
    context.beginPath();
    for (const segment of segments) {
      context.moveTo(segment.x1, segment.y1);
      context.lineTo(segment.x2, segment.y2);
    }
    context.stroke();
  }

  destroy(): void {
    for (const bucket of this.underBuckets) {
      bucket.length = 0;
    }
    for (const alphaBucket of this.mainBuckets) {
      for (const widthBucket of alphaBucket) {
        widthBucket.length = 0;
      }
    }
    this.canvas.width = 0;
    this.canvas.height = 0;
    this.width = 0;
    this.height = 0;
  }
}
