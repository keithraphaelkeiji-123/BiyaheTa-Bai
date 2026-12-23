// DRIFT CITY: the world around downtown (no graphics, tested in Node).
// - a grass belt with trees around the city, crossed by link roads (lower grip on the grass)
// - the RING: a six-lane highway loop around everything, with four long sweeping curves (high-speed drifts)
// - the HARBOUR south of the ring: container stacks with lanes between them (a gymkhana course), gantry
//   cranes on the quay, warehouses, an open concrete yard and the sea (behind a quay wall)
// The ring is a rounded rectangle, measured by distance along its centre line ("s").
import { HALF, ROAD, roadAt } from './city.js';
import { rng } from './rng.js';

export const RING = { R: HALF + 70, RC: 110, W: 22 };          // centre half-size, corner radius, road width
export const RING_IN = RING.R - RING.W / 2, RING_OUT = RING.R + RING.W / 2;
export const LINKS = [1, 3, 5];                                 // which grid roads continue out to the ring
export const HARBOUR = { x0: -262, x1: 262, z0: -470, z1: -RING_OUT, gate: 60, quay: -470 };
export const GRASS_GRIP = 0.55;

const STRAIGHT = 2 * (RING.R - RING.RC), ARC = Math.PI / 2 * RING.RC;
export const RING_LENGTH = 4 * (STRAIGHT + ARC);

/**
 * A point on the ring at distance s along the centre line, shifted sideways by `off` metres (positive = towards
 * the outside). The loop starts at the middle of the south side heading east (+x) and goes anticlockwise seen
 * from above: south side, south-east curve, east side, north-east curve... Returns { x, z, yaw } with yaw the
 * direction of travel (yaw 0 = +z).
 */
const C0 = RING.R - RING.RC;
// pieces: straights { x0, z0, dx, dz, nx, nz, len } and arcs { cx, cz, a0, len } (angle grows anticlockwise)
const PIECES = [
  { x0: 0, z0: -RING.R, dx: 1, dz: 0, nx: 0, nz: -1, len: C0 },
  { cx: C0, cz: -C0, a0: -Math.PI / 2, len: ARC },
  { x0: RING.R, z0: -C0, dx: 0, dz: 1, nx: 1, nz: 0, len: STRAIGHT },
  { cx: C0, cz: C0, a0: 0, len: ARC },
  { x0: C0, z0: RING.R, dx: -1, dz: 0, nx: 0, nz: 1, len: STRAIGHT },
  { cx: -C0, cz: C0, a0: Math.PI / 2, len: ARC },
  { x0: -RING.R, z0: C0, dx: 0, dz: -1, nx: -1, nz: 0, len: STRAIGHT },
  { cx: -C0, cz: -C0, a0: Math.PI, len: ARC },
  { x0: -C0, z0: -RING.R, dx: 1, dz: 0, nx: 0, nz: -1, len: C0 }
];
export function ringPoint(s, off = 0) {
  let t = ((s % RING_LENGTH) + RING_LENGTH) % RING_LENGTH;
  for (const p of PIECES) {
    if (t > p.len && p !== PIECES[PIECES.length - 1]) { t -= p.len; continue; }
    if (p.cx === undefined) return { x: p.x0 + p.dx * t + p.nx * off, z: p.z0 + p.dz * t + p.nz * off, yaw: Math.atan2(p.dx, p.dz) };
    const a = p.a0 + t / RING.RC, r = RING.RC + off;
    return { x: p.cx + Math.cos(a) * r, z: p.cz + Math.sin(a) * r, yaw: Math.atan2(-Math.sin(a), Math.cos(a)) };
  }
}

/** distance from a point to the ring's centre line (signed: positive outside) and the nearest s (approximate) */
export function ringNearest(x, z) {
  const C = C0;
  // distance to a rounded rectangle centre line
  const ax = Math.abs(x), az = Math.abs(z);
  let d;
  if (ax <= C) d = az - RING.R;
  else if (az <= C) d = ax - RING.R;
  else d = Math.hypot(ax - C, az - C) - RING.RC;
  // nearest s by sampling (fine enough for reset and the map)
  let best = 0, bd = Infinity;
  for (let s = 0; s < RING_LENGTH; s += 4) { const p = ringPoint(s); const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < bd) { bd = q; best = s; } }
  return { d, s: best };
}

/** builds the outskirts' objects and colliders */
export function createOutskirts(seed = 3) {
  const rand = rng(seed);
  const colliders = [], trees = [], lamps = [], containers = [], cranes = [], sheds = [], bollards = [], masts = [];
  // ---- link roads from the grid's outer roads out to the ring (straight, 16 m wide) ----
  const links = [];
  for (const i of LINKS) {
    const c = roadAt(i);
    links.push({ x0: c - ROAD / 2, x1: c + ROAD / 2, z0: HALF, z1: RING_IN + 1, axis: 'z', c });          // north
    links.push({ x0: c - ROAD / 2, x1: c + ROAD / 2, z0: -RING_IN - 1, z1: -HALF, axis: 'z', c });        // south
    links.push({ x0: HALF, x1: RING_IN + 1, z0: c - ROAD / 2, z1: c + ROAD / 2, axis: 'x', c });          // east
    links.push({ x0: -RING_IN - 1, x1: -HALF, z0: c - ROAD / 2, z1: c + ROAD / 2, axis: 'x', c });        // west
  }
  // the harbour road: the middle south link carries on across the ring through the gate
  const onLink = (x, z, m = 0) => links.some(l => x > l.x0 - m && x < l.x1 + m && z > l.z0 - m && z < l.z1 + m);

  // ---- the ring's outer barrier (concrete), with the harbour gate in the south ----
  const B = RING_OUT + 1.2, C = C0;
  const T = 0.8;
  colliders.push({ x0: -C, x1: C, z0: B, z1: B + T, kind: 'barrier' });                              // north
  for (const [z0, z1] of [[-C, -9], [9, C]]) colliders.push({ x0: B, x1: B + T, z0, z1, kind: 'barrier' });   // east, with the gate to the mountain pass
  colliders.push({ x0: -B - T, x1: -B, z0: -C, z1: C, kind: 'barrier' });
  colliders.push({ x0: -C, x1: -HARBOUR.gate, z0: -B - T, z1: -B, kind: 'barrier' }, { x0: HARBOUR.gate, x1: C, z0: -B - T, z1: -B, kind: 'barrier' });
  // corner barriers: posts along the outer arc
  const barrierArcs = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const pts = [];
    for (let a = 0; a <= Math.PI / 2 + 1e-6; a += 0.8 / (RING.RC + RING.W / 2 + 1.6)) {
      const r = RING.RC + RING.W / 2 + 1.6;
      const x = sx * (C + Math.cos(a) * r), z = sz * (C + Math.sin(a) * r);
      colliders.push({ x, z, r: 0.75, kind: 'barrier' }); pts.push([x, z]);
    }
    barrierArcs.push(pts);
  }
  // ring lamps: on the inside verge every 45 m
  for (let s = 10; s < RING_LENGTH; s += 45) {
    const p = ringPoint(s, -RING.W / 2 - 1.2);
    if (onLink(p.x, p.z, 3)) continue;
    lamps.push({ x: p.x, z: p.z, ry: p.yaw - Math.PI / 2, ring: true });   // the arm reaches over the road (outwards)
    colliders.push({ x: p.x, z: p.z, r: 0.14, kind: 'lamp' });
  }
  // trees in the grass belt (not on roads, not too close to the ring)
  for (let k = 0; k < 260; k++) {
    const x = (rand() * 2 - 1) * (RING_IN - 4), z = (rand() * 2 - 1) * (RING_IN - 4);
    if (Math.abs(x) < HALF + 6 && Math.abs(z) < HALF + 6) continue;
    if (ringNearest(x, z).d > -RING.W / 2 - 6) continue;
    if (onLink(x, z, 5)) continue;
    if (trees.some(t => Math.hypot(t.x - x, t.z - z) < 7)) continue;
    trees.push({ x, z, s: 0.9 + rand() * 0.7, kind: 'belt' });
  }
  for (const t of trees) colliders.push({ x: t.x, z: t.z, r: 0.25 * t.s + 0.08, kind: 'tree' });

  // ---- the harbour ----
  const H = HARBOUR;
  // side walls and the quay wall (the sea is beyond it)
  colliders.push({ x0: H.x0 - 1, x1: H.x0, z0: H.z0, z1: H.z1 + 2, kind: 'wall' }, { x0: H.x1, x1: H.x1 + 1, z0: H.z0, z1: H.z1 + 2, kind: 'wall' });
  colliders.push({ x0: H.x0 - 1, x1: H.x1 + 1, z0: H.z0 - 1.2, z1: H.z0 - 0.4, kind: 'quay' });
  // container stacks (west): rows with 9 m lanes between them, a gymkhana course
  const COL = ['#b3342b', '#1f5f9e', '#2f7d4a', '#d08a1f', '#6c6f74', '#8a2f6b', '#2a8a8a', '#c9c2b0'];
  for (let row = 0; row < 5; row++) {
    const z = -352 - row * 20;
    for (let k = 0; k < 9; k++) {
      if ((row + k) % 4 === 3) continue;   // gaps to weave through
      const x = -236 + k * 16;
      const high = 1 + Math.floor(rand() * 3);
      const box = { x0: x - 6.1, x1: x + 6.1, z0: z - 1.25, z1: z + 1.25 };
      // two containers side by side per stack position
      for (let lane = 0; lane < 2; lane++) {
        const zz = z + (lane ? 1.3 : -1.3);
        for (let y = 0; y < high - (lane && high > 1 ? 1 : 0); y++) containers.push({ x, z: zz, y: y * 2.6, color: COL[(rand() * COL.length) | 0], yaw: 0 });
      }
      colliders.push({ x0: box.x0, x1: box.x1, z0: box.z0 - 1.3, z1: box.z1 + 1.3, kind: 'container', h: high * 2.6 });
    }
  }
  // warehouses (east)
  for (const [x0, x1, z0, z1] of [[90, 170, -350, -400], [190, 250, -345, -415]]) {
    const s = { x0, x1, z0: Math.min(z0, z1), z1: Math.max(z0, z1), h: 14 };
    sheds.push(s); colliders.push({ x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1, kind: 'building', h: s.h });
  }
  // gantry cranes on the quay (their four legs are solid; you can drive between them)
  for (const x of [-150, -40, 70, 180]) {
    const c = { x, z: H.z0 + 14, w: 22, d: 16 };
    cranes.push(c);
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) colliders.push({ x0: x + lx * c.w / 2 - 0.7, x1: x + lx * c.w / 2 + 0.7, z0: c.z + lz * c.d / 2 - 0.7, z1: c.z + lz * c.d / 2 + 0.7, kind: 'crane' });
  }
  // mooring bollards along the quay edge, and floodlight masts in the yard
  for (let x = H.x0 + 10; x < H.x1 - 5; x += 18) { bollards.push({ x, z: H.z0 + 1.2 }); colliders.push({ x, z: H.z0 + 1.2, r: 0.35, kind: 'bollard' }); }
  for (const [x, z] of [[-60, -340], [40, -360], [-120, -445], [120, -440], [-20, -430]]) { masts.push({ x, z }); colliders.push({ x, z, r: 0.45, kind: 'mast' }); }
  // the Ferris wheel in the middle of the yard (its wheel faces the city); the feet and the boarding deck are solid
  // the elevated expressway: scenery up in the air across the north belt (not drivable); only its pillars are
  // solid, and they stand on the grass, never on a road
  const viaduct = { z: 266, y: 10, x0: -620, x1: 620, w: 14, pillars: [] };
  for (let x = viaduct.x0 + 10; x < viaduct.x1; x += 32) {
    const onRoad = onLink(x, viaduct.z, 6) || Math.abs(ringNearest(x, viaduct.z).d) < RING.W / 2 + 6;
    if (onRoad) continue;
    viaduct.pillars.push(x);
    colliders.push({ x, z: viaduct.z, r: 1.0, kind: 'pillar' });
  }
  const ferris = { x: 30, z: -400, r: 28, hub: 33 };
  for (const fx of [-14, 14]) for (const fz of [-4, 4]) colliders.push({ x: ferris.x + fx, z: ferris.z + fz, r: 0.9, kind: 'ferris' });
  colliders.push({ x0: ferris.x - 5, x1: ferris.x + 5, z0: ferris.z - 3, z1: ferris.z + 3, kind: 'ferris', h: 2 });

  /** grip of the ground: grass in the belt and verges is slippery; roads, the ring and the harbour grip fully */
  function gripAt(x, z) {
    if (Math.abs(x) <= HALF && Math.abs(z) <= HALF) return 1;
    if (onLink(x, z)) return 1;
    const d = ringNearest(x, z).d;
    if (Math.abs(d) <= RING.W / 2 + 0.6) return 1;
    if (z < -RING_OUT && x > H.x0 && x < H.x1) return 1;   // harbour yard
    return GRASS_GRIP;
  }
  return { links, colliders, trees, lamps, containers, cranes, sheds, bollards, masts, ferris, viaduct, barrierArcs, gripAt, onLink };
}

