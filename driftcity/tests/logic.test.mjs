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
import { EVENTS, eventById, startEvent, updateEvent, recordEvent, eventSpot } from '../web/js/core/events.js';
import { signalFor, hasSignal, CYCLE } from '../web/js/core/signals.js';
import { createTraffic, collidePair } from '../web/js/core/traffic.js';
import { createPeds } from '../web/js/core/peds.js';
import { PART_IDS, buyPart, partPrice, levelsOf, tuned, sellCar, sellPrice, buyGlow } from '../web/js/core/upgrades.js';
import { createWeather, updateWeather, weatherSky, wetGrip, WET_LOSS } from '../web/js/core/weather.js';
import { SONGS, BARS, songAt } from '../web/js/core/music.js';
import { loftBody } from '../web/js/vehicles/car-shape.js';
import { createRacers } from '../web/js/core/racers.js';
import { RANKS, MAX_STARS, totalStars, rankAt, checkRank } from '../web/js/core/progress.js';
import { createSmooth } from '../web/js/core/smooth.js';
import { timeText } from '../web/js/core/events.js';
import { createDamage, takeHit, repair, powerLeft, lampBroken, REPAIRS, atRepair, SOFTEST } from '../web/js/core/damage.js';
import { engineLoop, blend, ENGINES, ANCHORS, CYCLES } from '../web/js/core/engine-sound.js';
import { rangeOf } from '../web/js/world/near.js';
import { applyLook } from '../web/js/ui/photo.js';
import { mountain, PASS, SUMMIT } from '../web/js/core/mountain.js';
import { createLesson, updateLesson, lessonText, STEPS } from '../web/js/core/lesson.js';
import { sliderSteer, tiltSteer } from '../web/js/core/touch-steer.js';
import * as ST from '../web/js/core/streets.js';
import * as DAY from '../web/js/core/daily.js';
import { rng } from '../web/js/core/rng.js';
import { driveEvent } from './bot.mjs';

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
  assert.strictEqual(pickQuality({ coarse: true, cores: 8, memory: 8 }), 0);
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
  assert.deepStrictEqual(lookOf(bad, 'shiro'), { paint: CARS.shiro.paint, rims: '#123456', wing: CARS.shiro.look.wing, tails: CARS.shiro.look.tails, finish: 'gloss', glow: '', rim: 'mesh', kit: 'stock', tint: 'dark' });
  assert.ok(PAINTS.length >= 8);
});

test('the elevated expressway: its pillars stand on grass, never on a road or the ring', () => {
  const V = world.out.viaduct;
  assert.ok(V.pillars.length > 20 && V.y >= 9);
  for (const x of V.pillars) assert.strictEqual(world.gripAt(x, V.z), GRASS_GRIP, `pillar at ${x}`);
  // and the link roads under it stay clear for a car
  for (const i of LINKS) assert.ok(world.nearby(roadAt(i), V.z).every(k => k.kind !== 'pillar' || Math.abs(k.x - roadAt(i)) > 10));
});



// ---------- version 0.6 to 0.9: events, traffic, people, upgrades, weather ----------
const world7 = createWorld(7);
test('events: every route can be driven cleanly by a careful driver in the free car: silver or better, dry', () => {
  for (const ev of EVENTS) if (ev.gates.length && ev.kind !== 'race') {
    const r = driveEvent(ev, CARS.rondo, world7);
    assert.ok(r.run.value !== null, `${ev.id}: ${r.run.reason}`);
    assert.ok(r.run.medal === 0 || r.run.medal === 1, `${ev.id}: ${r.run.value} is medal ${r.run.medal}`);
    // and gold is in reach: within about a tenth of what that careful driver does
    const near = ev.kind === 'time' ? r.run.value / ev.medals[0] < 1.12 : r.run.value > ev.medals[0] * 0.85;
    assert.ok(near, `${ev.id}: gold ${ev.medals[0]} is out of reach (${r.run.value})`);
  }
});
test('events: on a wet road the same driver still finishes every route with a medal', () => {
  for (const ev of EVENTS) if (ev.gates.length && ev.kind !== 'race') { const r = driveEvent(ev, CARS.rondo, world7, 1 - WET_LOSS); assert.ok(r.run.medal >= 0, `${ev.id}: ${r.run.value} ${r.run.reason}`); }
});
test('events: start markers and checkpoints are on roads, clear of anything solid', () => {
  for (const ev of EVENTS) for (const p of [ev.start, ...(ev.grid || []), ...ev.gates]) {
    assert.strictEqual(world7.gripAt(p.x, p.z), 1, `${ev.id} is on grass`);
    if (ev.road !== 'pass' && ev.id !== 'slide') assert.strictEqual(world7.heightAt(p.x, p.z), 0, `${ev.id} is on a sidewalk`);
    for (const k of world7.nearby(p.x, p.z)) assert.ok(k.r !== undefined ? Math.hypot(p.x - k.x, p.z - k.z) > k.r + 1.5 : !(p.x > k.x0 - 1.5 && p.x < k.x1 + 1.5 && p.z > k.z0 - 1.5 && p.z < k.z1 + 1.5), `${ev.id} touches a ${k.kind}`);
  }
});
test('events: countdown, checkpoints in order, running out of time, leaving a drift zone', () => {
  const ev = eventById('zigzag'), run = startEvent(ev), at = p => ({ x: p.x, z: p.z });
  const seen = []; for (let t = 0; t < 3.2; t += 0.1) { const e = updateEvent(run, at(ev.start), 0.1); if (e) seen.push(e); }
  assert.deepStrictEqual(seen, ['tick', 'tick', 'go']);
  assert.strictEqual(updateEvent(run, at(ev.gates[1]), 0.1), null, 'the second checkpoint does not count before the first');
  const left = run.left; assert.strictEqual(updateEvent(run, at(ev.gates[0]), 0.1), 'gate'); assert.ok(run.left > left + ev.add - 0.2);
  const spot = eventSpot(run); assert.strictEqual(spot.x, ev.gates[0].x);
  let e = null; for (let t = 0; t < 60 && !e; t += 0.1) e = updateEvent(run, at(ev.start), 0.1);
  assert.strictEqual(e, 'fail'); assert.strictEqual(run.medal, -1);
  const d = startEvent(eventById('lot')); d.phase = 'run'; const z = d.ev.zone;
  updateEvent(d, z, 0.1, 9000, 0); assert.strictEqual(d.score, 9000);
  updateEvent(d, { x: z.x + 100, z: z.z }, 0.1, 9000, 0); assert.strictEqual(d.score, 9000, 'points from outside the zone do not count');
  e = null; for (let t = 0; t < 6 && !e; t += 0.1) e = updateEvent(d, { x: z.x + 100, z: z.z }, 0.1);
  assert.strictEqual(e, 'fail');
});
test('events: a drift chain still running at the bell counts; medals pay in full once, then a quarter', () => {
  const save = cleanSave(null), go = score => { const r = startEvent(eventById('midnight')); r.phase = 'run'; r.left = 0.05; assert.strictEqual(updateEvent(r, { x: 0, z: 0 }, 0.1, 0, score), 'finish'); return recordEvent(save, r); };
  assert.deepStrictEqual(go(9000), { coins: 1800, record: true, newMedal: true });
  assert.deepStrictEqual(go(8500), { coins: 450, record: false, newMedal: false });
  assert.strictEqual(go(50000).coins, 6000); assert.strictEqual(go(100).coins, 0);
  assert.strictEqual(save.money, 8250); assert.deepStrictEqual(save.events.midnight, { best: 50000, medal: 0 });
  assert.deepStrictEqual(cleanSave(JSON.parse(JSON.stringify(save))).events, save.events);
  assert.deepStrictEqual(cleanSave({ events: { midnight: { best: 'x' }, nope: { best: 1 } } }).events, {});
});

test('traffic lights: never green both ways, and all red in between', () => {
  for (let t = 0; t < CYCLE; t += 0.25) assert.ok(signalFor('z', t) === 'r' || signalFor('x', t) === 'r', `t ${t}`);
  assert.strictEqual(signalFor('z', 12), 'r'); assert.strictEqual(signalFor('x', 12), 'r');
});
test('traffic: 4 minutes of 34 cars: they keep to the road, never overlap or touch anything, obey red lights, never jam', () => {
  for (const seed of [11, 5, 8]) {
    const T = createTraffic(world7, { count: 26, ring: 8, seed }); let turns = 0, still = 0;
    for (let t = 0; t < 240; t += 1 / 30) {
      const before = T.cars.map(c => c.mode);
      T.update(1 / 30, t, null);
      T.cars.forEach((c, i) => {
        if (c.mode === 'none') return;
        still = Math.max(still, c.still);
        if (c.mode === 'turn' && before[i] === 'lane') { turns++; if (hasSignal(...c.node)) assert.strictEqual(signalFor(c.axis, t), 'g', 'ran a red light'); }
        assert.ok(c.ring || roadIndex(c.x) >= 0 || roadIndex(c.z) >= 0, 'left the road');
        for (const k of world7.nearby(c.x, c.z)) assert.ok(k.r !== undefined ? Math.hypot(c.x - k.x, c.z - k.z) > k.r + 0.8 : !(c.x > k.x0 - 0.8 && c.x < k.x1 + 0.8 && c.z > k.z0 - 0.8 && c.z < k.z1 + 0.8), `inside a ${k.kind}`);
        for (let j = 0; j < i; j++) { const o = T.cars[j]; assert.ok(o.mode === 'none' || Math.hypot(o.x - c.x, o.z - c.z) > 2, 'two cars overlap'); }
      });
    }
    assert.ok(turns > 200, `only ${turns} crossings`); assert.ok(still < 60, `a car stood still for ${still} s`);
  }
});
test('traffic: a car stops behind you and hoots; closed roads for events clear it', () => {
  const T = createTraffic(world7, { count: 1, ring: 0, seed: 3 }), c = T.cars[0];
  Object.assign(c, { mode: 'lane', axis: 'z', dir: 1, i: 3, to: 3, x: roadAt(3) - 1.95, z: roadAt(2) + 12, yaw: 0, v: 9 });
  const p = createVehicle(CARS.rondo, { x: roadAt(3) - 1.95, z: roadAt(2) + 40 });
  let horn = 0; for (let t = 0; t < 12; t += 1 / 60) for (const e of T.update(1 / 60, 0, p)) if (e.type === 'horn') horn++;
  assert.ok(c.v < 0.3 && p.z - c.z > 4.4 && p.z - c.z < 12, `gap ${p.z - c.z}`); assert.ok(horn >= 1 && horn <= 3, `${horn} hoots`);
  T.setActive(false); assert.ok(T.cars.every(o => o.mode === 'none')); T.setActive(true, 0, 0); assert.ok(T.cars.some(o => o.mode !== 'none'));
});
test('traffic: hitting a car moves it, slows you and keeps the total momentum; a close pass is a near miss', () => {
  const a = createVehicle(CARS.rondo, { x: 0, z: 0 }); a.vz = 20;
  const b = { spec: { width: 1.9, length: 4.7, mass: 1500 }, inertia: 3200, x: 0.3, z: 4.2, yaw: 0, vx: 0, vz: 0, r: 0 };
  const m0 = a.vz * a.spec.mass; const hit = collidePair(a, b);
  assert.ok(hit > 15 && b.vz > 5 && a.vz < 15, `${hit} ${a.vz} ${b.vz}`); assert.ok(Math.abs(a.vz * a.spec.mass + b.vz * 1500 - m0) < 1);
  // even at 10 frames a second a fast car never drives through another
  for (const fps of [10, 30, 60]) {
    const S = createTraffic(world7, { count: 1, ring: 0, seed: 3 }), o = S.cars[0];
    Object.assign(o, { mode: 'lane', axis: 'z', dir: 1, i: 3, to: 3, turn: 'straight', x: roadAt(3) - 1.95, z: roadAt(2) + 22, yaw: 0, v: 9 });
    const p = createVehicle(CARS.rondo, { x: o.x, z: roadAt(2) + 10 }); p.vz = 30; p.gear = 4;
    for (let t = 0; t < 1.5; t += 1 / fps) { updateVehicle(p, {}, 1 / fps, { heightAt: () => 0, collide: q => S.collide(q) }); S.update(1 / fps, 0, p); }
    assert.ok(o.mode === 'hit' && p.z < o.z - 2 && p.vz < 24, `${fps} fps: ${p.z} ${o.z} ${p.vz}`);
  }
  const T = createTraffic(world7, { count: 1, ring: 0, seed: 3 }), c = T.cars[0];
  const pass = side => {
    Object.assign(c, { mode: 'lane', axis: 'z', dir: -1, i: 3, to: 2, turn: 'straight', x: roadAt(3) + 1.95, z: roadAt(3) - 12, yaw: Math.PI, v: 9, near: 99, touched: false }); T.update(0, 0, null);
    const p = createVehicle(CARS.rondo, { x: c.x - side, z: roadAt(2) + 14 }), got = []; p.vz = 25; p.speed = 25;
    for (let t = 0; t < 2.4; t += 1 / 60) { p.z += 25 / 60; T.collide(p); got.push(...T.update(1 / 60, 0, p).map(e => e.type)); } return got.filter(e => e !== 'horn');
  };
  assert.deepStrictEqual(pass(2.6), ['near']); assert.deepStrictEqual(pass(4.5), []); assert.ok(pass(1).includes('hit'));
});
test('people: they walk on the sidewalks, jump clear of a car driven at them, and are never touched', () => {
  const P = createPeds(world7, { count: 60, seed: 4 }), idle = createVehicle(CARS.rondo, { x: 0, z: 0 });
  for (let t = 0; t < 60; t += 1 / 20) { P.update(1 / 20, idle); for (const p of P.list) if (p.on && Math.hypot(p.x, p.z) > 12) assert.ok(world7.heightAt(p.x, p.z) > 0, 'walked off the sidewalk'); }
  // drive along a sidewalk at 70 km/h through everybody
  const z = roadAt(3) + 8 + 2.9, c = createVehicle(CARS.rondo, { x: roadAt(2) + 9, z, yaw: Math.PI / 2 }); c.vx = 19; c.speed = 19; let jumped = 0;
  P.list.forEach((p, k) => { p.b = world7.blocks.find(b => b.i === 2 && b.j === 3); p.s = k; p.on = true; });
  for (let t = 0; t < 3; t += 1 / 60) {
    c.x += 19 / 60; jumped += P.update(1 / 60, c);
    for (const p of P.list) if (p.on) { const f = p.x - c.x, s = p.z - c.z; assert.ok(!(Math.abs(f) < c.spec.length / 2 - 0.1 && Math.abs(s) < c.spec.width / 2), `hit a person at ${f}, ${s}`); }
  }
  assert.ok(jumped > 5, `${jumped} jumped`);
});

test('upgrades really change the driving: quicker, shorter stops, more grip, more steering; prices rise', () => {
  const save = cleanSave({ money: 1e6, owned: ['rondo', 'shiro'], car: 'shiro' });
  for (const p of PART_IDS) for (let k = 0; k < 3; k++) assert.ok(buyPart(save, 'rondo', p));
  assert.ok(!buyPart(save, 'rondo', 'engine'), 'already at the top'); assert.ok(!buyPart(save, 'raiden', 'engine'), 'not your car');
  assert.ok(partPrice('rondo', 'engine', 1) > partPrice('rondo', 'engine', 0)); assert.ok(partPrice('raiden', 'engine', 0) > partPrice('rondo', 'engine', 0));
  const up = tuned(CARS.rondo, levelsOf(save, 'rondo'));
  const sprint = spec => { const c = createVehicle(spec); let t = 0; while (kmh(c) < 100 && t < 20) { updateVehicle(c, { throttle: 1 }, 1 / 60, flat); t += 1 / 60; } return t; };
  const stop = spec => { const c = createVehicle(spec); c.vz = c.forward = 28; c.gear = 4; let t = 0; while (c.forward > 0.5 && t < 9) { updateVehicle(c, { brake: 1 }, 1 / 60, flat); t += 1 / 60; } return c.z; };
  assert.ok(sprint(up) < sprint(CARS.rondo) - 0.8, `${sprint(up)} vs ${sprint(CARS.rondo)}`); assert.ok(stop(up) < stop(CARS.rondo) - 1.5);
  assert.ok(up.maxSteer > CARS.rondo.maxSteer); assert.ok(carStats(up).acceleration > carStats(CARS.rondo).acceleration);
  assert.deepStrictEqual(cleanSave(JSON.parse(JSON.stringify(save))).upgrades, save.upgrades);
  assert.strictEqual(cleanSave({ upgrades: { rondo: { engine: 99, nope: 2 } } }).upgrades.rondo.engine, 3);
});
test('a fully upgraded car of every kind can still hold a drift for 4 s', () => {
  for (const id of CAR_IDS) {
    let best = 0; const up = tuned(CARS[id], { engine: 3, tyres: 3, brakes: 3, weight: 3, steering: 3 });
    for (const ff of [-0.7, -0.4]) for (const t0 of [0.8, 1]) for (const kt of [-2, 0, 2]) {
      let held = 0;
      drive(car(55, 2, up), (t, k) => t < 0.4 ? { steer: 1, handbrake: true, throttle: 0.6 } : { steer: cl(ff + k.slip + 0.5), throttle: Math.max(0, Math.min(1, t0 + kt * (k.slip + 0.5))) }, 6, flat, (t, k) => { if (t > 1.5 && Math.abs(k.slip) > 0.3 && Math.abs(k.slip) < 0.85) held += dt; });
      best = Math.max(best, held);
    }
    assert.ok(best > 4, `${id} held ${best}`);
  }
});
test('selling a car pays half, keeps you in a car you own, and the starter cannot be sold; neon is bought once', () => {
  const s = cleanSave({ money: 100000, owned: ['kaze'], car: 'kaze' }); buyPart(s, 'kaze', 'brakes'); const paid = partPrice('kaze', 'brakes', 0), m = s.money;
  assert.strictEqual(sellPrice(s, 'kaze'), Math.round((35000 + paid) / 2)); assert.strictEqual(sellCar(s, 'kaze'), Math.round((35000 + paid) / 2));
  assert.strictEqual(s.car, 'rondo'); assert.ok(s.money > m && !s.owned.includes('kaze') && !s.upgrades.kaze); assert.strictEqual(sellCar(s, 'rondo'), 0);
  assert.ok(buyGlow(s, 'rondo')); assert.ok(!buyGlow(s, 'rondo')); assert.deepStrictEqual(cleanSave(JSON.parse(JSON.stringify(s))).glow, ['rondo']);
});

test('weather: changes by itself, the road gets wet in rain and dries after it, storms bring lightning then thunder', () => {
  const rand = rng(5), w = createWeather('auto', rand), kinds = new Set(), got = [];
  for (let t = 0; t < 3600 * 2; t += 0.1) { const e = updateWeather(w, 0.1, rand); kinds.add(w.kind); if (e && e !== 'changed') got.push(e); for (const k of ['rain', 'cloud', 'fog', 'wet']) assert.ok(w[k] >= 0 && w[k] <= 1); }
  assert.strictEqual(kinds.size, 4); assert.ok(got.length > 10); assert.strictEqual(got[0], 'lightning'); assert.strictEqual(got[1], 'thunder');
  const c = createWeather('clear', rand); assert.strictEqual(wetGrip(c), 1); c.kind = 'rain'; for (let t = 0; t < 60; t += 0.1) updateWeather(c, 0.1, rand); assert.strictEqual(c.wet, 1);
  c.kind = 'clear'; for (let t = 0; t < 200; t += 0.1) updateWeather(c, 0.1, rand); assert.strictEqual(c.wet, 0); assert.strictEqual(c.rain, 0);
});
test('a wet road: longer stops and less cornering grip, but still drivable', () => {
  const wet = { ...flat, wetGrip: 1 - WET_LOSS }, stop = w => { const c = createVehicle(CARS.rondo); c.vz = c.forward = 28; c.gear = 4; let t = 0; while (c.forward > 0.5 && t < 9) { updateVehicle(c, { brake: 1 }, 1 / 60, w); t += 1 / 60; } return c.z; };
  const a = stop(flat), b = stop(wet); assert.ok(b > a * 1.08 && b < a * 1.35, `${a} -> ${b}`);
});
test('the sky under weather: clouds dim the sun, fog hides the stars, lightning brightens; settings carry over', () => {
  const noon = skyAt(12), night = skyAt(23), st = createWeather('storm'), fg = createWeather('fog');
  assert.ok(weatherSky(noon, st).sunIntensity < noon.sunIntensity * 0.4); assert.strictEqual(weatherSky(night, fg).stars, 0);
  const dark = weatherSky(night, st).hemiIntensity; st.flash = 1; assert.ok(weatherSky(night, st).hemiIntensity > dark + 1);
  assert.deepStrictEqual(weatherSky(night, createWeather('clear')).top, night.top);
  assert.strictEqual(cleanSettings({}).weather, 'auto'); assert.strictEqual(cleanSettings({ rain: false }).weather, 'clear', 'rain switched off in an older version stays off');
  assert.strictEqual(cleanSettings({ weather: 'fog' }).weather, 'fog'); assert.strictEqual(cleanSettings({ weather: 'lava' }).weather, 'auto');
});

test('street life: machines, tables and shelters stand on sidewalks, clear of walkers, lamps, trees and doorways to the road', () => {
  const kinds = {}; for (const p of world7.props) kinds[p.type] = (kinds[p.type] || 0) + 1;
  for (const k of ['vending', 'cafe', 'flowers', 'bin', 'hydrant', 'bus']) assert.ok(kinds[k] >= 5, `${k}: ${kinds[k]}`);
  for (const p of world7.props) {
    assert.ok(world7.heightAt(p.x, p.z) > 0, `${p.type} is on the road`);
    for (const l of world7.lamps) assert.ok(Math.hypot(l.x - p.x, l.z - p.z) > 0.6, `${p.type} stands in a lamp post`);
    if (p.type === 'bus') for (const t of world7.trees) assert.ok(Math.hypot(t.x - p.x, t.z - p.z) > 2, 'a tree grows through a bus shelter');
  }
  for (const L of world7.lanternStreets) assert.ok(L.to - L.from > 20);
});

test('the radio: three songs with drums, bass, melody and quiet starts; every note is in a sensible range', () => {
  assert.strictEqual(SONGS.length, 3);
  for (const S of SONGS) {
    const seen = { kick: 0, snare: 0, hat: 0, bass: 0, arp: 0, lead: 0, pad: 0 };
    for (let k = 0; k < BARS * 16; k++) { const e = songAt(S, k); assert.ok(!e.end); for (const n in seen) if (e[n]) seen[n]++; for (const m of [e.bass, e.arp, e.lead, ...(e.pad || [])]) assert.ok(!m || (m >= 28 && m <= 96), `${S.name}: note ${m}`); }
    for (const n in seen) assert.ok(seen[n] > 20, `${S.name} has little ${n}`);
    assert.ok(songAt(S, BARS * 16).end); assert.ok(!songAt(S, 0).kick);
  }
});
test('car bodies: five different shapes, closed at both ends, the right way out, and the size the physics uses', () => {
  const seen = new Set();
  for (const id of CAR_IDS) {
    const spec = CARS[id], { geometry, P } = loftBody(spec, 60); geometry.computeBoundingBox(); const b = geometry.boundingBox, p = geometry.attributes.position, n = geometry.attributes.normal;
    seen.add([b.max.y, b.max.z, b.min.z].map(v => v.toFixed(2)).join());
    assert.ok(Math.abs((b.max.x - b.min.x) - spec.width) < 0.08, `${id} width ${b.max.x - b.min.x}`); assert.ok(Math.abs((b.max.z - b.min.z) - spec.length) < 0.12, `${id} length ${b.max.z - b.min.z} vs ${spec.length}`);
    assert.strictEqual(new Set(geometry.groups.map(g => g.materialIndex)).size, 5);
    let out = 0, all = 0; for (let i = 0; i < p.count; i += 7) { const x = p.getX(i), y = p.getY(i) - 0.55, z = p.getZ(i) / 2.4; all++; if (x * n.getX(i) + y * n.getY(i) + z * n.getZ(i) > -0.12) out++; }
    assert.ok(out / all > 0.9, `${id}: ${Math.round(out / all * 100)} % faces outward`); assert.ok(P.roof(-0.3) > 1.2);
  }
  assert.strictEqual(seen.size, 5);
});

// ---------- version 0.10: races, ranks, nitro, and the bugs fixed with them ----------
test('races: the rivals finish cleanly, dry and wet; the free car can reach the podium, a better car can win', () => {
  for (const ev of EVENTS.filter(e => e.kind === 'race')) {
    for (const wetGrip of [1, 1 - WET_LOSS]) {
      const rc = createRacers(ev, { heightAt: world7.heightAt, gripAt: world7.gripAt, nearby: world7.nearby, wetGrip }); let t = 0;
      while (t < 200 && rc.cars.some(c => !c.done)) { rc.update(1 / 60, t, null); t += 1 / 60; }
      assert.ok(rc.cars.every(c => c.done), `${ev.id} at grip ${wetGrip}: a rival did not finish`);
      if (wetGrip === 1) for (let k = 1; k < rc.cars.length; k++) assert.ok(rc.cars[k].done > rc.cars[k - 1].done + 3, `${ev.id}: rivals too close together`);
    }
    const free = driveEvent(ev, CARS.rondo, world7, 1, true), fast = driveEvent(ev, CARS.tsurugi, world7, 1, true);
    assert.ok(free.run.value <= 2, `${ev.id}: the free car came ${free.run.value}`); assert.strictEqual(fast.run.value, 1, `${ev.id}: the Tsurugi came ${fast.run.value}`);
    assert.ok(free.run.bestLap > 20 && free.run.lap === ev.laps);
  }
});
test('races: your place counts checkpoints first, then distance; money, stars and best lap are kept', () => {
  const ev = eventById('grandprix'), rc = createRacers(ev, { heightAt: world7.heightAt, gripAt: world7.gripAt, nearby: world7.nearby, wetGrip: 1 });
  assert.strictEqual(rc.place(0, ev.start.x, ev.start.z), 4, 'you start last');
  assert.strictEqual(rc.place(1, ev.gates[0].x, ev.gates[0].z), 1);
  const run = startEvent(ev); run.phase = 'run'; let laps = 0;
  for (const g of ev.gates) { const e = updateEvent(run, g, 1, 0, 0, 2); if (e === 'lap') laps++; }
  assert.strictEqual(laps, 1); assert.strictEqual(run.value, 2); assert.strictEqual(run.medal, 1);
  const save = cleanSave(null), r = recordEvent(save, run); assert.strictEqual(r.coins, 3500); assert.strictEqual(save.earned, 3500);
  assert.deepStrictEqual(cleanSave(JSON.parse(JSON.stringify(save))).events.grandprix, { best: 2, medal: 1, lap: 7 });
});
test('career: stars raise the rank, each rank pays once, and the top rank can be reached', () => {
  const save = cleanSave(null); assert.strictEqual(checkRank(save), null);
  for (const ev of EVENTS.slice(0, 2)) save.events[ev.id] = { best: 1, medal: 0 };
  assert.strictEqual(totalStars(save), 6); const r = checkRank(save); assert.strictEqual(r.rank.name, RANKS[1].name); assert.strictEqual(save.money, RANKS[1].bonus); assert.strictEqual(checkRank(save), null);
  for (const ev of EVENTS) save.events[ev.id] = { best: 1, medal: 0 };
  const top = checkRank(save); assert.ok(top.legend); assert.strictEqual(save.money, RANKS.reduce((n, k) => n + k.bonus, 0)); assert.strictEqual(rankAt(MAX_STARS), RANKS.length - 1);
});
test('nitro: only with the part, quicker while it lasts, the bottle empties and drifting refills it', () => {
  const go = (spec, nitro) => { const c = createVehicle({ ...spec, assist: 1 }); for (let i = 0; i < 300; i++) updateVehicle(c, { throttle: 1, nitro }, 1 / 60, {}); return c; };
  const lv = levelsOf({}, 'rondo'), fitted = tuned(CARS.rondo, { ...lv, nitro: 2 });
  assert.ok(Math.abs(go(CARS.rondo, true).speed - go(CARS.rondo, false).speed) < 1e-9, 'no part, no boost');
  const c = go(fitted, true); assert.ok(c.speed > go(fitted, false).speed + 4); assert.strictEqual(c.nos, 0);
  for (let i = 0; i < 120; i++) updateVehicle(c, { throttle: 0.5 }, 1 / 60, {}); assert.ok(c.nos > 0.04 && c.nos < 0.1);
});
test('fixed: the car moves in every frame at any screen speed (60, 90, 144, 240 Hz)', () => {
  for (const hz of [30, 60, 75, 90, 120, 144, 165, 240]) {
    const c = createVehicle({ ...CARS.rondo, assist: 1 }); c.vz = 20;
    for (let i = 0; i < 60; i++) { const z = c.z; updateVehicle(c, { throttle: 0.5 }, 1 / hz, {}); const v = (c.z - z) * hz; assert.ok(v > 19.5 && v < 26, `${hz} Hz: ${v} m/s in one frame`); }
  }
});
test('fixed: no traffic drives through the title picture; the closed street opens again', () => {
  const t = createTraffic(world7, { count: 26, ring: 8 }); t.close({ axis: 'z', i: 3, k: 3 }); t.reset(0.6, 14);
  for (let k = 0; k < 60 * 120; k++) { t.update(1 / 60, k / 60, null); assert.ok(!t.cars.some(c => c.mode !== 'none' && Math.abs(c.x) < 6 && c.z > 10 && c.z < 60), 'a car is in the closed street'); }
  t.close(null); t.reset(0, 0); let seen = false; for (let k = 0; k < 60 * 200 && !seen; k++) { t.update(1 / 60, k / 60, null); seen = t.cars.some(c => Math.abs(c.x) < 6 && c.z > 10 && c.z < 60); } assert.ok(seen);
});
test('fixed: R in the drift lot goes back to its start, inside the zone; times never read 0:60; sold cars lose their neon', () => {
  const run = startEvent(eventById('lot')), s = eventSpot(run), z = run.ev.zone; assert.ok(Math.hypot(s.x - z.x, s.z - z.z) < z.r - 10);
  assert.strictEqual(timeText(59.996), '1:00.00'); assert.strictEqual(timeText(59.99), '0:59.99');
  const save = cleanSave({ owned: ['kaze'], glow: ['kaze'], money: 90000 }); sellCar(save, 'kaze'); assert.deepStrictEqual(save.glow, []);
});
test('auto graphics: a slow device gets fewer pixels; one held at 30 by battery saver gets its sharp picture back', () => {
  const run = (s, fps, secs) => { for (let i = 0; i < fps * secs; i++) s.feed(1 / fps, true); return s.scale; };
  assert.strictEqual(run(createSmooth(), 60, 10), 1);
  // a device limited by its pixels: fewer pixels, more frames; it settles where it is smooth, never under the floor
  const real = (floor, base) => { const s = createSmooth(floor); for (let i = 0; i < 3000; i++) s.feed(s.scale ** 2 / base, true); return s.scale; };
  assert.ok(real(0.55, 30) < 1 && real(0.55, 30) > 0.7); assert.strictEqual(real(0.57, 8), 0.57);
  for (const fps of [30, 20, 12]) assert.strictEqual(run(createSmooth(), fps, 30), 1, 'fewer pixels did not help: stay sharp');
});

// ---------- version 0.11: damage, engine sound, drawing only what is near, photo looks ----------
test('damage: a crash is remembered where it happened, in the car\'s own frame; soft touches leave no mark', () => {
  // straight into a wall ahead, at any heading: always the front, pushed backwards
  for (const yaw of [0, 1.2, -2.5, Math.PI]) {
    const c = createVehicle({ ...CARS.rondo, assist: 1 }, { yaw }), f = 2.4, wall = { x0: -999, x1: 999, z0: 0, z1: 0 };
    c.vx = Math.sin(yaw) * 15; c.vz = Math.cos(yaw) * 15; c.hit = null;
    const post = { x: Math.sin(yaw) * f, z: Math.cos(yaw) * f, r: 0.4 }; collideCar(c, () => [post]); void wall;
    assert.ok(c.hit && c.hit.z > 1.5 && Math.abs(c.hit.x) < 0.3 && c.hit.nz < -0.9 && c.hit.v > 10, JSON.stringify(c.hit));
  }
  const d = createDamage(); assert.strictEqual(takeHit(d, { x: 0, z: 2, nx: 0, nz: -1, v: SOFTEST - 0.1 }), null); assert.strictEqual(d.total, 0);
  assert.strictEqual(takeHit(d, { x: 0, z: 2, nx: 0, nz: -1, v: 20 }, 'off'), null);
});
test('damage: adds up to a wreck but never stops the car; headlights break on their own side; repair makes it new', () => {
  const d = createDamage(), hit = { x: 0.7, z: 2, nx: 0, nz: -1, v: 18 }, one = takeHit(d, hit);
  assert.ok(one.depth > 0.1 && one.depth <= 0.24); assert.ok(d.total > 0.1 && d.total < 0.25); assert.strictEqual(powerLeft(d), 1, 'one crash does not slow you down');
  assert.ok(lampBroken(d, 0) && !lampBroken(d, 1)); for (let k = 0; k < 20; k++) takeHit(d, hit);
  assert.strictEqual(d.total, 1); assert.ok(Math.abs(powerLeft(d) - 0.7) < 1e-9); assert.strictEqual(powerLeft(d, 'looks'), 1);
  const run = power => { const c = createVehicle({ ...CARS.rondo, assist: 1 }); c.power = power; for (let i = 0; i < 360; i++) updateVehicle(c, { throttle: 1 }, 1 / 60, {}); return c.speed; };
  assert.ok(run(0.7) < run(1) - 2 && run(0.7) > run(1) * 0.7); repair(d); assert.deepStrictEqual(d, createDamage());
});
test('repair spots: on the road, clear of everything solid, away from mission starts', () => {
  for (const r of REPAIRS) {
    assert.strictEqual(world7.gripAt(r.x, r.z), 1); assert.strictEqual(world7.heightAt(r.x, r.z), 0); assert.strictEqual(atRepair(r), r);
    for (const k of world7.nearby(r.x, r.z)) assert.ok(k.r !== undefined ? Math.hypot(r.x - k.x, r.z - k.z) > k.r + 2.5 : !(r.x > k.x0 - 2 && r.x < k.x1 + 2 && r.z > k.z0 - 2 && r.z < k.z1 + 2), 'touches a ' + k.kind);
    for (const ev of EVENTS) assert.ok(Math.hypot(ev.start.x - r.x, ev.start.z - r.z) > 30);
  }
});
test('engine sound: every car has its own engine; loops are clean, equally loud, and repeat at the firing rate', () => {
  assert.deepStrictEqual(Object.keys(ENGINES).sort(), [...CAR_IDS].sort());
  for (const id of CAR_IDS) for (const rpm of ANCHORS) for (const load of [0, 1]) {
    const d = engineLoop(id, rpm, load, 22050, rng(3)), L = d.length; let e = 0, top = 0, jump = 0;
    for (let i = 0; i < L; i++) { e += d[i] * d[i]; top = Math.max(top, Math.abs(d[i])); jump = Math.max(jump, Math.abs(d[(i + 1) % L] - d[i])); }
    assert.ok(Math.abs(Math.sqrt(e / L) - 0.2) < 0.01 && top < 1, `${id} ${rpm}: loudness ${Math.sqrt(e / L)}, peak ${top}`);
    assert.ok(Math.abs(d[0] - d[L - 1]) <= jump, 'a click where the loop joins');
    // the same again one engine cycle later: that is what makes it a note and not noise
    const per = L / CYCLES; let c = 0; for (let i = 0; i < L; i++) c += d[i] * d[Math.round(i + per) % L]; assert.ok(c / e > 0.4, `${id} ${rpm} load ${load}: ${(c / e).toFixed(2)}`);
  }
  for (const rpm of [500, 1500, 2400, 3400, 5000, 6400, 9000]) assert.ok(Math.abs(blend(rpm).reduce((n, g) => n + g * g, 0) - 1) < 1e-9);
});
test('drawing only what is near: big things are drawn from further away, High draws further than Low', () => {
  assert.ok(rangeOf(8, 0) > rangeOf(1, 0) + 150); for (const s of [1, 3, 8]) assert.ok(rangeOf(s, 2) > rangeOf(s, 1) && rangeOf(s, 1) > rangeOf(s, 0));
  assert.ok(rangeOf(1, 0) >= 90 && rangeOf(500, 2) === 900);
});
test('photo looks: noir has no colour, vivid has more, normal changes nothing', () => {
  const px = () => [200, 80, 40, 255], a = px(), b = px(), c = px(); applyLook(a, [0, 1]); applyLook(b, [1.5, 1]); applyLook(c, [1, 1]);
  assert.ok(Math.abs(a[0] - a[2]) < 1e-9 && a[3] === 255); assert.ok(b[0] - b[2] > 160); assert.deepStrictEqual(c, px());
});

// ---------- version 0.12: the mountain pass ----------
const pass = mountain();
test('mountain: the road climbs steadily, never too steep or too tight, and never crosses itself', () => {
  assert.ok(pass.LENGTH > 1500); assert.ok(pass.pts[0].y < 0.01 && Math.abs(pass.pts.at(-1).y - PASS.H) < 0.01);
  for (const p of pass.pts) { assert.ok(p.grade > -0.001 && p.grade < 0.12, `grade ${p.grade}`); assert.ok(Math.abs(p.bend) < 1 / 18, `radius ${1 / p.bend}`); }
  for (let i = 0; i < pass.pts.length; i += 4) for (let j = i + 30; j < pass.pts.length; j += 4) assert.ok(Math.hypot(pass.pts[i].x - pass.pts[j].x, pass.pts[i].z - pass.pts[j].z) > 35);
});
test('mountain: the ground meets the road smoothly, is nowhere above it, and trees and rocks stay off it', () => {
  for (let s = 20; s < pass.LENGTH; s += 5) for (const o of [-5, 0, 5]) { const p = pass.at(s, o); assert.ok(Math.abs(world7.heightAt(p.x, p.z) - p.y) < 0.15); assert.ok(pass.ground(p.x, p.z) < p.y + 0.3); assert.strictEqual(world7.gripAt(p.x, p.z), 1); }
  for (const t of [...pass.trees, ...pass.rocks]) { const n = pass.nearest(t.x, t.z); assert.ok(!n || n.dist > PASS.W / 2 + 3); assert.ok(!pass.onSummit(t.x, t.z, 3)); }
  assert.ok(pass.trees.length > 1200); assert.strictEqual(world7.gradAt(0, 40), null, 'the city is flat');
});
test('slopes are real: a car rolls downhill by itself, climbs slower than on the flat, and tilts with the road', () => {
  const W = { heightAt: world7.heightAt, gripAt: world7.gripAt, gradAt: world7.gradAt }, run = (s, dir, input, v, secs) => { const p = pass.at(s), c = createVehicle({ ...CARS.rondo, assist: 1 }, { x: p.x, z: p.z, yaw: dir > 0 ? p.yaw : p.yaw + Math.PI }); c.y = p.y; c.vx = Math.sin(c.yaw) * v; c.vz = Math.cos(c.yaw) * v; for (let i = 0; i < secs * 60; i++) updateVehicle(c, input, 1 / 60, W); return c; };
  let steep = 0; for (let s = 200; s < 1500; s += 10) if (pass.at(s).grade > pass.at(steep).grade && Math.abs(pass.at(s).bend) < 0.004) steep = s;
  assert.ok(run(steep, -1, {}, 3, 4).speed > 4.5, 'rolls faster and faster downhill'); assert.ok(run(steep, 1, {}, 3, 2.5).speed < 1.5, 'and slows down uphill');
  const up = run(steep, 1, { throttle: 1 }, 10, 2), down = run(steep, -1, { throttle: 1 }, 10, 2); assert.ok(down.speed > up.speed + 2.5, `${up.speed} up, ${down.speed} down`);
  assert.ok(up.climb > 0.04 && down.climb < -0.04); assert.ok(Math.abs(up.y - world7.heightAt(up.x, up.z)) < 0.2, 'the wheels stay on the road');
  const c = run(steep, 1, { brake: 1 }, 6, 0.4); for (let i = 0; i < 300 && c.speed > 0.2; i++) updateVehicle(c, { brake: 1 }, 1 / 60, W); const x = c.x, z = c.z;
  for (let i = 0; i < 180; i++) updateVehicle(c, {}, 1 / 60, W); assert.ok(Math.hypot(c.x - x, c.z - z) < 0.2, 'once stopped it stays where it is');
});
test('mountain: rails hold a car at 100 km/h; R puts you back in your lane facing the same way; every route drives clean', () => {
  const W = { heightAt: world7.heightAt, gripAt: world7.gripAt, gradAt: world7.gradAt, collide: c => collideCar(c, world7.nearby) };
  for (let s = 100; s < 1700; s += 80) for (const side of [-1, 1]) { const p = pass.at(s), c = createVehicle({ ...CARS.raiden, assist: 1 }, { x: p.x, z: p.z, yaw: p.yaw + side * 0.7 }); c.vx = Math.sin(c.yaw) * 28; c.vz = Math.cos(c.yaw) * 28; for (let i = 0; i < 90; i++) updateVehicle(c, { throttle: 1 }, 1 / 60, W); const n = pass.nearest(c.x, c.z, true); assert.ok(n.dist < PASS.W / 2 + 1.6 || pass.onSummit(c.x, c.z), `through the rail at ${s}`); }
  for (const s of [60, 700, 1500]) for (const dir of [1, -1]) { const p = pass.at(s, 4), yaw = dir > 0 ? p.yaw + 0.5 : p.yaw + Math.PI - 0.5, r = worldSpot(world7, p.x, p.z, yaw), n = pass.nearest(r.x, r.z); assert.ok(n.dist < 3 && Math.cos(r.yaw - (dir > 0 ? p.yaw : p.yaw + Math.PI)) > 0.9 && n.d * dir < 0); }
  for (const id of ['climb', 'touge']) assert.strictEqual(driveEvent(eventById(id), CARS.rondo, world7).hits, 0, id);
});

// ---------- version 0.13: steering by thumb and tilt, the first lesson ----------
test('thumb slider: right is right, gentle in the middle, full at the end, never more', () => {
  assert.strictEqual(sliderSteer(0, 70), 0); assert.ok(sliderSteer(35, 70) < -0.3 && sliderSteer(35, 70) > -0.5); assert.strictEqual(sliderSteer(70, 70), -1); assert.strictEqual(sliderSteer(-500, 70), 1);
});
test('tilt: right side down steers right, whichever way round the phone is held; a steady hand drives straight', () => {
  assert.ok(tiltSteer(20, 0, 90) < -0.6 && tiltSteer(-20, 0, 90) > 0.6); assert.ok(tiltSteer(20, 0, 270) > 0.6 && tiltSteer(20, 0, -90) > 0.6); assert.strictEqual(tiltSteer(1, 0, 90), 0); assert.strictEqual(tiltSteer(80, 0, 90), -1);
  assert.ok(Math.abs(tiltSteer(160, 0, 90) - tiltSteer(20, 0, 90)) < 1e-9, 'no jump when the phone is held upright'); assert.ok(tiltSteer(0, 20, 0) < -0.6 && tiltSteer(0, 20, 180) > 0.6, 'tablets');
});
test('the first lesson: each step needs the real thing, in order, and the texts fit how you steer', () => {
  const l = createLesson(), quiet = { active: false, points: 0 }, car = { speed: 0, yaw: 0, slip: 0, handbrake: false };
  const step = (c, d = quiet, banked = 0) => updateLesson(l, Object.assign(car, c), d, banked, 0.1);
  assert.ok(!step({})); assert.ok(step({ speed: 12 })); step({ yaw: 0 }); assert.ok(!step({ yaw: 0.5 })); step({ yaw: 1 }); assert.ok(step({ yaw: 1.5 }));
  assert.ok(!step({ slip: 0.4 }), 'without the handbrake it does not count'); let done = false; for (let i = 0; i < 4 && !done; i++) done = step({ handbrake: true }); assert.ok(done);
  assert.ok(!step({}, { active: true, points: 900 }), 'points must be banked'); assert.ok(step({}, quiet, 320)); assert.ok(l.done && l.step === STEPS.length); assert.ok(!step({}));
  assert.ok(lessonText(1, true, 'tilt')[1].includes('Tilt') && lessonText(1, true, 'buttons')[1].includes('arrows') && lessonText(1, false)[1].includes('A and D') && lessonText(0, true, 'slider', true)[1].includes('by itself'));
});

// ---------- version 0.14: drift zones, speed cameras, lucky cats, daily goals ----------
const W14 = createWorld(7), gapAt = (x, z) => Math.min(99, ...W14.nearby(x, z).map(c => c.r !== undefined ? Math.hypot(x - c.x, z - c.z) - c.r : Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.z0 - z, 0, z - c.z1))));
const calm = { active: false, points: 0 }, sit = (x, z, o = {}) => ({ x, z, speed: 15, impact: 0, ...o });
test('lucky cats: 20, all on ground a car can reach, nothing solid within 2.5 m, spread over every area', () => {
  assert.strictEqual(ST.CATS.length, 20); assert.deepStrictEqual(ST.CATS.map(c => c.id), [...Array(20).keys()]);
  for (const c of ST.CATS) { assert.ok(gapAt(c.x, c.z) > 2.5, `cat ${c.id} is ${gapAt(c.x, c.z).toFixed(1)} m from something solid`); assert.ok(ST.CATS.every(o => o === c || Math.hypot(o.x - c.x, o.z - c.z) > 20)); }
  assert.ok(ST.CATS.some(c => c.x > 400) && ST.CATS.some(c => c.z < -340) && ST.CATS.filter(c => Math.max(Math.abs(c.x), Math.abs(c.z)) < 236).length >= 7);
  const s = cleanSave(null); let r; for (const c of ST.CATS) r = ST.takeCat(s, c.id); assert.ok(r.all); assert.strictEqual(s.money, 20 * ST.CAT_PAY + ST.ALL_CATS); assert.strictEqual(ST.takeCat(s, 3), null, 'each cat pays once');
});
test('speed cameras: on a road, poles clear of the road and of everything else, measured both ways, not when passing beside', () => {
  ST.CAMS.forEach((c, k) => {
    assert.strictEqual(W14.gripAt(c.x, c.z), 1); const p = ST.POLES[k]; assert.ok(Math.hypot(p.x - c.x, p.z - c.z) > c.w + 0.5); assert.strictEqual(W14.nearby(p.x, p.z).filter(q => q.r === undefined ? p.x > q.x0 && p.x < q.x1 && p.z > q.z0 && p.z < q.z1 : Math.hypot(q.x - p.x, q.z - p.z) < q.r).length, 1, c.id);
    for (const dir of [1, -1]) for (const off of [0, c.w + 4]) {
      const st = ST.createStreets(), got = []; for (let d = -20; d <= 20; d += 1.1) got.push(...ST.updateStreets(st, sit(c.x + Math.sin(c.yaw) * d * dir + Math.cos(c.yaw) * off, c.z + Math.cos(c.yaw) * d * dir - Math.sin(c.yaw) * off, { speed: 40 }), calm, false, ST.CATS.map(q => q.id), 0.03));
      const cams = got.filter(e => e.type === 'cam' && e.spot === c); assert.strictEqual(cams.length, off ? 0 : 1, c.id); if (!off) assert.ok(Math.abs(cams[0].value - 144) < 0.1);
    }
  });
});
test('drift zones: only points made inside count, a crash loses them, leaving ends it, circles have a clock', () => {
  const z = ST.ZONES[0], a = z.pts[2], st = ST.createStreets(), go = (car, d, crash = false) => ST.updateStreets(st, car, d, crash, [], 0.1);
  go(sit(0, 0), { active: true, points: 5000 }); let e = go(sit(a.x, a.z), { active: true, points: 5000 }); assert.strictEqual(e[0].type, 'enter'); assert.strictEqual(st.points, 0, 'points from outside do not count');
  go(sit(a.x, a.z), { active: true, points: 5700 }); assert.strictEqual(st.points, 700);
  e = go(sit(a.x, a.z), calm, true); assert.deepStrictEqual([e[0].type, e[0].points, st.points], ['lost', 700, 0]);
  go(sit(a.x, a.z), { active: true, points: 650 }); const got = []; for (let i = 0; i < 12; i++) got.push(...go(sit(0, 0), { active: true, points: 900 })); assert.deepStrictEqual(got.map(q => [q.type, q.value]), [['zone', 650]]);
  const c = ST.ZONES.find(q => q.limit), t = ST.createStreets(), p = c.pts[0]; let ends = 0, starts = 0; for (let i = 0; i < 700; i++) for (const q of ST.updateStreets(t, sit(p.x + 15, p.z), calm, false, [], 0.1)) { if (q.type === 'zone') ends++; if (q.type === 'enter') starts++; } assert.deepStrictEqual([starts, ends], [1, 1], 'drive out before trying again');
});
test('zones do not overlap, and a computer drifter earns stars in the lot with the starter car', () => {
  for (const a of ST.ZONES) for (const b of ST.ZONES) if (a !== b) assert.ok(a.pts.every(p => !ST.inZone(b, p.x, p.z)), a.id + b.id);
  const z = ST.ZONES.find(q => q.id === 'circus'), p = z.pts[0], world = { heightAt: W14.heightAt, gripAt: W14.gripAt, gradAt: W14.gradAt, wetGrip: 1, collide: c => collideCar(c, W14.nearby) }, c = createVehicle({ ...CARS.rondo, assist: 1 }, { x: p.x, z: p.z - z.r + 4, yaw: Math.PI / 2 }), d = createDrift(), st = ST.createStreets(); c.vx = 11; let value = 0;
  for (let t = 0; t < 32 && !value; t += 1 / 60) {
    const a = Math.atan2(c.z - p.z, c.x - p.x) + 0.75, dir = Math.atan2(p.x + Math.cos(a) * 14 - c.x, p.z + Math.sin(a) * 14 - c.z) - c.yaw, e = Math.atan2(Math.sin(dir), Math.cos(dir));
    updateVehicle(c, { throttle: Math.abs(c.slip) > 0.75 ? 0.5 : 1, brake: 0, steer: Math.max(-1, Math.min(1, e * 2)), handbrake: Math.abs(e) > 0.35 && Math.abs(c.slip) < 0.35 }, 1 / 60, world);
    updateDrift(d, c, 1 / 60); for (const q of ST.updateStreets(st, c, d, c.impact > 4, [], 1 / 60)) if (q.type === 'zone') value = q.value;
  }
  assert.ok(ST.spotStars(z, value) >= 2, `scored ${value}`);
});
test('stars pay once, bests are kept, near misses in a row grow to x5', () => {
  const s = cleanSave(null), z = ST.ZONES[0]; let r = ST.recordSpot(s, z, z.stars[1]); assert.deepStrictEqual([r.stars, r.fresh, r.coins], [2, 2, 1500]); r = ST.recordSpot(s, z, z.stars[0]); assert.deepStrictEqual([r.fresh, r.coins, r.best], [0, 0, false]); r = ST.recordSpot(s, z, z.stars[2]); assert.strictEqual(r.coins, 2000); assert.strictEqual(ST.streetStars(s), 3); assert.strictEqual(s.money, 3500);
  const st = ST.createStreets(), k = []; for (let i = 0; i < 7; i++) k.push(ST.nearMiss(st)); assert.deepStrictEqual(k, [1, 2, 3, 4, 5, 5, 5]); ST.updateStreets(st, sit(0, 0), calm, false, [], 7); assert.strictEqual(ST.nearMiss(st), 1);
});
test('daily goals: the same for everyone on a day, three different kinds, every kind turns up', () => {
  const seen = new Set(); let same = 0, was = '';
  for (let i = 0; i < 400; i++) { const day = DAY.dayOf(new Date(2026, 0, 1 + i, 12)), a = DAY.goalsFor(day); assert.deepStrictEqual(a, DAY.goalsFor(day)); assert.strictEqual(new Set(a.map(q => DAY.GOALS.find(o => o.id === q.id).group)).size, 3); for (const q of a) { seen.add(q.id); assert.ok(DAY.goalText(q).length > 8); } const k = JSON.stringify(a); if (k === was) same++; was = k; }
  assert.strictEqual(seen.size, DAY.GOALS.length); assert.ok(same < 12, `${same} days repeat the day before`);
});
test('daily goals: counting, paying once, the bonus for all three, days in a row, and a missed day', () => {
  const s = cleanSave(null), all = day => { assert.ok(DAY.openDay(s, day)); assert.ok(!DAY.openDay(s, day)); let bonus = 0; for (const q of DAY.goalsFor(day)) { const r = DAY.progressDay(s, q.id, q.target); assert.strictEqual(r.length, 1); bonus += r[0].bonus; assert.strictEqual(DAY.progressDay(s, q.id, q.target).length, 0, 'pays once'); } return bonus; };
  assert.strictEqual(all('2026-12-31'), DAY.ALL_PAY); assert.strictEqual(all('2027-01-01'), DAY.ALL_PAY + DAY.STREAK_PAY); assert.strictEqual(s.daily.streak, 2); assert.strictEqual(s.money, 6 * DAY.GOAL_PAY + 2 * DAY.ALL_PAY + DAY.STREAK_PAY); assert.strictEqual(all('2027-01-05'), DAY.ALL_PAY, 'a missed day starts again'); assert.strictEqual(DAY.allPay(50), DAY.allPay(DAY.MAX_STREAK));
  const kept = cleanSave(JSON.parse(JSON.stringify(s))); assert.deepStrictEqual(JSON.parse(JSON.stringify(kept.daily)), JSON.parse(JSON.stringify(s.daily)));
  const bad = cleanSave({ daily: { day: 'x', n: 'no' }, cats: [1, 1, 99, 'a'], spots: { lantern: 700, nope: 5, park: -2 } }); assert.deepStrictEqual([bad.daily.day, bad.cats, bad.spots], ['', [1], { lantern: 700 }]);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exitCode = 1;
