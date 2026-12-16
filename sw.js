/* COLOR PANIC offline service worker (made by colorpanic/tools/build-web.js, do not edit by hand) */
const VERSION = 'colorpanic-f0355925d3a9';
const FILES = [
  "./",
  "css/style.css",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
  "index.html",
  "js/achievements.js",
  "js/audio.js",
  "js/backup.js",
  "js/challenge.js",
  "js/codes.js",
  "js/config.js",
  "js/cosmetics.js",
  "js/daily.js",
  "js/difficulty.js",
  "js/features.js",
  "js/fx.js",
  "js/game.js",
  "js/i18n.js",
  "js/levels.js",
  "js/main.js",
  "js/missions.js",
  "js/powerups.js",
  "js/progress.js",
  "js/records.js",
  "js/rng.js",
  "js/scoring.js",
  "js/share.js",
  "js/stats.js",
  "js/storage.js",
  "js/ui.js",
  "manifest.webmanifest"
];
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
