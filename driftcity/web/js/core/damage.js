// DRIFT CITY: crash damage (no graphics, tested in Node). Every hard knock dents the car where it was hit and adds to
// the damage, 0 (new) to 1 (wreck). The Damage setting: 'full' = dents, and above 30 % the engine loses power (at
// most 30 %); 'looks' = dents only; 'off' = nothing. Repair spots on the road, the garage and every mission start
// make the car like new, for free.
import { roadAt, ROAD, BLOCK, LANE } from './city.js';
import { ringPoint, RING_LENGTH } from './outskirts.js';
export const DAMAGE_MODES = ['full', 'looks', 'off'];
export const SOFTEST = 3;                       // knocks slower than this (m/s) leave no mark

export const createDamage = () => ({ total: 0, front: [0, 0], hits: 0 });
/** takes a hit (c.hit from the physics: where, which way, how fast). Returns the dent to show, or null */
export function takeHit(d, hit, mode = 'full') {
  if (!hit || mode === 'off' || hit.v < SOFTEST) return null;
  const v = Math.min(30, hit.v) - SOFTEST;
  d.total = Math.min(1, d.total + v * 0.011); d.hits++;
  if (hit.z > 1 && Math.abs(hit.nz) > 0.4) d.front[hit.x > 0 ? 0 : 1] += v;    // the headlights: 0 left, 1 right
  return { x: hit.x, z: hit.z, nx: hit.nx, nz: hit.nz, depth: Math.min(0.24, 0.035 + v * 0.013), radius: 0.5 + v * 0.02 };
}
/** a headlight goes out after enough hits on its corner */
export const lampBroken = (d, side) => d.front[side] > 14;
/** how much of its power the engine still has */
export const powerLeft = (d, mode = 'full') => mode === 'full' ? 1 - 0.3 * Math.max(0, (d.total - 0.3) / 0.7) : 1;
export function repair(d) { Object.assign(d, createDamage()); }

// repair spots: drive through one. On the right-hand lane, half way along a block, so they never sit on a crossing
const mid = k => roadAt(k) + (BLOCK + ROAD) / 2, off = LANE / 2 + 0.2, rp = ringPoint(RING_LENGTH * 0.6, -(LANE + 1.9));
export const REPAIRS = [
  { x: roadAt(3) - off, z: mid(3) }, { x: roadAt(1) - off, z: mid(1) + 16 }, { x: roadAt(5) - off, z: mid(4) + 10 }, { x: mid(4), z: roadAt(1) + off },
  { x: rp.x, z: rp.z }, { x: 20, z: -372 }
];
export const REPAIR_R = 4.2;
export const atRepair = c => REPAIRS.find(r => Math.hypot(c.x - r.x, c.z - r.z) < REPAIR_R) || null;
