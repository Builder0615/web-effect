import {
  getHalftoneGrid,
  sampleHalftonePoint,
  type HalftoneScene,
  type HalftoneSample,
} from './scene';

const TAU = Math.PI * 2;
const ALPHA_BUCKETS = 16;

export interface HalftoneRenderOptions {
  readonly color: string;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export class HalftoneRenderer {
  readonly canvas: HTMLCanvasElement;

  private readonly context: CanvasRenderingContext2D | null;
  private width = 0;
  private height = 0;
  private pixelRatio = 1;
  private readonly buckets: HalftoneSample[][] = Array.from(
    { length: ALPHA_BUCKETS },
    () => [],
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

  render(scene: HalftoneScene, options: HalftoneRenderOptions): void {
    if (!this.context || this.width <= 0 || this.height <= 0) {
      return;
    }

    const ctx = this.context;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    ctx.fillStyle = options.color;
    ctx.strokeStyle = options.color;
    ctx.globalAlpha = 1;

    const grid = getHalftoneGrid(scene);
    const pulseBand = grid.spacing * 1.65 + 5;

    for (const pulse of scene.pulses) {
      if (pulse.radius <= 0.5 || pulse.intensity <= 0.001) {
        continue;
      }

      const strongRingAlpha = clamp(pulse.intensity * 0.16, 0, 0.2);
      const echoRadius = pulse.radius - pulseBand * 0.72;
      ctx.lineWidth = Math.max(0.8, grid.spacing * 0.035);

      if (echoRadius > 1) {
        ctx.globalAlpha = strongRingAlpha * 0.48;
        ctx.beginPath();
        ctx.arc(pulse.x, pulse.y, echoRadius, 0, TAU);
        ctx.stroke();
      }

      ctx.globalAlpha = strongRingAlpha;
      ctx.beginPath();
      ctx.arc(pulse.x, pulse.y, pulse.radius, 0, TAU);
      ctx.stroke();
    }

    for (const bucket of this.buckets) {
      bucket.length = 0;
    }

    for (let row = 0; row < grid.rows; row += 1) {
      for (let column = 0; column < grid.columns; column += 1) {
        const dot = sampleHalftonePoint(scene, column, row, grid);
        if (dot.radius < 0.34 || dot.opacity <= 0.01) {
          continue;
        }

        const bucketIndex = Math.min(
          ALPHA_BUCKETS - 1,
          Math.floor(dot.opacity * ALPHA_BUCKETS),
        );
        this.buckets[bucketIndex]?.push(dot);
      }
    }

    for (let index = 0; index < this.buckets.length; index += 1) {
      const bucket = this.buckets[index];
      if (!bucket || bucket.length === 0) {
        continue;
      }

      ctx.globalAlpha =
        index === ALPHA_BUCKETS - 1 ? 1 : (index + 0.5) / ALPHA_BUCKETS;
      ctx.beginPath();
      for (const dot of bucket) {
        ctx.moveTo(dot.x + dot.radius, dot.y);
        ctx.arc(dot.x, dot.y, dot.radius, 0, TAU);
      }
      ctx.fill();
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
