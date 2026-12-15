/* COLOR PANIC: saving. The only file that touches localStorage. Everything is one JSON object with a version,
   merged over defaults so old saves keep working after updates. Every access is wrapped in try/catch. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const KEY = 'colorpanic.save', VERSION = 1;

  const DEFAULTS = () => ({
    v: VERSION,
    settings: { sfx: 0.8, music: true, musicVol: 0.5, vibrate: true, symbols: false, reducedMotion: false, tutorial: true },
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

  // Defence in depth: a save is only data on this phone, but it could be corrupted or edited by hand.
  // Every value is forced back into its expected shape before the game uses it.
  const num = (v, max) => (typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(max, v)) : 0);
  const idList = (arr, ok, max) => (Array.isArray(arr) ? arr.filter(x => typeof x === 'string' && ok(x)) : []).slice(-max);
  const DAY = /^\d{4}-\d{2}-\d{2}$/, ID = /^[a-z]{1,12}(:[a-z]{1,12})?$/;
  function clean(d) {
    for (const k in d.stats) d.stats[k] = Math.round(num(d.stats[k], 1e9));
    d.settings.sfx = num(d.settings.sfx, 1); d.settings.musicVol = num(d.settings.musicVol, 1);
    d.daily.best = Math.round(num(d.daily.best, 1e9));
    if (!DAY.test(d.daily.key)) d.daily.key = '';
    d.days = idList(d.days, x => DAY.test(x), 60);
    const mechs = CP.MECH_ORDER || [];
    d.seenMech = idList(d.seenMech, x => mechs.includes(x), 20);
    d.cosmetics.seen = idList(d.cosmetics.seen, x => ID.test(x), 100);
    for (const k of ['theme', 'tiles', 'particles', 'sounds']) if (!ID.test(d.cosmetics[k])) d.cosmetics[k] = DEFAULTS().cosmetics[k];
    const types = CP.Missions ? Object.keys(CP.Missions.TEMPLATES) : [];
    const list = Array.isArray(d.missions.list) ? d.missions.list : [];
    const good = list.filter(m => m && types.includes(m.type) && (m.type !== 'rule' || mechs.includes(m.mech)) &&
      typeof m.goal === 'number' && m.goal >= 1 && m.goal <= 1e6 && typeof m.prog === 'number' && typeof m.done === 'boolean')
      .map(m => ({ type: m.type, mech: m.type === 'rule' ? m.mech : undefined, goal: Math.round(m.goal), prog: Math.round(num(m.prog, m.goal)), done: m.done }));
    d.missions.list = good.length === 3 ? good : [];   // an empty list makes the game build today's missions again
    if (!DAY.test(d.missions.key)) d.missions.key = '';
    return d;
  }

  CP.Storage = {
    clean,
    data: DEFAULTS(),
    available: true,
    load() {
      try { const raw = root.localStorage && root.localStorage.getItem(KEY); this.data = clean(merge(DEFAULTS(), raw ? JSON.parse(raw) : null)); }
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
