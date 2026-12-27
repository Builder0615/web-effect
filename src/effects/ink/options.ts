export interface InkOptions {
  readonly density: number;
  readonly speed: number;
  readonly spread: number;
  readonly fade: number;
  readonly color: string;
  readonly interactive: boolean;
  readonly autoBloom: boolean;
  readonly bloomStrength: number;
  readonly trailStrength: number;
  readonly seed: number;
  readonly respectReducedMotion: boolean;
}

export interface InkBloomEvent {
  readonly type: 'bloom';
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly strength: number;
}

export const defaultInkOptions: InkOptions = {
  density: 1,
  speed: 1,
  spread: 1,
  fade: 1,
  color: '#111111',
  interactive: true,
  autoBloom: true,
  bloomStrength: 1,
  trailStrength: 1,
  seed: 1996,
  respectReducedMotion: true,
};
