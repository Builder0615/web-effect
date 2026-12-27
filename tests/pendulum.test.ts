import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountEffect } from '../src/adapters/vanilla';
import {
  defaultPendulumOptions,
  pendulumEffect,
  type PendulumOptions,
} from '../src/effects/pendulum';
import { PendulumRenderer } from '../src/effects/pendulum/renderer';
import {
  createPendulumScene,
  getPendulumCount,
  getPendulumLayout,
  handlePendulumPointerDown,
  handlePendulumPointerLeave,
  handlePendulumPointerMove,
  samplePendulum,
  syncPendulumScene,
  triggerPendulumSurge,
  updatePendulumScene,
} from '../src/effects/pendulum/scene';

interface FakeCanvasContext {
  globalAlpha: number;
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  lineWidth: number;
  readonly clearRectCalls: Array<[number, number, number, number]>;
  readonly fillRectCalls: Array<[number, number, number, number]>;
  readonly transforms: Array<[number, number, number, number, number, number]>;
  readonly gradientColors: string[];
  readonly paintedColors: string[];
  readonly operations: string[];
  readonly arcCount: number;
  readonly curveCount: number;
  readonly fillCount: number;
  readonly strokeCount: number;
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
  clearRect(x: number, y: number, width: number, height: number): void;
  fillRect(x: number, y: number, width: number, height: number): void;
  createRadialGradient(
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number,
  ): CanvasGradient;
  beginPath(): void;
  arc(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
  ): void;
  moveTo(x: number, y: number): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  fill(): void;
  stroke(): void;
}

const controllers: Array<{ destroy(): void }> = [];
let canvasContext: FakeCanvasContext | null = null;

function createFakeCanvasContext(): FakeCanvasContext {
  let fillStyle: string | CanvasGradient | CanvasPattern = '#000000';
  let strokeStyle: string | CanvasGradient | CanvasPattern = '#000000';
  let arcCount = 0;
  let curveCount = 0;
  let fillCount = 0;
  let strokeCount = 0;
  const clearRectCalls: Array<[number, number, number, number]> = [];
  const fillRectCalls: Array<[number, number, number, number]> = [];
  const transforms: Array<[number, number, number, number, number, number]> = [];
  const gradientColors: string[] = [];
  const paintedColors: string[] = [];
  const operations: string[] = [];

  return {
    globalAlpha: 1,
    get fillStyle() {
      return fillStyle;
    },
    set fillStyle(value) {
      fillStyle = value;
      if (typeof value === 'string') {
        paintedColors.push(value);
      }
    },
    get strokeStyle() {
      return strokeStyle;
    },
    set strokeStyle(value) {
      strokeStyle = value;
      if (typeof value === 'string') {
        paintedColors.push(value);
      }
    },
    lineCap: 'butt',
    lineJoin: 'miter',
    lineWidth: 1,
    get clearRectCalls() {
      return clearRectCalls;
    },
    get fillRectCalls() {
      return fillRectCalls;
    },
    get transforms() {
      return transforms;
    },
    get gradientColors() {
      return gradientColors;
    },
    get paintedColors() {
      return paintedColors;
    },
    get operations() {
      return operations;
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
    setTransform(a, b, c, d, e, f) {
      transforms.push([a, b, c, d, e, f]);
      operations.push('setTransform');
    },
    clearRect(x, y, width, height) {
      clearRectCalls.push([x, y, width, height]);
      operations.push('clearRect');
    },
    fillRect(x, y, width, height) {
      fillRectCalls.push([x, y, width, height]);
      operations.push('fillRect');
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
    addEventListener: vi.fn(
      (_type: string, listener: EventListenerOrEventListenerObject) => {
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

function mountPendulum(
  options: Partial<PendulumOptions> = {},
  onEvent?: (event: { type: string; payload?: unknown }) => void,
) {
  const target = createTarget();
  const controller = mountEffect(
    pendulumEffect,
    target,
    { respectReducedMotion: false, ...options },
    { autoResize: false, onEvent },
  );
  controllers.push(controller);
  return { controller, target };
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

describe('pendulum effect lifecycle', () => {
  it('mounts a pure transparent visual canvas and cleans up idempotently', () => {
    canvasContext = createFakeCanvasContext();
    vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(2.5);
    const frames = mockAnimationFrames();
    const { controller, target } = mountPendulum();

    const root = target.querySelector<HTMLElement>('.web-effect-pendulum-root');
    const canvas = target.querySelector<HTMLCanvasElement>('.web-effect-pendulum-canvas');
    expect(root).not.toBeNull();
    expect(root?.dataset.effectId).toBe('pendulum');
    expect(root?.dataset.interactive).toBe('true');
    expect(root?.textContent).toBe('');
    expect(root?.children).toHaveLength(1);
    expect(root?.querySelector('canvas')).toBe(canvas);
    expect(root?.querySelectorAll('button, a, input, p, span, h1, h2, h3')).toHaveLength(0);
    expect(canvas?.getAttribute('aria-hidden')).toBe('true');
    expect(canvas?.width).toBe(1280);
    expect(canvas?.height).toBe(720);
    expect(canvasContext?.clearRectCalls).toHaveLength(1);
    expect(canvasContext?.fillRectCalls).toHaveLength(0);
    expect(canvasContext?.transforms[0]).toEqual([2, 0, 0, 2, 0, 0]);
    expect(canvasContext?.paintedColors).toContain('#111111');
    expect(canvasContext?.gradientColors).toContain('#111111');
    expect(canvasContext?.fillCount).toBeGreaterThan(0);
    expect(canvasContext?.strokeCount).toBeGreaterThan(0);
    expect(frames.request).toHaveBeenCalledTimes(1);

    controller.pause();
    expect(frames.cancel).toHaveBeenCalledTimes(1);
    controller.resume();
    expect(frames.request).toHaveBeenCalledTimes(2);
    frames.step(16);
    frames.step(32);
    expect(canvasContext?.clearRectCalls.length).toBeGreaterThanOrEqual(3);

    controller.destroy();
    expect(target.querySelector('.web-effect-pendulum-root')).toBeNull();
    expect(canvas?.width).toBe(0);
    expect(canvas?.height).toBe(0);
    controller.destroy();
    expect(frames.cancel).toHaveBeenCalledTimes(2);
  });

  it('caps backing resolution at 2x and limits narrow-screen pendulum geometry', () => {
    canvasContext = createFakeCanvasContext();
    const canvas = document.createElement('canvas');
    const renderer = new PendulumRenderer(canvas);

    renderer.resize(333, 187, 3);
    expect(canvas.width).toBe(666);
    expect(canvas.height).toBe(374);
    renderer.resize(333, 187, 1.5);
    expect(canvas.width).toBe(500);
    expect(canvas.height).toBe(281);

    const wideLayout = getPendulumLayout(960, 480, 18, 18);
    const narrowLayout = getPendulumLayout(300, 220, 18, 18);
    expect(getPendulumCount(960, 18)).toBe(18);
    expect(getPendulumCount(300, 18)).toBeLessThan(18);
    expect(narrowLayout.count).toBeLessThan(wideLayout.count);
    expect(narrowLayout.compact).toBe(true);
    expect(narrowLayout.rodLengthPeak).toBeLessThan(wideLayout.rodLengthPeak);
    expect(narrowLayout.spacing).toBeGreaterThan(0);

    const scene = createPendulumScene({
      width: 640,
      height: 360,
      options: defaultPendulumOptions,
    });
    renderer.render(scene, { color: '#654321' });
    expect(canvasContext?.transforms[0]).toEqual([1.5, 0, 0, 1.5, 0, 0]);
    expect(canvasContext?.clearRectCalls[0]).toEqual([0, 0, 333, 187]);
    expect(canvasContext?.gradientColors).toContain('#654321');

    renderer.destroy();
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
  });

  it('renders a complete static choir for reduced motion and resumes cleanly', () => {
    canvasContext = createFakeCanvasContext();
    const motion = mockMotion(false);
    const frames = mockAnimationFrames();
    const { controller, target } = mountPendulum({ respectReducedMotion: true });

    const root = target.querySelector<HTMLElement>('.web-effect-pendulum-root');
    const canvas = target.querySelector<HTMLCanvasElement>('.web-effect-pendulum-canvas');
    expect(root?.dataset.reducedMotion).toBe('false');
    expect(frames.request).toHaveBeenCalledTimes(1);

    motion.trigger(true);
    expect(root?.dataset.reducedMotion).toBe('true');
    expect(canvas?.style.pointerEvents).toBe('none');
    expect(root?.style.cursor).toBe('default');
    expect(frames.cancel).toHaveBeenCalledTimes(1);
    expect(canvasContext?.clearRectCalls.length).toBeGreaterThanOrEqual(2);
    expect(canvasContext?.arcCount).toBeGreaterThan(40);
    expect(canvasContext?.curveCount).toBeGreaterThan(20);
    expect(canvasContext?.fillCount).toBeGreaterThan(15);
    expect(canvasContext?.strokeCount).toBeGreaterThan(20);
    expect(canvasContext?.paintedColors).toContain('#111111');

    motion.trigger(false);
    expect(root?.dataset.reducedMotion).toBe('false');
    expect(canvas?.style.pointerEvents).toBe('auto');
    expect(frames.request).toHaveBeenCalledTimes(2);

    controller.update({ respectReducedMotion: false });
    motion.trigger(true);
    expect(root?.dataset.reducedMotion).toBe('false');
    controller.update({ respectReducedMotion: true });
    expect(root?.dataset.reducedMotion).toBe('true');
    expect(frames.cancel).toHaveBeenCalledTimes(2);

    controller.resume();
    expect(frames.request).toHaveBeenCalledTimes(2);
  });

  it('emits surge events only for enabled primary input outside pause', () => {
    canvasContext = createFakeCanvasContext();
    mockAnimationFrames();
    const onEvent = vi.fn();
    const { controller, target } = mountPendulum(
      { interactive: false, surgeStrength: 1.5 },
      onEvent,
    );
    const root = target.querySelector<HTMLElement>('.web-effect-pendulum-root');
    const canvas = target.querySelector<HTMLCanvasElement>('.web-effect-pendulum-canvas');
    expect(root?.dataset.interactive).toBe('false');
    expect(canvas?.style.pointerEvents).toBe('none');
    expect(root?.style.cursor).toBe('default');
    if (!canvas) {
      return;
    }
    mockCanvasRect(canvas);

    const surgeEvents = () =>
      onEvent.mock.calls.filter(([event]) => event.type === 'pendulum:surge');
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
        clientX: 320,
        clientY: 180,
      }),
    );
    expect(surgeEvents()).toHaveLength(0);

    controller.update({ interactive: true });
    expect(root?.dataset.interactive).toBe('true');
    expect(canvas.style.pointerEvents).toBe('auto');
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
        clientX: 320,
        clientY: 180,
      }),
    );
    expect(surgeEvents()).toHaveLength(1);
    expect(surgeEvents()[0]?.[0]).toEqual({
      type: 'pendulum:surge',
      payload: {
        type: 'surge',
        x: 320,
        y: 180,
        strength: 1.5,
      },
    });

    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 2,
        pointerType: 'mouse',
        clientX: 200,
        clientY: 140,
      }),
    );
    expect(surgeEvents()).toHaveLength(1);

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
    expect(surgeEvents()).toHaveLength(1);

    controller.resume();
    controller.update({ interactive: false });
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
        clientX: 220,
        clientY: 160,
      }),
    );
    expect(surgeEvents()).toHaveLength(1);

    controller.update({ interactive: true, surgeStrength: 2 });
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'touch',
        clientX: 160,
        clientY: 90,
      }),
    );
    expect(surgeEvents()).toHaveLength(2);
    expect(surgeEvents()[1]?.[0]).toEqual(
      expect.objectContaining({
        payload: expect.objectContaining({
          type: 'surge',
          x: 160,
          y: 90,
          strength: 2,
        }),
      }),
    );
    expect(root?.textContent).toBe('');
  });
});

describe('pendulum scene simulation', () => {
  it('is deterministic for a seed and rebuilds only when the seed changes', () => {
    const first = createPendulumScene({
      width: 640,
      height: 360,
      options: defaultPendulumOptions,
    });
    const second = createPendulumScene({
      width: 640,
      height: 360,
      options: defaultPendulumOptions,
    });

    expect(first.pendulums).toHaveLength(15);
    expect(JSON.stringify(first.pendulums)).toBe(JSON.stringify(second.pendulums));
    expect(new Set(first.pendulums.map((entry) => entry.anchorX.toFixed(2))).size).toBe(15);
    expect(first.pendulums.some((entry) => Math.abs(entry.angle) > 0.01)).toBe(true);

    for (let step = 0; step < 12; step += 1) {
      updatePendulumScene(first, 0.05);
      updatePendulumScene(second, 0.05);
    }
    expect(JSON.stringify(first.pendulums)).toBe(JSON.stringify(second.pendulums));
    const beforeSeedChange = JSON.stringify(first.pendulums);
    triggerPendulumSurge(first, 320, 180);
    handlePendulumPointerMove(first, 280, 190, 1);

    syncPendulumScene(
      first,
      first.width,
      first.height,
      { ...defaultPendulumOptions, seed: 42 },
    );
    expect(first.time).toBe(0);
    expect(first.pulses).toHaveLength(0);
    expect(first.pointer.active).toBe(false);
    expect(JSON.stringify(first.pendulums)).not.toBe(beforeSeedChange);

    const alternate = createPendulumScene({
      width: 640,
      height: 360,
      options: { ...defaultPendulumOptions, seed: 42 },
    });
    expect(JSON.stringify(first.pendulums)).toBe(JSON.stringify(alternate.pendulums));

    triggerPendulumSurge(second, 320, 180);
    handlePendulumPointerMove(second, 120, 110, 1);
    const previousPulseX = second.pulses[0]?.x ?? 0;
    syncPendulumScene(second, 320, 180, defaultPendulumOptions);
    expect(second.width).toBe(320);
    expect(second.height).toBe(180);
    expect(second.count).toBeLessThan(15);
    expect(second.pendulums).toHaveLength(second.count);
    expect(second.pointer.x).toBeCloseTo(60, 5);
    expect(second.pointer.y).toBeCloseTo(55, 5);
    expect(second.pulses[0]?.x).toBeCloseTo(previousPulseX * 0.5, 5);
    expect(second.pendulums.every((entry) => entry.radius < 9)).toBe(true);
  });

  it('pulls nearby pendulums toward the pointer and turns drags into a local wave', () => {
    const options = {
      ...defaultPendulumOptions,
      autoWave: false,
      pointerRadius: 140,
      pointerStrength: 1,
    };
    const control = createPendulumScene({ width: 640, height: 360, options });
    const hover = createPendulumScene({ width: 640, height: 360, options });
    const drag = createPendulumScene({ width: 640, height: 360, options });
    const target = hover.pendulums[7];
    expect(target).toBeDefined();
    if (!target) {
      return;
    }

    const pointerX = target.anchorX + 54;
    const pointerY = target.anchorY + target.length * 0.9;
    handlePendulumPointerMove(hover, pointerX, pointerY, 1);
    for (let step = 0; step < 18; step += 1) {
      updatePendulumScene(control, 0.016);
      updatePendulumScene(hover, 0.016);
    }
    const hoverSample = samplePendulum(hover, 7);
    const controlSample = samplePendulum(control, 7);
    expect(hover.pointer.active).toBe(true);
    expect(hoverSample).not.toBeNull();
    expect(controlSample).not.toBeNull();
    if (!hoverSample || !controlSample) {
      return;
    }
    expect(Math.abs(hoverSample.angle - controlSample.angle)).toBeGreaterThan(0.025);
    expect(Math.hypot(hoverSample.bobX - controlSample.bobX, hoverSample.bobY - controlSample.bobY)).toBeGreaterThan(2);

    handlePendulumPointerDown(drag, target.anchorX - 52, pointerY, 1);
    handlePendulumPointerMove(drag, target.anchorX + 38, pointerY + 4, 1.04, true);
    const dragged = samplePendulum(drag, 7);
    const farLeft = samplePendulum(drag, 0);
    expect(dragged).not.toBeNull();
    expect(farLeft).not.toBeNull();
    if (!dragged || !farLeft) {
      return;
    }
    expect(drag.pointer.dragging).toBe(true);
    expect(Math.abs(drag.pendulums[7]?.velocity ?? 0)).toBeGreaterThan(0.4);
    expect(dragged.energy).toBeGreaterThan(0.4);
    expect(Math.abs(dragged.angle - control.pendulums[7]!.angle)).toBeGreaterThan(0.025);
    expect(Math.abs(drag.pendulums[0]?.velocity ?? 0)).toBeLessThan(0.15);
    expect(farLeft.energy).toBeLessThan(0.1);

    handlePendulumPointerLeave(drag);
    expect(drag.pointer.active).toBe(false);
    expect(drag.pointer.dragging).toBe(false);
    expect(drag.pointer.vx).toBe(0);
    expect(drag.pointer.vy).toBe(0);
  });

  it('propagates a click surge outward to both sides and removes expired pulses', () => {
    const options = {
      ...defaultPendulumOptions,
      autoWave: false,
      damping: 0.24,
      surgeStrength: 1,
    };
    const active = createPendulumScene({ width: 640, height: 360, options });
    const control = createPendulumScene({ width: 640, height: 360, options });
    const center = active.pendulums[7];
    expect(center?.anchorX).toBeCloseTo(320, 5);
    if (!center) {
      return;
    }

    const result = triggerPendulumSurge(active, 320, 180);
    expect(result.strength).toBe(1);
    expect(result.radius).toBeGreaterThan(160);
    expect(result.pulses).toBe(1);
    expect(active.pendulums[7]?.lastPulseId).toBe(1);
    expect(active.pendulums[0]?.lastPulseId).toBe(0);
    expect(active.pendulums[14]?.lastPulseId).toBe(0);

    const firstHit = new Map<number, number>();
    let leftHitDelta = 0;
    let rightHitDelta = 0;
    firstHit.set(7, 0);
    for (let step = 1; step <= 28; step += 1) {
      const leftWasHit = (active.pendulums[6]?.lastPulseId ?? 0) > 0;
      const rightWasHit = (active.pendulums[8]?.lastPulseId ?? 0) > 0;
      updatePendulumScene(active, 0.05);
      updatePendulumScene(control, 0.05);
      if (!leftWasHit && (active.pendulums[6]?.lastPulseId ?? 0) > 0) {
        leftHitDelta =
          (active.pendulums[6]?.velocity ?? 0) -
          (control.pendulums[6]?.velocity ?? 0);
      }
      if (!rightWasHit && (active.pendulums[8]?.lastPulseId ?? 0) > 0) {
        rightHitDelta =
          (active.pendulums[8]?.velocity ?? 0) -
          (control.pendulums[8]?.velocity ?? 0);
      }
      for (const pendulum of active.pendulums) {
        if (pendulum.lastPulseId > 0 && !firstHit.has(pendulum.index)) {
          firstHit.set(pendulum.index, step);
        }
      }
    }

    expect(firstHit.get(6)).toBeGreaterThan(0);
    expect(firstHit.get(8)).toBe(firstHit.get(6));
    expect(firstHit.get(0)).toBeGreaterThan(firstHit.get(6) ?? Number.POSITIVE_INFINITY);
    expect(firstHit.get(14)).toBeGreaterThan(firstHit.get(8) ?? Number.POSITIVE_INFINITY);
    expect(firstHit.has(0)).toBe(true);
    expect(firstHit.has(14)).toBe(true);
    expect(leftHitDelta).toBeLessThan(-0.3);
    expect(rightHitDelta).toBeGreaterThan(0.3);

    for (let step = 0; step < 20; step += 1) {
      updatePendulumScene(active, 0.05);
      updatePendulumScene(control, 0.05);
    }
    expect(active.pulses).toHaveLength(0);
    expect(active.pendulums.every((entry) => entry.lastPulseId === 1)).toBe(true);
  });

  it('damps injected motion and ignores zero-strength surges', () => {
    const quiet = createPendulumScene({
      width: 640,
      height: 360,
      options: {
        ...defaultPendulumOptions,
        autoWave: false,
        surgeStrength: 0,
      },
    });
    expect(triggerPendulumSurge(quiet, 320, 180)).toEqual({
      radius: 0,
      strength: 0,
      pulses: 0,
    });
    expect(quiet.pulses).toHaveLength(0);

    const scene = createPendulumScene({
      width: 640,
      height: 360,
      options: {
        ...defaultPendulumOptions,
        autoWave: false,
        damping: 1.4,
      },
    });
    triggerPendulumSurge(scene, 320, 180);
    const peak = Math.max(
      ...scene.pendulums.map((entry) => Math.abs(entry.angle)),
    );
    expect(peak).toBeGreaterThan(0.05);
    for (let step = 0; step < 220; step += 1) {
      updatePendulumScene(scene, 0.05);
    }
    const settled = Math.max(
      ...scene.pendulums.map((entry) => Math.abs(entry.angle)),
    );
    const velocity = Math.max(
      ...scene.pendulums.map((entry) => Math.abs(entry.velocity)),
    );
    expect(settled).toBeLessThan(peak * 0.2);
    expect(velocity).toBeLessThan(0.15);
    expect(scene.pulses).toHaveLength(0);
  });
});
