import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountEffect } from '../src/adapters/vanilla';
import { halftoneEffect } from '../src/effects/halftone';
import { defaultHalftoneOptions, type HalftoneOptions } from '../src/effects/halftone/options';
import { HalftoneRenderer } from '../src/effects/halftone/renderer';
import {
  createHalftoneScene,
  getHalftoneDotCount,
  getHalftoneGrid,
  handleHalftonePointerLeave,
  handleHalftonePointerMove,
  sampleHalftonePoint,
  syncHalftoneScene,
  triggerHalftonePulse,
  updateHalftoneScene,
} from '../src/effects/halftone/scene';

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

function mountHalftone(
  options: Partial<HalftoneOptions> = {},
  onEvent?: (event: { type: string; payload?: unknown }) => void,
) {
  const target = createTarget();
  const controller = mountEffect(
    halftoneEffect,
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

describe('halftone effect lifecycle', () => {
  it('mounts a pure visual canvas, manages animation frames and cleans up fully', () => {
    const frames = mockAnimationFrames();
    const { controller, target } = mountHalftone();

    const root = target.querySelector<HTMLElement>('.web-effect-halftone-root');
    const canvas = target.querySelector<HTMLCanvasElement>('.web-effect-halftone-canvas');
    expect(root).not.toBeNull();
    expect(root?.dataset.effectId).toBe('halftone');
    expect(canvas?.getAttribute('aria-hidden')).toBe('true');
    expect(canvas?.width).toBe(640);
    expect(canvas?.height).toBe(360);
    expect(root?.textContent?.trim()).toBe('');
    expect(root?.querySelectorAll('button, a')).toHaveLength(0);
    expect(frames.request).toHaveBeenCalledTimes(1);

    controller.pause();
    expect(frames.cancel).toHaveBeenCalledTimes(1);
    controller.resume();
    expect(frames.request).toHaveBeenCalledTimes(2);

    controller.destroy();
    expect(target.querySelector('.web-effect-halftone-root')).toBeNull();
    expect(canvas?.width).toBe(0);
    expect(canvas?.height).toBe(0);
    controller.destroy();
    expect(frames.cancel).toHaveBeenCalledTimes(2);
  });

  it('renders a static field for reduced motion and resumes when allowed', () => {
    mockMotion(true);
    const frames = mockAnimationFrames();
    const { controller, target } = mountHalftone({
      respectReducedMotion: true,
    });

    const root = target.querySelector<HTMLElement>('.web-effect-halftone-root');
    expect(root?.dataset.reducedMotion).toBe('true');
    expect(frames.request).not.toHaveBeenCalled();

    controller.update({ respectReducedMotion: false });
    expect(root?.dataset.reducedMotion).toBe('false');
    expect(frames.request).toHaveBeenCalledTimes(1);

    controller.update({ respectReducedMotion: true });
    expect(root?.dataset.reducedMotion).toBe('true');
    expect(frames.cancel).toHaveBeenCalledTimes(1);
    expect(frames.request).toHaveBeenCalledTimes(1);
  });

  it('emits pulse events on primary pointer input and respects interactive=false', () => {
    mockAnimationFrames();
    const onEvent = vi.fn();
    const { controller, target } = mountHalftone({}, onEvent);
    const canvas = target.querySelector<HTMLCanvasElement>('.web-effect-halftone-canvas');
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
        type: 'halftone:pulse',
        payload: expect.objectContaining({
          type: 'pulse',
          x: 320,
          y: 180,
          strength: 1,
        }),
      }),
    );
    const pulseCalls = () =>
      onEvent.mock.calls.filter(([event]) => event.type === 'halftone:pulse');
    expect(pulseCalls()).toHaveLength(1);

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
    expect(pulseCalls()).toHaveLength(1);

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
    expect(pulseCalls()).toHaveLength(1);

    controller.update({ interactive: true, pulseStrength: 2 });
    expect(canvas.style.pointerEvents).toBe('auto');
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
        clientX: 160,
        clientY: 90,
      }),
    );
    expect(onEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'halftone:pulse',
        payload: expect.objectContaining({
          x: 160,
          y: 90,
          strength: 2,
        }),
      }),
    );
    expect(target.querySelector('.web-effect-halftone-root')?.textContent?.trim()).toBe('');
  });
});

describe('halftone field simulation', () => {
  it('creates a deterministic dot grid with bounded density', () => {
    const first = createHalftoneScene({
      width: 640,
      height: 360,
      options: defaultHalftoneOptions,
    });
    const second = createHalftoneScene({
      width: 640,
      height: 360,
      options: defaultHalftoneOptions,
    });
    const grid = getHalftoneGrid(first);

    expect(grid).toEqual(getHalftoneGrid(second));
    expect(getHalftoneDotCount(first)).toBe(grid.columns * grid.rows);
    expect(getHalftoneDotCount(first)).toBeGreaterThan(150);
    expect(getHalftoneDotCount(first)).toBeLessThanOrEqual(3600);
    expect(sampleHalftonePoint(first, 3, 2, grid)).toEqual(
      sampleHalftonePoint(second, 3, 2, grid),
    );

    const huge = createHalftoneScene({
      width: 5000,
      height: 3000,
      options: { ...defaultHalftoneOptions, spacing: 14 },
    });
    expect(getHalftoneDotCount(huge)).toBeLessThanOrEqual(3600);
  });

  it('moves dots and their radii through waves and time', () => {
    const scene = createHalftoneScene({
      width: 640,
      height: 360,
      options: defaultHalftoneOptions,
    });
    const grid = getHalftoneGrid(scene);
    const before = sampleHalftonePoint(scene, 4, 3, grid);
    const initialTime = scene.time;

    const radii: number[] = [];
    for (let column = 0; column < grid.columns; column += 1) {
      radii.push(sampleHalftonePoint(scene, column, 2, grid).radius);
    }
    expect(Math.max(...radii) - Math.min(...radii)).toBeGreaterThan(1);

    updateHalftoneScene(scene, 0.05);
    const after = sampleHalftonePoint(scene, 4, 3, grid);
    expect(scene.time).toBeGreaterThan(initialTime);
    expect(after).not.toEqual(before);

    const pausedTime = scene.time;
    updateHalftoneScene(scene, 0);
    updateHalftoneScene(scene, Number.NaN);
    expect(scene.time).toBe(pausedTime);
  });

  it('distorts nearby dots with the pointer field and restores them on leave', () => {
    const scene = createHalftoneScene({
      width: 640,
      height: 360,
      options: defaultHalftoneOptions,
    });
    const grid = getHalftoneGrid(scene);
    const column = Math.floor(grid.columns / 2);
    const row = Math.floor(grid.rows / 2);
    const base = sampleHalftonePoint(scene, column, row, grid);

    handleHalftonePointerMove(
      scene,
      base.x + grid.spacing * 0.45,
      base.y + grid.spacing * 0.18,
    );
    expect(scene.pointer.active).toBe(true);
    const pushed = sampleHalftonePoint(scene, column, row, grid);
    expect(Math.hypot(pushed.x - base.x, pushed.y - base.y)).toBeGreaterThan(1.5);
    expect(pushed.radius).toBeGreaterThan(base.radius);

    handleHalftonePointerLeave(scene);
    expect(scene.pointer.active).toBe(false);
    const restored = sampleHalftonePoint(scene, column, row, grid);
    expect(restored.x).toBeCloseTo(base.x, 5);
    expect(restored.y).toBeCloseTo(base.y, 5);
    expect(restored.radius).toBeCloseTo(base.radius, 5);
  });

  it('expands a pulse ring, perturbs dots and decays completely', () => {
    const options = { ...defaultHalftoneOptions };
    const pulsing = createHalftoneScene({ width: 640, height: 360, options });
    const control = createHalftoneScene({ width: 640, height: 360, options });
    const grid = getHalftoneGrid(pulsing);

    const result = triggerHalftonePulse(pulsing, 320, 180);
    expect(result.strength).toBe(1);
    expect(result.radius).toBeGreaterThan(160);
    expect(result.pulses).toBe(1);
    handleHalftonePointerLeave(pulsing);

    const pulse = pulsing.pulses[0];
    expect(pulse).toBeDefined();
    if (!pulse) {
      return;
    }
    expect(pulse.radius).toBe(0);

    for (let step = 0; step < 5; step += 1) {
      updateHalftoneScene(pulsing, 0.05);
      updateHalftoneScene(control, 0.05);
    }

    const expandedPulse = pulsing.pulses[0];
    expect(expandedPulse).toBeDefined();
    if (!expandedPulse) {
      return;
    }
    expect(expandedPulse.radius).toBeGreaterThan(120);
    expect(expandedPulse.intensity).toBeLessThan(1);

    let targetColumn = 0;
    let targetRow = 0;
    let closest = Number.POSITIVE_INFINITY;
    for (let row = 0; row < grid.rows; row += 1) {
      for (let column = 0; column < grid.columns; column += 1) {
        const sample = sampleHalftonePoint(control, column, row, grid);
        const gap = Math.abs(
          Math.hypot(sample.x - expandedPulse.x, sample.y - expandedPulse.y) -
            expandedPulse.radius,
        );
        if (gap < closest) {
          closest = gap;
          targetColumn = column;
          targetRow = row;
        }
      }
    }

    const unaffected = sampleHalftonePoint(control, targetColumn, targetRow, grid);
    const affected = sampleHalftonePoint(pulsing, targetColumn, targetRow, grid);
    const displacement = Math.hypot(affected.x - unaffected.x, affected.y - unaffected.y);
    expect(displacement).toBeGreaterThan(2);
    expect(affected.radius).toBeGreaterThan(unaffected.radius);

    for (let step = 0; step < 24; step += 1) {
      updateHalftoneScene(pulsing, 0.05);
      updateHalftoneScene(control, 0.05);
    }
    expect(pulsing.pulses).toHaveLength(0);
    expect(sampleHalftonePoint(pulsing, targetColumn, targetRow, grid)).toEqual(
      sampleHalftonePoint(control, targetColumn, targetRow, grid),
    );
  });

  it('scales pointer and pulses on resize and rebuilds when the seed changes', () => {
    const options = { ...defaultHalftoneOptions };
    const scene = createHalftoneScene({
      width: 320,
      height: 180,
      options,
    });
    triggerHalftonePulse(scene, 160, 90);
    handleHalftonePointerMove(scene, 100, 80);
    const pulse = scene.pulses[0];
    expect(pulse).toBeDefined();
    if (!pulse) {
      return;
    }
    const previousMaxRadius = pulse.maxRadius;

    syncHalftoneScene(scene, 640, 360, options);
    expect(scene.width).toBe(640);
    expect(scene.height).toBe(360);
    expect(scene.pointer.x).toBeCloseTo(200, 5);
    expect(scene.pointer.y).toBeCloseTo(160, 5);
    expect(pulse.x).toBeCloseTo(320, 5);
    expect(pulse.y).toBeCloseTo(180, 5);
    expect(pulse.maxRadius).toBeCloseTo(previousMaxRadius * 2, 5);

    const next = { ...options, spacing: 36, waveAmplitude: 1.4, seed: 42 };
    syncHalftoneScene(scene, 640, 360, next);
    expect(scene.spacing).toBe(36);
    expect(scene.waveAmplitude).toBe(1.4);
    expect(scene.seed).toBe(42);
    expect(scene.pulses).toHaveLength(0);
    expect(scene.pointer.active).toBe(false);
    expect(getHalftoneGrid(scene).spacing).toBe(36);
  });

  it('caps device pixel ratio at 2x and releases canvas backing storage', () => {
    const canvas = document.createElement('canvas');
    const renderer = new HalftoneRenderer(canvas);

    renderer.resize(320, 180, 3);
    expect(canvas.width).toBe(640);
    expect(canvas.height).toBe(360);

    renderer.resize(320, 180, 1.5);
    expect(canvas.width).toBe(480);
    expect(canvas.height).toBe(270);

    renderer.destroy();
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
  });
});
