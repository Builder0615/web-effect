import { defineEffect } from '../../core/define-effect';
import type { EffectContext, EffectInstance, EffectSize } from '../../core/types';
import {
  defaultKaleidoscopeOptions,
  type KaleidoscopeOptions,
} from './options';
import { KaleidoscopeRenderer } from './renderer';
import {
  applyKaleidoscopeBloom,
  createKaleidoscopeScene,
  handleKaleidoscopePointerLeave,
  handleKaleidoscopePointerMove,
  syncKaleidoscopeScene,
  updateKaleidoscopeScene,
  type KaleidoscopeScene,
} from './scene';

const MAX_DELTA_SECONDS = 0.05;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function sanitizeOptions(options: KaleidoscopeOptions): KaleidoscopeOptions {
  const color =
    typeof options.color === 'string' && options.color.trim().length > 0
      ? options.color.trim()
      : defaultKaleidoscopeOptions.color;

  return {
    segments: Math.round(
      clamp(
        finiteOr(options.segments, defaultKaleidoscopeOptions.segments),
        3,
        24,
      ),
    ),
    brushSize: clamp(
      finiteOr(options.brushSize, defaultKaleidoscopeOptions.brushSize),
      0.5,
      24,
    ),
    fade: clamp(
      finiteOr(options.fade, defaultKaleidoscopeOptions.fade),
      0.25,
      4,
    ),
    autoDraw: Boolean(options.autoDraw),
    bloomStrength: clamp(
      finiteOr(options.bloomStrength, defaultKaleidoscopeOptions.bloomStrength),
      0,
      3,
    ),
    color,
    interactive: Boolean(options.interactive),
    seed: Math.trunc(
      finiteOr(options.seed, defaultKaleidoscopeOptions.seed),
    ),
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

function createKaleidoscopeInstance(
  context: EffectContext<KaleidoscopeOptions>,
): EffectInstance<KaleidoscopeOptions> {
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
  let renderer: KaleidoscopeRenderer | null = null;
  let scene: KaleidoscopeScene | null = null;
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
        updateKaleidoscopeScene(scene, delta);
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
    syncKaleidoscopeScene(scene, width, height, currentOptions);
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
      handleKaleidoscopePointerMove(
        scene,
        point.x,
        point.y,
        getEventTime(event),
        event.pressure || 0.78,
      );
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
      handleKaleidoscopePointerMove(
        scene,
        point.x,
        point.y,
        getEventTime(event),
        event.pressure || 0.82,
      );
      const result = applyKaleidoscopeBloom(
        scene,
        point.x,
        point.y,
        currentOptions.bloomStrength,
      );
      context.emit({
        type: 'kaleidoscope:bloom',
        payload: {
          type: 'bloom',
          x: point.x,
          y: point.y,
          strength: result.strength,
          segments: currentOptions.segments,
          radius: result.radius,
        },
      });
      if (!loopRunning) {
        renderFrame();
      }
    };

    const onPointerEnd = (): void => {
      if (scene) {
        handleKaleidoscopePointerLeave(scene);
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
    root.className = 'web-effect-kaleidoscope-root';
    root.dataset.effectId = 'kaleidoscope';
    root.style.cssText =
      'position:relative;width:100%;height:100%;min-height:inherit;overflow:hidden;isolation:isolate;touch-action:pan-y;';

    canvas = document.createElement('canvas');
    canvas.className = 'web-effect-kaleidoscope-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
      'position:absolute;inset:0;display:block;width:100%;height:100%;';
    root.append(canvas);
    context.container.append(root);
    mounted = true;

    renderer = new KaleidoscopeRenderer(canvas);
    const initialSize = readContainerSize();
    scene = createKaleidoscopeScene({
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
      handleKaleidoscopePointerLeave(scene);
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

  const update = (nextOptions: KaleidoscopeOptions): void => {
    if (destroyed) {
      return;
    }

    const previous = currentOptions;
    currentOptions = sanitizeOptions(nextOptions);
    if (!mounted || !scene) {
      return;
    }

    if (previous.interactive && !currentOptions.interactive) {
      handleKaleidoscopePointerLeave(scene);
    }

    syncKaleidoscopeScene(scene, scene.width, scene.height, currentOptions);

    const nextStatic = currentOptions.respectReducedMotion && context.reducedMotion;
    const staticChanged = nextStatic !== staticMode;
    staticMode = nextStatic;
    applyInteractiveState();

    if (staticChanged) {
      if (staticMode) {
        stopLoop();
        handleKaleidoscopePointerLeave(scene);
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
        handleKaleidoscopePointerLeave(scene);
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

export const kaleidoscopeEffect = defineEffect<KaleidoscopeOptions>({
  id: 'kaleidoscope',
  name: 'Kaleidoscope',
  description: 'Interactive mirrored ink strokes with radial petals and ambient drawing.',
  defaultOptions: defaultKaleidoscopeOptions,
  create: createKaleidoscopeInstance,
});
