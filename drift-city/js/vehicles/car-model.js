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
import { loftBody } from './car-shape.js';
import { paintFaces } from './car-face.js';
import { TINTS } from '../core/save.js';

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

/** joins all meshes directly in a group into one, with the material colours written into its corners */
let plainMat = null;
function oneColour(group, M, skip = []) {
  const list = group.children.filter(o => o.isMesh && !skip.includes(o)); if (list.length < 2) return;
  const pos = [], nor = [], col = [], c = new THREE.Color();
  for (const o of list) {
    c.copy(o.material === M.tyre ? c.set('#1a1b1d') : o.material.color); const p = o.geometry.attributes.position.array, n = o.geometry.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) { pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r, c.g, c.b); }
    group.remove(o); o.geometry.dispose();
  }
  const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.computeBoundingSphere();
  if (!plainMat) plainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 });
  group.add(new THREE.Mesh(g, plainMat));
}

/** frees the shapes and pictures of a car that is no longer shown (or every colour change would fill the memory) */
export function disposeCar(model) {
  model.root.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    for (const m of o.material ? [].concat(o.material) : []) for (const k in m) if (k !== 'envMap' && m[k] && m[k].isTexture) m[k].dispose();
  });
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
  // designs: five pairs of split spokes, six wide ones, eight straight ones, or a fine crossed mesh
  const [arms, offs, fat] = { five: [5, [-0.11, 0.11], 1], six: [6, [0], 2.1], eight: [8, [0], 1.25], mesh: [10, [-0.16, 0.16], 0.62] }[spec.rim || 'five'];
  for (let k = 0; k < arms; k++) for (const off of offs) { const s = new THREE.Mesh(spokeG, M.rim); s.scale.set(1, 1, fat); s.rotation.x = (k / arms) * Math.PI * 2 + off; face.add(s); }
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
  if (opts.look && opts.look.tint && !opts.materials) M.glass.color.set(TINTS[opts.look.tint] || TINTS.dark);
  if (opts.look && opts.look.rim) spec = { ...spec, rim: opts.look.rim };
  const kit = (opts.look && opts.look.kit) || 'stock';
  const root = new THREE.Group(); root.name = 'car';
  const body = new THREE.Group(); root.add(body);   // pitches and rolls on the suspension
  const full = !opts.simpleWheels, { geometry, P, sections, ROWS } = loftBody(spec, full ? 128 : 44);
  // the player's car wears painted pictures on its face and tail; parked cars and traffic get simple lamps instead
  if (full) {
    const F = paintFaces(spec, P, '#' + M.paint.color.getHexString(), opts.look || spec.look);
    M.front = M.paint.clone(); M.rear = M.paint.clone();
    for (const [m, map, glow] of [[M.front, F.front, F.frontGlow], [M.rear, F.rear, F.rearGlow]]) { m.color.set('#ffffff'); m.map = map; m.emissive.set('#ffffff'); m.emissiveMap = glow; m.normalMap = null; m.metalness *= 0.6; }
  }
  const shell = new THREE.Mesh(geometry, [M.paint, M.glass, M.trim, M.front || M.paint, M.rear || M.paint]);
  shell.castShadow = true; shell.receiveShadow = true; shell.name = 'shell';
  body.add(shell);
  const L = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = cast; m.receiveShadow = true; body.add(m); return m;
  };
  const hw = P.halfW, zF = P.zF, zR = P.zR;
  // under-tray and wheel-well liners (so you cannot see through the arches)
  L(new THREE.BoxGeometry(hw * 1.7, 0.04, (zF - zR) * 0.9), M.under, 0, 0.2, (zF + zR) / 2, 0, 0, 0, false);
  // a plate that follows the outline of the body: the front splitter, the side skirts and the rear valance
  const plan = (z0, z1, out, y, h, mat) => {
    const sh = new THREE.Shape(), n = 26; for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n, x = P.width(z) * 0.95 + out; if (i) sh.lineTo(x, z); else sh.moveTo(x, z); }
    for (let i = n; i >= 0; i--) { const z = z0 + (z1 - z0) * i / n; sh.lineTo(-P.width(z) * 0.95 - out, z); }
    return L(new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }).rotateX(Math.PI / 2), mat, 0, y + h, 0);
  };
  plan(zF - 0.42, zF + 0.035, 0.03, P.bottom(zF - 0.2) - 0.012, 0.022, M.trim); plan(-P.b + 0.4, P.a - 0.4, 0.035, P.bottom(0) - 0.005, 0.03, M.trim); plan(zR + 0.02, -P.b - 0.4, 0.0, P.bottom(zR + 0.15) - 0.03, 0.03, M.trim);
  // body kits (looks only). street: deeper splitter, skirts and rear apron in body colour, small canards.
  // race: all of that further out in black, flared arches, big canards, a bonnet scoop and tall diffuser fins
  if (kit !== 'stock' && full) {
    const race = kit === 'race', o = race ? 0.075 : 0.045, mat = race ? M.trim : M.paint;
    plan(zF - 0.5, zF + (race ? 0.07 : 0.045), race ? 0.045 : 0.035, P.bottom(zF - 0.2) - 0.03, 0.05, mat);
    plan(-P.b + 0.42, P.a - 0.42, o, P.bottom(0) - 0.02, 0.075, mat);
    plan(zR + (race ? -0.02 : 0.01), -P.b - 0.42, o * 0.6, P.bottom(zR + 0.15) - 0.03, 0.06, mat);
    for (const s of [-1, 1]) for (let k = 0; k < (race ? 2 : 1); k++) { const cz = zF - 0.24 - k * 0.05; L(new THREE.BoxGeometry(race ? 0.15 : 0.1, 0.012, 0.2), M.trim, s * (P.width(cz) * 0.97 + 0.03), P.s.sill + 0.16 + k * 0.1, cz, -0.22, s * 0.25, s * 0.12); }
    if (race) {
      for (const az of [P.a, -P.b]) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) L(new THREE.TorusGeometry(0.405 + k * 0.012, 0.04 - k * 0.012, 8, 30, Math.PI).rotateY(Math.PI / 2), M.trim, s * (P.width(az) + 0.002 + k * 0.022), spec.wheelRadius - 0.01, az);
      const bz = P.a - 0.16; L(new THREE.BoxGeometry(0.42, 0.07, 0.34), M.paint, 0, P.deck(bz) + 0.02, bz, 0.1, 0, 0); L(new THREE.BoxGeometry(0.36, 0.045, 0.02), M.grille, 0, P.deck(bz + 0.17) + 0.032, bz + 0.172, 0.1, 0, 0, false);
      for (let k = -3; k <= 3; k++) L(new THREE.BoxGeometry(0.012, 0.13, 0.26), M.trim, k * 0.14, P.bottom(zR + 0.12) + 0.01, zR + 0.06, 0, 0, 0, false);
    }
  }
  // a rolled lip round each wheel arch
  for (const az of [P.a, -P.b]) for (const s of [-1, 1]) L(new THREE.TorusGeometry(0.392, 0.017, 6, full ? 28 : 10, Math.PI).rotateY(Math.PI / 2), M.paint, s * (P.width(az) * 1.006 - 0.008), spec.wheelRadius - 0.01, az);
  for (const az of [P.a, -P.b]) for (const s of [-1, 1]) {
    // a half tube over the wheel, its axis across the car (theta 0..PI after the turn covers the top half)
    const liner = L(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 20, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), M.under, s * (hw - 0.22), spec.wheelRadius, az, 0, 0, 0, false);
    liner.material = M.under; liner.material.side = THREE.DoubleSide;
  }
  if (!full) {   // simple lamps, grille and plates for traffic and parked cars, set into the curved nose
    const yT = P.deck(zF - 0.1) - 0.09, zL = zF - 0.1;
    for (const s of [-1, 1]) L(new THREE.BoxGeometry(hw * 0.42, 0.075, 0.12), M.head, s * hw * 0.62, yT, zL, 0, s * 0.42, 0, false);
    L(new THREE.BoxGeometry(hw * 0.7, 0.06, 0.05), M.grille, 0, yT, zF - 0.02, 0, 0, 0, false); L(new THREE.BoxGeometry(hw * 1.1, 0.13, 0.05), M.grille, 0, P.s.sill + 0.12, zF - 0.02, 0, 0, 0, false);
    L(new THREE.BoxGeometry(0.5, 0.11, 0.02), M.plate, 0, P.s.sill + 0.13, zF + 0.012, 0, 0, 0, false);
  }
  // bonnet vents (two dark slots) and side skirts between the wheel arches
  if (full) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const z = P.a + 0.1 - k * 0.075; L(new THREE.BoxGeometry(0.2, 0.008, 0.035), M.grille, s * hw * 0.42, P.deck(z) + 0.012, z, -0.25, 0, 0, false); }
  // panel gaps: dark lines round the doors, the bonnet and the boot lid
  if (full) {
    const s0 = P.s, zD0 = s0.cowl - 0.1, zD1 = s0.back + 0.02, zB = s0.glassEnd - 0.04;
    const near = z => sections.reduce((b, sc) => Math.abs(sc.z - z) < Math.abs(b.z - z) ? sc : b, sections[0]);
    const seg = [];
    const pt = (sc, k, side) => { const [x, y] = sc.pts[k]; return [side * (x + 0.004), y + (k >= 9 ? 0.003 : 0), sc.z]; };
    const across = (z, k0, k1, side) => { const sc = near(z); for (let k = k0; k < k1; k++) seg.push(...pt(sc, k, side), ...pt(sc, k + 1, side)); };
    const along = (k, z0, z1, side) => { const list = sections.filter(sc => sc.z >= z0 && sc.z <= z1); for (let i = 0; i < list.length - 1; i++) seg.push(...pt(list[i], k, side), ...pt(list[i + 1], k, side)); };
    for (const side of [-1, 1]) {
      across(zD0, 4, 8, side); across(zD1, 4, 8, side); along(4, zD1, zD0, side);       // the door
      along(9, s0.cowl + 0.04, zF - 0.12, side);                                                     // bonnet edges
      if (zB > zR + 0.25) along(9, zR + 0.08, zB, side);                                                     // boot lid edges
    }
    for (const side of [-1, 1]) { across(zF - 0.12, 9, ROWS - 1, side); across(s0.cowl + 0.04, 9, ROWS - 1, side); if (zB > zR + 0.25) across(zB, 9, ROWS - 1, side); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
    const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#050506', transparent: true, opacity: 0.85 }));
    body.add(lines);
  }
  // tail: twin round lamps or a full-width light bar (per car), reverse lights, diffuser, exhausts, plate
  const look = opts.look || { wing: (spec.look || {}).wing || 'duck', tails: (spec.look || {}).tails || 'bar' };
  const yT = P.deck(zR + 0.08) - 0.12;
  if (full) { /* painted on */ } else if (look.tails === 'round') {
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
    L(new THREE.BoxGeometry(0.12, 0.035, 0.05), M.reverse, s * 0.14, P.bottom(zR + 0.1) + 0.04, zR + 0.0, 0, 0, 0, false);
    L(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 14, 1, true).rotateX(Math.PI / 2), M.chrome, s * 0.4, P.bottom(zR + 0.1) + 0.05, zR - 0.01, 0, 0, 0, false);
    L(new THREE.CircleGeometry(0.038, 14), M.under, s * 0.4, P.bottom(zR + 0.1) + 0.05, zR - 0.02, 0, Math.PI, 0, false);
  }
  if (!full) L(new THREE.BoxGeometry(0.5, 0.11, 0.02), M.plate, 0, 0.5, zR - 0.004, 0, 0, 0, false);
  for (let k = -3; k <= 3; k++) L(new THREE.BoxGeometry(0.015, 0.05, 0.2), M.trim, k * 0.12, 0.31, zR + 0.12, 0, 0, 0, false);
  // spoiler: a big GT wing on tall stands with end plates, a small ducktail lip, or none
  const airfoil = (chord, span) => {
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(chord * 0.45, chord * 0.14, chord, chord * 0.04); sh.lineTo(chord, -chord * 0.02); sh.quadraticCurveTo(chord * 0.45, chord * 0.04, 0, -chord * 0.05); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: span, bevelEnabled: false }); g.translate(0, 0, -span / 2); g.rotateY(-Math.PI / 2); return g;
  };
  if (look.wing === 'gt') {
    const zS = zR + 0.24, yS = P.deck(zS), H = 0.27, chord = 0.34, span = hw * 1.9;
    for (const s of [-1, 1]) L(new THREE.BoxGeometry(0.025, H, 0.16), M.trim, s * 0.48, yS + H / 2, zS, -0.12, 0, 0);
    L(airfoil(chord, span), M.trim, 0, yS + H + 0.02, zS + chord / 2 + 0.04, 0, Math.PI, 0);
    for (const s of [-1, 1]) L(new THREE.BoxGeometry(0.01, 0.09, chord * 0.8), M.trim, s * span / 2, yS + H + 0.03, zS + 0.04);
  } else if (look.wing === 'duck') {
    const zS = zR + 0.1, yS = P.deck(zS) - 0.06;
    for (const s of [-1, 1]) L(new THREE.BoxGeometry(0.03, 0.12, 0.1), M.trim, s * 0.5, yS + 0.06, zS);
    L(airfoil(0.26, hw * 1.6), M.paint, 0, yS + 0.13, zS - 0.13 + 0.26, 0, Math.PI, 0);
  }
  // mirrors
  for (const s of [-1, 1]) {
    // (placed from the body's real width at the door, so they sit on the door, not out in the air)
    const mz = P.s.cowl - 0.2, mx = P.width(mz) * 0.92, my = P.deck(mz) + 0.075;
    L(new THREE.BoxGeometry(0.12, 0.018, 0.05), M.trim, s * (mx + 0.03), my - 0.035, mz, 0, 0, s * 0.25);
    L(new THREE.SphereGeometry(0.1, full ? 18 : 8, full ? 12 : 6).scale(0.95, 0.5, 0.62), M.paint, s * (mx + 0.13), my + 0.01, mz, 0, s * 0.12, 0);
    L(new THREE.CircleGeometry(0.082, 18).scale(0.95, 0.5, 1), M.chrome, s * (mx + 0.128), my + 0.01, mz - 0.045, 0, Math.PI + s * 0.12, 0, false);
  }
  // door handles
  for (const s of [-1, 1]) L(new THREE.BoxGeometry(0.02, 0.025, 0.14), M.chrome, s * (P.width(P.s.back + 0.2) * 0.995 + 0.004), P.deck(P.s.back + 0.2) - 0.125, P.s.back + 0.2, 0, 0, 0, false);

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
    if (quality < 1) { oneColour(w.hub, M); oneColour(w.pivot, M, [w.hub]); }   // Low: each wheel is two draws instead of five or six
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
    const lining = new THREE.Mesh(geometry, M.inside);
    lining.geometry = geometry; { const none = new THREE.MeshBasicMaterial({ visible: false }); lining.material = [M.inside, none, none, M.inside, M.inside]; }   // (glass and window frames: see straight out)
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
    // mirror glass that shows the road behind (the picture comes from world/mirrors.js): u says which part of it
    if (opts.mirror) {
      const gm = new THREE.MeshBasicMaterial({ map: opts.mirror, color: new THREE.Color(0.95, 0.97, 1.02) }), glassOf = (g, u0, u1, x, y, z, ry) => {
        const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + (1 - uv.getX(i)) * (u1 - u0));   // (a mirror swaps left and right)
        const m = new THREE.Mesh(g, gm); m.position.set(x, y, z); m.rotation.y = ry; m.name = 'mirror'; inside.add(m);
      };
      I(new THREE.BoxGeometry(0.262, 0.074, 0.02), M.trim, 0.02, 1.172, 0.098); glassOf(new THREE.PlaneGeometry(0.248, 0.06), 0.3, 0.7, 0.02, 1.172, 0.086, Math.PI);
      const mz = P.s.cowl - 0.2, mx = P.width(mz) * 0.92, my = P.deck(mz) + 0.075;
      for (const s of [-1, 1]) glassOf(new THREE.CircleGeometry(0.09, 24).scale(0.98, 0.52, 1), s > 0 ? 0.66 : 0, s > 0 ? 1 : 0.34, s * (mx + 0.126), my + 0.01, mz - 0.07, Math.PI + s * 0.12);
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
  let cones = null, tailGlow = null, pool = null;
  if (opts.headlights) {
    const coneMat = new THREE.MeshBasicMaterial({ color: '#fff0d6', map: fadeTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    cones = new THREE.Group();
    for (const s of [-1, 1]) {
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 2.4, 14, 20, 1, true).translate(0, -7, 0).rotateX(-Math.PI / 2 + 0.06), coneMat);
      cone.position.set(s * (hw * 0.58), P.deck(zF) - 0.05, zF - 0.02);
      cones.add(cone);
    }
    cones.userData.mat = coneMat; body.add(cones);
    // the pool of light on the road ahead (painted light: Low graphics has nothing else to light the road with)
    pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex, color: '#ffe9c4', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }));
    pool.scale.set(17, 1, 40); pool.position.set(0, 0.04, zF + 17); pool.renderOrder = 2; pool.name = 'headlight-pool'; root.add(pool);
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
  // exhaust flames: two short bursts of fire when changing up hard
  let flameT = 0, flames = null;
  if (opts.headlights) {
    const fg = new THREE.ConeGeometry(0.055, 0.5, 10, 1, true).translate(0, 0.25, 0).rotateX(-Math.PI / 2);
    flames = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.2, 0.7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    const p = []; for (const s of [-1, 1]) { const g = fg.toNonIndexed().translate(s * 0.4, 0, 0).attributes.position.array; for (const v of g) p.push(v); }
    flames.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); flames.position.set(0, P.bottom(zR + 0.1) + 0.05, zR - 0.06); flames.visible = false; flames.name = 'flames'; body.add(flames);
  }
  let nightNow = 0;
  // ---- crash damage: the body's corners near the hit are pushed in, crumpled and scraped dark ----
  const lampsOut = [false, false], dentable = [];
  if (opts.headlights) {
    const scraped = new Set([M.paint, M.front, M.rear, M.trim]);
    body.traverse(o => {
      if (!(o.isMesh || o.isLineSegments) || !o.geometry.attributes.position || o.name === 'flames') return;
      for (let a = o; a; a = a.parent) if (a === inside || a === cones) return;
      if (o.isMesh && [].concat(o.material).some(m => scraped.has(m))) o.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(o.geometry.attributes.position.count * 3).fill(1), 3));
      dentable.push({ o, pos: null, nor: null });
    });
    for (const m of scraped) if (m) { m.vertexColors = true; m.needsUpdate = true; }
    // (the wheels share the trim colour: they need plain white corners)
    root.traverse(o => { if (o.isMesh && scraped.has(o.material) && !o.geometry.attributes.color) o.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(o.geometry.attributes.position.count * 3).fill(1), 3)); });
  }
  const bump = (x, y, z) => { const v = Math.sin(Math.round(x * 90) * 12.99 + Math.round(y * 90) * 78.23 + Math.round(z * 90) * 37.7) * 43758.5; return v - Math.floor(v); };
  return {
    /** pushes the body in: { x, z, nx, nz, depth, radius } from core/damage.js */
    dent({ x, z, nx, nz, depth, radius }) {
      for (const d of dentable) {
        const g = d.o.geometry, A = g.attributes, P0 = A.position.array; if (!d.pos) { d.pos = P0.slice(); d.nor = A.normal ? A.normal.array.slice() : null; }
        const n = A.position.count, moved = new Uint8Array(n); let any = false;
        for (let i = 0; i < n; i++) {
          const ox = d.pos[i * 3], oy = d.pos[i * 3 + 1], oz = d.pos[i * 3 + 2], q = 1 - ((ox - x) ** 2 + (oz - z) ** 2) / (radius * radius) - ((oy - 0.58) / 0.75) ** 2;
          if (q <= 0) continue;
          const k = depth * q * (0.55 + 0.9 * bump(ox, oy, oz)); let mx = P0[i * 3] + nx * k - ox, my = P0[i * 3 + 1] - k * 0.22 - oy, mz = P0[i * 3 + 2] + nz * k - oz;
          const l = Math.hypot(mx, my, mz), most = 0.3; if (l > most) { mx *= most / l; my *= most / l; mz *= most / l; }   // (never crushed further than this)
          P0[i * 3] = ox + mx; P0[i * 3 + 1] = oy + my; P0[i * 3 + 2] = oz + mz; moved[i] = 1; any = true;
          if (A.color) { const s = Math.max(0.28, A.color.array[i * 3] - q * depth * 3.2 * bump(oz, ox, oy)); A.color.array[i * 3] = A.color.array[i * 3 + 1] = A.color.array[i * 3 + 2] = s; }
        }
        if (!any) continue;
        // crumpled metal: every moved triangle catches the light on its own
        if (A.normal && !g.index) for (let t = 0; t < n; t += 3) if (moved[t] || moved[t + 1] || moved[t + 2]) {
          const a = t * 3, ux = P0[a + 3] - P0[a], uy = P0[a + 4] - P0[a + 1], uz = P0[a + 5] - P0[a + 2], vx = P0[a + 6] - P0[a], vy = P0[a + 7] - P0[a + 1], vz = P0[a + 8] - P0[a + 2];
          let fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx; const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
          for (let v = a; v < a + 9; v += 3) { A.normal.array[v] = fx * 0.7 + d.nor[v] * 0.3; A.normal.array[v + 1] = fy * 0.7 + d.nor[v + 1] * 0.3; A.normal.array[v + 2] = fz * 0.7 + d.nor[v + 2] * 0.3; }
        }
        A.position.needsUpdate = true; if (A.normal) A.normal.needsUpdate = true; if (A.color) A.color.needsUpdate = true;
      }
    },
    /** like new again */
    mend() {
      for (const d of dentable) { const A = d.o.geometry.attributes; if (!d.pos) continue; A.position.array.set(d.pos); A.position.needsUpdate = true; if (d.nor) { A.normal.array.set(d.nor); A.normal.needsUpdate = true; } if (A.color) { A.color.array.fill(1); A.color.needsUpdate = true; } }
      lampsOut[0] = lampsOut[1] = false;
    },
    /** left, right: true when that headlight is broken (call setNight after) */
    breakLamps(left, right) { const was = lampsOut.join(); lampsOut[0] = left; lampsOut[1] = right; return was !== lampsOut.join(); },
    /** night 0..1: headlights and tail lights on */
    setNight(n) {
      M.head.emissiveIntensity = headBase + n * 4; if (M.front) M.front.emissiveIntensity = 0.35 + n * 5;
      brakeBase = 0.35 + n * 1.1;
      const lit = (lampsOut[0] ? 0 : 0.5) + (lampsOut[1] ? 0 : 0.5);   // broken headlights
      if (M.front) M.front.emissiveIntensity *= 0.25 + 0.75 * lit;
      if (beam) { beam.intensity = n * 130 * lit; beam.visible = n > 0.02 && lit > 0; }
      if (pool) { pool.material.opacity = n * lit * [0.7, 0.24, 0.18][quality]; pool.visible = n > 0.02 && lit > 0; pool.position.x = lampsOut[0] === lampsOut[1] ? 0 : lampsOut[0] ? -0.8 : 0.8; }
      if (cones) cones.children.forEach((c, i) => { c.visible = !lampsOut[1 - i]; });   // (cone 0 is on the right)
      nightNow = n;
      if (glowPool) glowPool.material.opacity = 0.25 + n * 0.65;
      if (cones) { cones.userData.mat.opacity = n * 0.02; cones.visible = n > 0.02; }
      // the cockpit at night: a soft glow from the dashboard so the wheel, hands and seats can be seen
      // dark dashboard and lining with a faint glow, black seats and wheel, light gloves: the wheel and hands stand out
      for (const [m, c, k] of [[M.cabin, '#2a2350', 0.22], [M.inside, '#1c1636', 0.2], [M.seat, '#3a3358', 0.25], [gloveMat, '#9a96b0', 0.22], [sleeveMat, '#3a2f66', 0.2]]) if (m) { m.emissive.set(c); m.emissiveIntensity = (0.45 + 0.75 * n) * k * 1.6; }
    },
    beam,
    root, body, wheels, materials: M, steeringWheel, interior: inside, profile: P,
    /** the driver's eye in car coordinates (cockpit camera) */
    eye: new THREE.Vector3(0.37, 1.09, -0.3),
    /** fire from the exhausts for a moment */
    flame() { flameT = 0.16; },
    /** moves the 3D car to match the physics state */
    update(c, dt) {
      root.position.set(c.x, c.y, c.z);
      root.rotation.set(-(c.climb || 0), c.yaw, c.bank || 0, 'YXZ');   // on a slope the whole car tilts with the road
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
      if (flames) { flameT = Math.max(0, flameT - dt); flames.visible = flameT > 0; if (flameT > 0) { const k = Math.sin(flameT / 0.16 * Math.PI); flames.scale.set(0.7 + k * 0.6, 0.7 + k * 0.6, 0.3 + k * (0.8 + Math.random() * 0.5)); flames.material.opacity = 0.4 + 0.6 * k; } }
      const braking = c.braking > 0.05 || (c.handbrake && c.speed > 1);
      M.tail.emissiveIntensity = braking ? 3.2 : brakeBase; if (M.rear) M.rear.emissiveIntensity = braking ? 5 : 0.35 + nightNow * 1.7;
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
  M.tail.emissiveIntensity = 0.15;
  const proto = buildCar(spec, { quality: 0, interior: false, materials: M, simpleWheels: true });
  proto.root.updateMatrixWorld(true);
  // one shape per material, drawn once for every parked car (world/near.js leaves out the ones you cannot see)
  const buckets = new Map(), group = new THREE.Group(); group.name = 'parked';
  proto.root.traverse(o => {
    if (!o.isMesh) return;
    const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, mats = [].concat(o.material), total = src.attributes.position.count;
    for (const gr of Array.isArray(o.material) ? src.groups : [{ start: 0, count: total, materialIndex: 0 }]) {
      const mat = mats[gr.materialIndex]; if (!mat || mat.visible === false) continue;
      const g = new THREE.BufferGeometry(), end = Math.min(total, gr.start + gr.count);
      for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = src.attributes[name]; g.setAttribute(name, new THREE.BufferAttribute(a ? a.array.slice(gr.start * size, end * size) : new Float32Array((end - gr.start) * size), size)); }
      g.applyMatrix4(o.matrixWorld);
      if (!buckets.has(mat)) buckets.set(mat, []); buckets.get(mat).push(g);
    }
  });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3(), col = new THREE.Color();
  for (const [mat, geos] of buckets) {
    const im = new THREE.InstancedMesh(mergeAll(geos), mat, list.length);
    list.forEach((p, n) => { im.setMatrixAt(n, m4.compose(at.set(p.x, p.y || 0, p.z), q.setFromAxisAngle(up, p.yaw), one)); if (mat === M.paint) im.setColorAt(n, col.set(PAINTS[Math.floor(p.paint * PAINTS.length)])); });
    im.castShadow = quality >= 1; im.receiveShadow = quality >= 1; group.add(im);
  }
  scene.add(group);
  return group;
}

function mergeAll(geos) {
  let n = 0; for (const g of geos) n += g.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * size); let o = 0; for (const g of geos) { a.set(g.attributes[name].array, o); o += g.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(a, size)); }
  return out;
}
