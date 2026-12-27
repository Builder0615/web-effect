import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountEffect } from '../src/adapters/vanilla';
import { inkEffect } from '../src/effects/ink';
import { defaultInkOptions, type InkOptions } from '../src/effects/ink/options';
import { InkRenderer } from '../src/effects/ink/renderer';
import {
  applyInkBloom,
  createInkScene,
  getInkBloomTarget,
  getInkMarkTarget,
  handleInkPointerLeave,
  handleInkPointerMove,
  syncInkScene,
  updateInkScene,
} from '../src/effects/ink/scene';

interface FakeCanvasContext {
  globalAlpha: number;
  globalCompositeOperation: GlobalCompositeOperation;
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  lineWidth: number;
  readonly clearRectCalls: Array<[number, number, number, number]>;
  readonly transforms: Array<[number, number, number, number, number, number]>;
  readonly gradientColors: string[];
  readonly operations: string[];
  readonly fillCount: number;
  readonly strokeCount: number;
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

const controllers: Array<{ destroy(): void }> = [];
let canvasContext: FakeCanvasContext | null = null;

function createFakeCanvasContext(): FakeCanvasContext {
  let arcCount = 0;
  let curveCount = 0;
  let fillCount = 0;
  let strokeCount = 0;
  const clearRectCalls: Array<[number, number, number, number]> = [];
  const transforms: Array<[number, number, number, number, number, number]> = [];
  const gradientColors: string[] = [];
  const operations: string[] = [];

  return {
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineCap: 'butt',
    lineJoin: 'miter',
    lineWidth: 1,
    get clearRectCalls() {
      return clearRectCalls;
    },
    get transforms() {
      return transforms;
    },
    get gradientColors() {
      return gradientColors;
    },
    get operations() {
      return operations;
    },
    setTransform(a, b, c, d, e, f) {
      transforms.push([a, b, c, d, e, f]);
      operations.push('setTransform');
    },
    clearRect(x, y, width, height) {
      clearRectCalls.push([x, y, width, height]);
      operations.push('clearRect');
    },
    createRadialGradient() {
      return {
        addColorStop(_offset: number, color: string) {
          gradientColors.push(color);
        },
      } as CanvasGradient;
    },
    beginPath() {
      operations.push('beginPath');
    },
    arc() {
      arcCount += 1;
    },
    moveTo() {
      operations.push('moveTo');
    },
    quadraticCurveTo() {
      curveCount += 1;
    },
    fill() {
      fillCount += 1;
      operations.push('fill');
    },
    stroke() {
      strokeCount += 1;
      operations.push('stroke');
    },
    get arcCount() {
      return arcCount;
    },
    get curveCount() {
      return curveCount;
    },
    get fillCount() {
      return fillCount;
    },
    get strokeCount() {
      return strokeCount;
    },
  } as FakeCanvasContext;
}

function mockMotion(matches: boolean): MediaQueryList {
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
  step(now: number): void;
} {
  let nextId = 0;
  const callbacks = new Map<number, FrameRequestCallback>();
  const request = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    nextId += 1;
    callbacks.set(nextId, callback);
    return nextId;
  });
  const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
    callbacks.delete(id);
  });

  return {
    request,
    cancel,
    step(now: number) {
      const pending = [...callbacks.entries()];
      callbacks.clear();
      for (const [, callback] of pending) {
        callback(now);
      }
    },
  };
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

function mountInk(
  options: Partial<InkOptions> = {},
  onEvent?: (event: { type: string; payload?: unknown }) => void,
) {
  const target = createTarget();
  const controller = mountEffect(
    inkEffect,
    target,
    { respectReducedMotion: false, ...options },
    { autoResize: false, onEvent },
  );
  controllers.push(controller);
  return { controller, target };
}

function mockCanvasRect(canvas: HTMLCanvasElement, width = 640, height = 360): void {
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

describe('ink effect lifecycle', () => {
  it('mounts a pure visual high-DPR canvas and cleans up all resources', () => {
    canvasContext = createFakeCanvasContext();
    vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(2);
    const frames = mockAnimationFrames();
    const { controller, target } = mountInk();

    const root = target.querySelector<HTMLElement>('.web-effect-ink-root');
    const canvas = target.querySelector<HTMLCanvasElement>('.web-effect-ink-canvas');
    expect(root).not.toBeNull();
    expect(root?.dataset.effectId).toBe('ink');
    expect(root?.dataset.interactive).toBe('true');
    expect(root?.textContent).toBe('');
    expect(root?.children).toHaveLength(1);
    expect(root?.querySelectorAll('button, a, input, p, span').length).toBe(0);
    expect(canvas?.getAttribute('aria-hidden')).toBe('true');
    expect(canvas?.width).toBe(1280);
    expect(canvas?.height).toBe(720);
    expect(canvasContext.clearRectCalls).toHaveLength(1);
    expect(canvasContext.transforms[0]).toEqual([2, 0, 0, 2, 0, 0]);
    expect(frames.request).toHaveBeenCalledTimes(1);

    controller.pause();
    expect(frames.cancel).toHaveBeenCalledTimes(1);
    controller.resume();
    expect(frames.request).toHaveBeenCalledTimes(2);

    controller.destroy();
    expect(target.querySelector('.web-effect-ink-root')).toBeNull();
    expect(canvas?.width).toBe(0);
    expect(canvas?.height).toBe(0);
    controller.destroy();
    expect(frames.cancel).toHaveBeenCalledTimes(2);
  });

  it('renders a complete static ink composition for reduced motion and resumes animation', () => {
    canvasContext = createFakeCanvasContext();
    const motion = mockMotion(false) as MediaQueryList & {
      trigger(nextMatches: boolean): void;
    };
    const frames = mockAnimationFrames();
    const { controller, target } = mountInk({
      respectReducedMotion: true,
    });

    const root = target.querySelector<HTMLElement>('.web-effect-ink-root');
    const canvas = target.querySelector<HTMLCanvasElement>('.web-effect-ink-canvas');
    expect(root?.dataset.reducedMotion).toBe('false');
    expect(frames.request).toHaveBeenCalledTimes(1);

    motion.trigger(true);
    expect(root?.dataset.reducedMotion).toBe('true');
    expect(canvas?.style.pointerEvents).toBe('none');
    expect(frames.cancel).toHaveBeenCalledTimes(1);
    expect(canvasContext.clearRectCalls.length).toBeGreaterThanOrEqual(2);
    expect(canvasContext.fillCount).toBeGreaterThan(0);
    expect(canvasContext.strokeCount).toBeGreaterThan(0);
    expect(canvasContext.gradientColors).toContain('#111111');
    expect(canvasContext.gradientColors).toContain('transparent');

    motion.trigger(false);
    expect(root?.dataset.reducedMotion).toBe('false');
    expect(canvas?.style.pointerEvents).toBe('auto');
    expect(frames.request).toHaveBeenCalledTimes(2);

    controller.pause();
    controller.resume();
    expect(frames.request).toHaveBeenCalledTimes(3);
  });

  it('emits bloom events on primary pointer input and disables pointer handling when interactive=false', () => {
    canvasContext = createFakeCanvasContext();
    const frames = mockAnimationFrames();
    const onEvent = vi.fn();
    const { controller, target } = mountInk(
      { interactive: false, bloomStrength: 1.5 },
      onEvent,
    );
    const root = target.querySelector<HTMLElement>('.web-effect-ink-root');
    const canvas = target.querySelector<HTMLCanvasElement>('.web-effect-ink-canvas');
    expect(root?.dataset.interactive).toBe('false');
    expect(canvas?.style.pointerEvents).toBe('none');
    expect(root?.style.cursor).toBe('default');
    if (!canvas) {
      return;
    }
    mockCanvasRect(canvas);

    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
        clientX: 320,
        clientY: 180,
      }),
    );
    expect(onEvent.mock.calls.filter(([event]) => event.type === 'ink:bloom')).toHaveLength(0);

    frames.step(16);
    frames.step(32);
    expect(frames.cancel).not.toHaveBeenCalled();
    expect(frames.request).toHaveBeenCalledTimes(3);
    expect(canvasContext.clearRectCalls.length).toBeGreaterThanOrEqual(3);

    controller.update({ interactive: true, autoBloom: true });
    expect(root?.dataset.interactive).toBe('true');
    expect(canvas.style.pointerEvents).toBe('auto');
    expect(root?.style.cursor).toBe('crosshair');

    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
        clientX: 320,
        clientY: 180,
      }),
    );

    const bloomEvents = onEvent.mock.calls.filter(([event]) => event.type === 'ink:bloom');
    expect(bloomEvents).toHaveLength(1);
    expect(bloomEvents[0]?.[0]).toEqual(
      expect.objectContaining({
        type: 'ink:bloom',
        payload: expect.objectContaining({
          type: 'bloom',
          x: 320,
          y: 180,
          radius: expect.any(Number),
          strength: 1.5,
        }),
      }),
    );
    const payload = bloomEvents[0]?.[0].payload as { radius: number; strength: number };
    expect(payload.radius).toBeGreaterThan(20);
    expect(payload.strength).toBe(1.5);

    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 2,
        pointerType: 'mouse',
        clientX: 200,
        clientY: 140,
      }),
    );
    expect(onEvent.mock.calls.filter(([event]) => event.type === 'ink:bloom')).toHaveLength(1);

    controller.pause();
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
        clientX: 200,
        clientY: 140,
      }),
    );
    expect(onEvent.mock.calls.filter(([event]) => event.type === 'ink:bloom')).toHaveLength(1);

    controller.resume();
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
        clientX: 240,
        clientY: 160,
      }),
    );
    expect(onEvent.mock.calls.filter(([event]) => event.type === 'ink:bloom')).toHaveLength(2);
  });

  it('scales the canvas at the highest supported pixel ratio through the renderer', () => {
    canvasContext = createFakeCanvasContext();
    const canvas = document.createElement('canvas');
    const renderer = new InkRenderer(canvas);
    renderer.resize(640, 360, 3);

    expect(canvas.width).toBe(1280);
    expect(canvas.height).toBe(720);

    const scene = createInkScene({
      width: 640,
      height: 360,
      options: defaultInkOptions,
    });
    renderer.render(scene, { color: '#654321' });

    expect(canvasContext.transforms).toEqual([[2, 0, 0, 2, 0, 0]]);
    expect(canvasContext.clearRectCalls).toEqual([[0, 0, 640, 360]]);
    expect(canvasContext.operations.indexOf('clearRect')).toBeGreaterThan(
      canvasContext.operations.indexOf('setTransform'),
    );
    expect(canvasContext.gradientColors).toContain('#654321');
    expect(canvasContext.fillCount).toBeGreaterThan(0);
    expect(canvasContext.strokeCount).toBeGreaterThan(0);

    renderer.destroy();
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
  });
});

describe('ink scene simulation', () => {
  it('creates deterministic multi-lobed blooms, trails and rings', () => {
    const first = createInkScene({
      width: 640,
      height: 360,
      options: defaultInkOptions,
    });
    const second = createInkScene({
      width: 640,
      height: 360,
      options: defaultInkOptions,
    });

    expect(first.blooms).toHaveLength(
      getInkBloomTarget(640, 360, defaultInkOptions.density),
    );
    expect(first.marks).toHaveLength(
      getInkMarkTarget(640, 360, defaultInkOptions.density),
    );
    expect(first.blooms.length).toBeGreaterThanOrEqual(4);
    expect(first.marks.length).toBeGreaterThan(15);
    expect(first.rings.length).toBeGreaterThanOrEqual(first.blooms.length);
    expect(first.blooms.every((bloom) => bloom.lobes.length >= 6)).toBe(true);
    expect(first.marks.every((mark) => mark.satellites.length >= 1)).toBe(true);
    expect(
      JSON.stringify({
        blooms: first.blooms,
        marks: first.marks,
        rings: first.rings,
      }),
    ).toBe(
      JSON.stringify({
        blooms: second.blooms,
        marks: second.marks,
        rings: second.rings,
      }),
    );
    expect(new Set(first.blooms.map((bloom) => `${bloom.x}:${bloom.y}`)).size).toBeGreaterThan(1);

    const empty = createInkScene({
      width: 640,
      height: 360,
      options: { ...defaultInkOptions, density: 0 },
    });
    expect(empty.blooms).toHaveLength(0);
    expect(empty.marks).toHaveLength(0);
    expect(empty.rings).toHaveLength(0);
  });

  it('spawns automatic ink events and expires blooms, marks and rings', () => {
    const scene = createInkScene({
      width: 640,
      height: 360,
      options: defaultInkOptions,
    });
    const initialBlooms = scene.blooms.length;
    const initialMarks = scene.marks.length;
    scene.autoTimer = 0;
    scene.markTimer = 0;
    scene.marks.pop();

    updateInkScene(scene, 0.05);
    expect(scene.blooms.length).toBe(initialBlooms + 1);
    expect(scene.marks.length).toBeGreaterThan(initialMarks - 1);
    expect(scene.autoTimer).toBeGreaterThan(0);
    expect(scene.markTimer).toBeGreaterThan(0);
    expect(scene.time).toBeCloseTo(0.05, 6);

    const bloom = scene.blooms[0];
    const mark = scene.marks[0];
    const ring = scene.rings[0];
    expect(bloom).toBeDefined();
    expect(mark).toBeDefined();
    expect(ring).toBeDefined();
    if (!bloom || !mark || !ring) {
      return;
    }

    scene.autoTimer = 100;
    scene.markTimer = 100;
    bloom.age = bloom.life - 0.01;
    mark.age = mark.life - 0.01;
    ring.life = 0.01;
    updateInkScene(scene, 0.05);

    expect(scene.blooms.some((entry) => entry.id === bloom.id)).toBe(false);
    expect(scene.marks.some((entry) => entry.id === mark.id)).toBe(false);
    expect(scene.rings.includes(ring)).toBe(false);

    const quiet = createInkScene({
      width: 640,
      height: 360,
      options: { ...defaultInkOptions, autoBloom: false },
    });
    const quietBlooms = quiet.blooms.length;
    const quietMarks = quiet.marks.length;
    quiet.autoTimer = 0;
    quiet.markTimer = 0;
    updateInkScene(quiet, 0.05);
    expect(quiet.blooms).toHaveLength(quietBlooms);
    expect(quiet.marks).toHaveLength(quietMarks);
  });

  it('creates pointer trails and expanding click blooms with splash details', () => {
    const scene = createInkScene({
      width: 640,
      height: 360,
      options: { ...defaultInkOptions, density: 0, autoBloom: false },
    });

    handleInkPointerMove(scene, 100, 100, 1);
    expect(scene.marks).toHaveLength(1);
    expect(scene.pointer.active).toBe(true);
    expect(scene.marks[0]?.tailLength).toBeGreaterThan((scene.marks[0]?.radius ?? 0) * 2);

    handleInkPointerMove(scene, 102, 100, 1.01);
    expect(scene.marks).toHaveLength(1);

    handleInkPointerMove(scene, 160, 108, 1.04);
    expect(scene.marks).toHaveLength(2);
    expect(scene.pointer.vx).toBeGreaterThan(0);
    expect(scene.marks[1]?.satellites.length).toBeGreaterThanOrEqual(1);

    const result = applyInkBloom(scene, 320, 180, 1.4, 1.3);
    expect(result.radius).toBeGreaterThan(20);
    expect(result.strength).toBe(1.4);
    expect(scene.blooms).toHaveLength(1);
    expect(scene.blooms[0]?.kind).toBe('pointer');
    expect(scene.blooms[0]?.lobes.length).toBeGreaterThanOrEqual(8);
    expect(scene.rings).toHaveLength(1);
    expect(scene.marks.length).toBeGreaterThanOrEqual(5);
    expect(scene.pointer.x).toBe(320);
    expect(scene.pointer.y).toBe(180);
    expect(scene.pointer.lastTime).toBeCloseTo(1.3, 6);

    const bloom = scene.blooms[0];
    const ring = scene.rings[0];
    expect(bloom).toBeDefined();
    expect(ring).toBeDefined();
    if (!bloom || !ring) {
      return;
    }
    const ringLife = ring.life;
    updateInkScene(scene, 0.05);
    expect(bloom.age).toBeCloseTo(0.05, 6);
    expect(ring.life).toBeLessThan(ringLife);

    handleInkPointerLeave(scene);
    expect(scene.pointer.active).toBe(false);
    expect(scene.pointer.vx).toBe(0);
    expect(scene.pointer.vy).toBe(0);

    const quietResult = applyInkBloom(scene, 200, 120, 0);
    expect(quietResult).toEqual({ radius: 0, strength: 0 });
    expect(scene.blooms).toHaveLength(1);
  });

  it('scales existing ink elements on resize and rebuilds on seed or density changes', () => {
    const options = { ...defaultInkOptions, seed: 42, density: 1 };
    const scene = createInkScene({ width: 320, height: 180, options });
    const bloom = scene.blooms[0];
    const mark = scene.marks[0];
    const ring = scene.rings[0];
    expect(bloom).toBeDefined();
    expect(mark).toBeDefined();
    expect(ring).toBeDefined();
    if (!bloom || !mark || !ring) {
      return;
    }

    const initialBloomX = bloom.x;
    const initialBloomRadius = bloom.baseRadius;
    const initialMarkX = mark.x;
    const initialMarkRadius = mark.radius;
    const initialMarkTail = mark.tailLength;
    const initialRingX = ring.x;
    const initialRingRadius = ring.maxRadius;

    syncInkScene(scene, 640, 360, options);
    expect(scene.width).toBe(640);
    expect(scene.height).toBe(360);
    expect(bloom.x).toBeCloseTo(initialBloomX * 2, 6);
    expect(bloom.baseRadius).toBeCloseTo(initialBloomRadius * 2, 6);
    expect(mark.x).toBeCloseTo(initialMarkX * 2, 6);
    expect(mark.radius).toBeCloseTo(initialMarkRadius * 2, 6);
    expect(mark.tailLength).toBeCloseTo(initialMarkTail * 2, 6);
    expect(ring.x).toBeCloseTo(initialRingX * 2, 6);
    expect(ring.maxRadius).toBeCloseTo(initialRingRadius * 2, 6);

    const resizedBloom = bloom.x;
    syncInkScene(scene, 640, 360, { ...options, seed: 43 });
    expect(scene.seed).toBe(43);
    expect(scene.time).toBe(0);
    expect(scene.blooms[0]?.x).not.toBe(resizedBloom);

    syncInkScene(scene, 640, 360, { ...options, density: 0 });
    expect(scene.blooms).toHaveLength(0);
    expect(scene.marks).toHaveLength(0);
    expect(scene.rings).toHaveLength(0);

    syncInkScene(scene, 640, 360, { ...options, density: 2 });
    expect(scene.blooms).toHaveLength(getInkBloomTarget(640, 360, 2));
    expect(scene.marks).toHaveLength(getInkMarkTarget(640, 360, 2));
  });
});
