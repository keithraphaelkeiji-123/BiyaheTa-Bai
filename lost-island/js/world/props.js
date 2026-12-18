// LOST ISLAND: rocks, pebbles and shells, the shipwreck, and the items the player can pick up.
import * as THREE from '../../vendor/three.module.js';
import { rng, simplex } from '../core/noise.js';

// ---------- rocks ----------
function rockGeometry(variant) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, n = simplex(900 + variant), r = rng(910 + variant);
  const sx = 1 + r() * 0.5, sy = 0.55 + r() * 0.35, sz = 0.8 + r() * 0.4;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const d = 1 + n(v.x * 1.3 + v.y, v.z * 1.3) * 0.22 + n(v.x * 3.1, v.y * 3.1 + v.z) * 0.08;
    v.multiplyScalar(d); v.set(v.x * sx, v.y * sy, v.z * sz);
    if (v.y < -0.25) v.y = -0.25 + (v.y + 0.25) * 0.3;   // flat-ish bottom, sits in the ground
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  // moss on top: vertex colour
  const col = [], nr = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const up = Math.max(0, nr.getY(i)); const m = up > 0.7 ? (up - 0.7) * 2 : 0; col.push(1 - m * 0.45, 1 - m * 0.15, 1 - m * 0.55); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

function instanced(geo, mat, list, place, opts = {}) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  list.forEach((it, i) => { place(it, p, q, s, e); m.compose(p, q, s); mesh.setMatrixAt(i, m); });
  mesh.count = list.length; mesh.castShadow = opts.shadow ?? true; mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

// ---------- the shipwreck ----------
function buildWreck(T, island, at) {
  const group = new THREE.Group(), r = rng(77);
  const wood = new THREE.MeshStandardMaterial({ map: T.planks, roughness: 0.9, side: THREE.DoubleSide });
  const darkWood = new THREE.MeshStandardMaterial({ map: T.planks, color: 0x8a7a66, roughness: 0.95 });
  const L = 18, B = 5.2, D = 3.6;
  // hull cross-section at s (0 = bow, 1 = stern): half-width and depth
  const hw = s => B / 2 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + s * 0.98)), 0.55);
  const depth = s => D * (0.75 + 0.25 * Math.sin(Math.PI * s));
  // planks: strips along the hull, some missing near the break (the stern is torn open)
  const planks = 11;
  for (const side of [-1, 1]) for (let k = 0; k < planks; k++) {
    const a0 = (k / planks) * Math.PI / 2, a1 = ((k + 0.88) / planks) * Math.PI / 2;
    const pos = [], uv = [], idx = [];
    const segs = 22;
    let end = segs;
    if (side === 1 && k > 6 && r() < 0.5) end = Math.floor(segs * (0.55 + r() * 0.3));   // a few broken planks on the upper side
    for (let i = 0; i <= end; i++) {
      const s = i / segs, x = (s - 0.5) * L, w = hw(s), d = depth(s);
      for (const a of [a0, a1]) {
        pos.push(x, -Math.cos(a) * d + d * 0.15, side * Math.sin(a) * w * (1 + (a / (Math.PI / 2)) * 0.12));
        uv.push(s * 4, a === a0 ? 0 : 0.12);
      }
    }
    for (let i = 0; i < end; i++) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, wood); m.castShadow = m.receiveShadow = true; group.add(m);
  }
  // ribs (the ship's skeleton), visible through the missing planks
  for (let i = 1; i < 12; i++) {
    const s = i / 12, x = (s - 0.5) * L, w = hw(s), d = depth(s);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(x, d * 0.15 + 0.2, -w * 1.08), new THREE.Vector3(x, -d * 0.55, -w * 0.8), new THREE.Vector3(x, -d * 0.85, 0), new THREE.Vector3(x, -d * 0.55, w * 0.8), new THREE.Vector3(x, d * 0.15 + 0.2, w * 1.08)]);
    const rib = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.11, 5), darkWood); rib.castShadow = true; group.add(rib);
  }
  // keel and a gunwale beam
  const keel = new THREE.Mesh(new THREE.BoxGeometry(L * 1.02, 0.3, 0.35), darkWood); keel.position.y = -D * 0.95; group.add(keel);
  // broken deck boards near the bow
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.2 + r() * 1.5, 0.08, 0.42), wood);
    b.position.set(-L * 0.38 + i * 0.75, D * 0.12, (r() - 0.5) * 2.6); b.rotation.set(r() * 0.2, r() * 0.5, r() * 0.15);
    b.castShadow = true; group.add(b);
  }
  // the hull lies on its side, half buried in the sand
  group.rotation.set(0.42, at.yaw, 0.1);
  group.position.set(at.x, island.heightAt(at.x, at.z) + 2.1, at.z);

  const scene = new THREE.Group(); scene.add(group);
  // the broken mast and its torn sail lie on the beach next to the hull
  const mastLen = 11;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.24, mastLen, 10), darkWood);
  mast.castShadow = true;
  const mx = at.x - Math.sin(at.yaw + 1.2) * 6, mz = at.z - Math.cos(at.yaw + 1.2) * 6;
  mast.rotation.set(0, 0, Math.PI / 2 - 0.06); mast.rotation.y = at.yaw + 0.9;
  mast.position.set(mx, island.heightAt(mx, mz) + 0.2, mz);
  scene.add(mast);
  const sailGeo = new THREE.PlaneGeometry(6, 4.5, 24, 18), sp = sailGeo.attributes.position, sn = simplex(78);
  for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i); sp.setZ(i, sn(x * 0.4, y * 0.4) * 0.45 + Math.max(0, -y) * 0.1); }
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(sailGeo, new THREE.MeshStandardMaterial({ map: T.sail, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 }));
  sail.rotation.set(-Math.PI / 2 + 0.12, 0, at.yaw + 0.9);
  const sx = mx + Math.cos(at.yaw + 0.9) * 0.5 + 1.5, sz = mz - 2.2;
  sail.position.set(sx, island.heightAt(sx, sz) + 0.35, sz);
  sail.castShadow = sail.receiveShadow = true; scene.add(sail);
  // crates and a barrel washed ashore
  const crateMat = new THREE.MeshStandardMaterial({ map: T.planks, roughness: 0.9 });
  const spots = [[-4.5, 3.5, 0.9], [-6, 5.6, 0.7], [-3.2, 6.4, 0.6]];
  const crates = [];
  for (const [dx, dz, s] of spots) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMat);
    const x = at.x + dx, z = at.z + dz;
    c.position.set(x, island.heightAt(x, z) + s * 0.4, z); c.rotation.set(r() * 0.3, r() * 3, r() * 0.25);
    c.castShadow = c.receiveShadow = true; scene.add(c); crates.push({ x, z, r: s * 0.7 });
  }
  const barrel = new THREE.Mesh(new THREE.LatheGeometry([0, 0.3, 0.36, 0.38, 0.36, 0.3, 0].map((rad, i) => new THREE.Vector2(rad, (i / 6) * 1.0 - 0.5)), 14), crateMat);
  const bx = at.x - 7.5, bz = at.z + 2;
  barrel.position.set(bx, island.heightAt(bx, bz) + 0.32, bz); barrel.rotation.set(Math.PI / 2, 0, 0.7); barrel.castShadow = true; scene.add(barrel);

  // collision circles along the hull
  group.updateMatrixWorld(true);
  const colliders = [];
  for (let i = 0; i <= 8; i++) { const v = new THREE.Vector3((i / 8 - 0.5) * L, -0.5, 0).applyMatrix4(group.matrixWorld); colliders.push({ x: v.x, z: v.z, r: 2.4 }); }
  colliders.push(...crates, { x: bx, z: bz, r: 0.5 });
  return { object: scene, colliders };
}

// ---------- pick-up items ----------
const ITEM_GEO = {
  coconut: () => { const g = new THREE.SphereGeometry(0.16, 12, 10); g.scale(1, 0.92, 1.12); g.translate(0, 0.12, 0); return g; },
  stone: () => { const g = rockGeometry(9); g.scale(0.2, 0.2, 0.2); g.translate(0, 0.05, 0); return g; },
  driftwood: () => {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-1, 0.1, 0), new THREE.Vector3(-0.3, 0.14, 0.12), new THREE.Vector3(0.4, 0.12, -0.08), new THREE.Vector3(1, 0.08, 0.05)]);
    return new THREE.TubeGeometry(curve, 12, 0.09, 7);
  },
  stick: () => {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.85, 0.05, 0), new THREE.Vector3(-0.2, 0.07, 0.04), new THREE.Vector3(0.4, 0.06, -0.03), new THREE.Vector3(0.9, 0.05, 0.02)]);
    const g = new THREE.TubeGeometry(curve, 8, 0.035, 5);
    return g;
  },
  note: () => { const g = new THREE.PlaneGeometry(0.32, 0.42); g.rotateX(-Math.PI / 2); g.translate(0, 0.03, 0); return g; }
};

export function createProps(scene, island, data, T, quality) {
  const group = new THREE.Group(); group.name = 'props';
  const rockMat = new THREE.MeshStandardMaterial({ map: T.rock, roughness: 0.9, vertexColors: true });
  for (let v = 0; v < 4; v++) {
    const list = data.rocks.filter(x => x.variant === v);
    group.add(instanced(rockGeometry(v), rockMat, list, (it, p, q, s, e) => { p.set(it.x, it.y - it.scale * 0.12, it.z); q.setFromEuler(e.set(it.tilt, it.rot, it.tilt * 0.5)); s.setScalar(it.scale); }, { shadow: quality.shadows > 0 }));
  }
  // pebbles and shells
  const peb = new THREE.IcosahedronGeometry(1, 0); peb.scale(1, 0.5, 0.8);
  const pebMat = new THREE.MeshStandardMaterial({ roughness: 0.7 });
  const pm = instanced(peb, pebMat, data.pebbles, (it, p, q, s) => { p.set(it.x, it.y + it.scale * 0.15, it.z); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), it.rot); s.setScalar(it.scale); }, { shadow: false });
  const c = new THREE.Color();
  data.pebbles.forEach((it, i) => pm.setColorAt(i, it.shell ? c.setRGB(0.95, 0.86, 0.8) : c.setRGB(0.5, 0.48, 0.45)));
  group.add(pm);

  const wreck = buildWreck(T, island, data.landmarks.wreck);
  group.add(wreck.object);

  // items: one instanced mesh per type; a picked item is hidden by giving it zero size
  const itemMats = {
    coconut: new THREE.MeshStandardMaterial({ map: T.coconut, roughness: 0.85 }),
    stone: new THREE.MeshStandardMaterial({ map: T.rock, roughness: 0.8, vertexColors: true, color: 0x8f8a84 }),
    driftwood: new THREE.MeshStandardMaterial({ map: T.driftwood, roughness: 0.95, color: 0xc9b496 }),
    stick: new THREE.MeshStandardMaterial({ map: T.treeBark, roughness: 0.95, color: 0xb08c62 }),
    note: new THREE.MeshStandardMaterial({ map: T.paper, roughness: 1, side: THREE.DoubleSide, emissive: 0x332a18, emissiveIntensity: 0.25 })
  };
  const slots = new Map();
  const meshes = {};
  for (const type of Object.keys(ITEM_GEO)) {
    const list = data.items.filter(i => i.type === type);
    if (!list.length) continue;
    const mesh = instanced(ITEM_GEO[type](), itemMats[type], list, (it, p, q, s) => {
      p.set(it.x, it.y, it.z); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), it.rot); s.setScalar(type === 'driftwood' ? (it.len || 2) / 2 : 1);
    });
    list.forEach((it, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); slots.set(it.id, { mesh, i, m }); });
    meshes[type] = mesh; group.add(mesh);
  }
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  scene.add(group);
  return {
    group, colliders: wreck.colliders,
    hideItem(id) { const s = slots.get(id); if (!s) return; s.mesh.setMatrixAt(s.i, zero); s.mesh.instanceMatrix.needsUpdate = true; },
    showItem(id) { const s = slots.get(id); if (!s) return; s.mesh.setMatrixAt(s.i, s.m); s.mesh.instanceMatrix.needsUpdate = true; },
    /** puts every item back (starting a new game after playing) */
    showAllItems() { for (const s of slots.values()) { s.mesh.setMatrixAt(s.i, s.m); s.mesh.instanceMatrix.needsUpdate = true; } }
  };
}
