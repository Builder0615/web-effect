import { inkEffect } from 'web-effect/effects/ink';
import { mountShowcase } from '../showcase';

mountShowcase({
  effect: inkEffect,
  options: {
    density: 1.15,
    interactive: true,
    autoBloom: true,
    respectReducedMotion: true,
  },
});
