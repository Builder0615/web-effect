import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountEffect } from '../src/adapters/vanilla';
import { asciiEffect, type AsciiOptions } from '../src/effects/ascii';
import {
  createAquariumScene,
  handlePointerDown,
  seabedY,
  updateScene,
  type SceneEvent,
} from '../src/effects/ascii/scene';

const controllers: Array<{ destroy(): void }> = [];

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => null);
});

afterEach(() => {
  for (const controller of controllers.splice(0)) {
    controller.destroy();
  }
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
  document.head.querySelectorAll('style[data-web-effect="ascii"]').forEach((style) => style.remove());
});

function createTarget(): HTMLDivElement {
  const target = document.createElement('div');
  target.style.width = '640px';
  target.style.height = '360px';
  document.body.append(target);
  return target;
}

function mountAscii(
  options: Partial<AsciiOptions> = {},
  onEvent?: (event: { type: string; payload?: unknown }) => void,
) {
  const target = createTarget();
  const controller = mountEffect(
    asciiEffect,
    target,
    options,
    { autoResize: false, onEvent },
  );
  controllers.push(controller);
  return { controller, target };
}

describe('ASCII reef effect lifecycle', () => {
  it('opens after idle time, resets on activity, closes on Escape and re-arms', async () => {
    vi.useFakeTimers();
    const onEvent = vi.fn();
    const { target } = mountAscii(
      {
        idleDelay: 1000,
        presentation: 'overlay',
        respectReducedMotion: false,
        showHud: true,
        showIdleHint: true,
      },
      onEvent,
    );

    expect(target.querySelector('.web-effect-ascii-idle')).not.toBeNull();

    await vi.advanceTimersByTimeAsync(600);
    window.dispatchEvent(new Event('pointermove'));
    await vi.advanceTimersByTimeAsync(600);
    expect(document.querySelector('.web-effect-ascii-overlay')).toBeNull();

    await vi.advanceTimersByTimeAsync(400);
    const overlay = document.querySelector<HTMLElement>('.web-effect-ascii-overlay');
    expect(overlay).not.toBeNull();
    expect(overlay?.getAttribute('role')).toBe('dialog');
    expect(onEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'ascii:open',
      }),
    );

    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(target.hasAttribute('inert')).toBe(true);

    const closeButton = overlay?.querySelector<HTMLButtonElement>('.web-effect-ascii-close');
    expect(document.activeElement).toBe(overlay);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(document.activeElement).toBe(closeButton);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(document.activeElement).toBe(closeButton);

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.querySelector('.web-effect-ascii-overlay')).toBeNull();
    expect(document.documentElement.style.overflow).toBe('');
    expect(target.hasAttribute('inert')).toBe(false);
    expect(onEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'ascii:close',
      }),
    );

    await vi.advanceTimersByTimeAsync(1000);
    expect(document.querySelector('.web-effect-ascii-overlay')).not.toBeNull();
  });

  it('stays visually clean by default without idle cards or overlay controls', async () => {
    vi.useFakeTimers();
    const { target } = mountAscii({
      idleDelay: 1000,
      presentation: 'overlay',
      respectReducedMotion: false,
    });

    expect(target.querySelector('.web-effect-ascii-idle')).toBeNull();
    await vi.advanceTimersByTimeAsync(1000);

    const overlay = document.querySelector<HTMLElement>('.web-effect-ascii-overlay');
    expect(overlay).not.toBeNull();
    expect(overlay?.classList.contains('is-hud-hidden')).toBe(true);

    const closeButton = overlay?.querySelector<HTMLButtonElement>('.web-effect-ascii-close');
    expect(closeButton?.tabIndex).toBe(-1);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(document.activeElement).toBe(overlay);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.querySelector('.web-effect-ascii-overlay')).toBeNull();
  });

  it('stops idle time while paused and reschedules after an update', async () => {
    vi.useFakeTimers();
    const { controller } = mountAscii({
      idleDelay: 1000,
      presentation: 'overlay',
      respectReducedMotion: false,
    });

    controller.pause();
    await vi.advanceTimersByTimeAsync(1500);
    expect(document.querySelector('.web-effect-ascii-overlay')).toBeNull();

    controller.resume();
    controller.update({ idleDelay: 300 });
    await vi.advanceTimersByTimeAsync(299);
    expect(document.querySelector('.web-effect-ascii-overlay')).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(document.querySelector('.web-effect-ascii-overlay')).not.toBeNull();
  });

  it('respects reduced motion for automatic opening', async () => {
    vi.useFakeTimers();
    const mediaQuery = {
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    } as unknown as MediaQueryList;
    vi.spyOn(window, 'matchMedia').mockReturnValue(mediaQuery);

    const { target } = mountAscii({
      idleDelay: 100,
      presentation: 'overlay',
      respectReducedMotion: true,
      showIdleHint: true,
    });

    expect(target.querySelector('.web-effect-ascii-idle-copy')?.textContent).toContain(
      'Reduced motion',
    );
    await vi.advanceTimersByTimeAsync(1000);
    expect(document.querySelector('.web-effect-ascii-overlay')).toBeNull();
  });

  it('mounts inline, updates render mode and cleans up its DOM', () => {
    const { controller, target } = mountAscii({
      presentation: 'inline',
      renderMode: 'pixel',
      respectReducedMotion: false,
    });

    const root = target.querySelector<HTMLElement>('.web-effect-ascii-inline');
    expect(root).not.toBeNull();
    expect(root?.dataset.renderMode).toBe('pixel');
    expect(root?.classList.contains('is-hud-hidden')).toBe(true);
    expect(root?.querySelector('.web-effect-ascii-close')).toBeNull();
    expect(target.querySelector('.web-effect-ascii-idle')).toBeNull();

    controller.update({ renderMode: 'ascii' });
    expect(root?.dataset.renderMode).toBe('ascii');
    controller.update({ showHud: true });
    expect(root?.classList.contains('is-hud-hidden')).toBe(false);

    controller.destroy();
    expect(target.querySelector('.web-effect-ascii-inline')).toBeNull();
    expect(document.head.querySelector('style[data-web-effect="ascii"]')).toBeNull();
  });

  it('ignores open events while paused and restores inline presentation on resume', () => {
    const { controller } = mountAscii({
      idleDelay: 5000,
      presentation: 'overlay',
      respectReducedMotion: false,
    });

    controller.pause();
    window.dispatchEvent(new Event('web-effect:ascii:open'));
    expect(document.querySelector('.web-effect-ascii-overlay')).toBeNull();

    controller.update({ presentation: 'inline', openOnMount: true });
    controller.resume();
    expect(document.querySelector('.web-effect-ascii-inline')).not.toBeNull();
  });

  it('emits a matching close event when switching presentation', () => {
    const onEvent = vi.fn();
    const { controller } = mountAscii(
      {
        openOnMount: true,
        presentation: 'overlay',
        respectReducedMotion: false,
      },
      onEvent,
    );

    expect(document.querySelector('.web-effect-ascii-overlay')).not.toBeNull();
    controller.update({ presentation: 'inline' });
    expect(document.querySelector('.web-effect-ascii-overlay')).toBeNull();
    expect(document.querySelector('.web-effect-ascii-inline')).not.toBeNull();
    expect(onEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'ascii:close',
        payload: { reason: 'presentation-change' },
      }),
    );
  });
});

describe('ASCII reef scene interactions', () => {
  it('rewards chest discovery, bubble pops and creature boops', () => {
    const scene = createAquariumScene({ width: 320, height: 180, seed: 1996, goal: 2 });
    const events: SceneEvent[] = [];
    const emit = (event: SceneEvent) => events.push(event);

    const chestGround = seabedY(scene, scene.chest.x + 12);
    handlePointerDown(scene, scene.chest.x + 12, chestGround - 8, emit);
    expect(scene.chest.isOpen).toBe(true);
    expect(scene.score).toBe(3);
    expect(events.some((event) => event.type === 'goal')).toBe(true);

    scene.bubbles = [
      {
        id: 900,
        source: 'ambient',
        x: 50,
        y: 50,
        vy: 10,
        size: 2,
        wobblePhase: 0,
        wobbleAmp: 0,
        alpha: 1,
      },
    ];
    handlePointerDown(scene, 50, 50, emit);
    expect(scene.bubbles).toHaveLength(0);
    expect(scene.score).toBe(4);

    const fish = scene.swimmers.find((swimmer) => swimmer.kind === 'clownfish');
    expect(fish).toBeDefined();
    if (!fish) {
      return;
    }
    scene.swimmers = [fish];
    scene.bubbles = [];
    scene.foods = [];
    fish.x = 100;
    fish.y = 60;
    fish.baseY = 60;
    fish.waitTimer = 0;
    fish.hitCooldown = 0;
    handlePointerDown(scene, 110, 65, emit);
    expect(fish.reactionKind).toBe('hop');
    expect(scene.score).toBe(5);
    expect(events.some((event) => event.type === 'interaction' && event.kind === 'fish')).toBe(true);
  });

  it('prioritizes treasure and sea life over pointer trail bubbles', () => {
    const scene = createAquariumScene({ width: 320, height: 180, seed: 1996, goal: 12 });
    const events: SceneEvent[] = [];
    const emit = (event: SceneEvent) => events.push(event);
    const chestCenterX = scene.chest.x + 12;
    const chestCenterY = seabedY(scene, chestCenterX) - 5;

    scene.bubbles = [
      {
        id: 901,
        source: 'pointer',
        x: chestCenterX,
        y: chestCenterY,
        vy: 16,
        size: 3,
        wobblePhase: 0,
        wobbleAmp: 0,
        alpha: 1,
      },
    ];

    handlePointerDown(scene, chestCenterX, chestCenterY, emit);
    expect(scene.chest.isOpen).toBe(true);
    expect(scene.bubbles.some((bubble) => bubble.id === 901)).toBe(true);
    expect(scene.score).toBe(3);
  });

  it('drops food on empty water and expires combos', () => {
    const scene = createAquariumScene({ width: 320, height: 180, seed: 1996, goal: 12 });
    const events: SceneEvent[] = [];
    const emit = (event: SceneEvent) => events.push(event);

    for (const swimmer of scene.swimmers) {
      swimmer.waitTimer = 99;
    }
    scene.bubbles = [];
    scene.chest.x = 300;
    scene.crab.x = 300;

    handlePointerDown(scene, 160, 70, emit);
    expect(scene.foods).toHaveLength(1);
    expect(events.some((event) => event.type === 'interaction' && event.kind === 'feed')).toBe(true);

    scene.combo = 3;
    scene.comboTimer = 0.1;
    updateScene(scene, 0.08, emit);
    updateScene(scene, 0.08, emit);
    expect(scene.combo).toBe(0);
    expect(events.some((event) => event.type === 'combo' && event.combo === 0)).toBe(true);
  });
});
