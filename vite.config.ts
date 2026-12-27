import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  appType: 'mpa',
  root: fromRoot('./examples'),
  plugins: [react(), vue()],
  resolve: {
    alias: [
      { find: /^web-effect$/, replacement: fromRoot('./src/index.ts') },
      { find: /^web-effect\/core$/, replacement: fromRoot('./src/core/index.ts') },
      { find: /^web-effect\/vanilla$/, replacement: fromRoot('./src/adapters/vanilla/index.ts') },
      { find: /^web-effect\/react$/, replacement: fromRoot('./src/adapters/react/index.tsx') },
      { find: /^web-effect\/vue$/, replacement: fromRoot('./src/adapters/vue/index.ts') },
      {
        find: /^web-effect\/effects\/(.+)$/,
        replacement: fromRoot('./src/effects/$1/index.ts'),
      },
    ],
  },
  server: {
    fs: {
      allow: [fromRoot('.')],
    },
  },
  build: {
    outDir: fromRoot('./dist-examples'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        overview: fromRoot('./examples/index.html'),
        vanilla: fromRoot('./examples/vanilla/index.html'),
        react: fromRoot('./examples/react/index.html'),
        vue: fromRoot('./examples/vue/index.html'),
        demoSnow: fromRoot('./examples/demo/snow/index.html'),
        demoPixelReef: fromRoot('./examples/demo/pixel-reef/index.html'),
        demoInk: fromRoot('./examples/demo/ink/index.html'),
        demoRipple: fromRoot('./examples/demo/ripple/index.html'),
        demoHalftone: fromRoot('./examples/demo/halftone/index.html'),
        demoKaleidoscope: fromRoot('./examples/demo/kaleidoscope/index.html'),
        demoFerrofield: fromRoot('./examples/demo/ferrofield/index.html'),
        demoPendulum: fromRoot('./examples/demo/pendulum/index.html'),
      },
    },
  },
});

