// DRIFT CITY: starts the game. Builds the renderer, the city, the sky and the car, then runs the loop:
// read controls -> car physics (fixed steps) -> move the 3D car -> camera -> sounds -> HUD -> draw.
import * as THREE from '../vendor/three.module.js';
import { CARS, STARTER } from './core/cars.js';
import { createVehicle, updateVehicle, collideCar, kmh } from './core/vehicle.js';
import { createWorld, resetSpot } from './core/world.js';
import { advance, skyAt, clockText, START_HOUR, MODES } from './core/time.js';
import { loadSettings, saveSettings, pickQuality, QUALITY_NAMES } from './core/settings.js';
import { createInput } from './core/input.js';
import { createAudio } from './core/audio.js';
import { makeTextures } from './world/textures.js';
import { buildCity } from './world/city3d.js';
import { buildOutskirts } from './world/outskirts3d.js';
import { createTyreFx } from './world/tyre-fx.js';
import { createMinimap } from './ui/minimap.js';
import { createSky } from './world/sky.js';
import { createPost } from './world/post.js';
import { buildCar, buildParked } from './vehicles/car-model.js';
import { createCameras } from './camera/cameras.js';

const $ = id => document.getElementById(id);
const settings = loadSettings();
const quality = settings.quality === 'auto' ? pickQuality() : settings.quality;
const coarse = matchMedia('(pointer: coarse)').matches;
if (coarse) document.body.classList.add('touch');

const G = window.__DC = { state: 'loading', quality, settings, errors: [] };
addEventListener('error', e => G.errors.push(String(e.message || e)));

function progress(p, text) { $('loadBar').style.width = Math.round(p * 100) + '%'; if (text) $('loadText').textContent = text; }
const frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

async function boot() {
  // ---- renderer ----
  const canvas = $('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality >= 1, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, [1, 1.5, 2][quality]));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = quality >= 1; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 3500);
  G.renderer = renderer;

  progress(0.1, 'Planning the streets…'); await frame();
  const city = createWorld(7);
  progress(0.25, 'Painting the buildings…'); await frame();
  const T = makeTextures(quality);
  progress(0.4, 'Building the city…'); await frame();
  const sky = createSky(scene, renderer, quality);
  const world3d = buildCity(scene, city, T, quality);
  progress(0.55, 'Paving the ring road and the harbour…'); await frame();
  const outskirts3d = buildOutskirts(scene, city, T, quality);
  progress(0.65, 'Parking the cars…'); await frame();
  const spec = { ...CARS[STARTER], assist: settings.assist ? 1 : 0 };
  buildParked(scene, spec, city.parked, quality);
  progress(0.8, 'Preparing your car…'); await frame();
  const model = buildCar(spec, { quality, headlights: true });
  scene.add(model.root);
  const car = createVehicle(spec, city.spawn);
  const world = { heightAt: city.heightAt, gripAt: city.gripAt, collide: c => collideCar(c, city.nearby) };
  const tyres = createTyreFx(scene, T, quality);
  const minimap = createMinimap($('minimap'), city);
  let hour = MODES[settings.time] ?? START_HOUR;
  const applySky = () => {
    const s = skyAt(hour); sky.set(s);
    world3d.setNight(s.lamps); outskirts3d.setNight(s.lamps); model.setNight(s.lamps);
    renderer.toneMappingExposure = s.exposure;
    return s;
  };
  let skyNow = applySky();
  const cams = createCameras(camera, model, city);
  cams.view = settings.view;
  let post = null;
  if (quality >= 1 && settings.effects) post = createPost(renderer, scene, camera, quality);
  progress(0.95, 'Warming up the engine…'); await frame();
  renderer.compile(scene, camera);
  model.update(car, 0);
  Object.assign(G, { car, model, cams, city, scene, camera, world3d, tyres, sky });
  // (a getter and setter must be defined, not copied: Object.assign would copy the hour once)
  Object.defineProperty(G, 'hour', { get: () => hour, set: h => { hour = h; skyNow = applySky(); } });

  // ---- sound, controls ----
  const audio = createAudio(); audio.enabled = settings.sound; audio.volume = settings.volume;
  const input = createInput(action);
  input.bindHold($('tLeft'), 'left'); input.bindHold($('tRight'), 'right');
  input.bindHold($('tGas'), 'gas'); input.bindHold($('tBrake'), 'brake'); input.bindHold($('tHand'), 'hand');
  input.bindTap($('tCam'), 'camera'); input.bindTap($('tReset'), 'reset'); input.bindTap($('tPause'), 'pause'); input.bindTap($('tMap'), 'map');

  let paused = false, menuFrom = null;
  const show = (id, on) => $(id).classList.toggle('show', on);
  function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 1600); }
  function setViewLabel() { $('viewName').textContent = cams.view === 'chase' ? 'CHASE VIEW' : 'COCKPIT VIEW'; }
  function resetCar() {
    const s = resetSpot(city, car.x, car.z, car.yaw);
    tyres.clear();
    Object.assign(car, { x: s.x, z: s.z, yaw: s.yaw, vx: 0, vz: 0, r: 0, steer: 0, steerIn: 0, gear: 1, reversing: false, pitch: 0, roll: 0, pitchV: 0, rollV: 0, rearSlide: 0, acc: 0 });
    car.y = city.heightAt(s.x, s.z);
    cams.snap(); toast('Car reset');
  }
  function setPaused(p) {
    if (G.state !== 'driving') return;
    paused = p; input.clear();
    show('pause', p); show('settings', false); show('how', false); show('mapScreen', false);
  }
  function openMap() {
    if (G.state !== 'driving') return;
    paused = true; input.clear();
    show('pause', false); show('mapScreen', true);
    minimap.drawFull($('mapBig'), car);
  }
  function action(a) {
    if (a === 'map') { if ($('mapScreen').classList.contains('show')) setPaused(false); else openMap(); return; }
    if (a === 'pause') {
      if ($('mapScreen').classList.contains('show')) { setPaused(false); return; }
      if ($('settings').classList.contains('show') || $('how').classList.contains('show')) { closePanel(); return; }
      if (G.state === 'driving') setPaused(!paused);
      return;
    }
    if (G.state !== 'driving' || paused) return;
    if (a === 'camera') { cams.next(); setViewLabel(); }
    if (a === 'reset') resetCar();
  }
  function openPanel(id, from) { menuFrom = from; show(from, false); show(id, true); if (id === 'settings') fillSettings(); }
  function closePanel() { show('settings', false); show('how', false); show(menuFrom || 'title', true); }

  // ---- menus ----
  function goLandscape() {
    if (!coarse) return;
    const el = document.documentElement;
    try { const req = el.requestFullscreen || el.webkitRequestFullscreen; if (req && !document.fullscreenElement) { const p = req.call(el, { navigationUI: 'hide' }); if (p && p.then) p.then(lock, () => {}); else lock(); } else lock(); } catch (e) { /* not allowed */ }
    function lock() { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* not supported */ } }
  }
  $('btnDrive').onclick = () => {
    goLandscape(); audio.start();
    show('title', false); $('hud').classList.remove('hidden');
    if (coarse) $('touch').classList.remove('hidden');
    G.state = 'driving'; paused = false; cams.snap(); setViewLabel();
    setTimeout(() => $('hint').style.opacity = '0', 9000);
  };
  $('btnResume').onclick = () => setPaused(false);
  $('btnMap').onclick = openMap; $('btnMapBack').onclick = () => setPaused(false);
  $('btnReset').onclick = () => { setPaused(false); resetCar(); };
  $('btnView').onclick = () => { cams.next(); setViewLabel(); setPaused(false); };
  $('btnHowTitle').onclick = () => openPanel('how', 'title');
  $('btnHowPause').onclick = () => openPanel('how', 'pause');
  $('btnSettingsTitle').onclick = () => openPanel('settings', 'title');
  $('btnSettingsPause').onclick = () => openPanel('settings', 'pause');
  $('btnHowBack').onclick = closePanel; $('btnSettingsBack').onclick = closePanel;

  function fillSettings() {
    $('setQuality').value = String(settings.quality); $('setEffects').checked = settings.effects; $('setAssist').checked = settings.assist;
    $('setSound').checked = settings.sound; $('setVolume').value = settings.volume; $('setView').value = settings.view;
    $('setTime').value = settings.time; $('setMinimap').checked = settings.minimap;
    $('qualityNote').textContent = `Now running: ${QUALITY_NAMES[quality]} graphics${post ? ' with camera effects' : ''}. Graphics and effects changes apply after the page reloads.`;
  }
  const save = () => saveSettings(settings);
  // (no pop-up: some pages, like the Claude artifact, block confirm boxes) a button in the panel reloads instead
  $('setQuality').onchange = e => { const v = e.target.value; settings.quality = v === 'auto' ? 'auto' : Number(v); save(); $('btnReload').classList.remove('hidden'); };
  $('btnReload').onclick = () => location.reload();
  $('setEffects').onchange = e => { settings.effects = e.target.checked; save(); if (post) post.enabled = settings.effects; else if (settings.effects && quality >= 1) $('btnReload').classList.remove('hidden'); };
  $('setAssist').onchange = e => { settings.assist = e.target.checked; spec.assist = settings.assist ? 1 : 0; save(); };
  $('setSound').onchange = e => { settings.sound = e.target.checked; audio.enabled = settings.sound; save(); };
  $('setVolume').oninput = e => { settings.volume = Number(e.target.value); audio.volume = settings.volume; save(); };
  $('setView').onchange = e => { settings.view = e.target.value; save(); };
  $('setTime').onchange = e => { settings.time = e.target.value; save(); if (MODES[settings.time] != null) { hour = MODES[settings.time]; skyNow = applySky(); } };
  $('setMinimap').onchange = e => { settings.minimap = e.target.checked; save(); $('minimap').classList.toggle('hidden', !settings.minimap); };

  addEventListener('blur', () => setPaused(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    if (post) post.resize();
  }
  addEventListener('resize', resize);
  if (screen.orientation) screen.orientation.addEventListener?.('change', () => setTimeout(resize, 200));

  // ---- HUD ----
  const elSpeed = $('speed'), elGear = $('gear'), elRpm = $('rpmBar').firstElementChild, elDrift = $('drift'), elDriftN = elDrift.firstElementChild;
  let hudT = 0;
  function hud(dt) {
    hudT -= dt; if (hudT > 0) return; hudT = 0.05;
    elSpeed.textContent = Math.round(kmh(car));
    elGear.textContent = car.reversing ? 'R' : car.speed < 0.3 && car.throttle < 0.05 ? 'N' : String(car.gear);
    elRpm.style.width = Math.min(100, car.rpm / spec.engine.redline * 100).toFixed(1) + '%';
    const ang = Math.abs(car.slip) * 57.3, drifting = ang > 12 && car.speed > 6 && car.forward > 0;
    elDrift.classList.toggle('hidden', !drifting);
    if (drifting) elDriftN.textContent = Math.round(ang) + '°';
    elClock.textContent = clockText(hour);
  }
  const elClock = $('clock');
  $('minimap').classList.toggle('hidden', !settings.minimap);

  // ---- the loop ----
  let last = performance.now(), time = 0, orbit = 0, fpsN = 0, fpsT = 0, skyT = 0;
  G.fps = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
    fpsN++; fpsT += dt; if (fpsT > 1) { G.fps = fpsN / fpsT; fpsN = 0; fpsT = 0; }
    const running = G.state === 'driving' && !paused;
    if (running) {
      time += dt;
      const inp = window.__DC_INPUT || input.read();
      updateVehicle(car, inp, dt, world);
      model.update(car, dt);
      cams.update(car, dt);
      tyres.update(car, dt, world, skyNow.day, renderer.domElement.height);
      // the clock (in a fixed time mode it stays put); the sky is re-applied a few times a second
      hour = advance(hour, dt, settings.time);
      skyT -= dt; if (skyT <= 0) { skyT = 0.25; skyNow = applySky(); }
      if (settings.minimap) minimap.draw(car);
      hud(dt);
    } else if (G.state === 'title') {
      // the title screen: the camera circles slowly round the parked car
      orbit += dt * 0.12; time += dt;
      const r = 7.5;
      camera.position.set(car.x + Math.sin(orbit + 2.2) * r, 1.9, car.z + Math.cos(orbit + 2.2) * r);
      camera.lookAt(car.x, 0.7, car.z);
      if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
      model.update(car, 0);
    }
    world3d.updateSignals(time);
    sky.follow(model.root.position);
    audio.update(car, !running, cams.view === 'cockpit');
    if (post && post.enabled) post.render(time, sky.look); else renderer.render(scene, camera);
  }
  progress(1, 'Ready');
  $('loading').classList.remove('show');
  show('title', true);
  G.state = 'title';
  requestAnimationFrame(loop);
  // test hooks
  G.action = action; G.resetCar = resetCar; G.setPaused = setPaused; G.minimap = minimap;
}

boot().catch(e => { console.error(e); G.errors.push(String(e && e.stack || e)); $('loadText').textContent = 'Sorry, this device could not start the game: ' + (e && e.message || e); });
