import type { EffectDefinition, EffectOptions } from './types';

export function defineEffect<TOptions extends EffectOptions>(
  definition: EffectDefinition<TOptions>,
): EffectDefinition<TOptions> {
  if (!definition.id.trim()) {
    throw new TypeError('[web-effect] Effect definition requires a non-empty id.');
  }

  if (typeof definition.create !== 'function') {
    throw new TypeError('[web-effect] Effect definition requires a create() function.');
  }

  return Object.freeze(definition);
}

