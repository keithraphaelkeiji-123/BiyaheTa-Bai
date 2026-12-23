// DRIFT CITY: traffic (no graphics, tested in Node). Computer cars that keep to their lane, follow at a safe
// distance, stop at red lights, take turns at crossings, give way when turning left, turn corners, and brake
// (and hoot) if you block them. Some also circle the ring road. If you hit one it is knocked about with real
// momentum, stops with its hazard lights on, and is replaced once you are far away.
// Only the cars around you exist: ones left far behind come back on another street nearby.
import { roadAt, N, ROAD, LANE } from './city.js';
import { ringPoint, RING_LENGTH } from './outskirts.js';
import { signalFor, hasSignal } from './signals.js';
import { collideCar, noteHit } from './vehicle.js';
import { rng } from './rng.js';

const OFF = LANE / 2 + 0.2;                    // lane middle, from the road's centre line
const EDGE = ROAD / 2;                         // a crossing starts here, from its middle
const STOP = EDGE + 3.4;                       // where the middle of a waiting car stands
export const TYPES = [
  { id: 'coupe', length: 4.1, width: 1.76, mass: 1150, share: 0.34 },
  { id: 'sedan', length: 4.75, width: 1.9, mass: 1500, share: 0.3 },
  { id: 'taxi', length: 4.75, width: 1.9, mass: 1500, share: 0.18 },
  { id: 'van', length: 5.2, width: 2.0, mass: 2100, share: 0.18 }
];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const laneYaw = (axis, dir) => axis === 'z' ? (dir > 0 ? 0 : Math.PI) : dir * Math.PI / 2;
/** a point on a lane: axis, direction, road number, distance along the axis */
const lanePoint = (axis, dir, i, p) => axis === 'z' ? { x: roadAt(i) - dir * OFF, z: p } : { x: p, z: roadAt(i) + dir * OFF };

export function createTraffic(world, opts = {}) {
  const rand = rng(opts.seed || 11);
  const cars = [], events = [], hits = [];
  let speedK = 1, closed = null;
  /** is the piece of street between crossings k and k + 1 closed to traffic? */
  const shut = (axis, i, k) => !!closed && closed.axis === axis && closed.i === i && closed.k === k;

  function newCar(k, ring) {
    let r = rand(), type = 0; while (type < TYPES.length - 1 && r > TYPES[type].share) { r -= TYPES[type].share; type++; }
    const T = TYPES[type];
    return {
      id: k, type, ring, paint: rand(), spec: T, inertia: T.mass * (T.length ** 2 + T.width ** 2) / 12,
      x: 0, z: 0, y: 0, yaw: 0, v: 0, vx: 0, vz: 0, r: 0, impact: 0, cruise: 9.5 + rand() * 3,
      mode: 'lane', brake: false, waited: 0, blocked: 0, still: 0, near: 99, hitAt: 0
    };
  }
  /** picks what to do at the next crossing: mostly straight on, sometimes a turn; never out of the grid */
  function choose(c) {
    const node = c.axis === 'z' ? [c.i, c.to] : [c.to, c.i];
    const h = c.axis === 'z' ? [0, c.dir] : [c.dir, 0];
    const outs = [['straight', h, 3], ['left', [h[1], -h[0]], 1], ['right', [-h[1], h[0]], 1.4]]
      .filter(([, d]) => { const a = node[0] + d[0], b = node[1] + d[1]; return a >= 0 && b >= 0 && a <= N && b <= N && !(d[1] ? shut('z', node[0], Math.min(node[1], b)) : shut('x', node[1], Math.min(node[0], a))); });
    let total = 0; for (const o of outs) total += o[2];
    let r = rand() * total, pick = outs[0];
    for (const o of outs) { if (r <= o[2]) { pick = o; break; } r -= o[2]; }
    c.node = node; c.turn = pick[0];
    const d = pick[1], axis = d[1] ? 'z' : 'x', dir = d[1] || d[0];
    c.out = { axis, dir, i: axis === 'z' ? node[0] : node[1], to: (axis === 'z' ? node[1] : node[0]) + dir };
  }
  const along = c => c.axis === 'z' ? c.z : c.x;
  const free = (x, z, d, me) => cars.every(o => o === me || o.mode === 'none' || Math.hypot(o.x - x, o.z - z) > d);

  /** puts a car on a random street (or on the ring) between dMin and dMax metres from the player */
  function spawn(c, px, pz, dMin, dMax) {
    for (let k = 0; k < 40; k++) {
      if (c.ring) {
        const dir = rand() < 0.5 ? 1 : -1, off = -dir * (OFF + (rand() < 0.5 ? LANE : 0));
        const s = rand() * RING_LENGTH, p = ringPoint(s, off), d = Math.hypot(p.x - px, p.z - pz);
        if (d < dMin || d > dMax * 1.7 || !free(p.x, p.z, 22, c)) continue;
        Object.assign(c, { mode: 'ring', s, dir, off, x: p.x, z: p.z, yaw: wrap(p.yaw + (dir > 0 ? 0 : Math.PI)), v: 18, cruise: 20 + rand() * 6 });
      } else {
        const axis = rand() < 0.5 ? 'z' : 'x', dir = rand() < 0.5 ? 1 : -1, i = Math.floor(rand() * (N + 1)), from = Math.floor(rand() * N);
        if (shut(axis, i, from)) continue;
        const p = roadAt(from) + EDGE + 6 + rand() * (roadAt(1) - roadAt(0) - 2 * EDGE - 14), q = lanePoint(axis, dir, i, p), d = Math.hypot(q.x - px, q.z - pz);
        if (d < dMin || d > dMax || !free(q.x, q.z, 13, c)) continue;
        Object.assign(c, { mode: 'lane', axis, dir, i, to: dir > 0 ? from + 1 : from, x: q.x, z: q.z, yaw: laneYaw(axis, dir), v: 7 });
        choose(c);
      }
      Object.assign(c, { vx: 0, vz: 0, r: 0, waited: 0, blocked: 0, still: 0, near: 99, touched: false, hitAt: 0, brake: false });
      return true;
    }
    c.mode = 'none'; c.x = c.z = 9999; return false;
  }

  /** may this car drive into the crossing now? */
  function mayEnter(c, time) {
    const [ix, iz] = c.node;
    if (hasSignal(ix, iz) && signalFor(c.axis, time) !== 'g') return false;
    for (const o of cars) {
      if (o === c || o.mode === 'none') continue;
      if (o.mode === 'turn' && o.node[0] === ix && o.node[1] === iz) {
        const opposite = o.axis === c.axis && o.dir !== c.dir;
        if (o.axis !== c.axis || (opposite && (o.turn === 'left' || c.turn === 'left'))) return false;
      }
      // turning left across oncoming cars: let them go first (but not for ever)
      if (c.turn === 'left' && c.waited < 5 && o.mode === 'lane' && o.axis === c.axis && o.i === c.i && o.dir !== c.dir && o.to === c.to && o.turn !== 'left' && o.v > 2) {
        if (Math.abs(along(o) - roadAt(c.to)) < 26) return false;
      }
      // the street I am going into must have room for me (no blocking the crossing)
      const e = lanePoint(c.out.axis, c.out.dir, c.out.i, roadAt(c.out.axis === 'z' ? iz : ix) + c.out.dir * (EDGE + 3));
      const [al, ac] = c.out.axis === 'z' ? [o.z - e.z, o.x - e.x] : [o.x - e.x, o.z - e.z];
      if (o.v < 4 && Math.abs(al) < 6.5 && Math.abs(ac) < 1.6) return false;
    }
    return true;
  }
  function enter(c) {
    const [ix, iz] = c.node, o = c.out;
    const a = lanePoint(c.axis, c.dir, c.i, along(c));
    const b = lanePoint(o.axis, o.dir, o.i, roadAt(o.axis === 'z' ? iz : ix) + o.dir * EDGE);
    // the bend: from here, round the point where the two lanes cross, to the start of the new lane
    const m = c.turn === 'straight' ? { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 } : c.axis === 'z' ? { x: a.x, z: b.z } : { x: b.x, z: a.z };
    let len = 0, q = a;
    for (let k = 1; k <= 8; k++) { const p = bez(a, m, b, k / 8); len += Math.hypot(p.x - q.x, p.z - q.z); q = p; }
    c.mode = 'turn'; c.path = { a, m, b, len }; c.t = 0; c.waited = 0;
  }

  /** the clear distance ahead: other cars and the player, in a corridor as wide as this car */
  function gapAhead(c, player) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); let gap = 99, by = null;
    const look = (o, l) => {
      const dx = o.x - c.x, dz = o.z - c.z, f = dx * fx + dz * fz;
      if (f < 0.5 || f > 40) return;
      const side = Math.abs(dx * fz - dz * fx), wide = c.mode === 'turn' ? 1.5 : 1.75;
      if (side > wide + (o === player ? Math.abs(Math.sin(wrap(o.yaw - c.yaw))) * 1.2 : 0)) return;
      const d = f - l / 2 - c.spec.length / 2; if (d < gap) { gap = d; by = o; }
    };
    for (const o of cars) if (o !== c && o.mode !== 'none' && Math.abs(o.x - c.x) < 42 && Math.abs(o.z - c.z) < 42) {
      // in a crossing, cars that are also in it are handled by the right-of-way rules (no staring contests)
      if (c.mode === 'turn' && o.mode === 'turn' && o.axis !== c.axis) continue;
      look(o, o.spec.length);
    }
    if (player) look(player, player.spec.length);
    return { gap, by };
  }

  function drive(c, dt, time, player) {
    const { gap, by } = gapAhead(c, player);
    let want = c.cruise * speedK * (c.mode === 'turn' && c.turn !== 'straight' ? 0.55 : 1);
    if (gap < 99) want = Math.min(want, Math.max(0, Math.sqrt(2 * 3.2 * Math.max(0, gap - 2.2)) * 0.9 + (by && by.v ? by.v * 0.25 : 0)));
    if (gap < 2) want = 0;
    if (c.mode === 'lane') {
      const d = (roadAt(c.to) - along(c)) * c.dir - STOP;   // to the stop line
      const go = d < 22 && mayEnter(c, time);
      if (d < 22 && !go) want = Math.min(want, Math.sqrt(2 * 3 * Math.max(0, d)));
      else if (d < 14 && c.turn !== 'straight') want = Math.min(want, c.cruise * 0.6);
      if (!go && d < 1.2) c.waited += dt;
      if (d <= 0.3 && go) enter(c);
      else if (d <= 0) { want = 0; c.v = Math.min(c.v, 0.5); }
    }
    const a = want > c.v ? 2.6 : -7.5;
    c.brake = want < c.v - 0.4 || (want < 0.3 && c.v < 0.5);
    c.v = want > c.v ? Math.min(want, c.v + a * dt) : Math.max(want, c.v + a * dt);
    if (c.v < 0.3) c.still += dt; else c.still = 0;
    // stuck behind the player: hoot now and then
    if (by === player && player && c.v < 0.5 && gap < 9) { c.blocked += dt; if (c.blocked > 2.5) { c.blocked = -6; events.push({ type: 'horn', x: c.x, z: c.z }); } } else if (c.blocked > 0) c.blocked = 0;
    // move along the lane, the bend or the ring
    const step = c.v * dt;
    if (c.mode === 'lane') {
      const fx = Math.sin(laneYaw(c.axis, c.dir)), fz = Math.cos(laneYaw(c.axis, c.dir));
      c.x += fx * step; c.z += fz * step;
      const q = lanePoint(c.axis, c.dir, c.i, along(c)); c.x = q.x; c.z = q.z;
      c.yaw = laneYaw(c.axis, c.dir);
    } else if (c.mode === 'turn') {
      const P = c.path; c.t = Math.min(1, c.t + step / P.len);
      const p = bez(P.a, P.m, P.b, c.t), t = c.t, k = 1 - t;
      const tx = 2 * k * (P.m.x - P.a.x) + 2 * t * (P.b.x - P.m.x), tz = 2 * k * (P.m.z - P.a.z) + 2 * t * (P.b.z - P.m.z);
      c.x = p.x; c.z = p.z; c.yaw = Math.atan2(tx, tz);
      if (c.t >= 1) { Object.assign(c, c.out, { mode: 'lane' }); choose(c); }
    } else if (c.mode === 'ring') {
      c.s += step * c.dir; const p = ringPoint(c.s, c.off);
      c.x = p.x; c.z = p.z; c.yaw = wrap(p.yaw + (c.dir > 0 ? 0 : Math.PI));
    }
    c.vx = Math.sin(c.yaw) * c.v; c.vz = Math.cos(c.yaw) * c.v;
  }

  /** a car that was hit slides and spins to a stop, bouncing off walls */
  function slide(c, dt) {
    const sp = Math.hypot(c.vx, c.vz), k = Math.max(0, 1 - 6.5 * dt / Math.max(sp, 0.01));
    c.vx *= k; c.vz *= k; c.r *= Math.max(0, 1 - 2.2 * dt);
    c.x += c.vx * dt; c.z += c.vz * dt; c.yaw += c.r * dt; c.v = 0; c.impact = 0; c.brake = true;
    collideCar(c, world.nearby);
    c.hitAt += dt;
  }

  const count = opts.count ?? 18, ringN = opts.ring ?? 6;
  for (let k = 0; k < count + ringN; k++) cars.push(newCar(k, k >= count));
  let active = true;
  const api = {
    cars, spawn,
    get active() { return active; },
    /** events run on closed roads: false clears the streets, true brings the traffic back */
    setActive(on, px = 0, pz = 0) { active = on; for (const c of cars) { if (on) spawn(c, px, pz, 45, 230); else { c.mode = 'none'; c.x = c.z = 9999; } } },
    /** closes one piece of street (axis, road i, between crossings k and k + 1), or opens it again (null); call reset after */
    close(street) { closed = street; },
    /** moves any traffic standing where your car is about to be put back */
    makeRoom(x, z, r = 9) { if (active) for (const c of cars) if (c.mode !== 'none' && Math.hypot(c.x - x, c.z - z) < r) spawn(c, x, z, 60, 230); },
    reset(px, pz) { for (const c of cars) spawn(c, px, pz, 28, 230); },
    /** the player's car against the traffic; called in every small physics step, so nothing is driven through */
    collide(p) {
      if (!active) return;
      for (const c of cars) {
        if (c.mode === 'none' || Math.abs(c.x - p.x) > 6 || Math.abs(c.z - p.z) > 6) continue;
        const j = collidePair(p, c); if (!j) continue;
        if (c.mode !== 'hit') { c.mode = 'hit'; c.hitAt = 0; }
        c.near = 99; c.touched = true;
        if (j > 1) hits.push({ type: 'hit', speed: j });
      }
    },
    /**
     * One frame. player: the player's car or null; time: the traffic light clock; wetGrip: 1 dry.
     * Returns events: { type: 'horn' | 'hit' | 'near', ... }
     */
    update(dt, time, player, wetGrip = 1) {
      events.length = 0; events.push(...hits); hits.length = 0;
      if (!active) return events;
      speedK = wetGrip < 0.95 ? 0.85 : 1;
      dt = Math.min(dt, 0.1);
      const n = Math.max(1, Math.ceil(dt / 0.034)), h = dt / n;
      const px = player ? player.x : 0, pz = player ? player.z : 0;
      for (let k = 0; k < n; k++) for (const c of cars) {
        if (c.mode === 'none') continue;
        if (c.mode === 'hit') slide(c, h); else drive(c, h, time + k * h, player);
      }
      for (const c of cars) {
        const d = Math.hypot(c.x - px, c.z - pz);
        if (c.mode === 'none') { if (rand() < 0.05) spawn(c, px, pz, 90, 230); continue; }
        if (d > (c.ring ? 420 : 270) || (c.mode === 'hit' && c.hitAt > 4 && d > 55) || (c.still > 40 && d > 60)) { spawn(c, px, pz, 110, 230); continue; }
        if (player && d < 9) touch(c, player, d);
        else if (c.near < 99) { near(c); }
      }
      return events;
    }
  };

  function touch(c, p, d) {
    // how close did we pass (sideways gap between the two cars' sides)
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), dx = c.x - p.x, dz = c.z - p.z;
    const f = Math.abs(dx * fx + dz * fz), side = Math.abs(dx * fz - dz * fx) - (c.spec.width + p.spec.width) / 2;
    if (f < 2.5 && p.speed > 14 && Math.hypot(p.vx - c.vx, p.vz - c.vz) > 8 && !c.touched && c.mode !== 'hit') c.near = Math.min(c.near, side);
    if (d > 7.5) near(c);
  }
  function near(c) {
    if (c.near < 1.15 && !c.touched) events.push({ type: 'near', gap: Math.max(0, c.near) });
    c.near = 99; c.touched = false;
  }
  api.reset(opts.x ?? 0, opts.z ?? 0);
  return api;
}
function bez(a, m, b, t) { const k = 1 - t; return { x: k * k * a.x + 2 * k * t * m.x + t * t * b.x, z: k * k * a.z + 2 * k * t * m.z + t * t * b.z }; }

/**
 * Two cars touching: each is three circles along its length. Pushes them apart and exchanges momentum (both
 * have mass and can spin). Returns the closing speed of the hit in m/s (0 = not touching).
 */
export function collidePair(a, b, e = 0.2) {
  const ra = a.spec.width / 2, rb = b.spec.width / 2, la = a.spec.length / 2 - ra, lb = b.spec.length / 2 - rb;
  const ax = Math.sin(a.yaw), az = Math.cos(a.yaw), bx = Math.sin(b.yaw), bz = Math.cos(b.yaw);
  const ma = a.spec.mass, mb = b.spec.mass;
  let hard = 0;
  for (const oa of [la, 0, -la]) for (const ob of [lb, 0, -lb]) {
    const pax = a.x + ax * oa, paz = a.z + az * oa, pbx = b.x + bx * ob, pbz = b.z + bz * ob;
    let nx = pax - pbx, nz = paz - pbz; const d = Math.hypot(nx, nz) || 1e-6, pen = ra + rb - d;
    if (pen <= 0) continue;
    nx /= d; nz /= d;
    const sa = mb / (ma + mb); a.x += nx * pen * sa; a.z += nz * pen * sa; b.x -= nx * pen * (1 - sa); b.z -= nz * pen * (1 - sa);
    // the touching point, half way between the two circles, seen from each car's middle
    const cx = (pax + pbx) / 2, cz = (paz + pbz) / 2, rax = cx - a.x, raz = cz - a.z, rbx = cx - b.x, rbz = cz - b.z;
    const vx = (a.vx + a.r * raz) - (b.vx + b.r * rbz), vz = (a.vz - a.r * rax) - (b.vz - b.r * rbx), vn = vx * nx + vz * nz;
    hard = Math.max(hard, 0.01);
    if (vn >= 0) continue;
    const ka = raz * nx - rax * nz, kb = rbz * nx - rbx * nz;
    const j = -(1 + e) * vn / (1 / ma + 1 / mb + ka * ka / a.inertia + kb * kb / b.inertia);
    a.vx += j * nx / ma; a.vz += j * nz / ma; a.r += ka * j / a.inertia;
    b.vx -= j * nx / mb; b.vz -= j * nz / mb; b.r -= kb * j / b.inertia;
    hard = Math.max(hard, -vn);
    noteHit(a, cx, cz, nx, nz, -vn); noteHit(b, cx, cz, -nx, -nz, -vn);
  }
  if (hard > 0.01) { a.impact = Math.max(a.impact || 0, hard); b.impact = Math.max(b.impact || 0, hard); }
  return hard;
}
