import { ferrofieldEffect } from 'web-effect/effects/ferrofield';
import { mountShowcase } from '../showcase';

mountShowcase({
  effect: ferrofieldEffect,
  options: {
    autoField: true,
    interactive: true,
    respectReducedMotion: true,
  },
});
