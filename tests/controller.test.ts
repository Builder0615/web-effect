import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createEffectController,
  defineEffect,
  type EffectInstance,
  type EffectOptions,
} from '../src/core';

interface TestOptions extends EffectOptions {
  count: number;
  label: string;
}

function createTestEffect(events: string[]) {
  return defineEffect<TestOptions>({
    id: 'test-effect',
    name: 'Test Effect',
    defaultOptions: {
      count: 3,
      label: 'default',
    },
    create({ container, options, emit }): EffectInstance<TestOptions> {
      events.push(`create:${options.count}:${options.label}`);
      const node = document.createElement('div');
      node.dataset.testEffect = 'mounted';
      container.append(node);

      return {
        start() {
          events.push('start');
          emit({ type: 'custom-start' });
        },
        pause() {
          events.push('pause');
        },
        resume() {
          events.push('resume');
        },
        update(nextOptions) {
          events.push(`update:${nextOptions.count}:${nextOptions.label}`);
        },
        resize(size) {
          events.push(`resize:${size.width}x${size.height}`);
        },
        destroy() {
          events.push('destroy');
          node.remove();
        },
      };
    },
  });
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('createEffectController', () => {
  it('manages mount, update, pause, resume, resize and idempotent destroy', () => {
    const events: string[] = [];
    const effect = createTestEffect(events);
    const container = document.createElement('div');
    Object.defineProperty(container, 'clientWidth', { configurable: true, value: 100 });
    Object.defineProperty(container, 'clientHeight', { configurable: true, value: 80 });
    document.body.append(container);

    const onEvent = vi.fn();
    const controller = createEffectController(effect, container, { count: 8 }, {
      autoResize: false,
      onEvent,
    });

    expect(controller.state).toBe('running');
    expect(controller.getOptions()).toEqual({ count: 8, label: 'default' });
    expect(container.querySelector('[data-test-effect="mounted"]')).not.toBeNull();
    expect(events).toContain('create:8:default');
    expect(events).toContain('start');

    controller.update({ label: 'updated' });
    expect(controller.getOptions()).toEqual({ count: 8, label: 'updated' });
    expect(events).toContain('update:8:updated');

    controller.pause();
    expect(controller.state).toBe('paused');
    controller.resume();
    expect(controller.state).toBe('running');

    Object.defineProperty(container, 'clientWidth', { configurable: true, value: 320 });
    Object.defineProperty(container, 'clientHeight', { configurable: true, value: 180 });
    controller.resize();
    expect(events).toContain('resize:320x180');

    controller.destroy();
    controller.destroy();
    expect(controller.state).toBe('destroyed');
    expect(container.querySelector('[data-test-effect="mounted"]')).toBeNull();
    expect(events.filter((event) => event === 'destroy')).toHaveLength(1);
    expect(onEvent).toHaveBeenCalledWith({ type: 'ready', payload: { state: 'running' } });
    expect(onEvent).toHaveBeenCalledWith({ type: 'custom-start' });
    expect(onEvent).toHaveBeenCalledWith({
      type: 'statechange',
      payload: { state: 'destroyed' },
    });
  });

  it('supports deferred start and ignores commands after destroy', () => {
    const events: string[] = [];
    const effect = createTestEffect(events);
    const container = document.createElement('div');
    document.body.append(container);

    const controller = createEffectController(effect, container, undefined, {
      autoStart: false,
      autoResize: false,
    });

    expect(controller.state).toBe('idle');
    expect(events).not.toContain('start');

    controller.start();
    expect(controller.state).toBe('running');

    controller.destroy();
    controller.start();
    controller.update({ count: 99 });
    expect(controller.state).toBe('destroyed');
    expect(events).not.toContain('update:99:default');
  });
});

describe('defineEffect', () => {
  it('rejects definitions without a valid id', () => {
    expect(() =>
      defineEffect({
        id: ' ',
        name: 'Invalid',
        defaultOptions: {},
        create: () => ({}),
      }),
    ).toThrow(/non-empty id/);
  });
});

