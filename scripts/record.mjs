// Render animations from the built player (web/dist/index.html) into MP4 + GIF files.
//
//   cd web && npm run build && npm run record                # every animation
//   npm run record -- walk dance                             # only these
//   npm run record -- --loops 3 --size 1080x1920 wave         # vertical, 3 loops
//
// Output: renders/<name>.mp4 and renders/<name>.gif (frame-exact, 30 fps).
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Playwright: use the project's copy if installed, else a global one (NODE_PATH).
const { chromium } = await import('playwright').catch(() => createRequire(import.meta.url)('playwright'));

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const page = path.join(root, 'web', 'dist', 'index.html');
if (!existsSync(page)) { console.error('Run `npm run build` in web/ first.'); process.exit(1); }

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args.splice(i, 2)[1]; };
const fps = Number(opt('--fps', 30));
const loops = Number(opt('--loops', 2));
const [W, H] = opt('--size', '720x720').split('x').map(Number);
const outDir = path.join(root, 'renders');
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const tab = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await tab.goto(pathToFileURL(page).href);
await tab.evaluate(() => window.player.ready);
await tab.evaluate(() => window.player.hideUI());
const all = await tab.evaluate(() => window.player.animations);
const wanted = args.length ? all.filter(a => args.includes(a.name)) : all;

for (const { name, duration } of wanted) {
  const frames = mkdtempSync(path.join(tmpdir(), `frames-${name}-`));
  const n = Math.round(duration * loops * fps);
  await tab.evaluate(n => window.player.play(n), name);
  for (let i = 0; i < n; i++) {
    await tab.evaluate(t => window.player.renderAt(t), i / fps);
    await tab.screenshot({ path: path.join(frames, `${String(i).padStart(5, '0')}.png`) });
  }
  const mp4 = path.join(outDir, `${name}.mp4`);
  const gif = path.join(outDir, `${name}.gif`);
  const input = ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(frames, '%05d.png')];
  execFileSync('ffmpeg', [...input, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', mp4]);
  execFileSync('ffmpeg', [...input, '-vf',
    'fps=20,scale=480:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse', gif]);
  rmSync(frames, { recursive: true, force: true });
  console.log(`✓ ${name}: ${path.relative(root, mp4)}, ${path.relative(root, gif)} (${n} frames)`);
}
await browser.close();
