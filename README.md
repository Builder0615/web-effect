<a id="readme-top"></a>

<!-- PROJECT SHIELDS -->
[![GitHub stars][stars-shield]][repo-url]
[![GitHub forks][forks-shield]][repo-url]
[![GitHub issues][issues-shield]][issues-url]
[![TypeScript][typescript-shield]][typescript-url]
[![Vue 3][vue-shield]][vue-url]
[![React][react-shield]][react-url]
[![Vite][vite-shield]][vite-url]
[![License: Not specified][license-shield]](#license)

<!-- PROJECT LOGO -->
<br />
<div align="center">
  <a href="https://github.com/Builder0615/web-effect">
    <img src="docs/assets/logo.svg" alt="Web Effect logo" width="112" height="112">
  </a>

  <h1 align="center">Web Effect</h1>

  <p align="center">
    面向原生网页、Vue SPA 与 React SPA 的交互式 Canvas 动画效果库。
    <br />
    <em>One core. Eight independent effects. Three integration paths.</em>
  </p>

  <p align="center">
    <a href="#about-the-project"><strong>查看文档 »</strong></a>
    <br />
    <br />
    <a href="#demo-gallery">效果演示</a>
    &middot;
    <a href="https://github.com/Builder0615/web-effect/issues">报告问题</a>
    &middot;
    <a href="https://github.com/Builder0615/web-effect/issues/new">提出建议</a>
  </p>
</div>

<!-- TABLE OF CONTENTS -->
<details>
  <summary>目录 · Table of Contents</summary>
  <ol>
    <li>
      <a href="#about-the-project">项目简介 / About The Project</a>
      <ul>
        <li><a href="#demo-gallery">效果演示</a></li>
        <li><a href="#built-with">技术栈</a></li>
      </ul>
    </li>
    <li>
      <a href="#getting-started">快速开始 / Getting Started</a>
      <ul>
        <li><a href="#prerequisites">环境要求</a></li>
        <li><a href="#installation">安装</a></li>
        <li><a href="#run-locally">本地运行</a></li>
      </ul>
    </li>
    <li>
      <a href="#usage">使用方式 / Usage</a>
      <ul>
        <li><a href="#local-demos">本地示范站</a></li>
      </ul>
    </li>
    <li>
      <a href="#effect-modules">效果模块 / Effect Modules</a>
      <ul>
        <li><a href="#snow">Snow 飘雪</a></li>
        <li><a href="#pixel-reef">Pixel Reef 像素海洋</a></li>
        <li><a href="#ink">墨韵 Ink</a></li>
        <li><a href="#ripple">雨滴池塘 Ripple Pond</a></li>
        <li><a href="#halftone">点阵涟漪 Halftone Field</a></li>
        <li><a href="#kaleidoscope">万花筒笔迹 Kaleidoscope</a></li>
        <li><a href="#ferrofield">铁屑磁场 Ferrofield</a></li>
        <li><a href="#pendulum">共振摆 Pendulum Choir</a></li>
      </ul>
    </li>
    <li><a href="#architecture">工程结构 / Architecture</a></li>
    <li><a href="#testing">测试与构建 / Testing</a></li>
    <li><a href="#roadmap">路线图 / Roadmap</a></li>
    <li><a href="#contributing">贡献 / Contributing</a></li>
    <li><a href="#license">许可证 / License</a></li>
    <li><a href="#contact">联系方式 / Contact</a></li>
    <li><a href="#acknowledgments">致谢 / Acknowledgments</a></li>
  </ol>
</details>

<!-- ABOUT THE PROJECT -->
<a id="about-the-project"></a>
## 项目简介

**Web Effect** 是一个框架无关的交互动画效果库：每个效果都是独立模块，使用同一套核心生命周期与配置模型，可直接接入原生网页、Vue 3 SPA 与 React SPA。

当前已实现 **8 个独立效果模块**：Snow、Pixel Reef、墨韵 Ink、雨滴池塘 Ripple Pond、点阵涟漪 Halftone Field、万花筒笔迹 Kaleidoscope、铁屑磁场 Ferrofield 与共振摆 Pendulum Choir。

所有效果默认只显示纯视觉 Canvas 画面，不向宿主页面注入标题、说明文案、按钮或 HUD。示范站中的状态栏、操作提示、返回列表与全屏按钮均由宿主页面提供。需要关闭指针交互时统一传入 `interactive: false`，Pixel Reef 还可通过 `presentation: 'inline'` 固定在宿主容器内渲染。

> 效果会占满宿主容器，挂载容器需要明确高度；Pixel Reef 的 `overlay` 模式例外，会挂载到 `document.body` 并占满视口。

<a id="demo-gallery"></a>
### 效果演示

下面的 GIF 均由仓库内真实效果模块录制，点击任意 GIF 可放大查看。

| 效果演示 | 效果演示 |
| :---: | :---: |
| [**Snow（飘雪）**](#snow)<br/>[![Snow 飘雪效果演示：透明画布飘雪与指针风场](docs/assets/demos/snow.gif)](docs/assets/demos/snow.gif) | [**Pixel Reef（像素海洋）**](#pixel-reef)<br/>[![Pixel Reef 效果演示：像素海洋交互小游戏](docs/assets/demos/pixel-reef.gif)](docs/assets/demos/pixel-reef.gif) |
| [**Ink（墨韵）**](#ink)<br/>[![墨韵 Ink 效果演示：水墨墨团、拖尾墨迹与扩散环](docs/assets/demos/ink.gif)](docs/assets/demos/ink.gif) | [**Ripple Pond（雨滴池塘）**](#ripple)<br/>[![雨滴池塘 Ripple Pond 效果演示：细雨涟漪与点击水波](docs/assets/demos/ripple.gif)](docs/assets/demos/ripple.gif) |
| [**Halftone Field（点阵涟漪）**](#halftone)<br/>[![点阵涟漪 Halftone Field 效果演示：波动半调点阵与点击脉冲](docs/assets/demos/halftone.gif)](docs/assets/demos/halftone.gif) | [**Kaleidoscope（万花筒笔迹）**](#kaleidoscope)<br/>[![万花筒笔迹 Kaleidoscope 效果演示：径向镜像笔迹与花瓣绽放](docs/assets/demos/kaleidoscope.gif)](docs/assets/demos/kaleidoscope.gif) |
| [**Ferrofield（铁屑磁场）**](#ferrofield)<br/>[![铁屑磁场 Ferrofield 效果演示：偶极铁屑场与点击翻转磁极](docs/assets/demos/ferrofield.gif)](docs/assets/demos/ferrofield.gif) | [**Pendulum Choir（共振摆）**](#pendulum)<br/>[![共振摆 Pendulum Choir 效果演示：耦合谐波摆阵与点击共振](docs/assets/demos/pendulum.gif)](docs/assets/demos/pendulum.gif) |

**核心特性：**

- **模块化**：8 个效果各自独立导出，按需引入不会加载其他效果或无关框架适配器。
- **框架无关核心**：`core` 负责控制器、尺寸监听、暂停/恢复、配置更新、事件转发与幂等销毁。
- **默认纯视觉**：效果根节点只包含一个 `aria-hidden` Canvas，不渲染内置文案或控件。
- **可预测与可访问**：确定性 `seed`、DPR 上限 2x、`respectReducedMotion` 静态降级与 `interactive: false` 展示模式。
- **完整示例站**：8 个实时封面、8 个全屏示范页与原生 / Vue / React 三端示例，共 12 个 MPA 页面。

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

<!-- BUILT WITH -->
<a id="built-with"></a>
### 技术栈

[![TypeScript][typescript-shield]][typescript-url]
[![Vite][vite-shield]][vite-url]
[![Vue 3][vue-shield]][vue-url]
[![React][react-shield]][react-url]
[![Vitest][vitest-shield]][vitest-url]
[![Node.js][node-shield]][node-url]

- **核心与效果**：TypeScript + Canvas 2D，运行时零框架依赖。
- **适配器**：原生 DOM（`mountEffect()`）、Vue 3 `<Effect />` 与 React `<Effect />`。
- **示例与构建**：Vite 多页示例站、tsup 多入口库构建。
- **质量保障**：Vitest + happy-dom，TypeScript / vue-tsc 类型检查。
- **可选 peer dependencies**：`vue >= 3.3.0`、`react >= 18.0.0`；只安装实际使用的框架即可。

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

<!-- GETTING STARTED -->
<a id="getting-started"></a>
## 快速开始

<a id="prerequisites"></a>
### 环境要求

- Node.js `>= 22.18.0`
- npm（仓库包含 `package-lock.json`）

<a id="installation"></a>
### 安装

```bash
git clone https://github.com/Builder0615/web-effect.git
cd web-effect
npm install
```

<a id="run-locally"></a>
### 本地运行

```bash
npm run dev
```

启动后访问 `http://localhost:5173/` 可查看实时效果封面并进入各示范页。

常用命令：

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动 Vite 示例站 |
| `npm run build` | 通过 tsup 构建库产物 |
| `npm run build:examples` | 构建全部 12 个示例页 |
| `npm run build:all` | 依次构建库与示例页 |
| `npm run preview` | 预览生产构建的示例站 |
| `npm run typecheck` | 检查库源码与 Vue / React 示例类型 |
| `npm run test` | 运行 Vitest 单元测试 |
| `npm run check` | 类型检查 + 测试 + 完整构建 |

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

<!-- USAGE -->
<a id="usage"></a>
## 使用方式

> 当前仓库尚未发布到 npm。下面的 `web-effect` 导入路径对应本仓库的包名与本地工作区/路径依赖；执行 `npm run build` 后会生成 `dist/` 产物与类型声明。

### 原生网页

```ts
import type { EffectEvent } from 'web-effect/core';
import { asciiEffect } from 'web-effect/effects/ascii';
import { ferrofieldEffect } from 'web-effect/effects/ferrofield';
import { halftoneEffect } from 'web-effect/effects/halftone';
import { inkEffect } from 'web-effect/effects/ink';
import { kaleidoscopeEffect } from 'web-effect/effects/kaleidoscope';
import { pendulumEffect } from 'web-effect/effects/pendulum';
import { rippleEffect } from 'web-effect/effects/ripple';
import { snowEffect } from 'web-effect/effects/snow';
import { mountEffect } from 'web-effect/vanilla';

function handleEvent(event: EffectEvent): void {
  if (
    event.type === 'ink:bloom' ||
    event.type === 'ripple:drop' ||
    event.type === 'halftone:pulse' ||
    event.type === 'kaleidoscope:bloom' ||
    event.type === 'ferrofield:flip' ||
    event.type === 'pendulum:surge'
  ) {
    console.log(event.type, event.payload);
  }
}

const config = { onEvent: handleEvent };

const snowController = mountEffect(snowEffect, '#snow-stage', {}, config);
const reefController = mountEffect(
  asciiEffect,
  '#reef-stage',
  { presentation: 'inline', goal: 12 },
  config,
);
const inkController = mountEffect(inkEffect, '#ink-stage', {}, config);
const rippleController = mountEffect(rippleEffect, '#ripple-stage', {}, config);
const halftoneController = mountEffect(
  halftoneEffect,
  '#halftone-stage',
  {},
  config,
);
const kaleidoscopeController = mountEffect(
  kaleidoscopeEffect,
  '#kaleidoscope-stage',
  {},
  config,
);
const ferrofieldController = mountEffect(
  ferrofieldEffect,
  '#ferrofield-stage',
  {},
  config,
);
const pendulumController = mountEffect(
  pendulumEffect,
  '#pendulum-stage',
  {},
  config,
);

inkController.update({ interactive: false });
inkController.pause();
inkController.resume();

[
  snowController,
  reefController,
  inkController,
  rippleController,
  halftoneController,
  kaleidoscopeController,
  ferrofieldController,
  pendulumController,
].forEach((controller) => controller.destroy());
```

### Vue SPA

```vue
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
import { snowEffect } from 'web-effect/effects/snow';
import { Effect } from 'web-effect/vue';

const asciiOptions: Partial<AsciiOptions> = {
  presentation: 'inline',
  goal: 12,
};
const lastEvent = ref('Waiting for effect mounts…');

function handleEvent(event: EffectEvent): void {
  if (
    event.type === 'ink:bloom' ||
    event.type === 'ripple:drop' ||
    event.type === 'halftone:pulse' ||
    event.type === 'kaleidoscope:bloom' ||
    event.type === 'ferrofield:flip' ||
    event.type === 'pendulum:surge'
  ) {
    lastEvent.value = event.type;
  }
}
</script>

<template>
  <div class="stage-grid">
    <Effect :effect="snowEffect" @event="handleEvent" />
    <Effect :effect="asciiEffect" :options="asciiOptions" @event="handleEvent" />
    <Effect :effect="inkEffect" @event="handleEvent" />
    <Effect :effect="rippleEffect" @event="handleEvent" />
    <Effect :effect="halftoneEffect" @event="handleEvent" />
    <Effect :effect="kaleidoscopeEffect" @event="handleEvent" />
    <Effect :effect="ferrofieldEffect" @event="handleEvent" />
    <Effect :effect="pendulumEffect" @event="handleEvent" />
    <output>{{ lastEvent }}</output>
  </div>
</template>
```

### React SPA

```tsx
import { useState } from 'react';
import type { EffectEvent } from 'web-effect/core';
import { asciiEffect, type AsciiOptions } from 'web-effect/effects/ascii';
import { ferrofieldEffect } from 'web-effect/effects/ferrofield';
import { halftoneEffect } from 'web-effect/effects/halftone';
import { inkEffect } from 'web-effect/effects/ink';
import { kaleidoscopeEffect } from 'web-effect/effects/kaleidoscope';
import { pendulumEffect } from 'web-effect/effects/pendulum';
import { rippleEffect } from 'web-effect/effects/ripple';
import { snowEffect } from 'web-effect/effects/snow';
import { Effect } from 'web-effect/react';

const asciiOptions: Partial<AsciiOptions> = {
  presentation: 'inline',
  goal: 12,
};

export function EffectStages() {
  const [lastEvent, setLastEvent] = useState('Waiting for effect mounts…');

  const handleEvent = (event: EffectEvent): void => {
    if (
      event.type === 'ink:bloom' ||
      event.type === 'ripple:drop' ||
      event.type === 'halftone:pulse' ||
      event.type === 'kaleidoscope:bloom' ||
      event.type === 'ferrofield:flip' ||
      event.type === 'pendulum:surge'
    ) {
      setLastEvent(event.type);
    }
  };

  return (
    <div className="stage-grid">
      <Effect effect={snowEffect} onEvent={handleEvent} />
      <Effect effect={asciiEffect} options={asciiOptions} onEvent={handleEvent} />
      <Effect effect={inkEffect} onEvent={handleEvent} />
      <Effect effect={rippleEffect} onEvent={handleEvent} />
      <Effect effect={halftoneEffect} onEvent={handleEvent} />
      <Effect effect={kaleidoscopeEffect} onEvent={handleEvent} />
      <Effect effect={ferrofieldEffect} onEvent={handleEvent} />
      <Effect effect={pendulumEffect} onEvent={handleEvent} />
      <output>{lastEvent}</output>
    </div>
  );
}
```

`react` 与 `vue` 是可选 peer dependencies。实际项目中只需要安装所用框架，按子路径引入不会加载另一套框架适配器。`<Effect />` 容器默认设置为 `width: 100%`、`height: 100%`，宿主容器仍需提供明确高度。

<a id="local-demos"></a>
### 本地示范站

运行 `npm run dev` 后可从首页进入全部效果与示例（默认地址 `http://localhost:5173`）：

| 页面 | 路由 |
| --- | --- |
| 效果列表首页（8 个实时封面） | `/` |
| Snow 飘雪全屏示范 | `/demo/snow/` |
| Pixel Reef 像素海洋全屏示范 | `/demo/pixel-reef/` |
| 墨韵 Ink 全屏示范 | `/demo/ink/` |
| 雨滴池塘 Ripple Pond 全屏示范 | `/demo/ripple/` |
| 点阵涟漪 Halftone Field 全屏示范 | `/demo/halftone/` |
| 万花筒笔迹 Kaleidoscope 全屏示范 | `/demo/kaleidoscope/` |
| 铁屑磁场 Ferrofield 全屏示范 | `/demo/ferrofield/` |
| 共振摆 Pendulum Choir 全屏示范 | `/demo/pendulum/` |
| 原生网页示例（挂载全部 8 个效果） | `/vanilla/` |
| Vue SPA 示例（挂载全部 8 个效果） | `/vue/` |
| React SPA 示例（挂载全部 8 个效果） | `/react/` |

**首页实时封面：** `examples/overview.ts` 将 8 个真实效果实例直接挂载为封面，不使用静态截图。封面统一关闭指针交互；Pixel Reef 以 `presentation: 'inline'`、`showHud: false` 与 `goal: 0` 渲染实时像素海洋；万花筒笔迹、铁屑磁场与共振摆分别保持自动绘制、自动磁场与自动摆波，全部封面遵循 `respectReducedMotion` 设置。

桌面端鼠标移入任意效果封面，或键盘焦点进入卡片内链接时，半透明遮罩只覆盖封面区域，并在封面正中显示“查看详情 →”按钮，点击后进入对应效果的全屏示范页。窄窗口只要仍使用鼠标或触控板，同样保持遮罩与居中按钮；触屏设备通过 `(hover: none), (pointer: coarse)` 将遮罩改为透明，按钮常驻于封面右下角，保持可点击和可聚焦。

**全屏示范页：** 8 个示范页共用 `examples/demo/showcase.ts`。每个示范页只挂载一个对应效果，并由宿主提供操作提示、返回效果列表与浏览器全屏切换按钮；浏览器不支持 Fullscreen API 时自动隐藏全屏按钮。示范页外壳、提示文案和操作按钮不属于效果模块本身。

**框架示例页：** 原生、Vue 与 React 示例页均挂载全部 8 个效果，并监听各模块事件，将最近一次交互或生命周期变化输出到宿主状态栏。Pixel Reef 在三个示例中统一使用 `presentation: 'inline'`、`showHud: false` 与 `goal: 12`，只显示实时海洋画面，分数与交互反馈由宿主状态栏自行呈现。

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

<!-- EFFECT MODULES -->
<a id="effect-modules"></a>
## 效果模块

| 效果 | 导入路径 | 公开入口 | 默认画面与交互 | 事件 |
| --- | --- | --- | --- | --- |
| Snow | `web-effect/effects/snow` | `snowEffect`、`defaultSnowOptions`、`SnowOptions`、`SnowGustEvent` | 透明画布飘雪；移动指针形成风场，点击触发阵风 | `snow:gust` |
| Pixel Reef | `web-effect/effects/ascii` | `asciiEffect`、`defaultAsciiOptions`、`AsciiOptions`、`AsciiPresentation`、`AsciiRenderMode` | 像素海洋交互小游戏；默认无 HUD、提示卡片和关闭按钮 | `ascii:open`、`ascii:score`、`ascii:interaction`、`ascii:combo`、`ascii:goal`、`ascii:close` |
| 墨韵 Ink | `web-effect/effects/ink` | `inkEffect`、`defaultInkOptions`、`InkOptions`、`InkBloomEvent` | 多瓣墨团、扩散环与拖尾墨迹；移动留痕，点击晕墨 | `ink:bloom` |
| 雨滴池塘 Ripple Pond | `web-effect/effects/ripple` | `rippleEffect`、`defaultRippleOptions`、`RippleOptions`、`RippleDropEvent` | 自动细雨涟漪与飞溅水珠；移动起波，点击激起多层水波 | `ripple:drop` |
| 点阵涟漪 Halftone Field | `web-effect/effects/halftone` | `halftoneEffect`、`defaultHalftoneOptions`、`HalftoneOptions`、`HalftonePulseEvent` | 波动半调点阵；指针牵引局部点阵，点击扩散脉冲 | `halftone:pulse` |
| 万花筒笔迹 Kaleidoscope | `web-effect/effects/kaleidoscope` | `kaleidoscopeEffect`、`defaultKaleidoscopeOptions`、`KaleidoscopeOptions`、`KaleidoscopeBloomEvent` | 径向镜像对称笔迹与花瓣墨晕；移动或拖拽绘制笔迹，点击绽放花瓣 | `kaleidoscope:bloom` |
| 铁屑磁场 Ferrofield | `web-effect/effects/ferrofield` | `ferrofieldEffect`、`defaultFerrofieldOptions`、`FerrofieldOptions`、`FerrofieldFlipEvent`、`FerrofieldPolarity` | 偶极铁屑磁力线场；指针牵引铁屑与拖拽扰动，点击翻转磁极并扩散脉冲 | `ferrofield:flip` |
| 共振摆 Pendulum Choir | `web-effect/effects/pendulum` | `pendulumEffect`、`defaultPendulumOptions`、`PendulumOptions`、`PendulumSurgeEvent` | 悬挂摆阵谐波耦合；指针牵引与拖拽起波，点击向两侧传播共振脉冲 | `pendulum:surge` |

8 个效果均为独立模块入口，可按需引入，不会加载其他效果或无关框架适配器。模块 ID 分别为 `snow`、`ascii`、`ink`、`ripple`、`halftone`、`kaleidoscope`、`ferrofield` 与 `pendulum`，其中 Pixel Reef 沿用 `ascii` 作为模块 ID 与目录名。

<a id="snow"></a>
### Snow 飘雪效果

从 `web-effect/effects/snow` 导入 `snowEffect`、`defaultSnowOptions`、`SnowOptions` 与 `SnowGustEvent`。

**演示 GIF：** [Snow 飘雪](docs/assets/demos/snow.gif)

Snow 是透明背景的 Canvas 粒子飘雪模块，默认使用墨色雪花适配白底页面，也可通过 `color` 适配深色背景。

- **粒子系统**：按容器面积与 `density` 自动计算数量（最多 260），包含景深、大小/透明度差异、自然摇摆和晶体雪花。
- **交互风场**：移动鼠标或触摸产生局部风场；主指针按下触发径向阵风与扩散环，并发送 `snow:gust`。
- **纯视觉与生命周期**：根节点只包含一个 `aria-hidden` Canvas，不渲染文字或控件；随容器尺寸重建画布并处理 DPR（最高 2x）；页面隐藏由控制器暂停，销毁时释放监听与动画帧。
- **无障碍**：`respectReducedMotion` 为 `true` 且系统启用减少动态效果时，只渲染静态雪景并暂停交互；`interactive: false` 时 Canvas 不拦截指针事件。
- **容器要求**：挂载容器需要有明确高度；画布默认透明、无背景色，雪花颜色默认 `#111111`。

```ts
import { snowEffect } from 'web-effect/effects/snow';
import { mountEffect } from 'web-effect/vanilla';

const snow = mountEffect(snowEffect, '#snow-stage', {
  density: 1.2,
  color: '#111111',
});
```

#### SnowOptions

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `density` | `number` | `1.2` | 粒子密度倍率（`0–4`），`0` 不生成雪花 |
| `speed` | `number` | `1` | 下落速度倍率（`0.1–4`） |
| `wind` | `number` | `0.35` | 全局横向风力（`-3–3`，正数向右） |
| `sway` | `number` | `1` | 左右摇摆幅度倍率（`0–3`） |
| `minSize` | `number` | `1` | 最小雪花半径（CSS 像素） |
| `maxSize` | `number` | `4.2` | 最大雪花半径（CSS 像素） |
| `color` | `string` | `'#111111'` | 雪花与阵风环颜色 |
| `minOpacity` | `number` | `0.18` | 最远层雪花基础不透明度 |
| `maxOpacity` | `number` | `0.74` | 最近层雪花不透明度 |
| `interactive` | `boolean` | `true` | 是否启用指针风场、点击阵风与 `snow:gust` |
| `pointerRadius` | `number` | `120` | 指针风场作用半径（CSS 像素），阵风半径为其 1.55 倍 |
| `gustStrength` | `number` | `1` | 点击阵风强度倍率（`0–3`） |
| `seed` | `number` | `1996` | 雪花布局与随机行为的确定性种子 |
| `respectReducedMotion` | `boolean` | `true` | 减少动态效果时只渲染静态雪景 |

#### Snow 事件

| 事件 `type` | `payload` | 触发时机 |
| --- | --- | --- |
| `snow:gust` | `{ type: 'gust', x, y, affected, strength }` | 主指针在画布上按下并触发阵风后；`affected` 为受影响的雪花数 |

<a id="pixel-reef"></a>
### Pixel Reef 像素海洋效果

从 `web-effect/effects/ascii` 导入 `asciiEffect`、`defaultAsciiOptions`、`AsciiOptions`、`AsciiPresentation` 与 `AsciiRenderMode`。

**演示 GIF：** [Pixel Reef 像素海洋](docs/assets/demos/pixel-reef.gif)

Pixel Reef 默认采用像素海洋画面。作为一个可嵌入主工程的组件，它默认保持纯视觉：不显示 HUD、分数文案、提示栏、待机入口卡片或关闭按钮。需要内置界面时，可通过 `showHud` 与 `showIdleHint` 显式开启，或由宿主页面监听事件后自行渲染 UI。ASCII 字符渲染仅保留为可选的 `renderMode: 'ascii'` 配置，示例界面不显示切换按钮，避免降低默认观感。

- **待机触发**：`overlay` 模式默认无操作 60 秒后全屏打开，任意活动会重置计时；页面隐藏时暂停计时与动画。
- **默认零 UI**：待机等待期间不渲染额外提示，挂载后只由效果自身输出视觉画面；`showIdleHint: true` 才会显示内置入口卡片。
- **场景内容**：虎鲸、小丑鱼、蓝吊、神仙鱼、霓虹灯鱼群、水母、海马、河豚、螃蟹、宝箱、海带、珊瑚、气泡与浮游生物。
- **渲染模式**：默认 `pixel`，最多 60fps；仅在显式配置 `renderMode: 'ascii'` 时启用按 DPR 绘制的高分辨率字符网格，最多 24fps。
- **指针移动**：经过场景时生成气泡轨迹；靠近河豚会让它膨胀。
- **点击交互**：戳气泡、鱼群、虎鲸、水母、海马、河豚、螃蟹均可得 1 颗珍珠；宝箱首次被交互可得 3 颗珍珠。
- **投喂玩法**：点击空白水域会投放浮游生物，`Space` 可在指针位置或画面中央投放 3 份；鱼群会追逐并吃掉食物，每条奖励 1 颗珍珠。
- **连击与目标**：2.4 秒内连续得分会累积连击；达到 `goal` 后触发一次 `Reef awakened` 效果，之后可继续游玩。
- **关闭与返回**：覆盖层可通过 `Esc` 或 `closeEvent` 关闭；默认不显示关闭按钮，开启 `showHud: true` 后才会显示，关闭后重新开始待机计时。
- **无障碍与性能**：遵循 `prefers-reduced-motion`，自动触发会被暂停，已打开的动画会停在静态帧；覆盖层锁定背景滚动并约束焦点，支持键盘聚焦、`Space` 投喂与 `Esc` 退出。

`overlay` 会挂载到 `document.body` 并占满视口；`inline` 会立即挂载到目标容器，适合作为页面内常驻小游戏，请为容器保留明确高度。

#### AsciiOptions

所有选项均可通过 `mountEffect()` 的第三参数、Vue 的 `:options` 或 React 的 `options` 传入；未传字段使用 `defaultAsciiOptions`。

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `presentation` | `'overlay' \| 'inline'` | `'overlay'` | `overlay` 为全屏待机层；`inline` 立即挂载到目标容器 |
| `renderMode` | `'pixel' \| 'ascii'` | `'pixel'` | 渲染模式；示例界面不显示切换按钮，仅在代码中显式配置时启用 ASCII |
| `idleDelay` | `number` | `60_000` | 无操作触发待机的毫秒数；设为 `0` 立即打开 |
| `autoOpen` | `boolean` | `true` | 是否允许待机计时自动打开覆盖层 |
| `openOnMount` | `boolean` | `false` | 挂载后立即打开覆盖层；启用减少动态效果时不会自动打开 |
| `queryParam` | `string \| false` | `false` | URL 查询参数名；设为 `'aquarium'` 时 `?aquarium` 可直接打开 |
| `goal` | `number` | `12` | 唤醒珊瑚礁所需珍珠数；设为 `0` 进入无目标沙盒模式 |
| `seed` | `number` | `1996` | 场景布局与随机行为的确定性种子 |
| `pixelSize` | `number` | `4` | 每个逻辑像素对应的 CSS 像素，影响画面与字符网格密度 |
| `showHud` | `boolean` | `false` | 是否显示内置 HUD（分数、连击、目标、进度、提示栏、toast）与覆盖层关闭按钮；默认关闭，保持纯视觉效果 |
| `showIdleHint` | `boolean` | `false` | 覆盖层待机时是否显示内置入口提示卡片与按钮；默认关闭，不向宿主页面注入文案和按钮 |
| `interactive` | `boolean` | `true` | 是否启用点击、指针气泡与键盘投喂；关闭后不响应场景交互，仅播放动态背景 |
| `closeOnEscape` | `boolean` | `true` | 覆盖层是否允许按 `Esc` 关闭 |
| `respectReducedMotion` | `boolean` | `true` | 减少动态效果时暂停自动触发与动画循环；手动打开仍可用 |
| `openEvent` | `string` | `'web-effect:ascii:open'` | 监听该 `window` 事件名以强制打开效果 |
| `closeEvent` | `string` | `'web-effect:ascii:close'` | 监听该 `window` 事件名以关闭效果 |

#### Pixel Reef 事件

以下事件会连同控制器的 `ready`、`statechange`、`optionschange`、`resize`、`reduced-motion-change`、`destroyed` 一起交给 `onEvent` / `@event`。

| 事件 `type` | `payload` | 触发时机 |
| --- | --- | --- |
| `ascii:open` | `{ trigger, presentation, renderMode, goal }` | 打开海洋；`trigger` 为 `idle / mount / query / button / event / inline` |
| `ascii:score` | `{ type, score, combo, goal, points, label }` | 获得正分时 |
| `ascii:interaction` | `{ type, kind, label, points, score, combo, x, y }` | 每次交互；`kind` 为 `bubble / creature / chest / crab / fish / feed` |
| `ascii:combo` | `{ type, combo }` | 连击超时归零时，此时 `combo` 为 `0` |
| `ascii:goal` | `{ type, score, goal }` | 首次达到目标分数时触发一次 |
| `ascii:close` | `{ reason }` | 关闭海洋；`reason` 为 `escape / button / event / presentation-change / destroy` |

<a id="ink"></a>
### 墨韵 Ink 效果

从 `web-effect/effects/ink` 导入 `inkEffect`、`defaultInkOptions`、`InkOptions` 与 `InkBloomEvent`。

**演示 GIF：** [墨韵 Ink](docs/assets/demos/ink.gif)

墨韵 Ink 是透明背景的 Canvas 水墨扩散模块，默认使用 `#111111` 绘制多瓣墨团、扩散环、带飞白效果的拖尾墨迹与卫星墨点，适合浅色背景页面；深色或主题页面可通过 `color` 调整墨色。

- **自动水墨场**：按容器面积与 `density` 初始化墨团、墨迹和扩散环；`autoBloom: true` 时持续生成新的环境墨团与墨迹，所有元素会自然扩散、旋转、漂移并消退。
- **指针留痕**：指针移动时按速度与采样间隔生成带方向拖尾和卫星墨点的墨迹；指针离开、暂停或 `interactive: false` 时停止新增轨迹。
- **点击晕墨**：主指针按下时在落点扩散多瓣墨团、外圈扩散环与飞溅墨点，并发送 `ink:bloom`；`bloomStrength` 控制墨团半径与浓度，`spread` 控制扩散尺度。
- **还原性与性能**：Canvas 使用确定性 `seed`，DPR 最高按 2x 处理；`density: 0` 关闭初始与自动生成的水墨场景，但仍可点击晕墨与指针留痕；尺寸变化会缩放现有元素，`seed` 或 `density` 变化会重建场景。
- **无障碍与纯视觉**：根节点只包含一个 `aria-hidden` Canvas，无文字、按钮或 HUD；`respectReducedMotion: true` 且系统启用减少动态效果时，渲染完整静态墨景、暂停动画帧并关闭指针交互。

#### InkOptions

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `density` | `number` | `1` | 环境墨团与墨迹密度倍率（`0–3`）；`0` 关闭初始与自动生成的水墨场景 |
| `speed` | `number` | `1` | 墨团、墨迹与扩散环演进速度倍率（`0.25–3`） |
| `spread` | `number` | `1` | 点击墨团扩散尺度倍率（`0.4–3`） |
| `fade` | `number` | `1` | 墨团、墨迹与扩散环消退速度倍率（`0.35–3`，越大消退越快） |
| `color` | `string` | `'#111111'` | 墨团、墨迹与扩散环颜色 |
| `interactive` | `boolean` | `true` | 是否启用指针留痕、点击晕墨与 `ink:bloom` |
| `autoBloom` | `boolean` | `true` | 是否周期性生成环境墨团与墨迹 |
| `bloomStrength` | `number` | `1` | 点击墨团半径与强度倍率（`0–3`）；为 `0` 时不生成新墨团 |
| `trailStrength` | `number` | `1` | 指针拖尾墨迹的大小与强度倍率（`0–3`）；为 `0` 时不生成指针拖尾 |
| `seed` | `number` | `1996` | 墨团布局、瓣片与随机行为的确定性种子 |
| `respectReducedMotion` | `boolean` | `true` | 减少动态效果时渲染静态墨景并暂停交互与动画 |

#### 墨韵事件

| 事件 `type` | `payload` | 触发时机 |
| --- | --- | --- |
| `ink:bloom` | `{ type: 'bloom', x, y, radius, strength }` | 主指针在画布上按下时；`x`、`y` 为画布内坐标，`radius` 为本次墨团半径，`strength` 为当前 `bloomStrength` |

<a id="ripple"></a>
### 雨滴池塘 Ripple Pond 效果

从 `web-effect/effects/ripple` 导入 `rippleEffect`、`defaultRippleOptions`、`RippleOptions` 与 `RippleDropEvent`。

**演示 GIF：** [雨滴池塘 Ripple Pond](docs/assets/demos/ripple.gif)

雨滴池塘 Ripple Pond 是透明背景的 Canvas 水波模块，默认使用 `#365f70` 绘制细雨涟漪、多层同心波纹、月牙高光与飞溅水珠，适合浅色或雾面背景；其他背景可通过 `color` 调整水波颜色。

- **细雨与池塘**：按容器面积与 `density` 初始化环境水波，并周期性自动生成新的细雨涟漪；每个水波由多圈波纹组成，扩散后自然消退。
- **指针尾波**：指针移动达到距离与采样阈值时，在移动轨迹上生成小型尾波；`pointerRadius` 以默认 110 为基准放大或缩小尾波规模。
- **点击落水**：主指针按下时生成五圈同心水波与一组向外飞溅的水珠，并发送 `ripple:drop`；`interactiveStrength` 影响水波半径、强度和飞溅规模，`waveScale` 影响整体水波尺寸。
- **还原性与性能**：环境雨滴、水波和飞溅由 `seed` 确定，DPR 最高按 2x 处理；`density: 0` 关闭初始与周期性环境雨滴，但仍可点击落水；尺寸变化会缩放现有水波，`seed` 或 `density` 变化会重建场景。
- **无障碍与纯视觉**：根节点只包含一个 `aria-hidden` Canvas，无文字、按钮或 HUD；`respectReducedMotion: true` 且系统启用减少动态效果时，渲染静态池塘画面、暂停动画帧并关闭指针交互。

#### RippleOptions

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `density` | `number` | `1.2` | 初始与周期性细雨涟漪密度倍率（`0–4`）；`0` 停止自动雨滴 |
| `waveSpeed` | `number` | `1` | 水波扩散与飞溅珠动画速度倍率（`0.2–3`） |
| `waveScale` | `number` | `1` | 环境水波、尾波与点击落水的水波半径倍率（`0.4–2.6`） |
| `color` | `string` | `'#365f70'` | 水波、高光与飞溅水珠颜色 |
| `interactive` | `boolean` | `true` | 是否启用指针尾波、点击落水与 `ripple:drop` |
| `interactiveStrength` | `number` | `1` | 点击落水强度倍率（`0–3`）；影响水波半径、强度与飞溅水珠数量，`0` 时不生成落水水波，事件返回 `radius: 0`、`strength: 0` |
| `pointerRadius` | `number` | `110` | 指针尾波尺度基准（`30–400`）；数值越大，移动轨迹产生的尾波越大 |
| `seed` | `number` | `1996` | 雨滴位置、寿命与随机行为的确定性种子 |
| `respectReducedMotion` | `boolean` | `true` | 减少动态效果时渲染静态池塘并暂停交互与动画 |

#### 雨滴池塘事件

| 事件 `type` | `payload` | 触发时机 |
| --- | --- | --- |
| `ripple:drop` | `{ type: 'drop', x, y, radius, strength, source: 'pointer' }` | 主指针在画布上按下时；`x`、`y` 为画布内坐标，`radius` 为本次水波半径，`strength` 为本次实际落水强度 |

<a id="halftone"></a>
### 点阵涟漪 Halftone Field 效果

从 `web-effect/effects/halftone` 导入 `halftoneEffect`、`defaultHalftoneOptions`、`HalftoneOptions` 与 `HalftonePulseEvent`。

**演示 GIF：** [点阵涟漪 Halftone Field](docs/assets/demos/halftone.gif)

点阵涟漪 Halftone Field 是透明背景的 Canvas 半调点阵模块，默认使用 `#111111` 在浅色背景上绘制规则圆点网格，并通过多组波动相位同时改变圆点的位移、半径与不透明度。

- **波动点阵**：按 `spacing` 构建网格并持续流动；单个画布的圆点总数上限为 3600，超大视口会自动放大实际网格间距以控制开销。
- **指针牵引**：指针位于 `pointerRadius` 范围内时，局部圆点会沿径向推开并产生旋涡偏移，同时放大半径、提高不透明度；指针离开后恢复基础波动。
- **点击脉冲**：主指针按下时从落点扩散环形脉冲，沿波前扰动附近圆点并绘制扩散环，同时发送 `halftone:pulse`；多个脉冲可叠加并在生命周期结束后完全消退。
- **还原性与性能**：点阵布局和相位由 `seed` 确定，DPR 最高按 2x 处理；尺寸变化会缩放指针与脉冲尺度，`seed` 变化会清理脉冲；销毁后释放 Canvas backing store 与指针监听。
- **无障碍与纯视觉**：根节点只包含一个 `aria-hidden` Canvas，无文字、按钮或 HUD；`respectReducedMotion: true` 且系统启用减少动态效果时，渲染静态点阵、暂停动画帧并关闭指针交互。

#### HalftoneOptions

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `spacing` | `number` | `24` | 基础网格间距（`14–96` CSS 像素）；点数超过 3600 时实际间距会自动放大 |
| `dotSize` | `number` | `5` | 圆点基础尺寸（`0.8–24` CSS 像素），并受网格间距 46% 的上限约束 |
| `waveSpeed` | `number` | `1` | 点阵波动速度倍率（`0.1–4`） |
| `waveAmplitude` | `number` | `0.9` | 圆点流动位移幅度（`0–2`） |
| `color` | `string` | `'#111111'` | 圆点与脉冲环颜色 |
| `interactive` | `boolean` | `true` | 是否启用指针牵引、点击脉冲与 `halftone:pulse` |
| `pointerRadius` | `number` | `135` | 指针扰动半径（`32–480` CSS 像素） |
| `pointerStrength` | `number` | `1` | 指针推挤、旋涡、放大与提亮强度倍率（`0–3`） |
| `pulseStrength` | `number` | `1` | 点击脉冲扰动与圆环强度倍率（`0–3`）；为 `0` 时不生成脉冲 |
| `seed` | `number` | `1996` | 点阵波动相位与随机流向的确定性种子 |
| `respectReducedMotion` | `boolean` | `true` | 减少动态效果时渲染静态点阵并暂停交互与动画 |

#### 点阵涟漪事件

| 事件 `type` | `payload` | 触发时机 |
| --- | --- | --- |
| `halftone:pulse` | `{ type: 'pulse', x, y, strength }` | 主指针在画布上按下时；`x`、`y` 为画布内坐标，`strength` 为当前 `pulseStrength` |

<a id="kaleidoscope"></a>
### 万花筒笔迹 Kaleidoscope 效果

从 `web-effect/effects/kaleidoscope` 导入 `kaleidoscopeEffect`、`defaultKaleidoscopeOptions`、`KaleidoscopeOptions` 与 `KaleidoscopeBloomEvent`。

**演示 GIF：** [万花筒笔迹 Kaleidoscope](docs/assets/demos/kaleidoscope.gif)

万花筒笔迹 Kaleidoscope 是透明背景的 Canvas 镜像笔迹模块，默认使用 `#111111` 在浅色背景上绘制径向对称的连续笔迹与花瓣状墨晕，适合白底或简洁宿主页面；其他背景可通过 `color` 调整笔触颜色。

- **对称笔迹**：以容器中心为对称中心，将每条笔迹按 `segments` 个扇区做旋转与镜像复制，叠合粗细、羽化与中心高光，形成连续万花筒图形。
- **自动绘制**：`autoDraw: true` 时持续生成环境笔触与花瓣墨晕，并按 `fade` 自然淡出；单个场景最多保留 36 条笔迹与 10 个绽放墨晕，单条指针笔迹按最多 144 个采样点分段续接。
- **指针绘制与绽放**：移动或拖拽指针会留下持续镜像的笔触；主指针按下时在落点生成多瓣绽放，并发送 `kaleidoscope:bloom`。`segments` 同时决定实时镜像份数，`bloomStrength` 控制花瓣半径与强度。
- **还原性与性能**：初始构图、环境笔迹与花瓣由 `seed` 确定，DPR 最高按 2x 处理；尺寸变化会缩放既有笔迹与花瓣，`seed` 变化会重建确定性构图；销毁时释放 Canvas、监听与动画帧。
- **无障碍与纯视觉**：根节点只包含一个 `aria-hidden` Canvas，无文字、按钮或 HUD；`respectReducedMotion: true` 且系统启用减少动态效果时，渲染完整静态万花筒构图、暂停动画帧并关闭指针交互。

#### KaleidoscopeOptions

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `segments` | `number` | `8` | 径向对称扇区数（整数，`3–24`） |
| `brushSize` | `number` | `4.5` | 基础笔触宽度（`0.5–24`），会随容器尺寸缩放 |
| `fade` | `number` | `1` | 笔迹与花瓣淡出速度倍率（`0.25–4`）；越大消退越快 |
| `autoDraw` | `boolean` | `true` | 是否周期性生成环境笔迹与自动花瓣 |
| `bloomStrength` | `number` | `1` | 点击绽放与自动花瓣的半径、强度倍率（`0–3`）；为 `0` 时不生成花瓣 |
| `color` | `string` | `'#111111'` | 笔迹、花瓣与墨晕颜色 |
| `interactive` | `boolean` | `true` | 是否启用指针绘制、点击绽放与 `kaleidoscope:bloom` |
| `seed` | `number` | `1996` | 环境笔迹、花瓣布局与随机行为的确定性种子 |
| `respectReducedMotion` | `boolean` | `true` | 减少动态效果时渲染静态万花筒并暂停交互与动画 |

#### 万花筒笔迹事件

| 事件 `type` | `payload` | 触发时机 |
| --- | --- | --- |
| `kaleidoscope:bloom` | `{ type: 'bloom', x, y, strength, segments, radius }` | 主指针在画布上按下时；`x`、`y` 为画布内坐标，`segments` 为当前对称扇区数，`radius` 与 `strength` 为本次绽放结果；`bloomStrength` 为 `0` 时均返回 `0` |

<a id="ferrofield"></a>
### 铁屑磁场 Ferrofield 效果

从 `web-effect/effects/ferrofield` 导入 `ferrofieldEffect`、`defaultFerrofieldOptions`、`FerrofieldOptions`、`FerrofieldFlipEvent` 与 `FerrofieldPolarity`。

**演示 GIF：** [铁屑磁场 Ferrofield](docs/assets/demos/ferrofield.gif)

铁屑磁场 Ferrofield 是透明背景的 Canvas 偶极磁场模块，默认使用 `#111111` 在浅色背景上绘制规则网格中的短铁屑线段，通过局部场向偏转、粗细与明暗层次呈现磁场分布。

- **偶极磁场**：按 `spacing` 构建铁屑网格并计算局部偶极方向与强度；单个画布最多绘制 2400 段铁屑，超大视口或过密网格会自动放大实际间距以控制开销。
- **自动磁场**：无指针介入且 `autoField: true` 时，磁极会在画面中缓慢游移并持续改变场轴；移动指针会将磁极牵引到指针位置并转向邻近铁屑，拖拽会加强局部扰动、径向偏移与线条重量。
- **点击翻转**：主指针按下时翻转 `polarity`（`1` 与 `-1` 互换），从落点扩散可叠加的脉冲环并扰动波前铁屑，同时发送 `ferrofield:flip`；最多同时保留 10 个脉冲。
- **还原性与性能**：网格扰动、场轴与脉冲由 `seed` 确定，DPR 最高按 2x 处理；尺寸变化会缩放指针与脉冲几何，`seed` 变化会清空脉冲、重置磁极与指针；销毁时释放 Canvas、监听与动画帧。
- **无障碍与纯视觉**：根节点只包含一个 `aria-hidden` Canvas，无文字、按钮或 HUD；`respectReducedMotion: true` 且系统启用减少动态效果时，渲染完整静态磁场、暂停动画帧并关闭指针交互。

#### FerrofieldOptions

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `spacing` | `number` | `22` | 铁屑网格间距（`14–72` CSS 像素）；超过 2400 段时实际间距会自动放大 |
| `segmentLength` | `number` | `12` | 铁屑基础长度（`3–44` CSS 像素），并受网格间距 78% 的上限约束 |
| `fieldStrength` | `number` | `1` | 局部偶极偏转与重量倍率（`0–3`） |
| `pointerRadius` | `number` | `170` | 指针磁场作用半径与拖拽响应范围（`36–480` CSS 像素） |
| `pulseStrength` | `number` | `1` | 点击脉冲扰动与扩散环强度倍率（`0–3`）；为 `0` 时仍翻转磁极，但不生成脉冲 |
| `color` | `string` | `'#111111'` | 铁屑线段与脉冲环颜色 |
| `interactive` | `boolean` | `true` | 是否启用指针磁场、拖拽扰动、点击翻转与 `ferrofield:flip` |
| `autoField` | `boolean` | `true` | 无指针介入时是否自动移动磁极并演进磁场 |
| `seed` | `number` | `1996` | 铁屑扰动、场轴与脉冲相位的确定性种子 |
| `respectReducedMotion` | `boolean` | `true` | 减少动态效果时渲染静态磁场并暂停交互与动画 |

#### 铁屑磁场事件

| 事件 `type` | `payload` | 触发时机 |
| --- | --- | --- |
| `ferrofield:flip` | `{ type: 'flip', x, y, strength, polarity }` | 主指针在画布上按下时；`x`、`y` 为画布内坐标，`polarity` 为翻转后的磁极（`1` 或 `-1`），`strength` 为当前 `pulseStrength`；`pulseStrength: 0` 时仍发送事件，`strength` 为 `0` |

<a id="pendulum"></a>
### 共振摆 Pendulum Choir 效果

从 `web-effect/effects/pendulum` 导入 `pendulumEffect`、`defaultPendulumOptions`、`PendulumOptions` 与 `PendulumSurgeEvent`。

**演示 GIF：** [共振摆 Pendulum Choir](docs/assets/demos/pendulum.gif)

共振摆 Pendulum Choir 是透明背景的 Canvas 谐振摆阵模块，默认使用 `#111111` 在浅色背景上绘制沿弧形横梁悬挂的一排摆杆与摆锤，通过耦合谐波、阻尼与能量重分布形成连续的波浪式摆动。

- **悬挂摆阵**：按 `count` 在容器内生成摆锤，默认 15 个、最多 36 个；窄屏会按宽度自动减少数量并进入紧凑布局，摆杆长度、摆锤半径与最大摆角根据容器尺寸和 `swingAmount` 约束。
- **自动谐波**：`autoWave: true` 时叠加全局波、局部相位波与行进波，持续驱动整排悬摆；`speed` 控制节奏，`damping` 控制摆动能量衰减，相邻摆之间会交换动量。
- **指针牵引与拖拽**：指针进入 `pointerRadius` 范围后会吸附附近摆杆与摆锤；按住拖拽会注入速度并沿摆阵形成局部波动，`pointerStrength` 控制牵引与拖拽强度。
- **点击共振**：主指针按下时从落点向左右两侧传播环形脉冲，经过的摆锤获得同向摆动能量并显示扩散波环，同时发送 `pendulum:surge`；最多同时保留 8 个脉冲。
- **还原性与性能**：摆阵布局、频率与相位由 `seed` 确定，DPR 最高按 2x 处理；尺寸变化会缩放指针与脉冲几何并重塑布局，`seed` 变化会清空脉冲并重建摆阵；销毁时释放 Canvas、监听与动画帧。
- **无障碍与纯视觉**：根节点只包含一个 `aria-hidden` Canvas，无文字、按钮或 HUD；`respectReducedMotion: true` 且系统启用减少动态效果时，渲染完整静态摆阵、暂停动画帧并关闭指针交互。

#### PendulumOptions

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `count` | `number` | `15` | 摆锤数量（整数，`3–36`）；窄屏会自动降低实际数量 |
| `swingAmount` | `number` | `18` | 基础摆幅（`0–42` 度），并受容器边界与摆杆长度约束 |
| `speed` | `number` | `1` | 摆动、耦合同步与阻尼节奏倍率（`0.2–3.5`） |
| `damping` | `number` | `0.24` | 摆动阻尼倍率（`0.02–2.5`）；越大能量衰减越快 |
| `pointerRadius` | `number` | `140` | 指针牵引附近摆动的作用半径（`32–420` CSS 像素） |
| `pointerStrength` | `number` | `1` | 指针牵引与拖拽起波强度倍率（`0–3`）；为 `0` 时禁用指针力学影响 |
| `surgeStrength` | `number` | `1` | 点击共振脉冲强度倍率（`0–3`）；为 `0` 时不生成脉冲，事件 `strength` 返回 `0` |
| `color` | `string` | `'#111111'` | 横梁、摆杆、摆锤与脉冲环颜色 |
| `interactive` | `boolean` | `true` | 是否启用指针牵引、拖拽起波、点击共振与 `pendulum:surge` |
| `autoWave` | `boolean` | `true` | 是否持续驱动自动谐波；关闭后仅保留轻微初始偏移与交互响应 |
| `seed` | `number` | `1996` | 摆阵长度、相位与频率的确定性种子 |
| `respectReducedMotion` | `boolean` | `true` | 减少动态效果时渲染静态摆阵并暂停交互与动画 |

#### 共振摆事件

| 事件 `type` | `payload` | 触发时机 |
| --- | --- | --- |
| `pendulum:surge` | `{ type: 'surge', x, y, strength }` | 主指针在画布上按下时；`x`、`y` 为画布内坐标，`strength` 为当前 `surgeStrength` |

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

<!-- ARCHITECTURE -->
<a id="architecture"></a>
## 工程结构

```text
.
├── src/
│   ├── core/                     # 框架无关的控制器、生命周期与公共类型
│   ├── adapters/
│   │   ├── vanilla/              # mountEffect()，直接操作 DOM
│   │   ├── vue/                  # Vue 3 <Effect /> 组件
│   │   └── react/                # React <Effect /> 组件
│   ├── effects/
│   │   ├── ascii/                # Pixel Reef 像素海洋效果（模块 ID 沿用 ascii）
│   │   ├── snow/                 # Snow 飘雪效果
│   │   ├── ink/                  # 墨韵 Ink 水墨扩散效果
│   │   ├── ripple/               # 雨滴池塘 Ripple Pond 水波效果
│   │   ├── halftone/             # 点阵涟漪 Halftone Field 点阵效果
│   │   ├── kaleidoscope/         # 万花筒笔迹 Kaleidoscope 镜像笔迹效果
│   │   ├── ferrofield/           # 铁屑磁场 Ferrofield 偶极磁场效果
│   │   └── pendulum/             # 共振摆 Pendulum Choir 谐波摆阵效果
│   ├── internal/                 # 内部脚手架工具
│   └── index.ts                  # 默认导出核心 API
├── docs/
│   └── assets/
│       ├── logo.svg              # README 项目 Logo
│       └── demos/                # 8 个真实效果演示 GIF
├── examples/
│   ├── index.html                # 首页效果列表
│   ├── overview.ts               # 首页 8 个实时封面
│   ├── demo/
│   │   ├── showcase.ts           # 全屏示范页共用挂载与全屏切换
│   │   ├── snow/                 # /demo/snow/
│   │   ├── pixel-reef/           # /demo/pixel-reef/
│   │   ├── ink/                  # /demo/ink/
│   │   ├── ripple/               # /demo/ripple/
│   │   ├── halftone/             # /demo/halftone/
│   │   ├── kaleidoscope/         # /demo/kaleidoscope/
│   │   ├── ferrofield/           # /demo/ferrofield/
│   │   └── pendulum/             # /demo/pendulum/
│   ├── vanilla/                  # 原生页面示例，挂载全部 8 个效果
│   ├── vue/                      # Vue 3 SPA 示例，挂载全部 8 个效果
│   ├── react/                    # React SPA 示例，挂载全部 8 个效果
│   └── shared/styles.css         # 示例站共用样式
├── tests/
│   ├── controller.test.ts        # 核心控制器与 defineEffect 测试
│   ├── effects.test.ts           # 原生适配器与 8 个独立模块导出测试
│   ├── snow.test.ts              # Snow 生命周期、事件与场景模拟测试
│   ├── ascii.test.ts             # Pixel Reef 生命周期与海洋交互测试
│   ├── ink.test.ts               # 墨韵生命周期、事件与水墨场景测试
│   ├── ripple.test.ts            # 雨滴池塘生命周期、事件与水波场景测试
│   ├── halftone.test.ts          # 点阵涟漪生命周期、事件与点阵场测试
│   ├── kaleidoscope.test.ts      # 万花筒笔迹生命周期、事件与镜像笔迹测试
│   ├── ferrofield.test.ts        # 铁屑磁场生命周期、事件与偶极磁场测试
│   └── pendulum.test.ts          # 共振摆生命周期、事件与谐波摆阵测试
├── tsup.config.ts                # 多入口库构建，自动发现效果模块
└── vite.config.ts                # 示例站 MPA 开发与构建
```

依赖方向保持为：

```text
core ← effects
core ← adapters
```

效果模块只依赖核心层，不直接依赖 Vue 或 React。`tsup.config.ts` 会自动发现 `src/effects/<id>/index.ts` 并生成对应入口，包导出统一通过 `./effects/*` 通配。`vite.config.ts` 将 `web-effect/effects/*` 映射到源码，并显式注册首页、8 个全屏示范页与 3 个框架示例共 12 个 MPA 入口。

### 核心约定

- **默认视觉边界**：8 个效果默认只显示 Canvas 画面，不显示内置标题、提示、按钮或 HUD；Pixel Reef 的 `showHud` 与 `showIdleHint` 仅在显式开启时显示内置界面。示例页状态栏、提示与控件均由宿主页面实现。
- **`EffectDefinition`**：描述效果元数据、默认配置和 `create()` 入口。
- **`EffectInstance`**：效果实现可选择提供 `start / pause / resume / update / resize / setReducedMotion / destroy`。
- **`EffectContext`**：向效果提供容器、当前配置、尺寸、DPR、`prefers-reduced-motion` 状态、`AbortSignal` 与事件发送函数。
- **`EffectController`**：统一管理自动启动、尺寸监听、标签页隐藏暂停、配置更新、公共事件和幂等销毁；公共事件包括 `ready`、`statechange`、`optionschange`、`resize`、`reduced-motion-change` 与 `destroyed`。
- **资源释放**：所有 DOM、Canvas、WebGL 资源、事件监听器与动画帧资源必须由效果在 `destroy()` 中释放。
- **展示与无障碍**：需要纯展示或避免抢占宿主指针时，统一使用 `interactive: false`；`respectReducedMotion: true` 时，除 Pixel Reef 外的七个效果在减少动态效果偏好下切换为静态画面，Pixel Reef 暂停自动触发与动画循环，手动打开后停在静态帧。

### 新增效果模块

1. 新建 `src/effects/<effect-id>/index.ts`。
2. 在模块内拆分 `options.ts`、`effect.ts`、`scene.ts`、`renderer.ts` 等文件，导出 `xxxEffect`、`defaultXxxOptions` 及相关选项/事件类型。
3. 使用 `defineEffect()` 接入正式实现，可参考 Snow、Pixel Reef、墨韵、雨滴池塘、点阵涟漪、万花筒笔迹、铁屑磁场与共振摆。
4. 保持默认纯视觉与宿主隔离，为模块补充确定性场景、生命周期、事件、减少动态效果和资源释放测试。
5. 将模块加入首页、原生/Vue/React 示例；如需独立全屏示范页，同时更新 `vite.config.ts` 的 MPA `input`。

效果 ID 使用小写 kebab-case，并与目录名保持一致。完成后即可通过以下路径使用：

```ts
import { xxxEffect } from 'web-effect/effects/<effect-id>';
```

### 当前模块状态

| 模块 | 导入路径 | 状态 |
| --- | --- | --- |
| Snow | `web-effect/effects/snow` | 已实现：透明 Canvas 飘雪，支持指针风场、点击阵风与静态降级 |
| Pixel Reef | `web-effect/effects/ascii` | 已实现：待机触发或内嵌运行的像素海洋交互小游戏，默认无 HUD/提示 |
| 墨韵 Ink | `web-effect/effects/ink` | 已实现：确定性水墨墨团、拖尾墨迹与扩散环，支持点击晕墨 |
| 雨滴池塘 Ripple Pond | `web-effect/effects/ripple` | 已实现：自动细雨涟漪、指针尾波与点击多层水波/飞溅 |
| 点阵涟漪 Halftone Field | `web-effect/effects/halftone` | 已实现：动态半调点阵、指针局部扰动与点击扩散脉冲 |
| 万花筒笔迹 Kaleidoscope | `web-effect/effects/kaleidoscope` | 已实现：径向镜像对称笔迹与花瓣墨晕，支持自动绘制、指针描绘与点击绽放 |
| 铁屑磁场 Ferrofield | `web-effect/effects/ferrofield` | 已实现：确定性偶极铁屑场，支持自动磁极、指针拖拽扰动与点击翻转磁极 |
| 共振摆 Pendulum Choir | `web-effect/effects/pendulum` | 已实现：耦合谐波摆阵，支持自动行进波、指针牵引拖拽与点击双侧共振 |

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

<!-- TESTING -->
<a id="testing"></a>
## 测试与构建

- `npm run test` 运行 Vitest，共 **10 个测试文件**，覆盖核心控制器、原生适配器与 8 个效果模块。
- `tests/controller.test.ts` 验证挂载、更新、暂停/恢复、尺寸变化、延迟启动、事件转发与幂等销毁。
- `tests/effects.test.ts` 验证原生选择器挂载以及 8 个效果均为独立模块 ID。
- `tests/snow.test.ts`、`tests/ascii.test.ts`、`tests/ink.test.ts`、`tests/ripple.test.ts`、`tests/halftone.test.ts`、`tests/kaleidoscope.test.ts`、`tests/ferrofield.test.ts` 与 `tests/pendulum.test.ts` 覆盖生命周期、指针/键盘交互、事件载荷、减少动态效果静态模式、确定性场景布局、尺寸与种子更新、DPR 上限及资源释放。
- `npm run typecheck` 同时检查库源码、TypeScript 示例与 Vue/React 示例。
- `npm run build` 通过 `tsup.config.ts` 构建核心 API、三个适配器与 8 个效果子路径。
- `npm run build:examples` 构建全部 **12 个示例页**。
- `npm run check` 依次执行类型检查、单元测试、库构建与示例站构建。

```bash
npm run check
```

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

<!-- ROADMAP -->
<a id="roadmap"></a>
## 路线图

- [x] 框架无关控制器、生命周期与公共类型
- [x] 原生、Vue 3 与 React 适配器
- [x] 8 个独立 Canvas 效果模块
- [x] 首页实时封面、8 个全屏示范页与三端集成示例
- [x] 类型检查、单元测试与库/示例完整构建
- [ ] 发布 npm 版本与版本化变更记录
- [ ] 扩充更多独立交互动画效果
- [ ] 增加参数调试面板与更多主题示例

查看 [GitHub Issues](https://github.com/Builder0615/web-effect/issues) 了解计划与反馈。

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

<!-- CONTRIBUTING -->
<a id="contributing"></a>
## 贡献

欢迎提交问题、改进建议与 Pull Request。

1. Fork 本仓库。
2. 创建功能分支：`git checkout -b feature/your-feature`。
3. 完成修改并按需补充测试与文档。
4. 提交前运行 `npm run check`，确保类型检查、测试与构建全部通过。
5. 提交变更并创建 Pull Request。

如果你发现了 Bug 或有新效果的想法，欢迎在 [Issues](https://github.com/Builder0615/web-effect/issues) 中反馈。

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

<!-- LICENSE -->
<a id="license"></a>
## 许可证

本仓库当前未包含 `LICENSE` 文件，`package.json` 也未声明 `license` 字段，因此尚未授予开源使用许可。若后续采用某种开源许可证，请添加 `LICENSE` 文件，并同步更新 `package.json` 与本节内容。

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

<!-- CONTACT -->
<a id="contact"></a>
## 联系方式

- **作者**：Builder（[@Builder0615](https://github.com/Builder0615)）
- **项目仓库**：[Builder0615/web-effect](https://github.com/Builder0615/web-effect)
- **问题反馈**：[GitHub Issues](https://github.com/Builder0615/web-effect/issues)

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

<!-- ACKNOWLEDGMENTS -->
<a id="acknowledgments"></a>
## 致谢

- [Best-README-Template](https://github.com/othneildrew/Best-README-Template) 提供 README 结构与排版参考。
- [TypeScript](https://www.typescriptlang.org/)、[Vite](https://vite.dev/)、[Vue](https://vuejs.org/)、[React](https://react.dev/)、[Vitest](https://vitest.dev/) 与 [tsup](https://tsup.egoist.dev/) 提供开发、构建与测试基础设施。
- [MDN Web Docs](https://developer.mozilla.org/) 提供 Canvas 与 Web API 文档。
- 所有效果演示 GIF 均由本项目内真实模块画面录制。

<p align="right">(<a href="#readme-top">返回顶部</a>)</p>

<!-- MARKDOWN LINKS & IMAGES -->
[repo-url]: https://github.com/Builder0615/web-effect
[issues-url]: https://github.com/Builder0615/web-effect/issues
[stars-shield]: https://img.shields.io/github/stars/Builder0615/web-effect?style=for-the-badge
[forks-shield]: https://img.shields.io/github/forks/Builder0615/web-effect?style=for-the-badge
[issues-shield]: https://img.shields.io/github/issues/Builder0615/web-effect?style=for-the-badge
[license-shield]: https://img.shields.io/badge/License-Not%20specified-lightgrey?style=for-the-badge
[typescript-shield]: https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white
[typescript-url]: https://www.typescriptlang.org/
[vite-shield]: https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white
[vite-url]: https://vite.dev/
[vue-shield]: https://img.shields.io/badge/Vue_3-4FC08D?style=for-the-badge&logo=vuedotjs&logoColor=white
[vue-url]: https://vuejs.org/
[react-shield]: https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB
[react-url]: https://react.dev/
[vitest-shield]: https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white
[vitest-url]: https://vitest.dev/
[node-shield]: https://img.shields.io/badge/Node.js-%3E%3D22.18-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white
[node-url]: https://nodejs.org/
