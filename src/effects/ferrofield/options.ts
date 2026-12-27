export type FerrofieldPolarity = 1 | -1;

export interface FerrofieldOptions {
  readonly spacing: number;
  readonly segmentLength: number;
  readonly fieldStrength: number;
  readonly pointerRadius: number;
  readonly pulseStrength: number;
  readonly color: string;
  readonly interactive: boolean;
  readonly autoField: boolean;
  readonly seed: number;
  readonly respectReducedMotion: boolean;
}

export interface FerrofieldFlipEvent {
  readonly type: 'flip';
  readonly x: number;
  readonly y: number;
  readonly strength: number;
  readonly polarity: FerrofieldPolarity;
}

export const defaultFerrofieldOptions: FerrofieldOptions = {
  spacing: 22,
  segmentLength: 12,
  fieldStrength: 1,
  pointerRadius: 170,
  pulseStrength: 1,
  color: '#111111',
  interactive: true,
  autoField: true,
  seed: 1996,
  respectReducedMotion: true,
};
