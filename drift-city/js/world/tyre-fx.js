// DRIFT CITY: tyre effects.
// - skid marks: dark rubber lines on the road where a tyre slides (drifts, handbrake, hard braking, wheelspin).
//   They stay for a while; the oldest are reused when the store is full (1 600 pieces, one draw call).
// - tyre smoke: puffs from sliding or spinning rear tyres that rise, grow and fade (one draw call). On grass the
//   wheels throw up brown dust and leave no rubber.
import * as THREE from '../../vendor/three.module.js';

const MAX_MARKS = 1600, MAX_PUFFS = 240;

/** what each wheel is doing: 0 = rolling, up to 1 = sliding hard. Pure function (tested in Node). */
export function wheelSlide(c) {
  if (c.speed < 1.5) return { front: 0, rear: 0 };
  const side = Math.min(1, Math.max(0, (Math.abs(c.slip) - 0.12) / 0.25));
  const spin = c.rearSlide * Math.min(1, c.throttle * 1.5);
  const lock = c.handbrake ? 1 : 0;
  const brake = c.braking > 0.75 && c.speed > 7 ? (c.braking - 0.75) * 2.5 : 0;
  return { front: Math.max(side * 0.6, brake * 0.7), rear: Math.min(1, Math.max(side, spin, lock, brake * 0.5)) };
}

export function createTyreFx(scene, T, quality) {
  // ---- skid marks ----
  const pos = new Float32Array(MAX_MARKS * 4 * 3), col = new Float32Array(MAX_MARKS * 4 * 4), idx = [];
  for (let i = 0; i < MAX_MARKS; i++) { const b = i * 4; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const markMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const marks = new THREE.Mesh(geo, markMat); marks.frustumCulled = false; marks.renderOrder = 1; marks.name = 'skidmarks';
  scene.add(marks);
  let next = 0, count = 0, smoking = true; const fresh = [];   // fresh: marks added since the last upload
  const last = [null, null, null, null];

  // ---- smoke ----
  const pPos = new Float32Array(MAX_PUFFS * 3), pSize = new Float32Array(MAX_PUFFS), pAlpha = new Float32Array(MAX_PUFFS), pTint = new Float32Array(MAX_PUFFS * 3);
  const puffs = [];
  for (let i = 0; i < MAX_PUFFS; i++) puffs.push({ life: 0, max: 1, x: 0, y: -100, z: 0, vx: 0, vy: 0, vz: 0, s0: 1, s1: 3, a: 0.5, dust: false });
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('size', new THREE.BufferAttribute(pSize, 1).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('alpha', new THREE.BufferAttribute(pAlpha, 1).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('tint', new THREE.BufferAttribute(pTint, 3).setUsage(THREE.DynamicDrawUsage));
  pGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const smokeMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: T.glow }, uScale: { value: 400 }, uLight: { value: 1 } },
    vertexShader: `attribute float size; attribute float alpha; attribute vec3 tint; varying float vA; varying vec3 vT; uniform float uScale;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv; vA = alpha; vT = tint; }`,
    fragmentShader: `uniform sampler2D map; uniform float uLight; varying float vA; varying vec3 vT;
      void main() { float a = smoothstep(0.0, 0.75, texture2D(map, gl_PointCoord).a) * vA; if (a < 0.01) discard; gl_FragColor = vec4(vT * uLight, a); }`,
    transparent: true, depthWrite: false
  });
  const smoke = new THREE.Points(pGeo, smokeMat); smoke.frustumCulled = false; smoke.renderOrder = 3; smoke.name = 'smoke';
  scene.add(smoke);
  let pNext = 0, emitAcc = 0, engAcc = 0;

  const wheelPos = (c, i) => {   // 0 front-left, 1 front-right, 2 rear-left, 3 rear-right (world x, z)
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), lx = Math.cos(c.yaw), lz = -Math.sin(c.yaw);
    const along = i < 2 ? c.a : -c.b, side = (i % 2 === 0 ? 1 : -1) * c.spec.track / 2;
    return [c.x + fx * along + lx * side, c.z + fz * along + lz * side];
  };
  function addMark(ax, az, bx, bz, y, strength, ya = y) {
    const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, w = 0.12;
    const nx = -dz / l * w, nz = dx / l * w;
    const b = next * 4, p = b * 3, q = b * 4;
    pos.set([ax + nx, ya, az + nz, ax - nx, ya, az - nz, bx + nx, y, bz + nz, bx - nx, y, bz - nz], p);
    const a = 0.25 + strength * 0.5;
    fresh.push(next);
    for (let k = 0; k < 4; k++) col.set([0.04, 0.04, 0.045, a], q + k * 4);
    next = (next + 1) % MAX_MARKS; count = Math.min(MAX_MARKS, count + 1);
  }
  function puff(x, y, z, c, dust) {
    const p = puffs[pNext]; pNext = (pNext + 1) % MAX_PUFFS;
    p.dark = 1; p.life = 0; p.max = dust ? 1.4 : 1.8 + Math.random() * 0.9;
    p.x = x + (Math.random() - 0.5) * 0.4; p.y = y + 0.25; p.z = z + (Math.random() - 0.5) * 0.4;
    p.vx = c.vx * 0.15 + (Math.random() - 0.5) * 1.2; p.vy = 0.5 + Math.random() * 0.7; p.vz = c.vz * 0.15 + (Math.random() - 0.5) * 1.2;
    p.s0 = 0.5 + Math.random() * 0.3; p.s1 = (dust ? 1.8 : 3.4) + Math.random() * 1.6; p.a = dust ? 0.24 : 0.62; p.dust = dust;
  }

  return {
    marks, smoke,
    /** dark smoke from under the bonnet of a badly damaged car; k 0..1 */
    engineSmoke(c, dt, k) {
      engAcc += dt * (3 + 13 * k); while (engAcc >= 1) { engAcc -= 1; puff(c.x + Math.sin(c.yaw) * (c.a + 0.25), c.y + 0.55, c.z + Math.cos(c.yaw) * (c.a + 0.25), c, false); const p = puffs[(pNext + MAX_PUFFS - 1) % MAX_PUFFS]; p.dark = 1 - 0.75 * k; p.s1 = 1.6; p.a = 0.3 + 0.3 * k; p.vx = c.vx * 0.55; p.vz = c.vz * 0.55; p.vy = 1.3; }
    },
    get markCount() { return count; },
    /** light: 0 (night) .. 1 (day) for the smoke colour; viewport height in pixels for point sizes */
    update(c, dt, world, light, viewH) {
      smokeMat.uniforms.uLight.value = 0.35 + 0.65 * light;
      smokeMat.uniforms.uScale.value = viewH * 0.55;
      const sl = wheelSlide(c);
      const grass = (c.surface ?? 1) < 1;
      // skid marks
      for (let i = 0; i < 4; i++) {
        const s = i < 2 ? sl.front : sl.rear;
        const [x, z] = wheelPos(c, i);
        if (s > 0.15 && !grass) {
          const y = (world && world.heightAt ? world.heightAt(x, z) : 0) + 0.012;
          if (last[i] && Math.hypot(x - last[i][0], z - last[i][1]) > 0.3) { if (Math.hypot(x - last[i][0], z - last[i][1]) < 3) addMark(last[i][0], last[i][1], x, z, y, s, last[i][2]); last[i] = [x, z, y]; }
          else if (!last[i]) last[i] = [x, z, y];
        } else last[i] = null;
      }
      if (fresh.length) {
        for (const [a, size] of [[geo.attributes.position, 12], [geo.attributes.color, 16]]) { a.clearUpdateRanges(); for (const k of fresh) a.addUpdateRange(k * size, size); a.needsUpdate = true; }
        fresh.length = 0;
      }
      // smoke (or dust on grass) from the rear wheels, more when sliding harder and faster
      const rate = (grass ? Math.min(1, c.speed / 12) * 14 : sl.rear > 0.3 ? sl.rear * Math.min(1, c.speed / 8) * (quality >= 1 ? 40 : 22) : 0);
      emitAcc += rate * dt;
      while (emitAcc >= 1) { emitAcc -= 1; const i = 2 + (Math.random() < 0.5 ? 0 : 1); const [x, z] = wheelPos(c, i); puff(x, c.y, z, c, grass); }
      for (let i = 0; i < MAX_PUFFS; i++) {
        const p = puffs[i];
        if (p.life >= p.max) { pAlpha[i] = 0; continue; }
        p.life += dt;
        const t = p.life / p.max;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - dt * 0.8; p.vz *= 1 - dt * 0.8; p.vy *= 1 - dt * 0.3;
        pPos[i * 3] = p.x; pPos[i * 3 + 1] = p.y; pPos[i * 3 + 2] = p.z;
        pSize[i] = p.s0 + (p.s1 - p.s0) * Math.sqrt(t);
        pAlpha[i] = p.a * Math.min(1, t * 6) * (1 - t);
        if (p.dust) { pTint[i * 3] = 0.62; pTint[i * 3 + 1] = 0.52; pTint[i * 3 + 2] = 0.38; } else { pTint[i * 3] = 0.86 * p.dark; pTint[i * 3 + 1] = 0.86 * p.dark; pTint[i * 3 + 2] = 0.88 * p.dark; }
      }
      const any = puffs.some(p => p.life < p.max); smoke.visible = any;
      if (any || smoking) for (const k of ['position', 'size', 'alpha', 'tint']) pGeo.attributes[k].needsUpdate = true;
      smoking = any;
    },
    clear() { col.fill(0); count = 0; next = 0; last.fill(null); for (const p of puffs) p.life = p.max; fresh.length = 0; geo.attributes.color.clearUpdateRanges(); geo.attributes.color.needsUpdate = true; }
  };
}
