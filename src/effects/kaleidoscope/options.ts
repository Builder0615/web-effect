export interface KaleidoscopeOptions {
  readonly segments: number;
  readonly brushSize: number;
  readonly fade: number;
  readonly autoDraw: boolean;
  readonly bloomStrength: number;
  readonly color: string;
  readonly interactive: boolean;
  readonly seed: number;
  readonly respectReducedMotion: boolean;
}

export interface KaleidoscopeBloomEvent {
  readonly type: 'bloom';
  readonly x: number;
  readonly y: number;
  readonly strength: number;
  readonly segments: number;
  readonly radius: number;
}

export const defaultKaleidoscopeOptions: KaleidoscopeOptions = {
  segments: 8,
  brushSize: 4.5,
  fade: 1,
  autoDraw: true,
  bloomStrength: 1,
  color: '#111111',
  interactive: true,
  seed: 1996,
  respectReducedMotion: true,
};
