// LOST ISLAND: settings and the saved game, in the browser's local storage (nothing is sent anywhere).
// Every value read back is checked, so a damaged or edited save can never break the game.

const SETTINGS_KEY = 'lostisland.settings', SAVE_KEY = 'lostisland.save';
// stage 7: three save slots. Slot 1 keeps the old key, so earlier saved games are simply "slot 1".
export const SLOTS = 3;
const slotKey = n => (n === 1 ? SAVE_KEY : SAVE_KEY + '.' + n);
const num = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const bool = (v, d) => (typeof v === 'boolean' ? v : d);

export const QUALITY = {
  low: { name: 'Low', pixelRatio: 0.85, shadows: 0, density: 0.55, grassDensity: 0, grassDistance: 0, oceanSegments: 160, ripples: false, texSize: 256, antialias: false, charCell: 0.017, plantDistance: 150, post: 0 },
  medium: { name: 'Medium', pixelRatio: 1.25, shadows: 1024, density: 0.8, grassDensity: 0.45, grassDistance: 55, oceanSegments: 220, ripples: true, texSize: 512, antialias: false, charCell: 0.0145, plantDistance: 220, post: 1 },
  high: { name: 'High', pixelRatio: 2, shadows: 2048, density: 1, grassDensity: 1, grassDistance: 85, oceanSegments: 300, ripples: true, texSize: 512, antialias: false, charCell: 0.0125, plantDistance: 320, post: 2 }
};

export function cleanSettings(s) {
  s = s && typeof s === 'object' ? s : {};
  return {
    quality: ['auto', 'low', 'medium', 'high'].includes(s.quality) ? s.quality : 'auto',
    sensitivity: num(s.sensitivity, 0.3, 2.5, 1),
    touchSens: num(s.touchSens, 0.3, 2.5, 1),
    invertY: bool(s.invertY, false),
    cameraDistance: num(s.cameraDistance, 2.5, 10, 5.5),
    volume: num(s.volume, 0, 1, 0.8),
    music: num(s.music, 0, 1, 0.5),
    showFps: bool(s.showFps, false),
    hints: bool(s.hints, true),
    effects: bool(s.effects, true),
    view: s.view === 'first' ? 'first' : 'third'   // camera: third person (default) or first person   // camera effects: glow, sun rays, colours (medium and high graphics)
  };
}

const ID = /^[a-z]+-[a-z0-9-]{1,24}$/;
export function cleanSave(s) {
  if (!s || typeof s !== 'object' || s.v !== 1) return null;
  const ids = a => (Array.isArray(a) ? a.filter(x => typeof x === 'string' && ID.test(x)).slice(0, 2000) : []);
  const counts = {};
  for (const k of ['coconut', 'stone', 'driftwood']) counts[k] = Math.round(num(s.counts && s.counts[k], 0, 9999, 0));
  // things taken from the world: id -> play time when it grows back (-1 = never, e.g. journal pages)
  const taken = {};
  if (s.taken && typeof s.taken === 'object' && !Array.isArray(s.taken)) {
    let n = 0;
    for (const k of Object.keys(s.taken)) { if (n++ > 5000) break; const v = s.taken[k]; if (ID.test(k) && typeof v === 'number' && isFinite(v)) taken[k] = v < 0 ? -1 : Math.min(v, 1e8); }
  }
  const stats = {};
  for (const k of ['picked', 'ate', 'drank', 'collapses', 'cooked', 'slept', 'fish', 'crabs', 'pouches', 'boars', 'snakes', 'bites', 'harvests', 'meals']) stats[k] = Math.round(num(s.stats && s.stats[k], 0, 1e7, 0));
  // recipes crafted (unlocks): recipe id -> times
  const crafted = {};
  if (s.crafted && typeof s.crafted === 'object') for (const k of Object.keys(s.crafted).slice(0, 50)) if (/^[a-z]{1,16}$/.test(k)) crafted[k] = Math.round(num(s.crafted[k], 0, 1e6, 0));
  return {
    v: 1,
    x: num(s.x, -250, 250, null), z: num(s.z, -250, 250, null), yaw: num(s.yaw, -100, 100, 0),
    picked: [...new Set(ids(s.picked))], notes: [...new Set(ids(s.notes))], counts,   // stage 1 fields (converted on load)
    taken, stats, crafted,
    built: Array.isArray(s.built) ? s.built.slice(0, 100) : [],   // checked in structures.js
    // stage 4: places discovered, carved stones touched, the ruins door
    found: Array.isArray(s.found) ? [...new Set(s.found.filter(x => typeof x === 'string' && /^[a-z]{1,12}$/.test(x)))].slice(0, 20) : [],
    marks: Array.isArray(s.marks) ? [...new Set(s.marks.filter(x => typeof x === 'string' && /^[a-z]{1,12}$/.test(x)))].slice(0, 10) : [],
    ruinsOpen: s.ruinsOpen === true,
    // stage 5: the clock (hour of the day, day number)
    hour: num(s.hour, 0, 23.999, 8), day: Math.round(num(s.day, 1, 1e6, 1)),
    // stage 6: the story beneath the ruins, the radio, the rescue, and finished island tasks
    story: (() => { const o = {}; for (const k of ['ringSeen', 'beaconOff', 'radioFixed', 'called', 'signalLit', 'rescued', 'endSeen']) o[k] = !!(s.story && s.story[k] === true); return o; })(),
    quests: Array.isArray(s.quests) ? [...new Set(s.quests.filter(x => typeof x === 'string' && /^[a-z]{1,16}$/.test(x)))].slice(0, 30) : [],
    inv: s.inv && typeof s.inv === 'object' ? s.inv : null,      // checked item by item in inventory.js
    surv: s.surv && typeof s.surv === 'object' ? s.surv : null,  // checked in survival.js
    // danger update: the difficulty chosen at NEW GAME (old saves: normal), and a bag left where you passed out (hard)
    difficulty: ['easy', 'normal', 'hard'].includes(s.difficulty) ? s.difficulty : 'normal',
    dropped: s.dropped && typeof s.dropped === 'object' && typeof s.dropped.x === 'number' && isFinite(s.dropped.x) && typeof s.dropped.z === 'number' && isFinite(s.dropped.z) && s.dropped.inv && typeof s.dropped.inv === 'object'
      ? { x: num(s.dropped.x, -250, 250, 0), z: num(s.dropped.z, -250, 250, 0), inv: s.dropped.inv } : null,
    objective: Math.round(num(s.objective, 0, 20, 0)),
    played: num(s.played, 0, 1e8, 0), savedAt: num(s.savedAt, 0, 1e14, 0)
  };
}

// Some pages (private windows, sandboxed frames such as a Claude artifact) block storage: even looking at it throws.
function deviceStorage() { try { const s = globalThis.localStorage; s && s.length; return s || null; } catch (e) { return null; } }

export function createStore(storage = deviceStorage()) {
  let settings = cleanSettings(null), slot = 1;
  const read = k => { try { const t = storage && storage.getItem(k); return t ? JSON.parse(t) : null; } catch (e) { return null; } };
  const write = (k, v) => { try { storage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  settings = cleanSettings(read(SETTINGS_KEY));
  return {
    settings: {
      get: () => settings,
      set(patch) { settings = cleanSettings({ ...settings, ...patch }); write(SETTINGS_KEY, settings); return settings; }
    },
    /** which slot saving goes to (1..3) */
    get slot() { return slot; },
    setSlot(n) { slot = Math.max(1, Math.min(SLOTS, Math.round(n) || 1)); },
    loadGame: (n = slot) => cleanSave(read(slotKey(n))),
    saveGame: data => write(slotKey(slot), { ...data, v: 1, savedAt: Date.now() }),
    hasSave: (n) => (n ? !!cleanSave(read(slotKey(n))) : [1, 2, 3].some(k => !!cleanSave(read(slotKey(k))))),
    /** a short summary of every slot, for the LOAD screen: null for an empty slot */
    slots() { return Array.from({ length: SLOTS }, (_, i) => { const g = cleanSave(read(slotKey(i + 1))); return g ? { slot: i + 1, difficulty: g.difficulty, day: g.day, objective: g.objective, played: g.played, savedAt: g.savedAt, rescued: g.story.rescued, found: g.found.length } : null; }); },
    /** the slot saved most recently (for CONTINUE), or 0 */
    latest() { let best = 0, t = -1; this.slots().forEach(s => { if (s && s.savedAt > t) { t = s.savedAt; best = s.slot; } }); return best; },
    canSave: () => { try { storage.setItem('li.probe', '1'); storage.removeItem('li.probe'); return true; } catch (e) { return false; } },
    deleteSave(n = slot) { try { storage.removeItem(slotKey(n)); } catch (e) { /* ignore */ } }
  };
}

/** Picks the graphics level: phones get Medium, computers High, unless the player chose one. */
export function pickQuality(choice, env = {}) {
  if (choice !== 'auto' && QUALITY[choice]) return choice;
  const mobile = env.mobile ?? (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches);
  const cores = env.cores ?? (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4);
  if (mobile) return cores >= 8 ? 'medium' : 'low';
  return cores >= 4 ? 'high' : 'medium';
}
