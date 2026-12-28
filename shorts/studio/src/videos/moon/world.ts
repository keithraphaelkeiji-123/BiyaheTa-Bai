// "The Great Moon Hoax" (built from the Boston engine) as one three.js scene: sky, the 1835 New York street (brick and
// brownstone fronts, slate roofs, chimneys, the amber lamp of the explanation), the Sun's print shop (desk, the press,
// type cases), the Cape of Good Hope hill with Herschel's giant telescope and the hoax moon (pastel ground, lake, cone
// forest, crystal cliffs). update(id, f, camera) is a pure function of id + f.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri, Kit } from "./build";
import { ctex, cloudHD, cobbleHD, planksHD, facadeHD, roofHD, stoneHD, grassHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage } from "./cast";
import { FPS, SHOTS, STREET_W, OFFICE, CAPE, MOONSET, MOON_CAPE, V3, camAt, ShotDef } from "./story";

export const loadKit = () => Promise.resolve({} as Kit);

const col = (c: string) => lam("c" + c, () => ({ color: c }));
const bx = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) => b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile), m);
const glowM = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), fog: false });
const discTex = () => ctex("sunDisc2", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 52, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
/** the full moon: cream disc with soft grey seas and a few craters, soft edge */
const moonTex = () => ctex("moonFace", 512, 512, (g, r) => {
  const gr = g.createRadialGradient(256, 256, 236, 256, 256, 256); gr.addColorStop(0, "rgba(255,250,228,1)"); gr.addColorStop(1, "rgba(255,250,228,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "rgba(170,168,170,0.45)";
  for (const [x, y, rx, ry] of [[200, 190, 70, 50], [300, 230, 60, 70], [230, 320, 80, 40], [330, 340, 40, 35]]) { g.beginPath(); g.ellipse(x, y, rx, ry, 0.4, 0, 7); g.fill(); }
  for (let i = 0; i < 14; i++) { const x = 120 + r() * 270, y = 120 + r() * 270, rr = 6 + r() * 14; g.strokeStyle = "rgba(150,140,140,0.5)"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, rr, 0, 7); g.stroke(); }
});
const starTex = () => ctex("starDot", 64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.8)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
/** pastel moon ground: lilac dust with soft craters */
const moonGround = () => ctex("moonGround", 1024, 1024, (g, r) => {
  g.fillStyle = "#c8b8d8"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "240,228,250" : "150,130,180"},${0.06 + r() * 0.1})`; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 10 + r() * 60, 6 + r() * 30, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 26; i++) { const x = r() * 1024, y = r() * 1024, rr = 16 + r() * 40; g.strokeStyle = "rgba(120,100,150,0.35)"; g.lineWidth = 6; g.beginPath(); g.arc(x, y, rr, 0, 7); g.stroke(); g.strokeStyle = "rgba(255,250,255,0.3)"; g.beginPath(); g.arc(x + 3, y + 3, rr, 3.6, 5.6); g.stroke(); }
});
const lakeTex = () => ctex("moonLake", 512, 512, (g, r) => {
  g.fillStyle = "#4aa0c8"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${0.08 + r() * 0.12})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 20 + r() * 60, 2 + r() * 4, 0, 0, 7); g.fill(); }
});
/** a printed sign board */
const signTex = (key: string, text: string, sub: string, bg: string, fg: string) => ctex(key, 1024, 256, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 256); g.strokeStyle = fg; g.lineWidth = 12; g.strokeRect(14, 14, 996, 228);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 120px serif"; g.fillText(text, 512, sub ? 110 : 132);
  if (sub) { g.font = "bold 48px serif"; g.fillText(sub, 512, 200); }
});
const signMat = (key: string, text: string, sub: string, bg: string, fg: string) => lam("sign" + key, () => ({ map: signTex(key, text, sub, bg, fg) }));

/** the printing press: iron frame, platen, screw, flywheel; front faces -z */
const press = (b: Batch) => {
  const iron = col("#2e3038"), brass = lam("brass", () => ({ color: "#d8b04a" }));
  for (const x of [-0.9, 0.9]) bx(b, iron, x - 0.12, 0, -0.5, x + 0.12, 2.4, 0.5);
  bx(b, iron, -1.0, 2.2, -0.5, 1.0, 2.5, 0.5); bx(b, iron, -1.4, 0.8, -0.8, 1.4, 1.0, 0.8);
  bx(b, col("#e8e0cc"), -1.2, 1.0, -0.7, 1.2, 1.04, 0.7);
  b.add(new THREE.CylinderGeometry(0.08, 0.08, 1.0, 10).translate(0, 1.75, 0), brass);
  bx(b, iron, -0.7, 1.25, -0.45, 0.7, 1.4, 0.45);
  b.add(new THREE.TorusGeometry(0.6, 0.06, 8, 24).rotateY(Math.PI / 2).translate(1.2, 1.4, 0), iron);
  b.add(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 6).rotateZ(Math.PI / 2).translate(1.2, 1.4, 0).rotateX(0), brass);
};
/** the giant telescope: a long tube on an A-frame, aimed along dir from pivot */
const telescope = (g: THREE.Group, pivot: V3, dir: V3) => {
  const b = new Batch();
  const wood = col("#8a5a32"), brass = lam("brass", () => ({ color: "#d8b04a" })), tubeM = col("#3a4a6a");
  const [px, py, pz] = pivot;
  for (const s of [-1, 1]) { b.add(new THREE.CylinderGeometry(0.08, 0.1, Math.hypot(1.6, py), 8).rotateX(s * Math.atan2(1.6, py)).translate(px, py / 2, pz + s * 0.8), wood); }
  bx(b, wood, px - 0.3, 0, pz - 1.2, px + 0.3, 0.2, pz + 1.2);
  const tube = new THREE.CylinderGeometry(0.45, 0.32, 9.0, 20, 1, true).translate(0, 2.5, 0);
  const ring = (y: number) => new THREE.CylinderGeometry(0.5, 0.5, 0.18, 20).translate(0, y, 0);
  const geos: [THREE.BufferGeometry, THREE.Material][] = [[tube, tubeM], [ring(6.9), brass], [ring(3.0), brass], [ring(-1.9), brass], [new THREE.CylinderGeometry(0.1, 0.12, 0.5, 10).translate(0, -2.2, 0), brass]];
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
  const m = new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), q, new THREE.Vector3(1, 1, 1));
  for (const [geo, mat] of geos) b.add(geo.applyMatrix4(m), mat);
  b.add(new THREE.SphereGeometry(0.2, 10, 8).translate(px, py, pz), brass);
  b.build(g);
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
  private street = new THREE.Group(); private office = new THREE.Group(); private cape = new THREE.Group(); private moonset = new THREE.Group();
  private stars: THREE.Points; private moon: THREE.Sprite;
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

    // ---- the New York street ----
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
    // the Sun's office front and the printer's, two signboards over doors on the south side
    sb.add(quad(V(-2.4, 3.2, STREET_W - 0.04), V(-5.6, 3.2, STREET_W - 0.04), V(-5.6, 4.0, STREET_W - 0.04), V(-2.4, 4.0, STREET_W - 0.04)), signMat("sun", "THE SUN", "", "#1e2440", "#f4d27a"));
    sb.add(quad(V(5.6, 3.2, STREET_W - 0.04), V(2.4, 3.2, STREET_W - 0.04), V(2.4, 4.0, STREET_W - 0.04), V(5.6, 4.0, STREET_W - 0.04)), signMat("printer", "PRINTER", "", "#5a2a22", "#f4ead0"));
    const ab = new Batch();
    bx(ab, col("#2a2a30"), -0.07, 0, -0.07, 0.07, 3.3, 0.07); bx(ab, col("#2a2a30"), -0.07, 3.2, -0.07, 0.6, 3.3, 0.07);
    ab.build(this.amberPost); this.amberPost.position.set(0.9, 0, -1.3); S.add(this.amberPost);
    this.amber = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), glowM(7, 3.6, 1.0)); this.amber.position.set(1.5, 3.0, -1.3); this.amber.layers.set(NOINK); S.add(this.amber);
    sb.build(S);
    R.add(S);

    // ---- the Sun's print shop ----
    const Og = this.office, ob = new Batch();
    const brickM = lam("fhBrick", () => ({ map: stoneHD("fhBrickHD", ["#9a5a40", "#8a4e38", "#a4644a", "#7e4634"], "#6a4a3a") }));
    bx(ob, lam("fhFloor", () => ({ map: planksHD() })), -7, -0.2, -9, 7, 0, 6, 2);
    bx(ob, brickM, -7.2, 0, -9, -7, 6, 6, 3); bx(ob, brickM, 7, 0, -9, 7.2, 6, 6, 3); bx(ob, brickM, -7, 0, 6, 7, 6, 6.2, 3); bx(ob, brickM, -7, 0, -9.2, 7, 6, -9, 3);
    bx(ob, col("#4a2e1a"), -7, 6, -9, 7, 6.3, 6); for (let z = -8; z <= 5; z += 2.6) bx(ob, col("#5a3a22"), -7, 5.6, z - 0.15, 7, 6, z + 0.15);
    ob.add(quad(V(1.6, 3.6, 5.95), V(-1.6, 3.6, 5.95), V(-1.6, 4.4, 5.95), V(1.6, 4.4, 5.95)), signMat("sunIn", "THE SUN", "ONE CENT", "#1e2440", "#f4d27a"));
    // the editor's desk (centre, front edge toward -z) with paper stacks; type cases on the right wall
    bx(ob, col("#6a4428"), -1.2, 0.0, 2.3, 1.2, 0.85, 3.1); bx(ob, col("#7a5030"), -1.3, 0.85, 2.2, 1.3, 0.92, 3.2);
    for (let i = 0; i < 3; i++) bx(ob, col("#efe6d0"), -1.0 + i * 0.35, 0.92, 2.5, -0.75 + i * 0.35, 1.0 + i * 0.06, 2.85);
    for (let i = 0; i < 4; i++) bx(ob, col("#7a5030"), 6.4, 0.6 + i * 0.5, -3 + 0.0, 6.95, 0.62 + i * 0.5, 2.0);
    const pressG = new Batch(); press(pressG);
    const pg = new THREE.Group(); pressG.build(pg); pg.position.set(-3.0, 0, 3.0); Og.add(pg);
    ob.build(Og);
    for (const x of [-3.5, 2.5]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), glowM(6, 3.8, 1.6)); l.position.set(x, 4.6, 1.0); l.layers.set(NOINK); Og.add(l); }
    Og.position.set(...OFFICE); R.add(Og);

    // ---- the Cape of Good Hope: a grassy hilltop, a little observatory hut, the giant telescope, Table Mountain far off ----
    const Cg = this.cape, cb = new Batch();
    const gr = grassHD(); gr.wrapS = gr.wrapT = THREE.RepeatWrapping;
    cb.add(quad(V(-200, 0, 200), V(200, 0, 200), V(200, 0, -200), V(-200, 0, -200), 60, 60), lam("grassHD", () => ({ map: gr })));
    bx(cb, col("#e8dcc0"), 2.2, 0, 3.0, 5.4, 2.6, 6.0); // whitewashed hut
    cb.add(new THREE.SphereGeometry(1.7, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(3.8, 2.6, 4.5), col("#b8b8c0"));
    bx(cb, col("#5a3a22"), 3.4, 0, 2.98, 4.2, 1.9, 3.0);
    const mtn = new THREE.CylinderGeometry(60, 80, 34, 7).translate(-40, 17, 260); cb.add(mtn, col("#6a7a8a"));
    bx(cb, col("#8a7a6a"), -10, 0, 40, 30, 0.6, 44);
    cb.build(Cg);
    telescope(Cg, [0, 1.6, 3.0], MOON_CAPE);
    const hl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.6).rotateY(Math.PI).translate(3.0, 1.3, 2.99), glowM(4, 2.8, 1.2)); hl.layers.set(NOINK); Cg.add(hl);
    Cg.position.set(...CAPE); R.add(Cg);

    // ---- the hoax moon: lilac ground, a blue lake, cone forests, crystal cliffs ----
    const Mg = this.moonset, mb = new Batch();
    const mg = moonGround(); mg.wrapS = mg.wrapT = THREE.RepeatWrapping;
    mb.add(quad(V(-200, 0, 200), V(200, 0, 200), V(200, 0, -200), V(-200, 0, -200), 30, 30), lam("moonGround", () => ({ map: mg })));
    const lk = lakeTex(); lk.wrapS = lk.wrapT = THREE.RepeatWrapping;
    mb.add(new THREE.CircleGeometry(4.6, 40).rotateX(-Math.PI / 2).scale(1.5, 1, 1).translate(-3, 0.03, 10), lam("moonLake", () => ({ map: lk })));
    const TREE = ["#4aa86a", "#3a9a8a", "#6ab84a", "#2a8a6a"];
    for (let i = 0; i < 60; i++) {
      const row = i % 3, x = -16 + (i * 7.3) % 32 + row * 0.9, z = [4.5, 7.5, 11.5][row] + ((i * 3.1) % 1.5);
      if (Math.hypot((x + 3) / 1.5, z - 10) < 5.2) continue;
      const hgt = 2.2 + (i % 4) * 0.7;
      mb.add(new THREE.ConeGeometry(0.7 + (i % 3) * 0.2, hgt, 7).translate(x, 0.5 + hgt / 2, z), col(TREE[i % 4]));
      mb.add(new THREE.CylinderGeometry(0.12, 0.15, 0.6, 6).translate(x, 0.3, z), col("#7a5a7a"));
    }
    // the crystal cliff where the bat people live (behind the meadow, +z)
    const cliffM = col("#9a7ab8");
    for (let i = 0; i < 9; i++) { const x = -12 + i * 3, hgt = 6 + (i % 3) * 2.5; mb.add(new THREE.CylinderGeometry(1.4, 2.2, hgt, 6).translate(x, hgt / 2, 16 + (i % 2) * 1.5), cliffM); }
    const CRY = ["#c86ad8", "#8a6ae8", "#e86aa8"];
    for (let i = 0; i < 14; i++) { const x = -10 + i * 1.6, hgt = 1.2 + (i % 3) * 0.8; mb.add(new THREE.ConeGeometry(0.35, hgt, 5).translate(x, hgt / 2, 13.5 + (i % 2)), col(CRY[i % 3])); }
    mb.build(Mg);
    Mg.position.set(...MOONSET); R.add(Mg);

    // ---- night sky: stars + the moon disc ----
    const sp: number[] = [];
    for (let i = 0; i < 700; i++) { const u = (Math.sin(i * 12.9898) * 43758.5453) % 1, v = (Math.sin(i * 78.233) * 12345.678) % 1; const az = Math.abs(u) * Math.PI * 2, el = 0.08 + Math.abs(v) * 1.4; sp.push(Math.cos(el) * Math.cos(az) * 900, Math.sin(el) * 900, Math.cos(el) * Math.sin(az) * 900); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ map: starTex(), color: new THREE.Color(2.2, 2.2, 2.4), size: 5, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
    this.stars.frustumCulled = false; this.stars.layers.set(NOINK); R.add(this.stars);
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex(), color: new THREE.Color(2.2, 2.1, 1.8), fog: false, depthWrite: false }));
    this.moon.frustumCulled = false; this.moon.layers.set(NOINK); R.add(this.moon);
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
    const inside = s.set === "office";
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
    if (s.set === "moon") { TONE.uShadeCol.value.set(0.42, 0.3, 0.55); TONE.uShadeLift.value.set(0.08, 0.05, 0.12); }
    // ---- sky ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((hx, i) => untone(hx, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    if (s.set === "moon") {
      const mc = ["#f0c8e8", "#d8a8e0", "#9a78d0", "#5a4aa8", "#2a2a70"]; mc.forEach((hx, i) => untone(hx, su["c" + i].value));
      this.fog.color.setRGB(0.75, 0.6, 0.85); this.fog.near = 20; this.fog.far = 160;
    }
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
    this.disc.visible = s.light === "golden";
    if (this.disc.visible) {
      const dir = new THREE.Vector3().copy(sunDir).setY(0.08).normalize(); dm.color.setRGB(6.0, 4.4, 2.4);
      this.disc.position.copy(cam.position).addScaledVector(dir, 900); this.disc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.6)));
    }
    const night = s.light === "night" && !explain;
    this.stars.visible = night || s.set === "moon"; this.stars.position.copy(cam.position);
    (this.stars.material as THREE.PointsMaterial).size = s.set === "moon" ? 3 : 5;
    this.moon.visible = !!s.moon;
    if (s.moon) { const dir = new THREE.Vector3(...s.moon).normalize(); this.moon.position.copy(cam.position).addScaledVector(dir, 900); this.moon.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(5.5))); }
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = (s.set === "city" || s.set === "cape") && !explain && s.light !== "night"; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.street.visible = s.set === "city"; this.office.visible = s.set === "office"; this.cape.visible = s.set === "cape"; this.moonset.visible = s.set === "moon";
    for (const m of this.lanterns) m.visible = s.light === "night" && !explain;
    this.amber.visible = explain; this.amberPost.visible = explain; this.amberPost.position.set(id === 14 ? -2.4 : 0.9, 0, id === 14 ? 2.6 : -1.3); this.amber.position.set(this.amberPost.position.x + 0.6, 3.0, this.amberPost.position.z);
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
