import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` makes ONE self-contained dist/index.html (code + models inlined)
// so it can be shared as a single page/file.
export default defineConfig({
  plugins: [viteSingleFile()],
  build: { assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 5000 },
  server: { host: true, port: 5173 },
});
