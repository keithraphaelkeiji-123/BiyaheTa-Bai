// DRIFT CITY: draws the traffic. Each kind of car (coupe, sedan, taxi, van) is baked into one merged
// shape and drawn once for all cars of that kind (instancing), so thirty cars cost five draws. Each corner knows
// whether it is paint, so every car can have its own colour while glass, tyres and lamps keep theirs.
// Headlights, tail and brake lights and hazard lights are one set of glowing points.
import * as THREE from '../../vendor/three.module.js';
import { CARS } from '../core/cars.js';
import { TYPES } from '../core/traffic.js';
import { buildCar, carMaterials } from '../vehicles/car-model.js';

const PAINTS = ['#e6e6e3', '#1d1f24', '#8a8f96', '#2c4f7c', '#a3241f', '#c9c2b0', '#2f6b4a', '#d0902e', '#54407a', '#f0f0ee', '#3a7f96'];
const V = new THREE.Vector3(), N3 = new THREE.Matrix3(), C = new THREE.Color();

/** collects triangles with colours into one shape */
function collector() {
  const pos = [], nor = [], col = [], flag = [];
  return {
    /** from..to: which corners of the geometry to take */
    add(geo, m4, color, from = 0, to = Infinity, paint = color === WHITE ? 1 : 0) {
      const idx = geo.index, P = geo.attributes.position, N = geo.attributes.normal, n = Math.min(to, idx ? idx.count : P.count);
      N3.getNormalMatrix(m4);
      for (let i = from; i < n; i++) {
        const v = idx ? idx.getX(i) : i;
        V.fromBufferAttribute(P, v).applyMatrix4(m4); pos.push(V.x, V.y, V.z);
        V.fromBufferAttribute(N, v).applyMatrix3(N3).normalize(); nor.push(V.x, V.y, V.z);
        col.push(color.r, color.g, color.b); flag.push(paint);
      }
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aPaint', new THREE.Float32BufferAttribute(flag, 1));
      return g;
    }
  };
}
const WHITE = new THREE.Color('#ffffff');

/** a car from the game's own car builder, baked: paint, and everything else with its colours */
function bakeCar(spec, extra) {
  const M = carMaterials(0, '#ffffff'), proto = buildCar(spec, { quality: 0, interior: false, materials: M });
  proto.root.updateMatrixWorld(true);
  const rest = collector(), paint = rest;
  // (the player's detailed wheels have thousands of triangles each: traffic gets simple ones)
  const skip = new Set(); for (const w of proto.wheels) w.pivot.traverse(o => skip.add(o));
  for (const w of proto.wheels) wheel(rest, w.pivot.position, w.side, spec.wheelRadius);
  proto.root.traverse(o => {
    if (!o.isMesh || skip.has(o)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material], groups = Array.isArray(o.material) ? o.geometry.groups : [{ start: 0, count: Infinity, materialIndex: 0 }];
    for (const g of groups) {
      const m = mats[g.materialIndex]; if (!m || m.visible === false || !m.color) continue;
      const c = m === M.tyre ? C.set('#17181a') : m === M.plate ? C.set('#d8d8d2') : m === M.grille ? C.set('#121314') : m === M.tail ? C.set('#7a0f0c') : m.color;
      (m === M.paint ? paint : rest).add(o.geometry, o.matrixWorld, m === M.paint ? WHITE : c, g.start, g.start + g.count);
    }
  });
  if (extra) extra(rest);
  return rest.geometry();
}
/** a plain wheel: tyre, rim and five spokes */
function wheel(rest, p, side, R) {
  const at = (x, y, z) => new THREE.Matrix4().makeTranslation(p.x + x, p.y + y, p.z + z);
  rest.add(new THREE.CylinderGeometry(R, R, 0.23, 20).rotateZ(Math.PI / 2), at(0, 0, 0), new THREE.Color('#141517'));
  rest.add(new THREE.CylinderGeometry(R * 0.68, R * 0.68, 0.01, 18).rotateZ(Math.PI / 2), at(side * 0.117, 0, 0), new THREE.Color('#3a3d42'));
  for (let k = 0; k < 5; k++) rest.add(new THREE.BoxGeometry(0.014, R * 0.62, 0.05).translate(side * 0.124, R * 0.33, 0).rotateX(k / 5 * Math.PI * 2), at(0, 0, 0), new THREE.Color('#a9adb3'));
}
/** a delivery van: a rounded body with a sloping nose, windscreen, side windows, load doors, bumpers, wheels */
function bakeVan(T) {
  const rest = collector(), paint = rest, hl = T.length / 2, W = T.width, I = new THREE.Matrix4(), at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  const side = new THREE.Shape();
  side.moveTo(-hl + 0.12, 0.36); side.lineTo(hl - 0.12, 0.36); side.quadraticCurveTo(hl, 0.4, hl, 0.62); side.lineTo(hl - 0.04, 0.98); side.quadraticCurveTo(hl - 0.1, 1.12, hl - 0.75, 1.22);
  side.lineTo(hl - 1.42, 2.02); side.quadraticCurveTo(hl - 1.52, 2.14, hl - 1.75, 2.16); side.lineTo(-hl + 0.2, 2.16); side.quadraticCurveTo(-hl, 2.14, -hl, 1.95); side.lineTo(-hl, 0.5); side.quadraticCurveTo(-hl, 0.38, -hl + 0.12, 0.36);
  // (the outline is drawn along x; turned so that it runs along z)
  const body = new THREE.ExtrudeGeometry(side, { depth: W - 0.16, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -(W - 0.16) / 2).rotateY(-Math.PI / 2);
  paint.add(body, I, WHITE);
  const dark = new THREE.Color('#0d141b'), trim = new THREE.Color('#17181b'), steel = new THREE.Color('#9da2a8'), lampC = new THREE.Color('#dfe7ee'), red = new THREE.Color('#7a0f0c');
  // windscreen: a sheet just above the slope between the bonnet and the roof
  const a = [hl - 0.8, 1.27], b = [hl - 1.4, 1.99], len = Math.hypot(a[0] - b[0], a[1] - b[1]);
  rest.add(new THREE.BoxGeometry(W - 0.3, len, 0.03).rotateX(-Math.atan2(a[0] - b[0], b[1] - a[1])), at(0, (a[1] + b[1]) / 2 + 0.05, (a[0] + b[0]) / 2 + 0.06), dark);
  for (const s of [-1, 1]) {
    const win = new THREE.Shape(); win.moveTo(hl - 0.95, 1.3); win.lineTo(hl - 1.45, 1.93); win.lineTo(hl - 2.1, 1.93); win.lineTo(hl - 2.1, 1.3); win.closePath();
    const g = new THREE.ExtrudeGeometry(win, { depth: 0.02, bevelEnabled: false }).rotateY(-Math.PI / 2);
    rest.add(g, at(s * (W / 2 + 0.005) + 0.01, 0, 0), dark);
    rest.add(new THREE.BoxGeometry(0.012, 1.35, 0.02), at(s * (W / 2 + 0.004), 1.2, hl - 2.2), trim);      // door gap
    rest.add(new THREE.BoxGeometry(0.012, 0.02, 2.6), at(s * (W / 2 + 0.004), 1.35, -hl + 1.5), trim);      // sliding door rail
    rest.add(new THREE.BoxGeometry(0.2, 0.22, 0.1), at(s * (W / 2 + 0.12), 1.35, hl - 1.0), trim);          // mirror
    rest.add(new THREE.BoxGeometry(0.34, 0.2, 0.06), at(s * (W / 2 - 0.27), 0.82, hl + 0.045), lampC);
    rest.add(new THREE.BoxGeometry(0.14, 0.4, 0.05), at(s * (W / 2 - 0.12), 0.95, -hl - 0.05), red);
    for (const z of [hl - 0.95, -hl + 1.05]) {
      rest.add(new THREE.CylinderGeometry(0.35, 0.35, 0.24, 20).rotateZ(Math.PI / 2), at(s * (W / 2 - 0.1), 0.35, z), trim);
      rest.add(new THREE.CylinderGeometry(0.2, 0.2, 0.25, 14).rotateZ(Math.PI / 2), at(s * (W / 2 - 0.095), 0.35, z), steel);
      rest.add(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 20).rotateZ(Math.PI / 2), at(s * (W / 2 - 0.1), 0.37, z), new THREE.Color('#0a0a0b'));
    }
  }
  rest.add(new THREE.BoxGeometry(W - 0.06, 0.2, 0.14), at(0, 0.46, hl + 0.02), trim); rest.add(new THREE.BoxGeometry(W - 0.06, 0.2, 0.14), at(0, 0.46, -hl - 0.02), trim);
  rest.add(new THREE.BoxGeometry(W - 0.8, 0.16, 0.04), at(0, 0.78, hl + 0.05), trim);
  rest.add(new THREE.BoxGeometry(0.02, 1.4, 0.02), at(0, 1.25, -hl - 0.065), trim);
  for (const s of [-1, 1]) rest.add(new THREE.BoxGeometry(0.62, 0.42, 0.02), at(s * 0.42, 1.68, -hl - 0.065), dark);
  rest.add(new THREE.BoxGeometry(0.5, 0.12, 0.02), at(0, 0.62, -hl - 0.075), new THREE.Color('#d8d8d2'));
  return rest.geometry();
}

export function createTraffic3d(scene, traffic, quality) {
  const small = { ...CARS.kaze, look: { wing: 'none', tails: 'bar' } }, big = { ...CARS.raiden, look: { wing: 'none', tails: 'bar' } };
  const sedan = bakeCar(big);
  const taxiSign = r => { const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z); r.add(new THREE.BoxGeometry(0.5, 0.15, 0.2), at(0, 1.33, -0.25), new THREE.Color('#fff2b0')); r.add(new THREE.BoxGeometry(0.56, 0.03, 0.26), at(0, 1.25, -0.25), new THREE.Color('#141414')); };
  const shapes = [bakeCar(small), sedan, bakeCar(big, taxiSign), bakeVan(TYPES[3])];
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.33, envMapIntensity: 1.1 });
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <color_pars_vertex>', '#include <color_pars_vertex>\nattribute float aPaint;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n  vColor.rgb = mix(color.rgb, vColor.rgb, aPaint);\n#endif');
  };
  const group = new THREE.Group(); group.name = 'traffic'; scene.add(group);
  const sets = shapes.map((g, t) => {
    const list = traffic.cars.filter(c => c.type === t), n = Math.max(1, list.length);
    const make = geo => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = list.length; m.frustumCulled = false; m.castShadow = quality >= 1; m.receiveShadow = quality >= 1; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m); return m; };
    const mesh = make(g);
    list.forEach((c, i) => mesh.setColorAt(i, C.set(t === 2 ? '#f2b81f' : PAINTS[Math.floor(c.paint * PAINTS.length)])));
    return { list, mesh };
  });
  // lights: two white in front, two red behind
  const n = traffic.cars.length * 4, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); lg.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const lights = new THREE.Points(lg, new THREE.PointsMaterial({ map: dot, size: 1.0, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  lights.frustumCulled = false; lights.name = 'traffic-lights'; group.add(lights);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3();
  return {
    group, lights,
    /** moves the 3D cars to where the traffic is; night 0..1 */
    update(time, night) {
      group.visible = traffic.active; if (!traffic.active) return;
      for (const s of sets) {
        s.list.forEach((c, i) => {
          P.set(c.x, c.mode === 'none' ? -50 : 0, c.z); Q.setFromAxisAngle(UP, c.yaw); M.compose(P, Q, ONE);
          s.mesh.setMatrixAt(i, M);
        });
        s.mesh.instanceMatrix.needsUpdate = true;
      }
      const blink = (time * 1.6) % 1 < 0.5;
      traffic.cars.forEach((c, k) => {
        const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), hz = c.mode === 'hit', y = c.mode === 'none' ? -50 : c.type === 3 ? 0.85 : 0.66;
        for (let j = 0; j < 4; j++) {
          const front = j < 2, s = j % 2 ? 1 : -1, l = (front ? 1 : -1) * (c.spec.length / 2 + 0.08), w = s * (c.spec.width / 2 - 0.3), i = (k * 4 + j) * 3;
          pos[i] = c.x + fx * l + fz * w; pos[i + 1] = y; pos[i + 2] = c.z + fz * l - fx * w;
          const h = hz ? (blink ? 1.6 : 0) : front ? night * 1.3 : c.brake ? 1.5 : night * 0.55;
          if (hz) { col[i] = h; col[i + 1] = h * 0.5; col[i + 2] = 0; }
          else if (front) { col[i] = h; col[i + 1] = h * 0.94; col[i + 2] = h * 0.82; }
          else { col[i] = h; col[i + 1] = h * 0.06; col[i + 2] = h * 0.05; }
        }
      });
      lg.attributes.position.needsUpdate = true; lg.attributes.color.needsUpdate = true;
    }
  };
}
