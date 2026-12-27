import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountEffect } from '../src/adapters/vanilla';
import { rippleEffect } from '../src/effects/ripple';
import { defaultRippleOptions, type RippleOptions } from '../src/effects/ripple/options';
import { RippleRenderer } from '../src/effects/ripple/renderer';
import {
  applyRippleDrop,
  createRippleScene,
  getInitialRippleCount,
  handleRipplePointerLeave,
  handleRipplePointerMove,
  syncRippleScene,
  updateRippleScene,
} from '../src/effects/ripple/scene';

const controllers: Array<{ destroy(): void }> = [];

function mockMotion(matches: boolean): void {
  const mediaQuery = {
    matches,
    media: '(prefers-reduced-motion: reduce)',
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  } as unknown as MediaQueryList;
  vi.spyOn(window, 'matchMedia').mockReturnValue(mediaQuery);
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

function mountRipple(
  options: Partial<RippleOptions> = {},
  onEvent?: (event: { type: string; payload?: unknown }) => void,
) {
  const target = createTarget();
  const controller = mountEffect(
    rippleEffect,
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
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => null);
  mockMotion(false);
});

afterEach(() => {
  for (const controller of controllers.splice(0)) {
    controller.destroy();
  }
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('ripple effect lifecycle', () => {
  it('mounts a pure visual pixel-ratio-aware canvas and cleans up all resources', () => {
    const frames = mockAnimationFrames();
    const { controller, target } = mountRipple();

    const root = target.querySelector<HTMLElement>('.web-effect-ripple-root');
    const canvas = target.querySelector<HTMLCanvasElement>('.web-effect-ripple-canvas');
    expect(root).not.toBeNull();
    expect(root?.dataset.effectId).toBe('ripple');
    expect(root?.textContent).toBe('');
    expect(root?.querySelectorAll('button, a, input, p, span').length).toBe(0);
    expect(canvas?.getAttribute('aria-hidden')).toBe('true');
    expect(canvas?.width).toBe(640);
    expect(canvas?.height).toBe(360);
    expect(frames.request).toHaveBeenCalledTimes(1);

    controller.pause();
    expect(frames.cancel).toHaveBeenCalledTimes(1);
    controller.resume();
    expect(frames.request).toHaveBeenCalledTimes(2);

    controller.destroy();
    expect(target.querySelector('.web-effect-ripple-root')).toBeNull();
    expect(canvas?.width).toBe(0);
    expect(canvas?.height).toBe(0);
    controller.destroy();
    expect(frames.cancel).toHaveBeenCalledTimes(2);
  });

  it('renders a static pond for reduced motion and resumes when allowed', () => {
    mockMotion(true);
    const frames = mockAnimationFrames();
    const { controller, target } = mountRipple({
      respectReducedMotion: true,
    });

    const root = target.querySelector<HTMLElement>('.web-effect-ripple-root');
    expect(root?.dataset.reducedMotion).toBe('true');
    expect(frames.request).not.toHaveBeenCalled();

    controller.update({ respectReducedMotion: false });
    expect(root?.dataset.reducedMotion).toBe('false');
    expect(frames.request).toHaveBeenCalledTimes(1);
  });

  it('emits drop events on primary pointer input and respects interactive=false', () => {
    mockAnimationFrames();
    const onEvent = vi.fn();
    const { controller, target } = mountRipple({ density: 0 }, onEvent);
    const canvas = target.querySelector<HTMLCanvasElement>('.web-effect-ripple-canvas');
    expect(canvas).not.toBeNull();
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

    expect(onEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'ripple:drop',
        payload: expect.objectContaining({
          type: 'drop',
          x: 320,
          y: 180,
          radius: expect.any(Number),
          strength: 1,
          source: 'pointer',
        }),
      }),
    );
    const firstRadius = (
      onEvent.mock.calls.find(([event]) => event.type === 'ripple:drop')?.[0].payload as {
        radius: number;
      }
    ).radius;
    expect(firstRadius).toBeGreaterThan(20);
    expect(onEvent.mock.calls.filter(([event]) => event.type === 'ripple:drop')).toHaveLength(1);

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
    expect(onEvent.mock.calls.filter(([event]) => event.type === 'ripple:drop')).toHaveLength(1);

    controller.resume();
    controller.update({ interactive: false });
    expect(canvas.style.pointerEvents).toBe('none');
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
        clientX: 320,
        clientY: 180,
      }),
    );
    expect(onEvent.mock.calls.filter(([event]) => event.type === 'ripple:drop')).toHaveLength(1);

    controller.update({ interactive: true, interactiveStrength: 1.8, waveScale: 1.4 });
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
    const dropCalls = onEvent.mock.calls.filter(([event]) => event.type === 'ripple:drop');
    expect(dropCalls).toHaveLength(2);
    expect(dropCalls[1]?.[0].payload).toEqual(
      expect.objectContaining({
        strength: 1.8,
        radius: expect.any(Number),
      }),
    );
    expect((dropCalls[1]?.[0].payload as { radius: number }).radius).toBeGreaterThan(firstRadius);

    controller.update({ interactiveStrength: 0 });
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
        clientX: 180,
        clientY: 90,
      }),
    );
    const quietDrop = onEvent.mock.calls.filter(
      ([event]) => event.type === 'ripple:drop',
    )[2]?.[0].payload;
    expect(quietDrop).toEqual(
      expect.objectContaining({
        strength: 0,
        radius: 0,
      }),
    );
  });
});

describe('ripple scene simulation', () => {
  it('creates deterministic ambient rain ripples that expand and expire', () => {
    const first = createRippleScene({
      width: 640,
      height: 360,
      options: defaultRippleOptions,
    });
    const second = createRippleScene({
      width: 640,
      height: 360,
      options: defaultRippleOptions,
    });

    expect(first.ripples).toHaveLength(
      getInitialRippleCount(640, 360, defaultRippleOptions.density),
    );
    expect(first.ripples.length).toBeGreaterThanOrEqual(4);
    expect(first.ripples.every((ripple) => ripple.kind === 'ambient')).toBe(true);
    expect(first.ripples.map(({ x, y, radius, age }) => ({ x, y, radius, age }))).toEqual(
      second.ripples.map(({ x, y, radius, age }) => ({ x, y, radius, age })),
    );
    expect(new Set(first.ripples.map(({ x, y }) => `${x}:${y}`)).size).toBeGreaterThan(1);

    const ripple = first.ripples[0];
    expect(ripple).toBeDefined();
    if (!ripple) {
      return;
    }
    const initialAge = ripple.age;
    updateRippleScene(first, 0.05);
    expect(ripple.age).toBeCloseTo(initialAge + 0.05, 5);

    ripple.age = ripple.life - 0.01;
    updateRippleScene(first, 0.05);
    expect(first.ripples.some((entry) => entry.id === ripple.id)).toBe(false);
  });

  it('spawns periodic ambient drops and keeps density zero quiet', () => {
    const scene = createRippleScene({
      width: 640,
      height: 360,
      options: { ...defaultRippleOptions, density: 1, seed: 42 },
    });
    scene.ripples = [];
    scene.splashes = [];
    scene.time = 0;
    scene.nextAmbientAt = 0;
    updateRippleScene(scene, 0.016);

    expect(scene.ripples).toHaveLength(1);
    expect(scene.ripples[0]?.kind).toBe('ambient');
    expect(scene.nextAmbientAt).toBeGreaterThan(0);

    const quiet = createRippleScene({
      width: 640,
      height: 360,
      options: { ...defaultRippleOptions, density: 0 },
    });
    expect(quiet.ripples).toHaveLength(0);
    quiet.nextAmbientAt = 0;
    updateRippleScene(quiet, 0.05);
    expect(quiet.ripples).toHaveLength(0);
  });

  it('creates pointer wakes and larger splash-producing drops', () => {
    const scene = createRippleScene({
      width: 640,
      height: 360,
      options: { ...defaultRippleOptions, density: 0 },
    });

    const firstWake = handleRipplePointerMove(scene, 100, 100, 1);
    expect(firstWake?.kind).toBe('wake');
    expect(scene.pointer.active).toBe(true);
    expect(scene.ripples).toHaveLength(1);

    expect(handleRipplePointerMove(scene, 104, 104, 1.01)).toBeNull();
    expect(scene.ripples).toHaveLength(1);

    const secondWake = handleRipplePointerMove(scene, 150, 104, 1.02);
    expect(secondWake?.kind).toBe('wake');
    expect(scene.ripples).toHaveLength(2);

    const result = applyRippleDrop(scene, 320, 180, 1.4);
    expect(result.ripple.kind).toBe('pointer');
    expect(result.ripple.rings).toBe(5);
    expect(result.strength).toBe(1.4);
    expect(result.radius).toBeGreaterThan(firstWake?.radius ?? 0);
    expect(scene.ripples).toHaveLength(3);
    expect(scene.splashes.length).toBeGreaterThanOrEqual(4);

    const quietDrop = applyRippleDrop(scene, 200, 120, 0);
    expect(quietDrop).toEqual(
      expect.objectContaining({
        radius: 0,
        strength: 0,
      }),
    );
    expect(scene.ripples).toHaveLength(3);

    const bead = scene.splashes[0];
    expect(bead).toBeDefined();
    if (bead) {
      const startX = bead.x;
      updateRippleScene(scene, 0.05);
      expect(bead.x).not.toBe(startX);
    }

    handleRipplePointerLeave(scene);
    expect(scene.pointer.active).toBe(false);
    expect(scene.pointer.lastWakeTime).toBe(-Infinity);
  });

  it('rebuilds on density or seed changes and scales safely on resize', () => {
    const options = { ...defaultRippleOptions, density: 1, seed: 42 };
    const scene = createRippleScene({ width: 320, height: 180, options });
    const initialCount = scene.ripples.length;
    const ripple = scene.ripples[0];
    expect(ripple).toBeDefined();
    if (!ripple) {
      return;
    }
    const initialX = ripple.x;
    const initialRadius = ripple.radius;

    syncRippleScene(scene, 640, 360, options);
    expect(scene.width).toBe(640);
    expect(scene.height).toBe(360);
    expect(ripple.x).toBeCloseTo(initialX * 2, 5);
    expect(ripple.radius).toBeCloseTo(initialRadius * 2, 5);
    expect(scene.ripples).toHaveLength(initialCount);

    syncRippleScene(scene, 640, 360, { ...options, density: 0 });
    expect(scene.ripples).toHaveLength(0);

    syncRippleScene(scene, 640, 360, { ...options, density: 2 });
    expect(scene.ripples).toHaveLength(getInitialRippleCount(640, 360, 2));
    expect(scene.ripples.length).toBeGreaterThan(initialCount);

    const seedBefore = scene.ripples[0]?.x;
    syncRippleScene(scene, 640, 360, { ...options, density: 2, seed: 43 });
    expect(scene.ripples[0]?.x).not.toBe(seedBefore);
  });

  it('renders rings, highlights and splash beads through a high-DPI context', () => {
    const gradient = { addColorStop: vi.fn() };
    const context = {
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      createRadialGradient: vi.fn(() => gradient),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      globalAlpha: 1,
      fillStyle: '',
      strokeStyle: '',
      lineCap: 'butt',
      lineJoin: 'miter',
      lineWidth: 1,
    } as unknown as CanvasRenderingContext2D;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);

    const canvas = document.createElement('canvas');
    const renderer = new RippleRenderer(canvas);
    renderer.resize(320, 180, 3);
    expect(canvas.width).toBe(640);
    expect(canvas.height).toBe(360);

    const scene = createRippleScene({
      width: 320,
      height: 180,
      options: { ...defaultRippleOptions, density: 0 },
    });
    applyRippleDrop(scene, 160, 90, 1);
    updateRippleScene(scene, 0.05);
    renderer.render(scene, { color: '#223344' });

    expect(context.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
    expect(context.clearRect).toHaveBeenCalledWith(0, 0, 320, 180);
    expect(context.createRadialGradient).toHaveBeenCalled();
    expect(context.arc).toHaveBeenCalled();
    expect(context.stroke).toHaveBeenCalled();
    expect(context.fill).toHaveBeenCalled();

    renderer.destroy();
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
  });
});
