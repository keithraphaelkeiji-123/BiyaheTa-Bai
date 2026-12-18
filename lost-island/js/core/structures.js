// LOST ISLAND: things the player builds (campfire, shelter, chest, leaf bed) and where they may stand.
// Plain data and functions (tested in Node); the 3D models are in world/build-models.js.
import { SEA } from './island.js';

export const STRUCTURES = {
  campfire: { name: 'Campfire', radius: 0.9, kit: 'campfireKit', use: 'Cook fish / sit by the fire' },
  shelter: { name: 'Shelter', radius: 1.9, kit: 'shelterKit', use: 'Rest in the shelter', walkIn: true },
  chest: { name: 'Storage chest', radius: 0.7, kit: 'chestKit', use: 'Open the chest' },
  bed: { name: 'Leaf bed', radius: 1.1, kit: 'bedKit', use: 'Sleep' }
};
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
  return [at(1.3, -1.4, 0.3), at(1.3, 1.4, 0.3), at(-1.1, -1.6, 0.15), at(-1.1, 1.6, 0.15)];
}

/** Cleans saved structures (positions, types, chest contents are checked again by inventory.js). */
export function cleanStructures(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const s of list.slice(0, MAX_STRUCTURES)) {
    if (!s || !STRUCTURES[s.type] || typeof s.x !== 'number' || typeof s.z !== 'number' || !isFinite(s.x) || !isFinite(s.z)) continue;
    out.push({ id: 'b' + out.length, type: s.type, x: Math.max(-250, Math.min(250, s.x)), z: Math.max(-250, Math.min(250, s.z)), rot: typeof s.rot === 'number' && isFinite(s.rot) ? s.rot % (Math.PI * 2) : 0, store: s.type === 'chest' && s.store && typeof s.store === 'object' ? s.store : null });
  }
  return out;
}
