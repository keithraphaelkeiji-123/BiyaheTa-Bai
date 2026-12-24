// DRIFT CITY: drift zones, speed cameras and lucky cats in the 3D world. Markings and signs are light, not solid;
// only the camera poles are solid (core/world.js). Everything is hidden when far away, so it costs almost nothing.
import * as THREE from '../../vendor/three.module.js';
import { mergeGeometries } from '../../vendor/addons/BufferGeometryUtils.js';
import { ZONES, CAMS, POLES, CATS } from '../core/streets.js';
export const ZONE_COLOUR = '#b46bff', CAM_COLOUR = '#ffe85a', CAT_COLOUR = '#ffb52e';

/** a glowing sign: a small word over a big one */
function sign(small, big, colour) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d');
  g.fillStyle = 'rgba(12,8,26,0.82)'; g.beginPath(); g.roundRect(6, 6, 500, 148, 22); g.fill(); g.lineWidth = 7; g.strokeStyle = colour; g.stroke();
  g.textAlign = 'center'; g.fillStyle = colour; g.font = '700 34px "Barlow Condensed", sans-serif'; g.fillText(small, 256, 52);
  g.fillStyle = '#fff'; g.font = 'italic 800 66px "Barlow Condensed", sans-serif'; g.fillText(big, 256, 122, 460);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); s.scale.set(5.6, 1.75, 1); return s;
}
const lit = (col, k = 1.5) => new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

/** a sitting golden cat, one mesh with its colours in the corners (with their own soft light, so it reads by day and by night); the waving paw is separate */
function catParts() {
  const paint = (g, col) => { const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3); const N = g.attributes.normal; for (let i = 0; i < n; i++) { const k = 0.72 + 0.24 * N.getY(i) + 0.14 * N.getZ(i); a.set([c.r * k, c.g * k, c.b * k], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
  const ball = (r, x, y, z, sx, sy, sz, col) => paint(new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z), col), GOLD = '#ffc021', body = [
    ball(0.42, 0, 0.42, 0, 1, 1.05, 0.9, GOLD), ball(0.36, 0, 1.0, 0.04, 1.08, 0.92, 0.95, GOLD), ball(0.2, 0, 0.42, 0.24, 1.1, 1.2, 0.8, '#fff8e0'),
    ball(0.13, 0.17, 0.09, 0.32, 1, 0.75, 1.3, GOLD), ball(0.13, -0.17, 0.09, 0.32, 1, 0.75, 1.3, GOLD), ball(0.12, -0.3, 0.52, 0.22, 0.85, 1.5, 0.85, GOLD),
    ball(0.045, 0.13, 1.05, 0.355, 1, 1.35, 0.6, '#1a1016'), ball(0.045, -0.13, 1.05, 0.355, 1, 1.35, 0.6, '#1a1016'), ball(0.1, 0, 0.93, 0.33, 1.2, 0.75, 0.7, '#fff8e0'), ball(0.03, 0, 0.98, 0.41, 1.2, 0.8, 0.8, '#d9465a'),
    paint(new THREE.TorusGeometry(0.27, 0.045, 8, 20).rotateX(Math.PI / 2).translate(0, 0.74, 0.03), '#d8262f'), ball(0.07, 0, 0.68, 0.31, 1, 1, 1, '#fff0a0')
  ];
  for (const s of [1, -1]) { body.push(paint(new THREE.ConeGeometry(0.17, 0.36, 4).rotateY(Math.PI / 4).rotateZ(-s * 0.25).translate(s * 0.24, 1.39, 0.02), GOLD), paint(new THREE.ConeGeometry(0.1, 0.23, 4).rotateY(Math.PI / 4).rotateZ(-s * 0.25).translate(s * 0.235, 1.37, 0.09), '#e8606c')); }
  const arm = mergeGeometries([ball(0.12, 0, 0.2, 0, 0.9, 2, 0.9, GOLD), ball(0.14, 0, 0.46, 0.03, 1, 0.95, 1, GOLD)]);
  return [mergeGeometries(body), arm];
}

export function createStreets3d(scene, world) {
  const group = new THREE.Group(); group.name = 'streets'; scene.add(group);
  const spots = [], place = (spot, x, z) => { const g = new THREE.Group(); g.visible = false; group.add(g); spots.push({ g, x, z, spot }); return g; };
  const purple = lit(ZONE_COLOUR), yellow = lit(CAM_COLOUR), dark = new THREE.MeshBasicMaterial({ color: '#17141f' });
  // an arrow lying on the road, 2.6 m long, pointing along +z
  const shape = new THREE.Shape([[0, 1.3], [1.5, 0], [1.5, -0.75], [0, 0.55], [-1.5, -0.75], [-1.5, 0]].map(p => new THREE.Vector2(...p))), arrow = new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2);
  const o = new THREE.Object3D(), at = p => new THREE.Vector3(p.x, world.heightAt(p.x, p.z) + 0.05, p.z);
  for (const z of ZONES) {
    const a = z.pts[0], b = z.pts[z.pts.length - 1], m = z.pts[z.pts.length >> 1], g = place(z, m.x, m.z);
    if (z.pts.length === 1) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(z.r - 0.45, z.r, 96).rotateX(-Math.PI / 2), purple); ring.position.copy(at(a)).y += world.heightAt(a.x, a.z) > 1 ? 0.03 : 0; g.add(ring);
      const s = sign('DRIFT ZONE', z.name, ZONE_COLOUR); s.position.copy(at(a)).y += z.id === 'ferris' ? 9 : 6; g.add(s); continue;
    }
    const marks = new THREE.InstancedMesh(arrow, purple, z.pts.length - 1); marks.userData.live = true;
    for (let i = 0; i < z.pts.length - 1; i++) { const p = at(z.pts[i]); o.position.copy(p); o.up.set(0, 1, 0); o.lookAt(at(z.pts[i + 1])); o.updateMatrix(); marks.setMatrixAt(i, o.matrix); }
    marks.frustumCulled = false; g.add(marks);
    for (const p of [a, b]) { const s = sign('DRIFT ZONE', z.name, ZONE_COLOUR); s.position.copy(at(p)).y += 5.2; g.add(s); }
  }
  const flashes = [];
  CAMS.forEach((c, k) => {
    const g = place(c, c.x, c.z), y = world.heightAt(c.x, c.z), P = POLES[k], py = world.heightAt(P.x, P.z);
    const line = new THREE.Group(); line.position.set(c.x, y + 0.05, c.z); line.rotation.y = c.yaw; const e = world.gradAt(c.x, c.z); if (e) line.rotation.set(-Math.atan(e[0] * Math.sin(c.yaw) + e[1] * Math.cos(c.yaw)), c.yaw, 0, 'YXZ');
    const bars = []; for (const s of [-0.7, 0.7]) bars.push(new THREE.PlaneGeometry(c.w * 2 - 1, 0.3).rotateX(-Math.PI / 2).translate(0, 0, s));
    line.add(new THREE.Mesh(mergeGeometries(bars), yellow)); g.add(line);
    const post = new THREE.Mesh(mergeGeometries([new THREE.CylinderGeometry(0.09, 0.11, 4.2, 8).translate(0, 2.1, 0), new THREE.BoxGeometry(0.55, 0.62, 0.8).translate(0, 4.3, 0)].map(q => { q.deleteAttribute('uv'); return q; })), dark), eye = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16).translate(0, 4.3, 0.41), yellow), back = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16).rotateY(Math.PI).translate(0, 4.3, -0.41), yellow);
    const pole = new THREE.Group(); pole.add(post, eye, back); pole.position.set(P.x, py, P.z); pole.rotation.y = c.yaw; g.add(pole);
    const s = sign('SPEED CAMERA', c.name, CAM_COLOUR); s.position.set(c.x, y + 6.2, c.z); g.add(s);
    flashes.push(yellow);
  });
  // cats: only the three nearest are ever drawn
  const [bodyG, armG] = catParts(), gold = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), halo = lit(CAT_COLOUR, 1.6), haloG = new THREE.RingGeometry(1.25, 1.42, 40).rotateX(-Math.PI / 2);
  const pool = [0, 1, 2].map(() => { const g = new THREE.Group(), turn = new THREE.Group(), arm = new THREE.Mesh(armG, gold); arm.position.set(0.33, 0.62, 0.08); turn.add(new THREE.Mesh(bodyG, gold), arm); turn.scale.setScalar(1.25); g.add(turn, new THREE.Mesh(haloG, halo)); g.visible = false; group.add(g); return { g, turn, arm }; });
  return {
    group, pool,
    /** found: ids of the cats you already have */
    update(car, found, time, day = 0) {
      for (const s of spots) { const d = Math.hypot(s.x - car.x, s.z - car.z); s.g.visible = d < 190; }
      purple.color.set(ZONE_COLOUR).multiplyScalar(1.25 + 0.25 * Math.sin(time * 3));
      const near = CATS.filter(c => !found.includes(c.id)).map(c => [Math.hypot(c.x - car.x, c.z - car.z), c]).filter(q => q[0] < 130).sort((a, b) => a[0] - b[0]);
      pool.forEach((p, k) => {
        p.g.visible = !!near[k]; if (!near[k]) return; const c = near[k][1];
        p.g.position.set(c.x, world.heightAt(c.x, c.z) + 0.04, c.z); p.turn.rotation.y = Math.atan2(car.x - c.x, car.z - c.z) + Math.sin(time * 1.3) * 0.25; p.turn.position.y = 0.12 + Math.abs(Math.sin(time * 2.6)) * 0.12; p.arm.rotation.x = 0.25 + Math.sin(time * 6) * 0.45;
      });
      gold.color.setScalar(1.05 + 0.15 * day);
    }
  };
}
