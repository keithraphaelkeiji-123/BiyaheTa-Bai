// DRIFT CITY: your progress, kept in the browser (localStorage): money, the cars you own and their colours,
// the car you drive, your best drift, total score and the Drift Challenge level. Bad values are repaired.
import { CARS, STARTER, PAINTS, RIMS } from './cars.js';
import { EVENT_IDS } from './events.js';
import { cleanStreets } from './streets.js';
import { cleanDaily } from './daily.js';
import { PART_IDS, MAX_LEVEL } from './upgrades.js';
export const FINISHES = ['gloss', 'metal', 'matte'], RIM_KINDS = ['five', 'six', 'eight', 'mesh'], KITS = ['stock', 'street', 'race'];
/** window tints: the colour of the glass */
export const TINTS = { dark: '#0b1118', smoke: '#2b323a', blue: '#0d3a78', purple: '#3c1470', gold: '#7a5210', red: '#6a0f1c' };
const KEY = 'driftcity.save';
const isColour = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

export function cleanSave(s) {
  const o = { money: 0, owned: [STARTER], car: STARTER, custom: {}, best: 0, total: 0, challenge: 0, earned: 0, rank: 0, legend: false, lesson: false, events: {}, upgrades: {}, glow: [], spots: {}, cats: [], daily: cleanDaily(null) };
  if (!s || typeof s !== 'object') return o;
  if (Number.isFinite(s.money) && s.money >= 0) o.money = Math.floor(s.money);
  if (Array.isArray(s.owned)) o.owned = [...new Set([STARTER, ...s.owned.filter(id => CARS[id])])];
  if (CARS[s.car] && o.owned.includes(s.car)) o.car = s.car;
  if (s.custom && typeof s.custom === 'object') for (const id of o.owned) {
    const c = s.custom[id]; if (!c) continue;
    o.custom[id] = { paint: isColour(c.paint) ? c.paint : CARS[id].paint, rims: isColour(c.rims) ? c.rims : CARS[id].look.rims, wing: ['gt', 'duck', 'none'].includes(c.wing) ? c.wing : CARS[id].look.wing,
      finish: FINISHES.includes(c.finish) ? c.finish : 'gloss', glow: isColour(c.glow) ? c.glow : '', rim: RIM_KINDS.includes(c.rim) ? c.rim : CARS[id].rim, kit: KITS.includes(c.kit) ? c.kit : 'stock', tint: TINTS[c.tint] ? c.tint : 'dark' };
  }
  for (const k of ['best', 'total', 'challenge', 'earned']) if (Number.isFinite(s[k]) && s[k] >= 0) o[k] = Math.floor(s[k]);
  o.rank = [0, 1, 2, 3, 4].includes(s.rank) ? s.rank : 0; o.legend = s.legend === true; o.lesson = s.lesson === true;
  // events: the best result and best medal (0 gold, 1 silver, 2 bronze, -1 none) of each
  if (s.events && typeof s.events === 'object') for (const id of EVENT_IDS) {
    const e = s.events[id]; if (!e || !Number.isFinite(e.best) || e.best < 0) continue;
    o.events[id] = { best: e.best, medal: [0, 1, 2].includes(e.medal) ? e.medal : -1 };
    if (Number.isFinite(e.lap) && e.lap > 0) o.events[id].lap = e.lap;
  }
  cleanStreets(s, o); o.daily = cleanDaily(s.daily);   // drift zones, speed cameras, lucky cats, today's goals
  // tuning parts (levels 0..3) and under-car neon
  if (s.upgrades && typeof s.upgrades === 'object') for (const id of o.owned) {
    const u = s.upgrades[id]; if (!u || typeof u !== 'object') continue;
    o.upgrades[id] = {}; for (const p of PART_IDS) o.upgrades[id][p] = Number.isFinite(u[p]) ? Math.max(0, Math.min(MAX_LEVEL, Math.floor(u[p]))) : 0;
  }
  if (Array.isArray(s.glow)) o.glow = [...new Set(s.glow.filter(id => o.owned.includes(id)))];
  return o;
}
/** the colours and wing a car is shown with (its own defaults unless you changed them) */
export function lookOf(save, id) {
  const c = save.custom[id] || {}, s = CARS[id];
  return { paint: c.paint || s.paint, rims: c.rims || s.look.rims, wing: c.wing || s.look.wing, tails: s.look.tails, finish: c.finish || 'gloss', glow: save.glow.includes(id) ? c.glow || '' : '', rim: c.rim || s.rim, kit: c.kit || 'stock', tint: c.tint || 'dark' };
}
export function buy(save, id) {
  const s = CARS[id];
  if (!s || save.owned.includes(id)) return false;
  if (save.money < s.price) return false;
  save.money -= s.price; save.owned.push(id); return true;
}
export function loadSave(storage = globalThis.localStorage) { try { return cleanSave(JSON.parse(storage.getItem(KEY))); } catch (e) { return cleanSave(null); } }
export function writeSave(s, storage = globalThis.localStorage) { try { storage.setItem(KEY, JSON.stringify(cleanSave(s))); } catch (e) { /* private mode */ } }
export { PAINTS, RIMS };
