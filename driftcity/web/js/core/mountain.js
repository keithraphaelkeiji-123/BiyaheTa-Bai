// DRIFT CITY: the mountain pass (no graphics, tested in Node). East of the ring a gate opens onto a two-lane road
// that climbs through hairpins to a round car park at the summit. Rails on both sides keep you on it. This file is
// the plan: the road's line, how high the ground is everywhere, how steep it is (the physics rolls the car down),
// the rails, and where trees and rocks stand.
import { RING_OUT } from './outskirts.js';
import { rng } from './rng.js';

export const PASS = { W: 11, H: 118, gate: 9, x0: RING_OUT + 1, x1: 1080, z: 345 };
export const SUMMIT = { x: 850, z: 46, r: 34 };
// the line of the road, from the ring to the edge of the summit
const LINE = [[300, 0], [322, 0], [350, 0], [388, 10], [428, 62], [440, 145], [482, 204], [540, 180], [546, 90], [524, -20], [522, -128], [562, -200], [626, -188], [642, -108], [622, 8], [636, 108], [690, 166], [750, 130], [752, 40], [736, -58], [780, -122], [836, -86], [850, -20], [850, 13]];
const smooth = (a, b, t) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

export function createMountain(seed = 5) {
  const rand = rng(seed), STEP = 2, pts = [];
  // a smooth curve through the points (centripetal Catmull-Rom), then cut into equal steps
  { const raw = [], n = LINE.length;
    for (let i = 0; i < n - 1; i++) {
      const p = [LINE[Math.max(0, i - 1)], LINE[i], LINE[i + 1], LINE[Math.min(n - 1, i + 2)]], t = [0];
      for (let k = 1; k < 4; k++) t.push(t[k - 1] + Math.max(1e-3, Math.sqrt(Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]))));
      for (let q = 0; q < 40; q++) {
        const u = t[1] + (t[2] - t[1]) * q / 40, L = (a, b, ta, tb) => [0, 1].map(d => a[d] + (b[d] - a[d]) * (u - ta) / (tb - ta));
        const a1 = L(p[0], p[1], t[0], t[1]), a2 = L(p[1], p[2], t[1], t[2]), a3 = L(p[2], p[3], t[2], t[3]), b1 = L(a1, a2, t[0], t[2]), b2 = L(a2, a3, t[1], t[3]); raw.push(L(b1, b2, t[1], t[2]));
      }
    }
    raw.push(LINE[n - 1]); let left = 0; pts.push({ x: raw[0][0], z: raw[0][1] });
    for (let i = 1; i < raw.length; i++) { const [ax, az] = raw[i - 1], [bx, bz] = raw[i], l = Math.hypot(bx - ax, bz - az); let at = STEP - left; while (at <= l) { pts.push({ x: ax + (bx - ax) * at / l, z: az + (bz - az) * at / l }); at += STEP; } left = l - (at - STEP); }
  }
  const N = pts.length, LENGTH = (N - 1) * STEP;
  // heights: flat by the ring, a steady climb that eases in and out, gentler in some places than others
  { const from = 60, to = LENGTH - 24; let sum = 0; const g = pts.map((p, i) => { const s = i * STEP, v = smooth(from, from + 130, s) * (1 - smooth(to - 110, to, s)) * (1 + 0.32 * Math.sin(s / 70)); sum += v; return sum; }); pts.forEach((p, i) => { p.y = g[i] / sum * PASS.H; }); }
  pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z); p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; p.yaw = Math.atan2(p.tx, p.tz); });
  pts.forEach((p, i) => { const a = pts[Math.max(0, i - 4)], b = pts[Math.min(N - 1, i + 4)], d = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)); p.bend = d / ((Math.min(N - 1, i + 4) - Math.max(0, i - 4)) * STEP); p.grade = (b.y - a.y) / ((Math.min(N - 1, i + 4) - Math.max(0, i - 4)) * STEP); });

  // ---- finding the road from a place ----
  const CELL = 24, cells = new Map(), key = (i, j) => i * 4096 + j;
  pts.forEach((p, i) => { const k = key(Math.floor(p.x / CELL), Math.floor(p.z / CELL) + 64); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); });
  /** the nearest point of the road: { d: metres to the left (+) or right (-) of the middle, s, y, grade, tx, tz } or null when far away */
  function nearest(x, z, far = false) {
    let bi = -1, bd = Infinity; const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL) + 64;
    const test = i => { const q = (pts[i].x - x) ** 2 + (pts[i].z - z) ** 2; if (q < bd) { bd = q; bi = i; } };
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = cells.get(key(ci + a, cj + b)); if (l) for (const i of l) test(i); }
    if (bi < 0) { if (!far) return null; for (let i = 0; i < N; i += 3) test(i); }
    const p = pts[bi], along = Math.max(-STEP, Math.min(STEP, (x - p.x) * p.tx + (z - p.z) * p.tz)), s = Math.max(0, Math.min(LENGTH, bi * STEP + along));
    const i = Math.min(N - 2, Math.floor(s / STEP)), f = s / STEP - i, A = pts[i], B = pts[i + 1], mx = A.x + (B.x - A.x) * f, mz = A.z + (B.z - A.z) * f;
    return { d: (x - mx) * p.tz - (z - mz) * p.tx, dist: Math.hypot(x - mx, z - mz), s, y: A.y + (B.y - A.y) * f, grade: A.grade + (B.grade - A.grade) * f, tx: p.tx, tz: p.tz };
  }
  /** a point on the road at distance s from the ring, off metres to the left of the middle */
  function at(s, off = 0) {
    s = Math.max(0, Math.min(LENGTH, s)); const i = Math.min(N - 2, Math.floor(s / STEP)), f = s / STEP - i, A = pts[i], B = pts[i + 1], m = k => A[k] + (B[k] - A[k]) * f;
    return { x: m('x') + A.tz * off, z: m('z') - A.tx * off, y: m('y'), yaw: A.yaw, bend: m('bend'), grade: m('grade') };
  }
  const onSummit = (x, z, m = 0) => Math.hypot(x - SUMMIT.x, z - SUMMIT.z) < SUMMIT.r + m;
  const inside = (x, z) => x > PASS.x0 && x < PASS.x1 && Math.abs(z) < PASS.z;

  // ---- the ground: exactly the road's height on the road, and between the bends a smooth mix of all of them ----
  const G = 6, nx = Math.ceil((PASS.x1 - PASS.x0) / G) + 1, nz = Math.ceil(2 * PASS.z / G) + 1, field = new Float32Array(nx * nz), anchors = [];
  for (let i = 0; i < N; i += 5) anchors.push([pts[i].x, pts[i].z, pts[i].y]);
  for (let a = 0; a < 6.28; a += 0.4) anchors.push([SUMMIT.x + Math.cos(a) * SUMMIT.r, SUMMIT.z + Math.sin(a) * SUMMIT.r, PASS.H]);
  for (let t = 0; t <= 1; t += 1 / 24) { const x = PASS.x0 + (PASS.x1 - PASS.x0) * t, z = PASS.z * (2 * t - 1); anchors.push([x, PASS.z, -2], [x, -PASS.z, -2], [PASS.x0, z, -1], [PASS.x1, z, -2]); }
  const bumps = (x, z) => 5 * Math.sin(x * 0.043 + 1.3) * Math.cos(z * 0.037) + 3 * Math.sin(x * 0.091 - z * 0.077) + 1.6 * Math.cos(x * 0.19 + z * 0.16);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = PASS.x0 + i * G, z = -PASS.z + j * G; let w = 0, h = 0;
    for (const [ax, az, ay] of anchors) { const e = (ax - x) * (ax - x) + (az - z) * (az - z), q = 1 / (e * Math.sqrt(e) + 1); w += q; h += q * ay; }
    const n = nearest(x, z), d = Math.min(n ? n.dist : 99, Math.max(0, Math.hypot(x - SUMMIT.x, z - SUMMIT.z) - SUMMIT.r + PASS.W / 2));
    const edge = Math.min(smooth(0, 60, x - PASS.x0), smooth(0, 70, PASS.z - Math.abs(z)), smooth(0, 90, PASS.x1 - x));
    h = h / w + bumps(x, z) * smooth(14, 45, d) * edge; h = h * smooth(-0.05, 0.6, edge) - 1.5 * (1 - smooth(0, 0.25, edge));
    const road = onSummit(x, z, 14) ? PASS.H : n ? n.y : h, near = 1 - smooth(PASS.W / 2 + 4, PASS.W / 2 + 20, d);
    field[j * nx + i] = h + (road - h) * near;
  }
  function ground(x, z) {
    const u = Math.max(0, Math.min(nx - 1.001, (x - PASS.x0) / G)), v = Math.max(0, Math.min(nz - 1.001, (z + PASS.z) / G)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * nx + i;
    return (field[k] * (1 - a) + field[k + 1] * a) * (1 - b) + (field[k + nx] * (1 - a) + field[k + nx + 1] * a) * b;
  }
  const HALF_ROAD = PASS.W / 2 + 2.2;
  function heightAt(x, z) {
    if (onSummit(x, z, 1)) return PASS.H;
    const n = nearest(x, z); return n && n.dist < HALF_ROAD ? n.y : ground(x, z);
  }
  /** how steep the road is here, as [metres up per metre of x, per metre of z] */
  function gradAt(x, z) { if (onSummit(x, z)) return null; const n = nearest(x, z); return n && n.dist < HALF_ROAD ? [n.tx * n.grade, n.tz * n.grade] : null; }
  const gripAt = (x, z) => { if (onSummit(x, z, 1)) return 1; const n = nearest(x, z); return n && n.dist < HALF_ROAD ? 1 : 0; };

  // ---- rails, both sides, and round the summit (open where the road comes in) ----
  const colliders = [], rails = [], EDGE = PASS.W / 2 + 1.1;
  for (const side of [1, -1]) {
    const line = [];
    for (let s = PASS.x0 - 300 + 4; s <= LENGTH; s += 0.8) { const p = at(s, side * EDGE); if (onSummit(p.x, p.z, -0.5)) continue; colliders.push({ x: p.x, z: p.z, r: 0.45, kind: 'rail' }); line.push([p.x, p.y, p.z]); }
    rails.push(line);
  }
  { const line = [], end = pts[N - 1], open = Math.asin((EDGE + 0.2) / SUMMIT.r), a0 = Math.atan2(end.z - SUMMIT.z, end.x - SUMMIT.x);
    for (let a = a0 + open; a <= a0 + 2 * Math.PI - open; a += 0.8 / SUMMIT.r) { const x = SUMMIT.x + Math.cos(a) * SUMMIT.r, z = SUMMIT.z + Math.sin(a) * SUMMIT.r; colliders.push({ x, z, r: 0.45, kind: 'rail' }); line.push([x, PASS.H, z]); }
    rails.push(line); }

  // ---- the car meet at the summit, trees and rocks on the slopes ----
  const parked = [], torii = { x: SUMMIT.x, z: SUMMIT.z + SUMMIT.r + 9 };
  for (let k = 0; k < 7; k++) { const a = -0.62 + k * 0.32, x = SUMMIT.x + Math.cos(a) * (SUMMIT.r - 5), z = SUMMIT.z + Math.sin(a) * (SUMMIT.r - 5); parked.push({ x, z, y: PASS.H, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)), paint: rand() }); }
  for (const p of parked) for (const o of [-1.2, 0, 1.2]) colliders.push({ x: p.x + Math.sin(p.yaw) * o, z: p.z + Math.cos(p.yaw) * o, r: 0.95, kind: 'car' });
  const trees = [], rocks = [];
  for (let k = 0; k < 9000 && trees.length < 1700; k++) {
    const x = PASS.x0 + 14 + rand() * (PASS.x1 - PASS.x0 - 60), z = (rand() * 2 - 1) * (PASS.z - 40), n = nearest(x, z);
    if ((n && n.dist < PASS.W / 2 + 5.5) || onSummit(x, z, 7) || Math.hypot(x - torii.x, z - torii.z) < 9 || (Math.abs(z - 266) < 13 && x < 640)) continue;
    if (!n && rand() < 0.45) continue;                                  // thicker woods along the road
    const y = ground(x, z); if (y < 0.4) continue;
    trees.push({ x, y: y - 0.25, z, s: 0.8 + rand() * 0.75, ry: rand() * 6.28, kind: rand() < 0.3 + 0.35 * smooth(20, 100, y) ? 'pine' : 'maple', hue: rand() });
  }
  for (let k = 0; k < 900 && rocks.length < 130; k++) { const x = PASS.x0 + 30 + rand() * 660, z = (rand() * 2 - 1) * 270, n = nearest(x, z); if (!n || n.dist < PASS.W / 2 + 3.4 || n.dist > 26 || onSummit(x, z, 4)) continue; rocks.push({ x, y: ground(x, z), z, s: 0.6 + rand() * 1.9, ry: rand() * 6.28 }); }
  return { pts, LENGTH, STEP, nearest, at, inside, heightAt, ground, gradAt, gripAt, onSummit, colliders, rails, parked, trees, rocks, torii, field: { data: field, nx, nz, G } };
}
/** the one mountain of the game (events and tests need its road without building the whole world) */
let one = null; export const mountain = () => one || (one = createMountain());
