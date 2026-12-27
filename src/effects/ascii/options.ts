export type AsciiPresentation = 'overlay' | 'inline';

export type AsciiRenderMode = 'pixel' | 'ascii';

export interface AsciiOptions {
  readonly presentation: AsciiPresentation;
  readonly renderMode: AsciiRenderMode;
  readonly idleDelay: number;
  readonly autoOpen: boolean;
  readonly openOnMount: boolean;
  readonly queryParam: string | false;
  readonly goal: number;
  readonly seed: number;
  readonly pixelSize: number;
  readonly showHud: boolean;
  readonly showIdleHint: boolean;
  readonly interactive: boolean;
  readonly closeOnEscape: boolean;
  readonly respectReducedMotion: boolean;
  readonly openEvent: string;
  readonly closeEvent: string;
}

export const defaultAsciiOptions: AsciiOptions = {
  presentation: 'overlay',
  renderMode: 'pixel',
  idleDelay: 60_000,
  autoOpen: true,
  openOnMount: false,
  queryParam: false,
  goal: 12,
  seed: 1996,
  pixelSize: 4,
  showHud: false,
  showIdleHint: false,
  interactive: true,
  closeOnEscape: true,
  respectReducedMotion: true,
  openEvent: 'web-effect:ascii:open',
  closeEvent: 'web-effect:ascii:close',
};

