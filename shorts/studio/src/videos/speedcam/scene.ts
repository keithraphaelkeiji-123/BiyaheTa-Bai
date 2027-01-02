// Max (all original) sits low inside a small yellow car, both fists on the wheel, as a roadside speed camera flashes.
// Rules of this picture: a closed set of eight colours, one sun from the right, flat toon tones, thick outer / thin inner lines.
// The road runs along z, the car drives towards +z; the speed camera stands on the far kerb (-x).
import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Batch, boxGeo, quad, tri, V, lam } from "../crush/build";
import { ctex } from "../crush/paint";
import { TONE, CHAR, untone } from "../crush/shade";
import { NOINK } from "../crush/ink";
import { CARD_K } from "../crush/cardshade";
import { Actor, Fx, Pool } from "../crush/cast";
import { Pen } from "../crush/toon";
import { birdAt, bodyAt, BRAKE, camAt, drawBird, drawMaxCar, flashAt, travel, zAt } from "./act";
import { GradeParams } from "../crush/grade";

type P2 = [number, number];
/** the picture of one moment: numbers come from act.ts */
/** the closed colour set: nothing else is used, apart from the shade tone of each */
export const C = { ink: "#1e1226", navy: "#2b3a78", blue: "#2f86ea", yellow: "#ffc81a", orange: "#f08a30", red: "#d9352c", cream: "#fff3de", plum: "#7a7098" };

const AZ = THREE.MathUtils.degToRad(48), RIGHT = V(Math.cos(AZ), 0, -Math.sin(AZ)), TOCAM = V(Math.sin(AZ), 0, Math.cos(AZ));
const LOOK = V(0, 1.6, 0).addScaledVector(RIGHT, -0.13);
const CAM = { pos: LOOK.clone().addScaledVector(TOCAM, 7.7).setY(2.2), fov: 34, roll: -0.035 };
const SEAT = V(0.235, -0.24, -0.54), MAXK = 1.14;
export const FOCUS = V(SEAT.x, 1.5, SEAT.z);
export const BLUR = 3;
const SUN = RIGHT.clone().multiplyScalar(0.62).addScaledVector(TOCAM, 0.36).setY(1.0).normalize(); // one sun: high, from the right
export const GRADE: GradeParams = { ky: [0.02, 0.105, 0.265, 0.55, 0.81, 0.945, 1], sat: [1, 1, 1], tintS: [0.01, 0.004], tintM: [0, 0], tintH: [0, 0], vig: [0.16, 0.5] };

const col = (c: string) => lam("sc" + c, () => ({ color: c }));
const bx = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) => b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile, true), m);
const shadowed = (g: THREE.Group) => g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
/** the thick OUTER line: a copy of the shape grown by w metres, seen from inside only, so it shows just around the outside */
const INKM = new THREE.MeshBasicMaterial({ color: C.ink, side: THREE.BackSide, fog: false });
const hull = (g: THREE.Object3D, geo: THREE.BufferGeometry, w: number) => {
  const h = (geo.index ? geo.toNonIndexed() : geo).clone(), P = h.attributes.position as THREE.BufferAttribute, sum = new Map<string, THREE.Vector3>(), a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0);
  const k = (i: number) => `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`;
  for (let i = 0; i < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2); const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    for (let j = 0; j < 3; j++) { const q = sum.get(k(i + j)); if (q) q.add(n); else sum.set(k(i + j), n.clone()); } }
  const o: number[] = []; for (let i = 0; i < P.count; i++) { const n = sum.get(k(i))!.clone().normalize(); o.push(P.getX(i) + n.x * w, P.getY(i) + n.y * w, P.getZ(i) + n.z * w); }
  h.setAttribute("position", new THREE.Float32BufferAttribute(o, 3));
  const m = new THREE.Mesh(h, INKM); m.layers.set(NOINK); m.userData.hull = true; g.add(m);
};
const INKM2 = new THREE.MeshBasicMaterial({ color: C.ink, fog: false });
const OUT = 0.017;

// ---------------- the car ----------------
const car = () => {
  const g = new THREE.Group(), w = new THREE.Group(), spin: THREE.Mesh[] = [], b = new Batch(), wb = new Batch(), yel = col(C.yellow), navy = col(C.navy), cream = col(C.cream), ink = col(C.ink), lamp = new THREE.MeshBasicMaterial({ color: untone("#ffe68a") });
  const solid = (geo: THREE.BufferGeometry, m: THREE.Material, w = OUT) => { b.add(toCreasedNormals(geo, 0.7), m); if (w) hull(g, geo, w); };
  // lower body: side profile with wheel arches, extruded across with round edges
  const s = new THREE.Shape(), r = 0.35, W = 0.46, bev = 0.09;
  s.moveTo(-1.0, 0.34); s.lineTo(-0.66 - r, 0.3); s.absarc(-0.66, 0.3, r, Math.PI, 0, true); s.lineTo(0.7 - r, 0.3); s.absarc(0.7, 0.3, r, Math.PI, 0, true);
  s.lineTo(1.1, 0.34); s.quadraticCurveTo(1.18, 0.62, 1.04, 0.74); s.quadraticCurveTo(0.95, 0.8, 0.7, 0.81); s.lineTo(-0.95, 0.81); s.quadraticCurveTo(-1.1, 0.8, -1.06, 0.5);
  solid(new THREE.ExtrudeGeometry(s, { depth: 2 * W, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 6, curveSegments: 20 }).rotateY(-Math.PI / 2).translate(W, 0, 0), yel);
  // cabin: two side frames with an open window, roof, back wall
  const f = new THREE.Shape(); f.moveTo(0.84, 0.86); f.lineTo(0.55, 1.84); f.quadraticCurveTo(0.52, 1.95, 0.4, 1.96); f.lineTo(-0.86, 1.96); f.quadraticCurveTo(-1.0, 1.95, -1.03, 1.82); f.lineTo(-1.08, 0.86); f.closePath();
  const hole = new THREE.Path(); hole.moveTo(0.7, 0.93); hole.lineTo(0.47, 1.8); hole.quadraticCurveTo(0.45, 1.86, 0.38, 1.86); hole.lineTo(-0.8, 1.86); hole.quadraticCurveTo(-0.88, 1.86, -0.88, 1.78); hole.lineTo(-0.9, 0.93); hole.closePath(); f.holes.push(hole);
  for (const x of [-0.5, 0.5]) solid(new THREE.ExtrudeGeometry(f, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 12 }).rotateY(-Math.PI / 2).translate(x + 0.015, 0, 0), yel, x > 0 ? OUT : 0.012);
  const rf = new THREE.Shape(); rf.moveTo(0.52, 1.9); rf.quadraticCurveTo(0.5, 2.0, 0.36, 2.01); rf.lineTo(-0.84, 2.01); rf.quadraticCurveTo(-1.0, 2.0, -1.02, 1.88); rf.lineTo(-0.9, 1.9); rf.closePath();
  solid(new THREE.ExtrudeGeometry(rf, { depth: 0.98, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 4, curveSegments: 12 }).rotateY(-Math.PI / 2).translate(0.49, 0, 0), yel);
  bx(b, navy, -0.48, 0.9, -1.04, 0.48, 1.9, -1.0); // back wall, inside
  // inside: dashboard, seat with a headrest, floor line
  bx(b, navy, -0.46, 0.86, 0.36, 0.46, 1.02, 0.78); bx(b, ink, -0.46, 0.895, -1.0, 0.46, 0.905, 0.4);
  const st = new THREE.Shape(); st.moveTo(-0.24, 0); st.lineTo(-0.24, 0.5); st.quadraticCurveTo(-0.24, 0.6, -0.12, 0.6); st.lineTo(0.12, 0.6); st.quadraticCurveTo(0.24, 0.6, 0.24, 0.5); st.lineTo(0.24, 0);
  b.add(new THREE.ExtrudeGeometry(st, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3 }).translate(0.18, 0.85, -0.96), navy);
  // wheels: tyre, cream wall, hub
  const face = lam("scWheel", () => ({ map: ctex("scWheelT", 256, 256, (c) => { c.fillStyle = C.cream; c.fillRect(0, 0, 256, 256); c.fillStyle = C.ink; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; c.beginPath(); c.ellipse(128 + 78 * Math.cos(a), 128 + 78 * Math.sin(a), 23, 15, a, 0, 7); c.fill(); } c.fillStyle = C.plum; c.beginPath(); c.arc(128, 128, 38, 0, 7); c.fill(); c.strokeStyle = C.ink; c.lineWidth = 7; c.stroke(); }) }));
  for (const z of [-0.66, 0.7]) for (const sd of [-1, 1]) {
    wb.add(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 40).rotateZ(Math.PI / 2).translate(sd * 0.46, 0.28, z), ink);
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.175, 40).rotateY((sd * Math.PI) / 2), face); m.position.set(sd * 0.575, 0.28, z); w.add(m); spin.push(m);
  }
  bx(b, ink, -0.38, 0.2, -0.95, 0.38, 0.6, 1.0);
  // face: lamps, grille, bumpers
  for (const x of [-0.32, 0.32]) { solid(new THREE.CylinderGeometry(0.15, 0.13, 0.14, 36).rotateX(Math.PI / 2).translate(x, 0.7, 1.17), cream, 0.012); b.add(new THREE.CylinderGeometry(0.105, 0.105, 0.02, 32).rotateX(Math.PI / 2).translate(x, 0.7, 1.25), lamp); }
  bx(b, ink, -0.13, 0.6, 1.17, 0.13, 0.68, 1.2);
  const bump = new THREE.CapsuleGeometry(0.055, 0.98, 8, 28).rotateZ(Math.PI / 2).translate(0, 0.37, 1.22), bm = new THREE.Mesh(bump, cream); hull(g, bump, 0.012);
  const seams: THREE.BufferGeometry[] = [];
  // thin inner details: door seam, handle, sill
  for (const [y0, z0, y1, z1] of [[0.44, 0.335, 0.86, 0.343], [0.44, -0.3, 0.86, -0.292], [0.436, -0.3, 0.444, 0.343]]) seams.push(boxGeo(V(0.5, y0, z0), V(0.555, y1, z1), 0, true));
  b.add(new THREE.CapsuleGeometry(0.018, 0.1, 5, 12).rotateX(Math.PI / 2).translate(0.57, 0.74, -0.19), cream);
  b.build(g); wb.build(w); shadowed(g); shadowed(w);
  g.traverse((o) => { if (o.userData.hull) o.castShadow = o.receiveShadow = false; });
  g.add(bm); // the bumper keeps one clean tone: no small shadows on it
  for (const q of seams) { const m = new THREE.Mesh(q, INKM2); m.layers.set(NOINK); g.add(m); }
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.135), new THREE.MeshBasicMaterial({ map: ctex("scPlate2", 512, 192, (c) => {
    c.fillStyle = C.cream; c.fillRect(0, 0, 512, 192); c.strokeStyle = C.ink; c.lineWidth = 16; c.strokeRect(8, 8, 496, 176);
    c.fillStyle = C.ink; c.font = "bold 140px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("MAX", 256, 104); }), color: "#d8d0dc" }));
  plate.position.set(0, 0.47, 1.285); g.add(plate);
  return { body: g, wheels: w, spin };
};

// ---------------- the speed camera ----------------
const speedCam = () => {
  const g = new THREE.Group(), p = new Batch(), b = new Batch(), h = new THREE.Group();
  const pole = new THREE.CylinderGeometry(0.05, 0.05, 3.1, 18).translate(0, 1.55, 0); p.add(pole, col(C.plum)); hull(g, pole, 0.016); p.build(g);
  const sign = new THREE.Mesh(new THREE.CircleGeometry(0.235, 48), lam("scSign2", () => ({ map: ctex("scSign30b", 512, 512, (c) => {
    c.fillStyle = C.red; c.fillRect(0, 0, 512, 512); c.fillStyle = C.cream; c.beginPath(); c.arc(256, 256, 178, 0, 7); c.fill();
    c.fillStyle = C.ink; c.font = "bold 220px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("30", 256, 270); }) })));
  const sg = new THREE.Group(), dg = new THREE.CylinderGeometry(0.235, 0.235, 0.03, 48).rotateX(Math.PI / 2); sg.add(sign, new THREE.Mesh(dg, col(C.red))); hull(sg, dg, 0.016); sign.position.z = 0.03; sg.position.set(0.05, 2.4, 0.06); sg.rotation.y = AZ; g.add(sg);
  const box = boxGeo(V(-0.27, -0.34, -0.2), V(0.27, 0.32, 0.2), 0, true), hood = boxGeo(V(-0.31, 0.32, -0.24), V(0.31, 0.38, 0.3), 0, true);
  b.add(box, col(C.cream)); b.add(hood, col(C.red)); hull(h, box, 0.018); hull(h, hood, 0.018);
  b.add(new THREE.CylinderGeometry(0.155, 0.155, 0.1, 40).rotateX(Math.PI / 2).translate(0, -0.15, 0.24), col(C.navy)); b.add(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 36).rotateX(Math.PI / 2).translate(0, -0.15, 0.3), col(C.blue));
  bx(b, col(C.navy), -0.19, 0.07, 0.2, 0.19, 0.25, 0.22);
  b.build(h);
  const glint = new THREE.Mesh(new THREE.CircleGeometry(0.028, 20), new THREE.MeshBasicMaterial({ color: "#ffffff" })); glint.position.set(0.04, -0.11, 0.315); glint.layers.set(NOINK); h.add(glint);
  h.position.set(0, 3.12, 0); h.rotation.set(0.14, AZ - 0.12, 0, "YXZ"); g.add(h); shadowed(g); g.traverse((o) => { o.receiveShadow = false; if (o.userData.hull) o.castShadow = false; });
  return { g, h };
};

// ---------------- the street, all in the same eight colours, thin lines only ----------------
const street = () => {
  const g = new THREE.Group(), b = new Batch();
  const road = lam("scRoad2", () => { const t = ctex("scRoadT2", 1024, 1024, (c, r) => { c.fillStyle = C.plum; c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 260; i++) { c.fillStyle = i % 2 ? "#8b81a8" : "#695f88"; c.beginPath(); c.ellipse(r() * 1024, r() * 1024, 3 + r() * 5, 3 + r() * 4, r() * 3, 0, 7); c.fill(); }
    c.strokeStyle = "#564c74"; c.lineWidth = 4; for (let i = 0; i < 3; i++) { let x = r() * 1024, y = r() * 1024; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 90; y += 20 + r() * 50; c.lineTo(x, y); } c.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
  bx(b, road, -0.95, -0.1, -150, 9, 0, 60, 5);
  for (let z = -101.6; z < 30; z += 2.6) bx(b, col(C.cream), 1.5, 0, z, 1.62, 0.03, z + 1.4);
  bx(b, col(C.cream), -1.12, -0.1, -150, -0.93, 0.13, 60);
  const slab = lam("scPave2", () => { const t = ctex("scPaveT2", 256, 256, (c) => { c.fillStyle = "#f4c48e"; c.fillRect(0, 0, 256, 256); c.strokeStyle = C.orange; c.lineWidth = 7; c.strokeRect(0, 0, 256, 256); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
  bx(b, slab, -40, -0.1, -150, -1.12, 0.06, 60, 1.3);
  const wall = [C.red, C.cream, C.orange], roof = [C.navy, C.red, C.navy];
  let k = 0;
  for (let z = 24; z > -112; k++) { const w = 6.5 + (k % 2), ht = 3.9 + (k % 3) * 0.5, x = -15, z1 = z - w, wc = wall[k % 3];
    const m = lam("scF" + k, () => ({ map: ctex("scFt" + k, 1024, Math.round((1024 * ht) / w), (c) => { const H = c.canvas.height, u = 1024 / w; c.fillStyle = wc; c.fillRect(0, 0, 1024, H);
      const win = (cx: number, by: number) => { const ww = 0.95 * u, wh = 1.15 * u; c.fillStyle = wc === C.cream ? C.orange : C.cream; c.fillRect(cx - ww / 2 - 12, by - wh - 12, ww + 24, wh + 24); c.fillStyle = C.navy; c.fillRect(cx - ww / 2, by - wh, ww, wh); c.fillStyle = C.blue; c.beginPath(); c.moveTo(cx - ww / 2, by - wh); c.lineTo(cx + ww * 0.2, by - wh); c.lineTo(cx - ww / 2, by - wh * 0.25); c.fill(); };
      for (let i = 0; i < 3; i++) { win(((i + 0.5) * 1024) / 3, H - 2.35 * u); if (i !== 1) win(((i + 0.5) * 1024) / 3, H - 0.6 * u); }
      c.fillStyle = C.navy; c.fillRect(512 - 0.55 * u, H - 1.9 * u, 1.1 * u, 1.9 * u); }) }));
    b.add(new THREE.PlaneGeometry(w, ht).rotateY(Math.PI / 2).translate(x, ht / 2, z - w / 2), m); bx(b, col(wc), x - 6, 0, z1, x - 0.12, ht, z);
    const rc = col(roof[k % 3]), e0 = x + 0.4, rx = x - 3, rt = ht + 1.7;
    b.add(quad(V(e0, ht, z), V(e0, ht, z1), V(rx, rt, z1), V(rx, rt, z)), rc); b.add(tri(V(x - 6.4, ht, z), V(e0, ht, z), V(rx, rt, z)), col(wc)); b.add(tri(V(e0, ht, z1), V(x - 6.4, ht, z1), V(rx, rt, z1)), col(wc));
    z -= w + 0.8; }
  for (let i = 0; i < 20; i++) { const z = 14.6 - i * 5.6, x = -8.6 - (i % 2) * 1.2, s = 0.8 + 0.1 * (i % 3), c = col(i % 3 === 1 ? C.red : C.orange);
    b.add(new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 2.0 * s, 12).translate(x, 1.0 * s, z), col(C.navy));
    for (const [dx, dy, dz, r] of [[0, 2.7, 0, 1.1], [0.5, 2.3, 0.65, 0.75], [-0.4, 2.35, -0.7, 0.75]]) b.add(new THREE.SphereGeometry(r * s, 32, 20).translate(x + dx * s, dy * s, z + dz * s), c); }
  b.build(g); shadowed(g);
  return g;
};

export class Scene {
  root = new THREE.Group();
  private sky: THREE.Mesh; private sun: THREE.DirectionalLight; private pool = new Pool(); private boards: THREE.Mesh[] = [];
  private asks: (() => void)[] = []; private cards: Fx[] = []; private st = street(); private car = car(); private max: Actor; private star: Fx; private puffs: Fx[] = []; private bird!: Fx; private birdF = 0;
  constructor(sm: number) {
    const R = this.root;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), new THREE.MeshBasicMaterial({ color: untone(C.blue), side: THREE.BackSide, depthWrite: false, fog: false }));
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    this.sun = new THREE.DirectionalLight("#ffffff", 2.8); this.sun.castShadow = true; this.sun.shadow.mapSize.set(sm, sm);
    R.add(this.sky, this.sun, this.sun.target, new THREE.HemisphereLight("#ffffff", "#ffffff", 0.5));
    const sc = speedCam(); sc.g.position.set(-1.4, 0, 0); this.st.add(sc.g); R.add(this.st, this.car.body, this.car.wheels);
    this.max = new Actor(R); this.max.mesh.visible = true; this.max.mesh.scale.setScalar(MAXK);
    const fxs: Fx[] = [];
    const card = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: THREE.Vector3, w: number, h: number, parent: THREE.Object3D = R) => {
      const e = new Fx(parent); this.asks.push(() => { e.r = this.pool.req(key, cw, ch, 1, draw); }); e.use(false); e.mesh.visible = true; e.mesh.position.copy(at); e.mesh.scale.set(w, h, 1); fxs.push(e); this.boards.push(e.mesh); return e; };
    R.updateMatrixWorld(true);
    const L = sc.h.localToWorld(V(0, 0.16, 0.3)).addScaledVector(TOCAM, 0.14);
    this.star = card("star", 800, 800, (p) => { const star = (r0: number, r1: number): P2[] => Array.from({ length: 16 }, (_, i) => { const a = 0.2 + (i / 16) * Math.PI * 2, r = i % 2 ? r1 : r0 * (i % 4 ? 0.72 : 1); return [400 + r * Math.cos(a), 400 + r * Math.sin(a)] as P2; });
      p.poly(star(370, 150), C.yellow, 22); p.poly(star(250, 105), "#ffffff", 0); }, L, 0.66, 0.66, this.st); this.star.mat.color.setScalar(1.25);
    const puff = (p: Pen) => { const B = [[110, 190, 78], [215, 150, 98], [320, 185, 82]]; for (const [x, y, r] of B) p.ell(x, y, r, r * 0.88, C.cream, 26); for (const [x, y, r] of B) p.ell(x, y, r - 4, r * 0.88 - 4, C.cream, 0); };
    for (let i = 0; i < 8; i++) this.puffs.push(card("puff", 440, 320, puff, V(0, 0, 0), 0.5, 0.36));
    { const e = (this.bird = new Fx(R)); this.asks.push(() => { const b = birdAt(this.birdF) ?? birdAt(36)!; e.r = this.pool.req(`bird${b.wing}${b.shock}${b.chirp}${b.right}`, 500, 500, 1, (p) => drawBird(p, b.wing, b.shock, b.chirp, b.right)); }); e.use(false); e.mesh.scale.set(0.58, 0.58, 1); fxs.push(e); this.boards.push(e.mesh); }
    const cloud = (p: Pen) => { const B: number[][] = [[120, 190, 80], [230, 130, 105], [360, 150, 95], [470, 200, 70]]; for (const [x, y, r] of B) p.ell(x, y, r, r, C.cream, 0); p.poly([[60, 190], [530, 190], [520, 268], [80, 268]], C.cream, 0); for (const [x, y, r] of B) p.ell(x, y, r - 5, r - 5, C.cream, 0);
      p.clip([[0, 215], [600, 215], [600, 268], [0, 268]], () => { for (const [x, y, r] of B) p.ell(x, y, r - 6, r - 6, "#d5c9e6", 0); p.poly([[80, 215], [520, 215], [520, 268], [80, 268]], "#d5c9e6", 0); }); };
    const far = (x: number, y: number, d: number) => CAM.pos.clone().addScaledVector(TOCAM, -d).addScaledVector(RIGHT, x * d).setY(CAM.pos.y + y * d);
    card("cloud", 600, 300, cloud, far(0.1, 0.15, 300), 40, 20).mat.fog = false; card("cloud", 600, 300, cloud, far(-0.01, 0.19, 320), 24, 12).mat.fog = false;
    this.cards = fxs;
  }
  update(cam: THREE.PerspectiveCamera, scene: THREE.Scene, f: number) {
    const k = camAt(f), look = V(0, k.y, 0).addScaledVector(RIGHT, k.x); // k: sideways, height, distance, extra roll
    cam.position.copy(look).addScaledVector(TOCAM, k.d).setY(k.y + 0.078 * k.d); cam.up.set(0, 1, 0); cam.lookAt(look); cam.rotateZ(CAM.roll + k.roll);
    this.st.position.z = zAt(f);
    const m = bodyAt(f), B = this.car.body; B.position.set(0, m.y, 0); B.rotation.set(-0.015 + m.pitch, 0, 0.02); B.scale.set(1 + (1 - m.sy) * 0.5, m.sy, 1); B.updateMatrixWorld(true); this.car.wheels.position.y = m.hop;
    for (const w of this.car.spin) w.rotation.x = travel(f) / 0.28;
    const M = this.max.mesh; M.position.copy(SEAT).applyMatrix4(B.matrixWorld); M.rotation.set(0, Math.atan2(cam.position.x - M.position.x, cam.position.z - M.position.z), 0.02);
    this.birdF = f; const bd = birdAt(f); this.bird.mesh.visible = !!bd; if (bd) this.bird.mesh.position.copy(SEAT).addScaledVector(RIGHT, bd.u).addScaledVector(TOCAM, (0.55 - 0.669 * bd.u) / 0.743).setY(bd.y);
    this.max.r = this.pool.req("max" + f, 1200, 2000, 2, (p) => drawMaxCar(p, f)); for (const a of this.asks) a(); this.pool.flush(); this.max.bind(); for (const e of this.cards) e.bind();
    const fl = flashAt(f); this.star.mesh.visible = fl > 0; this.star.mesh.scale.setScalar(Math.max(0.01, 0.95 * fl));
    this.puffs.forEach((e, i) => { const s0 = BRAKE + 2 + i * 2.5, u = (f - s0) / 20; e.mesh.visible = u > 0 && u < 1; if (!e.mesh.visible) return; // tyre smoke while braking, left behind on the road
      const q = Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.5) * (u > 0.6 ? 1 - (u - 0.6) / 0.4 : 1); e.mesh.position.set(0.62, 0.14 + u * 0.32, (i % 2 ? -0.95 : 0.4) + zAt(f) - zAt(s0)); e.mesh.scale.set(0.62 * q + 0.001, 0.45 * q + 0.001, 1); }); cam.fov = CAM.fov; cam.near = 0.05; cam.far = 1500;
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.layers.enable(NOINK);
    const at = V(-6, 0, -4), r = 18, s = this.sun.shadow.camera;
    this.sun.position.copy(at).addScaledVector(SUN, 300); this.sun.target.position.copy(at);
    s.left = s.bottom = -r; s.right = s.top = r; s.near = 20; s.far = 600; s.updateProjectionMatrix(); this.sun.shadow.bias = -0.0003; this.sun.shadow.normalBias = 0.02;
    TONE.uFlat.value = 1; TONE.uLitCol.value.set(1.12, 1.08, 1.0); TONE.uShadeCol.value.set(0.4, 0.33, 0.5); TONE.uShadeLift.value.set(0.012, 0.008, 0.03);
    TONE.uBounce.value.set(0, 0, 0); TONE.uSat.value = 1;
    CHAR.uCharTint.value.set(1, 1, 1); CHAR.uCharShade.value = 1; CHAR.uGrad.value = 0; CHAR.uBodyGrad.value = 0; CHAR.uSideTint.value.set(1, 1, 1); CARD_K.uGain.value = 1.08;
    this.sky.position.copy(cam.position); scene.fog ??= new THREE.Fog(untone("#a9d0fa"), 11, 105); scene.background = null;
    for (const m of this.boards) m.quaternion.copy(cam.quaternion);
  }
}
