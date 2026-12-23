// DRIFT CITY: the things that make a street feel lived in: glowing vending machines, bus shelters with lit
// posters, café tables, bins, hydrants, flower boxes, air conditioners on the walls, manhole covers, and strings
// of paper lanterns hanging over some streets. Where everything stands is planned in core/city.js (city.props);
// here it is only drawn. Each kind is one shape drawn many times (instancing).
import * as THREE from '../../vendor/three.module.js';
import { surface } from './materials.js';
import { rng } from '../core/rng.js';
import { CURB, roadAt, ROAD, N } from '../core/city.js';

const col = new THREE.Color();
/** merges [geometry, colour, glow?] parts into one shape with colours per corner */
export function paintParts(parts) {
  const pos = [], nor = [], c = [], e = [];
  for (let [g, colour, glow = 0] of parts) {
    if (g.index) g = g.toNonIndexed();
    const P = g.attributes.position, M = g.attributes.normal; col.set(colour);
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(M.getX(i), M.getY(i), M.getZ(i)); c.push(col.r, col.g, col.b); e.push(glow); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(e, 1));
  return g;
}
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (a, b, h, n, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z);

export function buildStreetLife(scene, city, quality) {
  const group = new THREE.Group(); group.name = 'streetlife'; scene.add(group);
  const glow = { value: 0.2 }, shadows = quality >= 1, rand = rng(71);
  // one material for everything: parts marked as glowing shine in their own colour at night
  const mat = surface(quality, { vertexColors: true, roughness: 0.55, metalness: 0.15 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uLit = glow;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; uniform float uLit;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vGlow * uLit;');
  };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  const put = (geo, list, y = CURB, cast = true) => {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => im.setMatrixAt(i, m4.compose(new THREE.Vector3(p.x, p.y ?? y, p.z), q.setFromAxisAngle(up, p.ry || 0), one)));
    im.castShadow = cast && shadows; im.receiveShadow = shadows; im.computeBoundingSphere(); group.add(im); return im;
  };
  const of = t => city.props.filter(p => p.type === t);
  // vending machines (they face +z): a lit window full of cans, buttons, a slot. Three liveries
  ['#d8242c', '#1f5fc8', '#f0f0ee'].forEach((body, k) => {
    const parts = [[box(0.96, 1.84, 0.68, 0, 0.92, 0), body], [box(0.84, 0.86, 0.02, 0, 1.3, 0.345), '#eaf6ff', 0.85], [box(0.84, 0.16, 0.022, 0, 1.76, 0.345), k === 2 ? '#e02a34' : '#ffffff', 0.7], [box(0.5, 0.18, 0.03, -0.1, 0.36, 0.34), '#15171a'], [box(0.16, 0.3, 0.03, 0.32, 0.68, 0.34), '#2a2d32'], [box(0.06, 0.05, 0.034, 0.32, 0.76, 0.345), '#5cff9a', 1.4]];
    const C = ['#e23a3a', '#2a7ae0', '#f2c23a', '#3ab070', '#f07a2a', '#7a4ad0', '#ffffff'];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) parts.push([new THREE.PlaneGeometry(0.08, 0.17).translate(-0.34 + i * 0.113, 1.02 + r * 0.27, 0.362), C[(i * 3 + r + k) % 7], 0.45]);
    put(paintParts(parts), of('vending').filter((p, i) => i % 3 === k));
  });
  // bus shelters: glass back, bench, roof with a light, a big lit poster at one end (open side is +z)
  const sh = [[box(3.6, 0.1, 1.5, 0, 2.5, 0), '#23262b'], [box(3.2, 0.03, 0.12, 0, 2.44, 0.2), '#fff4dc', 2.2], [box(2.4, 0.06, 0.4, -0.3, 0.5, -0.4), '#8a5a36']];
  for (const x of [-1.72, 1.72]) for (const z of [-0.68, 0.6]) sh.push([box(0.07, 2.5, 0.07, x, 1.25, z), '#23262b']);
  for (const x of [-1.2, 0.6]) sh.push([box(0.05, 0.5, 0.3, x, 0.25, -0.4), '#23262b']);
  sh.push([box(3.4, 0.05, 0.04, 0, 0.35, -0.68), '#23262b'], [box(3.4, 0.05, 0.04, 0, 2.0, -0.68), '#23262b'], [box(0.12, 1.9, 1.15, 1.72, 1.2, -0.03), '#15171a']);
  for (const s of [-1, 1]) sh.push([box(0.012, 1.72, 1.0, 1.72 + s * 0.066, 1.22, -0.03), '#ff4f9a', 0.7], [box(0.016, 0.5, 0.8, 1.72 + s * 0.067, 1.62, -0.03), '#ffd23a', 0.8], [box(0.016, 0.1, 0.7, 1.72 + s * 0.067, 0.72, -0.03), '#ffffff', 0.8], [box(0.016, 0.06, 0.5, 1.72 + s * 0.067, 0.56, -0.03), '#ffffff', 0.7]);
  put(paintParts(sh), of('bus'));
  // café: a round table, two chairs, a parasol
  const cafe = [[cyl(0.34, 0.34, 0.03, 16, 0, 0.74, 0), '#e8e2d4'], [cyl(0.03, 0.03, 0.74, 8, 0, 0.37, 0), '#23262b'], [cyl(0.2, 0.22, 0.03, 12, 0, 0.02, 0), '#23262b'], [cyl(0.05, 0.04, 0.08, 8, 0.12, 0.8, 0.06), '#ffffff'], [cyl(0.045, 0.045, 0.1, 8, -0.1, 0.81, -0.05), '#ffb45a', 1.6]];
  for (const s of [-1, 1]) { cafe.push([box(0.38, 0.04, 0.38, s * 0.66, 0.45, 0), '#a8442e'], [box(0.04, 0.42, 0.36, s * 0.84, 0.68, 0), '#a8442e']); for (const x of [-0.16, 0.16]) for (const z of [-0.16, 0.16]) cafe.push([box(0.03, 0.45, 0.03, s * 0.66 + x, 0.22, z), '#23262b']); }
  put(paintParts(cafe), of('cafe'));
  put(paintParts([[cyl(0.24, 0.2, 0.82, 12, 0, 0.41, 0), '#2f4a3e'], [cyl(0.26, 0.26, 0.07, 12, 0, 0.84, 0), '#1c2723'], [cyl(0.15, 0.15, 0.08, 12, 0, 0.86, 0), '#0a0c0b']]), of('bin'));
  put(paintParts([[cyl(0.11, 0.13, 0.5, 10, 0, 0.27, 0), '#d8322a'], [new THREE.SphereGeometry(0.12, 10, 6).translate(0, 0.54, 0), '#d8322a'], [cyl(0.17, 0.17, 0.05, 10, 0, 0.04, 0), '#a8241e'], [new THREE.CylinderGeometry(0.06, 0.06, 0.34, 8).rotateZ(Math.PI / 2).translate(0, 0.4, 0), '#e8b83a']]), of('hydrant'));
  // flower boxes: a timber trough with leaves and blossoms
  const fl = [[box(1.6, 0.42, 0.5, 0, 0.21, 0), '#5a3d28'], [box(1.5, 0.04, 0.4, 0, 0.42, 0), '#2a1c12']], fc = ['#ff6fa8', '#ffffff', '#ffc23a', '#c878ff'];
  for (let k = 0; k < (quality ? 22 : 12); k++) { const x = -0.7 + rand() * 1.4, z = -0.16 + rand() * 0.32, h = 0.5 + rand() * 0.22; fl.push([new THREE.OctahedronGeometry(0.11 + rand() * 0.05, 0).scale(1, 0.7, 1).translate(x, h, z), rand() < 0.5 ? '#3f7a3a' : '#558f45']); if (k % 2) fl.push([new THREE.OctahedronGeometry(0.05, 0).translate(x + 0.04, h + 0.09, z), fc[k % 4]]); }
  put(paintParts(fl), of('flowers'));
  // manhole covers and drain grates in the road
  const mh = [[new THREE.CircleGeometry(0.36, 24).rotateX(-Math.PI / 2), '#34363a'], [new THREE.RingGeometry(0.36, 0.42, 24).rotateX(-Math.PI / 2), '#1d1e21']];
  for (let k = 0; k < 5; k++) mh.push([box(0.5 - Math.abs(k - 2) * 0.1, 0.004, 0.03, 0, 0.003, -0.2 + k * 0.1), '#5a5d62']);
  const covers = []; for (let i = 0; i <= N; i++) for (let j = 0; j < N; j++) for (const v of [0, 1]) if (rand() < 0.7) { const a = roadAt(i) + (rand() - 0.5) * 9, b = roadAt(j) + ROAD / 2 + 8 + rand() * 42; covers.push(v ? { x: a, z: b, y: 0.014 } : { x: b, z: a, y: 0.014 }); }
  put(paintParts(mh), covers, 0, false);
  // ---- lanterns: strings of red and gold paper lanterns across a few streets ----
  const lanterns = [], wire = [];
  for (const L of city.lanternStreets) for (let t = L.from; t <= L.to; t += 9) {
    const c = roadAt(L.road), half = ROAD / 2 + 3.6; let prev = null;
    for (let k = 0; k <= 10; k++) {
      const f = k / 10 * 2 - 1, y = 6.6 + 1.5 * f * f, a = c + f * half, p = L.axis === 'z' ? [a, y, t] : [t, y, a];
      if (prev) wire.push(...prev, ...p); prev = p;
      if (k > 0 && k < 10) lanterns.push({ x: p[0], z: p[2], y: y - 0.34, ry: k });
    }
  }
  const lan = c => paintParts([[new THREE.SphereGeometry(0.27, quality ? 12 : 8, quality ? 8 : 5).scale(1, 1.05, 1), c, 1.1], [cyl(0.12, 0.12, 0.06, 10, 0, 0.29, 0), '#2a1410'], [cyl(0.12, 0.12, 0.06, 10, 0, -0.29, 0), '#2a1410'], [cyl(0.012, 0.012, 0.22, 4, 0, -0.42, 0), '#e8b84a', 0.5]]);
  put(lan('#ff3a22'), lanterns.filter((l, i) => i % 3), 0, false); put(lan('#ffb03a'), lanterns.filter((l, i) => i % 3 === 0), 0, false);
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  group.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#0c0b10' })));
  return { group, lanterns: lanterns.length, setNight(n) { glow.value = 0.12 + n * 1.5; } };
}
