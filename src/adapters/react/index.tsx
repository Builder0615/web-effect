import { useEffect, useRef, type CSSProperties } from 'react';
import { createEffectController } from '../../core/controller';
import type {
  EffectController,
  EffectDefinition,
  EffectEvent,
  EffectOptions,
} from '../../core/types';

export interface EffectProps<TOptions extends EffectOptions> {
  effect: EffectDefinition<TOptions>;
  options?: Partial<TOptions>;
  autoStart?: boolean;
  autoResize?: boolean;
  pauseWhenHidden?: boolean;
  className?: string;
  style?: CSSProperties;
  onReady?: (controller: EffectController<TOptions>) => void;
  onEvent?: (event: EffectEvent) => void;
  onError?: (error: Error) => void;
}

function toError(cause: unknown): Error {
  return cause instanceof Error ? cause : new Error(String(cause));
}

export function Effect<TOptions extends EffectOptions = EffectOptions>({
  effect,
  options,
  autoStart = true,
  autoResize = true,
  pauseWhenHidden = true,
  className,
  style,
  onReady,
  onEvent,
  onError,
}: EffectProps<TOptions>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<EffectController<TOptions> | null>(null);
  const mountedOptionsRef = useRef<Partial<TOptions> | undefined>(undefined);
  const latestOptionsRef = useRef(options);
  const onReadyRef = useRef(onReady);
  const onEventRef = useRef(onEvent);
  const onErrorRef = useRef(onError);

  latestOptionsRef.current = options;
  onReadyRef.current = onReady;
  onEventRef.current = onEvent;
  onErrorRef.current = onError;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return undefined;
    }

    try {
      const controller = createEffectController(effect, container, latestOptionsRef.current, {
        autoStart,
        autoResize,
        pauseWhenHidden,
        onEvent: (event) => onEventRef.current?.(event),
      });

      controllerRef.current = controller;
      mountedOptionsRef.current = latestOptionsRef.current;
      onReadyRef.current?.(controller);
    } catch (cause) {
      const error = toError(cause);
      if (onErrorRef.current) {
        onErrorRef.current(error);
      } else {
        throw error;
      }
    }

    return () => {
      controllerRef.current?.destroy();
      controllerRef.current = null;
      mountedOptionsRef.current = undefined;
    };
  }, [effect, autoStart, autoResize, pauseWhenHidden]);

  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller || mountedOptionsRef.current === options) {
      return;
    }

    controller.update(options ?? {});
    mountedOptionsRef.current = options;
  }, [options]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{ width: '100%', height: '100%', ...style }}
    />
  );
}

export type {
  EffectController,
  EffectControllerConfig,
  EffectDefinition,
  EffectEvent,
  EffectOptions,
} from '../../core/types';

