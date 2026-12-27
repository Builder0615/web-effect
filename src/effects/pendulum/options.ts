export interface PendulumOptions {
  readonly count: number;
  readonly swingAmount: number;
  readonly speed: number;
  readonly damping: number;
  readonly pointerRadius: number;
  readonly pointerStrength: number;
  readonly surgeStrength: number;
  readonly color: string;
  readonly interactive: boolean;
  readonly autoWave: boolean;
  readonly seed: number;
  readonly respectReducedMotion: boolean;
}

export interface PendulumSurgeEvent {
  readonly type: 'surge';
  readonly x: number;
  readonly y: number;
  readonly strength: number;
}

export const defaultPendulumOptions: PendulumOptions = {
  count: 15,
  swingAmount: 18,
  speed: 1,
  damping: 0.24,
  pointerRadius: 140,
  pointerStrength: 1,
  surgeStrength: 1,
  color: '#111111',
  interactive: true,
  autoWave: true,
  seed: 1996,
  respectReducedMotion: true,
};
