// Composite captions over a 3D plate and export the final short.
//
//   npm run render              -> ../renders/shorts/power.mp4
//   npm run render -- power     (any composition id from src/Root.tsx)
//
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import './sync-plates.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const id = process.argv[2] ?? 'power';
if (!existsSync(path.join(here, 'public', 'plates', `${id}.mp4`))) {
  console.error(`No plate for "${id}". Render it first: cd web && npm run shorts:build && npm run shorts:render`);
  process.exit(1);
}

// Use a local Chrome headless shell when one is installed (e.g. in the cloud container, where
// Remotion cannot download its own); otherwise Remotion downloads one on first run.
const LOCAL = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const browserExecutable = process.env.REMOTION_BROWSER ?? (existsSync(LOCAL) ? LOCAL : null);

const serveUrl = await bundle({ entryPoint: path.join(here, 'src', 'index.ts') });
const composition = await selectComposition({ serveUrl, id, browserExecutable });
const out = path.join(here, '..', 'renders', 'shorts', `${id}.mp4`);
mkdirSync(path.dirname(out), { recursive: true });
let last = -1;
await renderMedia({
  composition, serveUrl, browserExecutable,
  codec: 'h264', crf: 16, pixelFormat: 'yuv420p', x264Preset: 'slow',
  outputLocation: out,
  onProgress: ({ progress }) => {
    const p = Math.floor(progress * 10);
    if (p !== last) { last = p; console.log(`${p * 10}%`); }
  },
});
console.log(`✓ ${path.relative(path.join(here, '..'), out)}`);
