export const ASCII_STYLES = `
.web-effect-ascii-idle {
  position: relative;
  display: grid;
  width: 100%;
  height: 100%;
  min-height: 180px;
  place-items: center;
  overflow: hidden;
  isolation: isolate;
  color: #d8fbff;
  background:
    radial-gradient(circle at 50% 120%, rgba(38, 180, 185, 0.24), transparent 55%),
    linear-gradient(180deg, #04131f 0%, #03101a 62%, #071a23 100%);
  font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
}

.web-effect-ascii-idle::before {
  position: absolute;
  z-index: -1;
  inset: 0;
  background:
    linear-gradient(rgba(125, 211, 252, 0.055) 1px, transparent 1px),
    linear-gradient(90deg, rgba(125, 211, 252, 0.055) 1px, transparent 1px);
  background-size: 24px 24px;
  content: "";
  mask-image: linear-gradient(to bottom, transparent, #000 30%, #000);
}

.web-effect-ascii-idle::after {
  position: absolute;
  z-index: -1;
  inset: 0;
  background:
    repeating-linear-gradient(
      0deg,
      rgba(0, 0, 0, 0.12) 0,
      rgba(0, 0, 0, 0.12) 1px,
      transparent 1px,
      transparent 3px
    ),
    radial-gradient(ellipse at center, transparent 48%, rgba(0, 5, 12, 0.52) 100%);
  content: "";
  pointer-events: none;
}

.web-effect-ascii-idle-panel {
  display: flex;
  width: min(100% - 32px, 420px);
  align-items: center;
  flex-direction: column;
  gap: 10px;
  padding: 22px;
  border: 1px solid rgba(125, 211, 252, 0.2);
  border-radius: 16px;
  text-align: center;
  background: rgba(2, 14, 24, 0.68);
  box-shadow:
    inset 0 0 36px rgba(34, 211, 238, 0.05),
    0 20px 50px rgba(0, 0, 0, 0.28);
  backdrop-filter: blur(8px);
}

.web-effect-ascii-idle-kicker {
  color: #57e7e0;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.24em;
  text-transform: uppercase;
}

.web-effect-ascii-idle-title {
  color: #f2feff;
  font-size: clamp(24px, 5vw, 34px);
  font-weight: 800;
  letter-spacing: -0.04em;
  line-height: 1;
  text-shadow: 0 0 22px rgba(89, 231, 224, 0.28);
}

.web-effect-ascii-idle-copy {
  max-width: 36ch;
  margin: 0;
  color: #8db7c4;
  font-size: 12px;
  line-height: 1.65;
}

.web-effect-ascii-idle-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 4px;
}

.web-effect-ascii-idle-button,
.web-effect-ascii-button {
  display: inline-flex;
  height: 34px;
  align-items: center;
  justify-content: center;
  padding: 0 13px;
  border: 1px solid rgba(125, 211, 252, 0.42);
  border-radius: 6px;
  color: #ecfeff;
  background: rgba(10, 88, 98, 0.56);
  font: inherit;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition:
    border-color 140ms ease,
    background 140ms ease,
    transform 140ms ease;
}

.web-effect-ascii-idle-button:hover,
.web-effect-ascii-button:hover {
  border-color: rgba(125, 211, 252, 0.8);
  background: rgba(14, 116, 144, 0.72);
  transform: translateY(-1px);
}

.web-effect-ascii-idle-button:focus-visible,
.web-effect-ascii-button:focus-visible,
.web-effect-ascii-close:focus-visible {
  outline: 2px solid #7dd3fc;
  outline-offset: 2px;
}

.web-effect-ascii-idle-meta {
  color: #557c89;
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.web-effect-ascii-root {
  position: relative;
  overflow: hidden;
  color: #e6fdff;
  background: #020b14;
  font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
  outline: none;
  touch-action: none;
  user-select: none;
}

.web-effect-ascii-overlay {
  position: fixed;
  z-index: 2147483000;
  inset: 0;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  cursor: crosshair;
  animation: we-ascii-fade-in 280ms ease-out both;
}

.web-effect-ascii-overlay.is-ambient {
  cursor: default;
}

.web-effect-ascii-inline {
  width: 100%;
  height: 100%;
  min-height: 280px;
  border-radius: inherit;
}

.web-effect-ascii-inline:focus-visible {
  outline: 2px solid #7dd3fc;
  outline-offset: -2px;
}

.web-effect-ascii-canvas {
  position: absolute;
  display: block;
  width: 100%;
  height: 100%;
  inset: 0;
  image-rendering: pixelated;
}

.web-effect-ascii-root[data-render-mode="ascii"] .web-effect-ascii-canvas {
  image-rendering: auto;
}

.web-effect-ascii-scanlines {
  position: absolute;
  z-index: 1;
  inset: 0;
  background:
    repeating-linear-gradient(
      0deg,
      rgba(0, 0, 0, 0.14) 0,
      rgba(0, 0, 0, 0.14) 1px,
      transparent 1px,
      transparent 3px
    ),
    radial-gradient(ellipse at center, transparent 58%, rgba(0, 7, 15, 0.48) 100%);
  pointer-events: none;
}

.web-effect-ascii-hud {
  position: absolute;
  z-index: 2;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: clamp(14px, 2.2vw, 26px);
  inset: 0 0 auto;
  pointer-events: none;
}

.web-effect-ascii-hud-main {
  display: flex;
  max-width: min(70vw, 520px);
  flex-direction: column;
  gap: 7px;
  text-shadow: 0 2px 12px rgba(0, 8, 16, 0.86);
}

.web-effect-ascii-kicker {
  color: #6cf5ec;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}

.web-effect-ascii-score-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.web-effect-ascii-score {
  color: #f6feff;
  font-size: clamp(14px, 2vw, 18px);
  font-weight: 800;
  letter-spacing: -0.02em;
}

.web-effect-ascii-combo {
  padding: 3px 6px;
  border: 1px solid rgba(255, 208, 102, 0.48);
  border-radius: 4px;
  color: #ffe187;
  background: rgba(105, 62, 4, 0.38);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.04em;
  opacity: 0;
  transition: opacity 140ms ease;
}

.web-effect-ascii-combo.is-active {
  opacity: 1;
}

.web-effect-ascii-goal {
  color: #92b9c3;
  font-size: 10px;
}

.web-effect-ascii-root[data-goal-reached="true"] .web-effect-ascii-goal {
  color: #ffe187;
}

.web-effect-ascii-progress {
  width: min(250px, 48vw);
  height: 4px;
  overflow: hidden;
  border: 1px solid rgba(125, 211, 252, 0.28);
  border-radius: 999px;
  background: rgba(2, 15, 24, 0.62);
}

.web-effect-ascii-progress-fill {
  width: 0;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #39d6ce, #b9fbff);
  box-shadow: 0 0 12px rgba(87, 231, 224, 0.55);
  transition: width 180ms ease;
}

.web-effect-ascii-root[data-goal-reached="true"] .web-effect-ascii-progress-fill {
  background: linear-gradient(90deg, #ffb84d, #fff2a8);
  box-shadow: 0 0 14px rgba(255, 200, 90, 0.65);
}

.web-effect-ascii-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  pointer-events: auto;
}

.web-effect-ascii-close {
  height: 32px;
  padding: 0 10px;
  border: 1px solid rgba(125, 211, 252, 0.34);
  border-radius: 5px;
  color: #d9fbff;
  background: rgba(2, 18, 29, 0.72);
  font: inherit;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.08em;
  cursor: pointer;
  backdrop-filter: blur(7px);
  transition:
    border-color 140ms ease,
    background 140ms ease;
}

.web-effect-ascii-close:hover {
  color: #ffd9d3;
  border-color: rgba(255, 157, 139, 0.8);
  background: rgba(107, 35, 29, 0.68);
}

.web-effect-ascii-toast {
  position: absolute;
  z-index: 3;
  top: 24%;
  left: 50%;
  max-width: min(86vw, 520px);
  padding: 9px 14px;
  border: 1px solid rgba(137, 241, 238, 0.42);
  border-radius: 6px;
  color: #f4ffff;
  background: rgba(2, 17, 28, 0.86);
  box-shadow:
    0 12px 32px rgba(0, 0, 0, 0.38),
    inset 0 0 24px rgba(58, 210, 208, 0.08);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.03em;
  text-align: center;
  opacity: 0;
  pointer-events: none;
  transform: translate(-50%, 8px);
}

.web-effect-ascii-toast.is-visible {
  animation: we-ascii-toast 1600ms ease both;
}

.web-effect-ascii-hintbar {
  position: absolute;
  z-index: 2;
  bottom: clamp(12px, 2vw, 22px);
  left: 50%;
  max-width: calc(100% - 24px);
  padding: 7px 12px;
  border: 1px solid rgba(125, 211, 252, 0.18);
  border-radius: 999px;
  color: #9ac2cc;
  background: rgba(2, 13, 23, 0.68);
  font-size: 10px;
  letter-spacing: 0.035em;
  text-align: center;
  white-space: nowrap;
  transform: translateX(-50%);
  backdrop-filter: blur(7px);
  pointer-events: none;
}

.web-effect-ascii-root.is-hud-hidden .web-effect-ascii-hud,
.web-effect-ascii-root.is-hud-hidden .web-effect-ascii-hintbar,
.web-effect-ascii-root.is-hud-hidden .web-effect-ascii-toast {
  display: none;
}

.web-effect-ascii-inline .web-effect-ascii-hud {
  padding: 12px;
}

.web-effect-ascii-inline .web-effect-ascii-hud-main {
  gap: 4px;
}

.web-effect-ascii-inline .web-effect-ascii-score {
  font-size: 13px;
}

.web-effect-ascii-inline .web-effect-ascii-progress {
  width: min(150px, 32vw);
}

.web-effect-ascii-inline .web-effect-ascii-close {
  height: 28px;
  padding: 0 8px;
  font-size: 9px;
}

.web-effect-ascii-inline .web-effect-ascii-hintbar {
  bottom: 10px;
  padding: 5px 9px;
  font-size: 9px;
}

.web-effect-ascii-inline .web-effect-ascii-toast {
  top: 20%;
  padding: 7px 10px;
  font-size: 10px;
}

@keyframes we-ascii-fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes we-ascii-toast {
  0% {
    opacity: 0;
    transform: translate(-50%, 8px);
  }
  14%,
  78% {
    opacity: 1;
    transform: translate(-50%, 0);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -6px);
  }
}

@media (max-width: 640px) {
  .web-effect-ascii-hud {
    padding: 10px;
  }

  .web-effect-ascii-actions {
    gap: 5px;
  }

  .web-effect-ascii-close {
    height: 30px;
    padding: 0 8px;
  }

  .web-effect-ascii-hintbar {
    border-radius: 8px;
    white-space: normal;
  }

  .web-effect-ascii-progress {
    width: 150px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .web-effect-ascii-overlay,
  .web-effect-ascii-toast.is-visible {
    animation: none;
  }

  .web-effect-ascii-toast.is-visible {
    opacity: 1;
    transform: translate(-50%, 0);
  }

  .web-effect-ascii-idle-button,
  .web-effect-ascii-button,
  .web-effect-ascii-combo,
  .web-effect-ascii-progress-fill {
    transition: none;
  }
}
`;
