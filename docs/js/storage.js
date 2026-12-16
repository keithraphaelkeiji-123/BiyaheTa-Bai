/* COLOR PANIC: saving. The only file that touches localStorage. Everything is one JSON object with a version,
   merged over defaults so old saves keep working after updates. Every access is wrapped in try/catch. */
(function (root) {
  'use strict';
  const CP = root.CP = root.CP || {};
  const KEY = 'colorpanic.save', VERSION = 1;

  const DEFAULTS = () => ({
    v: VERSION,
    settings: { sfx: 0.8, music: true, musicVol: 0.5, vibrate: true, symbols: false, reducedMotion: false, tutorial: true, ghost: true, lowGfx: false,
      lang: 'auto', largeText: false, leftHand: false, popups: true },
    stats: { games: 0, totalScore: 0, bestScore: 0, totalCorrect: 0, bestStreak: 0, bestDaily: 0, dailyStars: 0, missionStars: 0, playSeconds: 0,
      sessions: 0, xp: 0, level: 1, bestEndless: 0, bestRush: 0, bestMystery: 0, bestMysteryCorrect: 0, endlessGames: 0, rushGames: 0,
      mysteryGames: 0, codeRuns: 0, bossesBeaten: 0, perfects: 0, ghostsBeaten: 0, powerupsUsed: 0, weeklyTrophies: 0, achievements: 0 },
    daily: { key: '', best: 0, played: false, rewarded: false },
    cosmetics: { theme: 'midnight', tiles: 'neon', particles: 'sparks', sounds: 'arcade', seen: [] },
    missions: { key: '', list: [], seen: '' },
    weekly: { key: '', list: [], seen: '' },
    achievements: [],          // ids of unlocked achievements
    achNew: false,             // a new achievement not seen in the Trophy Room yet
    power: { freeze: 1, chance: 1, hint: 1 },   // power-ups held (one of each to learn with)
    scores: { normal: [], endless: [], rush: [], mystery: [], daily: [] },   // local records, top 10 per mode
    ghosts: {},                // best-run timelines per mode
    codes: {},                 // challenge codes played: { CODE: { best, friend, at } }
    seenTips: [],              // one-time explanations already shown (modes, boss, power-ups)
    worldNew: false,           // a newly unlocked world not seen in the Worlds screen yet
    myCode: '',                // the last challenge code you created
    allUnlocked: false,        // every feature open (experienced players); see features.js
    featuresSeen: [],          // features already announced as "NEW"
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
    // weekly goals: same shape as missions
    const wtypes = CP.Weekly ? Object.keys(CP.Weekly.TEMPLATES) : [];
    const wl = Array.isArray(d.weekly.list) ? d.weekly.list : [];
    const wgood = wl.filter(m => m && wtypes.includes(m.type) && typeof m.goal === 'number' && m.goal >= 1 && m.goal <= 1e6 && typeof m.prog === 'number' && typeof m.done === 'boolean')
      .map(m => ({ type: m.type, goal: Math.round(m.goal), prog: Math.round(num(m.prog, m.goal)), done: m.done }));
    d.weekly.list = wgood.length === 3 ? wgood : [];
    if (!DAY.test(d.weekly.key)) d.weekly.key = '';
    const achIds = CP.ACHIEVEMENTS ? CP.ACHIEVEMENTS.map(x => x.id) : [];
    d.achievements = idList(d.achievements, x => achIds.includes(x), 50).filter((x, i, a) => a.indexOf(x) === i);
    for (const k of ['freeze', 'chance', 'hint']) d.power[k] = Math.round(num(d.power[k], (CP.TUNE && CP.TUNE.powerCap) || 5));
    for (const k in d.power) if (!['freeze', 'chance', 'hint'].includes(k)) delete d.power[k];
    // records: top 10 lists of { s: score, c: correct, t: time, k: date }
    for (const mode of ['normal', 'endless', 'rush', 'mystery', 'daily']) {
      const list = Array.isArray(d.scores[mode]) ? d.scores[mode] : [];
      d.scores[mode] = list.filter(e => e && typeof e.s === 'number' && e.s > 0).slice(0, 10)
        .map(e => ({ s: Math.round(num(e.s, 1e9)), c: Math.round(num(e.c, 1e6)), t: num(e.t, 1e14), k: DAY.test(e.k) ? e.k : '' }));
    }
    for (const k in d.scores) if (!['normal', 'endless', 'rush', 'mystery', 'daily'].includes(k)) delete d.scores[k];
    // ghosts: { mode: { score, pts: [[seconds, score], ...] } }
    const gh = {};
    for (const mode of ['normal', 'endless', 'rush', 'mystery']) {
      const g = d.ghosts && d.ghosts[mode];
      if (g && typeof g.score === 'number' && Array.isArray(g.pts)) {
        const pts = g.pts.filter(p => Array.isArray(p) && p.length === 2 && typeof p[0] === 'number' && typeof p[1] === 'number').slice(0, 600)
          .map(p => [num(p[0], 1e5), Math.round(num(p[1], 1e9))]);
        if (pts.length) gh[mode] = { score: Math.round(num(g.score, 1e9)), pts };
      }
    }
    d.ghosts = gh;
    // challenge codes
    const codes = {};
    for (const k in (d.codes || {})) {
      const e = d.codes[k];
      if (CP.Codes && CP.Codes.valid(k) && e && typeof e === 'object') codes[k] = { best: Math.round(num(e.best, 1e9)), friend: typeof e.friend === 'number' ? Math.round(num(e.friend, 1e9)) : null, at: num(e.at, 1e14) };
    }
    // keep the 100 most recent (a pasted backup code could otherwise carry thousands)
    const keep = Object.keys(codes).sort((a, b) => codes[b].at - codes[a].at).slice(0, 100);
    d.codes = {}; keep.forEach(k => { d.codes[k] = codes[k]; });
    d.seenTips = idList(d.seenTips, x => /^[a-z]{1,12}$/.test(x), 30);
    if (!(CP.Codes && CP.Codes.valid(d.myCode))) d.myCode = '';
    if (!['auto', 'en', 'fil', 'ceb'].includes(d.settings.lang)) d.settings.lang = 'auto';
    d.featuresSeen = idList(d.featuresSeen, x => !CP.FEATURES || Object.prototype.hasOwnProperty.call(CP.FEATURES, x), 30).filter((x, i, a) => a.indexOf(x) === i);
    d.stats.level = CP.Levels ? CP.Levels.level(d.stats.xp) : 1;
    return d;
  }

  CP.Storage = {
    clean,
    /** Turns any parsed object (a save, or a pasted backup code) into a complete, cleaned save. */
    fromObject(saved) {
      const d = merge(DEFAULTS(), saved);
      // these two have free-form keys (modes, codes), so merge() cannot copy them; clean() checks them instead
      if (saved && saved.ghosts && typeof saved.ghosts === 'object') d.ghosts = saved.ghosts;
      if (saved && saved.codes && typeof saved.codes === 'object') d.codes = saved.codes;
      return clean(d);
    },
    data: DEFAULTS(),
    available: true,
    load() {
      try { const raw = root.localStorage && root.localStorage.getItem(KEY); const saved = raw ? JSON.parse(raw) : null;
        this.data = this.fromObject(saved); }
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
