// DRIFT CITY: starts the game. Builds the renderer, the world, the sky and your car, then runs the loop:
// read controls -> car physics (fixed steps) -> move the 3D car -> camera -> drift score -> sounds -> HUD -> draw.
// Around you: traffic and people (core/traffic.js, core/peds.js), the weather, and events with medals.
// Screens: title (menu), events, driving (HUD), pause, garage (buy and choose cars), customize (paint, rims, wing),
// settings (tabs), how to drift, credits, full map.
import * as THREE from '../vendor/three.module.js';
import { CARS, CAR_IDS, carStats, PAINTS, RIMS } from './core/cars.js';
import { createVehicle, updateVehicle, collideCar, kmh } from './core/vehicle.js';
import { createWorld, resetSpot } from './core/world.js';
import { advance, skyAt, clockText, START_HOUR, MODES } from './core/time.js';
import { DEFAULTS, loadSettings, saveSettings, pickQuality, QUALITY_NAMES } from './core/settings.js';
import { loadSave, writeSave, lookOf, buy } from './core/save.js';
import { createDrift, updateDrift, challengeAt, CRASH } from './core/drift.js';
import { createSmooth } from './core/smooth.js';
import { createInput } from './core/input.js';
import { createAudio } from './core/audio.js';
import { makeTextures, loadPhotos } from './world/textures.js';
import { buildCity } from './world/city3d.js';
import { buildOutskirts } from './world/outskirts3d.js';
import { buildNeon } from './world/neon.js';
import { buildStreetLife } from './world/streetlife.js';
import { createLampLights, createGroundShadows } from './world/lamplight.js';
import { createTyreFx } from './world/tyre-fx.js';
import { createSky } from './world/sky.js';
import { createPost } from './world/post.js';
import { createGarage } from './world/garage.js';
import { createWetRoads } from './world/wet.js';
import { createCarReflect } from './world/car-reflect.js';
import { createRain, createSparks, createSpray } from './world/rain.js';
import { createWeather, setWeather, updateWeather, weatherSky, wetGrip, WEATHER_NAMES } from './core/weather.js';
import { createTraffic } from './core/traffic.js';
import { createPeds } from './core/peds.js';
import { tuned, levelsOf, buyPart, partPrice, PARTS, PART_IDS, MAX_LEVEL, buyGlow, GLOW_PRICE, GLOWS, sellCar, sellPrice } from './core/upgrades.js';
import { EVENTS, eventSpot } from './core/events.js';
import { createEvents3d, KIND_COLOUR } from './world/events3d.js';
import { createTraffic3d } from './world/traffic3d.js';
import { createPeds3d } from './world/peds3d.js';
import { createEventsUi } from './ui/events-ui.js';
import { buildCar, buildParked, disposeCar } from './vehicles/car-model.js';
import { createCameras } from './camera/cameras.js';
import { rankAt, totalStars, RANKS } from './core/progress.js';
import { TINTS } from './core/save.js';
import { createLesson, updateLesson, lessonText, STEPS, REWARD } from './core/lesson.js';
import { createStreets, updateStreets, leaveZone, nearMiss, recordSpot, takeCat, spotStars, streetStars, STREET_STARS, ZONES, CAMS, CATS } from './core/streets.js';
import { openDay, dayOf, progressDay, goalsFor, goalText, GOAL_PAY, allPay } from './core/daily.js';
import { createStreets3d, ZONE_COLOUR, CAM_COLOUR, CAT_COLOUR } from './world/streets3d.js';
import { fireworks } from './ui/fireworks.js';
import { buildMountain } from './world/mountain3d.js';
import { SUMMIT } from './core/mountain.js';
import { createNear } from './world/near.js';
import { createMirrors } from './world/mirrors.js';
import { createRepairs3d } from './world/repairs3d.js';
import { createDamage, takeHit, lampBroken, powerLeft, repair, atRepair, REPAIRS } from './core/damage.js';
import { createPhoto } from './ui/photo.js';
import { createMinimap, PLACES } from './ui/minimap.js';

const $ = id => document.getElementById(id);
const settings = loadSettings();
const save = loadSave();
const wantQ = settings.quality === 'auto' ? pickQuality() : settings.quality;
const ultra = wantQ === 3, quality = Math.min(2, wantQ);   // Ultra: High with finer shadows and sharper car reflections
// pictures for the menus (photographed in the game by tools/make-pics.cjs); the one-file copy carries them inside
const picture = (img, name) => { img.src = (window.__DC_PICS || {})[name] || `assets/pics/${name}.webp`; };
for (const img of document.querySelectorAll('img[data-pic]')) picture(img, img.dataset.pic);
const coarse = matchMedia('(pointer: coarse)').matches;
if (coarse) document.body.classList.add('touch');
const fmt = n => Math.round(n).toLocaleString('en-US');

const G = window.__DC = { state: 'loading', quality, settings, save, errors: [] };
addEventListener('error', e => G.errors.push(String(e.message || e)));

function progress(p, text) { $('loadBar').style.width = Math.round(p * 100) + '%'; if (text) $('loadText').textContent = text; }
const frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
const TITLE_HOUR = 19.0;                       // the title screen is always at dusk, with the neon just on
const TITLE_STREET = { axis: 'z', i: 3, k: 3 };   // no traffic drives through the title picture
const TITLE_SPOT = { x: 0.6, z: 14, yaw: 0.62 + Math.PI };  // sideways across the lantern street, as if caught in a slide

async function boot() {
  // ---- renderer ----
  const canvas = $('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  // Low draws up to 1.75 times the page's own pixels: phone screens are so fine that one to one looks blurry
  const dprMax = [1.75, 1.5, 2][quality], smooth = createSmooth(devicePixelRatio >= 1.5 ? Math.max(0.55, 1 / Math.min(devicePixelRatio, dprMax)) : 0.55);   // with Auto graphics the picture gets a little softer instead of slower (see the loop)
  const pixelRatio = () => Math.min(devicePixelRatio || 1, dprMax) * settings.scale * smooth.scale;
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = quality >= 1 && settings.shadows !== 'off'; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 3500);
  G.renderer = renderer;
  // the name of the graphics chip, shown with the FPS (helps to find out why a device is slow)
  const gpuName = (() => { try { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).replace(/^ANGLE \(|\)$|Direct3D.*|OpenGL.*/g, '').slice(0, 48); } catch (e) { return ''; } })();

  progress(0.1, 'Planning the streets…'); await frame();
  const city = createWorld(7);
  progress(0.2, 'Painting the buildings…'); await frame();
  const photos = await loadPhotos();
  const T = makeTextures(quality, photos);
  G.photos = Object.keys(photos).length;
  progress(0.35, 'Building the city…'); await frame();
  const sky = createSky(scene, renderer, quality, { low: 1024, high: 4096 }[settings.shadows] || (ultra ? 4096 : 0));
  const world3d = buildCity(scene, city, T, quality);
  progress(0.5, 'Switching on the neon…'); await frame();
  const neon = buildNeon(scene, city, quality);
  progress(0.6, 'Paving the ring road and the harbour…'); await frame();
  const outskirts3d = buildOutskirts(scene, city, T, quality);
  const mountain3d = buildMountain(scene, city, T, quality);
  const streetlife = buildStreetLife(scene, city, quality);
  progress(0.72, 'Parking the cars…'); await frame();
  const parked3d = buildParked(scene, CARS.rondo, city.parked, quality);
  progress(0.82, 'Preparing your car…'); await frame();

  // ---- your car (swapped when you choose another in the garage) ----
  const specOf = id => ({ ...tuned(CARS[id], levelsOf(save, id)), assist: settings.assist ? 1 : 0 });   // with its tuning parts
  let spec = specOf(save.car);
  const mirrors = quality >= 1 ? createMirrors(renderer, scene, quality) : null;   // working mirrors in the cockpit
  const carOpts = id => ({ quality, headlights: true, look: lookOf(save, id), mirror: mirrors && mirrors.texture });
  let model = buildCar(spec, carOpts(save.car));
  scene.add(model.root);
  let car = createVehicle(spec, TITLE_SPOT);
  const weather = createWeather(settings.weather);
  const world = { heightAt: city.heightAt, gripAt: city.gripAt, gradAt: city.gradAt, get wetGrip() { return wetGrip(weather); }, collide: c => { collideCar(c, city.nearby); traffic.collide(c); if (events.race) events.race.collide(c); }, nearby: city.nearby };
  // the rivals of a race: simple car models, made when the race starts
  let rivalCars = [];
  function setRivals(race) {
    for (const r of rivalCars) { scene.remove(r.model.root); disposeCar(r.model); }
    rivalCars = race ? race.cars.map(c => { const m = buildCar(c.spec, { quality: Math.min(1, quality), interior: false, simpleWheels: true, look: { paint: c.rival.paint, rims: c.spec.look.rims, wing: c.spec.look.wing, tails: c.spec.look.tails } }); m.setNight(lampsNow); m.update(c, 0); scene.add(m.root); return { car: c, model: m }; }) : [];
  }
  const tyres = createTyreFx(scene, T, quality);
  /** a crash: dents, scrapes, a broken headlight, less power */
  function crash(hit) {
    if (hit.v > 3) buzz(Math.min(160, hit.v * 9));
    if (hit.v > 11) slow = 0.22;   // a big crash: time stretches for a blink
    const d = takeHit(damage, hit, settings.damage); if (!d) return;
    model.dent(d); if (model.breakLamps(lampBroken(damage, 0), lampBroken(damage, 1))) model.setNight(lampsNow);
    car.power = powerLeft(damage, settings.damage);
  }
  let slow = 0;
  function mend() { if (!damage.total) return false; repair(damage); model.mend(); model.setNight(lampsNow); car.power = 1; return true; }
  const rain = createRain(scene, quality); rain.amount = weather.rain;
  const spray = createSpray(scene, quality);
  // High graphics: the car mirrors the real street around it
  const reflect = quality >= 2 ? createCarReflect(renderer, scene, ultra ? 256 : 128) : null;
  if (reflect) reflect.attach(model);
  const sparks = createSparks(scene);
  const minimap = createMinimap($('minimap'), city);
  let cams = createCameras(camera, model, city, settings);
  cams.view = settings.view;
  // traffic and people: fewer on Low graphics
  const traffic = createTraffic(city, { count: [10, 18, 26][quality], ring: [4, 6, 8][quality] });
  traffic.close(TITLE_STREET); traffic.reset(TITLE_SPOT.x, TITLE_SPOT.z);
  if (!settings.traffic) traffic.setActive(false);
  const traffic3d = createTraffic3d(scene, traffic, quality);
  const peds = createPeds(city, { count: [20, 44, 80][quality] }), peds3d = createPeds3d(scene, peds, quality);
  const events3d = createEvents3d(scene, city);
  const lampLights = createLampLights(scene, city, quality), groundShadows = createGroundShadows(scene, traffic);
  const garage = createGarage(renderer, quality);
  const damage = createDamage(), repairs3d = createRepairs3d(scene), streets = createStreets(), streets3d = createStreets3d(scene, city);
  // draw only what can be seen: everything that stands still in the city
  const near = createNear(quality); for (const g of [world3d.group, streetlife.group, parked3d, scene.getObjectByName('outskirts'), mountain3d.group]) if (g) near.addAll(g);

  let hour = TITLE_HOUR, lampsNow = 0;
  const applySky = () => {
    const s = weatherSky(skyAt(hour), weather); sky.set(s); lampsNow = s.lamps;
    world3d.setNight(s.lamps); outskirts3d.setNight(s.lamps); mountain3d.setNight(s.lamps); neon.setNight(s.lamps); streetlife.setNight(s.lamps); model.setNight(s.lamps); for (const r of rivalCars) r.model.setNight(s.lamps);
    renderer.toneMappingExposure = s.exposure;
    return s;
  };
  let skyNow = applySky();
  let post = null;
  if (quality >= 1 && settings.effects) post = createPost(renderer, scene, camera, quality);
  // wet mirror roads on Medium and High: patch the road materials, and leave everything lying flat on the
  // ground (roads, markings, light pools, skid marks) out of the mirror picture
  let wet = null;
  if (quality >= 1) {
    wet = createWetRoads(renderer, scene, camera, quality);
    const patched = new Set();
    scene.traverse(o => {
      if (!o.isMesh || Array.isArray(o.material)) return;
      if (o.material.userData.wet && !patched.has(o.material)) { wet.patch(o.material, o.material.userData.wet); patched.add(o.material); }
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const bb = o.geometry.boundingBox;
      if (o.name === 'skidmarks' || (bb.max.y - bb.min.y < 0.06 && bb.max.y < 0.2 && !o.isInstancedMesh) || o.material.blending === THREE.AdditiveBlending) wet.hide(o);
    });
  }
  progress(0.95, 'Warming up the engine…'); await frame();
  renderer.compile(scene, camera);
  model.update(car, 0);
  Object.assign(G, { city, scene, camera, world3d, tyres, sky, neon, garage, rain, sparks, spray, reflect, post, weather, traffic, traffic3d, peds, peds3d, events3d, streetlife, lampLights });
  G.wet = wet;
  Object.defineProperty(G, 'car', { get: () => car });
  Object.defineProperty(G, 'model', { get: () => model });
  Object.defineProperty(G, 'cams', { get: () => cams });
  // (a getter and setter must be defined, not copied: Object.assign would copy the hour once)
  Object.defineProperty(G, 'hour', { get: () => hour, set: h => { hour = h; skyNow = applySky(); } });

  function useCar(id) {
    const at = { x: car.x, z: car.z, yaw: car.yaw };
    scene.remove(model.root); const old = model;
    spec = specOf(id);
    model = buildCar(spec, carOpts(id)); repair(damage);
    scene.add(model.root);
    car = createVehicle(spec, at);
    const view = cams.view; cams = createCameras(camera, model, city, settings); cams.view = view;
    model.setNight(lampsNow); model.update(car, 0);
    if (reflect) reflect.attach(model);
    disposeCar(old);
  }

  // ---- sound, controls ----
  const audio = createAudio(name => { toast('♪ ' + name); }); audio.musicOn = settings.music; audio.musicVolume = settings.musicVolume; audio.enabled = settings.sound; audio.volume = settings.volume; audio.rain = weather.rain;
  const input = createInput(action, () => G.state === 'driving' && !paused);
  input.bindHold($('tLeft'), 'left'); input.bindHold($('tRight'), 'right'); input.bindSlider($('tPad'), $('tKnob'));
  // how you steer on a phone: thumb slider, arrows or tilting
  function useSteering() {
    input.autoGas = coarse && settings.autoGas; const m = settings.steering;
    $('tPad').classList.toggle('hidden', m !== 'slider'); for (const id of ['tLeft', 'tRight']) $(id).classList.toggle('hidden', m !== 'buttons');
    if (coarse) input.useTilt(m === 'tilt').then(ok => { if (!ok && settings.steering === 'tilt') { settings.steering = 'slider'; saveSettings(settings); useSteering(); fillSettings(); toast('Tilting is not possible here: use the slider'); } });
  }
  /** a short buzz (phones that can) */
  const buzz = ms => { if (coarse && settings.vibrate && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* not allowed */ } };
  if (coarse && settings.steering !== 'tilt') useSteering();   // (tilting may only be switched on after a tap)
  input.bindHold($('tGas'), 'gas'); input.bindHold($('tBrake'), 'brake'); input.bindHold($('tHand'), 'hand'); input.bindHold($('tNitro'), 'nitro');
  input.bindTap($('tCam'), 'camera'); input.bindTap($('tReset'), 'reset'); input.bindTap($('tPause'), 'pause'); input.bindTap($('tMap'), 'map');

  let paused = false, menuFrom = null;
  const show = (id, on) => $(id).classList.toggle('show', on);
  function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 1600); }
  function note(text, cls) { const el = $('driftNote'); el.textContent = text; el.className = cls; void el.offsetWidth; clearTimeout(note.t); note.t = setTimeout(() => el.classList.add('hidden'), 1900); }
  function setViewLabel() { $('viewName').textContent = cams.view === 'chase' ? 'CHASE VIEW' : 'COCKPIT VIEW'; }
  function resetCar() {
    if (events.run && events.run.phase === 'countdown') return;
    placeCar(events.run && (events.run.ev.gates.length || events.run.ev.zone) ? eventSpot(events.run) : resetSpot(city, car.x, car.z, car.yaw));
    toast('Car reset');
  }
  function placeCar(s) {
    tyres.clear(); traffic.makeRoom(s.x, s.z);
    Object.assign(car, { x: s.x, z: s.z, yaw: s.yaw, vx: 0, vz: 0, r: 0, steer: 0, steerIn: 0, gear: 1, reversing: false, pitch: 0, roll: 0, pitchV: 0, rollV: 0, rearSlide: 0 });
    car.y = city.heightAt(s.x, s.z); { const g = city.gradAt(s.x, s.z), f = Math.sin(s.yaw), k = Math.cos(s.yaw); car.climb = g ? Math.atan(g[0] * f + g[1] * k) : 0; car.bank = g ? Math.atan(g[0] * k - g[1] * f) : 0; }
    Object.assign(drift, createDrift()); leaveZone(streets); showSpot(null);
    cams.snap();
  }
  // ---- the first drive: a short lesson, once ----
  let lesson = null;
  function showLesson() { const el = $('lesson'); el.classList.toggle('hidden', !lesson); if (!lesson) return; const [t, d] = lessonText(lesson.step, coarse, settings.steering, input.autoGas); $('lesTitle').textContent = t; $('lesText').textContent = d; $('lesStep').textContent = `${lesson.step + 1}/${STEPS.length}`; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  function endLesson(paid) { lesson = null; save.lesson = true; if (paid) { earn(REWARD); note(`YOU CAN DRIFT!  +$${fmt(REWARD)}`, 'gold'); hudMoney(); } writeSave(save); showLesson(); }
  $('lesSkip').onclick = () => endLesson(false);
  function setPaused(p) {
    if (G.state !== 'driving') return;
    paused = p; input.clear();
    if ($('result').classList.contains('show')) return;
    show('pause', p); show('settings', false); show('how', false); show('mapScreen', false); show('events', false); show('goals', false);
  }
  function openMap() {
    if (G.state !== 'driving' || photo.on || $('result').classList.contains('show')) return;
    paused = true; input.clear();
    show('pause', false); show('settings', false); show('how', false); show('events', false); show('mapScreen', true);
    pickPlace(PLACES.reduce((a, b) => Math.hypot(b.x - car.x, b.z - car.z) < Math.hypot(a.x - car.x, a.z - car.z) ? b : a)); wallet();
  }
  // ---- fast travel: choose a place on the map (not during a mission) ----
  let place = PLACES[0];
  function pickPlace(p) {
    place = p; $('mapName').textContent = p.name[0] + p.name.slice(1).toLowerCase(); $('mapDesc').textContent = p.desc; picture($('mapPic'), p.pic);
    $('btnTravel').classList.toggle('hidden', !!events.run); minimap.drawFull($('mapBig'), car, mapMarks(), place);
  }
  $('mapBig').onclick = e => { const p = minimap.placeAt($('mapBig'), e.offsetX, e.offsetY); if (p) pickPlace(p); };
  $('btnTravel').onclick = () => {
    if (events.run) return;
    placeCar(place.summit ? { x: SUMMIT.x - 14, z: SUMMIT.z + 6, yaw: -0.5 } : place.lot ? { x: place.x, z: place.z, yaw: 0 } : resetSpot(city, ...place.to));
    if (settings.traffic) traffic.reset(car.x, car.z); peds.reset(car.x, car.z);
    setPaused(false); toast($('mapName').textContent);
  };
  const wallet = () => { for (const el of document.querySelectorAll('.wallet')) el.textContent = fmt(save.money); };
  function action(a) {
    if (a === 'map') { if ($('mapScreen').classList.contains('show')) setPaused(false); else openMap(); return; }
    if (a === 'pause') {
      if ($('mapScreen').classList.contains('show')) { setPaused(false); return; }
      if (photo.on) { photo.close(); return; }
      if ($('result').classList.contains('show')) { closeResult(); return; }
      if ($('congrats').classList.contains('show')) { closeCongrats(); return; }
      if (['settings', 'how', 'credits', 'events', 'play', 'goals'].some(id => $(id).classList.contains('show'))) { closePanel(); return; }
      if (G.state === 'garage') { closeGarage(); return; }
      if (G.state === 'driving') setPaused(!paused);
      return;
    }
    if (G.state !== 'driving' || paused) return;
    if (a === 'camera') { cams.next(); setViewLabel(); toast(cams.view === 'chase' ? 'Chase view' : 'Cockpit view'); }
    if (a === 'reset') resetCar();
    if (a === 'use') events.use();
    if (a === 'song') audio.nextSong();
  }
  function openPanel(id, from) { menuFrom = from; show(from, false); show(id, true); if (id === 'settings') fillSettings(); if (id === 'events') { events.fillList(startEventFrom); wallet(); } if (id === 'play') fillPlay(); if (id === 'goals') { fillGoals(); wallet(); } }
  function closePanel() { for (const id of ['settings', 'how', 'credits', 'events', 'play', 'goals']) show(id, false); show(menuFrom || 'title', true); }

  // ---- title ----
  function goLandscape() {
    if (!coarse) return;
    const el = document.documentElement;
    try { const req = el.requestFullscreen || el.webkitRequestFullscreen; if (req && !document.fullscreenElement) { const p = req.call(el, { navigationUI: 'hide' }); if (p && p.then) p.then(lock, () => {}); else lock(); } else lock(); } catch (e) { /* not allowed */ }
    function lock() { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* not supported */ } }
  }
  function titleInfo() { goalCount(); $('titleMoney').textContent = `${RANKS[rankAt(totalStars(save))].name} · ${CARS[save.car].name} · $${fmt(save.money)}`; }
  titleInfo();
  let started = false;
  const startDriving = () => {
    if (coarse && settings.steering === 'tilt') useSteering();   // first: iPhones only ask right after a tap
    goLandscape(); audio.start();
    if (!started) { started = true; Object.assign(car, { x: city.spawn.x, z: city.spawn.z, yaw: city.spawn.yaw }); }
    show('title', false); $('hud').classList.remove('hidden');
    if (coarse) $('touch').classList.remove('hidden');
    hour = MODES[settings.time] ?? START_HOUR; skyNow = applySky();
    traffic.close(null); if (settings.traffic) traffic.reset(car.x, car.z);
    peds.reset(car.x, car.z);
    if (!save.lesson && save.total === 0 && !window.__DC_NO_LESSON) { lesson = createLesson(); showLesson(); }
    G.state = 'driving'; paused = false; cams.snap(); setViewLabel();
    hudMoney(); hudChallenge(); hudT = 0; hud(0);   // everything on screen is right before the first frame
    setTimeout(() => $('hint').style.opacity = '0', 9000);
  };
  // ---- PLAY: how to drive, and under which sky ----
  const MODE_TEXT = { roam: 'Explore the city at your own pace.', race: 'Race computer rivals through the streets. Win stars and money.', drift: 'Score points sideways before the clock runs out.' };
  const SKIES = { sunny: ['noon', 'clear'], rainy: ['morning', 'rain'], night: ['night', 'clear'], sunset: ['sunset', 'clear'] };
  let mode = 'roam';
  function fillPlay() {
    for (const b of $('modeCards').children) { b.classList.toggle('on', b.dataset.mode === mode); b.onclick = () => { mode = b.dataset.mode; fillPlay(); }; }
    for (const b of $('skyCards').children) { const [t, w] = SKIES[b.dataset.sky]; b.classList.toggle('on', settings.time === t && settings.weather === w); b.onclick = () => { settings.time = t; settings.weather = w; saveSettings(settings); setWeather(weather, w); showWeather(); skyNow = applySky(); fillPlay(); }; }
    $('modeDesc').textContent = MODE_TEXT[mode];
  }
  $('btnDrive').onclick = () => openPanel('play', 'title'); $('btnPlayBack').onclick = closePanel;
  $('playGo').onclick = () => { show('play', false); if (mode === 'roam') { startDriving(); return; } events.setTab(mode); openPanel('events', 'title'); };
  // ---- events ----
  const events = createEventsUi({
    save, world, car: () => car, rivals: setRivals, picture, writeSave: s => writeSave(s), goal, beep: f => audio.beep(f), flash: t => note(t, 'good'), moneyChanged: () => hudMoney(),
    place(at) { mend(); placeCar(at); traffic.setActive(false); },     // events run on closed roads
    openResult() { paused = true; input.clear(); show('result', true); if (settings.traffic) traffic.setActive(true, car.x, car.z); },
    closeResult
  });
  function closeResult() { show('result', false); if (events.takeLegend()) { openCongrats(); return; } paused = false; }
  // the top rank: fireworks over the street
  let stopFireworks = null;
  function openCongrats() { save.legend = true; writeSave(save); paused = true; $('conMoney').textContent = '$ ' + fmt(save.earned); show('congrats', true); stopFireworks = fireworks($('fireworks'), () => audio.beep(300 + Math.random() * 500, 0.3)); }
  function closeCongrats() { show('congrats', false); if (stopFireworks) stopFireworks(); stopFireworks = null; paused = false; }
  $('btnCongrats').onclick = closeCongrats;
  function startEventFrom(id) {
    show('events', false); show('pause', false); show('title', false);
    if (G.state !== 'driving') startDriving();
    lesson = null; showLesson(); leaveZone(streets); showSpot(null); paused = false; events.begin(id);
  }
  function quitEvent() { if (!events.run) return; events.quit(); if (settings.traffic) traffic.setActive(true, car.x, car.z); }
  $('btnContinue').onclick = closeResult;
  $('btnEvents').onclick = () => openPanel('events', 'title'); $('btnEventsPause').onclick = () => openPanel('events', 'pause');
  $('btnEventsBack').onclick = closePanel;
  $('btnQuitEvent').onclick = () => { quitEvent(); setPaused(false); };
  $('btnGaragePause').onclick = () => { $('btnQuitToMenu').onclick(); openGarage('garage'); };
  $('btnQuitToMenu').onclick = () => {
    traffic.close(TITLE_STREET); quitEvent(); if (settings.traffic) traffic.reset(TITLE_SPOT.x, TITLE_SPOT.z);
    Object.assign(car, { vx: 0, vz: 0, r: 0 });   // parked: PLAY must not start at full speed
    paused = false; show('pause', false); $('hud').classList.add('hidden'); $('touch').classList.add('hidden');
    G.state = 'title'; hour = TITLE_HOUR; skyNow = applySky(); titleInfo(); show('title', true);
  };
  $('btnResume').onclick = () => setPaused(false);
  $('btnMap').onclick = openMap; $('btnMapBack').onclick = $('btnMapX').onclick = () => setPaused(false);
  $('btnReset').onclick = () => { setPaused(false); resetCar(); };
  $('btnGoalsPause').onclick = () => openPanel('goals', 'pause'); $('btnGoals').onclick = () => openPanel('goals', 'title'); $('btnGoalsBack').onclick = $('btnGoalsX').onclick = closePanel;
  $('challenge').onclick = () => { if (G.state === 'driving' && !paused) { setPaused(true); openPanel('goals', 'pause'); } };
  $('btnHowPause').onclick = () => openPanel('how', 'pause');
  $('btnSettingsTitle').onclick = () => openPanel('settings', 'title');
  $('btnSettingsPause').onclick = () => openPanel('settings', 'pause');
  $('btnCredits').onclick = () => openPanel('credits', 'title');
  for (const b of $('howTabs').children) b.onclick = () => { for (const x of $('howTabs').children) x.classList.toggle('on', x === b); for (const t of document.querySelectorAll('.hTab')) t.classList.toggle('on', t.dataset.h === b.dataset.h); };
  if (coarse) $('howTabs').children[1].onclick();
  $('btnHowBack').onclick = $('btnHowX').onclick = closePanel; $('btnSetDone').onclick = closePanel;
  $('btnSetReset').onclick = () => { const q = settings.quality, s = settings.shadows; Object.assign(settings, DEFAULTS); saveSet(); applySettings(); fillSettings(); if (q !== settings.quality || s !== settings.shadows) $('btnReload').classList.remove('hidden'); }; $('btnSettingsBack').onclick = closePanel; $('btnCreditsBack').onclick = closePanel;

  // ---- garage and customize ----
  let gIndex = CAR_IDS.indexOf(save.car), gMode = 'garage', tabNow = '';
  const thumbs = {};
  function openGarage(mode) {
    gMode = mode; G.state = 'garage'; audio.start();
    show('title', false); show('garage', true);
    $('gTitleText').textContent = { custom: 'CUSTOMIZE', shop: 'SHOP' }[mode] || 'GARAGE';
    const tabs = $('gTabs'), list = { custom: [['paint', 'Paint'], ['wheels', 'Wheels'], ['kit', 'Body kit'], ['spoiler', 'Spoiler'], ['tint', 'Tint'], ['neon', 'Neon']], shop: [['cars', 'Cars'], ['upgrades', 'Upgrades'], ['parts', 'Parts']] }[mode] || [];
    if (!list.some(([k]) => k === tabNow)) tabNow = list.length ? list[0][0] : '';
    tabs.innerHTML = ''; tabs.classList.toggle('hidden', !list.length);
    for (const [k, name] of list) { const b = document.createElement('button'); b.textContent = name; b.dataset.g = k; b.classList.toggle('on', k === tabNow); b.onclick = () => { tabNow = k; openGarage(mode); }; tabs.appendChild(b); }
    const cars = mode === 'garage' || tabNow === 'cars';
    $('gPanel').classList.toggle('hidden', !cars); $('cPanel').classList.toggle('hidden', mode !== 'custom'); $('sPanel').classList.toggle('hidden', mode !== 'shop' || cars);
    for (const el of document.querySelectorAll('#cPanel section')) el.classList.toggle('on', el.dataset.c === tabNow);
    $('gPrev').classList.toggle('hidden', !cars); $('gNext').classList.toggle('hidden', !cars);
    gIndex = CAR_IDS.indexOf(save.car);
    if (cars) {
      for (const id of CAR_IDS) if (!thumbs[id]) thumbs[id] = garage.thumbnail(CARS[id], lookOf(save, id));
      const strip = $('gStrip'); strip.innerHTML = '';
      CAR_IDS.forEach((id, i) => {
        const b = document.createElement('button'); b.setAttribute('aria-label', CARS[id].name);
        const img = document.createElement('img'); img.src = thumbs[id]; img.alt = ''; b.appendChild(img);
        const lock = document.createElement('span'); lock.className = 'lock'; b.appendChild(lock);
        b.onclick = () => { gIndex = i; garageShow(); };
        strip.appendChild(b);
      });
    } else $('gStrip').innerHTML = '';
    garageShow();
  }
  function garageShow() {
    const id = CAR_IDS[gIndex], s = CARS[id], owned = save.owned.includes(id);
    garage.show(s, lookOf(save, id));
    const lv = levelsOf(save, id);
    $('gMoney').textContent = fmt(save.money);
    $('gName').textContent = s.name; $('gClass').textContent = `${s.class} · ${owned ? 'owned' : '$' + fmt(s.price)}`;
    $('gDesc').textContent = s.desc;
    const st = carStats(tuned(s, lv));
    $('gStats').innerHTML = [['Speed', st.speed], ['Acceleration', st.acceleration], ['Braking', st.braking], ['Handling', st.handling], ['Drift', st.drift]]
      .map(([k, v]) => `<div class="stat"><span>${k}</span><i><b style="width:${Math.round(v * 100)}%"></b></i></div>`).join('');
    const b = $('gAction');
    b.className = 'buy';
    if (save.car === id) { b.textContent = 'DRIVING THIS'; b.classList.add('current'); }
    else if (owned) b.textContent = 'SELECT';
    else if (save.money >= s.price) b.textContent = `BUY  $${fmt(s.price)}`;
    else { b.textContent = `NEED $${fmt(s.price - save.money)} MORE`; b.classList.add('cant'); }
    [...$('gStrip').children].forEach((el, i) => { el.classList.toggle('on', i === gIndex); el.lastChild.textContent = save.owned.includes(CAR_IDS[i]) ? '' : '🔒'; });
    const worth = sellPrice(save, id), sb = $('gSell');
    sb.classList.toggle('hidden', worth === null); sb.textContent = `Sell for $${fmt(worth || 0)}`; sb.dataset.sure = '';
    $('gTune').classList.toggle('hidden', !owned);
    if (gMode === 'custom') fillCustom();
    if (gMode === 'shop' && tabNow !== 'cars') fillParts(id, lv);
  }
  $('gAction').onclick = () => {
    const id = CAR_IDS[gIndex];
    if (!save.owned.includes(id)) { if (!buy(save, id)) { toast('Not enough money yet: drift to earn more'); return; } toast(`You bought the ${CARS[id].name}!`); }
    save.car = id; writeSave(save); useCar(id); garageShow(); titleInfo();
  };
  // selling asks once more on the button itself (no pop-up boxes)
  $('gSell').onclick = e => {
    const id = CAR_IDS[gIndex], b = e.currentTarget;
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to sell'; return; }
    const got = sellCar(save, id); writeSave(save); if (got) toast(`Sold for $${fmt(got)}`);
    delete thumbs[id]; if (model && save.car !== id) useCar(save.car); garageShow(); titleInfo();
  };
  $('gTune').onclick = () => { const id = CAR_IDS[gIndex]; if (save.car !== id) { save.car = id; writeSave(save); useCar(id); } tabNow = 'upgrades'; openGarage('shop'); };
  /** the tuning shop: five parts, three levels each */
  function fillParts(id, lv) {
    const box = $('cParts'); box.innerHTML = ''; $('sCar').textContent = CARS[id].name;
    for (const p of PART_IDS) {
      if ((p === 'nitro') !== (tabNow === 'parts')) continue;
      const price = partPrice(id, p, lv[p]), row = document.createElement('div'); row.className = 'part';
      row.innerHTML = `<b>${PARTS[p].name}</b><span class="pips">${[0, 1, 2].map(k => `<i class="${k < lv[p] ? 'on' : ''}"></i>`).join('')}</span><small>${PARTS[p].desc}</small>`;
      const b = document.createElement('button'); b.dataset.part = p; b.textContent = lv[p] >= MAX_LEVEL ? 'MAX' : `$${fmt(price)}`;
      b.classList.toggle('cant', price === null || save.money < price);
      b.onclick = () => { if (price === null) return; if (!buyPart(save, id, p)) { toast('Not enough money yet: events and drifts pay'); return; } writeSave(save); useCar(id); audio.beep(720); garageShow(); titleInfo(); };
      row.insertBefore(b, row.lastChild); box.appendChild(row);
    }
    if (tabNow === 'parts') {   // neon tubes are a part too; their colour is chosen under CUSTOMIZE
      const has = save.glow.includes(id), row = document.createElement('div'); row.className = 'part'; row.innerHTML = '<b>Under-car neon</b><span></span><small>Glowing tubes under the doors. Pick any colour in Customize</small>';
      const b = document.createElement('button'); b.dataset.part = 'neon'; b.textContent = has ? 'FITTED' : `$${fmt(GLOW_PRICE)}`; b.classList.toggle('cant', has || save.money < GLOW_PRICE); b.onclick = buyNeon; row.insertBefore(b, row.lastChild); box.appendChild(row);
    }
  }
  $('gPrev').onclick = () => { gIndex = (gIndex + CAR_IDS.length - 1) % CAR_IDS.length; garageShow(); };
  $('gNext').onclick = () => { gIndex = (gIndex + 1) % CAR_IDS.length; garageShow(); };
  function closeGarage() { show('garage', false); G.state = 'title'; titleInfo(); show('title', true); }
  $('btnGarageBack').onclick = closeGarage;
  $('btnGarage').onclick = () => openGarage('garage');
  $('btnCustom').onclick = () => openGarage('custom'); $('btnShop').onclick = () => { tabNow = 'cars'; openGarage('shop'); }; $('cApply').onclick = closeGarage;
  $('cReset').onclick = () => { delete save.custom[save.car]; writeSave(save); delete thumbs[save.car]; useCar(save.car); garageShow(); };
  function buyNeon() { if (save.glow.includes(save.car)) return; if (!buyGlow(save, save.car)) { toast('Not enough money yet: missions and drifts pay'); return; } setCustom('glow', GLOWS[0]); titleInfo(); }
  function fillCustom() {
    const id = save.car, lk = lookOf(save, id);
    const sw = (el, list, cur, key) => {
      el.innerHTML = '';
      for (const c of list) {
        const b = document.createElement('button'); b.style.background = c; b.setAttribute('aria-label', c); b.classList.toggle('on', c === cur);
        b.onclick = () => setCustom(key, c);
        el.appendChild(b);
      }
    };
    sw($('cPaint'), PAINTS, lk.paint, 'paint'); sw($('cRims'), RIMS, lk.rims, 'rims');
    for (const b of $('cFinish').children) { b.classList.toggle('on', b.dataset.v === lk.finish); b.onclick = () => setCustom('finish', b.dataset.v); }
    const has = save.glow.includes(id); $('cGlowBuy').classList.toggle('hidden', has); $('cGlow').classList.toggle('hidden', !has);
    $('cGlowBuy').textContent = `FIT NEON  $${fmt(GLOW_PRICE)}`; $('cGlowBuy').classList.toggle('cant', save.money < GLOW_PRICE);
    $('cGlowBuy').onclick = buyNeon;
    for (const [el, key] of [['cRim', 'rim'], ['cKit', 'kit']]) for (const b of $(el).children) { b.classList.toggle('on', b.dataset.v === lk[key]); b.onclick = () => setCustom(key, b.dataset.v); }
    { const el = $('cTint'); el.innerHTML = ''; for (const [k, c] of Object.entries(TINTS)) { const b = document.createElement('button'); b.style.background = c; b.setAttribute('aria-label', k + ' tint'); b.dataset.v = k; b.classList.toggle('on', k === lk.tint); b.onclick = () => setCustom('tint', k); el.appendChild(b); } }
    sw($('cGlow'), GLOWS, lk.glow, 'glow');
    { const off = document.createElement('button'); off.textContent = '✕'; off.setAttribute('aria-label', 'Neon off'); off.classList.toggle('on', !lk.glow); off.onclick = () => setCustom('glow', ''); $('cGlow').appendChild(off); }
    for (const b of $('cWing').children) { b.classList.toggle('on', b.dataset.v === lk.wing); b.onclick = () => setCustom('wing', b.dataset.v); }
  }
  function setCustom(key, v) {
    const id = save.car, lk = lookOf(save, id);
    { const { tails, ...mine } = lk; save.custom[id] = { ...mine, [key]: v }; }
    writeSave(save); delete thumbs[id];
    useCar(id); garageShow();
  }

  // ---- settings (tabs) ----
  for (const b of document.querySelectorAll('.tabList button')) b.onclick = () => {
    for (const x of document.querySelectorAll('.tabList button')) x.classList.toggle('on', x === b);
    for (const t of document.querySelectorAll('section.tab')) t.classList.toggle('on', t.dataset.tab === b.dataset.tab);
  };
  function fillSettings() {
    for (const b of $('setQuality').children) b.classList.toggle('on', b.dataset.v === String(settings.quality));
    $('setEffects').checked = settings.effects; $('setAssist').checked = settings.assist;
    $('setSound').checked = settings.sound; $('setVolume').value = settings.volume; $('setMusic').checked = settings.music; $('setMusicVolume').value = settings.musicVolume; $('setView').value = settings.view;
    $('setTime').value = settings.time; $('setMinimap').checked = settings.minimap; $('setWeather').value = settings.weather; $('setTraffic').checked = settings.traffic;
    $('setScale').value = settings.scale; $('scaleVal').textContent = Math.round(settings.scale * 100) + '%';
    for (const [id, k] of [['setShadows', 'shadows'], ['setDistance', 'distance'], ['setSteering', 'steering']]) for (const b of $(id).children) b.classList.toggle('on', b.dataset.v === settings[k]);
    $('setAutoGas').checked = settings.autoGas; $('setVibrate').checked = settings.vibrate; $('setShake').checked = settings.shake; $('setDamage').value = settings.damage;
    $('setFps').value = String(settings.fps); $('setShowFps').checked = settings.showFps;
    $('qualityNote').textContent = `Now running: ${QUALITY_NAMES[wantQ]} graphics${post ? ' with camera effects' : ''}. Quality and shadows change after a reload. Browsers always use V-Sync.`;
  }
  const saveSet = () => saveSettings(settings);
  // (no pop-up boxes: some pages, like the Claude artifact, block them; a button in the panel reloads instead)
  for (const b of $('setQuality').children) b.onclick = () => {
    settings.quality = b.dataset.v === 'auto' ? 'auto' : Number(b.dataset.v); saveSet(); fillSettings(); $('btnReload').classList.remove('hidden');
  };
  for (const b of $('setShadows').children) b.onclick = () => { settings.shadows = b.dataset.v; saveSet(); fillSettings(); $('btnReload').classList.remove('hidden'); };
  for (const b of $('setDistance').children) b.onclick = () => { settings.distance = b.dataset.v; saveSet(); fillSettings(); };
  for (const b of $('setSteering').children) b.onclick = () => { settings.steering = b.dataset.v; saveSet(); fillSettings(); useSteering(); if (lesson) showLesson(); };
  $('setAutoGas').onchange = e => { settings.autoGas = e.target.checked; saveSet(); useSteering(); if (lesson) showLesson(); };
  $('setVibrate').onchange = e => { settings.vibrate = e.target.checked; saveSet(); buzz(60); };
  $('setShake').onchange = e => { settings.shake = e.target.checked; saveSet(); };
  /** makes every setting that works without a reload take effect (after RESET) */
  function applySettings() {
    useSteering(); if (post) post.enabled = settings.effects; spec.assist = settings.assist ? 1 : 0;
    audio.enabled = settings.sound; audio.volume = settings.volume; audio.musicOn = settings.music; audio.musicVolume = settings.musicVolume;
    setWeather(weather, settings.weather); showWeather(); if (G.state === 'driving' && MODES[settings.time] != null) hour = MODES[settings.time]; skyNow = applySky();
    if (!events.run) traffic.setActive(settings.traffic, car.x, car.z);
    $('minimap').classList.toggle('hidden', !settings.minimap); $('fps').classList.toggle('hidden', !settings.showFps); renderer.setPixelRatio(pixelRatio()); resize();
  }
  $('btnReload').onclick = () => location.reload();
  $('setEffects').onchange = e => { settings.effects = e.target.checked; saveSet(); if (post) post.enabled = settings.effects; else if (settings.effects && quality >= 1) $('btnReload').classList.remove('hidden'); };
  $('setAssist').onchange = e => { settings.assist = e.target.checked; spec.assist = settings.assist ? 1 : 0; saveSet(); };
  $('setSound').onchange = e => { settings.sound = e.target.checked; audio.enabled = settings.sound; saveSet(); };
  $('setVolume').oninput = e => { settings.volume = Number(e.target.value); audio.volume = settings.volume; saveSet(); };
  $('setMusic').onchange = e => { settings.music = e.target.checked; audio.musicOn = settings.music; saveSet(); };
  $('setMusicVolume').oninput = e => { settings.musicVolume = Number(e.target.value); audio.musicVolume = settings.musicVolume; saveSet(); };
  $('btnSong').onclick = () => audio.nextSong();
  $('setView').onchange = e => { settings.view = e.target.value; saveSet(); };
  $('setTime').onchange = e => { settings.time = e.target.value; saveSet(); if (G.state === 'driving' && MODES[settings.time] != null) { hour = MODES[settings.time]; skyNow = applySky(); } };
  $('setWeather').onchange = e => { settings.weather = e.target.value; saveSet(); setWeather(weather, settings.weather); showWeather(); skyNow = applySky(); };
  $('setTraffic').onchange = e => { settings.traffic = e.target.checked; saveSet(); if (!events.run) traffic.setActive(settings.traffic, car.x, car.z); };
  /** passes the weather on to the rain you see and hear */
  function showWeather() { rain.amount = weather.rain; audio.rain = weather.rain; }
  $('setMinimap').onchange = e => { settings.minimap = e.target.checked; saveSet(); $('minimap').classList.toggle('hidden', !settings.minimap); };
  $('setScale').oninput = e => { settings.scale = Number(e.target.value); $('scaleVal').textContent = Math.round(settings.scale * 100) + '%'; saveSet(); renderer.setPixelRatio(pixelRatio()); resize(); };
  $('setDamage').onchange = e => { settings.damage = e.target.value; saveSet(); if (settings.damage === 'off') mend(); car.power = powerLeft(damage, settings.damage); };
  $('setFps').onchange = e => { settings.fps = Number(e.target.value); saveSet(); };
  $('setShowFps').onchange = e => { settings.showFps = e.target.checked; saveSet(); $('fps').classList.toggle('hidden', !settings.showFps); };
  $('fps').classList.toggle('hidden', !settings.showFps);
  $('minimap').classList.toggle('hidden', !settings.minimap);

  // (only when driving: an open settings panel stays open)
  addEventListener('blur', () => { if (!paused) setPaused(true); });
  document.addEventListener('visibilitychange', () => { audio.away = document.hidden; if (document.hidden && !paused) setPaused(true); });
  addEventListener('pointerdown', () => { if (audio.state !== 'off') audio.start(); });   // phones may stop the sound after a call
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    if (post) post.resize();
  }
  addEventListener('resize', resize);
  if (screen.orientation) screen.orientation.addEventListener?.('change', () => setTimeout(resize, 200));

  // ---- HUD: round rev gauge, speed, gear, money, drift score, challenge ----
  const gc = $('gaugeCanvas'), gctx = gc.getContext('2d');
  let gaugeKey = '', dialKey = ''; const dial = document.createElement('canvas');
  function drawGauge() {
    const size = gc.clientWidth || 180, dpr = Math.min(2, devicePixelRatio || 1);
    if (gc.width !== Math.round(size * dpr)) { gc.width = gc.height = Math.round(size * dpr); gaugeKey = ''; }
    const red = spec.engine.redline, rpm = Math.min(car.rpm, red * 1.02);
    const key = Math.round(rpm / 60) + '|' + red + '|' + gc.width; if (key === gaugeKey) return; gaugeKey = key;
    const S = gc.width, c = S / 2, R = S * 0.44, maxK = Math.ceil(red / 1000) + 1, a0 = Math.PI * 0.72, a1 = Math.PI * 2.28, ang = v => a0 + (a1 - a0) * v / (maxK * 1000);
    if (dialKey !== red + '|' + S) {   // the dial itself is painted once, not in every frame
      dialKey = red + '|' + S; dial.width = dial.height = S; const g = dial.getContext('2d');
      g.lineCap = 'round';
      g.lineWidth = S * 0.035; g.strokeStyle = 'rgba(10,8,20,0.55)'; g.beginPath(); g.arc(c, c, R, a0, a1); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = S * 0.012; g.beginPath(); g.arc(c, c, R + S * 0.02, a0, ang(red * 0.85)); g.stroke();
      g.strokeStyle = '#ff2b3a'; g.lineWidth = S * 0.04; g.beginPath(); g.arc(c, c, R, ang(red * 0.85), ang(maxK * 1000)); g.stroke();
      g.font = `italic 800 ${S * 0.085}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let k = 0; k <= maxK; k++) {
        const a = ang(k * 1000), hot = k * 1000 >= red * 0.85;
        g.strokeStyle = hot ? '#ff2b3a' : '#fff'; g.lineWidth = S * 0.012;
        g.beginPath(); g.moveTo(c + Math.cos(a) * (R - S * 0.03), c + Math.sin(a) * (R - S * 0.03)); g.lineTo(c + Math.cos(a) * (R + S * 0.03), c + Math.sin(a) * (R + S * 0.03)); g.stroke();
        g.fillStyle = hot ? '#ff4a55' : '#fff';
        g.fillText(String(k), c + Math.cos(a) * (R - S * 0.11), c + Math.sin(a) * (R - S * 0.11));
      }
    }
    const g = gctx; g.clearRect(0, 0, S, S); g.drawImage(dial, 0, 0); g.lineCap = 'round';
    // the sweep: a glowing arc up to the current revs
    const grd = g.createLinearGradient(0, S, S, 0); grd.addColorStop(0, '#20d8ff'); grd.addColorStop(0.7, '#ff3fa4'); grd.addColorStop(1, '#ff2b3a');
    g.strokeStyle = grd; g.globalAlpha = 0.3; g.lineWidth = S * 0.06; g.beginPath(); g.arc(c, c, R, a0, ang(rpm)); g.stroke(); g.globalAlpha = 1; g.lineWidth = S * 0.03;
    g.beginPath(); g.arc(c, c, R, a0, ang(rpm)); g.stroke();
  }
  const elSpeed = $('speed'), elGear = $('gear'), elDrift = $('drift'), elPts = $('driftPts'), elMult = $('driftMult');
  const elClock = $('clock'), elMoney = $('money'), elChT = $('chTarget'), elChC = $('chCurrent');
  function hudMoney() { elMoney.textContent = fmt(save.money); }
  function hudChallenge() { elChT.textContent = fmt(challengeAt(save.challenge).target); }
  function hudNitro() { const has = !!spec.nitro, el = $('nos'); el.classList.toggle('hidden', !has); $('tNitro').classList.toggle('hidden', !has); if (has) { el.firstChild.style.transform = `scaleX(${car.nos.toFixed(3)})`; el.classList.toggle('on', car.boosting); } }
  // the word over the score grows with the chain, and jumps when the multiplier goes up
  const WORDS = [[30000, 'LEGENDARY!'], [15000, 'INSANE!'], [7000, 'AWESOME!'], [3000, 'GREAT!'], [1000, 'NICE!'], [0, 'DRIFT!']];
  let wordNow = '', multNow = 1; const elWord = elDrift.firstElementChild;
  function driftWord() {
    const w = WORDS.find(([p]) => drift.points >= p)[1], up = drift.mult > multNow, bigger = w !== wordNow; multNow = drift.mult; if (!up && !bigger) return;
    wordNow = w; elWord.textContent = w; elDrift.dataset.heat = WORDS.length - 1 - WORDS.findIndex(q => q[1] === w); elDrift.classList.remove('pop'); void elDrift.offsetWidth; elDrift.classList.add('pop');
    if (up) { buzz(25); audio.beep(420 + drift.mult * 110, 0.1); }
  }
  let hudT = 0;
  function hud(dt) {
    drawGauge();
    hudT -= dt; if (hudT > 0) return; hudT = 0.05;
    hudNitro();
    $('rush').style.opacity = quality < 1 && settings.effects ? Math.min(0.55, Math.max(0, (car.speed - 28) / 40) + (car.boosting ? 0.3 : 0)).toFixed(2) : 0;
    elSpeed.textContent = Math.round(kmh(car));
    elGear.textContent = car.reversing ? 'R' : car.speed < 0.3 && car.throttle < 0.05 ? 'N' : String(car.gear);
    elDrift.classList.toggle('hidden', !drift.active);
    if (drift.active) { driftWord(); elPts.textContent = '+' + fmt(drift.points); elMult.textContent = 'x' + drift.mult; }
    elChC.textContent = fmt(drift.points);
    elClock.textContent = `${clockText(hour)} · ${WEATHER_NAMES[weather.kind]}`;
  }

  // ---- drift score and money ----
  const drift = createDrift();
  let bankedNow = 0;
  const earn = n => { save.money += n; save.earned += n; };
  function driftEvents(ev) {
    bankedNow = 0;
    if (!ev) return;
    if (ev.type === 'crashed' && ev.points > 50) note(`CRASHED  −${fmt(ev.points)}`, 'bad');
    if (ev.type === 'banked' && ev.points > 0) {
      bankedNow = ev.points;
      goal('points', ev.points); goal('chain', ev.points);
      earn(ev.coins); save.total += ev.points; save.best = Math.max(save.best, ev.points);
      const ch = challengeAt(save.challenge);
      if (ev.points >= ch.target) { earn(ch.reward); save.challenge++; note(`CHALLENGE COMPLETE  +$${fmt(ch.reward)}`, 'gold'); hudChallenge(); }
      else note(`+${fmt(ev.points)}  ·  +$${fmt(ev.coins)}`, 'good');
      writeSave(save); hudMoney();
    }
  }

  // ---- traffic: horns, crashes and near misses ----
  /** a daily goal moves on: goal('near', 1), goal('speed', 142) ... */
  function goal(id, n) {
    const list = progressDay(save, id, n); if (!list.length) return;
    for (const r of list) { feed(`GOAL DONE: ${goalText(r.goal)}  +$${fmt(r.coins)}`); if (r.bonus) feed(`ALL 3 GOALS TODAY!  +$${fmt(r.bonus)}` + (r.streak > 1 ? `  ·  ${r.streak} days in a row` : '')); }
    writeSave(save); hudMoney(); goalCount(); audio.beep(880); setTimeout(() => audio.beep(1175), 130); setTimeout(() => audio.beep(1568), 260); buzz(40);
  }
  function goalCount() { openDay(save, dayOf(new Date())); const n = goalsFor(save.daily.day).filter((q, k) => save.daily.n[k] >= q.target).length; $('goalCount').textContent = $('goalCount2').textContent = `${n}/3`; }
  // bigger news waits its turn, so two messages never cover each other
  const news = []; let newsOn = false;
  function feed(t) { news.push(t); if (!newsOn) nextNews(); }
  function nextNews() { const t = news.shift(), el = $('news'); newsOn = !!t; el.classList.toggle('hidden', !t); if (!t) return; el.textContent = t; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); setTimeout(nextNews, 2600); }

  // ---- drift zones, speed cameras and lucky cats ----
  let spotHold = 0, spotKey = '', kmRun = 0, topRun = 0;
  const starText = n => '★'.repeat(n) + `<s>${'★'.repeat(3 - n)}</s>`;
  function showSpot(spot, value, right, cls = '') {
    const el = $('spotCard'); el.classList.toggle('hidden', !spot); $('viewName').classList.toggle('hidden', !!spot); if (!spot) { spotKey = ''; return; }
    const v = Math.round(value), key = spot.id + v + right + cls; if (key === spotKey) return; spotKey = key;
    el.className = spot.kind + ' ' + cls; $('spName').textContent = spot.name; $('spStars').innerHTML = starText(spotStars(spot, v)); $('spValue').textContent = spot.kind === 'cam' ? `${v} km/h` : fmt(v); $('spRight').textContent = right;
  }
  const unit = (spot, v) => spot.kind === 'cam' ? `${v} km/h` : fmt(v);
  function spotDone(spot, value) {
    const r = recordSpot(save, spot, value), next = spot.stars[r.stars]; spotHold = 3.2;
    showSpot(spot, value, r.coins ? `+$${fmt(r.coins)}` : r.best ? 'NEW BEST' : next ? `★ at ${unit(spot, next)}` : `Best ${unit(spot, save.spots[spot.id])}`, 'done');
    if (r.fresh) { audio.beep(660); setTimeout(() => audio.beep(990), 120); buzz(35); }
    if (r.stars) goal(spot.kind, 1); writeSave(save); hudMoney();
  }
  function streetEvents(dt) {
    spotHold = Math.max(0, spotHold - dt);
    for (const e of updateStreets(streets, car, drift, car.impact > CRASH, save.cats, dt)) {
      if (e.type === 'enter') { spotHold = 0; audio.beep(520, 0.09); }
      if (e.type === 'lost') note('ZONE SCORE LOST', 'bad');
      if (e.type === 'zone') { if (e.value >= 50) spotDone(e.spot, e.value); else showSpot(null); }
      if (e.type === 'cam') { $('snap').classList.remove('on'); void $('snap').offsetWidth; $('snap').classList.add('on'); audio.beep(1900, 0.05); spotDone(e.spot, e.value); }
      if (e.type === 'cat') { const r = takeCat(save, e.id); if (r) { feed(r.all ? `ALL ${CATS.length} LUCKY CATS!  +$${fmt(r.coins)}` : `LUCKY CAT ${r.found}/${CATS.length}  +$${fmt(r.coins)}`); writeSave(save); hudMoney(); buzz(30); for (const [k, f] of [1047, 1319, 1568].entries()) setTimeout(() => audio.beep(f, 0.12), k * 90); } }
    }
    const z = streets.zone;
    if (z && !lesson) { const next = z.stars.find(s => s > streets.points); showSpot(z, streets.points, (z.limit ? `${Math.ceil(z.limit - streets.time)} s  ·  ` : '') + (next ? `★ at ${fmt(next)}` : 'MAX')); }
    else if (spotHold === 0 && spotKey) showSpot(null);
  }
  /** driving itself counts for the daily goals: distance and top speed, looked at now and then */
  function driveGoals(dt) { kmRun += car.speed * dt / 1000; topRun = Math.max(topRun, Math.floor(kmh(car))); if (kmRun < 0.1) return; goal('km', kmRun); goal('speed', topRun); kmRun = topRun = 0; }
  function fillGoals() {
    goalCount(); const d = save.daily, qs = goalsFor(d.day), streak = d.streak;
    $('goalList').innerHTML = qs.map((q, k) => { const n = Math.min(d.n[k], q.target), done = n >= q.target; return `<div class="goal${done ? ' done' : ''}"><b>${goalText(q)}</b><em>${done ? 'DONE' : `$${fmt(GOAL_PAY)}`}</em><i><u style="width:${(100 * n / q.target).toFixed(1)}%"></u></i><small>${fmt(Math.floor(n))} / ${fmt(q.target)}${q.id === 'near' && !settings.traffic ? ' · turn Traffic on in Settings' : ''}</small></div>`; }).join('');
    const all = qs.every((q, k) => d.n[k] >= q.target);
    $('goalBonus').textContent = all ? `All done! New goals tomorrow. ${streak} day${streak === 1 ? '' : 's'} in a row.` : `All three today: +$${fmt(allPay(streak + 1))} bonus` + (streak ? ` · ${streak} day${streak === 1 ? '' : 's'} in a row` : '');
    const row = s => `<div class="spot ${s.kind}"><b>${s.name}</b><span class="stars">${starText(spotStars(s, save.spots[s.id]))}</span><small>${save.spots[s.id] ? 'Best ' + unit(s, save.spots[s.id]) : 'Not tried yet'}</small></div>`;
    $('spotList').innerHTML = `<h3>Drift zones</h3>${ZONES.map(row).join('')}<h3>Speed cameras</h3>${CAMS.map(row).join('')}`;
    $('goalStars').textContent = `★ ${streetStars(save)}/${STREET_STARS}`; $('goalCats').textContent = `Lucky cats ${save.cats.length}/${CATS.length}`;
  }

  const NEAR_COINS = 50, NEAR_POINTS = 400;
  function trafficEvents(list) {
    for (const e of list) {
      if (e.type === 'horn') audio.horn(Math.hypot(e.x - car.x, e.z - car.z));
      if (e.type === 'near') {
        const k = nearMiss(streets), x = k > 1 ? ` x${k}` : ''; if (k > 1) audio.beep(500 + k * 120, 0.08); goal('near', 1);
        if (drift.active) { drift.points += NEAR_POINTS * drift.mult * k; note(`NEAR MISS${x}  +${fmt(NEAR_POINTS * drift.mult * k)}`, 'good'); }
        else { earn(NEAR_COINS * k); writeSave(save); hudMoney(); note(`NEAR MISS${x}  +$${NEAR_COINS * k}`, 'good'); }
      }
    }
  }
  /** dots on the minimap: event starts (or the next checkpoint) and the cars around you */
  function mapMarks() {
    const run = events.run, m = [];
    if (run) { const g = run.ev.gates[run.next]; if (g) m.push({ x: g.x, z: g.z, colour: '#ffcf3a', big: true, edge: true }); }
    else {
      for (const z of ZONES) { const p = z.pts[z.pts.length >> 1]; m.push({ x: p.x, z: p.z, colour: ZONE_COLOUR, big: true }); }
      for (const c of CAMS) m.push({ x: c.x, z: c.z, colour: CAM_COLOUR, big: true });
      for (const c of CATS) if (!save.cats.includes(c.id) && Math.hypot(c.x - car.x, c.z - car.z) < 90) m.push({ x: c.x, z: c.z, colour: CAT_COLOUR, near: true });
      for (const ev of EVENTS) m.push({ x: ev.start.x, z: ev.start.z, colour: KIND_COLOUR[ev.kind], big: true });
    }
    if (!run && settings.damage !== 'off') for (const r of REPAIRS) m.push({ x: r.x, z: r.z, colour: '#2be07a', big: true });
    if (events.race) for (const c of events.race.cars) m.push({ x: c.x, z: c.z, colour: '#ff4a5a', big: true });
    if (traffic.active) for (const c of traffic.cars) if (c.mode !== 'none') m.push({ x: c.x, z: c.z, colour: '#ffffff' });
    return m;
  }

  /** the nearest car that moves: you hear its engine pass by */
  function hearOthers() {
    let best = null, bd = 45;
    for (const list of [traffic.active ? traffic.cars : [], events.race ? events.race.cars : []]) for (const o of list) {
      if (o.mode === 'none' || o.mode === 'hit') continue; const d = Math.hypot(o.x - car.x, o.z - car.z); if (d < bd) { bd = d; best = o; }
    }
    if (!best) { audio.pass(null); return; }
    const dx = (best.x - car.x) / (bd || 1), dz = (best.z - car.z) / (bd || 1);
    audio.pass({ d: bd, side: -(dx * Math.cos(car.yaw) - dz * Math.sin(car.yaw)), v: Math.hypot(best.vx, best.vz), closing: (car.vx - best.vx) * dx + (car.vz - best.vz) * dz });
  }

  // ---- photo mode ----
  let afterFrame = null;
  const photo = createPhoto({ canvas, camera, city, car: () => car, grab: fn => { afterFrame = fn; }, say: toast, close: () => { $('hud').classList.remove('hidden'); if (coarse) $('touch').classList.remove('hidden'); cams.view = cams.view; show('pause', true); } });
  $('btnPhoto').onclick = () => { show('pause', false); $('hud').classList.add('hidden'); $('touch').classList.add('hidden'); if (model.interior) model.interior.visible = false; photo.open(); };

  // ---- the loop ----
  G.autoScale = () => smooth.scale;
  let last = performance.now(), time = 0, lightClock = 0, fpsN = 0, fpsT = 0, skyT = 0, budget = 0, since = 0;
  G.fps = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    let dt = Math.max(0, (now - last) / 1000);
    last = now;
    // optional FPS limit: skip frames until enough time has passed
    // (what is left over counts towards the next frame, so 60 really is 60 on a 75 or 144 Hz screen)
    if (settings.fps) { const each = 1 / settings.fps; budget += dt; since += dt; if (budget < each - 0.002) return; budget = Math.max(0, Math.min(each, budget - each)); dt = since; since = 0; }
    if (smooth.feed(dt, settings.quality === 'auto' && settings.fps !== 30 && G.state === 'driving' && !paused)) { renderer.setPixelRatio(pixelRatio()); resize(); }
    input.poll();
    fpsN++; fpsT += dt; if (fpsT > 1) { G.fps = fpsN / fpsT; fpsN = 0; fpsT = 0; if (settings.showFps) $('fps').textContent = `${Math.round(G.fps)} FPS · ${QUALITY_NAMES[wantQ]} · ${canvas.width}×${canvas.height} · ${gpuName}`; }
    dt = Math.min(0.1, dt);
    if (slow > 0 && G.state === 'driving' && !paused) { slow -= dt; dt *= 0.35; }
    time += dt;
    const running = G.state === 'driving' && !paused;
    if (running) {
      const held = events.run && events.run.phase === 'countdown';   // the car waits for GO
      const inp = held ? { handbrake: false } : window.__DC_INPUT || input.read();
      const gearWas = car.gear;
      updateVehicle(car, inp, dt, world);
      if (car.gear > gearWas && car.throttle > 0.6) { model.flame(); audio.shift(1); }
      lightClock += dt;
      trafficEvents(traffic.update(dt, lightClock, car, world.wetGrip));
      peds.update(dt, car);
      const wx = updateWeather(weather, dt); showWeather();
      if (wx === 'lightning') skyT = 0; if (wx === 'thunder') audio.thunder();
      if (weather.flash > 0) skyT = 0;
      if (car.hit) crash(car.hit);
      if (damage.total > 0.45 && settings.damage === 'full') tyres.engineSmoke(car, dt, (damage.total - 0.45) / 0.55);
      if (damage.total > 0 && atRepair(car) && mend()) { note('REPAIRED', 'good'); audio.beep(660); setTimeout(() => audio.beep(990), 120); }
      repairs3d.update(car, time);
      hearOthers();
      model.update(car, dt);
      for (const r of rivalCars) r.model.update(r.car, dt);
      if (car.boosting) model.flame();
      cams.update(car, dt);
      tyres.update(car, dt, world, skyNow.day, renderer.domElement.height);
      driftEvents(updateDrift(drift, car, dt));
      if (lesson && !events.run && updateLesson(lesson, car, drift, bankedNow, dt)) { audio.beep(990); buzz(30); if (lesson.done) endLesson(true); else showLesson(); }
      if (!events.run) streetEvents(dt); driveGoals(dt); streets3d.update(car, save.cats, time, skyNow.day);
      events.update(car, dt, bankedNow, drift.active ? drift.points : 0);
      sparks.update(car, dt, time);
      spray.update(car, dt, skyNow.night, weather.wet > 0.4 && world.gripAt(car.x, car.z) > 0.8);
      hour = advance(hour, dt, settings.time);
      skyT -= dt; if (skyT <= 0) { skyT = 0.25; skyNow = applySky(); }
      if (settings.minimap) minimap.draw(car, false, mapMarks());
      hud(dt);
    } else if (G.state === 'title') {
      // the title shot: low behind the car, front wheels turned into the slide, the lantern street running
      // away behind it (slowly swaying)
      const a = 0.1 + Math.sin(time * 0.15) * 0.1, X = TITLE_SPOT.x, Z = TITLE_SPOT.z;
      camera.position.set(X + Math.sin(a) * 6.2 + 0.9, 1.05, Z + Math.cos(a) * 6.2);
      camera.lookAt(X + 1.5, 1.7, Z - 4);
      if (camera.fov !== 52) { camera.fov = 52; camera.updateProjectionMatrix(); }
      model.update({ ...car, x: X, z: Z, yaw: TITLE_SPOT.yaw, y: 0, steer: -0.42, spec: car.spec }, 0);
      lightClock += dt; traffic.update(dt, lightClock, null);
    }
    if (photo.on) photo.update();
    sky.uniforms.uTime.value = time;
    lampLights.update(car, lampsNow); groundShadows.update(car, G.state !== 'garage');
    world3d.updateSignals(lightClock);
    if (G.state !== 'garage') { const inCar = mirrors && G.state === 'driving' && cams.view === 'cockpit' && !photo.on; near.update(camera, inCar ? 120 : 60); mountain3d.update(camera); traffic3d.update(time, skyNow.night, near); streets3d.group.visible = repairs3d.group.visible = G.state === 'driving' && !events.run; if (inCar) mirrors.render(model, [model.root, rain.lines, spray.points, sparks.points]); peds3d.group.visible = events3d.group.visible = G.state === 'driving'; if (G.state === 'driving') { peds3d.update(weather.rain); events3d.update(events.run, time); } }
    outskirts3d.update(time, dt);
    if (G.state !== 'garage') rain.update(dt, camera.position, G.state === 'driving' ? car.vx : 0, G.state === 'driving' ? car.vz : 0, skyNow.night);
    sky.follow(model.root.position);
    audio.update(car, !running, cams.view === 'cockpit');
    if (G.state === 'garage') { garage.update(dt, innerWidth, innerHeight); renderer.setRenderTarget(null); renderer.render(garage.scene, garage.camera); }
    else {
      if (reflect) reflect.update([model.root, rain.lines, spray.points, sparks.points]);
      if (wet) { wet.wet = (0.35 + 0.55 * skyNow.night) * (0.35 + 0.65 * weather.wet);   // a dry road keeps only a faint sheen
        wet.render(); }
      sky.look.speed = G.state === 'driving' && !paused ? car.speed : 0;
      sky.look.lens = rain.on && G.state === 'driving' && G.cams.view !== 'cockpit';
      sky.look.dt = dt;
      sky.linear = !!(post && post.enabled);
      if (post && post.enabled) post.render(time, sky.look); else renderer.render(scene, camera);
      if (afterFrame) { const f = afterFrame; afterFrame = null; f(); }
    }
  }
  progress(1, 'Ready');
  $('loading').classList.remove('show');
  show('title', true);
  G.state = 'title';
  requestAnimationFrame(loop);
  // test hooks
  Object.assign(G, { streets, streets3d, goal, damage, crash, mend, near, photo, mirrors, repairs3d }); G.rivals = () => rivalCars; Object.defineProperty(G, 'lesson', { get: () => lesson }); G.input = input; G.events = events; G.audio = audio; G.lightClock = () => lightClock;
  G.action = action; G.resetCar = resetCar; G.setPaused = setPaused; G.minimap = minimap; G.drift = drift; G.useCar = useCar;
}

boot().catch(e => { console.error(e); G.errors.push(String(e && e.stack || e)); $('loadText').textContent = 'Sorry, this device could not start the game: ' + (e && e.message || e); });
