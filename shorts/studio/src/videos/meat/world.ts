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
import { FPS, SHOTS, LAB, OFFICE, CEM, DMZ, TREE, NEST, YARD, camAt, ShotDef } from "./story";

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

// ---------------- vessels ----------------
/** a fishing rowboat, a WW2 submarine (hull awash, conning tower) or a landing craft, built along +z (bow) at y = 0 (sea) */
const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), body = col(paint), dark = col("#2a2a32");
  const lights: THREE.Mesh[] = [];
  if (kind === "boat") {
    bx(b, body, -0.75, -0.1, -2.0, 0.75, 0.45, 1.6); bx(b, col("#7a4a2a"), -0.7, 0.45, -2.0, 0.7, 0.55, 1.6);
    b.add(new THREE.ConeGeometry(0.75, 1.2, 4, 1).rotateX(Math.PI / 2).rotateZ(Math.PI / 4).scale(1, 0.55, 1).translate(0, 0.2, 2.2), body);
    bx(b, col("#c8b89a"), -0.68, 0.3, -0.5, 0.68, 0.38, -0.2); bx(b, col("#c8b89a"), -0.68, 0.3, 0.8, 0.68, 0.38, 1.1); // thwarts
    for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 6).rotateZ(s * 1.2).translate(s * 1.3, 0.55, 0.2), col("#a8743a")); // oars
    bx(b, col("#f4f0e4"), -0.78, 0.3, -2.02, 0.78, 0.36, 1.62); // painted stripe
  } else if (kind === "sub") {
    b.add(new THREE.CapsuleGeometry(1.4, 26, 6, 18).rotateX(Math.PI / 2).scale(1, 0.55, 1).translate(0, 0.15, 0), body);
    bx(b, body, -0.9, 0.5, -3.0, 0.9, 3.0, 2.2); bx(b, dark, -0.95, 2.9, -2.9, 0.95, 3.1, 2.1);
    b.add(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 6).translate(0, 4.2, -1.8), dark); b.add(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6).translate(0, 3.8, -0.8), dark);
    bx(b, col("#5a5e66"), -0.15, 0.6, 4.5, 0.15, 1.2, 6.5); // deck gun
    bx(b, dark, -0.05, 0.8, 9, 0.05, 1.0, -9); // rail line
  } else if (kind === "heli") {
    b.add(new THREE.CapsuleGeometry(0.9, 2.4, 6, 14).rotateX(Math.PI / 2).translate(0, 0, 0.6), body);
    b.add(new THREE.CylinderGeometry(0.18, 0.32, 4.2, 8).rotateX(Math.PI / 2).translate(0, 0.3, -2.8), body);
    bx(b, body, -0.05, 0.3, -5.0, 0.05, 1.4, -4.4); // tail fin
    bx(b, col("#9ac8e8"), -0.7, 0.2, 1.6, 0.7, 0.8, 2.1); // canopy
    for (const s of [-1, 1]) bx(b, dark, s * 0.8 - 0.05, -1.25, -0.8, s * 0.8 + 0.05, -1.15, 2.0); // skids
    b.add(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 8).translate(0, 1.05, 0.4), dark);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(4.2, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#2a2a32", transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }));
    disc.position.set(0, 1.32, 0.4); disc.layers.set(NOINK); g.add(disc);
    bx(b, dark, -4.1, 1.28, 0.3, 4.1, 1.34, 0.5); bx(b, dark, -0.1, 1.28, -3.7, 0.1, 1.34, 4.5); // blades
  } else if (kind === "b52") {
    b.add(new THREE.CapsuleGeometry(1.4, 34, 6, 14).rotateX(Math.PI / 2), body);
    for (const s of [-1, 1]) { b.add(tri(V(0, 0.4, 6), V(s * 28, 0.0, -6), V(0, 0.4, -6)), body); b.add(tri(V(0, 0.4, -6), V(s * 28, 0.0, -6), V(0, 0.4, 6)), body); for (const k of [8, 17]) b.add(new THREE.CylinderGeometry(0.55, 0.55, 3, 10).rotateX(Math.PI / 2).translate(s * k, -0.4, 1.5 - k * 0.32), dark); }
    bx(b, body, -0.15, 0.5, -19, 0.15, 7, -14); for (const s of [-1, 1]) b.add(tri(V(0, 0.6, -14), V(s * 8, 0.6, -19), V(0, 0.6, -19)), body);
  } else if (kind === "truck") {
    bx(b, body, -1.1, 0.5, -2.6, 1.1, 1.0, 2.6); bx(b, body, -1.1, 1.0, 1.0, 1.1, 2.2, 2.6); bx(b, col("#9ac8e8"), -1.0, 1.5, 2.6, 1.0, 2.1, 2.64);
    bx(b, col("#5a6248"), -1.1, 1.0, -2.6, 1.1, 2.4, 0.9); // canvas cover
    for (const z of [-1.7, 1.7]) for (const x of [-1.05, 1.05]) b.add(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 12).rotateZ(Math.PI / 2).translate(x, 0.45, z), dark);
    bx(b, col("#f4f0e4"), -0.35, 1.3, 2.62, 0.35, 1.5, 2.66);
  } else if (kind === "carrier") {
    bx(b, body, -9, -2, -80, 9, 3, 80); bx(b, col("#4a4e56"), -16, 3, -85, 13, 3.6, 85); // hull + flight deck
    for (let z = -70; z < 70; z += 10) bx(b, col("#f4f0e4"), -0.3, 3.61, z, 0.3, 3.65, z + 5); // centre line
    bx(b, body, 9, 3.6, -10, 14, 16, 18); bx(b, dark, 9.5, 12, -9.5, 13.5, 13, 17.5); // island
    for (let k = 0; k < 6; k++) { const x = -10 + (k % 3) * 4, z = -60 + Math.floor(k / 3) * 14; bx(b, col("#7a8088"), x - 0.4, 3.6, z - 3, x + 0.4, 4.4, z + 3); for (const s of [-1, 1]) bx(b, col("#7a8088"), x, 3.9, z, x + s * 3, 4.0, z + 1.2); } // parked jets
  } else {
    bx(b, body, -1.6, -0.3, -3.5, 1.6, 1.4, 3.5); bx(b, col("#4a5240"), -1.5, 0.2, -3.4, 1.5, 0.25, 3.3);
    bx(b, col("#6a7258"), -1.6, -0.3, 3.5, 1.6, 1.6, 3.7); // the bow ramp
    bx(b, col("#3a4230"), -0.6, 1.4, -3.4, 0.6, 2.2, -2.4); // the wheelhouse
  }
  b.build(g);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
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
  private dmz = new THREE.Group(); private crown = new THREE.Group(); private stump = new THREE.Group();
  private stars: THREE.Points; private beacon!: THREE.Mesh; private moon!: THREE.Mesh;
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
    // ---- the coast (Huelva / Sicily): sand along x, the sea toward +z, a white town on the left, the cemetery on the right ----
    const P = this.park, pb = new Batch();
    const sandM = col("#e6cf9a"), wetM = col("#c8ab78"), seaM = lam("sea", () => ({ color: "#2f6ea0" }));
    bx(pb, sandM, -200, -0.2, -80, 200, 0, 5);
    pb.add(quad(V(-200, 0, 5), V(200, 0, 5), V(200, -0.35, 9), V(-200, -0.35, 9)), wetM);
    pb.add(quad(V(-600, -0.12, 600), V(600, -0.12, 600), V(600, -0.12, 6), V(-600, -0.12, 6)), seaM);
    for (let i = 0; i < 40; i++) { const x = -100 + i * 5 + (i % 3), z = 6.8 + 0.6 * Math.sin(i * 1.7); bx(pb, col("#f4f8fa"), x, -0.1, z, x + 3.2, -0.04, z + 0.25); } // surf foam
    for (let i = 0; i < 26; i++) { const x = -60 + i * 4.7, z = 14 + ((i * 7) % 11) * 3; bx(pb, col("#4a86b8"), x, -0.1, z, x + 1.8, -0.06, z + 0.12); } // wave glints
    // the white town on the left (+x is screen left when looking +z): houses with terracotta roofs, a bell tower
    for (let i = 0; i < 9; i++) {
      const x = 14 + i * 4.6, z = -14 - (i % 3) * 3.5, hh = 3 + (i % 3) * 1.2;
      bx(pb, col(["#f4efe4", "#efe6d2", "#f8f2e8"][i % 3]), x, 0, z, x + 4, hh, z + 3.5);
      bx(pb, col("#c8643f"), x - 0.2, hh, z - 0.2, x + 4.2, hh + 0.35, z + 3.7);
      for (let k = 0; k < 2; k++) bx(pb, col("#3a5a7a"), x + 0.7 + 1.8 * k, 1.2, z + 3.52, x + 1.4 + 1.8 * k, 2.2, z + 3.54);
    }
    bx(pb, col("#efe6d2"), 22, 0, -22, 25, 11, -19); bx(pb, col("#c8643f"), 21.7, 11, -22.3, 25.3, 11.4, -18.7);
    pb.add(new THREE.ConeGeometry(2.4, 2.6, 4).rotateY(Math.PI / 4).translate(23.5, 12.7, -20.5), col("#c8643f"));
    // palms along the promenade
    for (let i = 0; i < 6; i++) { const x = 6 + i * 7, z = -3.5; pb.add(new THREE.CylinderGeometry(0.16, 0.24, 5, 7).translate(x, 2.5, z), col("#8a6a4a")); for (let k = 0; k < 6; k++) pb.add(new THREE.ConeGeometry(0.5, 2.6, 4).rotateZ(Math.PI / 2.4).rotateY(k * 1.05).translate(x + 1.0 * Math.cos(k * 1.05), 5.0, z - 1.0 * Math.sin(k * 1.05)), col("#3f7a3a")); }
    // the savanna behind the beach (-x, -z): flat-topped acacias and dry grass tufts
    for (let i = 0; i < 16; i++) { const u = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, v2 = Math.abs(Math.sin(i * 78.233) * 12345.678) % 1; const x = -60 + u * 55, z = -18 - v2 * 50, sc = 0.8 + (i % 3) * 0.25;
      pb.add(new THREE.CylinderGeometry(0.14 * sc, 0.22 * sc, 3.2 * sc, 7).translate(x, 1.6 * sc, z), col("#5a3e2a"));
      pb.add(new THREE.SphereGeometry(2.4 * sc, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.0, 0.32, 0.8).translate(x, 3.1 * sc, z), col(i % 2 ? "#5a7a3a" : "#6a8a42")); }
    for (let i = 0; i < 60; i++) { const u = Math.abs(Math.sin(i * 3.3) * 4375.5) % 1, v2 = Math.abs(Math.sin(i * 7.7) * 1234.5) % 1; pb.add(new THREE.ConeGeometry(0.35, 0.7, 5).translate(-60 + u * 58, 0.35, -8 - v2 * 55), col(i % 2 ? "#c8a85a" : "#b8984a")); }
    // a lighthouse on a rocky point far out on the right
    bx(pb, col("#8a8478"), -70, -0.2, 40, -58, 2.4, 52);
    for (let k = 0; k < 4; k++) pb.add(new THREE.CylinderGeometry(1.0 - 0.06 * k, 1.1 - 0.06 * k, 2.5, 14).translate(-64, 3.6 + 2.5 * k, 46), col(k % 2 ? "#c8323a" : "#f4f0e4"));
    pb.build(P);
    { const l = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 10), glowM(8, 7, 4)); l.position.set(-64, 13.8, 46); l.layers.set(NOINK); P.add(l); this.beacon = l; }
    R.add(P);

    // ---- the DMZ (Joint Security Area) at DMZ: grass, the low concrete border line along x at z = 0, a creek and the
    // bridge, the UN checkpoint (blue roof, +x side) and the far post, hills; the poplar at DMZ+TREE ----
    const Dg = this.dmz, db = new Batch();
    const gr2 = grassHD(); gr2.wrapS = gr2.wrapT = THREE.RepeatWrapping;
    db.add(quad(V(-260, -0.02, 260), V(260, -0.02, 260), V(260, -0.02, -260), V(-260, -0.02, -260), 70, 70), lam("grassHD2", () => ({ map: gr2 })));
    bx(db, col("#b8a888"), -1.6, 0, -40, 1.6, 0.05, 30); // dirt road
    db.add(quad(V(-80, 0.01, 22), V(80, 0.01, 22), V(80, 0.01, 18), V(-80, 0.01, 18)), col("#4a7a9a")); // the stream / pond
    for (let k = 0; k < 10; k++) db.add(new THREE.ConeGeometry(0.12, 0.9, 5).translate(-8 + k * 1.7, 0.45, 17.8 + (k % 2) * 0.3), col("#5a7a3a")); // reeds
    bx(db, col("#8a6a4a"), 3.0, 0.3, 17.6, 6.0, 0.45, 19.2); for (const x of [3.2, 5.8]) bx(db, col("#6a4a2a"), x - 0.1, -0.2, 18.8, x + 0.1, 0.45, 19.0); // a little jetty
    // the Crouch farm near Olympia Springs, Kentucky (1876): a clapboard farmhouse with a porch, a red barn, a shed, the
    // soap kettle on its tripod in the yard (YARD), a woodpile, a hay rick, rail fences and rolling hills
    const dq = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, m: THREE.Material) => { db.add(quad(a, b, c, d), m); db.add(quad(d, c, b, a), m); }; // roofs seen from both sides
    const board = col("#c8a478"), boardD = col("#9a7a52");
    const house = (x: number, z: number, w: number, d: number, hh: number, chim: boolean) => {
      bx(db, board, x - w / 2, 0, z - d / 2, x + w / 2, hh, z + d / 2);
      for (let yy = 0.3; yy < hh; yy += 0.32) bx(db, boardD, x - w / 2, yy, z - d / 2 - 0.03, x + w / 2, yy + 0.04, z - d / 2); // clapboard lines
      const r = col("#6a6670"), y = hh, rh = d * 0.6;
      dq(V(x - w / 2 - 0.3, y, z - d / 2 - 0.4), V(x + w / 2 + 0.3, y, z - d / 2 - 0.4), V(x + w / 2 + 0.3, y + rh, z), V(x - w / 2 - 0.3, y + rh, z), r);
      dq(V(x + w / 2 + 0.3, y, z + d / 2 + 0.4), V(x - w / 2 - 0.3, y, z + d / 2 + 0.4), V(x - w / 2 - 0.3, y + rh, z), V(x + w / 2 + 0.3, y + rh, z), r);
      db.add(tri(V(x - w / 2, y, z - d / 2), V(x - w / 2, y, z + d / 2), V(x - w / 2, y + rh, z)), board); db.add(tri(V(x + w / 2, y, z + d / 2), V(x + w / 2, y, z - d / 2), V(x + w / 2, y + rh, z)), board);
      bx(db, col("#4a2e1e"), x + w / 6 + 0.2, 0, z - d / 2 - 0.05, x + w / 6 + 1.0, 1.9, z - d / 2 - 0.02);
      for (const dx of [-w / 3, w / 3 - 0.3]) { bx(db, col("#3a5a7a"), x + dx - 0.35, hh * 0.45, z - d / 2 - 0.05, x + dx + 0.35, hh * 0.45 + 0.8, z - d / 2 - 0.02); bx(db, col("#f4f0e4"), x + dx - 0.42, hh * 0.45 - 0.06, z - d / 2 - 0.06, x + dx + 0.42, hh * 0.45, z - d / 2 - 0.02); }
      if (chim) bx(db, col("#9a5a42"), x + w / 2 - 0.9, 0, z - 0.4, x + w / 2 - 0.2, y + rh + 0.9, z + 0.4);
    };
    house(-6.5, 9, 6.0, 4.4, 3.0, true);
    // the porch: a floor, posts and a lean-to roof
    bx(db, col("#8a6a4a"), -9.5, 0, 5.6, -3.5, 0.25, 6.8); for (const x of [-9.3, -7.4, -5.6, -3.7]) bx(db, col("#6a4a2a"), x - 0.07, 0.25, 5.65, x + 0.07, 2.6, 5.79);
    dq(V(-9.7, 2.5, 5.4), V(-3.3, 2.5, 5.4), V(-3.3, 2.95, 6.8), V(-9.7, 2.95, 6.8), col("#5a5660"));
    // the red barn
    const barnR = col("#a8382a"); bx(db, barnR, 4.0, 0, 8.0, 11.0, 4.0, 14.0);
    db.add(tri(V(4.0, 4.0, 8.0), V(11.0, 4.0, 8.0), V(7.5, 6.6, 8.0)), barnR);
    dq(V(3.7, 4.0, 7.7), V(7.5, 6.8, 7.7), V(7.5, 6.8, 14.3), V(3.7, 4.0, 14.3), col("#5a5660")); dq(V(7.5, 6.8, 7.7), V(11.3, 4.0, 7.7), V(11.3, 4.0, 14.3), V(7.5, 6.8, 14.3), col("#5a5660"));
    bx(db, col("#6a1e16"), 6.2, 0, 7.96, 8.8, 3.0, 8.0); for (const [x0, x1] of [[6.2, 8.8], [8.8, 6.2]]) { const g = new THREE.BoxGeometry(3.7, 0.14, 0.04).rotateZ(Math.atan2(3.0, x1 - x0)).translate(7.5, 1.5, 7.94); db.add(g, col("#f4f0e4")); }
    bx(db, col("#f4f0e4"), 6.1, 2.95, 7.94, 8.9, 3.1, 7.98);
    // the shed and the woodpile, the hay rick
    bx(db, col("#9a7a52"), 6.0, 0, -1.0, 9.0, 2.2, 2.0); dq(V(5.8, 2.2, -1.3), V(9.2, 2.2, -1.3), V(9.2, 2.7, 2.3), V(5.8, 2.7, 2.3), col("#5a5660"));
    for (let r = 0; r < 4; r++) for (let k = 0; k < 6 - r; k++) db.add(new THREE.CylinderGeometry(0.13, 0.13, 1.1, 8).rotateX(Math.PI / 2).translate(-9.6 + k * 0.27 + r * 0.13, 0.13 + r * 0.24, 3.2), col(k % 2 ? "#8a5a32" : "#a8743a"));
    db.add(new THREE.SphereGeometry(1.6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.4, 1).translate(11.5, 0, 3.5), col("#d8b860"));
    // the soap kettle on its tripod at YARD, a stool, a bucket
    const ky = YARD;
    db.add(new THREE.SphereGeometry(0.5, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(ky[0], 0.85, ky[2]), col("#1e1e22"));
    db.add(new THREE.TorusGeometry(0.5, 0.05, 6, 20).rotateX(Math.PI / 2).translate(ky[0], 0.85, ky[2]), col("#2a2a2e"));
    for (let k = 0; k < 3; k++) { const a = k * 2.1; db.add(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6).rotateZ(0.35).rotateY(a).translate(ky[0] + 0.45 * Math.cos(a), 1.1, ky[2] + 0.45 * Math.sin(a)), col("#3a3a3e")); }
    for (let k = 0; k < 5; k++) db.add(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 6).rotateZ(Math.PI / 2).rotateY(k * 1.25).translate(ky[0], 0.1, ky[2]), col("#4a2e1a"));
    db.add(new THREE.CylinderGeometry(0.2, 0.16, 0.35, 12).translate(ky[0] - 0.95, 0.17, ky[2] + 0.5), col("#8a6a4a"));
    // rail fences around the yard and the field
    const rail = col("#7a5a3a");
    for (const [x0, z0, x1, z1] of [[-12, -3, 2, -3], [2, -3, 2, 6], [-12, -3, -12, 14]] as const) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 2.4); for (let k = 0; k <= n; k++) { const u = k / n; bx(db, rail, x0 + (x1 - x0) * u - 0.07, 0, z0 + (z1 - z0) * u - 0.07, x0 + (x1 - x0) * u + 0.07, 1.2, z0 + (z1 - z0) * u + 0.07); } for (const yy of [0.5, 0.95]) { const g = new THREE.BoxGeometry(L, 0.08, 0.08).rotateY(-Math.atan2(z1 - z0, x1 - x0)).translate((x0 + x1) / 2, yy, (z0 + z1) / 2); db.add(g, rail); } }
    // a clothesline with sheets
    for (const x of [-11, -8]) bx(db, col("#6a4a2a"), x - 0.05, 0, 0.5, x + 0.05, 2.0, 0.6); bx(db, col("#e8e4dc"), -10.4, 1.1, 0.53, -9.6, 1.95, 0.57); bx(db, col("#d8c0a0"), -9.3, 1.25, 0.53, -8.6, 1.95, 0.57);
    for (let i = 0; i < 40; i++) { const u = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, v2 = Math.abs(Math.sin(i * 78.233) * 12345.678) % 1; const x = -70 + u * 140, z = 34 + v2 * 40; db.add(new THREE.IcosahedronGeometry(1.3 + (i % 3) * 0.4, 1).translate(x, 1.6, z), col(["#4f8a3a", "#5a9a44", "#447a34"][i % 3])); }
    for (let k = 0; k < 7; k++) db.add(new THREE.SphereGeometry(30 + 8 * (k % 3), 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.6, 0.5, 1).translate(-150 + k * 50, 0, 140 + (k % 2) * 25), col(["#6a8a5a", "#7a9a6a", "#5a7a4a"][k % 3])); // hills
    db.build(Dg);
    // the poplar: trunk + stump always, the crown (and upper trunk) on a pivot at the cut so it can fall
    { const pb2 = new Batch(); pb2.add(new THREE.CylinderGeometry(0.5, 0.62, 1.0, 12).translate(0, 0.5, 0), col("#7a6a52")); pb2.build(this.stump); this.stump.position.set(...TREE); Dg.add(this.stump);
      const cb = new Batch(); cb.add(new THREE.CylinderGeometry(0.35, 0.5, 9, 10).translate(0, 4.5, 0), col("#8a7a5e"));
      for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 1.2 + (k % 3) * 0.5; cb.add(new THREE.IcosahedronGeometry(1.8 + (k % 3) * 0.3, 1).scale(0.8, 1.6, 0.8).translate(r * Math.cos(a), 6 + k * 0.9, r * Math.sin(a)), col(k % 2 ? "#4f8a3a" : "#3f7a34")); }
      cb.build(this.crown); this.crown.position.set(TREE[0], TREE[1] + 1.0, TREE[2]); Dg.add(this.crown); }
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 16), glowM(2.6, 2.6, 2.2)); this.moon.position.set(-20, 60, 170); this.moon.layers.set(NOINK); Dg.add(this.moon);
    Dg.position.set(...DMZ); R.add(Dg);

    // ---- the CIA lab: pale green tiles, operating table under a big lamp, cabinets, the console, a chalkboard ----
    const Lg = this.lab, lb = new Batch();
    room(lb, lam("labWall", () => ({ map: stoneHD("labWallHD", ["#cfe0d0", "#c4d8c6", "#d8e8d8", "#bcd0c0"], "#a8b8aa") })), lam("labFloor", () => ({ map: stoneHD("labFloorHD", ["#e8e4dc", "#dcd8d0", "#f0ece4", "#d4d0c8"], "#b0aca4") })), "#9aa4a8");
    for (let i = 0; i < 4; i++) { const x = -6.4 + i * 1.6; bx(lb, col("#6a4a2a"), x, 0, 5.3, x + 1.5, 2.2, 6); bx(lb, col("#9ab4c8"), x + 0.1, 0.5, 5.28, x + 1.4, 2.1, 5.3); } // wall cases
    bx(lb, col("#5a3a22"), -0.85, 0, 2.15, 0.85, 0.9, 3.05); bx(lb, col("#6a4428"), -0.9, 0.9, 2.1, 0.9, 0.98, 3.1); // the display plinth
    for (const dx of [-0.88, 0.88]) for (const dz of [2.12, 3.08]) bx(lb, col("#c8a040"), dx - 0.025, 0.98, dz - 0.025, dx + 0.025, 2.9, dz + 0.025); // glass case frame
    bx(lb, col("#c8a040"), -0.9, 2.9, 2.1, 0.9, 2.95, 3.1);
    
    bx(lb, col("#5a3a22"), 1.6, 1.7, 5.9, 4.4, 4.1, 5.98); // window frame
    bx(lb, col("#8a8a8a"), 1.5, 1.6, 5.98, 4.5, 1.7, 6.6); // outside sill
    for (let i = 0; i < 2; i++) bx(lb, col("#3a2a1a"), -4.5 + i * 7.5, 0, 0.6, -3.5 + i * 7.5, 0.45, 1.0); // benches
    lb.build(Lg);
    for (let i = 0; i < 8; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glowM(i % 3 ? 4 : 0.8, i % 3 ? 2.6 : 3.4, 0.6)); l.position.set(3.7 + 0.35 * i, 1.9 - 0.3 * (i % 2), 5.18); l.layers.set(NOINK); Lg.add(l); }
    this.surgLamp = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24).rotateX(Math.PI / 2), glowM(5, 4.8, 4.2)); this.surgLamp.position.set(0, 3.03, 2.6); this.surgLamp.layers.set(NOINK); Lg.add(this.surgLamp);
    { const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.25), new THREE.MeshLambertMaterial({ map: signTex("plaqueMeat2", "MEAT SHOWER", "BATH COUNTY, KENTUCKY, 1876", "#c8a040", "#3a2410") })); sg.rotation.y = Math.PI; sg.position.set(0, 0.55, 2.13); Lg.add(sg); }
    { const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.6, 2.0) })); sky.rotation.y = Math.PI; sky.position.set(3.0, 2.9, 5.89); Lg.add(sky);
      const wb = new Batch(); bx(wb, col("#5a3a22"), 2.95, 1.7, 5.86, 3.05, 4.1, 5.9); bx(wb, col("#5a3a22"), 1.6, 2.85, 5.86, 4.4, 2.95, 5.9); wb.build(Lg);
      const wall2 = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.6), new THREE.MeshBasicMaterial({ color: "#d8d0c0" })); void wall2; }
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
    bx(ob, col("#5a3a22"), -6.9, 0, -2.5, -6.3, 3.2, 1.5); for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) bx(ob, col(["#8a2a2a", "#2a4a6a", "#5a6a2a", "#a8843a"][(r + k) % 4]), -6.85, 0.25 + r * 0.75, -2.3 + k * 0.4, -6.4, 0.75 + r * 0.75 - 0.05 * (k % 3), -2.0 + k * 0.4); // bookshelf
    bx(ob, col("#3a2a1a"), -3.2, 2.0, 5.92, 3.2 - 3.6, 4.4, 5.98); // map board frame (the map itself is a card)
    bx(ob, col("#6a4a2a"), -5.8, 0, 3.6, -4.6, 0.9, 4.6); bx(ob, col("#d8c8a8"), -5.7, 0.9, 3.7, -4.7, 1.05, 4.5); // side table with files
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
    const explain = id === 12 || id === 13;
    const inside = s.set === "lab" || s.set === "office";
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
    const nightOut = !inside && (s.light as string) === "night";
    const storm = 0;
    // toon light: flat tones from one side, people always bright
    TONE.uFlat.value = 1; TONE.uBounce.value.set(0, 0, 0); CHAR.uGrad.value = 0; CHAR.uBodyGrad.value = 0; CHAR.uCharShade.value = 1; CHAR.uSideTint.value.set(1, 1, 1); CHAR.uCharTint.value.lerp(new THREE.Vector3(1, 1, 1), nightOut ? 0.55 : 0.8); CARD_K.uGain.value = nightOut ? 1.0 : 1.08;
    if (s.light === "day" && !inside && !storm) { TONE.uLitCol.value.set(1.16, 1.13, 1.08); TONE.uShadeCol.value.set(0.34, 0.33, 0.47); TONE.uShadeLift.value.set(0.04, 0.045, 0.1); } else if (inside && (s.light === "day" || s.light === "lamp") && !(s as { pit?: boolean }).pit) { TONE.uLitCol.value.set(1.13, 1.02, 0.9); TONE.uShadeCol.value.set(0.84, 0.72, 0.7); TONE.uShadeLift.value.set(0.05, 0.04, 0.04); }
    const dm = this.disc.material as THREE.SpriteMaterial;
    this.disc.visible = s.light === "golden";
    if (this.disc.visible) {
      const dir = new THREE.Vector3().copy(sunDir).setY(0.06).normalize(); dm.color.setRGB(6.0, 4.4, 2.4);
      this.disc.position.copy(cam.position).addScaledVector(dir, 900); this.disc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.6)));
    }
    this.stars.visible = s.light === "night" && s.set === "dmz"; this.stars.position.copy(cam.position);
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = !inside && !explain && s.light !== "night"; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.park.visible = s.set === "park"; this.lab.visible = s.set === "lab"; this.office.visible = s.set === "office"; this.dmz.visible = s.set === "dmz";
    this.crown.visible = false; this.stump.visible = false; this.moon.visible = s.light === "night";
    const nightOffice = explain;
    this.deskLamp.visible = nightOffice || id === 5; this.winDay.visible = !nightOffice; this.winNight.visible = nightOffice; this.surgLamp.visible = true;
    this.beacon.visible = s.light === "night";
    // ---- cast + effects + traffic ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
    this.placeCars(st.cars, s.light !== "day" && !inside);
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
export { DMZ };
