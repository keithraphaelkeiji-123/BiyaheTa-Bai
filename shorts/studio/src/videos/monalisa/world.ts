import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, Kit } from "./build";
import { ctex, cloudHD, grassHD, planksHD, stoneHD, cobbleHD, facadeHD, water, roofHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage, CarPlace, Kind } from "./cast";
import { FPS, SHOTS, GALLERY, PARIS, ROOM, POLICE, FLORENCE, MONA, FW, FH, camAt, ShotDef, smooth, T_REOPENED } from "./story";
import { drawMona, drawFramed } from "./monart";

export const loadKit = () => Promise.resolve({} as Kit);

const col = (c: string) => lam("c" + c, () => ({ color: c }));
const dbl = (c: string) => lam("d" + c, () => ({ color: c, side: THREE.DoubleSide }));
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
const signTexC = (key: string, text: string, bg: string, fg: string, w = 1024, h = 256, font = "serif", sub = "") => ctex(key, w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 14; g.strokeRect(12, 12, w - 24, h - 24);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; let px = Math.floor(h * (sub ? 0.46 : 0.55)); g.font = `bold ${px}px ${font}`;
  const tw = g.measureText(text).width; if (tw > w * 0.86) { px = Math.floor((px * w * 0.86) / tw); g.font = `bold ${px}px ${font}`; }
  g.fillText(text, w / 2, sub ? h * 0.4 : h / 2 + 4);
  if (sub) { g.font = `bold ${Math.floor(h * 0.2)}px ${font}`; g.fillText(sub, w / 2, h * 0.76); }
});
const plane = (parent: THREE.Object3D, w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, "YXZ"); m.receiveShadow = true; parent.add(m); return m;
};
const glow = (parent: THREE.Object3D, x: number, y: number, z: number, r = 0.12, c: [number, number, number] = [7, 4.4, 1.8]) => {
  const l = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), glowM(...c)); l.position.set(x, y, z); l.layers.set(NOINK); parent.add(l); return l;
};
const line = (b: Batch, m: THREE.Material, a: THREE.Vector3, c: THREE.Vector3, r = 0.03) => {
  const d = c.clone().sub(a), L = d.length(), geo = new THREE.CylinderGeometry(r, r, L, 5);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); geo.translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2); b.add(geo, m);
};
const tree = (b: Batch, x: number, z: number, s: number, c = "#4f9a46") => {
  b.add(new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 2.2 * s, 6).translate(x, 1.1 * s, z), col("#5a3e2a"));
  b.add(new THREE.IcosahedronGeometry(1.5 * s, 1).scale(1, 0.9, 1).translate(x, 3.0 * s, z), col(c));
  b.add(new THREE.IcosahedronGeometry(1.0 * s, 1).translate(x + 0.7 * s, 3.6 * s, z + 0.3 * s), col(c));
};
const poplar = (b: Batch, x: number, z: number, s: number) => {
  b.add(new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 1.6 * s, 6).translate(x, 0.8 * s, z), col("#5a3e2a"));
  b.add(new THREE.SphereGeometry(1, 10, 8).scale(1.0 * s, 3.6 * s, 1.0 * s).translate(x, 4.4 * s, z), col("#3f8a44"));
};

// ---------------- painted textures ----------------
/** the hull: bands across v (0 = port deck edge, .5 = keel, 1 = starboard deck edge), planks along u */

const damask = (key: string, base: string, ink: string, lily = false) => ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  g.fillStyle = ink;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const cx = x * 128 + (y % 2) * 64 + 32, cy = y * 128 + 64;
    if (lily) { g.beginPath(); g.ellipse(cx, cy - 14, 7, 20, 0, 0, 7); g.fill(); for (const d of [-1, 1]) { g.beginPath(); g.ellipse(cx + d * 14, cy - 4, 6, 15, d * 0.7, 0, 7); g.fill(); } g.fillRect(cx - 16, cy + 8, 32, 5); g.fillRect(cx - 3, cy + 8, 6, 16); }
    else { g.beginPath(); g.ellipse(cx, cy, 14, 26, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(cx, cy, 26, 10, 0, 0, 7); g.fill(); }
  }
  for (let i = 0; i < 300; i++) { g.fillStyle = r() > 0.5 ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.04)"; g.fillRect(r() * 512, r() * 512, 6, 6); }
});

/** an old-master painting: a seeded mix of portraits, landscapes, seascapes, still lifes and crowded history scenes */
const artTex = (seed: number, wPx = 256, hPx = 320) => ctex(`art${seed}_${wPx}`, wPx, hPx, (g, r) => {
  const W = wPx, H = hPx, k = seed % 5;
  const skies = ["#8aa8c8", "#c8a878", "#6a8aa8", "#d8b888", "#9ab0a0", "#a8b8d0"], dark = ["#2a3a2a", "#3a2a1a", "#2a2a3a", "#4a3a2a"];
  g.fillStyle = skies[seed % 6]; g.fillRect(0, 0, W, H);
  if (k === 0) { // portrait
    g.fillStyle = dark[seed % 4]; g.fillRect(0, 0, W, H);
    g.fillStyle = ["#8a2a2a", "#2a3a6a", "#3a3a3a", "#6a4a2a"][seed % 4]; g.beginPath(); g.ellipse(W / 2, H * 0.95, W * 0.4, H * 0.42, 0, Math.PI, 0); g.fill();
    g.fillStyle = "#e8c0a0"; g.beginPath(); g.ellipse(W / 2, H * 0.4, W * 0.17, H * 0.15, 0, 0, 7); g.fill();
    g.fillStyle = seed % 2 ? "#e8e4dc" : "#3a2418"; g.beginPath(); g.ellipse(W / 2, H * 0.3, W * 0.2, H * 0.1, 0, Math.PI, 0); g.fill();
    g.fillStyle = "#2a1a12"; g.fillRect(W * 0.43, H * 0.39, W * 0.03, H * 0.02); g.fillRect(W * 0.54, H * 0.39, W * 0.03, H * 0.02);
    g.fillStyle = "#f4f0e8"; g.beginPath(); g.ellipse(W / 2, H * 0.6, W * 0.14, H * 0.04, 0, 0, 7); g.fill();
  } else if (k === 1) { // landscape with trees and a river
    g.fillStyle = "#6a8a4a"; g.fillRect(0, H * 0.55, W, H * 0.45); g.fillStyle = "#8aa8c8"; g.beginPath(); g.moveTo(W * 0.3, H); g.quadraticCurveTo(W * 0.5, H * 0.7, W * 0.6, H * 0.55); g.lineTo(W * 0.7, H * 0.55); g.quadraticCurveTo(W * 0.6, H * 0.8, W * 0.6, H); g.fill();
    for (let i = 0; i < 6; i++) { g.fillStyle = ["#3a5a2a", "#4a6a30", "#2a4a2a"][i % 3]; g.beginPath(); g.ellipse(r() * W, H * (0.4 + r() * 0.2), W * (0.06 + r() * 0.08), H * (0.08 + r() * 0.08), 0, 0, 7); g.fill(); }
  } else if (k === 2) { // seascape with a ship
    g.fillStyle = "#3a5a7a"; g.fillRect(0, H * 0.6, W, H * 0.4); g.fillStyle = "#e8e0c8"; g.beginPath(); g.moveTo(W * 0.4, H * 0.62); g.lineTo(W * 0.5, H * 0.3); g.lineTo(W * 0.6, H * 0.62); g.fill();
    g.fillStyle = "#4a2a1a"; g.fillRect(W * 0.35, H * 0.62, W * 0.32, H * 0.05);
    for (let i = 0; i < 8; i++) { g.fillStyle = "rgba(255,255,255,0.6)"; g.fillRect(r() * W, H * (0.68 + r() * 0.3), W * 0.08, 3); }
  } else if (k === 3) { // still life: a table, fruit, a jug
    g.fillStyle = "#2a2018"; g.fillRect(0, 0, W, H); g.fillStyle = "#6a4a2a"; g.fillRect(0, H * 0.65, W, H * 0.35);
    for (const [x, c] of [[0.3, "#c83a2a"], [0.45, "#e0a030"], [0.6, "#6a9a3a"]] as const) { g.fillStyle = c; g.beginPath(); g.arc(W * x, H * 0.6, W * 0.07, 0, 7); g.fill(); }
    g.fillStyle = "#b8b0a0"; g.fillRect(W * 0.66, H * 0.36, W * 0.14, H * 0.3);
  } else { // a crowded history scene: columns, a crowd of little figures
    g.fillStyle = "#b8a888"; for (let i = 0; i < 5; i++) g.fillRect(W * (0.08 + i * 0.2), H * 0.1, W * 0.06, H * 0.5);
    g.fillStyle = "#8a7a5a"; g.fillRect(0, H * 0.6, W, H * 0.4);
    for (let i = 0; i < 22; i++) { g.fillStyle = ["#8a2a2a", "#2a4a8a", "#e8d8b8", "#3a6a3a", "#c8902a"][i % 5]; const x = r() * W, y = H * (0.55 + r() * 0.35); g.fillRect(x, y, W * 0.035, H * 0.08); g.fillStyle = "#e8c0a0"; g.beginPath(); g.arc(x + W * 0.017, y - 3, W * 0.017, 0, 7); g.fill(); }
  }
  const vg = g.createRadialGradient(W / 2, H / 2, W * 0.2, W / 2, H / 2, W * 0.8); vg.addColorStop(0, "rgba(255,220,150,0)"); vg.addColorStop(1, "rgba(40,25,10,0.4)");
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
});
/** her portrait in its gilded frame, as a texture */
const monaTex = () => ctex("monaFramed", 540, 720, (g) => drawFramed(g, 540, 720, 0.16));
/** a newspaper / poster with her face: LA JOCONDE / A DISPARU */
const posterTex = (key: string, paper: string) => ctex(key, 400, 560, (g) => {
  g.fillStyle = paper; g.fillRect(0, 0, 400, 560); g.fillStyle = "#1a1a1a"; g.textAlign = "center";
  g.font = "bold 58px serif"; g.fillText("LA JOCONDE", 200, 70); g.font = "bold 40px serif"; g.fillText("A DISPARU !", 200, 118);
  g.save(); g.translate(90, 140); drawMona(g, 220, 320); g.restore();
  g.fillStyle = "#3a3a3a"; for (let i = 0; i < 4; i++) g.fillRect(40, 486 + i * 16, 320, 6);
});
const glassM = () => lam("glassCase", () => ({ color: "#cfe6f4", transparent: true, opacity: 0.06, depthWrite: false }));

// ---------------- props that move ----------------
/** trunk: a travelling trunk with a lid (open 0 closed); trunkOpen: the lid up and the false bottom lifted;
 *  easel: the copyist's easel with a blank canvas; pressCam: a press camera on a tripod; stanchion: a brass post with a red rope
 *  to +x (2 m); ladder: a stepladder; door: a museum door leaf (hinge at x 0, opens with yaw) */
const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), dark = col("#1e1e22"), brass = col("#d8b040");
  const lights: THREE.Mesh[] = [];
  if (kind === "trunk" || kind === "trunkOpen") {
    const wood = col(paint), band = col("#3a2a1a");
    // hollow body (floor + 4 walls) so the open trunk shows what is inside
    bx(b, wood, -0.5, 0, -0.3, 0.5, 0.06, 0.3);
    bx(b, wood, -0.5, 0, -0.3, 0.5, 0.48, -0.26); bx(b, wood, -0.5, 0, 0.26, 0.5, 0.48, 0.3);
    bx(b, wood, -0.5, 0, -0.26, -0.46, 0.48, 0.26); bx(b, wood, 0.46, 0, -0.26, 0.5, 0.48, 0.26);
    for (const x of [-0.38, 0, 0.38]) { bx(b, band, x - 0.035, -0.005, -0.305, x + 0.035, 0.485, -0.295); bx(b, band, x - 0.035, -0.005, 0.295, x + 0.035, 0.485, 0.305); }
    bx(b, brass, -0.06, 0.36, -0.315, 0.06, 0.46, -0.3);
    if (kind === "trunkOpen") {
      // lid flung up and resting just past upright behind the trunk; the false bottom lifted and leaning on the back wall
      bx(b, wood, -0.5, 0.48, 0.3, 0.5, 1.08, 0.42); for (const x of [-0.38, 0, 0.38]) bx(b, band, x - 0.035, 0.48, 0.295, x + 0.035, 1.085, 0.425);
      bx(b, col("#e8dcc0"), -0.46, 0.06, -0.26, 0.46, 0.22, 0.26);
      bx(b, col("#c8b890"), -0.44, 0.22, 0.2, 0.44, 0.5, 0.24);
    } else {
      bx(b, wood, -0.5, 0.48, -0.3, 0.5, 0.6, 0.3); for (const x of [-0.38, 0, 0.38]) bx(b, band, x - 0.035, 0.475, -0.305, x + 0.035, 0.605, 0.305);
    }
  } else if (kind === "easel") {
    const w = col("#8a5a32");
    line(b, w, V(-0.35, 0, -0.1), V(0, 1.9, 0), 0.025); line(b, w, V(0.35, 0, -0.1), V(0, 1.9, 0), 0.025); line(b, w, V(0, 0, 0.45), V(0, 1.6, 0.02), 0.025);
    bx(b, w, -0.4, 0.78, -0.16, 0.4, 0.82, -0.04);
    bx(b, col("#f4f0e4"), -0.32, 0.82, -0.13, 0.32, 1.66, -0.1);
  } else if (kind === "pressCam") {
    for (const a of [0, 2.1, 4.2]) line(b, col("#4a3020"), V(0, 1.3, 0), V(0.4 * Math.cos(a), 0, 0.4 * Math.sin(a)), 0.02);
    bx(b, dark, -0.13, 1.3, -0.12, 0.13, 1.56, 0.12); bx(b, col("#3a2a1a"), -0.1, 1.33, 0.12, 0.1, 1.53, 0.32); bx(b, dark, -0.07, 1.36, 0.32, 0.07, 1.5, 0.38);
    b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 12).rotateX(Math.PI / 2).translate(0, 1.43, 0.41), col("#6a8aa8"));
    b.add(new THREE.SphereGeometry(0.06, 8, 6).translate(0.18, 1.7, 0.1), col("#e8e8e0"));
    bx(b, col("#c8c8c8"), 0.14, 1.56, 0.05, 0.22, 1.66, 0.15);
  } else if (kind === "stanchion") {
    for (const x of [0, 2]) { b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 10).translate(x, 0.48, 0), brass); b.add(new THREE.CylinderGeometry(0.16, 0.18, 0.05, 14).translate(x, 0.025, 0), brass); b.add(new THREE.SphereGeometry(0.06, 10, 8).translate(x, 0.98, 0), brass); }
    const pts: THREE.Vector3[] = []; for (let k = 0; k <= 12; k++) { const u = k / 12; pts.push(V(2 * u, 0.9 - 0.22 * Math.sin(Math.PI * u), 0)); }
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.03, 6), col("#b8202a"));
  } else if (kind === "ladder") {
    const w = col("#a87a4a");
    for (const x of [-0.25, 0.25]) { line(b, w, V(x, 0, -0.35), V(x * 0.8, 1.6, 0), 0.03); line(b, w, V(x, 0, 0.45), V(x * 0.8, 1.6, 0.05), 0.03); }
    for (let k = 1; k <= 4; k++) bx(b, w, -0.24, k * 0.36, -0.3 + k * 0.07, 0.24, k * 0.36 + 0.04, -0.18 + k * 0.07);
  }
  b.build(g);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  for (const l of lights) l.castShadow = false;
  return { g, lights };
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
  private gallery = new THREE.Group(); private paris = new THREE.Group(); private room = new THREE.Group(); private police = new THREE.Group(); private florence = new THREE.Group();
  private moon!: THREE.Mesh; private nightGlows: THREE.Mesh[] = []; private dayWin: THREE.MeshBasicMaterial[] = [];
  private mona!: THREE.Mesh; private glass!: THREE.Group; private gate: THREE.Group[] = []; private shutSign!: THREE.Mesh;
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
      m.position.set(Math.cos(a) * d, 90 + (i % 4) * 34, PARIS[2] + Math.sin(a) * d); m.scale.set(w, w / 2, 1); m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }
    const art = (parent: THREE.Object3D, seed: number, w: number, hgt: number, x: number, y: number, z: number, ry: number) => {
      const fr = 0.09 + 0.02 * (seed % 3);
      plane(parent, w + 2 * fr, hgt + 2 * fr, col(seed % 4 === 1 ? "#a87a28" : "#c89a38"), x, y, z, ry);
      const n = V(Math.sin(ry), 0, Math.cos(ry));
      plane(parent, w, hgt, lam(`artM${seed}`, () => ({ map: artTex(seed, w > hgt ? 384 : 256, w > hgt ? 256 : 320) })), x + n.x * 0.012, y, z + n.z * 0.012, ry);
    };

    // ---- the Salon Carre (GALLERY): red walls hung floor to cornice, parquet, a skylight; her wall at z 7 ----
    const Gg = this.gallery, gb = new Batch();
    { const H = 7.6, wall = lam("galWall", () => { const t = damask("galDam", "#7a2a2e", "rgba(30,10,10,0.18)"); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 2); return { map: t }; });
      bx(gb, lam("galFloor", () => ({ map: planksHD() })), -11, -0.2, -7, 11, 0, 7, 2);
      bx(gb, wall, -11.2, 0, -7, -11, H, 7); bx(gb, wall, 11, 0, -7, 11.2, H, 7); bx(gb, wall, -11, 0, 7, 11, H, 7.2); bx(gb, wall, -11, 0, -7.2, 11, H, -7);
      for (const [x0, z0, x1, z1] of [[-11, 6.86, 11, 7], [-11, -7, -10.86, 7], [10.86, -7, 11, 7], [-11, -7, 11, -6.86]] as const) { bx(gb, col("#3a2220"), x0, 0, z0, x1, 0.45, z1); bx(gb, col("#c8a040"), x0, 0.45, z0, x1, 0.5, z1); bx(gb, col("#e8dcc0"), x0, H - 0.6, z0, x1, H, z1); bx(gb, col("#c8a040"), x0, H - 0.66, z0, x1, H - 0.6, z1); }
      // the coved ceiling and the skylight frame
      bx(gb, col("#e8dcc0"), -11, H, -7, -6, H + 0.3, 7); bx(gb, col("#e8dcc0"), 6, H, -7, 11, H + 0.3, 7); bx(gb, col("#e8dcc0"), -6, H, -7, 6, H + 0.3, -4); bx(gb, col("#e8dcc0"), -6, H, 4, 6, H + 0.3, 7);
      for (let k = 0; k <= 6; k++) bx(gb, col("#c8a040"), -6 + 2 * k - 0.06, H + 0.25, -4, -6 + 2 * k + 0.06, H + 0.35, 4);
      // the door in the west wall (the thief leaves through it), with a gilded surround
      bx(gb, col("#c8a040"), -10.98, 0, -0.25, -10.84, 3.4, 2.25); bx(gb, col("#1a1210"), -10.99, 0, 0, -10.82, 3.15, 2.0);
      // two benches in the middle
      for (const x of [-3.5, 3.5]) { bx(gb, col("#8a2a3a"), x - 1.2, 0.42, -0.4, x + 1.2, 0.55, 0.4); for (const dx of [-1.0, 1.0]) bx(gb, col("#3a2418"), x + dx - 0.06, 0, -0.3, x + dx + 0.06, 0.42, 0.3); }
      // the four iron hooks that held her
      for (const dx of [-0.32, 0.32]) for (const dy of [-0.48, 0.48]) { gb.add(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 8).rotateX(Math.PI / 2).translate(MONA[0] + dx, MONA[1] + dy, 6.83), col("#2a2a2e")); gb.add(new THREE.CylinderGeometry(0.014, 0.014, 0.06, 8).translate(MONA[0] + dx, MONA[1] + dy + 0.025, 6.79), col("#2a2a2e")); }
      // a paler patch where she hung, and the nameplate under her
      bx(gb, col("#c8a040"), -0.2, MONA[1] - FH / 2 - 0.2, 6.84, 0.2, MONA[1] - FH / 2 - 0.1, 6.86); }
    gb.build(Gg);
    { const sk = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 2.0, 2.2) }); this.dayWin.push(sk);
      const p = plane(Gg, 12, 8, sk, 0, 7.9, 0, 0, Math.PI / 2); p.layers.set(NOINK);
      plane(Gg, 0.6, 0.86, lam("monaPatch", () => ({ color: "#b8625a" })), MONA[0], MONA[1], 6.855, Math.PI);
      // salon hanging: the north wall around her, the west and east walls, the south wall
      const north: [number, number, number, number][] = [[-5.6, 3.1, 4.0, 2.6], [-8.8, 2.0, 1.6, 2.0], [-8.8, 4.6, 1.6, 1.3], [-3.0, 1.5, 1.1, 1.4], [-2.6, 5.4, 2.4, 1.4], [2.6, 1.7, 1.2, 1.5], [2.4, 4.4, 2.0, 2.4],
        [5.3, 1.6, 1.4, 1.1], [5.6, 3.6, 1.8, 1.6], [8.4, 2.4, 2.6, 2.0], [8.6, 5.3, 2.2, 1.6], [-0.1, 4.0, 1.5, 1.3], [-5.6, 5.6, 2.0, 1.0], [5.4, 5.8, 1.6, 0.9], [0.2, 5.9, 1.4, 1.0]];
      north.forEach(([x, y, w, hh], i) => art(Gg, 10 + i, w, hh, x, y, 6.85, Math.PI));
      north.forEach(([x, y, w, hh], i) => art(Gg, 40 + i, w * 0.9, hh * 0.9, x * 0.62, y, -6.85, 0));
      for (const [i, z, y, w, hh] of [[0, -4.4, 2.2, 2.2, 1.8], [1, -1.6, 2.0, 1.4, 1.6], [2, 4.4, 2.4, 2.4, 2.0], [3, -4.2, 4.9, 2.0, 1.4], [4, 4.2, 5.2, 1.8, 1.6], [5, 0.9, 5.0, 2.2, 1.2]] as const) {
        art(Gg, 70 + i, w, hh, -10.84, y, z, Math.PI / 2); art(Gg, 80 + i, w, hh, 10.84, y, -z * 0.9, -Math.PI / 2); }
      // her portrait (shown or hidden per shot) and the glass case in front of it
      this.mona = plane(Gg, FW, FH, lam("monaM", () => ({ map: monaTex() })), MONA[0], MONA[1], 6.84, Math.PI);
      this.glass = new THREE.Group(); const gl = new Batch();
      bx(gl, glassM(), -FW / 2 - 0.06, -FH / 2 - 0.06, -0.2, FW / 2 + 0.06, FH / 2 + 0.06, -0.19);
      for (const [x0, y0, x1, y1] of [[-FW / 2 - 0.08, -FH / 2 - 0.08, FW / 2 + 0.08, -FH / 2 - 0.04], [-FW / 2 - 0.08, FH / 2 + 0.04, FW / 2 + 0.08, FH / 2 + 0.08], [-FW / 2 - 0.08, -FH / 2 - 0.08, -FW / 2 - 0.04, FH / 2 + 0.08], [FW / 2 + 0.04, -FH / 2 - 0.08, FW / 2 + 0.08, FH / 2 + 0.08]] as const) bx(gl, col("#b8b8c0"), x0, y0, -0.21, x1, y1, 0.0);
      gl.build(this.glass, false); this.glass.position.set(MONA[0], MONA[1], 6.86); Gg.add(this.glass);
      for (const x of [-8, -3, 3, 8]) for (const z of [-6.6, 6.6]) { const sc = glow(Gg, x, 3.1, z, 0.08, [7, 4.6, 2]); this.nightGlows.push(sc); } }
    Gg.position.set(...GALLERY); R.add(Gg);

    // ---- the Louvre courtyard (PARIS): the palace front at z 30, railings and gate at z 18, cobbles, a column and a kiosk ----
    const Pg = this.paris, pb = new Batch();
    { const cob = lam("parCob", () => { const t = cobbleHD(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 10); return { map: t }; });
      bx(pb, cob, -140, -0.2, -90, 140, 0, 120);
      // the palace: long wings with a taller central pavilion, a mansard roof of slate, chimneys
      const front = (x0: number, x1: number, hgt: number, z: number, key: string) => {
        bx(pb, col("#e4d6b8"), x0, 0, z, x1, hgt, z + 14);
        pb.add(quad(V(x1, 0, z - 0.06), V(x0, 0, z - 0.06), V(x0, hgt, z - 0.06), V(x1, hgt, z - 0.06)), lam("lvF" + key, () => ({ map: facadeHD("lv" + key, x1 - x0, hgt, { wall: "#e8dcc0", shutter: "#5a6a7a" }) })));
        pb.add(new THREE.CylinderGeometry(7.2, 7.2, x1 - x0, 4, 1).rotateZ(Math.PI / 2).rotateX(Math.PI / 4).scale(1, 0.62, 1).translate((x0 + x1) / 2, hgt + 2.4, z + 7), lam("slate", () => ({ map: roofHD("#5a6478", true) })));
        bx(pb, col("#c8b896"), x0, hgt - 0.5, z - 0.3, x1, hgt, z + 0.1);
      };
      front(-130, -12, 16, 30, "L"); front(12, 130, 16, 30, "R"); front(-12, 12, 21, 28, "C");
      bx(pb, col("#3a3030"), -2.2, 0, 27.84, 2.2, 5.2, 28.05); bx(pb, col("#c8b896"), -2.8, 5.2, 27.8, 2.8, 5.8, 28.1);
      for (const x of [-9, -5, 5, 9]) pb.add(new THREE.CylinderGeometry(0.45, 0.5, 12, 12).translate(x, 6, 27.6), col("#ece2c8"));
      for (const x of [-100, -70, -40, 40, 70, 100]) bx(pb, col("#8a6a5a"), x - 0.6, 20, 33, x + 0.6, 24, 35);
      // the railings with gilded tips, and the two gate leaves (turned per shot)
      for (const sd of [-1, 1]) { for (let k = 0; k < 90; k++) { const x = sd * (2.2 + k * 0.32); pb.add(new THREE.CylinderGeometry(0.025, 0.025, 2.4, 5).translate(x, 1.2, 18), col("#1e2226")); pb.add(new THREE.ConeGeometry(0.05, 0.14, 6).translate(x, 2.45, 18), col("#d8b040")); }
        bx(pb, col("#1e2226"), sd * 2.2, 0.3, 17.97, sd * 31, 0.36, 18.03); bx(pb, col("#1e2226"), sd * 2.2, 2.1, 17.97, sd * 31, 2.16, 18.03);
        bx(pb, col("#d8ccb0"), sd * 2.2 - 0.35, 0, 17.65, sd * 2.2 + 0.35, 3.2, 18.35); pb.add(new THREE.SphereGeometry(0.3, 12, 10).translate(sd * 2.2, 3.5, 18), col("#d8b040")); }
      // the Morris column with her posters, the news kiosk, the bench, lamps, trees, the houses across the street
      pb.add(new THREE.CylinderGeometry(0.85, 0.95, 0.4, 20).translate(-8, 0.2, 6), col("#2e5a3a"));
      pb.add(new THREE.CylinderGeometry(0.62, 0.66, 3.0, 20).translate(-8, 1.9, 6), col("#2e5a3a"));
      pb.add(new THREE.CylinderGeometry(0.8, 0.72, 0.3, 20).translate(-8, 3.55, 6), col("#2e5a3a")); pb.add(new THREE.SphereGeometry(0.72, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(-8, 3.7, 6), col("#2e5a3a"));
      bx(pb, col("#2e5a3a"), 5.2, 0, 4.6, 7.4, 2.4, 6.2); bx(pb, col("#2e5a3a"), 5.0, 2.4, 4.4, 7.6, 2.6, 6.4); bx(pb, col("#e8dcc0"), 5.3, 1.0, 4.58, 7.3, 1.8, 4.6);
      bx(pb, col("#3a5a3a"), 5.4, 0.45, 2.4, 7.6, 0.55, 2.9); bx(pb, col("#3a5a3a"), 5.4, 0.55, 2.85, 7.6, 1.0, 2.92); for (const x of [5.6, 7.4]) bx(pb, col("#1e2226"), x - 0.05, 0, 2.45, x + 0.05, 0.45, 2.85);
      for (const [x, z] of [[-14, 2], [14, 2], [-14, 16], [14, 16], [-3, -6], [10, -10]] as const) { bx(pb, col("#1e2226"), x - 0.06, 0, z - 0.06, x + 0.06, 3.6, z + 0.06); bx(pb, col("#1e2226"), x - 0.18, 3.6, z - 0.18, x + 0.18, 3.65, z + 0.18); }
      for (const [x, z] of [[-20, 4], [-26, 8], [20, 4], [26, 8], [-20, 12], [20, 12]] as const) tree(pb, x, z, 1.3, "#4a8a44");
      for (let k = 0; k < 14; k++) { const x = -91 + k * 14, hgt = 15 + (k % 3) * 2; bx(pb, col("#d8c8a8"), x, 0, -46, x + 13.6, hgt, -40);
        pb.add(quad(V(x, 0, -39.94), V(x + 13.6, 0, -39.94), V(x + 13.6, hgt, -39.94), V(x, hgt, -39.94)), lam("pHs" + (k % 3), () => ({ map: facadeHD("pHs" + (k % 3), 13.6, 15 + (k % 3) * 2, { wall: ["#e8dcc0", "#d8c4a0", "#e4d0b4"][k % 3], shutter: "#4a5a6a", door: true }) })));
        bx(pb, lam("slate", () => ({ map: roofHD("#5a6478", true) })), x, hgt, -46, x + 13.6, hgt + 3, -42); } }
    pb.build(Pg);
    { // the gate leaves (pivot at the posts), the CLOSED sign on them, her posters on the column and kiosk
      for (const sd of [-1, 1]) { const leaf = new THREE.Group(), lb = new Batch();
        for (let k = 0; k < 7; k++) lb.add(new THREE.CylinderGeometry(0.025, 0.025, 2.6, 5).translate(-sd * (0.15 + k * 0.3), 1.3, 0), col("#1e2226"));
        const xa = Math.min(0, -sd * 2.05), xb = Math.max(0, -sd * 2.05); bx(lb, col("#1e2226"), xa, 0.3, -0.03, xb, 0.38, 0.03); bx(lb, col("#1e2226"), xa, 2.2, -0.03, xb, 2.28, 0.03);
        lb.build(leaf); leaf.position.set(sd * 2.0, 0, 18); Pg.add(leaf); this.gate.push(leaf); }
      this.shutSign = plane(Pg, 1.6, 0.6, lam("shutM", () => ({ map: signTexC("shutT", "FERMÉ", "#f4ecd8", "#8a1a1a", 768, 288, "serif", "LE LUNDI") })), 0, 1.5, 17.94, Math.PI);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; const p = plane(Pg, 0.5, 0.7, lam("postA" + (k % 2), () => ({ map: posterTex("postT" + (k % 2), k % 2 ? "#f4ecd0" : "#e8f0f4") })), -8 + 0.665 * Math.sin(a), 2.1, 6 + 0.665 * Math.cos(a), a); p.castShadow = false; }
      for (const x of [5.75, 6.85]) plane(Pg, 0.5, 0.7, lam("postA0", () => ({ map: posterTex("postT0", "#e8f0f4") })), x, 1.4, 4.57, Math.PI);
      for (const [x, z] of [[-14, 2], [14, 2], [-14, 16], [14, 16], [-3, -6], [10, -10]] as const) this.nightGlows.push(glow(Pg, x, 3.85, z, 0.16, [7, 5, 2.4]));
      for (const [x, z] of [[-14, 2], [14, 2], [-14, 16], [14, 16], [-3, -6], [10, -10]] as const) { const lp = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), col("#e8e4d0")); lp.position.set(x, 3.85, z); Pg.add(lp); } }
    Pg.position.set(...PARIS); R.add(Pg);

    // ---- Peruggia's attic room (ROOM): plaster walls, a sloping ceiling, the bed, a table and lamp, the window over the roofs ----
    const Rg = this.room, rb = new Batch();
    { const pl = lam("roomWall", () => ({ map: ctex("roomWallT", 512, 512, (g, r) => { g.fillStyle = "#c8b48a"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 260; i++) { g.fillStyle = r() > 0.5 ? "rgba(90,60,30,0.08)" : "rgba(255,240,210,0.08)"; g.beginPath(); g.arc(r() * 512, r() * 512, 4 + r() * 18, 0, 7); g.fill(); } g.strokeStyle = "rgba(80,50,20,0.25)"; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); let x = r() * 512, y = r() * 512; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 60; y += r() * 40; g.lineTo(x, y); } g.stroke(); } }) }));
      bx(rb, lam("roomFloor", () => ({ map: planksHD() })), -2.6, -0.2, -2.6, 2.6, 0, 2.6);
      bx(rb, pl, -2.8, 0, -2.6, -2.6, 2.6, 2.6); bx(rb, pl, 2.6, 0, -2.6, 2.8, 2.6, 2.6); bx(rb, pl, -2.6, 0, 2.6, 2.6, 2.6, 2.8); bx(rb, pl, -2.6, 0, -2.8, 2.6, 2.6, -2.6);
      bx(rb, col("#6a4a2a"), -2.6, 2.6, -2.6, 2.6, 2.8, 2.6); for (const x of [-1.6, 0, 1.6]) bx(rb, col("#4a3020"), x - 0.08, 2.4, -2.6, x + 0.08, 2.6, 2.6);
      // the bed with a grey blanket, the table, a chair, a washstand, a coat on a hook
      bx(rb, col("#5a3a22"), -2.5, 0, -1.4, -1.5, 0.45, 1.0); bx(rb, col("#8a8a92"), -2.48, 0.45, -1.35, -1.52, 0.6, 1.0); bx(rb, col("#e8e4d8"), -2.4, 0.6, 0.55, -1.6, 0.72, 0.95); bx(rb, col("#5a3a22"), -2.5, 0, 0.95, -1.5, 1.0, 1.05);
      bx(rb, col("#6a4428"), 0.6, 0.72, -2.4, 1.8, 0.78, -1.6); for (const x of [0.68, 1.72]) for (const z of [-2.32, -1.68]) bx(rb, col("#4a3020"), x - 0.03, 0, z - 0.03, x + 0.03, 0.72, z + 0.03);
      bx(rb, col("#6a4428"), 0.9, 0.44, -1.4, 1.3, 0.48, -1.0); bx(rb, col("#6a4428"), 0.9, 0.48, -1.04, 1.3, 1.0, -1.0); for (const x of [0.93, 1.27]) for (const z of [-1.37, -1.03]) bx(rb, col("#4a3020"), x - 0.02, 0, z - 0.02, x + 0.02, 0.44, z + 0.02);
      rb.add(new THREE.CylinderGeometry(0.08, 0.1, 0.22, 10).translate(1.2, 0.89, -2.0), col("#c8a040")); rb.add(new THREE.SphereGeometry(0.1, 10, 8).scale(1, 1.4, 1).translate(1.2, 1.1, -2.0), lam("lampGl", () => ({ color: "#f8e8c0", transparent: true, opacity: 0.6 })));
      bx(rb, col("#3a3a44"), 2.45, 1.1, 0.4, 2.55, 1.9, 1.1); bx(rb, col("#e8e4d8"), 2.2, 0.8, -0.9, 2.55, 0.85, -0.3);
      // the window in the back wall (z 2.6) over the roofs of Paris
      bx(rb, col("#4a3020"), -0.75, 1.0, 2.55, 0.75, 1.08, 2.62); bx(rb, col("#4a3020"), -0.75, 2.12, 2.55, 0.75, 2.2, 2.62); bx(rb, col("#4a3020"), -0.79, 1.0, 2.55, -0.71, 2.2, 2.62); bx(rb, col("#4a3020"), 0.71, 1.0, 2.55, 0.79, 2.2, 2.62); bx(rb, col("#4a3020"), -0.03, 1.0, 2.55, 0.03, 2.2, 2.62); }
    rb.build(Rg);
    { const wm = new THREE.MeshBasicMaterial({ map: ctex("roofsNight", 512, 384, (g) => { g.fillStyle = "#1a2244"; g.fillRect(0, 0, 512, 384); g.fillStyle = "#f4f0d0"; g.beginPath(); g.arc(390, 80, 26, 0, 7); g.fill();
        g.fillStyle = "#0e1226"; for (let i = 0; i < 9; i++) { const x = i * 60 - 10, hh = 120 + (i * 37) % 90; g.fillRect(x, 384 - hh, 58, hh); g.fillRect(x + 12, 384 - hh - 30, 10, 30); }
        g.fillStyle = "#f0c860"; for (let i = 0; i < 14; i++) g.fillRect(((i * 97) % 500) + 6, 260 + ((i * 53) % 100), 10, 14); }) });
      wm.color.setRGB(1.3, 1.3, 1.4); const w = plane(Rg, 1.42, 1.04, wm, 0, 1.6, 2.58, Math.PI); w.layers.set(NOINK);
      this.nightGlows.push(glow(Rg, 1.2, 1.1, -2.0, 0.07, [9, 6, 2.6])); }
    Rg.position.set(...ROOM); R.add(Rg);

    // ---- the prefecture office (POLICE): green wainscot, files, the desk, a lamp over the chair, her WANTED poster ----
    const Og = this.police, ob = new Batch();
    { const wall = col("#6a7a62");
      bx(ob, lam("polFloor", () => ({ map: planksHD() })), -4.2, -0.2, -4.2, 4.2, 0, 4.2);
      bx(ob, wall, -4.4, 0, -4.2, -4.2, 3.8, 4.2); bx(ob, wall, 4.2, 0, -4.2, 4.4, 3.8, 4.2); bx(ob, wall, -4.2, 0, 4.2, 4.2, 3.8, 4.4); bx(ob, wall, -4.2, 0, -4.4, 4.2, 3.8, -4.2);
      for (const [x0, z0, x1, z1] of [[-4.2, 4.05, 4.2, 4.2], [-4.2, -4.2, -4.05, 4.2], [4.05, -4.2, 4.2, 4.2]] as const) { bx(ob, col("#4a3a2a"), x0, 0, z0, x1, 1.1, z1); bx(ob, col("#2a2018"), x0, 1.1, z0, x1, 1.16, z1); }
      bx(ob, col("#e8e0d0"), -4.2, 3.8, -4.2, 4.2, 4.0, 4.2);
      // the desk with papers, a telephone and an inkwell; the chair for the questioned; filing cabinets
      bx(ob, col("#5a3a22"), -1.4, 0.74, 1.0, 1.4, 0.82, 1.9); bx(ob, col("#4a3020"), -1.35, 0, 1.05, -0.7, 0.74, 1.85); bx(ob, col("#4a3020"), 0.7, 0, 1.05, 1.35, 0.74, 1.85);
      for (let k = 0; k < 4; k++) bx(ob, col("#f4f0e4"), -1.0 + k * 0.35, 0.82, 1.2 + 0.08 * (k % 2), -0.72 + k * 0.35, 0.83 + 0.01 * k, 1.6 + 0.06 * (k % 2));
      bx(ob, col("#1e1e22"), 0.9, 0.82, 1.4, 1.15, 0.95, 1.6); ob.add(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6).translate(1.02, 1.1, 1.5), col("#1e1e22"));
      bx(ob, col("#3a2a1a"), -0.25, 0.44, -0.6, 0.25, 0.48, -0.1); bx(ob, col("#3a2a1a"), -0.25, 0.48, -0.1, 0.25, 1.0, -0.05); for (const x of [-0.22, 0.22]) for (const z of [-0.57, -0.13]) bx(ob, col("#2a1a10"), x - 0.02, 0, z - 0.02, x + 0.02, 0.44, z + 0.02);
      for (let k = 0; k < 3; k++) { bx(ob, col("#5a6058"), -4.0, 0, 2.6 - k * 0.7, -3.4, 1.5, 3.2 - k * 0.7); for (let d = 0; d < 3; d++) bx(ob, col("#c8c0a8"), -3.42, 0.25 + d * 0.45, 2.75 - k * 0.7, -3.38, 0.32 + d * 0.45, 3.05 - k * 0.7); }
      // the hanging lamp: a cord and a green shade over the chair
      line(ob, col("#1e1e22"), V(0, 4.0, -0.4), V(0, 2.25, -0.4), 0.012); ob.add(new THREE.ConeGeometry(0.32, 0.26, 16, 1, true).translate(0, 2.13, -0.4), lam("shadeM", () => ({ color: "#2a5a3a", side: THREE.DoubleSide }))); }
    ob.build(Og);
    { plane(Og, 0.75, 1.05, lam("wantedM", () => ({ map: posterTex("wantedT", "#f0e8cc") })), -1.6, 2.0, 4.18, Math.PI);
      plane(Og, 1.6, 1.1, lam("parisMap", () => ({ map: ctex("parisMapT", 512, 352, (g) => { g.fillStyle = "#e8dcbc"; g.fillRect(0, 0, 512, 352); g.strokeStyle = "#6a8ab8"; g.lineWidth = 14; g.beginPath(); g.moveTo(0, 120); g.bezierCurveTo(160, 220, 320, 100, 512, 200); g.stroke(); g.strokeStyle = "#8a7a6a"; g.lineWidth = 2; for (let i = 0; i < 30; i++) { g.beginPath(); g.moveTo((i * 47) % 512, 0); g.lineTo((i * 83) % 512, 352); g.stroke(); } g.fillStyle = "#c82a2a"; g.beginPath(); g.arc(250, 160, 10, 0, 7); g.fill(); }) })), 1.3, 2.1, 4.18, Math.PI);
      const bulb = glow(Og, 0, 2.02, -0.4, 0.08, [9, 7, 3.5]); this.nightGlows.push(bulb); }
    Og.position.set(...POLICE); R.add(Og);

    // ---- the dealer's shop in Florence (FLORENCE): ochre walls, frames on shelves, the counter, the Duomo in the window ----
    const Fg = this.florence, fb = new Batch();
    { const wall = lam("floWall", () => { const t = damask("floDam", "#c89a5a", "rgba(120,70,20,0.18)"); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return { map: t }; });
      bx(fb, lam("floFloor", () => ({ map: stoneHD("floFloorT", ["#d8b890", "#c8a070", "#e0c8a0", "#b89068"], "#8a6a4a") })), -4.2, -0.2, -4.2, 4.2, 0, 4.2, 2);
      bx(fb, wall, -4.4, 0, -4.2, -4.2, 4, 4.2); bx(fb, wall, 4.2, 0, -4.2, 4.4, 4, 4.2); bx(fb, wall, -4.2, 0, 4.2, 4.2, 4, 4.4); bx(fb, wall, -4.2, 0, -4.4, 4.2, 4, -4.2);
      bx(fb, col("#8a5a32"), -4.2, 4.0, -4.2, 4.2, 4.2, 4.2); for (const z of [-3, -1, 1, 3]) bx(fb, col("#6a4428"), -4.2, 3.8, z - 0.1, 4.2, 4.0, z + 0.1);
      // the counter, a cash box, shelves of frames on the east wall
      bx(fb, col("#6a3a20"), -1.6, 0, 1.0, 1.6, 0.95, 1.6); bx(fb, col("#8a5a32"), -1.7, 0.95, 0.95, 1.7, 1.02, 1.65); bx(fb, col("#3a3a3a"), 1.0, 1.02, 1.2, 1.4, 1.2, 1.5);
      for (let k = 0; k < 3; k++) bx(fb, col("#6a4428"), 3.7, 0.5 + k * 1.0, -3.5, 4.2, 0.56 + k * 1.0, 3.0);
      // the doorway on the east wall the police come through
      bx(fb, col("#3a2418"), 4.1, 0, -3.9, 4.25, 2.6, -2.5); }
    fb.build(Fg);
    { const wm = new THREE.MeshBasicMaterial({ map: ctex("duomoView", 512, 512, (g) => { const sk = g.createLinearGradient(0, 0, 0, 512); sk.addColorStop(0, "#f8c890"); sk.addColorStop(1, "#f8e8c8"); g.fillStyle = sk; g.fillRect(0, 0, 512, 512);
        g.fillStyle = "#e8b898"; g.fillRect(0, 330, 512, 182); g.fillStyle = "#c86a3a"; g.beginPath(); g.ellipse(256, 300, 120, 150, 0, Math.PI, 0); g.fill();
        g.strokeStyle = "#f4ecd8"; g.lineWidth = 8; for (const dx of [-60, 0, 60]) { g.beginPath(); g.moveTo(256 + dx * 0.4, 152); g.quadraticCurveTo(256 + dx * 1.7, 200, 256 + dx * 2, 300); g.stroke(); }
        g.fillStyle = "#f4ecd8"; g.fillRect(236, 120, 40, 36); g.fillStyle = "#e8dcc4"; g.fillRect(380, 120, 60, 260); g.fillStyle = "#c86a3a"; g.fillRect(370, 110, 80, 14);
        g.fillStyle = "#c8643f"; for (let i = 0; i < 8; i++) g.fillRect(i * 66, 360 + (i % 3) * 12, 60, 152); }) });
      wm.color.setRGB(1.5, 1.4, 1.2); this.dayWin.push(wm);
      const w = plane(Fg, 2.0, 2.0, wm, -1.4, 2.2, 4.18, Math.PI); w.layers.set(NOINK);
      for (const x of [-2.42, -0.38]) bx2(Fg, x, 2.2, 4.15); { const sill = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.2), col("#6a4428")); sill.position.set(-1.4, 1.18, 4.1); Fg.add(sill); }
      for (const [i, z, y] of [[0, -3.0, 1.15], [1, -1.8, 1.2], [2, -0.6, 1.1], [3, 0.6, 1.2], [4, 1.8, 1.15], [5, -2.4, 2.2], [6, -0.9, 2.25], [7, 0.8, 2.2], [8, 2.2, 2.25], [9, -2.0, 3.2], [10, 0.2, 3.2]] as const) art(Fg, 120 + i, 0.8, 0.6, 4.12, y, z, -Math.PI / 2);
      for (const [i, x, y, w2, hh] of [[0, 1.6, 2.2, 1.4, 1.0], [1, 2.9, 1.8, 0.8, 1.1], [2, -3.2, 1.8, 1.0, 1.3], [3, 2.4, 3.2, 1.2, 0.6]] as const) art(Fg, 140 + i, w2, hh, x, y, 4.18, Math.PI);
      for (const [i, z, y] of [[0, -2.6, 2.0], [1, -0.4, 2.2], [2, 1.8, 2.0]] as const) art(Fg, 150 + i, 1.2, 1.4, -4.18, y, z, Math.PI / 2); }
    Fg.position.set(...FLORENCE); R.add(Fg);

    this.moon = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 1.9), fog: false })); this.moon.layers.set(NOINK); R.add(this.moon);
    const sp: number[] = [];
    for (let i = 0; i < 700; i++) { const u = (Math.sin(i * 12.9898) * 43758.5453) % 1, v = (Math.sin(i * 78.233) * 12345.678) % 1; const az = Math.abs(u) * Math.PI * 2, el = 0.08 + Math.abs(v) * 1.4; sp.push(Math.cos(el) * Math.cos(az) * 900, Math.sin(el) * 900, Math.sin(az) * Math.cos(el) * 900); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ map: starTex(), color: new THREE.Color(2.2, 2.2, 2.4), size: 5, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
    this.stars.frustumCulled = false; this.stars.layers.set(NOINK); R.add(this.stars);
    void FPS;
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
  private placeCars(list: CarPlace[]) {
    const used = new Map<string, number>();
    for (const c of list) {
      const key = `${c.kind}|${c.color}`, n = used.get(key) ?? 0;
      let arr = this.cars.get(key);
      if (!arr) { arr = []; this.cars.set(key, arr); }
      while (arr.length <= n) { const v = vehicle(c.kind, c.color); this.root.add(v.g); arr.push(v); }
      const v = arr[n]; used.set(key, n + 1);
      v.g.visible = true; v.g.position.set(c.x, c.y ?? 0, c.z); v.g.scale.set(c.s ?? 1, (c.s ?? 1) * (c.sy ?? 1), c.s ?? 1); v.g.rotation.set(c.pitch ?? 0, c.yaw, c.roll ?? 0, "YXZ");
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
    const inside = s.set !== "paris";
    const warm = inside && (s.light === "lamp" || s.light === "golden");
    const nightOut = !inside && s.light === "night";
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
    CARD_K.uGain.value = s.light === "night" ? 0.9 : s.light === "lamp" ? 0.97 : 1.03;
    if (inside) { TONE.uShadeCol.value.set(0.5, 0.4, 0.34); TONE.uShadeLift.value.set(0.08, 0.06, 0.06); }
    // ---- sky ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((hx, i) => untone(hx, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    if (!inside && s.light === "day") { this.fog.near = 60; this.fog.far = 520; }
    if (inside) { this.fog.near = 30; this.fog.far = 200; }
    if (warm && s.light === "lamp") { CHAR.uCharTint.value.set(1.0, 0.84, 0.68); TONE.uLitCol.value.set(0.95, 0.74, 0.56); TONE.uShadeCol.value.set(0.34, 0.26, 0.32); this.fog.near = 7; this.fog.far = 30; this.fog.color.setRGB(0.07, 0.04, 0.05); }
    if (nightOut) { TONE.uLitCol.value.set(0.46, 0.52, 0.8); TONE.uShadeCol.value.set(0.13, 0.15, 0.3); TONE.uShadeLift.value.set(0.02, 0.03, 0.06); CHAR.uCharTint.value.set(0.86, 0.8, 0.92); }
    if (warm && s.light === "golden") { CHAR.uCharTint.value.set(1.0, 0.88, 0.72); TONE.uLitCol.value.set(1.35, 1.0, 0.7); }
    if (nightOut) { this.fog.near = 20; this.fog.far = 160; }
    scene.fog = this.fog; scene.background = null;
    const storm = 0;
    // toon light: flat tones from one side, people always bright
    TONE.uFlat.value = 1; TONE.uBounce.value.set(0, 0, 0); CHAR.uGrad.value = 0; CHAR.uBodyGrad.value = 0; CHAR.uCharShade.value = 1; CHAR.uSideTint.value.set(1, 1, 1); CHAR.uCharTint.value.lerp(new THREE.Vector3(1, 1, 1), nightOut ? 0.55 : 0.8); CARD_K.uGain.value = nightOut ? 1.0 : 1.08;
    if (s.light === "day" && !inside && !storm) { TONE.uLitCol.value.set(1.16, 1.13, 1.08); TONE.uShadeCol.value.set(0.34, 0.33, 0.47); TONE.uShadeLift.value.set(0.04, 0.045, 0.1); } else if (inside && (s.light === "day" || s.light === "lamp") && !(s as { pit?: boolean }).pit) { TONE.uLitCol.value.set(1.13, 1.02, 0.9); TONE.uShadeCol.value.set(0.84, 0.72, 0.7); TONE.uShadeLift.value.set(0.05, 0.04, 0.04); }
    const dm = this.disc.material as THREE.SpriteMaterial;
    this.disc.visible = s.light === "golden" && !inside;
    if (this.disc.visible) {
      const dir = new THREE.Vector3().copy(sunDir).setY(0.06).normalize(); dm.color.setRGB(6.0, 4.4, 2.4);
      this.disc.position.copy(cam.position).addScaledVector(dir, 900); this.disc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.6)));
    }
    this.stars.visible = nightOut; this.stars.position.copy(cam.position);
    this.moon.visible = nightOut; if (nightOut) { this.moon.position.set(cam.position.x + 120, cam.position.y + 140, cam.position.z + 280); this.moon.lookAt(cam.position); }
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = !inside && s.light !== "night"; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.gallery.visible = s.set === "gallery"; this.paris.visible = s.set === "paris"; this.room.visible = s.set === "room"; this.police.visible = s.set === "police"; this.florence.visible = s.set === "florence";
    for (const g2 of this.nightGlows) g2.visible = s.light === "lamp" || s.light === "night" || (s.set === "police") || (s.set === "room");
    for (const wm of this.dayWin) { const [r1, g1, b1] = s.light === "lamp" ? [0.22, 0.26, 0.42] : s.light === "golden" ? [2.4, 1.8, 1.1] : [1.9, 2.0, 2.2]; wm.color.setRGB(r1, g1, b1); }
    // her portrait is on the wall in shots 3, 4, 15, 16, 23, 25 (the glass case from 15 on; in 15 it slides on)
    const onWall = [3, 4, 15, 16, 23, 25].includes(id); this.mona.visible = onWall;
    this.glass.visible = id >= 15 && onWall; this.glass.position.z = 6.86 - (id === 15 ? 0.9 * (1 - smooth((t - 37.4) / 1.6)) : 0);
    // the gate: shut on Monday (5), swinging open on "reopened" (12), open in 1914 (24)
    const op = id === 12 ? smooth((t - T_REOPENED + 0.6) / 1.0) : id === 24 || id >= 20 ? 1 : 0;
    this.gate.forEach((leaf, i) => { const sd = i === 0 ? -1 : 1; leaf.rotation.y = sd * 1.45 * op; }); this.shutSign.visible = op < 0.05;
    // ---- cast + effects + props ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
    this.placeCars(st.cars);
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
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(Math.abs(p.w), p.h)))) continue;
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

/** window mullions (thin gold bars) */
function bx2(parent: THREE.Object3D, x: number, y: number, z: number) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 4.4, 0.04), col("#c8a040")); m.position.set(x, y, z); parent.add(m);
}
