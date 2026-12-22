// LOST ISLAND: the garden and the cooking pot (version 1.7). No graphics here, so it is tested in Node.
// - A garden plot grows berries (plant 2 berries) or a young coconut palm (plant 1 coconut). Crops grow while you
//   play; watered ones (rain, or a water flask poured on them) grow twice as fast for a few minutes. When ripe,
//   harvest them: more than you planted.
// - The cooking pot turns ingredients from your bag into real meals that fill you up, quench thirst and heal.

export const CROPS = {
  berry: { name: 'Berries', seed: 'berries', seeds: 2, grow: 300, yield: { berries: 8 } },
  coconut: { name: 'Coconut palm', seed: 'coconut', seeds: 1, grow: 480, yield: { coconut: 3 } }
};
export const WATERED_FOR = 240;   // seconds of play a watering lasts

/** 0 empty, 1 sprout, 2 growing, 3 ripe */
export function stage(plot) {
  if (!plot.crop) return 0;
  const k = plot.grow / CROPS[plot.crop].grow;
  return k >= 1 ? 3 : k >= 0.45 ? 2 : 1;
}
/** grows a plot by dt seconds of play; wet = it rains or it was watered */
export function growPlot(plot, dt, played, raining) {
  if (!plot.crop || stage(plot) === 3) return;
  const wet = raining || plot.wetUntil > played;
  plot.grow = Math.min(CROPS[plot.crop].grow, plot.grow + dt * (wet ? 2 : 1));
}
/** what to plant from the bag, or null: berries first (they grow faster) */
export const seedFor = count => Object.keys(CROPS).find(k => count(CROPS[k].seed) >= CROPS[k].seeds) || null;
export function cleanPlot(p) {
  const crop = p && CROPS[p.crop] ? p.crop : null;
  const num = (v, hi) => (typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(hi, v)) : 0);
  return { crop, grow: crop ? num(p.grow, CROPS[crop].grow) : 0, wetUntil: num(p && p.wetUntil, 1e8) };
}

// ---- the cooking pot: the first recipe you have everything for is cooked ----
export const MEALS = [
  { id: 'boarstew', name: 'Boar and berry stew', needs: { rawmeat: 1, berries: 3 }, time: 4 },
  { id: 'fishstew', name: 'Fish and coconut stew', needs: { rawfish: 1, coconut: 1, berries: 2 }, time: 4 },
  { id: 'crabcurry', name: 'Coconut crab curry', needs: { crab: 1, coconut: 1 }, time: 3.5 },
  { id: 'fruitbowl', name: 'Island fruit bowl', needs: { coconut: 1, berries: 4 }, time: 2 }
];
export const mealFor = count => MEALS.find(m => Object.entries(m.needs).every(([k, n]) => count(k) >= n)) || null;
export const needsText = (m, names) => Object.entries(m.needs).map(([k, n]) => n + ' ' + names(k)).join(', ');
