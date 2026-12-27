import { asciiEffect } from 'web-effect/effects/ascii';
import { ferrofieldEffect } from 'web-effect/effects/ferrofield';
import { halftoneEffect } from 'web-effect/effects/halftone';
import { inkEffect } from 'web-effect/effects/ink';
import { kaleidoscopeEffect } from 'web-effect/effects/kaleidoscope';
import { pendulumEffect } from 'web-effect/effects/pendulum';
import { rippleEffect } from 'web-effect/effects/ripple';
import { snowEffect } from 'web-effect/effects/snow';
import { mountEffect } from 'web-effect/vanilla';

const controllers = [
  mountEffect(snowEffect, '#snow-preview', {
    density: 1.05,
    speed: 0.9,
    interactive: false,
    respectReducedMotion: true,
  }),
  mountEffect(asciiEffect, '#pixel-reef-preview', {
    presentation: 'inline',
    interactive: false,
    showHud: false,
    goal: 0,
    respectReducedMotion: true,
  }),
  mountEffect(inkEffect, '#ink-preview', {
    density: 0.9,
    speed: 0.9,
    interactive: false,
    respectReducedMotion: true,
  }),
  mountEffect(rippleEffect, '#ripple-preview', {
    density: 1.05,
    interactive: false,
    respectReducedMotion: true,
  }),
  mountEffect(halftoneEffect, '#halftone-preview', {
    spacing: 22,
    dotSize: 4.4,
    interactive: false,
    respectReducedMotion: true,
  }),
  mountEffect(kaleidoscopeEffect, '#kaleidoscope-preview', {
    segments: 8,
    autoDraw: true,
    interactive: false,
    respectReducedMotion: true,
  }),
  mountEffect(ferrofieldEffect, '#ferrofield-preview', {
    autoField: true,
    interactive: false,
    respectReducedMotion: true,
  }),
  mountEffect(pendulumEffect, '#pendulum-preview', {
    autoWave: true,
    interactive: false,
    respectReducedMotion: true,
  }),
];

window.addEventListener(
  'beforeunload',
  () => {
    controllers.forEach((controller) => controller.destroy());
  },
  { once: true },
);
