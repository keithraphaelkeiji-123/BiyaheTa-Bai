// "Project Pigeon" as one three.js scene: sky, Skinner's lab on the top floor of a Minneapolis flour mill, the mill outside,
// the open sea with a warship and glide bombs, the inside of the bomb's nose, a Washington committee room and a night office.
// Cars and cast are posed per frame from stage() (cast.ts). update(id, f, camera) is pure in id + f.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri, Kit } from "./build";
import { ctex, cloudHD, stoneHD, grassHD, facadeHD, planksHD, cobbleHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage, CarPlace, Kind } from "./cast";
import { FPS, SHOTS, LAB, MILL, SEA, CONE, ROOM, OFFICE, camAt, ShotDef } from "./story";

export const loadKit = () => Promise.resolve({} as Kit);

const col = (c: string) => lam("c" + c, () => ({ color: c }));
const bx = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) => b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile), m);
const glowM = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), fog: false });
const discTex = () => ctex("sunDisc2", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 52, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const starTex = () => ctex("starDot", 64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.8)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
/** grey asphalt with patches and grit */
/** a printed sign board */
const signTex = (key: string, text: string, sub: string, bg: string, fg: string) => ctex(key, 1024, 256, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 256); g.strokeStyle = fg; g.lineWidth = 12; g.strokeRect(14, 14, 996, 228);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
  const fit = (t: string, px: number) => { g.font = `bold ${px}px sans-serif`; const w = g.measureText(t).width; if (w > 920) g.font = `bold ${Math.floor((px * 920) / w)}px sans-serif`; };
  fit(text, 120); g.fillText(text, 512, sub ? 110 : 132);
  if (sub) { fit(sub, 48); g.fillText(sub, 512, 200); }
});
/** an interior room (floor, four walls, ceiling beams), centred on x, from z = -9 to 6 */
const room = (b: Batch, wallM: THREE.Material, floorM: THREE.Material, beamCol: string) => {
  bx(b, floorM, -7, -0.2, -9, 7, 0, 6, 2);
  bx(b, wallM, -7.2, 0, -9, -7, 6, 6, 3); bx(b, wallM, 7, 0, -9, 7.2, 6, 6, 3); bx(b, wallM, -7, 0, 6, 7, 6, 6.2, 3); bx(b, wallM, -7, 0, -9.2, 7, 6, -9, 3);
  bx(b, col(beamCol), -7, 6, -9, 7, 6.3, 6);
};
/** the view out of the lab windows: Minneapolis rooftops, the grain elevators and the river */
const millView = (light: "day" | "golden") => ctex("millView" + light, 512, 700, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 700);
  if (light === "day") { gr.addColorStop(0, "#7ab4e8"); gr.addColorStop(0.7, "#cfe4f4"); gr.addColorStop(1, "#e8eef0"); }
  else { gr.addColorStop(0, "#e88a4a"); gr.addColorStop(0.6, "#f8c878"); gr.addColorStop(1, "#ffe0a0"); }
  g.fillStyle = gr; g.fillRect(0, 0, 512, 700);
  g.fillStyle = light === "day" ? "#f4f8fc" : "#ffd8a0"; for (const [x, y, w] of [[90, 120, 90], [330, 80, 120], [420, 200, 70]]) { g.beginPath(); g.ellipse(x, y, w, w * 0.32, 0, 0, 7); g.fill(); }
  const far = light === "day" ? "#a8b4c4" : "#c88a6a", mid = light === "day" ? "#d8d0c0" : "#e8b08a", roof = light === "day" ? "#8a5a46" : "#7a3e2e";
  g.fillStyle = far; for (let i = 0; i < 9; i++) g.fillRect(i * 60, 380 - (i % 3) * 40, 46, 400);
  g.fillStyle = mid; for (let k = 0; k < 4; k++) g.fillRect(250 + k * 56, 210, 46, 400); g.fillRect(240, 180, 240, 40);
  g.fillStyle = light === "day" ? "#5a8ab0" : "#e8a060"; g.fillRect(0, 560, 512, 40);
  g.fillStyle = roof; for (let i = 0; i < 8; i++) g.fillRect(i * 70 - 10, 590 + (i % 2) * 14, 62, 120);
});
const usFlag = () => ctex("usFlag", 320, 200, (g) => { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f4f0e4" : "#c8323a"; g.fillRect(0, i * 200 / 13, 320, 200 / 13 + 1); } g.fillStyle = "#2a3a7a"; g.fillRect(0, 0, 130, 108); g.fillStyle = "#f4f0e4"; for (let a = 0; a < 5; a++) for (let b2 = 0; b2 < 6; b2++) g.fillRect(10 + b2 * 20, 10 + a * 20, 5, 5); });

// ---------------- vehicles ----------------
/** ship: a grey warship (bow +z, waterline y 0, 30 m); bomb: the glide bomb (nose +z, 4 m, wings 4 m); cone: the bomb's nose
 *  on a wooden cradle (tip -z, 1.5 m, its +x side open); rig: the shake table's platform; elec: a grey electronic cabinet */
const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), body = col(paint), dark = col("#2a2e36");
  const lights: THREE.Mesh[] = [];
  if (kind === "ship") {
    const deck = col("#5a5e66"), red = col("#8a2a2a");
    bx(b, red, -2.3, -0.6, -13, 2.3, 0.2, 10); bx(b, body, -2.5, 0.2, -13.4, 2.5, 2.2, 10);
    b.add(new THREE.BoxGeometry(3.5, 2.6, 3.5).rotateY(Math.PI / 4).scale(1, 1, 1.4).translate(0, 0.9, 10), body);
    bx(b, deck, -2.45, 2.2, -13.3, 2.45, 2.3, 10);
    bx(b, body, -1.6, 2.3, -3, 1.6, 4.6, 3); bx(b, body, -1.2, 4.6, 0, 1.2, 6.2, 2.6); bx(b, col("#2a3a4a"), -1.25, 5.4, 2.0, 1.25, 5.8, 2.65); // bridge
    b.add(new THREE.CylinderGeometry(0.75, 0.85, 3.6, 14).translate(0, 5.6, -2), body); bx(b, dark, -0.8, 7.3, -2.8, 0.8, 7.5, -1.2);
    b.add(new THREE.CylinderGeometry(0.1, 0.12, 8, 6).translate(0, 9.5, 1.4), dark); bx(b, dark, -1.6, 11.5, 1.35, 1.6, 11.6, 1.45);
    for (const z of [6.5, -8.5]) { b.add(new THREE.CylinderGeometry(1.1, 1.2, 0.9, 14).translate(0, 2.75, z), body); for (const dx of [-0.3, 0.3]) b.add(new THREE.CylinderGeometry(0.1, 0.1, 3.2, 8).rotateX(Math.PI / 2).translate(dx, 2.9, z + (z > 0 ? 1.8 : -1.8)), dark); }
  } else if (kind === "bomb") {
    b.add(new THREE.CylinderGeometry(0.36, 0.3, 3.0, 14).rotateX(Math.PI / 2).translate(0, 0, -0.2), body);
    b.add(new THREE.SphereGeometry(0.36, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 1.9).translate(0, 0, 1.3), col("#8a9098"));
    for (const dx of [-0.13, 0, 0.13]) b.add(new THREE.CircleGeometry(0.07, 12).translate(dx, 0.1, 0).rotateX(0).translate(0, 0, 1.97), col("#2a4a7a"));
    for (const [w, h, l, x, y, z] of [[4.0, 0.1, 0.8, 0, 0, 0.3], [2.0, 0.08, 0.5, 0, 0, -1.55], [0.08, 0.8, 0.5, 0, 0.4, -1.55]]) b.add(new THREE.BoxGeometry(w, h, l).translate(x, y, z), body);
    bx(b, col("#f4f0e4"), 1.2, 0.051, 0.1, 1.6, 0.052, 0.5);
  } else if (kind === "cone") {
    const wood = col("#6a4428");
    bx(b, wood, -0.5, 0, -0.6, 0.5, 0.18, 0.6); for (const z of [-0.45, 0.45]) bx(b, wood, -0.36, 0.18, z - 0.05, 0.36, 0.3, z + 0.05);
    const shell = new THREE.CylinderGeometry(0.18, 0.42, 1.3, 20, 1, true, Math.PI * 0.18, Math.PI * 1.64); shell.rotateX(-Math.PI / 2); shell.rotateZ(-Math.PI / 2); shell.translate(0, 0.62, 0);
    b.add(shell, lam("coneShell", () => ({ color: paint, side: THREE.DoubleSide })));
    b.add(new THREE.SphereGeometry(0.18, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 1, 1.4).translate(0, 0.62, -0.65), body);
    for (const dx of [-0.08, 0, 0.08]) b.add(new THREE.CircleGeometry(0.035, 12).rotateY(Math.PI).translate(dx, 0.66, -0.89), col("#2a4a7a"));
    b.add(new THREE.CircleGeometry(0.42, 20).translate(0, 0.62, 0.65), col("#3a3e48"));
    bx(b, col("#c98a4a"), -0.05, 0.36, -0.62, 0.05, 0.43, 0.72); // perches inside
  } else if (kind === "rig") {
    bx(b, col("#4a4a52"), -0.85, 0, -0.6, 0.85, 0.08, 0.6);
    bx(b, col("#c8a070"), -0.4, 0.08, -0.3, 0.4, 0.6, 0.3); bx(b, col("#2a2e36"), -0.3, 0.2, -0.31, 0.3, 0.55, -0.3);
    for (const x of [-0.7, 0.7]) b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8).translate(x, 0.33, 0), col("#b8bec6"));
  } else {
    bx(b, body, -0.45, 0.12, -0.3, 0.45, 1.7, 0.3); bx(b, col("#2a2e36"), -0.38, 0.9, -0.31, 0.38, 1.55, -0.3);
    for (let k = 0; k < 3; k++) b.add(new THREE.CircleGeometry(0.08, 14).rotateY(Math.PI).translate(-0.24 + k * 0.24, 0.6, -0.305), col("#f4f0e4"));
    for (const x of [-0.35, 0.35]) for (const z of [-0.2, 0.2]) b.add(new THREE.SphereGeometry(0.06, 8, 6).translate(x, 0.06, z), dark);
    b.add(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 5).translate(0.3, 1.95, 0), dark);
  }
  b.build(g);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { g, lights };
};

/** a round toon tree: trunk + three lumpy canopy balls */
const tree = (b: Batch, x: number, z: number, s: number, c: string) => {
  b.add(new THREE.CylinderGeometry(0.14 * s, 0.22 * s, 2.2 * s, 7).translate(x, 1.1 * s, z), col("#6a4a2e"));
  b.add(new THREE.IcosahedronGeometry(1.3 * s, 1).translate(x, 2.9 * s, z), col(c));
  b.add(new THREE.IcosahedronGeometry(0.95 * s, 1).translate(x + 0.8 * s, 2.5 * s, z + 0.2 * s), col(c));
  b.add(new THREE.IcosahedronGeometry(0.9 * s, 1).translate(x - 0.7 * s, 2.6 * s, z - 0.3 * s), col(c));
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private disc: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<LName, THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private lab = new THREE.Group(); private mill = new THREE.Group(); private sea = new THREE.Group(); private cone = new THREE.Group(); private room = new THREE.Group(); private office = new THREE.Group();
  private labView!: THREE.MeshBasicMaterial;
  private stars: THREE.Points;
  private deskLamp: THREE.Mesh;
  private cars = new Map<string, { g: THREE.Group; lights: THREE.Mesh[] }[]>();
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(_kit: Kit, shadowSize = 4096) {
    const R = this.root;
    // ---- sky + light ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el)); gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK); R.add(this.sky);
    this.disc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.disc.frustumCulled = false; this.disc.layers.set(NOINK); R.add(this.disc);
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(shadowSize, shadowSize);
    R.add(this.hemi, this.sun, this.sun.target);
    const pal = (k: LName) => LOOK[k].cloud;
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, pal("day"))), golden: [0, 1, 2, 3].map((k) => cloudHD(k, pal("golden"))), night: [0, 1, 2, 3].map((k) => cloudHD(k, pal("night"))), lamp: [0, 1, 2, 3].map((k) => cloudHD(k, pal("night"))) };
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60, w = 130 + (i % 4) * 30;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      m.position.set(Math.cos(a) * d, 90 + (i % 4) * 34, Math.sin(a) * d); m.scale.set(w, w / 2, 1); m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }
    // ---- the lab (LAB): top floor of the flour mill. Brick walls, plank floor, three tall windows on the back wall (z = 6)
    // looking over the grain elevators, pigeon cages on the left wall, flour sacks, a chalkboard, the training table (x 0,
    // z 2), the bench with the nose cone (x 2.6, z 2.3), the shake rig spot (x -2.5, z 1.9). Walls and ceiling cast no
    // shadow so the sun pours in as a warm key.
    const Lg = this.lab, lb = new Batch(), lw = new Batch();
    { const brick = lam("millBrick", () => ({ map: stoneHD("millBrickHD", ["#b8644a", "#a85a42", "#c06a4e", "#9a5038"], "#d8c0a0") }));
      bx(lw, lam("labFloor", () => ({ map: planksHD() })), -7, -0.2, -9, 7, 0, 6, 2);
      bx(lw, brick, -7.2, 0, -9, -7, 6, 6, 3); bx(lw, brick, 7, 0, -9, 7.2, 6, 6, 3); bx(lw, brick, -7, 0, -9.2, 7, 6, -9, 3);
      // back wall with three window holes (x -5.5..-3, -1.2..1.2, 3..5.5; y 1.2..4.6)
      const BW = [[-7, -5.5], [-3, -1.2], [1.2, 3], [5.5, 7]] as const;
      for (const [a, b2] of BW) bx(lw, brick, a, 0, 6, b2, 6, 6.2, 3);
      for (const [a, b2] of [[-5.5, -3], [-1.2, 1.2], [3, 5.5]] as const) { bx(lw, brick, a, 0, 6, b2, 1.2, 6.2, 3); bx(lw, brick, a, 4.6, 6, b2, 6, 6.2, 3); }
      bx(lw, col("#8a6a4a"), -7.2, 6.0, -9.2, 7.2, 6.2, 6.2); // ceiling
      for (let z = -8; z <= 5; z += 2.6) bx(lw, col("#5a3a22"), -7, 5.7, z - 0.15, 7, 6.0, z + 0.15); // beams
      lw.add(new THREE.CylinderGeometry(0.28, 0.28, 14, 14).rotateZ(Math.PI / 2).translate(0, 5.2, 4.8), col("#9aa0a8")); // the grain duct
      for (const x of [-4, 0, 4]) lw.add(new THREE.CylinderGeometry(0.2, 0.2, 0.7, 12).translate(x, 4.8, 4.8), col("#9aa0a8"));
      const wood = col("#7a4a2a"), woodD = col("#5a3420"), iron = col("#3a3a44");
      // window frames + muntins
      for (const [a, b2] of [[-5.5, -3], [-1.2, 1.2], [3, 5.5]] as const) {
        bx(lb, wood, a, 1.1, 5.9, b2, 1.25, 6.25); bx(lb, wood, a, 4.55, 5.95, b2, 4.7, 6.2);
        for (const x of [a, (a + b2) / 2 - 0.05, b2 - 0.1]) bx(lb, wood, x, 1.2, 5.95, x + 0.1, 4.6, 6.15);
        for (const y of [2.3, 3.45]) bx(lb, wood, a, y, 5.97, b2, y + 0.07, 6.13);
      }
      // the training table (x -1.2..1.2, z 1.4..2.6, top 0.9)
      bx(lb, wood, -1.25, 0.82, 1.35, 1.25, 0.92, 2.65); for (const x of [-1.15, 1.05]) for (const z of [1.45, 2.45]) bx(lb, woodD, x, 0, z, x + 0.1, 0.82, z + 0.1);
      // the training box on the table: a plywood box with an open front at the camera side, a frosted screen at its back
      bx(lb, col("#c8a070"), -0.45, 0.92, 2.25, 0.75, 1.55, 2.35); for (const x of [-0.45, 0.65]) bx(lb, col("#c8a070"), x, 0.92, 1.75, x + 0.1, 1.55, 2.35); bx(lb, col("#b8905e"), -0.45, 1.55, 1.75, 0.75, 1.6, 2.35);
      bx(lb, col("#8a8a92"), 0.78, 0.92, 1.9, 0.98, 1.0, 2.2); // the grain hopper base
      lb.add(new THREE.CylinderGeometry(0.1, 0.05, 0.22, 10).translate(0.88, 1.12, 2.05), col("#b8bec6"));
      // the bench (x 1.6..3.8, z 1.6..3.0, top 0.9) with tools
      bx(lb, wood, 1.6, 0.82, 1.6, 3.8, 0.92, 3.0); for (const x of [1.65, 3.65]) for (const z of [1.65, 2.85]) bx(lb, woodD, x, 0, z, x + 0.1, 0.82, z + 0.1);
      bx(lb, iron, 3.3, 0.92, 2.5, 3.7, 1.05, 2.9); lb.add(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6).rotateZ(1.2).translate(1.9, 0.95, 2.7), col("#c8a040"));
      // the shake rig base (x -3.6..-1.6, z 1.2..2.6): a steel frame; the shaking platform is a vehicle
      for (const x of [-3.5, -1.7]) for (const z of [1.3, 2.5]) bx(lb, iron, x - 0.05, 0, z - 0.05, x + 0.05, 1.9, z + 0.05);
      bx(lb, iron, -3.55, 1.85, 1.25, -1.65, 1.95, 2.55); bx(lb, col("#2e2e36"), -3.4, 0, 1.4, -1.8, 0.25, 2.4);
      lb.add(new THREE.CylinderGeometry(0.22, 0.22, 0.4, 14).rotateZ(Math.PI / 2).translate(-3.9, 0.3, 1.9), col("#6a7a5a")); // the motor
      // pigeon cages on the left wall (x -6.95..-6.1, z -4..4.4, three tiers)
      bx(lb, wood, -6.95, 0, -4.1, -6.05, 0.35, 4.5);
      for (let r2 = 0; r2 < 3; r2++) { const y = 0.35 + r2 * 0.75; bx(lb, wood, -6.95, y + 0.68, -4.1, -6.05, y + 0.75, 4.5); }
      // flour sacks against the right wall and in the far corner
      const sackM = lam("sack", () => ({ map: ctex("sackTex", 256, 256, (g, r) => { g.fillStyle = "#e8dcc0"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 300; i++) { g.fillStyle = r() > 0.5 ? "rgba(200,184,150,0.5)" : "rgba(250,244,230,0.5)"; g.fillRect(r() * 256, r() * 256, 3, 3); } }) }));
      for (let k = 0; k < 9; k++) { const x = 5.2 + (k % 3) * 0.55, z = -2.6 + Math.floor(k / 3) * 0.0 + (k % 2) * 0.3, y = Math.floor(k / 3) * 0.42;
        lb.add(new THREE.SphereGeometry(0.42, 12, 8).scale(0.62, 0.48, 1).translate(x, 0.22 + y, z + Math.floor(k / 3) * 0.1), sackM); }
      for (let k = 0; k < 6; k++) lb.add(new THREE.SphereGeometry(0.42, 12, 8).scale(0.62, 0.48, 1).translate(-5.6 + (k % 3) * 0.55, 0.22 + Math.floor(k / 3) * 0.42, 5.2), sackM);
      // the chalkboard on the right wall (x = 6.95, z -0.5..3.3, y 1.4..3.2) and a shelf of grain jars
      bx(lb, wood, 6.85, 1.3, -0.6, 6.98, 3.3, 3.4);
      bx(lb, wood, 6.5, 2.0, 3.8, 6.98, 2.06, 5.6); for (let k = 0; k < 5; k++) lb.add(new THREE.CylinderGeometry(0.11, 0.11, 0.3, 10).translate(6.75, 2.21, 4.0 + k * 0.36), col(k % 2 ? "#d8b860" : "#c89a48"));
      bx(lb, wood, 6.5, 1.2, 3.8, 6.98, 1.26, 5.6); for (let k = 0; k < 3; k++) bx(lb, col(["#8a2a2a", "#2a4a6a", "#5a6a2a"][k]), 6.6, 1.26, 4.1 + k * 0.5, 6.95, 1.7, 4.4 + k * 0.5);
      // a stool, a coat stand
      lb.add(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 14).translate(-1.7, 0.68, 1.1), wood); for (let k = 0; k < 3; k++) lb.add(new THREE.CylinderGeometry(0.025, 0.03, 0.68, 6).translate(-1.7 + 0.17 * Math.cos(k * 2.1), 0.34, 1.1 + 0.17 * Math.sin(k * 2.1)), woodD);
      lb.add(new THREE.CylinderGeometry(0.04, 0.05, 1.9, 8).translate(6.2, 0.95, -5), woodD); lb.add(new THREE.SphereGeometry(0.3, 10, 8).scale(0.8, 1.4, 0.6).translate(6.2, 1.55, -5), col("#2a2a34"));
    }
    lw.build(Lg, false); lb.build(Lg);
    { // cage fronts: wire bars with pigeons painted behind
      const cageT = ctex("cageTex", 1024, 256, (g, r) => {
        g.fillStyle = "#3a2a1e"; g.fillRect(0, 0, 1024, 256);
        for (let k = 0; k < 8; k++) { const x = 64 + k * 128, c = ["#9aa4b4", "#b8bcc8", "#8a8a98", "#f0f0f0"][Math.floor(r() * 4)];
          g.fillStyle = c; g.beginPath(); g.ellipse(x, 170, 38, 30, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x + (r() > 0.5 ? 26 : -26), 128, 18, 17, 0, 0, 7); g.fill();
          g.fillStyle = "#5a8a7a"; g.fillRect(x - 14, 140, 28, 10); g.fillStyle = "#241726"; g.beginPath(); g.arc(x + 30 * (r() > 0.5 ? 1 : -1), 124, 3, 0, 7); g.fill(); }
        g.fillStyle = "#c8c0a8"; for (let x = 0; x < 1024; x += 20) g.fillRect(x, 0, 4, 256); g.fillRect(0, 0, 1024, 8); g.fillRect(0, 248, 1024, 8);
        g.fillStyle = "#5a3a22"; for (let x = 0; x < 1024; x += 256) g.fillRect(x, 0, 10, 256);
      });
      for (let r2 = 0; r2 < 3; r2++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 0.68), new THREE.MeshLambertMaterial({ map: cageT })); m.rotation.y = Math.PI / 2; m.position.set(-6.05, 0.35 + r2 * 0.75 + 0.34, 0.2); Lg.add(m); }
      const board = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.8), new THREE.MeshLambertMaterial({ map: ctex("chalkTex", 1024, 486, (g) => {
        g.fillStyle = "#2e4438"; g.fillRect(0, 0, 1024, 486); g.strokeStyle = "rgba(240,240,230,0.85)"; g.lineWidth = 7; g.lineCap = "round";
        g.beginPath(); g.moveTo(80, 300); g.lineTo(420, 300); g.lineTo(390, 350); g.lineTo(120, 350); g.closePath(); g.stroke(); g.strokeRect(200, 250, 120, 50); g.beginPath(); g.moveTo(260, 250); g.lineTo(260, 190); g.stroke();
        g.beginPath(); g.arc(250, 320, 140, 0, 7); g.stroke(); g.beginPath(); g.moveTo(250, 160); g.lineTo(250, 480); g.moveTo(90, 320); g.lineTo(410, 320); g.stroke();
        g.beginPath(); g.ellipse(700, 280, 90, 60, 0, 0, 7); g.stroke(); g.beginPath(); g.arc(800, 200, 40, 0, 7); g.stroke(); g.beginPath(); g.moveTo(838, 196); g.lineTo(880, 210); g.lineTo(836, 214); g.stroke();
        g.beginPath(); g.moveTo(660, 340); g.lineTo(650, 420); g.moveTo(720, 340); g.lineTo(730, 420); g.stroke();
        g.beginPath(); g.moveTo(470, 200); g.lineTo(600, 200); g.moveTo(580, 180); g.lineTo(600, 200); g.lineTo(580, 220); g.stroke();
        for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(880 + (k % 3) * 30, 400 + Math.floor(k / 3) * 26, 6, 0, 7); g.stroke(); }
      }) })); board.rotation.y = -Math.PI / 2; board.position.set(6.84, 2.3, 1.4); Lg.add(board);
      const clock = new THREE.Mesh(new THREE.CircleGeometry(0.36, 24), new THREE.MeshLambertMaterial({ map: ctex("clockTex", 256, 256, (g) => { g.fillStyle = "#f4f0e4"; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.lineWidth = 14; g.strokeStyle = "#3a2a1a"; g.stroke(); g.fillStyle = "#241726"; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.fillRect(128 + 96 * Math.cos(a) - 5, 128 + 96 * Math.sin(a) - 5, 10, 10); } g.lineWidth = 10; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 60); g.moveTo(128, 128); g.lineTo(180, 150); g.stroke(); }) }));
      clock.rotation.y = -Math.PI / 2; clock.position.set(6.84, 3.95, 1.4); Lg.add(clock);
      this.labView = new THREE.MeshBasicMaterial({ map: millView("day"), color: new THREE.Color(1.35, 1.3, 1.2), fog: false });
      for (const x of [-4.25, 0, 4.25]) { const v = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 3.4), this.labView); v.rotation.y = Math.PI; v.position.set(x, 2.9, 6.18); v.layers.set(NOINK); Lg.add(v); }
      for (const x of [-2.2, 1.4]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), glowM(7, 4.6, 2.0)); l.position.set(x, 3.3, 2.0); l.layers.set(NOINK); Lg.add(l);
        const c = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.3, 14, 1, true), new THREE.MeshLambertMaterial({ color: "#2a5a3a", side: THREE.DoubleSide })); c.position.set(x, 3.42, 2.0); Lg.add(c);
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 2.3, 4), col("#1e1e22")); cord.position.set(x, 4.7, 2.0); Lg.add(cord); }
      const sk = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.5), new THREE.MeshLambertMaterial({ map: signTex("flourSack", "FLOUR", "", "#e8dcc0", "#8a2a2a"), transparent: true })); sk.position.set(5.75, 0.55, -2.15); sk.rotation.y = Math.PI; Lg.add(sk);
    }
    Lg.position.set(...LAB); R.add(Lg);

    // ---- the mill outside (MILL): a six-storey brick mill (x -10..10, z 0..14, front face at z = 0), grain elevators on
    // its right, a rail siding and a cobbled yard in front, the river behind the camera. Top-floor window at (2, 18.6) lit.
    const Mg = this.mill, mb = new Batch();
    { mb.add(quad(V(-300, 0, 300), V(300, 0, 300), V(300, 0, -300), V(-300, 0, -300), 60, 60), lam("yardG", () => ({ map: grassHD() })));
      const cob = cobbleHD(); cob.wrapS = cob.wrapT = THREE.RepeatWrapping;
      mb.add(quad(V(-40, 0.01, 0), V(40, 0.01, 0), V(40, 0.01, -16), V(-40, 0.01, -16), 30, 6), lam("millCob", () => ({ map: cob })));
      const front = lam("millFront", () => ({ map: facadeHD("millF", 20, 21, { wall: "#b8644a", shutter: "#2f3f4a", door: true, brick: true }) }));
      mb.add(quad(V(10, 0, -0.1), V(-10, 0, -0.1), V(-10, 21, -0.1), V(10, 21, -0.1)), front);
      bx(mb, col("#9a5038"), -10, 0, 0.01, 10, 21, 14); bx(mb, col("#d8c0a0"), -10.3, 21, -0.3, 10.3, 21.6, 14.3); // cornice
      bx(mb, col("#6a3a2a"), -6, 21.6, 4, -3, 24, 8); // the roof house
      mb.add(new THREE.CylinderGeometry(0.7, 0.9, 12, 14).translate(-8, 27, 10), col("#8a4a32")); // chimney
      for (let k = 0; k < 6; k++) { const x = 13 + (k % 3) * 4.3, z = 3 + Math.floor(k / 3) * 4.3; mb.add(new THREE.CylinderGeometry(2.1, 2.1, 30, 20).translate(x, 15, z), col("#d8d0c0")); }
      bx(mb, col("#c8c0b0"), 10.8, 30, 0.8, 24, 34, 9.8); // headhouse on the elevators
      for (let x = -40; x < 40; x += 0.8) bx(mb, col("#5a3a22"), x, 0.02, -7.6, x + 0.25, 0.1, -6.0); // rail ties
      for (const z of [-7.2, -6.4]) bx(mb, col("#4a4a52"), -40, 0.1, z - 0.05, 40, 0.18, z + 0.05);
      for (const x of [-26, -14]) { bx(mb, col("#7a3a2a"), x, 0.7, -8.3, x + 10, 3.6, -5.3); bx(mb, col("#5a2a1e"), x - 0.2, 3.6, -8.4, x + 10.2, 3.8, -5.2); for (const xx of [x + 1.5, x + 8.5]) for (const z of [-8.0, -5.6]) mb.add(new THREE.CylinderGeometry(0.4, 0.4, 0.2, 12).rotateX(Math.PI / 2).translate(xx, 0.5, z), col("#2a2a30")); }
      for (let x = -30; x < 30; x += 10) { bx(mb, col("#2a2a30"), x - 0.06, 0, -14.6, x + 0.06, 3.6, -14.4); bx(mb, col("#3a3a42"), x - 0.2, 3.6, -14.7, x + 0.2, 4.0, -14.3); }
      for (let i = 0; i < 14; i++) tree(mb, -60 + i * 9 + (i % 3), -22 - (i % 4) * 3, 1.0 + (i % 3) * 0.3, ["#6a8a3a", "#7a9a42", "#5a7a34"][i % 3]);
      for (let k = 0; k < 8; k++) { const x = -60 + k * 16; bx(mb, col(["#9a6a50", "#a8745a", "#8a5a46"][k % 3]), x, 0, 30, x + 12, 8 + (k % 3) * 4, 44); }
    }
    mb.build(Mg);
    { const w = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.9), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 2.2, 1.1) })); w.rotation.y = Math.PI; w.position.set(2, 18.6, -0.2); Mg.add(w);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 2.6), new THREE.MeshLambertMaterial({ map: signTex("millSign", "FLOUR MILLS", "", "#f4ead0", "#8a1e2e") })); s.rotation.y = Math.PI; s.position.set(17.4, 26, -0.05); Mg.add(s); }
    Mg.position.set(...MILL); R.add(Mg);

    // ---- the sea (SEA): open ocean, a far coastline, the ship and bombs are vehicles ----
    const Sg = this.sea, sb = new Batch();
    { const water = lam("seaWater", () => { const t = ctex("seaTex", 1024, 1024, (g, r) => {
          g.fillStyle = "#2f6f9a"; g.fillRect(0, 0, 1024, 1024);
          for (let i = 0; i < 700; i++) { g.strokeStyle = r() > 0.4 ? "rgba(140,200,230,0.55)" : "rgba(20,60,100,0.5)"; g.lineWidth = 3 + r() * 4; const x = r() * 1024, y = r() * 1024, w = 20 + r() * 60; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 8, x + w, y); g.stroke(); }
        }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
      sb.add(quad(V(-900, 0, 900), V(900, 0, 900), V(900, 0, -900), V(-900, 0, -900), 220, 220), water);
      for (let k = 0; k < 7; k++) sb.add(new THREE.SphereGeometry(60 + 20 * (k % 3), 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(2.2, 0.25, 1).translate(-400 + k * 140, -2, 520 + (k % 2) * 60), col(["#6a8a5a", "#7a9466", "#5a7a52"][k % 3]));
    }
    sb.build(Sg, false);
    Sg.position.set(...SEA); R.add(Sg);

    // ---- inside the nose (CONE): a riveted steel drum (axis x) seen from inside; three perches at x -0.9, 0, 0.9 ----
    const Cg = this.cone, cb = new Batch();
    { const steel = lam("coneSteel", () => ({ map: ctex("coneSteelTex", 512, 512, (g, r) => { g.fillStyle = "#5a6070"; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 512; y += 128) { g.fillStyle = "#3e4450"; g.fillRect(0, y, 512, 8); for (let x = 10; x < 512; x += 32) { g.fillStyle = "#8a90a0"; g.beginPath(); g.arc(x, y + 20, 5, 0, 7); g.fill(); } } for (let i = 0; i < 400; i++) { g.fillStyle = r() > 0.5 ? "rgba(120,128,140,0.4)" : "rgba(60,64,74,0.4)"; g.fillRect(r() * 512, r() * 512, 4, 4); } }), side: THREE.BackSide }));
      cb.add(new THREE.CylinderGeometry(2.4, 2.4, 6, 24, 1, true).rotateZ(Math.PI / 2).translate(0, 1.2, 1.8), steel);
      bx(cb, col("#3a3e48"), -3, -0.2, -0.6, 3, 0.3, 4.2);
      for (const x of [-2.4, -1.35, -0.45, 0.45, 1.35, 2.4]) cb.add(new THREE.TorusGeometry(2.38, 0.06, 6, 30).rotateY(Math.PI / 2).translate(x, 1.2, 1.8), col("#3e4450"));
      for (const x of [-0.9, 0, 0.9]) { bx(cb, col("#6a4a2a"), x - 0.3, 0.3, 1.9, x + 0.3, 0.45, 2.3); bx(cb, col("#2e2e36"), x + 0.08, 0.3, 2.62, x + 0.12, 1.5, 2.9); } // perches + partitions
      for (let k = 0; k < 5; k++) cb.add(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 5).rotateX(Math.PI / 2).translate(-1.6 + k * 0.8, 2.6, 2.0), col("#c8a040")); // wires
    }
    cb.build(Cg, false);
    { const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), glowM(6, 3.8, 1.6)); b2.position.set(0, 2.9, 1.4); b2.layers.set(NOINK); Cg.add(b2); }
    Cg.position.set(...CONE); R.add(Cg);

    // ---- the committee room (ROOM): panelled walls, red carpet, the long table (x -3.4..3.4, z 3.0..4.2, top 0.8), a stand
    // for the box (x 0, z 1.75, top 0.95), the big window behind the table with the dome outside ----
    const Rg = this.room, rbb = new Batch(), rw = new Batch();
    { const panel = lam("roomWall", () => ({ map: planksHD() }));
      bx(rw, col("#8a2a2a"), -7, -0.2, -9, 7, 0, 6, 2);
      bx(rw, panel, -7.2, 0, -9, -7, 6, 6, 3); bx(rw, panel, 7, 0, -9, 7.2, 6, 6, 3); bx(rw, panel, -7, 0, -9.2, 7, 6, -9, 3);
      bx(rw, panel, -7, 0, 6, -1.6, 6, 6.2, 3); bx(rw, panel, 1.6, 0, 6, 7, 6, 6.2, 3); bx(rw, panel, -1.6, 0, 6, 1.6, 1.6, 6.2); bx(rw, panel, -1.6, 4.9, 6, 1.6, 6, 6.2);
      bx(rw, col("#f0e8d8"), -7.2, 6.0, -9.2, 7.2, 6.2, 6.2);
      const wood = col("#5a3420"), cloth = col("#2a5a3a");
      bx(rbb, wood, -3.5, 0, 3.0, 3.5, 0.74, 4.2); bx(rbb, cloth, -3.55, 0.74, 2.95, 3.55, 0.8, 4.25); bx(rbb, cloth, -3.55, 0.3, 2.94, 3.55, 0.8, 2.96);
      for (let k = 0; k < 5; k++) { const x = -2.8 + k * 1.4; bx(rbb, col("#6a2a22"), x - 0.3, 0.45, 4.5, x + 0.3, 0.55, 5.0); bx(rbb, col("#6a2a22"), x - 0.3, 0.55, 4.95, x + 0.3, 1.7, 5.05); }
      for (let k = 0; k < 4; k++) { rbb.add(new THREE.CylinderGeometry(0.05, 0.045, 0.14, 10).translate(-2.1 + k * 1.4, 0.87, 3.25), col("#c8dcec")); }
      rbb.add(new THREE.CylinderGeometry(0.09, 0.08, 0.26, 12).translate(0.7, 0.93, 3.3), col("#c8ccd4"));
      bx(rbb, wood, -0.4, 0, 1.45, 0.4, 0.9, 2.05); bx(rbb, col("#6a4428"), -0.45, 0.9, 1.4, 0.45, 0.95, 2.1); // the stand
      bx(rbb, col("#3a2a1a"), -1.7, 1.5, 5.9, 1.7, 1.62, 6.05); bx(rbb, col("#3a2a1a"), -1.7, 4.85, 5.9, 1.7, 4.97, 6.05); for (const x of [-1.7, -0.06, 1.58]) bx(rbb, col("#3a2a1a"), x, 1.6, 5.9, x + 0.12, 4.9, 6.05);
      bx(rbb, col("#e8e0cc"), 4.95, 0, 4.95, 5.05, 3.4, 5.05); // flag pole
      for (const z of [-2, 2.5]) { bx(rbb, col("#c8a040"), -6.98, 2.2, z - 0.75, -6.9, 3.8, z + 0.75); bx(rbb, col("#5a4a3a"), -6.9, 2.32, z - 0.62, -6.88, 3.68, z + 0.62); }
      bx(rbb, col("#5a3420"), 6.0, 0, -1.0, 6.98, 2.2, 1.8); for (let r2 = 0; r2 < 3; r2++) for (let k = 0; k < 6; k++) bx(rbb, col(["#8a2a2a", "#2a4a6a", "#5a6a2a", "#a8843a"][(r2 + k) % 4]), 6.05, 0.2 + r2 * 0.7, -0.9 + k * 0.45, 6.4, 0.75 + r2 * 0.7, -0.55 + k * 0.45);
    }
    rw.build(Rg, false); rbb.build(Rg);
    { const v = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 3.4), new THREE.MeshBasicMaterial({ map: ctex("domeView", 512, 520, (g) => {
          const gr = g.createLinearGradient(0, 0, 0, 520); gr.addColorStop(0, "#8ac0ec"); gr.addColorStop(1, "#d8ecf8"); g.fillStyle = gr; g.fillRect(0, 0, 512, 520);
          g.fillStyle = "#f4f0e8"; g.fillRect(60, 360, 392, 160); g.beginPath(); g.ellipse(256, 300, 110, 100, 0, Math.PI, 0); g.fill(); g.fillRect(146, 296, 220, 70);
          g.fillRect(244, 150, 24, 60); g.beginPath(); g.arc(256, 150, 16, 0, 7); g.fill(); g.fillStyle = "#c8c4bc"; for (let x = 160; x < 360; x += 22) g.fillRect(x, 300, 8, 64); for (let x = 70; x < 450; x += 26) g.fillRect(x, 380, 10, 130);
          g.fillStyle = "#5a8a4a"; for (const x of [20, 470]) { g.beginPath(); g.ellipse(x, 440, 60, 50, 0, 0, 7); g.fill(); }
        }), color: new THREE.Color(1.3, 1.3, 1.25), fog: false }));
      v.rotation.y = Math.PI; v.position.set(0, 3.25, 6.18); v.layers.set(NOINK); Rg.add(v);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.75), new THREE.MeshLambertMaterial({ map: usFlag(), side: THREE.DoubleSide })); fl.position.set(4.4, 3.0, 5.0); fl.rotation.y = Math.PI; Rg.add(fl);
      const ch = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), glowM(6, 4.8, 2.6)); ch.position.set(0, 5.1, 2.5); ch.layers.set(NOINK); Rg.add(ch); }
    Rg.position.set(...ROOM); R.add(Rg);

    // ---- the office at night: panelled walls, carpet, the big desk, filing cabinets, bookshelf, the desk lamp ----
    const Og = this.office, ob = new Batch();
    room(ob, lam("offWall", () => ({ map: planksHD() })), col("#6a3a3a"), "#5a3a22");
    bx(ob, col("#5a3420"), -1.4, 0, 2.7, 1.4, 0.78, 3.7); bx(ob, col("#6a4428"), -1.5, 0.78, 2.6, 1.5, 0.86, 3.8); // desk
    bx(ob, col("#2a4a3a"), -1.2, 0.86, 2.8, 1.2, 0.87, 3.6); // blotter
    bx(ob, col("#3a2a22"), -0.4, 0, 4.2, 0.4, 0.5, 4.8); bx(ob, col("#3a2a22"), -0.4, 0.5, 4.7, 0.4, 1.5, 4.85); // chair
    for (const x of [-5.6, -4.6, 4.0, 5.0]) { bx(ob, col("#7a8088"), x, 0, 5.2, x + 0.9, 1.9, 5.9); for (let j = 0; j < 3; j++) bx(ob, col("#d8d8d8"), x + 0.35, 0.4 + 0.55 * j, 5.18, x + 0.55, 0.46 + 0.55 * j, 5.2); }
    bx(ob, col("#5a3a22"), 0.8, 2.0, 5.92, 3.6, 4.4, 5.98); // window frame
    bx(ob, col("#2a5a3a"), 0.9, 0.86, 3.2, 1.3, 0.9, 3.5); ob.add(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 6).translate(1.1, 1.05, 3.35), col("#c8a040"));
    bx(ob, col("#8a6a4a"), -1.3, 0.86, 2.9, -0.8, 0.98, 3.3); // the in-tray
    ob.add(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 10).translate(-0.9, 0.93, 3.45), col("#1e1e22")); bx(ob, col("#c8a040"), -0.98, 0.86, 3.38, -0.6, 0.88, 3.52); // ink + pen tray
    bx(ob, col("#5a3a22"), -6.9, 0, -2.5, -6.3, 3.2, 1.5); for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) bx(ob, col(["#8a2a2a", "#2a4a6a", "#5a6a2a", "#a8843a"][(r + k) % 4]), -6.85, 0.25 + r * 0.75, -2.3 + k * 0.4, -6.4, 0.75 + r * 0.75 - 0.05 * (k % 3), -2.0 + k * 0.4); // bookshelf
    bx(ob, col("#3a2a1a"), -3.0, 2.2, 5.92, -0.8, 3.8, 5.98); bx(ob, col("#c8b890"), -2.85, 2.35, 5.9, -0.95, 3.65, 5.92); // a framed photo of the stadium
    bx(ob, col("#6a4a2a"), -5.8, 0, 3.6, -4.6, 0.9, 4.6); bx(ob, col("#d8c8a8"), -5.7, 0.9, 3.7, -4.7, 1.05, 4.5); // side table with files
    ob.add(new THREE.CylinderGeometry(0.28, 0.2, 0.6, 12).translate(4.6, 0.3, 3.2), col("#3a3a42")); // waste basket
    bx(ob, col("#6a4a32"), -7.2, 6.3, -9.2, 7.2, 6.5, 6.2); // ceiling
    ob.build(Og);
    { const w = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.04, 0.06, 0.16) })); w.rotation.y = Math.PI; w.position.set(2.2, 3.2, 5.9); Og.add(w);
      const mn = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.4, 2.0) })); mn.rotation.y = Math.PI; mn.position.set(2.9, 3.8, 5.88); Og.add(mn); }
    { const wb = new Batch(); bx(wb, col("#5a3a22"), 2.15, 2.1, 5.86, 2.25, 4.3, 5.9); bx(wb, col("#5a3a22"), 0.9, 3.15, 5.86, 3.5, 3.25, 5.9); wb.build(Og); }
    this.deskLamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), glowM(7, 3.8, 1.2)); this.deskLamp.position.set(1.1, 1.18, 3.3); this.deskLamp.layers.set(NOINK); Og.add(this.deskLamp);
    { const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.26, 0.18, 14, 1, true), new THREE.MeshLambertMaterial({ color: "#2a6a4a", side: THREE.DoubleSide })); sh.position.set(1.1, 1.24, 3.35); Og.add(sh); }
    { const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), glowM(6, 4.6, 2.6)); l.position.set(0, 5.4, 2.0); l.layers.set(NOINK); Og.add(l); }
    Og.position.set(...OFFICE); R.add(Og);

    // ---- night sky: stars ----
    const sp: number[] = [];
    for (let i = 0; i < 700; i++) { const u = (Math.sin(i * 12.9898) * 43758.5453) % 1, v = (Math.sin(i * 78.233) * 12345.678) % 1; const az = Math.abs(u) * Math.PI * 2, el = 0.08 + Math.abs(v) * 1.4; sp.push(Math.cos(el) * Math.cos(az) * 900, Math.sin(el) * 900, Math.cos(el) * Math.sin(az) * 900); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ map: starTex(), color: new THREE.Color(2.2, 2.2, 2.4), size: 5, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
    this.stars.frustumCulled = false; this.stars.layers.set(NOINK); R.add(this.stars);
  }

  private shotSun(id: number, s: ShotDef) {
    let v = this.sunCache.get(id);
    if (v) return v;
    const L = LIGHTS[s.light];
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) { const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1; fx += x / n; fz += z / n; }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(s.sunAz ?? L.az), el = THREE.MathUtils.degToRad(s.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }
  private placeCars(list: CarPlace[], lightsOn: boolean) {
    const used = new Map<string, number>();
    for (const c of list) {
      const key = `${c.kind}|${c.color}`, n = used.get(key) ?? 0;
      let arr = this.cars.get(key);
      if (!arr) { arr = []; this.cars.set(key, arr); }
      while (arr.length <= n) { const v = vehicle(c.kind, c.color); this.root.add(v.g); arr.push(v); }
      const v = arr[n]; used.set(key, n + 1);
      v.g.visible = true; v.g.position.set(c.x, c.y ?? 0, c.z); v.g.rotation.set(c.pitch ?? 0, c.yaw, c.roll ?? 0, "YXZ");
      for (const l of v.lights) l.visible = lightsOn;
    }
    for (const [key, arr] of this.cars) { const n = used.get(key) ?? 0; for (let i = n; i < arr.length; i++) arr[i].g.visible = false; }
  }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light], K = LOOK[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.05; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const explain = s.set === "office";
    const inside = s.set === "office" || s.set === "lab" || s.set === "room" || s.set === "cone";
    // ---- light ----
    const sunDir = this.shotSun(id, s);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 9, 8, 90);
    if (inside) Rr = 12;
    this.sun.position.copy(focus).addScaledVector(sunDir, 300); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 600; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    CARD_K.uGain.value = s.light === "night" ? (explain ? 0.95 : 0.88) : s.light === "lamp" ? 0.97 : 1.03;
    if (explain) { CHAR.uCharTint.value.set(0.95, 0.8, 0.66); TONE.uLitCol.value.set(0.7, 0.62, 0.62); }
    if (inside) { TONE.uShadeCol.value.set(0.5, 0.4, 0.32); TONE.uShadeLift.value.set(0.08, 0.06, 0.05); }
    // ---- sky ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((hx, i) => untone(hx, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    if (explain) { this.fog.near = 4; this.fog.far = 22; this.fog.color.setRGB(0.05, 0.05, 0.09); }
    if (inside && !explain) { this.fog.near = 30; this.fog.far = 200; }
    scene.fog = this.fog; scene.background = null;
    const nightOut = !inside && (s.light as string) === "night";
    const storm = 0;
    // toon light: flat tones from one side, people always bright
    TONE.uFlat.value = 1; TONE.uBounce.value.set(0, 0, 0); CHAR.uGrad.value = 0; CHAR.uBodyGrad.value = 0; CHAR.uCharShade.value = 1; CHAR.uSideTint.value.set(1, 1, 1); CHAR.uCharTint.value.lerp(new THREE.Vector3(1, 1, 1), nightOut ? 0.55 : 0.8); CARD_K.uGain.value = nightOut ? 1.0 : 1.08;
    if (s.light === "day" && !inside && !storm) { TONE.uLitCol.value.set(1.16, 1.13, 1.08); TONE.uShadeCol.value.set(0.34, 0.33, 0.47); TONE.uShadeLift.value.set(0.04, 0.045, 0.1); } else if (inside && (s.light === "day" || s.light === "lamp") && !(s as { pit?: boolean }).pit) { TONE.uLitCol.value.set(1.13, 1.02, 0.9); TONE.uShadeCol.value.set(0.84, 0.72, 0.7); TONE.uShadeLift.value.set(0.05, 0.04, 0.04); }
    const dm = this.disc.material as THREE.SpriteMaterial;
    this.disc.visible = s.light === "golden";
    if (this.disc.visible) {
      const dir = new THREE.Vector3().copy(sunDir).setY(0.06).normalize(); dm.color.setRGB(6.0, 4.4, 2.4);
      this.disc.position.copy(cam.position).addScaledVector(dir, 900); this.disc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.6)));
    }
    this.stars.visible = false; this.stars.position.copy(cam.position);
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = !inside && !explain && s.light !== "night"; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.lab.visible = s.set === "lab"; this.mill.visible = s.set === "mill"; this.sea.visible = s.set === "sea"; this.cone.visible = s.set === "cone"; this.room.visible = s.set === "room"; this.office.visible = s.set === "office";
    this.labView.map = millView(s.light === "golden" ? "golden" : "day");
    this.deskLamp.visible = true;
    // ---- cast + effects + traffic ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
    this.placeCars(st.cars, s.light !== "day" && !inside);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const vd = cam.getWorldDirection(V(0, 0, 0)), yawAll = Math.atan2(-vd.x, -vd.z); let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, hgt, kk] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, hgt, kk, p.draw);
      a.mesh.visible = true; a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? yawAll, p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      a.mesh.castShadow = true;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft); e2.mesh.castShadow = !p.soft && !p.flat && p.w > 0.2 && p.z > cam.position.z - 40; e2.mesh.visible = true; e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else if (p.yaw !== undefined) e2.mesh.rotation.set(0, p.yaw, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e3 of fused) e3.bind();
    return focus;
  }
}
export { LAB };
