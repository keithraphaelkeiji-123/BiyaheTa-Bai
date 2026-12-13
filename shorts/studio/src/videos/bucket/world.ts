// "The War of the Bucket" (built from the Mike engine) as one three.js scene: sky, the town street (Modena: the foggy
// amber-lamp street of the explanation by night; by day the piazza with the town hall, its tower and the bucket in a glass
// case), the open field (rolling hills, cypresses, the two hill towns, the Zappolino sign, the trophy pedestal), Bologna's
// walls (crenellated wall, gate, towers, banners, the well) and the lamp-lit study (bookshelves, the historians' table,
// the poet's desk). update(id, f, camera) is a pure function of id + f.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri, Kit } from "./build";
import { ctex, cloudHD, cobbleHD, planksHD, facadeHD, roofHD, stoneHD, grassHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage } from "./cast";
import { FPS, SHOTS, STREET_W, FIELD, WALLS, ROOM, WELL, POET, HALL_X, V3, camAt, ShotDef } from "./story";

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
/** a two-colour city flag (halves, or a cross when cross = true) */
const flagTex = (key: string, c1: string, c2: string, cross = false) => ctex("flag" + key, 256, 256, (g) => {
  g.fillStyle = c1; g.fillRect(0, 0, 256, 256); g.fillStyle = c2;
  if (cross) { g.fillRect(100, 0, 56, 256); g.fillRect(0, 100, 256, 56); } else g.fillRect(128, 0, 128, 256);
  g.strokeStyle = "#241726"; g.lineWidth = 10; g.strokeRect(5, 5, 246, 246);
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
/** an interior room (floor, four walls, ceiling beams), centred on x, from z = -9 to 6 */
const room = (b: Batch, wallM: THREE.Material, floorM: THREE.Material, beamCol: string) => {
  bx(b, floorM, -7, -0.2, -9, 7, 0, 6, 2);
  bx(b, wallM, -7.2, 0, -9, -7, 6, 6, 3); bx(b, wallM, 7, 0, -9, 7.2, 6, 6, 3); bx(b, wallM, -7, 0, 6, 7, 6, 6.2, 3); bx(b, wallM, -7, 0, -9.2, 7, 6, -9, 3);
  bx(b, col(beamCol), -7, 6, -9, 7, 6.3, 6); for (let z = -8; z <= 5; z += 2.6) bx(b, col(beamCol), -7, 5.6, z - 0.15, 7, 6, z + 0.15);
};

const SHUT = ["#2f4f3f", "#1f2f4a", "#4a2a2a"];
const WALLC = ["#b8705a", "#8a5a48", "#c9b49a", "#a0644e"];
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
  private fest = new THREE.Group();
  private stars: THREE.Points;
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
      const front = lam(`sf${k}`, () => ({ map: facadeHD(`nysf${k}`, w, ht, { wall: WALLC[k % 4], shutter: SHUT[k % 3], door: true, brick: k % 4 !== 2 }) }));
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
    ab.build(this.amberPost); this.amberPost.position.set(-0.9, 0, -1.3); S.add(this.amberPost);
    this.amber = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), glowM(7, 3.6, 1.0)); this.amber.position.set(-0.3, 3.0, -1.3); this.amber.layers.set(NOINK); S.add(this.amber);
    sb.build(S);
    R.add(S);

    // ---- Modena by day: the town hall (arcade, balcony, banners), its tower, the bucket case ----
    const Fg = this.fest, fb = new Batch();
    const HZ = STREET_W - 0.3, hallM = col("#d89a6a"), stoneW = col("#e8dcc4");
    bx(fb, hallM, HALL_X - 7, 0, HZ + 0.05, HALL_X + 5, 9.5, HZ + 3); // facade block (covers the shops behind)
    for (let i = 0; i < 6; i++) { const x = HALL_X - 6.2 + i * 2.0; bx(fb, col("#3a2a24"), x, 0, HZ - 0.01, x + 1.4, 2.6, HZ + 0.06); fb.add(new THREE.CircleGeometry(0.7, 16, 0, Math.PI).rotateY(Math.PI).translate(x + 0.7, 2.6, HZ - 0.01), col("#3a2a24")); }
    bx(fb, stoneW, HALL_X - 7, 3.3, HZ - 0.25, HALL_X + 5, 3.5, HZ + 0.05); // string course
    for (let i = 0; i < 5; i++) { const x = HALL_X - 5.6 + i * 2.4; bx(fb, col("#2f4a5a"), x, 4.4, HZ - 0.02, x + 1.0, 6.4, HZ + 0.04); bx(fb, stoneW, x - 0.1, 6.4, HZ - 0.06, x + 1.1, 6.6, HZ + 0.04); }
    bx(fb, stoneW, HALL_X - 7.2, 9.5, HZ - 0.3, HALL_X + 5.2, 9.9, HZ + 3.1);
    // the tower (the Ghirlandina): tall stone shaft, belfry, spire
    const TX = HALL_X + 6.5, TZ = STREET_W + 2.5;
    bx(fb, col("#e0d2b8"), TX - 1.6, 0, TZ - 1.6, TX + 1.6, 22, TZ + 1.6);
    for (const y of [6, 12, 18]) bx(fb, stoneW, TX - 1.7, y, TZ - 1.7, TX + 1.7, y + 0.3, TZ + 1.7);
    for (const sx of [-1, 1]) bx(fb, col("#2a2430"), TX + sx * 0.6 - 0.35, 19.2, TZ - 1.62, TX + sx * 0.6 + 0.35, 21.2, TZ - 1.58);
    fb.add(new THREE.CylinderGeometry(1.0, 1.7, 2.4, 8).translate(TX, 23.2, TZ), col("#e0d2b8"));
    fb.add(new THREE.ConeGeometry(1.0, 6.0, 8).translate(TX, 27.4, TZ), col("#c8b89a"));
    // the bucket case: a pedestal and a glass box (the bucket itself is a card from cast.ts)
    bx(fb, col("#5a3a2a"), HALL_X - 0.45, 0, 0.15, HALL_X + 0.45, 0.9, 1.05); bx(fb, col("#d8b04a"), HALL_X - 0.5, 0.9, 0.1, HALL_X + 0.5, 0.96, 1.1);
    fb.build(Fg);
    { const g2 = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.8, 0.86), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 0.85, 1.0), transparent: true, opacity: 0.16, depthWrite: false })); g2.position.set(HALL_X, 1.36, 0.6); g2.layers.set(NOINK); Fg.add(g2);
      const eg = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.86, 0.8, 0.86)), new THREE.LineBasicMaterial({ color: "#d8b04a" })); eg.position.copy(g2.position); Fg.add(eg); }
    for (const [x, c1, c2] of [[HALL_X - 4.6, "#f4c83a", "#2a5aa8"], [HALL_X + 2.6, "#f4c83a", "#2a5aa8"]] as const) {
      Fg.add(new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.4).rotateY(Math.PI).translate(x, 7.6, STREET_W - 0.4), new THREE.MeshLambertMaterial({ map: flagTex("mod", c1, c2), side: THREE.DoubleSide })));
    }
    S.add(Fg);

    // ---- the open field: grass, rolling hills, cypresses, a dirt road, the two hill towns, the trophy pedestal ----
    const Fm = this.farm, fm = new Batch();
    const gr = grassHD(); gr.wrapS = gr.wrapT = THREE.RepeatWrapping;
    fm.add(quad(V(-260, -0.02, 260), V(260, -0.02, 260), V(260, -0.02, -260), V(-260, -0.02, -260), 70, 70), lam("grassHD", () => ({ map: gr })));
    const dt = dirtTex(); dt.wrapS = dt.wrapT = THREE.RepeatWrapping;
    fm.add(quad(V(-1.6, 0, 90), V(1.6, 0, 90), V(1.6, 0, -20), V(-1.6, 0, -20), 1, 20), lam("farmDirt", () => ({ map: dt })));
    for (const [x, z, r, ht, c] of [[-60, 120, 50, 14, "#7aa85a"], [40, 140, 60, 18, "#6a9a52"], [110, 100, 45, 12, "#7aa85a"], [-130, 90, 40, 10, "#6a9a52"], [14, 44, 12, 4.5, "#86b464"], [-14, 44, 12, 4.5, "#86b464"]] as const)
      fm.add(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(r, ht, r * 0.7).translate(x, -0.05, z), col(c));
    // the two hill towns on the near hills: Modena (+x, screen left, blue-yellow) and Bologna (-x, screen right, red-white)
    for (const [sx, roofC] of [[1, "#c86a3a"], [-1, "#b8523a"]] as const) {
      const cx = 14 * sx, cz = 44, y0 = 3.6;
      for (let i = 0; i < 9; i++) { const x = cx + ((i % 3) - 1) * 2.3 + (i % 2) * 0.4, z = cz + (Math.floor(i / 3) - 1) * 2.2, ht = 2.0 + (i % 3) * 0.8;
        bx(fm, col(["#e8d2a8", "#d8b88a", "#f0dcb4"][i % 3]), x - 0.9, y0, z - 0.9, x + 0.9, y0 + ht, z + 0.9);
        fm.add(new THREE.ConeGeometry(1.35, 0.9, 4).rotateY(Math.PI / 4).translate(x, y0 + ht + 0.45, z), col(roofC)); }
      bx(fm, col("#d8c4a0"), cx - 0.7, y0, cz - 0.7, cx + 0.7, y0 + 8, cz + 0.7); // the town tower
      bx(fm, col("#c8b490"), cx - 4.4, y0 - 1, cz - 3.8, cx + 4.4, y0 + 1.1, cz - 3.5); // its wall
    }
    // cypresses and olive trees
    for (const [x, z] of [[-9, 18], [-11, 24], [9, 20], [12, 26], [-22, 30], [24, 34], [-5, 34], [6, 38]] as const) { fm.add(new THREE.CylinderGeometry(0.12, 0.16, 1, 6).translate(x, 0.5, z), col("#5a3a22")); fm.add(new THREE.ConeGeometry(0.9, 5.5, 8).translate(x, 3.6, z), col("#2f5a32")); }
    for (const [x, z] of [[-6, 14], [7, 13], [-16, 12], [17, 16]] as const) { fm.add(new THREE.CylinderGeometry(0.2, 0.3, 1.6, 6).translate(x, 0.8, z), col("#6a4a32")); fm.add(new THREE.SphereGeometry(1.4, 10, 8).scale(1, 0.7, 1).translate(x, 2.2, z), col("#7a9a5a")); }
    // the trophy pedestal (shot 2) and the Zappolino sign post (shot 7)
    bx(fm, col("#d8ccb4"), -6.4, 0, 0.8, -5.6, 0.7, 1.6); bx(fm, col("#e8dcc4"), -6.48, 0.7, 0.72, -5.52, 0.78, 1.68);
    // the same field one valley over for the two armies (shots 5 and 6) is just more grass: add a few trees there
    for (const ax of [-40, 40]) for (const [x, z] of [[-5, 16], [6, 20], [-8, 26], [9, 30]] as const) { fm.add(new THREE.CylinderGeometry(0.12, 0.16, 1, 6).translate(ax + x, 0.5, z), col("#5a3a22")); fm.add(new THREE.ConeGeometry(0.9, 5.5, 8).translate(ax + x, 3.6, z), col("#2f5a32")); }
    fm.build(Fm);
    for (const [x, z, c1, c2] of [[14, 44, "#2a5aa8", "#f4c83a"], [-14, 44, "#c8323a", "#f4f0e4"]] as const) {
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4).translate(1.1, 0, 0), new THREE.MeshLambertMaterial({ map: flagTex(x > 0 ? "modF" : "bolF", c1, c2, true), side: THREE.DoubleSide }));
      fl.position.set(x, 3.6 + 8 + 0.9, z); fl.rotation.y = x > 0 ? 0 : Math.PI; Fm.add(fl);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), col("#4a3a2a")); pole.position.set(x, 3.6 + 8 + 1.0, z); Fm.add(pole);
    }
    Fm.position.set(...FIELD); R.add(Fm);

    // ---- Bologna's walls: grass, a road, the crenellated wall with a gate and two towers, banners, the well ----
    const Wg = this.house, wb = new Batch();
    wb.add(quad(V(-200, -0.02, 200), V(200, -0.02, 200), V(200, -0.02, -200), V(-200, -0.02, -200), 50, 50), lam("grassHD", () => ({ map: gr })));
    wb.add(quad(V(-1.6, 0, 12), V(1.6, 0, 12), V(1.6, 0, -40), V(-1.6, 0, -40), 1, 12), lam("farmDirt", () => ({ map: dt })));
    const wallM = lam("bolWall", () => ({ map: stoneHD("bolWallHD", ["#c89a72", "#b88a64", "#d0a27a", "#a87e5a"], "#8a6a4c") }));
    bx(wb, wallM, -40, 0, 12, -1.8, 6, 13.6, 3); bx(wb, wallM, 1.8, 0, 12, 40, 6, 13.6, 3); bx(wb, wallM, -1.8, 4.2, 12, 1.8, 6, 13.6, 3);
    bx(wb, col("#1a1416"), -1.8, 0, 12.6, 1.8, 4.2, 13.6); // the gate opening
    for (let x = -39.5; x < 40; x += 1.2) bx(wb, wallM, x, 6, 12, x + 0.6, 6.7, 12.5);
    for (const sx of [-1, 1]) { bx(wb, wallM, sx * 3.4 - 1.6, 0, 11.4, sx * 3.4 + 1.6, 9, 14.2, 3); for (let i = 0; i < 4; i++) bx(wb, wallM, sx * 3.4 - 1.6 + i * 0.95, 9, 11.4, sx * 3.4 - 1.6 + i * 0.95 + 0.5, 9.7, 11.9); }
    // the well: stone ring, two posts, a crossbar and a little roof
    wb.add(new THREE.CylinderGeometry(0.75, 0.8, 0.8, 18, 1, true).translate(WELL[0] - WALLS[0], 0.4, WELL[2] - WALLS[2]), lam("wellStone", () => ({ map: stoneHD("wellHD", ["#b8b0a0", "#a8a090", "#c8c0b0", "#9a9284"], "#7a7468"), side: THREE.DoubleSide })));
    wb.add(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 18).translate(WELL[0] - WALLS[0], 0.6, WELL[2] - WALLS[2]), col("#1a2430"));
    for (const sx of [-1, 1]) bx(wb, col("#6a4a2a"), WELL[0] - WALLS[0] + sx * 0.72 - 0.06, 0, WELL[2] - WALLS[2] - 0.06, WELL[0] - WALLS[0] + sx * 0.72 + 0.06, 2.0, WELL[2] - WALLS[2] + 0.06);
    wb.add(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8).rotateZ(Math.PI / 2).translate(WELL[0] - WALLS[0], 1.75, WELL[2] - WALLS[2]), col("#6a4a2a"));
    { const wx = WELL[0] - WALLS[0], wz = WELL[2] - WALLS[2], rm = lam("wellRoof", () => ({ map: roofHD("#8a4a32", false), side: THREE.DoubleSide }));
      wb.add(quad(V(wx - 1.0, 1.95, wz - 0.75), V(wx + 1.0, 1.95, wz - 0.75), V(wx + 1.0, 2.45, wz), V(wx - 1.0, 2.45, wz), 1, 1), rm);
      wb.add(quad(V(wx + 1.0, 1.95, wz + 0.75), V(wx - 1.0, 1.95, wz + 0.75), V(wx - 1.0, 2.45, wz), V(wx + 1.0, 2.45, wz), 1, 1), rm); }
    for (const [x, z] of [[-9, 4], [10, 2], [-14, -4], [15, -6]] as const) { wb.add(new THREE.CylinderGeometry(0.12, 0.16, 1, 6).translate(x, 0.5, z), col("#5a3a22")); wb.add(new THREE.ConeGeometry(0.9, 5.5, 8).translate(x, 3.6, z), col("#2f5a32")); }
    wb.build(Wg);
    for (const x of [-7, 7]) { const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.8).rotateY(Math.PI).translate(x, 4.0, 11.95), new THREE.MeshLambertMaterial({ map: flagTex("bolB", "#c8323a", "#f4f0e4"), side: THREE.DoubleSide })); Wg.add(fl); }
    { const sg2 = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.8).rotateY(Math.PI).translate(0, 5.1, 11.95), new THREE.MeshLambertMaterial({ map: signTex("bolSign", "BOLOGNA", "", "#f4ead0", "#7a1a1a") })); Wg.add(sg2); }
    Wg.position.set(...WALLS); R.add(Wg);

    // ---- the study: stone walls, planks, bookshelves, the historians' table with a board, the poet's desk ----
    const Rg = this.lab, rb = new Batch();
    room(rb, lam("studyWall", () => ({ map: stoneHD("studyWallHD", ["#c8a87a", "#bc9c70", "#d0b084", "#b09068"], "#9a7c58") })), lam("fhFloor", () => ({ map: planksHD() })), "#5a3a22");
    for (const x of [2.0, 4.6]) for (let i = 0; i < 4; i++) { // shelves on the back wall (left half)
      bx(rb, col("#6a4a2a"), x - 1.2, 0.4 + i * 0.9, 5.4, x + 1.2, 0.48 + i * 0.9, 6.0);
      for (let j = 0; j < 10; j++) bx(rb, col(["#8a2a2a", "#2a4a6a", "#5a6a2a", "#7a5a2a", "#4a2a5a"][(i + j) % 5]), x - 1.1 + j * 0.22, 0.48 + i * 0.9, 5.5, x - 0.94 + j * 0.22, 0.48 + i * 0.9 + 0.55 + 0.1 * ((i * j) % 3), 5.95);
    }
    bx(rb, col("#7a5030"), -0.8, 0, 2.6, 2.0, 0.85, 3.8); bx(rb, col("#6a4428"), -0.9, 0.85, 2.5, 2.1, 0.92, 3.9); // the table
    for (const [x, z, c] of [[-0.3, 2.9, "#8a2a2a"], [0.2, 3.3, "#2a4a6a"], [1.4, 3.0, "#5a6a2a"]] as const) bx(rb, col(c), x, 0.92, z, x + 0.42, 1.04, z + 0.3);
    // the poet's desk (right half: -x)
    const px = POET[0] - ROOM[0], pz = POET[2] - ROOM[2];
    bx(rb, col("#6a4428"), px - 0.9, 0, pz + 0.3, px + 0.9, 0.9, pz + 1.1); bx(rb, col("#7a5030"), px - 1.0, 0.9, pz + 0.25, px + 1.0, 0.96, pz + 1.15);
    bx(rb, col("#f4ead0"), px - 0.35, 0.96, pz + 0.5, px + 0.15, 0.97, pz + 0.85); // paper
    rb.add(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8).translate(px + 0.6, 1.07, pz + 0.7), col("#f4f0e4")); // candle
    bx(rb, col("#bfe0f0"), px - 1.0, 1.6, 5.95, px + 1.0, 3.2, 6.0); bx(rb, col("#5a3a22"), px - 1.1, 1.5, 5.9, px + 1.1, 1.6, 6.0); // window
    rb.build(Rg);
    { const l = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glowM(8, 5, 1.6)); l.position.set(px + 0.6, 1.24, pz + 0.7); l.layers.set(NOINK); Rg.add(l); }
    { const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), glowM(6, 3.8, 1.6)); l.position.set(0.6, 4.4, 3.2); l.layers.set(NOINK); Rg.add(l); }
    Rg.position.set(...ROOM); R.add(Rg);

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
    const explain = id === 15 || id === 16;
    const inside = s.set === "room";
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
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = (s.set === "field" || s.set === "walls" || s.set === "town") && !explain && s.light !== "night"; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.street.visible = s.set === "town"; this.farm.visible = s.set === "field"; this.house.visible = s.set === "walls"; this.lab.visible = s.set === "room";
    this.fest.visible = s.set === "town" && !explain;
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
