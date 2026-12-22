// LOST ISLAND: start-up and the game loop. Builds the world step by step behind a loading bar, then runs
// the title screen (a slow camera flight over the beach) and the game itself.
import * as THREE from '../vendor/three.module.js';
import { createIsland } from './core/island.js';
import { scatter, colliderGrid } from './core/scatter.js';
import { createStore, QUALITY, pickQuality } from './core/store.js';
import { createInput } from './core/input.js';
import { createAudio } from './core/audio.js';
import { JOURNAL, OBJECTIVES } from './core/story.js';
import { LAKE } from './core/island.js';
import { makeTextures } from './world/textures.js';
import { createSky } from './world/sky.js';
import { createTerrain } from './world/terrain.js';
import { createWater } from './world/water.js';
import { createVegetation } from './world/vegetation.js';
import { createProps } from './world/props.js';
import { createPlaces } from './world/places-models.js';
import { createAtmosphere } from './world/atmosphere.js';
import { createWildlife } from './world/wildlife.js';
import { createDanger } from './world/danger.js';
import { createPost } from './world/post.js';
import { createWaterFX } from './world/water-fx.js';
import { clockText } from './core/time.js';
import { deckAt, interiorAt, UNDER, CHAMBER, HEART } from './core/places.js';
import { createBeneath } from './world/beneath-models.js';
import { createCharacter } from './player/character.js';
import { loadCastawayModel, createModelCharacter } from './player/model-character.js';
import { createController } from './player/controller.js';
import { createCameraRig } from './player/camera.js';
import { createUI } from './ui.js';
import { createFX } from './world/fx.js';
import { makeIcons } from './world/icons.js';
import { createGame } from './game.js';
import { createBuildModels } from './world/build-models.js';

const frame = () => new Promise(r => requestAnimationFrame(() => r()));
const store = createStore();
const audio = createAudio();
const ui = createUI(store, audio);
const canvas = document.getElementById('game');

// Full screen on the very first tap, click or key press (browsers only allow it after one), from the loading screen
// on. Phones are also turned sideways where the browser allows it. Only once: if you leave full screen (Esc or the
// browser's button), the game does not force it back; the Settings button can turn it on again.
(function fullScreenOnFirstTouch() {
  const events = ['pointerdown', 'touchend', 'keydown'];
  const go = e => {
    if (e.type === 'keydown' && (e.key === 'Escape' || e.key === 'F11')) return;   // never fight the keys that leave it
    events.forEach(t => removeEventListener(t, go, true));
    try { audio.start(); } catch (err) { /* no sound here */ }   // the same first tap starts the sound and the title music
    const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (document.fullscreenElement || document.webkitFullscreenElement || !req) return;
    try {
      const p = req.call(el, { navigationUI: 'hide' });
      const sideways = () => { try { if (matchMedia('(pointer: coarse)').matches && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (err) { /* not supported */ } };
      if (p && p.then) p.then(sideways, () => { /* not allowed here (for example inside a frame) */ }); else sideways();
    } catch (err) { /* not allowed here */ }
  };
  events.forEach(t => addEventListener(t, go, true));
})();

function webglOK() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; }
}

async function boot() {
  if (!webglOK()) { ui.loading(0, 'Sorry: this browser cannot show 3D graphics (WebGL 2 is needed).'); return; }
  const qName = pickQuality(store.settings.get().quality);
  const Q = QUALITY[qName];
  document.getElementById('qualityNote').textContent = 'Auto picks the best level for this device (now: ' + Q.name + ')';

  // ---------- renderer and scene ----------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.antialias && !Q.post, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.pixelRatio));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.98;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = Q.shadows > 0; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 5000);
  // the camera stage (glow, sun rays, film colours): medium and high graphics
  const post = Q.post ? createPost(renderer, scene, camera, Q.post) : null;

  // ---------- build the island, one step per frame so the loading bar moves ----------
  ui.loading(0.05, 'Painting sand, leaves and stone…'); await frame();
  const T = makeTextures(Q.texSize);
  ui.loading(0.3, 'Raising the island…'); await frame();
  const island = createIsland(7);
  const data = scatter(island, { density: Q.density, grassDensity: Q.grassDensity });
  ui.loading(0.45, 'Shaping beaches and hills…'); await frame();
  const sky = createSky(scene, Q);
  scene.add(createTerrain(island, T, Q));
  ui.loading(0.55, 'Filling the ocean…'); await frame();
  const water = createWater(scene, island, sky, Q);
  ui.loading(0.65, 'Growing palm trees and jungle…'); await frame();
  const veg = createVegetation(scene, data, T, Q);
  const atmos = createAtmosphere({ scene, sky, water, veg, renderer, island, quality: Q });
  ui.loading(0.8, 'Washing the wreck ashore…'); await frame();
  const props = createProps(scene, island, data, T, Q);
  ui.loading(0.83, 'Raising the old ruins…'); await frame();
  const placesBase = createPlaces(scene, island, T, Q);
  const beneath = createBeneath(scene, island, T, Q, data.landmarks);
  // one interface for the places of stage 4 and the new things of stage 6
  const places = { ...placesBase, ...beneath,
    setLooted(id, done, instant) { placesBase.setLooted(id, done, instant); beneath.setLooted(id, done, instant); },
    update(dt, time) { placesBase.update(dt, time); beneath.update(dt, time); } };
  const wildlife = createWildlife(scene, island, data, Q);
  const danger = createDanger(scene, island, data);
  const colliders = colliderGrid([...data.colliders, ...props.colliders, ...places.colliders]);
  // the player walks on the ground, and on the jetty's planks out over the lake
  // the player walks on the ground, on the jetty's planks out over the lake, and (stage 6) on the chamber's floor deep
  // under the ruins, where there is no water above
  const world = { ...island, colliders, interiorAt,
    heightAt: (x, z) => UNDER.on ? CHAMBER.floor : Math.max(island.heightAt(x, z), deckAt(x, z)),   // walls keep you inside; the camera may look in through them
    waterLevelAt: (x, z) => UNDER.on ? -1000 : island.waterLevelAt(x, z),
    keepCamera: p => { if (!UNDER.on) return; const m = 0.5; p.x = Math.max(CHAMBER.x - CHAMBER.w / 2 + m, Math.min(CHAMBER.x + CHAMBER.w / 2 - m, p.x)); p.z = Math.max(CHAMBER.z - CHAMBER.d / 2 + m, Math.min(CHAMBER.z + CHAMBER.d / 2 - m, p.z)); p.y = Math.min(CHAMBER.floor + CHAMBER.height - 0.6, p.y); } };
  ui.loading(0.86, 'Bringing the castaway ashore…'); await frame();
  // the realistic 3D castaway (assets/castaway.glb); the one-file version carries it inside the page.
  // If it cannot be loaded, the castaway is built in code instead.
  const packed = window.__LI_CASTAWAY;
  const gltf = await loadCastawayModel(packed ? Uint8Array.from(atob(packed), c => c.charCodeAt(0)).buffer : 'assets/castaway.glb');
  const hero = gltf ? createModelCharacter(gltf, { shadows: Q.shadows > 0, msaa: Q.post >= 2, physical: qName !== 'low' }) : createCharacter({ cell: Q.charCell });
  // the castaway's looks (version 1.3): sky reflections (medium and high: a small picture of the sky, refreshed
  // every few seconds), a rim of sky light, and wet skin and clothes after swimming or in the rain
  const pmrem = Q.post ? new THREE.PMREMGenerator(renderer) : null;
  const envScene = new THREE.Scene(); if (pmrem) { const d = new THREE.Mesh(sky.dome.geometry, sky.dome.material); d.frustumCulled = false; envScene.add(d); }
  let envRT = null, envT = 0, wet = 0;
  const rimCol = new THREE.Color();
  function heroLooks(dt, rain) {
    if (!hero.setLook) return;
    if (pmrem && (envT -= dt) <= 0) { envT = 12; const old = envRT; envRT = pmrem.fromScene(envScene, 0, 0.1, 10); if (old) old.dispose(); }
    if (player.mode === 'swim') wet = 1;
    else wet = Math.max(0, Math.min(1, wet + (rain > 0.3 ? rain * dt / 20 : -dt / 50)));   // wet in the rain, dry in about a minute
    rimCol.copy(sky.hemi.color).lerp(sky.sun.color, 0.6).multiplyScalar(0.06 * sky.hemi.intensity);   // warm, mostly sunlight
    hero.setLook({ rim: rimCol, wet, env: envRT ? envRT.texture : null });
  }
  scene.add(hero.root);
  const L = data.landmarks;
  const player = createController(world, L.spawn);
  const rig = createCameraRig(camera, world);
  // ---------- first or third person (version 1.6): V key, the eye button, or Settings ----------
  function setView(v, announce) {
    v = v === 'first' && hero.setFirstPerson ? 'first' : 'third';
    if (rig.view !== v) { rig.view = v; rig.first = true; rig.pitch = v === 'first' ? 0.05 : 0.28; }
    if (hero.setFirstPerson) hero.setFirstPerson(v === 'first');
    document.body.classList.toggle('fp', v === 'first');
    if (store.settings.get().view !== v) store.settings.set({ view: v });
    if (announce) ui.toast(v === 'first' ? 'First person (V or the eye button to switch back)' : 'Third person');
  }
  const toggleView = () => { if (G.mode === 'play') setView(rig.view === 'first' ? 'third' : 'first', true); };
  addEventListener('keydown', e => { if (e.code === 'KeyV' && !e.repeat) toggleView(); });
  document.getElementById('btnView').addEventListener('click', toggleView);
  // drops of water on the "lens" after a splash, in first person
  const lens = document.getElementById('lensDrops');
  const crosshair = document.getElementById('crosshair');
  function lensDrops(power) {
    if (rig.view !== 'first') return;
    lens.textContent = '';
    const n = Math.round(6 + power * 10);
    for (let i = 0; i < n; i++) {
      const d = document.createElement('i'), r = 10 + Math.random() * 34 * Math.min(1.5, power);
      d.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;width:${r}px;height:${r * (1 + Math.random() * 0.4)}px;animation-delay:${Math.random() * 0.6}s;animation-duration:${1.6 + Math.random() * 1.6}s`;
      lens.appendChild(d);
    }
    lens.classList.remove('on'); void lens.offsetWidth; lens.classList.add('on');
  }
  const input = createInput(canvas, store.settings);
  const fx = createFX(scene);
  const waterFX = createWaterFX(scene, island, water, fx, audio);
  waterFX.onSplash = power => lensDrops(power);
  rig.surfaceY = water.surfaceY;
  const icons = makeIcons();
  const models = createBuildModels(T);
  // one light for the nearest campfire (created now: adding lights later would make every material recompile)
  const fireLight = new THREE.PointLight(0xff9a40, 0, 14, 1.6);
  scene.add(fireLight);
  // the torch in your hand (stage 6): created now, off, so adding it later does not rebuild every material
  const torchLight = new THREE.PointLight(0xffa850, 0, 16, 1.4);
  scene.add(torchLight);
  const torchTip = new THREE.Vector3();
  ui.loading(0.92, 'Compiling shaders…'); await frame();
  renderer.compile(scene, camera);
  ui.loading(1, 'Ready'); await frame();

  // ---------- the game rules (game.js) ----------
  const game = createGame({ island, data, props, veg, fx, hero, player, audio, ui, store, input, icons, rig, models, colliders, scene, camera, light: fireLight, places, world, atmos, wildlife, danger, onRescued: () => showEnding() });
  const G = game.G;
  const saveNow = () => game.saveNow();
  function applySettings(s) {
    rig.distance = s.cameraDistance; audio.setVolume(s.volume); audio.setMusic(s.music); setView(s.view);
  }
  applySettings(store.settings.get());
  ui.onSettings = (s, patch) => {
    applySettings(s);
    if ('quality' in patch && pickQuality(s.quality) !== qName) {
      ui.confirm('RESTART NEEDED', 'New graphics quality applies after a quick reload. Your game will be saved first.', () => {
        if (G.mode !== 'title') saveNow();
        location.reload();
      });
    }
  };

  // phones and tablets: full screen and locked sideways where the browser allows it (Android Chrome);
  // elsewhere a "turn your phone" screen covers the game while it is held upright (see #rotate in style.css)
  const portrait = matchMedia('(orientation: portrait) and (pointer: coarse)');
  async function goLandscape() {
    if (!input.touch) return;
    try { if (!document.fullscreenElement && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { /* not allowed here */ }
    try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (e) { /* not supported (e.g. iPhone): the rotate screen asks instead */ }
  }
  portrait.addEventListener('change', () => { if (portrait.matches && G.mode === 'play') pause(); });

  function startGame(save, difficulty) {
    goLandscape();
    game.start(save, difficulty);
    rig.yaw = player.yaw; rig.pitch = 0.3; rig.first = true;
    ui.hide('title'); ui.show('hud'); ui.closePanels();
    ui.hints(store.settings.get().hints, input.touch);
    input.setEnabled(true);
    audio.start(); audio.resume();
    if (!save) setTimeout(() => ui.toast('Washed ashore…', true), 600);
  }
  function pause() {
    if (G.mode !== 'play') return;
    G.mode = 'paused'; input.setEnabled(false);
    const ok = saveNow();
    document.getElementById('saveInfo').textContent = ok
      ? 'Saved on this device · ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : 'This page cannot save (private window or blocked storage): progress is lost when you close it';
    ui.show('pause');
  }
  function resume() {
    goLandscape();
    ui.closePanels(); G.mode = 'play'; input.setEnabled(true); audio.resume();
    if (!input.touch && canvas.requestPointerLock) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* drag to look */ } }
  }
  function toTitle() {
    saveNow(); ui.closePanels(); ui.hide('hud'); input.setEnabled(false); G.mode = 'title';
    refreshTitle();
    ui.show('title');
  }
  // ---------- menu buttons ----------
  const $ = id => document.getElementById(id);
  // ---------- save slots (stage 7): CONTINUE takes the latest one; NEW GAME and LOAD GAME show all three ----------
  const objTitle = i => (OBJECTIVES[Math.max(0, Math.min(OBJECTIVES.length - 1, i))] || {}).title || '';
  const slotText = g => (g.difficulty !== 'normal' ? (g.difficulty === 'easy' ? 'Easy' : 'Hard') + ' · ' : '') + 'Day ' + g.day + ' · ' + (g.rescued ? 'Rescued!' : objTitle(g.objective)) + ' · ' + g.found + '/6 places · ' + Math.round(g.played / 60) + ' min played';
  function refreshTitle() {
    const n = store.latest(), g = n && store.slots()[n - 1];
    $('btnContinue').hidden = !g; $('btnLoad').hidden = !g;
    $('continueInfo').textContent = g ? 'Slot ' + n + ' · Day ' + g.day + ' · ' + (g.rescued ? 'Rescued!' : objTitle(g.objective)) : '';
  }
  function openSlots(mode) {
    $('slotsTitle').textContent = mode === 'new' ? 'NEW GAME: CHOOSE A SLOT' : 'LOAD GAME';
    const list = $('slotList'); list.textContent = '';
    store.slots().forEach((g, i) => {
      const n = i + 1, b = document.createElement('button');
      b.className = 'slot-row' + (g ? '' : ' empty'); b.id = 'slot' + n;
      const t = document.createElement('b'); t.textContent = 'Slot ' + n; b.appendChild(t);
      const d = document.createElement('span'); d.textContent = g ? slotText(g) : 'Empty slot'; b.appendChild(d);
      if (mode === 'load' && !g) b.disabled = true;
      b.addEventListener('click', () => {
        if (mode === 'load') { store.setSlot(n); const s = store.loadGame(n); if (s) { ui.hide('slots'); startGame(s); } return; }
        const go = () => { ui.hide('slots'); chooseDifficulty(n); };
        if (g) ui.confirm('REPLACE SLOT ' + n + '?', 'The game saved in slot ' + n + ' (' + slotText(g) + ') will be replaced by a new game.', go); else go();
      });
      list.appendChild(b);
    });
    ui.show('slots');
  }
  $('btnContinue').addEventListener('click', () => { const n = store.latest(); if (!n) return; store.setSlot(n); const s = store.loadGame(n); if (s) startGame(s); });
  $('btnNew').addEventListener('click', () => { if (!store.hasSave()) chooseDifficulty(1); else openSlots('new'); });
  // the difficulty for a new game in slot n (the old game there is only replaced once you pick one)
  let newSlot = 1;
  function chooseDifficulty(n) { newSlot = n; ui.show('difficulty'); }
  for (const [id, d] of [['diffEasy', 'easy'], ['diffNormal', 'normal'], ['diffHard', 'hard']]) $(id).addEventListener('click', () => {
    store.deleteSave(newSlot); store.setSlot(newSlot); ui.hide('difficulty'); startGame(null, d);
  });
  $('btnDiffBack').addEventListener('click', () => ui.hide('difficulty'));
  $('btnLoad').addEventListener('click', () => openSlots('load'));
  $('btnSlotsBack').addEventListener('click', () => ui.hide('slots'));
  $('btnHelp').addEventListener('click', () => ui.openHelp(null));
  $('btnHelpP').addEventListener('click', () => { ui.hide('pause'); ui.openHelp(() => ui.show('pause')); });
  $('btnSettingsT').addEventListener('click', () => ui.openSettings(null));
  $('btnCredits').addEventListener('click', () => ui.show('credits'));
  $('btnResume').addEventListener('click', resume);
  $('btnSettingsP').addEventListener('click', () => { ui.hide('pause'); ui.openSettings(() => ui.show('pause')); });
  $('btnSave').addEventListener('click', () => { const ok = saveNow(); ui.toast(ok ? 'Game saved' : 'Could not save on this device'); document.getElementById('saveInfo').textContent = ok ? 'Saved on this device · ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Saving is not available here'; });
  $('btnMenu').addEventListener('click', toTitle);
  // the journal: every page found so far, newest last, with page turning
  function showPage(i) {
    const ids = [...G.notes].filter(id => JOURNAL[id]);
    if (!ids.length) return;
    i = Math.max(0, Math.min(ids.length - 1, i));
    ui.read(JOURNAL[ids[i]], { index: i, count: ids.length, go: step => showPage(i + step) });
  }
  $('btnJournal').addEventListener('click', () => { if (!G.notes.size) return; ui.hide('pause'); G.mode = 'reading-pause'; showPage(G.notes.size - 1); });
  $('btnReaderClose').addEventListener('click', () => {
    ui.hide('reader');
    if (G.mode === 'reading-pause') { G.mode = 'paused'; ui.show('pause'); return; }
    G.mode = 'play'; input.setEnabled(true);
  });
  $('btnPauseHud').addEventListener('click', pause);
  // ---------- the ending (stage 6): rescued! ----------
  function showEnding() {
    G.mode = 'ending'; input.setEnabled(false); ui.prompt(null);
    const s = G.stats, rows = [['Days on the island', G.day], ['Places found', G.found.length + ' of 6'], ['Journal pages', G.notes.size], ['Island tasks done', G.quests.length + ' of ' + game.questCount],
      ['Fish caught', s.fish || 0], ['Crabs caught', s.crabs || 0], ['Wild boars hunted', s.boars || 0], ['Meals cooked', s.cooked || 0], ['Times you passed out', s.collapses || 0], ['Difficulty', game.diff().name]];
    $('endStats').innerHTML = rows.map(([k, v]) => '<li><span>' + ui.esc(k) + '</span><b>' + ui.esc(String(v)) + '</b></li>').join('');
    G.story.endSeen = true; saveNow();
    audio.chime();
    ui.show('ending');
  }
  $('btnEndPlay').addEventListener('click', () => { ui.hide('ending'); G.mode = 'play'; input.setEnabled(true); game.hud(true); });
  $('btnEndMenu').addEventListener('click', () => { ui.hide('ending'); toTitle(); });
  input.onLockChange = locked => { if (!locked && G.mode === 'play' && !input.touch) pause(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); if (G.mode === 'title') audio.suspend(); } });
  addEventListener('pagehide', () => { if (G.mode !== 'title') saveNow(); });
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight, false); });

  // ---------- title screen ----------
  refreshTitle();
  ui.hide('loading'); ui.show('title');
  const titleCentre = new THREE.Vector3((L.spawn.x + L.wreck.x) / 2, 0, (L.spawn.z + L.wreck.z) / 2);

  // ---------- compass: N/E/S/W along the top; the lake is marked while fresh water is the objective ----------
  const strip = document.getElementById('compassStrip');
  const marks = [['N', Math.PI, 'n'], ['E', Math.PI / 2, ''], ['S', 0, ''], ['W', -Math.PI / 2, ''], ['NE', Math.PI * 0.75, 'small'], ['SE', Math.PI * 0.25, 'small'], ['SW', -Math.PI * 0.25, 'small'], ['NW', -Math.PI * 0.75, 'small']]
    .map(([t, a, c]) => { const b = document.createElement('b'); b.textContent = t; if (c) b.className = c; strip.appendChild(b); return { b, a }; });
  const goal = document.createElement('b'); goal.className = 'goal'; goal.textContent = '◆'; strip.appendChild(goal);
  function compass() {
    // direction angles use the same convention as the camera: atan2(x, z); screen right is the camera's right
    const place = (el, a) => {
      let d = a - rig.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      const on = Math.abs(d) < 1.6;
      el.hidden = !on; if (on) el.style.left = (50 - (d / 1.6) * 50) + '%';
    };
    for (const m of marks) place(m.b, m.a);
    const wantLake = G.objective === 4;
    goal.hidden = !wantLake;
    if (wantLake) {
      // in view: a diamond over the lake; behind you: an arrow at the edge showing which way to turn
      let d = Math.atan2(LAKE.x - player.x, LAKE.z - player.z) - rig.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      const inView = Math.abs(d) < 1.45;
      goal.textContent = inView ? '◆' : d > 0 ? '◀' : '▶';
      goal.style.left = (inView ? 50 - (d / 1.6) * 50 : d > 0 ? 24 : 76) + '%';   // inside the faded edges
    }
  }

  // ---------- the loop ----------
  const timer = new THREE.Timer();
  let time = 0, fpsT = 0, fpsN = 0;
  let clockT = 0;
  const camXZ = new THREE.Vector3();
  function loop() {
    timer.update(); const dt = Math.min(timer.getDelta(), 0.1);
    if (hero.setFirstPerson) hero.setFirstPerson(rig.view === 'first' && G.mode !== 'title' && G.mode !== 'ending');   // his head shows on the title and ending screens
    time += dt;
    if (G.mode === 'play' || G.mode === 'build') {
      const inp = input.read();
      if (inp.pause && G.mode === 'play') { input.endFrame(); pause(); }
      else {
        rig.rotate(inp.lookX, inp.lookY);
        if (inp.zoom !== 1) rig.zoom(inp.zoom);
        game.update(dt, inp, rig, time);
        // deep in the chamber, the campfire light becomes the heart's glow (no extra light for phones to draw)
        if (UNDER.on) { fireLight.color.setRGB(0.25, 0.75, 1).lerp(new THREE.Color(0.5, 0.5, 0.55), G.story.beaconOff ? 0.85 : 0); fireLight.position.set(HEART.x, CHAMBER.floor + 3, HEART.z + 2); fireLight.distance = 22; fireLight.intensity = G.story.beaconOff ? 6 : 28 + Math.sin(time * 2.4) * 6; }
        else { fireLight.color.setHex(0xff9a40); fireLight.distance = 14; }
        input.endFrame();
      }
      if (rig.view === 'first') player.yaw = rig.yaw;   // first person: he always faces where you look
      hero.root.position.set(player.x, player.y, player.z);
      hero.root.rotation.y = player.yaw;
      hero.animate(dt, { speed: player.speed, mode: player.mode, grounded: player.grounded, crouching: player.crouching, vy: player.vy, resting: G.resting, fishing: !!game.camp.fishing });
      rig.eyeOK = rig.view === 'first' && !!hero.eye && hero.eye(rig.eye, player.yaw);
      crosshair.classList.toggle('on', rig.view === 'first' && !!G.near);   // gold when something usable is in your sights
      rig.update(dt, player);
      if (hero.aimTool) hero.aimTool(camera);   // first person: the tool in his hand points the right way on screen
      compass();
      const coastR = Math.hypot(player.x, player.z);
      const coast = Math.max(1 - THREE.MathUtils.smoothstep(player.y, 2, 16), THREE.MathUtils.smoothstep(coastR, 150, 195));
      let fireNear = 0;
      for (const b of game.camp.built) if (b.type === 'campfire') fireNear = Math.max(fireNear, 1 - Math.hypot(b.x - player.x, b.z - player.z) / 12);
      const W = atmos.state.weather, K = atmos.state.sky;
      audio.ambience(dt, { coast, height: player.y, inland: 1 - coast, day: K.day, night: K.night, rain: W.rain, wind: W.wind, storm: W.storm, fire: fireNear });
    } else if (G.mode === 'title') {
      audio.ambience(dt, { coast: 0.8, height: 2, inland: 0.2, day: 0.8, night: 0, rain: 0, wind: 0.3, storm: 0, fire: 0 });
      // slow flight around the beach and the wreck
      const a = time * 0.04 + 2.2;
      camera.position.set(titleCentre.x + Math.cos(a) * 30, 7 + Math.sin(time * 0.1) * 1.5, titleCentre.z + Math.sin(a) * 30 + 6);
      camera.position.y = Math.max(camera.position.y, island.heightAt(camera.position.x, camera.position.z) + 3);
      camera.lookAt(titleCentre.x, 2, titleCentre.z - 4);
      hero.root.position.set(player.x, player.y, player.z); hero.root.rotation.y = player.yaw;
      hero.animate(dt, { speed: 0, mode: 'ground', grounded: true, crouching: false, vy: 0 });
    } else if (G.mode === 'chest' || G.mode === 'sleeping' || G.mode === 'reading' || G.mode === 'map') {
      // the world keeps living behind the panel (fire, water, wind), the castaway stands or rests
      hero.animate(dt, { speed: 0, mode: player.mode, grounded: true, crouching: false, vy: 0, resting: G.mode === 'sleeping', sleeping: G.mode === 'sleeping' });
      game.camp.update(dt, time, G, {}, camera.position);
    } else if (G.mode === 'collapsed') {
      hero.animate(dt, { speed: 0, mode: 'ground', grounded: true, crouching: false, vy: 0, resting: true, collapsed: true });
    } else {
      hero.animate(dt * 0.0, { speed: 0, mode: player.mode, grounded: player.grounded, crouching: player.crouching, vy: 0 });
    }
    camXZ.copy(camera.position);
    places.update(dt, time);
    // the torch lights up the night around you
    if (G.mode !== 'title' && G.inv && G.inv.equip.tool === 'torch' && hero.toolTip(torchTip)) {
      torchLight.position.copy(torchTip); torchLight.position.y += 0.2;
      torchLight.intensity = (2 + atmos.state.sky.night * 7) * (0.9 + Math.sin(time * 17) * 0.06 + Math.sin(time * 41) * 0.04);
      models.animateFire(hero.root, time);
    } else torchLight.intensity = 0;
    // the clock and the weather: the title screen shows a golden evening, the game its own time
    atmos.under = UNDER.on; atmos.beaconOff = !!(G.story && G.story.beaconOff);
    const A = G.mode === 'title' ? atmos.update(dt, time, 16.4, 0, camera.position) : atmos.update(dt, time, G.hour, game.gameHours(), camera.position);
    for (const d of A.thunder) audio.thunder(d);
    wildlife.update(dt, time, { player, day: A.sky.day, night: A.sky.night, rain: A.weather.rain, played: G.played });
    if (G.mode !== 'title') { clockT -= dt; if (clockT <= 0) { clockT = 0.5; $('clockTime').textContent = clockText(G.hour); $('clockInfo').textContent = 'Day ' + G.day + ' · ' + A.weather.name; $('clock').classList.toggle('night', game.isNight()); } }
    sky.follow(G.mode === 'title' ? titleCentre : new THREE.Vector3(player.x, player.y, player.z), dt, time);
    sky.dome.position.copy(camera.position);
    heroLooks(dt, A.weather.rain);
    waterFX.update(dt, time, player, { wet, active: G.mode === 'play' && !UNDER.on });
    water.update(time, camXZ);
    fx.update(dt, renderer);
    veg.update(time, camXZ);
    if (post) { post.enabled = store.settings.get().effects; post.render(time, { sunDir: sky.sunDir, day: A.sky.day, night: A.sky.night, golden: A.sky.golden || 0, exposure: renderer.toneMappingExposure }); }
    else renderer.render(scene, camera);
    // FPS counter
    fpsT += dt; fpsN++;
    if (fpsT > 0.5) { ui.fps(Math.round(fpsN / fpsT), store.settings.get().showFps && G.mode !== 'title'); fpsT = 0; fpsN = 0; }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // for automated tests (read-only use)
  window.__LI = { ui, setView, waterFX, looks: () => ({ wet, env: !!envRT }), post, sky, G, game, player, hero, island, data, rig, store, scene, renderer, camera, quality: qName, input, places, world, atmos, wildlife, danger };
}

boot().catch(e => { console.error(e); ui.loading(0, 'Something went wrong while building the island: ' + (e && e.message)); });
