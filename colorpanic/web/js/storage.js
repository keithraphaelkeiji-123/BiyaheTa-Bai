/* COLOR PANIC: saving. The only file that touches localStorage. Everything is one JSON object with a version,
   merged over defaults so old saves keep working after updates. Every access is wrapped in try/catch. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const KEY = 'colorpanic.save', VERSION = 1;

  const DEFAULTS = () => ({
    v: VERSION,
    settings: { sfx: 0.8, music: true, musicVol: 0.5, vibrate: true, symbols: false, reducedMotion: false },
    stats: { games: 0, totalScore: 0, bestScore: 0, totalCorrect: 0, bestStreak: 0, bestDaily: 0, dailyStars: 0, missionStars: 0, playSeconds: 0 },
    daily: { key: '', best: 0, played: false, rewarded: false },
    cosmetics: { theme: 'midnight', tiles: 'neon', particles: 'sparks', sounds: 'arcade', seen: [] },
    missions: { key: '', list: [], seen: '' },
    days: [],
    seenMech: [],
    styleNew: false,
    firstRun: true
  });

  function merge(base, saved) {
    if (!saved || typeof saved !== 'object') return base;
    for (const k in base) {
      if (!(k in saved)) continue;
      if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) base[k] = merge(base[k], saved[k]);
      else if (typeof saved[k] === typeof base[k]) base[k] = saved[k];
    }
    return base;
  }

  CP.Storage = {
    data: DEFAULTS(),
    available: true,
    load() {
      try { const raw = root.localStorage && root.localStorage.getItem(KEY); this.data = merge(DEFAULTS(), raw ? JSON.parse(raw) : null); }
      catch (e) { this.available = false; this.data = DEFAULTS(); }
      return this.data;
    },
    save() {
      try { root.localStorage.setItem(KEY, JSON.stringify(this.data)); return true; } catch (e) { this.available = false; return false; }
    },
    reset() { this.data = DEFAULTS(); this.data.firstRun = false; this.save(); return this.data; },
    defaults: DEFAULTS
  };
})(typeof window !== 'undefined' ? window : globalThis);
