import { defineEffect } from '../core/define-effect';
import type { EffectDefinition, EffectOptions } from '../core/types';

type PlaceholderDefinition<TOptions extends EffectOptions> = Omit<
  EffectDefinition<TOptions>,
  'create'
>;

export function definePlaceholderEffect<TOptions extends EffectOptions>(
  definition: PlaceholderDefinition<TOptions>,
): EffectDefinition<TOptions> {
  return defineEffect({
    ...definition,
    create({ container }) {
      const root = document.createElement('div');
      root.className = 'web-effect-placeholder';
      root.dataset.effectId = definition.id;
      root.dataset.effectStatus = 'placeholder';

      const title = document.createElement('strong');
      title.textContent = definition.name;

      const detail = document.createElement('span');
      detail.textContent = `${definition.id} module is mounted`;

      root.append(title, detail);
      container.append(root);

      return {
        destroy() {
          root.remove();
        },
      };
    },
  });
}

