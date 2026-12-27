import type {
  EffectContext,
  EffectController,
  EffectControllerConfig,
  EffectDefinition,
  EffectEvent,
  EffectOptions,
  EffectSize,
  EffectStatus,
} from './types';

function readDocumentHidden(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden';
}

function readReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }

  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getReducedMotionQuery(): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return null;
  }

  return window.matchMedia('(prefers-reduced-motion: reduce)');
}

function readSize(container: HTMLElement): EffectSize {
  const pixelRatio =
    typeof window !== 'undefined' &&
    Number.isFinite(window.devicePixelRatio) &&
    window.devicePixelRatio > 0
      ? window.devicePixelRatio
      : 1;

  return {
    width: Math.max(0, container.clientWidth),
    height: Math.max(0, container.clientHeight),
    pixelRatio,
  };
}

function sizesEqual(left: EffectSize, right: EffectSize): boolean {
  return (
    left.width === right.width &&
    left.height === right.height &&
    left.pixelRatio === right.pixelRatio
  );
}

function mergeOptions<TOptions extends EffectOptions>(
  base: Readonly<TOptions>,
  patch?: Partial<TOptions>,
): Readonly<TOptions> {
  return Object.freeze({ ...base, ...patch }) as Readonly<TOptions>;
}

export function createEffectController<TOptions extends EffectOptions>(
  definition: EffectDefinition<TOptions>,
  container: HTMLElement,
  options?: Partial<TOptions>,
  config: EffectControllerConfig = {},
): EffectController<TOptions> {
  const autoStart = config.autoStart ?? true;
  const autoResize = config.autoResize ?? true;
  const pauseWhenHidden = config.pauseWhenHidden ?? true;

  let state: EffectStatus = 'idle';
  let currentOptions = mergeOptions(definition.defaultOptions, options);
  let currentSize = readSize(container);
  let reducedMotion = readReducedMotion();
  let destroyed = false;
  let resumeOnVisible = false;

  const abortController = new AbortController();
  const motionQuery = getReducedMotionQuery();

  const emit = (event: EffectEvent): void => {
    if (destroyed) {
      return;
    }

    config.onEvent?.(event);
  };

  const context: EffectContext<TOptions> = {
    container,
    get options() {
      return currentOptions;
    },
    get size() {
      return currentSize;
    },
    get reducedMotion() {
      return reducedMotion;
    },
    signal: abortController.signal,
    emit,
  };

  const instance = definition.create(context);

  const setState = (nextState: EffectStatus): void => {
    if (state === nextState) {
      return;
    }

    state = nextState;
    emit({
      type: 'statechange',
      payload: { state: nextState },
    });
  };

  const startInternal = (): void => {
    if (destroyed || state === 'running') {
      return;
    }

    if (state === 'paused') {
      instance.resume?.();
    } else {
      instance.start?.();
    }

    setState('running');
  };

  const pauseInternal = (): void => {
    if (destroyed || state !== 'running') {
      return;
    }

    instance.pause?.();
    setState('paused');
  };

  const resize = (): void => {
    if (destroyed) {
      return;
    }

    const nextSize = readSize(container);
    if (sizesEqual(currentSize, nextSize)) {
      return;
    }

    currentSize = nextSize;
    instance.resize?.(nextSize);
    emit({
      type: 'resize',
      payload: nextSize,
    });
  };

  const handleVisibilityChange = (): void => {
    if (!pauseWhenHidden || destroyed) {
      return;
    }

    if (readDocumentHidden()) {
      if (state === 'running') {
        pauseInternal();
        resumeOnVisible = true;
      }
      return;
    }

    if (resumeOnVisible) {
      resumeOnVisible = false;
      startInternal();
    }
  };

  const handleMotionChange = (event: MediaQueryListEvent): void => {
    if (destroyed) {
      return;
    }

    reducedMotion = event.matches;
    instance.setReducedMotion?.(reducedMotion);
    emit({
      type: 'reduced-motion-change',
      payload: { enabled: reducedMotion },
    });
  };

  let resizeObserver: ResizeObserver | null = null;
  const handleWindowResize = (): void => resize();

  if (autoResize) {
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => resize());
      resizeObserver.observe(container);
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', handleWindowResize);
    }
  }

  if (pauseWhenHidden && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  motionQuery?.addEventListener('change', handleMotionChange);

  if (autoStart) {
    startInternal();
    if (pauseWhenHidden && readDocumentHidden()) {
      pauseInternal();
      resumeOnVisible = true;
    }
  }

  emit({
    type: 'ready',
    payload: { state },
  });

  const start = (): void => {
    if (destroyed) {
      return;
    }

    resumeOnVisible = false;
    startInternal();
  };

  const pause = (): void => {
    if (destroyed) {
      return;
    }

    resumeOnVisible = false;
    pauseInternal();
  };

  const resume = (): void => {
    if (destroyed) {
      return;
    }

    resumeOnVisible = false;
    startInternal();
  };

  const update = (nextOptions: Partial<TOptions>): void => {
    if (destroyed) {
      return;
    }

    currentOptions = mergeOptions(currentOptions, nextOptions);
    instance.update?.(currentOptions);
    emit({
      type: 'optionschange',
      payload: { options: currentOptions },
    });
  };

  const destroy = (): void => {
    if (destroyed) {
      return;
    }

    resizeObserver?.disconnect();
    resizeObserver = null;

    if (autoResize && typeof window !== 'undefined') {
      window.removeEventListener('resize', handleWindowResize);
    }

    if (pauseWhenHidden && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }

    motionQuery?.removeEventListener('change', handleMotionChange);
    abortController.abort();
    instance.destroy?.();

    state = 'destroyed';
    destroyed = true;
    config.onEvent?.({
      type: 'statechange',
      payload: { state },
    });
    config.onEvent?.({
      type: 'destroyed',
    });
  };

  return {
    definition,
    container,
    get state() {
      return state;
    },
    getOptions: () => currentOptions,
    start,
    pause,
    resume,
    update,
    resize,
    destroy,
  };
}

