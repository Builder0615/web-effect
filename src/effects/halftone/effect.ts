import { defineEffect } from '../../core/define-effect';
import type { EffectContext, EffectInstance, EffectSize } from '../../core/types';
import { defaultHalftoneOptions, type HalftoneOptions } from './options';
import { HalftoneRenderer } from './renderer';
import {
  createHalftoneScene,
  handleHalftonePointerLeave,
  handleHalftonePointerMove,
  syncHalftoneScene,
  triggerHalftonePulse,
  updateHalftoneScene,
  type HalftoneScene,
} from './scene';

const MAX_DELTA_SECONDS = 0.05;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function sanitizeOptions(options: HalftoneOptions): HalftoneOptions {
  const spacing = clamp(
    finiteOr(options.spacing, defaultHalftoneOptions.spacing),
    14,
    96,
  );
  const dotSize = Math.min(
    clamp(finiteOr(options.dotSize, defaultHalftoneOptions.dotSize), 0.8, 24),
    spacing * 0.46,
  );
  const color =
    typeof options.color === 'string' && options.color.trim().length > 0
      ? options.color.trim()
      : defaultHalftoneOptions.color;

  return {
    spacing,
    dotSize,
    waveSpeed: clamp(
      finiteOr(options.waveSpeed, defaultHalftoneOptions.waveSpeed),
      0.1,
      4,
    ),
    waveAmplitude: clamp(
      finiteOr(options.waveAmplitude, defaultHalftoneOptions.waveAmplitude),
      0,
      2,
    ),
    color,
    interactive: Boolean(options.interactive),
    pointerRadius: clamp(
      finiteOr(options.pointerRadius, defaultHalftoneOptions.pointerRadius),
      32,
      480,
    ),
    pointerStrength: clamp(
      finiteOr(options.pointerStrength, defaultHalftoneOptions.pointerStrength),
      0,
      3,
    ),
    pulseStrength: clamp(
      finiteOr(options.pulseStrength, defaultHalftoneOptions.pulseStrength),
      0,
      3,
    ),
    seed: Math.trunc(finiteOr(options.seed, defaultHalftoneOptions.seed)),
    respectReducedMotion: Boolean(options.respectReducedMotion),
  };
}

function createHalftoneInstance(
  context: EffectContext<HalftoneOptions>,
): EffectInstance<HalftoneOptions> {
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
  let renderer: HalftoneRenderer | null = null;
  let scene: HalftoneScene | null = null;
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
        updateHalftoneScene(scene, delta);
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
    syncHalftoneScene(scene, width, height, currentOptions);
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
      handleHalftonePointerMove(scene, point.x, point.y);
    };

    const onPointerDown = (event: PointerEvent): void => {
      if (!scene || !currentOptions.interactive || staticMode || paused) {
        return;
      }
      if (event.pointerType !== 'touch' && event.button !== 0) {
        return;
      }
      const point = toScenePoint(event);
      handleHalftonePointerMove(scene, point.x, point.y);
      triggerHalftonePulse(scene, point.x, point.y);
      context.emit({
        type: 'halftone:pulse',
        payload: {
          type: 'pulse',
          x: point.x,
          y: point.y,
          strength: currentOptions.pulseStrength,
        },
      });
      if (!loopRunning) {
        renderFrame();
      }
    };

    const onPointerEnd = (): void => {
      if (scene) {
        handleHalftonePointerLeave(scene);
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
    root.className = 'web-effect-halftone-root';
    root.dataset.effectId = 'halftone';
    root.style.cssText =
      'position:relative;width:100%;height:100%;min-height:inherit;overflow:hidden;isolation:isolate;touch-action:pan-y;';

    canvas = document.createElement('canvas');
    canvas.className = 'web-effect-halftone-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
      'position:absolute;inset:0;display:block;width:100%;height:100%;';
    root.append(canvas);
    context.container.append(root);
    mounted = true;

    renderer = new HalftoneRenderer(canvas);
    const initialSize = readContainerSize();
    scene = createHalftoneScene({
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
      handleHalftonePointerLeave(scene);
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

  const update = (nextOptions: HalftoneOptions): void => {
    if (destroyed) {
      return;
    }

    currentOptions = sanitizeOptions(nextOptions);
    if (!mounted || !scene) {
      return;
    }

    syncHalftoneScene(scene, scene.width, scene.height, currentOptions);

    const nextStatic = currentOptions.respectReducedMotion && context.reducedMotion;
    const staticChanged = nextStatic !== staticMode;
    staticMode = nextStatic;
    applyInteractiveState();

    if (staticChanged) {
      if (staticMode) {
        stopLoop();
        handleHalftonePointerLeave(scene);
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
        handleHalftonePointerLeave(scene);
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

export const halftoneEffect = defineEffect<HalftoneOptions>({
  id: 'halftone',
  name: 'Halftone Field',
  description: 'Deterministic halftone field with breathing waves, pointer distortion and pulses.',
  defaultOptions: defaultHalftoneOptions,
  create: createHalftoneInstance,
});
