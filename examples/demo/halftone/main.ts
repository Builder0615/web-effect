import { halftoneEffect } from 'web-effect/effects/halftone';
import { mountShowcase } from '../showcase';

mountShowcase({
  effect: halftoneEffect,
  options: {
    spacing: 24,
    dotSize: 5,
    interactive: true,
    respectReducedMotion: true,
  },
});
