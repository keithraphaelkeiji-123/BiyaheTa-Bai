// LOST ISLAND: survival needs. Health, hunger, thirst and energy (0..100), how they change every second, eating,
// drinking, resting and falling. Balanced to be forgiving: thirst empties in about 20 minutes of play, hunger in
// about 30. Plain maths (tested in Node).
import { ITEMS } from './items.js';
import { POISON_RATE } from './danger.js';

export const RATES = {
  hunger: 100 / (30 * 60),        // per second
  thirst: 100 / (20 * 60),
  runFactor: 1.6,                 // running makes you hungry and thirsty faster
  energyRun: 2.2, energySwimFast: 1.2, energySwim: 0.25, energyJump: 3,
  energyIdle: 3, energyWalk: 1.2, energyRest: 9,
  healthRegen: 0.3,               // when well fed and watered
  starve: 0.45, dehydrate: 0.65, exhaustedSwim: 2.2,
  fallSafe: 11.5, fallDamage: 7,  // landing faster than this hurts (m/s), per extra m/s
  drink: 25,                      // one sip of fresh water
  cozyHeal: 0.8                   // extra healing while resting by a fire or in a shelter
};
export const START = { health: 100, hunger: 80, thirst: 70, energy: 100 };
export const AFTER_COLLAPSE = { health: 60, hunger: 45, thirst: 45, energy: 60 };

const clamp = v => Math.max(0, Math.min(100, v));
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v) : d);

/** saved: the saved needs; needsRate: how fast hunger and thirst go down (difficulty: 0.6 easy, 1, 1.4 hard) */
export function createSurvival(saved, needsRate = 1) {
  const s = {
    health: num(saved && saved.health, START.health), hunger: num(saved && saved.hunger, START.hunger),
    thirst: num(saved && saved.thirst, START.thirst), energy: num(saved && saved.energy, START.energy),
    poison: Math.max(0, Math.min(60, num(saved && saved.poison, 0))), hurtT: 99, warned: {}, events: [], needsRate
  };

  /** activity: { running, moving, swimming, swimFast, resting, jumped } */
  s.update = function (dt, a) {
    s.events.length = 0;
    const down = s.health <= 0;   // reached zero: he passes out, even if healing would start this very second
    const run = (a.running && a.moving ? RATES.runFactor : 1) * s.needsRate;
    s.hunger = clamp(s.hunger - RATES.hunger * run * dt);
    s.thirst = clamp(s.thirst - RATES.thirst * run * dt);
    // energy: spent by running, swimming and jumping; rest restores it fastest
    let e = 0;
    if (a.swimming) e = a.moving ? -(a.swimFast ? RATES.energySwimFast : RATES.energySwim) : RATES.energyWalk * 0.5;
    else if (a.resting) e = RATES.energyRest * (a.cozy ? 1.5 : 1);   // by the fire or in the shelter: faster
    else if (a.running && a.moving) e = -RATES.energyRun;
    else e = a.moving ? RATES.energyWalk : RATES.energyIdle;
    if (e > 0 && (s.hunger < 15 || s.thirst < 15)) e *= 0.5;     // hard to recover when starving or parched
    s.energy = clamp(s.energy + e * dt - (a.jumped ? RATES.energyJump : 0));
    // health
    s.hurtT += dt;
    let dmg = 0;
    if (s.hunger <= 0) dmg += RATES.starve;
    if (s.thirst <= 0) dmg += RATES.dehydrate;
    if (a.swimming && s.energy <= 0) dmg += RATES.exhaustedSwim;
    if (s.poison > 0) { s.poison = Math.max(0, s.poison - dt); dmg += POISON_RATE; if (s.poison === 0) s.events.push({ type: 'cured' }); }
    if (dmg > 0) s.damage(dmg * dt, 'needs', true);
    else if (s.hunger > 40 && s.thirst > 40 && s.hurtT > 5) s.health = clamp(s.health + RATES.healthRegen * dt);
    if (a.cozy && dmg === 0 && s.hunger > 20 && s.thirst > 20) s.health = clamp(s.health + RATES.cozyHeal * dt);
    // warnings, once each time a need drops past a line
    for (const k of ['hunger', 'thirst', 'energy']) for (const line of [30, 10]) {
      const key = k + line;
      if (s[k] <= line && !s.warned[key]) { s.warned[key] = true; s.events.push({ type: 'warn', need: k, level: line }); }
      if (s[k] > line + 8) s.warned[key] = false;
    }
    if (s.health <= 0 || down) s.events.push({ type: 'collapse' });
    return s;
  };

  s.damage = function (amount, cause, quiet) {
    if (amount <= 0) return;
    s.health = clamp(s.health - amount); s.hurtT = 0;
    if (!quiet || amount > 1) s.events.push({ type: 'hurt', amount, cause });
  };
  /** landing speed in m/s; returns damage done */
  s.fall = function (speed) {
    const d = Math.max(0, speed - RATES.fallSafe) * RATES.fallDamage;
    if (d > 0) s.damage(d, 'fall');
    return d;
  };
  s.eat = function (id) {
    const f = ITEMS[id] && ITEMS[id].food;
    if (!f) return false;
    s.hunger = clamp(s.hunger + f.hunger); s.thirst = clamp(s.thirst + f.thirst);
    if (f.harm) s.damage(f.harm, 'food');   // raw fish
    if (f.heal) s.health = clamp(s.health + f.heal);   // meals from the cooking pot heal
    return true;
  };
  s.drink = function () { s.thirst = clamp(s.thirst + RATES.drink); };
  s.canRun = () => s.energy > 8;
  s.reset = function (v = AFTER_COLLAPSE) { Object.assign(s, { ...v, hurtT: 99, warned: {}, poison: 0 }); };
  s.toJSON = () => ({ health: s.health, hunger: s.hunger, thirst: s.thirst, energy: s.energy, poison: s.poison });
  return s;
}
