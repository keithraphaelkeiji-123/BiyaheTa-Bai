// DRIFT CITY: the mountain pass in 3D (planned in core/mountain.js): painted hills in autumn colours, the road with
// its lines, white guard rails with reflectors, arrow boards in the hairpins, lamps, and the summit with its red
// gate, lanterns and car meet. Soft, colourful shapes: it is meant to look like an illustration.
import * as THREE from '../../vendor/three.module.js';
import { PASS, SUMMIT } from '../core/mountain.js';
import { surface, nightRoad } from './materials.js';
import { mergeSimple } from './city3d.js';
import { paintParts } from './streetlife.js';
import { rng } from '../core/rng.js';

export function buildMountain(scene, world, T, quality) {
  const M = world.pass, group = new THREE.Group(), near = new THREE.Group(), shadows = quality >= 1, rand = rng(41); group.name = 'mountain'; scene.add(group); group.add(near);   // near: small things nobody can see from the city
  const std = o => surface(quality, o), Y = new THREE.Vector3(0, 1, 0);
  const add = (geo, mat, cast = false, receive = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast && shadows; m.receiveShadow = receive && shadows; m.matrixAutoUpdate = false; group.add(m); return m; };
  const tex = t => { const c = t.clone(); c.repeat.set(1, 1); c.needsUpdate = true; return c; };

  // ---- the hills: one colour per corner, mixed from grass, autumn woods and bare rock ----
  const { data, nx, nz, G } = M.field, C = s => new THREE.Color(s), grass = C('#7d9c45'), gold = C('#c99a3a'), rust = C('#b5622e'), moss = C('#4f7a3c'), rock = C('#8b8079'), c = new THREE.Color();
  const n3 = (x, z) => 0.5 + 0.25 * Math.sin(x * 0.05 + Math.sin(z * 0.04) * 2) + 0.25 * Math.cos(z * 0.061 + x * 0.023);
  const at = (i, j) => data[Math.min(nz - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))];
  const CH = 4;   // cut into pieces, so the ones out of view are skipped
  const land = std({ vertexColors: true, roughness: 1, envMapIntensity: 0.45 });
  for (let cj = 0; cj < CH; cj++) for (let ci = 0; ci < CH; ci++) {
    const i0 = Math.floor((nx - 1) * ci / CH), i1 = Math.floor((nx - 1) * (ci + 1) / CH), j0 = Math.floor((nz - 1) * cj / CH), j1 = Math.floor((nz - 1) * (cj + 1) / CH), w = i1 - i0 + 1;
    const pos = [], nor = [], col = [], idx = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = PASS.x0 + i * G, z = -PASS.z + j * G, y = at(i, j), sx = (at(i - 1, j) - at(i + 1, j)) / (2 * G), sz = (at(i, j - 1) - at(i, j + 1)) / (2 * G), l = Math.hypot(sx, 1, sz), steep = 1 - 1 / l;
      const near = M.nearest(x, z), under = (near && near.dist < PASS.W / 2 + 5) || M.onSummit(x, z, 5);
      pos.push(x, y - (under ? 0.45 : 0), z); nor.push(sx / l, 1 / l, sz / l);
      const k = n3(x, z), h = y / PASS.H; c.copy(grass).lerp(moss, k * 0.7).lerp(gold, THREE.MathUtils.smoothstep(h + k * 0.5, 0.35, 0.8) * 0.75).lerp(rust, THREE.MathUtils.smoothstep(h * 0.7 + k * 0.7, 0.75, 1.15) * 0.8).lerp(rock, THREE.MathUtils.smoothstep(steep, 0.1, 0.24));
      c.multiplyScalar(0.9 + 0.2 * rand()); col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < j1 - j0; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + 1, d = a + w, e = d + 1; idx.push(a, d, b, b, d, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); add(g, land, false, true);
  }

  // ---- the road: strips that follow its line ----
  /** a strip between two sideways offsets; dy0, dy1 lift or lower each edge */
  function strip(o0, o1, s0, s1, dy0, dy1 = dy0, on = null, step = 2) {
    const pos = [], uv = [], nor = [];
    for (let s = s0; s < s1 - 0.01; s += step) {
      if (on && !on(s)) continue; const e = Math.min(s1, s + step), a = M.at(s, o0), b = M.at(s, o1), p = M.at(e, o0), q = M.at(e, o1);
      for (const [v, dy, u, t] of [[a, dy0, o0, s], [p, dy0, o0, e], [b, dy1, o1, s], [b, dy1, o1, s], [p, dy0, o0, e], [q, dy1, o1, e]]) { pos.push(v.x, v.y + dy, v.z); uv.push(u / 8, t / 8); nor.push(0, 1, 0); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    // (seen from above: turn every triangle the right way up)
    const A = g.attributes.position.array, B = g.attributes.uv.array;
    for (let i = 0; i < A.length; i += 9) { const ux = A[i + 3] - A[i], uz = A[i + 5] - A[i + 2], vx = A[i + 6] - A[i], vz = A[i + 8] - A[i + 2]; if (uz * vx - ux * vz < 0) { for (let k = 0; k < 3; k++) { const t = A[i + 3 + k]; A[i + 3 + k] = A[i + 6 + k]; A[i + 6 + k] = t; } const j = i / 9 * 6; for (let k = 0; k < 2; k++) { const t = B[j + 2 + k]; B[j + 2 + k] = B[j + 4 + k]; B[j + 4 + k] = t; } } }
    g.computeBoundingSphere(); return g;
  }
  const S0 = PASS.x0 - 300 - 1, S1 = M.LENGTH, hw = PASS.W / 2, asphalt = std({ map: tex(T.asphalt), roughnessMap: tex(T.asphaltRough), roughness: 1, color: '#d6d2dc' });
  add(strip(-hw, hw, S0, S1, 0.012), asphalt);
  const verge = std({ color: '#a08d6c', roughness: 1 }); add(strip(hw, hw + 2.4, S0, S1, 0.008, -0.12), verge); add(strip(-hw - 2.4, -hw, S0, S1, -0.12, 0.008), verge);
  const soil = std({ color: '#75653f', roughness: 1 }); add(strip(hw + 2.4, hw + 7, S0, S1, -0.12, -1.6), soil); add(strip(-hw - 7, -hw - 2.4, S0, S1, -1.6, -0.12), soil);
  const paint = col => std({ color: col, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  add(mergeSimple([strip(0.08, 0.2, S0 + 6, S1, 0.03), strip(-0.2, -0.08, S0 + 6, S1, 0.03)]), paint('#ffc23a'));
  add(mergeSimple([strip(hw - 0.5, hw - 0.36, S0 + 6, S1, 0.03), strip(-hw + 0.36, -hw + 0.5, S0 + 6, S1, 0.03)]), paint('#f4f1e8'));
  // the summit: a round car park with bays and a ring to slide round
  const flat = (r0, r1, y, seg = 72) => new THREE.RingGeometry(r0, r1, seg).rotateX(-Math.PI / 2).translate(SUMMIT.x, PASS.H + y, SUMMIT.z);
  { const g = new THREE.CircleGeometry(SUMMIT.r + 1.5, 72).rotateX(-Math.PI / 2).translate(SUMMIT.x, PASS.H + 0.008, SUMMIT.z), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 9, u.getY(i) * 9); add(g, asphalt); }
  add(new THREE.CylinderGeometry(SUMMIT.r + 1.5, SUMMIT.r + 7, 2.4, 72, 1, true).translate(SUMMIT.x, PASS.H - 1.2, SUMMIT.z), soil);
  { const bays = [flat(11, 11.25, 0.03), flat(3, 3.2, 0.03, 40)]; for (let k = 0; k <= 7; k++) { const a = -0.78 + k * 0.32; bays.push(new THREE.PlaneGeometry(0.14, 5.4).rotateX(-Math.PI / 2).rotateY(Math.PI / 2 - a).translate(SUMMIT.x + Math.cos(a) * (SUMMIT.r - 4.4), PASS.H + 0.03, SUMMIT.z + Math.sin(a) * (SUMMIT.r - 4.4))); } add(mergeSimple(bays), paint('#f4f1e8')); }

  // ---- guard rails: a white band on posts, with a small reflector on every post ----
  { const pos = [], nor = [], posts = [];
    for (const line of M.rails) for (let i = 0; i + 3 < line.length; i += 3) {
      const a = line[i], b = line[i + 3], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = (b[2] - a[2]) / l, nz = -(b[0] - a[0]) / l; if (l > 5) continue;
      for (const [y0, y1] of [[0.42, 0.62], [0.68, 0.88]]) for (const [p, h] of [[a, y0], [b, y0], [b, y1], [a, y0], [b, y1], [a, y1]]) { pos.push(p[0], p[1] + h, p[2]); nor.push(nx, 0, nz); }
      if (i % 6 === 0) posts.push(a);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); add(g, std({ color: '#f1efe9', roughness: 0.45, metalness: 0.25, side: THREE.DoubleSide }), true, true);
    var refl = std({ color: '#ff8a2a', emissive: '#ff7a1a', emissiveIntensity: 0.1 });
    inst(new THREE.BoxGeometry(0.1, 1.5, 0.1).translate(0, 0.2, 0), std({ color: '#c9c6bf', roughness: 0.6 }), posts, p => [p[0], p[1], p[2], 0, 1]);
    inst(new THREE.OctahedronGeometry(0.075).translate(0, 1.02, 0), refl, posts, p => [p[0], p[1], p[2], 0, 1], false);
  }
  function inst(geo, mat, list, f, cast = true) {
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    list.forEach((o, i) => { const [x, y, z, ry, k] = f(o); im.setMatrixAt(i, m.compose(p.set(x, y, z), q.setFromAxisAngle(Y, ry), s.setScalar(k))); }); im.count = list.length; im.castShadow = cast && shadows; im.receiveShadow = shadows; group.add(im); return im;
  }

  // ---- trees: round maples in reds and golds, dark pines higher up ----
  const blob = (r, x, y, z) => { const g = new THREE.IcosahedronGeometry(r, quality ? 1 : 0); g.scale(1, 0.86, 1); return g.translate(x, y, z); };
  const shade = (g, y0, y1) => { const p = g.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const t = 0.62 + 0.46 * Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0))); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = t; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; };
  const maple = shade(mergeSimple([blob(1.75, 0, 4.1, 0), blob(1.2, 1.15, 3.4, 0.4), blob(1.25, -1.0, 3.5, -0.5), blob(1.05, 0.1, 5.3, 0.1)]), 2.4, 5.8);
  // (normals point out from the middle of the crown, so the light falls on it as on one soft ball)
  { const p = maple.attributes.position, n = maple.attributes.normal, v = new THREE.Vector3(), f = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i) - 3.6, p.getZ(i)).normalize(); f.set(n.getX(i), n.getY(i), n.getZ(i)).lerp(v, 0.65).normalize(); n.setXYZ(i, f.x, f.y, f.z); } }
  const cone = (r, h, y) => new THREE.ConeGeometry(r, h, quality ? 9 : 6, 1, true).translate(0, y, 0), pine = shade(mergeSimple([cone(1.75, 2.6, 2.6), cone(1.4, 2.3, 4.0), cone(1.0, 2.0, 5.3), cone(0.6, 1.5, 6.4)]), 1.3, 7);
  const place = t => [t.x, t.y, t.z, t.ry, t.s], leaf = std({ vertexColors: true, roughness: 1, envMapIntensity: 0.35 }), maples = M.trees.filter(t => t.kind === 'maple'), pines = M.trees.filter(t => t.kind === 'pine');
  const AUTUMN = ['#e0452b', '#f07a2c', '#f5a834', '#d9632e', '#f3c44a', '#c8372f', '#9cab3e', '#ef8fa8'];
  const im1 = inst(maple, leaf, maples, place), im2 = inst(pine, leaf, pines, place), wood = std({ color: '#5d4433', roughness: 1 });
  maples.forEach((t, i) => im1.setColorAt(i, c.set(AUTUMN[Math.floor(t.hue * AUTUMN.length)]))); pines.forEach((t, i) => im2.setColorAt(i, c.setHSL(0.34 + t.hue * 0.06, 0.38, 0.24 + t.hue * 0.1)));
  inst(new THREE.CylinderGeometry(0.14, 0.24, 3, 6, 1, true).translate(0, 1.5, 0), wood, M.trees, place);
  const im3 = inst(new THREE.IcosahedronGeometry(1, 0).scale(1.2, 0.8, 1).translate(0, 0.3, 0), std({ roughness: 1, flatShading: true }), M.rocks, p => [p.x, p.y, p.z, p.ry, p.s]); M.rocks.forEach((r, i) => im3.setColorAt(i, c.set('#8d857e').multiplyScalar(0.85 + rand() * 0.3)));

  // ---- arrow boards on the outside of every tight bend, and a lamp at each one ----
  const boards = [], lamps = []; let lastLamp = -99;
  for (let s = 40; s < S1 - 10; s += 7) { const p = M.at(s); if (Math.abs(p.bend) < 1 / 48) continue; const out = p.bend > 0 ? -1 : 1, q = M.at(s, out * (hw + 1.9)); boards.push({ ...q, ry: p.yaw + (out > 0 ? -Math.PI / 2 : Math.PI / 2) }); if (s - lastLamp > 34) { lastLamp = s; const l = M.at(s, out * (hw + 2.6)); lamps.push({ ...l, ry: p.yaw + (out > 0 ? Math.PI : 0) + Math.PI / 2 }); } }
  for (const a of [0.9, 2.2, 3.5]) lamps.push({ x: SUMMIT.x + Math.cos(a) * (SUMMIT.r + 1.4), y: PASS.H, z: SUMMIT.z + Math.sin(a) * (SUMMIT.r + 1.4), ry: Math.atan2(-Math.cos(a), -Math.sin(a)) + Math.PI });
  const arrow = (() => { const k = document.createElement('canvas'); k.width = 128; k.height = 96; const g = k.getContext('2d'); g.fillStyle = '#d8262c'; g.fillRect(0, 0, 128, 96); g.fillStyle = '#fff'; for (const x of [12, 66]) { g.beginPath(); g.moveTo(x, 12); g.lineTo(x + 22, 12); g.lineTo(x + 48, 48); g.lineTo(x + 22, 84); g.lineTo(x, 84); g.lineTo(x + 26, 48); g.fill(); } const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const boardMat = std({ map: arrow, emissiveMap: arrow, emissive: '#ffffff', emissiveIntensity: 0.05, roughness: 0.6, side: THREE.DoubleSide }); inst(new THREE.PlaneGeometry(1.5, 1.1).translate(0, 1.75, 0), boardMat, boards, p => [p.x, p.y, p.z, p.ry, 1]);
  // (the arm of a lamp reaches towards -z in its own frame, like the ones in the city)
  inst(mergeSimple([new THREE.CylinderGeometry(0.08, 0.12, 7, 8).translate(0, 3.3, 0), new THREE.CylinderGeometry(0.05, 0.05, 1.8, 6).rotateX(Math.PI / 2).translate(0, 6.75, -0.9), new THREE.BoxGeometry(0.36, 0.14, 0.7).translate(0, 6.7, -1.9)]), std({ color: '#4a4550', roughness: 0.5, metalness: 0.5 }), lamps, p => [p.x, p.y, p.z, p.ry, 1]);
  const lens = std({ color: '#fff3da', emissive: '#ffd89a', emissiveIntensity: 0.1 }); inst(new THREE.BoxGeometry(0.3, 0.03, 0.55).translate(0, 6.62, -1.9), lens, lamps, p => [p.x, p.y, p.z, p.ry, 1], false);
  const halo = new THREE.BufferGeometry(), hp = [], v = new THREE.Vector3(); for (const l of lamps) { v.set(0, 6.6, -1.9).applyAxisAngle(Y, l.ry); hp.push(l.x + v.x, l.y + v.y, l.z + v.z); }

  // ---- the summit: a red gate looking over the city side, strings of lanterns, two vending machines, a stall ----
  const S = SUMMIT, H = PASS.H, box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (a, b, h, x, y, z, n = 12) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z);
  const glow = { value: 0.2 }, bright = std({ vertexColors: true, roughness: 0.6 });
  bright.onBeforeCompile = sh => { sh.uniforms.uLit = glow; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; uniform float uLit;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vGlow * uLit;'); };
  bright.customProgramCacheKey = () => 'summit';
  const parts = [], red = '#d23a2a', dark = '#2a2024';
  for (const s of [-1, 1]) parts.push([cyl(0.38, 0.46, 8.4, s * 4.2, 3.6, 0), red], [cyl(0.56, 0.6, 0.7, s * 4.2, 0.1, 0), dark]);
  parts.push([box(10.2, 0.55, 0.5, 0, 6.3, 0), red], [box(12.4, 0.7, 0.8, 0, 8.0, 0), red], [box(13.2, 0.32, 1.1, 0, 8.5, 0), dark], [box(1.0, 1.1, 0.4, 0, 7.15, 0), '#f2c23a', 0.5]);
  for (const g of parts) g[0].translate(M.torii.x, M.ground(M.torii.x, M.torii.z) + 0.6, M.torii.z);
  const wire = [], lan = [];
  for (const [a, b] of [[-0.9, 0.95], [-0.45, 1.5], [1.75, 3.2]]) for (let k = 0, prev = null; k <= 14; k++) { const f = k / 14, ax = S.x + Math.cos(a) * S.r, az = S.z + Math.sin(a) * S.r, bx = S.x + Math.cos(b) * S.r, bz = S.z + Math.sin(b) * S.r, q = [ax + (bx - ax) * f, H + 6.4 - 1.9 * Math.sin(Math.PI * f), az + (bz - az) * f]; if (prev) wire.push(...prev, ...q); prev = q; if (k === 0 || k === 14) parts.push([cyl(0.07, 0.09, 6.6, q[0], H + 3.2, q[2], 8), dark]); else lan.push(q); }
  for (const [i, q] of lan.entries()) parts.push([new THREE.SphereGeometry(0.3, 9, 6).scale(1, 1.1, 1).translate(q[0], q[1] - 0.4, q[2]), i % 3 ? '#ff4a2a' : '#ffb83a', 1.2]);
  // a noodle stall: counter, roof with a red cloth, warm light
  { const a = 1.95, sx = S.x + Math.cos(a) * (S.r + 3.6), sz = S.z + Math.sin(a) * (S.r + 3.6), turn = Math.atan2(-Math.cos(a), -Math.sin(a)), st = [[box(4, 1, 0.8, 0, 0.5, 0.9), '#8a5a36'], [box(4.2, 0.08, 1, 0, 1.04, 0.9), '#e8dcc4'], [box(4, 2.3, 0.12, 0, 1.15, -1), '#6d4a30'], [box(4.8, 0.14, 3, 0, 2.75, 0.1), '#3a2a26'], [box(4.7, 0.6, 0.06, 0, 2.4, 1.55), '#d8262c', 0.5], [box(3.6, 0.1, 0.2, 0, 2.6, 0.3), '#fff0cc', 2]];
    for (const s of [-1, 1]) st.push([box(0.12, 2.7, 0.12, s * 2, 1.35, 1.2), '#3a2a26'], [box(0.95, 1.85, 0.7, s * 3.4, 0.92, -0.2), s > 0 ? '#1f5fc8' : '#d8242c'], [box(0.8, 1.0, 0.03, s * 3.4, 1.2, 0.16), '#eaf6ff', 0.9]);
    for (const p of st) { p[0].rotateY(turn).translate(sx, H, sz); parts.push(p); } }
  { const g = paintParts(parts); g.computeBoundingSphere(); add(g, bright, true, true); }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)); group.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#1a1216' }))); }
  // light at night: halos round lamps and lanterns, and pools on the ground
  for (const q of lan) hp.push(q[0], q[1] - 0.4, q[2]); halo.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3));
  const haloMat = new THREE.PointsMaterial({ map: T.glow, color: '#ffc98a', size: 3, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), halos = new THREE.Points(halo, haloMat); group.add(halos);
  const poolMat = new THREE.MeshBasicMaterial({ map: T.glow, color: '#ffc98a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const pools = inst(new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2).translate(0, 0.5, -3.4), poolMat, lamps, p => [p.x, p.y, p.z, p.ry, 1], false); pools.receiveShadow = false; pools.renderOrder = 2;
  // the sign at the gate: this way to the mountain
  { const k = document.createElement('canvas'); k.width = 512; k.height = 160; const g = k.getContext('2d'); g.fillStyle = '#0f7a4a'; g.fillRect(0, 0, 512, 160); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(10, 10, 492, 140); g.fillStyle = '#fff'; g.font = 'italic 800 64px sans-serif'; g.textAlign = 'center'; g.fillText('MOUNTAIN PASS', 256, 82, 460); g.font = '700 36px sans-serif'; g.fillText(`SUMMIT ${(M.LENGTH / 1000).toFixed(1)} km`, 256, 130);
    const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; var signMat = std({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.1, roughness: 0.6 });
    const x = PASS.x0 + 9, m = add(new THREE.PlaneGeometry(9.6, 3).rotateY(-Math.PI / 2).translate(x, 6.6, 0), signMat, true); m.name = 'pass-sign'; add(mergeSimple([box(0.3, 8.4, 0.3, x + 0.2, 4.2, 7.6), box(0.3, 8.4, 0.3, x + 0.2, 4.2, -7.6), box(0.3, 0.3, 15.5, x + 0.2, 8.2, 0), box(0.1, 3.2, 9.8, x + 0.12, 6.6, 0)]), std({ color: '#5a5f66', roughness: 0.5, metalness: 0.5 }), true); }
  for (const o of [...group.children]) if (o.isLineSegments || (o.isMesh && !o.isInstancedMesh && o.material !== land && o.material !== signMat)) near.add(o);
  return {
    group,
    /** from the city only the hills, the trees and the sign are drawn */
    update(camera) { near.visible = camera.position.x > 215; },
    setNight(n) { nightRoad(quality, asphalt, n); glow.value = 0.1 + n * 1.7; refl.emissiveIntensity = 0.1 + n * 2.4; boardMat.emissiveIntensity = 0.05 + n * 0.55; signMat.emissiveIntensity = 0.1 + n * 0.5; lens.emissiveIntensity = 0.1 + n * 6; haloMat.opacity = n * 0.75; halos.visible = n > 0.01; poolMat.opacity = n * 0.55; pools.visible = n > 0.01; }
  };
}
