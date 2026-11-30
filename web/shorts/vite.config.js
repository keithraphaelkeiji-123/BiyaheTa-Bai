import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Shorts renderer: `npm run shorts` (dev) / `npm run shorts:build` -> web/dist-shorts/index.html (single file)
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [viteSingleFile()],
  build: { outDir: '../dist-shorts', emptyOutDir: true, assetsInlineLimit: 1e9, chunkSizeWarningLimit: 1e5 },
  // the repo root is allowed so shots can import story timing files from /stories
  server: { host: true, port: 5174, fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] } },
});
