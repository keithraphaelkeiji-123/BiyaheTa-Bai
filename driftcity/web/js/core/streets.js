// DRIFT CITY: things to do while you just drive around (no graphics, tested in Node):
// - drift zones: marked corners, hairpins and circles. Points drifted inside count; leaving ends the try
// - speed cameras: a line across the road that measures how fast you cross it, either way
// - lucky cats: 20 golden cats hidden all over the world
// - near misses in a row pay more and more
// Zones and cameras give up to three stars each; every star pays once.
import { roadAt, ROAD, BLOCK, LANE, HALF } from './city.js';
import { ringPoint, RING_LENGTH, RING } from './outskirts.js';
import { mountain, SUMMIT, PASS } from './mountain.js';

const g = (i, j) => [roadAt(i), roadAt(j)], mid = k => roadAt(k) + (BLOCK + ROAD) / 2, M = mountain();
/** points every 8 m along a line of corners */
function line(...c) {
  const out = [];
  for (let k = 1; k < c.length; k++) { const [ax, az] = c[k - 1], [bx, bz] = c[k], n = Math.round(Math.hypot(bx - ax, bz - az) / 8); for (let q = k > 1 ? 1 : 0; q <= n; q++) out.push({ x: ax + (bx - ax) * q / n, z: az + (bz - az) * q / n }); }
  return out;
}
/** the sharpest bends of the mountain road, at least 160 m apart */
const bends = (() => {
  const all = M.pts.map((p, i) => [Math.abs(p.bend), i * M.STEP]).filter(([, s]) => s > 120 && s < M.LENGTH - 90).sort((a, b) => b[0] - a[0]), out = [];
  for (const [, s] of all) if (out.every(o => Math.abs(o - s) > 160)) { out.push(s); if (out.length === 2) break; }
  return out.sort((a, b) => a - b);
})();
const pass = s => Array.from({ length: 13 }, (_, k) => { const p = M.at(s - 48 + k * 8); return { x: p.x, z: p.z }; });
const onRing = (f, n) => Array.from({ length: n }, (_, k) => { const p = ringPoint(RING_LENGTH * f + (k - n / 2) * 10); return { x: p.x, z: p.z }; });
const S = 44;   // how far a corner zone reaches along each street

// (targets: a computer driver tried thousands of ways through each one; three stars is well under its best clean try in the starter car)
/** pts and r: the zone is everywhere within r metres of one of the points; limit: seconds per try (circles only) */
export const ZONES = [
  { id: 'lantern', name: 'Lantern Corner', pts: line([roadAt(2), roadAt(2) - S], g(2, 2), [roadAt(2) + S, roadAt(2)]), r: 10, stars: [200, 600, 1200] },
  { id: 'towers', name: 'Tower Turn', pts: line([roadAt(4), roadAt(4) - S], g(4, 4), [roadAt(4) - S, roadAt(4)]), r: 10, stars: [200, 600, 1200] },
  { id: 'park', name: 'Park Zigzag', pts: line([roadAt(1), roadAt(4) - S], g(1, 4), g(2, 4), [roadAt(2), roadAt(4) + S]), r: 10, stars: [300, 1000, 2200] },
  { id: 'circus', name: 'Lot Circus', pts: [{ x: mid(3), z: mid(1) }], r: 25, limit: 30, stars: [2500, 6000, 11000] },
  { id: 'ferris', name: 'Ferris Circle', pts: [{ x: 30, z: -400 }], r: 44, limit: 30, stars: [2500, 6000, 11000] },
  { id: 'bow', name: 'Highway Bow', pts: onRing(0.875, 17), r: 13, stars: [400, 1100, 2000] },
  { id: 'maple', name: 'Maple Hairpin', pts: pass(bends[0]), r: 8, stars: [250, 700, 1200] },
  { id: 'cloud', name: 'Cloud Hairpin', pts: pass(bends[1]), r: 8, stars: [250, 700, 1200] },
  { id: 'summit', name: 'Summit Circle', pts: [{ x: SUMMIT.x, z: SUMMIT.z }], r: 27, limit: 30, stars: [2500, 6000, 11000] }
].map(z => ({ kind: 'zone', ...z }));

const ringCam = f => { const p = ringPoint(RING_LENGTH * f); return { x: p.x, z: p.z, yaw: p.yaw, w: RING.W / 2 }; };
/** yaw: along the road; w: half the road's width; stars in km/h */
export const CAMS = [
  { id: 'cam-north', name: 'North Highway', ...ringCam(0.02), stars: [120, 150, 180] },
  { id: 'cam-west', name: 'West Highway', ...ringCam(0.27), stars: [120, 150, 180] },
  { id: 'cam-main', name: 'Main Street', x: roadAt(3), z: mid(4) + 12, yaw: 0, w: ROAD / 2, stars: [80, 105, 130] },
  { id: 'cam-park', name: 'Park Lane', x: mid(0) - 4, z: roadAt(4), yaw: Math.PI / 2, w: ROAD / 2, stars: [80, 105, 130] },
  { id: 'cam-dock', name: 'Harbour Gate', x: roadAt(3), z: -HALF - 34, yaw: 0, w: ROAD / 2, stars: [90, 115, 140] },
  { id: 'cam-pass', name: 'Mountain Drop', ...(() => { const s = [...Array(60)].map((_, k) => 160 + k * 20).filter(s => s < M.LENGTH - 160).sort((a, b) => Math.max(...[-40, -20, 0, 20, 40].map(d => Math.abs(M.at(a + d).bend))) - Math.max(...[-40, -20, 0, 20, 40].map(d => Math.abs(M.at(b + d).bend))))[0], p = M.at(s); return { x: p.x, z: p.z, yaw: p.yaw }; })(), w: PASS.W / 2, stars: [90, 110, 130] }
].map(c => ({ kind: 'cam', ...c }));
/** where each camera's pole stands: just off the road */
export const POLES = CAMS.map(c => ({ x: c.x + Math.cos(c.yaw) * (c.w + (c.id === 'cam-pass' ? 1.9 : 0.8)), z: c.z - Math.sin(c.yaw) * (c.w + (c.id === 'cam-pass' ? 1.9 : 0.8)) }));

export const SPOTS = [...ZONES, ...CAMS], SPOT_IDS = SPOTS.map(s => s.id), STREET_STARS = SPOTS.length * 3;
export const STAR_PAY = [500, 1000, 2000];
export const spotStars = (spot, best) => spot.stars.filter(s => (best || 0) >= s).length;
export const streetStars = save => SPOTS.reduce((n, s) => n + spotStars(s, save.spots[s.id]), 0);
/** keeps a new best and pays for the stars it is the first to reach. Returns { best, stars, fresh, coins } */
export function recordSpot(save, spot, value) {
  const was = save.spots[spot.id] || 0, had = spotStars(spot, was), stars = spotStars(spot, value); value = Math.round(value);
  let coins = 0; for (let k = had; k < stars; k++) coins += STAR_PAY[k];
  if (value > was) save.spots[spot.id] = value;
  save.money += coins; save.earned += coins;
  return { best: value > was, stars, fresh: Math.max(0, stars - had), coins };
}

// ---- lucky cats ----
const lane = LANE / 2 + 0.2, ringCat = (f, off) => { const p = ringPoint(RING_LENGTH * f, off); return [p.x, p.z]; }, passCat = (s, off) => { const p = M.at(s, off); return [p.x, p.z]; };
export const CATS = [
  [mid(3) + 14, mid(1) - 14], [mid(1) + 2, mid(4) + 12], [mid(3) + 8, mid(3) - 1], g(0, 0), g(6, 6), g(0, 6), [roadAt(6) - lane, mid(0)], [mid(5), roadAt(2) + lane],
  [roadAt(5) + 2, HALF + 40], [-HALF - 36, roadAt(1)], [HALF + 30, roadAt(3) - 24], [roadAt(2), -HALF - 22],
  ringCat(0.4, -6), ringCat(0.65, 7),
  [-196, -362], [-100, -402], [228, -436], [-60, -462],
  passCat(M.LENGTH * 0.45, 2.4), [SUMMIT.x - 6, SUMMIT.z - 22]
].map(([x, z], id) => ({ id, x, z }));
export const CAT_PAY = 500, ALL_CATS = 20000, CAT_R = 2.6;
export function takeCat(save, id) {
  if (save.cats.includes(id)) return null;
  save.cats.push(id); const all = save.cats.length === CATS.length, coins = CAT_PAY + (all ? ALL_CATS : 0);
  save.money += coins; save.earned += coins; return { coins, all, found: save.cats.length };
}

// ---- driving through all of it ----
export const createStreets = () => ({ zone: null, points: 0, time: 0, out: 0, seen: 0, block: null, sides: CAMS.map(() => null), near: 0, nearT: 0 });
export const inZone = (z, x, y) => z.pts.some(p => Math.hypot(p.x - x, p.z - y) < z.r);
export function leaveZone(st) { st.zone = null; st.points = 0; st.block = null; st.sides.fill(null); }
/** the multiplier of this near miss: x1, x2 ... x5 for each one within 6 seconds of the last */
export function nearMiss(st) { st.near = st.nearT > 0 ? Math.min(5, st.near + 1) : 1; st.nearT = 6; return st.near; }

/**
 * car, the drift chain, crashed: a hard hit this frame. found: ids of the cats you have.
 * Returns a list of { type: 'enter' | 'lost' | 'zone' | 'cam' | 'cat', ... }
 */
export function updateStreets(st, car, drift, crashed, found, dt) {
  const out = []; st.nearT = Math.max(0, st.nearT - dt);
  const chain = drift.active ? drift.points : 0, gain = Math.max(0, chain - st.seen); st.seen = chain;
  if (st.block && !inZone(st.block, car.x, car.z)) st.block = null;
  if (!st.zone) {
    const z = car.speed > 3 && ZONES.find(q => q !== st.block && inZone(q, car.x, car.z));
    if (z) { Object.assign(st, { zone: z, points: 0, time: 0, out: 0 }); out.push({ type: 'enter', spot: z }); }
  }
  if (st.zone) {
    const z = st.zone; st.time += dt;
    if (inZone(z, car.x, car.z)) { st.out = 0; st.points += gain; } else st.out += dt;
    if (crashed && st.points > 0) { out.push({ type: 'lost', spot: z, points: Math.round(st.points) }); st.points = 0; }
    const over = z.limit && st.time >= z.limit;
    if (st.out > 0.8 || over) { out.push({ type: 'zone', spot: z, value: Math.round(st.points) }); st.zone = null; st.points = 0; if (over) st.block = z; }
  }
  CAMS.forEach((c, k) => {
    const dx = car.x - c.x, dz = car.z - c.z, f = dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw), side = Math.abs(dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw));
    const was = st.sides[k], near = Math.abs(f) < 12 && side < c.w + 0.5; st.sides[k] = near ? f : null;
    if (near && was !== null && was * f <= 0 && was !== f && car.speed > 5) out.push({ type: 'cam', spot: c, value: car.speed * 3.6 });
  });
  for (const c of CATS) if (Math.abs(c.x - car.x) < CAT_R && Math.hypot(c.x - car.x, c.z - car.z) < CAT_R && !found.includes(c.id)) out.push({ type: 'cat', id: c.id });
  return out;
}
export function cleanStreets(s, o) {
  o.spots = {}; o.cats = [];
  if (s && s.spots && typeof s.spots === 'object') for (const id of SPOT_IDS) if (Number.isFinite(s.spots[id]) && s.spots[id] > 0) o.spots[id] = Math.round(s.spots[id]);
  if (s && Array.isArray(s.cats)) o.cats = [...new Set(s.cats.filter(c => Number.isInteger(c) && c >= 0 && c < CATS.length))];
  return o;
}
