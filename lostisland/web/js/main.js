// LOST ISLAND: start-up and the game loop. Builds the world step by step behind a loading bar, then runs
// the title screen (a slow camera flight over the beach) and the game itself.
import * as THREE from '../vendor/three.module.js';
import { createIsland } from './core/island.js';
import { scatter, colliderGrid } from './core/scatter.js';
import { createStore, QUALITY, pickQuality } from './core/store.js';
import { createInput } from './core/input.js';
import { createAudio } from './core/audio.js';
import { ITEMS, JOURNAL, advance, objectiveText } from './core/story.js';
import { makeTextures } from './world/textures.js';
import { createSky } from './world/sky.js';
import { createTerrain } from './world/terrain.js';
import { createWater } from './world/water.js';
import { createVegetation } from './world/vegetation.js';
import { createProps } from './world/props.js';
import { createCharacter } from './player/character.js';
import { createController } from './player/controller.js';
import { createCameraRig } from './player/camera.js';
import { createUI } from './ui.js';

const frame = () => new Promise(r => requestAnimationFrame(() => r()));
const store = createStore();
const audio = createAudio();
const ui = createUI(store, audio);
const canvas = document.getElementById('game');

function webglOK() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; }
}

async function boot() {
  if (!webglOK()) { ui.loading(0, 'Sorry: this browser cannot show 3D graphics (WebGL 2 is needed).'); return; }
  const qName = pickQuality(store.settings.get().quality);
  const Q = QUALITY[qName];
  document.getElementById('qualityNote').textContent = 'Auto picks the best level for this device (now: ' + Q.name + ')';

  // ---------- renderer and scene ----------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.antialias, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.pixelRatio));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.98;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = Q.shadows > 0; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 5000);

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
  ui.loading(0.8, 'Washing the wreck ashore…'); await frame();
  const props = createProps(scene, island, data, T, Q);
  const colliders = colliderGrid([...data.colliders, ...props.colliders]);
  const world = { ...island, colliders };
  const hero = createCharacter();
  scene.add(hero.root);
  const L = data.landmarks;
  const player = createController(world, L.spawn);
  const rig = createCameraRig(camera, world);
  const input = createInput(canvas, store.settings);
  ui.loading(0.92, 'Compiling shaders…'); await frame();
  renderer.compile(scene, camera);
  ui.loading(1, 'Ready'); await frame();

  // ---------- game state ----------
  const items = new Map(data.items.map(i => [i.id, i]));
  const G = {
    mode: 'title', picked: new Set(), notes: new Set(), counts: { coconut: 0, stone: 0, driftwood: 0 },
    objective: 0, walked: 0, played: 0, saveTimer: 0, near: null, pending: null, edgeTimer: 0, swimTimer: 0
  };
  const objState = () => ({ walked: G.walked, picked: G.counts.coconut + G.counts.stone + G.counts.driftwood, notes: G.notes.size });
  function refreshHUD(pop) {
    const o = objectiveText(G.objective, objState());
    ui.objective(o.title, o.sub, false);
    ui.found(G.counts, pop);
    document.getElementById('btnJournal').hidden = G.notes.size === 0;
  }
  function checkObjective() {
    const r = advance(G.objective, objState());
    if (r.changed) {
      G.objective = r.index;
      const o = objectiveText(G.objective, objState());
      ui.objective(o.title, o.sub, true);
      ui.toast('New objective: ' + o.title);
    }
  }
  function saveNow() {
    return store.saveGame({ x: player.x, z: player.z, yaw: player.yaw, picked: [...G.picked], notes: [...G.notes], counts: G.counts, objective: G.objective, played: G.played });
  }
  function applySettings(s) {
    rig.distance = s.cameraDistance; audio.setVolume(s.volume);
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

  function startGame(save) {
    goLandscape();
    G.picked = new Set(); G.notes = new Set(); G.counts = { coconut: 0, stone: 0, driftwood: 0 }; G.objective = 0; G.walked = 0; G.played = 0;
    // un-hide every item first (a new game after playing), then hide picked ones
    props.showAllItems();
    if (save) {
      for (const id of save.picked) if (items.has(id)) { G.picked.add(id); props.hideItem(id); }
      for (const id of save.notes) if (JOURNAL[id]) G.notes.add(id);
      G.counts = { ...save.counts }; G.objective = save.objective; G.played = save.played;
      player.place(save.x, save.z, save.yaw);
      G.walked = 99;
    } else player.place(L.spawn.x, L.spawn.z, L.spawn.yaw);
    rig.yaw = player.yaw; rig.pitch = 0.3; rig.first = true;
    refreshHUD();
    ui.hide('title'); ui.show('hud'); ui.closePanels();
    ui.hints(store.settings.get().hints, input.touch);
    input.setEnabled(true);
    audio.start(); audio.resume();
    G.mode = 'play';
    if (!save) setTimeout(() => ui.toast('Washed ashore…', true), 600);
    saveNow();
  }
  function pause() {
    if (G.mode !== 'play') return;
    G.mode = 'paused'; input.setEnabled(false);
    saveNow();
    document.getElementById('saveInfo').textContent = 'Saved on this device · ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    ui.show('pause');
  }
  function resume() {
    goLandscape();
    ui.closePanels(); G.mode = 'play'; input.setEnabled(true); audio.resume();
    if (!input.touch && canvas.requestPointerLock) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* drag to look */ } }
  }
  function toTitle() {
    saveNow(); ui.closePanels(); ui.hide('hud'); input.setEnabled(false); G.mode = 'title';
    document.getElementById('btnContinue').hidden = !store.hasSave();
    ui.show('title');
  }
  function collect(item) {
    G.picked.add(item.id); props.hideItem(item.id);
    if (item.type === 'note') {
      G.notes.add(item.id); audio.page();
      G.mode = 'reading'; input.setEnabled(false);
      ui.read(JOURNAL[item.id]);
    } else {
      G.counts[item.type]++; audio.pickup();
      ui.toast('+1 ' + ITEMS[item.type].name);
    }
    refreshHUD(item.type); checkObjective(); saveNow();
  }

  // ---------- menu buttons ----------
  const $ = id => document.getElementById(id);
  $('btnContinue').addEventListener('click', () => { const s = store.loadGame(); if (s) startGame(s); });
  $('btnNew').addEventListener('click', () => {
    if (store.hasSave()) ui.confirm('START A NEW GAME?', 'Your saved game on this device will be replaced.', () => { store.deleteSave(); startGame(null); });
    else startGame(null);
  });
  $('btnSettingsT').addEventListener('click', () => ui.openSettings(null));
  $('btnCredits').addEventListener('click', () => ui.show('credits'));
  $('btnResume').addEventListener('click', resume);
  $('btnSettingsP').addEventListener('click', () => { ui.hide('pause'); ui.openSettings(() => ui.show('pause')); });
  $('btnSave').addEventListener('click', () => { const ok = saveNow(); ui.toast(ok ? 'Game saved' : 'Could not save on this device'); document.getElementById('saveInfo').textContent = ok ? 'Saved on this device · ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Saving is not available here'; });
  $('btnMenu').addEventListener('click', toTitle);
  $('btnJournal').addEventListener('click', () => { const id = [...G.notes][0]; if (id) { ui.hide('pause'); G.mode = 'reading-pause'; ui.read(JOURNAL[id]); } });
  $('btnReaderClose').addEventListener('click', () => {
    ui.hide('reader');
    if (G.mode === 'reading-pause') { G.mode = 'paused'; ui.show('pause'); return; }
    G.mode = 'play'; input.setEnabled(true);
  });
  $('btnPauseHud').addEventListener('click', pause);
  input.onLockChange = locked => { if (!locked && G.mode === 'play' && !input.touch) pause(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); if (G.mode === 'title') audio.suspend(); } });
  addEventListener('pagehide', () => { if (G.mode !== 'title') saveNow(); });
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight, false); });

  // ---------- title screen ----------
  $('btnContinue').hidden = !store.hasSave();
  ui.hide('loading'); ui.show('title');
  const titleCentre = new THREE.Vector3((L.spawn.x + L.wreck.x) / 2, 0, (L.spawn.z + L.wreck.z) / 2);

  // ---------- the loop ----------
  const timer = new THREE.Timer();
  let time = 0, fpsT = 0, fpsN = 0;
  const camXZ = new THREE.Vector3();
  function loop() {
    timer.update(); const dt = Math.min(timer.getDelta(), 0.1);
    time += dt;
    if (G.mode === 'play') {
      const inp = input.read();
      if (inp.pause) { input.endFrame(); pause(); }
      else {
        rig.rotate(inp.lookX, inp.lookY);
        if (inp.zoom !== 1) rig.zoom(inp.zoom);
        const before = { x: player.x, z: player.z };
        player.update(dt, { x: inp.move.x, y: inp.move.y, run: inp.run, crouch: inp.crouch, jump: inp.jump }, rig.yaw);
        G.walked += Math.hypot(player.x - before.x, player.z - before.z);
        G.played += dt;
        for (const ev of player.events) {
          if (ev === 'step') audio.step(island.surfaceName(player.x, player.z));
          else if (ev === 'jump') audio.jump();
          else if (ev === 'land') { audio.land(Math.min(1, (player.landSpeed || 0) / 14)); hero.landed(Math.min(1, (player.landSpeed || 0) / 12)); }
          else if (ev === 'splash' || ev === 'swimStart') audio.splash();
          else if (ev === 'edge' && G.edgeTimer <= 0) { ui.toast('A strong current pulls you back to the island'); G.edgeTimer = 4; }
        }
        G.edgeTimer -= dt;
        if (player.mode === 'swim' && player.speed > 0.5) { G.swimTimer -= dt; if (G.swimTimer <= 0) { audio.swimStroke(); G.swimTimer = 0.95; } }
        // interaction: the closest item within reach
        let best = null, bd = 1e9;
        if (!G.pending && player.mode === 'ground') for (const it of data.items) {
          if (G.picked.has(it.id)) continue;
          const d = Math.hypot(it.x - player.x, it.z - player.z), reach = it.type === 'note' ? 2.4 : 1.9;
          if (d < reach && d < bd) { bd = d; best = it; }
        }
        if (best !== G.near) { G.near = best; ui.prompt(best, input.touch); input.showAct(!!best); }
        if (inp.interact && best) { hero.reach(); G.pending = { item: best, t: best.type === 'note' ? 0.15 : 0.32 }; ui.prompt(null); input.showAct(false); G.near = null; }
        if (G.pending) { G.pending.t -= dt; if (G.pending.t <= 0) { const it = G.pending.item; G.pending = null; collect(it); } }
        if (G.objective === 0) checkObjective();
        G.saveTimer += dt; if (G.saveTimer > 20) { G.saveTimer = 0; saveNow(); }
        input.endFrame();
      }
      hero.root.position.set(player.x, player.y, player.z);
      hero.root.rotation.y = player.yaw;
      hero.animate(dt, { speed: player.speed, mode: player.mode, grounded: player.grounded, crouching: player.crouching, vy: player.vy });
      rig.update(dt, player);
      const coastR = Math.hypot(player.x, player.z);
      const coast = Math.max(1 - THREE.MathUtils.smoothstep(player.y, 2, 16), THREE.MathUtils.smoothstep(coastR, 150, 195));
      audio.ambience(dt, { coast, height: player.y, inland: 1 - coast });
    } else if (G.mode === 'title') {
      // slow flight around the beach and the wreck
      const a = time * 0.04 + 2.2;
      camera.position.set(titleCentre.x + Math.cos(a) * 30, 7 + Math.sin(time * 0.1) * 1.5, titleCentre.z + Math.sin(a) * 30 + 6);
      camera.position.y = Math.max(camera.position.y, island.heightAt(camera.position.x, camera.position.z) + 3);
      camera.lookAt(titleCentre.x, 2, titleCentre.z - 4);
      hero.root.position.set(player.x, player.y, player.z); hero.root.rotation.y = player.yaw;
      hero.animate(dt, { speed: 0, mode: 'ground', grounded: true, crouching: false, vy: 0 });
    } else {
      hero.animate(dt * 0.0, { speed: 0, mode: player.mode, grounded: player.grounded, crouching: player.crouching, vy: 0 });
    }
    camXZ.copy(camera.position);
    sky.follow(G.mode === 'title' ? titleCentre : new THREE.Vector3(player.x, player.y, player.z), dt, time);
    sky.dome.position.copy(camera.position);
    water.update(time, camXZ);
    veg.update(time, camXZ);
    renderer.render(scene, camera);
    // FPS counter
    fpsT += dt; fpsN++;
    if (fpsT > 0.5) { ui.fps(Math.round(fpsN / fpsT), store.settings.get().showFps && G.mode !== 'title'); fpsT = 0; fpsN = 0; }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // for automated tests (read-only use)
  window.__LI = { G, player, island, data, rig, store, scene, renderer, camera, quality: qName, input };
}

boot().catch(e => { console.error(e); ui.loading(0, 'Something went wrong while building the island: ' + (e && e.message)); });
