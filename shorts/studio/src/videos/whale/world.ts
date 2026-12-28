// "The Exploding Whale" as one three.js scene: sky, the beach near Florence (surf, dunes, parking lot), a mountain road,
// the Highway Division office (day and night), the town hall and the riverside park.
// Cars and cast are posed per frame from stage() (cast.ts). update(id, f, camera) is pure in id + f.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri, Kit } from "./build";
import { ctex, cloudHD, grassHD, planksHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage, CarPlace, Kind } from "./cast";
import { FPS, SHOTS, BEACH, ROAD, OFFICE, ROOM, PARK, duneY, camAt, ShotDef } from "./story";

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
/** a printed sign board */
const signTex = (key: string, text: string, sub: string, bg: string, fg: string) => ctex(key, 1024, 256, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 256); g.strokeStyle = fg; g.lineWidth = 12; g.strokeRect(14, 14, 996, 228);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
  const fit = (t: string, px: number) => { g.font = `bold ${px}px sans-serif`; const w = g.measureText(t).width; if (w > 920) g.font = `bold ${Math.floor((px * 920) / w)}px sans-serif`; };
  fit(text, 120); g.fillText(text, 512, sub ? 110 : 132);
  if (sub) { fit(sub, 48); g.fillText(sub, 512, 200); }
});
/** an interior room (floor, four walls, ceiling beams), centred on x, from z = -9 to 6 */
const room = (b: Batch, wallM: THREE.Material, floorM: THREE.Material, beamCol: string) => {
  bx(b, floorM, -7, -0.2, -9, 7, 0, 6, 2);
  bx(b, wallM, -7.2, 0, -9, -7, 6, 6, 3); bx(b, wallM, 7, 0, -9, 7.2, 6, 6, 3); bx(b, wallM, -7, 0, 6, 7, 6, 6.2, 3); bx(b, wallM, -7, 0, -9.2, 7, 6, -9, 3);
  bx(b, col(beamCol), -7, 6, -9, 7, 6.3, 6);
};
const usFlag = () => ctex("usFlag", 320, 200, (g) => { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f4f0e4" : "#c8323a"; g.fillRect(0, i * 200 / 13, 320, 200 / 13 + 1); } g.fillStyle = "#2a3a7a"; g.fillRect(0, 0, 130, 108); g.fillStyle = "#f4f0e4"; for (let a = 0; a < 5; a++) for (let b2 = 0; b2 < 6; b2++) g.fillRect(10 + b2 * 20, 10 + a * 20, 5, 5); });
const crateM = () => lam("crateLbl", () => ({ map: ctex("crateTex", 512, 256, (g, r) => {
  g.fillStyle = "#c8945a"; g.fillRect(0, 0, 512, 256); for (let y = 0; y < 256; y += 64) { g.fillStyle = "#a8743e"; g.fillRect(0, y, 512, 5); }
  for (let i = 0; i < 200; i++) { g.fillStyle = r() > 0.5 ? "rgba(150,100,50,0.3)" : "rgba(220,180,120,0.3)"; g.fillRect(r() * 512, r() * 256, 12, 2); }
  g.fillStyle = "#c8282a"; g.font = "bold 92px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("DYNAMITE", 256, 112);
  g.font = "bold 40px sans-serif"; g.fillStyle = "#3a2410"; g.fillText("HIGH EXPLOSIVES", 256, 196); g.strokeStyle = "#3a2410"; g.lineWidth = 10; g.strokeRect(8, 8, 496, 240);
}) }));

// ---------------- vehicles ----------------
/** whale: a 14 m sperm whale lying along x (head +x), on the sand; whaleX: the same after the blast, a red crater in its back;
 *  crates: a stack of DYNAMITE crates (labels face -z); car / carX: a 1970 sedan (nose +z), carX with the roof caved in under a
 *  chunk; dozer: a yellow bulldozer (blade +z); plunger / plungerDown: the blasting box; boulder: the rock in the road */
const vehicle = (kind: Kind, paint: string) => {
  const g = new THREE.Group(), b = new Batch(), body = col(paint), dark = col("#1e1e22");
  const lights: THREE.Mesh[] = [];
  if (kind === "whale" || kind === "whaleX") {
    const skin = col("#5a6070"), belly = col("#9aa0aa");
    b.add(new THREE.CapsuleGeometry(1.45, 7, 8, 18).rotateZ(Math.PI / 2).scale(1, 0.9, 1).translate(-1.2, 1.3, 0), skin);
    b.add(new THREE.BoxGeometry(5.2, 2.7, 2.6, 4, 4, 4).translate(4.4, 1.35, 0), skin);
    b.add(new THREE.SphereGeometry(1.3, 16, 12).scale(1.2, 1.05, 1.0).translate(6.8, 1.35, 0), skin);
    b.add(new THREE.CapsuleGeometry(1.2, 9.5, 8, 18).rotateZ(Math.PI / 2).scale(1, 0.62, 1.12).translate(0.6, 0.62, 0), col("#d8dce6"));
    for (const z of [-1, 1]) { b.add(new THREE.SphereGeometry(1, 14, 10).scale(0.95, 0.16, 0.42).rotateZ(-0.5).rotateY(z * 0.35).translate(-1.6, 0.72, z * 1.62), skin); // flipper
      b.add(new THREE.SphereGeometry(1, 14, 10).scale(0.8, 0.16, 1.5).rotateY(z * 0.5).rotateZ(0.35).translate(-9.0, 1.45, z * 1.05), skin); // tail flukes
      b.add(new THREE.SphereGeometry(0.26, 12, 8).scale(1.25, 0.9, 0.35).translate(3.0, 1.72, z * 1.3), col("#7a8294")); bx(b, dark, 2.76, 1.68, z * 1.41 - 0.02, 3.24, 1.74, z * 1.41 + 0.02); } // a closed eye
    b.add(new THREE.ConeGeometry(1.2, 4.2, 14).rotateZ(Math.PI / 2).translate(-7.0, 1.1, 0), skin);
    bx(b, dark, 2.2, 0.55, -1.31, 7.0, 0.62, -1.29); bx(b, dark, 2.2, 0.55, 1.29, 7.0, 0.62, 1.31);
    for (let k = 0; k < 6; k++) bx(b, col("#4a505e"), -4 + k * 1.2, 2.5, -0.05, -3.6 + k * 1.2, 2.62, 0.05); // the knuckles along the back
    if (kind === "whaleX") { b.add(new THREE.SphereGeometry(1, 14, 10).scale(1.45, 0.62, 0.5).rotateX(-0.75).translate(-0.6, 1.86, -0.98), col("#4a1a24")); b.add(new THREE.SphereGeometry(1, 12, 8).scale(1.0, 0.36, 0.42).rotateX(-0.75).translate(-0.6, 1.84, -1.12), col("#a83a40"));
      for (let k = 0; k < 13; k++) { const a = (k / 13) * Math.PI * 2, s2 = 0.3 + 0.12 * Math.sin(k * 2.7), v = Math.sin(a), low = v < -0.2; b.add(new THREE.IcosahedronGeometry(s2, 0).scale(1.1, low ? 1.7 : 0.9, 0.7).rotateY(k).translate(-0.6 + 1.5 * Math.cos(a), 1.86 + 0.56 * v - (low ? 0.16 : 0), -1.02 + 0.52 * v), col(k % 3 ? "#f0a898" : "#5a6070")); } }
  } else if (kind === "crates") {
    const m = crateM(), wood = col("#b8844a");
    for (let k = 0; k < 9; k++) { const x = (k % 3) * 0.66, y = Math.floor(k / 3) * 0.42, s = k % 2 ? 0.02 : -0.02;
      bx(b, wood, x - 0.3, y, -0.2 + s, x + 0.3, y + 0.4, 0.2 + s); b.add(new THREE.PlaneGeometry(0.58, 0.36).rotateY(Math.PI).translate(x, y + 0.2, -0.205 + s), m); }
  } else if (kind === "car" || kind === "carX") {
    const chrome = col("#d8dce4"), glass = col("#3a5a7a");
    bx(b, body, -0.95, 0.3, -2.5, 0.95, 0.95, 2.5);
    const ch = kind === "carX" ? 0.2 : 0.62;
    bx(b, body, -0.88, 0.95, -1.3, 0.88, 0.95 + ch, 0.9); bx(b, glass, -0.89, 1.02, -1.2, 0.89, 0.95 + ch - 0.06, 0.8);
    bx(b, glass, -0.8, 1.0, 0.88, 0.8, 0.95 + ch - 0.08, 0.92); bx(b, glass, -0.8, 1.0, -1.32, 0.8, 0.95 + ch - 0.08, -1.28);
    for (const z of [-2.55, 2.5]) bx(b, chrome, -0.98, 0.32, z, 0.98, 0.45, z + 0.06);
    for (const x of [-0.6, 0.6]) b.add(new THREE.CircleGeometry(0.14, 12).translate(x, 0.7, 2.505), col("#f8f4d8"));
    for (const z of [-1.6, 1.6]) for (const x of [-0.92, 0.92]) b.add(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 16).rotateZ(Math.PI / 2).translate(x, 0.34, z), dark);
    if (kind === "carX") { b.add(new THREE.IcosahedronGeometry(0.85, 0).scale(1.25, 0.62, 1.1).translate(0.05, 1.3, -0.2), col("#f0a898")); b.add(new THREE.IcosahedronGeometry(0.72, 0).scale(1.35, 0.4, 1.15).rotateY(0.6).translate(0.0, 1.62, -0.2), col("#5a6070")); for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.12, 0.5, 0.9).rotateZ(s * 0.7).translate(s * 0.86, 1.22, -0.2), body); }
  } else if (kind === "dozer") {
    const yel = col("#f0b020");
    bx(b, dark, -1.3, 0, -1.6, -0.8, 0.7, 1.6); bx(b, dark, 0.8, 0, -1.6, 1.3, 0.7, 1.6);
    bx(b, yel, -0.9, 0.5, -1.5, 0.9, 1.5, 1.2); bx(b, yel, -0.75, 1.5, -1.4, 0.75, 2.7, -0.1); bx(b, col("#3a5a7a"), -0.76, 1.8, -1.3, 0.76, 2.5, -0.2);
    bx(b, yel, -1.7, 0, 1.9, 1.7, 1.2, 2.1); for (const x of [-1, 1]) bx(b, yel, x - 0.1, 0.6, 1.1, x + 0.1, 0.8, 2.0);
    b.add(new THREE.CylinderGeometry(0.08, 0.08, 0.8, 8).translate(0.5, 1.9, 0.8), dark);
  } else if (kind === "plunger" || kind === "plungerDown") {
    bx(b, col("#8a5a32"), -0.25, 0, -0.18, 0.25, 0.42, 0.18); bx(b, col("#c8282a"), -0.2, 0.2, -0.185, 0.2, 0.32, -0.18);
    const up = kind === "plunger" ? 0.66 : 0.12;
    b.add(new THREE.CylinderGeometry(0.03, 0.03, up + 0.12, 8).translate(0, 0.42 + (up + 0.12) / 2 - 0.06, 0), col("#b8bec6"));
    b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8).rotateZ(Math.PI / 2).translate(0, 0.42 + up, 0), col("#d8382a"));
  } else {
    b.add(new THREE.IcosahedronGeometry(1.2, 1).scale(1.3, 0.9, 1).translate(0, 0.9, 0), col("#8a8478"));
  }
  b.build(g);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { g, lights };
};
const pine = (b: Batch, x: number, z: number, s: number) => {
  b.add(new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 1.2 * s, 6).translate(x, 0.6 * s, z), col("#5a3e2a"));
  for (let k = 0; k < 3; k++) { const r = (1.5 - 0.4 * k) * s, y = (1.0 + 1.25 * k) * s; b.add(new THREE.ConeGeometry(r, 2.0 * s, 8).translate(x, y + 1.0 * s, z), col(k % 2 ? "#2f5a3e" : "#2a4e36")); }
};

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
  private beach = new THREE.Group(); private road = new THREE.Group(); private park = new THREE.Group(); private room = new THREE.Group(); private office = new THREE.Group();
  private offWin!: THREE.MeshBasicMaterial; private moon!: THREE.Mesh;
  private stars: THREE.Points;
  private deskLamp: THREE.Mesh;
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
    // ---- the beach (BEACH): sand, the surf at z < -16, sea stacks, the dunes (z 14..31, crest y 3 at z 22) with grass, the
    // parking lot behind them (z 32..48), driftwood, the blasting wire from the box at (-9, 13) to the whale ----
    const Bg = this.beach, bb = new Batch();
    { const sand = lam("sand", () => { const t = ctex("sandTex", 1024, 1024, (g, r) => { g.fillStyle = "#e0c898"; g.fillRect(0, 0, 1024, 1024);
          for (let i = 0; i < 2500; i++) { g.fillStyle = r() > 0.5 ? "rgba(200,170,120,0.5)" : "rgba(244,226,190,0.5)"; g.fillRect(r() * 1024, r() * 1024, 3, 3); }
          for (let i = 0; i < 60; i++) { g.strokeStyle = "rgba(190,160,110,0.35)"; g.lineWidth = 4; const y = r() * 1024; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(300, y - 20, 700, y + 20, 1024, y); g.stroke(); } });
        t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
      bb.add(quad(V(-400, 0, 14), V(400, 0, 14), V(400, 0, -14.9), V(-400, 0, -14.9), 80, 6), sand);
      bb.add(quad(V(-400, 0.12, -12), V(400, 0.12, -12), V(400, 0.12, -17), V(-400, 0.12, -17), 80, 1), col("#b8a078"));
      bb.add(quad(V(-400, 0, 400), V(400, 0, 400), V(400, 0, 31), V(-400, 0, 31), 80, 40), sand);
      const water = lam("seaWater", () => { const t = ctex("seaTex", 1024, 1024, (g, r) => { g.fillStyle = "#3a7a9a"; g.fillRect(0, 0, 1024, 1024);
          for (let i = 0; i < 700; i++) { g.strokeStyle = r() > 0.4 ? "rgba(160,210,230,0.55)" : "rgba(30,70,100,0.5)"; g.lineWidth = 3 + r() * 4; const x = r() * 1024, y = r() * 1024, w = 20 + r() * 60; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 8, x + w, y); g.stroke(); } });
        t.wrapS = t.wrapT = THREE.RepeatWrapping; return { map: t }; });
      bb.add(quad(V(-900, 0.03, -15), V(900, 0.03, -15), V(900, 0.03, -900), V(-900, 0.03, -900), 200, 200), water);
      for (const [z, w] of [[-15.3, 0.6], [-19, 0.4], [-24, 0.35]] as const) bx(bb, col("#f4f8fa"), -230, 0.03, z - w / 2, 230, 0.34, z + w / 2);
      // the dunes: a displaced strip with grass tufts
      { const geo = new THREE.PlaneGeometry(240, 17, 120, 34).rotateX(-Math.PI / 2); const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i) + 22.5; pos.setZ(i, z); pos.setY(i, duneY(z) * (0.85 + 0.15 * Math.sin(x * 0.11)) + 0.25 * Math.sin(x * 0.37 + z) * Math.min(1, duneY(z))); }
        geo.computeVertexNormals(); bb.add(geo, sand); }
      for (let i = 0; i < 260; i++) { const u = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, v2 = Math.abs(Math.sin(i * 78.233) * 12345.678) % 1; const x = -110 + u * 220, z = 15 + v2 * 15;
        if (Math.abs(x) < 9 && z > 19 && z < 25) continue; const y = duneY(z) * (0.85 + 0.15 * Math.sin(x * 0.11)) - 0.05;
        if (Math.abs(x + 3.1) > 1.6 || Math.abs(z - 19) > 2.2) bb.add(new THREE.ConeGeometry(0.35, 0.8 + 0.04 * (i % 7), 5).translate(x, y + 0.35, z), col(["#8a9a5a", "#a8a86a", "#7a8a4a"][i % 3])); }
      // the parking lot
      bx(bb, col("#5a5a60"), -30, 0, 32, 30, 0.03, 48); for (let x = -27; x < 30; x += 3) bx(bb, col("#f4f0e4"), x - 0.05, 0.03, 34, x + 0.05, 0.06, 38);
      for (let x = -30; x < 30; x += 3.4) bx(bb, col("#7a5a3a"), x, 0, 31.6, x + 0.18, 0.35, 31.8); // log barrier posts
      bx(bb, col("#8a6a4a"), -30, 0.25, 31.6, 30, 0.35, 31.8);
      for (let i = 0; i < 18; i++) pine(bb, -60 + i * 7 + (i % 3) * 2, 56 + (i % 4) * 4, 2.4 + (i % 3) * 0.6);
      // driftwood, sea stacks, the far headland
      for (let k = 0; k < 9; k++) bb.add(new THREE.CylinderGeometry(0.18, 0.24, 3 + k % 3, 8).rotateZ(Math.PI / 2).rotateY(k * 0.7).translate(-30 + k * 8, 0.18, 9 + (k % 3) * 1.5), col("#b8aa98"));
      for (const [x, z, s] of [[-40, -70, 14], [30, -90, 20], [80, -60, 10], [-90, -110, 26]] as const) bb.add(new THREE.CylinderGeometry(s * 0.35, s * 0.5, s, 7).translate(x, s / 2 - 1, z), col("#4a4a52"));
      bb.add(new THREE.SphereGeometry(80, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.2, 0.5, 1).translate(220, -2, -60), col("#3a5a3a"));
      // the blasting wire
      const wl = Math.hypot(9, 11.5); bb.add(new THREE.CylinderGeometry(0.015, 0.015, wl, 4).rotateZ(Math.PI / 2).rotateY(Math.atan2(11.5, -9)).translate(-4.5, 0.03, 7.25), col("#c8282a"));
    }
    bb.build(Bg);
    Bg.position.set(...BEACH); R.add(Bg);

    // ---- the road (ROAD): a mountain road along x, a guardrail on -z, a forested slope on +z, the boulder at the origin ----
    const Rg = this.road, rb = new Batch();
    { const asph = lam("asph", () => ({ color: "#5a5a60" }));
      rb.add(quad(V(-300, 0, 300), V(300, 0, 300), V(300, 0, -300), V(-300, 0, -300), 1, 1), col("#7a8a4a"));
      bx(rb, asph, -200, 0, -3.5, 200, 0.03, 3.5); for (let x = -200; x < 200; x += 4) bx(rb, col("#f0c030"), x, 0.03, -0.08, x + 2, 0.04, 0.08);
      for (let x = -200; x < 200; x += 2.5) bx(rb, col("#b8bec6"), x - 0.05, 0, -4.1, x + 0.05, 0.7, -4.0); bx(rb, col("#c8ccd4"), -200, 0.5, -4.15, 200, 0.7, -4.0);
      rb.add(new THREE.PlaneGeometry(400, 60, 1, 1).rotateX(-Math.PI / 2 + 0.55).translate(0, 14, 30), col("#6a7a4a"));
      for (let i = 0; i < 60; i++) pine(rb, -100 + i * 3.5 + (i % 4), 8 + (i % 5) * 5, 1.6 + (i % 3) * 0.5);
      for (let k = 0; k < 6; k++) rb.add(new THREE.ConeGeometry(70 + 20 * (k % 3), 70 + 30 * (k % 2), 7).translate(-250 + k * 100, 20, 160 + (k % 2) * 40), col(["#5a6a7a", "#6a7a8a"][k % 2]));
      for (let k = 0; k < 5; k++) rb.add(new THREE.ConeGeometry(50, 40, 7).translate(-200 + k * 100, -10, -120), col("#6a8a5a"));
    }
    rb.build(Rg);
    Rg.position.set(...ROAD); R.add(Rg);

    // ---- the park (PARK): lawn, a gravel path to the sign (origin, facing -z), the river behind with the old arched bridge ----
    const Pg = this.park, pb = new Batch();
    { pb.add(quad(V(-200, 0, 12), V(200, 0, 12), V(200, 0, -200), V(-200, 0, -200), 50, 50), lam("parkG", () => ({ map: grassHD() })));
      bx(pb, col("#c8b898"), -0.9, 0, -30, 0.9, 0.02, -0.5);
      const wood = col("#6a4428"); for (const x of [-1.45, 1.45]) bx(pb, wood, x - 0.09, 0, -0.09, x + 0.09, 3.0, 0.09); bx(pb, wood, -1.6, 1.82, 0.0, 1.6, 2.97, 0.12);
      pb.add(quad(V(-400, -0.3, 400), V(400, -0.3, 400), V(400, -0.3, 12), V(-400, -0.3, 12), 1, 1), lam("river", () => ({ color: "#4a8aaa" })));
      bx(pb, col("#d8d4c8"), -120, 9, 60, 120, 10, 64); for (let x = -100; x <= 100; x += 25) { bx(pb, col("#d8d4c8"), x - 1, -1, 60, x + 1, 9, 64); }
      for (const x of [-30, 30]) bx(pb, col("#e8e4d8"), x - 2, 9, 59.5, x + 2, 20, 64.5);
      for (let i = 0; i < 30; i++) pine(pb, -120 + i * 8, 90 + (i % 3) * 6, 2.5 + (i % 3) * 0.6);
      for (const [x, z] of [[-7, -4], [6, -6], [-12, 3], [10, 4]] as const) { pb.add(new THREE.CylinderGeometry(0.2, 0.3, 3, 7).translate(x, 1.5, z), col("#6a4a2e")); pb.add(new THREE.IcosahedronGeometry(2, 1).translate(x, 4, z), col("#5a8a3a")); }
      bx(pb, wood, -4.2, 0.42, -3.2, -2.6, 0.5, -2.8); bx(pb, wood, -4.2, 0.5, -2.85, -2.6, 0.95, -2.78); for (const x of [-4.1, -2.7]) bx(pb, col("#2a2a30"), x, 0, -3.2, x + 0.08, 0.42, -2.8); // bench
    }
    pb.build(Pg);
    { const s = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.97), new THREE.MeshLambertMaterial({ map: ctex("parkSign", 1024, 330, (g) => {
          g.fillStyle = "#3a5a3a"; g.fillRect(0, 0, 1024, 330); g.strokeStyle = "#e8d8a8"; g.lineWidth = 14; g.strokeRect(14, 14, 996, 302);
          g.fillStyle = "#f4ead0"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 92px serif"; g.fillText("EXPLODING WHALE", 512, 120, 940); g.font = "bold 76px serif"; g.fillText("MEMORIAL PARK", 512, 236, 900);
        }) })); s.rotation.y = Math.PI; s.position.set(0, 2.395, -0.01); Pg.add(s); }
    Pg.position.set(...PARK); R.add(Pg);

    // ---- the committee room (ROOM): panelled walls, red carpet, the long table (x -3.4..3.4, z 3.0..4.2, top 0.8), a stand
    // for the box (x 0, z 1.75, top 0.95), the big window behind the table with the dome outside ----
    const RmG = this.room, rbb = new Batch(), rw = new Batch();
    { const panel = lam("roomWall", () => ({ map: planksHD() }));
      bx(rw, col("#8a2a2a"), -7, -0.2, -9, 7, 0, 6, 2);
      bx(rw, panel, -7.2, 0, -9, -7, 6, 6, 3); bx(rw, panel, 7, 0, -9, 7.2, 6, 6, 3); bx(rw, panel, -7, 0, -9.2, 7, 6, -9, 3);
      bx(rw, panel, -7, 0, 6, -1.6, 6, 6.2, 3); bx(rw, panel, 1.6, 0, 6, 7, 6, 6.2, 3); bx(rw, panel, -1.6, 0, 6, 1.6, 1.6, 6.2); bx(rw, panel, -1.6, 4.9, 6, 1.6, 6, 6.2);
      bx(rw, col("#f0e8d8"), -7.2, 6.0, -9.2, 7.2, 6.2, 6.2);
      const wood = col("#5a3420"), cloth = col("#2a5a3a");
      bx(rbb, wood, -3.5, 0, 3.0, 3.5, 0.74, 4.2); bx(rbb, cloth, -3.55, 0.74, 2.95, 3.55, 0.8, 4.25); bx(rbb, cloth, -3.55, 0.3, 2.94, 3.55, 0.8, 2.96);
      for (let k = 0; k < 5; k++) { const x = -2.8 + k * 1.4; bx(rbb, col("#6a2a22"), x - 0.3, 0.45, 4.5, x + 0.3, 0.55, 5.0); bx(rbb, col("#6a2a22"), x - 0.3, 0.55, 4.95, x + 0.3, 1.7, 5.05); }
      for (let k = 0; k < 4; k++) { rbb.add(new THREE.CylinderGeometry(0.05, 0.045, 0.14, 10).translate(-2.1 + k * 1.4, 0.87, 3.25), col("#c8dcec")); }
      rbb.add(new THREE.CylinderGeometry(0.09, 0.08, 0.26, 12).translate(0.7, 0.93, 3.3), col("#c8ccd4"));
      bx(rbb, col("#8a5a32"), -0.35, 0.8, 3.15, 0.35, 1.3, 3.65); bx(rbb, col("#1e1e22"), -0.2, 1.3, 3.38, 0.2, 1.31, 3.42); // the ballot box
      bx(rbb, col("#3a2a1a"), -1.7, 1.5, 5.9, 1.7, 1.62, 6.05); bx(rbb, col("#3a2a1a"), -1.7, 4.85, 5.9, 1.7, 4.97, 6.05); for (const x of [-1.7, -0.06, 1.58]) bx(rbb, col("#3a2a1a"), x, 1.6, 5.9, x + 0.12, 4.9, 6.05);
      bx(rbb, col("#e8e0cc"), 4.95, 0, 4.95, 5.05, 3.4, 5.05); // flag pole
      for (const z of [-2, 2.5]) { bx(rbb, col("#c8a040"), -6.98, 2.2, z - 0.75, -6.9, 3.8, z + 0.75); bx(rbb, col("#5a4a3a"), -6.9, 2.32, z - 0.62, -6.88, 3.68, z + 0.62); }
      bx(rbb, col("#5a3420"), 6.0, 0, -1.0, 6.98, 2.2, 1.8); for (let r2 = 0; r2 < 3; r2++) for (let k = 0; k < 6; k++) bx(rbb, col(["#8a2a2a", "#2a4a6a", "#5a6a2a", "#a8843a"][(r2 + k) % 4]), 6.05, 0.2 + r2 * 0.7, -0.9 + k * 0.45, 6.4, 0.75 + r2 * 0.7, -0.55 + k * 0.45);
    }
    rw.build(RmG, false); rbb.build(RmG);
    { const v = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 3.4), new THREE.MeshBasicMaterial({ map: ctex("riverView", 512, 520, (g) => {
          const gr = g.createLinearGradient(0, 0, 0, 520); gr.addColorStop(0, "#8ac0ec"); gr.addColorStop(1, "#d8ecf8"); g.fillStyle = gr; g.fillRect(0, 0, 512, 520);
          g.fillStyle = "#4a8aaa"; g.fillRect(0, 330, 512, 190); g.fillStyle = "#2f5a3e"; for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(i * 40 - 10, 330); g.lineTo(i * 40 + 12, 200 + (i % 3) * 30); g.lineTo(i * 40 + 34, 330); g.fill(); }
          g.fillStyle = "#e8e4d8"; g.fillRect(0, 300, 512, 14); for (let x = 30; x < 512; x += 90) g.fillRect(x, 300, 10, 120);
          g.fillStyle = "#5a8a4a"; for (const x of [20, 470]) { g.beginPath(); g.ellipse(x, 440, 60, 50, 0, 0, 7); g.fill(); }
        }), color: new THREE.Color(1.3, 1.3, 1.25), fog: false }));
      v.rotation.y = Math.PI; v.position.set(0, 3.25, 6.18); v.layers.set(NOINK); RmG.add(v);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.75), new THREE.MeshLambertMaterial({ map: usFlag(), side: THREE.DoubleSide })); fl.position.set(4.4, 3.0, 5.0); fl.rotation.y = Math.PI; RmG.add(fl);
      const ch = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), glowM(6, 4.8, 2.6)); ch.position.set(0, 5.1, 2.5); ch.layers.set(NOINK); RmG.add(ch); }
    RmG.position.set(...ROOM); R.add(RmG);

    // ---- the office at night: panelled walls, carpet, the big desk, filing cabinets, bookshelf, the desk lamp ----
    const Og = this.office, ob = new Batch();
    room(ob, lam("offWall", () => ({ map: planksHD() })), col("#6a3a3a"), "#5a3a22");
    bx(ob, col("#5a3420"), -1.4, 0, 2.7, 1.4, 0.78, 3.7); bx(ob, col("#6a4428"), -1.5, 0.78, 2.6, 1.5, 0.86, 3.8); // desk
    bx(ob, col("#2a4a3a"), -1.2, 0.86, 2.8, 1.2, 0.87, 3.6); // blotter
    bx(ob, col("#3a2a22"), -0.4, 0, 4.2, 0.4, 0.5, 4.8); bx(ob, col("#3a2a22"), -0.4, 0.5, 4.7, 0.4, 1.5, 4.85); // chair
    for (const x of [-5.6, -4.6, 4.0, 5.0]) { bx(ob, col("#7a8088"), x, 0, 5.2, x + 0.9, 1.9, 5.9); for (let j = 0; j < 3; j++) bx(ob, col("#d8d8d8"), x + 0.35, 0.4 + 0.55 * j, 5.18, x + 0.55, 0.46 + 0.55 * j, 5.2); }
    bx(ob, col("#5a3a22"), 0.8, 2.0, 5.92, 3.6, 4.4, 5.98); // window frame
    bx(ob, col("#2a5a3a"), 0.9, 0.86, 3.2, 1.3, 0.9, 3.5); ob.add(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 6).translate(1.1, 1.05, 3.35), col("#c8a040"));
    bx(ob, col("#8a6a4a"), -1.3, 0.86, 2.9, -0.8, 0.98, 3.3); // the in-tray
    ob.add(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 10).translate(-0.9, 0.93, 3.45), col("#1e1e22")); bx(ob, col("#c8a040"), -0.98, 0.86, 3.38, -0.6, 0.88, 3.52); // ink + pen tray
    bx(ob, col("#5a3a22"), -6.9, 0, -2.5, -6.3, 3.2, 1.5); for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) bx(ob, col(["#8a2a2a", "#2a4a6a", "#5a6a2a", "#a8843a"][(r + k) % 4]), -6.85, 0.25 + r * 0.75, -2.3 + k * 0.4, -6.4, 0.75 + r * 0.75 - 0.05 * (k % 3), -2.0 + k * 0.4); // bookshelf
    bx(ob, col("#3a2a1a"), -3.0, 2.2, 5.92, -0.8, 3.8, 5.98); bx(ob, col("#c8b890"), -2.85, 2.35, 5.9, -0.95, 3.65, 5.92); // a framed photo of the stadium
    bx(ob, col("#6a4a2a"), -5.8, 0, 3.6, -4.6, 0.9, 4.6); bx(ob, col("#d8c8a8"), -5.7, 0.9, 3.7, -4.7, 1.05, 4.5); // side table with files
    ob.add(new THREE.CylinderGeometry(0.28, 0.2, 0.6, 12).translate(4.6, 0.3, 3.2), col("#3a3a42")); // waste basket
    bx(ob, col("#6a4a32"), -7.2, 6.3, -9.2, 7.2, 6.5, 6.2); // ceiling
    ob.build(Og);
    { const mp = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.3), new THREE.MeshLambertMaterial({ map: ctex("roadMap", 512, 350, (g) => { g.fillStyle = "#f0e8d0"; g.fillRect(0, 0, 512, 350); g.fillStyle = "#9ac8e0"; g.fillRect(0, 0, 70, 350);
        g.strokeStyle = "#c8323a"; g.lineWidth = 7; g.beginPath(); g.moveTo(90, 0); g.bezierCurveTo(110, 120, 80, 240, 100, 350); g.stroke(); g.lineWidth = 4; g.strokeStyle = "#3a3a42"; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(100, 60 + k * 80); g.bezierCurveTo(250, 40 + k * 90, 380, 90 + k * 60, 512, 70 + k * 80); g.stroke(); }
        g.fillStyle = "#241726"; g.beginPath(); g.arc(96, 200, 9, 0, 7); g.fill(); g.strokeStyle = "#3a2a1a"; g.lineWidth = 10; g.strokeRect(5, 5, 502, 340); }) }));
      mp.rotation.y = Math.PI / 2; mp.position.set(-6.88, 2.6, 3.0); Og.add(mp); }
    { this.offWin = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.04, 0.06, 0.16) }); const w = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), this.offWin); w.rotation.y = Math.PI; w.position.set(2.2, 3.2, 5.9); Og.add(w);
      this.moon = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.4, 2.0) })); this.moon.rotation.y = Math.PI; this.moon.position.set(2.9, 3.8, 5.88); Og.add(this.moon); }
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
    const explain = s.set === "office" && s.light === "lamp";
    const inside = s.set === "office" || s.set === "room";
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
    this.stars.visible = false; this.stars.position.copy(cam.position);
    for (let i = 0; i < this.clouds.length; i++) { const m = this.clouds[i]; m.visible = !inside && !explain && s.light !== "night"; m.lookAt(cam.position.x, m.position.y, cam.position.z); (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4]; }
    // ---- sets ----
    this.beach.visible = s.set === "beach"; this.road.visible = s.set === "road"; this.park.visible = s.set === "park"; this.room.visible = s.set === "room"; this.office.visible = s.set === "office";
    if (explain) this.offWin.color.setRGB(0.04, 0.06, 0.16); else this.offWin.color.setRGB(1.2, 1.35, 1.5); this.moon.visible = explain;
    this.deskLamp.visible = true;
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
export { BEACH };
