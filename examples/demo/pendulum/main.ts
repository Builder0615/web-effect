import { pendulumEffect } from 'web-effect/effects/pendulum';
import { mountShowcase } from '../showcase';

mountShowcase({
  effect: pendulumEffect,
  options: {
    autoWave: true,
    interactive: true,
    respectReducedMotion: true,
  },
});
