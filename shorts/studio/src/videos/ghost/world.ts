import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri, Kit } from "./build";
import { ctex, cloudHD, grassHD, planksHD, stoneHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage, CarPlace, Kind } from "./cast";
import { FPS, SHOTS, FIELD, CAMP, CAFE, RHINE, OFFICE, HALL, camAt, ShotDef } from "./story";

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
const usFlag = () => ctex("usFlag", 320, 200, (g) => { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f4f0e4" : "#c8323a"; g.fillRect(0, i * 200 / 13, 320, 200 / 13 + 1); } g.fillStyle = "#2a3a7a"; g.fillRect(0, 0, 130, 108); g.fillStyle = "#f4f0e4"; for (let a = 0; a < 5; a++) for (let b2 = 0; b2 < 6; b2++) g.fillRect(10 + b2 * 20, 10 + a * 20, 5, 5); });
const starTexW = () => ctex("usStar", 256, 256, (g) => {
  g.clearRect(0, 0, 256, 256); g.strokeStyle = "#f4f0e4"; g.lineWidth = 16; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.stroke();
  g.fillStyle = "#f4f0e4"; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 36 : 92; g.lineTo(128 + r * Math.cos(a), 128 + r * Math.sin(a)); } g.closePath(); g.fill();
});
const starM = () => lam("usStarM", () => ({ map: starTexW(), transparent: true, alphaTest: 0.5 }));

// ---------------- vehicles ----------------
/** tank: an inflatable rubber Sherman (nose +z; soft rounded hull, a valve on the left flank); truck: a 2.5-ton cargo truck with a
 *  canvas tilt; cannon: a towed gun (muzzle +z); sound: a half-track with a giant speaker horn on the back, mouth +z; jeep (bumper
 *  +z); bike: a bicycle along z; boat: an assault boat (bow +z); drawer: a filing drawer (front -z) */
const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), body = col(paint), dark = col("#1e1e22"), olive = col("#56603e");
  const lights: THREE.Mesh[] = [];
  if (kind === "tank") {
    const rub = col(paint), tr = col("#3a3a36");
    for (const x of [-1.15, 1.15]) { b.add(new THREE.CapsuleGeometry(0.42, 4.6, 6, 14).rotateX(Math.PI / 2).scale(0.75, 1, 1).translate(x, 0.45, 0), tr);
      for (let k = 0; k < 5; k++) b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 14).rotateZ(Math.PI / 2).translate(x * 1.27, 0.38, -2 + k), col("#2a2a26")); }
    b.add(new THREE.CapsuleGeometry(0.55, 4.0, 6, 16).rotateX(Math.PI / 2).scale(1.95, 0.85, 1).translate(0, 1.05, 0), rub);
    b.add(new THREE.SphereGeometry(0.95, 18, 12).scale(1.0, 0.62, 1.15).translate(0, 1.7, -0.3), rub);
    b.add(new THREE.CapsuleGeometry(0.11, 2.2, 4, 10).rotateX(Math.PI / 2).translate(0, 1.85, 1.6), rub);
    b.add(new THREE.CylinderGeometry(0.28, 0.3, 0.16, 12).translate(0, 2.25, -0.5), rub);
    b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8).rotateZ(Math.PI / 2).translate(1.12, 1.1, 0.6), col("#b8bec6")); // the valve
    for (const s of [-1, 1]) b.add(new THREE.PlaneGeometry(0.58, 0.58).rotateY((s * Math.PI) / 2).translate(s * 1.1, 1.08, -0.6), starM());
    b.add(new THREE.PlaneGeometry(0.8, 0.8).rotateX(-Math.PI / 2).translate(0, 2.34, -0.5), starM());
  } else if (kind === "truck") {
    for (const z of [-1.6, 0.2, 1.4]) for (const x of [-0.95, 0.95]) b.add(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 16).rotateZ(Math.PI / 2).translate(x, 0.45, z), dark);
    bx(b, body, -1.0, 0.6, -2.6, 1.0, 1.0, 2.6); bx(b, body, -0.75, 1.0, 1.3, 0.75, 1.5, 2.6); bx(b, body, -0.95, 1.0, 0.2, 0.95, 2.2, 1.3);
    bx(b, col("#3a5a7a"), -0.8, 1.6, 1.29, 0.8, 2.05, 1.32);
    b.add(new THREE.CylinderGeometry(1.05, 1.05, 2.7, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).scale(1, 0.75, 1).translate(0, 1.0, -1.2), col("#6a704e"));
    bx(b, col("#6a704e"), -1.0, 1.0, -2.6, 1.0, 1.75, 0.2);
    for (const s of [-1, 1]) b.add(new THREE.PlaneGeometry(0.8, 0.8).rotateY((s * Math.PI) / 2).translate(s * 1.01, 1.4, -1.2), starM());
  } else if (kind === "cannon") {
    for (const x of [-0.75, 0.75]) b.add(new THREE.CylinderGeometry(0.5, 0.5, 0.2, 16).rotateZ(Math.PI / 2).translate(x, 0.5, 0), dark);
    bx(b, body, -0.7, 0.35, -0.3, 0.7, 1.3, -0.2); b.add(new THREE.CapsuleGeometry(0.13, 3.0, 4, 10).rotateX(Math.PI / 2).rotateX(-0.15).translate(0, 0.95, 1.2), body);
    b.add(new THREE.CylinderGeometry(0.25, 0.25, 0.9, 12).rotateX(Math.PI / 2).translate(0, 0.85, -0.2), body);
    for (const x of [-0.4, 0.4]) bx(b, body, x - 0.07, 0.1, -3.0, x + 0.07, 0.3, -0.3);
  } else if (kind === "sound") {
    for (const z of [1.6]) for (const x of [-0.95, 0.95]) b.add(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 16).rotateZ(Math.PI / 2).translate(x, 0.45, z), dark);
    for (const x of [-0.95, 0.95]) b.add(new THREE.CapsuleGeometry(0.4, 2.6, 6, 12).rotateX(Math.PI / 2).scale(0.8, 1, 1).translate(x, 0.45, -1.2), col("#3a3a36"));
    bx(b, body, -1.0, 0.6, -2.8, 1.0, 1.6, 2.3); bx(b, body, -0.9, 1.6, 0.6, 0.9, 2.1, 1.4); bx(b, col("#3a5a7a"), -0.8, 1.65, 1.39, 0.8, 2.0, 1.42);
    bx(b, col("#4a4a44"), -0.6, 1.6, -2.4, 0.6, 2.2, -1.0); // amplifier
    b.add(new THREE.CylinderGeometry(1.1, 0.25, 2.0, 20, 1, true).rotateX(Math.PI / 2).translate(0, 2.9, -1.2), olive);
    b.add(new THREE.CircleGeometry(1.05, 20).translate(0, 2.9, -0.21), col("#3a3e30")); for (const rr of [0.4, 0.7]) b.add(new THREE.TorusGeometry(rr, 0.03, 4, 20).translate(0, 2.9, -0.19), col("#1e1e22"));
    b.add(new THREE.CylinderGeometry(0.35, 0.35, 0.5, 14).rotateX(Math.PI / 2).translate(0, 2.9, -2.4), col("#4a4a44"));
    bx(b, col("#4a4a44"), -0.1, 2.1, -1.8, 0.1, 2.6, -1.4);
    for (let k = 0; k < 6; k++) b.add(new THREE.CylinderGeometry(0.012, 0.012, 3.0, 4).translate(0.8, 3.1, -2.6), col("#8a8a80"));
  } else if (kind === "jeep") {
    for (const z of [-1.1, 1.1]) for (const x of [-0.7, 0.7]) b.add(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14).rotateZ(Math.PI / 2).translate(x, 0.33, z), dark);
    bx(b, body, -0.75, 0.4, -1.7, 0.75, 0.95, 1.6); bx(b, body, -0.7, 0.95, 0.6, 0.7, 1.0, 1.6);
    bx(b, col("#5a6248"), -0.78, 0.3, 1.6, 0.78, 0.55, 1.72); // bumper
    bx(b, col("#3a5a7a"), -0.7, 1.0, 0.55, 0.7, 1.5, 0.6); bx(b, dark, -0.7, 1.0, 0.52, 0.7, 1.04, 0.62);
    for (const x of [-0.4, 0.4]) bx(b, col("#3a3a36"), x - 0.25, 0.95, -0.7, x + 0.25, 1.35, -0.3);
    b.add(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 14).rotateX(Math.PI / 2).translate(0, 0.9, -1.8), dark);
    b.add(new THREE.PlaneGeometry(0.6, 0.6).rotateX(-Math.PI / 2 + 0.1).translate(0, 1.01, 1.1), starM());
  } else if (kind === "bike") {
    for (const z of [-0.55, 0.55]) b.add(new THREE.TorusGeometry(0.33, 0.03, 6, 20).rotateY(Math.PI / 2).translate(0, 0.35, z), dark);
    const fr = col(paint);
    for (const [p, q] of [[[0, 0.35, -0.55], [0, 0.8, -0.05]], [[0, 0.8, -0.05], [0, 0.8, 0.45]], [[0, 0.35, -0.55], [0, 0.35, 0.05]], [[0, 0.35, 0.05], [0, 0.8, 0.45]], [[0, 0.35, 0.55], [0, 1.0, 0.45]], [[0, 0.35, 0.05], [0, 0.85, -0.1]]] as const) {
      const a = V(p[0], p[1], p[2]), c = V(q[0], q[1], q[2]), d = c.clone().sub(a), L = d.length();
      const geo = new THREE.CylinderGeometry(0.025, 0.025, L, 5); geo.translate(0, L / 2, 0); geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); geo.translate(a.x, a.y, a.z); b.add(geo, fr); }
    bx(b, dark, -0.06, 0.88, -0.2, 0.06, 0.92, 0.0); bx(b, dark, -0.25, 1.0, 0.42, 0.25, 1.03, 0.48);
    bx(b, col("#8a6a4a"), -0.2, 0.55, 0.62, 0.2, 0.75, 0.9); // basket
  } else if (kind === "boat") {
    const ply = col("#7a7a5a");
    bx(b, ply, -0.8, 0, -2.2, 0.8, 0.12, 2.2); for (const s of [-1, 1]) bx(b, ply, s * 0.8 - 0.06, 0, -2.2, s * 0.8 + 0.06, 0.6, 2.2);
    bx(b, ply, -0.8, 0, -2.25, 0.8, 0.6, -2.15); b.add(new THREE.ConeGeometry(0.85, 0.9, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4).scale(1, 0.55, 1).translate(0, 0.3, 2.6), ply);
  } else if (kind === "drawer") {
    bx(b, col(paint), -0.42, -0.24, -0.02, 0.42, 0.24, 0.6); bx(b, col("#b8bec6"), -0.12, -0.04, -0.06, 0.12, 0.02, -0.02);
    bx(b, col("#f0e8cc"), -0.36, -0.18, 0.05, 0.36, 0.2, 0.55);
  }
  b.build(g);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { g, lights };
};
const tree = (b: Batch, x: number, z: number, s: number, c = "#4a7a3a") => {
  b.add(new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 2.2 * s, 6).translate(x, 1.1 * s, z), col("#5a3e2a"));
  b.add(new THREE.IcosahedronGeometry(1.5 * s, 1).scale(1, 0.9, 1).translate(x, 3.0 * s, z), col(c));
  b.add(new THREE.IcosahedronGeometry(1.0 * s, 1).translate(x + 0.7 * s, 3.6 * s, z + 0.3 * s), col(c));
};
const poplar = (b: Batch, x: number, z: number, s: number) => {
  b.add(new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 1.5 * s, 6).translate(x, 0.75 * s, z), col("#5a3e2a"));
  b.add(new THREE.SphereGeometry(0.9 * s, 10, 8).scale(1, 3.2, 1).translate(x, 3.8 * s, z), col("#3e6a3a"));
};
/** a hedgerow along x from x0 to x1 at z: an earth bank and bumpy green crowns */
const hedge = (b: Batch, x0: number, x1: number, z: number) => {
  bx(b, col("#6a5a3a"), x0, 0, z - 0.9, x1, 0.6, z + 0.9);
  for (let x = x0; x < x1; x += 1.6) b.add(new THREE.IcosahedronGeometry(1.2 + 0.3 * Math.sin(x * 1.7), 1).scale(1, 1.0, 0.8).translate(x, 1.5 + 0.3 * Math.sin(x * 0.9), z), col(Math.sin(x * 3.1) > 0 ? "#4a7a3a" : "#3e6e34"));
};
const tent = (b: Batch, x: number, z: number, s = 1) => {
  b.add(new THREE.ConeGeometry(2.4 * s, 2.8 * s, 4).rotateY(Math.PI / 4).translate(x, 1.4 * s, z), col("#7a7e5a"));
  bx(b, col("#3a3a2a"), x - 0.5 * s, 0, z - 1.72 * s, x + 0.5 * s, 1.2 * s, z - 1.68 * s);
};
const signTexC = (key: string, text: string, bg: string, fg: string, w = 1024, h = 256) => ctex(key, w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; let px = Math.floor(h * 0.55); g.font = `bold ${px}px serif`;
  const tw = g.measureText(text).width; if (tw > w * 0.86) { px = Math.floor((px * w * 0.86) / tw); g.font = `bold ${px}px serif`; } g.fillText(text, w / 2, h / 2 + 4);
});
const plane = (parent: THREE.Object3D, w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, "YXZ"); m.receiveShadow = true; parent.add(m); return m;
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
  private field = new THREE.Group(); private camp = new THREE.Group(); private cafe = new THREE.Group(); private rhine = new THREE.Group(); private office = new THREE.Group(); private hall = new THREE.Group();
  private beams: THREE.Mesh[] = []; private moon!: THREE.Mesh; private cafeWin!: THREE.MeshBasicMaterial;
  private stars: THREE.Points;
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
    const grass = lam("grassG", () => { const t = grassHD(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
    const dirt = lam("dirtL", () => { const t = ctex("dirtTex", 512, 512, (g, r) => { g.fillStyle = "#9a7a52"; g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.5 ? "rgba(120,90,60,0.5)" : "rgba(180,150,110,0.5)"; g.fillRect(r() * 512, r() * 512, 4, 4); }
      for (const y of [150, 360]) { g.fillStyle = "rgba(90,70,45,0.45)"; g.fillRect(0, y, 512, 40); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
    // ---- the Normandy field (FIELD): the dirt lane z 1.5..6.5, hedgerows at z -9 and 13, apple trees, a stone farm, haystacks, a spire ----
    const Fg = this.field, fb = new Batch();
    { fb.add(quad(V(-400, 0, 400), V(400, 0, 400), V(400, 0, -400), V(-400, 0, -400), 100, 100), grass);
      fb.add(quad(V(-200, 0.01, 6.5), V(200, 0.01, 6.5), V(200, 0.01, 1.5), V(-200, 0.01, 1.5), 60, 1), dirt);
      hedge(fb, -80, -6, -15); hedge(fb, -1, 80, -15); hedge(fb, -80, 80, 13.5);
      for (let i = 0; i < 16; i++) tree(fb, -60 + i * 8 + (i % 3), 15 + (i % 2) * 2, 1.4 + (i % 3) * 0.3, i % 2 ? "#4a7a3a" : "#5a8a3a");
      for (let i = 0; i < 6; i++) tree(fb, -30 + i * 11, -19 - (i % 2) * 3, 1.2, "#6a9a3a");
      for (const [x, z] of [[14, 26], [-12, 30], [24, -24]] as const) { fb.add(new THREE.CylinderGeometry(1.4, 1.6, 1.8, 10).translate(x, 0.9, z), col("#d8b860")); fb.add(new THREE.ConeGeometry(1.5, 1.2, 10).translate(x, 2.4, z), col("#c8a850")); }
      const stone = lam("farmStone", () => ({ map: stoneHD() }));
      bx(fb, stone, 16, 0, 34, 26, 4.5, 40, 2); fb.add(new THREE.ConeGeometry(7.4, 3.6, 4).rotateY(Math.PI / 4).scale(1, 1, 0.62).translate(21, 6.3, 37), col("#5a4a4a"));
      for (const x of [18, 21, 24]) bx(fb, col("#3a2e26"), x, 1.6, 33.95, x + 1.0, 2.8, 34.0);
      bx(fb, col("#d8d0c0"), -64, 0, 118, -58, 14, 124); fb.add(new THREE.ConeGeometry(4.4, 12, 4).rotateY(Math.PI / 4).translate(-61, 20, 121), col("#5a5a66"));
      for (let x = -40; x < 40; x += 2.5) bx(fb, col("#8a6a4a"), x, 0, 8.0, x + 0.12, 1.0, 8.1); bx(fb, col("#8a6a4a"), -40, 0.75, 8.0, 40, 0.85, 8.1); bx(fb, col("#8a6a4a"), -40, 0.4, 8.0, 40, 0.48, 8.1);
      for (let k = 0; k < 5; k++) fb.add(new THREE.ConeGeometry(60, 18 + 6 * (k % 2), 7).translate(-200 + k * 100, -4, 220), col("#7a9a6a")); }
    fb.build(Fg); Fg.position.set(...FIELD); R.add(Fg);

    // ---- the camp (CAMP): tents, a camouflage net on poles, crates, jerry cans, a flag, trees; the easel at (-2.3, 0, -2.6) ----
    const Cg = this.camp, cb = new Batch();
    { cb.add(quad(V(-400, 0, 400), V(400, 0, 400), V(400, 0, -400), V(-400, 0, -400), 100, 100), grass);
      cb.add(quad(V(-60, 0.01, -3.5), V(60, 0.01, -3.5), V(60, 0.01, -7.5), V(-60, 0.01, -7.5), 20, 1), dirt);
      for (let k = 0; k < 9; k++) tent(cb, -20 + k * 5, 14 + (k % 2) * 2.5, 1);
      for (let k = 0; k < 7; k++) tent(cb, -16 + k * 5.5, 22, 0.9);
      for (const x of [-13, -9]) for (const z of [1, 7]) bx(cb, col("#6a5a3a"), x - 0.06, 0, z - 0.06, x + 0.06, 2.6, z + 0.06);
      const net = lam("camoNet", () => ({ map: ctex("camoTex", 512, 512, (g, r) => { g.clearRect(0, 0, 512, 512); for (let i = 0; i < 700; i++) { g.fillStyle = ["#4a5a32", "#6a6a3a", "#3a4a2a", "#7a6a4a"][i % 4]; g.beginPath(); g.ellipse(r() * 512, r() * 512, 10 + r() * 14, 6 + r() * 10, r() * 3, 0, 7); g.fill(); } }), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }));
      cb.add(new THREE.PlaneGeometry(5.4, 7.4, 6, 6).rotateX(-Math.PI / 2).translate(-11, 2.6, 4), net);
      for (let k = 0; k < 8; k++) bx(cb, col("#8a6a3a"), 9 + (k % 4) * 0.7, Math.floor(k / 4) * 0.5, 6, 9.6 + (k % 4) * 0.7, 0.5 + Math.floor(k / 4) * 0.5, 6.6);
      for (let k = 0; k < 6; k++) bx(cb, col("#4a5a32"), 12 + k * 0.32, 0, 7, 12.25 + k * 0.32, 0.45, 7.35);
      bx(cb, col("#e8e0cc"), 3.95, 0, 9.95, 4.05, 6, 10.05);
      for (let i = 0; i < 18; i++) tree(cb, -50 + i * 6, 30 + (i % 3) * 3, 1.5 + (i % 2) * 0.4);
      for (let i = 0; i < 8; i++) tree(cb, -40 + i * 11, -26, 1.3, "#5a8a3a");
      // the easel and its board
      for (const [dx, dz] of [[-0.35, 0.15], [0.35, 0.15], [0, -0.3]] as const) bx(cb, col("#6a4a2a"), -2.3 + dx - 0.03, 0, -2.6 + dz - 0.03, -2.3 + dx + 0.03, 1.7, -2.6 + dz + 0.03); }
    cb.build(Cg);
    { const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.88), new THREE.MeshLambertMaterial({ map: usFlag(), side: THREE.DoubleSide })); fl.position.set(3.25, 5.4, 10); Cg.add(fl); }
    Cg.position.set(...CAMP); R.add(Cg);

    // ---- the cafe (CAFE): plank walls, the bar along x at z 3, bottles, tables, lamps, a night window, a painted sign ----
    const Kg = this.cafe, kb = new Batch(), kw = new Batch();
    { room(kw, lam("cafeWall", () => ({ map: planksHD() })), col("#7a4a32"), "#4a2e1e");
      bx(kb, col("#6a3a22"), -3.6, 0, 2.6, 3.6, 1.1, 3.4); bx(kb, col("#8a5a32"), -3.7, 1.1, 2.5, 3.7, 1.18, 3.5); bx(kb, col("#c8a040"), -3.6, 0.12, 2.48, 3.6, 0.18, 2.52);
      bx(kb, col("#4a2e1e"), -3.5, 0, 5.3, 3.5, 3.0, 5.9); for (let r2 = 0; r2 < 3; r2++) { bx(kb, col("#6a4428"), -3.4, 1.2 + r2 * 0.6, 5.0, 3.4, 1.25 + r2 * 0.6, 5.35);
        for (let k = 0; k < 14; k++) kb.add(new THREE.CylinderGeometry(0.06, 0.07, 0.38, 8).translate(-3.2 + k * 0.48, 1.44 + r2 * 0.6, 5.15), col(["#3a6a3a", "#8a2a2a", "#c8a040", "#3a3a6a"][(k + r2) % 4])); }
      for (const [x, z] of [[-4.5, -1.0], [4.2, -0.5], [-3.8, -4], [3.5, -4.5]] as const) { kb.add(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 16).translate(x, 0.75, z), col("#6a4428")); kb.add(new THREE.CylinderGeometry(0.05, 0.08, 0.75, 8).translate(x, 0.37, z), col("#2a2020"));
        for (const a of [0, 2.1, 4.2]) { bx(kb, col("#5a3420"), x + 0.8 * Math.cos(a) - 0.2, 0.42, z + 0.8 * Math.sin(a) - 0.2, x + 0.8 * Math.cos(a) + 0.2, 0.47, z + 0.8 * Math.sin(a) + 0.2); }
        kb.add(new THREE.CylinderGeometry(0.04, 0.035, 0.18, 8).translate(x + 0.1, 0.87, z), col("#8a2a2a")); }
      for (let k = 0; k < 3; k++) kb.add(new THREE.CylinderGeometry(0.035, 0.03, 0.12, 8).translate(-1.4 + k * 0.5, 1.24, 3.0), col("#c8dcec")); }
    kw.build(Kg, false); kb.build(Kg);
    { plane(Kg, 2.4, 0.6, lam("cafeSign", () => ({ map: signTexC("cafeSignT", "CAFÉ DE LA GARE", "#2a4a3a", "#f0d890") })), 0, 3.6, 5.88, Math.PI);
      this.cafeWin = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.07, 0.2) }); plane(Kg, 2.6, 2.0, this.cafeWin, -5.5, 2.4, 5.98, Math.PI); plane(Kg, 2.6, 2.0, this.cafeWin, 5.0, 2.4, 5.98, Math.PI);
      const pst = lam("poster", () => ({ map: ctex("posterT", 256, 360, (g) => { g.fillStyle = "#e8d8a8"; g.fillRect(0, 0, 256, 360); g.fillStyle = "#c8323a"; g.beginPath(); g.arc(128, 150, 70, 0, 7); g.fill(); g.fillStyle = "#2a3a6a"; g.font = "bold 44px serif"; g.textAlign = "center"; g.fillText("BAL", 128, 290); g.font = "bold 28px serif"; g.fillText("SAMEDI", 128, 330); }) }));
      plane(Kg, 0.8, 1.1, pst, -6.98, 2.2, 1.5, Math.PI / 2);
      for (const [x, z] of [[-2, 2.0], [2, 2.0], [0, -2.5]] as const) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), glowM(7, 4.6, 2.2)); l.position.set(x, 3.6, z); l.layers.set(NOINK); Kg.add(l);
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.4, 0.3, 14, 1, true), new THREE.MeshLambertMaterial({ color: "#2a5a3a", side: THREE.DoubleSide })); sh.position.set(x, 3.75, z); Kg.add(sh);
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 2.4, 4), col("#1e1e22")); cord.position.set(x, 5.1, z); Kg.add(cord); } }
    Kg.position.set(...CAFE); R.add(Kg);

    // ---- the Rhine (RHINE): the west bank meadow (z < 7), mud, the river z 8..62, the east bank with poplars, hills, a ruined church;
    // searchlights on the east bank (night) ----
    const Hg = this.rhine, hb = new Batch();
    { hb.add(quad(V(-400, 0, 7), V(400, 0, 7), V(400, 0, -400), V(-400, 0, -400), 100, 100), grass);
      hb.add(quad(V(-400, -0.2, 9), V(400, -0.2, 9), V(400, 0, 6.8), V(-400, 0, 6.8), 80, 1), col("#7a6a4a"));
      const water = lam("rhineW", () => { const t = ctex("rhineTex", 1024, 1024, (g, r) => { g.fillStyle = "#3a6a7a"; g.fillRect(0, 0, 1024, 1024);
          for (let i = 0; i < 700; i++) { g.strokeStyle = r() > 0.4 ? "rgba(150,200,210,0.5)" : "rgba(30,60,80,0.5)"; g.lineWidth = 3 + r() * 4; const x = r() * 1024, y = r() * 1024, w2 = 30 + r() * 80; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w2 / 2, y - 6, x + w2, y); g.stroke(); } });
        t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
      hb.add(quad(V(-600, -0.15, 64), V(600, -0.15, 64), V(600, -0.15, 8), V(-600, -0.15, 8), 120, 12), water);
      hb.add(quad(V(-400, 0, 400), V(400, 0, 400), V(400, 0, 62), V(-400, 0, 62), 100, 100), grass);
      for (let i = 0; i < 40; i++) poplar(hb, -200 + i * 10 + (i % 3) * 2, 70 + (i % 4) * 3, 1.6 + (i % 3) * 0.4);
      for (let i = 0; i < 30; i++) poplar(hb, -150 + i * 10 + (i % 2) * 3, -24 - (i % 3) * 4, 1.5);
      for (let k = 0; k < 6; k++) hb.add(new THREE.ConeGeometry(70, 26 + 10 * (k % 2), 7).translate(-250 + k * 100, -6, 150 + (k % 2) * 30), col(["#5a6a5a", "#6a7a6a"][k % 2]));
      bx(hb, col("#c8c0b0"), 30, 0, 90, 40, 7, 98); bx(hb, col("#c8c0b0"), 33, 7, 92, 37, 16, 96); bx(hb, col("#2a2a2e"), 33.8, 11, 91.9, 36.2, 13, 92.0);
      for (let i = 0; i < 6; i++) { const x = -30 + i * 12; hb.add(new THREE.CylinderGeometry(0.4, 0.5, 1.2, 10).translate(x, 0.6, 66), col("#3a3a3e")); }
      for (let i = 0; i < 8; i++) bx(hb, col("#6a5a3a"), -24 + i * 6, 0, -9, -21 + i * 6, 0.9, -8.6); // sandbags
    }
    hb.build(Hg);
    for (let i = 0; i < 4; i++) { const beam = new THREE.Mesh(new THREE.ConeGeometry(4, 120, 20, 1, true).translate(0, -60, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.6, 0.7), transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      beam.position.set(-30 + i * 24, 1.2, 66); beam.rotation.set(-0.9 - 0.15 * (i % 2), 0.4 - 0.25 * i, 0, "YXZ"); beam.layers.set(NOINK); Hg.add(beam); this.beams.push(beam); }
    this.moon = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 1.9), fog: false })); this.moon.position.set(-40, 70, 300); this.moon.lookAt(0, 0, 0); this.moon.layers.set(NOINK); Hg.add(this.moon);
    Hg.position.set(...RHINE); R.add(Hg);

    // ---- the map tent (OFFICE): canvas walls, the map table at the origin, the radio desk at x -4, the filing cabinet at (3.5, 0, 3.4) ----
    const Og = this.office, ob = new Batch(), ow = new Batch();
    room(ow, lam("canvasW", () => ({ map: ctex("canvasTex", 512, 512, (g, r) => { g.fillStyle = "#8a845a"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 400; i++) { g.fillStyle = r() > 0.5 ? "rgba(110,100,70,0.4)" : "rgba(160,150,110,0.35)"; g.fillRect(r() * 512, 0, 2, 512); } }) })), col("#5a4a32"), "#4a3a22");
    bx(ob, col("#6a4a2a"), -1.3, 0.8, -0.8, 1.3, 0.86, 0.8); for (const x of [-1.2, 1.2]) for (const z of [-0.7, 0.7]) bx(ob, col("#4a3420"), x - 0.05, 0, z - 0.05, x + 0.05, 0.8, z + 0.05);
    bx(ob, col("#6a4a2a"), -5.0, 0.75, 0.1, -3.0, 0.8, 1.3); for (const x of [-4.9, -3.1]) bx(ob, col("#4a3420"), x - 0.05, 0, 0.15, x + 0.05, 0.75, 1.25);
    bx(ob, col("#4a5040"), -4.8, 0.8, 0.6, -3.9, 1.35, 1.2); bx(ob, col("#3a4032"), -3.85, 0.8, 0.7, -3.25, 1.15, 1.2);
    for (let k = 0; k < 4; k++) ob.add(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12).rotateX(Math.PI / 2).translate(-4.6 + k * 0.2, 1.15, 0.59), col("#d8d0b0"));
    ob.add(new THREE.CylinderGeometry(0.012, 0.012, 1.4, 4).translate(-4.2, 2.05, 1.0), col("#8a8a80"));
    bx(ob, col("#6a705a"), 3.0, 0, 3.2, 4.0, 1.6, 4.0); for (let j = 0; j < 3; j++) bx(ob, col("#b8bec6"), 3.4, 0.3 + 0.48 * j, 3.17, 3.6, 0.34 + 0.48 * j, 3.2);
    bx(ob, col("#6a4a2a"), 4.5, 0, -2.5, 6.5, 0.6, -0.5); for (let k = 0; k < 4; k++) bx(ob, col("#8a6a3a"), 4.6 + k * 0.45, 0.6, -2.2, 4.95 + k * 0.45, 0.95, -1.7);
    bx(ob, col("#3a3a2a"), -1.5, 0, 5.9, 1.5, 3.4, 5.95);
    ow.build(Og, false); ob.build(Og);
    { const mp = lam("rhineMap", () => ({ map: ctex("rhineMapT", 768, 512, (g) => { g.fillStyle = "#e8dcb8"; g.fillRect(0, 0, 768, 512);
          g.strokeStyle = "#c8d8a8"; g.lineWidth = 2; for (let x = 0; x < 768; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); } for (let y = 0; y < 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(768, y); g.stroke(); }
          g.strokeStyle = "#4a8ab8"; g.lineWidth = 34; g.beginPath(); g.moveTo(440, 0); g.bezierCurveTo(380, 140, 470, 300, 400, 512); g.stroke();
          g.fillStyle = "#2a3a6a"; g.font = "bold 40px serif"; g.save(); g.translate(500, 250); g.rotate(-1.35); g.textAlign = "center"; g.fillText("RHINE", 0, 0); g.restore();
          g.strokeStyle = "#241726"; g.lineWidth = 6; g.strokeRect(6, 6, 756, 500); }) }));
      plane(Og, 2.3, 1.5, mp, 0, 0.87, 0, Math.PI, -Math.PI / 2);
      const lampG = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), glowM(7, 4.2, 1.6)); lampG.position.set(0, 2.6, 0.2); lampG.layers.set(NOINK); Og.add(lampG);
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.45, 0.3, 14, 1, true), new THREE.MeshLambertMaterial({ color: "#3a4a2a", side: THREE.DoubleSide })); sh.position.set(0, 2.75, 0.2); Og.add(sh);
      const l2 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), glowM(7, 4.2, 1.6)); l2.position.set(-4.4, 1.6, 1.1); l2.layers.set(NOINK); Og.add(l2);
      const l3 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), glowM(7, 4.2, 1.6)); l3.position.set(3.0, 2.2, 3.0); l3.layers.set(NOINK); Og.add(l3); }
    Og.position.set(...OFFICE); R.add(Og);

    // ---- the Capitol hall (HALL): marble floor, columns, a blue curtain, flags, the podium at z 5, a table at z 3.2 ----
    const Lg = this.hall, lb = new Batch(), lw = new Batch();
    { room(lw, lam("marbleW", () => ({ map: stoneHD("marbleHD", ["#ece6da", "#e4ddd0", "#f2ede4", "#ddd6c8"], "#c8c0b0") })), col("#c8b898"), "#d8d0c0");
      for (let k = 0; k < 6; k++) { const x = -6 + k * 2.4; lb.add(new THREE.CylinderGeometry(0.32, 0.36, 6, 16).translate(x, 3, 5.2), col("#f0ece2")); }
      bx(lb, col("#2a3a6a"), -5, 0, 5.6, 5, 5.5, 5.8);
      bx(lb, col("#6a4428"), -0.5, 0, 4.4, 0.5, 1.15, 4.9); bx(lb, col("#8a5a32"), -0.6, 1.15, 4.3, 0.6, 1.25, 5.0);
      bx(lb, col("#5a3420"), -1.4, 0, 2.9, 1.4, 0.95, 3.6); bx(lb, col("#2a3a6a"), -1.45, 0.95, 2.85, 1.45, 1.0, 3.65);
      for (const x of [-3.5, 3.5]) bx(lb, col("#e8e0cc"), x - 0.04, 0, 5.0, x + 0.04, 3.6, 5.08);
      for (let k = 0; k < 6; k++) bx(lb, col("#6a2a22"), -4 + k * 1.6, 0.45, -3, -3.4 + k * 1.6, 0.9, -2.4); }
    lw.build(Lg, false); lb.build(Lg);
    { for (const x of [-3.5, 3.5]) { const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.85), new THREE.MeshLambertMaterial({ map: usFlag(), side: THREE.DoubleSide })); fl.position.set(x + (x < 0 ? 0.7 : -0.7), 3.1, 5.04); fl.rotation.y = Math.PI; Lg.add(fl); }
      plane(Lg, 1.0, 0.3, lam("podSign", () => ({ map: signTexC("podT", "CONGRESSIONAL GOLD MEDAL", "#2a3a6a", "#f0d890", 1024, 300) })), 0, 0.85, 4.38, Math.PI);
      for (const x of [-4, 0, 4]) { const ch = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), glowM(6, 5, 3.2)); ch.position.set(x, 5.4, 1); ch.layers.set(NOINK); Lg.add(ch); } }
    Lg.position.set(...HALL); R.add(Lg);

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
      v.g.visible = true; v.g.position.set(c.x, c.y ?? 0, c.z); v.g.scale.set(c.s ?? 1, (c.s ?? 1) * (c.sy ?? 1), c.s ?? 1); v.g.rotation.set(c.pitch ?? 0, c.yaw, c.roll ?? 0, "YXZ");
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
    const explain = s.set === "office" && s.light === "lamp";
    const inside = s.set === "office" || s.set === "cafe" || s.set === "hall";
    const cafe = s.set === "cafe";
    const nightOut = s.set === "rhine" && s.light === "night";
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
    if (cafe) { CHAR.uCharTint.value.set(1.0, 0.84, 0.68); TONE.uLitCol.value.set(0.85, 0.7, 0.6); }
    if (cafe) { this.fog.near = 7; this.fog.far = 34; this.fog.color.setRGB(0.09, 0.06, 0.05); }
    scene.fog = this.fog; scene.background = null;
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
    this.stars.visible = nightOut; this.stars.position.copy(cam.position);
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = !inside && !explain && s.light !== "night"; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.field.visible = s.set === "field"; this.camp.visible = s.set === "camp"; this.cafe.visible = cafe; this.rhine.visible = s.set === "rhine"; this.office.visible = s.set === "office"; this.hall.visible = s.set === "hall";
    this.moon.visible = nightOut; for (const b of this.beams) b.visible = nightOut;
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
export { FIELD };
