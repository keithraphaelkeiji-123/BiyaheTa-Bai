// DRIFT CITY: rain and sparks.
// - rain: thin streaks falling in a box that moves with the camera (so it is always around you), slanted
//   by the wind and by how fast you drive; more drops on higher graphics. One draw call.
// - sparks: bright orange flecks that fly from the car when it scrapes or hits something hard, then fall.
import * as THREE from '../../vendor/three.module.js';

export function createRain(scene, quality) {
  const N = [500, 1100, 1800][quality] || 800, BOX = 34, H = 22;
  const pos = new Float32Array(N * 6), drops = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { drops[i * 3] = (Math.random() - 0.5) * BOX * 2; drops[i * 3 + 1] = Math.random() * H; drops[i * 3 + 2] = (Math.random() - 0.5) * BOX * 2; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const mat = new THREE.LineBasicMaterial({ color: '#aebde0', transparent: true, opacity: 0.32, depthWrite: false });
  const lines = new THREE.LineSegments(geo, mat); lines.frustumCulled = false; lines.name = 'rain';
  scene.add(lines);
  const FALL = 17;
  return {
    lines,
    set on(v) { lines.visible = !!v; },
    get on() { return lines.visible; },
    /** how hard it rains, 0..1: fewer and fainter drops in light rain */
    set amount(a) { lines.visible = a > 0.03; geo.setDrawRange(0, Math.round(N * Math.min(1, 0.25 + a * 0.75)) * 2); mat.opacity = 0.14 + a * 0.24; },
    /** camera position, car velocity, night 0..1 (rain is lit by the city at night, greyer by day) */
    update(dt, cam, vx, vz, night) {
      if (!lines.visible) return;
      mat.color.setRGB(0.62 + night * 0.15, 0.68 + night * 0.05, 0.85 + night * 0.15);
      const wx = 1.5 - vx * 0.35, wz = -vz * 0.35;   // the drops seem to come at you as you drive
      for (let i = 0; i < N; i++) {
        let x = drops[i * 3], y = drops[i * 3 + 1] - FALL * dt, z = drops[i * 3 + 2];
        x += wx * dt; z += wz * dt;
        if (y < 0) { y += H; x = (Math.random() - 0.5) * BOX * 2; z = (Math.random() - 0.5) * BOX * 2; }
        if (x < -BOX) x += BOX * 2; else if (x > BOX) x -= BOX * 2;
        if (z < -BOX) z += BOX * 2; else if (z > BOX) z -= BOX * 2;
        drops[i * 3] = x; drops[i * 3 + 1] = y; drops[i * 3 + 2] = z;
        const X = cam.x + x, Y = cam.y - 6 + y, Z = cam.z + z, k = 0.045;   // streak length follows the fall
        pos[i * 6] = X; pos[i * 6 + 1] = Y; pos[i * 6 + 2] = Z;
        pos[i * 6 + 3] = X - wx * k; pos[i * 6 + 4] = Y + FALL * k; pos[i * 6 + 5] = Z - wz * k;
      }
      geo.attributes.position.needsUpdate = true;
    }
  };
}

export function createSparks(scene) {
  const N = 120;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), parts = [];
  for (let i = 0; i < N; i++) { parts.push({ life: 1, max: 1, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0 }); pos[i * 3 + 1] = -50; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.12, vertexColors: true, toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.visible = false; pts.frustumCulled = false; pts.name = 'sparks'; scene.add(pts);
  let next = 0, lastHit = 0;
  return {
    points: pts,
    get count() { return parts.filter(p => p.life < p.max).length; },
    /** call every frame with the car: a hard hit or scrape throws sparks from the side that touched */
    update(c, dt, now) {
      if (c.impact > 2.5 && now - lastHit > 0.06) {
        lastHit = now;
        const sp = Math.hypot(c.vx, c.vz) || 1, n = Math.min(40, 8 + c.impact * 3);
        // the touching point: ahead of the car in the direction it was moving
        const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), hx = c.x + fx * 1.8, hz = c.z + fz * 1.8;
        for (let k = 0; k < n; k++) {
          const p = parts[next]; next = (next + 1) % N;
          p.life = 0; p.max = 0.35 + Math.random() * 0.45;
          p.x = hx + (Math.random() - 0.5) * 1.6; p.floor = (c.y || 0) + 0.02; p.y = p.floor + 0.33 + Math.random() * 0.3; p.z = hz + (Math.random() - 0.5) * 1.6;
          p.vx = c.vx / sp * 3 + (Math.random() - 0.5) * 7; p.vy = 1 + Math.random() * 4; p.vz = c.vz / sp * 3 + (Math.random() - 0.5) * 7;
        }
      }
      pts.visible = parts.some(p => p.life < p.max);   // nothing flying: nothing to draw
      for (let i = 0; i < N; i++) {
        const p = parts[i];
        if (p.life >= p.max) { pos[i * 3 + 1] = -50; continue; }
        p.life += dt; p.vy -= 12 * dt; p.x += p.vx * dt; p.y = Math.max(p.floor || 0.02, p.y + p.vy * dt); p.z += p.vz * dt;
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        const k = 1 - p.life / p.max;
        col[i * 3] = 4 * k; col[i * 3 + 1] = 1.8 * k * k; col[i * 3 + 2] = 0.3 * k * k * k;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    }
  };
}

/** a soft round dot, used for spray mist */
function softDot() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/**
 * Tyre spray: on a wet road the tyres throw up a fine mist of water behind the car. The faster you
 * go, the more spray; a slide throws extra. At night the mist picks up the red of the tail lights.
 */
export function createSpray(scene, quality) {
  const N = [160, 280, 400][quality] || 200;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), parts = [];
  for (let i = 0; i < N; i++) { parts.push({ life: 1, max: 1, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0 }); pos[i * 3 + 1] = -50; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.9, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.visible = false; pts.frustumCulled = false; pts.name = 'spray'; scene.add(pts);
  let next = 0, carry = 0;
  return {
    on: true, points: pts,
    get count() { return parts.filter(p => p.life < p.max).length; },
    /** car, dt, night 0..1, wet: is the car on a wet road (not grass) */
    update(c, dt, night, wet) {
      const sp = Math.hypot(c.vx, c.vz);
      if (this.on && wet && sp > 5) {
        carry += dt * Math.min(140, (sp - 5) * 4 + Math.abs(c.slip || 0) * 120);
        const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), sx = fz, sz = -fx;
        while (carry >= 1) {
          carry -= 1;
          const p = parts[next]; next = (next + 1) % N;
          const side = Math.random() < 0.5 ? -0.85 : 0.85, rear = Math.random() < 0.75 ? -1.3 : 1.35;
          p.life = 0; p.max = 0.5 + Math.random() * 0.7;
          p.x = c.x + fx * rear + sx * side; p.floor = (c.y || 0) + 0.05; p.y = p.floor + 0.1; p.z = c.z + fz * rear + sz * side;
          // thrown up and back, and left behind as the car drives on (keeps only part of the car's speed)
          const keep = 0.35 + Math.random() * 0.25;
          p.vx = c.vx * keep + sx * side * (0.6 + Math.random()) + (Math.random() - 0.5) * 1.5;
          p.vy = 0.8 + Math.random() * 1.6;
          p.vz = c.vz * keep + sz * side * (0.6 + Math.random()) + (Math.random() - 0.5) * 1.5;
        }
      } else carry = 0;
      pts.visible = parts.some(p => p.life < p.max);
      const r = 0.07 + night * 0.05, g = 0.075 + night * 0.02, b = 0.085 + night * 0.04;
      for (let i = 0; i < N; i++) {
        const p = parts[i];
        if (p.life >= p.max) { pos[i * 3 + 1] = -50; continue; }
        p.life += dt; p.vy -= 3 * dt;
        const drag = Math.exp(-2.2 * dt); p.vx *= drag; p.vz *= drag;
        p.x += p.vx * dt; p.y = Math.max(p.floor || 0.05, p.y + p.vy * dt); p.z += p.vz * dt;
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        const t = p.life / p.max, k = Math.sin(Math.PI * Math.min(1, t * 1.4)) * (1 - t);   // fades in fast, out slowly
        col[i * 3] = r * k * (1 + night * 1.2 * (1 - t)); col[i * 3 + 1] = g * k; col[i * 3 + 2] = b * k;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    }
  };
}
