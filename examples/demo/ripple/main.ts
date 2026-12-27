import { rippleEffect } from 'web-effect/effects/ripple';
import { mountShowcase } from '../showcase';

mountShowcase({
  effect: rippleEffect,
  options: {
    density: 1.35,
    interactive: true,
    respectReducedMotion: true,
  },
});
