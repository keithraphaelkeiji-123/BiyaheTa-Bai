// "Miss Unsinkable" as one three.js scene: sky, open sea, four ocean liners (Olympic/Titanic look, Britannic as a
// white hospital ship, a one-funnel rescue ship), a grey warship, an iceberg, a lifeboat and a small cabin far from
// the sea. update(id, f, camera) is a pure function of id + f.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, Kit } from "./build";
import { ctex, cloudHD, planksHD, rng } from "./paint";
import { LIGHTS, LOOK, LightPreset, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Pool, Actor, Fx, stage } from "./cast";
import { FPS, SHOTS, CABIN, DECK_Y, BOAT_Y, FLASHES, camAt, ShotDef, Variant, linerPose, warZ, iceX, boatAt, smooth } from "./story";

export const loadKit = () => Promise.resolve({} as Kit);
const col = (c: string) => lam("c" + c, () => ({ color: c }));
const bx = (b: Batch, m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) => b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile), m);
const glowM = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), fog: false });
const flashAt = (f: number) => Math.max(0, ...FLASHES.map(([f0, len]) => (f >= f0 - 1 && f < f0 + len ? Math.exp((-3.2 * Math.max(0, f - f0)) / len) : 0)));

const seaTex = (night = false) => ctex(night ? "seaTexN" : "seaTex", 512, 512, (g, r) => {
  g.fillStyle = night ? "#10224a" : "#2f7fc4"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) { g.fillStyle = night ? (r() > 0.5 ? "rgba(40,70,130,.45)" : "rgba(8,20,50,.4)") : r() > 0.5 ? "rgba(70,150,215,.45)" : "rgba(30,100,170,.35)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 40 + r() * 70, 10 + r() * 16, 0, 0, 7); g.fill(); }
  g.lineCap = "round";
  for (let i = 0; i < 70; i++) {
    const x = r() * 512, y = r() * 512, l = 18 + r() * 40;
    g.strokeStyle = night ? (r() > 0.3 ? "rgba(110,140,200,.55)" : "rgba(170,190,230,.6)") : r() > 0.3 ? "rgba(190,230,255,.75)" : "rgba(255,255,255,.9)"; g.lineWidth = 2.5 + r() * 2.5;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 7, x + l, y); g.stroke();
  }
});
/** a strip of portholes (transparent between them) */
const portTex = (key: string, rows: number, rim: string) => ctex(key, 1024, 64, (g) => {
  g.clearRect(0, 0, 1024, 64);
  for (let r = 0; r < rows; r++) for (let x = 12; x < 1024; x += 24) { g.fillStyle = "#1c2230"; g.strokeStyle = rim; g.lineWidth = 3; g.beginPath(); g.arc(x, 16 + r * 30, 7, 0, 7); g.fill(); g.stroke(); }
});
/** superstructure windows: rectangular panes in a row */
const winTex = (key: string) => ctex(key, 1024, 64, (g) => {
  g.clearRect(0, 0, 1024, 64);
  for (let x = 10; x < 1024; x += 32) { g.fillStyle = "#26324a"; g.fillRect(x, 16, 18, 30); g.strokeStyle = "#8a6a3a"; g.lineWidth = 3; g.strokeRect(x, 16, 18, 30); }
});
const labelTex = (key: string, text: string, bg: string, fg: string) => ctex(key, 512, 192, (g) => {
  g.fillStyle = bg; g.strokeStyle = "#1a1a22"; g.lineWidth = 12; g.beginPath(); g.roundRect(10, 10, 492, 172, 40); g.fill(); g.stroke();
  g.fillStyle = fg; g.font = "bold 120px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 256, 102);
});

type Liner = { g: THREE.Group; glow: THREE.Group; props: THREE.Group[] };
/** an ocean liner, bow toward +x, waterline at y = 0; hull from x -30 to +31 */
const buildLiner = (v: Variant): Liner => {
  const g = new THREE.Group(), b = new Batch(), glow = new THREE.Group();
  const white = v === "britannic";
  const hullC = white ? "#f4f2ec" : v === "carpathia" ? "#2a2a30" : "#1e2026";
  const top = col("#f6f3ea"), deckWood = lam("deckPlanks", () => ({ map: planksHD() }));
  const s = new THREE.Shape();
  s.moveTo(-30, 0); s.quadraticCurveTo(-30, 3.0, -25, 3.6); s.lineTo(20, 3.6); s.quadraticCurveTo(28, 3.2, 31, 0); s.quadraticCurveTo(28, -3.2, 20, -3.6); s.lineTo(-25, -3.6); s.quadraticCurveTo(-30, -3.0, -30, 0);
  const ext = (y0: number, y1: number) => { const e = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: 10 }); e.rotateX(Math.PI / 2); e.translate(0, y1, 0); return e; };
  b.add(ext(-2.2, 0.5), col(white ? "#3f8f5a" : "#a83a2a")); // antifouling / waterline
  b.add(ext(0.5, DECK_Y), col(hullC));
  if (white) { const band = ext(3.2, 3.9); band.scale(1.003, 1, 1.004); b.add(band, col("#3f9a5a")); }
  else { const line = ext(6.4, DECK_Y); line.scale(1.002, 1, 1.003); b.add(line, top); } // white sheer strake
  const dk = new THREE.ShapeGeometry(s, 10); dk.scale(0.985, 0.97, 1); dk.rotateX(-Math.PI / 2); dk.translate(0, DECK_Y + 0.012, 0); b.add(dk, deckWood);
  // portholes: two rows on each side
  const pm = lam("ports" + v, () => ({ map: portTex("portT" + v, 2, white ? "#9aa0a8" : "#c9b46a"), transparent: false, alphaTest: 0.5 }));
  if (pm.map) { pm.map.wrapS = THREE.RepeatWrapping; pm.map.repeat.set(3, 1); }
  for (const sd of [-1, 1]) {
    const z = sd * 3.615, y0 = 4.4, y1 = 6.1;
    b.add(sd > 0 ? quad(V(-24, y0, z), V(19, y0, z), V(19, y1, z), V(-24, y1, z)) : quad(V(19, y0, z), V(-24, y0, z), V(-24, y1, z), V(19, y1, z)), pm);
  }
  // red crosses on the hospital ship
  if (white) for (const x of [-10, 8]) for (const sd of [-1, 1]) { const z = sd * 3.64; bx(b, col("#d23a32"), x - 0.4, 1.3, z - 0.02, x + 0.4, 3.0, z + 0.02); bx(b, col("#d23a32"), x - 1.25, 1.75, z - 0.02, x + 1.25, 2.55, z + 0.02); }
  // superstructure, windows, bridge
  bx(b, top, -20, DECK_Y, -2.4, 16, BOAT_Y, 2.4); bx(b, top, -14, BOAT_Y, -1.6, 10, BOAT_Y + 1.3, 1.6); bx(b, top, 12, BOAT_Y, -2.2, 16, BOAT_Y + 2.0, 2.2);
  const wm = lam("wins", () => ({ map: winTex("winT"), alphaTest: 0.5 }));
  if (wm.map) { wm.map.wrapS = THREE.RepeatWrapping; wm.map.repeat.set(2, 1); }
  for (const sd of [-1, 1]) { const z = sd * 2.405; b.add(sd > 0 ? quad(V(-19, 7.8, z), V(15, 7.8, z), V(15, 9.6, z), V(-19, 9.6, z)) : quad(V(15, 7.8, z), V(-19, 7.8, z), V(-19, 9.6, z), V(15, 9.6, z)), wm); }
  // rails: top rail + posts on both sides of the main deck
  for (const sd of [-1, 1]) { bx(b, top, -25, DECK_Y + 0.95, sd * 3.5 - 0.04, 20, DECK_Y + 1.03, sd * 3.5 + 0.04); for (let x = -25; x <= 20; x += 1.5) bx(b, top, x - 0.03, DECK_Y, sd * 3.5 - 0.03, x + 0.03, DECK_Y + 0.95, sd * 3.5 + 0.03); }
  // lifeboats on the boat deck
  for (const sd of [-1, 1]) for (let x = -18; x < 10; x += 3.4) { bx(b, col("#ffffff"), x, BOAT_Y + 0.25, sd * 2.0 - 0.35, x + 2.4, BOAT_Y + 0.8, sd * 2.0 + 0.35); bx(b, col("#7a5a3a"), x + 0.1, BOAT_Y + 0.8, sd * 2.0 - 0.3, x + 2.3, BOAT_Y + 0.84, sd * 2.0 + 0.3); }
  // funnels (buff with black tops; the rescue ship: one red funnel)
  const fx = v === "carpathia" ? [2] : [9, 1, -7, -15];
  const fc = col(v === "carpathia" ? "#c4502a" : "#d9a441"), fk = col("#1b1b20");
  for (const x of fx) {
    const tall = v === "carpathia" ? 9 : 7.5;
    b.add(new THREE.CylinderGeometry(1.2, 1.3, tall - 1.4, 18).translate(0, (tall - 1.4) / 2, 0).scale(1.2, 1, 1).rotateZ(0.12).translate(x, BOAT_Y + 0.5, 0), fc);
    b.add(new THREE.CylinderGeometry(1.2, 1.2, 1.4, 18).translate(0, tall - 0.7, 0).scale(1.2, 1, 1).rotateZ(0.12).translate(x, BOAT_Y + 0.5, 0), fk);
  }
  // masts
  for (const x of [24, -24]) b.add(new THREE.CylinderGeometry(0.12, 0.18, 16, 8).translate(x, DECK_Y + 8, 0), col("#8a6a4a"));
  b.build(g);
  // night windows (warm glow rows)
  const gm = glowM(2.4, 1.6, 0.7), gb = new THREE.Group();
  for (const sd of [-1, 1]) {
    for (let x = -18.5; x < 15; x += 1.0) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.8), gm); m.position.set(x, 8.7, sd * 2.42); m.rotation.y = sd > 0 ? 0 : Math.PI; gb.add(m); }
    for (let x = -23; x < 19; x += 0.75) for (const y of [4.88, 5.72]) { if (((x * 7 + y * 3) | 0) % 3 === 0) continue; const m = new THREE.Mesh(new THREE.CircleGeometry(0.17, 10), gm); m.position.set(x, y, sd * 3.64); m.rotation.y = sd > 0 ? 0 : Math.PI; gb.add(m); }
  }
  gb.traverse((o) => o.layers.set(NOINK)); glow.add(gb); g.add(glow);
  // propellers (stern, below the waterline unless the bow goes down)
  const props: THREE.Group[] = [];
  for (const z of [-2.0, 2.0]) {
    const p = new THREE.Group(), pb = new Batch();
    pb.add(new THREE.SphereGeometry(0.35, 10, 8), col("#b8872e"));
    for (let k = 0; k < 3; k++) pb.add(new THREE.BoxGeometry(0.12, 1.5, 0.55).translate(0, 0.8, 0).rotateX((k * 2 * Math.PI) / 3), col("#c9963a"));
    pb.build(p); p.position.set(-29.2, -1.3, z); props.push(p); g.add(p);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 8).rotateZ(Math.PI / 2), col("#5a5a60")); sh.position.set(-28.2, -1.3, z); g.add(sh);
  }
  return { g, glow, props };
};

/** the warship (HMS Hawke type cruiser): bow tip at the local origin pointing -z */
const buildWarship = () => {
  const g = new THREE.Group(), b = new Batch(), grey = col("#7d8794"), dark = col("#4a525c");
  const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(2.6, 4, 2.6, 9); s.lineTo(2.6, 36); s.quadraticCurveTo(2.4, 40, 0, 41); s.quadraticCurveTo(-2.4, 40, -2.6, 36); s.lineTo(-2.6, 9); s.quadraticCurveTo(-2.6, 4, 0, 0);
  const e = new THREE.ExtrudeGeometry(s, { depth: 6.5, bevelEnabled: false, curveSegments: 8 }); e.rotateX(Math.PI / 2); e.translate(0, 4.5, 0);
  b.add(e, grey); // shape y -> world z: bow tip at z = 0, hull toward +z
  bx(b, dark, -1.6, 4.5, 14, 1.6, 6.4, 24); bx(b, dark, -1.0, 6.4, 15, 1.0, 8.2, 18);
  for (const z of [20, 25]) b.add(new THREE.CylinderGeometry(0.8, 0.9, 5, 14).translate(0, 7, z), grey);
  for (const z of [8, 32]) { b.add(new THREE.CylinderGeometry(1.1, 1.2, 0.8, 14).translate(0, 4.9, z), dark); b.add(new THREE.CylinderGeometry(0.16, 0.16, 3.2, 6).rotateX(Math.PI / 2).translate(0, 5.0, z + (z < 20 ? -1.8 : 1.8)), dark); }
  b.add(new THREE.CylinderGeometry(0.1, 0.14, 12, 6).translate(0, 10, 12), dark);
  b.build(g);
  return g;
};

const buildIceberg = () => {
  const g = new THREE.Group(), b = new Batch(), r = rng(11);
  for (let i = 0; i < 14; i++) {
    const s = 3 + r() * 4;
    b.add(new THREE.IcosahedronGeometry(s, 0).translate((r() - 0.5) * 9, s * 0.4 + r() * 8 - 1, (r() - 0.5) * 7), col(["#eef8ff", "#d6ecfa", "#c2e2f6"][i % 3]));
  }
  b.add(new THREE.IcosahedronGeometry(5, 0).translate(1, 12, 0), col("#f4fbff"));
  b.build(g);
  return g;
};

const buildLifeboat = () => {
  const g = new THREE.Group(), b = new Batch();
  const s = new THREE.Shape(); s.moveTo(-3, 0); s.quadraticCurveTo(-1.5, 0.95, 0, 0.95); s.quadraticCurveTo(1.5, 0.95, 3, 0); s.quadraticCurveTo(1.5, -0.95, 0, -0.95); s.quadraticCurveTo(-1.5, -0.95, -3, 0);
  const e = new THREE.ExtrudeGeometry(s, { depth: 1.0, bevelEnabled: false, curveSegments: 8 }); e.rotateX(Math.PI / 2); e.translate(0, 0.75, 0); b.add(e, col("#f4f2ec"));
  const i = new THREE.ShapeGeometry(s, 8); i.scale(0.9, 0.82, 1); i.rotateX(-Math.PI / 2); i.translate(0, 0.62, 0); b.add(i, lam("deckPlanks", () => ({ map: planksHD() })));
  for (const x of [-1.6, 0, 1.6]) bx(b, col("#9a6a42"), x - 0.15, 0.62, -0.8, x + 0.15, 0.72, 0.8);
  bx(b, col("#2a5a8a"), -3.0, 0.62, -0.03, 3.0, 0.75, 0.03);
  b.build(g);
  return g;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool(); private actors: Actor[] = []; private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial; private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<LName, THREE.Texture[]>; private clouds: THREE.Mesh[] = [];
  private seaG = new THREE.Group(); private seaTex: THREE.Texture; private seaTexN: THREE.Texture; private seaMat!: THREE.MeshLambertMaterial;
  private liners: Record<string, Liner>; private extra: Liner[] = []; private labels: THREE.Mesh[] = [];
  private war: THREE.Group; private ice: THREE.Group; private boat: THREE.Group; private cabin = new THREE.Group(); private lamp: THREE.Mesh;
  private frustum = new THREE.Frustum(); private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(_kit: Kit, shadowSize = 4096) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() }, wash: { value: 0 } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; uniform float wash; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el)); c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(mix(c, vec3(3.0), wash), 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat); this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK); R.add(this.sky);
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(shadowSize, shadowSize); R.add(this.hemi, this.sun, this.sun.target);
    const pal = (k: LName) => LOOK[k].cloud;
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, pal("day"))), golden: [0, 1, 2, 3].map((k) => cloudHD(k, pal("golden"))), night: [0, 1, 2, 3].map((k) => cloudHD(k, pal("night"))), lamp: [0, 1, 2, 3].map((k) => cloudHD(k, pal("night"))) };
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60, w = 130 + (i % 4) * 30;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      m.position.set(Math.cos(a) * d, 70 + (i % 4) * 30, Math.sin(a) * d); m.scale.set(w, w / 2, 1); m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    // ---- the sea ----
    this.seaTex = seaTex(); this.seaTexN = seaTex(true); for (const x of [this.seaTex, this.seaTexN]) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(260, 260); }
    this.seaMat = lam("sea", () => ({ map: this.seaTex })); const sea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), this.seaMat);
    sea.receiveShadow = true; this.seaG.add(sea); R.add(this.seaG);
    // ---- ships ----
    this.liners = { olympic: buildLiner("olympic"), britannic: buildLiner("britannic"), carpathia: buildLiner("carpathia") };
    this.liners.titanic = this.liners.olympic;
    for (const l of [this.liners.olympic, this.liners.britannic, this.liners.carpathia]) { l.g.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.layers.isEnabled(NOINK)) { o.castShadow = true; o.receiveShadow = true; } }); R.add(l.g); }
    // shot 18: three in a row (Olympic, Titanic, Britannic) with year labels
    this.extra = [buildLiner("olympic"), buildLiner("olympic"), buildLiner("britannic")];
    ["1911", "1912", "1916"].forEach((y, i) => {
      const l = this.extra[i]; l.g.position.set(0, 0, -48 + i * 36); R.add(l.g); l.glow.visible = false;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 5.25), new THREE.MeshBasicMaterial({ map: labelTex("lab" + y, y, ["#f6d36b", "#9fd0ff", "#ff9b8a"][i], "#1a1a22"), transparent: true, fog: false }));
      m.position.set(-16, 17, -48 + i * 36); m.layers.set(NOINK); this.labels.push(m); R.add(m);
    });
    this.war = buildWarship(); R.add(this.war);
    this.ice = buildIceberg(); R.add(this.ice);
    this.boat = buildLifeboat(); R.add(this.boat);
    // ---- the cabin on the Britannic: white panels, a bunk, a washstand, a porthole, one lamp ----
    const Cb = this.cabin, cb = new Batch(), wall = col("#ece6d6"), wood = col("#8a5a3c");
    bx(cb, lam("cabinFloor", () => ({ map: planksHD() })), -3, -0.2, -3, 3, 0, 3, 2);
    bx(cb, wall, -3, 0, 2.6, 3, 2.8, 2.8); bx(cb, wall, -3.2, 0, -3, -3, 2.8, 2.8); bx(cb, wall, 3, 0, -3, 3.2, 2.8, 2.8);
    bx(cb, wood, -3, 0, 2.5, 3, 0.25, 2.6);
    bx(cb, wood, -2.9, 0.4, 1.4, -0.9, 0.55, 2.5); bx(cb, col("#f4f2ec"), -2.85, 0.55, 1.45, -0.95, 0.7, 2.45); bx(cb, col("#b8c8e0"), -2.8, 0.7, 2.05, -2.3, 0.82, 2.4);
    bx(cb, wood, -2.9, 1.5, 1.4, -0.9, 1.62, 2.5); bx(cb, col("#f4f2ec"), -2.85, 1.62, 1.45, -0.95, 1.75, 2.45); for (const x of [-2.9, -1.0]) bx(cb, wood, x, 0, 2.4, x + 0.1, 2.0, 2.5);
    bx(cb, wood, 0.9, 0, 2.0, 2.2, 0.9, 2.5); bx(cb, col("#f4f4f4"), 1.0, 0.9, 2.05, 2.1, 0.95, 2.45); bx(cb, col("#c9d8e6"), 1.2, 1.2, 2.55, 1.9, 1.9, 2.58);
    cb.add(new THREE.TorusGeometry(0.42, 0.08, 8, 20).translate(0, 1.7, 2.58), col("#b8872e"));
    cb.build(Cb);
    const pw = new THREE.Mesh(new THREE.CircleGeometry(0.4, 20).rotateY(Math.PI).translate(0, 1.7, 2.585), glowM(0.5, 0.75, 1.1)); pw.layers.set(NOINK); Cb.add(pw);
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), glowM(5, 3, 1.1)); this.lamp.position.set(0.3, 2.45, 1.0); this.lamp.layers.set(NOINK); Cb.add(this.lamp);
    Cb.position.set(...CABIN); R.add(Cb);
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id); if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) { const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1; fx += x / n; fz += z / n; }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(s.sunAz ?? L.az), el = THREE.MathUtils.degToRad(s.sunEl ?? L.el);
    v = new THREE.Vector3((fx * Math.cos(az) - fz * Math.sin(az)) * Math.cos(el), Math.sin(el), (fz * Math.cos(az) + fx * Math.sin(az)) * Math.cos(el)).normalize();
    this.sunCache.set(id, v); return v;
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
    const sunDir = this.shotSun(id, s, L), fl = flashAt(f);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const Rr = s.set === "sea" ? THREE.MathUtils.clamp(dist * 1.2 + 10, 8, 110) : 7;
    this.sun.position.copy(focus).addScaledVector(sunDir, 320); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera; sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 700; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit).multiplyScalar(1 + 1.2 * fl); TONE.uShadeCol.value.set(...L.shade).multiplyScalar(1 + 2 * fl); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad; CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    CARD_K.uGain.value = (s.light === "lamp" ? 0.97 : s.light === "night" ? 1.1 : 1.03) * (1 + 0.6 * fl);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((hx, i) => untone(hx, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg)); su.e.value.set(e[1], e[2], e[3], e[4]); su.wash.value = 0.5 * fl;
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = s.set === "sea" ? (s.light === "night" ? 300 : 800) : L.fogFar;
    if (s.set === "cabin") { this.fog.near = 3; this.fog.far = 18; this.fog.color.setRGB(0.05, 0.045, 0.06); }
    scene.fog = this.fog; scene.background = null;
    const atSea = s.set === "sea";
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = atSea && s.light !== "night"; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    this.seaG.visible = atSea; const sm = s.light === "night" ? this.seaTexN : this.seaTex; if (this.seaMat.map !== sm) { this.seaMat.map = sm; this.seaMat.needsUpdate = true; } sm.offset.set(t * 0.02, t * 0.035); 
    this.cabin.visible = s.set === "cabin";
    // ships
    const main = this.liners[s.ship];
    for (const l of [this.liners.olympic, this.liners.britannic, this.liners.carpathia]) l.g.visible = atSea && l === main && id !== 18;
    for (const l of this.extra) l.g.visible = id === 18;
    for (const m of this.labels) { m.visible = id === 18; m.lookAt(cam.position); }
    if (main.g.visible) {
      const q = linerPose(id, t);
      main.g.position.set(q.x, q.y, q.z); main.g.rotation.set(q.list, q.yaw, -q.tilt);
      main.glow.visible = s.light === "night" || (s.light === "golden" && id !== 19);
      for (const p of main.props) p.rotation.x = id === 15 || id === 16 ? t * 9 : t * 1.5;
    }
    this.war.visible = id === 4;
    if (this.war.visible) { this.war.position.set(-10, 0.05 * Math.sin(t * 1.4), warZ(t)); this.war.rotation.set(0, 0, 0); }
    this.ice.visible = id === 7;
    if (this.ice.visible) { this.ice.position.set(iceX(t), 0, 11); this.ice.scale.setScalar(0.6); }
    const bp = boatAt(id, t);
    this.boat.visible = !!bp;
    if (bp) { this.boat.position.set(bp[0], 0.05 * Math.sin(t * 2.1) - 0.15, bp[2]); this.boat.rotation.set(0.03 * Math.sin(t * 1.7), id === 9 ? 1.2 : 0.3, 0.02 * Math.sin(t * 1.3)); }
    // cast + effects
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0; const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++); const [w, hgt, kk] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, hgt, kk, p.draw); a.mesh.visible = true; a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2); a.mesh.castShadow = L.actorShadow; used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0; const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++); e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft); e2.mesh.visible = true; e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0); else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1); fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush(); for (const a of used) a.bind(); for (const e3 of fused) e3.bind();
    void smooth;
    return focus;
  }
}
