// "Tarrare's Spy Mission" as one three.js scene: sky, the French army camp (grass, rows of white canvas tents,
// tricolour flags, a campfire, the show barrel, the ration cauldron, the general's tent and the surgeon's tent), the
// border road (dirt road, the striped Prussian border post and barrier, fences, a field), the German village
// (cobbled street of half-timbered houses, the amber lamp of the explanation) and the Prussian guardroom (stone walls,
// a heavy table, a stool, a barred window, a lantern). update(id, f, camera) is a pure function of id + f.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri, Kit } from "./build";
import { ctex, cloudHD, cobbleHD, planksHD, facadeHD, roofHD, stoneHD, grassHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage } from "./cast";
import { FPS, SHOTS, STREET_W, CAMP, FRONT, VILLAGE, GUARD, BARREL, RATION, GTENT, MED, camAt, ShotDef } from "./story";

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

const SHUT = ["#2f4f3f", "#1f2f4a", "#6a2a2a"];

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
  private camp = new THREE.Group(); private front = new THREE.Group(); private village = new THREE.Group(); private guard = new THREE.Group();
  private lanterns: THREE.Mesh[] = []; private amber: THREE.Mesh; private amberPost = new THREE.Group();
  private fire: THREE.Mesh[] = []; private flags: THREE.Mesh[] = []; private guardGlow: THREE.Mesh[] = [];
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
    const leaf = col("#4f8a3a"), leaf2 = col("#3f7a3a"), trunk = col("#6a4a2e"), wood = col("#8a5a32"), darkWood = col("#5a3a22"), iron = col("#3a3a40");
    const flagM = lam("tricolour", () => ({ map: tricolour(), side: THREE.DoubleSide }));

    // ---- the camp ----
    const C = this.camp, cb = new Batch();
    cb.add(quad(V(-160, 0, 160), V(160, 0, 160), V(160, 0, -160), V(-160, 0, -160), 80, 80), grassM);
    const rows: [number, number][] = [];
    for (const z of [-15, 16, 24, 32]) for (let x = -44; x <= 44; x += 6.5) rows.push([x + (z % 2 ? 1.5 : 0), z]);
    for (const [x, z] of rows) {
      if (Math.abs(x - GTENT[0]) < 5 && z === 16) continue;
      if (Math.abs(x - MED[0]) < 5 && z === 16) continue;
      tentF(cb, x, z, 3.2, 3.6, 2.4, canvas, door);
    }
    tent(cb, -26, -6, 3.6, 3.0, 2.3, canvas, door); tent(cb, 14, -7, 3.6, 3.0, 2.3, canvas, door);
    // the general's tent (big, striped door) and the surgeon's tent
    tentF(cb, GTENT[0], GTENT[2] + 2.2, 5.2, 4.2, 3.4, canvas, col("#2a3a6a"));
    tentF(cb, MED[0], MED[2] + 2.0, 4.4, 4.0, 3.0, canvas, col("#5a4a3a"));
    // flag poles
    for (const [x, z] of [[GTENT[0] + 3.4, GTENT[2] + 0.6], [-20, 12], [22, 12], [-2, 20], [MED[0] - 3, MED[2] + 0.4]] as const) {
      cb.add(new THREE.CylinderGeometry(0.05, 0.06, 6, 6).translate(x, 3, z), wood);
      const fm = mesh(new THREE.PlaneGeometry(1.6, 1.05).translate(0.82, 0, 0), flagM, C, false); fm.position.set(x, 5.4, z); this.flags.push(fm);
    }
    // campfire beside the meeting spot (shot 1): stones, logs, a glowing heart
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; cb.add(new THREE.SphereGeometry(0.16, 6, 5).scale(1, 0.7, 1).translate(2.6 + 0.55 * Math.cos(a), 0.08, 1.6 + 0.55 * Math.sin(a)), col("#8a8478")); }
    for (const r of [0.4, -0.5, 1.4]) cb.add(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 6).rotateZ(Math.PI / 2).rotateY(r).translate(2.6, 0.12, 1.6), darkWood);
    for (let i = 0; i < 3; i++) { const fl = new THREE.Mesh(new THREE.ConeGeometry(0.22 - i * 0.05, 0.7 - i * 0.12, 7), glowM(7, 3.2, 0.8)); fl.position.set(2.6 + (i - 1) * 0.12, 0.35, 1.6 + (i % 2) * 0.08); fl.layers.set(NOINK); C.add(fl); this.fire.push(fl); }
    // the show barrel (shot 2) and two crates
    cb.add(new THREE.CylinderGeometry(0.42, 0.38, 0.95, 14).translate(BARREL[0] + 0.9, 0.475, BARREL[2] + 0.1), wood);
    for (const y of [0.15, 0.8]) cb.add(new THREE.TorusGeometry(0.42, 0.03, 4, 16).rotateX(Math.PI / 2).translate(BARREL[0] + 0.9, y, BARREL[2] + 0.1), iron);
    bx(cb, lam("crateW", () => ({ color: "#9a6a40" })), BARREL[0] - 1.9, 0, BARREL[2] + 0.4, BARREL[0] - 1.2, 0.6, BARREL[2] + 1.0);
    // the ration cauldron (shot 3) on its tripod
    const cx = RATION[0] - 1.4, cz = RATION[2] + 0.5;
    cb.add(new THREE.SphereGeometry(0.5, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(cx, 0.95, cz), iron);
    cb.add(new THREE.CircleGeometry(0.48, 14).rotateX(-Math.PI / 2).translate(cx, 0.93, cz), col("#a8783a"));
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; cb.add(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 5).rotateZ(0.25).rotateY(a).translate(cx + 0.55 * Math.cos(a), 0.9, cz + 0.55 * Math.sin(a)), darkWood); }
    bx(cb, wood, RATION[0] + 0.4, 0, RATION[2] + 1.2, RATION[0] + 3.4, 0.8, RATION[2] + 1.8); // serving table
    // the table in front of the general's tent (shot 5)
    const tx = GTENT[0] - 0.4, tz = GTENT[2] - 1.35;
    bx(cb, wood, tx - 0.75, 0.78, tz - 0.4, tx + 0.75, 0.86, tz + 0.4);
    for (const [dx, dz] of [[-0.68, -0.33], [0.68, -0.33], [-0.68, 0.33], [0.68, 0.33]]) bx(cb, darkWood, tx + dx - 0.04, 0, tz + dz - 0.04, tx + dx + 0.04, 0.78, tz + dz + 0.04);
    // trees + hills around the camp
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, d = 55 + (i % 4) * 9; tree(cb, Math.cos(a) * d, Math.sin(a) * d, 1.6 + (i % 3) * 0.4, i % 2 ? leaf : leaf2, trunk); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; cb.add(new THREE.SphereGeometry(60, 16, 8).scale(1.6, 0.22, 1).translate(Math.cos(a) * 150, -2, Math.sin(a) * 150), col(i % 2 ? "#6aa04a" : "#5a9446")); }
    cb.build(C);
    C.position.set(...CAMP); R.add(C);

    // ---- the border road ----
    const F = this.front, fb = new Batch();
    fb.add(quad(V(-160, 0, 160), V(160, 0, 160), V(160, 0, -160), V(-160, 0, -160), 80, 80), grassM);
    const dt = dirtTex(); dt.wrapS = dt.wrapT = THREE.RepeatWrapping;
    fb.add(quad(V(-160, 0.01, 1.6), V(160, 0.01, 1.6), V(160, 0.01, -1.6), V(-160, 0.01, -1.6), 64, 1), lam("dirtRoad", () => ({ map: dt })));
    const ft = fieldTex(); ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
    fb.add(quad(V(-60, 0.02, 40), V(60, 0.02, 40), V(60, 0.02, 4), V(-60, 0.02, 4), 12, 4), lam("wheat", () => ({ map: ft })));
    for (let x = -60; x <= 60; x += 2.4) { bx(fb, wood, x - 0.06, 0, 3.0, x + 0.06, 1.0, 3.12); }
    bx(fb, wood, -60, 0.75, 3.02, 60, 0.85, 3.1); bx(fb, wood, -60, 0.4, 3.02, 60, 0.48, 3.1);
    // the Prussian border post (striped pole with a little roof) and a striped barrier arm lifted up
    const stripe = lam("stripe", () => ({ map: stripeTex() }));
    fb.add(new THREE.CylinderGeometry(0.13, 0.13, 2.6, 10).translate(-0.4, 1.3, -2.4), stripe);
    fb.add(new THREE.ConeGeometry(0.3, 0.35, 4).rotateY(Math.PI / 4).translate(-0.4, 2.78, -2.4), col("#1e1e24"));
    fb.add(new THREE.CylinderGeometry(0.1, 0.1, 1.0, 8).translate(1.9, 0.5, -2.1), iron);
    const arm = new THREE.CylinderGeometry(0.07, 0.07, 3.4, 8); arm.rotateZ(-1.15); arm.translate(1.9 - 1.55 * Math.sin(-1.15) * 0.5, 1.0 + 1.7 * Math.cos(1.15), -2.1);
    fb.add(arm, stripe);
    // a sentry box
    bx(fb, col("#1e1e24"), -2.6, 0, -3.4, -1.6, 2.4, -2.6); bx(fb, col("#f2eee4"), -2.5, 0.2, -3.42, -1.7, 2.2, -3.38);
    for (let i = 0; i < 18; i++) tree(fb, -50 + i * 6.5, 14 + (i % 3) * 7, 1.6 + (i % 2) * 0.5, i % 2 ? leaf : leaf2, trunk);
    for (let i = 0; i < 10; i++) tree(fb, -40 + i * 9, -12 - (i % 3) * 6, 1.8, leaf2, trunk);
    for (let i = 0; i < 6; i++) fb.add(new THREE.SphereGeometry(60, 16, 8).scale(1.6, 0.22, 1).translate(-150 + i * 60, -2, 120), col(i % 2 ? "#6aa04a" : "#5a9446"));
    fb.build(F);
    F.position.set(...FRONT); R.add(F);

    // ---- the German village ----
    const S = this.village, sb = new Batch();
    const cob = cobbleHD(); cob.wrapS = cob.wrapT = THREE.RepeatWrapping;
    sb.add(quad(V(-70, 0, STREET_W + 0.2), V(90, 0, STREET_W + 0.2), V(90, 0, -STREET_W - 0.2), V(-70, 0, -STREET_W - 0.2), 56, 4), lam("cobbleHD", () => ({ map: cob })));
    bx(sb, col("#7a8a5a"), -400, -0.08, -400, 400, -0.04, 400);
    let k = 0;
    const WALL = ["#efe2c6", "#e8d4b0", "#f2e6d0", "#e4caa4"];
    for (const side of [-1, 1]) for (let x = -46; x < 80; k++) {
      const w = 5.4 + (k % 3) * 1.0, ht = 6.4 + (k % 4) * 1.0, d = 9, rh = w * 0.7;
      const z0 = side * STREET_W, z1 = side * (STREET_W + d), x0 = x, x1 = x + w;
      const front = lam(`vf${k}`, () => ({ map: facadeHD(`vf${k}`, w, ht, { wall: WALL[k % 4], shutter: SHUT[k % 3], door: true, timber: true }) }));
      const sideM = col(["#d8c4a0", "#cbb58e", "#e0cca8"][k % 3]);
      if (side > 0) sb.add(quad(V(x1, 0, z0), V(x0, 0, z0), V(x0, ht, z0), V(x1, ht, z0)), front);
      else sb.add(quad(V(x0, 0, z0), V(x1, 0, z0), V(x1, ht, z0), V(x0, ht, z0)), front);
      bx(sb, sideM, x0, 0, Math.min(z0, z1) + (side > 0 ? 0.01 : 0), x1, ht, Math.max(z0, z1) - (side < 0 ? 0.01 : 0));
      // steep tiled roof with the ridge along x, a dormer-ish chimney
      const zz0 = Math.min(z0, z1) - (side < 0 ? 0 : 0.4), zz1 = Math.max(z0, z1) + (side > 0 ? 0 : 0.4), zm = (Math.min(z0, z1) + Math.max(z0, z1)) / 2;
      const rm = lam("tileRoof", () => ({ map: roofHD("#a8523a", false), side: THREE.DoubleSide }));
      sb.add(quad(V(x0 - 0.2, ht, zz0), V(x1 + 0.2, ht, zz0), V(x1 + 0.2, ht + rh, zm), V(x0 - 0.2, ht + rh, zm), w / 3, 2), rm);
      sb.add(quad(V(x1 + 0.2, ht, zz1), V(x0 - 0.2, ht, zz1), V(x0 - 0.2, ht + rh, zm), V(x1 + 0.2, ht + rh, zm), w / 3, 2), rm);
      sb.add(tri(V(x0, ht, Math.min(z0, z1)), V(x0, ht + rh, zm), V(x0, ht, Math.max(z0, z1))), sideM); sb.add(tri(V(x1, ht, Math.max(z0, z1)), V(x1, ht + rh, zm), V(x1, ht, Math.min(z0, z1))), sideM);
      if (k % 2) bx(sb, col("#9a6a50"), x1 - 1.2, ht + rh - 1.4, zm - 0.4, x1 - 0.5, ht + rh + 0.8, zm + 0.4);
      if (k % 2 === 0) {
        const lz = z0 - side * 0.35, xm = (x0 + x1) / 2;
        bx(sb, col("#2f2a2a"), xm + 1.2 - 0.05, 2.9, lz - 0.05, xm + 1.2 + 0.05, 3.25, lz + 0.05);
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), glowM(4, 2.4, 0.9)); b.position.set(xm + 1.2, 3.0, lz); b.layers.set(NOINK); S.add(b); this.lanterns.push(b);
      }
      x += w + 0.02;
    }
    // a well in the street
    sb.add(new THREE.CylinderGeometry(0.7, 0.75, 0.8, 16, 1, true).translate(-6, 0.4, 2.0), lam("wellStone", () => ({ map: stoneHD("wellHD", ["#b8b0a0", "#a8a090", "#c4bcac", "#9c9484"], "#7a7468"), side: THREE.DoubleSide })));
    for (const dx of [-0.65, 0.65]) bx(sb, darkWood, -6 + dx - 0.05, 0.8, 1.95, -6 + dx + 0.05, 2.1, 2.05);
    sb.add(new THREE.ConeGeometry(1.0, 0.6, 4).rotateY(Math.PI / 4).translate(-6, 2.35, 2.0), col("#a8523a"));
    const ab = new Batch();
    bx(ab, col("#2a2a30"), -0.07, 0, -0.07, 0.07, 3.3, 0.07); bx(ab, col("#2a2a30"), -0.07, 3.2, -0.07, 0.6, 3.3, 0.07);
    ab.build(this.amberPost); this.amberPost.position.set(0.9, 0, -1.3); S.add(this.amberPost);
    this.amber = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), glowM(7, 3.6, 1.0)); this.amber.position.set(1.5, 3.0, -1.3); this.amber.layers.set(NOINK); S.add(this.amber);
    sb.build(S);
    S.position.set(...VILLAGE); R.add(S);

    // ---- the Prussian guardroom ----
    const Gg = this.guard, gb = new Batch();
    const wallM = lam("guardStone", () => ({ map: stoneHD("guardHD", ["#a89a86", "#9c8e7a", "#b4a692", "#8f8270"], "#6a5e50") }));
    bx(gb, lam("guardFloor", () => ({ map: planksHD() })), -5, -0.2, -6, 5, 0, 6, 2);
    bx(gb, wallM, -5.2, 0, -6, -5, 4.4, 6, 2); bx(gb, wallM, 5, 0, -6, 5.2, 4.4, 6, 2); bx(gb, wallM, -5, 0, 4.0, 5, 4.4, 4.2, 2); bx(gb, wallM, -5, 0, -6.2, 5, 4.4, -6, 2);
    bx(gb, col("#3a2a1c"), -5, 4.4, -6, 5, 4.7, 6);
    for (let x = -4; x <= 4; x += 2) bx(gb, col("#4a3422"), x - 0.15, 4.0, -6, x + 0.15, 4.4, 4.0);
    // the heavy table, the stool, a bench, a rifle rack
    bx(gb, wood, -0.95, 0.84, -0.05, 0.95, 0.94, 0.85);
    for (const [dx, dz] of [[-0.85, 0.05], [0.85, 0.05], [-0.85, 0.75], [0.85, 0.75]]) bx(gb, darkWood, dx - 0.06, 0, dz - 0.06, dx + 0.06, 0.84, dz + 0.06);
    gb.add(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 12).translate(-1.6, 0.5, 1.4), wood);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; gb.add(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 5).translate(-1.6 + 0.16 * Math.cos(a), 0.25, 1.4 + 0.16 * Math.sin(a)), darkWood); }
    bx(gb, wood, 2.6, 0.45, 3.2, 4.8, 0.55, 3.8); bx(gb, darkWood, 2.7, 0, 3.3, 2.8, 0.45, 3.7); bx(gb, darkWood, 4.6, 0, 3.3, 4.7, 0.45, 3.7);
    bx(gb, darkWood, -4.4, 0.5, 3.75, -2.2, 0.6, 3.98); bx(gb, darkWood, -4.4, 1.5, 3.75, -2.2, 1.6, 3.98);
    for (let i = 0; i < 5; i++) bx(gb, col("#3a3a3e"), -4.2 + i * 0.45, 0.3, 3.85, -4.15 + i * 0.45, 2.1, 3.9);
    gb.build(Gg);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.6).rotateY(Math.PI).translate(1.8, 2.7, 3.98), new THREE.MeshBasicMaterial({ map: barsTex(), color: new THREE.Color(1.6, 1.5, 1.3), fog: false }));
    win.layers.set(NOINK); Gg.add(win);
    const lan = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), glowM(7, 4.2, 1.6)); lan.position.set(0.55, 1.1, 0.55); lan.layers.set(NOINK); Gg.add(lan); this.guardGlow.push(lan);
    mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.08, 8).translate(0.55, 0.98, 0.55), iron, Gg, false);
    for (const x of [-2.5, 2.5]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), glowM(6, 3.6, 1.4)); l.position.set(x, 3.0, 3.85); l.layers.set(NOINK); Gg.add(l); this.guardGlow.push(l); }
    Gg.position.set(...GUARD); R.add(Gg);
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
    const explain = id === 12 || id === 13;
    const inside = s.set === "guard";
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
    if (s.set === "camp" || s.set === "front") { this.fog.near = 40; this.fog.far = 300; }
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
    this.camp.visible = s.set === "camp"; this.front.visible = s.set === "front"; this.village.visible = s.set === "village"; this.guard.visible = inside;
    for (const m of this.lanterns) m.visible = s.light === "night" && !explain;
    this.amber.visible = explain; this.amberPost.visible = explain;
    this.fire.forEach((m, i) => { const k = 1 + 0.18 * Math.sin(t * 17 + i * 2.1); m.scale.set(1, k, 1); });
    this.flags.forEach((m, i) => { m.rotation.y = 0.25 * Math.sin(t * 2.2 + i) - 0.3; });
    for (const [i, g] of this.guardGlow.entries()) (g.material as THREE.MeshBasicMaterial).color.setRGB(6.5 + 0.6 * Math.sin(t * 7 + i * 1.7), 3.9, 1.5);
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
