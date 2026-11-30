// Render the 3D plate of a short (no captions) from web/dist-shorts/index.html, frame by frame.
// Captions are added afterwards by Remotion (see /remotion).
//
//   cd web && npm run shorts:build && npm run shorts:render                 # -> renders/plates/power.mp4
//   npm run shorts:render -- --short power --frames 0,55,90 --stills        # PNG stills only (fast checks)
//   npm run shorts:render -- --short one-rule-story --workers 3             # split frames across browsers
//
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = await import('playwright').catch(() => createRequire(import.meta.url)('playwright'));
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const page = path.join(root, 'web', 'dist-shorts', 'index.html');
if (!existsSync(page)) { console.error('Run `npm run shorts:build` in web/ first.'); process.exit(1); }

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const name = opt('--short', 'power');
const only = opt('--frames', null)?.split(',').map(Number);
const stills = args.includes('--stills');
const outDir = path.join(root, 'renders', 'plates');
mkdirSync(outDir, { recursive: true });

const workers = Number(opt('--workers', 1));
const launch = async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const tab = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  tab.on('console', m => { if (m.type() === 'error') console.log('[page]', m.text()); });
  tab.on('pageerror', e => console.log('[page error]', e.message));
  await tab.goto(`${pathToFileURL(page).href}?record&short=${name}`);
  await tab.evaluate(() => window.short.ready);
  return { browser, tab };
};
const first = await launch();
const { duration, fps } = await first.tab.evaluate(() => ({ duration: window.short.duration, fps: window.short.fps }));
const total = Math.round(duration * fps);
const frames = only ?? [...Array(total).keys()];
const dir = stills ? outDir : mkdtempSync(path.join(tmpdir(), `short-${name}-`));

// split the frames into contiguous chunks, one browser per worker
const chunks = Array.from({ length: workers }, (_, w) => frames.map((f, k) => [f, k]).filter((_, k) => Math.floor(k * workers / frames.length) === w));
const t0 = Date.now();
let done = 0;
await Promise.all(chunks.map(async (chunk, w) => {
  const { browser, tab } = w === 0 ? first : await launch();
  for (const [f, k] of chunk) {
    await tab.evaluate(([t, f]) => window.short.renderAt(t, f), [f / fps, f]);
    const file = stills ? path.join(dir, `${name}_${String(f).padStart(4, '0')}.png`) : path.join(dir, `${String(k).padStart(5, '0')}.png`);
    await tab.screenshot({ path: file });
    done++;
    if (done % 30 === 0 || stills) console.log(`${done}/${frames.length} frames  ${((Date.now() - t0) / done / 1000).toFixed(2)}s/frame`);
  }
  await browser.close();
}));

if (!stills) {
  const mp4 = path.join(outDir, `${name}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, '%05d.png'),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
  rmSync(dir, { recursive: true, force: true });
  console.log(`✓ ${path.relative(root, mp4)} (${frames.length} frames, ${duration}s @ ${fps}fps)`);
}
