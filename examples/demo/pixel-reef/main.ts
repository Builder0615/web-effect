import { asciiEffect } from 'web-effect/effects/ascii';
import { mountShowcase } from '../showcase';

mountShowcase({
  effect: asciiEffect,
  options: {
    presentation: 'inline',
    renderMode: 'pixel',
    interactive: true,
    showHud: false,
    goal: 12,
    respectReducedMotion: true,
  },
});
