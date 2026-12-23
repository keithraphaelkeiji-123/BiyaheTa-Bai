// DRIFT CITY: tuning parts (no graphics, tested in Node). Each part has three levels and really changes the
// numbers the physics uses. Better cars need dearer parts.
import { CARS, STARTER } from './cars.js';

export const PARTS = {
  engine: { name: 'Engine', desc: 'More torque: quicker, and easier to spin the tyres', base: 3000 },
  tyres: { name: 'Tyres', desc: 'More grip in every corner, dry or wet', base: 2500 },
  brakes: { name: 'Brakes', desc: 'Shorter stops', base: 1500 },
  weight: { name: 'Weight', desc: 'A lighter car does everything better', base: 3500 },
  steering: { name: 'Drift kit', desc: 'The front wheels turn further: catch bigger slides', base: 2000 },
  nitro: { name: 'Nitro', desc: 'A boost button (Shift). Drifting refills the bottle', base: 5000 }
};
export const PART_IDS = Object.keys(PARTS), MAX_LEVEL = 3;
export const GLOW_PRICE = 4000;
export const GLOWS = ['#ff3fa4', '#20d8ff', '#7a5bff', '#2bff9a', '#ffcf3a', '#ff4a2a'];

export const levelsOf = (save, id) => ({ engine: 0, tyres: 0, brakes: 0, weight: 0, steering: 0, nitro: 0, ...((save.upgrades || {})[id] || {}) });

/** what the next level of a part costs for this car, or null if it is at the top */
export function partPrice(id, part, level) {
  if (level >= MAX_LEVEL) return null;
  const k = 1 + CARS[id].price / 90000;
  return Math.round(PARTS[part].base * [1, 2.2, 4.5][level] * k / 100) * 100;
}
/** the car's numbers with its parts fitted */
export function tuned(spec, lv) {
  return {
    ...spec,
    nitro: lv.nitro || 0,
    mass: Math.round(spec.mass * (1 - 0.04 * lv.weight)),
    brake: spec.brake * (1 + 0.1 * lv.brakes),
    maxSteer: spec.maxSteer + 0.045 * lv.steering,
    engine: { ...spec.engine, maxTorque: spec.engine.maxTorque * (1 + 0.1 * lv.engine) },
    tire: { ...spec.tire, muFront: spec.tire.muFront * (1 + 0.035 * lv.tyres), muRear: spec.tire.muRear * (1 + 0.035 * lv.tyres) }
  };
}
export function buyPart(save, id, part) {
  if (!save.owned.includes(id) || !PARTS[part]) return false;
  const lv = levelsOf(save, id), price = partPrice(id, part, lv[part]);
  if (price === null || save.money < price) return false;
  save.money -= price; lv[part]++; save.upgrades[id] = lv; return true;
}
/** selling pays half of the car's price and of its parts; the starter car cannot be sold */
export function sellPrice(save, id) {
  if (id === STARTER || !save.owned.includes(id)) return null;
  const lv = levelsOf(save, id); let v = CARS[id].price;
  for (const p of PART_IDS) for (let k = 0; k < lv[p]; k++) v += partPrice(id, p, k);
  return Math.round(v / 2);
}
export function sellCar(save, id) {
  const v = sellPrice(save, id); if (v === null) return 0;
  save.money += v; save.owned = save.owned.filter(o => o !== id);
  delete save.upgrades[id]; delete save.custom[id]; save.glow = save.glow.filter(o => o !== id);   // the neon goes with the car
  if (save.car === id) save.car = STARTER;
  return v;
}
/** under-car neon: bought once per car, then any colour is free */
export function buyGlow(save, id) {
  if (!save.owned.includes(id) || save.glow.includes(id) || save.money < GLOW_PRICE) return false;
  save.money -= GLOW_PRICE; save.glow.push(id); return true;
}
