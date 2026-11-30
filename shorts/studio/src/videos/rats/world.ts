// "The Great Hanoi Rat Hunt" (adapted from the Great Stink engine) as one three.js scene: sky, a London street (brick terraces, slate roofs, chimneys, the iron
// water pump, the newsboy's crate, the amber lamp of the explanation), the river set (the Thames, Parliament's
// river front with its terrace and two towers, the window with the curtains, the south wall with the sewer outfalls,
// warehouses, a bridge), the Commons chamber (green benches, curtained windows, the Speaker's chair, the table) and
// the new brick sewer tunnel. update(id, f, camera) is a pure function of id + f.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri, Kit } from "./build";
import { ctex, cloudHD, cobbleHD, planksHD, facadeHD, roofHD, stoneHD, grassHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage } from "./cast";
import { FPS, SHOTS, STREET_W, GRATE, OFFICE, TUNNEL, VILLAGE, TUN_R, TUN_Y, camAt, ShotDef } from "./story";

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
  private street = new THREE.Group(); private village = new THREE.Group(); private office = new THREE.Group(); private tunnel = new THREE.Group();
  private lanterns: THREE.Mesh[] = []; private amber: THREE.Mesh; private amberPost = new THREE.Group();
  private tunGlow: THREE.Mesh[] = []; private fan: THREE.Mesh[] = [];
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

    // ---- the street: colonial Hanoi ----
    const S = this.street, sb = new Batch();
    const cob = cobbleHD(); cob.wrapS = cob.wrapT = THREE.RepeatWrapping;
    const cobM = lam("cobbleHD", () => ({ map: cob }));
    sb.add(quad(V(-70, 0, STREET_W + 0.2), V(90, 0, STREET_W + 0.2), V(90, 0, -STREET_W - 0.2), V(-70, 0, -STREET_W - 0.2), 56, 4), cobM);
    bx(sb, col("#8a8478"), -400, -0.08, -400, 400, -0.04, 400);
    const WALL = ["#e8c878", "#f0d898", "#e4b870", "#f2e0b0"], GREEN = ["#3a6a4a", "#2f5a5a", "#4a7a4a"];
    let k = 0;
    for (const side of [-1, 1]) for (let x = -46; x < 80; k++) {
      const w = 6.0 + (k % 3) * 1.2, ht = 7.5 + (k % 4) * 1.4, d = 11, rh = w * 0.32;
      const z0 = side * STREET_W, z1 = side * (STREET_W + d), x0 = x, x1 = x + w;
      const front = lam(`hf${k}`, () => ({ map: facadeHD(`hf${k}`, w, ht, { wall: WALL[k % 4], shutter: GREEN[k % 3], door: true }) }));
      const sideM = col(["#d8b868", "#e0c480", "#caa060"][k % 3]);
      if (side > 0) sb.add(quad(V(x1, 0, z0), V(x0, 0, z0), V(x0, ht, z0), V(x1, ht, z0)), front);
      else sb.add(quad(V(x0, 0, z0), V(x1, 0, z0), V(x1, ht, z0), V(x0, ht, z0)), front);
      bx(sb, sideM, x0, 0, Math.min(z0, z1) + (side > 0 ? 0.01 : 0), x1, ht, Math.max(z0, z1) - (side < 0 ? 0.01 : 0));
      bx(sb, col("#f4ead0"), x0, ht, side > 0 ? z0 : z0 - 0.3, x1, ht + 0.35, side > 0 ? z0 + 0.3 : z0); // cornice
      const zz0 = Math.min(z0, z1), zz1 = Math.max(z0, z1), zm = (zz0 + zz1) / 2;
      const rm = lam("terracotta", () => ({ map: roofHD("#b8603a", false), side: THREE.DoubleSide }));
      sb.add(quad(V(x0, ht, zz0), V(x1, ht, zz0), V(x1, ht + rh, zm), V(x0, ht + rh, zm), w / 3, 2), rm);
      sb.add(quad(V(x1, ht, zz1), V(x0, ht, zz1), V(x0, ht + rh, zm), V(x1, ht + rh, zm), w / 3, 2), rm);
      sb.add(tri(V(x0, ht, zz0), V(x0, ht + rh, zm), V(x0, ht, zz1)), sideM); sb.add(tri(V(x1, ht, zz1), V(x1, ht + rh, zm), V(x1, ht, zz0)), sideM);
      // a balcony on every other house
      if (k % 2 === 0) { const bz = side * (STREET_W - 0.7); bx(sb, col("#f4ead0"), x0 + 1, 3.4, Math.min(bz, z0), x1 - 1, 3.55, Math.max(bz, z0)); for (let bx2 = x0 + 1.1; bx2 < x1 - 1; bx2 += 0.3) bx(sb, col("#2a3a2a"), bx2 - 0.02, 3.55, bz - 0.02, bx2 + 0.02, 4.4, bz + 0.02); bx(sb, col("#2a3a2a"), x0 + 1, 4.36, bz - 0.03, x1 - 1, 4.42, bz + 0.03); }
      if (k % 2 === 1) {
        const lz = z0 - side * 0.35, xm = (x0 + x1) / 2;
        bx(sb, col("#2f2a2a"), xm - 0.05, 2.9, lz - 0.05, xm + 0.05, 3.25, lz + 0.05);
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), glowM(4, 2.4, 0.9)); b.position.set(xm, 3.0, lz); b.layers.set(NOINK); S.add(b); this.lanterns.push(b);
      }
      x += w + 0.02;
    }
    // shade trees along the pavement
    for (let x = -40; x < 70; x += 9) for (const side of [-1, 1]) {
      const z = side * (STREET_W - 0.9);
      sb.add(new THREE.CylinderGeometry(0.16, 0.22, 3.0, 7).translate(x, 1.5, z), col("#6a4a2e"));
      sb.add(new THREE.SphereGeometry(1.5, 9, 7).scale(1.2, 0.8, 1.2).translate(x, 3.6, z), col("#4f8a3a"));
    }
    // the sewer grate in the street
    bx(sb, col("#2a2a30"), GRATE[0] - 0.55, 0.0, GRATE[2] - 0.35, GRATE[0] + 0.55, 0.03, GRATE[2] + 0.35);
    for (let i = 0; i < 7; i++) bx(sb, col("#4a4a52"), GRATE[0] - 0.5 + i * 0.165, 0.03, GRATE[2] - 0.32, GRATE[0] - 0.45 + i * 0.165, 0.06, GRATE[2] + 0.32);
    const ab = new Batch();
    bx(ab, col("#2a2a30"), -0.07, 0, -0.07, 0.07, 3.3, 0.07); bx(ab, col("#2a2a30"), -0.07, 3.2, -0.07, 0.6, 3.3, 0.07);
    ab.build(this.amberPost); this.amberPost.position.set(0.9, 0, -1.3); S.add(this.amberPost);
    this.amber = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), glowM(7, 3.6, 1.0)); this.amber.position.set(1.5, 3.0, -1.3); this.amber.layers.set(NOINK); S.add(this.amber);
    sb.build(S);
    R.add(S);

    // ---- the village rat farm ----
    const Vg = this.village, vb = new Batch();
    vb.add(quad(V(-200, 0, 200), V(200, 0, 200), V(200, 0, -200), V(-200, 0, -200), 80, 80), lam("grassV", () => ({ map: grassHD() })));
    const paddy = lam("paddy", () => ({ color: "#6aa88a" }));
    for (let i = 0; i < 6; i++) bx(vb, paddy, -60 + i * 22, -0.05, 14, -42 + i * 22, 0.02, 60);
    for (let i = 0; i < 6; i++) bx(vb, col("#8a7a4a"), -61 + i * 22, 0, 14, -60 + i * 22, 0.25, 60);
    const bamboo = col("#c8a868"), thatch = col("#b89a58");
    for (const [hx, hz] of [[-6, 6], [6, 7], [14, 4], [-14, 5]] as const) {
      bx(vb, bamboo, hx - 2, 0, hz - 1.6, hx + 2, 2.4, hz + 1.6); bx(vb, col("#5a4028"), hx - 0.5, 0, hz - 1.62, hx + 0.5, 1.8, hz - 1.6);
      vb.add(new THREE.ConeGeometry(3.4, 2.2, 4).rotateY(Math.PI / 4).scale(1, 1, 0.75).translate(hx, 3.5, hz), thatch);
    }
    // the rat pens: low wooden boxes with slatted walls
    for (let i = 0; i < 3; i++) {
      const px = -2.4 + i * 2.4, pz = 1.2;
      for (let s2 = -1; s2 <= 1; s2 += 2) { bx(vb, col("#8a6a40"), px - 1.0, 0, pz + s2 * 0.8 - 0.04, px + 1.0, 0.6, pz + s2 * 0.8 + 0.04); bx(vb, col("#8a6a40"), px + s2 * 1.0 - 0.04, 0, pz - 0.8, px + s2 * 1.0 + 0.04, 0.6, pz + 0.8); }
      bx(vb, col("#6a5030"), px - 1.0, 0.0, pz - 0.8, px + 1.0, 0.03, pz + 0.8);
    }
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, d = 40 + (i % 3) * 8; vb.add(new THREE.CylinderGeometry(0.2, 0.3, 6, 6).translate(Math.cos(a) * d, 3, Math.sin(a) * d), col("#6a5a3a")); vb.add(new THREE.ConeGeometry(2.6, 2.2, 6).translate(Math.cos(a) * d, 6.6, Math.sin(a) * d), col("#4f8a3a")); }
    vb.build(Vg);
    Vg.position.set(...VILLAGE); R.add(Vg);

    // ---- the bounty office ----
    const Cg = this.office, cb = new Batch();
    const panel = lam("officeWall", () => ({ map: panelTex("officeWallTex", "#efe2c4") }));
    bx(cb, lam("officeFloor", () => ({ map: planksHD() })), -6, -0.2, -8, 6, 0, 6, 2);
    bx(cb, panel, -6.2, 0, -8, -6, 5, 6, 3); bx(cb, panel, 6, 0, -8, 6.2, 5, 6, 3); bx(cb, panel, -6, 0, 6, 6, 5, 6.2, 3); bx(cb, panel, -6, 0, -8.2, 6, 5, -8, 3);
    bx(cb, col("#f4ecd8"), -6, 5, -8, 6, 5.2, 6);
    bx(cb, col("#7a4a2a"), -2.2, 0, 1.0, 2.2, 1.0, 1.8); bx(cb, col("#5a3420"), -2.3, 1.0, 0.95, 2.3, 1.08, 1.85); // the counter
    for (const x of [-4, 4]) { const w2 = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4).rotateY(Math.PI).translate(x, 2.6, 5.98), glowM(1.9, 1.8, 1.5)); w2.layers.set(NOINK); Cg.add(w2); for (const dx of [-1.1, 1.1]) bx(cb, col("#3a6a4a"), x + dx - 0.3, 1.3, 5.9, x + dx + 0.3, 3.9, 5.98); }
    cb.add(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6).translate(0, 4.6, -1), col("#2a2a2a"));
    cb.build(Cg);
    for (let i = 0; i < 4; i++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.03, 0.22).translate(0.8, 0, 0), col("#6a4426")); bl.position.set(0, 4.2, -1); bl.rotation.y = (i * Math.PI) / 2; Cg.add(bl); this.fan.push(bl); }
    for (const x of [-2.5, 2.5]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glowM(6, 3.6, 1.4)); l.position.set(x, 4.3, 2); l.layers.set(NOINK); Cg.add(l); }
    Cg.position.set(...OFFICE); R.add(Cg);

    // ---- the new sewer tunnel ----
    const Tg = this.tunnel, tb = new Batch();
    const tt = tunnelTex(); tt.wrapS = tt.wrapT = THREE.RepeatWrapping;
    const tm = lam("tunBrick", () => ({ map: tt, side: THREE.DoubleSide }));
    const cyl = new THREE.CylinderGeometry(TUN_R, TUN_R, 80, 40, 1, true); cyl.rotateZ(Math.PI / 2); cyl.translate(-30, TUN_Y, 0);
    const uv = cyl.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 8, uv.getY(i) * 20);
    tb.add(cyl, tm);
    const floorY = 0, half = Math.sqrt(TUN_R * TUN_R - (TUN_Y - floorY) ** 2);
    bx(tb, lam("tunFloor", () => ({ map: planksHD() })), -70, floorY - 0.2, -half, 10, floorY, half, 2);
    for (let x = -66; x < 8; x += 6) { // ribs of fresh brick
      const ring = new THREE.TorusGeometry(TUN_R - 0.05, 0.12, 6, 40); ring.rotateY(Math.PI / 2); ring.translate(x, TUN_Y, 0); tb.add(ring, col("#7a3e28"));
    }
    bx(tb, lam("sewerWater", () => ({ color: "#4a5a48" })), -70, 0.01, -0.45, 10, 0.03, 0.45);
    tb.build(Tg, false);
    for (let x = -64; x < 8; x += 8) { // hanging lamps
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), glowM(6, 3.8, 1.6)); l.position.set(x, TUN_Y + TUN_R - 1.1, 0); l.layers.set(NOINK); Tg.add(l); this.tunGlow.push(l);
      mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.0, 6).translate(x, TUN_Y + TUN_R - 0.55, 0), col("#2a2a2a"), Tg, false);
    }
    const end = new THREE.Mesh(new THREE.CircleGeometry(TUN_R, 40).rotateY(-Math.PI / 2).translate(10.0, TUN_Y, 0), glowM(2.2, 2.1, 1.8)); end.layers.set(NOINK); Tg.add(end);
    const back = new THREE.Mesh(new THREE.CircleGeometry(TUN_R, 40).rotateY(Math.PI / 2).translate(-70, TUN_Y, 0), col("#1a120c")); Tg.add(back);
    Tg.position.set(...TUNNEL); R.add(Tg);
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
    const explain = id === 10 || id === 11;
    const inside = s.set === "office" || s.set === "tunnel";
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
    if (s.set === "office") { TONE.uShadeCol.value.set(0.5, 0.38, 0.28); TONE.uShadeLift.value.set(0.07, 0.05, 0.03); }
    if (s.set === "tunnel") { TONE.uShadeCol.value.set(0.42, 0.3, 0.22); TONE.uShadeLift.value.set(0.06, 0.04, 0.03); }
    // ---- sky ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((hx, i) => untone(hx, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    if (s.light === "night" && !explain) { this.fog.near = 20; this.fog.far = 140; }
    if (explain) { this.fog.near = 3; this.fog.far = 26; this.fog.color.setRGB(0.05, 0.05, 0.09); }
    if (s.set === "office") { this.fog.near = 30; this.fog.far = 200; }
    if (s.set === "tunnel") { this.fog.near = 8; this.fog.far = 70; this.fog.color.setRGB(0.12, 0.08, 0.06); }
    scene.fog = this.fog; scene.background = null;
    const dm = this.disc.material as THREE.SpriteMaterial;
    this.disc.visible = (s.set === "street" || s.set === "village") && s.light === "golden" && !explain;
    if (this.disc.visible) {
      const dir = this.v.copy(sunDir).setY(0.08).normalize(); dm.color.setRGB(6.0, 4.4, 2.4);
      this.disc.position.copy(cam.position).addScaledVector(dir, 900); this.disc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.6)));
    }
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = (s.set === "street" || s.set === "village") && !explain; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.street.visible = s.set === "street"; this.village.visible = s.set === "village"; this.office.visible = s.set === "office"; this.tunnel.visible = s.set === "tunnel";
    for (const m of this.lanterns) m.visible = s.light === "night" && !explain;
    this.amber.visible = explain; this.amberPost.visible = explain;
    this.fan.forEach((m, i) => { m.rotation.y = (i * Math.PI) / 2 + t * 3.0; });
    for (const [i, g] of this.tunGlow.entries()) (g.material as THREE.MeshBasicMaterial).color.setRGB(6 + 0.6 * Math.sin(t * 7 + i * 1.7), 3.8, 1.6);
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
