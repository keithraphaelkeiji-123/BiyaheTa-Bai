// DRIFT CITY: the city plan (no graphics, tested in Node). A downtown street grid:
// - 6 x 6 blocks between 7 x 7 roads (4 lanes, right-hand traffic), sidewalks with a 15 cm curb
// - tall glass towers in the middle, offices, brick apartments and shops further out
// - one block is an open drift lot (flat asphalt, no curbs), one is a park with a fountain
// - lamp posts, street trees, traffic lights and parked cars along the streets; walls around the edge
// Everything solid becomes a collider (box or circle) in a grid, so the car only checks what is near it.
import { rng } from './rng.js';

export const BLOCK = 60;           // a block, sidewalk included (metres)
export const ROAD = 16;            // a road, kerb to kerb: 4 lanes of 3.5 m plus gutters
export const WALK = 4;             // sidewalk width
export const N = 6;                // blocks per side
export const PITCH = BLOCK + ROAD;
export const HALF = (N * BLOCK + (N + 1) * ROAD) / 2;   // 236 m: the city is 472 m across
export const CURB = 0.15;
export const LANE = 3.5;
const CELL = 16;

/** centre line of road i (0..N), on either axis */
export const roadAt = i => -HALF + ROAD / 2 + i * PITCH;
/** the road index whose surface contains this coordinate, or -1 */
export function roadIndex(v) {
  const k = (v + HALF) / PITCH, i = Math.floor(k), f = (v + HALF) - i * PITCH;
  if (f >= 0 && f <= ROAD) return i;
  return -1;
}

const STYLES = ['glass', 'office', 'brick', 'modern', 'concrete'];

/** opts.extra: more colliders (the outskirts); opts.walls: false leaves out the wall round the city */
export function createCity(seed = 7, opts = {}) {
  const rand = rng(seed);
  const pick = a => a[Math.floor(rand() * a.length)];
  const blocks = [], buildings = [], lamps = [], trees = [], signals = [], parked = [], benches = [], extras = [];
  const colliders = [];
  // special blocks: the drift lot (south-east of centre) and the park (north-west)
  const LOT = [3, 1], PARK = [1, 4], PLAZA = [3, 3];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x0 = -HALF + ROAD + i * PITCH, z0 = -HALF + ROAD + j * PITCH;
    const kind = (i === LOT[0] && j === LOT[1]) ? 'lot' : (i === PARK[0] && j === PARK[1]) ? 'park' : (i === PLAZA[0] && j === PLAZA[1]) ? 'plaza' : 'build';
    blocks.push({ i, j, x0, z0, x1: x0 + BLOCK, z1: z0 + BLOCK, kind });
  }

  for (const b of blocks) {
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    const d = Math.hypot(cx, cz) / HALF;   // 0 in the middle, ~1.4 in the corners
    if (b.kind === 'build') {
      // split the block (inside its sidewalk) into 1 to 4 lots, then one building per lot
      const ix0 = b.x0 + WALK, iz0 = b.z0 + WALK, size = BLOCK - 2 * WALK;
      const r = rand();
      let lots;
      const h2 = size / 2;
      if (d < 0.45 && r < 0.45) lots = [[0, 0, size, size]];
      else if (r < 0.3) lots = [[0, 0, h2, size], [h2, 0, h2, size]];
      else if (r < 0.55) lots = [[0, 0, size, h2], [0, h2, size, h2]];
      else if (r < 0.8) lots = [[0, 0, h2, h2], [h2, 0, h2, h2], [0, h2, h2, h2], [h2, h2, h2, h2]];
      else lots = [[0, 0, h2, size], [h2, 0, h2, h2], [h2, h2, h2, h2]];
      for (const [lx, lz, lw, ld] of lots) {
        // a small gap between neighbours (alleys), set back a little from the sidewalk now and then
        const g = 0.8, back = rand() < 0.25 ? 1.5 : 0;
        const x0 = ix0 + lx + (lx > 0 ? g : back), x1 = ix0 + lx + lw - (lx + lw < size ? g : back);
        const z0 = iz0 + lz + (lz > 0 ? g : back), z1 = iz0 + lz + ld - (lz + ld < size ? g : back);
        const tall = Math.max(0, 1 - d * 1.05);
        let h = 12 + tall * tall * 95 * (0.55 + rand() * 0.75) + rand() * 10;
        let style = d < 0.5 ? pick(['glass', 'glass', 'modern', 'office']) : d < 0.9 ? pick(['office', 'modern', 'brick', 'concrete', 'glass']) : pick(['brick', 'brick', 'concrete', 'office']);
        if (style === 'brick') h = Math.min(h, 30);
        const floor = style === 'glass' ? 3.8 : 3.4;
        h = Math.max(2, Math.round(h / floor)) * floor + 1.2;   // whole floors, plus a parapet
        const bld = { x0, x1, z0, z1, h, style, floor, hue: rand(), shop: style !== 'glass' || rand() < 0.5, roof: rand() };
        buildings.push(bld);
        colliders.push({ x0, x1, z0, z1, kind: 'building', h });
      }
    } else if (b.kind === 'park') {
      // grass with two crossing paths, trees and a fountain in the middle
      extras.push({ type: 'fountain', x: cx, z: cz, r: 4 });
      colliders.push({ x: cx, z: cz, r: 4.3, kind: 'fountain' });
      for (let k = 0; k < 26; k++) {
        const x = b.x0 + WALK + 3 + rand() * (BLOCK - 2 * WALK - 6), z = b.z0 + WALK + 3 + rand() * (BLOCK - 2 * WALK - 6);
        if (Math.abs(x - cx) < 3.5 || Math.abs(z - cz) < 3.5 || Math.hypot(x - cx, z - cz) < 9) continue;   // not on the paths
        if (trees.some(t => Math.hypot(t.x - x, t.z - z) < 5)) continue;
        trees.push({ x, z, s: 0.9 + rand() * 0.6, kind: 'park' });
      }
      for (const [bx, bz, ry] of [[cx - 7, cz + 2.5, 0], [cx + 7, cz - 2.5, Math.PI], [cx + 2.5, cz + 7, Math.PI / 2], [cx - 2.5, cz - 7, -Math.PI / 2]]) benches.push({ x: bx, z: bz, ry });
    } else if (b.kind === 'plaza') {
      // a paved square with a sculpture and planters, between two short towers
      extras.push({ type: 'sculpture', x: cx, z: cz });
      colliders.push({ x: cx, z: cz, r: 2.2, kind: 'sculpture' });
      for (const [px, pz] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) {
        extras.push({ type: 'planter', x: cx + px, z: cz + pz });
        colliders.push({ x0: cx + px - 1.6, x1: cx + px + 1.6, z0: cz + pz - 1.6, z1: cz + pz + 1.6, kind: 'planter' });
        trees.push({ x: cx + px, z: cz + pz, s: 1.1, kind: 'planter', noCollide: true });
      }
      for (const [bx, bz, ry] of [[cx - 6, cz - 14, 0], [cx + 6, cz + 14, Math.PI]]) benches.push({ x: bx, z: bz, ry });
    } else if (b.kind === 'lot') {
      // the drift lot: flat asphalt at road level with parking bays along two sides, and concrete blocks
      // around the edge with wide openings
      const step = 2.7;
      for (let k = 0; k < 8; k++) {
        const x = b.x0 + 8 + k * step * 1.9;
        if (rand() < 0.55) parked.push({ x, z: b.z1 - 5.2, yaw: Math.PI, paint: rand() });
      }
      for (let k = 0; k < 3; k++) if (rand() < 0.8) parked.push({ x: b.x1 - 5.2, z: b.z0 + 12 + k * 6, yaw: -Math.PI / 2, paint: rand() });
      // edge blocks, leaving openings in the middle of each side
      for (const t of [0.12, 0.25, 0.75, 0.88]) {
        for (const [x, z] of [[b.x0 + t * BLOCK, b.z0 + 0.6], [b.x0 + t * BLOCK, b.z1 - 0.6], [b.x0 + 0.6, b.z0 + t * BLOCK], [b.x1 - 0.6, b.z0 + t * BLOCK]]) {
          extras.push({ type: 'bollard', x, z });
          colliders.push({ x, z, r: 0.35, kind: 'bollard' });
        }
      }
    }

    if (b.kind === 'lot') continue;
    // lamp posts and trees along the sidewalk, 0.7 m in from the kerb, not at the corners (crossings)
    for (let side = 0; side < 4; side++) {
      for (let t = 10; t <= BLOCK - 10; t += 20) {
        const along = t;
        const [x, z, ry] = side === 0 ? [b.x0 + along, b.z0 + 0.7, Math.PI] : side === 1 ? [b.x0 + along, b.z1 - 0.7, 0]
          : side === 2 ? [b.x0 + 0.7, b.z0 + along, -Math.PI / 2] : [b.x1 - 0.7, b.z0 + along, Math.PI / 2];
        lamps.push({ x, z, ry });
        colliders.push({ x, z, r: 0.14, kind: 'lamp' });
        // a tree between lamps on some streets
        if (along < BLOCK - 15 && rand() < (b.kind === 'park' ? 1 : 0.55)) {
          const off = 10;
          const tx = side < 2 ? x + off : side === 2 ? b.x0 + 1.6 : b.x1 - 1.6;
          const tz = side < 2 ? (side === 0 ? b.z0 + 1.6 : b.z1 - 1.6) : z + off;
          trees.push({ x: tx, z: tz, s: 0.75 + rand() * 0.4, kind: 'street' });
        }
      }
    }
  }
  // things along the sidewalks (their own dice, so adding them moved nothing else): machines, tables and flower
  // boxes stand against the buildings, behind the people walking; bins, hydrants and bus shelters by the kerb
  const props = [], pr = rng(seed + 500);
  const alongSide = (b, side, t, inset) => side === 0 ? { x: b.x0 + t, z: b.z0 + inset, ry: Math.PI } : side === 1 ? { x: b.x0 + t, z: b.z1 - inset, ry: 0 } : side === 2 ? { x: b.x0 + inset, z: b.z0 + t, ry: -Math.PI / 2 } : { x: b.x1 - inset, z: b.z0 + t, ry: Math.PI / 2 };
  for (const b of blocks) if (b.kind === 'build') for (let side = 0; side < 4; side++) {
    for (let t = 8; t < BLOCK - 7; t += 5.5) {
      const r = pr(), type = r < 0.2 ? 'vending' : r < 0.36 ? 'cafe' : r < 0.52 ? 'flowers' : null; if (!type) continue;
      const n = type === 'vending' && pr() < 0.5 ? 2 : 1;
      for (let k = 0; k < n; k++) { const p = { type, ...alongSide(b, side, t + k * 1.02, type === 'cafe' ? 3.55 : 3.62) }; props.push(p); if (type !== 'cafe') colliders.push({ x: p.x, z: p.z, r: 0.42, kind: 'prop' }); }
    }
    for (const t of [15, 25, 35, 45]) { const r = pr(), type = r < 0.22 ? 'bin' : r < 0.38 ? 'hydrant' : null; if (type) { const p = { type, ...alongSide(b, side, t, 0.75) }; props.push(p); colliders.push({ x: p.x, z: p.z, r: 0.2, kind: 'prop' }); } }
  }
  // a bus shelter on every third block side, between two lamps, open towards the road
  for (const b of blocks) if (b.kind !== 'lot' && (b.i + b.j * 2) % 3 === 0) {
    // (the first side, from a random one on, where no tree is in the way)
    const first = Math.floor(pr() * 4), side = [0, 1, 2, 3].map(k => (first + k) % 4).find(k => { const q = alongSide(b, k, 40, 1.15); return !trees.some(t => Math.hypot(t.x - q.x, t.z - q.z) < 2.6); });
    if (side === undefined) continue;
    const p = { type: 'bus', ...alongSide(b, side, 40, 1.15) };
    for (let k = props.length - 1; k >= 0; k--) if (Math.hypot(props[k].x - p.x, props[k].z - p.z) < 2.6) { const q = props[k]; props.splice(k, 1); const c = colliders.findIndex(o => o.kind === 'prop' && o.x === q.x && o.z === q.z); if (c >= 0) colliders.splice(c, 1); }
    props.push(p);
    const ex = side < 2 ? 1.8 : 0.72, ez = side < 2 ? 0.72 : 1.8; colliders.push({ x0: p.x - ex, x1: p.x + ex, z0: p.z - ez, z1: p.z + ez, kind: 'bus' });
  }
  // streets with paper lanterns strung over them
  const lanternStreets = [{ axis: 'z', road: 3, from: roadAt(2) + 16, to: roadAt(3) - 14 }, { axis: 'x', road: 2, from: roadAt(3) + 16, to: roadAt(4) - 14 }, { axis: 'z', road: 2, from: roadAt(4) + 16, to: roadAt(5) - 14 }, { axis: 'x', road: 4, from: roadAt(1) + 16, to: roadAt(2) - 14 }];

  for (const t of trees) if (!t.noCollide) colliders.push({ x: t.x, z: t.z, r: 0.25 * t.s + 0.08, kind: 'tree' });

  // traffic lights on the inner intersections: one post at two opposite corners, arms over the road
  for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) {
    const cx = roadAt(i), cz = roadAt(j), o = ROAD / 2 + 0.6;
    for (const [sx, sz, ry] of [[1, 1, 0], [-1, -1, Math.PI], [1, -1, Math.PI / 2], [-1, 1, -Math.PI / 2]]) {
      signals.push({ x: cx + sx * o, z: cz + sz * o, ry, axis: (ry === 0 || ry === Math.PI) ? 'z' : 'x' });
      colliders.push({ x: cx + sx * o, z: cz + sz * o, r: 0.16, kind: 'signal' });
    }
  }

  // cars parked along the kerb on some quiet streets (outer lane), facing the traffic direction
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j < N; j++) {
      if (rand() > 0.22) continue;
      const along = -HALF + ROAD + j * PITCH + 8 + rand() * (BLOCK - 22);
      const vertical = rand() < 0.5, side = rand() < 0.5 ? 1 : -1;
      const c = roadAt(i) + side * (ROAD / 2 - 1.25);
      // right-hand traffic: on the +x side of a north-south road cars face -z (yaw PI)
      if (vertical) parked.push({ x: c, z: along, yaw: side > 0 ? Math.PI : 0, paint: rand() });
      else parked.push({ x: along, z: c, yaw: side > 0 ? Math.PI / 2 : -Math.PI / 2, paint: rand() });
    }
  }
  // keep the spawn street clear
  const spawn = { x: roadAt(3) - LANE / 2 - 0.2, z: roadAt(2) + ROAD / 2 + 12, yaw: 0 };
  for (let k = parked.length - 1; k >= 0; k--) { const p = parked[k]; if (Math.abs(p.x - spawn.x) < 8 && Math.abs(p.z - spawn.z) < 70) parked.splice(k, 1); }
  for (const p of parked) {
    const along = Math.abs(Math.sin(p.yaw)) > 0.5, hl = 2.15, hw = 0.92;   // a parked car's half length and width
    const ex = along ? hl : hw, ez = along ? hw : hl;
    colliders.push({ x0: p.x - ex, x1: p.x + ex, z0: p.z - ez, z1: p.z + ez, kind: 'parked' });
  }

  // walls around the city (a concrete barrier beyond the outer roads)
  const W = HALF + 0.6, T = 1;
  if (opts.extra) colliders.push(...opts.extra);
  if (opts.walls !== false) colliders.push({ x0: -W - T, x1: W + T, z0: W, z1: W + T, kind: 'wall' }, { x0: -W - T, x1: W + T, z0: -W - T, z1: -W, kind: 'wall' },
    { x0: W, x1: W + T, z0: -W, z1: W, kind: 'wall' }, { x0: -W - T, x1: -W, z0: -W, z1: W, kind: 'wall' });

  // the collider grid: each cell lists what could touch a car (about 3 m) centred in it
  const cells = new Map(), M = 3;
  const key = (cx, cz) => cx * 100003 + cz;
  for (const k of colliders) {
    const x0 = k.r !== undefined ? k.x - k.r : k.x0, x1 = k.r !== undefined ? k.x + k.r : k.x1;
    const z0 = k.r !== undefined ? k.z - k.r : k.z0, z1 = k.r !== undefined ? k.z + k.r : k.z1;
    for (let cx = Math.floor((x0 - M) / CELL); cx <= Math.floor((x1 + M) / CELL); cx++) {
      for (let cz = Math.floor((z0 - M) / CELL); cz <= Math.floor((z1 + M) / CELL); cz++) {
        const kk = key(cx, cz); if (!cells.has(kk)) cells.set(kk, []); cells.get(kk).push(k);
      }
    }
  }
  const none = [];
  const nearby = (x, z) => cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || none;

  /** the block (and whether on its sidewalk) at a point, or null on a road */
  function blockAt(x, z) {
    const i = Math.floor((x + HALF - ROAD) / PITCH), j = Math.floor((z + HALF - ROAD) / PITCH);
    if (i < 0 || j < 0 || i >= N || j >= N) return null;
    const b = blocks[i * N + j];
    return (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) ? b : null;
  }
  /** ground height: roads 0, sidewalks, parks and the plaza on a 15 cm kerb, the drift lot level with the road */
  function heightAt(x, z) {
    const b = blockAt(x, z);
    return b && b.kind !== 'lot' ? CURB : 0;
  }
  /** true if the ray from (ax, az) to (bx, bz) at height y passes through a building (for the chase camera) */
  function blocked(ax, az, bx, bz, y) {
    let t = 1;
    const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.5);
    for (let s = 1; s <= steps; s++) {
      const f = s / steps, x = ax + (bx - ax) * f, z = az + (bz - az) * f;
      for (const k of nearby(x, z)) {
        if (!k.h || y > k.h) continue;
        if (x > k.x0 - 0.4 && x < k.x1 + 0.4 && z > k.z0 - 0.4 && z < k.z1 + 0.4) { t = (s - 1) / steps; return t; }
      }
    }
    return t;
  }

  return { seed, blocks, buildings, lamps, trees, signals, parked, benches, extras, props, lanternStreets, colliders, nearby, heightAt, blockAt, blocked, spawn, HALF };
}

/**
 * Where to put the car back on the road (R key): the nearest road, in the right-hand inner lane of the
 * direction closest to the car's heading, clear of parked cars. Returns { x, z, yaw }.
 */
export function resetSpot(city, x, z, yaw) {
  const dirs = [[0, 'z', 1], [Math.PI, 'z', -1], [Math.PI / 2, 'x', 1], [-Math.PI / 2, 'x', -1]];
  let best = null;
  for (const [ry, axis, s] of dirs) {
    let d = Math.abs(Math.atan2(Math.sin(yaw - ry), Math.cos(yaw - ry)));
    // the nearest road along this axis
    const across = axis === 'z' ? x : z;
    const i = Math.max(0, Math.min(N, Math.round((across + HALF - ROAD / 2) / PITCH)));
    const lane = roadAt(i) + (axis === 'z' ? -s : s) * (LANE / 2 + 0.2);
    let along = axis === 'z' ? z : x;
    along = Math.max(-HALF + 10, Math.min(HALF - 10, along));
    const px = axis === 'z' ? lane : along, pz = axis === 'z' ? along : lane;
    const dist = Math.abs(across - lane);
    const score = dist + d * 6;
    if (!best || score < best.score) best = { x: px, z: pz, yaw: ry, score };
  }
  // step forward along the road until clear of anything solid
  for (let k = 0; k < 40; k++) {
    const clear = city.nearby(best.x, best.z).every(c => c.r !== undefined
      ? Math.hypot(best.x - c.x, best.z - c.z) > c.r + 2.6
      : (best.x < c.x0 - 1.2 || best.x > c.x1 + 1.2 || best.z < c.z0 - 2.4 || best.z > c.z1 + 2.4));
    if (clear) break;
    best.x += Math.sin(best.yaw) * 3; best.z += Math.cos(best.yaw) * 3;
  }
  return { x: best.x, z: best.z, yaw: best.yaw };
}
