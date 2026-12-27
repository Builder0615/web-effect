import type {
  EffectController,
  EffectDefinition,
  EffectOptions,
} from 'web-effect/core';
import { mountEffect } from 'web-effect/vanilla';

interface ShowcaseConfig<TOptions extends EffectOptions> {
  readonly effect: EffectDefinition<TOptions>;
  readonly options: Partial<TOptions>;
}

export function mountShowcase<TOptions extends EffectOptions>({
  effect,
  options,
}: ShowcaseConfig<TOptions>): EffectController<TOptions> {
  const controller = mountEffect(effect, '#showcase-stage', options);
  const fullscreenButton = document.querySelector<HTMLButtonElement>('#showcase-fullscreen');

  if (fullscreenButton) {
    if (
      !document.fullscreenEnabled ||
      typeof document.documentElement.requestFullscreen !== 'function'
    ) {
      fullscreenButton.hidden = true;
    } else {
      const updateLabel = (): void => {
        const active = document.fullscreenElement !== null;
        fullscreenButton.textContent = active ? '退出全屏' : '全屏';
        fullscreenButton.setAttribute('aria-pressed', String(active));
      };

      fullscreenButton.addEventListener('click', () => {
        const request = document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen();
        void request.catch(() => {});
      });
      document.addEventListener('fullscreenchange', updateLabel);
      updateLabel();
    }
  }

  window.addEventListener(
    'beforeunload',
    () => {
      controller.destroy();
    },
    { once: true },
  );

  return controller;
}
