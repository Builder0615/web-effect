import { snowEffect } from 'web-effect/effects/snow';
import { mountShowcase } from '../showcase';

mountShowcase({
  effect: snowEffect,
  options: {
    density: 1.6,
    speed: 1,
    gustStrength: 1.2,
    respectReducedMotion: true,
  },
});
