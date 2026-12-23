// A computer driver for the tests: drives an event's route with the real car physics and the real city, using
// only gas, brake and steering. It is careful rather than fast, so a medal it can win is a fair medal.
import { startEvent, updateEvent } from '../web/js/core/events.js';
import { createVehicle, updateVehicle, collideCar } from '../web/js/core/vehicle.js';
import { ringNearest, ringPoint } from '../web/js/core/outskirts.js';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export function driveEvent(ev, spec, w, wet = 1) {
  const world = { heightAt: w.heightAt, gripAt: w.gripAt, wetGrip: wet, collide: c => collideCar(c, w.nearby) };
  const c = createVehicle({ ...spec, assist: 1 }, ev.start), run = startEvent(ev); run.phase = 'run';
  let hits = 0, t = 0;
  const splits = [], mu = spec.tire.muFront * wet;
  while (t < 300 && run.phase !== 'done') {
    let tx, tz, vt;
    if (ev.road === 'ring') {
      const n = ringNearest(c.x, c.z), p = ringPoint(n.s + 12 + c.speed * 0.7, -5.4), q = ringPoint(n.s + 30 + c.speed * 2.2, 0);
      tx = p.x; tz = p.z;
      vt = Math.abs(wrap(q.yaw - ringPoint(n.s).yaw)) > 0.05 ? Math.sqrt(0.72 * mu * 9.81 * 104) : 70;
    } else {
      const a = ev.gates[run.next], b = ev.gates[run.next + 1], prev = run.next ? ev.gates[run.next - 1] : ev.start;
      const d = Math.hypot(a.x - c.x, a.z - c.z);
      const inA = Math.atan2(a.x - prev.x, a.z - prev.z), turn = b ? wrap(Math.atan2(b.x - a.x, b.z - a.z) - inA) : 0;
      // look along the leg; near the corner, past it along the next leg
      const look = 7 + c.speed * 0.35, L = Math.hypot(a.x - prev.x, a.z - prev.z) || 1, ux = (a.x - prev.x) / L, uz = (a.z - prev.z) / L;
      const along = Math.max(0, (c.x - prev.x) * ux + (c.z - prev.z) * uz), ahead = along + look;
      if (ahead < L || !b) { tx = prev.x + ux * ahead; tz = prev.z + uz * ahead; }
      else { const m = Math.hypot(b.x - a.x, b.z - a.z), k = ahead - L; tx = a.x + (b.x - a.x) / m * k; tz = a.z + (b.z - a.z) / m * k; }
      const corner = Math.abs(turn) > 1 ? Math.sqrt(0.75 * mu * 9.81 * 13) : Math.abs(turn) > 0.35 ? Math.sqrt(0.7 * mu * 9.81 * 32) : 60;
      vt = Math.sqrt(corner * corner + 2 * 6.5 * wet * Math.max(0, d - 10));
    }
    const e = wrap(Math.atan2(tx - c.x, tz - c.z) - c.yaw);
    if (Math.abs(e) > 0.6) vt = Math.min(vt, 9);
    updateVehicle(c, { throttle: c.speed < vt ? (Math.abs(e) > 0.25 ? 0.45 : 1) : 0, brake: c.speed > vt + 1 ? 0.8 : 0, steer: cl(e * 2.4, -1, 1) }, 1 / 60, world);
    if (c.impact > 2) hits++;
    if (updateEvent(run, c, 1 / 60) === 'gate') splits.push(Math.round(t * 10) / 10);
    t += 1 / 60;
  }
  return { run, hits, t, splits, at: [c.x, c.z] };
}
