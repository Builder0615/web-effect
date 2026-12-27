import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { EffectEvent } from 'web-effect/core';
import { asciiEffect, type AsciiOptions } from 'web-effect/effects/ascii';
import { ferrofieldEffect } from 'web-effect/effects/ferrofield';
import { halftoneEffect } from 'web-effect/effects/halftone';
import { inkEffect } from 'web-effect/effects/ink';
import { kaleidoscopeEffect } from 'web-effect/effects/kaleidoscope';
import { pendulumEffect } from 'web-effect/effects/pendulum';
import { rippleEffect } from 'web-effect/effects/ripple';
import { snowEffect, type SnowGustEvent } from 'web-effect/effects/snow';
import { Effect } from 'web-effect/react';

const asciiOptions: Partial<AsciiOptions> = {
  presentation: 'inline',
  showHud: false,
  goal: 12,
};

function App() {
  const [status, setStatus] = useState('Waiting for effect mounts…');

  const handleEvent = (event: EffectEvent): void => {
    if (event.type === 'resize') {
      return;
    }

    if (event.type === 'snow:gust') {
      const payload = event.payload as SnowGustEvent;
      setStatus(`Snow gust · ${payload.affected} flakes scattered`);
      return;
    }
    if (event.type === 'ascii:open') {
      setStatus('Pixel Reef live · click sea life, pop bubbles or press Space to feed');
      return;
    }
    if (event.type === 'ascii:score') {
      const payload = event.payload as { score: number; goal: number };
      setStatus(
        payload.goal > 0
          ? `Pearls ${payload.score} / ${payload.goal}`
          : `Pearls ${payload.score}`,
      );
      return;
    }
    if (event.type === 'ascii:interaction') {
      const payload = event.payload as { label: string };
      setStatus(payload.label);
      return;
    }
    if (event.type === 'ascii:goal') {
      setStatus('Reef awakened! Keep exploring.');
      return;
    }
    if (event.type === 'ascii:close') {
      setStatus('Pixel Reef closed');
      return;
    }
    if (event.type === 'ink:bloom') {
      setStatus('Ink bloom · ink diffused');
      return;
    }
    if (event.type === 'ripple:drop') {
      setStatus('Ripple drop · waves expanding');
      return;
    }
    if (event.type === 'halftone:pulse') {
      setStatus('Halftone pulse · field disturbed');
      return;
    }
    if (event.type === 'kaleidoscope:bloom') {
      setStatus('Kaleidoscope bloom · symmetry released');
      return;
    }
    if (event.type === 'ferrofield:flip') {
      setStatus('Ferrofield flip · polarity reversed');
      return;
    }
    if (event.type === 'pendulum:surge') {
      setStatus('Pendulum surge · resonance wave');
      return;
    }

    setStatus(
      event.type === 'ready' ? 'Effect modules mounted.' : `Last lifecycle event: ${event.type}`,
    );
  };

  return (
    <div className="page">
      <header className="topbar">
        <a className="brand" href="/">
          <span className="brand-mark">✦</span>
          <span>Web Effect</span>
        </a>
        <nav className="nav" aria-label="Demo navigation">
          <a href="/vanilla/">Vanilla</a>
          <a href="/vue/">Vue</a>
          <a href="/react/" aria-current="page">
            React
          </a>
        </nav>
      </header>

      <main>
        <div className="demo-intro">
          <div>
            <p className="eyebrow">React 18+</p>
            <h1>声明式挂载。</h1>
          </div>
          <p className="lede">
            Effect 组件封装控制器生命周期，在 StrictMode 重复执行时也能完成清理与重新挂载。
          </p>
        </div>

        <section className="demo-grid" aria-label="Effect modules">
          <article className="stage-card">
            <header className="stage-header">
              <div>
                <h2>Snow</h2>
                <p>飘雪效果 · 移动鼠标吹散雪花，点击起风</p>
              </div>
              <span className="module-tag">effects/snow</span>
            </header>
            <div className="effect-stage">
              <Effect effect={snowEffect} onEvent={handleEvent} />
            </div>
          </article>

          <article className="stage-card">
            <header className="stage-header">
              <div>
                <h2>Pixel Reef</h2>
                <p>像素海洋 · 纯视觉效果 · 点击海洋生物收集珍珠</p>
              </div>
              <span className="module-tag">effects/ascii</span>
            </header>
            <div className="effect-stage">
              <Effect effect={asciiEffect} options={asciiOptions} onEvent={handleEvent} />
            </div>
          </article>

          <article className="stage-card">
            <header className="stage-header">
              <div>
                <h2>墨韵</h2>
                <p>水墨效果 · 移动指针留痕，点击晕开墨团</p>
              </div>
              <span className="module-tag">effects/ink</span>
            </header>
            <div className="effect-stage">
              <Effect effect={inkEffect} onEvent={handleEvent} />
            </div>
          </article>

          <article className="stage-card">
            <header className="stage-header">
              <div>
                <h2>雨滴池塘</h2>
                <p>水波效果 · 自动细雨落下，点击激起多层涟漪</p>
              </div>
              <span className="module-tag">effects/ripple</span>
            </header>
            <div className="effect-stage effect-stage-mist">
              <Effect effect={rippleEffect} onEvent={handleEvent} />
            </div>
          </article>

          <article className="stage-card">
            <header className="stage-header">
              <div>
                <h2>点阵涟漪</h2>
                <p>点阵效果 · 指针牵引点阵，点击扩散脉冲</p>
              </div>
              <span className="module-tag">effects/halftone</span>
            </header>
            <div className="effect-stage">
              <Effect effect={halftoneEffect} onEvent={handleEvent} />
            </div>
          </article>

          <article className="stage-card">
            <header className="stage-header">
              <div>
                <h2>万花筒笔迹</h2>
                <p>万花筒效果 · 拖拽绘制对称笔迹，点击绽放花瓣</p>
              </div>
              <span className="module-tag">effects/kaleidoscope</span>
            </header>
            <div className="effect-stage">
              <Effect effect={kaleidoscopeEffect} onEvent={handleEvent} />
            </div>
          </article>

          <article className="stage-card">
            <header className="stage-header">
              <div>
                <h2>铁屑磁场</h2>
                <p>磁场效果 · 指针牵引铁屑，点击翻转磁极</p>
              </div>
              <span className="module-tag">effects/ferrofield</span>
            </header>
            <div className="effect-stage">
              <Effect effect={ferrofieldEffect} onEvent={handleEvent} />
            </div>
          </article>

          <article className="stage-card">
            <header className="stage-header">
              <div>
                <h2>共振摆</h2>
                <p>摆阵效果 · 指针牵引悬摆，点击触发谐波</p>
              </div>
              <span className="module-tag">effects/pendulum</span>
            </header>
            <div className="effect-stage">
              <Effect effect={pendulumEffect} onEvent={handleEvent} />
            </div>
          </article>
        </section>

        <output className="status-line" aria-live="polite">
          {status}
        </output>
      </main>
    </div>
  );
}

const root = document.getElementById('root');

if (!root) {
  throw new Error('React demo root element not found.');
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

