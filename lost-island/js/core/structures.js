// LOST ISLAND: things the player builds (campfire, shelter, chest, leaf bed) and where they may stand.
// Plain data and functions (tested in Node); the 3D models are in world/build-models.js.
import { SEA } from './island.js';
import { cleanPlot } from './garden.js';

export const STRUCTURES = {
  campfire: { name: 'Campfire', radius: 0.9, kit: 'campfireKit', use: 'Cook fish / sit by the fire' },
  shelter: { name: 'Shelter', radius: 1.9, kit: 'shelterKit', use: 'Rest in the shelter', walkIn: true },
  chest: { name: 'Storage chest', radius: 0.7, kit: 'chestKit', use: 'Open the chest' },
  bed: { name: 'Leaf bed', radius: 1.1, kit: 'bedKit', use: 'Sleep' },
  // stage 6: base upgrades and the signal fire
  hut: { name: 'Hut', radius: 2.3, kit: 'hutKit', use: 'Rest in the hut', walkIn: true },
  bigchest: { name: 'Large chest', radius: 0.9, kit: 'bigChestKit', use: 'Open the chest', store: 24 },
  // version 1.7: grow and cook
  garden: { name: 'Garden plot', radius: 1.0, kit: 'gardenKit', use: 'Plant, water, harvest' },
  pot: { name: 'Cooking pot', radius: 0.7, kit: 'potKit', use: 'Cook a meal' },
  signal: { name: 'Signal fire', radius: 1.2, kit: 'signalKit', use: 'Light the signal fire', sand: true }
};
STRUCTURES.chest.store = 12;
/** how many slots a storage building has (0 = not a store) */
export const storeSize = type => (STRUCTURES[type] && STRUCTURES[type].store) || 0;
export const CHEST_SLOTS = 12;
export const MAX_STRUCTURES = 60;

/**
 * Can a structure of `type` stand at (x, z)? world: island functions + colliders; built: placed structures.
 * Returns { ok, reason }.
 */
export function canPlace(type, x, z, world, built) {
  const def = STRUCTURES[type];
  if (!def) return { ok: false, reason: 'Unknown building' };
  if (built.length >= MAX_STRUCTURES) return { ok: false, reason: 'You have built a lot already' };
  const r = def.radius;
  // the ground under the whole footprint must be dry and fairly flat
  const pts = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]];
  let lo = Infinity, hi = -Infinity;
  for (const [dx, dz] of pts) {
    const h = world.heightAt(x + dx, z + dz);
    if (world.waterDepthAt(x + dx, z + dz) > -0.15 || h < SEA + 0.3) return { ok: false, reason: 'Too close to the water' };
    lo = Math.min(lo, h); hi = Math.max(hi, h);
  }
  if (hi - lo > Math.max(0.5, r * 0.72) || world.slopeAt(x, z) > 0.3) return { ok: false, reason: 'The ground is too steep' };
  if (def.sand && (!world.surfaceName || world.surfaceName(x, z) !== 'sand' || world.heightAt(x, z) > 4)) return { ok: false, reason: 'It must stand on a beach, where ships can see it' };
  // nothing in the way: trees, rocks, the wreck, other buildings (walk-in shelters may be next to things)
  for (const c of world.colliders.near(x, z)) if (Math.hypot(c.x - x, c.z - z) < c.r + r * 0.8) return { ok: false, reason: 'Something is in the way' };
  for (const b of built) {
    const o = STRUCTURES[b.type];
    if (Math.hypot(b.x - x, b.z - z) < (o.radius + r) * 0.85) return { ok: false, reason: 'Too close to your ' + o.name.toLowerCase() };
  }
  return { ok: true, reason: '' };
}

/** Height to stand a structure on: the lowest point of its footprint, so it never floats over a slope. */
export function baseHeight(type, x, z, world) {
  const r = STRUCTURES[type].radius * 0.8;
  return Math.min(world.heightAt(x, z), world.heightAt(x + r, z), world.heightAt(x - r, z), world.heightAt(x, z + r), world.heightAt(x, z - r));
}

/** Collision circles for a placed structure (a shelter only blocks its back posts, so you can walk in). */
export function structureColliders(s) {
  const def = STRUCTURES[s.type];
  if (!def.walkIn) return [{ x: s.x, z: s.z, r: def.radius * 0.75, structure: s.id }];
  const bx = -Math.sin(s.rot), bz = -Math.cos(s.rot), sx = Math.cos(s.rot), sz = -Math.sin(s.rot);
  // back corners (where the roof meets the ground) and the two front posts; the opening between them is free
  const at = (back, side, r) => ({ x: s.x + bx * back + sx * side, z: s.z + bz * back + sz * side, r, structure: s.id });
  if (s.type === 'hut') {
    // four walls of a 3.6 m square room; the front wall has a doorway in the middle
    const out = [], H = 1.8;
    for (let t = -H; t <= H + 1e-6; t += 0.6) {
      out.push(at(H, t, 0.32), at(t, -H, 0.32), at(t, H, 0.32));
      if (Math.abs(t) > 0.65) out.push(at(-H, t, 0.32));
    }
    return out;
  }
  return [at(1.3, -1.4, 0.3), at(1.3, 1.4, 0.3), at(-1.1, -1.6, 0.15), at(-1.1, 1.6, 0.15)];
}

/** Cleans saved structures (positions, types, chest contents are checked again by inventory.js). */
export function cleanStructures(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const s of list.slice(0, MAX_STRUCTURES)) {
    if (!s || !STRUCTURES[s.type] || typeof s.x !== 'number' || typeof s.z !== 'number' || !isFinite(s.x) || !isFinite(s.z)) continue;
    out.push({ id: 'b' + out.length, type: s.type, x: Math.max(-250, Math.min(250, s.x)), z: Math.max(-250, Math.min(250, s.z)), rot: typeof s.rot === 'number' && isFinite(s.rot) ? s.rot % (Math.PI * 2) : 0, store: storeSize(s.type) && s.store && typeof s.store === 'object' ? s.store : null, lit: s.type === 'signal' && s.lit === true, plot: s.type === 'garden' ? cleanPlot(s.plot) : undefined });
  }
  return out;
}
