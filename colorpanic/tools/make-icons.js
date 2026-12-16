/* COLOR PANIC: draws the app icon, splash logo and Play Store graphics as PNG files.
   Run from the repository root:   node colorpanic/tools/make-icons.js
   Needs the npm package "playwright" with Chromium. Writes into colorpanic/android/... and colorpanic/store/graphics. */
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const RES = path.join(ROOT, 'android/app/src/main/res');
const STORE = path.join(ROOT, 'store/graphics');

// Icon concept: four neon tiles (2x2) on a deep purple background; the red one is being tapped (white ring + spark).
function tilesSVG(size, opts = {}) {
  const pad = opts.pad != null ? opts.pad : 0.2, s = size * (1 - pad * 2), g = s * 0.08, t = (s - g) / 2, o = size * pad;
  const cols = ['#ff3b5c', '#3d7bff', '#2fe08a', '#ffd93b'];
  let out = '';
  cols.forEach((c, i) => {
    const x = o + (i % 2) * (t + g), y = o + Math.floor(i / 2) * (t + g), r = t * 0.24;
    out += `<rect x="${x}" y="${y}" width="${t}" height="${t}" rx="${r}" fill="${c}" filter="url(#glow)"/>`;
    out += `<rect x="${x + t * 0.1}" y="${y + t * 0.07}" width="${t * 0.8}" height="${t * 0.12}" rx="${t * 0.06}" fill="#fff" opacity=".28"/>`;
  });
  const cx = o + t / 2, cy = o + t / 2;
  out += `<circle cx="${cx}" cy="${cy}" r="${t * 0.3}" fill="none" stroke="#fff" stroke-width="${t * 0.08}"/>`;
  out += `<circle cx="${cx}" cy="${cy}" r="${t * 0.1}" fill="#fff"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <defs><filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${size * 0.02}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <radialGradient id="bg" cx="50%" cy="30%" r="80%"><stop offset="0" stop-color="#2a1a55"/><stop offset="1" stop-color="#07060f"/></radialGradient></defs>
    ${opts.bg ? `<rect width="${size}" height="${size}" rx="${opts.round ? size * 0.22 : 0}" fill="url(#bg)"/>` : ''}
    ${out}</svg>`;
}
const bgSVG = size => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><defs><radialGradient id="bg" cx="50%" cy="30%" r="80%"><stop offset="0" stop-color="#2a1a55"/><stop offset="1" stop-color="#07060f"/></radialGradient></defs><rect width="${size}" height="${size}" fill="url(#bg)"/></svg>`;

const LOGO_HTML = (w, h, big) => `<!doctype html><html><head><style>
  html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;font-family:"Segoe UI",Roboto,Arial,sans-serif}
  body{background:${big ? 'radial-gradient(120% 90% at 30% 0%,#3a1f78,#07060f 70%)' : 'transparent'};display:flex;align-items:center;justify-content:${big ? 'space-between' : 'center'};padding:0 ${big ? 70 : 0}px;box-sizing:border-box}
  .logo{display:flex;flex-direction:column;line-height:.86;font-weight:900;font-style:italic;transform:rotate(-4deg)}
  .w{display:flex;font-size:${big ? 118 : 84}px}
  .w span{text-shadow:0 0 18px currentColor,0 6px 0 rgba(0,0,0,.55)}
  .tag{color:#d8d2ff;font-weight:800;font-size:25px;margin-top:22px;white-space:nowrap}
</style></head><body><div><div class="logo">${
  [['C', 'O', 'L', 'O', 'R'], ['P', 'A', 'N', 'I', 'C']].map((wd, a) => '<div class="w">' + wd.map((c, i) =>
    `<span style="color:${['#ff3b5c', '#ffd93b', '#2fe08a', '#22e3f2', '#3d7bff', '#a45cff', '#ff4fd1', '#ff8a2b', '#ffd93b', '#ff3b5c'][a * 5 + i]}">${c}</span>`).join('') + '</div>').join('')
}</div>${big ? '<div class="tag">Tap the right color. Before it\'s too late.</div>' : ''}</div>${big ? tilesSVG(380, { pad: 0.08 }) : ''}</body></html>`;

async function render(page, html, w, h, file, transparent) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(html);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, omitBackground: !!transparent, clip: { x: 0, y: 0, width: w, height: h } });
  console.log('wrote', path.relative(ROOT, file));
}
const wrap = (svg, w, h) => `<!doctype html><html><body style="margin:0;width:${w}px;height:${h}px;overflow:hidden;background:transparent">${svg}</body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  // legacy launcher icons (Android 7.x) and adaptive icon layers (Android 8+). Adaptive layers are 108dp.
  const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, k] of Object.entries(dens)) {
    const legacy = Math.round(48 * k), layer = Math.round(108 * k);
    await render(page, wrap(tilesSVG(legacy, { bg: true, round: true, pad: 0.17 }), legacy, legacy), legacy, legacy, `${RES}/mipmap-${d}/ic_launcher.png`, true);
    await render(page, wrap(tilesSVG(layer, { pad: 0.3 }), layer, layer), layer, layer, `${RES}/mipmap-${d}/ic_launcher_foreground.png`, true);
    await render(page, wrap(bgSVG(layer), layer, layer), layer, layer, `${RES}/mipmap-${d}/ic_launcher_background.png`, false);
  }
  // splash logo (drawn centered on the dark splash background)
  await render(page, LOGO_HTML(600, 360, false), 600, 360, `${RES}/drawable-nodpi/splash_logo.png`, true);
  // web app (home-screen) icons: normal and "maskable" (Android crops these to a circle or squircle)
  const WEBI = path.join(ROOT, 'web/icons');
  await render(page, wrap(tilesSVG(192, { bg: true, round: true, pad: 0.17 }), 192, 192), 192, 192, `${WEBI}/icon-192.png`, true);
  await render(page, wrap(tilesSVG(512, { bg: true, round: true, pad: 0.17 }), 512, 512), 512, 512, `${WEBI}/icon-512.png`, true);
  await render(page, wrap(tilesSVG(512, { bg: true, pad: 0.26 }), 512, 512), 512, 512, `${WEBI}/maskable-512.png`, false);
  await render(page, wrap(tilesSVG(180, { bg: true, pad: 0.17 }), 180, 180), 180, 180, `${WEBI}/apple-touch-icon.png`, false);
  // Play Store: 512x512 icon (no transparency allowed) and 1024x500 feature graphic
  await render(page, wrap(tilesSVG(512, { bg: true, pad: 0.17 }), 512, 512), 512, 512, `${STORE}/play-icon-512.png`, false);
  await render(page, LOGO_HTML(1024, 500, true), 1024, 500, `${STORE}/feature-graphic-1024x500.png`, false);
  await browser.close();
})();
