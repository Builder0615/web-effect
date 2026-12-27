export interface RippleOptions {
  readonly density: number;
  readonly waveSpeed: number;
  readonly waveScale: number;
  readonly color: string;
  readonly interactive: boolean;
  readonly interactiveStrength: number;
  readonly pointerRadius: number;
  readonly seed: number;
  readonly respectReducedMotion: boolean;
}

export interface RippleDropEvent {
  readonly type: 'drop';
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly strength: number;
  readonly source: 'pointer';
}

export const defaultRippleOptions: RippleOptions = {
  density: 1.2,
  waveSpeed: 1,
  waveScale: 1,
  color: '#365f70',
  interactive: true,
  interactiveStrength: 1,
  pointerRadius: 110,
  seed: 1996,
  respectReducedMotion: true,
};
