import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountEffect } from '../src/adapters/vanilla';
import {
  defaultFerrofieldOptions,
  ferrofieldEffect,
  type FerrofieldOptions,
} from '../src/effects/ferrofield';
import { FerrofieldRenderer } from '../src/effects/ferrofield/renderer';
import {
  createFerrofieldScene,
  getFerrofieldGrid,
  getFerrofieldSegmentCount,
  handleFerrofieldPointerDown,
  handleFerrofieldPointerLeave,
  handleFerrofieldPointerMove,
  handleFerrofieldPointerUp,
  sampleFerrofieldSegment,
  syncFerrofieldScene,
  triggerFerrofieldPulse,
  updateFerrofieldScene,
} from '../src/effects/ferrofield/scene';

interface FakeCanvasContext {
  globalAlpha: number;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  lineWidth: number;
  readonly clearRectCalls: Array<[number, number, number, number]>;
  readonly transforms: Array<[number, number, number, number, number, number]>;
  readonly strokeStyles: string[];
  readonly alphas: number[];
  readonly operations: string[];
  readonly lineToCalls: number;
  readonly arcCalls: number;
  readonly strokeCalls: number;
  readonly fillCalls: number;
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  arc(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
    counterclockwise?: boolean,
  ): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  stroke(): void;
  fill(): void;
}

const controllers: Array<{ destroy(): void }> = [];
let canvasContext: FakeCanvasContext | null = null;

function createFakeCanvasContext(): FakeCanvasContext {
  let lineToCount = 0;
  let arcCount = 0;
  let strokeCount = 0;
  let fillCount = 0;
  let strokeStyle: string | CanvasGradient | CanvasPattern = '#000000';
  const clearRectCalls: Array<[number, number, number, number]> = [];
  const transforms: Array<[number, number, number, number, number, number]> = [];
  const strokeStyles: string[] = [];
  const alphas: number[] = [];
  const operations: string[] = [];

  return {
    globalAlpha: 1,
    get strokeStyle() {
      return strokeStyle;
    },
    set strokeStyle(value: string | CanvasGradient | CanvasPattern) {
      strokeStyle = value;
      if (typeof value === 'string') {
        strokeStyles.push(value);
      }
    },
    lineCap: 'butt',
    lineJoin: 'miter',
    lineWidth: 1,
    get clearRectCalls() {
      return clearRectCalls;
    },
    get transforms() {
      return transforms;
    },
    get strokeStyles() {
      return strokeStyles;
    },
    get alphas() {
      return alphas;
    },
    get operations() {
      return operations;
    },
    get lineToCalls() {
      return lineToCount;
    },
    get arcCalls() {
      return arcCount;
    },
    get strokeCalls() {
      return strokeCount;
    },
    get fillCalls() {
      return fillCount;
    },
    setTransform(a, b, c, d, e, f) {
      transforms.push([a, b, c, d, e, f]);
      operations.push('setTransform');
    },
    clearRect(x, y, width, height) {
      clearRectCalls.push([x, y, width, height]);
      operations.push('clearRect');
    },
    beginPath() {
      operations.push('beginPath');
    },
    arc() {
      arcCount += 1;
      operations.push('arc');
    },
    moveTo() {
      operations.push('moveTo');
    },
    lineTo() {
      lineToCount += 1;
      operations.push('lineTo');
    },
    stroke() {
      strokeCount += 1;
      alphas.push(this.globalAlpha);
      operations.push('stroke');
    },
    fill() {
      fillCount += 1;
      operations.push('fill');
    },
  } as FakeCanvasContext;
}

function mockMotion(matches: boolean): MediaQueryList & {
  trigger(nextMatches: boolean): void;
} {
  const listeners: Array<(event: MediaQueryListEvent) => void> = [];
  const mediaQuery = {
    matches,
    media: '(prefers-reduced-motion: reduce)',
    onchange: null,
    addEventListener: vi.fn((_type: string, listener: EventListenerOrEventListenerObject) => {
      if (typeof listener === 'function') {
        listeners.push(listener as (event: MediaQueryListEvent) => void);
      }
    }),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  } as unknown as MediaQueryList & {
    trigger(nextMatches: boolean): void;
  };
  vi.spyOn(window, 'matchMedia').mockReturnValue(mediaQuery);
  (
    mediaQuery as unknown as {
      trigger(nextMatches: boolean): void;
    }
  ).trigger = (nextMatches: boolean) => {
    for (const listener of listeners) {
      listener({ matches: nextMatches } as MediaQueryListEvent);
    }
  };
  return mediaQuery;
}

function mockAnimationFrames(): {
  request: ReturnType<typeof vi.spyOn>;
  cancel: ReturnType<typeof vi.spyOn>;
} {
  let nextId = 0;
  const request = vi
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementation(() => {
      nextId += 1;
      return nextId;
    });
  const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  return { request, cancel };
}

function createTarget(width = 640, height = 360): HTMLDivElement {
  const target = document.createElement('div');
  Object.defineProperty(target, 'clientWidth', { configurable: true, value: width });
  Object.defineProperty(target, 'clientHeight', { configurable: true, value: height });
  vi.spyOn(target, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: width,
    bottom: height,
    width,
    height,
    toJSON: () => ({}),
  } as DOMRect);
  document.body.append(target);
  return target;
}

function mockCanvasRect(
  canvas: HTMLCanvasElement,
  width = 640,
  height = 360,
): void {
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: width,
    bottom: height,
    width,
    height,
    toJSON: () => ({}),
  } as DOMRect);
}

function mountFerrofield(
  options: Partial<FerrofieldOptions> = {},
  onEvent?: (event: { type: string; payload?: unknown }) => void,
) {
  const target = createTarget();
  const controller = mountEffect(
    ferrofieldEffect,
    target,
    { respectReducedMotion: false, ...options },
    { autoResize: false, onEvent },
  );
  controllers.push(controller);
  return { controller, target };
}

function dispatchPointerDown(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
  init: PointerEventInit = {},
): void {
  canvas.dispatchEvent(
    new PointerEvent('pointerdown', {
      bubbles: true,
      button: 0,
      pointerType: 'mouse',
      clientX,
      clientY,
      ...init,
    }),
  );
}

function angleGap(first: number, second: number): number {
  let delta = Math.abs(first - second) % Math.PI;
  if (delta > Math.PI / 2) {
    delta = Math.PI - delta;
  }
  return delta;
}

beforeEach(() => {
  canvasContext = null;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => canvasContext as unknown as CanvasRenderingContext2D | null,
  );
  mockMotion(false);
});

afterEach(() => {
  for (const controller of controllers.splice(0)) {
    controller.destroy();
  }
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('ferrofield public module', () => {
  it('exports the expected definition and defaults', () => {
    expect(ferrofieldEffect.id).toBe('ferrofield');
    expect(ferrofieldEffect.defaultOptions).toBe(defaultFerrofieldOptions);
    expect(defaultFerrofieldOptions).toEqual({
      spacing: 22,
      segmentLength: 12,
      fieldStrength: 1,
      pointerRadius: 170,
      pulseStrength: 1,
      color: '#111111',
      interactive: true,
      autoField: true,
      seed: 1996,
      respectReducedMotion: true,
    });
  });
});

describe('ferrofield effect lifecycle', () => {
  it('mounts a pure visual transparent canvas and cleans up idempotently', () => {
    canvasContext = createFakeCanvasContext();
    vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(2.5);
    const frames = mockAnimationFrames();
    const onEvent = vi.fn();
    const { controller, target } = mountFerrofield({}, onEvent);

    const root = target.querySelector<HTMLElement>('.web-effect-ferrofield-root');
    const canvas = target.querySelector<HTMLCanvasElement>('.web-effect-ferrofield-canvas');
    expect(root).not.toBeNull();
    expect(canvas).not.toBeNull();
    expect(root?.dataset.effectId).toBe('ferrofield');
    expect(root?.dataset.interactive).toBe('true');
    expect(root?.dataset.reducedMotion).toBe('false');
    expect(root?.textContent).toBe('');
    expect(root?.children).toHaveLength(1);
    expect(target.querySelectorAll('*')).toHaveLength(2);
    expect(root?.querySelectorAll('button, a, input, p, span, output')).toHaveLength(0);
    expect(canvas?.getAttribute('aria-hidden')).toBe('true');
    expect(root?.hasAttribute('aria-hidden')).toBe(false);
    expect(canvas?.width).toBe(1280);
    expect(canvas?.height).toBe(720);
    expect(canvasContext?.clearRectCalls).toEqual([[0, 0, 1280, 720]]);
    expect(canvasContext?.transforms.slice(0, 2)).toEqual([
      [1, 0, 0, 1, 0, 0],
      [2, 0, 0, 2, 0, 0],
    ]);
    expect(canvasContext?.lineToCalls).toBeGreaterThan(600);
    expect(canvasContext?.strokeCalls).toBeGreaterThan(10);
    expect(canvasContext?.arcCalls).toBe(0);
    expect(canvasContext?.fillCalls).toBe(0);
    expect(canvasContext?.strokeStyles).toContain('#111111');
    expect(frames.request).toHaveBeenCalledTimes(1);

    controller.pause();
    expect(frames.cancel).toHaveBeenCalledTimes(1);
    if (canvas) {
      mockCanvasRect(canvas);
      dispatchPointerDown(canvas, 320, 180);
    }
    expect(onEvent.mock.calls.filter(([event]) => event.type === 'ferrofield:flip')).toHaveLength(0);

    controller.resume();
    expect(frames.request).toHaveBeenCalledTimes(2);

    controller.destroy();
    expect(target.querySelector('.web-effect-ferrofield-root')).toBeNull();
    expect(canvas?.width).toBe(0);
    expect(canvas?.height).toBe(0);
    expect(frames.cancel).toHaveBeenCalledTimes(2);
    controller.destroy();
    expect(frames.cancel).toHaveBeenCalledTimes(2);
  });

  it('syncs canvas size and caps device pixel ratio at 2x', () => {
    canvasContext = createFakeCanvasContext();
    const directCanvas = document.createElement('canvas');
    const renderer = new FerrofieldRenderer(directCanvas);
    renderer.resize(320, 180, 3);
    expect(directCanvas.width).toBe(640);
    expect(directCanvas.height).toBe(360);
    renderer.resize(320, 180, 1.5);
    expect(directCanvas.width).toBe(480);
    expect(directCanvas.height).toBe(270);
    renderer.destroy();
    expect(directCanvas.width).toBe(0);
    expect(directCanvas.height).toBe(0);

    vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(2);
    mockAnimationFrames();
    const { controller, target } = mountFerrofield();
    const canvas = target.querySelector<HTMLCanvasElement>('.web-effect-ferrofield-canvas');
    expect(canvas?.width).toBe(1280);
    expect(canvas?.height).toBe(720);
    if (!canvas) {
      return;
    }

    Object.defineProperty(target, 'clientWidth', { configurable: true, value: 400 });
    Object.defineProperty(target, 'clientHeight', { configurable: true, value: 225 });
    vi.spyOn(target, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 400,
      bottom: 225,
      width: 400,
      height: 225,
      toJSON: () => ({}),
    } as DOMRect);
    vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(1);

    controller.resize();
    expect(canvas.width).toBe(400);
    expect(canvas.height).toBe(225);
    expect(canvasContext?.clearRectCalls.at(-1)).toEqual([0, 0, 400, 225]);
    expect(canvasContext?.transforms.at(-1)).toEqual([1, 0, 0, 1, 0, 0]);
  });

  it('starts, pauses and resumes animation frames while ignoring paused input', () => {
    canvasContext = createFakeCanvasContext();
    const frames = mockAnimationFrames();
    const onEvent = vi.fn();
    const { controller, target } = mountFerrofield({}, onEvent);
    const canvas = target.querySelector<HTMLCanvasElement>('.web-effect-ferrofield-canvas');
    expect(canvas).not.toBeNull();
    if (!canvas) {
      return;
    }
    mockCanvasRect(canvas);

    controller.pause();
    expect(frames.cancel).toHaveBeenCalledTimes(1);
    dispatchPointerDown(canvas, 120, 80);
    canvas.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        buttons: 1,
        pointerType: 'mouse',
        clientX: 260,
        clientY: 160,
      }),
    );
    expect(onEvent.mock.calls.filter(([event]) => event.type === 'ferrofield:flip')).toHaveLength(0);

    controller.resume();
    expect(frames.request).toHaveBeenCalledTimes(2);
    dispatchPointerDown(canvas, 260, 160);
    expect(onEvent.mock.calls.filter(([event]) => event.type === 'ferrofield:flip')).toHaveLength(1);
  });

  it('renders a complete static field for reduced motion and resumes when allowed', () => {
    canvasContext = createFakeCanvasContext();
    const motion = mockMotion(true);
    const frames = mockAnimationFrames();
    const onEvent = vi.fn();
    const { controller, target } = mountFerrofield(
      { respectReducedMotion: true },
      onEvent,
    );

    const root = target.querySelector<HTMLElement>('.web-effect-ferrofield-root');
    const canvas = target.querySelector<HTMLCanvasElement>('.web-effect-ferrofield-canvas');
    expect(root?.dataset.reducedMotion).toBe('true');
    expect(root?.style.cursor).toBe('default');
    expect(canvas?.style.pointerEvents).toBe('none');
    expect(frames.request).not.toHaveBeenCalled();
    expect(canvasContext?.lineToCalls).toBeGreaterThan(600);
    expect(canvasContext?.strokeCalls).toBeGreaterThan(10);

    if (canvas) {
      mockCanvasRect(canvas);
      dispatchPointerDown(canvas, 320, 180);
    }
    expect(onEvent.mock.calls.filter(([event]) => event.type === 'ferrofield:flip')).toHaveLength(0);

    controller.update({ respectReducedMotion: false });
    expect(root?.dataset.reducedMotion).toBe('false');
    expect(root?.style.cursor).toBe('crosshair');
    expect(canvas?.style.pointerEvents).toBe('auto');
    expect(frames.request).toHaveBeenCalledTimes(1);

    controller.update({ respectReducedMotion: true });
    expect(root?.dataset.reducedMotion).toBe('true');
    expect(canvas?.style.pointerEvents).toBe('none');
    expect(frames.cancel).toHaveBeenCalledTimes(1);
    expect(canvasContext?.lineToCalls).toBeGreaterThan(1000);

    motion.trigger(false);
    expect(root?.dataset.reducedMotion).toBe('false');
    expect(canvas?.style.pointerEvents).toBe('auto');
    expect(frames.request).toHaveBeenCalledTimes(2);

    motion.trigger(true);
    expect(root?.dataset.reducedMotion).toBe('true');
    expect(frames.cancel).toHaveBeenCalledTimes(2);
  });
});

describe('ferrofield pointer interaction', () => {
  it('emits flip events with alternating polarity and ignores non-primary input', () => {
    canvasContext = createFakeCanvasContext();
    mockAnimationFrames();
    const events: Array<{ type: string; payload?: unknown }> = [];
    const { controller, target } = mountFerrofield({}, (event) => events.push(event));
    const canvas = target.querySelector<HTMLCanvasElement>('.web-effect-ferrofield-canvas');
    expect(canvas).not.toBeNull();
    if (!canvas) {
      return;
    }
    mockCanvasRect(canvas);
    const flips = () => events.filter((event) => event.type === 'ferrofield:flip');

    dispatchPointerDown(canvas, 320, 180);
    expect(flips()).toHaveLength(1);
    expect(flips()[0]).toEqual({
      type: 'ferrofield:flip',
      payload: {
        type: 'flip',
        x: 320,
        y: 180,
        strength: 1,
        polarity: -1,
      },
    });

    dispatchPointerDown(canvas, 160, 90, { button: 2 });
    expect(flips()).toHaveLength(1);

    dispatchPointerDown(canvas, 160, 90);
    expect(flips()).toHaveLength(2);
    expect(flips()[1]?.payload).toEqual({
      type: 'flip',
      x: 160,
      y: 90,
      strength: 1,
      polarity: 1,
    });

    canvas.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        buttons: 1,
        pointerType: 'mouse',
        clientX: 240,
        clientY: 140,
      }),
    );
    canvas.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
        clientX: 240,
        clientY: 140,
      }),
    );

    controller.pause();
    dispatchPointerDown(canvas, 100, 100);
    expect(flips()).toHaveLength(2);
    controller.resume();

    dispatchPointerDown(canvas, 480, 270, { pointerType: 'touch' });
    expect(flips()).toHaveLength(3);
    expect(flips()[2]?.payload).toEqual({
      type: 'flip',
      x: 480,
      y: 270,
      strength: 1,
      polarity: -1,
    });
  });

  it('disables pointer interaction when interactive is false and sanitizes updates', () => {
    canvasContext = createFakeCanvasContext();
    mockAnimationFrames();
    const onEvent = vi.fn();
    const { controller, target } = mountFerrofield(
      { interactive: false, pulseStrength: 1.5 },
      onEvent,
    );
    const root = target.querySelector<HTMLElement>('.web-effect-ferrofield-root');
    const canvas = target.querySelector<HTMLCanvasElement>('.web-effect-ferrofield-canvas');
    expect(root?.dataset.interactive).toBe('false');
    expect(root?.style.cursor).toBe('default');
    expect(canvas?.style.pointerEvents).toBe('none');
    if (!canvas) {
      return;
    }
    mockCanvasRect(canvas);
    const flips = () =>
      onEvent.mock.calls.filter(([event]) => event.type === 'ferrofield:flip');

    dispatchPointerDown(canvas, 320, 180);
    canvas.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        buttons: 1,
        pointerType: 'mouse',
        clientX: 420,
        clientY: 200,
      }),
    );
    expect(flips()).toHaveLength(0);

    controller.update({
      interactive: true,
      pulseStrength: 2.5,
      color: '  #224466  ',
    });
    expect(root?.dataset.interactive).toBe('true');
    expect(root?.style.cursor).toBe('crosshair');
    expect(canvas.style.pointerEvents).toBe('auto');
    expect(canvasContext?.strokeStyles).toContain('#224466');

    dispatchPointerDown(canvas, 200, 120);
    expect(flips()).toHaveLength(1);
    expect(flips()[0]?.[0].payload).toEqual({
      type: 'flip',
      x: 200,
      y: 120,
      strength: 2.5,
      polarity: -1,
    });

    controller.update({ interactive: false });
    expect(canvas.style.pointerEvents).toBe('none');
    dispatchPointerDown(canvas, 320, 180);
    expect(flips()).toHaveLength(1);
  });
});

describe('ferrofield scene simulation', () => {
  it('creates a deterministic bounded field and clamps input options', () => {
    const first = createFerrofieldScene({
      width: 640,
      height: 360,
      options: defaultFerrofieldOptions,
    });
    const second = createFerrofieldScene({
      width: 640,
      height: 360,
      options: defaultFerrofieldOptions,
    });
    const grid = getFerrofieldGrid(first);

    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
    expect(grid).toEqual(getFerrofieldGrid(second));
    expect(getFerrofieldSegmentCount(first)).toBe(grid.columns * grid.rows);
    expect(getFerrofieldSegmentCount(first)).toBeGreaterThan(300);
    expect(getFerrofieldSegmentCount(first)).toBeLessThanOrEqual(2400);
    expect(sampleFerrofieldSegment(first, 4, 3, grid)).toEqual(
      sampleFerrofieldSegment(second, 4, 3, grid),
    );

    const seeded = createFerrofieldScene({
      width: 640,
      height: 360,
      options: { ...defaultFerrofieldOptions, seed: 43 },
    });
    expect(sampleFerrofieldSegment(seeded, 4, 3, grid)).not.toEqual(
      sampleFerrofieldSegment(first, 4, 3, grid),
    );

    const huge = createFerrofieldScene({
      width: 5000,
      height: 3000,
      options: { ...defaultFerrofieldOptions, spacing: 14 },
    });
    expect(getFerrofieldSegmentCount(huge)).toBeLessThanOrEqual(2400);

    const clamped = createFerrofieldScene({
      width: 640,
      height: 360,
      options: {
        ...defaultFerrofieldOptions,
        spacing: 1,
        segmentLength: 999,
        fieldStrength: 99,
        pointerRadius: 1,
        pulseStrength: 99,
      },
    });
    expect(clamped.spacing).toBe(14);
    expect(clamped.segmentLength).toBeCloseTo(14 * 0.78, 6);
    expect(clamped.fieldStrength).toBe(3);
    expect(clamped.pointerRadius).toBe(36);
    expect(clamped.pulseStrength).toBe(3);
  });

  it('animates the automatic field only when autoField is enabled', () => {
    const moving = createFerrofieldScene({
      width: 640,
      height: 360,
      options: defaultFerrofieldOptions,
    });
    const movingBefore = sampleFerrofieldSegment(moving, 8, 5);
    const initialFieldTime = moving.fieldTime;

    updateFerrofieldScene(moving, 0.05);
    expect(moving.time).toBeCloseTo(0.05, 6);
    expect(moving.fieldTime).toBeGreaterThan(initialFieldTime);
    expect(sampleFerrofieldSegment(moving, 8, 5)).not.toEqual(movingBefore);

    const frozen = createFerrofieldScene({
      width: 640,
      height: 360,
      options: { ...defaultFerrofieldOptions, autoField: false },
    });
    const frozenBefore = sampleFerrofieldSegment(frozen, 8, 5);
    const frozenTime = frozen.fieldTime;
    updateFerrofieldScene(frozen, 0.05);
    expect(frozen.time).toBeCloseTo(0.05, 6);
    expect(frozen.fieldTime).toBe(frozenTime);
    expect(sampleFerrofieldSegment(frozen, 8, 5)).toEqual(frozenBefore);

    const pausedTime = moving.time;
    updateFerrofieldScene(moving, 0);
    updateFerrofieldScene(moving, Number.NaN);
    expect(moving.time).toBe(pausedTime);
  });

  it('moves segments with the pointer and strengthens the field while dragging', () => {
    const scene = createFerrofieldScene({
      width: 640,
      height: 360,
      options: defaultFerrofieldOptions,
    });
    const grid = getFerrofieldGrid(scene);
    const column = Math.floor(grid.columns / 2);
    const row = Math.floor(grid.rows / 2);
    const baseline = sampleFerrofieldSegment(scene, column, row, grid);

    handleFerrofieldPointerMove(
      scene,
      baseline.x + grid.spacing * 0.35,
      baseline.y - grid.spacing * 0.2,
      false,
    );
    expect(scene.pointer.active).toBe(true);
    const hovered = sampleFerrofieldSegment(scene, column, row, grid);
    expect(angleGap(hovered.angle, baseline.angle)).toBeGreaterThan(0.04);
    expect(hovered.weight).toBeGreaterThan(baseline.weight);

    const flip = handleFerrofieldPointerDown(
      scene,
      scene.pointer.x,
      scene.pointer.y,
    );
    expect(flip.polarity).toBe(-1);
    expect(flip.strength).toBe(1);
    expect(flip.radius).toBeGreaterThan(300);
    expect(scene.pointer.pressed).toBe(true);
    expect(scene.pulses).toHaveLength(1);

    const clicked = sampleFerrofieldSegment(scene, column, row, grid);
    expect(clicked.drag).toBeCloseTo(0.38, 6);
    expect(clicked.weight).toBeGreaterThan(hovered.weight);
    expect(clicked.opacity).toBeGreaterThan(hovered.opacity);
    expect(clicked.length).toBeGreaterThan(hovered.length);

    handleFerrofieldPointerMove(
      scene,
      scene.pointer.x + grid.spacing * 2.2,
      scene.pointer.y + grid.spacing * 0.8,
      true,
    );
    expect(scene.pointer.dragging).toBe(true);
    expect(scene.pointer.drag).toBeGreaterThan(0.5);
    const dragged = sampleFerrofieldSegment(scene, column, row, grid);
    expect(dragged.drag).toBeGreaterThan(clicked.drag);
    expect(dragged.length).toBeGreaterThan(clicked.length);

    handleFerrofieldPointerUp(scene, 'mouse');
    expect(scene.pointer.active).toBe(true);
    expect(scene.pointer.pressed).toBe(false);
    const draggedAmount = scene.pointer.drag;
    updateFerrofieldScene(scene, 0.05);
    expect(scene.pointer.drag).toBeLessThan(draggedAmount);

    const restored = createFerrofieldScene({
      width: 640,
      height: 360,
      options: defaultFerrofieldOptions,
    });
    restored.polarity = scene.polarity;
    scene.pulses.length = 0;
    handleFerrofieldPointerLeave(scene);
    expect(scene.pointer.active).toBe(false);
    expect(scene.pointer.drag).toBe(0);
    const afterLeave = sampleFerrofieldSegment(scene, column, row, grid);
    const clean = sampleFerrofieldSegment(restored, column, row, grid);
    expect(afterLeave.angle).toBeCloseTo(clean.angle, 6);
    expect(afterLeave.length).toBeCloseTo(clean.length, 6);
    expect(afterLeave.opacity).toBeCloseTo(clean.opacity, 6);

    const touch = createFerrofieldScene({
      width: 640,
      height: 360,
      options: defaultFerrofieldOptions,
    });
    handleFerrofieldPointerDown(touch, 300, 170);
    handleFerrofieldPointerUp(touch, 'touch');
    expect(touch.pointer.active).toBe(false);
  });

  it('sweeps a pulse outward, perturbs the filings and decays completely', () => {
    const pulsing = createFerrofieldScene({
      width: 640,
      height: 360,
      options: defaultFerrofieldOptions,
    });
    const control = createFerrofieldScene({
      width: 640,
      height: 360,
      options: defaultFerrofieldOptions,
    });
    pulsing.polarity = -1;
    control.polarity = -1;
    const result = triggerFerrofieldPulse(pulsing, 320, 180, 1.2);
    expect(result.strength).toBe(1.2);
    expect(result.pulses).toBe(1);
    expect(result.radius).toBeGreaterThan(180);
    expect(pulsing.pulses[0]?.radius).toBe(0);

    for (let step = 0; step < 6; step += 1) {
      updateFerrofieldScene(pulsing, 0.05);
      updateFerrofieldScene(control, 0.05);
    }
    const pulse = pulsing.pulses[0];
    expect(pulse).toBeDefined();
    if (!pulse) {
      return;
    }
    expect(pulse.radius).toBeGreaterThan(150);
    expect(pulse.intensity).toBeLessThan(1.2);

    const grid = getFerrofieldGrid(pulsing);
    let targetColumn = 0;
    let targetRow = 0;
    let closest = Number.POSITIVE_INFINITY;
    for (let row = 0; row < grid.rows; row += 1) {
      for (let column = 0; column < grid.columns; column += 1) {
        const sample = sampleFerrofieldSegment(control, column, row, grid);
        const gap = Math.abs(
          Math.hypot(sample.x - pulse.x, sample.y - pulse.y) - pulse.radius,
        );
        if (gap < closest) {
          closest = gap;
          targetColumn = column;
          targetRow = row;
        }
      }
    }

    const unaffected = sampleFerrofieldSegment(control, targetColumn, targetRow, grid);
    const affected = sampleFerrofieldSegment(pulsing, targetColumn, targetRow, grid);
    expect(affected.pulse).toBeGreaterThan(0.05);
    expect(affected.opacity).toBeGreaterThan(unaffected.opacity);
    expect(Math.hypot(affected.x - unaffected.x, affected.y - unaffected.y)).toBeGreaterThan(1);

    for (let step = 0; step < 30; step += 1) {
      updateFerrofieldScene(pulsing, 0.05);
      updateFerrofieldScene(control, 0.05);
    }
    expect(pulsing.pulses).toHaveLength(0);
    expect(sampleFerrofieldSegment(pulsing, targetColumn, targetRow, grid)).toEqual(
      sampleFerrofieldSegment(control, targetColumn, targetRow, grid),
    );
  });

  it('scales pointer and pulse geometry on resize and resets on seed change', () => {
    const options = { ...defaultFerrofieldOptions, seed: 42 };
    const scene = createFerrofieldScene({
      width: 320,
      height: 180,
      options,
    });
    handleFerrofieldPointerDown(scene, 100, 80);
    const pulse = scene.pulses[0];
    handleFerrofieldPointerMove(scene, 120, 96, true);
    expect(pulse).toBeDefined();
    if (!pulse) {
      return;
    }
    const previousMaxRadius = pulse.maxRadius;

    syncFerrofieldScene(scene, 640, 360, options);
    expect(scene.width).toBe(640);
    expect(scene.height).toBe(360);
    expect(scene.pointer.x).toBeCloseTo(240, 6);
    expect(scene.pointer.y).toBeCloseTo(192, 6);
    expect(pulse.x).toBeCloseTo(200, 6);
    expect(pulse.y).toBeCloseTo(160, 6);
    expect(pulse.maxRadius).toBeCloseTo(previousMaxRadius * 2, 6);
    expect(scene.polarity).toBe(-1);

    const next = { ...options, seed: 43, spacing: 14, segmentLength: 50 };
    syncFerrofieldScene(scene, 640, 360, next);
    expect(scene.seed).toBe(43);
    expect(scene.spacing).toBe(14);
    expect(scene.segmentLength).toBeCloseTo(14 * 0.78, 6);
    expect(scene.time).toBe(0);
    expect(scene.polarity).toBe(1);
    expect(scene.pointer.active).toBe(false);
    expect(scene.pulses).toHaveLength(0);
  });
});

describe('ferrofield renderer', () => {
  it('draws layered filings and pulse arcs on a transparent DPR-capped canvas', () => {
    canvasContext = createFakeCanvasContext();
    const canvas = document.createElement('canvas');
    const renderer = new FerrofieldRenderer(canvas);
    const scene = createFerrofieldScene({
      width: 640,
      height: 360,
      options: defaultFerrofieldOptions,
    });
    handleFerrofieldPointerDown(scene, 320, 180);
    updateFerrofieldScene(scene, 0.12);

    renderer.resize(640, 360, 3);
    renderer.render(scene, { color: '#2a2a2a' });

    expect(canvas.width).toBe(1280);
    expect(canvas.height).toBe(720);
    expect(canvasContext?.clearRectCalls).toEqual([[0, 0, 1280, 720]]);
    expect(canvasContext?.transforms).toEqual([
      [1, 0, 0, 1, 0, 0],
      [2, 0, 0, 2, 0, 0],
    ]);
    expect(canvasContext?.lineToCalls).toBeGreaterThan(600);
    expect(canvasContext?.arcCalls).toBeGreaterThanOrEqual(5);
    expect(canvasContext?.strokeCalls).toBeGreaterThan(20);
    expect(canvasContext?.fillCalls).toBe(0);
    expect(canvasContext?.strokeStyles).toContain('#2a2a2a');
    expect(canvasContext?.alphas.some((alpha) => alpha < 0.2)).toBe(true);
    expect(canvasContext?.alphas.some((alpha) => alpha > 0.7)).toBe(true);

    renderer.destroy();
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
  });
});
