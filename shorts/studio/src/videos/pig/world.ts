// "The Pig War" as one three.js scene: sky, San Juan Island (meadow, Cutlar's log cabin, potato patch and fence, the
// American camp with the stars and stripes and cannons, the British camp with the Union flag, forest, the beach, the
// strait with three British warships, the far shore) and the Kaiser's hall (gold panels, red carpet, columns, throne).
// update(id, f, camera) is a pure function of id + f.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri, Kit } from "./build";
import { ctex, cloudHD, cobbleHD, planksHD, facadeHD, roofHD, stoneHD, grassHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage } from "./cast";
import { FPS, SHOTS, ISLAND, HALL, USC, UKC, EXPL, BEACH_Z, SEA_Z, WATER_Y, T_WARSHIPS, T_CANNONS, camAt, ShotDef } from "./story";

export const loadKit = () => Promise.resolve({} as Kit);

const col = (c: string) => lam("c" + c, () => ({ color: c }));
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, cast = true) => {
  const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o;
};
const bx = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) => b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile), m);
const glowM = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), fog: false });
const discTex = () => ctex("sunDisc2", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 52, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const canvasTex = () => ctex("tentCanvas", 256, 256, (g, r) => {
  g.fillStyle = "#efe6d0"; g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 64) { g.fillStyle = "rgba(120,100,70,0.16)"; g.fillRect(x, 0, 3, 256); }
  for (let i = 0; i < 30; i++) { g.fillStyle = "rgba(140,120,90,0.07)"; g.beginPath(); g.ellipse(r() * 256, r() * 256, 20 + r() * 30, 8 + r() * 14, 0, 0, 7); g.fill(); }
  g.fillStyle = "rgba(110,90,60,0.25)"; g.fillRect(0, 240, 256, 16);
});
const tricolour = () => ctex("tricolour", 240, 160, (g) => {
  g.fillStyle = "#2a4aa0"; g.fillRect(0, 0, 80, 160); g.fillStyle = "#f6f2e8"; g.fillRect(80, 0, 80, 160); g.fillStyle = "#d0343a"; g.fillRect(160, 0, 80, 160);
  g.fillStyle = "rgba(0,0,0,0.08)"; g.fillRect(0, 150, 240, 10);
});
const stripeTex = () => ctex("borderStripe", 64, 512, (g) => {
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#f2eee4" : "#1e1e24"; g.fillRect(0, i * 64, 64, 64); }
});
const dirtTex = () => ctex("dirtRoad", 512, 512, (g, r) => {
  g.fillStyle = "#a88a5e"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "90,66,40" : "200,176,130"},${0.08 + r() * 0.12})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 4 + r() * 18, 3 + r() * 10, r() * 3, 0, 7); g.fill(); }
  for (const y of [150, 360]) { g.fillStyle = "rgba(80,60,36,0.18)"; g.fillRect(0, y, 512, 26); }
});
const fieldTex = () => ctex("wheatField", 512, 512, (g, r) => {
  g.fillStyle = "#d8b45a"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) { g.fillStyle = "rgba(150,110,40,0.35)"; g.fillRect(0, y, 512, 6); }
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(255,236,160,${0.1 + r() * 0.2})`; g.fillRect(r() * 512, r() * 512, 2, 10); }
});
const barsTex = () => ctex("barsWin", 128, 192, (g) => {
  g.fillStyle = "#cfe0ff"; g.fillRect(0, 0, 128, 192);
  g.fillStyle = "#26262c"; for (let x = 18; x < 128; x += 30) g.fillRect(x, 0, 10, 192); g.fillRect(0, 88, 128, 10);
});

/** a ridge tent (ridge along x): two canvas slopes, two gable ends (one with a dark door flap), a ground skirt */
const tent = (b: Batch, x: number, z: number, w: number, d: number, ht: number, canvas: THREE.Material, door: THREE.Material) => {
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
  b.add(quad(V(x0, 0, z0), V(x1, 0, z0), V(x1, ht, z), V(x0, ht, z), 2, 1), canvas);
  b.add(quad(V(x1, 0, z1), V(x0, 0, z1), V(x0, ht, z), V(x1, ht, z), 2, 1), canvas);
  b.add(tri(V(x0, 0, z1), V(x0, ht, z), V(x0, 0, z0)), canvas);
  b.add(tri(V(x1, 0, z0), V(x1, ht, z), V(x1, 0, z1)), canvas);
  bx(b, door, x - 0.03, 0, z0 + 0.02, x + 0.03, ht * 0.96, z0 + 0.06); // front seam
};
/** a front-facing (gable toward -z) tent: the door faces the camera */
const tentF = (b: Batch, x: number, z: number, w: number, d: number, ht: number, canvas: THREE.Material, door: THREE.Material) => {
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
  b.add(quad(V(x1, 0, z0), V(x1, 0, z1), V(x, ht, z1), V(x, ht, z0), 2, 1), canvas);
  b.add(quad(V(x0, 0, z1), V(x0, 0, z0), V(x, ht, z0), V(x, ht, z1), 2, 1), canvas);
  b.add(tri(V(x0, 0, z0), V(x1, 0, z0), V(x, ht, z0)), canvas);
  b.add(tri(V(x1, 0, z1), V(x0, 0, z1), V(x, ht, z1)), canvas);
  b.add(tri(V(x - w * 0.22, 0, z0 - 0.01), V(x + w * 0.22, 0, z0 - 0.01), V(x, ht * 0.75, z0 - 0.01)), door);
};
const tree = (b: Batch, x: number, z: number, s: number, leaf: THREE.Material, trunk: THREE.Material) => {
  b.add(new THREE.CylinderGeometry(0.18 * s, 0.24 * s, 2.2 * s, 7).translate(x, 1.1 * s, z), trunk);
  b.add(new THREE.SphereGeometry(1.5 * s, 9, 7).scale(1, 1.1, 1).translate(x, 3.2 * s, z), leaf);
  b.add(new THREE.SphereGeometry(1.1 * s, 8, 6).translate(x + 0.9 * s, 2.7 * s, z - 0.4 * s), leaf);
};

const seaTex = () => ctex("seaBlue", 1024, 1024, (g, r) => {
  g.fillStyle = "#3a7aa8"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(20,60,100,${0.08 + r() * 0.12})`; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 30 + r() * 120, 3 + r() * 6, (r() - 0.5) * 0.3, 0, 7); g.fill(); }
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${0.08 + r() * 0.14})`; g.fillRect(r() * 1024, r() * 1024, 20 + r() * 50, 2); }
});
const sandTex = () => ctex("sand", 512, 512, (g, r) => {
  g.fillStyle = "#e2cc98"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "170,140,90" : "250,236,200"},0.25)`; g.fillRect(r() * 512, r() * 512, 3, 3); }
});
const logTex = () => ctex("logs", 256, 256, (g, r) => {
  for (let y = 0; y < 256; y += 32) { const gr = g.createLinearGradient(0, y, 0, y + 32); gr.addColorStop(0, "#6a4426"); gr.addColorStop(0.5, "#9a6a3e"); gr.addColorStop(1, "#5a3820"); g.fillStyle = gr; g.fillRect(0, y, 256, 32); }
  for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(60,36,20,0.25)"; g.fillRect(r() * 256, r() * 256, 30 + r() * 40, 2); }
});
const soilTex = () => ctex("soil", 512, 512, (g, r) => {
  g.fillStyle = "#6a4a30"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "40,26,16" : "130,96,64"},0.3)`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 3 + r() * 8, 2 + r() * 5, 0, 0, 7); g.fill(); }
});
const usFlag = () => ctex("usFlag1859", 260, 160, (g) => {
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f6f2e8" : "#c8323a"; g.fillRect(0, (i * 160) / 13, 260, 160 / 13 + 1); }
  g.fillStyle = "#2a3a7a"; g.fillRect(0, 0, 110, 86);
  g.fillStyle = "#ffffff"; for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) { g.beginPath(); g.arc(10 + x * 18 + (y % 2) * 6, 10 + y * 16, 3.5, 0, 7); g.fill(); }
});
const ukFlag = () => ctex("unionFlag", 260, 160, (g) => {
  g.fillStyle = "#2a3a7a"; g.fillRect(0, 0, 260, 160);
  g.strokeStyle = "#f6f2e8"; g.lineWidth = 30; g.beginPath(); g.moveTo(0, 0); g.lineTo(260, 160); g.moveTo(260, 0); g.lineTo(0, 160); g.stroke();
  g.strokeStyle = "#c8323a"; g.lineWidth = 10; g.beginPath(); g.moveTo(0, 0); g.lineTo(260, 160); g.moveTo(260, 0); g.lineTo(0, 160); g.stroke();
  g.fillStyle = "#f6f2e8"; g.fillRect(105, 0, 50, 160); g.fillRect(0, 55, 260, 50);
  g.fillStyle = "#c8323a"; g.fillRect(115, 0, 30, 160); g.fillRect(0, 65, 260, 30);
});
const hullTex = () => ctex("hullTex", 512, 128, (g) => {
  g.fillStyle = "#26262c"; g.fillRect(0, 0, 512, 128);
  g.fillStyle = "#e8dcc0"; g.fillRect(0, 34, 512, 22);
  g.fillStyle = "#1a1a1e"; for (let x = 14; x < 512; x += 36) g.fillRect(x, 38, 14, 14);
  g.fillStyle = "#6a4426"; g.fillRect(0, 0, 512, 8);
});
const goldPanel = () => ctex("goldPanel", 512, 512, (g) => {
  g.fillStyle = "#e8d6a8"; g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 128) for (let y = 0; y < 512; y += 256) { g.strokeStyle = "#c8a04a"; g.lineWidth = 10; g.strokeRect(x + 16, y + 20, 96, 216); g.strokeStyle = "rgba(255,250,220,0.6)"; g.lineWidth = 3; g.strokeRect(x + 24, y + 28, 80, 200); }
});
const carpetTex = () => ctex("redCarpet", 256, 256, (g) => {
  g.fillStyle = "#9a2a2e"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#e8c45a"; g.fillRect(0, 0, 18, 256); g.fillRect(238, 0, 18, 256);
});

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
  private island = new THREE.Group(); private hall = new THREE.Group();
  private amber: THREE.Mesh; private amberPost = new THREE.Group();
  private flags: THREE.Mesh[] = []; private hallGlow: THREE.Mesh[] = [];
  private ships: { g: THREE.Group; x: number; z: number }[] = []; private cannons: { g: THREE.Group; x: number }[] = [];
  private water: THREE.Mesh;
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
    const gr = grassHD(); gr.wrapS = gr.wrapT = THREE.RepeatWrapping;
    const grassM = lam("grassHD", () => ({ map: gr }));
    const canvas = lam("tentCanvas", () => ({ map: canvasTex(), side: THREE.DoubleSide }));
    const door = col("#6a5a44");
    const leaf = col("#3f7a3a"), leaf2 = col("#2f6a3a"), trunk = col("#6a4a2e"), wood = col("#8a5a32"), darkWood = col("#5a3a22"), iron = col("#2e2e34");

    // ---- the island ----
    const I = this.island, ib = new Batch();
    ib.add(quad(V(-200, 0, BEACH_Z), V(200, 0, BEACH_Z), V(200, 0, -200), V(-200, 0, -200), 100, 60), grassM);
    const st = sandTex(); st.wrapS = st.wrapT = THREE.RepeatWrapping;
    ib.add(quad(V(-200, WATER_Y - 0.2, SEA_Z + 2), V(200, WATER_Y - 0.2, SEA_Z + 2), V(200, 0, BEACH_Z), V(-200, 0, BEACH_Z), 80, 2), lam("sand", () => ({ map: st })));
    const sea = seaTex(); sea.wrapS = sea.wrapT = THREE.RepeatWrapping; sea.repeat.set(40, 20);
    this.water = mesh(new THREE.PlaneGeometry(1400, 700).rotateX(-Math.PI / 2).translate(0, WATER_Y, SEA_Z + 350), lam("seaBlue", () => ({ map: sea })), I, false);
    for (let i = 0; i < 9; i++) ib.add(new THREE.SphereGeometry(80, 16, 8).scale(1.8, 0.25, 1).translate(-320 + i * 80, -4, 460), col(i % 2 ? "#6a8aa0" : "#7a98aa")); // far shore
    // Cutlar's log cabin and potato patch with a picket fence
    const logs = logTex(); logs.wrapS = logs.wrapT = THREE.RepeatWrapping;
    bx(ib, lam("logs", () => ({ map: logs })), 3.2, 0, 5.5, 7.6, 2.6, 9.0, 2);
    const rf = lam("cabinRoof", () => ({ map: roofHD("#6a5a48", false), side: THREE.DoubleSide }));
    ib.add(quad(V(3.0, 2.6, 5.3), V(7.8, 2.6, 5.3), V(7.8, 3.8, 7.25), V(3.0, 3.8, 7.25), 2, 1), rf);
    ib.add(quad(V(7.8, 2.6, 9.2), V(3.0, 2.6, 9.2), V(3.0, 3.8, 7.25), V(7.8, 3.8, 7.25), 2, 1), rf);
    ib.add(tri(V(3.2, 2.6, 9.0), V(3.2, 3.8, 7.25), V(3.2, 2.6, 5.5)), lam("logs", () => ({ map: logs }))); ib.add(tri(V(7.6, 2.6, 5.5), V(7.6, 3.8, 7.25), V(7.6, 2.6, 9.0)), lam("logs", () => ({ map: logs })));
    bx(ib, darkWood, 4.9, 0, 5.46, 5.9, 1.9, 5.5); bx(ib, col("#2a2a30"), 6.4, 1.1, 5.46, 7.1, 1.7, 5.5);
    bx(ib, col("#8a8478"), 6.6, 2.6, 7.6, 7.2, 4.6, 8.2); // chimney
    const soil = soilTex(); soil.wrapS = soil.wrapT = THREE.RepeatWrapping;
    for (let k = 0; k < 6; k++) {
      const z = -0.6 + k * 0.7;
      ib.add(new THREE.CylinderGeometry(0.22, 0.22, 6.0, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 0.0, z), lam("soil", () => ({ map: soil })));
      for (let x = -2.6; x <= 2.6; x += 0.55) ib.add(new THREE.ConeGeometry(0.16, 0.32, 5).translate(x + (k % 2) * 0.25, 0.32, z), col(k % 2 ? "#4f9a3a" : "#5aa846"));
    }
    for (let x = -3.6; x <= 3.6; x += 0.4) for (const z of [-1.6, 4.2]) { bx(ib, col("#f0ead8"), x - 0.04, 0, z - 0.03, x + 0.04, 0.85, z + 0.03); }
    for (const z of [-1.6, 4.2]) { bx(ib, col("#f0ead8"), -3.6, 0.55, z - 0.02, 3.6, 0.63, z + 0.02); bx(ib, col("#f0ead8"), -3.6, 0.25, z - 0.02, 3.6, 0.33, z + 0.02); }
    for (const x of [-3.6, 3.6]) for (let z = -1.6; z <= 4.2; z += 0.4) bx(ib, col("#f0ead8"), x - 0.03, 0, z - 0.04, x + 0.03, 0.85, z + 0.04);
    // the two camps: tents, flag poles, the American cannons (separate groups so they can roll in)
    const flagUS = lam("usFlag", () => ({ map: usFlag(), side: THREE.DoubleSide })), flagUK = lam("ukFlag", () => ({ map: ukFlag(), side: THREE.DoubleSide }));
    for (const [c, fm] of [[USC, flagUS], [UKC, flagUK]] as const) {
      for (let k = 0; k < 8; k++) tentF(ib, c[0] + (k % 4) * 3.6 * Math.sign(c[0]) + (k < 4 ? 1 : 2.8) * Math.sign(c[0]), c[2] + 3 + Math.floor(k / 4) * 5, 2.8, 3.2, 2.2, canvas, door);
      ib.add(new THREE.CylinderGeometry(0.05, 0.06, 7, 6).translate(c[0], 3.5, c[2] + 1.0), wood);
      const fl = mesh(new THREE.PlaneGeometry(1.8, 1.1).translate(0.92, 0, 0), fm, I, false); fl.position.set(c[0], 6.4, c[2] + 1.0); this.flags.push(fl);
    }
    for (let k = 0; k < 3; k++) {
      const g = new THREE.Group(), cb2 = new Batch();
      cb2.add(new THREE.CylinderGeometry(0.11, 0.16, 1.7, 12).rotateZ(Math.PI / 2).translate(-0.2, 0.62, 0), iron);
      cb2.add(new THREE.SphereGeometry(0.16, 10, 8).translate(0.66, 0.62, 0), iron);
      bx(cb2, darkWood, -0.3, 0.3, -0.22, 0.75, 0.5, 0.22);
      for (const z of [-0.3, 0.3]) cb2.add(new THREE.CylinderGeometry(0.38, 0.38, 0.08, 14).rotateX(Math.PI / 2).translate(0.2, 0.38, z), wood);
      cb2.build(g); g.position.set(USC[0] - 2.4 + 1.6 * k, 0, USC[2] - 1.0 + 0.4 * k); I.add(g); this.cannons.push({ g, x: g.position.x });
    }
    // forest around the meadow (not on the beach side)
    for (let i = 0; i < 60; i++) { const x = -90 + (i % 20) * 9 + ((i * 37) % 5), z = -20 - Math.floor(i / 20) * 9 - ((i * 13) % 4); tree(ib, x, z, 1.8 + (i % 3) * 0.4, i % 2 ? leaf : leaf2, trunk); }
    for (let i = 0; i < 16; i++) { const s2 = i % 2 ? 1 : -1; tree(ib, s2 * (42 + (i % 4) * 7), -6 + Math.floor(i / 4) * 8, 1.9, leaf, trunk); }
    // the explanation lamp, in a clearing at EXPL
    const ab = new Batch();
    bx(ab, col("#2a2a30"), -0.07, 0, -0.07, 0.07, 3.3, 0.07); bx(ab, col("#2a2a30"), -0.07, 3.2, -0.07, 0.6, 3.3, 0.07);
    ab.build(this.amberPost); this.amberPost.position.set(EXPL[0] + 0.9, 0, EXPL[2] - 1.3); I.add(this.amberPost);
    this.amber = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), glowM(7, 3.6, 1.0)); this.amber.position.set(EXPL[0] + 1.5, 3.0, EXPL[2] - 1.3); this.amber.layers.set(NOINK); I.add(this.amber);
    ib.build(I);
    // three British warships (hull, gun stripe, masts, sails, Union flag)
    const hullM = lam("hull", () => ({ map: hullTex() })), sail = lam("sail", () => ({ color: "#f4efe0", side: THREE.DoubleSide }));
    for (let k = 0; k < 3; k++) {
      const g = new THREE.Group(), sb2 = new Batch(), L = 34, W = 8;
      sb2.add(boxGeo(V(-L / 2, -1.5, -W / 2), V(L / 2, 3.2, W / 2), 0), hullM);
      sb2.add(new THREE.ConeGeometry(W / 2, 7, 4).rotateY(Math.PI / 4).scale(1, 1, 1).rotateZ(-Math.PI / 2).translate(L / 2 + 3.4, 0.9, 0), col("#26262c"));
      bx(sb2, col("#8a6a40"), -L / 2, 3.2, -W / 2 + 0.2, L / 2, 3.5, W / 2 - 0.2);
      for (const [mx, mh] of [[-9, 26], [1, 30], [10, 24]] as const) {
        sb2.add(new THREE.CylinderGeometry(0.35, 0.45, mh, 8).translate(mx, 3.5 + mh / 2, 0), darkWood);
        for (let j = 0; j < 3; j++) { const w2 = 12 - j * 3, y0 = 8 + j * 7; sb2.add(new THREE.PlaneGeometry(w2, 6).rotateY(Math.PI / 2).translate(mx + 0.6, y0, 0), sail); }
      }
      sb2.build(g);
      const fl = mesh(new THREE.PlaneGeometry(4, 2.5).translate(2, 0, 0), flagUK, g, false); fl.position.set(-L / 2, 12, 0); fl.rotation.y = Math.PI;
      const x = -26 + k * 26, z = 78 + k * 14; g.position.set(x, WATER_Y, z); g.rotation.y = 0.12 * (k - 1); I.add(g); this.ships.push({ g, x, z });
    }
    I.position.set(...ISLAND); R.add(I);

    // ---- the Kaiser's hall ----
    const Hg = this.hall, hb = new Batch();
    const gp = lam("goldPanel", () => ({ map: goldPanel() }));
    bx(hb, lam("hallFloor", () => ({ map: planksHD() })), -7, -0.2, -8, 7, 0, 6, 2);
    const cp = carpetTex(); bx(hb, lam("redCarpet", () => ({ map: cp })), -1.4, 0, -8, 1.4, 0.02, 4.5);
    bx(hb, gp, -7.2, 0, -8, -7, 7, 6, 2); bx(hb, gp, 7, 0, -8, 7.2, 7, 6, 2); bx(hb, gp, -7, 0, 6, 7, 7, 6.2, 2); bx(hb, gp, -7, 0, -8.2, 7, 7, -8, 2);
    bx(hb, col("#f0e4c4"), -7, 7, -8, 7, 7.3, 6);
    for (const x of [-4.5, 4.5]) for (const z of [-5, -1, 3]) { hb.add(new THREE.CylinderGeometry(0.4, 0.45, 7, 14).translate(x, 3.5, z), col("#f2ead8")); bx(hb, col("#c8a04a"), x - 0.55, 6.6, z - 0.55, x + 0.55, 7, z + 0.55); }
    bx(hb, col("#9a2a2e"), -1.0, 0, 4.4, 1.0, 1.0, 5.6); bx(hb, col("#c8a04a"), -1.1, 1.0, 5.2, 1.1, 3.4, 5.7); bx(hb, col("#9a2a2e"), -0.9, 1.1, 5.15, 0.9, 3.1, 5.2); // throne
    bx(hb, wood, -2.6, 0.82, -0.2, -1.2, 0.92, 0.8); for (const [dx, dz] of [[-2.5, -0.1], [-1.3, -0.1], [-2.5, 0.7], [-1.3, 0.7]]) bx(hb, darkWood, dx - 0.05, 0, dz - 0.05, dx + 0.05, 0.82, dz + 0.05);
    hb.build(Hg);
    for (const x of [-3, 3]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.4).rotateY(Math.PI).translate(x, 3.6, 5.98), glowM(1.9, 1.75, 1.4)); w.layers.set(NOINK); Hg.add(w); }
    for (const x of [-2.5, 2.5]) for (const z of [-4, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), glowM(6, 4, 1.8)); l.position.set(x, 5.8, z); l.layers.set(NOINK); Hg.add(l); this.hallGlow.push(l); }
    Hg.position.set(...HALL); R.add(Hg);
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

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light], K = LOOK[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.05; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const explain = id === 13 || id === 14;
    const inside = s.set === "hall";
    // ---- light ----
    const sunDir = this.shotSun(id, s);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 9, 8, 90);
    if (inside) Rr = 10;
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
    if (inside) { TONE.uShadeCol.value.set(0.46, 0.34, 0.26); TONE.uShadeLift.value.set(0.07, 0.05, 0.03); }
    // ---- sky ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((hx, i) => untone(hx, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    if (s.set === "island") { this.fog.near = 60; this.fog.far = 520; }
    if (explain) { this.fog.near = 3; this.fog.far = 26; this.fog.color.setRGB(0.05, 0.05, 0.09); }
    if (inside) { this.fog.near = 30; this.fog.far = 200; }
    scene.fog = this.fog; scene.background = null;
    const dm = this.disc.material as THREE.SpriteMaterial;
    this.disc.visible = s.light === "golden" && !inside;
    if (this.disc.visible) {
      const dir = this.v.copy(sunDir).setY(0.08).normalize();
      dm.color.setRGB(6.0, 4.4, 2.4);
      this.disc.position.copy(cam.position).addScaledVector(dir, 900); this.disc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.6)));
    }
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = !inside && !explain; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.island.visible = s.set === "island"; this.hall.visible = inside;
    this.amber.visible = explain; this.amberPost.visible = explain;
    this.flags.forEach((m, i) => { m.rotation.y = 0.25 * Math.sin(t * 2.2 + i) - 0.3; });
    for (const [i, g] of this.hallGlow.entries()) (g.material as THREE.MeshBasicMaterial).color.setRGB(6.0 + 0.4 * Math.sin(t * 5 + i * 1.7), 4.0, 1.8);
    const wm = (this.water.material as THREE.MeshLambertMaterial).map; if (wm) wm.offset.set(t * 0.004, -t * 0.006);
    // the warships sail in on "warships" and stay; before that they are far off to the west
    const sail = id < 7 ? 0 : id === 7 ? Math.min(1, Math.max(0, (t - (T_WARSHIPS - 1.6)) / 2.2)) : 1;
    this.ships.forEach((sh, k) => { const off = (1 - sail) * (90 + 20 * k); sh.g.position.set(sh.x - off, WATER_Y + 0.15 * Math.sin(t * 1.3 + k), sh.z); sh.g.visible = id !== 1 || true; });
    // the cannons roll in on "cannons"
    const roll = id < 8 ? 0 : id === 8 ? Math.min(1, Math.max(0, (t - (T_CANNONS - 0.5)) / 0.7)) : 1;
    this.cannons.forEach((c, k) => { c.g.position.x = c.x + (1 - roll) * (9 + 2 * k); c.g.visible = roll > 0; });
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, hgt, kk] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, hgt, kk, p.draw);
      a.mesh.visible = true; a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft); e2.mesh.visible = true; e2.mesh.position.set(p.x, p.y, p.z);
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
