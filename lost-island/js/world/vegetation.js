// LOST ISLAND: plants. Every plant type is one geometry drawn many times (instancing), so hundreds of trees cost
// only a few draw calls. A shared wind shader makes palms, trees, bushes and grass sway.
// Foliage normals point away from each plant's centre: leaves light up like a soft rounded crown, not flat cards.
import * as THREE from '../../vendor/three.module.js';
import { rng } from '../core/noise.js';

// ---------- small geometry helpers ----------
function merge(parts) {
  // parts: [{ pos: number[], nrm: number[], uv: number[], col?: number[], idx: number[] }]
  const pos = [], nrm = [], uv = [], col = [], idx = [];
  let base = 0;
  for (const p of parts) {
    pos.push(...p.pos); nrm.push(...p.nrm); uv.push(...p.uv);
    const n = p.pos.length / 3;
    for (let i = 0; i < n; i++) col.push(...(p.col ? p.col.slice(i * 3, i * 3 + 3) : [1, 1, 1]));
    for (const i of p.idx) idx.push(i + base);
    base += n;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** A tapered tube following points[] (each {p: Vector3, r}). */
function tube(points, radial, vRepeat) {
  const pos = [], nrm = [], uv = [], idx = [];
  const up = new THREE.Vector3(0, 1, 0), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  let len = 0;
  for (let i = 0; i < points.length; i++) {
    if (i > 0) len += points[i].p.distanceTo(points[i - 1].p);
    const prev = points[Math.max(0, i - 1)].p, next = points[Math.min(points.length - 1, i + 1)].p;
    t.subVectors(next, prev).normalize();
    a.crossVectors(t, Math.abs(t.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : up).normalize();
    b.crossVectors(a, t).normalize();
    for (let k = 0; k <= radial; k++) {
      const ang = (k / radial) * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
      const n = new THREE.Vector3().addScaledVector(a, c).addScaledVector(b, s);
      pos.push(points[i].p.x + n.x * points[i].r, points[i].p.y + n.y * points[i].r, points[i].p.z + n.z * points[i].r);
      nrm.push(n.x, n.y, n.z);
      uv.push(k / radial, len * vRepeat);
    }
  }
  for (let i = 0; i < points.length - 1; i++) for (let k = 0; k < radial; k++) {
    const r0 = i * (radial + 1) + k, r1 = r0 + radial + 1;
    idx.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1);
  }
  return { pos, nrm, uv, idx };
}

/** A palm frond: a folded strip arching out from `origin` in direction `dir` (horizontal), drooping at the tip. */
function frond(origin, angle, rise, length, width, droop, uvSet) {
  const pos = [], nrm = [], uv = [], idx = [];
  const segs = uvSet === 'small' ? 6 : 10, dx = Math.cos(angle), dz = Math.sin(angle);
  const side = new THREE.Vector3(-dz, 0, dx);
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, d = t * length;
    const y = rise * d - droop * d * d / length;
    pts.push(new THREE.Vector3(origin.x + dx * d, origin.y + y, origin.z + dz * d));
  }
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, w = width * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.95)) * (1 - t * 0.35);
    const p = pts[i], fold = w * 0.28;   // leaflets hang down from the rib like a shallow V
    const dir = pts[Math.min(segs, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
    const n = new THREE.Vector3().crossVectors(side, dir).normalize();
    if (n.y < 0) n.negate();
    for (const s of [-1, 0, 1]) {
      pos.push(p.x + side.x * w * s, p.y - (s ? fold : 0), p.z + side.z * w * s);
      // a softened normal: mostly up/out so fronds look lit from above
      nrm.push(n.x * 0.6 + dx * 0.25, Math.max(0.4, n.y), n.z * 0.6 + dz * 0.25);
      uv.push((s + 1) / 2 * (uvSet ? 1 : 1), t);
    }
  }
  for (let i = 0; i < segs; i++) for (let s = 0; s < 2; s++) {
    const a = i * 3 + s, b = a + 1, c = a + 3, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  return { pos, nrm, uv, idx };
}

/** Quads (leaf cards) around a centre, facing outward. */
function leafCards(centre, radius, count, cardSize, r, squash = 0.75) {
  const pos = [], nrm = [], uv = [], idx = [];
  for (let i = 0; i < count; i++) {
    // a point on the shell of an ellipsoid, flattened a bit underneath
    const u = r() * 2 - 1, th = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    const dir = new THREE.Vector3(s * Math.cos(th), u * squash + 0.15, s * Math.sin(th)).normalize();
    const c = centre.clone().addScaledVector(dir, radius * (0.55 + r() * 0.5));
    const size = cardSize * (0.75 + r() * 0.5);
    // card axes: random spin around the outward direction
    const a = new THREE.Vector3().crossVectors(dir, Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
    const b = new THREE.Vector3().crossVectors(dir, a).normalize();
    const spin = r() * Math.PI * 2, ca = Math.cos(spin), sa = Math.sin(spin);
    const ax = a.clone().multiplyScalar(ca).addScaledVector(b, sa).multiplyScalar(size / 2);
    const bx = b.clone().multiplyScalar(ca).addScaledVector(a, -sa).multiplyScalar(size / 2);
    const base = pos.length / 3;
    for (const [p, q, uu, vv] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) {
      const v = c.clone().addScaledVector(ax, p).addScaledVector(bx, q);
      pos.push(v.x, v.y, v.z);
      const n = v.clone().sub(centre).normalize();   // round crown lighting
      nrm.push(n.x, n.y * 0.8 + 0.2, n.z);
      uv.push(uu, vv);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { pos, nrm, uv, idx };
}

const tint = (part, rgb) => { part.col = []; for (let i = 0; i < part.pos.length / 3; i++) part.col.push(...rgb); return part; };

// ---------- plant geometries ----------
function palmGeometries(variant) {
  const r = rng(100 + variant);
  const height = [9, 11.5, 7.5][variant], curve = [1.6, 2.6, 0.9][variant];
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    // palms grow up and lean, curving back upward near the top
    const x = curve * (t * t * 0.9 + Math.sin(t * Math.PI) * 0.25);
    pts.push({ p: new THREE.Vector3(x, t * height, 0), r: 0.24 * (1 - t * 0.38) + (i === 0 ? 0.1 : 0) });
  }
  const trunk = tube(pts, 9, 0.45);
  const top = pts[pts.length - 1].p.clone();
  // coconuts under the crown (painted with vertex colour)
  const nuts = [];
  for (let k = 0; k < 4; k++) {
    const ang = k * 1.7 + r(), g = new THREE.SphereGeometry(0.13, 8, 6);
    g.translate(top.x + Math.cos(ang) * 0.24, top.y - 0.28 - r() * 0.1, top.z + Math.sin(ang) * 0.24);
    nuts.push(tint({ pos: Array.from(g.attributes.position.array), nrm: Array.from(g.attributes.normal.array), uv: Array.from(g.attributes.uv.array).map(() => 0.5), idx: Array.from(g.index.array) }, [0.42, 0.36, 0.18]));
  }
  const trunkGeo = merge([trunk, ...nuts]);
  const fronds = [];
  const count = 11 + variant;
  for (let k = 0; k < count; k++) {
    const ang = (k / count) * Math.PI * 2 + r() * 0.3;
    const young = k % 4 === 0;
    fronds.push(tint(frond(top, ang, young ? 0.9 : 0.35 + r() * 0.2, young ? 2.6 : 3.6 + r() * 1.2, young ? 0.45 : 0.8, young ? 0.3 : 1.25 + r() * 0.5),
      young ? [0.95, 1.05, 0.8] : [0.85 + r() * 0.2, 0.9 + r() * 0.15, 0.8]));
  }
  return { trunk: trunkGeo, crown: merge(fronds), height };
}

function treeGeometries(variant) {
  const r = rng(200 + variant);
  const h = [10, 13, 8][variant];
  const parts = [], leafParts = [];
  const trunkPts = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; trunkPts.push({ p: new THREE.Vector3(Math.sin(t * 2 + variant) * 0.3, t * h * 0.62, Math.cos(t * 1.7) * 0.2), r: 0.38 * (1 - t * 0.5) + (i === 0 ? 0.18 : 0) }); }
  parts.push(tube(trunkPts, 8, 0.3));
  const fork = trunkPts[trunkPts.length - 1].p;
  const crowns = [];
  const nb = 3 + variant % 2;
  for (let b = 0; b < nb; b++) {
    const ang = (b / nb) * Math.PI * 2 + r(), out = 1.6 + r() * 1.4, up = h * (0.22 + r() * 0.15);
    const end = fork.clone().add(new THREE.Vector3(Math.cos(ang) * out, up, Math.sin(ang) * out));
    const bp = [];
    for (let i = 0; i <= 5; i++) { const t = i / 5; bp.push({ p: fork.clone().lerp(end, t).add(new THREE.Vector3(0, Math.sin(t * Math.PI) * 0.5, 0)), r: 0.2 * (1 - t * 0.6) }); }
    parts.push(tube(bp, 6, 0.3));
    crowns.push(end);
  }
  crowns.push(fork.clone().add(new THREE.Vector3(0, h * 0.4, 0)));
  for (const c of crowns) leafParts.push(leafCards(c, 2.6 + r() * 0.8, 26, 2.4, r));
  return { trunk: merge(parts), crown: merge(leafParts), height: h };
}

function bushGeometry(variant) {
  const r = rng(300 + variant);
  return merge([leafCards(new THREE.Vector3(0, 0.75, 0), 1.0 + variant * 0.25, 18, 1.4, r, 0.6)]);
}
function fernGeometry() {
  const r = rng(400), parts = [];
  for (let k = 0; k < 9; k++) parts.push(tint(frond(new THREE.Vector3(0, 0.05, 0), (k / 9) * Math.PI * 2 + r() * 0.4, 0.9, 1.1 + r() * 0.4, 0.32, 1.1, 'small'), [1.0, 1.35, 0.8]));
  return merge(parts);
}
function grassGeometry() {
  const parts = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI, c = Math.cos(a) * 0.45, s = Math.sin(a) * 0.45, h = 0.62;
    parts.push({ pos: [-c, 0, -s, c, 0, s, c, h, s, -c, h, -s], nrm: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], uv: [0, 0, 1, 0, 1, 1, 0, 1], idx: [0, 1, 2, 0, 2, 3] });
  }
  return merge(parts);
}

// ---------- wind ----------
const windUniforms = { uTime: { value: 0 }, uWind: { value: 1 } };
/** Adds sway to a material. `height` = typical plant height; `flutter` = leaf movement. */
function addWind(mat, height, flutter, key) {
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = windUniforms.uTime; shader.uniforms.uWind = windUniforms.uWind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime, uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  vec2 base = instanceMatrix[3].xz;
  float ph = dot(base, vec2(0.13, 0.17));
  float hgt = max(transformed.y, 0.0) / ${height.toFixed(2)};
  float sway = hgt * hgt * uWind;
  transformed.x += sin(uTime * 1.1 + ph) * 0.35 * sway + sin(uTime * 2.3 + ph * 1.7) * 0.1 * sway;
  transformed.z += cos(uTime * 0.9 + ph) * 0.25 * sway;
  float fl = ${flutter.toFixed(2)} * uWind;
  transformed.y += sin(uTime * 4.0 + ph * 3.0 + position.x * 1.7 + position.z * 1.3) * fl * length(position.xz) * 0.08;`);
    // thin leaves: light both sides the same (no dark undersides when seen from above or below)
    if (mat.side === THREE.DoubleSide) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
  };
  mat.customProgramCacheKey = () => 'wind-' + key;
  return mat;
}

function instanced(geo, mat, list, place, { shadow = true, receive = true } = {}) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  list.forEach((it, i) => { place(it, p, q, s); m.compose(p, q, s); mesh.setMatrixAt(i, m); });
  mesh.count = list.length;
  mesh.castShadow = shadow; mesh.receiveShadow = receive;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}
const yawQ = (q, yaw) => q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);

// Stage 7 (speed): plants are split into patches of CH x CH metres, one instanced mesh per patch and kind, so the
// graphics card skips patches that are behind the camera (frustum culling) and the game hides far-away ones.
const CH = 80;
/**
 * Like instanced(), but split into patches. Returns the meshes. onEach(listIndex, mesh, instanceIndex) tells where
 * every plant ended up (for harvesting), colour(listIndex) gives an optional per-plant colour.
 */
function chunked(group, chunks, geo, mat, list, place, opts, onEach, colour) {
  const buckets = new Map();
  list.forEach((it, i) => { if (!(it.scale > 0)) return; const k = Math.floor(it.x / CH) + ':' + Math.floor(it.z / CH); if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(i); });
  const out = [], c = new THREE.Color();
  for (const idx of buckets.values()) {
    const mesh = instanced(geo, mat, idx.map(i => list[i]), place, opts);
    idx.forEach((li, k) => { if (onEach) onEach(li, mesh, k); if (colour) mesh.setColorAt(k, colour(li, c)); });
    const cx = idx.reduce((a, i) => a + list[i].x, 0) / idx.length, cz = idx.reduce((a, i) => a + list[i].z, 0) / idx.length;
    mesh.userData.centre = new THREE.Vector2(cx, cz);
    group.add(mesh); chunks.push(mesh); out.push(mesh);
  }
  return out;
}

export function createVegetation(scene, data, T, quality) {
  const group = new THREE.Group(); group.name = 'vegetation';
  const shadows = quality.shadows > 0;
  const patches = [];   // every plant patch, for hiding far-away ones

  const barkMat = addWind(new THREE.MeshStandardMaterial({ map: T.palmBark, roughness: 0.95, vertexColors: true }), 11, 0, 'palmbark');
  const frondMat = addWind(new THREE.MeshStandardMaterial({ map: T.frond, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8, vertexColors: true }), 11, 1.2, 'frond');
  for (let v = 0; v < 3; v++) {
    const list = data.palms.filter(p => p.variant === v), g = palmGeometries(v);
    const place = (it, p, q, s) => { p.set(it.x, it.y - 0.25, it.z); yawQ(q, it.rot); s.setScalar(it.scale); };
    chunked(group, patches, g.trunk, barkMat, list, place, { shadow: shadows });
    chunked(group, patches, g.crown, frondMat, list, place, { shadow: shadows });
  }
  const treeBark = addWind(new THREE.MeshStandardMaterial({ map: T.treeBark, roughness: 0.95, vertexColors: true }), 12, 0, 'treebark');
  const leafMat = addWind(new THREE.MeshStandardMaterial({ map: T.leaves, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, vertexColors: true }), 12, 0.9, 'leaves');
  for (let v = 0; v < 3; v++) {
    const list = data.trees.filter(p => p.variant === v), g = treeGeometries(v);
    const place = (it, p, q, s) => { p.set(it.x, it.y - 0.3, it.z); yawQ(q, it.rot); s.setScalar(it.scale); };
    chunked(group, patches, g.trunk, treeBark, list, place, { shadow: shadows });
    // a little colour variety per tree (worked out per tree, so it does not depend on the patches)
    const r = rng(500 + v), tint = list.map(() => [0.85 + r() * 0.25, 0.9 + r() * 0.2, 0.75 + r() * 0.2]);
    chunked(group, patches, g.crown, leafMat, list, place, { shadow: shadows }, null, (i, c) => c.setRGB(...tint[i]));
  }
  const bushMat = addWind(new THREE.MeshStandardMaterial({ map: T.leaves, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, vertexColors: true }), 1.6, 0.6, 'bush');
  // every gatherable plant remembers where it is drawn, so harvesting can shrink it and regrowing can restore it
  const slots = { bush: new Map(), berry: new Map(), fern: new Map() };
  const remember = (map, key, mesh, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); map.set(key, { mesh, i, m }); };
  const bushPlace = (it, p, q, s) => { p.set(it.x, it.y - 0.15, it.z); yawQ(q, it.rot); s.setScalar(it.scale); };
  for (let v = 0; v < 2; v++) {
    const idx = [], list = [];
    data.bushes.forEach((b, i) => { if (b.variant === v) { idx.push(i); list.push(b); } });
    chunked(group, patches, bushGeometry(v), bushMat, list, bushPlace, { shadow: shadows && quality.shadows >= 2048 }, (li, mesh, k) => remember(slots.bush, idx[li], mesh, k));
  }
  // berries: red clusters on the berry bushes
  { const idx = [], list = [];
    data.bushes.forEach((b, i) => { if (b.berry) { idx.push(i); list.push(b); } });
    const r = rng(700), parts = [];
    for (let k = 0; k < 16; k++) {
      const a = r() * Math.PI * 2, u = 0.2 + r() * 0.6, g = new THREE.SphereGeometry(0.06 + r() * 0.03, 6, 5);
      g.translate(Math.cos(a) * (0.95 - u * 0.3), 0.45 + u * 0.75, Math.sin(a) * (0.95 - u * 0.3));
      parts.push({ pos: Array.from(g.attributes.position.array), nrm: Array.from(g.attributes.normal.array), uv: Array.from(g.attributes.uv.array), idx: Array.from(g.index.array) });
    }
    const berryMat = new THREE.MeshStandardMaterial({ color: 0xc81e32, roughness: 0.35, emissive: 0x3a0508, emissiveIntensity: 0.4 });
    chunked(group, patches, merge(parts), berryMat, list, bushPlace, { shadow: false }, (li, mesh, k) => remember(slots.berry, idx[li], mesh, k)); }
  const fernMat = addWind(new THREE.MeshStandardMaterial({ map: T.frond, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8, vertexColors: true }), 1.2, 0.8, 'fern');
  chunked(group, patches, fernGeometry(), fernMat, data.ferns, (it, p, q, s) => { p.set(it.x, it.y, it.z); yawQ(q, it.rot); s.setScalar(it.scale); }, { shadow: false }, (i, mesh, k) => remember(slots.fern, i, mesh, k));

  // grass: split into chunks so far-away chunks can be hidden
  const grassChunks = [];
  if (data.grass.length) {
    const grassMat = addWind(new THREE.MeshStandardMaterial({ map: T.grassTuft, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1, vertexColors: true }), 0.62, 0, 'grass');
    const geo = grassGeometry(), buckets = new Map();
    for (const g of data.grass) { const k = Math.floor(g.x / CH) + ':' + Math.floor(g.z / CH); if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(g); }
    const c = new THREE.Color(), r = rng(600);
    for (const list of buckets.values()) {
      const m = instanced(geo, grassMat, list, (it, p, q, s) => { p.set(it.x, it.y - 0.05, it.z); yawQ(q, it.rot); s.set(it.scale, it.scale * (0.8 + (it.scale - 0.6)), it.scale); }, { shadow: false });
      list.forEach((_, i) => m.setColorAt(i, c.setRGB(0.8 + r() * 0.3, 0.85 + r() * 0.25, 0.7 + r() * 0.2)));
      const cx = list.reduce((a, b) => a + b.x, 0) / list.length, cz = list.reduce((a, b) => a + b.z, 0) / list.length;
      m.userData.centre = new THREE.Vector2(cx, cz);
      grassChunks.push(m); group.add(m);
    }
  }
  scene.add(group);
  const grassFar = quality.grassDistance, camXZ = new THREE.Vector2(), plantFar = quality.plantDistance || 300;
  return {
    group,
    update(time, cam) {
      windUniforms.uTime.value = time;
      camXZ.set(cam.x, cam.z);
      for (const m of grassChunks) m.visible = m.userData.centre.distanceTo(camXZ) < grassFar;
      for (const m of patches) m.visible = m.userData.centre.distanceTo(camXZ) < plantFar + CH * 0.7;
    },
    setWind(w) { windUniforms.uWind.value = w; },
    /** kind: 'bush' (leaves taken: smaller), 'berry' (berries hidden), 'fern' (cut: small). harvested=false restores it. */
    setHarvested(kind, index, harvested) {
      const map = kind === 'berry' ? slots.berry : kind === 'fern' ? slots.fern : slots.bush;
      const sl = map.get(index); if (!sl) return;
      const m = sl.m.clone();
      if (harvested) {
        if (kind === 'berry') m.makeScale(0, 0, 0);
        else { const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); m.decompose(p, q, sc); m.compose(p, q, sc.multiplyScalar(kind === 'fern' ? 0.35 : 0.6)); }
      }
      sl.mesh.setMatrixAt(sl.i, m); sl.mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
