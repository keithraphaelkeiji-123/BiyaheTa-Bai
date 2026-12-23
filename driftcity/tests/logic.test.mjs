// DRIFT CITY logic tests. Run: node driftcity/tests/logic.test.mjs  (no packages needed)
// These drive the car in numbers (no graphics) to prove the physics feels right, not just that it runs.
import assert from 'node:assert';
import { createVehicle, updateVehicle, collideCar, kmh } from '../web/js/core/vehicle.js';
import { CARS, STARTER } from '../web/js/core/cars.js';
import { createCity, resetSpot, roadAt, roadIndex, HALF, N, CURB } from '../web/js/core/city.js';
import { cleanSettings, pickQuality, DEFAULTS } from '../web/js/core/settings.js';
import { advance, skyAt, clockText, sunDirection, MODES, START_HOUR } from '../web/js/core/time.js';
import { ringPoint, ringNearest, RING, RING_LENGTH, RING_IN, RING_OUT, HARBOUR, GRASS_GRIP, LINKS } from '../web/js/core/outskirts.js';
import { createWorld, resetSpot as worldSpot } from '../web/js/core/world.js';
import { wheelSlide } from '../web/js/world/tyre-fx.js';
import { CAR_IDS, carStats, PAINTS } from '../web/js/core/cars.js';
import { createDrift, updateDrift, challengeAt, MIN_SPEED, GRACE } from '../web/js/core/drift.js';
import { cleanSave, buy, lookOf } from '../web/js/core/save.js';

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
}
console.log('DRIFT CITY logic tests');

const spec = CARS[STARTER], dt = 1 / 60, flat = { heightAt: () => 0 };
const cl = v => Math.max(-1, Math.min(1, v));
/** drives a car for secs seconds; inp is an input object or a function (t, car) -> input */
function drive(c, inp, secs, world = flat, each) {
  for (let t = 0; t < secs; t += dt) {
    updateVehicle(c, typeof inp === 'function' ? inp(t, c) : inp, dt, world);
    if (each) each(t, c);
  }
  return c;
}
const car = (kmhStart = 0, gear = 1, s = spec) => { const c = createVehicle(s); c.vz = kmhStart / 3.6; c.gear = gear; return c; };
const finite = c => [c.x, c.z, c.yaw, c.vx, c.vz, c.r, c.rpm, c.pitch, c.roll].every(Number.isFinite);

test('the starter car exists and has sensible numbers', () => {
  assert.ok(spec && spec.mass > 800 && spec.mass < 2000);
  assert.ok(spec.wheelbase > 2 && spec.frontToCg < spec.wheelbase);
  assert.strictEqual(spec.price, 0);
});

test('a parked car stays put (no creeping or twitching)', () => {
  const c = drive(car(), {}, 5);
  assert.ok(Math.hypot(c.x, c.z) < 0.01 && Math.abs(c.yaw) < 1e-4, `moved to ${c.x}, ${c.z}`);
});

test('0 to 100 km/h in 5.5 to 9 seconds (a light starter car)', () => {
  let t100 = null;
  drive(car(), { throttle: 1 }, 15, flat, (t, c) => { if (t100 === null && kmh(c) >= 100) t100 = t; });
  assert.ok(t100 !== null && t100 > 5.5 && t100 < 9, `took ${t100}`);
});

test('top speed is 165 to 200 km/h and the gearbox reaches high gears', () => {
  const c = drive(car(), { throttle: 1 }, 45);
  assert.ok(kmh(c) > 165 && kmh(c) < 200, `${kmh(c)} km/h`);
  assert.ok(c.gear >= 5, `gear ${c.gear}`);
  assert.ok(c.rpm < spec.engine.redline * 1.02);
});

test('braking from 100 km/h stops in 30 to 45 metres and does not jump into reverse', () => {
  let stop = null;
  const c = drive(car(100, 4), { brake: 1 }, 3.0, flat, (t, k) => { if (stop === null && k.forward < 0.3) stop = k.z; });
  assert.ok(stop !== null && stop > 30 && stop < 45, `stopped in ${stop} m`);
  assert.ok(c.forward > -1, 'should not be reversing hard just after stopping');
});

test('holding S at a stop reverses; W brakes the reversing car', () => {
  const c = drive(car(), { brake: 1 }, 3);
  assert.ok(c.reversing && c.forward < -5, `forward ${c.forward}`);
  drive(c, { throttle: 1 }, 1.2);
  assert.ok(c.forward > -2, `still reversing at ${c.forward}`);
});

test('steering turns the right way: A (steer +1) turns left, D (steer -1) turns right', () => {
  const l = drive(car(30, 2), { throttle: 0.3, steer: 1 }, 1);
  const r = drive(car(30, 2), { throttle: 0.3, steer: -1 }, 1);
  assert.ok(l.yaw > 0.2 && r.yaw < -0.2, `left ${l.yaw}, right ${r.yaw}`);
  // forward is (sin yaw, cos yaw): seen from behind a car facing +z, +x is on the driver's left
  assert.ok(l.x > 0 && r.x < 0);
});

test('normal corners grip: full steer at 50 and 100 km/h stays under 8 degrees of slide', () => {
  for (const [v, g] of [[50, 3], [100, 4]]) {
    let mx = 0;
    const c = drive(car(v, g), (t, k) => ({ throttle: kmh(k) < v ? 0.6 : 0.3, steer: 1 }), 6, flat, (t, k) => { mx = Math.max(mx, Math.abs(k.slip)); });
    assert.ok(mx < 8 / 57.3, `${v} km/h slid ${(mx * 57.3).toFixed(1)} deg`);
    assert.ok(kmh(c) > v * 0.8, `${v} km/h corner bled speed to ${kmh(c)}`);
    assert.ok(c.speed * Math.abs(c.r) / 9.81 > 0.6, 'should corner at over 0.6 g');
  }
});

test('power oversteer: full throttle and full steer from 20 km/h kicks the rear out', () => {
  let mx = 0;
  drive(car(20, 1), { throttle: 1, steer: 1 }, 2.5, flat, (t, k) => { mx = Math.max(mx, Math.abs(k.slip)); });
  assert.ok(mx > 25 / 57.3, `only ${(mx * 57.3).toFixed(0)} deg`);
});

test('handbrake + steer starts a drift that a player can hold for 4 seconds with throttle and countersteer', () => {
  let held = 0, minK = 999;
  const c = drive(car(55, 2), (t, k) => t < 0.4 ? { steer: 1, handbrake: true, throttle: 0.6 }
    : { steer: cl(-0.4 + (k.slip + 0.5)), throttle: Math.max(0, Math.min(1, 1 - 2 * (k.slip + 0.5))) }, 6, flat, (t, k) => {
    if (t > 1.5) { if (Math.abs(k.slip) > 0.3 && Math.abs(k.slip) < 0.85) held += dt; minK = Math.min(minK, kmh(k)); }
  });
  assert.ok(held > 4, `held only ${held.toFixed(1)} s`);
  assert.ok(minK > 35, `dropped to ${minK.toFixed(0)} km/h`);
  assert.ok(finite(c));
});

test('the drift ends when the player straightens up and lifts', () => {
  const c = drive(car(55, 2), (t, k) => t < 0.4 ? { steer: 1, handbrake: true, throttle: 0.6 }
    : t < 3 ? { steer: cl(-0.4 + (k.slip + 0.5)), throttle: 1 } : { steer: cl(k.slip * 2), throttle: 0.2 }, 6);
  assert.ok(Math.abs(c.slip) < 5 / 57.3, `still ${(c.slip * 57.3).toFixed(0)} deg sideways`);
});

test('overdoing it still loses the car (the drift assist helps, it does not cheat)', () => {
  let mx = 0;
  drive(car(60, 2), (t) => ({ steer: 1, handbrake: t < 0.6, throttle: 1 }), 4, flat, (t, k) => { mx = Math.max(mx, Math.abs(k.slip)); });
  assert.ok(mx > 45 / 57.3, `only ${(mx * 57.3).toFixed(0)} deg`);
  let mx0 = 0;
  drive(car(60, 2, { ...spec, assist: 0 }), (t) => ({ steer: 1, handbrake: t < 0.6, throttle: 1 }), 4, flat, (t, k) => { mx0 = Math.max(mx0, Math.abs(k.slip)); });
  assert.ok(mx0 > mx, 'without the assist it should spin further');
});

const wall = { x0: -50, x1: 50, z0: 30, z1: 32 };
const walled = { heightAt: () => 0, collide: c => collideCar(c, () => [wall]) };
test('crashing into a wall at 60 and 200 km/h: no passing through, a bounce, no broken numbers', () => {
  for (const v of [60, 200]) {
    let maxZ = -1e9, hit = 0;
    const c = drive(car(v, v > 100 ? 6 : 3), { throttle: 1 }, 2.5, walled, (t, k) => { maxZ = Math.max(maxZ, k.z); hit = Math.max(hit, k.impact); });
    assert.ok(maxZ < 30 - spec.width / 2 + 0.2, `${v}: centre reached ${maxZ}`);
    assert.ok(hit > v / 3.6 * 0.5, `${v}: impact ${hit}`);
    assert.ok(finite(c));
  }
});

test('a glancing hit on a wall turns the car and keeps it moving along it', () => {
  const side = { x0: 5, x1: 7, z0: -100, z1: 300 };
  const c = createVehicle(spec, { yaw: 0.35 }); c.vx = Math.sin(0.35) * 22; c.vz = Math.cos(0.35) * 22; c.gear = 3;
  drive(c, { throttle: 0.5 }, 3, { heightAt: () => 0, collide: k => collideCar(k, () => [side]) });
  assert.ok(c.x < 5 - spec.width / 2 + 0.2, `x ${c.x}`);
  assert.ok(c.vz > 8, `lost too much speed: ${c.vz}`);
});

test('round posts (lamp posts, trees) are solid too', () => {
  const post = { x: 0, z: 20, r: 0.2 };
  let minD = 1e9;
  drive(car(50, 3), { throttle: 0.5 }, 3, { heightAt: () => 0, collide: k => collideCar(k, () => [post]) }, (t, k) => { minD = Math.min(minD, Math.hypot(k.x - post.x, k.z - post.z)); });
  assert.ok(minD > spec.width / 2 + 0.1, `centre came within ${minD}`);
});

test('the car rides up a curb (height follows the ground)', () => {
  const curb = { heightAt: (x, z) => (z > 10 ? 0.15 : 0) };
  const c = drive(car(20, 2), { throttle: 0.2 }, 2, curb);
  assert.ok(Math.abs(c.y - 0.15) < 0.02, `y ${c.y}`);
});

test('the body dips under braking and leans in corners (for the suspension look)', () => {
  let minPitch = 0;
  drive(car(80, 3), { brake: 1 }, 0.6, flat, (t, k) => { minPitch = Math.max(minPitch, k.pitch); });
  let roll = 0;
  drive(car(60, 3), { throttle: 0.4, steer: 1 }, 1.5, flat, (t, k) => { roll = Math.max(roll, Math.abs(k.roll)); });
  assert.ok(minPitch > 0.005, `pitch ${minPitch}`);
  assert.ok(roll > 0.005, `roll ${roll}`);
});

test('a huge frame (tab was hidden) does not explode the physics', () => {
  const c = car(80, 3);
  updateVehicle(c, { throttle: 1, steer: 1 }, 5, flat);
  assert.ok(finite(c) && c.speed < 40);
});

const city = createCity(7);
test('the city: the same every time, 472 m across, with buildings, a drift lot and a park', () => {
  const again = createCity(7);
  assert.deepStrictEqual(again.buildings.map(b => b.h), city.buildings.map(b => b.h));
  assert.ok(HALF * 2 > 400 && city.buildings.length > 60);
  assert.ok(city.blocks.some(b => b.kind === 'lot') && city.blocks.some(b => b.kind === 'park'));
  for (const s of ['glass', 'office', 'brick', 'modern', 'concrete']) assert.ok(city.buildings.some(b => b.style === s), s);
  // the middle is taller than the edge
  const mid = city.buildings.filter(b => Math.hypot((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) < 120), edge = city.buildings.filter(b => Math.hypot((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) > 200);
  const avg = l => l.reduce((a, b) => a + b.h, 0) / l.length;
  assert.ok(avg(mid) > avg(edge) * 1.4, `${avg(mid)} vs ${avg(edge)}`);
});

test('roads are flat, sidewalks are a curb higher, the drift lot is level with the road', () => {
  assert.strictEqual(city.heightAt(roadAt(2), roadAt(4) + 30), 0);
  const b = city.blocks.find(k => k.kind === 'build'), lot = city.blocks.find(k => k.kind === 'lot');
  assert.strictEqual(city.heightAt(b.x0 + 1, b.z0 + 1), CURB);
  assert.strictEqual(city.heightAt((lot.x0 + lot.x1) / 2, (lot.z0 + lot.z1) / 2), 0);
  assert.strictEqual(roadIndex(roadAt(3)), 3); assert.strictEqual(roadIndex(roadAt(3) + 30), -1);
});

test('the spawn is on an empty road, and every building is in the collider grid', () => {
  const s = city.spawn;
  assert.strictEqual(city.heightAt(s.x, s.z), 0);
  for (const k of city.nearby(s.x, s.z)) assert.ok(k.r !== undefined ? Math.hypot(s.x - k.x, s.z - k.z) > k.r + 2 : (s.x < k.x0 - 1 || s.x > k.x1 + 1 || s.z < k.z0 - 2.5 || s.z > k.z1 + 2.5), k.kind);
  for (const b of city.buildings) { const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2; assert.ok(city.nearby(cx, b.z0 - 1).some(k => k.kind === 'building' && k.x0 === b.x0 && k.z0 === b.z0)); void cx; void cz; }
});

test('R (reset) always puts the car in a lane, on the road, clear of obstacles, facing along the road', () => {
  let n = 0;
  for (let x = -HALF + 5; x < HALF - 5; x += 23) for (let z = -HALF + 5; z < HALF - 5; z += 29) for (const yaw of [0.3, 2, -1.2]) {
    const r = resetSpot(city, x, z, yaw);
    assert.strictEqual(city.heightAt(r.x, r.z), 0, `${x},${z} -> ${r.x},${r.z}`);
    assert.ok(Math.abs(r.x) < HALF && Math.abs(r.z) < HALF);
    assert.ok([0, Math.PI, Math.PI / 2, -Math.PI / 2].includes(r.yaw));
    const near = city.nearby(r.x, r.z).filter(k => k.r !== undefined ? Math.hypot(r.x - k.x, r.z - k.z) < k.r + 1 : (r.x > k.x0 - 1 && r.x < k.x1 + 1 && r.z > k.z0 - 2.2 && r.z < k.z1 + 2.2));
    assert.deepStrictEqual(near.map(k => k.kind), [], `${x},${z}`);
    n++;
  }
  assert.ok(n > 300);
});

test('driving up the real street for 40 s until the city wall stops it: never inside anything, stays in the city', () => {
  const world = { heightAt: city.heightAt, collide: k => collideCar(k, city.nearby) };
  const c = createVehicle(spec, city.spawn);
  for (let t = 0; t < 40; t += dt) {
    updateVehicle(c, { throttle: kmh(c) < 50 ? 0.7 : 0.1, steer: 0 }, dt, world);
    for (const k of city.nearby(c.x, c.z)) if (k.kind === 'building') assert.ok(!(c.x > k.x0 && c.x < k.x1 && c.z > k.z0 && c.z < k.z1), 'inside a building');
  }
  assert.ok(finite(c) && c.z < HALF && c.z > HALF - 10, `ended at z ${c.z}`);
});

test('settings: bad values fall back to safe defaults; phones get low/medium graphics, computers high', () => {
  assert.deepStrictEqual(cleanSettings(null), DEFAULTS);
  assert.deepStrictEqual(cleanSettings({ quality: 9, view: 'roof', sound: 'yes', volume: 4 }), DEFAULTS);
  assert.strictEqual(cleanSettings({ quality: 2, view: 'cockpit', assist: false }).view, 'cockpit');
  assert.strictEqual(pickQuality({ coarse: true, cores: 4, memory: 3 }), 0);
  assert.strictEqual(pickQuality({ coarse: true, cores: 8, memory: 8 }), 1);
  assert.strictEqual(pickQuality({ coarse: false, cores: 8 }), 2);
});

// ---------------- stage 2 ----------------
test('the clock: a day lasts 24 real minutes, wraps at midnight, fixed modes hold their hour', () => {
  assert.ok(Math.abs(advance(10, 60) - 11) < 1e-9, 'one game hour per real minute');
  assert.ok(Math.abs(advance(23.9, 12) - 0.1) < 1e-9);
  assert.strictEqual(advance(10, 600, 'night'), MODES.night);
  assert.strictEqual(advance(10, 600, 'sunset'), MODES.sunset);
  assert.strictEqual(clockText(16.5), '16:30'); assert.strictEqual(clockText(7.05), '07:03');
  assert.ok(START_HOUR > 12 && START_HOUR < 18);
});

test('the sky: the sun is up by day and down at night, lamps come on at dusk and go off in the morning', () => {
  for (const h of [9, 12, 15]) { const s = skyAt(h); assert.ok(s.sunDir[1] > 0.3 && s.day === 1 && s.lamps === 0 && s.night === 0, String(h)); }
  for (const h of [22, 0, 3]) { const s = skyAt(h); assert.ok(s.sunDir[1] < 0 && s.day === 0 && s.lamps === 1 && s.night === 1, String(h)); }
  assert.ok(skyAt(18.3).golden > 0.5 && skyAt(6.3).golden > 0.5, 'golden light at sunrise and sunset');
  // colours never jump: a minute later is always nearly the same
  for (let h = 0; h < 24; h += 0.25) {
    const a = skyAt(h), b = skyAt(h + 1 / 60);
    for (const k of ['top', 'mid', 'horizon']) for (let i = 0; i < 3; i++) assert.ok(Math.abs(a[k][i] - b[k][i]) < 0.03, `${k} jumps at ${h}`);
    assert.ok(Math.abs(Math.hypot(...sunDirection(h)) - 1) < 1e-9);
  }
});

test('the ring road: a closed loop, the right length, the travel direction follows the road', () => {
  const a = ringPoint(0), b = ringPoint(RING_LENGTH);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 1e-6);
  let len = 0, prev = ringPoint(0);
  for (let s = 0.5; s <= RING_LENGTH; s += 0.5) {
    const p = ringPoint(s); len += Math.hypot(p.x - prev.x, p.z - prev.z);
    assert.ok(Math.abs(ringNearest(p.x, p.z).d) < 1e-6, `off the centre line at ${s}`);
    const dir = Math.atan2(p.x - prev.x, p.z - prev.z);
    assert.ok(Math.abs(Math.atan2(Math.sin(dir - p.yaw), Math.cos(dir - p.yaw))) < 0.02, `direction at ${s}`);
    prev = p;
  }
  assert.ok(Math.abs(len - RING_LENGTH) < 0.5, `${len} vs ${RING_LENGTH}`);
  assert.ok(RING_LENGTH > 2000 && RING_IN > HALF + 40, 'a big loop well outside the city');
  // a point offset outwards is further from the middle
  const o = ringPoint(300, 5); assert.ok(Math.abs(ringNearest(o.x, o.z).d - 5) < 1e-6);
});

const world = createWorld(7);
const wphys = { heightAt: world.heightAt, gripAt: world.gripAt, collide: k => collideCar(k, world.nearby) };
test('the wider world: link roads, the ring and the harbour grip; the grass between them is slippery', () => {
  assert.strictEqual(world.gripAt(0, 0), 1);
  for (const i of LINKS) assert.strictEqual(world.gripAt(roadAt(i), HALF + 30), 1, 'link road ' + i);
  const r = ringPoint(900); assert.strictEqual(world.gripAt(r.x, r.z), 1);
  assert.strictEqual(world.gripAt(0, -400), 1, 'harbour yard');
  assert.strictEqual(world.gripAt(HALF + 30, roadAt(2) + 30), GRASS_GRIP, 'grass belt');
  assert.ok(world.out.containers.length > 50 && world.out.cranes.length === 4 && world.out.sheds.length === 2);
  assert.ok(!world.colliders.some(k => k.kind === 'wall' && k.x0 === -HALF - 1.6), 'the old wall round downtown is gone');
});

test('on grass the car grips less and slows more than on asphalt', () => {
  const road = createVehicle(spec, { x: 0, z: -30 }), grass = createVehicle(spec, { x: HALF + 30, z: roadAt(2) + 20 });
  for (const c of [road, grass]) { c.vz = 15; c.gear = 2; }
  let gx0 = grass.x;
  drive(road, { throttle: 0 }, 2, wphys); drive(grass, { throttle: 0 }, 2, wphys);
  assert.ok(grass.speed < road.speed - 1, `grass ${grass.speed}, road ${road.speed}`);
  const a = createVehicle(spec, { x: 0, z: -30 }), b = createVehicle(spec, { x: HALF + 30, z: roadAt(2) + 20 });
  for (const c of [a, b]) { c.vz = 14; c.gear = 3; }
  let ma = 0, mb = 0;
  drive(a, { throttle: 0.4, steer: 1 }, 1.5, wphys, (t, k) => { ma = Math.max(ma, Math.abs(k.slip)); });
  drive(b, { throttle: 0.4, steer: 1 }, 1.5, wphys, (t, k) => { mb = Math.max(mb, Math.abs(k.slip)); });
  assert.ok(mb > ma, `grass slide ${mb}, road ${ma}`);
  assert.strictEqual(b.surface, GRASS_GRIP); void gx0;
});

test('the ring barrier holds the car in at 150 km/h on a curve (no flying out of the world)', () => {
  const p = ringPoint(300, 4);
  const c = createVehicle(spec, { x: p.x, z: p.z, yaw: p.yaw });
  c.vx = Math.sin(p.yaw) * 42; c.vz = Math.cos(p.yaw) * 42; c.gear = 5;
  let maxOut = -1e9;
  drive(c, { throttle: 1 }, 4, wphys, (t, k) => { maxOut = Math.max(maxOut, ringNearest(k.x, k.z).d); });
  assert.ok(maxOut < RING.W / 2 + 1.6, `went ${maxOut} m outside the centre line`);
  assert.ok(finite(c));
});

test('R works everywhere: ring lanes facing along the ring, the harbour, the grass; always clear and drivable', () => {
  // on the ring, heading round anticlockwise: the inner (right-hand) lanes, facing along the road
  const p = ringPoint(700, 0), r = worldSpot(world, p.x + 2, p.z, p.yaw + 0.3);
  assert.ok(Math.abs(Math.atan2(Math.sin(r.yaw - p.yaw), Math.cos(r.yaw - p.yaw))) < 0.1, 'facing along the ring');
  assert.ok(ringNearest(r.x, r.z).d < 0, 'right-hand (inner) side');
  const h = worldSpot(world, 0, -380, 3.0);
  assert.ok(h.z < -RING_OUT && world.gripAt(h.x, h.z) === 1);
  let n = 0;
  for (let x = -330; x <= 330; x += 37) for (let z = -460; z <= 330; z += 41) {
    const s = worldSpot(world, x, z, (x + z) * 0.01);
    assert.strictEqual(world.gripAt(s.x, s.z), 1, `${x},${z} -> grass at ${s.x},${s.z}`);
    const blocked = world.nearby(s.x, s.z).filter(k => k.r !== undefined ? Math.hypot(s.x - k.x, s.z - k.z) < k.r + 1 : (s.x > k.x0 - 1 && s.x < k.x1 + 1 && s.z > k.z0 - 2.2 && s.z < k.z1 + 2.2));
    assert.deepStrictEqual(blocked.map(k => k.kind), [], `${x},${z}`);
    n++;
  }
  assert.ok(n > 300);
});

test('skid marks and smoke: rolling leaves nothing; sliding, the handbrake and hard braking do', () => {
  const base = { speed: 15, slip: 0, rearSlide: 0, throttle: 0.3, handbrake: false, braking: 0 };
  assert.deepStrictEqual(wheelSlide(base), { front: 0, rear: 0 });
  assert.ok(wheelSlide({ ...base, slip: 0.5 }).rear > 0.9);
  assert.ok(wheelSlide({ ...base, handbrake: true }).rear === 1);
  assert.ok(wheelSlide({ ...base, braking: 1, speed: 20 }).front > 0.15, 'front marks start at 0.15');
  assert.deepStrictEqual(wheelSlide({ ...base, speed: 1, slip: 1 }), { front: 0, rear: 0 }, 'not when nearly stopped');
});

test('stage 2 settings: time of day and minimap are saved and checked', () => {
  assert.strictEqual(DEFAULTS.time, 'night', 'the neon night look by default'); assert.strictEqual(DEFAULTS.minimap, true);
  assert.strictEqual(cleanSettings({ time: 'night', minimap: false }).time, 'night');
  assert.strictEqual(cleanSettings({ time: 'night', minimap: false }).minimap, false);
  assert.strictEqual(cleanSettings({ time: 'midnight' }).time, 'night');
});

// ---------------- the neon update: cars, drift score, money, garage ----------------
test('every car drives properly: 0-100 in 5-8 s, top speed 170-270, brakes in under 42 m, grips in corners', () => {
  for (const id of CAR_IDS) {
    const s = CARS[id]; let t100 = null;
    const c = drive(createVehicle(s), { throttle: 1 }, 45, flat, (t, k) => { if (t100 === null && kmh(k) >= 100) t100 = t; });
    assert.ok(t100 > 5 && t100 < 8, `${id} 0-100 ${t100}`);
    assert.ok(kmh(c) > 170 && kmh(c) < 270, `${id} top ${kmh(c)}`);
    let stop = null; const b = createVehicle(s); b.vz = 100 / 3.6; b.gear = 4;
    drive(b, { brake: 1 }, 4, flat, (t, k) => { if (stop === null && k.forward < 0.3) stop = k.z; });
    assert.ok(stop < 42, `${id} brakes in ${stop}`);
    let mx = 0; const g = createVehicle(s); g.vz = 100 / 3.6; g.gear = 4;
    drive(g, (t, k) => ({ throttle: kmh(k) < 100 ? 0.6 : 0.3, steer: 1 }), 6, flat, (t, k) => { mx = Math.max(mx, Math.abs(k.slip)); });
    assert.ok(mx < 8 / 57.3, `${id} slid ${mx * 57.3}`);
  }
});

test('every car can hold a handbrake drift for 4 s with throttle and countersteer', () => {
  for (const id of CAR_IDS) {
    let best = 0;
    for (const ff of [-0.7, -0.4]) for (const t0 of [0.8, 1]) for (const kt of [-2, 0, 2]) {
      let held = 0;
      drive(car(55, 2, CARS[id]), (t, k) => t < 0.4 ? { steer: 1, handbrake: true, throttle: 0.6 } : { steer: cl(ff + k.slip + 0.5), throttle: Math.max(0, Math.min(1, t0 + kt * (k.slip + 0.5))) }, 6, flat, (t, k) => { if (t > 1.5 && Math.abs(k.slip) > 0.3 && Math.abs(k.slip) < 0.85) held += dt; });
      best = Math.max(best, held);
    }
    assert.ok(best > 4, `${id} held ${best}`);
  }
});

test('garage stats are worked out from the cars: dearer cars are faster and quicker', () => {
  const st = Object.fromEntries(CAR_IDS.map(id => [id, carStats(CARS[id])]));
  for (const v of Object.values(st)) for (const x of Object.values(v)) assert.ok(x > 0 && x <= 1);
  assert.ok(st.tsurugi.speed > st.rondo.speed && st.raiden.acceleration > st.rondo.acceleration && st.raiden.drift > st.rondo.drift);
  assert.strictEqual(CARS.rondo.price, 0);
  for (const id of CAR_IDS) assert.ok(/^#[0-9a-f]{6}$/i.test(CARS[id].paint) && CARS[id].look && CARS[id].name);
});

const slideCar = (angleDeg, kmhv, extra = {}) => ({ slip: angleDeg / 57.3, speed: kmhv / 3.6, forward: kmhv / 3.6 * Math.cos(angleDeg / 57.3), impact: 0, surface: 1, ...extra });
test('drift score: points for angle and speed, the chain multiplier grows, banked after the slide ends', () => {
  const d = createDrift();
  assert.deepStrictEqual(updateDrift(d, slideCar(30, 60), 0.1), { type: 'start' });
  for (let t = 0; t < 2; t += 0.1) updateDrift(d, slideCar(30, 60), 0.1);
  assert.ok(Math.abs(d.points - 300 * 2.1) < 5, `about 300 a second: ${d.points}`);
  assert.strictEqual(d.mult, 1);
  for (let t = 0; t < 1.5; t += 0.1) updateDrift(d, slideCar(30, 60), 0.1);
  assert.strictEqual(d.mult, 2, 'x2 after 3 s');
  // a short straight bit does not end the chain
  for (let t = 0; t < 1; t += 0.1) updateDrift(d, slideCar(2, 60), 0.1);
  assert.ok(d.active);
  let ev = null;
  for (let t = 0; t < GRACE + 0.3 && !ev; t += 0.1) ev = updateDrift(d, slideCar(2, 60), 0.1);
  assert.strictEqual(ev.type, 'banked'); assert.ok(ev.points > 1000); assert.strictEqual(ev.coins, Math.floor(ev.points / 10));
  assert.ok(!d.active && d.points === 0);
});

test('drift score: nothing when slow, reversing or on grass; a crash loses the chain', () => {
  const d = createDrift();
  assert.strictEqual(updateDrift(d, slideCar(40, MIN_SPEED * 3.6 - 2), 0.1), null);
  assert.strictEqual(updateDrift(d, slideCar(40, 60, { forward: -5 }), 0.1), null);
  assert.strictEqual(updateDrift(d, slideCar(40, 60, { surface: 0.55 }), 0.1), null);
  updateDrift(d, slideCar(35, 70), 0.5); updateDrift(d, slideCar(35, 70), 0.5);
  const ev = updateDrift(d, slideCar(35, 70, { impact: 9 }), 0.1);
  assert.strictEqual(ev.type, 'crashed'); assert.ok(ev.points > 0 && !d.active);
});

test('a real car drifting in the physics earns points with the multiplier', () => {
  const d = createDrift(); let banked = null;
  drive(car(55, 2), (t, k) => t < 0.4 ? { steer: 1, handbrake: true, throttle: 0.6 } : t < 6 ? { steer: cl(-0.4 + k.slip + 0.5), throttle: Math.max(0, Math.min(1, 1 - 2 * (k.slip + 0.5))) } : { steer: cl(k.slip * 2), throttle: 0.2 }, 10, flat, (t, k) => { const e = updateDrift(d, k, dt); if (e && e.type === 'banked') banked = e; });
  assert.ok(banked && banked.points > 2000, JSON.stringify(banked));
});

test('the Drift Challenge gets harder and pays more each level', () => {
  const a = challengeAt(0), b = challengeAt(1), c = challengeAt(5);
  assert.strictEqual(a.target, 25000);
  assert.ok(b.target > a.target && c.target > b.target && c.reward > a.reward && a.reward > 0);
});

test('money and the garage: buy only with enough money, own each car once; saves are repaired', () => {
  const s = cleanSave(null);
  assert.deepStrictEqual([s.money, s.owned, s.car], [0, ['rondo'], 'rondo']);
  assert.strictEqual(buy(s, 'kaze'), false, 'not enough money');
  s.money = 40000;
  assert.strictEqual(buy(s, 'kaze'), true); assert.strictEqual(s.money, 5000);
  assert.strictEqual(buy(s, 'kaze'), false, 'already owned');
  const bad = cleanSave({ money: -5, owned: ['nope', 'shiro'], car: 'raiden', custom: { shiro: { paint: 'red', rims: '#123456', wing: 'huge' } }, best: 'x' });
  assert.strictEqual(bad.money, 0); assert.deepStrictEqual(bad.owned, ['rondo', 'shiro']); assert.strictEqual(bad.car, 'rondo', 'cannot drive a car you do not own');
  assert.deepStrictEqual(lookOf(bad, 'shiro'), { paint: CARS.shiro.paint, rims: '#123456', wing: CARS.shiro.look.wing, tails: CARS.shiro.look.tails });
  assert.ok(PAINTS.length >= 8);
});

test('the elevated expressway: its pillars stand on grass, never on a road or the ring', () => {
  const V = world.out.viaduct;
  assert.ok(V.pillars.length > 20 && V.y >= 9);
  for (const x of V.pillars) assert.strictEqual(world.gripAt(x, V.z), GRASS_GRIP, `pillar at ${x}`);
  // and the link roads under it stay clear for a car
  for (const i of LINKS) assert.ok(world.nearby(roadAt(i), V.z).every(k => k.kind !== 'pillar' || Math.abs(k.x - roadAt(i)) > 10));
});

test('rain is on by default (the wet neon look) and can be switched off', () => {
  assert.strictEqual(DEFAULTS.rain, true);
  assert.strictEqual(cleanSettings({ rain: false }).rain, false);
  assert.strictEqual(cleanSettings({ rain: 'yes' }).rain, true);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exitCode = 1;
