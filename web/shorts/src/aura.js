// Power aura: flames licking off the body, embers, a back glow, a ground glow and an
// ignition shockwave. Everything is a pure function of time t, so any frame can be
// rendered in any order (needed for frame-exact video export).
import * as THREE from 'three';

// Body parts in bone space (bone origin = joint pivot, axes = world at rest, character faces +Z).
const PARTS = [
  { bone: 'Torso', off: [0, 1, 0], size: [2, 2, 1], w: 4 },
  { bone: 'LeftArm', off: [0, -0.5, 0], size: [1, 2, 1], w: 2.2 },
  { bone: 'RightArm', off: [0, -0.5, 0], size: [1, 2, 1], w: 2.2 },
  { bone: 'LeftLeg', off: [0, -1, 0], size: [1, 2, 1], w: 1.2, sidesOnly: true },
  { bone: 'RightLeg', off: [0, -1, 0], size: [1, 2, 1], w: 1.2, sidesOnly: true },
  { bone: 'Head', off: [0, 0.65, 0], size: [1.3, 1.3, 1.25], w: 1.6, skipFront: true },
];

export const PALETTES = {
  fire: { core: [1.0, 0.78, 0.3], mid: [1.0, 0.36, 0.03], edge: [0.7, 0.07, 0.0], light: 0xff7a1f },
  speed: { core: [1.0, 1.0, 0.82], mid: [1.0, 0.8, 0.1], edge: [0.85, 0.42, 0.0], light: 0xffd23a },
  instinct: { core: [0.9, 0.97, 1.0], mid: [0.3, 0.6, 1.0], edge: [0.08, 0.12, 0.6], light: 0x6aa8ff },
};

function rng(seed) {
  let s = (seed * 9301 + 49297) % 233280;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}
const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

export function noiseTexture(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const r = rng(17);
  const grid = (n) => Array.from({ length: n * n }, () => r());
  const layers = [[4, 0.5], [8, 0.25], [16, 0.15], [32, 0.1]].map(([n, a]) => ({ n, a, g: grid(n) }));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = 0;
    for (const { n, a, g: gr } of layers) {
      const fx = (x / size) * n, fy = (y / size) * n;
      const ix = Math.floor(fx), iy = Math.floor(fy);
      const tx = fx - ix, ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const at = (i, j) => gr[((j % n) * n) + (i % n)];
      const top = at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx;
      const bot = at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx;
      v += a * (top * (1 - sy) + bot * sy);
    }
    const k = (y * size + x) * 4;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.min(255, v * 255);
    img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function billboardMaterial(kind, palette, noise) {
  const v3 = a => new THREE.Vector3(...a);
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uNoise: { value: noise }, cCore: { value: v3(palette.core) }, cMid: { value: v3(palette.mid) }, cEdge: { value: v3(palette.edge) } },
    vertexShader: /* glsl */`
      attribute vec3 iPos; attribute vec4 iData; // size, age, seed, alpha
      varying vec2 vUv; varying vec3 vData;
      void main(){
        vUv = uv; vData = iData.yzw;
        vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
        mv.xy += position.xy * iData.x * vec2(1.0, ${kind === 'flame' ? '1.45' : '1.0'});
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec3 cCore, cMid, cEdge;
      varying vec2 vUv; varying vec3 vData;
      void main(){
        float age = vData.x, seed = vData.y, alpha = vData.z;
        ${kind === 'flame' ? `
        float n = texture2D(uNoise, vUv * vec2(0.55, 0.45) + vec2(seed * 7.13, -age * 1.1 - seed * 3.0)).r;
        vec2 p = vUv - vec2(0.5, 0.32);
        p.x *= 1.0 + 2.2 * max(vUv.y - 0.32, 0.0);
        float d = length(p * vec2(1.0, 0.72));
        float m = smoothstep(0.42, 0.04, d + (n - 0.5) * 0.55);
        float heat = clamp(m * (1.15 - age), 0.0, 1.0);
        vec3 col = heat > 0.55 ? mix(cMid, cCore, (heat - 0.55) / 0.45) : mix(cEdge, cMid, heat / 0.55);
        gl_FragColor = vec4(col * m * alpha * (0.35 + 1.1 * heat), 1.0);` : `
        float d = length(vUv - 0.5);
        float m = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(mix(cMid, cCore, m) * m * m * alpha * 2.2, 1.0);`}
      }`,
  });
}

function makeBillboards(count, material) {
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index;
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('iData', new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4));
  geo.instanceCount = count;
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

function radialMaterial(color, { ring = false } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uAmt: { value: 0 }, uWidth: { value: 0.12 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: ring
      ? `uniform vec3 uColor; uniform float uAmt, uWidth; varying vec2 vUv;
         void main(){ float d = length(vUv-0.5)*2.0; float m = smoothstep(uWidth, 0.0, abs(d-0.85)) ; gl_FragColor = vec4(uColor*m*uAmt, 1.0); }`
      : `uniform vec3 uColor; uniform float uAmt; varying vec2 vUv;
         void main(){ float d = length((vUv-0.5)*vec2(1.0,0.9))*2.0; float m = pow(max(1.0-d,0.0), 2.2); gl_FragColor = vec4(uColor*m*uAmt, 1.0); }`,
  });
}

export function createAura(character, { palette = PALETTES.fire, flames = 100, embers = 110, noise = noiseTexture() } = {}) {
  const group = new THREE.Group();
  const flameMesh = makeBillboards(flames, billboardMaterial('flame', palette, noise));
  const emberMesh = makeBillboards(embers, billboardMaterial('ember', palette, noise));
  group.add(flameMesh, emberMesh);

  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), radialMaterial(new THREE.Color(...palette.mid).multiplyScalar(1.0)));
  glow.renderOrder = 4;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), radialMaterial(new THREE.Color(...palette.mid)));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.03;
  const wave = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), radialMaterial(new THREE.Color(...palette.core), { ring: true }));
  wave.rotation.x = -Math.PI / 2;
  wave.position.y = 0.05;
  group.add(glow, ground, wave);

  // back light gives the orange rim; a weak front fill tints the body without washing it out
  const light = new THREE.PointLight(palette.light, 0, 0, 2);
  const fill = new THREE.PointLight(palette.light, 0, 0, 2);
  group.add(light, fill);
  const toCam = new THREE.Vector3();

  const bones = Object.fromEntries(PARTS.map(p => [p.bone, character.getObjectByName(p.bone)]));
  const totalW = PARTS.reduce((s, p) => s + p.w, 0);

  // Pick a spawn point on a part's surface (in bone space) + its outward normal.
  function surfacePoint(r1, r2, r3, r4) {
    let acc = r1 * totalW, part = PARTS[0];
    for (const p of PARTS) { if (acc < p.w) { part = p; break; } acc -= p.w; }
    const [sx, sy, sz] = part.size;
    // weighted faces: sides, back and top burn; the camera-facing front only a little
    const faces = [[[0, 1], 0.3], [[0, -1], 0.3], [[2, -1], 0.15], [[1, 1], 0.25]];
    let f = faces[0][0], a = r2;
    for (const [face, w] of faces) { if (a < w) { f = face; break; } a -= w; }
    if (part.skipFront && f[0] === 2 && f[1] === 1) f = [0, r3 < 0.5 ? 1 : -1];
    if (part.sidesOnly && f[0] !== 0) f = [0, r3 < 0.5 ? 1 : -1];
    const p = [(r3 - 0.5) * sx, (r4 - 0.5) * sy, (hash(r3, r4) - 0.5) * sz];
    const n = [0, 0, 0];
    p[f[0]] = f[1] * part.size[f[0]] / 2;
    n[f[0]] = f[1];
    return { part, p: new THREE.Vector3(p[0] + part.off[0], p[1] + part.off[1], p[2] + part.off[2]), n: new THREE.Vector3(...n) };
  }

  const tmp = new THREE.Vector3(), nrm = new THREE.Vector3(), q = new THREE.Quaternion();
  const torsoPos = new THREE.Vector3();

  function update(t, amount, camera, { ignite = 0 } = {}) {
    group.visible = amount > 0.001;
    if (!group.visible) return;
    character.updateMatrixWorld(true);
    bones.Torso.getWorldPosition(torsoPos).add(tmp.set(0, 1.1, 0));

    // flames
    const fp = flameMesh.geometry.attributes.iPos.array, fd = flameMesh.geometry.attributes.iData.array;
    for (let i = 0; i < flames; i++) {
      const life = 0.42 + hash(i, 1) * 0.38;
      const ph = hash(i, 2) * life;
      const cyc = Math.floor((t + ph) / life);
      const age = ((t + ph) % life) / life;
      const s = surfacePoint(hash(i, cyc + 3), hash(i, cyc + 4), hash(i, cyc + 5), hash(i, cyc + 6));
      const bone = bones[s.part.bone];
      tmp.copy(s.p).applyMatrix4(bone.matrixWorld);
      bone.getWorldQuaternion(q);
      nrm.copy(s.n).applyQuaternion(q);
      const rise = (s.part.bone === 'Head' ? 1.7 : 1.3) * (0.7 + hash(i, cyc + 7) * 0.6);
      const sway = Math.sin(hash(i, 9) * 6.28 + age * 5) * 0.12 * age;
      tmp.addScaledVector(nrm, 0.2 + 0.35 * age);
      tmp.y += age * age * rise + age * 0.4;
      tmp.x += sway;
      fp.set([tmp.x, tmp.y, tmp.z], i * 3);
      const size = (0.38 + hash(i, cyc + 8) * 0.42) * (0.5 + 0.7 * Math.sin(Math.PI * Math.min(age * 1.2, 1)));
      const a = 0.7 * amount * Math.pow(1 - age, 1.2) * Math.min(1, age * 10);
      fd.set([size, age, hash(i, cyc + 11), a], i * 4);
    }
    flameMesh.geometry.attributes.iPos.needsUpdate = true;
    flameMesh.geometry.attributes.iData.needsUpdate = true;

    // embers
    const ep = emberMesh.geometry.attributes.iPos.array, ed = emberMesh.geometry.attributes.iData.array;
    for (let i = 0; i < embers; i++) {
      const life = 1.1 + hash(i, 21) * 0.9;
      const ph = hash(i, 22) * life;
      const cyc = Math.floor((t + ph) / life);
      const age = ((t + ph) % life) / life;
      const ang = hash(i, cyc + 23) * Math.PI * 2;
      const rad = 0.8 + hash(i, cyc + 24) * 1.4 + age * 0.8;
      tmp.set(torsoPos.x + Math.cos(ang) * rad, torsoPos.y - 2.4 + hash(i, cyc + 25) * 3 + age * 4.5, torsoPos.z + Math.sin(ang) * rad * 0.7);
      tmp.x += Math.sin(age * 9 + i) * 0.2;
      ep.set([tmp.x, tmp.y, tmp.z], i * 3);
      const flick = 0.6 + 0.4 * Math.sin(t * 40 + i * 3.1);
      ed.set([0.07 + hash(i, 26) * 0.07, age, hash(i, 27), amount * flick * Math.sin(Math.PI * age)], i * 4);
    }
    emberMesh.geometry.attributes.iPos.needsUpdate = true;
    emberMesh.geometry.attributes.iData.needsUpdate = true;

    // back glow (billboard behind the body), ground glow, shockwave, light
    const flicker = 0.85 + 0.1 * Math.sin(t * 23) + 0.05 * Math.sin(t * 57);
    glow.position.copy(torsoPos);
    glow.quaternion.copy(camera.quaternion);
    glow.scale.set(6.5, 8.5, 1);
    glow.translateZ(-1.2);
    glow.material.uniforms.uAmt.value = 0.32 * amount * flicker;
    ground.position.x = torsoPos.x;
    ground.position.z = torsoPos.z;
    ground.material.uniforms.uAmt.value = 0.3 * amount * flicker;
    const w = Math.min(1, Math.max(0, ignite));
    wave.visible = ignite > 0 && ignite < 1;
    wave.position.x = torsoPos.x;
    wave.position.z = torsoPos.z;
    wave.scale.setScalar(1 + 15 * (1 - Math.pow(1 - w, 3)));
    wave.material.uniforms.uAmt.value = 1.4 * (1 - w);
    toCam.copy(camera.position).sub(torsoPos).setY(0).normalize();
    light.position.copy(torsoPos).addScaledVector(toCam, -1.8).add(tmp.set(0, 0.6, 0));
    light.intensity = 18 * amount * flicker;
    fill.position.copy(torsoPos).addScaledVector(toCam, 3.5).add(tmp.set(0, -1.2, 0));
    fill.intensity = 6 * amount * flicker;
  }

  return { group, update, depthHidden: [flameMesh, emberMesh, glow, ground, wave] };
}
