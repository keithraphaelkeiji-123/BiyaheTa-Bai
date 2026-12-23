// DRIFT CITY: vehicle physics. A "bicycle" car model with real tyre forces, which is what makes drifting
// controllable (a general physics box on springs slides like soap):
// - each axle grips with a tyre curve (grip rises with slip angle, then falls off when the tyre slides)
// - weight moves to the front when braking and to the rear when accelerating, changing each axle's grip
// - rear-wheel drive: too much throttle uses up the rear tyres' grip, so the rear steps out (power oversteer)
// - the handbrake locks the rear wheels: they slide, and the car rotates into a drift
// - an engine with a torque curve and automatic gears; aerodynamic drag and rolling resistance
// - speed-sensitive steering; collisions with buildings and walls (the car bounces and spins off)
// No graphics here: it is tested in Node. Yaw 0 = facing +z; positive yaw and steer = to the left.

const G = 9.81;
export const STEP = 1 / 120;   // the longest physics step

export function createVehicle(spec, at = {}) {
  const L = spec.wheelbase, a = spec.frontToCg, b = L - a;
  return {
    spec, a, b, L,
    inertia: spec.mass * (spec.length * spec.length + spec.width * spec.width) / 12 * 1.1,
    x: at.x || 0, z: at.z || 0, y: 0, yaw: at.yaw || 0,
    vx: 0, vz: 0, r: 0,          // world velocity, yaw rate
    steer: 0, steerIn: 0,        // wheel angle, smoothed input
    gear: 1, rpm: spec.engine.idle, shiftT: 0,
    ax: 0, ay: 0,                // smoothed body accelerations (for weight transfer and the suspension)
    pitch: 0, roll: 0, pitchV: 0, rollV: 0,
    speed: 0, forward: 0, slip: 0, rearSlide: 0, wheelSpin: 0, frontSpin: 0, rearSpin: 0,
    throttle: 0, braking: 0, handbrake: false, reversing: false,
    climb: 0, bank: 0,           // the slope under the car: nose up, left side up (radians)
    impact: 0, hit: null, power: 1, surface: 1, nos: 1, boosting: false   // the nitro bottle, 0..1
  };
}

/** tyre lateral force for a slip angle (simplified "magic formula"), as a fraction of the load */
const tyre = (slip, B, C) => Math.sin(C * Math.atan(B * slip));

/** engine torque at an rpm, as a fraction of the maximum: rises to the peak, then falls a little towards the redline */
function torqueAt(rpm, e) {
  if (rpm >= e.redline) return 0;   // rev limiter
  if (rpm <= e.peakRpm) return 0.62 + 0.38 * Math.sin((rpm / e.peakRpm) * Math.PI / 2);
  return 1 - 0.28 * (rpm - e.peakRpm) / (e.redline - e.peakRpm);
}

/**
 * Advances the car by dt seconds, in equal steps of at most STEP. (Every frame moves the car by exactly its own
 * time: with fixed steps, screens faster than 60 Hz showed some frames with no movement at all, which stutters.) input = { throttle 0..1, brake 0..1, steer -1 (right)..1 (left),
 * handbrake: bool }. world = { heightAt(x, z), collide(car) }.
 */
export function updateVehicle(c, input, dt, world) {
  dt = Math.min(dt, 0.1);
  c.impact = 0; c.hit = null;
  const n = Math.ceil(dt / STEP - 1e-6);
  for (let k = 0; k < n; k++) step(c, input, dt / n, world);
}

function step(c, input, dt, world) {
  const s = c.spec, t = s.tire, m = s.mass;
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);   // forward
  const lx = Math.cos(c.yaw), lz = -Math.sin(c.yaw);  // left
  let u = c.vx * fx + c.vz * fz;                      // forward speed
  let w = c.vx * lx + c.vz * lz;                      // sideways speed (left +)
  const speed = Math.hypot(c.vx, c.vz);
  // the ground under the car: grass and dirt grip less than asphalt and drag more
  const surf = world && world.gripAt ? world.gripAt(c.x, c.z) : 1;
  c.surface = surf;
  // rain: a wet road grips less everywhere (world.wetGrip, 1 = dry)
  const wet = world && world.wetGrip ? world.wetGrip : 1;
  const muF = t.muFront * surf * wet, muR = t.muRear * surf * wet;

  // ---- driver: S brakes while rolling forward and reverses once stopped; W brakes while rolling backwards ----
  const tIn = input.throttle || 0, bIn = input.brake || 0;
  // S must be held for a moment at a stop before the car reverses (so braking to a stop does not jump backwards)
  c.stopT = (!c.reversing && bIn > 0.1 && tIn < 0.1 && Math.abs(u) < 0.5) ? (c.stopT || 0) + dt : 0;
  if (c.stopT > 0.3) { c.reversing = true; c.stopT = 0; }
  if (c.reversing && tIn > 0.1 && u > -0.5) c.reversing = false;
  let throttle, brake;
  if (c.reversing) { throttle = bIn; brake = u < -0.5 ? tIn : 0; }
  else { throttle = tIn; brake = bIn; }
  c.throttle = throttle; c.braking = brake; c.handbrake = !!input.handbrake;

  // ---- steering: smoothed. At speed, full lock only asks for about what the tyres can give (so the car does
  // not plough or snap at 100 km/h), but you can always countersteer as far as the car is sliding ----
  c.steerIn += (Math.max(-1, Math.min(1, input.steer || 0)) - c.steerIn) * Math.min(1, dt * s.steerSpeed * 2.2);
  const au = Math.max(Math.abs(u), 1);
  const grip = Math.min(s.maxSteer, Math.max(0.025, 1.25 * c.L * muF * G / (au * au)));
  const drift = Math.atan2(w, Math.max(Math.abs(u), 2));
  let lock = grip;
  if (c.steerIn * drift > 0 && u > 2) lock = Math.min(s.maxSteer, grip + Math.abs(drift));
  // pulling the handbrake is a deliberate "throw it sideways": let the wheels turn further while it is held
  if (input.handbrake && u > 2) lock = Math.max(lock, s.maxSteer * 0.38);
  c.steer = c.steerIn * lock;

  // ---- gears (automatic) and engine ----
  const ratio = c.reversing ? s.reverse : s.gears[c.gear - 1];
  const wheelRpm = Math.abs(u) / s.wheelRadius * 60 / (2 * Math.PI);
  const freeRpm = wheelRpm * ratio * s.final;
  c.shiftT = Math.max(0, c.shiftT - dt);
  if (!c.reversing && c.shiftT <= 0) {
    if (freeRpm > s.engine.redline * 0.93 && c.gear < s.gears.length && throttle > 0.2 && c.rearSlide < 0.5) { c.gear++; c.shiftT = 0.22; }
    else if (c.gear > 1 && freeRpm < s.engine.peakRpm * 0.48) { c.gear--; c.shiftT = 0.15; }
  }
  if (c.reversing) c.gear = 1;
  // wheelspin lets the revs climb past what the road speed allows (seen on the rev counter and heard later)
  const spinRpm = c.rearSlide * 2500 * throttle;
  const targetRpm = Math.max(s.engine.idle + throttle * 600, Math.min(s.engine.redline * 1.01, freeRpm + spinRpm));
  c.rpm += (targetRpm - c.rpm) * Math.min(1, dt * 12);
  const shifting = c.shiftT > 0.05;
  const engineTorque = shifting ? 0 : s.engine.maxTorque * torqueAt(Math.max(c.rpm, s.engine.idle), s.engine) * throttle * (c.power ?? 1);
  let drive = engineTorque * ratio * s.final * s.efficiency / s.wheelRadius;   // newtons at the rear wheels
  if (c.reversing) drive = -drive;

  // ---- weight transfer: braking loads the front, accelerating the rear ----
  const transfer = m * c.ax * s.cgHeight / c.L;
  const Wf = Math.max(m * G * 0.12, m * G * c.b / c.L - transfer);
  const Wr = Math.max(m * G * 0.12, m * G * c.a / c.L + transfer);

  // ---- tyre slip angles (low speeds are softened so a parked car does not twitch) ----
  const ua = Math.max(Math.abs(u), 2.5), dir = u < -0.3 ? -1 : 1;
  const slipF = Math.atan2(w + c.a * c.r, ua) - c.steer * dir;
  const slipR = Math.atan2(w - c.b * c.r, ua);
  let Fyf = -muF * Wf * tyre(slipF, t.B, t.C);
  let Fyr = -muR * Wr * tyre(slipR, t.B, t.C);

  // ---- longitudinal forces: drive at the rear; brakes 65 % front; the handbrake locks the rear ----
  const sgn = Math.abs(u) > 0.05 ? Math.sign(u) : 0;
  let Fxf = -sgn * s.brake * brake * 0.65;
  let Fxr = drive - sgn * s.brake * brake * 0.35;
  const maxF = muF * Wf, maxR = muR * Wr;
  let rearSlide = 0;
  // throttle in a slide: spinning rear tyres give up side grip and push the car forwards instead. This is how
  // a drift is held with the throttle (a car this light needs a little help, so the push is slightly boosted)
  const sliding = Math.max(0, Math.min(1, (Math.abs(slipR) - 0.12) / 0.2));
  if (!c.reversing && throttle > 0 && sliding > 0 && u > 3) {
    Fyr *= 1 - 0.5 * throttle * sliding;
    Fxr += drive * 0.5 * throttle * sliding;
    rearSlide = Math.max(rearSlide, throttle * sliding);
  }
  if (c.handbrake) {
    Fxr = -sgn * maxR * 0.85 * s.handbrake;   // locked wheels slide...
    Fyr *= 0.32;                               // ...and hold the road sideways much less
    rearSlide = 1;
  }
  // friction circle: what the tyre spends on driving or braking it cannot use for cornering
  if (Math.hypot(Fxr, Fyr) > maxR) {
    const over = Math.min(1, Math.abs(Fxr) / maxR);
    rearSlide = Math.max(rearSlide, Math.min(1, (Math.hypot(Fxr, Fyr) - maxR) / maxR + over * 0.5));
    Fxr = Math.max(-maxR, Math.min(maxR, Fxr)) * 0.92;
    const lat = Math.sqrt(Math.max(0, maxR * maxR - Fxr * Fxr));
    Fyr = Math.max(-lat, Math.min(lat, Fyr));
  }
  if (Math.hypot(Fxf, Fyf) > maxF) { const k = maxF / Math.hypot(Fxf, Fyf); Fxf *= k; Fyf *= k; }

  // ---- sum in the car's frame, plus drag and rolling resistance ----
  const cs = Math.cos(c.steer), sn = Math.sin(c.steer);
  let Fx = Fxr + Fxf * cs - Fyf * sn - s.drag * u * Math.abs(u) - s.rolling * u * (surf < 1 ? 6 : 1);
  let Fy = Fyr + Fyf * cs + Fxf * sn;
  const torque = c.a * (Fyf * cs + Fxf * sn) - c.b * Fyr;

  // on a slope the car's weight pulls it downhill
  const grad = world && world.gradAt ? world.gradAt(c.x, c.z) : null, up = grad ? grad[0] * fx + grad[1] * fz : 0, side = grad ? grad[0] * lx + grad[1] * lz : 0;
  if (grad) { const k = m * G / Math.sqrt(1 + up * up + side * side); Fx -= k * up; Fy -= k * side; }
  c.climb += (Math.atan(up) - c.climb) * Math.min(1, dt * 14); c.bank += (Math.atan(side) - c.bank) * Math.min(1, dt * 14);

  // nitro (if fitted): a push from behind while the bottle lasts; it refills slowly, and quickly while drifting
  const lvN = s.nitro || 0;
  c.boosting = lvN > 0 && !!input.nitro && throttle > 0.1 && !c.reversing && c.nos > 0 && u > 1;
  if (c.boosting) { Fx += m * (2.6 + 0.9 * lvN) * surf; c.nos = Math.max(0, c.nos - dt / (1.6 + 0.6 * lvN)); }
  else if (lvN && !input.nitro) c.nos = Math.min(1, c.nos + dt * (speed > 6 && Math.abs(drift) > 0.21 ? 0.16 : 0.025));

  // a stopped car with no pedals pressed stays put (no creeping)
  if (speed < 0.25 && throttle < 0.05 && Math.abs(c.r) < 0.05) { c.vx = 0; c.vz = 0; c.r = 0; Fx = 0; Fy = 0; }

  const axb = Fx / m, ayb = Fy / m;
  c.vx += (fx * axb + lx * ayb) * dt;
  c.vz += (fz * axb + lz * ayb) * dt;
  c.r += torque / c.inertia * dt;
  c.r *= 1 - Math.min(1, dt * (speed < 3 ? 3 : 0.15));   // a little yaw damping (more when nearly stopped)
  // drift assist: past about 30 degrees sideways, rotating further is slowed down, so a big slide can still
  // be caught with countersteer instead of always ending in a spin (s.assist 0 = off)
  const da = s.assist === undefined ? 1 : s.assist;
  if (da > 0 && speed > 4 && c.r * drift < 0 && Math.abs(drift) > 0.5) c.r *= 1 - Math.min(1, dt * da * 6 * (Math.abs(drift) - 0.5));
  c.yaw += c.r * dt;
  c.x += c.vx * dt; c.z += c.vz * dt;
  c.ax += (axb - c.ax) * Math.min(1, dt * 8);
  c.ay += (ayb - c.ay) * Math.min(1, dt * 8);

  // ---- collisions with the city ----
  if (world && world.collide) world.collide(c, dt);

  // ---- what the rest of the game reads: speed, slide, wheel spin, suspension ----
  u = c.vx * fx + c.vz * fz; w = c.vx * lx + c.vz * lz;
  c.forward = u; c.speed = Math.hypot(c.vx, c.vz);
  c.slip = Math.atan2(w, Math.max(Math.abs(u), 0.5));          // how sideways the car moves (drift angle)
  c.rearSlide += (rearSlide - c.rearSlide) * Math.min(1, dt * 10);
  c.frontSpin = u / s.wheelRadius;
  c.rearSpin = c.handbrake ? 0 : (u + c.rearSlide * throttle * 12 * (c.reversing ? -1 : 1)) / s.wheelRadius;
  // body pitch and roll on springs: nose dips when braking, leans out in corners
  const pitchT = -c.ax * 0.012, rollT = c.ay * 0.014;
  c.pitchV += ((pitchT - c.pitch) * 90 - c.pitchV * 11) * dt; c.pitch += c.pitchV * dt;
  c.rollV += ((rollT - c.roll) * 80 - c.rollV * 10) * dt; c.roll += c.rollV * dt;
  // ride height follows the ground under the wheels (curbs, ramps)
  if (world && world.heightAt) {
    const h = (world.heightAt(c.x + fx * c.a, c.z + fz * c.a) + world.heightAt(c.x - fx * c.b, c.z - fz * c.b)) / 2;
    if (grad) c.y += (grad[0] * c.vx + grad[1] * c.vz) * dt;   // (follow the slope exactly; the line below only smooths kerbs)
    c.y += (h - c.y) * Math.min(1, dt * 14);
  }
}

/** km/h for the speedometer */
export const kmh = c => Math.abs(c.forward) * 3.6;

/** remembers the hardest hit of this frame in the car's own frame (x to the left, z forward; n points into the car) */
export function noteHit(c, wx, wz, nx, nz, v) {
  if (c.hit && c.hit.v >= v) return;
  const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = wx - c.x, dz = wz - c.z;
  c.hit = { x: dx * k - dz * s, z: dx * s + dz * k, nx: nx * k - nz * s, nz: nx * s + nz * k, v };
}

/**
 * Collisions of a car (three circles along its length) with boxes and circles. Pushes the car out, bounces it
 * (restitution e) and makes it spin if it is hit off-centre. Returns the hardest impact speed (m/s).
 */
export function collideCar(c, nearby, e = 0.25) {
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), rad = c.spec.width / 2 + 0.05;
  const off = c.spec.length / 2 - rad;
  let hardest = 0;
  for (const o of [off, 0, -off]) {
    const px = c.x + fx * o, pz = c.z + fz * o;
    for (const k of nearby(px, pz)) {
      let nx, nz, d;
      if (k.r !== undefined) {   // a round post or tree: distance from its edge
        nx = px - k.x; nz = pz - k.z; const cd = Math.hypot(nx, nz) || 1e-6;
        nx /= cd; nz /= cd; d = cd - k.r;
        if (d >= rad) continue;
      } else {                   // a box (building, wall)
        const qx = Math.max(k.x0, Math.min(k.x1, px)), qz = Math.max(k.z0, Math.min(k.z1, pz));
        nx = px - qx; nz = pz - qz; d = Math.hypot(nx, nz);
        if (d < 1e-6) {   // the centre is inside the box: push out the shortest way
          const o4 = [[px - k.x0, -1, 0], [k.x1 - px, 1, 0], [pz - k.z0, 0, -1], [k.z1 - pz, 0, 1]].sort((p, q) => p[0] - q[0])[0];
          nx = o4[1]; nz = o4[2]; d = -o4[0];
        } else if (d >= rad) continue; else { nx /= d; nz /= d; }
      }
      const pen = rad - d;
      c.x += nx * pen; c.z += nz * pen;
      // the velocity of this point of the car, and a bounce impulse with a little friction
      const rx = fx * o, rz = fz * o;
      const vpx = c.vx + c.r * rz, vpz = c.vz - c.r * rx;   // v + omega x r (yaw about +y)
      const vn = vpx * nx + vpz * nz;
      if (vn >= 0) continue;
      const rn = rz * nx - rx * nz;
      const j = -(1 + e) * vn / (1 / c.spec.mass + rn * rn / c.inertia);
      c.vx += j * nx / c.spec.mass; c.vz += j * nz / c.spec.mass; c.r += rn * j / c.inertia;
      // scrape: lose some speed along the wall
      const tx = -nz, tz = nx, vt = vpx * tx + vpz * tz;
      const jt = Math.max(-Math.abs(j) * 0.3, Math.min(Math.abs(j) * 0.3, -vt * c.spec.mass * 0.2));
      c.vx += jt * tx / c.spec.mass; c.vz += jt * tz / c.spec.mass;
      hardest = Math.max(hardest, -vn);
      noteHit(c, px - nx * rad, pz - nz * rad, nx, nz, -vn);
    }
  }
  c.impact = Math.max(c.impact, hardest);
  return hardest;
}
