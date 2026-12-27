import { defineEffect } from '../../core/define-effect';
import type { EffectContext, EffectInstance } from '../../core/types';
import {
  defaultAsciiOptions,
  type AsciiOptions,
  type AsciiPresentation,
  type AsciiRenderMode,
} from './options';
import { AquariumRenderer } from './renderer';
import {
  createAquariumScene,
  feedScene,
  handlePointerDown,
  handlePointerLeave,
  handlePointerMove,
  resizeScene,
  updateScene,
  type AquariumScene,
  type SceneEvent,
} from './scene';
import { ASCII_STYLES } from './styles';

const ACTIVITY_EVENTS: ReadonlyArray<keyof WindowEventMap> = [
  'pointermove',
  'pointerdown',
  'keydown',
  'wheel',
  'touchstart',
  'scroll',
];

const ACTIVITY_LISTENER_OPTIONS: AddEventListenerOptions = {
  capture: true,
  passive: true,
};

let styleInstanceCounter = 0;

interface GameView {
  readonly root: HTMLDivElement;
  readonly canvas: HTMLCanvasElement;
  readonly score: HTMLSpanElement;
  readonly combo: HTMLSpanElement;
  readonly goal: HTMLSpanElement;
  readonly progressFill: HTMLDivElement;
  readonly closeButton: HTMLButtonElement | null;
  readonly toast: HTMLDivElement;
  readonly hintbar: HTMLDivElement;
}

interface ActiveGame {
  readonly root: HTMLDivElement;
  readonly view: GameView;
  readonly renderer: AquariumRenderer;
  readonly scene: AquariumScene;
  readonly isOverlay: boolean;
  options: AsciiOptions;
  renderMode: AsciiRenderMode;
  interactive: boolean;
  staticMode: boolean;
  running: boolean;
  rafId: number;
  lastTime: number;
  lastRender: number;
  resizeObserver: ResizeObserver | null;
  resizeFrame: number;
  toastTimer: number | null;
  cleanup: Array<() => void>;
}

type OpenTrigger = 'idle' | 'mount' | 'query' | 'button' | 'event' | 'inline';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function formatIdleDelay(milliseconds: number): string {
  if (milliseconds <= 0) {
    return '0s';
  }
  if (milliseconds < 1000) {
    return `${Math.round(milliseconds)}ms`;
  }
  return `${Math.ceil(milliseconds / 1000)}s`;
}

function sanitizeOptions(options: AsciiOptions): AsciiOptions {
  return {
    ...options,
    idleDelay: Number.isFinite(options.idleDelay)
      ? Math.max(0, options.idleDelay)
      : defaultAsciiOptions.idleDelay,
    pixelSize: Number.isFinite(options.pixelSize)
      ? clamp(options.pixelSize, 2, 16)
      : defaultAsciiOptions.pixelSize,
    goal: Number.isFinite(options.goal)
      ? Math.max(0, Math.round(options.goal))
      : defaultAsciiOptions.goal,
    seed: Number.isFinite(options.seed) ? Math.trunc(options.seed) : defaultAsciiOptions.seed,
  };
}

function getHintText(options: AsciiOptions): string {
  if (!options.interactive) {
    return 'Ambient reef · interaction disabled';
  }
  if (options.presentation === 'inline') {
    return 'Move for bubbles · Click sea life · Space feeds';
  }
  return options.closeOnEscape
    ? 'Move for bubbles · Click sea life · Space feeds · Esc exits'
    : 'Move for bubbles · Click sea life · Space feeds';
}

function createIdleHint(
  doc: Document,
  options: AsciiOptions,
  reducedMotionBlocked: boolean,
  onOpen: () => void,
): HTMLDivElement {
  const root = doc.createElement('div');
  root.className = 'web-effect-ascii-idle';
  root.dataset.effectId = 'ascii';
  root.dataset.effectStatus = 'waiting';

  const panel = doc.createElement('div');
  panel.className = 'web-effect-ascii-idle-panel';

  const kicker = doc.createElement('span');
  kicker.className = 'web-effect-ascii-idle-kicker';
  kicker.textContent = 'Idle mode · Interactive reef';

  const title = doc.createElement('strong');
  title.className = 'web-effect-ascii-idle-title';
  title.textContent = 'PIXEL REEF';

  const copy = doc.createElement('p');
  copy.className = 'web-effect-ascii-idle-copy';
  if (reducedMotionBlocked) {
    copy.textContent =
      'Reduced motion is enabled, so automatic opening is paused. You can still enter manually.';
  } else if (!options.autoOpen) {
    copy.textContent = 'Automatic idle opening is off. Enter the reef whenever you are ready.';
  } else {
    copy.textContent = `Stay idle for ${formatIdleDelay(options.idleDelay)} to wake the reef. Any movement resets the timer.`;
  }

  const actions = doc.createElement('div');
  actions.className = 'web-effect-ascii-idle-actions';

  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'web-effect-ascii-idle-button';
  button.textContent = 'ENTER REEF NOW';
  button.addEventListener('click', onOpen);

  const meta = doc.createElement('span');
  meta.className = 'web-effect-ascii-idle-meta';
  meta.textContent = 'Pixel ocean · click to play';

  actions.append(button);
  panel.append(kicker, title, copy, actions, meta);
  root.append(panel);
  return root;
}

function createGameView(
  doc: Document,
  options: AsciiOptions,
  presentation: AsciiPresentation,
): GameView {
  const isOverlay = presentation === 'overlay';
  const root = doc.createElement('div');
  root.className = `web-effect-ascii-root ${
    isOverlay ? 'web-effect-ascii-overlay' : 'web-effect-ascii-inline'
  }`;
  root.dataset.effectId = 'ascii';
  root.dataset.renderMode = options.renderMode;
  root.dataset.goalReached = 'false';
  root.tabIndex = isOverlay ? -1 : options.interactive ? 0 : -1;
  root.setAttribute('role', isOverlay ? 'dialog' : 'region');
  root.setAttribute('aria-label', 'Interactive pixel reef aquarium');
  if (isOverlay) {
    root.setAttribute('aria-modal', 'true');
  }
  if (!options.interactive) {
    root.classList.add('is-ambient');
  }
  if (!options.showHud) {
    root.classList.add('is-hud-hidden');
  }

  const canvas = doc.createElement('canvas');
  canvas.className = 'web-effect-ascii-canvas';
  canvas.setAttribute('aria-hidden', 'true');

  const scanlines = doc.createElement('div');
  scanlines.className = 'web-effect-ascii-scanlines';
  scanlines.setAttribute('aria-hidden', 'true');

  const hud = doc.createElement('div');
  hud.className = 'web-effect-ascii-hud';

  const hudMain = doc.createElement('div');
  hudMain.className = 'web-effect-ascii-hud-main';

  const kicker = doc.createElement('span');
  kicker.className = 'web-effect-ascii-kicker';
  kicker.textContent = isOverlay ? 'Idle reef · Interactive' : 'Pixel reef · Interactive';

  const scoreRow = doc.createElement('div');
  scoreRow.className = 'web-effect-ascii-score-row';

  const score = doc.createElement('span');
  score.className = 'web-effect-ascii-score';

  const combo = doc.createElement('span');
  combo.className = 'web-effect-ascii-combo';

  const goal = doc.createElement('span');
  goal.className = 'web-effect-ascii-goal';

  const progress = doc.createElement('div');
  progress.className = 'web-effect-ascii-progress';
  progress.setAttribute('aria-hidden', 'true');
  const progressFill = doc.createElement('div');
  progressFill.className = 'web-effect-ascii-progress-fill';
  progress.append(progressFill);

  scoreRow.append(score, combo, goal);
  hudMain.append(kicker, scoreRow, progress);

  const actions = doc.createElement('div');
  actions.className = 'web-effect-ascii-actions';

  let closeButton: HTMLButtonElement | null = null;
  if (isOverlay) {
    closeButton = doc.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'web-effect-ascii-close';
    closeButton.textContent = 'ESC';
    closeButton.setAttribute('aria-label', 'Close interactive reef');
    closeButton.title = 'Close interactive reef (Esc)';
    closeButton.tabIndex = options.showHud ? 0 : -1;
    actions.append(closeButton);
  }

  hud.append(hudMain, actions);

  const toast = doc.createElement('div');
  toast.className = 'web-effect-ascii-toast';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');

  const hintbar = doc.createElement('div');
  hintbar.className = 'web-effect-ascii-hintbar';
  hintbar.textContent = getHintText(options);

  root.append(canvas, scanlines, hud, toast, hintbar);

  return {
    root,
    canvas,
    score,
    combo,
    goal,
    progressFill,
    closeButton,
    toast,
    hintbar,
  };
}

function updateHud(view: GameView, scene: AquariumScene): void {
  const hasGoal = scene.goal > 0;
  view.score.textContent = hasGoal
    ? `PEARLS ${scene.score} / ${scene.goal}`
    : `PEARLS ${scene.score}`;
  view.goal.textContent = hasGoal
    ? scene.goalReached
      ? 'REEF AWAKENED'
      : `${Math.max(0, scene.goal - scene.score)} TO AWAKEN`
    : 'SANDBOX';
  view.combo.textContent = `x${Math.max(1, scene.combo)} STREAK`;
  view.combo.classList.toggle('is-active', scene.combo > 1);
  const progress = hasGoal ? clamp((scene.score / scene.goal) * 100, 0, 100) : 100;
  view.progressFill.style.width = `${progress}%`;
  view.root.dataset.goalReached = String(hasGoal && scene.goalReached);
}

function showToast(game: ActiveGame, message: string): void {
  if (game.toastTimer !== null) {
    window.clearTimeout(game.toastTimer);
    game.toastTimer = null;
  }

  const toast = game.view.toast;
  toast.textContent = message;
  toast.classList.remove('is-visible');
  void toast.offsetWidth;
  toast.classList.add('is-visible');

  game.toastTimer = window.setTimeout(() => {
    toast.classList.remove('is-visible');
    game.toastTimer = null;
  }, 1700);
}

function mapSceneEventToCore(event: SceneEvent): {
  readonly type: string;
  readonly payload: SceneEvent;
} {
  if (event.type === 'score') {
    return { type: 'ascii:score', payload: event };
  }
  if (event.type === 'interaction') {
    return { type: 'ascii:interaction', payload: event };
  }
  if (event.type === 'goal') {
    return { type: 'ascii:goal', payload: event };
  }
  return { type: 'ascii:combo', payload: event };
}

function getLogicalSize(
  root: HTMLElement,
  pixelSize: number,
  fallbackWidth = 640,
  fallbackHeight = 360,
): { width: number; height: number } {
  const rect = root.getBoundingClientRect();
  const cssWidth = rect.width || root.clientWidth || fallbackWidth;
  const cssHeight = rect.height || root.clientHeight || fallbackHeight;
  const scale = Math.max(2, pixelSize);
  return {
    width: Math.max(80, Math.ceil(cssWidth / scale)),
    height: Math.max(60, Math.ceil(cssHeight / scale)),
  };
}

function createAsciiInstance(context: EffectContext<AsciiOptions>): EffectInstance<AsciiOptions> {
  let currentOptions: AsciiOptions = sanitizeOptions(context.options);
  let started = false;
  let paused = false;
  let destroyed = false;
  let idleTimer: number | null = null;
  let activityResetTimer: number | null = null;
  let idleHint: HTMLDivElement | null = null;
  let activeGame: ActiveGame | null = null;
  let previousFocus: HTMLElement | null = null;
  let lastActivityReset = 0;
  let infrastructureAttached = false;
  let attachedOpenEvent = '';
  let attachedCloseEvent = '';

  const styleId = `we-ascii-style-${styleInstanceCounter}`;
  styleInstanceCounter += 1;
  const styleElement = document.createElement('style');
  styleElement.dataset.webEffect = 'ascii';
  styleElement.dataset.webEffectInstance = styleId;
  styleElement.textContent = ASCII_STYLES;
  document.head.append(styleElement);

  const canAutoOpen = (): boolean =>
    !(currentOptions.respectReducedMotion && context.reducedMotion);

  const queryRequestsOpen = (): boolean => {
    if (
      typeof currentOptions.queryParam !== 'string' ||
      currentOptions.queryParam.length === 0 ||
      typeof window === 'undefined'
    ) {
      return false;
    }
    return new URLSearchParams(window.location.search).has(currentOptions.queryParam);
  };

  const clearIdleTimer = (): void => {
    if (idleTimer !== null) {
      window.clearTimeout(idleTimer);
      idleTimer = null;
    }
  };

  const clearActivityResetTimer = (): void => {
    if (activityResetTimer !== null) {
      window.clearTimeout(activityResetTimer);
      activityResetTimer = null;
    }
  };

  const mountIdleHint = (): void => {
    if (
      destroyed ||
      paused ||
      activeGame ||
      currentOptions.presentation !== 'overlay' ||
      !currentOptions.showIdleHint ||
      idleHint
    ) {
      return;
    }

    idleHint = createIdleHint(
      document,
      currentOptions,
      currentOptions.respectReducedMotion && context.reducedMotion,
      () => openGame('button', true),
    );
    context.container.append(idleHint);
  };

  const unmountIdleHint = (): void => {
    idleHint?.remove();
    idleHint = null;
  };

  const restoreFocus = (): void => {
    if (previousFocus && previousFocus.isConnected) {
      previousFocus.focus({ preventScroll: true });
    }
    previousFocus = null;
  };

  const handleSceneEvent = (game: ActiveGame, event: SceneEvent): void => {
    if (event.type === 'score' || event.type === 'combo') {
      updateHud(game.view, game.scene);
    } else if (event.type === 'interaction') {
      showToast(game, event.label);
    } else if (event.type === 'goal') {
      showToast(game, `Reef awakened! ${event.goal} pearls collected`);
    }

    const mapped = mapSceneEventToCore(event);
    context.emit(mapped);
  };

  const disposeActiveGame = (): void => {
    if (!activeGame) {
      return;
    }

    const game = activeGame;
    activeGame = null;
    game.running = false;
    if (game.rafId) {
      window.cancelAnimationFrame(game.rafId);
      game.rafId = 0;
    }
    if (game.resizeFrame) {
      window.cancelAnimationFrame(game.resizeFrame);
      game.resizeFrame = 0;
    }
    if (game.toastTimer !== null) {
      window.clearTimeout(game.toastTimer);
      game.toastTimer = null;
    }
    game.resizeObserver?.disconnect();
    game.resizeObserver = null;
    for (const cleanup of game.cleanup) {
      cleanup();
    }
    game.cleanup.length = 0;
    game.renderer.destroy();
    game.root.remove();

    if (game.isOverlay) {
      restoreFocus();
    }
  };

  const pauseGameLoop = (game: ActiveGame): void => {
    game.running = false;
    if (game.rafId) {
      window.cancelAnimationFrame(game.rafId);
      game.rafId = 0;
    }
    game.lastTime = 0;
    game.lastRender = 0;
  };

  const renderStaticFrame = (game: ActiveGame, advance = 0): void => {
    if (advance > 0) {
      updateScene(game.scene, advance, (event) => handleSceneEvent(game, event));
    }
    game.renderer.render(game.scene);
  };

  const startGameLoop = (game: ActiveGame): void => {
    if (game.staticMode) {
      pauseGameLoop(game);
      renderStaticFrame(game);
      return;
    }
    if (game.running) {
      return;
    }

    game.running = true;
    game.lastTime = 0;
    game.lastRender = 0;

    const tick = (now: number): void => {
      if (!game.running || destroyed) {
        return;
      }

      const delta = game.lastTime === 0 ? 0 : Math.min((now - game.lastTime) / 1000, 0.08);
      game.lastTime = now;
      const interval = game.renderMode === 'ascii' ? 1000 / 24 : 1000 / 60;

      if (game.lastRender === 0 || now - game.lastRender >= interval - 0.5) {
        updateScene(game.scene, delta, (event) => handleSceneEvent(game, event));
        game.renderer.render(game.scene);
        game.lastRender = now;
      }

      game.rafId = window.requestAnimationFrame(tick);
    };

    game.rafId = window.requestAnimationFrame(tick);
  };

  const refreshReducedMotionMode = (game: ActiveGame): void => {
    const nextStatic = currentOptions.respectReducedMotion && context.reducedMotion;
    if (game.staticMode === nextStatic) {
      return;
    }
    game.staticMode = nextStatic;
    if (nextStatic) {
      pauseGameLoop(game);
      renderStaticFrame(game);
    } else {
      startGameLoop(game);
    }
  };

  const resizeGame = (game: ActiveGame): void => {
    const size = getLogicalSize(game.root, game.options.pixelSize);
    resizeScene(game.scene, size.width, size.height);
    game.renderer.resize(size.width, size.height);
    game.renderer.render(game.scene);
  };

  const bindGameEvents = (game: ActiveGame): void => {
    const { root, view, scene } = game;

    const getScenePoint = (clientX: number, clientY: number) => {
      const rect = view.canvas.getBoundingClientRect();
      const width = Math.max(1, rect.width);
      const height = Math.max(1, rect.height);
      return {
        x: ((clientX - rect.left) / width) * scene.width,
        y: ((clientY - rect.top) / height) * scene.height,
      };
    };

    const onPointerDown = (event: PointerEvent): void => {
      if (!game.interactive || (event.pointerType !== 'touch' && event.button !== 0)) {
        return;
      }
      event.preventDefault();
      root.focus({ preventScroll: true });
      const point = getScenePoint(event.clientX, event.clientY);
      handlePointerDown(
        scene,
        point.x,
        point.y,
        (sceneEvent) => handleSceneEvent(game, sceneEvent),
        true,
      );
      if (game.staticMode) {
        renderStaticFrame(game, 0.016);
      }
    };

    const onPointerMove = (event: PointerEvent): void => {
      if (!game.interactive) {
        return;
      }
      const point = getScenePoint(event.clientX, event.clientY);
      handlePointerMove(scene, point.x, point.y);
    };

    const onPointerLeave = (): void => {
      handlePointerLeave(scene);
    };

    const onKeyDown = (event: KeyboardEvent): void => {
      const targetIsButton =
        event.target instanceof HTMLElement && event.target.closest('button') !== null;

      if ((event.code === 'Space' || event.key === ' ') && !targetIsButton) {
        if (!game.interactive) {
          return;
        }
        event.preventDefault();
        const x = scene.pointer.active ? scene.pointer.x : scene.width * 0.5;
        const y = scene.pointer.active ? scene.pointer.y : scene.height * 0.48;
        feedScene(scene, x, y, (sceneEvent) => handleSceneEvent(game, sceneEvent));
        if (game.staticMode) {
          renderStaticFrame(game, 0.016);
        }
      }
    };

    const getFocusableElements = (): HTMLElement[] =>
      Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter(
        (element) => element.tabIndex >= 0 && element.getAttribute('aria-hidden') !== 'true',
      );

    const onDocumentKeyDown = (event: KeyboardEvent): void => {
      if (!game.isOverlay) {
        return;
      }

      if (event.key === 'Escape' && currentOptions.closeOnEscape) {
        event.preventDefault();
        closeGame('escape');
        return;
      }

      if (event.key !== 'Tab') {
        return;
      }

      const focusable = getFocusableElements();
      const activeElement = document.activeElement;
      if (focusable.length === 0) {
        event.preventDefault();
        root.focus({ preventScroll: true });
        return;
      }

      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      const focusInside = activeElement instanceof Node && root.contains(activeElement);

      if (!focusInside) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus({ preventScroll: true });
        return;
      }

      if (activeElement === root) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus({ preventScroll: true });
        return;
      }

      if (event.shiftKey && activeElement === first) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && activeElement === last) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };

    view.canvas.addEventListener('pointerdown', onPointerDown);
    view.canvas.addEventListener('pointermove', onPointerMove);
    view.canvas.addEventListener('pointerleave', onPointerLeave);
    view.canvas.addEventListener('pointercancel', onPointerLeave);
    root.addEventListener('keydown', onKeyDown);
    if (view.closeButton) {
      view.closeButton.addEventListener('click', () => closeGame('button'));
    }

    game.cleanup.push(() => {
      view.canvas.removeEventListener('pointerdown', onPointerDown);
      view.canvas.removeEventListener('pointermove', onPointerMove);
      view.canvas.removeEventListener('pointerleave', onPointerLeave);
      view.canvas.removeEventListener('pointercancel', onPointerLeave);
      root.removeEventListener('keydown', onKeyDown);
    });

    if (game.isOverlay) {
      const documentElement = document.documentElement;
      const body = document.body;
      const previousDocumentOverflow = documentElement.style.overflow;
      const previousBodyOverflow = body?.style.overflow ?? '';
      documentElement.style.overflow = 'hidden';
      if (body) {
        body.style.overflow = 'hidden';
      }

      const inertElements: Array<{ element: HTMLElement; wasInert: boolean }> = [];
      if (body && root.parentElement === body) {
        for (const child of Array.from(body.children)) {
          if (child === root || !(child instanceof HTMLElement)) {
            continue;
          }
          inertElements.push({
            element: child,
            wasInert: child.hasAttribute('inert'),
          });
          child.setAttribute('inert', '');
        }
      }

      const onWheel = (event: WheelEvent): void => {
        event.preventDefault();
      };

      root.addEventListener('wheel', onWheel, { passive: false });
      document.addEventListener('keydown', onDocumentKeyDown, true);

      game.cleanup.push(() => {
        document.removeEventListener('keydown', onDocumentKeyDown, true);
        root.removeEventListener('wheel', onWheel);
        documentElement.style.overflow = previousDocumentOverflow;
        if (body) {
          body.style.overflow = previousBodyOverflow;
        }
        for (const record of inertElements) {
          if (record.wasInert) {
            record.element.setAttribute('inert', '');
          } else {
            record.element.removeAttribute('inert');
          }
        }
      });
    }

    const onResize = (): void => {
      if (game.resizeFrame) {
        return;
      }
      game.resizeFrame = window.requestAnimationFrame(() => {
        game.resizeFrame = 0;
        resizeGame(game);
      });
    };

    if (typeof ResizeObserver !== 'undefined') {
      game.resizeObserver = new ResizeObserver(onResize);
      game.resizeObserver.observe(root);
    } else {
      window.addEventListener('resize', onResize);
      game.cleanup.push(() => window.removeEventListener('resize', onResize));
    }
  };

  const startGame = (root: HTMLDivElement, view: GameView, isOverlay: boolean): ActiveGame => {
    const size = getLogicalSize(
      root,
      currentOptions.pixelSize,
      isOverlay ? 1280 : 640,
      isOverlay ? 720 : 360,
    );
    const renderer = new AquariumRenderer(view.canvas, currentOptions.renderMode);
    renderer.resize(size.width, size.height);
    const scene = createAquariumScene({
      width: size.width,
      height: size.height,
      seed: currentOptions.seed,
      goal: currentOptions.goal,
    });

    const game: ActiveGame = {
      root,
      view,
      renderer,
      scene,
      isOverlay,
      options: currentOptions,
      renderMode: currentOptions.renderMode,
      interactive: currentOptions.interactive,
      staticMode: currentOptions.respectReducedMotion && context.reducedMotion,
      running: false,
      rafId: 0,
      lastTime: 0,
      lastRender: 0,
      resizeObserver: null,
      resizeFrame: 0,
      toastTimer: null,
      cleanup: [],
    };

    updateHud(view, scene);
    bindGameEvents(game);
    renderStaticFrame(game);
    startGameLoop(game);
    return game;
  };

  const closeGame = (reason: string): void => {
    if (!activeGame) {
      return;
    }

    const wasOverlay = activeGame.isOverlay;
    disposeActiveGame();
    context.emit({
      type: 'ascii:close',
      payload: { reason },
    });

    if (wasOverlay) {
      mountIdleHint();
      scheduleIdle();
    }
  };

  const openGame = (trigger: OpenTrigger, force = false): void => {
    if (destroyed || paused || activeGame) {
      return;
    }
    if (!force && !canAutoOpen()) {
      return;
    }

    clearIdleTimer();
    clearActivityResetTimer();

    if (currentOptions.presentation === 'inline') {
      const view = createGameView(document, currentOptions, 'inline');
      context.container.append(view.root);
      activeGame = startGame(view.root, view, false);
      context.emit({
        type: 'ascii:open',
        payload: {
          trigger,
          presentation: 'inline',
          renderMode: currentOptions.renderMode,
          goal: currentOptions.goal,
        },
      });
      return;
    }

    unmountIdleHint();

    const activeElement = document.activeElement;
    previousFocus =
      activeElement instanceof HTMLElement && activeElement !== document.body
        ? activeElement
        : null;

    const view = createGameView(document, currentOptions, 'overlay');
    (document.body ?? context.container).append(view.root);
    activeGame = startGame(view.root, view, true);
    view.root.focus({ preventScroll: true });
    context.emit({
      type: 'ascii:open',
      payload: {
        trigger,
        presentation: 'overlay',
        renderMode: currentOptions.renderMode,
        goal: currentOptions.goal,
      },
    });
  };

  const scheduleIdle = (): void => {
    clearIdleTimer();
    clearActivityResetTimer();
    if (
      destroyed ||
      paused ||
      !started ||
      activeGame ||
      currentOptions.presentation !== 'overlay' ||
      !currentOptions.autoOpen ||
      !canAutoOpen()
    ) {
      return;
    }

    const delay = Math.max(0, currentOptions.idleDelay);
    if (delay === 0) {
      openGame('idle');
      return;
    }

    idleTimer = window.setTimeout(() => {
      idleTimer = null;
      if (!destroyed && !paused && !activeGame) {
        openGame('idle');
      }
    }, delay);
  };

  const handleUserActivity = (): void => {
    if (
      destroyed ||
      paused ||
      activeGame ||
      !started ||
      currentOptions.presentation !== 'overlay' ||
      !currentOptions.autoOpen
    ) {
      return;
    }

    clearIdleTimer();
    const now = Date.now();
    const elapsed = now - lastActivityReset;
    if (elapsed >= 100) {
      lastActivityReset = now;
      scheduleIdle();
      return;
    }

    if (activityResetTimer === null) {
      activityResetTimer = window.setTimeout(() => {
        activityResetTimer = null;
        if (
          destroyed ||
          paused ||
          activeGame ||
          !started ||
          currentOptions.presentation !== 'overlay' ||
          !currentOptions.autoOpen
        ) {
          return;
        }
        lastActivityReset = Date.now();
        scheduleIdle();
      }, 100 - elapsed);
    }
  };

  const handleOpenEvent = (): void => {
    openGame('event', true);
  };

  const handleCloseEvent = (): void => {
    closeGame('event');
  };

  const detachInfrastructure = (): void => {
    if (!infrastructureAttached) {
      return;
    }
    for (const eventName of ACTIVITY_EVENTS) {
      window.removeEventListener(eventName, handleUserActivity, ACTIVITY_LISTENER_OPTIONS);
    }
    if (attachedOpenEvent) {
      window.removeEventListener(attachedOpenEvent, handleOpenEvent);
    }
    if (attachedCloseEvent) {
      window.removeEventListener(attachedCloseEvent, handleCloseEvent);
    }
    attachedOpenEvent = '';
    attachedCloseEvent = '';
    infrastructureAttached = false;
  };

  const attachInfrastructure = (): void => {
    if (infrastructureAttached) {
      return;
    }
    for (const eventName of ACTIVITY_EVENTS) {
      window.addEventListener(eventName, handleUserActivity, ACTIVITY_LISTENER_OPTIONS);
    }
    attachedOpenEvent = currentOptions.openEvent;
    attachedCloseEvent = currentOptions.closeEvent;
    if (attachedOpenEvent) {
      window.addEventListener(attachedOpenEvent, handleOpenEvent);
    }
    if (attachedCloseEvent) {
      window.addEventListener(attachedCloseEvent, handleCloseEvent);
    }
    infrastructureAttached = true;
  };

  const applyOptionsToGame = (game: ActiveGame, previous: AsciiOptions): void => {
    game.options = currentOptions;
    game.interactive = currentOptions.interactive;
    game.root.classList.toggle('is-ambient', !game.interactive);
    game.root.classList.toggle('is-hud-hidden', !currentOptions.showHud);
    if (game.view.closeButton) {
      game.view.closeButton.tabIndex = currentOptions.showHud ? 0 : -1;
    }
    game.root.tabIndex = game.isOverlay ? -1 : game.interactive ? 0 : -1;
    game.view.hintbar.textContent = getHintText(currentOptions);

    game.scene.goal = Math.max(0, Math.round(currentOptions.goal));
    game.scene.goalReached = game.scene.goal > 0 && game.scene.score >= game.scene.goal;
    updateHud(game.view, game.scene);

    if (previous.renderMode !== currentOptions.renderMode) {
      game.renderMode = currentOptions.renderMode;
      game.root.dataset.renderMode = game.renderMode;
      game.renderer.setMode(game.renderMode);
    }

    if (previous.pixelSize !== currentOptions.pixelSize) {
      resizeGame(game);
    } else {
      game.renderer.render(game.scene);
    }

    refreshReducedMotionMode(game);
  };

  const reattachEventListeners = (previous: AsciiOptions): void => {
    if (
      previous.openEvent === currentOptions.openEvent &&
      previous.closeEvent === currentOptions.closeEvent
    ) {
      return;
    }
    detachInfrastructure();
    attachInfrastructure();
  };

  const initializePresentation = (): void => {
    if (currentOptions.presentation === 'overlay') {
      mountIdleHint();
    } else {
      unmountIdleHint();
    }
  };

  const start = (): void => {
    if (destroyed) {
      return;
    }
    started = true;
    paused = false;
    attachInfrastructure();
    initializePresentation();

    if (currentOptions.presentation === 'inline') {
      openGame('inline', true);
      return;
    }

    if (canAutoOpen() && queryRequestsOpen()) {
      openGame('query');
    } else if (canAutoOpen() && currentOptions.openOnMount) {
      openGame('mount');
    } else {
      scheduleIdle();
    }
  };

  const pause = (): void => {
    if (destroyed) {
      return;
    }
    paused = true;
    clearIdleTimer();
    clearActivityResetTimer();
    if (activeGame) {
      pauseGameLoop(activeGame);
    } else {
      unmountIdleHint();
    }
  };

  const resume = (): void => {
    if (destroyed) {
      return;
    }
    started = true;
    paused = false;
    if (activeGame) {
      startGameLoop(activeGame);
    } else if (currentOptions.presentation === 'inline') {
      openGame('inline', true);
    } else {
      initializePresentation();
      scheduleIdle();
    }
  };

  const update = (nextOptions: AsciiOptions): void => {
    if (destroyed) {
      return;
    }

    const previous = currentOptions;
    currentOptions = sanitizeOptions(nextOptions);

    if (previous.presentation !== currentOptions.presentation) {
      const hadActiveGame = activeGame !== null;
      disposeActiveGame();
      clearIdleTimer();
      clearActivityResetTimer();
      unmountIdleHint();
      initializePresentation();
      reattachEventListeners(previous);
      if (hadActiveGame) {
        context.emit({
          type: 'ascii:close',
          payload: { reason: 'presentation-change' },
        });
      }
      if (started && !paused) {
        if (currentOptions.presentation === 'inline') {
          openGame('inline', true);
        } else {
          scheduleIdle();
        }
      }
      return;
    }

    if (activeGame) {
      applyOptionsToGame(activeGame, previous);
    }

    if (previous.showIdleHint !== currentOptions.showIdleHint) {
      if (currentOptions.showIdleHint) {
        mountIdleHint();
      } else {
        unmountIdleHint();
      }
    } else if (
      previous.idleDelay !== currentOptions.idleDelay ||
      previous.autoOpen !== currentOptions.autoOpen ||
      previous.respectReducedMotion !== currentOptions.respectReducedMotion
    ) {
      if (idleHint) {
        unmountIdleHint();
        mountIdleHint();
      }
      if (!activeGame && started && !paused) {
        scheduleIdle();
      }
    }

    reattachEventListeners(previous);
  };

  const setReducedMotion = (): void => {
    if (destroyed) {
      return;
    }
    if (idleHint && !activeGame) {
      unmountIdleHint();
      mountIdleHint();
    }
    if (activeGame) {
      refreshReducedMotionMode(activeGame);
    } else if (started && !paused && currentOptions.presentation === 'overlay') {
      if (currentOptions.respectReducedMotion && context.reducedMotion) {
        clearIdleTimer();
        clearActivityResetTimer();
      } else {
        scheduleIdle();
      }
    }
  };

  const destroy = (): void => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    started = false;
    paused = true;
    clearIdleTimer();
    clearActivityResetTimer();
    const hadActiveGame = activeGame !== null;
    disposeActiveGame();
    if (hadActiveGame) {
      context.emit({
        type: 'ascii:close',
        payload: { reason: 'destroy' },
      });
    }
    unmountIdleHint();
    detachInfrastructure();
    styleElement.remove();
  };

  return {
    start,
    pause,
    resume,
    update,
    resize: () => {
      if (activeGame) {
        resizeGame(activeGame);
      }
    },
    setReducedMotion,
    destroy,
  };
}

export const asciiEffect = defineEffect<AsciiOptions>({
  id: 'ascii',
  name: 'Pixel Reef',
  description: 'Idle-triggered interactive pixel ocean mini-game.',
  defaultOptions: defaultAsciiOptions,
  create: createAsciiInstance,
});
