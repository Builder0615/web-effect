import { afterEach, describe, expect, it } from 'vitest';
import { asciiEffect } from '../src/effects/ascii';
import { ferrofieldEffect } from '../src/effects/ferrofield';
import { halftoneEffect } from '../src/effects/halftone';
import { inkEffect } from '../src/effects/ink';
import { kaleidoscopeEffect } from '../src/effects/kaleidoscope';
import { pendulumEffect } from '../src/effects/pendulum';
import { rippleEffect } from '../src/effects/ripple';
import { snowEffect } from '../src/effects/snow';
import { mountEffect } from '../src/adapters/vanilla';

afterEach(() => {
  document.body.replaceChildren();
});

describe('vanilla adapter and effect modules', () => {
  it('mounts and destroys an effect through a CSS selector', () => {
    const target = document.createElement('div');
    target.id = 'effect-target';
    document.body.append(target);

    const controller = mountEffect(snowEffect, '#effect-target', {}, { autoResize: false });

    expect(controller.state).toBe('running');
    expect(target.querySelector('[data-effect-id="snow"]')).not.toBeNull();

    controller.destroy();
    expect(target.children).toHaveLength(0);
  });

  it('exports each effect as an independent module', () => {
    expect(snowEffect.id).toBe('snow');
    expect(asciiEffect.id).toBe('ascii');
    expect(inkEffect.id).toBe('ink');
    expect(rippleEffect.id).toBe('ripple');
    expect(halftoneEffect.id).toBe('halftone');
    expect(kaleidoscopeEffect.id).toBe('kaleidoscope');
    expect(ferrofieldEffect.id).toBe('ferrofield');
    expect(pendulumEffect.id).toBe('pendulum');
    expect(
      new Set([
        snowEffect.id,
        asciiEffect.id,
        inkEffect.id,
        rippleEffect.id,
        halftoneEffect.id,
        kaleidoscopeEffect.id,
        ferrofieldEffect.id,
        pendulumEffect.id,
      ]).size,
    ).toBe(8);
  });
});

