// LOST ISLAND: the places of stage 4 in 3D, all made in code: the abandoned camp (tents, fire ring, crates, a table
// with a lantern, a broken radio), the jetty on the lake with a sunken rowboat, trail markers along the paths, the
// summit cairn and flag, the hidden cave with a sea chest, and the secret ruins (standing stones and a stone temple
// whose door slides into the ground once the three carved stones are touched).
// Static parts are merged into a few large meshes (one per material) so they cost few draw calls on phones.
import * as THREE from '../../vendor/three.module.js';
import { mergeGeometries } from '../../vendor/addons/BufferGeometryUtils.js';
import { rng, simplex } from '../core/noise.js';
import { PLACES, PATHS, MARKS, LOOT, JETTY, CAVE, TEMPLE, RUINS_DOOR, along } from '../core/places.js';
import { LAKE } from '../core/island.js';

// ---------- carved symbols (drawn on a canvas, used as glowing decals) ----------
function symbolTexture(kind) {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round';
  g.translate(S / 2, S / 2);
  if (kind === 'wave') {
    for (const y of [-22, 6, 34]) { g.beginPath(); g.moveTo(-44, y); for (let x = -44; x <= 44; x += 4) g.lineTo(x, y + Math.sin(x * 0.11) * 10); g.stroke(); }
  } else if (kind === 'eye') {
    g.beginPath(); g.moveTo(-50, 0); g.quadraticCurveTo(0, -46, 50, 0); g.quadraticCurveTo(0, 46, -50, 0); g.stroke();
    g.beginPath(); g.arc(0, 0, 14, 0, Math.PI * 2); g.fill();
  } else if (kind === 'star') {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 20 : 50; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.stroke();
  } else {   // the door: a circle holding all three
    g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 56, 0, Math.PI * 2); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ---------- merging helper: geometries placed in the world, merged per material ----------
function batcher() {
  const parts = new Map();
  const tmp = new THREE.Object3D();
  return {
    /** adds a geometry at position p (Vector3 or [x,y,z]), rotation (Euler order YXZ: [x, y, z]) and scale */
    add(mat, geo, p, rot = [0, 0, 0], scale = 1) {
      tmp.position.set(...(Array.isArray(p) ? p : [p.x, p.y, p.z]));
      tmp.rotation.set(rot[0], rot[1], rot[2], 'YXZ');
      if (typeof scale === 'number') tmp.scale.setScalar(scale); else tmp.scale.set(...scale);
      tmp.updateMatrix();
      let g = geo.index ? geo.toNonIndexed() : geo.clone();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.applyMatrix4(tmp.matrix);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!parts.has(mat)) parts.set(mat, []);
      parts.get(mat).push(g);
    },
    build(shadows) {
      const group = new THREE.Group();
      for (const [mat, list] of parts) {
        const m = new THREE.Mesh(mergeGeometries(list), mat);
        m.castShadow = shadows; m.receiveShadow = true;
        group.add(m);
      }
      return group;
    }
  };
}

// a lumpy rock
function rockGeo(seed, detail = 1) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, n = simplex(seed), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + n(v.x * 1.4 + seed, v.z * 1.4 + v.y) * 0.2); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  return g;
}

export function createPlaces(scene, island, T, quality) {
  const shadows = quality.shadows > 0;
  const H = (x, z) => island.heightAt(x, z);
  const B = batcher(), r = rng(4040);
  const colliders = [];
  const root = new THREE.Group(); root.name = 'places';

  // ---- materials ----
  const stone = new THREE.MeshStandardMaterial({ map: T.rock, color: 0xa49c90, roughness: 0.95 });
  const oldStone = new THREE.MeshStandardMaterial({ map: T.rock, color: 0xc2c8b4, roughness: 1 });     // mossy, greenish
  const planks = new THREE.MeshStandardMaterial({ map: T.planks, color: 0xb8a58a, roughness: 0.92 });
  const darkWood = new THREE.MeshStandardMaterial({ map: T.planks, color: 0x6e5a44, roughness: 0.95 });
  const bark = new THREE.MeshStandardMaterial({ map: T.treeBark, color: 0xa08868, roughness: 0.95 });
  const canvasMat = new THREE.MeshStandardMaterial({ map: T.sail, color: 0xd4c9a0, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 });
  const greenCanvas = new THREE.MeshStandardMaterial({ map: T.sail, color: 0x9aa56c, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x5b4a3c, roughness: 0.7, metalness: 0.5 });
  const rust = new THREE.MeshStandardMaterial({ color: 0x7a4a2a, roughness: 0.85, metalness: 0.3 });
  const charcoal = new THREE.MeshStandardMaterial({ color: 0x241e1a, roughness: 1 });
  const rope = new THREE.MeshStandardMaterial({ color: 0xa89a6a, roughness: 1 });
  const redCloth = new THREE.MeshStandardMaterial({ map: T.sail, color: 0xb0452e, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 });

  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt, rb, h, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
  const rocks = [0, 1, 2, 3].map(i => rockGeo(500 + i, 1));

  // ======================= THE ABANDONED CAMP =======================
  const C = PLACES.camp;
  // ridge tent: two canvas slopes over a pole frame; `fallen` lowers one side
  function tent(x, z, yaw, w, l, h, mat, fallen = 0) {
    const y = H(x, z), g = new THREE.Group();
    // each side is a grid from the ridge (v = 0) down to the ground (v = 1), along the length (u); the canvas sags
    const n = simplex(77 + Math.round(x * 3));
    const ridgeH = h * (1 - fallen * 0.55);
    for (const s of [-1, 1]) {
      const U = 10, V = 5, pos = [], uv = [], idx = [];
      const out = s === 1 ? w / 2 + fallen * 0.5 : w / 2;   // a collapsed side spreads out flatter
      for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
        const u = i / U, v = j / V, zz = (u - 0.5) * l;
        const sag = Math.sin(v * Math.PI) * Math.sin(u * Math.PI) * 0.12 + n(u * 3, v * 3 + s) * 0.05;
        const xx = s * out * v, yy = ridgeH * (1 - v);
        pos.push(xx - s * sag * 0.6, yy - sag, zz);
        uv.push(u, v);
      }
      for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const k = j * (U + 1) + i; idx.push(k, k + U + 1, k + 1, k + 1, k + U + 1, k + U + 2); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = shadows; m.receiveShadow = true; g.add(m);
    }
    // the back wall (a triangle); the front is left open
    { const tri = new THREE.BufferGeometry();
      tri.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, 0, l / 2, w / 2 + fallen * 0.5, 0, l / 2, 0, ridgeH, l / 2], 3));
      tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0.5, 0], 2)); tri.computeVertexNormals();
      const m = new THREE.Mesh(tri, mat); m.castShadow = shadows; g.add(m); }
    // a rope along the ridge
    { const rp = new THREE.Mesh(cyl(0.012, 0.012, l + 0.4, 4), rope); rp.rotation.x = Math.PI / 2; rp.position.y = ridgeH + 0.01; g.add(rp); }
    // poles and ridge
    for (const e of [-1, 1]) B.add(bark, cyl(0.035, 0.04, ridgeH + 0.15), [x + Math.sin(yaw) * e * l / 2, y + (ridgeH + 0.15) / 2, z + Math.cos(yaw) * e * l / 2], [0, 0, 0]);
    g.position.set(x, y, z); g.rotation.y = yaw;
    root.add(g);
    colliders.push({ x, z, r: Math.max(w, l) * 0.42 });
  }
  tent(C.x - 5, C.z - 3, 0.5, 3.2, 3.8, 2.3, canvasMat, 0);
  tent(C.x + 4, C.z - 5, -0.35, 3, 3.4, 2.1, greenCanvas, 0.8);
  // the cold fire ring
  { const fx = C.x, fz = C.z + 1.5, y = H(fx, fz);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; B.add(stone, rocks[i % 4], [fx + Math.cos(a) * 0.7, y + 0.06, fz + Math.sin(a) * 0.7], [r() * 3, r() * 3, 0], [0.2, 0.14, 0.18]); }
    for (let i = 0; i < 4; i++) { const a = i * 1.4 + 0.3; B.add(charcoal, cyl(0.06, 0.07, 0.9, 6), [fx + Math.cos(a) * 0.15, y + 0.08, fz + Math.sin(a) * 0.15], [Math.PI / 2, a, 0]); }
    B.add(charcoal, new THREE.CircleGeometry(0.55, 14), [fx, y + 0.03, fz], [-Math.PI / 2, 0, 0]);
    // a cooking pot on a tripod
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; B.add(rust, cyl(0.015, 0.015, 1.3, 5), [fx + Math.cos(a) * 0.35, y + 0.6, fz + Math.sin(a) * 0.35], [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3]); }
    B.add(rust, cyl(0.17, 0.13, 0.22, 12), [fx, y + 0.55, fz]);
  }
  // crates: two closed, a stack, and the supply crate (its lid opens when searched)
  const crateMat = planks;
  function crate(x, z, yaw, s = 0.7, tilt = 0) { const y = H(x, z); B.add(crateMat, box(s, s, s), [x, y + s / 2 - 0.02, z], [tilt, yaw, 0]); colliders.push({ x, z, r: s * 0.6 }); }
  crate(C.x - 7.2, C.z + 2.2, 0.3); crate(C.x - 7.4, C.z + 3.1, 0.9, 0.55); crate(C.x - 7.3, C.z + 2.6, 0.5, 0.5);
  colliders.pop();
  { // the broken crate, lying on its side
    const x = C.x + 6, z = C.z + 2.5, y = H(x, z);
    B.add(darkWood, box(0.8, 0.12, 0.6), [x, y + 0.06, z], [0, 0.4, 0]);
    B.add(darkWood, box(0.8, 0.5, 0.05), [x + 0.1, y + 0.25, z + 0.3], [0.2, 0.4, 0.1]);
    B.add(darkWood, box(0.05, 0.4, 0.6), [x - 0.4, y + 0.18, z], [0, 0.4, 0.5]);
  }
  const supply = new THREE.Group();
  { const L = LOOT['crate-camp'], y = H(L.x, L.z);
    const body = new THREE.Mesh(box(0.9, 0.55, 0.6), crateMat); body.position.y = 0.275; supply.add(body);
    for (const sx of [-0.43, 0.43]) { const band = new THREE.Mesh(box(0.04, 0.57, 0.62), metal); band.position.set(sx, 0.275, 0); supply.add(band); }
    const lid = new THREE.Group(); lid.name = 'lid'; lid.position.set(0, 0.55, -0.3);
    const lp = new THREE.Mesh(box(0.92, 0.07, 0.62), darkWood); lp.position.set(0, 0.035, 0.3); lid.add(lp); supply.add(lid);
    // stencil: a painted label
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.2), new THREE.MeshStandardMaterial({ color: 0x2c2a22, roughness: 1 })); lab.position.set(0, 0.32, 0.305); supply.add(lab);
    supply.position.set(L.x, y, L.z); supply.rotation.y = 0.25;
    supply.traverse(m => { if (m.isMesh) { m.castShadow = shadows; m.receiveShadow = true; } });
    root.add(supply); colliders.push({ x: L.x, z: L.z, r: 0.55 });
  }
  // folding table with a lantern, a tin cup and a broken radio
  { const x = C.x - 1.8, z = C.z - 7, y = H(x, z), yaw = 0.2;
    B.add(planks, box(1.2, 0.05, 0.7), [x, y + 0.74, z], [0, yaw, 0]);
    for (const [ax, az] of [[-0.55, -0.3], [0.55, -0.3], [-0.55, 0.3], [0.55, 0.3]]) B.add(metal, cyl(0.015, 0.015, 0.74, 5), [x + ax * Math.cos(yaw) + az * Math.sin(yaw), y + 0.37, z - ax * Math.sin(yaw) + az * Math.cos(yaw)]);
    B.add(metal, box(0.42, 0.26, 0.24), [x + 0.25, y + 0.9, z], [0, yaw + 0.2, 0]);           // radio
    B.add(charcoal, box(0.3, 0.12, 0.01), [x + 0.25, y + 0.92, z + 0.125], [0, yaw + 0.2, 0]);  // its dial
    B.add(metal, cyl(0.004, 0.006, 0.7, 4), [x + 0.38, y + 1.3, z], [0.25, 0, 0.35]);          // bent antenna
    B.add(rust, cyl(0.07, 0.09, 0.05, 10), [x - 0.35, y + 0.79, z]);                           // lantern base
    B.add(new THREE.MeshStandardMaterial({ color: 0xd8d0a8, transparent: true, opacity: 0.45, roughness: 0.2 }), cyl(0.06, 0.06, 0.16, 10), [x - 0.35, y + 0.89, z]);
    B.add(rust, new THREE.ConeGeometry(0.09, 0.08, 10), [x - 0.35, y + 1.01, z]);
    B.add(metal, cyl(0.04, 0.035, 0.08, 10), [x - 0.05, y + 0.8, z + 0.2]);
    colliders.push({ x, z, r: 0.6 });
    // a camp chair knocked over
    B.add(greenCanvas, box(0.45, 0.02, 0.4), [x - 1.2, y + 0.2, z + 0.6], [1.2, 0.8, 0]);
    B.add(metal, cyl(0.012, 0.012, 0.6, 4), [x - 1.2, y + 0.18, z + 0.4], [0.3, 0.8, 1.2]);
  }
  // a washing line with a torn shirt between two poles
  { const a = { x: C.x + 7, z: C.z - 1 }, b = { x: C.x + 7.5, z: C.z + 4.5 };
    for (const p of [a, b]) B.add(bark, cyl(0.04, 0.05, 2), [p.x, H(p.x, p.z) + 1, p.z]);
    const ya = H(a.x, a.z) + 1.9, yb = H(b.x, b.z) + 1.9, len = Math.hypot(b.x - a.x, b.z - a.z), yaw = Math.atan2(b.x - a.x, b.z - a.z);
    B.add(rope, cyl(0.008, 0.008, len, 4), [(a.x + b.x) / 2, (ya + yb) / 2 - 0.05, (a.z + b.z) / 2], [Math.PI / 2, yaw, 0]);
    B.add(canvasMat, new THREE.PlaneGeometry(0.7, 0.8), [(a.x + b.x) / 2 + 0.1, (ya + yb) / 2 - 0.45, (a.z + b.z) / 2 + 0.3], [0, yaw + Math.PI / 2, 0.08]);
  }

  // ======================= CARVED STONES (the three marks) =======================
  const symbolMats = {};
  const marks = {};
  function markStone(id) {
    const M = MARKS[id], y = H(M.x, M.z), g = new THREE.Group();
    const slab = new THREE.Mesh(rocks[1], oldStone); slab.scale.set(0.55, 1.05, 0.28); slab.position.y = 0.85; g.add(slab);
    const mat = new THREE.MeshStandardMaterial({ color: 0x2a3036, emissive: 0x39d4ff, emissiveIntensity: 0, emissiveMap: symbolTexture(M.symbol), alphaMap: symbolTexture(M.symbol), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    symbolMats[id] = mat;
    for (const s of [1, -1]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), mat); d.position.set(0, 1.0, s * 0.27); if (s < 0) d.rotation.y = Math.PI; g.add(d); }
    // facing the nearest path
    g.position.set(M.x, y - 0.1, M.z); g.rotation.y = r() * 6.28;
    g.traverse(m => { if (m.isMesh && m.material !== mat) { m.castShadow = shadows; m.receiveShadow = true; } });
    root.add(g); colliders.push({ x: M.x, z: M.z, r: 0.5 });
    marks[id] = g;
  }
  for (const id of Object.keys(MARKS)) markStone(id);

  // ======================= THE JETTY =======================
  { const J = JETTY, yaw = Math.atan2(J.dx, J.dz), steps = Math.round(J.len / 0.32);
    for (let i = 0; i < steps; i++) {
      const d = i * 0.32 + 0.16, x = J.x0 + J.dx * d, z = J.z0 + J.dz * d;
      if (r() < 0.06 && i > 6 && i < steps - 2) continue;   // a few planks rotted away
      B.add(planks, box(J.half * 2 + (r() - 0.5) * 0.1, 0.06, 0.29), [x, J.top - 0.03 - r() * 0.02, z], [(r() - 0.5) * 0.03, yaw + (r() - 0.5) * 0.04, (r() - 0.5) * 0.04]);
    }
    for (let d = 0.5; d <= J.len; d += 2.4) for (const s of [-1, 1]) {
      const x = J.x0 + J.dx * d - J.dz * s * (J.half + 0.05), z = J.z0 + J.dz * d + J.dx * s * (J.half + 0.05), bottom = H(x, z) - 0.3;
      B.add(bark, cyl(0.09, 0.1, J.top - bottom + 0.35, 7), [x, (J.top + 0.35 + bottom) / 2, z]);
    }
    // side beams
    for (const s of [-1, 1]) B.add(darkWood, box(0.1, 0.14, J.len), [J.x0 + J.dx * J.len / 2 - J.dz * s * J.half, J.top - 0.13, J.z0 + J.dz * J.len / 2 + J.dx * s * J.half], [0, yaw, 0]);
    // a half-sunk rowboat tied to the end
    const bx = J.x0 + J.dx * (J.len - 2) + J.dz * 2.1, bz = J.z0 + J.dz * (J.len - 2) - J.dx * 2.1;
    const hull = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    B.add(darkWood, hull, [bx, LAKE.level - 0.12, bz], [0.12, yaw + 0.2, 0.18], [0.7, 0.42, 1.9]);
    B.add(planks, box(1.2, 0.05, 0.25), [bx, LAKE.level + 0.02, bz], [0.12, yaw + 0.2, 0.18]);
    B.add(rope, cyl(0.01, 0.01, 2.4, 4), [(bx + J.x0 + J.dx * (J.len - 1.5)) / 2, J.top - 0.15, (bz + J.z0 + J.dz * (J.len - 1.5)) / 2], [Math.PI / 2 - 0.1, yaw + Math.PI / 2 + 0.25, 0]);
  }

  // ======================= TRAIL MARKERS =======================
  // cairns of stacked stones up the mountain, posts with red cloth on the jungle paths
  const cairn = (x, z, size = 1) => {
    const y = H(x, z);
    let h = 0;
    for (let k = 0; k < 4; k++) { const s = (0.34 - k * 0.06) * size; B.add(stone, rocks[k % 4], [x + (r() - 0.5) * 0.06, y + h + s * 0.5, z + (r() - 0.5) * 0.06], [r(), r() * 6, 0], [s, s * 0.62, s * 0.9]); h += s * 0.95; }
  };
  for (const m of along(PATHS.mountain, 21).slice(3)) cairn(m.x + Math.cos(m.dir) * 1.9, m.z - Math.sin(m.dir) * 1.9);
  for (const k of ['beach', 'lake', 'ruins']) for (const m of along(PATHS[k], 30).slice(k === 'beach' ? 1 : 0)) {
    if (k === 'ruins' && m.z < -100) continue;   // the last stretch to the ruins is unmarked: a hidden place
    const x = m.x + Math.cos(m.dir) * 2.1, z = m.z - Math.sin(m.dir) * 2.1, y = H(x, z);
    B.add(bark, cyl(0.05, 0.06, 1.4, 6), [x, y + 0.65, z], [(r() - 0.5) * 0.15, 0, (r() - 0.5) * 0.15]);
    B.add(redCloth, new THREE.PlaneGeometry(0.16, 0.42), [x + 0.06, y + 1.12, z], [0.1, m.dir + Math.PI / 2, 0.15]);
  }

  // ======================= THE SUMMIT =======================
  { const S = PLACES.summit;
    cairn(S.x + 1.5, S.z + 1, 2.3);
    const px = S.x - 1.4, pz = S.z + 1.8, y = H(px, pz);
    B.add(bark, cyl(0.05, 0.07, 4, 7), [px, y + 2, pz], [0.04, 0, -0.05]);
    const flag = new THREE.PlaneGeometry(1.3, 0.8, 12, 4), fp = flag.attributes.position;
    for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin(fp.getX(i) * 3.2) * 0.12 * (fp.getX(i) + 0.65));
    flag.computeVertexNormals();
    B.add(redCloth, flag, [px + 0.62, y + 3.5, pz], [0, 0.4, 0]);
    colliders.push({ x: S.x + 1.5, z: S.z + 1, r: 0.9 }, { x: px, z: pz, r: 0.15 });
  }

  // ======================= THE HIDDEN CAVE =======================
  const chest = new THREE.Group();
  { const cx = CAVE.x, cz = CAVE.z, y0 = H(cx, cz), fwd = { x: Math.sin(CAVE.yaw), z: Math.cos(CAVE.yaw) };
    // a dome of rock, open toward the front: a sphere cut away on one side, roughened, seen from inside too
    const dome = new THREE.SphereGeometry(CAVE.r, 28, 14, Math.PI * 0.32, Math.PI * 1.36, 0, Math.PI * 0.55);
    const p = dome.attributes.position, n = simplex(611), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + n(v.x * 0.45, v.z * 0.45 + v.y * 0.3) * 0.18; p.setXYZ(i, v.x * k, v.y * k * 0.78, v.z * k); }
    dome.computeVertexNormals();
    const caveMat = new THREE.MeshStandardMaterial({ map: T.rock, color: 0x8d857a, roughness: 1, side: THREE.DoubleSide });
    const domeMesh = new THREE.Mesh(dome, caveMat);
    domeMesh.position.set(cx, y0 - 0.6, cz); domeMesh.rotation.y = CAVE.yaw + Math.PI / 2;
    domeMesh.castShadow = shadows; domeMesh.receiveShadow = true; root.add(domeMesh);
    // boulders around the outside, so it reads as part of the mountain
    for (let i = 0; i < 9; i++) {
      const a = CAVE.yaw + Math.PI * 0.45 + i / 8 * Math.PI * 1.1, d = CAVE.r + 0.6 + r() * 1.2, x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d, s = 0.9 + r() * 1.4;
      B.add(stone, rocks[i % 4], [x, H(x, z) + s * 0.25, z], [r(), r() * 6, r()], [s * 1.2, s * 0.9, s]);
      colliders.push({ x, z, r: s * 0.9 });
    }
    // walls: circles all round except the opening (which faces down the slope, along CAVE.yaw)
    for (let a = 0; a < Math.PI * 2 - 0.1; a += 0.3) {
      if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.62) continue;
      const w = CAVE.yaw + a;
      colliders.push({ x: cx + Math.sin(w) * (CAVE.r - 0.2), z: cz + Math.cos(w) * (CAVE.r - 0.2), r: 0.55 });
    }
    // the sea chest
    const L = LOOT['chest-cave'], y = H(L.x, L.z);
    const body = new THREE.Mesh(box(0.95, 0.5, 0.55), darkWood); body.position.y = 0.25; chest.add(body);
    for (const sx of [-0.35, 0, 0.35]) { const band = new THREE.Mesh(box(0.05, 0.52, 0.57), rust); band.position.set(sx, 0.25, 0); chest.add(band); }
    const lid = new THREE.Group(); lid.name = 'lid'; lid.position.set(0, 0.5, -0.275);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.95, 12, 1, false, 0, Math.PI), darkWood);
    top.rotation.z = Math.PI / 2; top.position.set(0, 0, 0.275); top.scale.set(1, 1, 0.55); lid.add(top);
    const gold = new THREE.Mesh(box(0.8, 0.08, 0.45), new THREE.MeshStandardMaterial({ color: 0xffcf4a, metalness: 0.9, roughness: 0.35, emissive: 0x3a2400 }));
    gold.position.y = 0.44; gold.name = 'gold'; chest.add(gold);
    chest.add(lid);
    chest.position.set(L.x, y, L.z); chest.rotation.y = CAVE.yaw;
    chest.traverse(m => { if (m.isMesh) { m.castShadow = shadows; m.receiveShadow = true; } });
    root.add(chest); colliders.push({ x: L.x, z: L.z, r: 0.55 });
    // a few old bottles and a bedroll
    B.add(new THREE.MeshStandardMaterial({ color: 0x2f5a3a, roughness: 0.2, metalness: 0.1 }), cyl(0.04, 0.05, 0.26, 8), [cx + fwd.x * -1.6 + 1, H(cx, cz) + 0.13, cz + fwd.z * -1.6]);
    B.add(canvasMat, box(0.7, 0.08, 1.7), [cx - fwd.x * 0.6 - 1.3, H(cx - 1.3, cz) + 0.05, cz - fwd.z * 0.6 + 0.4], [0, CAVE.yaw + 0.5, 0]);
  }

  // ======================= THE SECRET RUINS =======================
  const R = PLACES.ruins;
  // a ring of standing stones in the clearing, some fallen
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + 0.2, x = R.x + Math.cos(a) * 10.5, z = R.z + 2 + Math.sin(a) * 8.5;
    if (Math.hypot(x - RUINS_DOOR.x, z - RUINS_DOOR.z) < 4) continue;
    const y = H(x, z), fallen = r() < 0.3;
    if (fallen) { B.add(oldStone, box(0.8, 0.6, 2.8), [x, y + 0.25, z], [0, a + 0.3, 0.1]); colliders.push({ x, z, r: 1 }); }
    else { const h = 2.4 + r() * 1.4; B.add(oldStone, box(0.9, h, 0.55), [x, y + h / 2 - 0.2, z], [(r() - 0.5) * 0.12, -a + Math.PI / 2, (r() - 0.5) * 0.12]); colliders.push({ x, z, r: 0.55 }); }
  }
  // the temple: walls of stone blocks with a doorway in the south wall
  const TX = TEMPLE.x, TZ = TEMPLE.z, W = TEMPLE.w, D = TEMPLE.d, WALL_H = 3.4, BL = 0.62;
  const base = Math.min(H(TX - W / 2, TZ - D / 2), H(TX + W / 2, TZ - D / 2), H(TX - W / 2, TZ + D / 2), H(TX + W / 2, TZ + D / 2)) - 0.3;
  const wallBlocks = (x0, z0, x1, z1, gap) => {
    const len = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0), n = Math.round(len / 1.0);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      if (gap && Math.hypot(x - gap.x, z - gap.z) < gap.w) continue;
      const ground = H(x, z), rows = Math.round((WALL_H + (ground - base)) / BL);
      const broken = r() < 0.25 ? Math.floor(r() * 2) + 1 : 0;   // some blocks have fallen off the top
      for (let k = 0; k < rows - broken; k++) {
        const y = base + k * BL + BL / 2;
        if (y < ground - 0.5) continue;
        B.add(oldStone, box(1.0 * len / n - 0.03, BL - 0.03, 0.75), [x + (r() - 0.5) * 0.05, y, z + (r() - 0.5) * 0.05], [0, yaw + Math.PI / 2 + (r() - 0.5) * 0.04, 0]);
      }
      colliders.push({ x, z, r: 0.62 });
    }
  };
  const xA = TX - W / 2, xB = TX + W / 2, zN = TZ - D / 2, zS = TZ + D / 2;
  wallBlocks(xA, zN, xB, zN); wallBlocks(xA, zN, xA, zS); wallBlocks(xB, zN, xB, zS);
  wallBlocks(xA, zS, xB, zS, { x: RUINS_DOOR.x, z: RUINS_DOOR.z, w: 1.1 });
  // lintel over the doorway and a few roof slabs (most of the roof has fallen in)
  B.add(oldStone, box(3.2, 0.7, 0.9), [RUINS_DOOR.x, base + WALL_H + (H(RUINS_DOOR.x, RUINS_DOOR.z) - base) + 0.05, RUINS_DOOR.z]);
  for (const [dx, dz, rot] of [[-2, -2.5, 0.05], [2.2, -1, -0.04], [-1.8, 2, 0.08]]) B.add(oldStone, box(3, 0.35, 2.2), [TX + dx, H(TX, TZ) + WALL_H + 0.3, TZ + dz], [rot, 0.1, rot]);
  B.add(oldStone, box(2.8, 0.35, 1.8), [TX + 1.5, H(TX + 1.5, TZ + 1.5) + 0.5, TZ + 1.5], [0.5, 0.3, 0.2]);   // a fallen slab inside
  // steps up to the door, and pillars either side
  for (let k = 0; k < 3; k++) B.add(oldStone, box(3.4 - k * 0.4, 0.25, 0.7), [RUINS_DOOR.x, H(RUINS_DOOR.x, RUINS_DOOR.z + 1.6 - k * 0.5) - 0.1 + k * 0.05, RUINS_DOOR.z + 1.6 - k * 0.5]);
  for (const s of [-1, 1]) { const x = RUINS_DOOR.x + s * 2.4, z = RUINS_DOOR.z + 1.3, y = H(x, z); B.add(oldStone, cyl(0.38, 0.45, 3.6, 10), [x, y + 1.6, z]); B.add(oldStone, box(1, 0.35, 1), [x, y + 3.5, z]); colliders.push({ x, z, r: 0.5 }); }
  // floor of flagstones following the ground inside
  { const fl = new THREE.PlaneGeometry(W - 0.6, D - 0.6, 8, 9); fl.rotateX(-Math.PI / 2);
    const fp = fl.attributes.position; for (let i = 0; i < fp.count; i++) fp.setY(i, H(TX + fp.getX(i), TZ + fp.getZ(i)) + 0.04);
    fl.computeVertexNormals(); B.add(stone, fl, [TX, 0, TZ]); }
  // the altar with the idol
  const altarL = LOOT['altar-ruins'], ay = H(altarL.x, altarL.z);
  B.add(oldStone, box(1.5, 0.9, 0.9), [altarL.x, ay + 0.4, altarL.z - 0.3]);
  B.add(oldStone, box(1.8, 0.15, 1.1), [altarL.x, ay + 0.9, altarL.z - 0.3]);
  colliders.push({ x: altarL.x, z: altarL.z - 0.3, r: 0.8 });
  const idolMat = new THREE.MeshStandardMaterial({ color: 0x2a323c, roughness: 0.35, metalness: 0.2, emissive: 0x2fb8ff, emissiveIntensity: 0.9 });
  const idol = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.22, 4, 10), idolMat);
  idol.position.set(altarL.x, ay + 1.15, altarL.z - 0.3); root.add(idol);
  // a mural of the three signs on the back wall
  { const mural = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.0), new THREE.MeshStandardMaterial({ map: (() => { const S = 384, c = document.createElement('canvas'); c.width = S; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#3c4440'; g.fillRect(0, 0, S, 128); ['wave', 'eye', 'star'].forEach((k, i) => g.drawImage(symbolTexture(k).image, i * 128 + 14, 14, 100, 100)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(), emissive: 0x39d4ff, emissiveIntensity: 0.25, roughness: 1 }));
    mural.position.set(TX, H(TX, zN + 0.5) + 2.1, zN + 0.42); root.add(mural); }

  // the door: a carved slab with the three signs; it sinks into the ground when opened
  const doorY = H(RUINS_DOOR.x, RUINS_DOOR.z);
  const door = new THREE.Group();
  { const slab = new THREE.Mesh(box(2.15, 2.9, 0.4), oldStone); slab.position.y = 1.45; door.add(slab);
    const ring = new THREE.MeshStandardMaterial({ color: 0x2a3036, emissive: 0x39d4ff, emissiveIntensity: 0.05, emissiveMap: symbolTexture('ring'), alphaMap: symbolTexture('ring'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const rp = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), ring); rp.position.set(0, 1.5, 0.205); door.add(rp);
    symbolMats.door = ring;
    ['wave', 'eye', 'star'].forEach((k, i) => {
      const m = new THREE.MeshStandardMaterial({ color: 0x2a3036, emissive: 0x39d4ff, emissiveIntensity: 0, emissiveMap: symbolTexture(k), alphaMap: symbolTexture(k), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
      const a = -Math.PI / 2 + i * Math.PI * 2 / 3, d = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), m);
      d.position.set(Math.cos(a) * 0.5, 1.5 - Math.sin(a) * 0.5, 0.21); door.add(d);
      symbolMats['door-' + ['camp', 'lake', 'summit'][i]] = m;
    });
    door.position.set(RUINS_DOOR.x, doorY - 0.05, RUINS_DOOR.z);
    door.traverse(m => { if (m.isMesh && !m.material.transparent) { m.castShadow = shadows; m.receiveShadow = true; } });
    root.add(door);
    for (const dx of [-0.6, 0, 0.6]) colliders.push({ x: RUINS_DOOR.x + dx, z: RUINS_DOOR.z, r: 0.5, structure: 'ruins-door' });
  }

  root.add(B.build(shadows));
  scene.add(root);

  // ---------- changes over time ----------
  const anim = { door: 0, doorTarget: 0, supply: 0, supplyTarget: 0, chest: 0, chestTarget: 0, glow: {} };
  return {
    root, colliders,
    /** a carved stone was touched: its sign (and the matching sign on the door) lights up */
    setMark(id, on) { anim.glow[id] = on ? 1 : 0; },
    setDoor(open, instant) { anim.doorTarget = open ? 1 : 0; if (instant) anim.door = anim.doorTarget; },
    setLooted(id, done, instant) {
      if (id === 'crate-camp') { anim.supplyTarget = done ? 1 : 0; if (instant) anim.supply = anim.supplyTarget; }
      if (id === 'chest-cave') { anim.chestTarget = done ? 1 : 0; if (instant) anim.chest = anim.chestTarget; chest.getObjectByName('gold').visible = !done; }
      if (id === 'altar-ruins') idol.visible = !done;
    },
    update(dt, time) {
      const ease = (a, b, k) => a + (b - a) * (1 - Math.exp(-k * dt));
      anim.door = Math.abs(anim.door - anim.doorTarget) < 0.001 ? anim.doorTarget : ease(anim.door, anim.doorTarget, 0.9);
      door.position.y = doorY - 0.05 - anim.door * 3.0;
      door.position.x = RUINS_DOOR.x + (anim.door > 0.01 && anim.door < 0.98 ? Math.sin(time * 40) * 0.012 : 0);   // rumbles while it moves
      anim.supply = ease(anim.supply, anim.supplyTarget, 4); supply.getObjectByName('lid').rotation.x = -anim.supply * 1.9;
      anim.chest = ease(anim.chest, anim.chestTarget, 4); chest.getObjectByName('lid').rotation.x = -anim.chest * 1.7;
      let lit = 0;
      for (const id of Object.keys(MARKS)) {
        const g = anim.glow[id] || 0; lit += g;
        const pulse = 0.85 + Math.sin(time * 2.2 + id.length) * 0.15;
        symbolMats[id].emissiveIntensity = ease(symbolMats[id].emissiveIntensity, g * 2.2 * pulse, 3);
        symbolMats['door-' + id].emissiveIntensity = ease(symbolMats['door-' + id].emissiveIntensity, g * 2.4 * pulse, 2);
      }
      symbolMats.door.emissiveIntensity = ease(symbolMats.door.emissiveIntensity, lit >= 3 ? 1.6 + Math.sin(time * 3) * 0.4 : 0.05, 2);
      idolMat.emissiveIntensity = 0.7 + Math.sin(time * 1.7) * 0.35;
      idol.rotation.y = time * 0.4;
    }
  };
}
