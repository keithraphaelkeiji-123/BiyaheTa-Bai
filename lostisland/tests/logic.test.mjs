// LOST ISLAND logic tests. Run: node lostisland/tests/logic.test.mjs  (no packages needed)
import assert from 'node:assert';
import { rng, simplex, fbm } from '../web/js/core/noise.js';
import { createIsland, findBeach, HALF, CELL, SEA, LAKE } from '../web/js/core/island.js';
import { scatter, landmarks, colliderGrid } from '../web/js/core/scatter.js';
import { createController, MOVE } from '../web/js/player/controller.js';
import { createStore, cleanSave, cleanSettings, pickQuality, QUALITY } from '../web/js/core/store.js';
import { OBJECTIVES, advance, objectiveText, JOURNAL, ITEMS } from '../web/js/core/story.js';
import * as THREE from '../web/vendor/three.module.js';
import { createProps } from '../web/js/world/props.js';

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
}
console.log('LOST ISLAND logic tests');

const island = createIsland(7);
const data = scatter(island, { density: 1, grassDensity: 1 });
// the wreck's collision shapes come from the 3D model (textures are not needed for that)
const noTextures = new Proxy({}, { get: () => null });
const props = createProps(new THREE.Scene(), island, data, noTextures, { shadows: 0 });
const allColliders = [...data.colliders, ...props.colliders];
const world = { ...island, colliders: colliderGrid(allColliders) };

test('random numbers and noise are repeatable (same island for every player)', () => {
  const a = rng(5), b = rng(5);
  for (let i = 0; i < 10; i++) assert.strictEqual(a(), b());
  const n1 = simplex(3), n2 = simplex(3);
  assert.strictEqual(n1(1.3, 2.7), n2(1.3, 2.7));
  for (let i = 0; i < 200; i++) { const v = fbm(n1, i * 0.37, i * 0.11, 4); assert.ok(v >= -1.01 && v <= 1.01); }
  assert.strictEqual(JSON.stringify(createIsland(7).heights.slice(0, 50)), JSON.stringify(island.heights.slice(0, 50)));
});

test('the island has deep sea at the edges, a beach, inland hills, a mountain over 50 m and a lake basin', () => {
  assert.ok(island.heightAt(-HALF + 2, 0) < -10 && island.heightAt(0, -HALF + 2) < -10);
  const b = findBeach(island);
  assert.ok(b.h > 0.5 && b.h < 3, 'beach height ' + b.h);
  let peak = -99;
  for (let x = 0; x < 140; x += 2) for (let z = -160; z < -20; z += 2) peak = Math.max(peak, island.heightAt(x, z));
  assert.ok(peak > 50, 'mountain ' + peak);
  assert.ok(island.heightAt(LAKE.x, LAKE.z) < LAKE.level - 1, 'lake bottom below the lake surface');
  assert.ok(island.inLake(LAKE.x, LAKE.z));
  assert.strictEqual(island.waterLevelAt(LAKE.x, LAKE.z), LAKE.level);
  assert.strictEqual(island.waterLevelAt(0, 230), SEA);
});

test('ground height matches the drawn triangles exactly at grid corners and stays between them', () => {
  for (let k = 0; k < 200; k++) {
    const i = 5 + (k * 37) % 240, j = 5 + (k * 91) % 240;
    const x = -HALF + i * CELL, z = -HALF + j * CELL;
    assert.ok(Math.abs(island.heightAt(x, z) - island.heights[j * island.N + i]) < 1e-4);
    // the middle of a cell lies between its corners
    const h = island.heightAt(x + CELL / 2, z + CELL / 2), c = [island.heights[j * island.N + i], island.heights[j * island.N + i + 1], island.heights[(j + 1) * island.N + i], island.heights[(j + 1) * island.N + i + 1]];
    assert.ok(h >= Math.min(...c) - 1e-4 && h <= Math.max(...c) + 1e-4);
  }
});

test('surface weights always add up to 1; the start beach is sand and the jungle is green', () => {
  for (let k = 0; k < 300; k++) {
    const x = -200 + (k * 13) % 400, z = -200 + (k * 29) % 400, s = island.surfaceAt(x, z);
    assert.ok(Math.abs(s.reduce((a, b) => a + b, 0) - 1) < 1e-6);
    s.forEach(v => assert.ok(v >= 0 && v <= 1));
  }
  const L = landmarks(island);
  assert.strictEqual(island.surfaceName(L.spawn.x, L.spawn.z), 'sand');
  assert.ok(data.trees.length > 200 && data.palms.length > 150 && data.grass.length > 5000, 'plants placed');
  data.palms.concat(data.trees).forEach(p => assert.ok(island.waterDepthAt(p.x, p.z) < 0, 'no trees in the water'));
});

test('start point and every pick-up item are on dry land and reachable (not inside a tree, rock or the wreck)', () => {
  const L = data.landmarks;
  const blocked = (x, z, r) => allColliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r + r);
  assert.ok(props.colliders.length > 8, 'the wreck has collision shapes');
  assert.ok(!blocked(L.spawn.x, L.spawn.z, MOVE.radius + 0.5), 'start point is free');
  assert.ok(island.waterDepthAt(L.spawn.x, L.spawn.z) < -0.5);
  for (const it of data.items) {
    assert.ok(island.waterDepthAt(it.x, it.z) < 0.05, it.id + ' is not under water');
    // the player must be able to stand within reach of it
    let ok = false;
    for (let a = 0; a < 16 && !ok; a++) { const px = it.x + Math.cos(a / 16 * Math.PI * 2) * 1.2, pz = it.z + Math.sin(a / 16 * Math.PI * 2) * 1.2; if (!blocked(px, pz, MOVE.radius)) ok = true; }
    assert.ok(ok, it.id + ' can be reached');
  }
  assert.ok(data.items.some(i => i.type === 'note'), 'the journal page exists');
  const starters = data.items.filter(i => Math.hypot(i.x - L.spawn.x, i.z - L.spawn.z) < 9);
  assert.ok(starters.length >= 3, 'three things to pick up right next to the start');
});

test('walking: moves the way the camera faces, faster when running, never through a tree', () => {
  const L = data.landmarks, p = createController(world, L.spawn);
  for (let i = 0; i < 60; i++) p.update(1 / 60, { x: 0, y: 1 }, 0);   // camera yaw 0: forward is +z
  assert.ok(p.vz > 2.5 && Math.abs(p.vx) < 0.5, 'walks forward ' + p.vz);
  const walk = p.speed;
  for (let i = 0; i < 60; i++) p.update(1 / 60, { x: 0, y: 1, run: true }, 0);
  assert.ok(p.speed > walk + 2, 'runs faster');
  // right on the stick = to the right of the view: with yaw 0 (looking +z), right is -x
  const q = createController(world, L.spawn);
  for (let i = 0; i < 60; i++) q.update(1 / 60, { x: 1, y: 0 }, 0);
  assert.ok(q.vx < -2, 'strafes right ' + q.vx);
  // a tree trunk stops the player
  const tree = data.trees[0], t = createController(world, { x: tree.x - 3, z: tree.z, yaw: 0 });
  for (let i = 0; i < 240; i++) t.update(1 / 60, { x: 0, y: 1 }, Math.PI / 2);   // walk towards +x into the trunk
  assert.ok(Math.hypot(t.x - tree.x, t.z - tree.z) >= 0.5 + MOVE.radius - 0.05, 'stopped at the trunk');
});

test('jumping goes up and lands back on the ground; crouching is slower', () => {
  const p = createController(world, data.landmarks.spawn);
  const g = p.y;
  p.update(1 / 60, { x: 0, y: 0, jump: true }, 0);
  assert.ok(p.events.includes('jump'));
  let top = g;
  for (let i = 0; i < 30; i++) { p.update(1 / 60, { x: 0, y: 0 }, 0); top = Math.max(top, p.y); }
  assert.ok(top > g + 0.8, 'jump height ' + (top - g));
  let landed = false;
  for (let i = 0; i < 120; i++) { p.update(1 / 60, { x: 0, y: 0 }, 0); if (p.events.includes('land')) landed = true; }
  assert.ok(landed && p.grounded && Math.abs(p.y - island.heightAt(p.x, p.z)) < 1e-6);
  const c = createController(world, data.landmarks.spawn);
  for (let i = 0; i < 90; i++) c.update(1 / 60, { x: 0, y: 1, crouch: true }, Math.PI);
  assert.ok(c.crouching && c.speed < MOVE.walk * 0.6);
});

test('deep water: the player swims at the surface, and walks again in the shallows', () => {
  const p = createController(world, { x: 0, z: 200, yaw: 0 });
  p.place(0, 200); p.y = island.heightAt(0, 200);
  p.update(1 / 60, { x: 0, y: 0 }, 0);
  assert.strictEqual(p.mode, 'swim');
  for (let i = 0; i < 120; i++) p.update(1 / 60, { x: 0, y: 0 }, 0);
  assert.ok(Math.abs(p.y - (SEA - MOVE.swimBob)) < 0.05, 'floating at the surface ' + p.y);
  // swim back towards the beach (north = -z)
  let walked = false;
  for (let i = 0; i < 60 * 40 && !walked; i++) { p.update(1 / 60, { x: 0, y: 1 }, Math.PI); if (p.mode === 'ground') walked = true; }
  assert.ok(walked, 'reached the beach');
});

test('steep cliffs cannot be walked up, and the sea current keeps the player near the island', () => {
  // the steepest spot on the mountain
  let steep = null, m = 0;
  for (let x = 20; x < 130; x += 1) for (let z = -150; z < -30; z += 1) { const v = island.slopeAt(x, z); if (v > m) { m = v; steep = { x, z }; } }
  assert.ok(m > MOVE.maxSlope, 'there is a cliff (' + m.toFixed(2) + ')');
  // walk straight up it from 3 m below
  const nrm = island.normalAt(steep.x, steep.z), ul = Math.hypot(nrm[0], nrm[2]), ux = -nrm[0] / ul, uz = -nrm[2] / ul;
  const c = createController(world, { x: steep.x - ux * 3, z: steep.z - uz * 3 });
  const yaw = Math.atan2(ux, uz);
  for (let i = 0; i < 180; i++) c.update(1 / 60, { x: 0, y: 1 }, yaw);
  assert.ok(c.y < island.heightAt(steep.x, steep.z) - 0.2, 'could not climb the cliff');
  const edge = createController(world, { x: 0, z: 0 });
  edge.mode = 'swim'; edge.x = MOVE.limit + 20; edge.z = 0;
  edge.update(1 / 60, { x: 0, y: 1 }, Math.PI / 2);
  assert.ok(Math.hypot(edge.x, edge.z) <= MOVE.limit + 1e-6 && edge.events.includes('edge'));
});

test('collision grid pushes the player out of circles in every neighbouring cell', () => {
  const g = colliderGrid([{ x: 7.9, z: 0, r: 1 }]);
  const p = g.resolve(8.4, 0, 0.3);   // in the next grid cell, overlapping
  assert.ok(Math.hypot(p.x - 7.9, p.z) >= 1.3 - 1e-9);
});

test('settings and saves: bad values are cleaned, missing ones get defaults', () => {
  const s = cleanSettings({ quality: 'ultra', sensitivity: 99, invertY: 'yes', volume: -1, cameraDistance: 4 });
  assert.deepStrictEqual([s.quality, s.sensitivity, s.invertY, s.volume, s.cameraDistance], ['auto', 2.5, false, 0, 4]);
  assert.strictEqual(cleanSave(null), null);
  assert.strictEqual(cleanSave({ v: 2 }), null);
  const c = cleanSave({ v: 1, x: 1e9, z: 'a', picked: ['coconut-3', '<img src=x>', 'coconut-3', 5], counts: { coconut: -4, stone: 2.6, hack: 9 }, objective: 99 });
  assert.strictEqual(c.x, 250); assert.strictEqual(c.z, 0);
  assert.deepStrictEqual(c.picked, ['coconut-3']);
  assert.deepStrictEqual(c.counts, { coconut: 0, stone: 3, driftwood: 0 });
  assert.strictEqual(c.objective, 20);
  // a store with an in-memory storage: save, load, delete
  const mem = new Map(), storage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
  const st = createStore(storage);
  assert.ok(!st.hasSave());
  st.saveGame({ x: 3, z: 4, yaw: 1, picked: ['stone-2'], notes: [], counts: { coconut: 1 }, objective: 1, played: 10 });
  assert.ok(st.hasSave()); assert.strictEqual(st.loadGame().x, 3); assert.deepStrictEqual(st.loadGame().picked, ['stone-2']);
  st.settings.set({ volume: 0.3 }); assert.strictEqual(createStore(storage).settings.get().volume, 0.3);
  st.deleteSave(); assert.ok(!st.hasSave());
  mem.set('lostisland.save', '{not json'); assert.strictEqual(st.loadGame(), null);
});

test('graphics quality: phones get lighter settings than computers; every level is complete', () => {
  assert.strictEqual(pickQuality('auto', { mobile: true, cores: 4 }), 'low');
  assert.strictEqual(pickQuality('auto', { mobile: true, cores: 8 }), 'medium');
  assert.strictEqual(pickQuality('auto', { mobile: false, cores: 8 }), 'high');
  assert.strictEqual(pickQuality('low', { mobile: false, cores: 16 }), 'low');
  const keys = Object.keys(QUALITY.high);
  for (const q of Object.values(QUALITY)) assert.deepStrictEqual(Object.keys(q), keys);
});

test('objectives: look around -> gather 3 things -> read the journal page at the wreck', () => {
  assert.strictEqual(advance(0, { walked: 2, picked: 0, notes: 0 }).index, 0);
  assert.strictEqual(advance(0, { walked: 20, picked: 0, notes: 0 }).index, 1);
  assert.match(objectiveText(1, { picked: 2 }).sub, /2\/3/);
  assert.strictEqual(advance(1, { walked: 20, picked: 3, notes: 0 }).index, 2);
  const end = advance(0, { walked: 20, picked: 5, notes: 1 });
  assert.ok(end.changed && end.index === OBJECTIVES.length - 1, 'last objective stays');
  // every journal page in the world has text, every item type has a name
  data.items.filter(i => i.type === 'note').forEach(n => assert.ok(JOURNAL[n.id] && JOURNAL[n.id].body.length));
  data.items.forEach(i => assert.ok(ITEMS[i.type]));
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exitCode = 1;
