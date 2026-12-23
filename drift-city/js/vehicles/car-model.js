// DRIFT CITY: the 3D car, built in code (no downloaded model): a sleek two-door coupe.
// - the body is "lofted": cross-sections along the car's length (sill, door, shoulder, glass, roof) joined into
//   one smooth surface, with real wheel arches cut where the wheels are
// - tinted glass, clear-coat metallic paint, black trim, grille, headlights, tail lights that light up when
//   braking (white when reversing), mirrors, door lines and handles, spoiler, exhausts, number plates
// - wheels: tyres with a rounded tread, five-spoke rims, brake discs and red callipers; front wheels steer
// - a cockpit for the inside view: dashboard with working speed and rev gauges, steering wheel that turns,
//   seats, centre console, gear lever, pillars and roof lining
// Car frame: forward +z, left +x, up +y, origin on the ground under the centre of gravity.
import * as THREE from '../../vendor/three.module.js';
import { toCreasedNormals } from '../../vendor/addons/BufferGeometryUtils.js';

/**
 * Merges every mesh inside `group` (except those inside a `skip` object) into one mesh per material, keeping
 * how they look. A car built from ~140 small parts becomes ~30 draws: much faster on phones.
 */
function flatten(group, skip = []) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map(), victims = [];
  group.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material) || o === group) return;
    for (let a = o; a && a !== group; a = a.parent) if (skip.includes(a)) return;
    const key = o.material.uuid + (o.castShadow ? 's' : '');
    if (!buckets.has(key)) buckets.set(key, { mat: o.material, cast: o.castShadow, geos: [] });
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    buckets.get(key).geos.push(g); victims.push(o);
  });
  for (const o of victims) o.parent.remove(o);
  for (const { mat, cast, geos } of buckets.values()) {
    let n = 0; for (const g of geos) n += g.attributes.position.count;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2);
    let at = 0;
    for (const g of geos) { const c = g.attributes.position.count; P.set(g.attributes.position.array, at * 3); N.set(g.attributes.normal.array, at * 3); U.set(g.attributes.uv.array, at * 2); at += c; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true;
    group.add(m);
  }
}

const smooth = (a, b, t) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const lerp = (a, b, t) => a + (b - a) * t;

/** the body's shape along its length, for a car spec */
function profiles(spec) {
  const a = spec.frontToCg, b = spec.wheelbase - a;
  const zF = a + 0.86, zR = -b - 0.88;                  // bumpers
  const halfW = spec.width / 2;
  return {
    zF, zR, a, b, halfW,
    width(z) {   // half width: muscular flares over the wheels, a pinched waist at the doors, rounded ends
      const f = smooth(zF, zF - 0.55, z) * smooth(zR, zR + 0.5, z);
      const flare = 0.055 * Math.exp(-(((z - a) / 0.5) ** 2)) + 0.075 * Math.exp(-(((z + b) / 0.55) ** 2));
      return halfW * (0.8 + 0.2 * Math.sqrt(f)) * (0.935 + flare);
    },
    bottom(z) { return 0.17 + 0.1 * smooth(zF - 0.35, zF, z) + 0.12 * smooth(zR + 0.3, zR, z); },
    deck(z) {    // top of the body (bonnet, waist, boot)
      if (z > 0.62) return lerp(0.9, 0.66, smooth(0.62, zF, z)) - 0.12 * smooth(zF - 0.25, zF, z);
      if (z > -1.35) return 0.9 + 0.02 * Math.sin((z + 1.35) / 1.97 * Math.PI);
      return lerp(0.92, 0.84, smooth(-1.35, zR + 0.1, z)) - 0.2 * smooth(zR + 0.25, zR, z);
    },
    roof(z) {    // top of the glasshouse (or the deck where there is none)
      const d = this.deck(z);
      if (z > 0.62 || z < -1.45) return d;
      if (z > 0.02) return lerp(1.235, d, Math.pow((z - 0.02) / 0.6, 1.1));          // windscreen
      if (z > -0.62) return 1.235 + 0.012 * Math.cos((z + 0.3) / 0.32 * 1.4);      // roof (low and sleek)
      return lerp(1.235, d, Math.pow((-0.62 - z) / 0.83, 0.85));                   // fastback rear window
    },
    cabin(z) { return z <= 0.62 && z >= -1.45; },
    arch(z) {    // how high the wheel arch cuts into the side here (0 = no arch)
      for (const az of [a, -b]) {
        const dz = z - az, R = 0.4;
        if (Math.abs(dz) < R) return spec.wheelRadius + Math.sqrt(R * R - dz * dz) - 0.02;
      }
      return 0;
    }
  };
}

/** builds the lofted body: returns geometry with groups 0 paint, 1 glass, 2 black trim */
export function loftBody(spec) {
  const P = profiles(spec);
  const zs = [];
  const NS = 128;
  for (let i = 0; i <= NS; i++) { const t = i / NS; zs.push(lerp(P.zR, P.zF, 0.5 - 0.5 * Math.cos(t * Math.PI))); }
  // add stations exactly at the arch edges so the cut is clean
  for (const az of [P.a, -P.b]) for (let d = -0.4; d <= 0.401; d += 0.05) zs.push(az + d * 0.999);
  zs.sort((p, q) => p - q);
  const ROWS = 14;
  const pos = [], rowOf = [];
  const sections = [];
  for (const z of zs) {
    const w = P.width(z), yb = P.bottom(z), ys = P.deck(z), yr = P.roof(z), cab = P.cabin(z) && yr > ys + 0.02;
    const arch = P.arch(z);
    const wg = cab ? w * 0.8 : w * 0.86, wr = cab ? w * 0.66 : w * 0.55;
    const ym = lerp(ys, yr, 0.55);
    // bonnet: lower between the raised front fenders, with a small power dome in the middle
    const front = z > 0.62, dome = front ? 0.03 * Math.exp(-(((z - (0.62 + P.zF) / 2) / 0.45) ** 2)) : 0;
    const dip = front ? 0.035 : z < -1.45 ? 0.015 : 0;
    let pts = [
      [0, yb], [w * 0.88, yb], [w * 0.965, yb + 0.03],                     // underside and the sill edge
      [w * 0.985, yb + 0.1], [w * 0.995, yb + 0.2],                         // rocker panel
      [w * 1.0, ys - 0.2], [w * 0.995, ys - 0.1],                           // door bulge, character line
      [w * 0.965, ys - 0.035], [w * 0.93, ys],                              // shoulder, its crisp top edge
      cab ? [wg, ys + 0.012] : [w * 0.8, ys - 0.004],
      cab ? [lerp(wg, wr, 0.55), ym] : [w * 0.62, ys - dip * 0.8],
      cab ? [wr, yr - 0.035] : [w * 0.42, ys - dip + dome * 0.5],
      cab ? [wr * 0.5, yr] : [w * 0.2, ys - dip + dome],
      cab ? [0, yr + 0.008] : [0, ys - dip + dome]
    ];
    if (arch) {   // the arch: lift the lower side above the wheel, flared lip round it
      const ya = arch;
      for (let k = 0; k <= 4; k++) pts[k][1] = Math.max(pts[k][1], k === 4 ? ya + 0.015 : ya);
      pts[5][1] = Math.max(pts[5][1], pts[4][1] + 0.03);
      pts[4][0] = w * 1.01; pts[5][0] = w * 1.012;
    }
    sections.push({ z, pts, cab });
  }
  // vertices: right side (x negative) and left side (x positive) share the centre line
  const S = sections.length, cols = ROWS * 2 - 1;   // -13..0..13
  for (const s of sections) {
    for (let c = 0; c < cols; c++) {
      const k = c < ROWS ? ROWS - 1 - c : c - ROWS + 1;   // row index 13..0..13
      const side = c < ROWS - 1 ? -1 : 1;
      const [x, y] = s.pts[k];
      pos.push(side * x, y, s.z); rowOf.push(k);
    }
  }
  // faces: walk the grid, choose a material per quad
  const paint = [], glass = [], trim = [];
  for (let i = 0; i < S - 1; i++) {
    const zMid = (sections[i].z + sections[i + 1].z) / 2;
    const cab = sections[i].cab && sections[i + 1].cab;
    const inWindscreen = zMid > 0.02 && zMid < 0.62, inRoof = zMid <= 0.02 && zMid >= -0.62, inRear = zMid < -0.62 && zMid > -1.45;
    for (let c = 0; c < cols - 1; c++) {
      const k0 = c < ROWS ? ROWS - 1 - c : c - ROWS + 1, k1 = (c + 1) < ROWS ? ROWS - 1 - (c + 1) : (c + 1) - ROWS + 1;
      const kLow = Math.min(k0, k1);
      let list = paint;
      if (kLow <= 2) list = trim;                                      // underside and the black sill edge
      else if (cab && kLow === 8) list = trim;                         // black window frame along the belt line
      else if (cab && kLow >= 9) {
        if (inWindscreen || inRear) list = glass;
        else if (inRoof) list = kLow <= 10 ? glass : paint;
        // B-pillar: a strip of black between the door glass and the rear quarter glass
        if (inRoof && kLow <= 10 && Math.abs(zMid + 0.5) < 0.05) list = trim;
      }
      const a = i * cols + c, b = i * cols + c + 1, d = (i + 1) * cols + c, e = (i + 1) * cols + c + 1;
      // the left half (x > 0) has columns ordered bottom->top, the right half top->bottom: keep faces outward
      list.push(a, b, d, b, e, d);
    }
  }
  // end caps (nose and tail): fans around the section centre
  const capF = [], capR = [];
  const addCap = (i, out) => {
    const s = sections[i];
    const cy = (s.pts[0][1] + s.pts[ROWS - 1][1]) / 2;
    const centre = pos.length / 3; pos.push(0, cy, s.z); rowOf.push(5);
    for (let c = 0; c < cols - 1; c++) {
      const p = i * cols + c, q = i * cols + c + 1;
      if (out > 0) capF.push(centre, q, p); else capR.push(centre, p, q);
    }
  };
  addCap(S - 1, 1); addCap(0, -1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const index = [...paint, ...capF, ...capR, ...glass, ...trim];
  g.setIndex(index);
  g.addGroup(0, paint.length + capF.length + capR.length, 0);
  g.addGroup(paint.length + capF.length + capR.length, glass.length, 1);
  g.addGroup(paint.length + capF.length + capR.length + glass.length, trim.length, 2);
  g.computeVertexNormals();
  // safety: the roof (top centre, column 0) must face up; flip everything if the winding came out inside-out
  const n = g.attributes.normal;
  const mid = Math.floor(S / 2) * cols;
  if (n.getY(mid) < 0) {
    const idx = g.index.array; for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    g.index.needsUpdate = true; g.computeVertexNormals();
  }
  // a simple planar UV (side view) for the paint's subtle flake texture
  const uv = []; for (let i = 0; i < pos.length; i += 3) uv.push(pos[i + 2] / 4, pos[i + 1] / 4);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  // sharp edges stay sharp (sill, character line, shoulder, bonnet edges), curves stay smooth
  const creased = toCreasedNormals(g, 0.42);
  return { geometry: creased, P, sections, ROWS };
}

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let shared = null;
function sharedTextures() {
  if (shared) return shared;
  shared = {
    grille: canvasTex(256, 64, (g, w, h) => {
      g.fillStyle = '#0b0c0d'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 * 6; x < w; x += 12) { g.fillStyle = '#25282b'; g.beginPath(); g.ellipse(x, y, 4.5, 3, 0, 0, 7); g.fill(); g.fillStyle = '#050505'; g.beginPath(); g.ellipse(x, y + 0.6, 3.2, 2, 0, 0, 7); g.fill(); }
    }),
    plate: canvasTex(256, 64, (g, w, h) => {
      g.fillStyle = '#f1f1ec'; g.fillRect(0, 0, w, h); g.strokeStyle = '#222'; g.lineWidth = 4; g.strokeRect(3, 3, w - 6, h - 6);
      g.fillStyle = '#1d2a6b'; g.fillRect(3, 3, 28, h - 6); g.fillStyle = '#e8e8e8'; g.font = 'bold 14px sans-serif'; g.fillText('DC', 6, h / 2 + 5);
      g.fillStyle = '#111'; g.font = 'bold 40px monospace'; g.textAlign = 'center'; g.fillText('DRFT 01', w / 2 + 14, h / 2 + 14);
    }),
    tread: canvasTex(64, 256, (g, w, h) => {
      g.fillStyle = '#1b1b1c'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 10) { g.fillStyle = '#0d0d0e'; g.fillRect(6, y, 10, 5); g.fillRect(w - 16, y + 5, 10, 5); g.fillRect(26, y + 2, 12, 2); }
      g.fillStyle = '#0a0a0a'; g.fillRect(21, 0, 2, h); g.fillRect(w - 23, 0, 2, h);
    }),
    flake: canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 3000; i++) { const r = 128 + (Math.random() - 0.5) * 50, gg = 128 + (Math.random() - 0.5) * 50; g.fillStyle = `rgb(${r | 0},${gg | 0},255)`; g.fillRect(Math.random() * w, Math.random() * h, 1, 1); }
    }, false)
  };
  shared.flake.wrapS = shared.flake.wrapT = THREE.RepeatWrapping; shared.flake.repeat.set(30, 30);
  shared.tread.wrapS = shared.tread.wrapT = THREE.RepeatWrapping;
  return shared;
}

/** the car's materials (paint colour can change later in the garage) */
export function carMaterials(quality, paint = '#d8312a', finish = 'gloss') {
  const T = sharedTextures();
  const physical = quality >= 1;
  const paintM = physical
    ? new THREE.MeshPhysicalMaterial({ color: paint, metalness: 0.3, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.04, normalMap: quality >= 2 ? T.flake : null, normalScale: new THREE.Vector2(0.06, 0.06), envMapIntensity: 1.1 })
    : new THREE.MeshStandardMaterial({ color: paint, metalness: 0.5, roughness: 0.3 });
  // paint finishes: metallic (deep, mirror-like) and matte (soft, no shine)
  if (finish === 'metal') { paintM.metalness = 0.6; paintM.roughness = 0.22; paintM.envMapIntensity = 1.7; }
  if (finish === 'matte') { paintM.metalness = 0.15; paintM.roughness = 0.78; paintM.envMapIntensity = 0.6; if (physical) paintM.clearcoat = 0; }
  return {
    paint: paintM,
    // tinted glass: solid from outside (see-through glass vanished against the bright street at night), and
    // drawn on its outer face only, so from the driver's seat you still look straight out through it
    glass: new THREE.MeshPhysicalMaterial({ color: '#0b1118', metalness: 0.35, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, side: THREE.FrontSide, envMapIntensity: 1.1 }),
    trim: new THREE.MeshStandardMaterial({ color: '#141516', roughness: 0.55, metalness: 0.2 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#e6e8ea', roughness: 0.08, metalness: 1 }),
    rim: new THREE.MeshStandardMaterial({ color: '#b9bcc0', roughness: 0.22, metalness: 0.95 }),
    tyre: new THREE.MeshStandardMaterial({ color: '#ffffff', map: T.tread, roughness: 0.92 }),
    disc: new THREE.MeshStandardMaterial({ color: '#8c8d8f', roughness: 0.35, metalness: 0.9 }),
    caliper: new THREE.MeshStandardMaterial({ color: '#c8261d', roughness: 0.4, metalness: 0.3 }),
    grille: new THREE.MeshStandardMaterial({ map: T.grille, roughness: 0.5, metalness: 0.3 }),
    plate: new THREE.MeshStandardMaterial({ map: T.plate, roughness: 0.4 }),
    head: new THREE.MeshStandardMaterial({ color: '#dfe7ee', emissive: '#fff4e0', emissiveIntensity: 0.6, roughness: 0.05, metalness: 0.6 }),
    tail: new THREE.MeshStandardMaterial({ color: '#7a0a0a', emissive: '#ff1a0a', emissiveIntensity: 0.35, roughness: 0.1, metalness: 0.2 }),
    reverse: new THREE.MeshStandardMaterial({ color: '#d8d8d8', emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.1 }),
    inside: new THREE.MeshStandardMaterial({ color: '#55565b', roughness: 0.9, side: THREE.BackSide }),
    cabin: new THREE.MeshStandardMaterial({ color: '#3c3e43', roughness: 0.7 }),
    seat: new THREE.MeshStandardMaterial({ color: '#2a2a2d', roughness: 0.95 }),
    stitch: new THREE.MeshStandardMaterial({ color: '#b8291f', roughness: 0.8 }),
    under: new THREE.MeshStandardMaterial({ color: '#0c0c0c', roughness: 1 })
  };
}

/** one wheel: tyre (lathe), rim with five spokes, centre cap; the hub spins, the brake stays still */
function wheel(spec, M, left, simple) {
  if (simple) {   // traffic and parked cars: tyre, rim and five spokes, about 200 triangles instead of thousands
    const R = spec.wheelRadius, pivot = new THREE.Group(), hub = new THREE.Group(), s = left ? 1 : -1; pivot.add(hub);
    hub.add(new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.24, 18).rotateZ(Math.PI / 2), M.under));
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.68, R * 0.68, 0.01, 16).rotateZ(Math.PI / 2), M.trim); dish.position.x = s * 0.121; hub.add(dish);
    for (let k = 0; k < 5; k++) hub.add(new THREE.Mesh(new THREE.BoxGeometry(0.014, R * 0.62, 0.05).translate(s * 0.127, R * 0.33, 0).rotateX(k / 5 * Math.PI * 2), M.rim));
    return { pivot, hub };
  }
  const R = spec.wheelRadius, W = 0.255, r = R * 0.71;   // low-profile tyres on big rims
  const pivot = new THREE.Group();   // steers
  const hub = new THREE.Group();     // spins
  pivot.add(hub);
  // tyre: rounded tread profile turned around the axle (x axis)
  const prof = [];
  const sw = W / 2;
  prof.push(new THREE.Vector2(r * 0.98, -sw * 0.92));
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * Math.PI / 2; prof.push(new THREE.Vector2(R - 0.035 + Math.cos(a) * 0.035, -sw + 0.035 + Math.sin(a) * 0.035)); }
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; prof.push(new THREE.Vector2(R - 0.035 + Math.cos(a) * 0.035, sw - 0.035 + Math.sin(a) * 0.035)); }
  prof.push(new THREE.Vector2(r * 0.98, sw * 0.92));
  const tyreG = new THREE.LatheGeometry(prof, 40).rotateZ(Math.PI / 2);
  // tread texture runs round the tyre
  const tyre = new THREE.Mesh(tyreG, M.tyre); hub.add(tyre);
  // rim: barrel + face with 5 spokes
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(r, r, W * 0.86, 28, 1, true).rotateZ(Math.PI / 2), M.rim); hub.add(barrel);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 32).rotateY(Math.PI / 2), M.chrome);
  lip.position.x = (left ? 1 : -1) * W * 0.43; hub.add(lip);
  const face = new THREE.Group(); face.position.x = (left ? 1 : -1) * W * 0.3; hub.add(face);
  const spokeShape = new THREE.Shape();
  spokeShape.moveTo(-0.022, r * 0.22); spokeShape.lineTo(-0.034, r * 0.95); spokeShape.lineTo(0.034, r * 0.95); spokeShape.lineTo(0.022, r * 0.22); spokeShape.closePath();
  const spokeG = new THREE.ExtrudeGeometry(spokeShape, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 });
  spokeG.rotateY(Math.PI / 2);
  for (let k = 0; k < 5; k++) {
    for (const off of [-0.11, 0.11]) {   // split spokes (ten arms in five pairs)
      const s = new THREE.Mesh(spokeG, M.rim); s.rotation.x = (k / 5) * Math.PI * 2 + off; face.add(s);
    }
  }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.24, r * 0.26, 0.05, 20).rotateZ(Math.PI / 2), M.rim); face.add(cap);
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.12, r * 0.12, 0.052, 16).rotateZ(Math.PI / 2), M.caliper); face.add(badge);
  for (let k = 0; k < 5; k++) { const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.06, 6).rotateZ(Math.PI / 2), M.chrome); const a = k / 5 * Math.PI * 2; nut.position.set(0, Math.cos(a) * r * 0.18, Math.sin(a) * r * 0.18); face.add(nut); }
  // brake disc and calliper (do not spin)
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.86, r * 0.86, 0.025, 28).rotateZ(Math.PI / 2), M.disc);
  disc.position.x = (left ? -1 : 1) * 0.01; pivot.add(disc);
  const cal = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.1), M.caliper); cal.position.set((left ? 1 : -1) * 0.03, r * 0.62, -0.05); cal.rotation.x = 0.5; pivot.add(cal);
  return { pivot, hub };
}

/** the centre screen: the car radio (a still picture) */
function radioScreen() {
  const c = document.createElement('canvas'); c.width = 350; c.height = 200; const g = c.getContext('2d');
  const b = g.createLinearGradient(0, 0, 350, 200); b.addColorStop(0, '#1a1036'); b.addColorStop(1, '#0a1c30'); g.fillStyle = b; g.fillRect(0, 0, 350, 200);
  g.fillStyle = '#ff5fb4'; g.font = 'italic 800 34px sans-serif'; g.fillText('DRIFT FM', 24, 52);
  g.fillStyle = '#e8f6ff'; g.font = '700 26px sans-serif'; g.fillText('98.6 MHz', 24, 88);
  for (let i = 0; i < 22; i++) { const h = 12 + 48 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)); g.fillStyle = i % 2 ? '#20d8ff' : '#7a5bff'; g.fillRect(24 + i * 14, 180 - h, 9, h); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** gauges drawn on a canvas, redrawn a few times a second */
function gauges() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  function dial(cx, cy, R, frac, label, max, ticks, red) {
    g.fillStyle = '#0b0c0e'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
    g.strokeStyle = '#3a3d42'; g.lineWidth = 3; g.stroke();
    const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
    for (let i = 0; i <= ticks; i++) {
      const a = a0 + (a1 - a0) * i / ticks, big = i % 2 === 0;
      g.strokeStyle = red && i / ticks >= red ? '#e0332a' : '#d8dde2'; g.lineWidth = big ? 3 : 1.5;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 0.86, cy + Math.sin(a) * R * 0.86); g.lineTo(cx + Math.cos(a) * R * (big ? 0.72 : 0.78), cy + Math.sin(a) * R * (big ? 0.72 : 0.78)); g.stroke();
      if (big) { g.fillStyle = '#c8ced4'; g.font = `${R * 0.16}px sans-serif`; g.textAlign = 'center'; g.fillText(String(Math.round(max * i / ticks)), cx + Math.cos(a) * R * 0.56, cy + Math.sin(a) * R * 0.56 + R * 0.06); }
    }
    const a = a0 + (a1 - a0) * Math.max(0, Math.min(1, frac));
    g.strokeStyle = '#ff5a2a'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx - Math.cos(a) * R * 0.12, cy - Math.sin(a) * R * 0.12); g.lineTo(cx + Math.cos(a) * R * 0.82, cy + Math.sin(a) * R * 0.82); g.stroke();
    g.fillStyle = '#2b2e33'; g.beginPath(); g.arc(cx, cy, R * 0.1, 0, 7); g.fill();
    g.fillStyle = '#8e959c'; g.font = `${R * 0.13}px sans-serif`; g.fillText(label, cx, cy + R * 0.45);
  }
  let last = '';
  return {
    tex,
    draw(kmh, rpm, redline, gear) {
      const key = `${Math.round(kmh)}|${Math.round(rpm / 50)}|${gear}`;
      if (key === last) return; last = key;
      g.fillStyle = '#121316'; g.fillRect(0, 0, 512, 192);
      dial(130, 96, 88, kmh / 260, 'km/h', 260, 13, 0);
      dial(382, 96, 88, rpm / 9000, 'x1000 rpm', 9, 9, redline / 9000);
      g.fillStyle = '#0b0c0e'; g.fillRect(226, 60, 60, 72);
      g.fillStyle = '#f2f4f6'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.fillText(String(Math.round(kmh)), 256, 92);
      g.fillStyle = '#ffb02e'; g.font = 'bold 26px sans-serif'; g.fillText(gear, 256, 124);
      tex.needsUpdate = true;
    }
  };
}

/**
 * Builds the car. opts: { quality, paint, interior }. Returns { root, body, wheels, update(car, dt), materials }.
 */
export function buildCar(spec, opts = {}) {
  const quality = opts.quality ?? 1;
  const M = opts.materials || carMaterials(quality, (opts.look && opts.look.paint) || opts.paint || spec.paint, opts.look && opts.look.finish);
  if (opts.look && opts.look.rims && !opts.materials) M.rim.color.set(opts.look.rims);
  const root = new THREE.Group(); root.name = 'car';
  const body = new THREE.Group(); root.add(body);   // pitches and rolls on the suspension
  const { geometry, P, sections, ROWS } = loftBody(spec);
  const shell = new THREE.Mesh(geometry, [M.paint, M.glass, M.trim]);
  shell.castShadow = true; shell.receiveShadow = true; shell.name = 'shell';
  body.add(shell);
  const L = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = cast; m.receiveShadow = true; body.add(m); return m;
  };
  const hw = P.halfW, zF = P.zF, zR = P.zR;
  // under-tray and wheel-well liners (so you cannot see through the arches)
  L(new THREE.BoxGeometry(hw * 1.7, 0.04, (zF - zR) * 0.9), M.under, 0, 0.2, (zF + zR) / 2, 0, 0, 0, false);
  for (const az of [P.a, -P.b]) for (const s of [-1, 1]) {
    // a half tube over the wheel, its axis across the car (theta 0..PI after the turn covers the top half)
    const liner = L(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 20, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), M.under, s * (hw - 0.22), spec.wheelRadius, az, 0, 0, 0, false);
    liner.material = M.under; liner.material.side = THREE.DoubleSide;
  }
  // nose: a slim upper grille, a big framed lower intake with side intakes, a splitter
  const rrect = (w, h, r) => { const sh = new THREE.Shape(); sh.moveTo(-w / 2 + r, -h / 2); sh.lineTo(w / 2 - r, -h / 2); sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); sh.lineTo(w / 2, h / 2 - r); sh.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); sh.lineTo(-w / 2 + r, h / 2); sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); sh.lineTo(-w / 2, -h / 2 + r); sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); return sh; };
  const yTop = P.deck(zF - 0.02), yBot = P.bottom(zF);
  const yI = yBot + (yTop - yBot) * 0.38;
  L(new THREE.ExtrudeGeometry(rrect(hw * 1.22, 0.16, 0.05), { depth: 0.02, bevelEnabled: false }), M.trim, 0, yI, zF - 0.012);
  L(new THREE.ShapeGeometry(rrect(hw * 1.14, 0.125, 0.04)), M.grille, 0, yI, zF + 0.012, 0, 0, 0, false);
  for (const s of [-1, 1]) {
    const side = new THREE.Shape(); side.moveTo(0, -0.07); side.lineTo(0.11, -0.07); side.lineTo(0.15, 0.07); side.lineTo(0.02, 0.05); side.closePath();
    const m = L(new THREE.ShapeGeometry(side), M.grille, s * (hw * 0.66), yI, zF + 0.004, 0, 0, 0, false); m.scale.x = s;
  }
  L(new THREE.PlaneGeometry(hw * 0.62, 0.045), M.grille, 0, yTop - 0.07, zF + 0.006, -0.15, 0, 0, false);
  L(new THREE.BoxGeometry(hw * 1.8, 0.025, 0.16), M.trim, 0, yBot - 0.012, zF - 0.03);
  // headlights: slim angular lamps wrapping round the front corners, with a glowing LED strip under each
  const lamp = new THREE.Shape(); lamp.moveTo(0, 0); lamp.lineTo(0.38, 0.012); lamp.lineTo(0.42, 0.055); lamp.lineTo(0.05, 0.07); lamp.closePath();
  const lampG = new THREE.ExtrudeGeometry(lamp, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 });
  const ledG = new THREE.BoxGeometry(0.34, 0.009, 0.012);
  const drl = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.6, 3), toneMapped: false });
  for (const s of [-1, 1]) {
    const x = s * (hw * 0.58), y = yTop - 0.075, z = zF - 0.07;
    const h = L(lampG, M.head, x - s * 0.21, y, z, -0.32, s * 0.42, 0); h.scale.x = s;
    const hs = L(lampG, M.trim, x - s * 0.215, y - 0.006, z - 0.012, -0.32, s * 0.42, 0, false); hs.scale.set(s * 1.04, 1.25, 1);
    L(ledG, drl, x, y - 0.012, z + 0.03, -0.32, s * 0.42, 0, false);
  }
  // bonnet vents (two dark slots) and side skirts between the wheel arches
  for (const s of [-1, 1]) {
    const z = P.a - 0.05, y = P.deck(z) - 0.02;
    L(new THREE.BoxGeometry(0.2, 0.012, 0.16), M.grille, s * 0.24, y, z, -0.12, 0, 0, false);
    const len = (P.a - 0.42) - (-P.b + 0.42), zc = ((P.a - 0.42) + (-P.b + 0.42)) / 2;
    L(new THREE.BoxGeometry(0.05, 0.07, len), M.trim, s * (P.width(zc) * 0.995 + 0.012), P.bottom(zc) + 0.07, zc);
  }
  // panel gaps: dark lines round the doors, the bonnet and the boot lid
  {
    const near = z => sections.reduce((b, sc) => Math.abs(sc.z - z) < Math.abs(b.z - z) ? sc : b, sections[0]);
    const seg = [];
    const pt = (sc, k, side) => { const [x, y] = sc.pts[k]; return [side * (x + 0.004), y + (k >= 9 ? 0.003 : 0), sc.z]; };
    const across = (z, k0, k1, side) => { const sc = near(z); for (let k = k0; k < k1; k++) seg.push(...pt(sc, k, side), ...pt(sc, k + 1, side)); };
    const along = (k, z0, z1, side) => { const list = sections.filter(sc => sc.z >= z0 && sc.z <= z1); for (let i = 0; i < list.length - 1; i++) seg.push(...pt(list[i], k, side), ...pt(list[i + 1], k, side)); };
    for (const side of [-1, 1]) {
      across(0.6, 4, 8, side); across(-0.62, 4, 8, side); along(4, -0.62, 0.6, side);       // the door
      along(9, 0.66, zF - 0.16, side);                                                     // bonnet edges
      along(9, zR + 0.12, -1.5, side);                                                     // boot lid edges
    }
    for (const side of [-1, 1]) { across(zF - 0.16, 9, ROWS - 1, side); across(0.66, 9, ROWS - 1, side); across(-1.5, 9, ROWS - 1, side); across(zR + 0.12, 9, ROWS - 1, side); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
    const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#050506', transparent: true, opacity: 0.85 }));
    body.add(lines);
  }
  // tail: twin round lamps or a full-width light bar (per car), reverse lights, diffuser, exhausts, plate
  const look = opts.look || { wing: (spec.look || {}).wing || 'duck', tails: (spec.look || {}).tails || 'bar' };
  const yT = P.deck(zR + 0.05) - 0.07;
  if (look.tails === 'round') {
    // two round lamps each side, each with a dark ring and a glowing core
    const ring = new THREE.CylinderGeometry(0.085, 0.085, 0.05, 24).rotateX(Math.PI / 2), core = new THREE.CircleGeometry(0.066, 24);
    for (const s of [-1, 1]) for (const k of [0, 1]) {
      const x = s * (hw * 0.78 - 0.1 - k * 0.2);
      L(ring, M.trim, x, yT, zR + 0.02, 0, 0, 0, false);
      L(core, M.tail, x, yT, zR - 0.007, 0, Math.PI, 0, false);
    }
    L(new THREE.BoxGeometry(hw * 0.7, 0.03, 0.03), M.tail, 0, yT + 0.02, zR + 0.0);
  } else {
    L(new THREE.BoxGeometry(hw * 1.5, 0.05, 0.04), M.tail, 0, yT, zR + 0.0);
    for (const s of [-1, 1]) L(new THREE.BoxGeometry(0.3, 0.09, 0.05), M.tail, s * (hw * 0.8 - 0.2), yT - 0.01, zR + 0.01);
  }
  for (const s of [-1, 1]) {
    L(new THREE.BoxGeometry(0.1, 0.05, 0.03), M.reverse, s * (hw * 0.8 - 0.45), yT - 0.1, zR - 0.005);
    L(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 14, 1, true).rotateX(Math.PI / 2), M.chrome, s * 0.34, 0.27, zR + 0.04, 0, 0, 0, false);
    L(new THREE.CircleGeometry(0.038, 14), M.under, s * 0.34, 0.27, zR + 0.03, 0, Math.PI, 0, false);
  }
  L(new THREE.PlaneGeometry(0.52, 0.13), M.plate, 0, 0.47, zR - 0.005, 0, Math.PI, 0, false);
  L(new THREE.PlaneGeometry(0.52, 0.13), M.plate, 0, 0.3, zF + 0.012, 0, 0, 0, false);
  for (let k = -3; k <= 3; k++) L(new THREE.BoxGeometry(0.015, 0.05, 0.2), M.trim, k * 0.12, 0.31, zR + 0.12, 0, 0, 0, false);
  // spoiler: a big GT wing on tall stands with end plates, a small ducktail lip, or none
  const airfoil = (chord, span) => {
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(chord * 0.45, chord * 0.14, chord, chord * 0.04); sh.lineTo(chord, -chord * 0.02); sh.quadraticCurveTo(chord * 0.45, chord * 0.04, 0, -chord * 0.05); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: span, bevelEnabled: false }); g.translate(0, 0, -span / 2); g.rotateY(-Math.PI / 2); return g;
  };
  if (look.wing === 'gt') {
    const zS = zR + 0.32, yS = P.deck(zS), H = 0.3, chord = 0.34, span = hw * 1.9;
    for (const s of [-1, 1]) L(new THREE.BoxGeometry(0.025, H, 0.16), M.trim, s * 0.48, yS + H / 2, zS, -0.12, 0, 0);
    L(airfoil(chord, span), M.trim, 0, yS + H + 0.02, zS + chord / 2 + 0.04, 0, Math.PI, 0);
    for (const s of [-1, 1]) L(new THREE.BoxGeometry(0.01, 0.09, chord * 0.8), M.trim, s * span / 2, yS + H + 0.03, zS + 0.04);
  } else if (look.wing === 'duck') {
    const zS = zR + 0.28, yS = P.deck(zS);
    for (const s of [-1, 1]) L(new THREE.BoxGeometry(0.03, 0.12, 0.1), M.trim, s * 0.5, yS + 0.06, zS);
    L(airfoil(0.26, hw * 1.6), M.paint, 0, yS + 0.13, zS - 0.13 + 0.26, 0, Math.PI, 0);
  }
  // mirrors
  for (const s of [-1, 1]) {
    // (placed from the body's real width at the door, so they sit on the door, not out in the air)
    const mx = P.width(0.5) * 0.97, my = P.deck(0.5) + 0.06;
    L(new THREE.BoxGeometry(0.06, 0.03, 0.08), M.trim, s * (mx + 0.02), my - 0.03, 0.52);
    const mir = L(new THREE.BoxGeometry(0.15, 0.075, 0.1), M.paint, s * (mx + 0.1), my, 0.5, 0, s * 0.12, 0);
    mir.geometry.translate(0, 0, 0);
    L(new THREE.PlaneGeometry(0.13, 0.06), M.chrome, s * (mx + 0.1), my, 0.448, 0, Math.PI + s * 0.12, 0, false);
  }
  // door handles
  for (const s of [-1, 1]) L(new THREE.BoxGeometry(0.02, 0.025, 0.14), M.chrome, s * (P.width(-0.45) + 0.006), P.deck(-0.45) - 0.13, -0.45, 0, 0, 0, false);

  // wheels
  const wheels = [];
  for (const [z, front] of [[P.a, true], [-P.b, false]]) for (const s of [1, -1]) {
    const w = wheel(spec, M, s > 0, opts.simpleWheels);
    // wheels flush with the fenders (a proper stance), not tucked inside the body
    w.pivot.position.set(s * (P.halfW - 0.135), spec.wheelRadius, z);
    root.add(w.pivot);
    w.front = front; w.side = s;
    w.pivot.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    flatten(w.hub); flatten(w.pivot, [w.hub]);
    wheels.push(w);
  }

  // cockpit
  let steeringWheel = null, dash = null, inside = null;
  const hands = [], hv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let gloveMat = null, sleeveMat = null;
  if (opts.interior !== false) {
    inside = new THREE.Group(); inside.name = 'interior'; body.add(inside);
    const I = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); inside.add(m); return m; };
    // roof lining and door cards seen from inside (the shell's back faces in a dark fabric colour)
    const lining = new THREE.Mesh(geometry, [M.inside, null, M.inside]);
    lining.geometry = geometry; lining.material = [M.inside, new THREE.MeshBasicMaterial({ visible: false }), M.inside];
    inside.add(lining);
    // dashboard: a long curved slab under the windscreen, cluster hood, centre stack with a screen
    const dashShape = new THREE.Shape(); dashShape.moveTo(0, 0); dashShape.lineTo(0.2, 0); dashShape.quadraticCurveTo(0.27, 0.12, 0.2, 0.22); dashShape.lineTo(0.05, 0.22); dashShape.closePath();
    const dashG = new THREE.ExtrudeGeometry(dashShape, { depth: hw * 1.72, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3 });
    dashG.translate(0, 0, -hw * 0.86); dashG.rotateY(-Math.PI / 2);
    I(dashG, M.cabin, 0, 0.6, 0.45, 0, Math.PI, 0);
    const gg = gauges(); dash = gg;
    // the instrument cluster: a binnacle with a thin visor on top, dials tilted towards the driver's eyes
    const led = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.35, 1.1), toneMapped: false });
    I(new THREE.PlaneGeometry(0.33, 0.124), new THREE.MeshBasicMaterial({ map: gg.tex, color: new THREE.Color(1.5, 1.5, 1.6), toneMapped: false }), 0.37, 0.829, 0.19, 0.3, Math.PI, 0);
    I(new THREE.BoxGeometry(0.36, 0.15, 0.03), M.trim, 0.37, 0.829, 0.212, -0.3, 0, 0);
I(new THREE.BoxGeometry(0.37, 0.012, 0.09), M.trim, 0.37, 0.905, 0.195, 0.12, 0, 0);
    // a thin glowing strip along the dashboard, and two round air vents each side of the screen
    I(new THREE.BoxGeometry(hw * 0.95, 0.006, 0.008), led, -hw * 0.36, 0.79, 0.2);
    for (const vx of [-0.2, -0.32, -0.62]) {
      I(new THREE.TorusGeometry(0.036, 0.007, 8, 24), M.chrome, vx, 0.74, 0.192);
      I(new THREE.CircleGeometry(0.034, 20), M.grille, vx, 0.74, 0.194, 0, Math.PI, 0);
    }
    I(new THREE.BoxGeometry(0.22, 0.3, 0.1), M.cabin, 0, 0.72, 0.21, -0.2, 0, 0);
    I(new THREE.BoxGeometry(0.19, 0.115, 0.012), M.trim, 0, 0.775, 0.146, -0.2, 0, 0);
    I(new THREE.PlaneGeometry(0.175, 0.1), new THREE.MeshBasicMaterial({ map: radioScreen(), toneMapped: false }), 0, 0.775, 0.138, 0.2, Math.PI, 0);
    // centre console and gear lever
    I(new THREE.BoxGeometry(0.2, 0.18, 0.9), M.cabin, 0, 0.42, -0.1);
    I(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), M.chrome, 0, 0.58, 0.05, -0.2, 0, 0);
    I(new THREE.SphereGeometry(0.035, 12, 8), M.trim, 0, 0.66, 0.065);
    // seats: bucket seats with red stitching stripes
    for (const sx of [0.38, -0.38]) {
      const cushion = I(new THREE.BoxGeometry(0.46, 0.12, 0.5), M.seat, sx, 0.38, -0.25);
      cushion.geometry.translate(0, 0, 0);
      const back = I(new THREE.BoxGeometry(0.46, 0.66, 0.12), M.seat, sx, 0.72, -0.56, -0.18, 0, 0);
      I(new THREE.BoxGeometry(0.08, 0.62, 0.125), M.stitch, sx, 0.72, -0.555, -0.18, 0, 0);
      for (const bx of [-0.22, 0.22]) I(new THREE.BoxGeometry(0.06, 0.5, 0.18), M.seat, sx + bx, 0.72, -0.53, -0.18, 0, 0);
      I(new THREE.BoxGeometry(0.28, 0.2, 0.1), M.seat, sx, 1.12, -0.63, -0.18, 0, 0);
      void back;
    }
    // pillars (from inside) and the rear-view mirror
    for (const s of [-1, 1]) {
      const p0 = new THREE.Vector3(s * hw * 0.82, 0.92, 0.6), p1 = new THREE.Vector3(s * hw * 0.62, 1.215, 0.03);
      const len = p0.distanceTo(p1), mid = p0.clone().add(p1).multiplyScalar(0.5);
      const pil = I(new THREE.CylinderGeometry(0.03, 0.035, len, 8), M.trim, mid.x, mid.y, mid.z);
      pil.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize());
    }
    I(new THREE.BoxGeometry(0.17, 0.045, 0.02), M.trim, 0, 1.18, 0.1);
    I(new THREE.PlaneGeometry(0.155, 0.035), new THREE.MeshStandardMaterial({ color: '#6a7078', roughness: 0.1, metalness: 1 }), 0, 1.18, 0.089, 0, Math.PI, 0);
    // steering wheel on its column (left-hand drive: the driver sits on the left, +x)
    steeringWheel = new THREE.Group(); steeringWheel.position.set(0.37, 0.8, 0.12); steeringWheel.rotation.x = -0.38;
    inside.add(steeringWheel);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.0145, 12, 48), M.seat); steeringWheel.add(rim);
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.031, 0.031), M.stitch); mark.position.y = 0.165; steeringWheel.add(mark);
    for (const a of [0, Math.PI * 0.5, Math.PI]) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.02), M.cabin); sp.position.set(Math.cos(a + Math.PI) * 0.09 * (a === Math.PI * 0.5 ? 0 : 1), a === Math.PI * 0.5 ? -0.09 : 0, 0);
      if (a === Math.PI * 0.5) sp.rotation.z = Math.PI / 2;
      steeringWheel.add(sp);
    }
    const hubM = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.05, 16).rotateX(Math.PI / 2), M.cabin); steeringWheel.add(hubM);
    I(new THREE.CylinderGeometry(0.03, 0.035, 0.32, 10).rotateX(Math.PI / 2 - 0.38), M.cabin, 0.37, 0.76, 0.22);
    inside.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } });
    flatten(steeringWheel); flatten(inside, [steeringWheel]);
    // the driver's hands: dark gloves gripping the wheel at quarter to three (they turn with it), and the arms
    // reaching from the shoulders to the hands (worked out again each frame, so they bend, not spin)
    const glove = gloveMat = new THREE.MeshStandardMaterial({ color: '#8c8a98', roughness: 0.55 });
    const sleeve = sleeveMat = new THREE.MeshStandardMaterial({ color: '#4a3a7a', roughness: 0.85 });
    for (const sx of [-1, 1]) {
      const hand = new THREE.Group(); hand.position.set(sx * 0.165, 0, 0.02); steeringWheel.add(hand);
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), glove); palm.scale.set(0.85, 1.25, 0.9); hand.add(palm);
      for (let f = 0; f < 4; f++) { const fg = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.035, 3, 6), glove); fg.position.set(-sx * 0.022, 0.035 - f * 0.022, 0.028); fg.rotation.z = sx * 1.3; hand.add(fg); }
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.03, 3, 6), glove); thumb.position.set(-sx * 0.02, 0.05, -0.02); thumb.rotation.x = 0.9; hand.add(thumb);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1, 10), sleeve); inside.add(arm);
      hands.push({ hand, arm, shoulder: new THREE.Vector3(0.37 + sx * 0.2, 0.98, -0.5) });
    }
    inside.visible = false;   // only drawn in the cockpit view (saves work in the chase view)
  }

  flatten(body, [shell, inside].filter(Boolean));
  let brakeBase = M.tail.emissiveIntensity;
  const headBase = M.head.emissiveIntensity;
  // real headlights for the player's car: one spotlight between the lamps lights the road ahead at night
  let beam = null;
  if (opts.headlights) {
    beam = new THREE.SpotLight('#fff1d8', 0, 75, 0.52, 0.55, 1.1);
    beam.position.set(0, 0.62, zF - 0.05);
    beam.target.position.set(0, -0.6, zF + 18);
    body.add(beam, beam.target);
  }
  // visible beams: soft cones of light in front of the headlights (seen in the rain and haze at night), and a
  // red glow round the tail lights that brightens when braking. Painted light, so it costs almost nothing.
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  // (the beam fade: bright at the lamp end, fading out along the beam)
  const fadeTex = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d'); const r = g.createLinearGradient(0, 0, 0, 128); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 4, 128); return new THREE.CanvasTexture(c); })();
  let cones = null, tailGlow = null;
  if (opts.headlights) {
    const coneMat = new THREE.MeshBasicMaterial({ color: '#fff0d6', map: fadeTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    cones = new THREE.Group();
    for (const s of [-1, 1]) {
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 2.4, 14, 20, 1, true).translate(0, -7, 0).rotateX(-Math.PI / 2 + 0.06), coneMat);
      cone.position.set(s * (hw * 0.58), P.deck(zF) - 0.05, zF - 0.02);
      cones.add(cone);
    }
    cones.userData.mat = coneMat; body.add(cones);
    const tailMat = new THREE.PointsMaterial({ map: glowTex, color: '#ff2a1a', size: 0.9, sizeAttenuation: true, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const tp = []; for (const s of [-1, 1]) tp.push(s * (hw * 0.62), yT, zR - 0.08);
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3));
    tailGlow = new THREE.Points(tg, tailMat); body.add(tailGlow);
  }
  // under-car neon: a soft pool of colour on the road and two glowing tubes under the doors
  let glowPool = null;
  if (opts.look && opts.look.glow) {
    const gc = new THREE.Color(opts.look.glow);
    glowPool = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 + 2.2, zF - zR + 1.8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex, color: gc, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    glowPool.position.set(0, 0.035, (zF + zR) / 2); glowPool.renderOrder = 3; root.add(glowPool);
    const tube = new THREE.MeshBasicMaterial({ color: gc.clone().multiplyScalar(2.6), toneMapped: false });
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.5, 8).rotateX(Math.PI / 2), tube); m.position.set(s * (hw - 0.12), 0.17, 0); body.add(m); }
  }
  let nightNow = 0;
  return {
    /** night 0..1: headlights and tail lights on */
    setNight(n) {
      M.head.emissiveIntensity = headBase + n * 4;
      brakeBase = 0.35 + n * 1.1;
      if (beam) { beam.intensity = n * 130; beam.visible = n > 0.02; }
      nightNow = n;
      if (glowPool) glowPool.material.opacity = 0.25 + n * 0.65;
      if (cones) { cones.userData.mat.opacity = n * 0.02; cones.visible = n > 0.02; }
      // the cockpit at night: a soft glow from the dashboard so the wheel, hands and seats can be seen
      // dark dashboard and lining with a faint glow, black seats and wheel, light gloves: the wheel and hands stand out
      for (const [m, c, k] of [[M.cabin, '#2a2350', 0.22], [M.inside, '#1c1636', 0.2], [M.seat, '#3a3358', 0.25], [gloveMat, '#9a96b0', 0.22], [sleeveMat, '#3a2f66', 0.2]]) if (m) { m.emissive.set(c); m.emissiveIntensity = n * k; }
    },
    beam,
    root, body, wheels, materials: M, steeringWheel, interior: inside, profile: P,
    /** the driver's eye in car coordinates (cockpit camera) */
    eye: new THREE.Vector3(0.37, 1.09, -0.3),
    /** moves the 3D car to match the physics state */
    update(c, dt) {
      root.position.set(c.x, c.y, c.z);
      root.rotation.y = c.yaw;
      body.rotation.set(c.pitch, 0, -c.roll * 0.9);
      body.position.y = -Math.abs(c.pitch) * 0.2;
      for (const w of wheels) {
        if (w.front) w.pivot.rotation.y = c.steer;
        w.hub.rotation.x += (w.front ? c.frontSpin : c.rearSpin) * dt;
      }
      if (steeringWheel) steeringWheel.rotation.z = -c.steer * 7.5 * 0.45;
      if (inside && inside.visible && hands.length) {
        inside.updateMatrixWorld(true);
        for (const h of hands) {
          h.hand.getWorldPosition(hv); inside.worldToLocal(hv);
          const len = h.shoulder.distanceTo(hv);
          h.arm.position.copy(h.shoulder).add(hv).multiplyScalar(0.5);
          h.arm.scale.set(1, len, 1);
          h.arm.quaternion.setFromUnitVectors(up, hv.clone().sub(h.shoulder).normalize());
        }
      }
      const braking = c.braking > 0.05 || (c.handbrake && c.speed > 1);
      M.tail.emissiveIntensity = braking ? 3.2 : brakeBase;
      if (tailGlow) { tailGlow.material.opacity = braking ? 0.85 : 0.15 + nightNow * 0.45; tailGlow.material.size = braking ? 1.4 : 0.9; }
      M.reverse.emissiveIntensity = c.reversing ? 2.5 : 0;
      if (dash && inside.visible) dash.draw(Math.abs(c.forward) * 3.6, c.rpm, c.spec.engine.redline, c.reversing ? 'R' : String(c.gear));
    }
  };
}

/** a list of parked cars merged into a few meshes (they never move): one draw per material */
export function buildParked(scene, spec, list, quality) {
  if (!list.length) return null;
  const PAINTS = ['#e6e6e3', '#1b1c1f', '#7a7d82', '#2c4f7c', '#8b1d1d', '#c9c2b0', '#365b45', '#b38a2e', '#4a4f57', '#f0f0ee'];
  const M = carMaterials(quality >= 2 ? 1 : 0, '#ffffff');
  M.paint.vertexColors = true; M.tail.emissiveIntensity = 0.15;
  const proto = buildCar(spec, { quality: 0, interior: false, materials: M, simpleWheels: true });
  proto.root.updateMatrixWorld(true);
  const buckets = new Map();
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  list.forEach((p, n) => {
    const place = new THREE.Matrix4().compose(new THREE.Vector3(p.x, 0, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw), new THREE.Vector3(1, 1, 1));
    col.set(PAINTS[Math.floor(p.paint * PAINTS.length)]);
    proto.root.traverse(o => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const groups = Array.isArray(o.material) ? o.geometry.groups : [{ start: 0, count: Infinity, materialIndex: 0 }];
      m4.multiplyMatrices(place, o.matrixWorld);
      for (const gr of groups) {
        const mat = mats[gr.materialIndex]; if (!mat || mat.visible === false) continue;
        let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        if (Array.isArray(o.material)) {
          // keep only this group's triangles
          const src = o.geometry, idx = src.index ? src.index.array : null, total = idx ? idx.length : src.attributes.position.count;
          const start = gr.start, end = Math.min(total, gr.start + gr.count);
          const pos = [], nor = [], uv = [];
          const P = src.attributes.position, Nn = src.attributes.normal, U = src.attributes.uv;
          for (let i = start; i < end; i++) { const v = idx ? idx[i] : i; pos.push(P.getX(v), P.getY(v), P.getZ(v)); nor.push(Nn.getX(v), Nn.getY(v), Nn.getZ(v)); uv.push(U ? U.getX(v) : 0, U ? U.getY(v) : 0); }
          g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        }
        g.applyMatrix4(m4);
        const cnt = g.attributes.position.count, cols = new Float32Array(cnt * 3);
        const c = mat === M.paint ? col : { r: 1, g: 1, b: 1 };
        for (let i = 0; i < cnt; i++) { cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
        g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(cnt * 2), 2));
        if (!buckets.has(mat)) buckets.set(mat, []);
        buckets.get(mat).push(g);
      }
    });
    void n;
  });
  const group = new THREE.Group(); group.name = 'parked';
  for (const [mat, geos] of buckets) {
    const merged = mergeAll(geos);
    if (mat !== M.paint) { mat.vertexColors = true; }
    const mesh = new THREE.Mesh(merged, mat); mesh.castShadow = quality >= 1; mesh.receiveShadow = quality >= 1; mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  scene.add(group);
  return group;
}

function mergeAll(geos) {
  let n = 0; for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of geos) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array.subarray(0, c * 3), o * 3); nor.set(g.attributes.normal.array.subarray(0, c * 3), o * 3);
    uv.set(g.attributes.uv.array.subarray(0, c * 2), o * 2); col.set(g.attributes.color.array.subarray(0, c * 3), o * 3);
    o += c;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}
