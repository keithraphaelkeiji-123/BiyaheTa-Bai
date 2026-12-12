// "Mike the Headless Chicken" (built from the Moon Hoax engine) as one three.js scene: sky, the town street (brick fronts,
// slate roofs; Fruita's main street with festival banners and Mike's statue by day, the foggy amber-lamp street of the
// explanation by night), the Olsen farm (yard, chopping block, red barn, white farmhouse, fence, distant mesas), the
// farmhouse kitchen, the Utah lab, the night sideshow (striped tent, stage, bulb strings, banner) and the Phoenix motel
// (motel row, neon sign, cacti). update(id, f, camera) is a pure function of id + f.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri, Kit } from "./build";
import { ctex, cloudHD, cobbleHD, planksHD, facadeHD, roofHD, stoneHD, grassHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage } from "./cast";
import { FPS, SHOTS, STREET_W, FARM, HOUSE, LAB, TENT, MOTEL, STAGE_Y, V3, camAt, ShotDef } from "./story";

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
/** dry farmyard dirt with straw bits */
const dirtTex = () => ctex("farmDirt", 1024, 1024, (g, r) => {
  g.fillStyle = "#b8925e"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 320; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "214,180,130" : "140,104,66"},${0.08 + r() * 0.14})`; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 8 + r() * 50, 5 + r() * 26, r() * 3, 0, 7); g.fill(); }
  g.strokeStyle = "rgba(240,214,120,0.6)"; g.lineWidth = 3;
  for (let i = 0; i < 140; i++) { const x = r() * 1024, y = r() * 1024, a = r() * 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 18 * Math.cos(a), y + 18 * Math.sin(a)); g.stroke(); }
});
/** desert sand for the motel */
const sandTex = () => ctex("desertSand", 1024, 1024, (g, r) => {
  g.fillStyle = "#c89a6a"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "230,190,140" : "150,110,80"},${0.06 + r() * 0.1})`; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 10 + r() * 60, 6 + r() * 30, r() * 3, 0, 7); g.fill(); }
});
/** red and cream tent stripes */
const stripeTex = () => ctex("tentStripes", 512, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#f2e6cc" : "#c8323a"; g.fillRect(i * 64, 0, 64, 64); } });
/** a long cloth banner with two lines of painted text */
const bannerTex = (key: string, t1: string, t2: string, bg: string, fg: string, w = 2048, h = 512) => ctex(key, w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 18; g.strokeRect(20, 20, w - 40, h - 40);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = `bold ${Math.round(h * 0.34)}px serif`; g.fillText(t1, w / 2, t2 ? h * 0.38 : h * 0.52);
  if (t2) { g.font = `bold ${Math.round(h * 0.2)}px sans-serif`; g.fillText(t2, w / 2, h * 0.74); }
});
const bannerMat = (key: string, t1: string, t2: string, bg: string, fg: string) => lam("ban" + key, () => ({ map: bannerTex(key, t1, t2, bg, fg), side: THREE.DoubleSide }));
/** a printed sign board */
const signTex = (key: string, text: string, sub: string, bg: string, fg: string) => ctex(key, 1024, 256, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 256); g.strokeStyle = fg; g.lineWidth = 12; g.strokeRect(14, 14, 996, 228);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 120px serif"; g.fillText(text, 512, sub ? 110 : 132);
  if (sub) { g.font = "bold 48px serif"; g.fillText(sub, 512, 200); }
});
const signMat = (key: string, text: string, sub: string, bg: string, fg: string) => lam("sign" + key, () => ({ map: signTex(key, text, sub, bg, fg) }));

/** a gable-roofed wooden building: walls x0..x1, z0..z1, eave height ht, ridge along x */
const gable = (b: Batch, x0: number, z0: number, x1: number, z1: number, ht: number, rise: number, wall: THREE.Material, roofM: THREE.Material, end: THREE.Material) => {
  bx(b, wall, x0, 0, z0, x1, ht, z1);
  const zm = (z0 + z1) / 2, o = 0.4;
  b.add(quad(V(x0 - o, ht - 0.2, z0 - o), V(x1 + o, ht - 0.2, z0 - o), V(x1 + o, ht + rise, zm), V(x0 - o, ht + rise, zm), 3, 2), roofM);
  b.add(quad(V(x1 + o, ht - 0.2, z1 + o), V(x0 - o, ht - 0.2, z1 + o), V(x0 - o, ht + rise, zm), V(x1 + o, ht + rise, zm), 3, 2), roofM);
  b.add(tri(V(x0, ht, z0), V(x0, ht + rise, zm), V(x0, ht, z1)), end); b.add(tri(V(x1, ht, z1), V(x1, ht + rise, zm), V(x1, ht, z0)), end);
};
/** a saguaro cactus */
const cactus = (b: Batch, x: number, z: number, s: number) => {
  const m = col("#4a8a4a");
  b.add(new THREE.CylinderGeometry(0.22 * s, 0.26 * s, 3.2 * s, 9).translate(x, 1.6 * s, z), m);
  b.add(new THREE.SphereGeometry(0.22 * s, 9, 6).translate(x, 3.2 * s, z), m);
  for (const sd of [-1, 1]) {
    b.add(new THREE.CylinderGeometry(0.15 * s, 0.15 * s, 0.6 * s, 8).rotateZ(Math.PI / 2).translate(x + sd * 0.45 * s, (1.4 + (sd > 0 ? 0.4 : 0)) * s, z), m);
    b.add(new THREE.CylinderGeometry(0.15 * s, 0.15 * s, 1.0 * s, 8).translate(x + sd * 0.72 * s, (1.9 + (sd > 0 ? 0.4 : 0)) * s, z), m);
    b.add(new THREE.SphereGeometry(0.15 * s, 8, 6).translate(x + sd * 0.72 * s, (2.4 + (sd > 0 ? 0.4 : 0)) * s, z), m);
  }
};
/** an interior room (floor, four walls, ceiling beams), centred on x, from z = -9 to 6 */
const room = (b: Batch, wallM: THREE.Material, floorM: THREE.Material, beamCol: string) => {
  bx(b, floorM, -7, -0.2, -9, 7, 0, 6, 2);
  bx(b, wallM, -7.2, 0, -9, -7, 6, 6, 3); bx(b, wallM, 7, 0, -9, 7.2, 6, 6, 3); bx(b, wallM, -7, 0, 6, 7, 6, 6.2, 3); bx(b, wallM, -7, 0, -9.2, 7, 6, -9, 3);
  bx(b, col(beamCol), -7, 6, -9, 7, 6.3, 6); for (let z = -8; z <= 5; z += 2.6) bx(b, col(beamCol), -7, 5.6, z - 0.15, 7, 6, z + 0.15);
};
/** a string of glowing bulbs from a to b, sagging */
const bulbs = (g: THREE.Group, a: V3, c: V3, n: number, list: THREE.Mesh[], rgb: [number, number, number]) => {
  for (let i = 0; i <= n; i++) {
    const k = i / n, sag = 0.5 * Math.sin(k * Math.PI);
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), glowM(...rgb));
    m.position.set(a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k - sag, a[2] + (c[2] - a[2]) * k); m.layers.set(NOINK); g.add(m); list.push(m);
  }
};

const SHUT = ["#2f4f3f", "#1f2f4a", "#4a2a2a"];
const WALLS = ["#b8705a", "#8a5a48", "#c9b49a", "#a0644e"];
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
  private street = new THREE.Group(); private farm = new THREE.Group(); private house = new THREE.Group(); private lab = new THREE.Group();
  private tent = new THREE.Group(); private motel = new THREE.Group(); private fest = new THREE.Group();
  private stars: THREE.Points;
  private lanterns: THREE.Mesh[] = []; private amber: THREE.Mesh; private amberPost = new THREE.Group();
  private tentBulbs: THREE.Mesh[] = []; private spot: THREE.Mesh; private neon: THREE.Mesh[] = []; private festBulbs: THREE.Mesh[] = [];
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

    // ---- the town street (Fruita main street / the foggy explanation street) ----
    const S = this.street, sb = new Batch();
    const cob = cobbleHD(); cob.wrapS = cob.wrapT = THREE.RepeatWrapping;
    const cobM = lam("cobbleHD", () => ({ map: cob }));
    sb.add(quad(V(-70, 0, STREET_W + 0.2), V(90, 0, STREET_W + 0.2), V(90, 0, -STREET_W - 0.2), V(-70, 0, -STREET_W - 0.2), 56, 4), cobM);
    bx(sb, col("#8a8478"), -400, -0.08, -400, 400, -0.04, 400);
    for (const side of [-1, 1]) bx(sb, col("#b0a898"), -70, 0, side > 0 ? STREET_W - 1.4 : -STREET_W, 90, 0.12, side > 0 ? STREET_W : -STREET_W + 1.4); // sidewalks
    let k = 0;
    for (const side of [-1, 1]) for (let x = -46; x < 80; k++) {
      const w = 6.0 + (k % 3) * 1.2, ht = 8.0 + (k % 4) * 1.6, d = 11, rh = w * 0.4;
      const z0 = side * STREET_W, z1 = side * (STREET_W + d), x0 = x, x1 = x + w, xm = (x0 + x1) / 2;
      const front = lam(`sf${k}`, () => ({ map: facadeHD(`nysf${k}`, w, ht, { wall: WALLS[k % 4], shutter: SHUT[k % 3], door: true, brick: k % 4 !== 2 }) }));
      const sideM = col(["#9a6a50", "#8a5a46", "#a8745a"][k % 3]);
      if (side > 0) sb.add(quad(V(x1, 0, z0), V(x0, 0, z0), V(x0, ht, z0), V(x1, ht, z0)), front);
      else sb.add(quad(V(x0, 0, z0), V(x1, 0, z0), V(x1, ht, z0), V(x0, ht, z0)), front);
      bx(sb, sideM, x0, 0, Math.min(z0, z1) + (side > 0 ? 0.01 : 0), x1, ht, Math.max(z0, z1) - (side < 0 ? 0.01 : 0));
      bx(sb, col("#d8cbb4"), x0, ht, side > 0 ? z0 : z0 - 0.3, x1, ht + 0.3, side > 0 ? z0 + 0.3 : z0); // cornice
      const zz0 = Math.min(z0, z1), zz1 = Math.max(z0, z1), zm = (zz0 + zz1) / 2;
      const rm = lam("slate", () => ({ map: roofHD("#5a6070", true), side: THREE.DoubleSide }));
      sb.add(quad(V(x0, ht, zz0), V(x1, ht, zz0), V(x1, ht + rh, zm), V(x0, ht + rh, zm), w / 3, 2), rm);
      sb.add(quad(V(x1, ht, zz1), V(x0, ht, zz1), V(x0, ht + rh, zm), V(x1, ht + rh, zm), w / 3, 2), rm);
      sb.add(tri(V(x0, ht, zz0), V(x0, ht + rh, zm), V(x0, ht, zz1)), sideM); sb.add(tri(V(x1, ht, zz1), V(x1, ht + rh, zm), V(x1, ht, zz0)), sideM);
      const cxm = x1 - 0.7;
      bx(sb, sideM, cxm - 0.5, ht + rh - 0.6, zm - 0.9, cxm + 0.5, ht + rh + 1.3, zm + 0.9);
      if (k % 2 === 0) {
        const lz = z0 - side * 0.35;
        bx(sb, col("#2f2a2a"), xm + 1.2 - 0.05, 2.9, lz - 0.05, xm + 1.2 + 0.05, 3.25, lz + 0.05);
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), glowM(4, 2.4, 0.9)); b.position.set(xm + 1.2, 3.0, lz); b.layers.set(NOINK); S.add(b); this.lanterns.push(b);
      }
      x += w + 0.02;
    }
    const ab = new Batch();
    bx(ab, col("#2a2a30"), -0.07, 0, -0.07, 0.07, 3.3, 0.07); bx(ab, col("#2a2a30"), -0.07, 3.2, -0.07, 0.6, 3.3, 0.07);
    ab.build(this.amberPost); this.amberPost.position.set(0.9, 0, -1.3); S.add(this.amberPost);
    this.amber = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), glowM(7, 3.6, 1.0)); this.amber.position.set(1.5, 3.0, -1.3); this.amber.layers.set(NOINK); S.add(this.amber);
    sb.build(S);
    R.add(S);

    // ---- festival dressing on main street: banner across the street, bunting, Mike's statue on a plinth ----
    const Fg = this.fest, fb = new Batch();
    for (const z of [-STREET_W + 0.6, STREET_W - 0.6]) bx(fb, col("#5a3a22"), -2.3, 0, z - 0.08, -2.14, 5.6, z + 0.08);
    fb.add(quad(V(-2.2, 4.2, STREET_W - 0.7), V(-2.2, 4.2, -STREET_W + 0.7), V(-2.2, 5.5, -STREET_W + 0.7), V(-2.2, 5.5, STREET_W - 0.7)), bannerMat("fest", "MIKE THE HEADLESS CHICKEN", "FESTIVAL  -  FRUITA, COLORADO", "#f4d23a", "#7a1a1a"));
    const BUNT = ["#e8503a", "#3a8ae8", "#f4c83a", "#5ac86a"];
    for (let x = -14; x <= 14; x += 3.5) for (let i = 0; i < 10; i++) {
      const z = -STREET_W + 0.8 + i * ((2 * STREET_W - 1.6) / 9), y = 3.6 - 0.5 * Math.sin((i / 9) * Math.PI);
      fb.add(new THREE.ConeGeometry(0.16, 0.36, 3).rotateX(Math.PI).translate(x, y - 0.18, z), col(BUNT[(i + Math.round(x)) % 4]));
    }
    bx(fb, col("#9a9aa2"), -1.6, 0, -0.5, -0.2, 0.9, 0.9); bx(fb, col("#b0b0b8"), -1.7, 0.9, -0.6, -0.1, 1.0, 1.0);
    fb.build(Fg); S.add(Fg);

    // ---- the Olsen farm: dirt yard, chopping block, red barn, white farmhouse, rail fence, far mesas ----
    const Fm = this.farm, fm = new Batch();
    const gr = grassHD(); gr.wrapS = gr.wrapT = THREE.RepeatWrapping;
    fm.add(quad(V(-260, -0.02, 260), V(260, -0.02, 260), V(260, -0.02, -260), V(-260, -0.02, -260), 70, 70), lam("grassHD", () => ({ map: gr })));
    const dt = dirtTex(); dt.wrapS = dt.wrapT = THREE.RepeatWrapping;
    fm.add(quad(V(-12, 0, 16), V(12, 0, 16), V(12, 0, -8), V(-12, 0, -8), 4, 4), lam("farmDirt", () => ({ map: dt })));
    // the block: a stump with an axe-cut top
    fm.add(new THREE.CylinderGeometry(0.34, 0.4, 0.55, 14).translate(0, 0.275, 2.0), col("#8a5a32"));
    fm.add(new THREE.CylinderGeometry(0.33, 0.33, 0.03, 14).translate(0, 0.565, 2.0), col("#d8b07a"));
    // barn (left of frame = +x) and farmhouse (right = -x), facing -z
    const barnRed = col("#b8322a"), barnEnd = col("#a02a22"), roofG = lam("barnRoof", () => ({ map: roofHD("#5a5a62", false) }));
    gable(fm, 5.0, 8.0, 12.0, 15.0, 4.2, 2.6, barnRed, roofG, barnEnd);
    bx(fm, col("#f4ead8"), 7.2, 0, 7.94, 9.8, 3.0, 8.0); bx(fm, col("#8a2a22"), 7.4, 0.1, 7.9, 9.6, 2.9, 7.95);
    for (const [a, c] of [[[7.4, 0.1], [9.6, 2.9]], [[9.6, 0.1], [7.4, 2.9]]] as const) { const len = Math.hypot(c[0] - a[0], c[1] - a[1]), ang = Math.atan2(c[1] - a[1], c[0] - a[0]); fm.add(new THREE.BoxGeometry(len, 0.14, 0.04).rotateZ(ang).translate((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, 7.88), col("#f4ead8")); }
    const white = col("#f0ece0"), roofH = lam("houseRoof", () => ({ map: roofHD("#4a5a72", true) }));
    gable(fm, -12.0, 7.0, -4.0, 13.0, 3.2, 2.0, white, roofH, col("#e4ddd0"));
    bx(fm, col("#5a3a22"), -7.0, 0, 6.94, -6.0, 2.1, 7.0);
    for (const x of [-10.5, -8.8, -4.9]) { bx(fm, col("#3a5a8a"), x, 1.1, 6.95, x + 0.9, 2.2, 7.0); bx(fm, col("#f0ece0"), x - 0.06, 1.05, 6.93, x + 0.96, 1.1, 6.98); }
    bx(fm, col("#8a6a4a"), -12.4, 0, 5.6, -3.6, 0.25, 7.0); // porch
    for (const x of [-12.2, -8, -3.8]) bx(fm, col("#e4ddd0"), x - 0.08, 0.25, 5.65, x + 0.08, 3.1, 5.8);
    bx(fm, col("#6a7a8a"), -12.4, 3.0, 5.5, -3.6, 3.15, 7.0);
    // rail fence along the back of the yard and the left side
    const rail = col("#9a7a52");
    for (let x = -18; x <= 18; x += 2.4) bx(fm, rail, x - 0.07, 0, 16.9, x + 0.07, 1.2, 17.1);
    for (const y of [0.5, 0.95]) bx(fm, rail, -18, y, 16.95, 18, y + 0.09, 17.05);
    for (let z = -6; z <= 6; z += 2.4) bx(fm, rail, 3.4 - 0.07, 0, z - 0.07, 3.4 + 0.07, 1.2, z + 0.07);
    for (const y of [0.5, 0.95]) bx(fm, rail, 3.35, y, -6, 3.45, y + 0.09, 6);
    // a water trough, hay bales, a feed bucket
    bx(fm, col("#7a6a5a"), 4.2, 0, 3.4, 5.8, 0.55, 4.1); bx(fm, col("#4a8ab0"), 4.3, 0.4, 3.5, 5.7, 0.5, 4.0);
    for (const [x, z] of [[-3.2, 6.2], [-2.0, 6.4], [-2.6, 6.3]] as const) bx(fm, col("#e4c25a"), x - 0.5, z === 6.3 ? 0.5 : 0, z - 0.35, x + 0.5, z === 6.3 ? 1.0 : 0.5, z + 0.35);
    // far mesas (Colorado National Monument) and some cottonwoods
    for (const [x, z, w, ht] of [[-120, 220, 90, 16], [10, 260, 120, 22], [140, 230, 80, 14]] as const) bx(fm, col("#a8503a"), x - w / 2, 0, z - 16, x + w / 2, ht, z + 16);
    for (const [x, z] of [[-24, 30], [-30, 22], [22, 34], [30, 26], [16, 40]] as const) { fm.add(new THREE.CylinderGeometry(0.35, 0.5, 4, 7).translate(x, 2, z), col("#6a4a32")); fm.add(new THREE.SphereGeometry(3.2, 10, 8).translate(x, 6.2, z), col("#5a9a4a")); }
    fm.build(Fm);
    Fm.position.set(...FARM); R.add(Fm);

    // ---- the farmhouse kitchen: wallpaper, table, stove, window ----
    const Hg = this.house, hb = new Batch();
    room(hb, lam("kitWall", () => ({ map: stoneHD("kitWallHD", ["#d8c8a0", "#d0c098", "#e0d0a8", "#ccbc94"], "#b8a880") })), lam("fhFloor", () => ({ map: planksHD() })), "#6a4a2a");
    bx(hb, col("#8a5a32"), -1.4, 0.0, 2.2, 1.4, 0.85, 3.2); bx(hb, col("#f4f0e4"), -1.5, 0.85, 2.1, 1.5, 0.9, 3.3); // table + cloth
    for (let i = 0; i < 6; i++) bx(hb, col("#c8323a"), -1.5 + i * 0.5, 0.851, 2.1, -1.25 + i * 0.5, 0.902, 3.3);
    bx(hb, col("#2e3038"), 3.4, 0, 4.6, 5.0, 1.0, 5.8); hb.add(new THREE.CylinderGeometry(0.12, 0.12, 5.0, 8).translate(4.6, 3.5, 5.4), col("#2e3038"));
    bx(hb, col("#bfe0f0"), -2.0, 1.6, 5.95, 0.0, 3.0, 6.0); bx(hb, col("#f4f0e4"), -2.1, 1.5, 5.9, 0.1, 1.6, 6.0);
    bx(hb, col("#7a5030"), -5.5, 1.6, 5.6, -3.0, 1.7, 6.0); bx(hb, col("#e0d8c8"), -5.3, 1.7, 5.7, -5.0, 2.0, 5.9); bx(hb, col("#4a8ab0"), -4.6, 1.7, 5.7, -4.3, 1.95, 5.9);
    hb.build(Hg);
    { const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), glowM(6, 3.8, 1.6)); l.position.set(0, 4.4, 2.6); l.layers.set(NOINK); Hg.add(l); }
    Hg.position.set(...HOUSE); R.add(Hg);

    // ---- the Utah lab: pale tiles, steel table, shelves of jars, a blackboard ----
    const Lg = this.lab, lb = new Batch();
    room(lb, lam("labWall", () => ({ map: stoneHD("labWallHD", ["#e4ecec", "#dce4e6", "#eaf0f0", "#d4dee0"], "#b8c4c8") })), lam("labFloor", () => ({ map: stoneHD("labFloorHD", ["#c8ccd0", "#bcc2c8", "#d0d4d8", "#b4bac0"], "#9aa0a8") })), "#8a949c");
    bx(lb, col("#a8b0b8"), -1.4, 0.0, 2.2, 1.4, 0.85, 3.2); bx(lb, col("#d8e0e8"), -1.5, 0.85, 2.1, 1.5, 0.92, 3.3);
    bx(lb, col("#2a3a32"), -3.4, 1.4, 5.95, 3.4, 3.8, 6.0); bx(lb, col("#8a6a4a"), -3.5, 1.3, 5.9, 3.5, 1.4, 6.0);
    lb.add(quad(V(2.6, 3.4, 5.94), V(-2.6, 3.4, 5.94), V(-2.6, 3.9, 5.94), V(2.6, 3.9, 5.94)), bannerMat("utah", "UNIVERSITY OF UTAH", "", "#2a3a32", "#f4f0e4"));
    for (const x of [-6.4, 6.4]) for (let i = 0; i < 3; i++) {
      bx(lb, col("#8a6a4a"), x - 0.5, 0.8 + i * 0.8, -4, x + 0.5, 0.85 + i * 0.8, 3);
      for (let j = 0; j < 6; j++) lb.add(new THREE.CylinderGeometry(0.12, 0.12, 0.32, 8).translate(x, 1.01 + i * 0.8, -3.4 + j * 1.1), col(["#8ac0a8", "#e8c86a", "#c88ab0"][(i + j) % 3]));
    }
    lb.build(Lg);
    for (const x of [-2.2, 2.2]) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.4), glowM(5, 5, 4.6)); l.position.set(x, 5.5, 1.6); l.layers.set(NOINK); Lg.add(l); }
    Lg.position.set(...LAB); R.add(Lg);

    // ---- the sideshow at night: dirt lot, striped big top, a little stage, the banner, bulb strings ----
    const Tg = this.tent, tb = new Batch();
    tb.add(quad(V(-200, 0, 200), V(200, 0, 200), V(200, 0, -200), V(-200, 0, -200), 50, 50), lam("farmDirtLot", () => ({ map: dt })));
    const st = stripeTex(); st.wrapS = THREE.RepeatWrapping;
    const tentM = lam("tentStripes", () => ({ map: st, side: THREE.DoubleSide }));
    tb.add(new THREE.CylinderGeometry(7, 7, 4, 24, 1, true).translate(0, 2, 13), tentM);
    tb.add(new THREE.ConeGeometry(7.6, 4.4, 24, 1, true).translate(0, 6.2, 13), tentM);
    tb.add(new THREE.CylinderGeometry(0.08, 0.08, 2.0, 6).translate(0, 9.2, 13), col("#5a3a22"));
    tb.add(new THREE.ConeGeometry(0.5, 0.8, 3).rotateZ(-Math.PI / 2).translate(0.4, 9.9, 13), col("#f4c83a"));
    bx(tb, col("#2a1a1a"), -1.4, 0, 5.95, 1.4, 3.0, 6.1); // tent door
    // the stage: a wooden platform with red skirting and a little pedestal
    bx(tb, col("#8a5a32"), -1.8, 0, 1.6, 1.8, STAGE_Y, 3.8); bx(tb, col("#a8242a"), -1.82, 0.05, 1.58, 1.82, STAGE_Y - 0.05, 1.6);
    bx(tb, col("#e8d8b0"), -0.3, STAGE_Y, 2.4, 0.3, STAGE_Y + 0.5, 3.0); bx(tb, col("#d8b04a"), -0.34, STAGE_Y + 0.5, 2.36, 0.34, STAGE_Y + 0.56, 3.04);
    for (const x of [-2.4, 2.4]) bx(tb, col("#5a3a22"), x - 0.08, 0, 3.6, x + 0.08, 4.6, 3.76);
    tb.add(quad(V(2.4, 3.3, 3.6), V(-2.4, 3.3, 3.6), V(-2.4, 4.5, 3.6), V(2.4, 4.5, 3.6)), bannerMat("side", "MIRACLE MIKE", "THE HEADLESS CHICKEN - SEE HIM LIVE!", "#1e2440", "#f4d27a"));
    // queue rope posts
    for (let z = -3; z <= 1; z += 1.0) { bx(tb, col("#d8b04a"), 2.3, 0, z - 0.04, 2.38, 0.9, z + 0.04); }
    bx(tb, col("#a8242a"), 2.32, 0.78, -3, 2.36, 0.82, 1);
    tb.build(Tg);
    bulbs(Tg, [-6, 4.6, 6.0], [-2.4, 4.6, 3.7], 8, this.tentBulbs, [6, 4.4, 1.6]);
    bulbs(Tg, [2.4, 4.6, 3.7], [6, 4.6, 6.0], 8, this.tentBulbs, [6, 4.4, 1.6]);
    bulbs(Tg, [6, 4.0, -4.0], [6, 4.6, 6.0], 10, this.tentBulbs, [6, 3.0, 2.4]);
    this.spot = new THREE.Mesh(new THREE.ConeGeometry(0.9, 3.4, 24, 1, true).translate(0, -1.7, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.48, 0.3), transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    this.spot.position.set(0, STAGE_Y + 3.6, 2.7); this.spot.layers.set(NOINK); Tg.add(this.spot);
    Tg.position.set(...TENT); R.add(Tg);

    // ---- the Phoenix motel: desert lot, a row of rooms, the neon sign, cacti, distant mountains ----
    const Mg = this.motel, mb = new Batch();
    const sd = sandTex(); sd.wrapS = sd.wrapT = THREE.RepeatWrapping;
    mb.add(quad(V(-200, 0, 200), V(200, 0, 200), V(200, 0, -200), V(-200, 0, -200), 40, 40), lam("desertSand", () => ({ map: sd })));
    bx(mb, col("#e8c8a0"), -8, 0, 6, 10, 3.0, 12); bx(mb, col("#b8584a"), -8.4, 3.0, 5.4, 10.4, 3.3, 12.4);
    bx(mb, col("#8a7a6a"), -8, 0, 4.6, 10, 0.15, 6); for (let x = -7.6; x <= 9.8; x += 2.9) bx(mb, col("#f0e4d0"), x - 0.08, 0.15, 4.7, x + 0.08, 3.0, 4.86);
    for (let i = 0; i < 6; i++) { const x = -6.8 + i * 2.9; bx(mb, col(["#3a6a8a", "#8a4a3a"][i % 2]), x, 0, 5.94, x + 0.9, 2.1, 6.0); if (i !== 2) bx(mb, col("#2a3040"), x + 1.2, 1.0, 5.94, x + 2.2, 1.9, 6.0); }
    bx(mb, col("#4a4a52"), -4.6, 0, 1.0, -4.4, 5.6, 1.2); // sign pole
    cactus(mb, 13, 9, 1.0); cactus(mb, -11, 14, 1.2); cactus(mb, 4, 22, 0.9);
    for (const [x, z, w, ht] of [[-90, 180, 140, 30], [60, 200, 160, 44]] as const) mb.add(new THREE.ConeGeometry(w / 2, ht, 6).translate(x, ht / 2, z), col("#3a3048"));
    mb.build(Mg);
    { const win = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.9).rotateY(Math.PI).translate(-6.8 + 2 * 2.9 + 1.7, 1.45, 5.93), glowM(4.2, 3.0, 1.4)); win.layers.set(NOINK); Mg.add(win); }
    const neonBoard = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.1).rotateY(Math.PI), new THREE.MeshBasicMaterial({ map: bannerTex("motelNeon", "MOTEL", "PHOENIX  -  VACANCY", "#101420", "#ff5a7a", 1024, 352), color: new THREE.Color(2.4, 2.4, 2.4), fog: false }));
    neonBoard.position.set(-4.5, 4.8, 1.05); neonBoard.layers.set(NOINK); Mg.add(neonBoard); this.neon.push(neonBoard);
    Mg.position.set(...MOTEL); R.add(Mg);

    // festival bulbs over main street
    bulbs(this.fest, [-6, 4.4, -STREET_W + 0.8], [-6, 4.4, STREET_W - 0.8], 12, this.festBulbs, [5, 3.6, 1.6]);
    // ---- night sky: stars + the moon disc ----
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

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light], K = LOOK[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.05; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const explain = id === 13 || id === 14;
    const inside = s.set === "house" || s.set === "lab";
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
    if (s.set === "lab") { TONE.uShadeCol.value.set(0.36, 0.4, 0.46); TONE.uShadeLift.value.set(0.06, 0.07, 0.09); }
    // ---- sky ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((hx, i) => untone(hx, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    if (s.light === "night" && !explain) { this.fog.near = 20; this.fog.far = 140; }
    if (explain) { this.fog.near = 3; this.fog.far = 26; this.fog.color.setRGB(0.05, 0.05, 0.09); }
    if (inside) { this.fog.near = 30; this.fog.far = 200; }
    scene.fog = this.fog; scene.background = null;
    const dm = this.disc.material as THREE.SpriteMaterial;
    this.disc.visible = s.light === "golden";
    if (this.disc.visible) {
      const dir = new THREE.Vector3().copy(sunDir).setY(0.08).normalize(); dm.color.setRGB(6.0, 4.4, 2.4);
      this.disc.position.copy(cam.position).addScaledVector(dir, 900); this.disc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.6)));
    }
    const night = s.light === "night" && !explain;
    this.stars.visible = night; this.stars.position.copy(cam.position);
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = (s.set === "farm" || s.set === "town") && !explain && s.light !== "night"; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.street.visible = s.set === "town"; this.farm.visible = s.set === "farm"; this.house.visible = s.set === "house"; this.lab.visible = s.set === "lab";
    this.tent.visible = s.set === "tent"; this.motel.visible = s.set === "motel"; this.fest.visible = s.set === "town" && !explain;
    for (const m of this.tentBulbs) (m.material as THREE.MeshBasicMaterial).color.setScalar(1).multiply(new THREE.Color(6, 4.4, 1.6)).multiplyScalar(0.75 + 0.25 * Math.round(0.5 + 0.5 * Math.sin(t * 5 + m.position.x * 3)));
    this.spot.visible = s.set === "tent";
    for (const m of this.lanterns) m.visible = s.light === "night" && !explain;
    this.amber.visible = explain; this.amberPost.visible = explain;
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
