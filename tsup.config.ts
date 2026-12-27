import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'tsup';

const root = import.meta.dirname;
const effectsDir = resolve(root, 'src/effects');

const effectEntries = Object.fromEntries(
  readdirSync(effectsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => existsSync(resolve(effectsDir, name, 'index.ts')))
    .map((name) => [`effects/${name}`, resolve(effectsDir, name, 'index.ts')]),
);

export default defineConfig({
  entry: {
    index: resolve(root, 'src/index.ts'),
    vanilla: resolve(root, 'src/adapters/vanilla/index.ts'),
    react: resolve(root, 'src/adapters/react/index.tsx'),
    vue: resolve(root, 'src/adapters/vue/index.ts'),
    ...effectEntries,
  },
  format: ['esm', 'cjs'],
  target: 'es2022',
  platform: 'browser',
  dts: true,
  sourcemap: true,
  clean: true,
  splitting: true,
  treeshake: true,
  external: ['react', 'react/jsx-runtime', 'vue'],
});

