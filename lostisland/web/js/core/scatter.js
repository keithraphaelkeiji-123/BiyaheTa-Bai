// LOST ISLAND: where everything grows and lies. Seeded, so the island is the same for every player.
// Returns plain lists of positions (no graphics), plus the collision circles the player bumps into.
import { rng, simplex, fbm, smoothstep } from './noise.js';
import { HALF, SEA, LAKE, findBeach } from './island.js';
import { isCleared, pathDistance, PATH_WIDTH, PAGES } from './places.js';

/** The start point (dry sand on the south beach) and the shipwreck (a little east, half in the water). */
export function landmarks(island) {
  const spawnPt = findBeach(island, Math.PI / 2 + 0.06, 2.0);
  const wreckPt = findBeach(island, Math.PI / 2 - 0.2, 0.35);
  const camp = { x: spawnPt.x - 5, z: spawnPt.z - 7 };
  // face the wreck when waking up
  const yaw = Math.atan2(wreckPt.x - spawnPt.x, wreckPt.z - spawnPt.z);
  return { spawn: { x: spawnPt.x, z: spawnPt.z, yaw }, wreck: { x: wreckPt.x, z: wreckPt.z, yaw: -0.5 }, camp };
}

export function scatter(island, opts = {}) {
  const density = opts.density ?? 1;          // 0.5 .. 1 (graphics quality)
  const grassDensity = opts.grassDensity ?? 1; // 0 .. 1
  const L = landmarks(island);
  const r = rng(island.seed * 7919 + 13), cluster = simplex(island.seed + 11), jungle = simplex(island.seed + 12);
  const R = (a, b) => a + (b - a) * r();
  const near = (x, z, p, d) => (x - p.x) ** 2 + (z - p.z) ** 2 < d * d;
  const keepClear = (x, z, d) => near(x, z, L.spawn, d) || near(x, z, L.wreck, d + 8);

  const out = { palms: [], trees: [], bushes: [], ferns: [], grass: [], rocks: [], pebbles: [], items: [], colliders: [], landmarks: L };

  // Try `tries` random points; keep those that `test` accepts.
  function sow(tries, test) {
    for (let k = 0; k < tries; k++) {
      const x = R(-HALF + 8, HALF - 8), z = R(-HALF + 8, HALF - 8);
      if (island.waterDepthAt(x, z) > -0.15) continue;   // not in or at the water
      test(x, z, island.heightAt(x, z), island.slopeAt(x, z));
    }
  }
  const jungleAt = (x, z) => smoothstep(-0.15, 0.45, fbm(jungle, x * 0.008, z * 0.008, 3));

  // ---- palms: along the coast, in loose groups ----
  sow(9000 * density, (x, z, h, s) => {
    if (out.palms.length >= 320 * density || h < 0.9 || h > 11 || s > 0.25 || keepClear(x, z, 7)) return;
    const c = fbm(cluster, x * 0.02, z * 0.02, 2);
    const coast = 1 - smoothstep(2.5, 11, h);
    if (r() > coast * smoothstep(-0.3, 0.3, c) * 0.9) return;
    out.palms.push({ x, z, y: h, rot: R(0, Math.PI * 2), scale: R(0.8, 1.25), variant: Math.floor(r() * 3), lean: R(0.05, 0.4), leanDir: R(0, Math.PI * 2) });
    out.colliders.push({ x, z, r: 0.38 });
  });

  // ---- jungle trees: inland, thick in the jungle areas ----
  sow(16000 * density, (x, z, h, s) => {
    if (out.trees.length >= 520 * density || h < 5 || h > 40 || s > 0.32 || keepClear(x, z, 16) || island.inLake(x, z)) return;
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 4) return;
    const j = jungleAt(x, z);
    if (r() > 0.08 + j * 0.9) return;
    out.trees.push({ x, z, y: h, rot: R(0, Math.PI * 2), scale: R(0.75, 1.3), variant: Math.floor(r() * 3) });
    out.colliders.push({ x, z, r: 0.5 });
  });

  // ---- bushes and ferns: under trees and along the beach edge ----
  sow(14000 * density, (x, z, h, s) => {
    if (h < 1.6 || h > 38 || s > 0.4 || keepClear(x, z, 4)) return;
    const j = jungleAt(x, z), edge = 1 - smoothstep(3, 6, h);
    if (r() < 0.05 + j * 0.55 + edge * 0.25) {
      if (r() < 0.5) { if (out.ferns.length < 1100 * density) out.ferns.push({ x, z, y: h, rot: R(0, 6.28), scale: R(0.6, 1.3) }); }
      else if (out.bushes.length < 800 * density) out.bushes.push({ x, z, y: h, rot: R(0, 6.28), scale: R(0.6, 1.4), variant: Math.floor(r() * 2) });
    }
  });

  // ---- grass tufts (quality setting decides how many) ----
  if (grassDensity > 0) sow(70000 * grassDensity, (x, z, h, s) => {
    if (h < 2.2 || h > 36 || s > 0.35) return;
    const surf = island.surfaceAt(x, z);
    if (r() > surf[1] * 0.95 + surf[3] * 0.25) return;
    out.grass.push({ x, z, y: h, rot: R(0, 6.28), scale: R(0.6, 1.25) });
  });

  // ---- rocks: on rocky slopes, the mountain, and a few on the beach and in the shallows ----
  for (let k = 0; k < 6000 && out.rocks.length < 260 * density; k++) {
    const x = R(-HALF + 8, HALF - 8), z = R(-HALF + 8, HALF - 8), h = island.heightAt(x, z);
    if (keepClear(x, z, 6) || h < -2.5) continue;
    const surf = island.surfaceAt(x, z);
    const want = surf[2] * 0.7 + (h < 1 && h > -2.5 ? 0.05 : 0) + 0.015;
    if (r() > want) continue;
    const scale = surf[2] > 0.5 ? R(0.8, 3.2) : R(0.4, 1.4);
    out.rocks.push({ x, z, y: h, rot: R(0, 6.28), scale, tilt: R(-0.3, 0.3), variant: Math.floor(r() * 4) });
    if (scale > 0.7) out.colliders.push({ x, z, r: scale * 0.75 });
  }
  // pebbles and shells on the sand (decoration)
  sow(5000, (x, z, h) => { if (h < 2.8 && out.pebbles.length < 450 && island.surfaceName(x, z) === 'sand') out.pebbles.push({ x, z, y: h, rot: R(0, 6.28), scale: R(0.08, 0.22), shell: r() < 0.35 }); });

  // ---- things to pick up (stage 1: coconuts, stones, driftwood; more come with the inventory) ----
  let id = 0;
  const item = (type, x, z, extra) => out.items.push({ id: type + '-' + (id++), type, x, z, y: island.heightAt(x, z), rot: R(0, 6.28), ...extra });
  // coconuts fall near palms
  for (const p of out.palms) if (r() < 0.22) {
    // fallen coconuts: only where the ground is dry (palms near the shore must not drop them into the sea)
    for (let t = 0; t < 6; t++) {
      const a = R(0, 6.28), d = R(0.8, 2.2), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      if (island.waterDepthAt(x, z) < -0.2) { item('coconut', x, z); break; }
    }
  }
  // stones on the beach and near rocks
  sow(4000, (x, z, h) => {
    if (out.items.filter(i => i.type === 'stone').length >= 40) return;
    if (h > 0.4 && h < 6 && r() < 0.03) item('stone', x, z);
  });
  // driftwood washed up on the beach
  sow(6000, (x, z, h) => {
    if (out.items.filter(i => i.type === 'driftwood').length >= 30) return;
    if (h > 0.25 && h < 1.4 && r() < 0.08) item('driftwood', x, z, { len: R(1.4, 2.6) });
  });
  // a guaranteed starter set right next to the start point, so new players learn to pick things up
  const s = L.spawn, toWreck = Math.atan2(L.wreck.z - s.z, L.wreck.x - s.x);
  item('coconut', s.x + Math.cos(toWreck + 0.9) * 4, s.z + Math.sin(toWreck + 0.9) * 4);
  item('stone', s.x + Math.cos(toWreck - 0.7) * 3.5, s.z + Math.sin(toWreck - 0.7) * 3.5);
  item('driftwood', s.x + Math.cos(toWreck) * 7, s.z + Math.sin(toWreck) * 7, { len: 2 });
  // the captain's journal page at the wreck
  out.items.push({ id: 'note-captain-1', type: 'note', x: L.wreck.x - Math.cos(L.wreck.yaw) * 5.5, z: L.wreck.z + Math.sin(L.wreck.yaw) * 5.5 + 3, y: 0, rot: 0.3 });
  const note = out.items[out.items.length - 1];
  note.y = island.heightAt(note.x, note.z);

  // ---- stage 2: a separate random sequence, so everything placed above stays exactly where it was ----
  const r2 = rng(island.seed * 31337 + 2), R2 = (a, b) => a + (b - a) * r2();
  // berry bushes: about a third of the bushes away from the beach
  out.bushes.forEach(b => { b.berry = b.y > 3.2 && r2() < 0.35; });
  // long sticks fall under jungle trees
  for (const t of out.trees) if (r2() < 0.14) {
    for (let k = 0; k < 6; k++) {
      const a = R2(0, 6.28), d = R2(1.2, 3), x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d;
      if (island.waterDepthAt(x, z) < -0.2 && island.slopeAt(x, z) < 0.35) { out.items.push({ id: 'stick-' + (id++), type: 'stick', x, z, y: island.heightAt(x, z), rot: R2(0, 6.28) }); break; }
    }
  }
  // one stick and one berry bush near the start, so the first steps teach both
  const st = { x: L.camp.x, z: L.camp.z };
  out.items.push({ id: 'stick-start', type: 'stick', x: st.x, z: st.z, y: island.heightAt(st.x, st.z), rot: 0.6 });
  const nearBush = out.bushes.map(b => ({ b, d: Math.hypot(b.x - L.spawn.x, b.z - L.spawn.z) })).sort((a, b) => a.d - b.d)[0];
  if (nearBush) nearBush.b.berry = true;

  // ---- stage 4: clear the jungle paths and the new places ----
  // Nothing is removed from the lists (every plant keeps its id, so saved games stay correct): cleared plants and
  // rocks get size 0, are not drawn and cannot be gathered, and their collision circles go.
  const gone = [];
  for (const list of [out.palms, out.trees, out.bushes, out.rocks]) for (const o of list) if (o.scale > 0 && isCleared(o.x, o.z, 0.6)) { o.scale = 0; gone.push(o); }
  for (const f of out.ferns) if (f.scale > 0 && isCleared(f.x, f.z)) f.scale = 0;
  if (gone.length) out.colliders = out.colliders.filter(c => !gone.some(o => o.x === c.x && o.z === c.z));
  out.grass = out.grass.filter(g => pathDistance(g.x, g.z) > PATH_WIDTH - 0.4);
  out.pebbles = out.pebbles.filter(p => !isCleared(p.x, p.z));
  out.items = out.items.filter(i => i.type === 'note' || !isCleared(i.x, i.z, -0.2) || pathDistance(i.x, i.z) < 9);   // items on a trail stay
  // the first berry bush (it teaches gathering) must still stand: if a trail cleared it, the nearest standing bush takes over
  if (!out.bushes.some(b => b.berry && b.scale > 0 && Math.hypot(b.x - L.spawn.x, b.z - L.spawn.z) < 12)) {
    const near2 = out.bushes.filter(b => b.scale > 0).map(b => ({ b, d: Math.hypot(b.x - L.spawn.x, b.z - L.spawn.z) })).sort((a, b) => a.d - b.d)[0];
    if (near2) near2.b.berry = true;
  }
  // journal pages left at the places
  for (const [pid, p] of Object.entries(PAGES)) out.items.push({ id: pid, type: 'note', x: p.x, z: p.z, y: p.y ?? island.heightAt(p.x, p.z), rot: 0.4 });

  // ---- things to gather from (they grow back): bushes (leaves), berry bushes, ferns (fiber), palms (coconuts) ----
  out.sources = [];
  out.bushes.forEach((b, i) => b.scale > 0 && out.sources.push({ id: (b.berry ? 'berry-' : 'bush-') + i, kind: b.berry ? 'berry' : 'bush', x: b.x, z: b.z, y: b.y, index: i, reach: 1.4 + b.scale * 0.8 }));
  out.ferns.forEach((f, i) => f.scale > 0 && out.sources.push({ id: 'fern-' + i, kind: 'fern', x: f.x, z: f.z, y: f.y, index: i, reach: 1.5 }));
  out.palms.forEach((p, i) => p.scale > 0 && out.sources.push({ id: 'palm-' + i, kind: 'palm', x: p.x, z: p.z, y: p.y, index: i, reach: 2.2 }));
  out.trees.forEach((t, i) => t.scale > 0 && out.sources.push({ id: 'tree-' + i, kind: 'tree', x: t.x, z: t.z, y: t.y, index: i, reach: 1.9 }));
  return out;
}

/** Collision circles in a grid, so the player only checks the few nearby ones. */
export function colliderGrid(circles, cell = 8) {
  const map = new Map();
  const key = (i, j) => i * 100003 + j;
  // a circle is listed in every cell it (plus a 1 m margin) touches, so one cell lookup finds every nearby circle
  function insert(c) {
    const m = c.r + 1, i0 = Math.floor((c.x - m) / cell), i1 = Math.floor((c.x + m) / cell), j0 = Math.floor((c.z - m) / cell), j1 = Math.floor((c.z + m) / cell);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j); if (!map.has(k)) map.set(k, []); map.get(k).push(c); }
  }
  circles.forEach(insert);
  return {
    near(x, z) { return map.get(key(Math.floor(x / cell), Math.floor(z / cell))) || []; },
    /** Pushes a circle of radius `pr` at (x, z) out of every collider. Returns the corrected position. */
    resolve(x, z, pr) {
      for (let pass = 0; pass < 2; pass++) {
        for (const c of this.near(x, z)) {
          const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), min = c.r + pr;
          if (d < min) { if (d < 1e-6) { x += min; continue; } x = c.x + (dx / d) * min; z = c.z + (dz / d) * min; }
        }
      }
      return { x, z };
    },
    add: insert,
    /** removes every circle that belongs to a player-built structure (or one structure, by id) */
    removeStructures(id) { for (const [k, list] of map) map.set(k, list.filter(c => !(c.structure && (id === undefined || c.structure === id)))); }
  };
}

export { SEA };
