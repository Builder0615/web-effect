import { kaleidoscopeEffect } from 'web-effect/effects/kaleidoscope';
import { mountShowcase } from '../showcase';

mountShowcase({
  effect: kaleidoscopeEffect,
  options: {
    segments: 8,
    autoDraw: true,
    interactive: true,
    respectReducedMotion: true,
  },
});
