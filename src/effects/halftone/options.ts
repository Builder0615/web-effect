export interface HalftoneOptions {
  readonly spacing: number;
  readonly dotSize: number;
  readonly waveSpeed: number;
  readonly waveAmplitude: number;
  readonly color: string;
  readonly interactive: boolean;
  readonly pointerRadius: number;
  readonly pointerStrength: number;
  readonly pulseStrength: number;
  readonly seed: number;
  readonly respectReducedMotion: boolean;
}

export interface HalftonePulseEvent {
  readonly type: 'pulse';
  readonly x: number;
  readonly y: number;
  readonly strength: number;
}

export const defaultHalftoneOptions: HalftoneOptions = {
  spacing: 24,
  dotSize: 5,
  waveSpeed: 1,
  waveAmplitude: 0.9,
  color: '#111111',
  interactive: true,
  pointerRadius: 135,
  pointerStrength: 1,
  pulseStrength: 1,
  seed: 1996,
  respectReducedMotion: true,
};
