// LOST ISLAND: water and sand effects around the castaway (version 1.4, splash made realistic in 1.5).
// A splash has several layers, as in big open-world games:
// - the water surface itself: a crater where he lands, then rings racing outwards and a swell (world/water.js)
// - churned white foam on the surface at the impact, breaking up as it fades (world/water.js)
// - a crown: a thin sheet of water thrown up around him that rises, tears at the top and falls back
// - streaking droplets: fast drops are drawn stretched along their path and vanish when they fall back in
// - a little mist
// Also: kicks of spray at every step through the shallows, a swimming wake with stroke splashes, drops falling
// from him while he is wet, and footprints in the sand. Everything is pooled: nothing new is made while playing.
import * as THREE from '../../vendor/three.module.js';

// ---- streaking droplets: moved on the graphics card from where and when they were thrown ----
const DROP_VERT = `
attribute vec3 aStart; attribute vec3 aVel; attribute vec2 aInfo;   // aInfo: start time, size
uniform float uTime; varying vec2 vUv; varying float vA;
void main() {
  float t = uTime - aInfo.x;
  vec3 v = aVel + vec3(0.0, -9.8 * t, 0.0);
  vec3 c = aStart + aVel * t + vec3(0.0, -4.9 * t * t, 0.0);
  float alive = step(0.0, t) * step(t, 1.6) * step(aStart.y - 0.15, c.y + 0.25 * step(0.0, v.y));   // gone once it falls back in
  vec3 dir = length(v) > 0.01 ? normalize(v) : vec3(0.0, 1.0, 0.0);
  vec3 view = normalize(cameraPosition - c);
  vec3 side = normalize(cross(dir, view) + vec3(1e-4));
  float len = aInfo.y * (1.0 + length(v) * 0.09);
  vec3 p = c + dir * (uv.y - 0.5) * len + side * (uv.x - 0.5) * aInfo.y * 0.55;
  vUv = uv; vA = alive * (1.0 - smoothstep(0.9, 1.6, t));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const DROP_FRAG = `
varying vec2 vUv; varying float vA;
void main() {
  vec2 q = vUv - 0.5; q.y *= 0.5;
  float a = smoothstep(0.25, 0.05, length(q)) * vA;
  if (a < 0.02) discard;
  gl_FragColor = vec4(vec3(0.9, 0.96, 1.0) * (0.9 + 0.3 * (1.0 - vUv.y)), a * 0.9);
  #include <colorspace_fragment>
}`;
// ---- the crown: an open cylinder whose top edge rises, tears and falls ----
const CROWN_VERT = `
uniform float uT, uPow; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
void main() {
  vUv = uv;
  float t = uT, h = uPow * 0.75 * sin(min(t * 1.25, 1.0) * 3.14159) * (1.0 - t * 0.35);
  float r = 0.22 + uPow * 0.15 + t * (0.45 + uPow * 0.3);
  vec3 p = position; float a = atan(p.z, p.x);
  float lip = uv.y * uv.y;   // the top flares outwards like a crown
  vec3 q = vec3(cos(a) * (r + lip * 0.22 * uPow), uv.y * h, sin(a) * (r + lip * 0.22 * uPow));
  vec4 w = modelMatrix * vec4(q, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * vec3(cos(a), 0.3, sin(a)));
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const CROWN_FRAG = `
uniform float uT, uSeed; uniform vec3 uSky; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float n = noise(vec2(vUv.x * 26.0 + uSeed, vUv.y * 3.0)) * 0.6 + noise(vec2(vUv.x * 70.0 - uSeed, vUv.y * 8.0 - uT * 4.0)) * 0.4;
  float top = 1.0 - smoothstep(0.35 + n * 0.55 - uT * 0.35, 0.95 + n * 0.3 - uT * 0.35, vUv.y);   // a torn, uneven top edge
  float holes = smoothstep(0.25 + uT * 0.6, 0.55 + uT * 0.6, n);                                  // it breaks up as it falls
  float streaks = smoothstep(0.35, 0.75, noise(vec2(vUv.x * 120.0 + uSeed, vUv.y * 1.2)));            // torn into vertical streaks of water
  float a = top * holes * streaks * smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.55, 1.0, uT)) * 0.7;
  a *= smoothstep(0.9, 2.6, length(cameraPosition - vW));   // seen from inside it, it would only be a blur: fade it
  if (a < 0.02) discard;
  vec3 V = normalize(cameraPosition - vW);
  float fres = pow(1.0 - abs(dot(normalize(vN), V)), 2.0);
  vec3 col = mix(vec3(0.82, 0.93, 0.97), uSky, 0.25) + fres * 0.25 + (1.0 - vUv.y) * 0.08;
  gl_FragColor = vec4(col, a * (0.55 + fres * 0.45));
  #include <colorspace_fragment>
}`;

function footTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 70, 4, 32, 70, 40); grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(1, 'rgba(255,255,255,0.55)');
  g.fillStyle = grad;
  g.beginPath(); g.ellipse(32, 80, 15, 34, 0, 0, Math.PI * 2); g.fill();                 // sole
  g.beginPath(); g.ellipse(30, 112, 12, 12, 0, 0, Math.PI * 2); g.fill();                // heel
  [[21, 34, 7], [31, 30, 6], [39, 32, 5], [45, 36, 4.5], [49, 42, 4]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); });   // toes
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createWaterFX(scene, island, water, fx, audio) {
  let clock = 0;
  // ---- droplets ----
  const DN = 400;
  const dGeo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1));
  const aStart = new Float32Array(DN * 3), aVel = new Float32Array(DN * 3), aInfo = new Float32Array(DN * 2).fill(-100);
  dGeo.setAttribute('aStart', new THREE.InstancedBufferAttribute(aStart, 3)); dGeo.setAttribute('aVel', new THREE.InstancedBufferAttribute(aVel, 3)); dGeo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(aInfo, 2));
  dGeo.instanceCount = DN;
  const dMat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: DROP_VERT, fragmentShader: DROP_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const dMesh = new THREE.Mesh(dGeo, dMat); dMesh.frustumCulled = false; dMesh.renderOrder = 6; scene.add(dMesh);
  let nextD = 0, lastDrop = -100;
  /** n drops from (x, y, z): speed out, speed up, a push (dx, dz), size */
  function droplets(x, y, z, n, out, up, dx = 0, dz = 0, size = 0.09) {
    for (let k = 0; k < n; k++) {
      const i = nextD; nextD = (nextD + 1) % DN;
      const a = Math.random() * Math.PI * 2, r = Math.random() * 0.35, s = out * (0.3 + Math.random() * 0.9);
      aStart[i * 3] = x + Math.cos(a) * r; aStart[i * 3 + 1] = y; aStart[i * 3 + 2] = z + Math.sin(a) * r;
      aVel[i * 3] = Math.cos(a) * s + dx * (0.4 + Math.random()); aVel[i * 3 + 1] = up * (0.35 + Math.random() * 0.9); aVel[i * 3 + 2] = Math.sin(a) * s + dz * (0.4 + Math.random());
      aInfo[i * 2] = clock + Math.random() * 0.06; aInfo[i * 2 + 1] = size * (0.6 + Math.random() * 0.8);
    }
    for (const k of ['aStart', 'aVel', 'aInfo']) dGeo.attributes[k].needsUpdate = true;
    lastDrop = clock;
  }

  // ---- crowns ----
  const crownGeo = new THREE.CylinderGeometry(1, 1, 1, 40, 6, true);
  const crowns = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(crownGeo, new THREE.ShaderMaterial({ uniforms: { uT: { value: 1 }, uPow: { value: 1 }, uSeed: { value: 0 }, uSky: { value: new THREE.Color(0.6, 0.8, 0.9) } }, vertexShader: CROWN_VERT, fragmentShader: CROWN_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
    crowns.push({ m, t: 1, life: 1 });
  }
  let nextC = 0;
  function crown(x, y, z, power) {
    const c = crowns[nextC]; nextC = (nextC + 1) % crowns.length;
    c.t = 0; c.life = 0.75 + power * 0.25; c.m.position.set(x, y - 0.05, z);
    c.m.material.uniforms.uPow.value = power; c.m.material.uniforms.uSeed.value = Math.random() * 100; c.m.visible = true;
  }

  /** a full splash: power about 0.3 (a stroke) to 2 (a big jump) */
  function splash(x, z, power, dx = 0, dz = 0) {
    const y = water.surfaceY(x, z);
    water.drop(x, z, Math.min(1.6, 0.35 + power * 0.6));
    droplets(x, y, z, Math.round(30 + power * 60), 0.9 + power * 0.9, 2.4 + power * 2.2, dx, dz, 0.05 + power * 0.015);
    if (power > 0.6) crown(x, y, z, Math.min(1.4, power * 0.7));
    fx.emit('mist', x, y + 0.3, z, { n: Math.round(3 + power * 6), power: 0.6 + power * 0.3 });
    if (api.onSplash) api.onSplash(power);
  }

  // ---- footprints in the sand ----
  const footMap = footTexture(), footGeo = new THREE.PlaneGeometry(0.15, 0.3); footGeo.rotateX(-Math.PI / 2);
  const feet = [];
  for (let i = 0; i < 60; i++) {
    const m = new THREE.Mesh(footGeo, new THREE.MeshBasicMaterial({ map: footMap, color: 0x6b4f2c, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.visible = false; m.renderOrder = 1; scene.add(m);
    feet.push({ m, age: 0, life: 1, peak: 0 });
  }
  let nextFoot = 0, side = 1;
  function footprint(x, z, yaw) {
    side = -side;
    const px = x + Math.cos(yaw) * 0.11 * side, pz = z - Math.sin(yaw) * 0.11 * side;
    const h = island.heightAt(px, pz);
    if (island.surfaceName(px, pz) !== 'sand' || h < 0.05) return false;
    const f = feet[nextFoot]; nextFoot = (nextFoot + 1) % feet.length;
    const wet = h < 0.7;   // the wet sand by the waterline: deeper, darker prints, washed away sooner
    f.age = 0; f.life = wet ? 14 : 45; f.peak = wet ? 0.85 : 0.7;
    f.m.position.set(px, h + 0.06, pz); f.m.rotation.set(0, yaw + Math.PI, 0); f.m.scale.x = side;   // left and right feet
    f.m.visible = true; return true;
  }

  // ---- following the castaway ----
  let prevMode = 'ground', prevVy = 0, wakeT = 0, strokeT = 0, dripT = 0, wadeT = 0, arm = 1;
  const S = { splashes: 0, prints: 0, rings: 0 };   // counters (tests): big splashes, footprints, splashes moving the water now

  const api = {
    onSplash: null,   // called with the power of each big splash (first person: drops on the screen)
    stats: S, footprint, splash,
    /** ctx = { wet (0..1), active (playing) } */
    update(dt, time, player, ctx) {
      clock = time; dMat.uniforms.uTime.value = time;
      dMesh.visible = time - lastDrop < 2;
      if (ctx.active) {
        const x = player.x, z = player.z, yaw = player.yaw, fwdX = Math.sin(yaw), fwdZ = Math.cos(yaw);
        const surf = water.surfaceY(x, z), ground = island.heightAt(x, z);
        const legsDeep = surf - Math.max(ground, player.y);   // water around the legs while standing
        const moving = player.speed > 0.6;
        // jumping or running into deep water: the big splash
        if (player.mode === 'swim' && prevMode !== 'swim') {
          const power = Math.min(2.2, 0.8 + Math.max(0, -prevVy) * 0.12 + player.speed * 0.12);
          splash(x, z, power, fwdX * player.speed * 0.25, fwdZ * player.speed * 0.25);
          if (power > 1.4) setTimeout(() => audio.splash(), 120);
          S.splashes++;
        }
        if (player.mode === 'swim') {
          if (moving) {
            // the wake: the water parts behind him; spray from each arm stroke, left and right in turn
            if ((wakeT -= dt) <= 0) { wakeT = 0.4; water.drop(x - fwdX * 0.7, z - fwdZ * 0.7, 0.32); }
            if ((strokeT -= dt) <= 0) {
              strokeT = 0.48; arm = -arm;
              const hx = x + fwdX * 0.7 + Math.cos(yaw) * 0.3 * arm, hz = z + fwdZ * 0.7 - Math.sin(yaw) * 0.3 * arm;
              droplets(hx, water.surfaceY(hx, hz), hz, 14, 0.8, 2.4, fwdX * 0.8, fwdZ * 0.8, 0.06);
              water.drop(hx, hz, 0.22);
            }
          } else if ((wakeT -= dt) <= 0) { wakeT = 1.2; water.drop(x, z, 0.2); }   // treading water: gentle rings
        } else if (legsDeep > 0.04 && player.mode === 'ground') {
          // wading in the shallows: each step kicks up spray and sends out ripples
          for (const ev of player.events) if (ev === 'step') {
            const run = player.speed > 4;
            droplets(x + fwdX * 0.25, surf + 0.02, z + fwdZ * 0.25, run ? 26 : 12, run ? 1.2 : 0.7, run ? 3.2 : 2, fwdX * player.speed * 0.35, fwdZ * player.speed * 0.35, 0.06);
            water.drop(x, z, Math.min(0.7, 0.2 + legsDeep * 0.5 + (run ? 0.2 : 0)));
          }
          if (!moving && (wadeT -= dt) <= 0) { wadeT = 1.6; water.drop(x, z, 0.15); }
          for (const ev of player.events) if (ev === 'land') { splash(x, z, 0.9); S.splashes++; }
        } else if (player.mode === 'ground') {
          for (const ev of player.events) if (ev === 'step' && footprint(x, z, yaw)) S.prints++;
        }
        // still wet: drops fall from him (more just after leaving the water)
        if (player.mode !== 'swim' && ctx.wet > 0.35 && (dripT -= dt) <= 0) {
          dripT = 0.05 + (1 - ctx.wet) * 0.25;
          fx.emit('drip', x + (Math.random() - 0.5) * 0.45, player.y + 0.35 + Math.random() * 1.2, z + (Math.random() - 0.5) * 0.45);
        }
        prevMode = player.mode; prevVy = player.vy;
      }
      S.rings = water.activeDrops();
      for (const c of crowns) {
        if (c.t >= 1) { c.m.visible = false; continue; }
        c.t = Math.min(1, c.t + dt / c.life); c.m.material.uniforms.uT.value = c.t;
      }
      for (const f of feet) {
        if (!f.m.visible) continue;
        f.age += dt;
        const k = f.age / f.life;
        if (k >= 1) { f.m.visible = false; continue; }
        f.m.material.opacity = f.peak * Math.min(1, f.age * 4) * (1 - k * k);
      }
    }
  };
  return api;
}
