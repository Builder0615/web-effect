export type EffectOptions = object;

export type EffectStatus = 'idle' | 'running' | 'paused' | 'destroyed';

export interface EffectSize {
  readonly width: number;
  readonly height: number;
  readonly pixelRatio: number;
}

export interface EffectEvent {
  readonly type: string;
  readonly payload?: unknown;
}

export interface EffectContext<TOptions extends EffectOptions = EffectOptions> {
  readonly container: HTMLElement;
  readonly options: Readonly<TOptions>;
  readonly size: EffectSize;
  readonly reducedMotion: boolean;
  readonly signal: AbortSignal;
  emit(event: EffectEvent): void;
}

export interface EffectInstance<TOptions extends EffectOptions = EffectOptions> {
  start?(): void;
  pause?(): void;
  resume?(): void;
  update?(options: Readonly<TOptions>): void;
  resize?(size: EffectSize): void;
  setReducedMotion?(enabled: boolean): void;
  destroy?(): void;
}

export interface EffectDefinition<TOptions extends EffectOptions = EffectOptions> {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly defaultOptions: Readonly<TOptions>;
  create(context: EffectContext<TOptions>): EffectInstance<TOptions>;
}

export interface EffectControllerConfig {
  readonly autoStart?: boolean;
  readonly autoResize?: boolean;
  readonly pauseWhenHidden?: boolean;
  readonly onEvent?: (event: EffectEvent) => void;
}

export interface EffectController<TOptions extends EffectOptions = EffectOptions> {
  readonly definition: EffectDefinition<TOptions>;
  readonly container: HTMLElement;
  readonly state: EffectStatus;
  getOptions(): Readonly<TOptions>;
  start(): void;
  pause(): void;
  resume(): void;
  update(options: Partial<TOptions>): void;
  resize(): void;
  destroy(): void;
}

