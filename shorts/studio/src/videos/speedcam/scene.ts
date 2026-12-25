// Max (all original) grips the wheel of a tiny yellow convertible as a roadside speed camera flashes. The road runs along z,
// the car drives towards +z (towards us); the speed camera stands on the kerb at -x.
import * as THREE from "three";
import { Batch, boxGeo, quad, tri, V, lam } from "../crush/build";
import { ctex, cloudHD, facadeHD } from "../crush/paint";
import { TONE, CHAR, untone } from "../crush/shade";
import { NOINK } from "../crush/ink";
import { CARD_K } from "../crush/cardshade";
import { Actor, Fx, Pool, SU } from "../crush/cast";
import { Pen, bodyFront, Outfit, INK } from "../crush/toon";
import { GradeParams } from "../crush/grade";

type P2 = [number, number];
const DIR = V(0.34, 0, 0.94).normalize(), LOOK = V(-0.06, 1.33, 0.07);
export const CAM = { pos: LOOK.clone().addScaledVector(DIR, 5.5).setY(1.68), look: LOOK, fov: 37, roll: -0.045 };
const SEAT = V(0.13, 0.17, -0.12); // where Max's card stands (soles; hidden inside the car)
export const FOCUS = V(SEAT.x, 1.6, SEAT.z);
export const BLUR = 7;
const SUN = V(0.66, 0.86, 0.6).normalize();
const CAMPOST = V(-0.98, 0, -0.5);
export const GRADE: GradeParams = { ky: [0.035, 0.12, 0.275, 0.56, 0.82, 0.95, 1], sat: [0.9, 0.94, 0.94], tintS: [0.018, 0.006], tintM: [0, 0], tintH: [-0.004, 0.002], vig: [0.42, 0.45] };

const col = (c: string) => lam("sc" + c, () => ({ color: c }));
const bx = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) => b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile, true), m);
const shadowed = (g: THREE.Group) => g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });

// ---------------- the car: a side profile extruded across, with round edges and cut-out wheel arches ----------------
const YEL = "#ffc414";
const car = () => {
  const g = new THREE.Group(), b = new Batch(), yel = col(YEL), dark = col("#2a2430"), chrome = col("#d3d8e2"), red = col("#2f7480");
  const s = new THREE.Shape(), r = 0.36, W = 0.46, bev = 0.1;
  s.moveTo(-0.98, 0.34); s.lineTo(-0.62 - r, 0.34); s.absarc(-0.62, 0.3, r, Math.PI, 0, true); s.lineTo(0.64 - r, 0.3); s.absarc(0.64, 0.3, r, Math.PI, 0, true);
  s.lineTo(1.04, 0.34); s.quadraticCurveTo(1.12, 0.6, 0.98, 0.74); s.quadraticCurveTo(0.75, 0.86, 0.4, 0.9); s.lineTo(-0.8, 0.9); s.quadraticCurveTo(-1.1, 0.88, -1.02, 0.5);
  const body = new THREE.ExtrudeGeometry(s, { depth: 2 * W, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 6, curveSegments: 20 }).rotateY(-Math.PI / 2).translate(W, 0, 0);
  b.add(body, yel);
  bx(b, dark, -0.4, 0.2, -0.9, 0.4, 0.62, 0.95); // underbody behind the wheels
  bx(b, dark, -0.45, 0.96, -0.62, 0.45, 1.04, 0.34); // padded cockpit rim
  { const seat = new THREE.Shape(); const w = 0.38, h = 0.34, q = 0.1; seat.moveTo(-w, 0); seat.lineTo(-w, h - q); seat.quadraticCurveTo(-w, h, -w + q, h); seat.lineTo(w - q, h); seat.quadraticCurveTo(w, h, w, h - q); seat.lineTo(w, 0);
    b.add(new THREE.ExtrudeGeometry(seat, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 4 }).rotateX(-0.12).translate(0, 1.0, -0.56), red); }
  // windscreen: a low chrome hoop
  for (const x of [-0.44, 0.44]) b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.32, 8).rotateX(-0.35).translate(x, 1.12, 0.36), chrome);
  b.add(new THREE.CylinderGeometry(0.022, 0.022, 0.92, 8).rotateZ(Math.PI / 2).translate(0, 1.265, 0.305), chrome);
  // wheels: tyre, cream wall, chrome cap
  for (const z of [-0.62, 0.64]) for (const sd of [-1, 1]) {
    b.add(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 28).rotateZ(Math.PI / 2).translate(sd * 0.47, 0.28, z), dark);
    b.add(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 24).rotateZ(Math.PI / 2).translate(sd * 0.585, 0.28, z), col("#f3ead6"));
    b.add(new THREE.CylinderGeometry(0.08, 0.1, 0.05, 18).rotateZ(-sd * Math.PI / 2).translate(sd * 0.61, 0.28, z), chrome);
  }
  // face: big round lamps, a little grille, chrome bumper
  for (const x of [-0.33, 0.33]) {
    b.add(new THREE.CylinderGeometry(0.155, 0.13, 0.16, 28).rotateX(Math.PI / 2).translate(x, 0.72, 1.12), chrome);
    b.add(new THREE.SphereGeometry(0.125, 24, 14).scale(1, 1, 0.45).translate(x, 0.72, 1.19), col("#fff4cf"));
  }
  b.add(new THREE.CapsuleGeometry(0.055, 0.2, 6, 14).rotateZ(Math.PI / 2).scale(1, 1, 0.5).translate(0, 0.66, 1.17), dark);
  b.add(new THREE.CapsuleGeometry(0.055, 0.96, 6, 14).rotateZ(Math.PI / 2).translate(0, 0.38, 1.2), chrome);
  for (const [y0, z0, y1, z1] of [[0.44, 0.17, 0.9, 0.19], [0.44, -0.27, 0.9, -0.25], [0.43, -0.27, 0.45, 0.19]]) bx(b, dark, 0.5, y0, z0, 0.567, y1, z1); // door seam
  b.add(new THREE.CapsuleGeometry(0.018, 0.09, 5, 10).rotateX(Math.PI / 2).translate(0.585, 0.78, -0.17), chrome); // handle
  b.build(g); shadowed(g);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.15), new THREE.MeshBasicMaterial({ map: ctex("scPlate", 512, 192, (c) => {
    c.fillStyle = "#fbf6ea"; c.fillRect(0, 0, 512, 192); c.strokeStyle = INK; c.lineWidth = 16; c.strokeRect(8, 8, 496, 176);
    c.fillStyle = INK; c.font = "bold 140px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("MAX", 256, 104); }) }));
  plate.position.set(0, 0.47, 1.265); g.add(plate);
  for (const x of [-0.33, 0.33]) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20).scale(1, 1.5, 1).rotateZ(-0.6), new THREE.MeshBasicMaterial({ color: "#ffffff" })); m.position.set(x - 0.05, 0.775, 1.25); m.layers.set(NOINK); g.add(m); }
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.24), new THREE.MeshBasicMaterial({ color: "#bfe4ff", transparent: true, opacity: 0.2, depthWrite: false }));
  glass.position.set(0, 1.14, 0.35); glass.rotation.x = -0.35; glass.layers.set(NOINK); g.add(glass);
  return g;
};

// ---------------- the speed camera ----------------
const speedCam = () => {
  const g = new THREE.Group(), p = new Batch(), b = new Batch(), grey = col("#e6e3e6"), dark = col("#2c2833"), steel = col("#6d6a7c");
  p.add(new THREE.CylinderGeometry(0.045, 0.045, 2.3, 14).translate(0, 1.15, 0), steel); p.add(new THREE.CylinderGeometry(0.11, 0.13, 0.12, 16).translate(0, 0.17, 0), steel);
  p.build(g);
  const sign = new THREE.Mesh(new THREE.CircleGeometry(0.2, 40), lam("scSign", () => ({ map: ctex("scSign30", 512, 512, (c) => {
    c.fillStyle = "#d02a26"; c.fillRect(0, 0, 512, 512); c.fillStyle = "#fffaf0"; c.beginPath(); c.arc(256, 256, 178, 0, 7); c.fill();
    c.fillStyle = INK; c.font = "bold 220px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("30", 256, 270); }) })));
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 40).rotateX(Math.PI / 2), col("#8a2320"));
  const sg = new THREE.Group(); sg.add(sign, disc); sign.position.z = 0.03; sg.position.set(0, 1.83, 0.09); sg.rotation.y = 0.34; g.add(sg);
  const h = new THREE.Group(); // the box, turned to the car
  bx(b, grey, -0.26, -0.34, -0.2, 0.25, 0.3, 0.2); bx(b, col("#c8c2cc"), -0.29, 0.3, -0.24, 0.29, 0.35, 0.3); // housing + rain hood
  b.add(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 32).rotateX(Math.PI / 2).translate(0, -0.16, 0.25), dark);
  b.add(new THREE.SphereGeometry(0.115, 24, 14).scale(1, 1, 0.4).translate(0, -0.16, 0.3), col("#3d6fc4"));
  bx(b, dark, -0.19, 0.08, 0.2, 0.19, 0.26, 0.23);
  b.build(h);
  const glint = new THREE.Mesh(new THREE.CircleGeometry(0.028, 16), new THREE.MeshBasicMaterial({ color: "#ffffff" })); glint.position.set(-0.04, -0.12, 0.352); glint.layers.set(NOINK); h.add(glint);
  h.position.set(0, 2.5, 0); h.rotation.set(0.12, 0.62, 0, "YXZ"); g.add(h);
  shadowed(g);
  return { g, h };
};

// ---------------- the street ----------------
const street = () => {
  const g = new THREE.Group(), b = new Batch();
  const road = lam("scRoad", () => { const t = ctex("scRoadT", 1024, 1024, (c, r) => { c.fillStyle = "#7b7590"; c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(${r() > 0.5 ? "146,138,166" : "104,96,126"},${0.05 + r() * 0.08})`; c.beginPath(); c.ellipse(r() * 1024, r() * 1024, 12 + r() * 40, 60 + r() * 160, 0, 0, 7); c.fill(); }
    for (let i = 0; i < 1500; i++) { c.fillStyle = ["#8f89a6", "#676080", "#a39cb4"][i % 3]; c.beginPath(); c.ellipse(r() * 1024, r() * 1024, 2 + r() * 4, 2 + r() * 3, r() * 3, 0, 7); c.fill(); }
    c.strokeStyle = "#544c6a"; c.lineWidth = 4; for (let i = 0; i < 5; i++) { let x = r() * 1024, y = r() * 1024; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 90; y += 20 + r() * 50; c.lineTo(x, y); } c.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
  bx(b, road, -0.8, -0.1, -140, 5.4, 0, 12, 5);
  for (let z = -100.6; z < 6; z += 3.2) bx(b, col("#fbf3df"), 1.3, 0, z, 1.44, 0.03, z + 1.7);
  const slab = lam("scPave", () => { const t = ctex("scPaveT", 256, 256, (c) => { c.fillStyle = "#c9b3b4"; c.fillRect(0, 0, 256, 256); c.strokeStyle = "#94808e"; c.lineWidth = 7; c.strokeRect(0, 0, 256, 256); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
  bx(b, col("#e9e0e2"), -0.98, -0.1, -140, -0.78, 0.13, 12); bx(b, slab, -3.4, -0.1, -140, -0.98, 0.12, 12, 1.1);
  const grass = col("#6fa05a"); bx(b, grass, -60, -0.1, -140, -3.4, 0.08, 12); bx(b, grass, 5.4, -0.1, -140, 60, 0.08, 12);
  // houses facing the street
  const walls = ["#c8483a", "#5b86c4", "#b8403a", "#e8c08a", "#6a78b8"], roofs = ["#7a3440", "#8a3a34", "#5a3a52"];
  let k = 0;
  for (let z = 4; z > -110; k++) { const w = 6 + (k % 3), ht = 4.6 + (k % 2) * 1.4, x = -9.5, z1 = z - w;
    const m = lam("scH" + k, () => ({ map: facadeHD("sc" + k, w, ht, { wall: walls[k % 5], shutter: ["#3a5a7a", "#4a3a5a", "#2f5a5a"][k % 3], door: true, brick: k % 2 === 0 }) }));
    b.add(new THREE.PlaneGeometry(w, ht).rotateY(Math.PI / 2).translate(x, ht / 2, z - w / 2), m);
    bx(b, col(walls[k % 5]), x - 6, 0, z1, x - 0.12, ht, z);
    const rc = col(roofs[k % 3]), e0 = x + 0.5, rx = x - 3, rt = ht + 2.2; // roof: front slope, gable, eave board
    b.add(quad(V(e0, ht, z + 0.1), V(e0, ht, z1 - 0.1), V(rx, rt, z1 - 0.1), V(rx, rt, z + 0.1)), rc);
    b.add(tri(V(x - 6.5, ht, z), V(e0, ht, z), V(rx, rt, z)), col(walls[k % 5])); bx(b, col("#f3e3c8"), x - 0.1, ht - 0.16, z1 - 0.1, e0, ht, z + 0.1);
    bx(b, col("#8a4a3a"), x - 2.2, ht + 0.6, z1 + 1, x - 1.5, ht + 2.6, z1 + 1.7);
    z -= w + 0.9; }
  // autumn trees along the pavement
  const leaf = ["#e2792a", "#d24a26", "#efa52e"];
  for (let i = 0; i < 9; i++) { const z = -7.5 - i * 8.5, x = -5.4 - (i % 2) * 0.8, s = 0.95 + 0.15 * (i % 3), c = col(leaf[i % 3]);
    b.add(new THREE.CylinderGeometry(0.13 * s, 0.2 * s, 2.2 * s, 9).translate(x, 1.1 * s, z), col("#6a4038"));
    for (const [dx, dy, dz, r] of [[0, 3.0, 0, 1.25], [0.75, 2.5, 0.25, 0.85], [-0.7, 2.6, -0.2, 0.85], [0.1, 3.7, 0.2, 0.8]]) b.add(new THREE.SphereGeometry(r * s, 20, 14).translate(x + dx * s, dy * s, z + dz * s), c); }
  for (let i = 0; i < 9; i++) { const z = -14 - i * 9, x = 8.5 + (i % 2) * 2; b.add(new THREE.CylinderGeometry(0.15, 0.2, 2.2, 9).translate(x, 1.1, z), col("#6a4038")); b.add(new THREE.SphereGeometry(1.7, 20, 14).translate(x, 3.1, z), col(leaf[(i + 1) % 3])); }
  for (let i = 0; i < 6; i++) b.add(new THREE.SphereGeometry(40 + 9 * (i % 3), 28, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.7, 0.42, 1).translate(-150 + i * 62, 0, -190 - 14 * (i % 2)), col(["#6a7a9e", "#7a6a94"][i % 2]));
  b.build(g); shadowed(g);
  return g;
};

// ---------------- Max ----------------
const MAX: Outfit = { cut: "tee", jacket: "#2f5fae", pants: "#3a3346", boots: "#2a2020", hat: null, skin: "#fffaf6" };
export const drop = (p: Pen, x: number, y: number, s: number, a: number) => {
  const pts: P2[] = [[-1.9, 0], [-0.4, -0.62], [0.35, -0.72], [0.9, -0.45], [1.1, 0], [0.9, 0.45], [0.35, 0.72], [-0.4, 0.62]];
  p.poly(pts.map(([u, v]) => [x + s * (u * Math.cos(a) - v * Math.sin(a)), y + s * (u * Math.sin(a) + v * Math.cos(a))] as P2), "#9fd8ff", 6);
};
/** his own face: wide eyes stuck on the speed camera (up and to our left), worried brows, clenched teeth, hair in the wind */
const HAIR = "#8a4020";
const drawFace = (p: Pen) => {
  p.ell(298, 318, 92, 70, "#fffaf6", 0); p.ell(292, 270, 88, 52, "#fffaf6", 0);
  // hair: swept back, tufts streaming away from the direction of travel
  p.poly([[186, 292], [184, 256], [200, 222], [232, 194], [276, 182], [324, 184], [362, 196], [416, 172], [398, 212], [462, 206], [422, 238], [472, 254], [420, 268], [418, 300], [402, 270], [380, 240], [344, 222], [314, 234], [286, 220], [252, 226], [222, 240], [202, 266]], HAIR, 12);
  p.stroke([[262, 203], [306, 196], [348, 204]], 5, "#c0683a"); p.stroke([[352, 214], [384, 220], [410, 218]], 5, "#c0683a");
  for (const [x, rx, px] of [[246, 25, 233], [306, 28, 291]]) { p.ell(x, 306, rx, 29, "#ffffff", 7); p.dot(px, 298, 8.5); }
  p.stroke([[220, 270], [252, 255]], 10); p.stroke([[300, 254], [338, 270]], 10); // brows: inner ends up
  p.poly([[238, 352], [262, 348], [290, 350], [316, 356], [312, 378], [288, 374], [262, 372], [242, 374]], "#ffffff", 8);
  p.stroke([[240, 363], [262, 360], [290, 362], [314, 367]], 5); for (const x of [258, 276, 295]) p.stroke([[x, 350], [x, 373]], 4);
  drop(p, 372, 296, 11, 1.4);
};
const drawMax = (p: Pen) => {
  bodyFront(p, MAX, { mode: "stand", expr: "nervous", look: -1.5, facing: -1, seed: 3, light: -Math.PI / 4, noArms: true, lineK: 0.74, headTilt: 5 });
  p.rot = null;
  drawFace(p);
  p.poly([[262, 436], [298, 448], [338, 436], [330, 474], [298, 456], [268, 476]], "#fbf6ec", 8); // collar
  // the tie whips back over his shoulder
  p.poly([[292, 452], [318, 446], [372, 428], [430, 436], [492, 404], [520, 428], [500, 452], [432, 474], [370, 462], [322, 476], [296, 474]], "#d42f2c", 8);
  // the wheel, and both arms locked on to it
  p.arc(286, 566, 104, 66, 180, 360, 30); p.arc(286, 566, 104, 66, 180, 360, 15, "#5b4660");
  for (const s of [-1, 1]) { const sx = 292 + s * 74, hx = 286 + s * 82;
    p.stroke([[sx, 482], [sx + s * 46, 520], [sx + s * 40, 556], [hx + s * 6, 528]], 30, INK); p.stroke([[sx, 482], [sx + s * 46, 520], [sx + s * 40, 556], [hx + s * 6, 528]], 17, "#fbf6ec");
    p.ell(hx, 524, 21, 18, "#fffaf6", 8); for (const d of [-7, 4]) p.stroke([[hx + d, 510], [hx + d, 524]], 4); }
  drop(p, 462, 262, 15, 2.75); drop(p, 500, 322, 19, 3.0); drop(p, 448, 356, 12, 3.2); drop(p, 520, 236, 11, 2.7);
};

export class Scene {
  root = new THREE.Group();
  private sky: THREE.Mesh; private sun: THREE.DirectionalLight; private clouds: THREE.Mesh[] = [];
  private pool = new Pool(); private max: Actor; private cam: { g: THREE.Group; h: THREE.Group };
  constructor(sm: number) {
    const R = this.root, c = ["#a9d4f4", "#7dbbf0", "#4a97ea", "#2a78e2", "#175fd6"], u: Record<string, THREE.IUniform> = {};
    c.forEach((x, i) => { u["c" + i] = { value: untone(x) }; });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 c0,c1,c2,c3,c4; varying vec3 vP; void main(){ float e = degrees(asin(clamp(normalize(vP).y,-1.,1.))); vec3 c = mix(c0,c1,smoothstep(0.,4.,e)); c = mix(c,c2,smoothstep(4.,9.,e)); c = mix(c,c3,smoothstep(9.,15.,e)); c = mix(c,c4,smoothstep(15.,26.,e)); gl_FragColor = vec4(c,1.); }" }));
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    this.sun = new THREE.DirectionalLight("#fff3e0", 2.8); this.sun.castShadow = true; this.sun.shadow.mapSize.set(sm, sm);
    R.add(this.sky, this.sun, this.sun.target, new THREE.HemisphereLight("#dcecff", "#b49a78", 0.55));
    for (const [az, el, w, k] of [[-31, 15, 110, 1], [-9, 12, 130, 2]]) { // degrees from straight down the road
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: cloudHD(k, { lit: "#fffaf2", mid: "#e6e6f6", shade: "#b9c6ec" }), color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const a = THREE.MathUtils.degToRad(az), y = Math.tan(THREE.MathUtils.degToRad(el)) * 600; m.position.set(Math.sin(a) * 600, y, -Math.cos(a) * 600); m.scale.set(w, w / 2, 1); m.layers.set(NOINK); this.clouds.push(m); R.add(m); }
    R.add(street());
    const cg = car(); cg.rotation.set(-0.02, 0, 0.035); cg.scale.z = 0.9; R.add(cg);
    this.cam = speedCam(); this.cam.g.position.copy(CAMPOST); R.add(this.cam.g);
    this.max = new Actor(R);
    const face = Math.atan2(CAM.pos.x - SEAT.x, CAM.pos.z - SEAT.z);
    this.max.r = this.pool.req("max", 1200, 2000, 2, drawMax);
    this.max.mesh.visible = true; this.max.mesh.position.copy(SEAT); this.max.mesh.rotation.set(0, face, 0.05);
    const cards: { fx: Fx }[] = [];
    const card = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: THREE.Vector3, w: number, h: number, rot = 0, soft = false) => {
      const e = new Fx(R); e.r = this.pool.req(key, cw, ch, 1, draw); e.use(soft); e.mesh.visible = true; e.mesh.position.copy(at); e.mesh.scale.set(w, h, 1);
      e.mesh.userData.rot = rot; cards.push({ fx: e }); this.boards.push(e.mesh); return e; };
    // the flash: soft glow + a hard cartoon star at the lamp window
    R.updateMatrixWorld(true);
    const L = this.cam.h.localToWorld(V(0, 0.17, 0.3)), toCam = CAM.pos.clone().sub(L).normalize();
    card("glow", 512, 512, (p) => { const gr = p.g.createRadialGradient(256, 256, 20, 256, 256, 256); for (let i = 0; i <= 10; i++) gr.addColorStop(i / 10, `rgba(255,240,186,${0.85 * (1 - i / 10) ** 2.2})`); p.g.fillStyle = gr; p.g.fillRect(0, 0, 512, 512); }, L.clone().addScaledVector(toCam, -0.75), 2.2, 2.2, 0, true);
    card("star", 800, 800, (p) => { const star = (r0: number, r1: number, n: number, a0: number): P2[] => Array.from({ length: 2 * n }, (_, i) => { const a = a0 + (i / (2 * n)) * Math.PI * 2, r = i % 2 ? r1 : r0 * (i % 4 ? 0.72 : 1); return [400 + r * Math.cos(a), 400 + r * Math.sin(a)] as P2; });
      p.poly(star(380, 130, 8, 0.2), "#ffd23c", 16); p.poly(star(250, 95, 8, 0.2), "#fffbe6", 0); }, L.clone().addScaledVector(toCam, 0.16), 0.56, 0.56).mat.color.setScalar(1.6);
    // speed: ink-free streaks and dust off the back wheels
    const puff = (n: number) => (p: Pen) => { const c2: [number, number, number][] = [[110, 190, 78], [215, 150, 98], [320, 185, 82], [390, 220, 52]]; for (const [x, y, r] of c2.slice(0, n)) p.ell(x, y, r, r * 0.88, "#f1dcc4", 16); for (const [x, y, r] of c2.slice(0, n)) p.ell(x, y, r - 7, r * 0.88 - 7, "#f1dcc4", 0); };
    card("puff4", 480, 320, puff(4), V(0.6, 0.22, -1.25), 0.62, 0.41); card("puff3", 480, 320, puff(3), V(0.48, 0.66, -1.7), 0.46, 0.31);
    this.pool.flush(); this.max.bind(); for (const e of cards) e.fx.bind();
  }
  private boards: THREE.Mesh[] = [];
  update(cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    cam.position.copy(CAM.pos); cam.up.set(0, 1, 0); cam.lookAt(CAM.look); cam.rotateZ(CAM.roll); cam.fov = CAM.fov; cam.near = 0.05; cam.far = 1500;
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.layers.enable(NOINK);
    const at = V(-3, 0, -8), r = 20, s = this.sun.shadow.camera;
    this.sun.position.copy(at).addScaledVector(SUN, 300); this.sun.target.position.copy(at);
    s.left = s.bottom = -r; s.right = s.top = r; s.near = 20; s.far = 600; s.updateProjectionMatrix(); this.sun.shadow.bias = -0.00025; this.sun.shadow.normalBias = 0.02;
    TONE.uLitCol.value.set(1.42, 1.3, 1.12); TONE.uShadeCol.value.set(0.3, 0.26, 0.38); TONE.uShadeLift.value.set(0.04, 0.03, 0.09);
    TONE.uLambert.value = 0.35; TONE.uSideK.value = 0.84; TONE.uTerm.value = 0.2; TONE.uBounce.value.set(0, 0, 0); TONE.uSat.value = 1;
    CHAR.uCharTint.value.set(1, 0.94, 0.9); CHAR.uCharShade.value = 0.92; CHAR.uGrad.value = 0.03; CHAR.uBodyGrad.value = 0.18; CHAR.uSideTint.value.set(0.92, 0.88, 0.96); CARD_K.uGain.value = 1.13;
    this.sky.position.copy(cam.position); scene.fog = new THREE.Fog(untone("#a9d0f0"), 45, 420); scene.background = null;
    for (const m of this.clouds) m.lookAt(cam.position.x, m.position.y, cam.position.z);
    for (const m of this.boards) { m.quaternion.copy(cam.quaternion); m.rotateZ(m.userData.rot ?? 0); }
  }
}
