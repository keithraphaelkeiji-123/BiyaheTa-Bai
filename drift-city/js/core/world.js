// DRIFT CITY: the whole drivable world = downtown (city.js) + the outskirts (ring highway, grass belt, link roads,
// harbour; outskirts.js). Gives the physics one place to ask about the ground (height, grip) and colliders,
// and finds where to put the car back on a road (R key) anywhere in the world.
import { createCity, resetSpot as gridSpot, HALF, LANE } from './city.js';
import { mountain, PASS } from './mountain.js';
import { POLES } from './streets.js';
import { createOutskirts, ringPoint, ringNearest, RING, RING_LENGTH, HARBOUR, RING_OUT } from './outskirts.js';

export function createWorld(seed = 7) {
  const out = createOutskirts(seed + 1), pass = mountain();
  const city = createCity(seed, { extra: [...out.colliders, ...pass.colliders, ...POLES.map(p => ({ ...p, r: 0.14, kind: 'pole' }))], walls: false });
  // lamps and trees of the whole world in one list each (drawn as instances)
  return { ...city, lamps: [...city.lamps, ...out.lamps], trees: [...city.trees, ...out.trees], out, pass, parked: [...city.parked, ...pass.parked],
    heightAt: (x, z) => x > PASS.x0 && pass.inside(x, z) ? pass.heightAt(x, z) : city.heightAt(x, z),
    /** the slope under a point, or null where it is flat (everywhere but the mountain) */
    gradAt: (x, z) => x > PASS.x0 && pass.inside(x, z) ? pass.gradAt(x, z) : null,
    gripAt: (x, z) => x > PASS.x0 && pass.inside(x, z) && pass.gripAt(x, z) ? 1 : out.gripAt(x, z) };
}

const clear = (world, x, z) => world.nearby(x, z).every(c => c.r !== undefined
  ? Math.hypot(x - c.x, z - c.z) > c.r + 2.6
  : (x < c.x0 - 1.2 || x > c.x1 + 1.2 || z < c.z0 - 2.4 || z > c.z1 + 2.4));
const angle = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/**
 * Where to put the car back (R key): downtown, the nearest lane of the nearest street; on the ring, the
 * nearest point of the right-hand lanes for the direction you were heading; in the harbour, where you are
 * (facing the nearest of the four directions) if that spot is clear; on the grass, whichever road is closest.
 */
export function resetSpot(world, x, z, yaw) {
  const cands = [];
  // downtown grid (and the link roads, which line up with the grid streets)
  const g = gridSpot(world, Math.max(-HALF + 4, Math.min(HALF - 4, x)), Math.max(-HALF + 4, Math.min(HALF - 4, z)), yaw);
  cands.push({ ...g, score: Math.hypot(g.x - x, g.z - z) + angle(yaw, g.yaw) * 6 });
  // the ring: anticlockwise traffic keeps to the inner lanes, clockwise to the outer lanes (right-hand traffic)
  const n = ringNearest(x, z);
  for (const dir of [1, -1]) {
    const off = -dir * (LANE / 2 + 0.2 + LANE);   // the middle lane of three
    let p = ringPoint(n.s, off);
    const ry = dir > 0 ? p.yaw : p.yaw + Math.PI;
    cands.push({ x: p.x, z: p.z, yaw: norm(ry), score: Math.hypot(p.x - x, p.z - z) + angle(yaw, ry) * 6, ring: { s: n.s, dir, off } });
  }
  // the harbour yard
  if (z < -RING_OUT - 4 && z > HARBOUR.z0 + 6 && x > HARBOUR.x0 + 4 && x < HARBOUR.x1 - 4) {
    const ry = Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2);
    cands.push({ x, z, yaw: norm(ry), score: 0, harbour: true });
  }
  // the mountain pass: the right-hand lane, facing the way you were going
  if (world.pass && x > PASS.x0 + 1 && world.pass.inside(x, z)) {
    const n = world.pass.nearest(x, z, true), up = angle(yaw, world.pass.at(n.s).yaw) < Math.PI / 2, p = world.pass.at(Math.min(n.s, world.pass.LENGTH - 6), up ? -2.7 : 2.7);
    return { x: p.x, z: p.z, yaw: norm(up ? p.yaw : p.yaw + Math.PI) };
  }
  cands.sort((a, b) => a.score - b.score);
  const best = cands[0];
  // step forward along the road (or the ring) until clear of anything solid
  for (let k = 0; k < 60 && !clear(world, best.x, best.z); k++) {
    if (best.ring) {
      best.ring.s += best.ring.dir * 3;
      const p = ringPoint(best.ring.s, best.ring.off);
      best.x = p.x; best.z = p.z; best.yaw = norm(best.ring.dir > 0 ? p.yaw : p.yaw + Math.PI);
    } else { best.x += Math.sin(best.yaw) * 3; best.z += Math.cos(best.yaw) * 3; }
  }
  return { x: best.x, z: best.z, yaw: best.yaw };
}
const norm = a => Math.atan2(Math.sin(a), Math.cos(a));

export { RING, RING_LENGTH, ringPoint };
