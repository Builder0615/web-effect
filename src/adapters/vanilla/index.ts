import { createEffectController } from '../../core/controller';
import type {
  EffectController,
  EffectControllerConfig,
  EffectDefinition,
  EffectOptions,
} from '../../core/types';

export type EffectTarget = HTMLElement | string;

export function resolveEffectTarget(target: EffectTarget): HTMLElement {
  if (typeof target !== 'string') {
    return target;
  }

  const element = document.querySelector<HTMLElement>(target);
  if (!element) {
    throw new Error(`[web-effect] Mount target not found: ${target}`);
  }

  return element;
}

export function mountEffect<TOptions extends EffectOptions>(
  effect: EffectDefinition<TOptions>,
  target: EffectTarget,
  options?: Partial<TOptions>,
  config?: EffectControllerConfig,
): EffectController<TOptions> {
  return createEffectController(effect, resolveEffectTarget(target), options, config);
}

export type {
  EffectController,
  EffectControllerConfig,
  EffectDefinition,
  EffectOptions,
} from '../../core/types';

