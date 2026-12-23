// DRIFT CITY: starts the game. Builds the renderer, the world, the sky and your car, then runs the loop:
// read controls -> car physics (fixed steps) -> move the 3D car -> camera -> drift score -> sounds -> HUD -> draw.
// Screens: title (menu), driving (HUD), pause, garage (buy and choose cars), customize (paint, rims, wing),
// settings (tabs), how to drift, credits, full map.
import * as THREE from '../vendor/three.module.js';
import { CARS, CAR_IDS, carStats, PAINTS, RIMS } from './core/cars.js';
import { createVehicle, updateVehicle, collideCar, kmh } from './core/vehicle.js';
import { createWorld, resetSpot } from './core/world.js';
import { advance, skyAt, clockText, START_HOUR, MODES } from './core/time.js';
import { loadSettings, saveSettings, pickQuality, QUALITY_NAMES } from './core/settings.js';
import { loadSave, writeSave, lookOf, buy } from './core/save.js';
import { createDrift, updateDrift, challengeAt } from './core/drift.js';
import { createInput } from './core/input.js';
import { createAudio } from './core/audio.js';
import { makeTextures } from './world/textures.js';
import { buildCity } from './world/city3d.js';
import { buildOutskirts } from './world/outskirts3d.js';
import { buildNeon } from './world/neon.js';
import { createTyreFx } from './world/tyre-fx.js';
import { createSky } from './world/sky.js';
import { createPost } from './world/post.js';
import { createGarage } from './world/garage.js';
import { createWetRoads } from './world/wet.js';
import { createCarReflect } from './world/car-reflect.js';
import { createRain, createSparks, createSpray } from './world/rain.js';
import { buildCar, buildParked } from './vehicles/car-model.js';
import { createCameras } from './camera/cameras.js';
import { createMinimap } from './ui/minimap.js';

const $ = id => document.getElementById(id);
const settings = loadSettings();
const save = loadSave();
const quality = settings.quality === 'auto' ? pickQuality() : settings.quality;
const coarse = matchMedia('(pointer: coarse)').matches;
if (coarse) document.body.classList.add('touch');
const fmt = n => Math.round(n).toLocaleString('en-US');

const G = window.__DC = { state: 'loading', quality, settings, save, errors: [] };
addEventListener('error', e => G.errors.push(String(e.message || e)));

function progress(p, text) { $('loadBar').style.width = Math.round(p * 100) + '%'; if (text) $('loadText').textContent = text; }
const frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
const TITLE_HOUR = 18.7;                       // the title screen is always at sunset, like a poster
const TITLE_SPOT = { x: 14, z: -332, yaw: 0 }; // on the harbour yard, looking across the ring at downtown

async function boot() {
  // ---- renderer ----
  const canvas = $('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality >= 1, powerPreference: 'high-performance' });
  const pixelRatio = () => Math.min(devicePixelRatio || 1, [1, 1.5, 2][quality]) * settings.scale;
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = quality >= 1; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 3500);
  G.renderer = renderer;

  progress(0.1, 'Planning the streets…'); await frame();
  const city = createWorld(7);
  progress(0.2, 'Painting the buildings…'); await frame();
  const T = makeTextures(quality);
  progress(0.35, 'Building the city…'); await frame();
  const sky = createSky(scene, renderer, quality);
  const world3d = buildCity(scene, city, T, quality);
  progress(0.5, 'Switching on the neon…'); await frame();
  const neon = buildNeon(scene, city, quality);
  progress(0.6, 'Paving the ring road and the harbour…'); await frame();
  const outskirts3d = buildOutskirts(scene, city, T, quality);
  progress(0.72, 'Parking the cars…'); await frame();
  buildParked(scene, CARS.rondo, city.parked, quality);
  progress(0.82, 'Preparing your car…'); await frame();

  // ---- your car (swapped when you choose another in the garage) ----
  let spec = { ...CARS[save.car], assist: settings.assist ? 1 : 0 };
  let model = buildCar(spec, { quality, headlights: true, look: lookOf(save, save.car) });
  scene.add(model.root);
  let car = createVehicle(spec, TITLE_SPOT);
  const world = { heightAt: city.heightAt, gripAt: city.gripAt, collide: c => collideCar(c, city.nearby) };
  const tyres = createTyreFx(scene, T, quality);
  const rain = createRain(scene, quality); rain.on = settings.rain;
  const spray = createSpray(scene, quality);
  // High graphics: the car mirrors the real street around it
  const reflect = quality >= 2 ? createCarReflect(renderer, scene) : null;
  if (reflect) reflect.attach(model);
  const sparks = createSparks(scene);
  const minimap = createMinimap($('minimap'), city);
  let cams = createCameras(camera, model, city);
  cams.view = settings.view;
  const garage = createGarage(renderer, sky.env, quality);

  let hour = TITLE_HOUR, lampsNow = 0;
  const applySky = () => {
    const s = skyAt(hour); sky.set(s); lampsNow = s.lamps;
    world3d.setNight(s.lamps); outskirts3d.setNight(s.lamps); neon.setNight(s.lamps); model.setNight(s.lamps);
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
  Object.assign(G, { city, scene, camera, world3d, tyres, sky, neon, garage, rain, sparks, spray, reflect, post });
  G.wet = wet;
  Object.defineProperty(G, 'car', { get: () => car });
  Object.defineProperty(G, 'model', { get: () => model });
  Object.defineProperty(G, 'cams', { get: () => cams });
  // (a getter and setter must be defined, not copied: Object.assign would copy the hour once)
  Object.defineProperty(G, 'hour', { get: () => hour, set: h => { hour = h; skyNow = applySky(); } });

  function useCar(id) {
    const at = { x: car.x, z: car.z, yaw: car.yaw };
    scene.remove(model.root);
    spec = { ...CARS[id], assist: settings.assist ? 1 : 0 };
    model = buildCar(spec, { quality, headlights: true, look: lookOf(save, id) });
    scene.add(model.root);
    car = createVehicle(spec, at);
    const view = cams.view; cams = createCameras(camera, model, city); cams.view = view;
    model.setNight(lampsNow); model.update(car, 0);
    if (reflect) reflect.attach(model);
  }

  // ---- sound, controls ----
  const audio = createAudio(); audio.enabled = settings.sound; audio.volume = settings.volume; audio.rain = settings.rain;
  const input = createInput(action);
  input.bindHold($('tLeft'), 'left'); input.bindHold($('tRight'), 'right');
  input.bindHold($('tGas'), 'gas'); input.bindHold($('tBrake'), 'brake'); input.bindHold($('tHand'), 'hand');
  input.bindTap($('tCam'), 'camera'); input.bindTap($('tReset'), 'reset'); input.bindTap($('tPause'), 'pause'); input.bindTap($('tMap'), 'map');

  let paused = false, menuFrom = null;
  const show = (id, on) => $(id).classList.toggle('show', on);
  function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 1600); }
  function note(text, cls) { const el = $('driftNote'); el.textContent = text; el.className = cls; void el.offsetWidth; clearTimeout(note.t); note.t = setTimeout(() => el.classList.add('hidden'), 1900); }
  function setViewLabel() { $('viewName').textContent = cams.view === 'chase' ? 'CHASE VIEW' : 'COCKPIT VIEW'; }
  function resetCar() {
    const s = resetSpot(city, car.x, car.z, car.yaw);
    tyres.clear();
    Object.assign(car, { x: s.x, z: s.z, yaw: s.yaw, vx: 0, vz: 0, r: 0, steer: 0, steerIn: 0, gear: 1, reversing: false, pitch: 0, roll: 0, pitchV: 0, rollV: 0, rearSlide: 0, acc: 0 });
    car.y = city.heightAt(s.x, s.z);
    Object.assign(drift, createDrift());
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
      if (['settings', 'how', 'credits'].some(id => $(id).classList.contains('show'))) { closePanel(); return; }
      if (G.state === 'garage') { closeGarage(); return; }
      if (G.state === 'driving') setPaused(!paused);
      return;
    }
    if (G.state !== 'driving' || paused) return;
    if (a === 'camera') { cams.next(); setViewLabel(); toast(cams.view === 'chase' ? 'Chase view' : 'Cockpit view'); }
    if (a === 'reset') resetCar();
  }
  function openPanel(id, from) { menuFrom = from; show(from, false); show(id, true); if (id === 'settings') fillSettings(); }
  function closePanel() { for (const id of ['settings', 'how', 'credits']) show(id, false); show(menuFrom || 'title', true); }

  // ---- title ----
  function goLandscape() {
    if (!coarse) return;
    const el = document.documentElement;
    try { const req = el.requestFullscreen || el.webkitRequestFullscreen; if (req && !document.fullscreenElement) { const p = req.call(el, { navigationUI: 'hide' }); if (p && p.then) p.then(lock, () => {}); else lock(); } else lock(); } catch (e) { /* not allowed */ }
    function lock() { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* not supported */ } }
  }
  function titleInfo() { $('titleMoney').textContent = `${CARS[save.car].name} · $${fmt(save.money)} · best drift ${fmt(save.best)}`; }
  titleInfo();
  let started = false;
  $('btnDrive').onclick = () => {
    goLandscape(); audio.start();
    if (!started) { started = true; Object.assign(car, { x: city.spawn.x, z: city.spawn.z, yaw: city.spawn.yaw }); }
    show('title', false); $('hud').classList.remove('hidden');
    if (coarse) $('touch').classList.remove('hidden');
    hour = MODES[settings.time] ?? START_HOUR; skyNow = applySky();
    G.state = 'driving'; paused = false; cams.snap(); setViewLabel();
    hudMoney(); hudChallenge();
    setTimeout(() => $('hint').style.opacity = '0', 9000);
  };
  $('btnQuitToMenu').onclick = () => {
    paused = false; show('pause', false); $('hud').classList.add('hidden'); $('touch').classList.add('hidden');
    G.state = 'title'; hour = TITLE_HOUR; skyNow = applySky(); titleInfo(); show('title', true);
  };
  $('btnResume').onclick = () => setPaused(false);
  $('btnMap').onclick = openMap; $('btnMapBack').onclick = () => setPaused(false);
  $('btnReset').onclick = () => { setPaused(false); resetCar(); };
  $('btnView').onclick = () => { cams.next(); setViewLabel(); setPaused(false); };
  $('btnHowPause').onclick = () => openPanel('how', 'pause');
  $('btnSettingsTitle').onclick = () => openPanel('settings', 'title');
  $('btnSettingsPause').onclick = () => openPanel('settings', 'pause');
  $('btnCredits').onclick = () => openPanel('credits', 'title');
  $('btnHowBack').onclick = closePanel; $('btnSettingsBack').onclick = closePanel; $('btnCreditsBack').onclick = closePanel;

  // ---- garage and customize ----
  let gIndex = CAR_IDS.indexOf(save.car), gMode = 'garage';
  const thumbs = {};
  function openGarage(mode) {
    gMode = mode; G.state = 'garage';
    show('title', false); show('garage', true);
    $('gTitleText').textContent = mode === 'custom' ? 'CUSTOMIZE' : 'GARAGE';
    $('gPanel').classList.toggle('hidden', mode === 'custom'); $('cPanel').classList.toggle('hidden', mode !== 'custom');
    $('gPrev').classList.toggle('hidden', mode === 'custom'); $('gNext').classList.toggle('hidden', mode === 'custom');
    gIndex = CAR_IDS.indexOf(save.car);
    if (mode === 'garage') {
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
    $('gMoney').textContent = fmt(save.money);
    $('gName').textContent = s.name; $('gClass').textContent = `${s.class} · ${owned ? 'owned' : '$' + fmt(s.price)}`;
    $('gDesc').textContent = s.desc;
    const st = carStats(s);
    $('gStats').innerHTML = [['Speed', st.speed], ['Acceleration', st.acceleration], ['Braking', st.braking], ['Handling', st.handling], ['Drift', st.drift]]
      .map(([k, v]) => `<div class="stat"><span>${k}</span><i><b style="width:${Math.round(v * 100)}%"></b></i></div>`).join('');
    const b = $('gAction');
    b.className = 'buy';
    if (save.car === id) { b.textContent = 'DRIVING THIS'; b.classList.add('current'); }
    else if (owned) b.textContent = 'SELECT';
    else if (save.money >= s.price) b.textContent = `BUY  $${fmt(s.price)}`;
    else { b.textContent = `NEED $${fmt(s.price - save.money)} MORE`; b.classList.add('cant'); }
    [...$('gStrip').children].forEach((el, i) => { el.classList.toggle('on', i === gIndex); el.lastChild.textContent = save.owned.includes(CAR_IDS[i]) ? '' : '🔒'; });
    if (gMode === 'custom') fillCustom();
  }
  $('gAction').onclick = () => {
    const id = CAR_IDS[gIndex];
    if (!save.owned.includes(id)) { if (!buy(save, id)) { toast('Not enough money yet: drift to earn more'); return; } toast(`You bought the ${CARS[id].name}!`); }
    save.car = id; writeSave(save); useCar(id); garageShow(); titleInfo();
  };
  $('gPrev').onclick = () => { gIndex = (gIndex + CAR_IDS.length - 1) % CAR_IDS.length; garageShow(); };
  $('gNext').onclick = () => { gIndex = (gIndex + 1) % CAR_IDS.length; garageShow(); };
  function closeGarage() { show('garage', false); G.state = 'title'; titleInfo(); show('title', true); }
  $('btnGarageBack').onclick = closeGarage;
  $('btnGarage').onclick = () => openGarage('garage');
  $('btnCustom').onclick = () => openGarage('custom');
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
    for (const b of $('cWing').children) { b.classList.toggle('on', b.dataset.v === lk.wing); b.onclick = () => setCustom('wing', b.dataset.v); }
  }
  function setCustom(key, v) {
    const id = save.car, lk = lookOf(save, id);
    save.custom[id] = { paint: lk.paint, rims: lk.rims, wing: lk.wing, [key]: v };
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
    $('setSound').checked = settings.sound; $('setVolume').value = settings.volume; $('setView').value = settings.view;
    $('setTime').value = settings.time; $('setMinimap').checked = settings.minimap; $('setRain').checked = settings.rain;
    $('setScale').value = settings.scale; $('scaleVal').textContent = Math.round(settings.scale * 100) + '%';
    $('setFps').value = String(settings.fps); $('setShowFps').checked = settings.showFps;
    $('qualityNote').textContent = `Now running: ${QUALITY_NAMES[quality]} graphics${post ? ' with camera effects' : ''}. Quality and effects changes apply after a reload.`;
  }
  const saveSet = () => saveSettings(settings);
  // (no pop-up boxes: some pages, like the Claude artifact, block them; a button in the panel reloads instead)
  for (const b of $('setQuality').children) b.onclick = () => {
    settings.quality = b.dataset.v === 'auto' ? 'auto' : Number(b.dataset.v); saveSet(); fillSettings(); $('btnReload').classList.remove('hidden');
  };
  $('btnReload').onclick = () => location.reload();
  $('setEffects').onchange = e => { settings.effects = e.target.checked; saveSet(); if (post) post.enabled = settings.effects; else if (settings.effects && quality >= 1) $('btnReload').classList.remove('hidden'); };
  $('setAssist').onchange = e => { settings.assist = e.target.checked; spec.assist = settings.assist ? 1 : 0; saveSet(); };
  $('setSound').onchange = e => { settings.sound = e.target.checked; audio.enabled = settings.sound; saveSet(); };
  $('setVolume').oninput = e => { settings.volume = Number(e.target.value); audio.volume = settings.volume; saveSet(); };
  $('setView').onchange = e => { settings.view = e.target.value; saveSet(); };
  $('setTime').onchange = e => { settings.time = e.target.value; saveSet(); if (G.state === 'driving' && MODES[settings.time] != null) { hour = MODES[settings.time]; skyNow = applySky(); } };
  $('setRain').onchange = e => { settings.rain = e.target.checked; saveSet(); rain.on = settings.rain; audio.rain = settings.rain; };
  $('setMinimap').onchange = e => { settings.minimap = e.target.checked; saveSet(); $('minimap').classList.toggle('hidden', !settings.minimap); };
  $('setScale').oninput = e => { settings.scale = Number(e.target.value); $('scaleVal').textContent = Math.round(settings.scale * 100) + '%'; saveSet(); renderer.setPixelRatio(pixelRatio()); resize(); };
  $('setFps').onchange = e => { settings.fps = Number(e.target.value); saveSet(); };
  $('setShowFps').onchange = e => { settings.showFps = e.target.checked; saveSet(); $('fps').classList.toggle('hidden', !settings.showFps); };
  $('fps').classList.toggle('hidden', !settings.showFps);
  $('minimap').classList.toggle('hidden', !settings.minimap);

  addEventListener('blur', () => setPaused(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    if (post) post.resize();
  }
  addEventListener('resize', resize);
  if (screen.orientation) screen.orientation.addEventListener?.('change', () => setTimeout(resize, 200));

  // ---- HUD: round rev gauge, speed, gear, money, drift score, challenge ----
  const gc = $('gaugeCanvas'), gctx = gc.getContext('2d');
  let gaugeKey = '';
  function drawGauge() {
    const size = gc.clientWidth || 180, dpr = Math.min(2, devicePixelRatio || 1);
    if (gc.width !== Math.round(size * dpr)) { gc.width = gc.height = Math.round(size * dpr); gaugeKey = ''; }
    const red = spec.engine.redline, rpm = Math.min(car.rpm, red * 1.02);
    const key = Math.round(rpm / 40) + '|' + gc.width; if (key === gaugeKey) return; gaugeKey = key;
    const S = gc.width, c = S / 2, R = S * 0.44, g = gctx;
    g.clearRect(0, 0, S, S);
    const a0 = Math.PI * 0.72, a1 = Math.PI * 2.28, maxK = Math.ceil(red / 1000) + 1, ang = v => a0 + (a1 - a0) * v / (maxK * 1000);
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
    // the sweep: a glowing arc up to the current revs
    const grd = g.createLinearGradient(0, S, S, 0); grd.addColorStop(0, '#20d8ff'); grd.addColorStop(0.7, '#ff3fa4'); grd.addColorStop(1, '#ff2b3a');
    g.strokeStyle = grd; g.lineWidth = S * 0.03; g.shadowColor = '#ff3fa4'; g.shadowBlur = S * 0.04;
    g.beginPath(); g.arc(c, c, R, a0, ang(rpm)); g.stroke(); g.shadowBlur = 0;
  }
  const elSpeed = $('speed'), elGear = $('gear'), elDrift = $('drift'), elPts = $('driftPts'), elMult = $('driftMult');
  const elClock = $('clock'), elMoney = $('money'), elChT = $('chTarget'), elChC = $('chCurrent');
  function hudMoney() { elMoney.textContent = fmt(save.money); }
  function hudChallenge() { elChT.textContent = fmt(challengeAt(save.challenge).target); }
  let hudT = 0;
  function hud(dt) {
    drawGauge();
    hudT -= dt; if (hudT > 0) return; hudT = 0.05;
    elSpeed.textContent = Math.round(kmh(car));
    elGear.textContent = car.reversing ? 'R' : car.speed < 0.3 && car.throttle < 0.05 ? 'N' : String(car.gear);
    elDrift.classList.toggle('hidden', !drift.active);
    if (drift.active) { elPts.textContent = '+' + fmt(drift.points); elMult.textContent = 'x' + drift.mult; }
    elChC.textContent = fmt(drift.points);
    elClock.textContent = clockText(hour);
  }

  // ---- drift score and money ----
  const drift = createDrift();
  function driftEvents(ev) {
    if (!ev) return;
    if (ev.type === 'crashed' && ev.points > 50) note(`CRASHED  −${fmt(ev.points)}`, 'bad');
    if (ev.type === 'banked' && ev.points > 0) {
      save.money += ev.coins; save.total += ev.points; save.best = Math.max(save.best, ev.points);
      const ch = challengeAt(save.challenge);
      if (ev.points >= ch.target) { save.money += ch.reward; save.challenge++; note(`CHALLENGE COMPLETE  +$${fmt(ch.reward)}`, 'gold'); hudChallenge(); }
      else note(`+${fmt(ev.points)}  ·  +$${fmt(ev.coins)}`, 'good');
      writeSave(save); hudMoney();
    }
  }

  // ---- the loop ----
  let last = performance.now(), time = 0, fpsN = 0, fpsT = 0, skyT = 0, budget = 0;
  G.fps = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    let dt = Math.max(0, (now - last) / 1000);
    last = now;
    // optional FPS limit: skip frames until enough time has passed
    if (settings.fps) { budget += dt; if (budget < 1 / settings.fps - 0.002) return; dt = budget; budget = 0; }
    dt = Math.min(0.1, dt);
    fpsN++; fpsT += dt; if (fpsT > 1) { G.fps = fpsN / fpsT; fpsN = 0; fpsT = 0; if (settings.showFps) $('fps').textContent = Math.round(G.fps) + ' FPS'; }
    time += dt;
    const running = G.state === 'driving' && !paused;
    if (running) {
      const inp = window.__DC_INPUT || input.read();
      updateVehicle(car, inp, dt, world);
      model.update(car, dt);
      cams.update(car, dt);
      tyres.update(car, dt, world, skyNow.day, renderer.domElement.height);
      driftEvents(updateDrift(drift, car, dt));
      sparks.update(car, dt, time);
      spray.update(car, dt, skyNow.night, rain.on && world.gripAt(car.x, car.z) > 0.8);
      hour = advance(hour, dt, settings.time);
      skyT -= dt; if (skyT <= 0) { skyT = 0.25; skyNow = applySky(); }
      if (settings.minimap) minimap.draw(car);
      hud(dt);
    } else if (G.state === 'title') {
      // the title shot: low behind the car, looking past it at the skyline (slowly swaying)
      const a = car.yaw + Math.PI + 0.55 + Math.sin(time * 0.15) * 0.12;
      camera.position.set(car.x + Math.sin(a) * 6.2, 1.25, car.z + Math.cos(a) * 6.2);
      camera.lookAt(car.x + Math.sin(car.yaw) * 6, 1.6, car.z + Math.cos(car.yaw) * 6);
      if (camera.fov !== 48) { camera.fov = 48; camera.updateProjectionMatrix(); }
      model.update(car, 0);
    }
    world3d.updateSignals(time);
    outskirts3d.update(time, dt);
    if (G.state !== 'garage') rain.update(dt, camera.position, G.state === 'driving' ? car.vx : 0, G.state === 'driving' ? car.vz : 0, skyNow.night);
    sky.follow(model.root.position);
    audio.update(car, !running, cams.view === 'cockpit');
    if (G.state === 'garage') { garage.scene.environment = scene.environment; garage.update(dt, innerWidth, innerHeight); renderer.setRenderTarget(null); renderer.render(garage.scene, garage.camera); }
    else {
      if (reflect) reflect.update([model.root, rain.lines, spray.points, sparks.points]);
      if (wet) { wet.wet = 0.35 + 0.55 * skyNow.night; wet.render(); }
      sky.look.speed = G.state === 'driving' && !paused ? car.speed : 0;
      sky.look.lens = rain.on && G.state === 'driving' && G.cams.view !== 'cockpit';
      sky.look.dt = dt;
      if (post && post.enabled) post.render(time, sky.look); else renderer.render(scene, camera);
    }
  }
  progress(1, 'Ready');
  $('loading').classList.remove('show');
  show('title', true);
  G.state = 'title';
  requestAnimationFrame(loop);
  // test hooks
  G.action = action; G.resetCar = resetCar; G.setPaused = setPaused; G.minimap = minimap; G.drift = drift; G.useCar = useCar;
}

boot().catch(e => { console.error(e); G.errors.push(String(e && e.stack || e)); $('loadText').textContent = 'Sorry, this device could not start the game: ' + (e && e.message || e); });
