// DRIFT CITY: the outskirts in 3D (from core/outskirts.js): grass, the ring highway with its markings and
// curved barriers, the link roads, and the harbour (concrete yard, container stacks, gantry cranes, warehouses,
// quay, sea and a moored cargo ship, floodlight masts). Merged meshes and instances, like the city.
import * as THREE from '../../vendor/three.module.js';
import { ROAD, LANE } from '../core/city.js';
import { RING, RING_LENGTH, RING_OUT, HARBOUR, ringPoint } from '../core/outskirts.js';
import { rng } from '../core/rng.js';
import { surface, nightRoad } from './materials.js';
import { mergeSimple } from './city3d.js';

/** a flat strip that follows the ring between two sideways offsets (off0 < off1), from s0 to s1 */
function ringStrip(pos, uv, off0, off1, s0, s1, y, step = 2, uScale = 8) {
  for (let s = s0; s < s1 - 1e-6; s += step) {
    const e = Math.min(s1, s + step);
    const a0 = ringPoint(s, off0), a1 = ringPoint(s, off1), b0 = ringPoint(e, off0), b1 = ringPoint(e, off1);
    // two triangles, facing up: (a0, b0, a1) and (a1, b0, b1) with the ring running anticlockwise
    for (const [p, u, v] of [[a0, off0, s], [a1, off1, s], [b0, off0, e], [a1, off1, s], [b1, off1, e], [b0, off0, e]]) {
      pos.push(p.x, y, p.z); uv.push(u / uScale, v / uScale);
    }
  }
}
function flatGeometry(pos, uv) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const n = new Float32Array(pos.length); for (let i = 1; i < n.length; i += 3) n[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  // make sure the triangles face up (flip any that came out facing down)
  const p = g.attributes.position.array;
  for (let i = 0; i < p.length; i += 9) {
    const ux = p[i + 3] - p[i], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vz = p[i + 8] - p[i + 2];
    if (uz * vx - ux * vz < 0) {   // y of (u x v) negative: swap the last two corners
      for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; }
      const q = g.attributes.uv.array, j = (i / 3) * 2; let t = q[j + 2]; q[j + 2] = q[j + 4]; q[j + 4] = t; t = q[j + 3]; q[j + 3] = q[j + 5]; q[j + 5] = t;
    }
  }
  g.computeBoundingSphere();
  return g;
}

export function buildOutskirts(scene, world, T, quality) {
  const out = world.out, rand = rng(17);
  const group = new THREE.Group(); group.name = 'outskirts'; scene.add(group);
  const shadows = quality >= 1;
  const std = o => surface(quality, o);
  const add = (geo, mat, cast = false, receive = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast && shadows; m.receiveShadow = receive && shadows; m.matrixAutoUpdate = false; m.updateMatrix(); group.add(m); return m; };
  const tex = (t, rx, ry) => { const c = t.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; };

  // ---- grass everywhere outside the city ----
  const grassMat = std({ map: tex(T.grass, 700, (1800 - HARBOUR.quay) / 5), roughness: 1, color: '#c8d8b0' });
  // (it stops at the quay line: south of it is the sea, lower down)
  const north = 1800, south = HARBOUR.quay - 2.6;
  add(new THREE.PlaneGeometry(3500, north - south, 24, 16).rotateX(-Math.PI / 2).translate(0, -0.03, (north + south) / 2), grassMat, false, true);

  // ---- the ring highway (asphalt strip) and its markings ----
  const asphalt = std({ map: tex(T.asphalt, 1, 1), roughnessMap: tex(T.asphaltRough, 1, 1), roughness: 1 });
  if (T.asphaltNormal && quality >= 1) { asphalt.normalMap = tex(T.asphaltNormal, 1, 1); asphalt.normalScale.set(0.7, 0.7); }
  asphalt.userData.wet = 1;
  { const pos = [], uv = []; ringStrip(pos, uv, -RING.W / 2, RING.W / 2, 0, RING_LENGTH, 0.004); add(flatGeometry(pos, uv), asphalt); }
  // a gravel shoulder strip on both sides
  { const pos = [], uv = []; ringStrip(pos, uv, -RING.W / 2 - 1.2, -RING.W / 2, 0, RING_LENGTH, 0.002, 4, 4); ringStrip(pos, uv, RING.W / 2, RING.W / 2 + 2.2, 0, RING_LENGTH, 0.002, 4, 4); add(flatGeometry(pos, uv), std({ map: tex(T.concrete, 1, 1), roughness: 1, color: '#b8b2a6' })); }
  const white = [], whiteUv = [], yellow = [], yellowUv = [];
  const Y = 0.014;
  ringStrip(yellow, yellowUv, -0.25, -0.13, 0, RING_LENGTH, Y); ringStrip(yellow, yellowUv, 0.13, 0.25, 0, RING_LENGTH, Y);
  for (const o of [-RING.W / 2 + 0.45, RING.W / 2 - 0.45]) ringStrip(white, whiteUv, o - 0.08, o + 0.08, 0, RING_LENGTH, Y);
  for (const o of [-LANE, -2 * LANE, LANE, 2 * LANE]) for (let s = 0; s < RING_LENGTH - 4; s += 12) ringStrip(white, whiteUv, o - 0.07, o + 0.07, s, s + 4, Y, 4);
  const markMat = c => std({ color: c, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  add(flatGeometry(white, whiteUv), markMat('#ecebe6'));
  add(flatGeometry(yellow, yellowUv), markMat('#e2b33a'));

  // ---- link roads (asphalt with a centre line and lane dashes) ----
  {
    const pos = [], uv = [], mw = [], mwu = [], my = [], myu = [];
    const quad = (P, U, x0, z0, x1, z1, y) => { P.push(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0); U.push(x0 / 8, z1 / 8, x1 / 8, z1 / 8, x1 / 8, z0 / 8, x0 / 8, z1 / 8, x1 / 8, z0 / 8, x0 / 8, z0 / 8); };
    for (const l of out.links) {
      quad(pos, uv, l.x0, l.z0, l.x1, l.z1, 0.003);
      const along0 = l.axis === 'z' ? l.z0 : l.x0, along1 = l.axis === 'z' ? l.z1 : l.x1;
      const S = (P, U, a0, a1, t0, t1) => l.axis === 'z' ? quad(P, U, l.c + a0, t0, l.c + a1, t1, Y) : quad(P, U, t0, l.c + a0, t1, l.c + a1, Y);
      S(my, myu, -0.22, -0.1, along0 + 2, along1 - 2); S(my, myu, 0.1, 0.22, along0 + 2, along1 - 2);
      for (const o of [-LANE, LANE]) for (let t = along0 + 4; t < along1 - 6; t += 9) S(mw, mwu, o - 0.06, o + 0.06, t, t + 3);
      for (const o of [-(ROAD / 2 - 0.5), ROAD / 2 - 0.5]) S(mw, mwu, o - 0.06, o + 0.06, along0 + 2, along1 - 2);
    }
    add(flatGeometry(pos, uv), asphalt);
    add(flatGeometry(mw, mwu), markMat('#ecebe6'));
    add(flatGeometry(my, myu), markMat('#e2b33a'));
  }

  // ---- the ring's outer barrier: straight concrete walls and curved ones round the corners ----
  {
    const pos = [], nor = [], uv = [];
    const H = 1.1, Tk = 0.8;
    const wallQuad = (a, b, c, d, n, len, h) => { for (const [p, u, v] of [[a, 0, 0], [b, len, 0], [c, len, h], [a, 0, 0], [c, len, h], [d, 0, h]]) { pos.push(...p); nor.push(...n); uv.push(u / 2, v / 2); } };
    const segment = (x0, z0, x1, z1) => {   // a wall of thickness Tk centred on the line
      const len = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / len, dz = (z1 - z0) / len, nx = -dz * Tk / 2, nz = dx * Tk / 2;
      const A = [x0 + nx, 0, z0 + nz], B = [x1 + nx, 0, z1 + nz], A2 = [x0 - nx, 0, z0 - nz], B2 = [x1 - nx, 0, z1 - nz];
      const up = p => [p[0], H, p[2]];
      wallQuad(A2, B2, up(B2), up(A2), [dz, 0, -dx], len, H);
      wallQuad(B, A, up(A), up(B), [-dz, 0, dx], len, H);
      wallQuad(up(A2), up(B2), up(B), up(A), [0, 1, 0], len, Tk);
    };
    for (const k of world.colliders) if (k.kind === 'barrier' && k.r === undefined) {
      if (k.x1 - k.x0 > k.z1 - k.z0) segment(k.x0, (k.z0 + k.z1) / 2, k.x1, (k.z0 + k.z1) / 2); else segment((k.x0 + k.x1) / 2, k.z0, (k.x0 + k.x1) / 2, k.z1);
    }
    for (const arc of out.barrierArcs) for (let i = 0; i < arc.length - 1; i++) segment(arc[i][0], arc[i][1], arc[i + 1][0], arc[i + 1][1]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const m = std({ map: tex(T.concrete, 1, 1), roughness: 0.9, side: THREE.DoubleSide });
    add(g, m, true, true);
    // red and white chevron boards on the outside of each curve (you can see where the curve goes at night too)
    const chev = [];
    for (const arc of out.barrierArcs) for (let i = 2; i < arc.length - 2; i += 6) {
      const [x, z] = arc[i], [x2, z2] = arc[i + 1];
      const yaw = Math.atan2(x2 - x, z2 - z);
      chev.push({ x, z, yaw });
    }
    const chevTex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const q = c.getContext('2d'); q.fillStyle = '#c8231c'; q.fillRect(0, 0, 128, 64); q.fillStyle = '#ffffff'; for (const x of [10, 55]) { q.beginPath(); q.moveTo(x, 8); q.lineTo(x + 30, 32); q.lineTo(x, 56); q.lineTo(x + 18, 56); q.lineTo(x + 48, 32); q.lineTo(x + 18, 8); q.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const board = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.6, 0.8).translate(0, 1.65, 0), std({ map: chevTex, roughness: 0.5, emissive: '#ffffff', emissiveMap: chevTex, emissiveIntensity: 0.05, side: THREE.DoubleSide }), chev.length);
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), Yv = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    chev.forEach((c, i) => board.setMatrixAt(i, m4.compose(new THREE.Vector3(c.x, 0, c.z), q4.setFromAxisAngle(Yv, c.yaw + Math.PI / 2), one)));
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 6).translate(0, 1.4, 0), std({ color: '#555', roughness: 0.6 }), chev.length);
    chev.forEach((c, i) => posts.setMatrixAt(i, m4.compose(new THREE.Vector3(c.x, 0, c.z), q4.identity(), one)));
    group.add(board, posts);
    var chevrons = board.material;
  }

  // ---- the harbour ----
  const H = HARBOUR;
  const conc = std({ map: tex(T.paving, (H.x1 - H.x0) / 16, (H.z1 - H.z0) / 16), roughness: 0.95, color: '#c9c4ba' });
  conc.userData.wet = 0.45;
  add(new THREE.PlaneGeometry(H.x1 - H.x0, H.z1 - H.z0).rotateX(-Math.PI / 2).translate((H.x0 + H.x1) / 2, 0.003, (H.z0 + H.z1) / 2), conc);
  // the gate road across the ring verge into the yard
  add(new THREE.PlaneGeometry(2 * H.gate, 4).rotateX(-Math.PI / 2).translate(0, 0.0035, -RING_OUT - 1.5), conc);
  // yellow parking/lane lines in the yard
  {
    const P = [], U = [];
    const q = (x0, z0, x1, z1) => { P.push(x0, Y, z1, x1, Y, z1, x1, Y, z0, x0, Y, z1, x1, Y, z0, x0, Y, z0); U.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); };
    for (let x = -50; x <= 60; x += 10) q(x - 0.08, -455, x + 0.08, -440);
    q(-60, -330.1, 250, -329.9); q(-250, -459.1, 250, -458.9);
    add(flatGeometry(P, U), markMat('#e8b52a'));
  }
  // side walls and the quay edge
  {
    const wall = std({ map: tex(T.concrete, 40, 1), roughness: 0.9 });
    add(new THREE.BoxGeometry(1, 2.2, H.z1 - H.z0).translate(H.x0 - 0.5, 1.1, (H.z0 + H.z1) / 2), wall, true);
    add(new THREE.BoxGeometry(1, 2.2, H.z1 - H.z0).translate(H.x1 + 0.5, 1.1, (H.z0 + H.z1) / 2), wall, true);
    add(new THREE.BoxGeometry(H.x1 - H.x0 + 2, 0.5, 0.8).translate(0, 0.25, H.z0 - 0.8), std({ color: '#e0c23a', roughness: 0.6 }), true);   // the painted quay kerb
    add(new THREE.BoxGeometry(H.x1 - H.x0 + 40, 4, 3).translate(0, -2, H.z0 - 2.7), std({ map: tex(T.concrete, 40, 1), roughness: 0.9, color: '#8a867e' }));   // the quay face
  }
  // the sea: a dark, glossy plane that reflects the sky
  const seaMat = std({ color: '#1d4458', roughness: 0.12, metalness: 0.2, envMapIntensity: 1.3 });
  const sea = add(new THREE.PlaneGeometry(3500, 1400).rotateX(-Math.PI / 2).translate(0, -1.6, H.z0 - 700), seaMat);
  sea.receiveShadow = false;
  // containers: one instanced box with a corrugated texture, coloured per container
  {
    const geo = new THREE.BoxGeometry(12.2, 2.59, 2.44).translate(0, 1.3, 0);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i));
    const mat = std({ map: tex(T.metal, 1, 1), roughness: 0.6, metalness: 0.4 });
    mat.map.wrapS = mat.map.wrapT = THREE.RepeatWrapping;
    const im = new THREE.InstancedMesh(geo, mat, out.containers.length);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    out.containers.forEach((c, i) => { im.setMatrixAt(i, m4.makeTranslation(c.x, c.y, c.z)); im.setColorAt(i, col.set(c.color)); });
    im.castShadow = shadows; im.receiveShadow = shadows; group.add(im);
  }
  // warehouses: corrugated walls, a shallow roof, big doors
  const doorMat = std({ color: '#d2a028', roughness: 0.6, metalness: 0.4 });
  for (const s of out.sheds) {
    const w = s.x1 - s.x0, d = s.z1 - s.z0;
    const body = new THREE.BoxGeometry(w, s.h, d).translate((s.x0 + s.x1) / 2, s.h / 2, (s.z0 + s.z1) / 2);
    const uv = body.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 6, uv.getY(i) * s.h / 6);
    add(body, std({ map: tex(T.metal, 1, 1), color: '#9fb2bf', roughness: 0.55, metalness: 0.5 }), true, true);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(d * 0.75, d * 0.75, w, 24, 1, false, -0.6, 1.2).rotateZ(Math.PI / 2).rotateY(0), std({ color: '#7f8a90', roughness: 0.5, metalness: 0.5 }));
    roof.rotation.x = 0; roof.position.set((s.x0 + s.x1) / 2, s.h - d * 0.75 * Math.cos(0.6) + 0.1, (s.z0 + s.z1) / 2);
    roof.castShadow = shadows; group.add(roof);
    add(mergeSimple([0, 1, 2].map(k => new THREE.PlaneGeometry(7, 8).translate(s.x0 + 12 + k * (w - 24) / 2, 4, s.z1 + 0.02))), doorMat);
  }
  // gantry cranes: four legs, cross beams, the boom reaching out over the water, a cab, cables and a container
  // on the hook. All four cranes are merged into two meshes (yellow steel, dark parts) to keep draws low.
  {
    const yel = [], dk = [], blue = [];
    const box = (list, w, h, d, x, y, z) => list.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
    for (const c of out.cranes) {
      const X = c.x, Z = c.z;
      for (const lx of [-1, 1]) for (const lz of [-1, 1]) box(yel, 1.2, 30, 1.2, X + lx * c.w / 2, 15, Z + lz * c.d / 2);
      for (const lz of [-1, 1]) box(yel, c.w + 1.2, 1.6, 1.4, X, 30, Z + lz * c.d / 2);
      for (const lx of [-1, 1]) { box(yel, 1.4, 1.6, c.d, X + lx * c.w / 2, 30, Z); box(yel, 1.2, 1.2, c.d, X + lx * c.w / 2, 4, Z); }
      box(yel, 2.2, 2.4, 70, X - c.w / 2 + 2, 33, Z - 18); box(yel, 2.2, 2.4, 70, X + c.w / 2 - 2, 33, Z - 18);
      box(yel, c.w, 1, 1.4, X, 33, Z - 50);
      box(dk, 4, 3.5, 4, X, 30, Z - 8);
      for (const lx of [-1, 1]) dk.push(new THREE.CylinderGeometry(0.05, 0.05, 20, 4).translate(X + lx * 1.2, 22, Z - 10));
      box(blue, 12.2, 2.6, 2.44, X, 12, Z - 10);
    }
    add(mergeSimple(yel), std({ color: '#e2ac22', roughness: 0.5, metalness: 0.4 }), true, true);
    add(mergeSimple(dk), std({ color: '#2f3134', roughness: 0.6 }), true, true);
    add(mergeSimple(blue), std({ color: '#2a6aa0', roughness: 0.6, metalness: 0.3 }), true, true);
  }
  // a cargo ship moored off the quay: hull, white superstructure, containers on deck
  {
    const g = new THREE.Group(); g.position.set(40, -1.6, H.z0 - 32);
    const hullShape = new THREE.Shape(); hullShape.moveTo(-95, 0); hullShape.lineTo(85, 0); hullShape.quadraticCurveTo(105, 0, 112, 12); hullShape.lineTo(-100, 12); hullShape.lineTo(-95, 0);
    const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(hullShape, { depth: 30, bevelEnabled: false }).translate(0, -3, -15), std({ color: '#7a1f1f', roughness: 0.6, metalness: 0.3 }));
    g.add(hull);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(205, 0.6, 30).translate(4, 9.3, 0), std({ color: '#3d4a52', roughness: 0.8 })); g.add(deck);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(14, 16, 26).translate(-82, 17, 0), std({ color: '#ecebe6', roughness: 0.6 })); g.add(bridge);
    const win = new THREE.Mesh(new THREE.BoxGeometry(14.2, 1.6, 26.2).translate(-82, 22, 0), std({ color: '#1d2a33', roughness: 0.1, metalness: 0.6 })); g.add(win);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3, 9, 16).translate(-90, 28, 0), std({ color: '#c8231c', roughness: 0.5 })); g.add(funnel);
    const ci = new THREE.InstancedMesh(new THREE.BoxGeometry(12.2, 2.59, 2.44), std({ map: tex(T.metal, 6, 1), roughness: 0.6, metalness: 0.4 }), 220);
    const m4 = new THREE.Matrix4(), col = new THREE.Color(), COL = ['#b3342b', '#1f5f9e', '#2f7d4a', '#d08a1f', '#6c6f74', '#2a8a8a', '#c9c2b0'];
    let n = 0;
    for (let i = 0; i < 11 && n < 220; i++) for (let j = 0; j < 10 && n < 220; j++) for (let k = 0; k < 2 && n < 220; k++) {
      if (rand() < 0.2) continue;
      ci.setMatrixAt(n, m4.makeTranslation(-64 + i * 13.2, 11 + k * 2.6, -11.5 + j * 2.55)); ci.setColorAt(n, col.set(COL[(rand() * COL.length) | 0])); n++;
    }
    ci.count = n; g.add(ci);
    g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = shadows; } });
    group.add(g);
  }
  // bollards and floodlight masts
  const m4 = new THREE.Matrix4();
  const bol = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.35, 0.7, 10).translate(0, 0.35, 0), std({ color: '#2b2d30', roughness: 0.5, metalness: 0.5 }), out.bollards.length);
  out.bollards.forEach((b, i) => bol.setMatrixAt(i, m4.makeTranslation(b.x, 0, b.z))); bol.castShadow = shadows; group.add(bol);
  const mastGeo = mergeSimple([new THREE.CylinderGeometry(0.25, 0.4, 24, 10).translate(0, 12, 0), new THREE.BoxGeometry(4, 0.4, 0.4).translate(0, 24, 0)]);
  const masts = new THREE.InstancedMesh(mastGeo, std({ color: '#8a8f94', roughness: 0.4, metalness: 0.7 }), out.masts.length);
  out.masts.forEach((p, i) => masts.setMatrixAt(i, m4.makeTranslation(p.x, 0, p.z))); masts.castShadow = shadows; group.add(masts);
  const lampMat = std({ color: '#fff4dc', emissive: '#ffe6b0', emissiveIntensity: 0.1, roughness: 0.2 });
  const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(3.6, 0.3, 0.6).translate(0, 23.6, 0.3), lampMat, out.masts.length);
  out.masts.forEach((p, i) => heads.setMatrixAt(i, m4.makeTranslation(p.x, 0, p.z))); group.add(heads);
  const poolMat = new THREE.MeshBasicMaterial({ map: T.glow, color: '#ffd9a0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(46, 46).rotateX(-Math.PI / 2).translate(0, 0.03, 0), poolMat, out.masts.length);
  out.masts.forEach((p, i) => pools.setMatrixAt(i, m4.makeTranslation(p.x, 0, p.z))); pools.renderOrder = 2; group.add(pools);

  // ---- the Ferris wheel: A-frame legs, rim, spokes, gondolas and 96 coloured lights that chase round the rim ----
  const F = out.ferris, wheel = new THREE.Group();
  {
    const steel = std({ color: '#d8dde4', roughness: 0.35, metalness: 0.8 });
    const legs = [];
    for (const fz of [-4, 4]) for (const fx of [-14, 14]) {
      const a = new THREE.Vector3(F.x + fx, 0, F.z + fz), b = new THREE.Vector3(F.x, F.hub, F.z + fz * 0.6);
      const len = a.distanceTo(b), g = new THREE.CylinderGeometry(0.35, 0.5, len, 8);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
      g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); legs.push(g);
    }
    legs.push(new THREE.CylinderGeometry(0.8, 0.8, 7, 12).rotateX(Math.PI / 2).translate(F.x, F.hub, F.z));
    legs.push(new THREE.BoxGeometry(10, 2, 6).translate(F.x, 1, F.z));
    add(mergeSimple(legs), steel, true, true);
    wheel.position.set(F.x, F.hub, F.z);
    const parts = [];
    for (const dz of [-1.6, 1.6]) parts.push(new THREE.TorusGeometry(F.r, 0.28, 6, 72).translate(0, 0, dz));
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; for (const dz of [-1.6, 1.6]) parts.push(new THREE.CylinderGeometry(0.1, 0.1, F.r, 4).translate(0, F.r / 2, dz).rotateZ(a)); }
    const rimMesh = new THREE.Mesh(mergeSimple(parts), steel); rimMesh.castShadow = shadows; wheel.add(rimMesh);
    const gond = [];
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; gond.push(new THREE.BoxGeometry(2.2, 2.4, 2.6).translate(Math.cos(a) * F.r, Math.sin(a) * F.r - 1.6, 0)); }
    const gondMesh = new THREE.Mesh(mergeSimple(gond), std({ color: '#ff3fa4', roughness: 0.4, metalness: 0.3, emissive: '#ff3fa4', emissiveIntensity: 0.05 }));
    wheel.add(gondMesh); wheel.userData.gond = gondMesh;
    const lp = [], lc = [];
    for (let k = 0; k < 96; k++) { const a = k / 96 * Math.PI * 2; for (const dz of [-1.9, 1.9]) { lp.push(Math.cos(a) * (F.r + 0.4), Math.sin(a) * (F.r + 0.4), dz); lc.push(1, 1, 1); } }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3).setUsage(THREE.DynamicDrawUsage));
    const lights = new THREE.Points(lg, new THREE.PointsMaterial({ map: T.glow, size: 2.2, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    wheel.add(lights); wheel.userData.lights = lights;
    group.add(wheel);
  }
  const wheelCol = new THREE.Color();
  let wheelNight = 0;

  // ---- the elevated expressway: deck, side walls, pillars, lamps and streams of traffic lights ----
  const V = out.viaduct, traffic = [];
  {
    const concV = std({ map: tex(T.concrete, 1, 1), roughness: 0.85, color: '#b8b4ad' });
    const parts = [new THREE.BoxGeometry(V.x1 - V.x0, 1.3, V.w).translate((V.x0 + V.x1) / 2, V.y, V.z)];
    for (const dz of [-V.w / 2 + 0.25, V.w / 2 - 0.25]) parts.push(new THREE.BoxGeometry(V.x1 - V.x0, 0.55, 0.5).translate((V.x0 + V.x1) / 2, V.y + 0.92, V.z + dz));
    for (const x of V.pillars) { parts.push(new THREE.CylinderGeometry(0.9, 1.1, V.y, 14).translate(x, V.y / 2, V.z)); parts.push(new THREE.BoxGeometry(2.4, 1.2, V.w - 2).translate(x, V.y - 1.1, V.z)); }
    add(mergeSimple(parts), concV, true, true);
    // a strip of light along each side wall
    // light strips along the outer faces of the deck (seen from the streets below) and lamps under it
    const sp = [-1, 1].map(s2 => new THREE.BoxGeometry(V.x1 - V.x0, 0.12, 0.06).translate((V.x0 + V.x1) / 2, V.y - 0.2, V.z + s2 * (V.w / 2 + 0.04)));
    for (const x of V.pillars) sp.push(new THREE.BoxGeometry(1.2, 0.08, 0.6).translate(x + 16, V.y - 0.7, V.z));
    const strip = new THREE.Mesh(mergeSimple(sp), new THREE.MeshBasicMaterial({ color: '#ffb06a', toneMapped: false }));
    group.add(strip); traffic.strip = strip;
    // traffic: white headlights going one way, red tail lights the other, in two lanes each
    const n = 90, tp = [], tc = [];
    for (let i = 0; i < n * 2; i++) { tp.push(0, V.y + 1.2, V.z); tc.push(1, 1, 1); }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3).setUsage(THREE.DynamicDrawUsage)); tg.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3));
    const cars = [];
    for (let i = 0; i < n; i++) cars.push({ x: V.x0 + Math.random() * (V.x1 - V.x0), dir: i % 2 ? 1 : -1, lane: (i % 4 < 2 ? 1 : 2), v: 18 + Math.random() * 12 });
    const col = tg.attributes.color;
    cars.forEach((c, i) => { const w = c.dir > 0 ? [2.6, 2.4, 2.0] : [2.6, 0.15, 0.1]; for (const k of [0, 1]) col.setXYZ(i * 2 + k, ...w); });
    const tm = new THREE.PointsMaterial({ map: T.glow, size: 1.3, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const pts = new THREE.Points(tg, tm); pts.frustumCulled = false; group.add(pts);
    Object.assign(traffic, { cars, pts, tm });
  }

  // ---- far hills (scenery beyond the skyline; not reachable) ----
  {
    const pos = [], g2 = [];
    for (let k = 0; k < 26; k++) {
      const a = Math.PI * 0.08 + (k / 26) * Math.PI * 0.84 + rand() * 0.05;   // north half only (the sea is south)
      const r = 900 + rand() * 300, s = 160 + rand() * 180, h = 60 + rand() * 120;
      if (Math.cos(a) * r - s < 1100 && Math.sin(a) * r - s < 400) continue;   // (the mountain pass stands here)
      const hill = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      hill.scale(s, h, s * 0.8); hill.translate(Math.cos(a) * r, -5, Math.sin(a) * r);
      g2.push(hill);
    }
    const hills = mergeSimple(g2);
    add(hills, std({ color: '#6f8a5c', roughness: 1 }), false, false);
    void pos;
  }

  return {
    group,
    /** turns the Ferris wheel and runs its chasing lights */
    update(time, dt = 0.016) {
      wheel.rotation.z = -time * 0.05;
      // expressway traffic: each car is a pair of lights moving along its lane, wrapping round at the ends
      const P = traffic.pts.geometry.attributes.position;
      traffic.cars.forEach((c, i) => {
        c.x += c.dir * c.v * dt;
        if (c.x > V.x1) c.x = V.x0; else if (c.x < V.x0) c.x = V.x1;
        const z = V.z + (c.dir > 0 ? 1 : -1) * (c.lane * 3.2 - 1.4);
        P.setXYZ(i * 2, c.x, V.y + 1.0, z - 0.7); P.setXYZ(i * 2 + 1, c.x, V.y + 1.0, z + 0.7);
      });
      P.needsUpdate = true;
      const L = wheel.userData.lights, c = L.geometry.attributes.color;
      const k = 0.35 + wheelNight * 2.4;
      for (let i = 0; i < 96; i++) {
        wheelCol.setHSL(((i / 96) + time * 0.08) % 1, 1, 0.55).multiplyScalar(k);
        c.setXYZ(i * 2, wheelCol.r, wheelCol.g, wheelCol.b); c.setXYZ(i * 2 + 1, wheelCol.r, wheelCol.g, wheelCol.b);
      }
      c.needsUpdate = true;
    },
    setNight(n) {
      traffic.tm.opacity = 0.25 + n * 0.75; traffic.strip.material.color.set('#ff9a5a').multiplyScalar(0.4 + n * 2.2);
      nightRoad(quality, asphalt, n); wheelNight = n; wheel.userData.gond.material.emissiveIntensity = 0.05 + n * 0.9;
      lampMat.emissiveIntensity = 0.1 + n * 6;
      poolMat.opacity = n * 0.5; pools.visible = n > 0.01;
      chevrons.emissiveIntensity = 0.05 + n * 0.35;
    }
  };
}

