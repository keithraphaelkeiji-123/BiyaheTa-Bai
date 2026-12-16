/* COLOR PANIC: builds the free WEB version (an installable, offline web app) into the repository's /docs folder,
   which GitHub Pages publishes at https://<user>.github.io/<repo>/.
   Run from the repository root:   node colorpanic/tools/build-web.js     (no packages needed)
   Run it again after every change in colorpanic/web (a test fails if /docs is out of date).

   What it adds on top of colorpanic/web:
   - manifest.webmanifest   name, icons, portrait, colours: lets phones "Add to home screen" / "Install app"
   - sw.js                  service worker: stores every game file so the game also works offline
   - a <link> to the manifest and the home-screen icon in index.html
   - worker-src / manifest-src in the Content-Security-Policy (still no network access for the game itself)
   - .nojekyll              tells GitHub Pages to serve the files exactly as they are */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const WEB = path.resolve(__dirname, '../web');

function listFiles(dir, base) {
  let out = [];
  for (const name of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, name), rel = path.posix.join(base, name);
    if (fs.statSync(full).isDirectory()) out = out.concat(listFiles(full, rel));
    else out.push(rel);
  }
  return out;
}

// returns { 'relative/path': Buffer|string } for the whole web build
function buildFiles() {
  const files = {};
  for (const rel of listFiles(WEB, '')) files[rel] = fs.readFileSync(path.join(WEB, rel));
  let html = files['index.html'].toString('utf8');
  html = html.replace(/(<meta http-equiv="Content-Security-Policy" content="[^"]*?)(">)/,
    (m, a, b) => a.replace("form-action 'none'", "form-action 'none'; worker-src 'self'; manifest-src 'self'") + b);
  html = html.replace('<meta name="theme-color" content="#07060f">',
    '<meta name="theme-color" content="#07060f">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icons/icon-192.png">\n<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="description" content="Tap the right color before time runs out. A fast, offline color-reaction arcade game.">');
  files['index.html'] = html;
  files['manifest.webmanifest'] = JSON.stringify({
    name: 'Color Panic', short_name: 'Color Panic', description: 'Tap the right color before time runs out.',
    start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
    background_color: '#07060f', theme_color: '#07060f', lang: 'en', categories: ['games'],
    icons: [
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ]
  }, null, 2) + '\n';
  // the service worker caches every file; its version is a hash of the files, so an update replaces the cache
  const list = ['./'].concat(Object.keys(files).sort());
  const hash = crypto.createHash('sha256');
  for (const k of Object.keys(files).sort()) { hash.update(k); hash.update(files[k]); }
  const version = 'colorpanic-' + hash.digest('hex').slice(0, 12);
  files['sw.js'] = `/* COLOR PANIC offline service worker (made by colorpanic/tools/build-web.js, do not edit by hand) */
const VERSION = '${version}';
const FILES = ${JSON.stringify(list, null, 2)};
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// cache first: the game works with no connection; only this site's own files are handled
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});
`;
  files['.nojekyll'] = '';
  return files;
}

function build(outDir) {
  const files = buildFiles();
  fs.rmSync(outDir, { recursive: true, force: true });
  for (const rel in files) {
    const full = path.join(outDir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, files[rel]);
  }
  return Object.keys(files).length;
}

module.exports = { buildFiles, build };

if (require.main === module) {
  const out = path.resolve(__dirname, '../../docs');
  const n = build(out);
  console.log('wrote ' + n + ' files to ' + path.relative(process.cwd(), out) + '/  (GitHub Pages: branch claude/color-panic, folder /docs)');
}
