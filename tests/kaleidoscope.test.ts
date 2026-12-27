import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountEffect } from '../src/adapters/vanilla';
import {
  defaultKaleidoscopeOptions,
  kaleidoscopeEffect,
  type KaleidoscopeBloomEvent,
  type KaleidoscopeOptions,
} from '../src/effects/kaleidoscope';
import { KaleidoscopeRenderer } from '../src/effects/kaleidoscope/renderer';
import {
  applyKaleidoscopeBloom,
  createKaleidoscopeScene,
  handleKaleidoscopePointerLeave,
  handleKaleidoscopePointerMove,
  syncKaleidoscopeScene,
  updateKaleidoscopeScene,
} from '../src/effects/kaleidoscope/scene';

interface FakeCanvasContext {
  readonly context: CanvasRenderingContext2D;
  readonly transforms: Array<[number, number, number, number, number, number]>;
  readonly clearRects: Array<[number, number, number, number]>;
  readonly gradientColors: string[];
  readonly quadraticPoints: Array<[number, number, number, number]>;
  readonly counts: {
    beginPath: number;
    fill: number;
    stroke: number;
  };
}

const controllers: Array<{ destroy(): void }> = [];

function createFakeCanvasContext(): FakeCanvasContext {
  const transforms: Array<[number, number, number, number, number, number]> = [];
  const clearRects: Array<[number, number, number, number]> = [];
  const gradientColors: string[] = [];
  const quadraticPoints: Array<[number, number, number, number]> = [];
  const counts = {
    beginPath: 0,
    fill: 0,
    stroke: 0,
  };

  const context = {
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineCap: 'butt',
    lineJoin: 'miter',
    lineWidth: 1,
    setTransform: vi.fn(
      (a: number, b: number, c: number, d: number, e: number, f: number) => {
        transforms.push([a, b, c, d, e, f]);
      },
    ),
    clearRect: vi.fn((x: number, y: number, width: number, height: number) => {
      clearRects.push([x, y, width, height]);
    }),
    createRadialGradient: vi.fn(() => ({
      addColorStop: vi.fn((_offset: number, color: string) => {
        gradientColors.push(color);
      }),
    })),
    beginPath: vi.fn(() => {
      counts.beginPath += 1;
    }),
    moveTo: vi.fn(),
    quadraticCurveTo: vi.fn(
      (controlX: number, controlY: number, x: number, y: number) => {
        quadraticPoints.push([controlX, controlY, x, y]);
      },
    ),
    arc: vi.fn(),
    fill: vi.fn(() => {
      counts.fill += 1;
    }),
    stroke: vi.fn(() => {
      counts.stroke += 1;
    }),
  } as unknown as CanvasRenderingContext2D;

  return {
    context,
    transforms,
    clearRects,
    gradientColors,
    quadraticPoints,
    counts,
  };
}

function mockMotion(matches: boolean): MediaQueryList & {
  trigger(nextMatches: boolean): void;
} {
  const listeners: Array<(event: MediaQueryListEvent) => void> = [];
  const mediaQuery = {
    matches,
    media: '(prefers-reduced-motion: reduce)',
    onchange: null,
    addEventListener: vi.fn(
      (
        _type: string,
        listener: EventListenerOrEventListenerObject | null,
      ) => {
        if (typeof listener === 'function') {
          listeners.push(listener as (event: MediaQueryListEvent) => void);
        }
      },
    ),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  } as unknown as MediaQueryList & {
    trigger(nextMatches: boolean): void;
  };
  vi.spyOn(window, 'matchMedia').mockReturnValue(mediaQuery);
  mediaQuery.trigger = (nextMatches: boolean) => {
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
  const request = vi
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementation((callback) => {
      nextId += 1;
      callbacks.set(nextId, callback);
      return nextId;
    });
  const cancel = vi
    .spyOn(window, 'cancelAnimationFrame')
    .mockImplementation((id) => {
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
  Object.defineProperty(target, 'clientWidth', {
    configurable: true,
    value: width,
  });
  Object.defineProperty(target, 'clientHeight', {
    configurable: true,
    value: height,
  });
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

function mountKaleidoscope(
  options: Partial<KaleidoscopeOptions> = {},
  onEvent?: (event: { type: string; payload?: unknown }) => void,
) {
  const target = createTarget();
  const controller = mountEffect(
    kaleidoscopeEffect,
    target,
    { respectReducedMotion: false, ...options },
    { autoResize: false, onEvent },
  );
  controllers.push(controller);
  return { controller, target };
}

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => null,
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

describe('kaleidoscope public API and lifecycle', () => {
  it('exports the completed default option set and event contract', () => {
    const options: KaleidoscopeOptions = defaultKaleidoscopeOptions;
    const event: KaleidoscopeBloomEvent = {
      type: 'bloom',
      x: 320,
      y: 180,
      strength: 1,
      segments: 8,
      radius: 32,
    };

    expect(kaleidoscopeEffect.id).toBe('kaleidoscope');
    expect(kaleidoscopeEffect.name).toBe('Kaleidoscope');
    expect(options).toEqual({
      segments: 8,
      brushSize: 4.5,
      fade: 1,
      autoDraw: true,
      bloomStrength: 1,
      color: '#111111',
      interactive: true,
      seed: 1996,
      respectReducedMotion: true,
    });
    expect(event.type).toBe('bloom');
  });

  it('mounts a transparent pure-visual high-DPR canvas and destroys idempotently', () => {
    const fake = createFakeCanvasContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      fake.context,
    );
    vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(2);
    const frames = mockAnimationFrames();
    const onEvent = vi.fn();
    const { controller, target } = mountKaleidoscope({}, onEvent);

    const root = target.querySelector<HTMLElement>(
      '.web-effect-kaleidoscope-root',
    );
    const canvas = target.querySelector<HTMLCanvasElement>(
      '.web-effect-kaleidoscope-canvas',
    );
    expect(root).not.toBeNull();
    expect(root?.dataset.effectId).toBe('kaleidoscope');
    expect(root?.dataset.interactive).toBe('true');
    expect(root?.dataset.reducedMotion).toBe('false');
    expect(root?.children).toHaveLength(1);
    expect(root?.textContent).toBe('');
    expect(
      root?.querySelectorAll('button, a, input, textarea, p, span'),
    ).toHaveLength(0);
    expect(root?.style.backgroundColor).toBe('');
    expect(canvas?.getAttribute('aria-hidden')).toBe('true');
    expect(canvas?.style.backgroundColor).toBe('');
    expect(canvas?.width).toBe(1280);
    expect(canvas?.height).toBe(720);
    expect(fake.transforms[0]).toEqual([2, 0, 0, 2, 0, 0]);
    expect(fake.clearRects[0]).toEqual([0, 0, 640, 360]);
    expect(fake.gradientColors).toContain('#111111');
    expect(fake.gradientColors).toContain('transparent');
    expect(fake.quadraticPoints.length).toBeGreaterThan(0);
    expect(frames.request).toHaveBeenCalledTimes(1);

    controller.pause();
    expect(frames.cancel).toHaveBeenCalledTimes(1);
    controller.resume();
    expect(frames.request).toHaveBeenCalledTimes(2);

    controller.destroy();
    expect(target.querySelector('.web-effect-kaleidoscope-root')).toBeNull();
    expect(canvas?.width).toBe(0);
    expect(canvas?.height).toBe(0);
    expect(frames.cancel).toHaveBeenCalledTimes(2);

    controller.destroy();
    expect(frames.cancel).toHaveBeenCalledTimes(2);
    expect(onEvent.mock.calls.filter(([event]) => event.type === 'kaleidoscope:bloom')).toHaveLength(0);
  });

  it('resizes both canvas backing dimensions and scene coordinates', () => {
    const fake = createFakeCanvasContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      fake.context,
    );
    mockAnimationFrames();
    const { controller, target } = mountKaleidoscope();
    const canvas = target.querySelector<HTMLCanvasElement>(
      '.web-effect-kaleidoscope-canvas',
    );
    expect(canvas?.width).toBe(640);

    Object.defineProperty(target, 'clientWidth', {
      configurable: true,
      value: 800,
    });
    Object.defineProperty(target, 'clientHeight', {
      configurable: true,
      value: 450,
    });
    vi.mocked(target.getBoundingClientRect).mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 800,
      bottom: 450,
      width: 800,
      height: 450,
      toJSON: () => ({}),
    } as DOMRect);

    controller.resize();
    expect(canvas?.width).toBe(800);
    expect(canvas?.height).toBe(450);
    expect(fake.clearRects.at(-1)).toEqual([0, 0, 800, 450]);
  });

  it('renders a complete static composition for reduced motion and resumes when allowed', () => {
    const fake = createFakeCanvasContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      fake.context,
    );
    const motion = mockMotion(true);
    const frames = mockAnimationFrames();
    const onEvent = vi.fn();
    const { controller, target } = mountKaleidoscope(
      { respectReducedMotion: true },
      onEvent,
    );
    const root = target.querySelector<HTMLElement>(
      '.web-effect-kaleidoscope-root',
    );
    const canvas = target.querySelector<HTMLCanvasElement>(
      '.web-effect-kaleidoscope-canvas',
    );
    expect(root?.dataset.reducedMotion).toBe('true');
    expect(canvas?.style.pointerEvents).toBe('none');
    expect(frames.request).not.toHaveBeenCalled();
    expect(fake.clearRects).toHaveLength(1);
    expect(fake.counts.fill).toBeGreaterThan(0);
    expect(fake.counts.stroke).toBeGreaterThan(0);
    expect(fake.quadraticPoints.length).toBeGreaterThan(0);
    expect(fake.gradientColors).toContain('#111111');
    expect(fake.gradientColors).toContain('transparent');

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
    expect(onEvent.mock.calls.filter(([event]) => event.type === 'kaleidoscope:bloom')).toHaveLength(0);

    motion.trigger(false);
    expect(root?.dataset.reducedMotion).toBe('false');
    expect(canvas.style.pointerEvents).toBe('auto');
    expect(frames.request).toHaveBeenCalledTimes(1);

    motion.trigger(true);
    expect(root?.dataset.reducedMotion).toBe('true');
    expect(canvas.style.pointerEvents).toBe('none');
    expect(frames.cancel).toHaveBeenCalledTimes(1);
    expect(fake.clearRects.length).toBeGreaterThanOrEqual(2);

    controller.update({ respectReducedMotion: false });
    expect(root?.dataset.reducedMotion).toBe('false');
    expect(frames.request).toHaveBeenCalledTimes(2);
  });

  it('emits bloom payloads for clicks and touch, ignores pause and interactive=false, and clamps strengths', () => {
    const fake = createFakeCanvasContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      fake.context,
    );
    const frames = mockAnimationFrames();
    const onEvent = vi.fn();
    const { controller, target } = mountKaleidoscope(
      { bloomStrength: 1.5 },
      onEvent,
    );
    const root = target.querySelector<HTMLElement>(
      '.web-effect-kaleidoscope-root',
    );
    const canvas = target.querySelector<HTMLCanvasElement>(
      '.web-effect-kaleidoscope-canvas',
    );
    expect(canvas).not.toBeNull();
    if (!canvas) {
      return;
    }
    mockCanvasRect(canvas);

    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 2,
        pointerType: 'mouse',
        clientX: 100,
        clientY: 80,
      }),
    );
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
        clientX: 320,
        clientY: 180,
      }),
    );

    const bloomEvents = () =>
      onEvent.mock.calls.filter(
        ([event]) => event.type === 'kaleidoscope:bloom',
      );
    expect(bloomEvents()).toHaveLength(1);
    expect(bloomEvents()[0]?.[0]).toEqual({
      type: 'kaleidoscope:bloom',
      payload: {
        type: 'bloom',
        x: 320,
        y: 180,
        strength: 1.5,
        segments: 8,
        radius: expect.any(Number),
      },
    });
    expect(
      (bloomEvents()[0]?.[0].payload as KaleidoscopeBloomEvent).radius,
    ).toBeGreaterThan(20);

    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerType: 'touch',
        clientX: 160,
        clientY: 90,
      }),
    );
    expect(bloomEvents()).toHaveLength(2);

    controller.pause();
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
        clientX: 200,
        clientY: 100,
      }),
    );
    expect(bloomEvents()).toHaveLength(2);

    controller.resume();
    controller.update({ interactive: false });
    expect(root?.dataset.interactive).toBe('false');
    expect(root?.style.cursor).toBe('default');
    expect(canvas.style.pointerEvents).toBe('none');
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
        clientX: 240,
        clientY: 120,
      }),
    );
    expect(bloomEvents()).toHaveLength(2);

    controller.update({
      interactive: true,
      segments: 100,
      brushSize: 999,
      fade: 0,
      bloomStrength: 100,
      color: '   ',
    });
    expect(canvas.style.pointerEvents).toBe('auto');
    fake.gradientColors.length = 0;
    frames.step(16);
    expect(fake.gradientColors).toContain('#111111');

    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
        clientX: 200,
        clientY: 100,
      }),
    );
    expect(bloomEvents()).toHaveLength(3);
    expect(bloomEvents()[2]?.[0].payload).toEqual(
      expect.objectContaining({
        type: 'bloom',
        x: 200,
        y: 100,
        strength: 3,
        segments: 24,
        radius: expect.any(Number),
      }),
    );
    expect(
      (bloomEvents()[2]?.[0].payload as KaleidoscopeBloomEvent).radius,
    ).toBeLessThanOrEqual(96);

    controller.update({ bloomStrength: 0 });
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
        clientX: 220,
        clientY: 110,
      }),
    );
    expect(bloomEvents()).toHaveLength(4);
    expect(bloomEvents()[3]?.[0].payload).toEqual(
      expect.objectContaining({
        strength: 0,
        radius: 0,
      }),
    );
  });

  it('draws continuous pointer strokes while dragging and blooms only on primary down', () => {
    const fake = createFakeCanvasContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      fake.context,
    );
    const frames = mockAnimationFrames();
    const onEvent = vi.fn();
    const { target } = mountKaleidoscope({ autoDraw: false }, onEvent);
    const canvas = target.querySelector<HTMLCanvasElement>(
      '.web-effect-kaleidoscope-canvas',
    );
    expect(canvas).not.toBeNull();
    if (!canvas) {
      return;
    }
    mockCanvasRect(canvas);
    fake.quadraticPoints.length = 0;

    canvas.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        pointerType: 'mouse',
        clientX: 120,
        clientY: 110,
      }),
    );
    canvas.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        pointerType: 'mouse',
        clientX: 180,
        clientY: 130,
      }),
    );
    canvas.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        pointerType: 'mouse',
        clientX: 250,
        clientY: 150,
      }),
    );
    expect(fake.quadraticPoints).toHaveLength(0);
    frames.step(16);
    expect(fake.quadraticPoints.length).toBeGreaterThan(0);
    expect(onEvent.mock.calls.filter(([event]) => event.type === 'kaleidoscope:bloom')).toHaveLength(0);

    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
        clientX: 300,
        clientY: 160,
      }),
    );
    expect(onEvent.mock.calls.filter(([event]) => event.type === 'kaleidoscope:bloom')).toHaveLength(1);

    canvas.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        pointerType: 'mouse',
        clientX: 360,
        clientY: 170,
      }),
    );
    frames.step(32);
    expect(onEvent.mock.calls.filter(([event]) => event.type === 'kaleidoscope:bloom')).toHaveLength(1);
  });
});

describe('kaleidoscope scene simulation and rendering', () => {
  it('creates deterministic planted compositions and repeatable pointer outcomes', () => {
    const first = createKaleidoscopeScene({
      width: 640,
      height: 360,
      options: defaultKaleidoscopeOptions,
    });
    const second = createKaleidoscopeScene({
      width: 640,
      height: 360,
      options: defaultKaleidoscopeOptions,
    });

    expect(first.strokes.length).toBeGreaterThanOrEqual(4);
    expect(first.strokes.every((stroke) => stroke.kind === 'ambient')).toBe(true);
    expect(first.strokes.every((stroke) => stroke.points.length >= 20)).toBe(true);
    expect(first.blooms.length).toBe(2);
    expect(first.blooms.every((bloom) => bloom.strength > 0)).toBe(true);
    expect(
      JSON.stringify({ strokes: first.strokes, blooms: first.blooms }),
    ).toBe(
      JSON.stringify({ strokes: second.strokes, blooms: second.blooms }),
    );
    expect(
      new Set(first.strokes.map((stroke) => `${stroke.points[0]?.x}:${stroke.points[0]?.y}`)).size,
    ).toBeGreaterThan(1);

    handleKaleidoscopePointerMove(first, 140, 100, 1);
    handleKaleidoscopePointerMove(first, 190, 115, 1.03);
    applyKaleidoscopeBloom(first, 320, 180, 1.2);
    updateKaleidoscopeScene(first, 0.05);

    handleKaleidoscopePointerMove(second, 140, 100, 1);
    handleKaleidoscopePointerMove(second, 190, 115, 1.03);
    applyKaleidoscopeBloom(second, 320, 180, 1.2);
    updateKaleidoscopeScene(second, 0.05);

    expect(first.rngState).toBe(second.rngState);
    expect(first.time).toBe(second.time);
    expect(JSON.stringify(first.strokes)).toBe(JSON.stringify(second.strokes));
    expect(JSON.stringify(first.blooms)).toBe(JSON.stringify(second.blooms));

    const different = createKaleidoscopeScene({
      width: 640,
      height: 360,
      options: { ...defaultKaleidoscopeOptions, seed: 1997 },
    });
    expect(JSON.stringify(different.strokes)).not.toBe(
      JSON.stringify(first.strokes),
    );

    const quiet = createKaleidoscopeScene({
      width: 640,
      height: 360,
      options: {
        ...defaultKaleidoscopeOptions,
        bloomStrength: 0,
      },
    });
    expect(quiet.blooms).toHaveLength(0);
    expect(applyKaleidoscopeBloom(quiet, 320, 180, 0)).toEqual({
      radius: 0,
      strength: 0,
    });
  });

  it('automatically adds restrained strokes, lets the scene expire, and respects autoDraw=false', () => {
    const active = createKaleidoscopeScene({
      width: 640,
      height: 360,
      options: defaultKaleidoscopeOptions,
    });
    const initialStrokes = active.strokes.length;
    active.nextAmbientAt = 0;
    updateKaleidoscopeScene(active, 0.05);
    expect(active.time).toBeCloseTo(0.05, 6);
    expect(active.strokes).toHaveLength(initialStrokes + 1);
    expect(active.strokes.at(-1)?.kind).toBe('ambient');
    expect(active.strokes.at(-1)?.age).toBe(0);
    expect(active.nextAmbientAt).toBeGreaterThan(0);

    const firstStroke = active.strokes[0];
    const firstBloom = active.blooms[0];
    expect(firstStroke).toBeDefined();
    expect(firstBloom).toBeDefined();
    if (!firstStroke || !firstBloom) {
      return;
    }
    active.nextAmbientAt = 100;
    firstStroke.age = firstStroke.life - 0.01;
    firstBloom.age = firstBloom.life - 0.01;
    updateKaleidoscopeScene(active, 0.05);
    expect(active.strokes.some((stroke) => stroke.id === firstStroke.id)).toBe(false);
    expect(active.blooms.some((bloom) => bloom.id === firstBloom.id)).toBe(false);

    const quiet = createKaleidoscopeScene({
      width: 640,
      height: 360,
      options: {
        ...defaultKaleidoscopeOptions,
        autoDraw: false,
      },
    });
    const quietCount = quiet.strokes.length;
    quiet.nextAmbientAt = 0;
    updateKaleidoscopeScene(quiet, 0.05);
    expect(quiet.strokes).toHaveLength(quietCount);
  });

  it('records one continuous drag stroke, pointers states, and expanding bloom metadata', () => {
    const scene = createKaleidoscopeScene({
      width: 640,
      height: 360,
      options: {
        ...defaultKaleidoscopeOptions,
        autoDraw: false,
      },
    });
    const initialStrokeCount = scene.strokes.length;
    const initialBloomCount = scene.blooms.length;

    handleKaleidoscopePointerMove(scene, 100, 100, 1, 0.6);
    const pointerStroke = scene.strokes.at(-1);
    expect(scene.strokes).toHaveLength(initialStrokeCount + 1);
    expect(pointerStroke?.kind).toBe('pointer');
    expect(pointerStroke?.points).toHaveLength(1);
    expect(scene.pointer.active).toBe(true);
    expect(scene.pointer.strokeId).toBe(pointerStroke?.id);

    handleKaleidoscopePointerMove(scene, 100.4, 100.2, 1.01, 0.6);
    expect(pointerStroke?.points).toHaveLength(1);

    handleKaleidoscopePointerMove(scene, 150, 112, 1.03, 0.85);
    handleKaleidoscopePointerMove(scene, 210, 138, 1.07, 0.95);
    expect(scene.strokes).toHaveLength(initialStrokeCount + 1);
    expect(pointerStroke?.points).toHaveLength(3);
    expect(pointerStroke?.points[1]).toEqual({
      x: 150,
      y: 112,
      pressure: 0.85,
    });
    expect(scene.pointer.vx).toBeGreaterThan(0);

    handleKaleidoscopePointerLeave(scene);
    expect(scene.pointer.active).toBe(false);
    expect(scene.pointer.vx).toBe(0);
    expect(scene.pointer.vy).toBe(0);
    expect(scene.pointer.strokeId).toBeNull();

    const result = applyKaleidoscopeBloom(scene, 320, 180, 1.4);
    const bloom = scene.blooms.at(-1);
    expect(result.strength).toBe(1.4);
    expect(result.radius).toBeGreaterThan(20);
    expect(scene.blooms).toHaveLength(initialBloomCount + 1);
    expect(bloom).toEqual(
      expect.objectContaining({
        x: 320,
        y: 180,
        age: 0,
        baseRadius: result.radius,
        strength: 1.4,
      }),
    );
    expect(bloom?.petals ?? 0).toBeGreaterThanOrEqual(4);
    expect(bloom?.life ?? 0).toBeGreaterThan(1);

    if (!bloom) {
      return;
    }
    updateKaleidoscopeScene(scene, 0.05);
    expect(bloom.age).toBeCloseTo(0.05, 6);
    bloom.age = bloom.life - 0.01;
    updateKaleidoscopeScene(scene, 0.05);
    expect(scene.blooms.some((entry) => entry.id === bloom.id)).toBe(false);
  });

  it('scales artwork on resize and rebuilds deterministically when the seed changes', () => {
    const options = {
      ...defaultKaleidoscopeOptions,
      seed: 42,
      autoDraw: false,
    };
    const scene = createKaleidoscopeScene({
      width: 320,
      height: 180,
      options,
    });
    handleKaleidoscopePointerMove(scene, 80, 45, 1);
    handleKaleidoscopePointerMove(scene, 90, 50, 1.03);
    applyKaleidoscopeBloom(scene, 160, 90, 1.2);
    const stroke = scene.strokes.at(-1);
    const bloom = scene.blooms.at(-1);
    expect(stroke).toBeDefined();
    expect(bloom).toBeDefined();
    if (!stroke || !bloom) {
      return;
    }
    const point = stroke.points[0];
    expect(point).toBeDefined();
    if (!point) {
      return;
    }
    const initialPointX = point.x;
    const initialPointY = point.y;
    const initialBlooms = scene.blooms.length;
    const initialBloomX = bloom.x;
    const initialRadius = bloom.baseRadius;

    syncKaleidoscopeScene(scene, 640, 360, options);
    expect(scene.width).toBe(640);
    expect(scene.height).toBe(360);
    expect(point.x).toBeCloseTo(initialPointX * 2, 5);
    expect(point.y).toBeCloseTo(initialPointY * 2, 5);
    expect(scene.pointer.x).toBeCloseTo(320, 5);
    expect(scene.pointer.y).toBeCloseTo(180, 5);
    expect(scene.blooms).toHaveLength(initialBlooms);
    expect(bloom.x).toBeCloseTo(initialBloomX * 2, 5);
    expect(bloom.baseRadius).toBeCloseTo(initialRadius * 2, 5);

    const previousStrokeX = point.x;
    syncKaleidoscopeScene(scene, 640, 360, { ...options, seed: 43 });
    expect(scene.seed).toBe(43);
    expect(scene.time).toBe(0);
    expect(scene.pointer.active).toBe(false);
    expect(scene.strokes[0]?.points[0]?.x).not.toBe(previousStrokeX);

    syncKaleidoscopeScene(scene, 640, 360, {
      ...options,
      seed: 43,
      segments: 12,
      brushSize: 8,
      fade: 2,
      autoDraw: false,
      bloomStrength: 2,
    });
    expect(scene.segments).toBe(12);
    expect(scene.brushSize).toBe(8);
    expect(scene.fade).toBe(2);
    expect(scene.autoDraw).toBe(false);
    expect(scene.bloomStrength).toBe(2);
  });

  it('mirrors pointer strokes across every radial sector and reflection axis', () => {
    const fake = createFakeCanvasContext();
    const canvas = document.createElement('canvas');
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      fake.context,
    );
    const renderer = new KaleidoscopeRenderer(canvas);
    const options = {
      ...defaultKaleidoscopeOptions,
      autoDraw: false,
      bloomStrength: 0,
    };
    const scene = createKaleidoscopeScene({
      width: 320,
      height: 180,
      options,
    });
    scene.strokes = [];
    scene.blooms = [];
    handleKaleidoscopePointerMove(scene, 260, 130, 1);
    handleKaleidoscopePointerMove(scene, 290, 135, 1.03);

    renderer.resize(320, 180, 3);
    expect(canvas.width).toBe(640);
    expect(canvas.height).toBe(360);
    renderer.render(scene, { color: '#123456' });

    const copyCount = scene.segments * 2;
    expect(fake.quadraticPoints).toHaveLength(copyCount);
    expect(fake.counts.stroke).toBe(3);
    expect(fake.quadraticPoints[0]).toEqual([260, 130, 290, 135]);
    expect(fake.quadraticPoints[scene.segments]).toEqual([
      260,
      50,
      290,
      45,
    ]);
    const rotated = fake.quadraticPoints[1];
    expect(rotated).toBeDefined();
    expect(rotated?.[0]).toBeCloseTo(202.4264, 3);
    expect(rotated?.[1]).toBeCloseTo(188.9949, 3);
    expect(rotated?.[2]).toBeCloseTo(220.1036, 3);
    expect(rotated?.[3]).toBeCloseTo(213.7437, 3);
    expect(fake.transforms.at(-1)).toEqual([2, 0, 0, 2, 0, 0]);
    expect(fake.clearRects.at(-1)).toEqual([0, 0, 320, 180]);

    renderer.resize(320, 180, 0.5);
    expect(canvas.width).toBe(320);
    expect(canvas.height).toBe(180);
    renderer.resize(320, 180, 1.5);
    expect(canvas.width).toBe(480);
    expect(canvas.height).toBe(270);

    renderer.destroy();
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
  });
});
