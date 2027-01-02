// "Acoustic Kitty" (built from the Dagen H engine) as one three.js scene: sky, the Washington park (a street with the
// spy van and the taxi, the park with the bench, the big grey Soviet building behind its fence), the CIA lab (operating
// table, cabinets, listening console) and the office (desk, files, window; by night the foggy amber-lamp room of the
// explanation). Vehicles and cast are posed per frame from stage() (cast.ts). update(id, f, camera) is pure in id + f.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri, Kit } from "./build";
import { ctex, cloudHD, roofHD, stoneHD, grassHD, facadeHD, planksHD, cobbleHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage, CarPlace, Kind } from "./cast";
import { FPS, SHOTS, LANE, ROAD_W, BENCH, LAB, OFFICE, camAt, ShotDef } from "./story";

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
/** a low-poly 1960s car / taxi / van, built along +z (front), on the ground; open windows so the drivers show.
 *  The van's sliding door is open on its LEFT side (local -x), with a dark inside and a glowing listening console. */
const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), body = col(paint), chrome = col("#d8dce4"), dark = col("#2a2a32"), tyre = col("#1f1f24");
  const lights: THREE.Mesh[] = [];
  const wheel = (x: number, z: number, r: number) => { b.add(new THREE.CylinderGeometry(r, r, 0.22, 14).rotateZ(Math.PI / 2).translate(x, r, z), tyre); b.add(new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.24, 10).rotateZ(Math.PI / 2).translate(x, r, z), chrome); };
  if (kind === "car" || kind === "taxi") {
    bx(b, body, -0.84, 0.32, -2.05, 0.84, 0.86, 2.05);
    bx(b, body, -0.8, 0.86, 0.75, 0.8, 0.96, 2.0); bx(b, body, -0.8, 0.86, -2.0, 0.8, 0.94, -1.05);
    bx(b, col("#3a2a2a"), -0.78, 0.86, -1.05, 0.78, 0.9, 0.75);
    bx(b, body, -0.74, 1.4, -1.0, 0.74, 1.5, 0.62);
    for (const x of [-0.72, 0.68]) for (const z of [-1.0, 0.58]) bx(b, body, x, 0.86, z, x + 0.05, 1.42, z + 0.05);
    bx(b, chrome, -0.86, 0.28, 2.02, 0.86, 0.44, 2.16); bx(b, chrome, -0.86, 0.28, -2.16, 0.86, 0.44, -2.02);
    bx(b, chrome, -0.3, 0.5, 2.04, 0.3, 0.72, 2.07);
    b.add(new THREE.TorusGeometry(0.17, 0.025, 6, 16).rotateX(-0.9).translate(0.36, 1.08, 0.42), dark);
    wheel(-0.82, 1.3, 0.32); wheel(0.82, 1.3, 0.32); wheel(-0.82, -1.3, 0.32); wheel(0.82, -1.3, 0.32);
    if (kind === "taxi") {
      bx(b, col("#f4f0e4"), -0.3, 1.5, -0.4, 0.3, 1.72, 0.0); // roof sign
      for (const sx of [-1, 1]) for (let i = 0; i < 8; i++) bx(b, col(i % 2 ? "#1f1f24" : "#f4f0e4"), sx * 0.845 - 0.01, 0.6, -1.9 + i * 0.48, sx * 0.845 + 0.01, 0.72, -1.66 + i * 0.48); // checker band
    }
    for (const x of [-0.58, 0.58]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), glowM(1.0, 1.0, 0.9)); l.position.set(x, 0.7, 2.06); g.add(l); lights.push(l); }
    for (const x of [-0.62, 0.62]) bx(b, col("#c8323a"), x - 0.1, 0.6, -2.08, x + 0.1, 0.74, -2.04);
  } else {
    // the van: a tall box, cab at the front, the left side mostly open (the sliding door pushed back)
    bx(b, body, -1.0, 0.4, -2.5, 1.0, 0.62, 2.4); // floor / sills
    bx(b, body, 0.92, 0.62, -2.5, 1.0, 2.3, 2.4); // right wall
    bx(b, body, -1.0, 0.62, 1.2, -0.92, 2.3, 2.4); bx(b, body, -1.0, 0.62, -2.5, -0.92, 2.3, -1.4); // left wall: front + back of the opening
    bx(b, body, -1.0, 2.0, -1.4, -0.92, 2.3, 1.2); // over the opening
    bx(b, col("#c8c0b0"), -1.06, 0.66, -2.45, -1.0, 2.24, -1.45); // the slid-back door panel
    bx(b, body, -1.0, 2.3, -2.5, 1.0, 2.42, 2.4); // roof
    bx(b, body, -1.0, 0.62, -2.5, 1.0, 2.3, -2.42); bx(b, body, -1.0, 0.62, 2.32, 1.0, 1.5, 2.4); // back, front
    bx(b, col("#8ab0d0"), -0.9, 1.5, 2.32, 0.9, 2.2, 2.36); // windscreen
    bx(b, col("#1c1a22"), -0.9, 0.62, -2.4, 0.9, 0.64, 1.1); // dark floor inside
    bx(b, col("#3a3a46"), 0.3, 0.64, -1.2, 0.9, 1.5, 0.8); // the console along the right wall
    bx(b, col("#c8c0b0"), -1.0, 1.0, 1.3, -0.98, 1.4, 2.2); // a pale stripe on the cab
    bx(b, chrome, -1.02, 0.3, 2.38, 1.02, 0.48, 2.5); bx(b, chrome, -1.02, 0.3, -2.6, 1.02, 0.48, -2.48);
    wheel(-0.98, 1.5, 0.36); wheel(0.98, 1.5, 0.36); wheel(-0.98, -1.6, 0.36); wheel(0.98, -1.6, 0.36);
    // console dials: little glowing lamps
    for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), glowM(i % 2 ? 3.6 : 0.6, i % 2 ? 2.4 : 3.2, 0.6)); l.position.set(0.29, 1.15 + 0.14 * (i % 2), -0.9 + 0.3 * i); g.add(l); l.layers.set(NOINK); }
  }
  b.build(g);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh && !lights.includes(o as THREE.Mesh)) { o.castShadow = true; o.receiveShadow = true; } });
  for (const l of lights) l.layers.set(NOINK);
  return { g, lights };
};

/** a round toon tree: trunk + three lumpy canopy balls */
const tree = (b: Batch, x: number, z: number, s: number, c: string) => {
  b.add(new THREE.CylinderGeometry(0.14 * s, 0.22 * s, 2.2 * s, 7).translate(x, 1.1 * s, z), col("#6a4a2e"));
  b.add(new THREE.IcosahedronGeometry(1.3 * s, 1).translate(x, 2.9 * s, z), col(c));
  b.add(new THREE.IcosahedronGeometry(0.95 * s, 1).translate(x + 0.8 * s, 2.5 * s, z + 0.2 * s), col(c));
  b.add(new THREE.IcosahedronGeometry(0.9 * s, 1).translate(x - 0.7 * s, 2.6 * s, z - 0.3 * s), col(c));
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
  private park = new THREE.Group(); private lab = new THREE.Group(); private office = new THREE.Group();
  private stars: THREE.Points;
  private deskLamp: THREE.Mesh; private winDay: THREE.Mesh; private winNight: THREE.Mesh; private surgLamp: THREE.Mesh;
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

    // ---- the park: a Washington street along x, the park beyond it, the Soviet building behind its fence ----
    const P = this.park, pb = new Batch();
    const gr = grassHD(); gr.wrapS = gr.wrapT = THREE.RepeatWrapping;
    pb.add(quad(V(-260, -0.02, 260), V(260, -0.02, 260), V(260, -0.02, -260), V(-260, -0.02, -260), 70, 70), lam("grassHD", () => ({ map: gr })));
    pb.add(quad(V(-90, 0, -ROAD_W), V(90, 0, -ROAD_W), V(90, 0, ROAD_W), V(-90, 0, ROAD_W), 40, 3), aspM);
    for (let x = -89; x < 89; x += 3.0) bx(pb, lineM, x, 0.005, -0.07, x + 1.6, 0.02, 0.07);
    for (const sd of [-1, 1]) { const z0 = sd > 0 ? ROAD_W : -ROAD_W - 1.3, z1 = sd > 0 ? ROAD_W + 1.3 : -ROAD_W; bx(pb, col("#c8c2b6"), -90, 0, z0, 90, 0.14, z1); bx(pb, col("#e0dbd0"), -90, 0, sd > 0 ? ROAD_W : -ROAD_W - 0.18, 90, 0.16, sd > 0 ? ROAD_W + 0.18 : -ROAD_W); }
    // the gravel path in front of the bench, the bench (seat faces -z), lamp posts, hedges
    bx(pb, col("#d8c8a0"), -40, 0, 6.2, 40, 0.03, 7.2);
    { const [x, , z] = BENCH, wood = col("#a8643a"), iron = col("#2f2f38");
      bx(pb, wood, x - 1.0, 0.45, z - 0.25, x + 1.0, 0.52, z + 0.2); bx(pb, wood, x - 1.0, 0.62, z + 0.22, x + 1.0, 0.98, z + 0.3);
      for (const dx of [-0.9, 0.9]) { bx(pb, iron, x + dx - 0.04, 0, z - 0.22, x + dx + 0.04, 0.48, z - 0.16); bx(pb, iron, x + dx - 0.04, 0, z + 0.18, x + dx + 0.04, 1.0, z + 0.26); } }
    for (let x = -36; x < 40; x += 12) { bx(pb, col("#2f2f38"), x - 0.06, 0, 5.6, x + 0.06, 3.6, 5.72); const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glowM(1.4, 1.3, 1.1)); l.position.set(x, 3.7, 5.66); l.layers.set(NOINK); P.add(l); }
    for (let x = -40; x < 40; x += 4.2) if (Math.abs(x - BENCH[0]) > 2.4) bx(pb, col("#3f7a3a"), x, 0, 9.0, x + 3.4, 0.9, 9.8);
    // trees (seeded) across the park
    for (let i = 0; i < 46; i++) {
      const u = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, v2 = Math.abs(Math.sin(i * 78.233) * 12345.678) % 1;
      const x = -46 + u * 92, z = 11 + v2 * 9;
      if (Math.abs(x) < 15 && z > 14) continue;
      tree(pb, x, z, 0.9 + ((i * 7) % 5) * 0.12, ["#4f8a3a", "#5a9a44", "#447a34"][i % 3]);
    }
    for (const [x, z] of [[-6, 7.6], [7.5, 8.4], [-11, 8.2], [13, 7.8]] as const) tree(pb, x, z, 1.05, "#4f8a3a");
    // the Soviet building: grey stone block, columns, steps, an iron fence; a plain red flag on the roof
    const gst = lam("sovStone", () => ({ map: stoneHD("sovStoneHD", ["#b8b4ae", "#aeaaa4", "#c2beb8", "#a8a49e"], "#8e8a84") }));
    bx(pb, gst, -14, 0, 24, 14, 12, 34, 3); bx(pb, col("#d8d4cc"), -14.4, 12, 23.6, 14.4, 12.6, 34.4);
    bx(pb, col("#d8d4cc"), -6, 0, 22.4, 6, 0.4, 24); bx(pb, col("#d8d4cc"), -5, 0.4, 22.8, 5, 0.8, 24);
    for (let i = 0; i < 6; i++) pb.add(new THREE.CylinderGeometry(0.42, 0.48, 8.6, 12).translate(-5 + 2 * i, 0.8 + 4.3, 23.4), col("#e0dcd4"));
    bx(pb, col("#d8d4cc"), -5.8, 9.4, 22.8, 5.8, 10.4, 24);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const x = -12.5 + i * 3.1; if (Math.abs(x) < 6 && r < 2) continue; bx(pb, col("#3a4a62"), x, 2.0 + r * 3.2, 23.96, x + 1.4, 4.0 + r * 3.2, 23.98); }
    bx(pb, col("#2f2f38"), -30, 1.5, 20.95, 30, 1.6, 21.05); bx(pb, col("#2f2f38"), -30, 0.1, 20.95, 30, 0.2, 21.05);
    for (let x = -30; x <= 30; x += 0.5) bx(pb, col("#2f2f38"), x - 0.025, 0, 20.975, x + 0.025, 1.9, 21.025);
    bx(pb, col("#d8d8d8"), -0.05, 12.6, 28.95, 0.05, 17, 29.05);
    pb.build(P);
    { const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5).translate(1.2, 0, 0), new THREE.MeshLambertMaterial({ color: "#c8323a", side: THREE.DoubleSide })); fl.position.set(0, 16.2, 29); P.add(fl); }
    // far town blocks around the park
    const fb = new Batch();
    for (let i = 0; i < 12; i++) { const x = -70 + i * 12.5, ht = 10 + (i % 4) * 3; if (Math.abs(x) < 20) continue; bx(fb, col(["#c8a88a", "#b8806a", "#d0c0a8"][i % 3]), x, 0, 30, x + 10, ht, 40); }
    fb.build(P);
    R.add(P);

    // ---- the CIA lab: pale green tiles, operating table under a big lamp, cabinets, the console, a chalkboard ----
    const Lg = this.lab, lb = new Batch();
    room(lb, lam("labWall", () => ({ map: stoneHD("labWallHD", ["#cfe0d0", "#c4d8c6", "#d8e8d8", "#bcd0c0"], "#a8b8aa") })), lam("labFloor", () => ({ map: stoneHD("labFloorHD", ["#e8e4dc", "#dcd8d0", "#f0ece4", "#d4d0c8"], "#b0aca4") })), "#9aa4a8");
    const steel = col("#c8ced6");
    bx(lb, steel, -0.9, 0.95, 2.1, 0.9, 1.02, 3.1); for (const dx of [-0.8, 0.8]) for (const dz of [2.2, 3.0]) bx(lb, col("#8a929c"), dx - 0.04, 0, dz - 0.04, dx + 0.04, 0.95, dz + 0.04);
    bx(lb, col("#e8e8f0"), -0.86, 1.02, 2.15, 0.86, 1.05, 3.05); // the sheet
    bx(lb, col("#8a929c"), -0.03, 3.2, 2.57, 0.03, 6, 2.63); lb.add(new THREE.CylinderGeometry(0.12, 0.42, 0.28, 16).translate(0, 3.18, 2.6), col("#a8b0b8"));
    for (let i = 0; i < 4; i++) { const x = -6.4 + i * 1.6; bx(lb, col("#e8ecf0"), x, 0, 5.3, x + 1.5, 2.2, 6); bx(lb, col("#9ab4c8"), x + 0.1, 1.2, 5.28, x + 1.4, 2.1, 5.3); for (let j = 0; j < 3; j++) lb.add(new THREE.CylinderGeometry(0.1, 0.1, 0.28, 8).translate(x + 0.35 + 0.4 * j, 1.4, 5.5), col(["#7ac87a", "#e8a03a", "#7aa8d8"][j])); }
    bx(lb, col("#4a4a56"), 3.2, 0, 4.2, 6.6, 1.0, 5.8); bx(lb, col("#3a3a46"), 3.4, 1.0, 5.2, 6.4, 2.4, 5.8); // the listening console
    bx(lb, col("#2f4a3a"), -3.6, 2.6, 5.94, 0.6, 4.6, 5.98); bx(lb, col("#a8743a"), -3.7, 2.5, 5.9, 0.7, 2.6, 6.0); // chalkboard
    lb.add(new THREE.CylinderGeometry(0.22, 0.18, 0.1, 14).translate(2.3, 0.05, 1.2), col("#c8323a")); // the food bowl
    bx(lb, col("#8a6a4a"), -5.2, 0, 1.6, -3.4, 0.8, 3.4); // side bench for the money
    lb.build(Lg);
    for (let i = 0; i < 8; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glowM(i % 3 ? 4 : 0.8, i % 3 ? 2.6 : 3.4, 0.6)); l.position.set(3.7 + 0.35 * i, 1.9 - 0.3 * (i % 2), 5.18); l.layers.set(NOINK); Lg.add(l); }
    this.surgLamp = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24).rotateX(Math.PI / 2), glowM(5, 4.8, 4.2)); this.surgLamp.position.set(0, 3.03, 2.6); this.surgLamp.layers.set(NOINK); Lg.add(this.surgLamp);
    { const sg = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshBasicMaterial({ map: signTex("topSecret", "TOP SECRET", "", "#2f4a3a", "#f4f0e4") })); sg.rotation.y = Math.PI; sg.position.set(-1.5, 4.1, 5.92); Lg.add(sg); }
    { const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), glowM(5, 5, 4.6)); l.position.set(-3, 5.6, 1.0); l.layers.set(NOINK); Lg.add(l); }
    Lg.position.set(...LAB); R.add(Lg);

    // ---- the office: panelled walls, carpet, the big desk, filing cabinets, a window, the desk lamp ----
    const Og = this.office, ob = new Batch();
    room(ob, lam("offWall", () => ({ map: planksHD() })), col("#6a3a3a"), "#5a3a22");
    bx(ob, col("#5a3420"), -1.4, 0, 2.7, 1.4, 0.78, 3.7); bx(ob, col("#6a4428"), -1.5, 0.78, 2.6, 1.5, 0.86, 3.8); // desk
    bx(ob, col("#2a4a3a"), -1.2, 0.86, 2.8, 1.2, 0.87, 3.6); // blotter
    bx(ob, col("#3a2a22"), -0.4, 0, 4.2, 0.4, 0.5, 4.8); bx(ob, col("#3a2a22"), -0.4, 0.5, 4.7, 0.4, 1.5, 4.85); // chair
    for (const x of [-5.6, -4.6, 4.0, 5.0]) { bx(ob, col("#7a8088"), x, 0, 5.2, x + 0.9, 1.9, 5.9); for (let j = 0; j < 3; j++) bx(ob, col("#d8d8d8"), x + 0.35, 0.4 + 0.55 * j, 5.18, x + 0.55, 0.46 + 0.55 * j, 5.2); }
    bx(ob, col("#5a3a22"), 0.8, 2.0, 5.92, 3.6, 4.4, 5.98); // window frame
    bx(ob, col("#2a5a3a"), 0.9, 0.86, 3.2, 1.3, 0.9, 3.5); ob.add(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 6).translate(1.1, 1.05, 3.35), col("#c8a040"));
    bx(ob, col("#8a6a4a"), -1.3, 0.86, 2.9, -0.7, 0.98, 3.3); // the in-tray
    ob.build(Og);
    this.winDay = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.6, 2.0) })); this.winDay.rotation.y = Math.PI; this.winDay.position.set(2.2, 3.2, 5.9); Og.add(this.winDay);
    this.winNight = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.04, 0.06, 0.16) })); this.winNight.rotation.y = Math.PI; this.winNight.position.set(2.2, 3.2, 5.9); Og.add(this.winNight);
    { const wb = new Batch(); bx(wb, col("#5a3a22"), 2.15, 2.1, 5.86, 2.25, 4.3, 5.9); bx(wb, col("#5a3a22"), 0.9, 3.15, 5.86, 3.5, 3.25, 5.9); wb.build(Og); }
    this.deskLamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), glowM(7, 3.8, 1.2)); this.deskLamp.position.set(1.1, 1.18, 3.3); this.deskLamp.layers.set(NOINK); Og.add(this.deskLamp);
    { const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.26, 0.18, 14, 1, true), new THREE.MeshLambertMaterial({ color: "#2a6a4a", side: THREE.DoubleSide })); sh.position.set(1.1, 1.24, 3.35); Og.add(sh); }
    { const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), glowM(6, 4.6, 2.6)); l.position.set(0, 5.4, 2.0); l.layers.set(NOINK); Og.add(l); }
    Og.position.set(...OFFICE); R.add(Og);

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
    const explain = id === 11 || id === 12;
    const inside = s.set !== "park";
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
    this.park.visible = s.set === "park"; this.lab.visible = s.set === "lab"; this.office.visible = s.set === "office";
    this.deskLamp.visible = explain || id === 13; this.winDay.visible = !explain; this.winNight.visible = explain; this.surgLamp.visible = true;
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
