// LOST ISLAND: how the animals behave (stage 5). No graphics here, so it is tested in Node.
// Crabs live on the sand by the sea: they scuttle sideways in short bursts and dash away when you come close, then
// freeze for a moment to catch their breath: that is when you can grab one (running up helps). Birds, fish, butterflies and fireflies are
// only decoration and are moved in world/wildlife.js.
import { rng } from './noise.js';

export const CRAB = { count: 16, flee: 3.6, catch: 1.3, walk: 0.5, run: 2.6, freeze: 1.6, regrow: 150 };

/** Places crabs on dry sand close to the waterline (same places for everyone). */
export function crabSpots(island, count = CRAB.count) {
  const r = rng(island.seed * 911 + 5), out = [];
  for (let k = 0; k < 20000 && out.length < count; k++) {
    const a = r() * Math.PI * 2, d = 150 + r() * 60, x = Math.cos(a) * d, z = Math.sin(a) * d, h = island.heightAt(x, z);
    if (h < 0.25 || h > 1.4 || island.slopeAt(x, z) > 0.12 || island.surfaceName(x, z) !== 'sand') continue;
    if (out.some(c => Math.hypot(c.x - x, c.z - z) < 14)) continue;
    out.push({ id: 'crab-' + out.length, x, z, home: { x, z }, yaw: r() * 6.28, state: 'idle', t: r() * 3, speed: 0, caught: false });
  }
  return out;
}

/**
 * Moves one crab. player = { x, z }; returns nothing. A crab never walks into deep water or up the beach far
 * from its home; when you are close it runs away from you (sideways, as crabs do).
 */
export function updateCrab(c, player, dt, island, random = Math.random) {
  if (c.caught) return;
  const dx = c.x - player.x, dz = c.z - player.z, d = Math.hypot(dx, dz);
  // close by: run (unless it has just run and is frozen, catching its breath: that is your chance)
  if (d < CRAB.flee && c.state !== 'flee' && c.state !== 'freeze') { c.state = 'flee'; c.t = 1.1; c.dir = Math.atan2(dx, dz) + (random() - 0.5) * 0.6; }
  c.t -= dt;
  if (c.t <= 0) {
    if (c.state === 'flee') { c.state = 'freeze'; c.t = CRAB.freeze; }
    else if (c.state === 'walk' || c.state === 'freeze') { c.state = 'idle'; c.t = 1 + random() * 3; }
    else { c.state = 'walk'; c.t = 0.6 + random() * 1.6; c.dir = random() * Math.PI * 2; }
  }
  // wandering too far: head home
  if (c.state === 'walk' && Math.hypot(c.x - c.home.x, c.z - c.home.z) > 8) c.dir = Math.atan2(c.home.x - c.x, c.home.z - c.z);
  const target = c.state === 'flee' ? CRAB.run : c.state === 'walk' ? CRAB.walk : 0;
  c.speed += (target - c.speed) * Math.min(1, dt * 8);
  if (c.speed > 0.01) {
    const nx = c.x + Math.sin(c.dir) * c.speed * dt, nz = c.z + Math.cos(c.dir) * c.speed * dt;
    const h = island.heightAt(nx, nz);
    if (h > -0.35 && h < 2.2) { c.x = nx; c.z = nz; } else { c.dir += Math.PI * (0.5 + random()); }
    // crabs walk sideways: the body turns across the way they go
    const want = c.dir + Math.PI / 2;
    let turn = want - c.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    c.yaw += turn * Math.min(1, dt * 6);
  }
}
