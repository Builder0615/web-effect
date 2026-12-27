export interface SnowOptions {
  readonly density: number;
  readonly speed: number;
  readonly wind: number;
  readonly sway: number;
  readonly minSize: number;
  readonly maxSize: number;
  readonly color: string;
  readonly minOpacity: number;
  readonly maxOpacity: number;
  readonly interactive: boolean;
  readonly pointerRadius: number;
  readonly gustStrength: number;
  readonly seed: number;
  readonly respectReducedMotion: boolean;
}

export interface SnowGustEvent {
  readonly type: 'gust';
  readonly x: number;
  readonly y: number;
  readonly affected: number;
  readonly strength: number;
}

export const defaultSnowOptions: SnowOptions = {
  density: 1.2,
  speed: 1,
  wind: 0.35,
  sway: 1,
  minSize: 1,
  maxSize: 4.2,
  color: '#111111',
  minOpacity: 0.18,
  maxOpacity: 0.74,
  interactive: true,
  pointerRadius: 120,
  gustStrength: 1,
  seed: 1996,
  respectReducedMotion: true,
};

