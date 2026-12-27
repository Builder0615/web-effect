<script setup lang="ts">
import { ref } from 'vue';
import type { EffectEvent } from 'web-effect/core';
import { asciiEffect, type AsciiOptions } from 'web-effect/effects/ascii';
import { ferrofieldEffect } from 'web-effect/effects/ferrofield';
import { halftoneEffect } from 'web-effect/effects/halftone';
import { inkEffect } from 'web-effect/effects/ink';
import { kaleidoscopeEffect } from 'web-effect/effects/kaleidoscope';
import { pendulumEffect } from 'web-effect/effects/pendulum';
import { rippleEffect } from 'web-effect/effects/ripple';
import { snowEffect, type SnowGustEvent } from 'web-effect/effects/snow';
import { Effect } from 'web-effect/vue';

const status = ref('Waiting for effect mounts…');
const asciiOptions: Partial<AsciiOptions> = {
  presentation: 'inline',
  showHud: false,
  goal: 12,
};

function handleEvent(event: EffectEvent): void {
  if (event.type === 'resize') {
    return;
  }

  if (event.type === 'snow:gust') {
    const payload = event.payload as SnowGustEvent;
    status.value = `Snow gust · ${payload.affected} flakes scattered`;
    return;
  }
  if (event.type === 'ascii:open') {
    status.value = 'Pixel Reef live · click sea life, pop bubbles or press Space to feed';
    return;
  }
  if (event.type === 'ascii:score') {
    const payload = event.payload as { score: number; goal: number };
    status.value =
      payload.goal > 0
        ? `Pearls ${payload.score} / ${payload.goal}`
        : `Pearls ${payload.score}`;
    return;
  }
  if (event.type === 'ascii:interaction') {
    const payload = event.payload as { label: string };
    status.value = payload.label;
    return;
  }
  if (event.type === 'ascii:goal') {
    status.value = 'Reef awakened! Keep exploring.';
    return;
  }
  if (event.type === 'ascii:close') {
    status.value = 'Pixel Reef closed';
    return;
  }
  if (event.type === 'ink:bloom') {
    status.value = 'Ink bloom · ink diffused';
    return;
  }
  if (event.type === 'ripple:drop') {
    status.value = 'Ripple drop · waves expanding';
    return;
  }
  if (event.type === 'halftone:pulse') {
    status.value = 'Halftone pulse · field disturbed';
    return;
  }
  if (event.type === 'kaleidoscope:bloom') {
    status.value = 'Kaleidoscope bloom · symmetry released';
    return;
  }
  if (event.type === 'ferrofield:flip') {
    status.value = 'Ferrofield flip · polarity reversed';
    return;
  }
  if (event.type === 'pendulum:surge') {
    status.value = 'Pendulum surge · resonance wave';
    return;
  }

  status.value =
    event.type === 'ready' ? 'Effect modules mounted.' : `Last lifecycle event: ${event.type}`;
}
</script>

<template>
  <div class="page">
    <header class="topbar">
      <a class="brand" href="/">
        <span class="brand-mark">✦</span>
        <span>Web Effect</span>
      </a>
      <nav class="nav" aria-label="Demo navigation">
        <a href="/vanilla/">Vanilla</a>
        <a href="/vue/" aria-current="page">Vue</a>
        <a href="/react/">React</a>
      </nav>
    </header>

    <main>
      <div class="demo-intro">
        <div>
          <p class="eyebrow">Vue 3</p>
          <h1>响应式挂载。</h1>
        </div>
        <p class="lede">
          Effect 组件通过 props 接收效果定义和选项，并随组件卸载自动销毁控制器。
        </p>
      </div>

      <section class="demo-grid" aria-label="Effect modules">
        <article class="stage-card">
          <header class="stage-header">
            <div>
              <h2>Snow</h2>
              <p>飘雪效果 · 移动鼠标吹散雪花，点击起风</p>
            </div>
            <span class="module-tag">effects/snow</span>
          </header>
          <div class="effect-stage">
            <Effect :effect="snowEffect" @event="handleEvent" />
          </div>
        </article>

        <article class="stage-card">
          <header class="stage-header">
            <div>
              <h2>Pixel Reef</h2>
              <p>像素海洋 · 纯视觉效果 · 点击海洋生物收集珍珠</p>
            </div>
            <span class="module-tag">effects/ascii</span>
          </header>
          <div class="effect-stage">
            <Effect :effect="asciiEffect" :options="asciiOptions" @event="handleEvent" />
          </div>
        </article>

        <article class="stage-card">
          <header class="stage-header">
            <div>
              <h2>墨韵</h2>
              <p>水墨效果 · 移动指针留痕，点击晕开墨团</p>
            </div>
            <span class="module-tag">effects/ink</span>
          </header>
          <div class="effect-stage">
            <Effect :effect="inkEffect" @event="handleEvent" />
          </div>
        </article>

        <article class="stage-card">
          <header class="stage-header">
            <div>
              <h2>雨滴池塘</h2>
              <p>水波效果 · 自动细雨落下，点击激起多层涟漪</p>
            </div>
            <span class="module-tag">effects/ripple</span>
          </header>
          <div class="effect-stage effect-stage-mist">
            <Effect :effect="rippleEffect" @event="handleEvent" />
          </div>
        </article>

        <article class="stage-card">
          <header class="stage-header">
            <div>
              <h2>点阵涟漪</h2>
              <p>点阵效果 · 指针牵引点阵，点击扩散脉冲</p>
            </div>
            <span class="module-tag">effects/halftone</span>
          </header>
          <div class="effect-stage">
            <Effect :effect="halftoneEffect" @event="handleEvent" />
          </div>
        </article>

        <article class="stage-card">
          <header class="stage-header">
            <div>
              <h2>万花筒笔迹</h2>
              <p>万花筒效果 · 拖拽绘制对称笔迹，点击绽放花瓣</p>
            </div>
            <span class="module-tag">effects/kaleidoscope</span>
          </header>
          <div class="effect-stage">
            <Effect :effect="kaleidoscopeEffect" @event="handleEvent" />
          </div>
        </article>

        <article class="stage-card">
          <header class="stage-header">
            <div>
              <h2>铁屑磁场</h2>
              <p>磁场效果 · 指针牵引铁屑，点击翻转磁极</p>
            </div>
            <span class="module-tag">effects/ferrofield</span>
          </header>
          <div class="effect-stage">
            <Effect :effect="ferrofieldEffect" @event="handleEvent" />
          </div>
        </article>

        <article class="stage-card">
          <header class="stage-header">
            <div>
              <h2>共振摆</h2>
              <p>摆阵效果 · 指针牵引悬摆，点击触发谐波</p>
            </div>
            <span class="module-tag">effects/pendulum</span>
          </header>
          <div class="effect-stage">
            <Effect :effect="pendulumEffect" @event="handleEvent" />
          </div>
        </article>
      </section>

      <output class="status-line" aria-live="polite">{{ status }}</output>
    </main>
  </div>
</template>
