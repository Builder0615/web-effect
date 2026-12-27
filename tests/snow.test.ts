import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountEffect } from '../src/adapters/vanilla';
import { snowEffect } from '../src/effects/snow';
import { defaultSnowOptions, type SnowOptions } from '../src/effects/snow/options';
import {
  applySnowGust,
  createSnowScene,
  getSnowflakeTargetCount,
  handleSnowPointerLeave,
  handleSnowPointerMove,
  syncSnowScene,
  updateSnowScene,
} from '../src/effects/snow/scene';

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

function mountSnow(
  options: Partial<SnowOptions> = {},
  onEvent?: (event: { type: string; payload?: unknown }) => void,
) {
  const target = createTarget();
  const controller = mountEffect(
    snowEffect,
    target,
    { respectReducedMotion: false, ...options },
    { autoResize: false, onEvent },
  );
  controllers.push(controller);
  return { controller, target };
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

describe('snow effect lifecycle', () => {
  it('mounts a transparent pixel-ratio-aware canvas and cleans up all resources', () => {
    const frames = mockAnimationFrames();
    const { controller, target } = mountSnow();

    const root = target.querySelector<HTMLElement>('.web-effect-snow-root');
    const canvas = target.querySelector<HTMLCanvasElement>('.web-effect-snow-canvas');
    expect(root).not.toBeNull();
    expect(root?.dataset.effectId).toBe('snow');
    expect(canvas?.getAttribute('aria-hidden')).toBe('true');
    expect(canvas?.width).toBe(640);
    expect(canvas?.height).toBe(360);
    expect(frames.request).toHaveBeenCalledTimes(1);

    controller.pause();
    expect(frames.cancel).toHaveBeenCalledTimes(1);
    controller.resume();
    expect(frames.request).toHaveBeenCalledTimes(2);

    controller.destroy();
    expect(target.querySelector('.web-effect-snow-root')).toBeNull();
    expect(canvas?.width).toBe(0);
    expect(canvas?.height).toBe(0);
    controller.destroy();
    expect(frames.cancel).toHaveBeenCalledTimes(2);
  });

  it('renders a static snowfield for reduced motion and resumes when allowed', () => {
    mockMotion(true);
    const frames = mockAnimationFrames();
    const { controller, target } = mountSnow({
      respectReducedMotion: true,
    });

    const root = target.querySelector<HTMLElement>('.web-effect-snow-root');
    expect(root?.dataset.reducedMotion).toBe('true');
    expect(frames.request).not.toHaveBeenCalled();

    controller.update({ respectReducedMotion: false });
    expect(root?.dataset.reducedMotion).toBe('false');
    expect(frames.request).toHaveBeenCalledTimes(1);
  });

  it('emits gust events on primary pointer input and respects interactive=false', () => {
    mockAnimationFrames();
    const onEvent = vi.fn();
    const { controller, target } = mountSnow({}, onEvent);
    const canvas = target.querySelector<HTMLCanvasElement>('.web-effect-snow-canvas');
    expect(canvas).not.toBeNull();
    if (!canvas) {
      return;
    }

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 640,
      bottom: 360,
      width: 640,
      height: 360,
      toJSON: () => ({}),
    } as DOMRect);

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
        type: 'snow:gust',
        payload: expect.objectContaining({
          type: 'gust',
          x: 320,
          y: 180,
          strength: 1,
        }),
      }),
    );
    const gustCalls = onEvent.mock.calls.filter(([event]) => event.type === 'snow:gust');
    expect(gustCalls).toHaveLength(1);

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
    expect(onEvent.mock.calls.filter(([event]) => event.type === 'snow:gust')).toHaveLength(1);

    controller.update({ interactive: true, gustStrength: 2 });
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
    expect(onEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'snow:gust',
        payload: expect.objectContaining({ strength: 2 }),
      }),
    );
  });
});

describe('snow scene simulation', () => {
  it('creates deterministic layered flakes and wraps particles seamlessly', () => {
    const first = createSnowScene({
      width: 640,
      height: 360,
      options: defaultSnowOptions,
    });
    const second = createSnowScene({
      width: 640,
      height: 360,
      options: defaultSnowOptions,
    });

    expect(first.flakes).toHaveLength(
      getSnowflakeTargetCount(640, 360, defaultSnowOptions.density),
    );
    expect(first.flakes.length).toBeGreaterThan(40);
    expect(first.flakes.some((flake) => flake.shape === 'crystal')).toBe(true);
    expect(first.flakes[0]?.x).toBe(second.flakes[0]?.x);
    expect(first.flakes[0]?.y).toBe(second.flakes[0]?.y);
    expect(first.flakes.map((flake) => flake.depth)).toEqual(
      [...first.flakes].map((flake) => flake.depth).sort((left, right) => left - right),
    );

    const flake = first.flakes[0];
    expect(flake).toBeDefined();
    if (!flake) {
      return;
    }
    flake.x = 100;
    flake.y = first.height + flake.radius + 30;
    updateSnowScene(first, 0.016);
    expect(flake.y).toBeLessThan(0);
    expect(flake.x).toBeGreaterThanOrEqual(0);
    expect(flake.x).toBeLessThanOrEqual(first.width);
  });

  it('applies pointer-driven wind, radial gusts and decaying impulses', () => {
    const scene = createSnowScene({
      width: 640,
      height: 360,
      options: defaultSnowOptions,
    });

    handleSnowPointerMove(scene, 100, 100, 1);
    handleSnowPointerMove(scene, 140, 104, 1.016);
    expect(scene.pointer.active).toBe(true);
    expect(scene.pointer.vx).toBeGreaterThan(0);

    const flake = scene.flakes[0];
    expect(flake).toBeDefined();
    if (!flake) {
      return;
    }
    flake.x = 340;
    flake.y = 200;
    flake.pushX = 0;
    flake.pushY = 0;

    const result = applySnowGust(scene, 320, 180);
    expect(result.affected).toBeGreaterThan(0);
    expect(scene.rings).toHaveLength(1);
    expect(flake.pushX).toBeGreaterThan(0);
    const initialImpulse = Math.hypot(flake.pushX, flake.pushY);

    updateSnowScene(scene, 0.05);
    expect(Math.hypot(flake.pushX, flake.pushY)).toBeLessThan(initialImpulse);
    expect(scene.rings[0]?.life).toBeLessThan(scene.rings[0]?.maxLife ?? 0);

    handleSnowPointerLeave(scene);
    expect(scene.pointer.active).toBe(false);
    expect(scene.pointer.vx).toBe(0);
    expect(scene.pointer.vy).toBe(0);
  });

  it('syncs density, resize and seed changes without leaking stale flakes', () => {
    const options = { ...defaultSnowOptions };
    const scene = createSnowScene({ width: 320, height: 180, options });
    const initialCount = scene.flakes.length;

    syncSnowScene(scene, 640, 360, options);
    expect(scene.width).toBe(640);
    expect(scene.height).toBe(360);
    expect(scene.flakes.length).toBe(getSnowflakeTargetCount(640, 360, options.density));
    expect(scene.flakes.length).toBeGreaterThan(initialCount);

    const nextDensity = { ...options, density: 0 };
    syncSnowScene(scene, 640, 360, nextDensity);
    expect(scene.flakes).toHaveLength(0);

    const dense = { ...options, density: 2, seed: 42 };
    syncSnowScene(scene, 640, 360, dense);
    expect(scene.flakes.length).toBe(getSnowflakeTargetCount(640, 360, 2));

    const seedBefore = scene.flakes[0]?.x;
    syncSnowScene(scene, 640, 360, { ...dense, seed: 43 });
    expect(scene.flakes[0]?.x).not.toBe(seedBefore);
  });
});
