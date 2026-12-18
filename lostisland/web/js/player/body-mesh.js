// LOST ISLAND: the castaway's body, built in code as ONE smooth skinned mesh on a real skeleton.
//
// How it works:
//  1. The body is described as a "distance field": smooth shapes (rounded cones for limbs, ellipsoids for muscles,
//     skull, jaw, nose...) blended together with a soft union, so shoulders flow into arms and the neck into the head.
//  2. A surface is extracted from that field with "surface nets" (a simple, robust meshing method): one vertex per
//     little cube that the surface passes through, joined into quads. Normals come from the field itself (smooth).
//  3. Every vertex is tied to up to 4 bones with weights from how close it is to each bone's shapes, so joints bend
//     smoothly (skinning). Clothes are part of the same skin: a torn shirt and shorts sit a few millimetres proud of
//     the body with ragged edges, coloured per vertex.
//  4. Hair, eyes and eyebrows are small separate meshes that ride on the head bone.
import * as THREE from '../../vendor/three.module.js';
import { simplex } from '../core/noise.js';

// ---------- distance-field helpers ----------
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** rounded cone from a (radius r1) to b (radius r2); sz squashes the cross-section front-to-back */
function cone(px, py, pz, s) {
  const ax = s.a[0], ay = s.a[1], az = s.a[2];
  const bx = s.b[0] - ax, by = s.b[1] - ay, bz = s.b[2] - az;
  let qx = px - ax, qy = py - ay, qz = (pz - az) / (s.sz || 1);
  const bzz = bz / (s.sz || 1), L2 = bx * bx + by * by + bzz * bzz;
  let t = (qx * bx + qy * by + qz * bzz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const dx = qx - bx * t, dy = qy - by * t, dz = qz - bzz * t;
  return { d: Math.sqrt(dx * dx + dy * dy + dz * dz) - (s.r1 + (s.r2 - s.r1) * t), t };
}
function ell(px, py, pz, s) {
  const x = (px - s.c[0]) / s.r[0], y = (py - s.c[1]) / s.r[1], z = (pz - s.c[2]) / s.r[2];
  const k0 = Math.sqrt(x * x + y * y + z * z);
  const x1 = x / s.r[0], y1 = y / s.r[1], z1 = z / s.r[2], k1 = Math.sqrt(x1 * x1 + y1 * y1 + z1 * z1);
  return { d: k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(...s.r), t: 0 };
}
const evalPrim = (p, x, y, z) => (p.kind === 'cone' ? cone(x, y, z, p) : ell(x, y, z, p));

// ---------- surface nets ----------
function surfaceNets(field, min, max, h) {
  const nx = Math.ceil((max[0] - min[0]) / h), ny = Math.ceil((max[1] - min[1]) / h), nz = Math.ceil((max[2] - min[2]) / h);
  const sx = nx + 1, sy = ny + 1, sz = nz + 1;
  const vals = new Float32Array(sx * sy * sz);
  const at = (i, j, k) => i + sx * (j + sy * k);
  // speed-up: sample a coarse grid first; fine samples are only computed close to the surface
  const S = 4, cx = Math.ceil(nx / S) + 1, cy = Math.ceil(ny / S) + 1, cz = Math.ceil(nz / S) + 1, coarse = new Float32Array(cx * cy * cz);
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) coarse[i + cx * (j + cy * k)] = field(min[0] + i * S * h, min[1] + j * S * h, min[2] + k * S * h);
  const band = h * S * 1.9;
  for (let k = 0; k < sz; k++) for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) {
    const c = coarse[Math.round(i / S) + cx * (Math.round(j / S) + cy * Math.round(k / S))];
    vals[at(i, j, k)] = Math.abs(c) > band ? c : field(min[0] + i * h, min[1] + j * h, min[2] + k * h);
  }
  const cellVert = new Int32Array(nx * ny * nz).fill(-1), cell = (i, j, k) => i + nx * (j + ny * k);
  const pos = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { const o = corners[c]; v[c] = vals[at(i + o[0], j + o[1], k + o[2])]; if (v[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let cx = 0, cy = 0, cz = 0, n = 0;
    for (const [a, b] of edges) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]), oa = corners[a], ob = corners[b];
      cx += oa[0] + (ob[0] - oa[0]) * t; cy += oa[1] + (ob[1] - oa[1]) * t; cz += oa[2] + (ob[2] - oa[2]) * t; n++;
    }
    cellVert[cell(i, j, k)] = pos.length / 3;
    pos.push(min[0] + (i + cx / n) * h, min[1] + (j + cy / n) * h, min[2] + (k + cz / n) * h);
  }
  const idx = [];
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) {   // x edges
    const a = vals[at(i, j, k)] < 0, b = vals[at(i + 1, j, k)] < 0; if (a === b) continue;
    quad(cellVert[cell(i, j - 1, k - 1)], cellVert[cell(i, j, k - 1)], cellVert[cell(i, j, k)], cellVert[cell(i, j - 1, k)], b);
  }
  for (let k = 1; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 1; i < nx; i++) {   // y edges
    const a = vals[at(i, j, k)] < 0, b = vals[at(i, j + 1, k)] < 0; if (a === b) continue;
    quad(cellVert[cell(i - 1, j, k - 1)], cellVert[cell(i - 1, j, k)], cellVert[cell(i, j, k)], cellVert[cell(i, j, k - 1)], b);
  }
  for (let k = 0; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) {   // z edges
    const a = vals[at(i, j, k)] < 0, b = vals[at(i, j, k + 1)] < 0; if (a === b) continue;
    quad(cellVert[cell(i - 1, j - 1, k)], cellVert[cell(i, j - 1, k)], cellVert[cell(i, j, k)], cellVert[cell(i - 1, j, k)], b);
  }
  return { pos, idx };
}
/** smooth normals from the field's gradient */
function fieldNormals(field, pos) {
  const n = new Float32Array(pos.length), e = 0.002;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    let gx = field(x + e, y, z) - field(x - e, y, z), gy = field(x, y + e, z) - field(x, y - e, z), gz = field(x, y, z + e) - field(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1; n[i] = gx / l; n[i + 1] = gy / l; n[i + 2] = gz / l;
  }
  return n;
}
/** a little smoothing of vertex positions (removes the faint grid pattern of surface nets) */
function relax(pos, idx, passes, keep) {
  const nV = pos.length / 3, nb = Array.from({ length: nV }, () => new Set());
  for (let i = 0; i < idx.length; i += 3) { const a = idx[i], b = idx[i + 1], c = idx[i + 2]; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
  for (let p = 0; p < passes; p++) {
    const out = pos.slice();
    for (let v = 0; v < nV; v++) {
      if (!nb[v].size) continue;
      let x = 0, y = 0, z = 0;
      for (const w of nb[v]) { x += pos[w * 3]; y += pos[w * 3 + 1]; z += pos[w * 3 + 2]; }
      const k = nb[v].size;
      out[v * 3] = pos[v * 3] * keep + (x / k) * (1 - keep); out[v * 3 + 1] = pos[v * 3 + 1] * keep + (y / k) * (1 - keep); out[v * 3 + 2] = pos[v * 3 + 2] * keep + (z / k) * (1 - keep);
    }
    pos = out;
  }
  return pos;
}

const lin = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);

/**
 * Builds the skeleton and the skinned body. Returns the same joint names the animation code uses:
 * { root, body, hips, spine, chest, neck, head, arms: {-1|1: {shoulder, elbow, hand}}, legs: {-1|1: {hip, knee, ankle}} }
 */
export function buildBody(opts = {}) {
  const quality = opts.cell || 0.0125;   // size of the little cubes in metres (smaller = finer)
  const noise = simplex(4242);

  // ---------- the skeleton (rest pose: standing, arms down, facing +z) ----------
  const B = (name, parent, x, y, z) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); if (parent) parent.add(b); return b; };
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const hips = B('hips', null, 0, 0.93, 0); body.add(hips);
  const spine = B('spine', hips, 0, 0.1, 0);
  const chest = B('chest', spine, 0, 0.22, 0);
  const neck = B('neck', chest, 0, 0.28, 0);
  const head = B('head', neck, 0, 0.14, 0.01);
  const arms = {}, legs = {};
  for (const s of [-1, 1]) {
    const shoulder = B('shoulder' + s, chest, s * 0.2, 0.195, -0.005);
    const elbow = B('elbow' + s, shoulder, s * 0.014, -0.285, 0);
    const hand = B('hand' + s, elbow, s * 0.004, -0.27, 0.02);
    arms[s] = { shoulder, elbow, hand };
    const hip = B('hip' + s, hips, s * 0.1, -0.02, 0);
    const knee = B('knee' + s, hip, 0, -0.41, 0.01);
    const ankle = B('ankle' + s, knee, 0, -0.42, -0.02);
    legs[s] = { hip, knee, ankle };
  }
  const allBones = [hips, spine, chest, neck, head, ...[-1, 1].flatMap(s => [arms[s].shoulder, arms[s].elbow, arms[s].hand, legs[s].hip, legs[s].knee, legs[s].ankle])];
  // build in an "A-pose" (arms out, legs a little apart), as game artists do: hanging hands are then far enough from
  // the hips that the skin never fuses them. The animation brings the arms back down.
  for (const s of [-1, 1]) { arms[s].shoulder.rotation.z = s * 0.42; legs[s].hip.rotation.z = s * 0.07; }
  root.updateMatrixWorld(true);
  const W = b => { const v = new THREE.Vector3(); b.getWorldPosition(v); return [v.x, v.y, v.z]; };
  const bi = new Map(allBones.map((b, i) => [b, i]));

  // ---------- body shapes, each tied to a bone ----------
  const P = [];
  let grp = 'trunk';   // shapes blend smoothly only inside their group; arms and legs join the trunk at the shoulder / hip
  const C = (bone, a, b, r1, r2, extra = {}) => P.push({ kind: 'cone', bone: bi.get(bone), a, b, r1, r2, grp, ...extra });
  const E = (bone, c, r, extra = {}) => P.push({ kind: 'ell', bone: bi.get(bone), c, r, grp, ...extra });
  // torso
  E(hips, [0, 0.95, 0], [0.165, 0.115, 0.115], { zone: 'pelvis' });
  for (const s of [-1, 1]) E(hips, [s * 0.07, 0.9, -0.055], [0.085, 0.1, 0.075], { zone: 'pelvis' });   // seat
  C(spine, [0, 0.99, 0], [0, 1.22, 0.005], 0.133, 0.15, { sz: 0.76, zone: 'torso' });
  E(chest, [0, 1.32, 0.01], [0.18, 0.175, 0.118], { zone: 'torso' });
  for (const s of [-1, 1]) E(chest, [s * 0.072, 1.345, 0.05], [0.075, 0.055, 0.05], { zone: 'torso' });   // chest muscles (subtle)
  C(chest, [-0.175, 1.435, -0.012], [0.175, 1.435, -0.012], 0.066, 0.066, { zone: 'torso' });            // shoulder line
  for (const s of [-1, 1]) {
    E(chest, [s * 0.075, 1.34, -0.065], [0.082, 0.11, 0.048], { zone: 'torso' });                        // shoulder blades / back
    C(chest, [s * 0.15, 1.45, -0.02], [s * 0.035, 1.525, -0.02], 0.045, 0.04, { zone: 'torso' });       // trapezius up to the neck
  }
  // neck and head
  C(neck, [0, 1.47, -0.008], [0, 1.61, 0.012], 0.063, 0.055, { zone: 'neck' });
  const HC = [0, 1.712, 0.012];
  E(head, HC, [0.088, 0.112, 0.102], { zone: 'head' });                                                     // skull
  E(head, [0, 1.648, 0.042], [0.068, 0.048, 0.066], { zone: 'jaw' });                                       // jaw
  E(head, [0, 1.622, 0.082], [0.03, 0.022, 0.025], { zone: 'jaw' });                                        // chin
  for (const s of [-1, 1]) E(head, [s * 0.045, 1.69, 0.085], [0.028, 0.018, 0.02], { zone: 'cheek' });    // cheekbones
  E(head, [0, 1.738, 0.088], [0.068, 0.016, 0.022], { zone: 'brow' });                                      // brow ridge
  for (const s of [-1, 1]) {
    E(head, [s * 0.034, 1.7148, 0.0975], [0.0178, 0.0088, 0.0128], { zone: 'brow' });   // upper eyelid (covers the top of the eye)
    E(head, [s * 0.034, 1.7012, 0.097], [0.0162, 0.0055, 0.0112], { zone: 'cheek' });   // lower eyelid
    E(head, [s * 0.036, 1.668, 0.077], [0.03, 0.026, 0.024], { zone: 'cheek' });        // cheeks (mid-face volume)
  }
  C(head, [0, 1.722, 0.106], [0, 1.678, 0.124], 0.011, 0.017, { zone: 'nose' });                           // nose bridge and tip
  for (const s of [-1, 1]) E(head, [s * 0.012, 1.676, 0.114], [0.011, 0.009, 0.01], { zone: 'nose' });    // nostrils
  E(head, [0, 1.6555, 0.1], [0.023, 0.0062, 0.0105], { zone: 'lip' });                                      // upper lip
  E(head, [0, 1.6455, 0.0985], [0.021, 0.0068, 0.0112], { zone: 'lip' });                                    // lower lip
  for (const s of [-1, 1]) E(head, [s * 0.088, 1.705, 0.005], [0.012, 0.03, 0.02], { zone: 'ear' });     // ears
  // arms
  for (const s of [-1, 1]) {
    grp = 'arm' + s;
    const sh = W(arms[s].shoulder), el = W(arms[s].elbow), ha = W(arms[s].hand);
    // points along the arm (the arm is angled out in the A-pose, so muscles follow its direction)
    const along = (p, q, t, dx = 0, dy = 0, dz = 0) => [p[0] + (q[0] - p[0]) * t + dx, p[1] + (q[1] - p[1]) * t + dy, p[2] + (q[2] - p[2]) * t + dz];
    const dir = (() => { const d = [ha[0] - el[0], ha[1] - el[1], ha[2] - el[2]], l = Math.hypot(...d); return d.map(v => v / l); })();
    const down = (p, k, dz = 0) => [p[0] + dir[0] * k, p[1] + dir[1] * k, p[2] + dir[2] * k + dz];
    E(arms[s].shoulder, [sh[0] + s * 0.014, sh[1] - 0.012, sh[2]], [0.062, 0.068, 0.06], { zone: 'upperarm' });   // deltoid
    C(arms[s].shoulder, along(sh, el, 0.06), along(el, sh, 0.07), 0.052, 0.042, { zone: 'upperarm' });
    E(arms[s].shoulder, along(sh, el, 0.45, 0, 0, 0.018), [0.038, 0.07, 0.036], { zone: 'upperarm' });                  // biceps
    C(arms[s].elbow, el, down(ha, -0.06), 0.042, 0.03, { zone: 'forearm' });
    E(arms[s].elbow, along(el, ha, 0.25, 0, 0, 0.006), [0.042, 0.07, 0.038], { zone: 'forearm' });
    // hand: palm, fingers together, thumb (pointing on along the forearm)
    E(arms[s].hand, down(ha, -0.015, 0.004), [0.02, 0.046, 0.04], { zone: 'hand' });
    C(arms[s].hand, down(ha, 0.02, 0.01), down(ha, 0.075, 0.018), 0.019, 0.014, { sz: 1.8, zone: 'hand' });
    C(arms[s].hand, [ha[0] - s * 0.012, ha[1] + 0.02, ha[2] + 0.038], [ha[0] - s * 0.016 + dir[0] * 0.045, ha[1] - 0.025, ha[2] + 0.056], 0.012, 0.009, { zone: 'hand' });
  }
  // legs
  for (const s of [-1, 1]) {
    grp = 'leg' + s;
    const hp = W(legs[s].hip), kn = W(legs[s].knee), an = W(legs[s].ankle);
    C(legs[s].hip, [hp[0] + s * 0.005, hp[1] + 0.02, hp[2]], [kn[0], kn[1] + 0.03, kn[2]], 0.09, 0.058, { zone: 'thigh' });
    E(legs[s].hip, [hp[0] + s * 0.012, hp[1] - 0.17, hp[2] + 0.02], [0.07, 0.15, 0.07], { zone: 'thigh' });   // quads
    E(legs[s].knee, [kn[0], kn[1], kn[2] + 0.02], [0.05, 0.05, 0.048], { zone: 'knee' });
    C(legs[s].knee, [kn[0], kn[1] - 0.02, kn[2]], [an[0], an[1] + 0.03, an[2]], 0.052, 0.034, { zone: 'shin' });
    E(legs[s].knee, [kn[0], kn[1] - 0.13, kn[2] - 0.028], [0.048, 0.1, 0.048], { zone: 'shin' });             // calf
    // foot: heel to toes, flat underneath
    C(legs[s].ankle, [an[0], an[1] - 0.035, an[2] - 0.035], [an[0], an[1] - 0.05, an[2] + 0.13], 0.034, 0.03, { sz: 1.0, zone: 'foot' });
    E(legs[s].ankle, [an[0] - s * 0.008, an[1] - 0.045, an[2] + 0.11], [0.042, 0.022, 0.05], { zone: 'foot' });
  }

  // ---------- clothes: which parts are covered (with ragged, torn edges) ----------
  let ragA = 0, ragB = 0;   // torn-edge noise for the current point (computed once per point)
  const setRag = (x, y, z) => { ragA = noise(x * 40, z * 40 + y * 10) * 0.025; ragB = noise(x * 45 + 7, z * 45 + y * 12) * 0.03; };
  const shirtOn = (x, y, z, prim, t) => {
    const rag = ragA;
    if (prim.zone === 'torso') return y > 1.0 + rag;
    if (prim.zone === 'upperarm') return t < 0.42 + rag * 6 || y > 1.36 + rag;
    if (prim.zone === 'pelvis') return y > 1.005 + rag;
    return false;
  };
  const shortsOn = (x, y, z, prim, t) => {
    const rag = ragB;
    if (prim.zone === 'pelvis') return y < 1.03;
    if (prim.zone === 'thigh') return y > 0.6 + rag;
    if (prim.zone === 'torso') return y < 1.02;
    return false;
  };
  const CLOTH = 0.0075;   // how far the cloth stands proud of the skin
  // the field: soft union of every shape; cloth makes its shapes a little bigger
  const K = { torso: 0.05, pelvis: 0.05, neck: 0.03, head: 0.02, jaw: 0.02, cheek: 0.015, brow: 0.012, nose: 0.008, lip: 0.006, ear: 0.006, upperarm: 0.035, forearm: 0.03, hand: 0.012, thigh: 0.045, knee: 0.03, shin: 0.03, foot: 0.02 };
  const CLOTHZ = new Set(['torso', 'upperarm', 'pelvis', 'thigh']);
  const GROUPS = ['trunk', 'arm-1', 'arm1', 'leg-1', 'leg1'];
  const gd = {};
  const sat = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  function field(x, y, z, out) {
    setRag(x, y, z);
    for (const g of GROUPS) gd[g] = 1e9;
    let best = null, bestD = 1e9, bestT = 0;
    for (const p of P) {
      const r = evalPrim(p, x, y, z);
      let pd = r.d;
      if (CLOTHZ.has(p.zone) && (shirtOn(x, y, z, p, r.t) || shortsOn(x, y, z, p, r.t))) pd -= CLOTH;
      gd[p.grp] = gd[p.grp] === 1e9 ? pd : smin(gd[p.grp], pd, K[p.zone] || 0.03);
      if (pd < bestD) { bestD = pd; best = p; bestT = r.t; }
    }
    // arms melt into the trunk only around the shoulder, legs only around the hip; elsewhere they just touch
    let d = gd.trunk;
    const ka = 0.045 * sat((y - 1.24) / 0.12), kl = 0.05 * sat((y - 0.74) / 0.12);
    for (const g of ['arm-1', 'arm1']) d = ka > 0.002 ? smin(d, gd[g], ka) : Math.min(d, gd[g]);
    for (const g of ['leg-1', 'leg1']) d = kl > 0.002 ? smin(d, gd[g], kl) : Math.min(d, gd[g]);
    // eye sockets: small dents for the eyeballs to sit in
    for (const s of [-1, 1]) {
      const ex = x - s * 0.034, ey = y - 1.708, ez = z - 0.092, ed = Math.sqrt(ex * ex + ey * ey + ez * ez) - 0.0155;
      d = -smin(-d, ed, 0.008);
    }
    if (out) { out.prim = best; out.t = bestT; }
    return d;
  }
  const f = (x, y, z) => field(x, y, z);

  // ---------- mesh ----------
  const mesh0 = surfaceNets(f, [-0.52, -0.03, -0.2], [0.52, 1.86, 0.24], quality);   // wide enough for the A-pose arms
  let pos = relax(mesh0.pos, mesh0.idx, 2, 0.5);
  const nrm = fieldNormals(f, pos);
  const nV = pos.length / 3;

  // colours and bone weights per vertex
  const col = new Float32Array(nV * 3), skinIdx = new Uint16Array(nV * 4), skinW = new Float32Array(nV * 4);
  const SKIN = lin(0.76, 0.53, 0.38), SHIRT = lin(0.9, 0.87, 0.8), SHORTS = lin(0.45, 0.38, 0.27), LIP = lin(0.62, 0.36, 0.3), STUBBLE = lin(0.36, 0.28, 0.22);
  const info = {}, c = new THREE.Color();
  const boneD = new Float32Array(allBones.length);
  for (let v = 0; v < nV; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    field(x, y, z, info);
    const p = info.prim;
    // colour
    const grain = noise(x * 90, y * 90 + z * 50) * 0.5 + 0.5, dirt = Math.max(0, noise(x * 9 + 3, y * 9 - z * 4));
    if (shirtOn(x, y, z, p, info.t)) {
      c.copy(SHIRT).multiplyScalar(0.92 + grain * 0.1 - dirt * 0.18);
      const edge = Math.abs(y - 1.0) < 0.02 && p.zone !== 'upperarm' ? 0.85 : 1; c.multiplyScalar(edge);
    } else if (shortsOn(x, y, z, p, info.t)) {
      c.copy(SHORTS).multiplyScalar(0.9 + grain * 0.12 - dirt * 0.15);
    } else {
      c.copy(SKIN).multiplyScalar(0.95 + grain * 0.06);
      if (p.zone === 'lip') c.lerp(LIP, 0.75);
      if (p.zone === 'cheek' || p.zone === 'nose' || p.zone === 'ear' || p.zone === 'knee') c.lerp(lin(0.78, 0.5, 0.4), 0.15);
      // stubble on the jaw, chin and upper lip
      if (p.zone === 'lip' && Math.abs(y - 1.6505) < 0.0016) c.multiplyScalar(0.55);   // the line between the lips
      if ((p.zone === 'jaw' || (p.zone === 'head' && y < 1.665)) && z > -0.02) c.lerp(STUBBLE, 0.17 + grain * 0.08);
      if (p.zone === 'hand' && nrm[v * 3 + 2] < -0.2) c.multiplyScalar(1.08);   // lighter palms
    }
    col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
    // bone weights: each bone's nearest shape; nearer bones get much more weight. A vertex only listens to bones of
    // its own body part (plus the trunk right at the shoulder or hip), so a hand never sticks to the hip it hangs by.
    boneD.fill(1e9);
    const g = p.grp, nearJoint = (g.startsWith('arm') && y > 1.24) || (g.startsWith('leg') && y > 0.74);
    const trunkNearLimb = g === 'trunk' ? (y > 1.24 ? 'arm' : y > 0.74 && y < 1.02 ? 'leg' : null) : null;
    for (const q of P) {
      const ok = q.grp === g || (nearJoint && q.grp === 'trunk') || (trunkNearLimb && q.grp.startsWith(trunkNearLimb));
      if (!ok) continue;
      const r = evalPrim(q, x, y, z).d; if (r < boneD[q.bone]) boneD[q.bone] = r;
    }
    const order = [...boneD.keys()].sort((a, b) => boneD[a] - boneD[b]).slice(0, 4);
    const dMin = boneD[order[0]];
    let sum = 0;
    const w = order.map(b => { const k = Math.exp(-(boneD[b] - dMin) / 0.012); sum += k; return k; });
    order.forEach((b, i) => { skinIdx[v * 4 + i] = b; skinW[v * 4 + i] = w[i] / sum; });
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinW, 4));
  geo.setIndex(mesh0.idx);
  geo.computeBoundingSphere();

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0 });
  // soft skin: light that grazes the edges wraps a little (cheap "subsurface" look) and clothes stay matte
  mat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      float rim = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
      reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.18, 0.08, 0.05) * rim;`);
  };
  mat.customProgramCacheKey = () => 'castaway-skin';
  const skinned = new THREE.SkinnedMesh(geo, mat);
  skinned.castShadow = skinned.receiveShadow = true;
  skinned.frustumCulled = false;   // the bounding sphere is from the rest pose; poses can stretch past it
  root.add(skinned);
  const skeleton = new THREE.Skeleton(allBones);
  root.updateMatrixWorld(true);
  skinned.bind(skeleton);
  for (const s of [-1, 1]) { arms[s].shoulder.rotation.z = 0; legs[s].hip.rotation.z = 0; }   // back to standing

  // ---------- eyes, brows, hair (ride on the head bone) ----------
  const hw = W(head);
  const toHead = (x, y, z) => [x - hw[0], y - hw[1], z - hw[2]];
  const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.25 });
  const iris = new THREE.MeshStandardMaterial({ color: 0x3b2614, roughness: 0.3 });
  const pupil = new THREE.MeshStandardMaterial({ color: 0x050403, roughness: 0.2 });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x24170e, roughness: 0.9 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(...toHead(s * 0.034, 1.708, 0.0915)); head.add(eye);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 16, 12), eyeWhite); eye.add(ball);
    const ir = new THREE.Mesh(new THREE.CircleGeometry(0.0068, 16), iris); ir.position.z = 0.0113; eye.add(ir);
    const pu = new THREE.Mesh(new THREE.CircleGeometry(0.003, 12), pupil); pu.position.z = 0.01145; eye.add(pu);
    eye.rotation.y = s * 0.08;
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0045, 0.03, 3, 6), browMat);
    brow.position.set(...toHead(s * 0.036, 1.734, 0.104)); brow.rotation.set(0.25, 0, Math.PI / 2 - s * 0.1); head.add(brow);
  }
  // hair: a messy shell over the top and back of the skull, built the same way as the body
  const ss = (e0, e1, v) => { const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const hairField = (x, y, z) => {
    const sk = ell(x, y, z, { c: HC, r: [0.096, 0.122, 0.112] }).d;
    const tuft = noise(x * 30, z * 30 + y * 16) * 0.008 + noise(x * 90 + 5, y * 90) * 0.002;
    let d = Math.max(sk - 0.012 - tuft, -(sk + 0.004));          // a thick, uneven shell around the skull
    // hairline: high on the forehead, lower at the back of the neck, clear of the ears
    let yMin = 1.665 + (1.752 - 1.665) * ss(-0.04, 0.07, z);
    if (Math.abs(x) > 0.072 && z > -0.045) yMin = Math.max(yMin, 1.728);
    return Math.max(d, yMin - y);
  };
  const hm = surfaceNets(hairField, [-0.13, 1.6, -0.13], [0.13, 1.86, 0.15], 0.0065);
  const hpos = relax(hm.pos, hm.idx, 1, 0.55);
  const hgeo = new THREE.BufferGeometry();
  const hcol = new Float32Array(hpos.length);
  for (let i = 0; i < hpos.length; i += 3) {
    const g = 0.75 + (noise(hpos[i] * 200, hpos[i + 1] * 200 + hpos[i + 2] * 100) * 0.5 + 0.5) * 0.45;
    const hc = lin(0.17 * g, 0.11 * g, 0.07 * g); hcol[i] = hc.r; hcol[i + 1] = hc.g; hcol[i + 2] = hc.b;
    const o = toHead(hpos[i], hpos[i + 1], hpos[i + 2]); hpos[i] = o[0]; hpos[i + 1] = o[1]; hpos[i + 2] = o[2];
  }
  hgeo.setAttribute('position', new THREE.Float32BufferAttribute(hpos, 3));
  hgeo.setAttribute('color', new THREE.BufferAttribute(hcol, 3));
  hgeo.setIndex(hm.idx); hgeo.computeVertexNormals();
  const hair = new THREE.Mesh(hgeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide }));
  hair.castShadow = true;
  head.add(hair);

  return { root, body, hips, spine, chest, neck, head, arms, legs, skinned, stats: { vertices: nV, triangles: mesh0.idx.length / 3, hairTriangles: hm.idx.length / 3 } };
}
