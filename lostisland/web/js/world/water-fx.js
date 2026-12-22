// LOST ISLAND: water and sand effects around the castaway (version 1.4).
// - jumping or running into deep water: a big splash of spray and rings spreading out on the waves
// - wading through the shallows: a kick of spray and a ripple at every step, small ripples around the legs
// - swimming: a foamy wake, ripples trailing behind and a splash from every arm stroke; gentle rings while treading
// - coming out of the water: drops keep falling from him while he is still wet
// - walking on sand: footprints that fade after a while (darker in wet sand, washed away sooner near the water)
// Uses the particle pool in fx.js, a small pool of ripple rings and a pool of footprints: nothing new is made while playing.
import * as THREE from '../../vendor/three.module.js';

const RING_VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RING_FRAG = `
uniform float uT, uStr; varying vec2 vUv;
void main() {
  vec2 q = vUv - 0.5; float ang = atan(q.y, q.x);
  float d = length(q) * 2.0 + (sin(ang * 7.0 + uT * 4.0) * 0.5 + sin(ang * 13.0 - uT * 6.0) * 0.3) * 0.025;   // a slightly uneven, natural edge
  float r1 = 0.35 + uT * 0.6, r2 = 0.15 + uT * 0.55;
  float ring = exp(-pow((d - r1) / 0.035, 2.0)) + 0.5 * exp(-pow((d - r2) / 0.03, 2.0));
  float a = ring * (1.0 - uT) * (1.0 - uT) * uStr * 0.75 * smoothstep(1.0, 0.9, d);
  if (a < 0.01) discard;
  gl_FragColor = vec4(vec3(0.93, 0.98, 1.0), a);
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
  // ---- ripple rings, lying on the water ----
  const ringGeo = new THREE.PlaneGeometry(1, 1); ringGeo.rotateX(-Math.PI / 2);
  const rings = [];
  for (let i = 0; i < 28; i++) {
    const m = new THREE.Mesh(ringGeo, new THREE.ShaderMaterial({ uniforms: { uT: { value: 1 }, uStr: { value: 0 } }, vertexShader: RING_VERT, fragmentShader: RING_FRAG, transparent: true, depthWrite: false }));
    m.visible = false; m.renderOrder = 3; m.frustumCulled = false; scene.add(m);
    rings.push({ m, t: 1, life: 1, size: 1, delay: 0, x: 0, z: 0 });
  }
  let nextRing = 0;
  function ring(x, z, size = 1.5, strength = 0.7, life = 1.4, delay = 0) {
    const r = rings[nextRing]; nextRing = (nextRing + 1) % rings.length;
    Object.assign(r, { t: 0, life, size, delay, x, z }); r.m.material.uniforms.uStr.value = strength; r.m.visible = false;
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
  let prevMode = 'ground', prevVy = 0, wakeT = 0, strokeT = 0, dripT = 0, wadeT = 0, arm = 1, inWaterFor = 0;
  const S = { splashes: 0, prints: 0 };   // counters (tests): big splashes, footprints left   // counters (tests)

  return {
    stats: S, ring, footprint,
    /** ctx = { wet (0..1), active (playing) } */
    update(dt, time, player, ctx) {
      if (ctx.active) {
        const x = player.x, z = player.z, yaw = player.yaw, fwdX = Math.sin(yaw), fwdZ = Math.cos(yaw);
        const surf = water.surfaceY(x, z), ground = island.heightAt(x, z);
        const legsDeep = surf - Math.max(ground, player.y);   // water around the legs while standing
        const moving = player.speed > 0.6;
        // jumping or running into deep water: the big splash
        if (player.mode === 'swim' && prevMode !== 'swim') {
          const power = Math.min(2.2, 0.8 + Math.max(0, -prevVy) * 0.12 + player.speed * 0.12);
          fx.emit('spray', x, surf + 0.1, z, { n: Math.round(36 + 30 * power), power: 0.75 + power * 0.35, dx: fwdX * player.speed * 0.25, dz: fwdZ * player.speed * 0.25 });
          for (let k = 0; k < 3; k++) ring(x, z, 2.2 + k * 1.6 + power, 0.9 - k * 0.15, 1.6 + k * 0.4, k * 0.18);
          if (power > 1.4) setTimeout(() => audio.splash(), 120);
          S.splashes++; inWaterFor = 0;
        }
        if (player.mode === 'swim') {
          inWaterFor += dt;
          if (moving) {
            // the wake: foam along both sides and ripples trailing behind
            if ((wakeT -= dt) <= 0) {
              wakeT = 0.14;
              const sx = Math.cos(yaw), sz = -Math.sin(yaw);
              for (const s of [-1, 1]) fx.emit('wake', x + sx * 0.35 * s - fwdX * 0.3, surf + 0.03, z + sz * 0.35 * s - fwdZ * 0.3, { dx: sx * s * 0.5 - fwdX * 0.3, dz: sz * s * 0.5 - fwdZ * 0.3 });
              ring(x - fwdX * 0.6, z - fwdZ * 0.6, 1.4 + player.speed * 0.3, 0.75, 1.5);
            }
            // a splash at every arm stroke, left and right in turn
            if ((strokeT -= dt) <= 0) {
              strokeT = 0.48; arm = -arm;
              fx.emit('kick', x + fwdX * 0.7 + Math.cos(yaw) * 0.3 * arm, surf + 0.05, z + fwdZ * 0.7 - Math.sin(yaw) * 0.3 * arm, { n: 8, power: 0.9, dx: fwdX * 0.6, dz: fwdZ * 0.6 });
            }
          } else if ((wakeT -= dt) <= 0) { wakeT = 1.1; ring(x, z, 1.6, 0.35, 1.8); }   // treading water: gentle rings
        } else if (legsDeep > 0.04 && player.mode === 'ground') {
          // wading in the shallows
          for (const ev of player.events) if (ev === 'step') {
            fx.emit('kick', x + fwdX * 0.2, surf + 0.02, z + fwdZ * 0.2, { n: player.speed > 4 ? 14 : 7, power: player.speed > 4 ? 1.4 : 0.8, dx: fwdX * player.speed * 0.3, dz: fwdZ * player.speed * 0.3 });
            ring(x, z, 0.9 + Math.min(legsDeep, 1) * 0.8, 0.6, 1.1);
          }
          if (moving && (wadeT -= dt) <= 0) { wadeT = 0.22; ring(x, z, 0.7 + Math.min(legsDeep, 1), 0.35, 0.9); }
          if (!moving && (wadeT -= dt) <= 0) { wadeT = 1.4; ring(x, z, 0.9, 0.25, 1.6); }
          for (const ev of player.events) if (ev === 'land') { fx.emit('spray', x, surf + 0.05, z, { n: 30, power: 0.8 }); ring(x, z, 2, 0.8, 1.4); S.splashes++; }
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
      // the rings follow the waves and grow; the footprints fade
      S.rings = 0;
      for (const r of rings) {
        if (r.t >= 1) { r.m.visible = false; continue; }
        S.rings++;
        if (r.delay > 0) { r.delay -= dt; continue; }
        r.t = Math.min(1, r.t + dt / r.life);
        const s = r.size * (0.35 + r.t);
        r.m.visible = r.t < 1; r.m.scale.set(s, 1, s);
        r.m.position.set(r.x, water.surfaceY(r.x, r.z) + 0.03, r.z);
        r.m.material.uniforms.uT.value = r.t;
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
}
