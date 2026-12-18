// LOST ISLAND: how the player moves. Plain maths, no graphics (tested in Node).
// Smooth acceleration, running, crouching, jumping with gravity, steep slopes that cannot be climbed,
// swimming in deep water, bumping into trees and rocks, and the edge of the world (the sea current).

export const MOVE = {
  walk: 3.4, run: 6.6, crouch: 1.7, swim: 2.4, swimFast: 3.6,
  accel: 14, airAccel: 4, gravity: 24, jump: 7.2,
  radius: 0.32, maxSlope: 0.62,      // steeper than this (1 - normal.y) cannot be walked up
  swimDepth: 1.25, swimOut: 1.0,     // start swimming when the water is deeper than this; stop when shallower
  swimBob: 0.32,                     // how far below the surface the body floats while swimming
  limit: 236                         // distance from the centre where the current pushes you back
};

export function createController(world, start) {
  const p = {
    x: start.x, z: start.z, y: world.heightAt(start.x, start.z), vx: 0, vz: 0, vy: 0,
    yaw: start.yaw || 0, grounded: true, mode: 'ground', crouching: false, speed: 0,
    events: []        // filled each update: 'jump', 'land', 'step', 'splash', 'swimStart', 'swimEnd', 'edge'
  };
  let stepDist = 0, airTime = 0;

  /**
   * input: { x, y } move stick (-1..1, y = forward), run, crouch, jump (pressed this frame)
   * camYaw: the camera's heading, so "forward" means away from the camera.
   */
  p.update = function (dt, input, camYaw) {
    p.events.length = 0;
    dt = Math.min(dt, 0.05);
    const mx = input.x || 0, my = input.y || 0, mag = Math.min(1, Math.hypot(mx, my));
    // camera-relative direction: forward = (sin yaw, cos yaw)
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw), rx = -fz, rz = fx;
    let dx = fx * my + rx * mx, dz = fz * my + rz * mx;
    const dl = Math.hypot(dx, dz);
    if (dl > 1e-6) { dx /= dl; dz /= dl; }

    const water = world.waterLevelAt(p.x, p.z), depth = water - world.heightAt(p.x, p.z);
    // switch between walking and swimming
    if (p.mode === 'ground' && depth > MOVE.swimDepth && p.y < water - 0.4) { p.mode = 'swim'; p.vy = 0; p.events.push('swimStart', 'splash'); }
    else if (p.mode === 'swim' && depth < MOVE.swimOut) { p.mode = 'ground'; p.events.push('swimEnd'); }

    p.crouching = p.mode === 'ground' && !!input.crouch;
    const top = p.mode === 'swim' ? (input.run ? MOVE.swimFast : MOVE.swim) : p.crouching ? MOVE.crouch : input.run ? MOVE.run : MOVE.walk;
    const tx = dx * top * mag, tz = dz * top * mag;
    const acc = p.mode === 'ground' && !p.grounded ? MOVE.airAccel : MOVE.accel;
    const k = 1 - Math.exp(-acc * dt);
    p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k;

    // turn to face the way we move
    if (mag > 0.1) {
      const want = Math.atan2(dx, dz);
      let d = want - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      p.yaw += d * (1 - Math.exp(-12 * dt));
    }

    // horizontal move, with slope check
    let nx = p.x + p.vx * dt, nz = p.z + p.vz * dt;
    if (p.mode === 'ground' && p.grounded) {
      const hNow = world.heightAt(p.x, p.z), hNext = world.heightAt(nx, nz), run = Math.hypot(nx - p.x, nz - p.z);
      if (run > 1e-5 && (hNext - hNow) / run > 1.2 && world.slopeAt(nx, nz) > MOVE.maxSlope) {
        // too steep: slide along it instead of climbing
        nx = p.x; nz = p.z; p.vx *= 0.3; p.vz *= 0.3;
      }
    }
    const fixed = world.colliders.resolve(nx, nz, MOVE.radius);
    nx = fixed.x; nz = fixed.z;
    // the sea current at the edge of the world
    const r = Math.hypot(nx, nz);
    if (r > MOVE.limit) { nx *= MOVE.limit / r; nz *= MOVE.limit / r; p.vx *= 0.5; p.vz *= 0.5; p.events.push('edge'); }
    const moved = Math.hypot(nx - p.x, nz - p.z);
    p.x = nx; p.z = nz;

    const ground = world.heightAt(p.x, p.z);
    if (p.mode === 'swim') {
      const target = world.waterLevelAt(p.x, p.z) - MOVE.swimBob;
      p.y += (target - p.y) * (1 - Math.exp(-6 * dt));
      p.y = Math.max(p.y, ground);
      p.vy = 0; p.grounded = false;
      if (input.jump) p.events.push('splash');
    } else {
      if (p.grounded && input.jump && !p.crouching) { p.vy = MOVE.jump; p.grounded = false; p.events.push('jump'); }
      if (!p.grounded) {
        p.vy -= MOVE.gravity * dt;
        p.y += p.vy * dt;
        airTime += dt;
        if (p.y <= ground) {
          p.y = ground;
          if (airTime > 0.15) p.events.push('land');
          p.landSpeed = -p.vy; p.vy = 0; p.grounded = true; airTime = 0;
        }
      } else {
        // walking off a ledge: fall; small dips: stick to the ground
        if (ground < p.y - 0.6) { p.grounded = false; p.vy = 0; }
        else p.y = ground;
      }
    }
    p.speed = Math.hypot(p.vx, p.vz);
    if (p.mode === 'ground' && p.grounded) {
      stepDist += moved;
      const stride = p.speed > 5 ? 1.7 : 1.25;
      if (stepDist > stride) { stepDist = 0; p.events.push('step'); }
    }
    return p;
  };

  p.place = function (x, z, yaw) {
    p.x = x; p.z = z; p.y = world.heightAt(x, z); p.vx = p.vz = p.vy = 0; p.yaw = yaw ?? p.yaw; p.mode = 'ground'; p.grounded = true;
  };
  return p;
}
