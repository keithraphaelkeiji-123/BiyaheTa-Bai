// "The Horse Flu and the Great Boston Fire" (built from the Great Stink engine) as one three.js scene: sky, a London street (brick terraces, slate roofs, chimneys, the iron
// water pump, the newsboy's crate, the amber lamp of the explanation), the river set (the Thames, Parliament's
// river front with its terrace and two towers, the window with the curtains, the south wall with the sewer outfalls,
// warehouses, a bridge), the Commons chamber (green benches, curtained windows, the Speaker's chair, the table) and
// the new brick sewer tunnel. update(id, f, camera) is a pure function of id + f.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri, Kit } from "./build";
import { ctex, cloudHD, cobbleHD, planksHD, facadeHD, roofHD, stoneHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage } from "./cast";
import { PARADE, FPS, SHOTS, STREET_W, FIREHOUSE, STABLE, T_ENGINES, camAt, ShotDef } from "./story";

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
const panelTex = (key: string, base: string) => ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 64) { g.fillStyle = "rgba(0,0,0,0.18)"; g.fillRect(x, 0, 4, 512); g.fillStyle = "rgba(255,255,255,0.08)"; g.fillRect(x + 8, 0, 6, 512); }
  for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(40,20,10,0.06)"; g.fillRect(r() * 512, r() * 512, 2, 40 + r() * 80); }
});
/** one 6 m bay of Parliament's river front, 18 m tall: honey stone, buttress strips, three tiers of pointed windows */
const bayTex = () => ctex("parlBay", 384, 1152, (g, r) => {
  g.fillStyle = "#dcc391"; g.fillRect(0, 0, 384, 1152);
  for (let y = 0; y < 1152; y += 24) { g.fillStyle = "rgba(120,90,50,0.10)"; g.fillRect(0, y, 384, 2); }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "255,240,210" : "110,80,40"},0.07)`; g.beginPath(); g.ellipse(r() * 384, r() * 1152, 20 + r() * 40, 10 + r() * 30, 0, 0, 7); g.fill(); }
  for (const x of [0, 352]) { g.fillStyle = "#c9ad78"; g.fillRect(x, 0, 32, 1152); g.fillStyle = "rgba(90,60,30,0.35)"; g.fillRect(x + (x ? 0 : 28), 0, 4, 1152); }
  g.fillStyle = "#c2a571"; for (const y of [380, 760]) g.fillRect(0, y, 384, 22); // string courses
  const win = (cx: number, y0: number, w: number, hgt: number) => {
    g.fillStyle = "#e8d4a6"; g.beginPath(); g.moveTo(cx - w / 2 - 8, y0 + hgt); g.lineTo(cx - w / 2 - 8, y0 + w / 2); g.quadraticCurveTo(cx - w / 2 - 8, y0 - 14, cx, y0 - 26); g.quadraticCurveTo(cx + w / 2 + 8, y0 - 14, cx + w / 2 + 8, y0 + w / 2); g.lineTo(cx + w / 2 + 8, y0 + hgt); g.fill();
    const gr = g.createLinearGradient(0, y0, 0, y0 + hgt); gr.addColorStop(0, "#4a5a86"); gr.addColorStop(1, "#2c3558");
    g.fillStyle = gr; g.beginPath(); g.moveTo(cx - w / 2, y0 + hgt); g.lineTo(cx - w / 2, y0 + w / 2); g.quadraticCurveTo(cx - w / 2, y0, cx, y0 - 14); g.quadraticCurveTo(cx + w / 2, y0, cx + w / 2, y0 + w / 2); g.lineTo(cx + w / 2, y0 + hgt); g.fill();
    g.fillStyle = "#e8d4a6"; g.fillRect(cx - 2, y0, 4, hgt); g.fillRect(cx - w / 2, y0 + hgt * 0.5, w, 4);
    g.strokeStyle = "rgba(70,50,30,0.6)"; g.lineWidth = 2; g.strokeRect(cx - w / 2, y0 + w / 2, w, hgt - w / 2);
  };
  for (const [y0, hgt] of [[120, 220], [480, 240], [860, 230]] as const) { win(120, y0, 70, hgt); win(264, y0, 70, hgt); }
  g.fillStyle = "#c9ad78"; for (let x = 8; x < 384; x += 48) g.fillRect(x, 0, 28, 46); // battlement
});
const clockTex = () => ctex("clockFace", 512, 512, (g) => {
  g.fillStyle = "#c9a24a"; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "#f4ecd6"; g.beginPath(); g.arc(256, 256, 210, 0, 7); g.fill();
  g.strokeStyle = "#2a2a30"; g.lineWidth = 12; g.beginPath(); g.arc(256, 256, 210, 0, 7); g.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.lineWidth = 10; g.beginPath(); g.moveTo(256 + 170 * Math.cos(a), 256 + 170 * Math.sin(a)); g.lineTo(256 + 195 * Math.cos(a), 256 + 195 * Math.sin(a)); g.stroke(); }
  g.lineCap = "round"; g.lineWidth = 16; g.beginPath(); g.moveTo(256, 256); g.lineTo(256, 130); g.stroke(); g.lineWidth = 12; g.beginPath(); g.moveTo(256, 256); g.lineTo(350, 300); g.stroke();
});
const thamesTex = (key: string, base: string, streak: string) => ctex(key, 1024, 1024, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${streak},${0.08 + r() * 0.12})`; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 30 + r() * 120, 3 + r() * 6, (r() - 0.5) * 0.3, 0, 7); g.fill(); }
  for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,255,255,${0.05 + r() * 0.1})`; g.fillRect(r() * 1024, r() * 1024, 20 + r() * 50, 2); }
});
const curtainTex = (key: string, c0: string, c1: string) => ctex(key, 256, 512, (g) => {
  for (let x = 0; x < 256; x += 32) { const gr = g.createLinearGradient(x, 0, x + 32, 0); gr.addColorStop(0, c1); gr.addColorStop(0.5, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.fillRect(x, 0, 32, 512); }
  g.fillStyle = "#d8b04a"; g.fillRect(0, 0, 256, 18);
});
const benchTex = () => ctex("greenLeather", 256, 256, (g, r) => {
  g.fillStyle = "#3f7a4a"; g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) for (let y = 0; y < 256; y += 32) { g.fillStyle = "rgba(0,0,0,0.25)"; g.beginPath(); g.arc(x + 16, y + 16, 3, 0, 7); g.fill(); }
  for (let i = 0; i < 30; i++) { g.fillStyle = "rgba(255,255,255,0.05)"; g.fillRect(r() * 256, r() * 256, 30, 3); }
});
const tunnelTex = () => stoneHD("tunBrick", ["#a85a3a", "#9a4e34", "#b4653f", "#8f4a30"], "#6a4a3a");

/** a steam fire engine: red chassis, brass boiler + stack at the back, four wheels, a hose reel; drag rope in front (+x) */
const engine = () => {
  const g = new THREE.Group(), b = new Batch();
  bx(b, col("#c8323a"), -1.4, 0.55, -0.55, 1.2, 0.85, 0.55);
  b.add(new THREE.CylinderGeometry(0.42, 0.46, 1.3, 16).translate(-0.9, 1.5, 0), lam("brass", () => ({ color: "#d8b04a" })));
  b.add(new THREE.CylinderGeometry(0.14, 0.18, 1.0, 10).translate(-0.9, 2.65, 0), col("#2a2a30"));
  b.add(new THREE.CylinderGeometry(0.26, 0.2, 0.2, 10).translate(-0.9, 3.2, 0), col("#2a2a30"));
  b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.8, 12).rotateX(Math.PI / 2).translate(0.5, 1.15, 0), col("#3a3a40"));
  bx(b, col("#8a6a40"), 0.6, 0.85, -0.3, 1.2, 1.1, 0.3);
  for (const [x, r2] of [[-1.0, 0.55], [0.8, 0.42]] as const) for (const z of [-0.65, 0.65]) b.add(new THREE.CylinderGeometry(r2, r2, 0.08, 16).rotateX(Math.PI / 2).translate(x, r2, z), col("#c8323a"));
  b.add(new THREE.CylinderGeometry(0.03, 0.03, 4.0, 6).rotateZ(Math.PI / 2).translate(3.2, 0.9, -0.25), col("#d8c8a0")); // drag ropes
  b.add(new THREE.CylinderGeometry(0.03, 0.03, 4.0, 6).rotateZ(Math.PI / 2).translate(3.2, 0.9, 0.25), col("#d8c8a0"));
  b.build(g); g.visible = false; return g;
};
const horsecar = () => {
  const g = new THREE.Group(), b = new Batch();
  bx(b, col("#d8a840"), -1.7, 0.5, -0.9, 1.7, 2.4, 0.9, 0); bx(b, col("#3a5a3a"), -2.35, 2.4, -1.0, 2.35, 2.6, 1.0, 0);
  bx(b, col("#7a4a2a"), -2.3, 0.5, -0.8, 2.3, 0.62, 0.8, 0); // open platforms for the driver and conductor
  for (const x of [-2.25, 2.25]) for (const z of [-0.8, 0.8]) bx(b, col("#2a2a36"), x - 0.03, 0.62, z - 0.03, x + 0.03, 2.4, z + 0.03);
  bx(b, col("#a8323a"), -1.72, 0.72, -0.94, 1.72, 1.08, 0.94, 0); // the red belt
  for (let i = 0; i < 5; i++) for (const z of [-0.92, 0.92]) bx(b, col("#9ac8dc"), -1.55 + i * 0.66, 1.3, z - 0.03, -1.1 + i * 0.66, 2.1, z + 0.03);
  for (const x of [-1.71, 1.71]) bx(b, col("#9ac8dc"), x - 0.03, 1.3, 0.2, x + 0.03, 2.1, 0.7);
  for (const x of [-1.3, 1.3]) for (const z of [-0.75, 0.75]) b.add(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 14).rotateX(Math.PI / 2).translate(x, 0.35, z), col("#3a3a40"));
  b.build(g); g.visible = false; return g;
};
const wagon = () => {
  const g = new THREE.Group(), b = new Batch();
  bx(b, col("#7a5030"), -1.2, 0.6, -0.7, 1.2, 1.0, 0.7);
  for (let i = 0; i < 4; i++) bx(b, col("#b8864a"), -1.0 + (i % 2) * 0.9, 1.0 + Math.floor(i / 2) * 0.45, -0.4, -0.2 + (i % 2) * 0.9, 1.4 + Math.floor(i / 2) * 0.45, 0.4);
  for (const x of [-0.8, 0.8]) for (const z of [-0.75, 0.75]) b.add(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 14).rotateX(Math.PI / 2).translate(x, 0.45, z), col("#5a3a22"));
  b.build(g); g.visible = false; return g;
};

// terrace palette: London stock brick, sooty render
const SHUT = ["#2f4f3f", "#1f2f4a", "#4a2a2a"];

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
  private street = new THREE.Group(); private firehouse = new THREE.Group(); private stable = new THREE.Group();
  private facades: THREE.MeshLambertMaterial[] = []; private engines: THREE.Group[] = []; private horsecar: THREE.Group; private wagon: THREE.Group; private ruin = new THREE.Group();
  private lanterns: THREE.Mesh[] = []; private amber: THREE.Mesh; private amberPost = new THREE.Group();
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

    // ---- the street ----
    const S = this.street, sb = new Batch();
    const cob = cobbleHD(); cob.wrapS = cob.wrapT = THREE.RepeatWrapping;
    const cobM = lam("cobbleHD", () => ({ map: cob }));
    sb.add(quad(V(-70, 0, STREET_W + 0.2), V(90, 0, STREET_W + 0.2), V(90, 0, -STREET_W - 0.2), V(-70, 0, -STREET_W - 0.2), 56, 4), cobM);
    bx(sb, col("#8a8478"), -400, -0.08, -400, 400, -0.04, 400);
    let k = 0;
    for (const side of [-1, 1]) for (let x = -46; x < 80; k++) {
      const w = 6.0 + (k % 3) * 1.2, ht = 9.0 + (k % 4) * 1.8, d = 11, rh = w * 0.45;
      const z0 = side * STREET_W, z1 = side * (STREET_W + d), x0 = x, x1 = x + w, xm = (x0 + x1) / 2;
      const front = lam(`sf${k}`, () => ({ map: facadeHD(`sf${k}`, w, ht, { wall: "#c9b49a", shutter: SHUT[k % 3], door: true, brick: true }) }));
      this.facades.push(front as THREE.MeshLambertMaterial);
      const sideM = col(["#9a6a50", "#8a5a46", "#a8745a"][k % 3]);
      if (side > 0) sb.add(quad(V(x1, 0, z0), V(x0, 0, z0), V(x0, ht, z0), V(x1, ht, z0)), front);
      else sb.add(quad(V(x0, 0, z0), V(x1, 0, z0), V(x1, ht, z0), V(x0, ht, z0)), front);
      bx(sb, sideM, x0, 0, Math.min(z0, z1) + (side > 0 ? 0.01 : 0), x1, ht, Math.max(z0, z1) - (side < 0 ? 0.01 : 0));
      // a parapet and a slate roof running along the street (ridge along x), chimney stacks with pots
      bx(sb, col("#d8cbb4"), x0, ht, side > 0 ? z0 : z0 - 0.15, x1, ht + 0.25, side > 0 ? z0 + 0.15 : z0);
      const zz0 = Math.min(z0, z1), zz1 = Math.max(z0, z1), zm = (zz0 + zz1) / 2;
      const rm = lam("slate", () => ({ map: roofHD("#5a6070", true), side: THREE.DoubleSide }));
      sb.add(quad(V(x0, ht, zz0), V(x1, ht, zz0), V(x1, ht + rh, zm), V(x0, ht + rh, zm), w / 3, 2), rm);
      sb.add(quad(V(x1, ht, zz1), V(x0, ht, zz1), V(x0, ht + rh, zm), V(x1, ht + rh, zm), w / 3, 2), rm);
      sb.add(tri(V(x0, ht, zz0), V(x0, ht + rh, zm), V(x0, ht, zz1)), sideM); sb.add(tri(V(x1, ht, zz1), V(x1, ht + rh, zm), V(x1, ht, zz0)), sideM);
      const cxm = x1 - 0.7;
      bx(sb, sideM, cxm - 0.5, ht + rh - 0.6, zm - 0.9, cxm + 0.5, ht + rh + 1.3, zm + 0.9);
      for (const dz of [-0.5, 0, 0.5]) sb.add(new THREE.CylinderGeometry(0.11, 0.13, 0.45, 8).translate(cxm, ht + rh + 1.52, zm + dz), col("#b8603a"));
      if (k % 2 === 0) {
        const lz = z0 - side * 0.35;
        bx(sb, col("#2f2a2a"), xm + 1.2 - 0.05, 2.9, lz - 0.05, xm + 1.2 + 0.05, 3.25, lz + 0.05);
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), glowM(4, 2.4, 0.9)); b.position.set(xm + 1.2, 3.0, lz); b.layers.set(NOINK); S.add(b); this.lanterns.push(b);
      }
      x += w + 0.02;
    }
    // horsecar rails down the middle of the street
    for (const z of [-0.75, 0.75]) bx(sb, col("#5a5a60"), -70, 0.0, z - 0.04, 90, 0.04, z + 0.04);
    const ab = new Batch();
    bx(ab, col("#2a2a30"), -0.07, 0, -0.07, 0.07, 3.3, 0.07); bx(ab, col("#2a2a30"), -0.07, 3.2, -0.07, 0.6, 3.3, 0.07);
    ab.build(this.amberPost); this.amberPost.position.set(0.9, 0, -1.3); S.add(this.amberPost);
    this.amber = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), glowM(7, 3.6, 1.0)); this.amber.position.set(1.5, 3.0, -1.3); this.amber.layers.set(NOINK); S.add(this.amber);
    sb.build(S);
    R.add(S);

    // ---- the burned district (shot 10): the same street, but only broken walls and chimneys are left ----
    { const Rg = this.ruin, rb = new Batch(), h2 = (i: number, n: number) => { const q2 = Math.sin(i * 127.1 + n * 311.7) * 43758.5; return q2 - Math.floor(q2); };
      rb.add(quad(V(-70, 0, STREET_W - 0.4), V(90, 0, STREET_W - 0.4), V(90, 0, -STREET_W - 4), V(-70, 0, -STREET_W - 4), 56, 4), cobM);
      bx(rb, col("#6a5c54"), -300, -0.08, -60, 300, -0.04, 300);
      for (const z of [-0.75, 0.75]) bx(rb, col("#5a5a60"), -70, 0.0, z - 0.04, 90, 0.04, z + 0.04);
      const mats = ["#8a5a4a", "#6e463c", "#54403c"].map((c, i) => lam(`ruin${i}`, () => ({ map: stoneHD(`ruinHD${i}`, [c, "#5e3c34", "#7a5042", "#4a322e"], "#3a2a28") })));
      for (let r = 0; r < 5; r++) { const z = STREET_W + 0.2 + r * 5.5;
        for (let i = 0, x = -34 - r * 6; x < 38 + r * 6; i++) { const w = 0.9 + 1.0 * h2(i, r), gap = h2(i, r + 9) < 0.24, ht = gap ? 0.4 : 0.9 + (3.2 + r * 0.9) * h2(i, r + 20) ** 1.6;
          bx(rb, mats[(i + r) % 3], x, 0, z, x + w, ht, z + 0.5, 3);
          if (h2(i, r + 30) > 0.86) { bx(rb, mats[0], x + 0.1, 0, z + 1.2, x + 1.1, 5.2 + 3 * h2(i, r + 40), z + 2.1, 3); }
          x += w; } }
      rb.build(Rg); R.add(Rg); }

    // ---- vehicles: the steam fire engines, the horsecar, the delivery wagon ----
    for (let k = 0; k < 2; k++) { const g = engine(); R.add(g); this.engines.push(g); }
    this.horsecar = horsecar(); R.add(this.horsecar);
    this.wagon = wagon(); R.add(this.wagon);

    // ---- the firehouse ----
    const Fg = this.firehouse, fb = new Batch();
    const brickM = lam("fhBrick", () => ({ map: stoneHD("fhBrickHD", ["#9a5a40", "#8a4e38", "#a4644a", "#7e4634"], "#6a4a3a") }));
    bx(fb, lam("fhFloor", () => ({ map: planksHD() })), -7, -0.2, -9, 7, 0, 6, 2);
    bx(fb, brickM, -7.2, 0, -9, -7, 6, 6, 3); bx(fb, brickM, 7, 0, -9, 7.2, 6, 6, 3); bx(fb, brickM, -7, 0, 6, 7, 6, 6.2, 3); bx(fb, brickM, -7, 0, -9.2, 7, 6, -9, 3);
    bx(fb, col("#4a2e1a"), -7, 6, -9, 7, 6.3, 6); for (let z = -8; z <= 5; z += 2.6) bx(fb, col("#5a3a22"), -7, 5.6, z - 0.15, 7, 6, z + 0.15);
    bx(fb, col("#8a2a2a"), -3.2, 0, 5.9, -0.2, 4.6, 6.0); bx(fb, col("#8a2a2a"), 0.2, 0, 5.9, 3.2, 4.6, 6.0); // big red doors
    fb.add(new THREE.CylinderGeometry(0.05, 0.05, 6, 8).translate(5.4, 3, 3.6), col("#d8b04a")); // the brass pole
    bx(fb, col("#3a2a1a"), -6.8, 1.2, 2.0, -6.9, 3.2, 4.0); // a board for the plan
    for (let i = 0; i < 6; i++) bx(fb, col("#2a2a2a"), -6.9, 2.6, -6 + i * 0.6, -6.85, 2.8, -5.9 + i * 0.6); // hooks + helmets
    fb.build(Fg);
    for (const x of [-4, 4]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), glowM(6, 3.8, 1.6)); l.position.set(x, 5.2, 0); l.layers.set(NOINK); Fg.add(l); }
    Fg.position.set(...FIREHOUSE); R.add(Fg);

    // ---- the stable ----
    const Sg = this.stable, gb = new Batch();
    const boards = lam("stableBoards", () => ({ map: planksHD() }));
    bx(gb, lam("straw", () => ({ color: "#d8b86a" })), -7, -0.2, -8, 7, 0, 6, 2);
    bx(gb, boards, -7.2, 0, -8, -7, 5, 6, 2); bx(gb, boards, 7, 0, -8, 7.2, 5, 6, 2); bx(gb, boards, -7, 0, 6, 7, 5, 6.2, 2); bx(gb, boards, -7, 0, -8.2, 7, 5, -8, 2);
    bx(gb, col("#5a3a22"), -7, 5, -8, 7, 5.3, 6);
    for (let i = 0; i < 4; i++) { const x = -4.5 + i * 3; bx(gb, col("#7a5030"), x - 0.06, 0, 1.0, x + 0.06, 1.6, 4.5); bx(gb, col("#7a5030"), x - 0.06, 1.2, 1.0, x + 0.06, 1.3, 4.5); } // stall dividers
    for (let i = 0; i < 3; i++) gb.add(new THREE.SphereGeometry(0.7, 8, 6).scale(1.2, 0.5, 1).translate(-3 + i * 3, 0.15, 4.4), lam("hay", () => ({ color: "#e0c070" })));
    gb.build(Sg);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2).rotateY(Math.PI).translate(-3.0, 3.5, 5.98), glowM(0.55, 0.95, 1.5)); win.layers.set(NOINK); Sg.add(win);
    const lan = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glowM(6, 3.8, 1.6)); lan.position.set(2.0, 3.2, 1.0); lan.layers.set(NOINK); Sg.add(lan);
    Sg.position.set(...STABLE); R.add(Sg);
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
    const explain = id === 11 || id === 12;
    const inside = s.set === "firehouse" || s.set === "stable";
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
    if (inside) { TONE.uShadeCol.value.set(0.5, 0.36, 0.26); TONE.uShadeLift.value.set(0.07, 0.05, 0.03); }
    if (s.fire) { const fl = 1 + 0.08 * Math.sin(t * 13) + 0.05 * Math.sin(t * 29); TONE.uLitCol.value.set(1.25 * fl, 0.72 * fl, 0.42 * fl); TONE.uShadeCol.value.set(0.5, 0.26, 0.22); TONE.uShadeLift.value.set(0.12, 0.05, 0.03); CHAR.uCharTint.value.set(1.15, 0.8, 0.62); }
    // ---- sky ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((hx, i) => untone(hx, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    if (s.fire) { this.fog.color.setRGB(0.32, 0.12, 0.06); this.fog.near = 10; this.fog.far = 90; }
    if (s.ruin) { this.fog.color.setRGB(0.55, 0.52, 0.5); this.fog.near = 10; this.fog.far = 120; }
    if (s.light === "night" && !explain) { this.fog.near = 20; this.fog.far = 140; }
    if (explain) { this.fog.near = 3; this.fog.far = 26; this.fog.color.setRGB(0.05, 0.05, 0.09); }
    if (inside) { this.fog.near = 30; this.fog.far = 200; }
    scene.fog = this.fog; scene.background = null;
    const nightOut = !inside && (s.light as string) === "night";
    const storm = 0;
    // toon light: flat tones from one side, people always bright
    TONE.uFlat.value = 1; TONE.uBounce.value.set(0, 0, 0); CHAR.uGrad.value = 0; CHAR.uBodyGrad.value = 0; CHAR.uCharShade.value = 1; CHAR.uSideTint.value.set(1, 1, 1); CHAR.uCharTint.value.lerp(new THREE.Vector3(1, 1, 1), nightOut ? 0.55 : 0.8); CARD_K.uGain.value = nightOut ? 1.0 : 1.08;
    if (s.light === "day" && !inside && !storm) { TONE.uLitCol.value.set(1.16, 1.13, 1.08); TONE.uShadeCol.value.set(0.34, 0.33, 0.47); TONE.uShadeLift.value.set(0.04, 0.045, 0.1); } else if (inside && (s.light === "day" || s.light === "lamp") && !(s as { pit?: boolean }).pit) { TONE.uLitCol.value.set(1.13, 1.02, 0.9); TONE.uShadeCol.value.set(0.84, 0.72, 0.7); TONE.uShadeLift.value.set(0.05, 0.04, 0.04); }
    const dm = this.disc.material as THREE.SpriteMaterial;
    this.disc.visible = s.set === "street" && s.light === "golden";
    if (this.disc.visible) {
      const dir = new THREE.Vector3().copy(sunDir).setY(0.08).normalize(); dm.color.setRGB(6.0, 4.4, 2.4);
      this.disc.position.copy(cam.position).addScaledVector(dir, 900); this.disc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.6)));
    }
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = s.set === "street" && !explain && !s.fire; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.street.visible = s.set === "street" && !s.ruin; this.ruin.visible = !!s.ruin; this.amberPost.position.set(id === 12 ? -2.6 : 0.9, 0, id === 12 ? -4.4 : -1.3); this.amber.position.set(this.amberPost.position.x + 0.6, 3.0, this.amberPost.position.z); this.firehouse.visible = s.set === "firehouse"; this.stable.visible = s.set === "stable";
    for (const m of this.lanterns) m.visible = s.light === "night" && !explain && !s.fire;
    this.amber.visible = explain; this.amberPost.visible = explain;
    for (const m of this.facades) m.color.setRGB(s.ruin ? 0.2 : 1, s.ruin ? 0.19 : 1, s.ruin ? 0.19 : 1);
    // vehicles per shot
    const [e0, e1] = this.engines; e0.visible = e1.visible = false; this.horsecar.visible = false; this.wagon.visible = false;
    const vis = (g: THREE.Group, x: number, y: number, z: number, yaw = 0) => { g.visible = true; g.position.set(x, y, z); g.rotation.set(0, yaw, 0); };
    if (id === 2) { const x = PARADE(t); vis(this.horsecar, x, 0, 0.75, 0); vis(this.wagon, x + 10, 0, 0.75, 0); vis(e0, x + 20, 0, 0.75, Math.PI); }
    if (id === 4) { vis(this.horsecar, 0.4, 0, 0.75, 0); vis(this.wagon, 5.6, 0, 0.75, 0); }
    if (id === 5) vis(e0, FIREHOUSE[0] + 2.2, 0, FIREHOUSE[2] + 3.9, -Math.PI / 2);
    if (id === 7) { const x = -14 + 5 * ((t - 31.0) / 5.0) * 0.75; vis(e0, x - 2.4, 0, 0.5, 0); }
    if (id === 8) vis(e0, 0.4, 0, 1.6, 0);
    if (id === 9) { const x = 24 + 1.05 * (t - 40.17); vis(e1, x - 2.4, 0, 0.5, 0); }
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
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
