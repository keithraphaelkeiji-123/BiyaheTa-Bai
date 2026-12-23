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
  pts.frustumCulled = false; pts.name = 'sparks'; scene.add(pts);
  let next = 0, lastHit = 0;
  return {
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
          p.x = hx + (Math.random() - 0.5) * 1.6; p.y = 0.35 + Math.random() * 0.3; p.z = hz + (Math.random() - 0.5) * 1.6;
          p.vx = c.vx / sp * 3 + (Math.random() - 0.5) * 7; p.vy = 1 + Math.random() * 4; p.vz = c.vz / sp * 3 + (Math.random() - 0.5) * 7;
        }
      }
      for (let i = 0; i < N; i++) {
        const p = parts[i];
        if (p.life >= p.max) { pos[i * 3 + 1] = -50; continue; }
        p.life += dt; p.vy -= 12 * dt; p.x += p.vx * dt; p.y = Math.max(0.02, p.y + p.vy * dt); p.z += p.vz * dt;
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        const k = 1 - p.life / p.max;
        col[i * 3] = 4 * k; col[i * 3 + 1] = 1.8 * k * k; col[i * 3 + 2] = 0.3 * k * k * k;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    }
  };
}
