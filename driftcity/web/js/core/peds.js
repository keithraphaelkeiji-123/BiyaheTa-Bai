// DRIFT CITY: people on the sidewalks (no graphics, tested in Node). Each walks round a city block at their own
// pace. They watch your car: if it comes at them, or up on the sidewalk, they jump clear, and they can never be
// hit (they are always moved out of the way). Only the people near you exist.
import { BLOCK, CURB } from './city.js';
import { rng } from './rng.js';

const INSET = 2.95, SIDE = BLOCK - 2 * INSET;   // the walking line, in from the kerb (clear of lamps and trees)
export function createPeds(world, opts = {}) {
  const rand = rng(opts.seed || 23), list = [];
  const blocks = world.blocks.filter(b => b.kind !== 'lot');
  const mid = b => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];

  function put(p, px, pz, dMin, dMax) {
    for (let k = 0; k < 30; k++) {
      const b = blocks[Math.floor(rand() * blocks.length)], [mx, mz] = mid(b);
      if (Math.abs(mx - px) > dMax + 40 || Math.abs(mz - pz) > dMax + 40) continue;
      p.b = b; p.s = rand() * SIDE * 4; p.dir = rand() < 0.5 ? 1 : -1; p.dx = p.dz = 0;
      walkTo(p); const d = Math.hypot(p.x - px, p.z - pz);
      if (d >= dMin && d <= dMax) { p.on = true; return; }
    }
    p.on = false; p.x = p.z = 9999;
  }
  /** the point on the block's walking loop, plus how far they have jumped aside */
  function walkTo(p) {
    const s = ((p.s % (SIDE * 4)) + SIDE * 4) % (SIDE * 4), side = Math.floor(s / SIDE), t = s - side * SIDE, b = p.b;
    const x0 = b.x0 + INSET, z0 = b.z0 + INSET, x1 = b.x1 - INSET, z1 = b.z1 - INSET;
    const [x, z, yaw] = side === 0 ? [x0 + t, z0, Math.PI / 2] : side === 1 ? [x1, z0 + t, 0] : side === 2 ? [x1 - t, z1, -Math.PI / 2] : [x0, z1 - t, Math.PI];
    p.x = x + p.dx + (p.lane || 0) * (side % 2 ? (side === 1 ? 1 : -1) : 0); p.z = z + p.dz + (p.lane || 0) * (side % 2 ? 0 : (side === 0 ? -1 : 1));
    p.yaw = p.dir > 0 ? yaw : yaw + Math.PI;
  }
  for (let k = 0; k < (opts.count ?? 40); k++) list.push({ id: k, x: 0, z: 0, y: CURB, yaw: 0, dx: 0, dz: 0, lane: rand() * 0.7, speed: 1.05 + rand() * 0.6, phase: rand() * 6, look: [rand(), rand(), rand(), rand()], height: 0.92 + rand() * 0.14, jump: 0, on: false });
  const api = {
    list,
    reset(px, pz) { for (const p of list) put(p, px, pz, 6, 130); },
    /** returns how many people had to jump this frame */
    update(dt, car) {
      dt = Math.min(dt, 0.1); let jumped = 0;
      for (const p of list) {
        const d0 = Math.hypot(p.x - car.x, p.z - car.z);
        if (!p.on || d0 > 150) { put(p, car.x, car.z, 55, 135); if (!p.on) continue; }
        const near = d0 < 14 && car.speed > 2.5;
        let scared = false;
        if (near) {
          // where will the car pass? time to the closest point of its path, and how close that is
          const rx = p.x - car.x, rz = p.z - car.z, v2 = car.speed * car.speed;
          const t = (rx * car.vx + rz * car.vz) / v2, cx = rx - car.vx * t, cz = rz - car.vz * t, miss = Math.hypot(cx, cz);
          if (t > -0.1 && t < 1.3 && miss < 2.6) {
            scared = true;
            // sideways, away from the car's path (either way if it is aimed exactly at them)
            let nx = cx / (miss || 1), nz = cz / (miss || 1);
            if (miss < 0.05) { nx = -car.vz / car.speed; nz = car.vx / car.speed; }
            p.dx += nx * 6.5 * dt; p.dz += nz * 6.5 * dt;
          }
        }
        if (scared && p.jump <= 0) { p.jump = 0.7; jumped++; }
        p.jump = Math.max(0, p.jump - dt);
        if (!scared) { p.s += p.speed * p.dir * dt; if (d0 > 7) { const k = Math.exp(-1.2 * dt); p.dx *= k; p.dz *= k; } }
        walkTo(p);
        // never inside the car: three circles along it push them out
        const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw), R = car.spec.width / 2 + 0.45;
        for (const o of [car.spec.length / 2 - 0.8, 0, -car.spec.length / 2 + 0.8]) {
          const ax = p.x - car.x - fx * o, az = p.z - car.z - fz * o, a = Math.hypot(ax, az);
          if (a < R) { const k = (R - a) / (a || 1); const mx = a ? ax * k : fz * R, mz = a ? az * k : -fx * R; p.dx += mx; p.dz += mz; p.x += mx; p.z += mz; }
        }
        p.scared = scared;
        p.y = world.heightAt(p.x, p.z);
        p.phase += (scared ? 14 : p.speed * 4.6) * dt;
      }
      return jumped;
    }
  };
  api.reset(opts.x ?? 0, opts.z ?? 0);
  return api;
}
