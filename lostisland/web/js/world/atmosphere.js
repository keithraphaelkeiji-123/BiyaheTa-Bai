// LOST ISLAND: the living sky (stage 5). Every frame it turns the clock (core/time.js) and the weather
// (core/weather.js) into the sky, the light, the fog, the water's brightness and the wind in the trees, and draws
// rain around the camera, lightning in storms, and the mysterious blue lights that show only at night: a glowing
// ring deep in the lake and blue sparks drifting over the ruins.
import * as THREE from '../../vendor/three.module.js';
import { skyAt } from '../core/time.js';
import { forecast, weatherAt, KINDS } from '../core/weather.js';
import { glowTexture } from './textures.js';
import { LAKE } from '../core/island.js';
import { TEMPLE } from '../core/places.js';

export function createAtmosphere({ scene, sky, water, veg, renderer, island, quality }) {
  let list = forecast(island.seed, 200);
  const S = { sky: skyAt(12), weather: weatherAt(list, 0), flash: 0, nextBolt: 8, thunder: [] };

  // ---------- rain: falling streaks in a box that follows the camera ----------
  const N = quality.shadows >= 2048 ? 1600 : quality.shadows > 0 ? 1100 : 600, BOX = 34, TOP = 22;
  const drops = new Float32Array(N * 3), pos = new Float32Array(N * 6), rnd = Math.random;
  for (let i = 0; i < N; i++) { drops[i * 3] = (rnd() - 0.5) * BOX * 2; drops[i * 3 + 1] = rnd() * TOP; drops[i * 3 + 2] = (rnd() - 0.5) * BOX * 2; }
  const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xbfd2e0, transparent: true, opacity: 0, depthWrite: false, fog: true });
  const rain = new THREE.LineSegments(rainGeo, rainMat); rain.frustumCulled = false; rain.visible = false;
  scene.add(rain);

  // ---------- the blue lights (night only) ----------
  const glow = glowTexture();
  const blueMat = new THREE.SpriteMaterial({ map: glow, color: 0x39c8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  // a ring deep in the lake: a flat glowing disc under the water, and a soft column above it
  const ringTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 20, 64, 64, 62); gr.addColorStop(0, 'rgba(80,220,255,0)'); gr.addColorStop(0.55, 'rgba(80,220,255,0.15)'); gr.addColorStop(0.72, 'rgba(140,240,255,1)'); gr.addColorStop(0.82, 'rgba(80,200,255,0.25)'); gr.addColorStop(1, 'rgba(80,200,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const ringMat = new THREE.MeshBasicMaterial({ map: ringTex, color: 0x5cd0ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.set(LAKE.x + 2, LAKE.level + 0.06, LAKE.z - 1); ring.renderOrder = 3;   // on the surface: the water would hide it
  scene.add(ring);
  const column = new THREE.Sprite(blueMat.clone()); column.scale.set(7, 16, 1); column.position.set(LAKE.x + 2, LAKE.level + 4, LAKE.z - 1);
  scene.add(column);
  // sparks drifting up from the ruins
  const sparks = [];
  for (let i = 0; i < 14; i++) {
    const sp = new THREE.Sprite(blueMat.clone()); sp.scale.setScalar(0.5 + Math.random() * 0.5);
    sp.userData = { a: Math.random() * 6.28, r: 1 + Math.random() * 6, h: Math.random() * 10, v: 0.4 + Math.random() * 0.6 };
    scene.add(sp); sparks.push(sp);
  }
  const ruinsY = island.heightAt(TEMPLE.x, TEMPLE.z);

  /**
   * gameHours: hours since the game began (for the weather); hour: the time of day; cam: camera position.
   * Returns the state, with S.thunder holding the delays (seconds) of thunderclaps to play.
   */
  function update(dt, time, hour, gameHours, cam) {
    if (gameHours > list[list.length - 1].end - 10) list = forecast(island.seed, gameHours + 200);
    S.sky = skyAt(hour);
    S.weather = api.force ? { kind: api.force, ...KINDS[api.force] } : weatherAt(list, Math.max(0, gameHours));
    const w = S.weather;
    // lightning: random bolts during storms, then thunder a few seconds later
    S.thunder.length = 0;
    S.flash = Math.max(0, S.flash - dt * 3.5);
    if (w.storm > 0.4) {
      S.nextBolt -= dt;
      if (S.nextBolt <= 0) { S.flash = 1; S.nextBolt = 6 + Math.random() * 14; S.thunder.push(0.4 + Math.random() * 2.5); }
    }
    const flicker = S.flash > 0 ? S.flash * (0.6 + 0.4 * Math.sin(time * 60)) : 0;
    const exposure = sky.setSky(S.sky, w, flicker);
    renderer.toneMappingExposure = exposure;
    water.setLight(Math.max(0.12, (0.18 + S.sky.day * 0.82) * (1 - w.dark * 0.5)) + flicker * 0.5);
    veg.setWind(0.7 + w.wind * 1.6);

    // rain around the camera
    rain.visible = w.rain > 0.02 && !api.under;   // no rain deep under the ruins
    if (rain.visible) {
      rainMat.opacity = 0.18 + w.rain * 0.42;
      rainMat.color.setRGB(0.75, 0.82, 0.9).multiplyScalar(0.35 + S.sky.day * 0.65 + flicker);
      const fall = (16 + w.rain * 8) * dt, slant = w.wind * 0.35, len = 0.6 + w.rain * 0.5;
      for (let i = 0; i < N; i++) {
        let y = drops[i * 3 + 1] - fall;
        if (y < 0) { y += TOP; drops[i * 3] = (rnd() - 0.5) * BOX * 2; drops[i * 3 + 2] = (rnd() - 0.5) * BOX * 2; }
        drops[i * 3 + 1] = y;
        const x = cam.x + drops[i * 3], z = cam.z + drops[i * 3 + 2], yy = cam.y - 6 + y;
        const o = i * 6;
        pos[o] = x; pos[o + 1] = yy; pos[o + 2] = z;
        pos[o + 3] = x + slant * len; pos[o + 4] = yy + len; pos[o + 5] = z + slant * len * 0.4;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }

    // the blue lights: only in the dark, brightest after midnight
    const n = api.beaconOff ? 0 : Math.max(0, Math.min(1, (S.sky.night - 0.6) * 2.5));   // the heart asleep: no more lights
    const pulse = 0.75 + Math.sin(time * 0.9) * 0.25;
    ringMat.opacity = n * pulse * 0.9;
    ring.rotation.z = time * 0.05;
    column.material.opacity = n * pulse * 0.28;
    ring.visible = column.visible = n > 0.01;
    for (const sp of sparks) {
      const u = sp.userData;
      u.h += u.v * dt; if (u.h > 12) u.h = 0;
      u.a += dt * 0.2;
      sp.position.set(TEMPLE.x + Math.cos(u.a) * u.r, ruinsY + 0.5 + u.h, TEMPLE.z + Math.sin(u.a) * u.r);
      sp.material.opacity = n * (1 - u.h / 12) * 0.9;
      sp.visible = n > 0.01;
    }
    return S;
  }
  const api = { update, state: S, force: null, under: false, beaconOff: false };   // force: a weather kind to show (tests and screenshots)
  return api;
}
