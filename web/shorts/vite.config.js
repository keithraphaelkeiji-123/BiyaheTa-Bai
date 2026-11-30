import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Shorts renderer: `npm run shorts` (dev) / `npm run shorts:build` -> web/dist-shorts/index.html (single file)
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [viteSingleFile()],
  build: { outDir: '../dist-shorts', emptyOutDir: true, assetsInlineLimit: 1e9, chunkSizeWarningLimit: 1e5 },
  server: { host: true, port: 5174 },
});
