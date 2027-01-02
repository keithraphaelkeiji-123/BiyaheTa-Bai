// "The Toledo War" (built from the Acoustic Kitty engine) as one three.js scene: sky, the border (the muddy Toledo
// Strip between Ohio's and Michigan's camps, the village of Toledo on the river), the hall of Congress (podium, desks,
// flags; by night the foggy amber-lamp room of the explanation) and the snowy north (pines, the mine in the hill).
// Cast and effects are posed per frame from stage() (cast.ts). update(id, f, camera) is pure in id + f.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, tri, Kit, house } from "./build";
import { ctex, cloudHD, stoneHD, grassHD, planksHD } from "./paint";
import { LIGHTS, LOOK, LName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { CARD_K } from "./cardshade";
import { Actor, Fx, Pool, stage } from "./cast";
import { FPS, SHOTS, STRIP, TOWN_Z, HALL, NORTH, camAt, ShotDef } from "./story";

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

// ---------------- props ----------------
/** a round toon tree: trunk + three lumpy canopy balls */
const tree = (b: Batch, x: number, z: number, s: number, c: string) => {
  b.add(new THREE.CylinderGeometry(0.14 * s, 0.22 * s, 2.2 * s, 7).translate(x, 1.1 * s, z), col("#6a4a2e"));
  b.add(new THREE.IcosahedronGeometry(1.3 * s, 1).translate(x, 2.9 * s, z), col(c));
  b.add(new THREE.IcosahedronGeometry(0.95 * s, 1).translate(x + 0.8 * s, 2.5 * s, z + 0.2 * s), col(c));
  b.add(new THREE.IcosahedronGeometry(0.9 * s, 1).translate(x - 0.7 * s, 2.6 * s, z - 0.3 * s), col(c));
};
/** a pine: trunk + three stacked cones; snowy = white caps on each tier */
const pine = (b: Batch, x: number, z: number, s: number, snowy: boolean) => {
  b.add(new THREE.CylinderGeometry(0.1 * s, 0.16 * s, 1.0 * s, 6).translate(x, 0.5 * s, z), col("#5a3e2a"));
  for (let i = 0; i < 3; i++) {
    const r = (1.25 - 0.32 * i) * s, y = (1.0 + 0.95 * i) * s, hh = 1.6 * s;
    b.add(new THREE.ConeGeometry(r, hh, 8).translate(x, y + hh / 2, z), col(i % 2 ? "#2f5a3a" : "#2a4f34"));
    if (snowy) b.add(new THREE.ConeGeometry(r * 0.55, hh * 0.45, 8).translate(x, y + hh * 0.78, z), col("#f4f6fa"));
  }
};
/** an army tent: a four-sided pyramid on a low skirt, canvas colour c */
const tent = (b: Batch, x: number, z: number, s: number, c: string) => {
  bx(b, col(c), x - 1.0 * s, 0, z - 1.0 * s, x + 1.0 * s, 0.35 * s, z + 1.0 * s);
  b.add(new THREE.ConeGeometry(1.45 * s, 1.7 * s, 4).rotateY(Math.PI / 4).translate(x, 0.35 * s + 0.85 * s, z), col(c));
  bx(b, col("#3a2a22"), x - 0.22 * s, 0, z - 1.02 * s, x + 0.22 * s, 0.9 * s, z - 0.98 * s); // the dark door flap
};
/** a log cabin facing -z: plank box + gable roof prism */
const cabin = (b: Batch, x: number, z: number, w: number, d: number, hh: number, roofC: string) => {
  const logs = lam("logs", () => ({ map: planksHD() }));
  bx(b, logs, x - w / 2, 0, z - d / 2, x + w / 2, hh, z + d / 2, 2);
  const r = col(roofC), y = hh, rh = d * 0.45;
  const dq = (a: THREE.Vector3, e: THREE.Vector3, c: THREE.Vector3, f: THREE.Vector3) => { b.add(quad(a, e, c, f), r); b.add(quad(f, c, e, a), r); }; // roofs seen from both sides
  dq(V(x - w / 2 - 0.2, y, z - d / 2 - 0.3), V(x + w / 2 + 0.2, y, z - d / 2 - 0.3), V(x + w / 2 + 0.2, y + rh, z), V(x - w / 2 - 0.2, y + rh, z));
  dq(V(x + w / 2 + 0.2, y, z + d / 2 + 0.3), V(x - w / 2 - 0.2, y, z + d / 2 + 0.3), V(x - w / 2 - 0.2, y + rh, z), V(x + w / 2 + 0.2, y + rh, z));
  b.add(tri(V(x - w / 2, y, z - d / 2), V(x - w / 2, y, z + d / 2), V(x - w / 2, y + rh, z)), logs);
  b.add(tri(V(x + w / 2, y, z + d / 2), V(x + w / 2, y, z - d / 2), V(x + w / 2, y + rh, z)), logs);
  bx(b, col("#4a2e1e"), x - 0.35, 0, z - d / 2 - 0.04, x + 0.35, 1.5, z - d / 2); // door
  for (const dx of [-w / 2 + 0.7, w / 2 - 0.7]) if (w > 2.4) bx(b, col("#f0d890"), x + dx - 0.3, 1.0, z - d / 2 - 0.04, x + dx + 0.3, 1.6, z - d / 2);
  bx(b, col("#8a8078"), x + w / 2 - 0.8, hh, z + 0.2, x + w / 2 - 0.4, hh + rh + 0.6, z + 0.6); // chimney
};
/** a flat waving pennant on a pole: the flag mesh is returned for the shot code */
const pennantTex = (key: string, field: string, text: string) => ctex("pen" + key, 512, 300, (g) => {
  g.fillStyle = field; g.fillRect(0, 0, 512, 300); g.strokeStyle = "#241726"; g.lineWidth = 10; g.strokeRect(5, 5, 502, 290);
  g.fillStyle = "#f4f0e4"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 92px sans-serif"; g.fillText(text, 256, 156);
});
/** the stars and stripes of the 1830s (13 stripes, a blue canton of stars) */
const usFlagTex = () => ctex("usFlag1836", 760, 400, (g) => {
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f4f0e4" : "#c8323a"; g.fillRect(0, (i * 400) / 13, 760, 400 / 13 + 1); }
  g.fillStyle = "#2a3a7a"; g.fillRect(0, 0, 320, 216);
  g.fillStyle = "#f4f0e4"; for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) { g.beginPath(); g.arc(30 + c * 52, 26 + r * 42, 9, 0, 7); g.fill(); }
  g.strokeStyle = "#241726"; g.lineWidth = 8; g.strokeRect(4, 4, 752, 392);
});
/** snow ground: white with soft blue drifts and sparkle */
const snowTex = () => ctex("snowGround", 1024, 1024, (g, r) => {
  g.fillStyle = "#eef2f8"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "200,212,236" : "255,255,255"},${0.25 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 30 + r() * 90, 10 + r() * 30, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 1600; i++) { g.fillStyle = "rgba(170,186,220,0.5)"; g.fillRect(r() * 1024, r() * 1024, 2, 2); }
});
/** mud: wet brown with puddles and boot prints */
const mudTex = () => ctex("mudStrip", 1024, 1024, (g, r) => {
  g.fillStyle = "#8a6a46"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "110,82,54" : "160,128,92"},${0.25 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 14 + r() * 70, 8 + r() * 30, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 26; i++) { g.fillStyle = "rgba(120,150,170,0.55)"; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 30 + r() * 50, 10 + r() * 16, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 2400; i++) { g.fillStyle = r() > 0.5 ? "rgba(70,50,32,0.5)" : "rgba(180,150,110,0.4)"; g.fillRect(r() * 1024, r() * 1024, 3, 3); }
});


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
  private border = new THREE.Group(); private hall = new THREE.Group(); private north = new THREE.Group();
  private stars: THREE.Points;
  private podLamp: THREE.Mesh; private flags: THREE.Mesh[] = [];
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

    // ---- the border: the muddy Toledo Strip along z, Ohio's camp (+x, screen left), Michigan's (-x), Toledo on the river ----
    const P = this.border, pb = new Batch();
    pb.add(quad(V(-260, -0.02, 260), V(260, -0.02, 260), V(260, -0.02, -260), V(-260, -0.02, -260), 70, 70), grassM);
    const md = mudTex(); md.wrapS = md.wrapT = THREE.RepeatWrapping;
    pb.add(quad(V(-STRIP, 0.004, TOWN_Z - 3), V(STRIP, 0.004, TOWN_Z - 3), V(STRIP, 0.004, -40), V(-STRIP, 0.004, -40), 1.5, 12), lam("mud", () => ({ map: md })));
    // the old surveyed lines: wooden stakes with ribbons on both edges of the strip
    for (const sx of [-1, 1]) for (let z = -30; z < TOWN_Z - 4; z += 2.5) { bx(pb, col("#a87a4a"), sx * STRIP - 0.05, 0, z - 0.05, sx * STRIP + 0.05, 0.8, z + 0.05); bx(pb, col(sx > 0 ? "#d8323a" : "#3a6ac8"), sx * STRIP - 0.06, 0.66, z - 0.06, sx * STRIP + 0.06, 0.76, z + 0.06); }
    // the camps
    for (const [x, z] of [[6.5, 4], [9.5, 7], [7.5, 10.5], [11.5, 2.5]] as const) tent(pb, x, z, 1.0, "#f0e8d8");
    for (const [x, z] of [[-6.5, 4.5], [-9.5, 7.5], [-7.5, 11], [-11.5, 3]] as const) tent(pb, x, z, 1.0, "#dde4ec");
    for (const [x, z] of [[5.2, 9], [-5.2, 9.5]] as const) { pb.add(new THREE.CylinderGeometry(0.05, 0.06, 5.2, 8).translate(x, 2.6, z), col("#e0dcd0")); }
    // a little campfire ring on each side
    for (const x of [8.5, -8.5]) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; bx(pb, col("#8a8480"), x + 0.45 * Math.cos(a) - 0.1, 0, 6 + 0.45 * Math.sin(a) - 0.1, x + 0.45 * Math.cos(a) + 0.1, 0.16, 6 + 0.45 * Math.sin(a) + 0.1); }
    // Toledo: log cabins and a few frame houses on the riverbank, a dock, the river and its far shore
    for (const [x, z, w, d, hh, rc] of [[-6, TOWN_Z + 1, 4, 3.2, 2.4, "#6a4a3a"], [-1.5, TOWN_Z + 2.5, 3.2, 3, 2.2, "#7a5040"], [3.5, TOWN_Z + 1.2, 4.4, 3.4, 2.6, "#5a3a2e"], [8.5, TOWN_Z + 2, 3.4, 3, 2.3, "#6a4a3a"], [-11, TOWN_Z + 2.4, 3.6, 3, 2.3, "#7a5040"], [13, TOWN_Z + 1.5, 3.4, 3, 2.2, "#5a3a2e"]] as const) cabin(pb, x, z, w, d, hh, rc);
    house(pb, 0.5, TOWN_Z + 6.5, Math.PI, 6, 4.5, 4.2, 1); house(pb, -8, TOWN_Z + 7, Math.PI, 5, 4, 3.8, 0); house(pb, 9, TOWN_Z + 7, Math.PI, 5, 4, 3.6, 2);
    bx(pb, col("#9a7a52"), -1.2, 0.3, TOWN_Z + 9.5, 1.2, 0.45, TOWN_Z + 15); for (let z = TOWN_Z + 10; z < TOWN_Z + 15; z += 1.2) for (const x of [-1.1, 1.1]) bx(pb, col("#6a4a2e"), x - 0.08, -0.6, z - 0.08, x + 0.08, 0.55, z + 0.08);
    pb.add(quad(V(-200, 0.01, TOWN_Z + 9.5), V(200, 0.01, TOWN_Z + 9.5), V(200, 0.01, TOWN_Z + 70), V(-200, 0.01, TOWN_Z + 70), 1, 1), col("#4a86b8"));
    for (let i = 0; i < 30; i++) { const x = -90 + i * 6.3; pine(pb, x, TOWN_Z + 74 + (i % 3) * 2, 1.6, false); }
    // the sailboat at the dock
    bx(pb, col("#f0e8d8"), 2.0, 0.1, TOWN_Z + 11, 3.2, 0.6, TOWN_Z + 14.5); pb.add(new THREE.CylinderGeometry(0.05, 0.05, 4.2, 6).translate(2.6, 2.6, TOWN_Z + 12.6), col("#6a4a2e"));
    pb.add(tri(V(2.62, 0.9, TOWN_Z + 11.4), V(2.62, 0.9, TOWN_Z + 14.2), V(2.62, 4.4, TOWN_Z + 12.6)), lam("sail", () => ({ color: "#fbf6ea", side: THREE.DoubleSide })));
    // the forest along both sides
    for (let i = 0; i < 60; i++) {
      const u = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, v2 = Math.abs(Math.sin(i * 78.233) * 12345.678) % 1;
      const sd = i % 2 ? 1 : -1, x = sd * (15 + u * 24), z = -20 + v2 * 44;
      if (i % 3) tree(pb, x, z, 1.0 + ((i * 7) % 5) * 0.12, ["#4f8a3a", "#5a9a44", "#447a34"][i % 3]); else pine(pb, x, z, 1.3, false);
    }
    pb.build(P);
    { const sg = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.9), new THREE.MeshBasicMaterial({ map: signTex("toledoSign", "TOLEDO", "", "#f4ead0", "#3a2410") })); sg.rotation.y = Math.PI; sg.position.set(0, 2.2, TOWN_Z - 2.2); P.add(sg);
      const pb2 = new Batch(); for (const x of [-1.5, 1.5]) bx(pb2, col("#6a4a2e"), x - 0.07, 0, TOWN_Z - 2.15, x + 0.07, 2.7, TOWN_Z - 2.0); pb2.build(P); }
    for (const [x, z, f, txt] of [[5.2, 9, "#c8323a", "OHIO"], [-5.2, 9.5, "#2a5aa8", "MICH."]] as const) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.0).translate(0.85 * Math.sign(x), 0, 0), new THREE.MeshBasicMaterial({ map: pennantTex(txt, f, txt), side: THREE.DoubleSide }));
      m.position.set(x, 4.6, z); m.rotation.y = Math.PI; P.add(m); this.flags.push(m);
    }
    R.add(P);

    // ---- the hall of Congress: pale stone walls, columns, a red carpet, the podium, the flag and a big map board ----
    const Hg = this.hall, hb = new Batch();
    room(hb, lam("hallWall", () => ({ map: stoneHD("hallWallHD", ["#e8e0d0", "#e0d8c6", "#efe8da", "#d8cfbc"], "#b8ae9c") })), col("#8a2a2a"), "#c8b890");
    for (const x of [-6.2, -3.6, 3.6, 6.2]) { hb.add(new THREE.CylinderGeometry(0.34, 0.4, 5.6, 14).translate(x, 2.8, 4.6), col("#f0ead8")); bx(hb, col("#e0d8c4"), x - 0.5, 5.6, 4.1, x + 0.5, 6.0, 5.1); bx(hb, col("#e0d8c4"), x - 0.5, 0, 4.1, x + 0.5, 0.3, 5.1); }
    bx(hb, col("#6a3a22"), -1.6, 0, 3.6, 1.6, 0.5, 5.4); bx(hb, col("#7a4628"), -0.7, 0.5, 3.6, 0.7, 1.55, 4.3); bx(hb, col("#8a5632"), -0.85, 1.55, 3.5, 0.85, 1.65, 4.4); // dais + podium
    for (let r = 0; r < 2; r++) for (const i of [0, 3]) { const x = -4.2 + i * 2.8, z = 0.2 - r * 2.2; bx(hb, col("#6a4428"), x - 0.9, 0, z - 0.4, x + 0.9, 0.78, z + 0.4); bx(hb, col("#7a5030"), x - 1.0, 0.78, z - 0.5, x + 1.0, 0.84, z + 0.5); }
    bx(hb, col("#c8a040"), -6.8, 4.9, 5.9, 6.8, 5.05, 6.0); // gilt trim
    hb.build(Hg);
    { const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.37), new THREE.MeshLambertMaterial({ map: usFlagTex() })); fl.rotation.y = Math.PI; fl.position.set(-5.0, 3.4, 5.88); Hg.add(fl); }
    { const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.37), new THREE.MeshLambertMaterial({ map: usFlagTex() })); fl.rotation.y = Math.PI; fl.position.set(5.0, 3.4, 5.88); Hg.add(fl); }
    for (const x of [-4.8, 0, 4.8]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), glowM(5.5, 4.6, 2.8)); l.position.set(x, 5.3, 0.5); l.layers.set(NOINK); Hg.add(l); }
    this.podLamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), glowM(7, 3.8, 1.2)); this.podLamp.position.set(0.55, 1.95, 3.9); this.podLamp.layers.set(NOINK); Hg.add(this.podLamp);
    Hg.position.set(...HALL); R.add(Hg);

    // ---- the north: snow, pines, a rocky hill with the mine mouth, the frozen lake beyond ----
    const Ng = this.north, nb = new Batch();
    const sn = snowTex(); sn.wrapS = sn.wrapT = THREE.RepeatWrapping;
    nb.add(quad(V(-260, -0.02, 260), V(260, -0.02, 260), V(260, -0.02, -260), V(-260, -0.02, -260), 50, 50), lam("snow", () => ({ map: sn })));
    const rock = lam("rockHD", () => ({ map: stoneHD("rockHD", ["#8a8478", "#7e786c", "#948e82", "#726c62"], "#5a554c") }));
    bx(nb, rock, -6, 0, 7.5, 6, 3.6, 14, 2); bx(nb, rock, -9, 0, 9, -5, 2.4, 14, 2); bx(nb, rock, 5, 0, 9, 9.5, 2.8, 14, 2);
    bx(nb, col("#f4f6fa"), -6.1, 3.6, 7.4, 6.1, 3.9, 14.1); bx(nb, col("#f4f6fa"), -9.1, 2.4, 8.9, -4.9, 2.6, 14.1); bx(nb, col("#f4f6fa"), 4.9, 2.8, 8.9, 9.6, 3.0, 14.1);
    bx(nb, col("#14110f"), -1.1, 0, 7.42, 1.1, 2.2, 7.5); // the mine mouth
    for (const x of [-1.25, 1.1]) bx(nb, col("#7a5432"), x, 0, 7.3, x + 0.16, 2.4, 7.46); bx(nb, col("#7a5432"), -1.35, 2.3, 7.3, 1.35, 2.5, 7.46); // timber frame
    for (const z of [5.6, 6.5, 7.2]) bx(nb, col("#6a4a2e"), -0.7, 0, z - 0.08, 0.7, 0.06, z + 0.08); for (const x of [-0.45, 0.45]) bx(nb, col("#8a8a92"), x - 0.03, 0.06, 5.2, x + 0.03, 0.1, 7.4); // rail track
    for (let i = 0; i < 70; i++) {
      const u = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, v2 = Math.abs(Math.sin(i * 78.233) * 12345.678) % 1;
      const sd = i % 2 ? 1 : -1, x = sd * (3.5 + u * 30), z = -16 + v2 * 50;
      if (Math.abs(x) < 10 && z > 6 && z < 15) continue;
      pine(nb, x, z, 1.0 + ((i * 7) % 5) * 0.15, true);
    }
    nb.add(quad(V(-200, 0.01, 40), V(200, 0.01, 40), V(200, 0.01, 200), V(-200, 0.01, 200), 1, 1), col("#b8cce0"));
    nb.build(Ng);
    Ng.position.set(...NORTH); R.add(Ng);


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
  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light], K = LOOK[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.05; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const explain = id === 10 || id === 11;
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
    this.border.visible = s.set === "border"; this.hall.visible = s.set === "hall"; this.north.visible = s.set === "north";
    this.podLamp.visible = explain;
    for (let i = 0; i < this.flags.length; i++) { const fl = this.flags[i]; fl.rotation.y = Math.PI + 0.12 * Math.sin(t * 2.4 + i * 1.7); }
    // ---- cast + effects + traffic ----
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
export { STRIP };
