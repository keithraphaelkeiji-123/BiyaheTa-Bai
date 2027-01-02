// "Dagen H" (built from the Bucket engine) as one three.js scene: sky, the town street (a 1960s Stockholm street:
// asphalt with lane lines, pavements, shop fronts; by night the foggy amber-lamp street of the explanation), the
// country road through the pine woods with the Norwegian border, the polling hall, and the traffic: low-poly toon cars,
// buses and a truck posed per frame from stage() (cast.ts). update(id, f, camera) is a pure function of id + f.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri, Kit } from "./build";
import { ctex, cloudHD, roofHD, stoneHD, grassHD, facadeHD, planksHD, cobbleHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage, CarPlace, Kind } from "./cast";
import { FPS, SHOTS, STREET_W, LANE, ROAD, HALL, BORDER_Z, camAt, ShotDef } from "./story";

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
const asphaltTex = () => ctex("asphalt", 1024, 1024, (g, r) => {
  g.fillStyle = "#7c776e"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "134,128,118" : "96,92,86"},${0.12 + r() * 0.2})`; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 10 + r() * 60, 6 + r() * 30, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 3000; i++) { g.fillStyle = r() > 0.5 ? "rgba(150,150,160,0.5)" : "rgba(60,60,66,0.5)"; g.fillRect(r() * 1024, r() * 1024, 2, 2); }
});
/** a Nordic cross flag: field colour, cross colour, optional inner cross (Norway) */
const nordicTex = (key: string, field: string, cross: string, inner = "") => ctex("nordic" + key, 320, 200, (g) => {
  g.fillStyle = field; g.fillRect(0, 0, 320, 200);
  g.fillStyle = cross; g.fillRect(90, 0, 50, 200); g.fillRect(0, 75, 320, 50);
  if (inner) { g.fillStyle = inner; g.fillRect(103, 0, 24, 200); g.fillRect(0, 88, 320, 24); }
  g.strokeStyle = "#241726"; g.lineWidth = 8; g.strokeRect(4, 4, 312, 192);
});
/** a printed sign board */
const signTex = (key: string, text: string, sub: string, bg: string, fg: string) => ctex(key, 1024, 256, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 256); g.strokeStyle = fg; g.lineWidth = 12; g.strokeRect(14, 14, 996, 228);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 120px sans-serif"; g.fillText(text, 512, sub ? 110 : 132);
  if (sub) { g.font = "bold 48px sans-serif"; g.fillText(sub, 512, 200); }
});
/** an interior room (floor, four walls, ceiling beams), centred on x, from z = -9 to 6 */
const room = (b: Batch, wallM: THREE.Material, floorM: THREE.Material, beamCol: string) => {
  bx(b, floorM, -7, -0.2, -9, 7, 0, 6, 2);
  bx(b, wallM, -7.2, 0, -9, -7, 6, 6, 3); bx(b, wallM, 7, 0, -9, 7.2, 6, 6, 3); bx(b, wallM, -7, 0, 6, 7, 6, 6.2, 3); bx(b, wallM, -7, 0, -9.2, 7, 6, -9, 3);
  bx(b, col(beamCol), -7, 6, -9, 7, 6.3, 6);
};

// ---------------- vehicles ----------------
/** a low-poly 1960s car / bus / truck, built along +z (front), on the ground; open windows so the drivers show */
const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), body = col(paint), chrome = col("#d8dce4"), dark = col("#2a2a32"), tyre = col("#1f1f24");
  const lights: THREE.Mesh[] = [];
  const wheel = (x: number, z: number, r: number) => { b.add(new THREE.CylinderGeometry(r, r, 0.22, 14).rotateZ(Math.PI / 2).translate(x, r, z), tyre); b.add(new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.24, 10).rotateZ(Math.PI / 2).translate(x, r, z), chrome); };
  if (kind === "car") {
    bx(b, body, -0.84, 0.32, -2.05, 0.84, 0.86, 2.05); // lower body
    bx(b, body, -0.8, 0.86, 0.75, 0.8, 0.96, 2.0); bx(b, body, -0.8, 0.86, -2.0, 0.8, 0.94, -1.05); // bonnet + boot lids
    bx(b, col("#3a2a2a"), -0.78, 0.86, -1.05, 0.78, 0.9, 0.75); // the open cabin floor/seats
    bx(b, body, -0.74, 1.4, -1.0, 0.74, 1.5, 0.62); // roof
    for (const x of [-0.72, 0.68]) for (const z of [-1.0, 0.58]) bx(b, body, x, 0.86, z, x + 0.05, 1.42, z + 0.05); // pillars
    bx(b, chrome, -0.86, 0.28, 2.02, 0.86, 0.44, 2.16); bx(b, chrome, -0.86, 0.28, -2.16, 0.86, 0.44, -2.02); // bumpers
    bx(b, chrome, -0.3, 0.5, 2.04, 0.3, 0.72, 2.07); // grille
    b.add(new THREE.TorusGeometry(0.17, 0.025, 6, 16).rotateX(-0.9).translate(0.36, 1.08, 0.42), dark); // steering wheel (left-hand drive)
    wheel(-0.82, 1.3, 0.32); wheel(0.82, 1.3, 0.32); wheel(-0.82, -1.3, 0.32); wheel(0.82, -1.3, 0.32);
    for (const x of [-0.58, 0.58]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), glowM(1.0, 1.0, 0.9)); l.position.set(x, 0.7, 2.06); g.add(l); lights.push(l); }
    for (const x of [-0.62, 0.62]) bx(b, col("#c8323a"), x - 0.1, 0.6, -2.08, x + 0.1, 0.74, -2.04);
  } else if (kind === "truck") {
    bx(b, body, -1.05, 0.45, 1.6, 1.05, 1.5, 3.2); bx(b, body, -1.0, 1.5, 1.7, 1.0, 2.5, 2.9); // bonnet + cab
    bx(b, col("#8ab0d0"), -0.9, 1.75, 2.9, 0.9, 2.35, 2.92); // windscreen
    bx(b, col("#d8cfb8"), -1.2, 0.6, -4.0, 1.2, 3.4, 1.5); // the high load box (blocks the view)
    bx(b, dark, -1.1, 0.4, -4.0, 1.1, 0.6, 3.2);
    wheel(-1.05, 2.4, 0.45); wheel(1.05, 2.4, 0.45); wheel(-1.05, -2.8, 0.45); wheel(1.05, -2.8, 0.45);
  } else {
    const doorX = kind === "busL" ? 1.21 : -1.21; // busL: doors on the left (old), busR: on the right (new)
    bx(b, body, -1.2, 0.45, -4.6, 1.2, 1.55, 4.6); bx(b, col("#f0e6d0"), -1.2, 1.55, -4.6, 1.2, 2.55, 4.6); bx(b, body, -1.22, 2.55, -4.6, 1.22, 2.9, 4.6);
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) { const z = -4.1 + i * 1.42; bx(b, col("#2a3a52"), sx * 1.2 - 0.01, 1.7, z, sx * 1.2 + 0.01, 2.4, z + 1.1); }
    bx(b, col("#2a3a52"), -1.0, 1.6, 4.6, 1.0, 2.45, 4.62); // windscreen
    for (const z of [3.2, -0.6]) bx(b, col("#f4c83a"), doorX - 0.03, 0.5, z - 0.5, doorX + 0.03, 2.5, z + 0.5), bx(b, col("#1f2a3a"), doorX - 0.04, 0.6, z - 0.4, doorX + 0.04, 2.4, z + 0.4);
    bx(b, chrome, -1.22, 0.4, 4.6, 1.22, 0.6, 4.72);
    wheel(-1.15, 3.0, 0.48); wheel(1.15, 3.0, 0.48); wheel(-1.15, -3.0, 0.48); wheel(1.15, -3.0, 0.48);
    for (const x of [-0.85, 0.85]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), glowM(1.0, 1.0, 0.9)); l.position.set(x, 0.85, 4.66); g.add(l); lights.push(l); }
  }
  b.build(g);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh && !lights.includes(o as THREE.Mesh)) { o.castShadow = true; o.receiveShadow = true; } });
  for (const l of lights) l.layers.set(NOINK);
  return { g, lights };
};

const SHUT = ["#2f4f3f", "#1f2f4a", "#4a2a2a"];
const WALLC = ["#d8b88a", "#b8705a", "#c9b49a", "#e0c8a0"];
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
  private street = new THREE.Group(); private road = new THREE.Group(); private hall = new THREE.Group();
  private stars: THREE.Points;
  private lanterns: THREE.Mesh[] = []; private amber: THREE.Mesh; private amberPost = new THREE.Group();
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
    const asp = asphaltTex(); asp.wrapS = asp.wrapT = THREE.RepeatWrapping;
    const aspM = lam("asphalt", () => ({ map: asp }));
    const lineM = col("#f4f0e4");

    // ---- the town street: asphalt, lane lines, pavements, shop fronts with lanterns ----
    const S = this.street, sb = new Batch();
    const PW = STREET_W - 1.4; // pavement edge
    sb.add(quad(V(-70, 0, PW), V(100, 0, PW), V(100, 0, -PW), V(-70, 0, -PW), 40, 3), aspM);
    bx(sb, col("#8a8478"), -400, -0.08, -400, 400, -0.04, 400);
    const cob = cobbleHD(); cob.wrapS = cob.wrapT = THREE.RepeatWrapping;
    const cobM = lam("cobbleHD", () => ({ map: cob }));
    for (const side of [-1, 1]) { const z0 = side > 0 ? PW : -STREET_W, z1 = side > 0 ? STREET_W : -PW; sb.add(boxGeo(V(-70, 0, z0), V(100, 0.14, z1), 2), cobM); bx(sb, col("#c8c0b0"), -70, 0, side > 0 ? PW : -PW - 0.2, 100, 0.16, side > 0 ? PW + 0.2 : -PW); }
    for (let x = -69; x < 99; x += 3.0) bx(sb, lineM, x, 0.005, -0.07, x + 1.6, 0.02, 0.07); // the centre line
    let k = 0;
    for (const side of [1]) for (let x = -46; x < 96; k++) { // far side only: the cameras stand where the near row would be
      const w = 6.0 + (k % 3) * 1.2, ht = 9.0 + (k % 4) * 1.6, d = 11, rh = w * 0.35;
      const z0 = side * STREET_W, z1 = side * (STREET_W + d), x0 = x, x1 = x + w, xm = (x0 + x1) / 2;
      const front = lam(`sf${k}`, () => ({ map: facadeHD(`sesf${k}`, w, ht, { wall: WALLC[k % 4], shutter: SHUT[k % 3], door: true, brick: k % 4 === 1 }) }));
      const sideM = col(["#b89a7a", "#a8745a", "#c8a884"][k % 3]);
      if (side > 0) sb.add(quad(V(x1, 0, z0), V(x0, 0, z0), V(x0, ht, z0), V(x1, ht, z0)), front);
      else sb.add(quad(V(x0, 0, z0), V(x1, 0, z0), V(x1, ht, z0), V(x0, ht, z0)), front);
      bx(sb, sideM, x0, 0, Math.min(z0, z1) + (side > 0 ? 0.01 : 0), x1, ht, Math.max(z0, z1) - (side < 0 ? 0.01 : 0));
      bx(sb, col("#e8dcc4"), x0, ht, side > 0 ? z0 : z0 - 0.3, x1, ht + 0.3, side > 0 ? z0 + 0.3 : z0); // cornice
      const zz0 = Math.min(z0, z1), zz1 = Math.max(z0, z1), zm = (zz0 + zz1) / 2;
      const rm = lam("copper", () => ({ map: roofHD("#5a7a6a", true), side: THREE.DoubleSide }));
      sb.add(quad(V(x0, ht, zz0), V(x1, ht, zz0), V(x1, ht + rh, zm), V(x0, ht + rh, zm), w / 3, 2), rm);
      sb.add(quad(V(x1, ht, zz1), V(x0, ht, zz1), V(x0, ht + rh, zm), V(x1, ht + rh, zm), w / 3, 2), rm);
      sb.add(tri(V(x0, ht, zz0), V(x0, ht + rh, zm), V(x0, ht, zz1)), sideM); sb.add(tri(V(x1, ht, zz1), V(x1, ht + rh, zm), V(x1, ht, zz0)), sideM);
      // shop awning
      bx(sb, col(["#c8323a", "#2a5aa8", "#3a7a4a"][k % 3]), x0 + 0.6, 2.7, side > 0 ? z0 - 0.9 : z0, x1 - 0.6, 2.8, side > 0 ? z0 : z0 + 0.9);
      if (k % 2 === 0) {
        const lz = z0 - side * 0.35;
        bx(sb, col("#2f2a2a"), xm + 1.2 - 0.05, 3.3, lz - 0.05, xm + 1.2 + 0.05, 3.65, lz + 0.05);
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), glowM(4, 2.4, 0.9)); b.position.set(xm + 1.2, 3.4, lz); b.layers.set(NOINK); S.add(b); this.lanterns.push(b);
      }
      x += w + 0.02;
    }
    // street lamp posts along the kerb
    for (let x = -40; x < 96; x += 14) for (const side of [1]) { bx(sb, col("#3a3a42"), x - 0.06, 0, side * (PW + 0.4) - 0.06, x + 0.06, 4.6, side * (PW + 0.4) + 0.06); bx(sb, col("#3a3a42"), x - 0.06, 4.5, side * (PW + 0.4) - side * 1.0, x + 0.06, 4.6, side * (PW + 0.4)); }
    const ab = new Batch();
    bx(ab, col("#2a2a30"), -0.07, 0, -0.07, 0.07, 3.6, 0.07); bx(ab, col("#2a2a30"), -0.07, 3.5, -0.07, 0.07, 3.6, 0.9);
    ab.build(this.amberPost); this.amberPost.position.set(-2.4, 0, -PW - 0.3); S.add(this.amberPost);
    this.amber = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), glowM(7, 3.6, 1.0)); this.amber.position.set(-2.4, 3.3, -PW + 0.6); this.amber.layers.set(NOINK); S.add(this.amber);
    sb.build(S);
    R.add(S);

    // ---- the country road: grass, pine woods, hills, an asphalt road along +z, the Norwegian border ----
    const Rg = this.road, rb = new Batch();
    const gr = grassHD(); gr.wrapS = gr.wrapT = THREE.RepeatWrapping;
    rb.add(quad(V(-260, -0.02, 260), V(260, -0.02, 260), V(260, -0.02, -260), V(-260, -0.02, -260), 70, 70), lam("grassHD", () => ({ map: gr })));
    rb.add(quad(V(-3.6, 0, 160), V(3.6, 0, 160), V(3.6, 0, -60), V(-3.6, 0, -60), 2, 60), aspM);
    for (let z = -59; z < 159; z += 3.0) bx(rb, lineM, -0.07, 0.005, z, 0.07, 0.02, z + 1.6);
    for (const sx of [-1, 1]) bx(rb, lineM, sx * 3.3 - 0.06, 0.005, -60, sx * 3.3 + 0.06, 0.02, 160);
    for (const [x, z, r, ht, c] of [[-60, 120, 50, 16, "#5a8a4a"], [50, 150, 60, 20, "#4f7f44"], [110, 90, 45, 12, "#5a8a4a"], [-130, 70, 40, 10, "#4f7f44"], [-40, -40, 30, 8, "#5a8a4a"], [45, -30, 30, 9, "#4f7f44"]] as const)
      rb.add(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(r, ht, r * 0.7).translate(x, -0.05, z), col(c));
    // pines (seeded) on both sides of the road
    for (let i = 0; i < 140; i++) {
      const u = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, v2 = Math.abs(Math.sin(i * 78.233) * 12345.678) % 1;
      const side = i % 2 ? 1 : -1, x = side * (6.5 + u * 26), z = -50 + v2 * 200, s = 0.8 + ((i * 7) % 5) * 0.12;
      rb.add(new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 1.2 * s, 6).translate(x, 0.6 * s, z), col("#5a3a22"));
      rb.add(new THREE.ConeGeometry(1.3 * s, 3.4 * s, 8).translate(x, 2.6 * s, z), col(i % 3 ? "#2f5a3a" : "#3a6a40"));
      rb.add(new THREE.ConeGeometry(0.95 * s, 2.6 * s, 8).translate(x, 4.2 * s, z), col(i % 3 ? "#2f5a3a" : "#3a6a40"));
    }
    // the border: a stripe across the road, a little customs hut, flag poles
    bx(rb, col("#f4c83a"), -3.6, 0.006, BORDER_Z - 0.15, 3.6, 0.025, BORDER_Z + 0.15);
    bx(rb, col("#e8dcc4"), 5.0, 0, BORDER_Z - 1.6, 7.6, 2.4, BORDER_Z + 1.0); bx(rb, col("#c8323a"), 4.8, 2.4, BORDER_Z - 1.8, 7.8, 2.6, BORDER_Z + 1.2);
    bx(rb, col("#2a3a52"), 4.98, 0.9, BORDER_Z - 0.9, 5.02, 1.8, BORDER_Z + 0.2);
    for (const sx of [-1, 1]) bx(rb, col("#e8e8e8"), sx * 4.6 - 0.05, 0, BORDER_Z - 0.05, sx * 4.6 + 0.05, 5.2, BORDER_Z + 0.05);
    rb.build(Rg);
    for (const [x, key, f1, c1, i1] of [[4.6, "se", "#2a6ab8", "#f4c83a", ""], [-4.6, "no", "#c8323a", "#f4f0e4", "#2a3a82"]] as const) {
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0).translate(x > 0 ? 0.8 : -0.8, 0, 0), new THREE.MeshLambertMaterial({ map: nordicTex(key, f1, c1, i1), side: THREE.DoubleSide }));
      fl.position.set(x, 4.6, BORDER_Z); Rg.add(fl);
    }
    Rg.position.set(...ROAD); R.add(Rg);

    // ---- the polling hall: panelled walls, voting booths, the ballot box table, the government desk, a flag ----
    const Hg = this.hall, hb = new Batch();
    room(hb, lam("hallWall", () => ({ map: stoneHD("hallWallHD", ["#e8dcc4", "#e0d4bc", "#ecdfc8", "#d8ccb4"], "#c8bca4") })), lam("fhFloor", () => ({ map: planksHD() })), "#8a6a4a");
    for (let i = 0; i < 3; i++) { const x = 2.6 + i * 1.3; bx(hb, col("#6a7a8a"), x - 0.55, 0, 5.0, x - 0.5, 2.1, 6.0); bx(hb, col("#6a7a8a"), x + 0.5, 0, 5.0, x + 0.55, 2.1, 6.0); bx(hb, col("#3a5a8a"), x - 0.55, 1.9, 5.0, x + 0.55, 2.1, 5.05); }
    bx(hb, col("#7a5030"), -0.8, 0, 2.6, 1.2, 0.8, 3.4); bx(hb, col("#6a4428"), -0.9, 0.8, 2.5, 1.3, 0.86, 3.5); // ballot table
    bx(hb, col("#2a4a8a"), -0.1, 0.86, 2.75, 0.5, 1.3, 3.2); bx(hb, col("#1a1a22"), 0.05, 1.3, 2.95, 0.35, 1.31, 3.0); // the ballot box + slot
    bx(hb, col("#5a3a22"), -6.0, 0, 3.6, -3.0, 0.9, 4.6); bx(hb, col("#6a4428"), -6.1, 0.9, 3.5, -2.9, 0.96, 4.7); // government desk
    bx(hb, col("#f4ead0"), -4.9, 0.96, 3.8, -4.3, 0.97, 4.2);
    hb.build(Hg);
    { const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshBasicMaterial({ map: nordicTex("seW", "#2a6ab8", "#f4c83a"), side: THREE.DoubleSide })); fl.rotation.y = Math.PI; fl.position.set(-4.5, 3.4, 5.98); Hg.add(fl); }
    { const sg = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: signTex("vote55", "VOTE 1955", "", "#f4ead0", "#2a3a5a") })); sg.rotation.y = Math.PI; sg.position.set(3.9, 3.0, 5.98); Hg.add(sg); }
    { const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), glowM(6, 4.6, 2.6)); l.position.set(0, 5.4, 2.0); l.layers.set(NOINK); Hg.add(l); }
    { const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), glowM(6, 4.6, 2.6)); l.position.set(-4.5, 5.4, 3.0); l.layers.set(NOINK); Hg.add(l); }
    Hg.position.set(...HALL); R.add(Hg);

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
    const explain = id === 14 || id === 15;
    const inside = s.set === "hall";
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
    if (explain) { this.fog.near = 3; this.fog.far = 26; this.fog.color.setRGB(0.05, 0.05, 0.09); }
    if (inside) { this.fog.near = 30; this.fog.far = 200; }
    scene.fog = this.fog; scene.background = null;
    const dm = this.disc.material as THREE.SpriteMaterial;
    this.disc.visible = s.light === "golden";
    if (this.disc.visible) {
      const dir = new THREE.Vector3().copy(sunDir).setY(0.06).normalize(); dm.color.setRGB(6.0, 4.4, 2.4);
      this.disc.position.copy(cam.position).addScaledVector(dir, 900); this.disc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.6)));
    }
    this.stars.visible = false; this.stars.position.copy(cam.position);
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = !inside && !explain && s.light !== "night"; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.street.visible = s.set === "town"; this.road.visible = s.set === "road"; this.hall.visible = inside;
    for (const m of this.lanterns) m.visible = s.light === "golden" || explain;
    this.amber.visible = explain; this.amberPost.visible = explain;
    // ---- cast + effects + traffic ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
    this.placeCars(st.cars, s.light !== "day" && !inside);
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
export { LANE };
