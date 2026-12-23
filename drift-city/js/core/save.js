// DRIFT CITY: your progress, kept in the browser (localStorage): money, the cars you own and their colours,
// the car you drive, your best drift, total score and the Drift Challenge level. Bad values are repaired.
import { CARS, STARTER, PAINTS, RIMS } from './cars.js';
const KEY = 'driftcity.save';
const isColour = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

export function cleanSave(s) {
  const o = { money: 0, owned: [STARTER], car: STARTER, custom: {}, best: 0, total: 0, challenge: 0 };
  if (!s || typeof s !== 'object') return o;
  if (Number.isFinite(s.money) && s.money >= 0) o.money = Math.floor(s.money);
  if (Array.isArray(s.owned)) o.owned = [...new Set([STARTER, ...s.owned.filter(id => CARS[id])])];
  if (CARS[s.car] && o.owned.includes(s.car)) o.car = s.car;
  if (s.custom && typeof s.custom === 'object') for (const id of o.owned) {
    const c = s.custom[id]; if (!c) continue;
    o.custom[id] = { paint: isColour(c.paint) ? c.paint : CARS[id].paint, rims: isColour(c.rims) ? c.rims : CARS[id].look.rims, wing: ['gt', 'duck', 'none'].includes(c.wing) ? c.wing : CARS[id].look.wing };
  }
  for (const k of ['best', 'total', 'challenge']) if (Number.isFinite(s[k]) && s[k] >= 0) o[k] = Math.floor(s[k]);
  return o;
}
/** the colours and wing a car is shown with (its own defaults unless you changed them) */
export function lookOf(save, id) {
  const c = save.custom[id] || {}, s = CARS[id];
  return { paint: c.paint || s.paint, rims: c.rims || s.look.rims, wing: c.wing || s.look.wing, tails: s.look.tails };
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
