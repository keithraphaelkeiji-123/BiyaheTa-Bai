// DRIFT CITY: the rivals in a race (no graphics, tested in Node). Each one is a real car with the same physics as
// yours; a computer driver works its gas, brake and steering. They brake for corners, steer round slower cars, can be
// pushed about, and go back to the last checkpoint if they get stuck. `skill` is how close to the limit they drive;
// `top` caps their speed (m/s). Nobody gets magic speed when they fall behind.
import { CARS } from './cars.js';
import { createVehicle, updateVehicle, collideCar } from './vehicle.js';
import { collidePair } from './traffic.js';
import { ringNearest, ringPoint } from './outskirts.js';
import { eventSpot, GATE_R } from './events.js';
import { mountain } from './mountain.js';

const cl = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** the pedals and wheel for car c on its way to checkpoint `next`; lane: metres to the left of the ideal line */
export function driverInput(c, ev, next, opts = {}) {
  const { skill = 1, lane = 0, wet = 1, top = 70 } = opts, mu = c.spec.tire.muFront * wet * skill;
  let tx, tz, vt, turn = 0;   // turn: steering the bend itself needs, before correcting
  if (ev.road === 'ring') {
    const n = ringNearest(c.x, c.z), p = ringPoint(n.s + 12 + c.speed * 0.7, -5.4 + lane), q = ringPoint(n.s + 30 + c.speed * 2.2, 0);
    tx = p.x; tz = p.z; vt = Math.abs(wrap(q.yaw - ringPoint(n.s).yaw)) > 0.05 ? Math.sqrt(0.72 * mu * 9.81 * 104) : 70;
  } else if (ev.road === 'pass') {
    // the mountain: aim at a point further along the lane, and brake in time for every bend in the next 120 m
    const M = mountain(), dir = ev.dir || 1, n = M.nearest(c.x, c.z, true), right = -2.4 * dir + lane, p = M.at(n.s + dir * (5 + c.speed * 0.36), right);
    tx = p.x; tz = p.z; vt = 60; turn = M.at(n.s + dir * c.speed * 0.22).bend * dir * c.speed * c.speed / (1.25 * 9.81 * c.spec.tire.muFront * wet);
    for (let k = 0; k <= 120; k += 6) { const q = M.at(n.s + dir * k), v = Math.sqrt(0.62 * mu * 9.81 / Math.max(0.002, Math.abs(q.bend))); vt = Math.min(vt, Math.sqrt(v * v + 2 * (4.6 + 9.81 * q.grade * dir) * wet * Math.max(0, k - 6))); }
  } else {
    const a = ev.gates[next], b = ev.gates[next + 1], prev = next ? ev.gates[next - 1] : ev.start;
    const d = Math.hypot(a.x - c.x, a.z - c.z), turn = b ? wrap(Math.atan2(b.x - a.x, b.z - a.z) - Math.atan2(a.x - prev.x, a.z - prev.z)) : 0;
    // look along the leg; near the corner, past it along the next leg
    const look = 7 + c.speed * 0.35, L = Math.hypot(a.x - prev.x, a.z - prev.z) || 1, ux = (a.x - prev.x) / L, uz = (a.z - prev.z) / L;
    const ahead = Math.max(0, (c.x - prev.x) * ux + (c.z - prev.z) * uz) + look;
    if (ahead < L || !b) { tx = prev.x + ux * ahead + uz * lane; tz = prev.z + uz * ahead - ux * lane; }
    else { const m = Math.hypot(b.x - a.x, b.z - a.z), k = ahead - L, vx = (b.x - a.x) / m, vz = (b.z - a.z) / m; tx = a.x + vx * k + vz * lane; tz = a.z + vz * k - vx * lane; }
    const corner = Math.abs(turn) > 1 ? Math.sqrt(0.75 * mu * 9.81 * 13) : Math.abs(turn) > 0.35 ? Math.sqrt(0.7 * mu * 9.81 * 32) : 60;
    vt = Math.sqrt(corner * corner + 2 * 6.5 * wet * Math.max(0, d - 10));
  }
  const e = wrap(Math.atan2(tx - c.x, tz - c.z) - c.yaw);
  if (Math.abs(e) > 0.6) vt = Math.min(vt, 9);
  vt = Math.min(vt, top);
  const fast = cl((c.speed - 24) / 16, 0, 1);   // on the highway: firmer hands, but calm (no weaving)
  // smooth on the gas while turning or sliding (a strong car spins its rear wheels otherwise), and steer into a slide
  const slide = Math.max(0, Math.abs(c.slip) - 0.05), strong = c.spec.engine.maxTorque * c.spec.final / c.spec.mass / 0.75;
  const gas = Math.max(0, 1 - slide * 5) * (Math.abs(e) > 0.25 ? 0.45 : 1) / Math.max(1, 1 + (strong - 1) * Math.min(1, Math.abs(c.steer) * 8 + slide * 8));
  return { throttle: c.speed < vt ? gas : 0, brake: c.speed > vt + 1 ? (slide > 0.15 ? 0.3 : 0.8) : 0, steer: cl(turn + e * (2.4 + fast * 1.6) - c.r * fast * 0.5 + (c.forward > 4 && Math.abs(c.slip) > 0.08 ? (c.slip - Math.sign(c.slip) * 0.08) * 1.8 : 0), -1, 1) };
}

/** the rivals of a race, standing on the grid. world: { heightAt, gripAt, nearby, wetGrip } */
export function createRacers(ev, world) {
  const cars = ev.rivals.map((r, k) => Object.assign(createVehicle({ ...CARS[r.car], assist: 1 }, ev.grid[k]), {
    rival: r, next: 0, done: 0, lane: 0, stuck: 0, home: (k % 2 ? 1 : -1) * 1.5, input: { throttle: 0, brake: 0, steer: 0 }
  }));
  let me = null;
  const phys = cars.map((c, k) => ({
    heightAt: world.heightAt, gripAt: world.gripAt, gradAt: world.gradAt, get wetGrip() { return world.wetGrip || 1; },
    collide(p) { collideCar(p, world.nearby); for (let j = 0; j < cars.length; j++) if (j !== k) hit(p, cars[j]); if (me) hit(p, me); }
  }));
  const hit = (a, b) => { if (Math.abs(a.x - b.x) < 6 && Math.abs(a.z - b.z) < 6) collidePair(a, b); };
  /** how far along the route: whole checkpoints first, then the distance to the next one */
  const along = (next, x, z) => { const g = ev.gates[next]; return next * 1e4 - (g ? Math.hypot(g.x - x, g.z - z) : 0); };
  return {
    cars,
    /** called inside your car's physics steps */
    collide(p) { for (const c of cars) hit(p, c); },
    /** elapsed: the race clock; player: your car */
    update(dt, elapsed, player) {
      me = player;
      cars.forEach((c, k) => {
        if (c.done) { updateVehicle(c, { brake: c.speed > 1 ? 0.5 : 0, steer: 0 }, dt, phys[k]); return; }
        const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); let want = c.home, slow = 99;
        for (const o of [...cars, player]) {
          if (!o || o === c) continue;
          const dx = o.x - c.x, dz = o.z - c.z, f = dx * fx + dz * fz, left = dx * fz - dz * fx;
          if (f < 1 || f > 9 + c.speed * 0.7 || Math.abs(left) > 2.4) continue;
          want = left > 0 ? -2.6 : 2.6;                                  // go round on the emptier side
          if (f < 6.5 && Math.abs(left) < 1.6) slow = Math.min(slow, Math.max(4, o.speed - 0.5));
        }
        c.lane += (want - c.lane) * Math.min(1, dt * 1.6);
        c.input = driverInput(c, ev, c.next, { skill: c.rival.skill, lane: c.lane, wet: world.wetGrip || 1, top: Math.min(slow, c.rival.top || 70) });
        updateVehicle(c, c.input, dt, phys[k]);
        const g = ev.gates[c.next];
        if (Math.hypot(c.x - g.x, c.z - g.z) < (ev.gateR || GATE_R) + 1.5) { c.next++; if (c.next >= ev.gates.length) c.done = elapsed; }
        c.stuck = c.speed < 1 ? c.stuck + dt : 0;
        if (c.stuck > 2.5) {
          const s = eventSpot({ ev, next: c.next });
          if (!player || Math.hypot(player.x - s.x, player.z - s.z) > 8) { Object.assign(c, { x: s.x, z: s.z, yaw: s.yaw, vx: 0, vz: 0, r: 0, stuck: 0, reversing: false }); }
        }
      });
    },
    /** your place right now, 1 = first */
    place(next, x, z) { const mine = along(next, x, z); return 1 + cars.filter(c => c.done || along(c.next, c.x, c.z) > mine).length; }
  };
}
