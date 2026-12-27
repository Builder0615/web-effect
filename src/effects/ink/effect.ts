import { defineEffect } from '../../core/define-effect';
import type { EffectContext, EffectInstance, EffectSize } from '../../core/types';
import { defaultInkOptions, type InkOptions } from './options';
import { InkRenderer } from './renderer';
import {
  applyInkBloom,
  createInkScene,
  handleInkPointerLeave,
  handleInkPointerMove,
  syncInkScene,
  updateInkScene,
  type InkScene,
} from './scene';

const MAX_DELTA_SECONDS = 0.05;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function sanitizeOptions(options: InkOptions): InkOptions {
  const color =
    typeof options.color === 'string' && options.color.trim().length > 0
      ? options.color.trim()
      : defaultInkOptions.color;

  return {
    density: clamp(finiteOr(options.density, defaultInkOptions.density), 0, 3),
    speed: clamp(finiteOr(options.speed, defaultInkOptions.speed), 0.25, 3),
    spread: clamp(finiteOr(options.spread, defaultInkOptions.spread), 0.4, 3),
    fade: clamp(finiteOr(options.fade, defaultInkOptions.fade), 0.35, 3),
    color,
    interactive: Boolean(options.interactive),
    autoBloom: Boolean(options.autoBloom),
    bloomStrength: clamp(
      finiteOr(options.bloomStrength, defaultInkOptions.bloomStrength),
      0,
      3,
    ),
    trailStrength: clamp(
      finiteOr(options.trailStrength, defaultInkOptions.trailStrength),
      0,
      3,
    ),
    seed: Math.trunc(finiteOr(options.seed, defaultInkOptions.seed)),
    respectReducedMotion: Boolean(options.respectReducedMotion),
  };
}

function getEventTime(event: Event): number {
  const eventTime = event.timeStamp / 1000;
  if (Number.isFinite(eventTime) && eventTime > 0) {
    return eventTime;
  }
  if (typeof performance !== 'undefined' && Number.isFinite(performance.now())) {
    return performance.now() / 1000;
  }
  return Date.now() / 1000;
}

function createInkInstance(context: EffectContext<InkOptions>): EffectInstance<InkOptions> {
  let currentOptions = sanitizeOptions(context.options);
  let started = false;
  let paused = false;
  let destroyed = false;
  let mounted = false;
  let staticMode = false;
  let loopRunning = false;
  let rafId = 0;
  let lastTime = 0;
  let root: HTMLDivElement | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let renderer: InkRenderer | null = null;
  let scene: InkScene | null = null;
  const cleanup: Array<() => void> = [];

  const renderFrame = (): void => {
    if (!scene || !renderer) {
      return;
    }
    renderer.render(scene, { color: currentOptions.color });
  };

  const stopLoop = (): void => {
    loopRunning = false;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTime = 0;
  };

  const startLoop = (): void => {
    if (
      destroyed ||
      paused ||
      staticMode ||
      loopRunning ||
      !mounted ||
      !scene ||
      !renderer
    ) {
      return;
    }

    loopRunning = true;
    lastTime = 0;

    const tick = (now: number): void => {
      if (!loopRunning || destroyed || paused || staticMode || !scene || !renderer) {
        return;
      }

      const delta = lastTime === 0 ? 0 : Math.min((now - lastTime) / 1000, MAX_DELTA_SECONDS);
      lastTime = now;
      if (delta > 0) {
        updateInkScene(scene, delta);
      }
      renderer.render(scene, { color: currentOptions.color });
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
  };

  const readContainerSize = (size?: EffectSize): EffectSize => {
    const rootRect = root?.getBoundingClientRect();
    const containerRect = context.container.getBoundingClientRect();
    const width =
      rootRect && rootRect.width > 0
        ? rootRect.width
        : containerRect.width > 0
          ? containerRect.width
          : size && size.width > 0
            ? size.width
            : context.container.clientWidth || context.size.width || 640;
    const height =
      rootRect && rootRect.height > 0
        ? rootRect.height
        : containerRect.height > 0
          ? containerRect.height
          : size && size.height > 0
            ? size.height
            : context.container.clientHeight || context.size.height || 360;
    const pixelRatio =
      size && Number.isFinite(size.pixelRatio) && size.pixelRatio > 0
        ? size.pixelRatio
        : typeof window !== 'undefined' && Number.isFinite(window.devicePixelRatio)
          ? window.devicePixelRatio
          : 1;

    return { width, height, pixelRatio };
  };

  const resizeTo = (size: EffectSize): void => {
    if (!scene || !renderer) {
      return;
    }
    const width = Math.max(1, Math.round(size.width));
    const height = Math.max(1, Math.round(size.height));
    syncInkScene(scene, width, height, currentOptions);
    renderer.resize(width, height, size.pixelRatio);
    renderFrame();
  };

  const applyInteractiveState = (): void => {
    if (!root || !canvas) {
      return;
    }
    const enabled = currentOptions.interactive && !staticMode;
    root.style.cursor = enabled ? 'crosshair' : 'default';
    canvas.style.pointerEvents = enabled ? 'auto' : 'none';
    root.dataset.interactive = String(currentOptions.interactive);
    root.dataset.reducedMotion = String(staticMode);
  };

  const bindPointerEvents = (): void => {
    if (!root || !canvas) {
      return;
    }
    const targetCanvas = canvas;

    const toScenePoint = (event: PointerEvent): { x: number; y: number } => {
      const rect = targetCanvas.getBoundingClientRect();
      const sceneWidth = scene?.width ?? 1;
      const sceneHeight = scene?.height ?? 1;
      const width = rect.width || sceneWidth;
      const height = rect.height || sceneHeight;
      return {
        x: ((event.clientX - rect.left) / Math.max(1, width)) * sceneWidth,
        y: ((event.clientY - rect.top) / Math.max(1, height)) * sceneHeight,
      };
    };

    const onPointerMove = (event: PointerEvent): void => {
      if (!scene || !currentOptions.interactive || staticMode || paused) {
        return;
      }
      const point = toScenePoint(event);
      handleInkPointerMove(scene, point.x, point.y, getEventTime(event));
      if (!loopRunning) {
        renderFrame();
      }
    };

    const onPointerDown = (event: PointerEvent): void => {
      if (!scene || !currentOptions.interactive || staticMode || paused) {
        return;
      }
      if (event.pointerType !== 'touch' && event.button !== 0) {
        return;
      }
      const point = toScenePoint(event);
      const eventTime = getEventTime(event);
      handleInkPointerMove(scene, point.x, point.y, eventTime);
      const result = applyInkBloom(
        scene,
        point.x,
        point.y,
        currentOptions.bloomStrength,
        eventTime,
      );
      context.emit({
        type: 'ink:bloom',
        payload: {
          type: 'bloom',
          x: point.x,
          y: point.y,
          radius: result.radius,
          strength: result.strength,
        },
      });
      if (!loopRunning) {
        renderFrame();
      }
    };

    const onPointerEnd = (): void => {
      if (scene) {
        handleInkPointerLeave(scene);
      }
    };

    targetCanvas.addEventListener('pointermove', onPointerMove);
    targetCanvas.addEventListener('pointerdown', onPointerDown);
    targetCanvas.addEventListener('pointerleave', onPointerEnd);
    targetCanvas.addEventListener('pointercancel', onPointerEnd);
    targetCanvas.addEventListener('pointerup', onPointerEnd);
    cleanup.push(() => {
      targetCanvas.removeEventListener('pointermove', onPointerMove);
      targetCanvas.removeEventListener('pointerdown', onPointerDown);
      targetCanvas.removeEventListener('pointerleave', onPointerEnd);
      targetCanvas.removeEventListener('pointercancel', onPointerEnd);
      targetCanvas.removeEventListener('pointerup', onPointerEnd);
    });
  };

  const start = (): void => {
    if (destroyed || mounted) {
      return;
    }

    started = true;
    paused = false;
    staticMode = currentOptions.respectReducedMotion && context.reducedMotion;

    root = document.createElement('div');
    root.className = 'web-effect-ink-root';
    root.dataset.effectId = 'ink';
    root.style.cssText =
      'position:relative;width:100%;height:100%;min-height:inherit;overflow:hidden;isolation:isolate;touch-action:pan-y;';

    canvas = document.createElement('canvas');
    canvas.className = 'web-effect-ink-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
      'position:absolute;inset:0;display:block;width:100%;height:100%;';
    root.append(canvas);
    context.container.append(root);
    mounted = true;

    renderer = new InkRenderer(canvas);
    const initialSize = readContainerSize();
    scene = createInkScene({
      width: initialSize.width,
      height: initialSize.height,
      options: currentOptions,
    });

    bindPointerEvents();
    resizeTo(initialSize);
    applyInteractiveState();

    if (!staticMode) {
      startLoop();
    }
  };

  const pause = (): void => {
    if (destroyed) {
      return;
    }
    paused = true;
    stopLoop();
    if (scene) {
      handleInkPointerLeave(scene);
    }
  };

  const resume = (): void => {
    if (destroyed || !started) {
      return;
    }
    paused = false;
    if (!mounted) {
      start();
      return;
    }
    if (staticMode) {
      renderFrame();
    } else {
      startLoop();
    }
  };

  const update = (nextOptions: InkOptions): void => {
    if (destroyed) {
      return;
    }

    const previous = currentOptions;
    currentOptions = sanitizeOptions(nextOptions);
    if (!mounted || !scene) {
      return;
    }

    if (previous.interactive && !currentOptions.interactive) {
      handleInkPointerLeave(scene);
    }

    syncInkScene(scene, scene.width, scene.height, currentOptions);

    const nextStatic = currentOptions.respectReducedMotion && context.reducedMotion;
    const staticChanged = nextStatic !== staticMode;
    staticMode = nextStatic;
    applyInteractiveState();

    if (staticChanged) {
      if (staticMode) {
        stopLoop();
        handleInkPointerLeave(scene);
        renderFrame();
      } else if (!paused) {
        startLoop();
      }
    } else if (!loopRunning) {
      renderFrame();
    }
  };

  const resize = (size: EffectSize): void => {
    if (destroyed || !mounted || !scene || !renderer) {
      return;
    }
    resizeTo(readContainerSize(size));
  };

  const setReducedMotion = (): void => {
    if (destroyed || !mounted) {
      return;
    }

    const nextStatic = currentOptions.respectReducedMotion && context.reducedMotion;
    if (nextStatic === staticMode) {
      return;
    }

    staticMode = nextStatic;
    applyInteractiveState();
    if (staticMode) {
      stopLoop();
      if (scene) {
        handleInkPointerLeave(scene);
      }
      renderFrame();
    } else if (!paused) {
      startLoop();
    }
  };

  const destroy = (): void => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    started = false;
    paused = true;
    mounted = false;
    stopLoop();
    for (const dispose of cleanup) {
      dispose();
    }
    cleanup.length = 0;
    renderer?.destroy();
    root?.remove();
    renderer = null;
    root = null;
    canvas = null;
    scene = null;
  };

  return {
    start,
    pause,
    resume,
    update,
    resize,
    setReducedMotion,
    destroy,
  };
}

export const inkEffect = defineEffect<InkOptions>({
  id: 'ink',
  name: 'Ink',
  description: 'Interactive ink wash blooms with pointer trails and ambient diffusion.',
  defaultOptions: defaultInkOptions,
  create: createInkInstance,
});
