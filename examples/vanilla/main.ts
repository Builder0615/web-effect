import type { EffectEvent } from 'web-effect/core';
import { asciiEffect, type AsciiOptions } from 'web-effect/effects/ascii';
import { ferrofieldEffect } from 'web-effect/effects/ferrofield';
import { halftoneEffect } from 'web-effect/effects/halftone';
import { inkEffect } from 'web-effect/effects/ink';
import { kaleidoscopeEffect } from 'web-effect/effects/kaleidoscope';
import { pendulumEffect } from 'web-effect/effects/pendulum';
import { rippleEffect } from 'web-effect/effects/ripple';
import { snowEffect, type SnowGustEvent } from 'web-effect/effects/snow';
import { mountEffect } from 'web-effect/vanilla';

const status = document.querySelector<HTMLOutputElement>('#lifecycle-status');
const asciiOptions: Partial<AsciiOptions> = {
  presentation: 'inline',
  showHud: false,
  goal: 12,
};

function handleEvent(event: EffectEvent): void {
  if (event.type === 'resize') {
    return;
  }

  if (status) {
    if (event.type === 'snow:gust') {
      const payload = event.payload as SnowGustEvent;
      status.textContent = `Snow gust · ${payload.affected} flakes scattered`;
      return;
    }
    if (event.type === 'ascii:open') {
      status.textContent =
        'Pixel Reef live · click sea life, pop bubbles or press Space to feed';
      return;
    }
    if (event.type === 'ascii:score') {
      const payload = event.payload as { score: number; goal: number };
      status.textContent =
        payload.goal > 0
          ? `Pearls ${payload.score} / ${payload.goal}`
          : `Pearls ${payload.score}`;
      return;
    }
    if (event.type === 'ascii:interaction') {
      const payload = event.payload as { label: string };
      status.textContent = payload.label;
      return;
    }
    if (event.type === 'ascii:goal') {
      status.textContent = 'Reef awakened! Keep exploring.';
      return;
    }
    if (event.type === 'ascii:close') {
      status.textContent = 'Pixel Reef closed';
      return;
    }
    if (event.type === 'ink:bloom') {
      status.textContent = 'Ink bloom · ink diffused';
      return;
    }
    if (event.type === 'ripple:drop') {
      status.textContent = 'Ripple drop · waves expanding';
      return;
    }
    if (event.type === 'halftone:pulse') {
      status.textContent = 'Halftone pulse · field disturbed';
      return;
    }
    if (event.type === 'kaleidoscope:bloom') {
      status.textContent = 'Kaleidoscope bloom · symmetry released';
      return;
    }
    if (event.type === 'ferrofield:flip') {
      status.textContent = 'Ferrofield flip · polarity reversed';
      return;
    }
    if (event.type === 'pendulum:surge') {
      status.textContent = 'Pendulum surge · resonance wave';
      return;
    }
    status.textContent =
      event.type === 'ready' ? 'Effect modules mounted.' : `Last lifecycle event: ${event.type}`;
  }
}

const controllers = [
  mountEffect(snowEffect, '#snow-stage', {}, { onEvent: handleEvent }),
  mountEffect(asciiEffect, '#ascii-stage', asciiOptions, { onEvent: handleEvent }),
  mountEffect(inkEffect, '#ink-stage', {}, { onEvent: handleEvent }),
  mountEffect(rippleEffect, '#ripple-stage', {}, { onEvent: handleEvent }),
  mountEffect(halftoneEffect, '#halftone-stage', {}, { onEvent: handleEvent }),
  mountEffect(kaleidoscopeEffect, '#kaleidoscope-stage', {}, { onEvent: handleEvent }),
  mountEffect(ferrofieldEffect, '#ferrofield-stage', {}, { onEvent: handleEvent }),
  mountEffect(pendulumEffect, '#pendulum-stage', {}, { onEvent: handleEvent }),
];

window.addEventListener('beforeunload', () => {
  controllers.forEach((controller) => controller.destroy());
});

