// LOST ISLAND logic tests. Run: node lostisland/tests/logic.test.mjs  (no packages needed)
import assert from 'node:assert';
import { rng, simplex, fbm } from '../web/js/core/noise.js';
import { createIsland, findBeach, HALF, CELL, SEA, LAKE } from '../web/js/core/island.js';
import { scatter, landmarks, colliderGrid } from '../web/js/core/scatter.js';
import { createController, MOVE } from '../web/js/player/controller.js';
import { createStore, cleanSave, cleanSettings, pickQuality, QUALITY } from '../web/js/core/store.js';
import { OBJECTIVES, advance, objectiveText, JOURNAL, ITEMS, SOURCE } from '../web/js/core/story.js';
import { ITEMS as ITEM_DEFS, CARRY } from '../web/js/core/items.js';
import { createInventory, add, remove, count, move, equip, unequip, canAdd, toJSON, SLOTS } from '../web/js/core/inventory.js';
import { createSurvival, RATES, START } from '../web/js/core/survival.js';
import { RECIPES, recipe, unlocked, missing, canCraft, craft } from '../web/js/core/recipes.js';
import { STRUCTURES, canPlace, structureColliders, cleanStructures, baseHeight } from '../web/js/core/structures.js';
import { transfer, bagCount } from '../web/js/core/inventory.js';
import * as THREE from '../web/vendor/three.module.js';
import { createProps } from '../web/js/world/props.js';
import { buildBody } from '../web/js/player/body-mesh.js';
import { advanceClock, skyAt, phaseName, clockText, isNight, START_HOUR, MINUTES_PER_DAY } from '../web/js/core/time.js';
import { forecast, weatherAt, KINDS } from '../web/js/core/weather.js';
import { crabSpots, updateCrab, CRAB } from '../web/js/core/wildlife.js';
import { QUESTS, progress, newlyDone } from '../web/js/core/quests.js';
import { CROPS, stage, growPlot, seedFor, cleanPlot, MEALS, mealFor, WATERED_FOR } from '../web/js/core/garden.js';
import { DIFFICULTY, DIFF_IDS, diff, BOAR, SNAKE, SHARK, boarSpots, snakeSpots, updateBoar, hitBoar, respawnAnimals, updateSnake, createShark, updateShark, animalDamage, POISON_RATE } from '../web/js/core/danger.js';
import { CHAMBER, STAIRS, HEART, RING_SPOT, RADIO, POUCH_IDS, inChamber, UNDER } from '../web/js/core/places.js';
import { storeSize } from '../web/js/core/structures.js';
import { PLACES, PATHS, MARKS, LOOT, PAGES, JETTY, deckAt, pathDistance, along, canOpenRuins, newlyFound, interiorAt, PATH_WIDTH } from '../web/js/core/places.js';
import { readFileSync, existsSync } from 'node:fs';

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
    if (PAGES[it.id] && PAGES[it.id].y !== undefined) continue;   // a page in the chamber under the sea floor (stage 6)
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
  assert.strictEqual(c.x, 250); assert.strictEqual(c.z, null, "a missing position is unknown: the game starts on the beach");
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

test('objectives: look around -> gather -> shipwreck -> eat -> fresh water -> supplies', () => {
  const st = (o = {}) => ({ walked: 0, picked: 0, notes: 0, ate: 0, drank: 0, leaves: 0, fiber: 0, sticks: 0, crafted: {}, built: {}, cooked: 0, found: [], noteIds: [], marks: 0, ruinsOpen: false, ...o });
  assert.strictEqual(advance(0, st({ walked: 2 })).index, 0);
  assert.strictEqual(advance(0, st({ walked: 20 })).index, 1);
  assert.match(objectiveText(1, st({ picked: 2 })).sub, /2\/3/);
  assert.strictEqual(advance(1, st({ walked: 20, picked: 3 })).index, 2);
  assert.strictEqual(advance(0, st({ walked: 20, picked: 3, notes: 1 })).index, 3, 'now: find food');
  assert.strictEqual(advance(3, st({ ate: 1 })).index, 4, 'now: fresh water');
  assert.match(objectiveText(4, st()).sub, /north-west/);
  assert.strictEqual(advance(4, st({ drank: 1 })).index, 5);
  assert.match(objectiveText(5, st({ leaves: 2, fiber: 3, sticks: 9 })).sub, /Leaves 2\/5 · Fiber 3\/3 · Sticks 2\/2/);
  assert.strictEqual(advance(5, st({ leaves: 5, fiber: 3, sticks: 2 })).index, 6, 'next: make your first tool');
  assert.match(objectiveText(6, st()).title, /first tool/);
  assert.strictEqual(advance(6, st({ crafted: { knife: 1 } })).index, 7, 'next: build a campfire');
  assert.strictEqual(advance(7, st({ built: { campfire: 1 } })).index, 8, 'next: cook a fish');
  assert.strictEqual(advance(8, st({ cooked: 1 })).index, 9, 'next: build a shelter');
  assert.strictEqual(advance(9, st({ built: { shelter: 1 } })).index, 10, 'next (stage 4): follow the jungle path');
  // stage 4: the exploring chain
  assert.strictEqual(advance(10, st({ found: ['camp'] })).index, 11, 'read the diary');
  assert.strictEqual(advance(11, st({ found: ['camp'], noteIds: ['note-camp-2'] })).index, 12, 'find the jetty');
  assert.strictEqual(advance(12, st({ found: ['camp', 'lake'], noteIds: ['note-camp-2'] })).index, 13, 'climb the mountain');
  assert.match(objectiveText(14, st({ marks: 2 })).sub, /2\/3/);
  const end = advance(10, st({ found: ['camp', 'lake', 'summit'], noteIds: ['note-camp-2'], marks: 3, ruinsOpen: true }));
  assert.ok(end.changed && end.index === 16, 'on to stage 6: find out what the lights are');
  data.items.filter(i => i.type === 'note').forEach(n => assert.ok(JOURNAL[n.id] && JOURNAL[n.id].body.length));
  data.items.forEach(i => assert.ok(ITEMS[i.type], i.type));
  data.sources.forEach(s => assert.ok(SOURCE[s.kind] && ITEMS[SOURCE[s.kind].gives], s.kind));
});

test('the lake is north-west of the start beach (as the objective says)', () => {
  const s = data.landmarks.spawn;
  assert.ok(LAKE.x < s.x && LAKE.z < s.z, 'west (-x) and north (-z)');
});

// ---------- stage 2 ----------
test('items: every carried item has a name, a description and a stack size; food has values', () => {
  for (const id of CARRY) {
    const d = ITEM_DEFS[id];
    assert.ok(d.name && d.desc && d.stack >= 1, id);
    if (d.kind === 'food') assert.ok(d.food.hunger >= 0 && d.food.thirst >= 0 && d.food.hunger + d.food.thirst > 0, id);
  }
  assert.ok(!CARRY.includes('note'), 'journal pages are not bag items');
});

test('bag: stacking, full bag, removing, drag-and-drop merge and swap', () => {
  const inv = createInventory();
  assert.strictEqual(add(inv, 'stone', 25), 0);
  assert.deepStrictEqual(inv.slots.slice(0, 2).map(s => s && s.n), [20, 5], 'stone stacks to 20');
  assert.strictEqual(count(inv, 'stone'), 25);
  assert.strictEqual(add(inv, 'nonsense', 1), 1, 'unknown items are refused');
  // fill the rest of the bag
  for (let i = 0; i < 18; i++) add(inv, 'driftwood', 10);
  assert.ok(!canAdd(inv, 'leaves', 1));
  assert.strictEqual(add(inv, 'leaves', 3), 3, 'nothing fits');
  assert.strictEqual(add(inv, 'stone', 15), 0, 'but the open stone stack still takes 15');
  assert.ok(!remove(inv, 'coconut', 1));
  assert.ok(remove(inv, 'stone', 30)); assert.strictEqual(count(inv, 'stone'), 10);
  const b = createInventory();
  add(b, 'berries', 20); add(b, 'leaves', 1); b.slots[2] = { id: 'berries', n: 15 };
  assert.ok(move(b, 2, 0));   // merge 15 into the stack of 20 (max 30)
  assert.deepStrictEqual([b.slots[0].n, b.slots[2].n], [30, 5]);
  assert.ok(move(b, 1, 2)); assert.strictEqual(b.slots[1].id, 'berries'); assert.strictEqual(b.slots[2].id, 'leaves');
  assert.ok(!move(b, 7, 3), 'empty slot cannot be dragged');
});

test('bag: only tools can be equipped; equip and put away move one item; a save cannot sneak in bad items', () => {
  const inv = createInventory();
  add(inv, 'stick', 2); add(inv, 'stone', 1);
  assert.ok(!equip(inv, 1), 'a stone is not a tool');
  assert.ok(equip(inv, 0)); assert.strictEqual(inv.equip.tool, 'stick'); assert.strictEqual(count(inv, 'stick'), 2);
  assert.ok(unequip(inv)); assert.strictEqual(inv.equip.tool, null); assert.strictEqual(count(inv, 'stick'), 2);
  const loaded = createInventory({ slots: [{ id: 'coconut', n: 999 }, { id: '<img>', n: 1 }, { id: 'stone', n: -3 }, { id: 'note', n: 1 }], equip: { tool: 'stone' } });
  assert.deepStrictEqual(loaded.slots[0], { id: 'coconut', n: 10 });
  assert.strictEqual(loaded.slots.filter(Boolean).length, 1);
  assert.strictEqual(loaded.equip.tool, null);
  assert.strictEqual(createInventory(toJSON(inv)).slots.filter(Boolean).length, inv.slots.filter(Boolean).length);
  assert.strictEqual(inv.slots.length, SLOTS);
});

test('needs: thirst empties in about 20 minutes and hunger in about 30; running is hungrier work', () => {
  const s = createSurvival();
  for (let i = 0; i < 60; i++) s.update(1, { moving: true });
  assert.ok(Math.abs((START.thirst - s.thirst) - RATES.thirst * 60) < 1e-6);
  assert.ok(100 / RATES.thirst / 60 > 19 && 100 / RATES.hunger / 60 > 29);
  const r = createSurvival();
  for (let i = 0; i < 60; i++) r.update(1, { moving: true, running: true });
  assert.ok(r.hunger < s.hunger && r.thirst < s.thirst);
});

test('energy: running and fast swimming use it, resting restores it fastest; too tired to run below 8', () => {
  const s = createSurvival();
  for (let i = 0; i < 20; i++) s.update(1, { moving: true, running: true });
  assert.ok(s.energy < 60, 'ran for 20 s: ' + s.energy);
  const e = s.energy;
  const rest = createSurvival({ ...s.toJSON() }), walk = createSurvival({ ...s.toJSON() });
  for (let i = 0; i < 5; i++) { rest.update(1, { resting: true }); walk.update(1, { moving: true }); }
  assert.ok(rest.energy > walk.energy && walk.energy > e);
  s.energy = 5; assert.ok(!s.canRun());
  const sw = createSurvival(); for (let i = 0; i < 10; i++) sw.update(1, { swimming: true, moving: true, swimFast: true });
  assert.ok(sw.energy < 100 - 10);
});

test('health: falls hurt above a safe speed; empty hunger/thirst slowly hurt; passing out is reported; well fed heals', () => {
  const s = createSurvival();
  assert.strictEqual(s.fall(9), 0);
  const d = s.fall(16); assert.ok(d > 20 && s.health < 80);
  for (let i = 0; i < 10; i++) s.update(1, {});
  const before = s.health;
  for (let i = 0; i < 30; i++) s.update(1, {});
  assert.ok(s.health > before, 'heals when fed and watered');
  const starving = createSurvival({ health: 3, hunger: 0, thirst: 0, energy: 50 });
  let collapsed = false;
  for (let i = 0; i < 10 && !collapsed; i++) { starving.update(1, {}); if (starving.events.some(e => e.type === 'collapse')) collapsed = true; }
  assert.ok(collapsed && starving.health === 0);
  starving.reset(); assert.ok(starving.health > 50);
});

test('eating and drinking: food values apply, nothing goes above 100; warnings come once per drop', () => {
  const s = createSurvival({ hunger: 50, thirst: 50 });
  assert.ok(s.eat('coconut')); assert.strictEqual(s.hunger, 50 + ITEM_DEFS.coconut.food.hunger); assert.strictEqual(s.thirst, 50 + ITEM_DEFS.coconut.food.thirst);
  assert.ok(!s.eat('stone'));
  for (let i = 0; i < 10; i++) s.drink();
  assert.strictEqual(s.thirst, 100);
  const w = createSurvival({ thirst: 31 });
  let warns = 0;
  for (let i = 0; i < 120; i++) { w.update(1, {}); warns += w.events.filter(e => e.type === 'warn' && e.need === 'thirst').length; }
  assert.strictEqual(warns, 1, 'one warning when thirst passes 30');
  assert.strictEqual(createSurvival({ health: 'x', hunger: 500, thirst: -2 }).toJSON().hunger, 100);
});

test('gathering places: berry bushes, ferns and palms exist; sticks lie under trees; the start area teaches everything', () => {
  const kinds = {};
  data.sources.forEach(s => { kinds[s.kind] = (kinds[s.kind] || 0) + 1; });
  assert.ok(kinds.bush > 100 && kinds.berry > 50 && kinds.fern > 100 && kinds.palm > 100, JSON.stringify(kinds));
  assert.strictEqual(new Set(data.sources.map(s => s.id)).size, data.sources.length, 'unique ids');
  const s = data.landmarks.spawn, near = (list, d) => list.filter(o => Math.hypot(o.x - s.x, o.z - s.z) < d);
  assert.ok(near(data.items.filter(i => i.type === 'stick'), 12).length >= 1, 'a stick near the start');
  assert.ok(near(data.sources.filter(x => x.kind === 'berry'), 12).length >= 1, 'a berry bush near the start');
  assert.ok(near(data.items.filter(i => i.type === 'coconut'), 9).length >= 1 && near(data.items.filter(i => i.type === 'stone'), 9).length >= 1, 'a coconut and a stone to crack it');
  data.items.filter(i => i.type === 'stick').forEach(i => assert.ok(island.waterDepthAt(i.x, i.z) < 0, 'sticks on dry land'));
});

test('saves: stage 2 fields are cleaned; a stage 1 save keeps working', () => {
  const c = cleanSave({ v: 1, taken: { 'bush-3': 120, 'note-captain-1': -50, '__proto__': 1, 'x': 2 }, stats: { ate: 2, drank: 'a' }, inv: { slots: [] }, surv: 5 });
  assert.deepStrictEqual(c.taken, { 'bush-3': 120, 'note-captain-1': -1 });
  assert.deepStrictEqual(c.stats, { picked: 0, ate: 2, drank: 0, collapses: 0, cooked: 0, slept: 0, fish: 0, crabs: 0, pouches: 0, boars: 0, snakes: 0, bites: 0, harvests: 0, meals: 0 });
  assert.strictEqual(c.surv, null);
  const old = cleanSave({ v: 1, x: 3, z: 4, picked: ['coconut-3', 'note-captain-1'], notes: ['note-captain-1'], counts: { coconut: 2 }, objective: 3 });
  assert.deepStrictEqual(old.picked, ['coconut-3', 'note-captain-1']); assert.strictEqual(old.counts.coconut, 2); assert.strictEqual(old.inv, null);
});


// ---------- stage 3: crafting and building ----------
const fullInv = () => { const inv = createInventory(); for (const [id, n] of [['stone', 20], ['fiber', 30], ['driftwood', 8], ['leaves', 30], ['stick', 8], ['wood', 30], ['coconut', 3]]) add(inv, id, n); return inv; };

test('recipes: the 8 from the brief plus 9 advanced ones exist, each makes a real item with a cost and a time; unlocks form a path', () => {
  assert.strictEqual(RECIPES.length, 17);
  const makes = RECIPES.map(r => r.makes).sort();
  assert.deepStrictEqual(makes, ['axe', 'bedKit', 'campfireKit', 'chestKit', 'flask', 'knife', 'rod', 'shelterKit', 'rope', 'torch', 'spear', 'hutKit', 'bigChestKit', 'signalKit', 'vest', 'gardenKit', 'potKit'].sort());
  for (const r of RECIPES) {
    assert.ok(ITEM_DEFS[r.makes] && r.time > 0 && Object.keys(r.needs).length, r.id);
    Object.keys(r.needs).forEach(id => assert.ok(ITEM_DEFS[id], r.id + ' needs ' + id));
    r.after.forEach(a => assert.ok(recipe(a), r.id + ' unlock'));
  }
  const crafted = {};
  assert.deepStrictEqual(RECIPES.filter(r => unlocked(r, crafted)).map(r => r.id), ['knife', 'campfire'], 'start: knife and campfire');
  crafted.knife = 1; assert.ok(unlocked(recipe('axe'), crafted) && unlocked(recipe('rod'), crafted) && !unlocked(recipe('shelter'), crafted));
  crafted.axe = 1; assert.ok(unlocked(recipe('shelter'), crafted) && !unlocked(recipe('bed'), crafted));
  crafted.shelter = 1; assert.ok(unlocked(recipe('bed'), crafted));
});

test('crafting: uses exactly the ingredients, refuses when short or locked, never uses the tool in hand', () => {
  const inv = createInventory(); add(inv, 'stone', 1); add(inv, 'fiber', 1);
  const crafted = {};
  assert.deepStrictEqual(missing(inv, recipe('knife')).map(m => [m.id, m.have, m.need]), [['stone', 1, 2]]);
  assert.ok(!craft(inv, recipe('knife'), crafted)); assert.strictEqual(bagCount(inv, 'stone'), 1, 'nothing used on failure');
  add(inv, 'stone', 1);
  assert.ok(craft(inv, recipe('knife'), crafted));
  assert.deepStrictEqual([bagCount(inv, 'stone'), bagCount(inv, 'fiber'), bagCount(inv, 'knife'), crafted.knife], [0, 0, 1, 1]);
  assert.ok(!craft(inv, recipe('shelter'), {}), 'locked');
  // the only stick is in the hand: the rod cannot use it
  const b = createInventory(); add(b, 'stick', 2); add(b, 'fiber', 3); equip(b, 0);
  assert.strictEqual(b.equip.tool, 'stick');
  assert.ok(!canCraft(b, recipe('rod'), { knife: 1 }), 'stick in hand does not count');
  assert.ok(missing(b, recipe('rod')).some(m => m.id === 'stick'));
  // a full bag: crafting still works when the ingredients free a slot, otherwise not
  const f = createInventory();
  for (let i = 0; i < SLOTS - 2; i++) f.slots[i] = { id: 'driftwood', n: 10 };
  f.slots[SLOTS - 2] = { id: 'stone', n: 2 }; f.slots[SLOTS - 1] = { id: 'fiber', n: 1 };
  assert.ok(craft(f, recipe('knife'), {}), 'used-up stacks make room');
  f.slots[SLOTS - 2] = { id: 'stone', n: 5 }; f.slots[SLOTS - 1] = { id: 'fiber', n: 5 };
  f.slots.forEach((s, i) => { if (s && s.id === 'knife') f.slots[i] = { id: 'driftwood', n: 10 }; });
  assert.ok(!canCraft(f, recipe('knife'), {}), 'no room for the knife');
});

test('chest storage: 12 slots, whole stacks move across, nothing is lost when the other side is full', () => {
  const chest = createInventory(null, 12), bag = createInventory();
  assert.strictEqual(chest.slots.length, 12);
  add(bag, 'stone', 15); add(bag, 'wood', 30);
  assert.strictEqual(transfer(bag, 0, chest), 15); assert.strictEqual(bagCount(chest, 'stone'), 15); assert.strictEqual(bag.slots[0], null);
  for (let i = 0; i < 12; i++) chest.slots[i] = { id: 'leaves', n: 40 };
  assert.strictEqual(transfer(bag, 1, chest), 0); assert.strictEqual(bagCount(bag, 'wood'), 30, 'kept in the bag');
  const saved = createInventory({ slots: [{ id: 'stone', n: 3 }, { id: 'hack', n: 1 }] }, 12);
  assert.strictEqual(saved.slots.length, 12); assert.strictEqual(saved.slots.filter(Boolean).length, 1);
});

test('placing buildings: dry flat ground only, not inside trees, rocks, the wreck or other buildings', () => {
  const s = data.landmarks.spawn;
  // find a free, flat, dry spot near the start for each building
  const spot = type => { for (let r = 4; r < 40; r += 1) for (let a = 0; a < 6.28; a += 0.3) { const x = s.x + Math.cos(a) * r, z = s.z - Math.abs(Math.sin(a) * r); if (canPlace(type, x, z, world, []).ok) return { x, z }; } };
  for (const t of Object.keys(STRUCTURES)) assert.ok(spot(t), 'room for a ' + t + ' near the start');
  // in the sea
  assert.match(canPlace('campfire', 0, 220, world, []).reason, /water/);
  // on the steepest cliff
  let steep = null, m = 0;
  for (let x = 20; x < 130; x += 1) for (let z = -150; z < -30; z += 1) { const v = island.slopeAt(x, z); if (v > m && island.heightAt(x, z) > 3) { m = v; steep = { x, z }; } }
  assert.match(canPlace('shelter', steep.x, steep.z, world, []).reason, /steep/);
  // against a tree trunk
  const tree = data.trees.find(t => island.slopeAt(t.x, t.z) < 0.1);
  assert.match(canPlace('chest', tree.x + 0.3, tree.z, world, []).reason, /in the way/);
  // too close to your own campfire
  const c = spot('campfire'), built = [{ id: 'b1', type: 'campfire', x: c.x, z: c.z, rot: 0 }];
  assert.match(canPlace('chest', c.x + 0.5, c.z, world, built).reason, /campfire/);
  assert.ok(baseHeight('shelter', c.x, c.z, island) <= island.heightAt(c.x, c.z) + 1e-9, 'stands on the lowest point');
});

test('built things block walking (a shelter can be walked into); colliders can be removed for a new game', () => {
  const s = data.landmarks.spawn, grid = colliderGrid([]);
  const fire = { id: 'b1', type: 'campfire', x: s.x, z: s.z - 10, rot: 0 };
  structureColliders(fire).forEach(c => grid.add(c));
  const p = grid.resolve(fire.x + 0.2, fire.z, 0.32);
  assert.ok(Math.hypot(p.x - fire.x, p.z - fire.z) >= STRUCTURES.campfire.radius * 0.75 + 0.32 - 1e-9, 'pushed out of the campfire');
  const sh = { id: 'b2', type: 'shelter', x: s.x + 10, z: s.z - 10, rot: 0 };
  structureColliders(sh).forEach(c => grid.add(c));
  const inside = grid.resolve(sh.x, sh.z, 0.32);
  assert.ok(Math.hypot(inside.x - sh.x, inside.z - sh.z) < 1e-9, 'standing inside the shelter is allowed');
  grid.removeStructures();
  const free = grid.resolve(fire.x + 0.2, fire.z, 0.32);
  assert.ok(Math.abs(free.x - fire.x - 0.2) < 1e-9, 'removed');
});

test('saved buildings are cleaned: unknown types, bad numbers and too many are dropped', () => {
  const list = cleanStructures([{ type: 'campfire', x: 3, z: 4, rot: 1 }, { type: 'castle', x: 0, z: 0 }, { type: 'chest', x: 'a', z: 1 }, { type: 'bed', x: 1e9, z: -1e9, rot: NaN }, null]);
  assert.strictEqual(list.length, 2);
  assert.deepStrictEqual([list[1].x, list[1].z, list[1].rot], [250, -250, 0]);
  assert.strictEqual(cleanStructures(new Array(200).fill({ type: 'bed', x: 0, z: 0 })).length, 60);
  assert.deepStrictEqual(cleanStructures('nope'), []);
  const c = cleanSave({ v: 1, crafted: { knife: 2, '<x>': 1, axe: 'a' }, built: [{ type: 'bed', x: 1, z: 2 }] });
  assert.deepStrictEqual(c.crafted, { knife: 2, axe: 0 }); assert.strictEqual(c.built.length, 1);
});

test('food from crafting: cooked fish is the best meal; raw fish hurts a little; a water flask refills thirst', () => {
  const s = createSurvival({ hunger: 30, thirst: 30, health: 80 });
  s.eat('cookedfish'); assert.strictEqual(s.hunger, 30 + ITEM_DEFS.cookedfish.food.hunger);
  const before = s.health; s.eat('rawfish'); assert.strictEqual(s.health, before - ITEM_DEFS.rawfish.food.harm);
  s.eat('waterflask'); assert.ok(s.thirst >= 30 + 30);
  assert.strictEqual(ITEM_DEFS.waterflask.after, 'flask');
  const MEAL_IDS = ['boarstew', 'fishstew', 'crabcurry', 'fruitbowl'];   // cooking pot meals (1.7) are better still
  const order = Object.entries(ITEM_DEFS).filter(([k, d]) => d.food && !MEAL_IDS.includes(k)).sort((a, b) => b[1].food.hunger - a[1].food.hunger).map(e => e[0]);
  assert.deepStrictEqual(order.slice(0, 2), ['cookedmeat', 'cookedfish'], 'roast boar (you have to hunt it) beats fish');
});

test('resting by a fire or in a shelter heals and restores energy faster than resting in the open', () => {
  const a = createSurvival({ health: 50, energy: 20 }), b = createSurvival({ health: 50, energy: 20 });
  for (let i = 0; i < 3; i++) { a.update(1, { resting: true }); b.update(1, { resting: true, cozy: true }); }
  assert.ok(b.energy > a.energy && b.health > a.health, JSON.stringify([a.toJSON(), b.toJSON()]));
});

test('jungle trees can be chopped (with an axe) and every source names an existing item', () => {
  const trees = data.sources.filter(x => x.kind === 'tree');
  assert.strictEqual(trees.length, data.trees.filter(t => t.scale > 0).length, 'every standing tree can be chopped');
  assert.strictEqual(SOURCE.tree.needs, 'axe'); assert.strictEqual(SOURCE.tree.gives, 'wood');
  assert.ok(ITEM_DEFS.coconut.needs.includes('knife'), 'a stone knife also opens coconuts');
});

test('the castaway is one smooth skinned body: weights add up to 1, at most 4 bones, hands and feet in the right place', () => {
  const b = buildBody({ cell: 0.017 });
  const g = b.skinned.geometry, n = g.attributes.position.count;
  assert.ok(n > 4000 && g.index.count / 3 > 8000, 'enough detail: ' + n);
  const w = g.attributes.skinWeight, idx = g.attributes.skinIndex, bones = b.skinned.skeleton.bones.length;
  for (let i = 0; i < n; i++) {
    const sum = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i);
    assert.ok(Math.abs(sum - 1) < 1e-3, 'weights of vertex ' + i + ' add up to ' + sum);
    for (const k of [idx.getX(i), idx.getY(i), idx.getZ(i), idx.getW(i)]) assert.ok(k >= 0 && k < bones);
  }
  // built in an A-pose, then reset so the animation starts from a straight standing pose
  for (const s of [-1, 1]) { assert.strictEqual(b.arms[s].shoulder.rotation.z, 0); assert.strictEqual(b.legs[s].hip.rotation.z, 0); }
  b.root.updateMatrixWorld(true);
  const p = new THREE.Vector3();
  const head = b.head.getWorldPosition(p).y; assert.ok(head > 1.6 && head < 1.8, 'head height ' + head);
  for (const s of [-1, 1]) {
    const hand = b.arms[s].hand.getWorldPosition(p.clone()); assert.ok(hand.y > 0.7 && hand.y < 1.0 && Math.sign(hand.x) === s, 'hand ' + hand.toArray());
    const ankle = b.legs[s].ankle.getWorldPosition(p.clone()).y; assert.ok(ankle > 0 && ankle < 0.15, 'ankle ' + ankle);
  }
});

test('blocked storage (private window, sandboxed artifact page) never stops the game, and saving says it failed', () => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError: access denied'); } });
  try {
    const st = createStore();
    assert.strictEqual(st.canSave(), false); assert.strictEqual(st.saveGame({}), false); assert.strictEqual(st.hasSave(), false);
    st.settings.set({ volume: 0.3 }); assert.strictEqual(st.settings.get().volume, 0.3);   // settings still work for this visit
  } finally { delete globalThis.localStorage; }
  const mem = new Map(), ok = createStore({ getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) });
  assert.strictEqual(ok.canSave(), true);
});

test('the realistic castaway model has its skeleton, every animation the game plays, and its licence', () => {
  const url = new URL('../web/assets/castaway.glb', import.meta.url), b = readFileSync(url);
  assert.strictEqual(b.toString('ascii', 0, 4), 'glTF');
  assert.ok(b.length < 12e6, 'small enough for phones: ' + b.length);
  const j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
  const names = j.animations.map(a => a.name);
  for (const n of ['Idle', 'Walk', 'Run', 'Crouch idle', 'Jump start', 'Jump (in air)', 'Jump land', 'Swim forward (front crawl)', 'Tread water',
    'Pick up (ground)', 'Sword slash', 'Hit reaction', 'Knockdown', 'Sleep']) assert.ok(names.includes(n), 'missing clip ' + n);
  const nodes = j.nodes.map(n => n.name);
  for (const n of ['Hips', 'Head', 'RightHand', 'LeftFoot']) assert.ok(nodes.includes(n), 'missing bone ' + n);
  assert.ok(existsSync(new URL('../web/assets/CASTAWAY-LICENSE.txt', import.meta.url)), 'licence file');
});

// ---------------- stage 4: the places ----------------
test('stage 4: every trail can be walked (no water, never too steep) and every place stands on dry land', () => {
  for (const [k, pts] of Object.entries(PATHS)) for (const p of along(pts, 1.5)) {
    assert.ok(island.waterDepthAt(p.x, p.z) < -0.2, k + ' trail in water at ' + [p.x, p.z]);
    assert.ok(island.slopeAt(p.x, p.z) < MOVE.maxSlope, k + ' trail too steep at ' + [p.x, p.z]);
  }
  for (const o of [...Object.values(PLACES), ...Object.values(MARKS), ...Object.values(LOOT), ...Object.values(PAGES)].filter(o => !o.under && o.y === undefined)) assert.ok(island.waterDepthAt(o.x, o.z) < -0.3, JSON.stringify(o));
  // the trails start at the beach camp and reach every place
  assert.ok(Math.hypot(PATHS.beach[0][0] - data.landmarks.camp.x, PATHS.beach[0][1] - data.landmarks.camp.z) < 3);
  for (const id of ['camp', 'lake', 'summit', 'ruins']) assert.ok(pathDistance(PLACES[id].x, PLACES[id].z) < 4, id + ' is on a trail');
  assert.ok(pathDistance(PLACES.cave.x, PLACES.cave.z) > 10, 'the cave is hidden off the trail');
});

test('stage 4: trails and places are cleared, and every plant keeps its id (saved games stay right)', () => {
  const fresh = scatter(island, { density: 1, grassDensity: 0 });
  for (const t of fresh.trees) if (pathDistance(t.x, t.z) < PATH_WIDTH) assert.strictEqual(t.scale, 0, 'tree on a trail');
  for (const c of fresh.colliders) assert.ok(pathDistance(c.x, c.z) > PATH_WIDTH + 0.5 || c.r < 0.3, 'something blocks a trail at ' + [c.x, c.z]);
  // ids are the plant's place in its list, cleared or not
  for (const s of fresh.sources) { const list = { bush: fresh.bushes, berry: fresh.bushes, fern: fresh.ferns, palm: fresh.palms, tree: fresh.trees }[s.kind]; assert.ok(list[s.index].scale > 0 && s.id.endsWith('-' + s.index)); }
  for (const id of Object.keys(PAGES)) assert.ok(fresh.items.some(i => i.id === id) && JOURNAL[id], id);
});

test('stage 4: the jetty can be walked on out over the lake, and the camera stays close indoors', () => {
  const at = d => [JETTY.x0 + JETTY.dx * d, JETTY.z0 + JETTY.dz * d];
  const [x, z] = at(10);
  assert.ok(island.waterDepthAt(x, z) > 1.5, 'deep water under the end of the jetty');
  assert.strictEqual(deckAt(x, z), JETTY.top);
  assert.ok(JETTY.top > LAKE.level + 0.4);
  assert.strictEqual(deckAt(x + JETTY.dz * 2, z - JETTY.dx * 2), -Infinity, 'beside the jetty is water');
  // walking along it with the controller: never switches to swimming
  const w = { ...world, heightAt: (a, b) => Math.max(island.heightAt(a, b), deckAt(a, b)) };
  const c = createController(w, { x: at(1)[0], z: at(1)[1] });
  const yaw = Math.atan2(JETTY.dx, JETTY.dz);
  for (let i = 0; i < 90; i++) c.update(1 / 30, { x: 0, y: 1 }, yaw);
  assert.strictEqual(c.mode, 'ground'); assert.ok(Math.abs(c.y - JETTY.top) < 0.01, 'on the planks: ' + c.y);
  assert.ok(interiorAt(PLACES.cave.x, PLACES.cave.z) < 3 && interiorAt(0, 0) === Infinity);
});

test('stage 4: discovering places, the three stones open the ruins, and it is all saved', () => {
  assert.deepStrictEqual(newlyFound(PLACES.camp.x + 2, PLACES.camp.z, []), ['camp']);
  assert.deepStrictEqual(newlyFound(PLACES.camp.x, PLACES.camp.z, ['camp']), []);
  assert.deepStrictEqual(newlyFound(0, 0, []), []);
  assert.ok(!canOpenRuins(['camp', 'lake']) && canOpenRuins(['summit', 'lake', 'camp']));
  const mem = new Map(), st = createStore({ getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) });
  st.saveGame({ x: 1, z: 2, found: ['camp', 'lake', 'camp', 'BAD<'], marks: ['camp', 5], ruinsOpen: true, objective: 15 });
  const back = st.loadGame();
  assert.deepStrictEqual(back.found, ['camp', 'lake']); assert.deepStrictEqual(back.marks, ['camp']); assert.strictEqual(back.ruinsOpen, true);
  assert.strictEqual(cleanSave({ v: 1, ruinsOpen: 'yes' }).ruinsOpen, false);
  // treasure items exist and can be carried
  for (const L of Object.values(LOOT)) for (const k of Object.keys(L.gives)) assert.ok(ITEM_DEFS[k], k);
});

// ---------------- stage 5: time, weather, wildlife ----------------
test('stage 5: a day lasts 24 real minutes; the sun is up by day and down at night; the moon takes over', () => {
  let c = { hour: START_HOUR, day: 1 };
  for (let i = 0; i < MINUTES_PER_DAY * 60; i++) c = advanceClock(c.hour, c.day, 1);
  assert.ok(Math.abs(c.hour - START_HOUR) < 1e-6 && c.day === 2, 'one whole day: ' + JSON.stringify(c));
  const noon = skyAt(12), midnight = skyAt(0), sunset = skyAt(18);
  assert.ok(noon.sunElev > 1 && noon.day === 1 && noon.night === 0);
  assert.ok(midnight.sunElev < -1 && midnight.moonElev > 0.8 && midnight.night === 1);
  assert.ok(sunset.golden > 0.5, 'golden light at sunset');
  assert.ok(skyAt(6.5).sunElev > 0 && Math.sin(skyAt(7).sunAz) > 0, 'the sun rises in the east');
  assert.strictEqual(phaseName(18), 'Evening'); assert.strictEqual(clockText(9.5), '09:30');
  assert.ok(isNight(23) && isNight(3) && !isNight(12));
});

test('stage 5: the weather is the same for everyone, changes smoothly, starts sunny, and has rain and storms', () => {
  const a = forecast(7, 600), b = forecast(7, 600);
  assert.deepStrictEqual(a, b, 'same seed, same weather');
  assert.strictEqual(weatherAt(a, 1).kind, 'sunny', 'the first morning is fine');
  const kinds = new Set(a.map(x => x.kind));
  for (const k of Object.keys(KINDS)) assert.ok(kinds.has(k), k + ' happens');
  // no sudden jumps: sampled every game minute, rain never jumps by more than a few percent
  let last = weatherAt(a, 0);
  for (let h = 0; h < 400; h += 1 / 60) { const w = weatherAt(a, h); assert.ok(Math.abs(w.rain - last.rain) < 0.05 && Math.abs(w.cloud - last.cloud) < 0.05, 'smooth at ' + h); last = w; }
  for (let i = 1; i < a.length; i++) assert.ok(!(a[i - 1].kind === 'storm' && a[i].kind === 'sunny'), 'a storm clears through rain or clouds');
});

test('stage 5: crabs live on the beach, run from you, freeze for a moment (your chance), and stay out of deep water', () => {
  const crabs = crabSpots(island);
  assert.ok(crabs.length >= 10, 'crabs: ' + crabs.length);
  for (const c of crabs) assert.ok(island.surfaceName(c.x, c.z) === 'sand' && island.heightAt(c.x, c.z) > 0.2);
  const c = crabs[0], startD = 2;
  const player = { x: c.x + startD, z: c.z };
  const rnd = (() => { let s = 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  updateCrab(c, player, 0.05, island, rnd);
  assert.strictEqual(c.state, 'flee');
  for (let i = 0; i < 20; i++) updateCrab(c, player, 0.05, island, rnd);
  assert.ok(Math.hypot(c.x - player.x, c.z - player.z) > startD + 1, 'it ran away');
  for (let i = 0; i < 10; i++) updateCrab(c, player, 0.05, island, rnd);
  assert.strictEqual(c.state, 'freeze', 'then it freezes');
  for (let i = 0; i < 2000; i++) { updateCrab(c, { x: c.x + 50, z: c.z }, 0.1, island, rnd); assert.ok(island.heightAt(c.x, c.z) > -0.4, 'never into deep water'); }
  assert.ok(ITEM_DEFS.crab.food.harm > 0 && ITEM_DEFS.cookedcrab.food.hunger > ITEM_DEFS.crab.food.hunger, 'roast crab is better than raw');
  assert.ok(CRAB.run < 5.5, 'a running castaway is faster than a crab');
});

// ---------------- stage 6: progression ----------------
test('stage 6: the story chain runs from the blue ring to the rescue, in order', () => {
  const st = (o = {}) => ({ walked: 0, picked: 0, notes: 0, ate: 0, drank: 0, leaves: 0, fiber: 0, sticks: 0, crafted: {}, built: {}, cooked: 0, found: [], noteIds: [], marks: 3, ruinsOpen: true,
    ringSeen: false, beaconOff: false, radioFixed: false, called: false, signalLit: false, rescued: false, rope: 0, parts: { antenna: false, battery: false, valve: false }, ...o });
  assert.match(objectiveText(16, st()).title, /lights/);
  assert.strictEqual(advance(16, st({ ringSeen: true })).index, 17);
  assert.strictEqual(advance(17, st({ ringSeen: true, found: ['heart'] })).index, 18);
  assert.strictEqual(advance(18, st({ ringSeen: true, found: ['heart'], beaconOff: true })).index, 19);
  assert.match(objectiveText(19, st({ parts: { antenna: true, battery: false, valve: true }, rope: 1 })).sub, /Antenna \(summit\) ✓ · Battery \(cave\) ✗ · Valve \(beneath the ruins\) ✓ · Rope 1\/2/);
  const all = st({ ringSeen: true, found: ['heart'], beaconOff: true, radioFixed: true, called: true, signalLit: true, rescued: true });
  const end = advance(16, all);
  assert.strictEqual(end.index, OBJECTIVES.length - 1); assert.match(OBJECTIVES[end.index].title, /Free play/);
  assert.ok(JOURNAL['note-heart-7'].body.length >= 3);
});

test('stage 6: the chamber is far below the sea floor, the stairs and the heart are inside it, the ring and radio are on dry land', () => {
  for (const [x, z] of [[CHAMBER.x - 7, CHAMBER.z - 9], [CHAMBER.x + 7, CHAMBER.z + 9], [CHAMBER.x, CHAMBER.z]]) assert.ok(island.heightAt(x, z) > CHAMBER.floor + CHAMBER.height + 3, 'rock above the chamber');
  assert.ok(inChamber(STAIRS.bottom.x, STAIRS.bottom.z) && inChamber(HEART.x, HEART.z) && inChamber(HEART.socket.x, HEART.socket.z));
  assert.ok(!inChamber(STAIRS.top.x, STAIRS.top.z));
  assert.strictEqual(deckAt(RING_SPOT.x, RING_SPOT.z), JETTY.top, 'the ring spot is on the jetty');
  assert.ok(island.waterDepthAt(RADIO.x, RADIO.z) < -0.5);
  assert.strictEqual(POUCH_IDS.length, 5);
  for (const id of POUCH_IDS) { const L = LOOT[id]; assert.ok(island.waterDepthAt(L.x, L.z) < -0.3 && pathDistance(L.x, L.z) > 12, id + ' is dry and off the trails'); }
  assert.strictEqual(UNDER.on, false);
});

test('stage 6: island tasks show progress, finish once, and give real items', () => {
  const s = { fish: 2, crabs: 5, cooked: 0, pouches: 0, found: ['camp'], places: 6, built: { campfire: 1, hut: 1, bigchest: 1 }, day: 2, crafted: { torch: 1 } };
  assert.deepStrictEqual(progress(QUESTS.find(q => q.id === 'fisher'), s), [2, 5]);
  assert.deepStrictEqual(progress(QUESTS.find(q => q.id === 'home'), s), [3, 4], 'a hut counts as a home, a large chest as a store');
  assert.deepStrictEqual(newlyDone(s, []).map(q => q.id), ['crabber']);
  assert.deepStrictEqual(newlyDone(s, ['crabber']), []);
  for (const q of QUESTS) for (const k of Object.keys(q.reward)) assert.ok(ITEM_DEFS[k], q.id + ' reward ' + k);
  assert.ok(QUESTS.length >= 6);
});

test('stage 6: the hut has walls with a doorway, the large chest holds 24, the signal fire must stand on a beach', () => {
  const hut = structureColliders({ id: 'h', type: 'hut', x: 0, z: 0, rot: 0 });
  assert.ok(hut.length > 20);
  // the doorway: the middle of the front wall (+z side) is free, the back wall is closed
  assert.ok(!hut.some(c => Math.hypot(c.x - 0, c.z - 1.8) < c.r + 0.3), 'a doorway in front');
  assert.ok(hut.some(c => Math.hypot(c.x - 0, c.z + 1.8) < c.r), 'the back wall is closed');
  assert.strictEqual(storeSize('bigchest'), 24); assert.strictEqual(storeSize('chest'), 12); assert.strictEqual(storeSize('hut'), 0);
  const w = { ...world, colliders: colliderGrid([]) };
  const sand = { x: data.landmarks.spawn.x + 4, z: data.landmarks.spawn.z + 2 };
  assert.ok(canPlace('signal', sand.x, sand.z, w, []).ok, 'on the beach: ' + canPlace('signal', sand.x, sand.z, w, []).reason);
  assert.match(canPlace('signal', PLACES.camp.x, PLACES.camp.z, w, []).reason, /beach/);
  const saved = cleanStructures([{ type: 'signal', x: 1, z: 2, lit: true }, { type: 'bigchest', x: 5, z: 5, store: { slots: [] } }]);
  assert.strictEqual(saved[0].lit, true); assert.ok(saved[1].store);
});

test('stage 7: three save slots; the old save is slot 1; empty slots are empty; latest picks the newest', () => {
  const mem = new Map(), st = createStore({ getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) });
  mem.set('lostisland.save', JSON.stringify({ v: 1, day: 3, objective: 5, savedAt: 100 }));
  assert.strictEqual(st.slot, 1);
  assert.strictEqual(st.slots()[0].day, 3); assert.strictEqual(st.slots()[1], null);
  st.setSlot(2); st.saveGame({ x: 1, z: 1 });
  assert.ok(mem.has('lostisland.save.2'));
  assert.strictEqual(st.latest(), 2);
  assert.strictEqual(st.loadGame(1).day, 3);
  st.deleteSave(2); assert.strictEqual(st.slots()[1], null); assert.strictEqual(st.latest(), 1);
  st.setSlot(9); assert.strictEqual(st.slot, 3, 'slot numbers are kept in range');
  assert.strictEqual(cleanSettings({ touchSens: 9 }).touchSens, 2.5);
});

test('danger: boars live in the jungle away from the start beach; one notices you, grunts, charges and hits, then backs off', () => {
  const spawn = landmarks(island).spawn;
  const boars = boarSpots(island, [{ x: spawn.x, z: spawn.z, r: 40 }]);
  assert.strictEqual(boars.length, BOAR.count);
  for (const b of boars) { assert.ok(island.heightAt(b.x, b.z) > 3); assert.ok(Math.hypot(b.x - spawn.x, b.z - spawn.z) > 40); }
  const b = { ...boars[0], home: { ...boars[0].home } }, P = { x: b.x + 6, z: b.z, mode: 'ground' }, ev = [];
  for (let i = 0; i < 400 && !ev.includes('hit'); i++) { const e = updateBoar(b, { player: P, dt: 1 / 30, island, random: () => 0.5 }); if (e) ev.push(e); }
  assert.deepStrictEqual(ev, ['grunt', 'hit'], 'grunt first (a warning), then the hit');
  assert.strictEqual(b.state, 'flee'); assert.ok(b.cool > 0, 'it backs off for a while');
});

test('danger: a torch in hand or your camp keeps boars away; the spear kills one in two hits; it comes back later', () => {
  const [b0] = boarSpots(island);
  const fresh = () => ({ ...b0, home: { ...b0.home }, state: 'idle', t: 1 });
  let b = fresh(), P = { x: b0.x + 5, z: b0.z, mode: 'ground' };
  assert.strictEqual(updateBoar(b, { player: P, dt: 0.05, island, torch: true }), 'flee');
  b = fresh(); assert.strictEqual(updateBoar(b, { player: P, dt: 0.05, island, safe: [{ x: P.x, z: P.z }] }), null, 'safe at camp');
  b = fresh(); assert.strictEqual(updateBoar(b, { player: { ...P, mode: 'swim' }, dt: 0.05, island }), null, 'not while you swim');
  b = fresh();
  assert.strictEqual(hitBoar(b, P), 'hurt'); assert.strictEqual(b.state, 'flee');
  assert.strictEqual(hitBoar(b, P), 'dead'); assert.ok(b.dead);
  assert.strictEqual(updateBoar(b, { player: P, dt: 0.05, island }), null, 'a dead boar does nothing');
  b.back = 100; respawnAnimals([b], 50, BOAR.hp); assert.ok(b.dead);
  respawnAnimals([b], 100, BOAR.hp); assert.ok(!b.dead); assert.strictEqual(b.hp, BOAR.hp); assert.strictEqual(b.x, b0.home.x);
});

test('danger: snakes only at night: a hiss first, a bite if you walk right up; a torch scares them off', () => {
  const snakes = snakeSpots(island);
  assert.strictEqual(snakes.length, SNAKE.count);
  const s = { ...snakes[0] }, at = d => ({ x: s.x + d, z: s.z, mode: 'ground' });
  assert.strictEqual(updateSnake(s, { player: at(1), night: false, dt: 0.1 }), null, 'asleep by day');
  assert.strictEqual(updateSnake(s, { player: at(4), night: true, dt: 0.1 }), 'hiss');
  assert.strictEqual(updateSnake(s, { player: at(3), night: true, dt: 0.1 }), null, 'one hiss is enough');
  assert.strictEqual(updateSnake(s, { player: at(1), night: true, dt: 0.1 }), 'bite');
  assert.ok(s.gone > 0, 'it slithers off after biting');
  const s2 = { ...snakes[1] };
  assert.strictEqual(updateSnake(s2, { player: { x: s2.x + 1, z: s2.z, mode: 'ground' }, night: true, torch: true, dt: 0.1 }), 'flee');
});

test('danger: the shark circles when you swim in deep sea water, bites if you stay, and leaves when you get out', () => {
  const sh = createShark(), deep = { player: { mode: 'swim' }, depth: 5, dt: 0.1 }, ev = [];
  for (let i = 0; i < 200; i++) { const e = updateShark(sh, deep); if (e) ev.push(e); if (e === 'bite') break; }
  assert.deepStrictEqual(ev, ['fin', 'bite']);
  const sh2 = createShark(); for (let i = 0; i < 70; i++) updateShark(sh2, deep);
  assert.strictEqual(sh2.state, 'circling');
  let gone = false; for (let i = 0; i < 100; i++) if (updateShark(sh2, { player: { mode: 'ground' }, depth: 0, dt: 0.1 }) === 'gone') gone = true;
  assert.ok(gone && sh2.state === 'away');
  const sh3 = createShark(); for (let i = 0; i < 300; i++) assert.strictEqual(updateShark(sh3, { player: { mode: 'swim' }, depth: 1, dt: 0.1 }), null, 'never in the shallows');
});

test('difficulty: easy is gentler, hard is harsher; poison hurts until it wears off; the hide vest softens hits', () => {
  assert.deepStrictEqual(DIFF_IDS, ['easy', 'normal', 'hard']);
  assert.strictEqual(diff('nonsense'), DIFFICULTY.normal);
  assert.ok(animalDamage(20, diff('easy')) < animalDamage(20, diff('normal')) && animalDamage(20, diff('normal')) < animalDamage(20, diff('hard')));
  assert.ok(animalDamage(20, diff('normal'), true) < animalDamage(20, diff('normal')));
  assert.ok(DIFFICULTY.hard.dropBag && !DIFFICULTY.normal.dropBag);
  const easy = createSurvival(null, diff('easy').needs), hard = createSurvival(null, diff('hard').needs);
  for (let i = 0; i < 600; i++) { easy.update(0.1, {}); hard.update(0.1, {}); }
  assert.ok(easy.hunger > hard.hunger && easy.thirst > hard.thirst);
  const s = createSurvival({ health: 80, hunger: 90, thirst: 90 }); s.poison = 10;
  for (let i = 0; i < 50; i++) s.update(0.1, {});
  assert.ok(Math.abs(s.health - (80 - 5 * POISON_RATE)) < 0.01, 'poison: ' + s.health);
  for (let i = 0; i < 60; i++) s.update(0.1, {});
  assert.strictEqual(s.poison, 0);
  assert.strictEqual(createSurvival(s.toJSON()).poison, 0);
  assert.strictEqual(createSurvival({ poison: 9e9 }).poison, 60, 'saved poison is kept in range');
  assert.ok(QUESTS.some(q => q.id === 'hunter'));
});

test('graphics: camera effects (glow, sun rays, film colours) are off on low, on for medium and high, and can be turned off', () => {
  assert.deepStrictEqual([QUALITY.low.post, QUALITY.medium.post, QUALITY.high.post], [0, 1, 2]);
  assert.strictEqual(cleanSettings(null).effects, true);
  assert.strictEqual(cleanSettings({ effects: false }).effects, false);
  assert.strictEqual(cleanSettings({ effects: 'yes' }).effects, true);
  const src = readFileSync(new URL('../web/js/world/post.js', import.meta.url), 'utf8');
  for (const k of ['BRIGHT', 'DOWN', 'UP', 'RAYS', 'FINAL']) assert.ok(src.includes('const ' + k + ' = `'), k);
});

test('passing out: health at zero always means passing out, even when well fed (healing must not win)', () => {
  const s = createSurvival({ health: 50, hunger: 95, thirst: 95, energy: 90 });
  s.health = 0; s.hurtT = 99;
  s.update(0.1, {});
  assert.ok(s.events.some(e => e.type === 'collapse'), JSON.stringify(s.events));
});

test('garden (1.7): plant, grow faster when watered or in rain, ripe after the set time; saves are cleaned', () => {
  const p = { crop: 'berry', grow: 0, wetUntil: 0 };
  assert.strictEqual(stage(p), 1);
  growPlot(p, CROPS.berry.grow * 0.5, 0, false); assert.strictEqual(stage(p), 2);
  const q = { crop: 'berry', grow: 0, wetUntil: 100 };
  growPlot(q, CROPS.berry.grow * 0.5, 50, false); assert.strictEqual(stage(q), 3, 'watered: twice as fast');
  const r = { crop: 'coconut', grow: 0, wetUntil: 0 };
  growPlot(r, CROPS.coconut.grow * 0.5, 0, true); assert.strictEqual(stage(r), 3, 'rain waters it too');
  assert.strictEqual(stage({ crop: null, grow: 0 }), 0);
  const have = { berries: 1, coconut: 1 };
  assert.strictEqual(seedFor(k => have[k] || 0), 'coconut', 'one berry is not enough: the coconut is planted');
  have.berries = 2; assert.strictEqual(seedFor(k => have[k] || 0), 'berry');
  assert.strictEqual(seedFor(() => 0), null);
  assert.deepStrictEqual(cleanPlot({ crop: 'tomato', grow: 9 }), { crop: null, grow: 0, wetUntil: 0 });
  assert.strictEqual(cleanPlot({ crop: 'berry', grow: 1e9 }).grow, CROPS.berry.grow);
  assert.ok(CROPS.berry.yield.berries > CROPS.berry.seeds && CROPS.coconut.yield.coconut > CROPS.coconut.seeds, 'you harvest more than you plant');
  assert.ok(WATERED_FOR > 60);
});

test('cooking pot (1.7): the best meal you have everything for; meals fill, quench and heal', () => {
  const have = { rawmeat: 1, berries: 3, rawfish: 1, coconut: 1 };
  const c = k => have[k] || 0;
  assert.strictEqual(mealFor(c).id, 'boarstew');
  have.rawmeat = 0; assert.strictEqual(mealFor(c).id, 'fishstew');
  have.rawfish = 0; have.crab = 1; assert.strictEqual(mealFor(c).id, 'crabcurry');
  have.crab = 0; have.berries = 4; assert.strictEqual(mealFor(c).id, 'fruitbowl');
  have.coconut = 0; assert.strictEqual(mealFor(c), null);
  for (const m of MEALS) { const f = ITEM_DEFS[m.id].food; assert.ok(f.hunger >= 22 && f.thirst > 0, m.id); }
  const s = createSurvival({ health: 50, hunger: 20, thirst: 20 }); s.eat('boarstew');
  assert.strictEqual(s.health, 50 + ITEM_DEFS.boarstew.food.heal);
  assert.ok(QUESTS.some(q => q.id === 'gardener') && QUESTS.some(q => q.id === 'chef'));
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exitCode = 1;
