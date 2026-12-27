import {
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
  type PropType,
} from 'vue';
import { createEffectController } from '../../core/controller';
import type {
  EffectController,
  EffectDefinition,
  EffectEvent,
  EffectOptions,
} from '../../core/types';

type RuntimeEffectDefinition = EffectDefinition<EffectOptions>;

function toError(cause: unknown): Error {
  return cause instanceof Error ? cause : new Error(String(cause));
}

export const Effect = defineComponent({
  name: 'WebEffect',
  inheritAttrs: false,
  props: {
    effect: {
      type: Object as PropType<RuntimeEffectDefinition>,
      required: true,
    },
    options: {
      type: Object as PropType<Partial<EffectOptions>>,
      default: () => ({}),
    },
    autoStart: {
      type: Boolean,
      default: true,
    },
    autoResize: {
      type: Boolean,
      default: true,
    },
    pauseWhenHidden: {
      type: Boolean,
      default: true,
    },
  },
  emits: {
    ready: (_controller: EffectController<EffectOptions>) => true,
    event: (_event: EffectEvent) => true,
    error: (_error: Error) => true,
  },
  setup(props, { attrs, emit, expose }) {
    const container = ref<HTMLElement | null>(null);
    const controller = shallowRef<EffectController<EffectOptions> | null>(null);

    const destroy = (): void => {
      controller.value?.destroy();
      controller.value = null;
    };

    const mount = (): void => {
      destroy();

      if (!container.value) {
        return;
      }

      try {
        const nextController = createEffectController(
          props.effect,
          container.value,
          props.options,
          {
            autoStart: props.autoStart,
            autoResize: props.autoResize,
            pauseWhenHidden: props.pauseWhenHidden,
            onEvent: (event) => emit('event', event),
          },
        );

        controller.value = nextController;
        emit('ready', nextController);
      } catch (cause) {
        emit('error', toError(cause));
      }
    };

    onMounted(mount);

    watch(
      () => [props.effect, props.autoStart, props.autoResize, props.pauseWhenHidden] as const,
      mount,
    );

    watch(
      () => props.options,
      (nextOptions) => {
        controller.value?.update(nextOptions);
      },
      { deep: true },
    );

    onBeforeUnmount(destroy);

    expose({
      getController: () => controller.value,
      getContainer: () => container.value,
    });

    return () => {
      const { style, ...restAttrs } = attrs;

      return h('div', {
        ...restAttrs,
        ref: container,
        style: [{ width: '100%', height: '100%' }, style],
      });
    };
  },
});

export type {
  EffectController,
  EffectDefinition,
  EffectEvent,
  EffectOptions,
} from '../../core/types';
