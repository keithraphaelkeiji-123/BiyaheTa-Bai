// Paul Boyton: who does what in every shot. Everybody is drawn by folk.ts (one body and one way of acting for all); this file places them, gives them
// their tracks, their tools, the gas, the fire and the lamps. Cards are billboards that face the camera; they throw real shadows and real lamps light them.
import * as THREE from "three";
import { cloth, fxContact, Pen } from "./toon";
import * as TT from "./story";
import { at3, clamp01, lerp, SHOTS, smooth, V3 } from "./story";
import { NOINK } from "./ink";
import { act, Acted, back } from "../../max_act";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";
import { bow, INKH as INK, P2 } from "./hands";
import { CH, CW, dk, drawFolk, emptyHood, hatP, hh, hoseP, Key, Look, lt, nozzleP, OX, OY, Say, SOLE, St, stateAt, track, Track } from "./folk";
import * as P from "./people";
import { bedC } from "./seadefs";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export const lobe = (a: number) => 0.72 + 0.28 * Math.sin(a * 5 + 1) * Math.cos(a * 2);
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; return { cv, tex, w, h }; };
/** one canvas per distinct drawing; canvases that are not wanted any more are used again */
export class Pool {
  private live = new Map<string, Entry>(); private free: Entry[] = []; private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) { const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw }; this.reqs.push(r); return r; }
  flush() {
    const want = new Map<string, Req[]>(); for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) { let e = this.live.get(key);
      if (!e) { const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h); e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h); const g = e.cv.getContext("2d")!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0); r.draw(new Pen(g)); e.tex.needsUpdate = true; this.live.set(key, e); }
      for (const r of rs) r.tex = e.tex; }
    while (this.free.length > 40) this.free.shift()!.tex.dispose();
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: Max is 1.5 m tall
const BODY = (() => { const g = new THREE.PlaneGeometry(CW * SU, CH * SU); g.translate(0, (OY + SOLE - CH / 2) * SU, 0); return g; })(), CARD = new THREE.PlaneGeometry(1, 1);
const depthOf = () => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
/** a person: lit card that throws its own silhouette as a shadow */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat = depthOf(); r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide })); this.mat.alphaToCoverage = false;
    this.mesh = new THREE.Mesh(BODY, this.mat); this.mesh.customDepthMaterial = this.dmat;
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.visible = false; this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK); parent.add(this.mesh);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** a thing: hard cut-out (rocks, animals, tools: they throw shadows), soft see-through (dust, light) or the dark pool under the feet */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; dmat = depthOf(); r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }); this.mat.alphaToCoverage = false;
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide }); this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat); this.mesh.customDepthMaterial = this.dmat; this.mesh.visible = false; this.mesh.layers.set(NOINK); parent.add(this.mesh);
  }
  use(soft: boolean, sh: boolean, add = false) { const bl = add ? THREE.AdditiveBlending : THREE.NormalBlending; if (this.soft.blending !== bl) { this.soft.blending = bl; this.soft.needsUpdate = true; } this.mesh.material = soft ? this.soft : this.mat; this.mesh.castShadow = sh && !soft; }
  bind() { const t = this.r?.tex; if (!t) return;
    if (this.r!.key.includes("|blob|")) { if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; } this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5; }
    else { this.mat.map = t; this.soft.map = t; this.dmat.map = t; this.mesh.renderOrder = 0; } }
}

// ---------------- placements ----------------
export type Place = { key: string; draw: (p: Pen) => void; x: number; y: number; z: number; scale: number; roll?: number; /** he lies on his back, head away from us; the number tips him with the wave */ flat?: number; yaw?: number; size: [number, number, number] };
/** k = pixels per unit of the drawing; sh = throws a shadow */
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; k?: number; flat?: boolean; rot?: number; soft?: boolean; sh?: boolean; /** light: it only makes things brighter */ add?: boolean };
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; /** height of the picture in pixels */ px: number };
/** a real lamp: where, how far it reaches, its colour */
export type Lamp = { p: V3; r: number; c: V3 };
/** drops = spray, real balls of water [x, y, z, radius]; rings = foam round things in the water; boats = where the small boats lie [which, x, z, turn, lift] */
export type Stage = { places: Place[]; fx: FxPlace[]; lamps: Lamp[]; drops: [number, number, number, number][]; rings: [number, number, number, number][]; boats: [string, number, number, number, number][]; /** a crown of water thrown up by something heavy [x, y, z, radius, height, 0..1 how thin] */ crowns: [number, number, number, number, number, number][] };
const STEPS = [0.2, 0.3, 0.45, 0.7, 1, 1.4, 2, 2.6];
/** how many pixels a unit needs so that the card is as sharp as the picture */
const crisp = (need: number, max = 2.6) => Math.min(max, STEPS.find((s) => s >= need * 0.86) ?? 2.6);

// ---------------- small drawings ----------------
const CREAM = "#fff3de", GOLD = "#ffc81a", RED = "#d9352c", LILAC = "#a89fc0", STEEL = "#c8c0da", BROWN = "#a4532c", WOOD = "#c98a5c", GREEN = "#3f8f6a";
const starP = (p: Pen, x: number, y: number, r0: number, r1: number, n: number, c: string, lw: number, rot = 0) => { const Q: P2[] = []; for (let i = 0; i < 2 * n; i++) { const a = (i * Math.PI) / n + rot, r = i % 2 ? r0 : r1; Q.push([x + r * Math.cos(a), y + r * Math.sin(a) * 0.94]); } p.poly(Q, c, lw); };
const smackD = (p: Pen) => { starP(p, 200, 200, 104, 186, 10, GOLD, 14); starP(p, 200, 200, 58, 112, 10, CREAM, 0, 0.1); };
const puffD = (k: number, c = "#f2e4c8") => (p: Pen) => { const B: [number, number, number][] = [[110, 170, 62], [190, 120, 78], [280, 160, 66], [200, 190, 76]]; for (const [x, y, r] of B) p.ell(x + 8 * Math.sin(k + x), y, r + 9, r * 0.84 + 9, INK, 0); for (const [x, y, r] of B) p.ell(x + 8 * Math.sin(k + x), y, r, r * 0.84, c, 0); p.arc(200, 128, 40, 30, 200, 330, 7, dk(c, 0.25)); };
const noteD = (c: string) => (p: Pen) => { p.stroke([[70, 150], [70, 40], [150, 24], [150, 130]], 30, INK); for (const [x, y] of [[50, 152], [130, 134]]) p.ell(x, y, 32, 25, INK, 0); p.stroke([[70, 150], [70, 42], [150, 26], [150, 130]], 11, c); for (const [x, y] of [[50, 152], [130, 134]]) p.ell(x, y, 21, 15, c, 0); };
const dropD = (p: Pen) => p.poly([...bow([30, 6], [60, 44], [46, 62]), ...bow([46, 62], [30, 80], [14, 62]), ...bow([14, 62], [0, 44], [30, 6])], "#9fd0ff", 8);
const cloudD = (s: number) => (p: Pen) => { for (const [x, y, r] of [[120, 150, 74], [220, 110, 96], [330, 120, 88], [430, 156, 70], [280, 164, 100]]) p.ell(x + 8 * Math.sin(s * 2 + x), y, r, r * 0.72, "#ffffff", 0); };
const birdD = (w: number) => (p: Pen) => { const y = [-46, 4, 40][w]; p.stroke([...bow([14, 80 + y], [60, 50], [100, 84]), ...bow([100, 84], [140, 50], [186, 80 + y])], 13); };
// ---------------- this film's own things ----------------
const CANVAS = cloth("#d8bd86", "canvas"), BRASS = "#c98a3c", DARK = "#3a3450";
const radial = (c0: string, c1: string) => (p: Pen) => { const g = p.g, q = g.createRadialGradient(200, 200, 10, 200, 200, 200); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.fillRect(0, 0, 400, 400); };
const ropeD = (n: number) => (p: Pen) => { p.stroke([[30, 0], [30, n]], 26, INK); p.stroke([[30, 0], [30, n]], 12, "#d8b070"); for (let y = 8; y < n; y += 22) p.stroke([[25, y], [36, y + 9]], 4, "#8a5a30"); };

/** the giant cork beside him */
const corkD = (p: Pen) => { const c = "#d9a566"; p.poly([...bow([40, 60], [150, 20], [260, 60]), [236, 330], ...bow([236, 330], [150, 366], [64, 330])], c, 14); p.clip([[40, 60], [260, 60], [236, 330], [64, 330]], () => { p.fade(dk(c, 0.3), 110, 60); for (let i = 0; i < 26; i++) p.ell(60 + 190 * hh(i, 1), 80 + 250 * hh(i, 2), 5 + 7 * hh(i, 3), 4 + 3 * hh(i, 4), dk(c, 0.35), 0); }); p.ell(150, 62, 112, 30, lt(c, 0.25), 13); };
const moonD = (p: Pen) => { p.ell(200, 200, 150, 150, "#fff3c8", 0); for (const [x, y, r] of [[150, 160, 30], [250, 230, 40], [170, 270, 20], [240, 130, 16]]) p.ell(x, y, r, r * 0.9, "#ecd79a", 0); };
/** the double paddle across his lap; a = tilt, q = length */
const paddleP = (a: number, cy = 560, q = 318) => (p: Pen) => { const g = p.g; g.save(); g.translate(300, cy); g.rotate(a); p.stroke([[-q + 60, 0], [q - 60, 0]], 30, INK); p.stroke([[-q + 60, 0], [q - 60, 0]], 13, "#e0b070"); for (const s of [-1, 1]) { p.poly([...bow([s * (q - 92), -12], [s * (q - 60), -44], [s * q, -34]), ...bow([s * q, -34], [s * (q + 26), 0], [s * q, 34]), ...bow([s * q, 34], [s * (q - 60), 44], [s * (q - 92), 12])], "#d9453c", 13); p.stroke([[s * (q - 66), 0], [s * (q - 8), 0]], 8, "#ff9a86"); } g.restore(); };
/** the small sail he set on his foot */
const footSail = (w: number) => (p: Pen) => { p.stroke([[226, 690], [176, 200]], 32, INK); const S: P2[] = [[180, 214], ...bow([180, 214], [10 - 30 * w, 420 + 20 * w], [-70, 604]), ...bow([-70, 604], [80, 634 + 14 * w], [222, 618])]; p.poly(S, cloth("#fff3de", "canvas"), 14); p.clip(S, () => { for (const k of [0.3, 0.62]) p.stroke(bow([180 - 260 * k, 214 + 390 * k], [150 - 120 * k, 420 + 190 * k], [200 + 10 * k, 300 + 300 * k]), 7, "#d8bd86"); p.poly([[130, 430], [60, 540], [212, 540], [206, 430]], "#d9453c", 0); }); p.stroke([[226, 690], [176, 200]], 14, "#c98a5c"); };
// ---------------- the stage ----------------
type Tool = [string, number?, number?];
type Opt = Partial<Omit<St, "L" | "R">> & { L?: P2; R?: P2; sc?: number; roll?: number; /** what he looks at: a point, a point that moves, or a direction -1..1 */ see?: V3 | ((f: number) => V3 | P2) | P2 | null; tl?: Tool; tr?: Tool; key?: string; blob?: boolean; /** last changes to his state */ mod?: (S: St) => void; /** he is not thrown up when the ground jumps */ calm?: boolean; chat?: boolean; /** nothing is drawn below this line (a window sill), except to the right of clipX */ clip?: number; clipX?: number; flat?: number; yaw?: number };
const ACT = new Map<string, { a0: number; A: Acted[] }>(), TRK = new Map<string, Track>();
const cl = (x: number, a = -1, b = 1) => Math.min(b, Math.max(a, x)), osc = (f: number, per: number, ph = 0) => Math.sin((f / per + ph) * Math.PI * 2);
const go = (f: number, a: number, n: number) => smooth((f - a) / n), bk = (f: number, a: number, n: number) => back((f - a) / n);
export const stage = (id: number, f: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], lamps: [], drops: [], rings: [], boats: [], crowns: [] }, s = SHOTS[id - 1], O = (x: number, y: number, z: number): V3 => at3(s.set, x, y, z);
  const dist = (a: V3) => Math.max(0.5, Math.hypot(cam.pos.x - a[0], cam.pos.y - a[1], cam.pos.z - a[2])), ppm = (a: V3) => cam.px / (0.9326 * dist(a));
  const fx = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, e: Partial<FxPlace> = {}) => { if (w < 0.004) return; const k = e.k ?? crisp((w * ppm(at)) / cw, 3); out.fx.push({ key: `${key}|${k}`, cw: Math.round(cw * k), ch: Math.round(ch * k), k, draw, x: at[0], y: at[1], z: at[2], w, h: (w * ch) / cw, ...e, }); };
  /** how high the ground throws everybody at frame q */
  let JOLT: [number, number][] = [], SEE: Opt["see"] = null;
  const jolt = (q: number) => { let u = 0; for (const [a, h] of JOLT) { const n = q - a; if (n >= 0 && n < 11) u += h * 4 * (n / 11) * (1 - n / 11); } return u; };
  const blob = (at: V3, sc: number, up = 0) => { const k = 1 - 0.5 * clamp01(up / 0.7), c = s.light === "night" ? "#8a86a4" : s.light === "lamp" ? "#8c7f92" : "#8f8cae"; fx(`blob|c|${c}`, 128, 128, (p) => fxContact(p, c), [at[0], at[1] + 0.012, at[2]], 0.62 * sc * k, { flat: true, h: 0.36 * sc * k, k: 1 }); };
  const camR = (q: number) => { const c = TT.camAt(id, q), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], l = Math.hypot(x, z) || 1; return { r: [-z / l, x / l] as const, n: [-x / l, -z / l] as const }; };

  /** one person. at = where the feet are (may move), K = the track; returns a function: point of the drawing -> point of the world */
  const folk = (w: Look, i: number, at: V3 | ((q: number) => V3), K: Key[], o: Opt = {}) => {
    const pos = typeof at === "function" ? at : () => at, sc = (o.sc ?? 1) * (w.scale ?? 1), tk = `${id}|${i}`, W = w.W ?? 1; let T = TRK.get(tk); if (!T) { T = track(K, i, W); TRK.set(tk, T); }
    let C = ACT.get(tk); if (!C) { const a0 = s.a - 26, n = s.b - s.a + 34, see = o.see === undefined ? SEE : o.see, look = (k: number): P2 => { const q = Math.max(s.a, a0 + k); if (!see) return [0, 0]; const g = typeof see === "function" ? see(q) : see; if (g.length === 2) return g; const h = pos(q), { r, n: m } = camR(q), d: V3 = [g[0] - h[0], g[1] - (h[1] + 1.3 * sc), g[2] - h[2]], x = d[0] * r[0] + d[2] * r[1], z = d[0] * m[0] + d[2] * m[1], l = Math.hypot(x, d[1], z) + 0.25; return [cl((1.35 * x) / l), cl((-1.25 * d[1]) / l)]; }, B: number[] = []; for (let b = Math.round(12 + 80 * hh(i, 7)); b < n; b += Math.round(88 + 26 * hh(i, b))) B.push(b); C = { a0, A: act(n, look, B) }; ACT.set(tk, C); }
    const q = f, a = C.A[Math.max(0, Math.min(C.A.length - 1, q - C.a0))], S = stateAt(T, q, i, w, a, o.calm ? undefined : jolt), P0 = pos(q);
    for (const [k, v] of Object.entries(o)) if (v !== undefined && !["sc", "roll", "see", "tl", "tr", "key", "blob", "mod", "calm", "chat", "clip", "clipX", "flat", "yaw"].includes(k)) (S as Record<string, unknown>)[k] = v;
    const tool = (t: Tool) => ({ d: P.TOOL[t[0]] ?? P.TOOL.cane, a: t[1] ?? 0, k: t[2] ?? 1 }); if (o.tl) S.hl = tool(o.tl); if (o.tr) S.hr = tool(o.tr);
    if (o.chat) { const c = Math.floor((q + i * 5) / 3), m = hh(c, i); S.say = Math.floor((q + i * 11) / 26) % 3 === 2 ? S.say : ([0.1 + 0.85 * m, 0.2 + 0.7 * hh(c, i + 3), false] as Say); }
    o.mod?.(S); const d = dist([P0[0], P0[1] + 1, P0[2]]), k = crisp((SU * sc * cam.px) / (0.9326 * d)); if (Math.hypot(cam.pos.x - P0[0], cam.pos.z - P0[2]) < 0.7) return () => P0;
    out.places.push({ key: `f|${w.k}|${i}|${id}|${q}|${o.key ?? ""}`, x: P0[0], y: P0[1], z: P0[2], scale: sc, roll: o.roll, flat: o.flat, yaw: o.yaw, size: [Math.round(CW * k), Math.round(CH * k), k], draw: (p) => { p.g.save(); p.g.translate(OX, OY); if (o.clip !== undefined) { p.g.beginPath(); p.g.rect(-OX, -OY, CW, o.clip + OY); if (o.clipX) p.g.rect(o.clipX, o.clip, CW, CH); p.g.clip(); } drawFolk(p, q, w, S); p.g.restore(); } }); if (o.blob !== false) blob(P0, sc * (0.7 + 0.3 * W), (S.up ?? 0) * SU);
    const { r, n } = camR(q), co = Math.cos(o.roll ?? 0), si = Math.sin(o.roll ?? 0); return (x: number, y: number, dn = 0): V3 => { const u = (x - 300) * SU * sc, v = (SOLE - y) * SU * sc, X = u * co - v * si, Y = u * si + v * co; return [P0[0] + r[0] * X + n[0] * dn, P0[1] + Y, P0[2] + r[1] * X + n[1] * dn]; };
  };
  // ---- things ----
  const puffs = (at: V3, t0: number, n = 6, w = 0.5, spread = 0.7, c?: string) => { for (let k = 0; k < n; k++) { const u = (f - t0 - k * 0.4) / 15; if (u <= 0 || u >= 1) continue; const d = (n > 1 ? (k / (n - 1)) * 2 - 1 : 0) * spread * (1 - (1 - u) ** 2.4), sz = w * (0.5 + 0.8 * hh(k, 3)) * Math.min(1, u * 5) * (1 - u ** 2.2); fx(`pf${k % 3}${c ?? ""}`, 400, 300, puffD(k % 3, c), [at[0] + d, at[1] + 0.09 * w + 0.36 * w * u + 0.12 * hh(k, 5) * u, at[2] + 0.16 + 0.02 * k], sz, { rot: 0.4 * d }); } };
  const smack = (at: V3, t0: number, w: number) => { const u = (f - t0) / 7; if (u >= 0 && u < 1) fx("smk", 400, 400, smackD, at, w * (0.6 + 0.6 * u), { rot: 0.4 * hh(t0, 2) }); };
  const trail = (at: V3, dx: number, w = 0.42) => { for (let k = 0; k < 5; k++) { const u = (((f / 14 + k / 5) % 1) + 1) % 1, sz = w * (0.35 + 0.7 * u) * (1 - u ** 3); fx(`pf${k % 3}`, 400, 300, puffD(k % 3), [at[0] + dx * u, at[1] + 0.08 + 0.3 * w * u, at[2] + 0.1 * (k % 2 ? 1 : -1)], sz); } };
  const notes = (at: V3, n: number, w = 0.5, h = 0.7, t0 = -1e4) => { for (let k = 0; k < n; k++) { const u = ((((f - t0) / 40 + k / n) % 1) + 1) % 1, z = 0.17 * Math.min(1, u * 6) * (1 - 0.8 * u * u); if (f >= t0) fx(`nt${k % 3}`, 190, 190, noteD([GOLD, CREAM, "#ff9ab0"][k % 3]), [at[0] + w * (0.1 + u) * (k % 2 ? 1.1 : 0.45) + 0.06 * osc(f, 16, k * 0.3), at[1] + h * u, at[2] + 0.02 * k], z, { rot: 0.35 * osc(f, 22, k * 0.4) }); } };
  const sweat = (at: V3, n = 3) => { for (let k = 0; k < n; k++) { const u = (((f / 15 + k / n) % 1) + 1) % 1, d = k % 2 ? 1 : -1; fx("swt", 60, 84, dropD, [at[0] + d * (0.24 + 0.24 * u), at[1] + 0.2 * u - 0.5 * u * u, at[2] + 0.03], 0.07 * (1 - u * u), { rot: -d * 0.5 }); } };
  const birds = (n: number, x: number, y: number, z: number, sp = 0.05) => { for (let k = 0; k < n; k++) fx(`bd${Math.floor(f / 4 + k) % 3}`, 200, 150, birdD(Math.floor(f / 4 + k) % 3), O(x + sp * (f - s.a) + 0.9 * k + 0.3 * hh(k, 2), y + 0.5 * hh(k, 4) + 0.12 * osc(f, 30, k * 0.3), z - k), 0.8, { k: 0.5 }); };
  const smoke = (x: number, y: number, z: number, w = 0.7, n = 6) => { for (let k = 0; k < n; k++) { const u = (((f / 70 + k / n) % 1) + 1) % 1; fx(`pfs${k % 3}`, 400, 300, puffD(k % 3, "#ffffff"), O(x + 0.7 * u * w + 0.1 * osc(f, 40, k * 0.2), y + 2.0 * w * u, z - 0.02 * k), w * (0.3 + 0.8 * u) * Math.min(1, u * 6) * (1 - u ** 4)); } };
  const lens = (key: string, cw: number, ch: number, d: (p: Pen) => void, di: number, u: number, v: number, w: number, e: Partial<FxPlace> = {}) => { const c = TT.camAt(id, f), F: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]], l = Math.hypot(...F), n: V3 = [F[0] / l, F[1] / l, F[2] / l], r = cam.right, u3: V3 = [r.y * n[2] - r.z * n[1], r.z * n[0] - r.x * n[2], r.x * n[1] - r.y * n[0]], H = 2 * di * Math.tan((c.fov * Math.PI) / 360), sg = u3[1] < 0 ? -1 : 1; fx(key, cw, ch, d, [c.pos[0] + n[0] * di + (r.x * u + sg * u3[0] * v) * H, c.pos[1] + n[1] * di + (r.y * u + sg * u3[1] * v) * H, c.pos[2] + n[2] * di + (r.z * u + sg * u3[2] * v) * H], H * 0.5625 * w, e); };
  const both = (...m: ((S: St) => void)[]) => (S: St) => m.forEach((q) => q(S));
  const lamp = (p: V3, r: number, c: V3 = [1.5, 0.98, 0.5], g = 0) => { out.lamps.push({ p, r, c }); if (g) fx("glw", 400, 400, radial("rgba(255,206,120,.5)", "rgba(255,160,60,0)"), p, g, { soft: true, add: true, k: 0.5 }); };
  const lit = (J: (x: number, y: number, d?: number) => V3, x: number, y: number, r = 2.4, k = 1) => { const fl = 1 + 0.05 * Math.sin(f * 1.3) + 0.04 * Math.sin(f * 2.9); lamp(J(x, y + 112, 0.34), r, [1.9 * k * fl, 1.22 * k * fl, 0.6 * k * fl], 0.95); };
  const rope = (key: string, A0: V3, B0: V3) => { const { P: C, F, U, r } = eye(), dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], z = (Q: V3) => dot(Q.map((v, k) => v - C[k]), F), m = (z(A0) + z(B0)) / 2, to = (Q: V3) => Q.map((v, k) => C[k] + ((v - C[k]) * m) / z(Q)), A = to(A0), B = to(B0), d = B.map((v, k) => v - A[k]), x = dot(d, r), y = dot(d, U); fx(key, 60, 1400, ropeD(1400), A.map((v, k) => (v + B[k]) / 2) as V3, 0.085, { h: Math.hypot(x, y) * 1.03, rot: Math.atan2(y, x) - Math.PI / 2, k: 0.6 }); };
  const eye = () => { const c = TT.camAt(id, f), F = c.look.map((v, k) => v - c.pos[k]), l = Math.hypot(...F), n = F.map((v) => v / l), r = [cam.right.x, cam.right.y, cam.right.z]; return { P: c.pos, F: n, r, U: [r[1] * n[2] - r[2] * n[1], r[2] * n[0] - r[0] * n[2], r[0] * n[1] - r[1] * n[0]] }; };
  const hatOff = (w: Look, t0: number) => (S: St) => { if (f < t0) return; const u = smooth((f - t0) / 8); S.noHat = true; S.hR = false; S.front = true; S.R = [lerp(330, 322, u), lerp(190, 520, u)]; S.L = [lerp(240, 268, u), lerp(420, 520, u)]; S.hr = { d: (p) => { p.g.save(); p.g.scale(0.82, 0.82); p.g.translate(-300, -232); hatP(p, w, 0, 1, 0, true); p.g.restore(); } }; S.nod = (S.nod ?? 0) + 0.5 * u; };
  const walk = (dir = 0, per = 26, ph = 0): Opt => { const w = f / per + ph, c = Math.cos(w * Math.PI * 2); return { walk: w, dir, stride: 92, L: dir ? [300 - dir * 96 * c, 590 - 22 * Math.abs(c)] : [200 - 8 * c, 600 - 36 * c], R: dir ? [300 + dir * 96 * c, 590 - 22 * Math.abs(c)] : [400 - 8 * c, 600 + 36 * c] }; };
  const no = { d: () => undefined, a: 0, k: 1.05 };
  const clouds3 = () => { for (let k = 0; k < 5; k++) fx(`cl${k % 3}`, 560, 260, cloudD(k % 3), O(-30 + 15 * k + 0.01 * f + 4 * hh(k, 5), 15 + 9 * hh(k, 6), -75), 16 + 9 * hh(k, 8), { soft: true, k: 0.5 }); };
  // ---- water: he floats on the real waves ----
  const H = (x: number, z: number, q = f) => TT.HS(id, x, z, q, 0.6);
  const splash = (at: V3, t0: number, n: number, pow = 1, w = 0.5, sd = 0) => { const t = (f - t0) / 30; if (t < 0 || t > 1.6) return; for (let k = 0; k < n; k++) { const a = hh(k, 11 + sd) * 6.283, v = pow * (0.5 + 1.1 * hh(k, 12 + sd)), up = pow * (1.8 + 3.2 * hh(k, 13 + sd)), y = up * t - 4.9 * t * t; if (y < -0.1) continue; out.drops.push([at[0] + Math.cos(a) * (w * 0.5 + v * t), at[1] + y, at[2] + Math.sin(a) * (w * 0.3 + v * t), (0.012 + 0.04 * hh(k, 14) ** 3) * Math.sqrt(pow) * (1 - 0.35 * t)]); } };
  /** a crown of water: a flaring wall with rounded lobes and a bead on every lobe, like a drop in milk (lobe() is the same in world.ts) */
  const crown = (x: number, z: number, t0: number, k = 1) => { const u = (f - t0) / 20; if (u < 0 || u > 1) return; const y = H(x, z) - 0.1 - 0.5 * k * u * u, r = k * (0.35 + 0.75 * Math.sqrt(u)), h = k * 0.95 * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * u)) + 0.02; out.crowns.push([x, y, z, r, h, u]); for (let j = 0; j < 14; j++) { const a = ((j + 0.5) / 14) * Math.PI * 2, R = r * 1.32 , up = 0.09 * k * hh(j, 4) + 0.35 * k * u * hh(j, 6); for (let e = 0; e < 3; e++) { const q = a + 0.21 * e, w = 0.11 + 0.1 * hh(j, 8 + e); out.drops.push([x + r * (0.75 + 0.2 * e) * Math.cos(q), y + 0.1 * k + 0.04, z + r * (0.75 + 0.2 * e) * Math.sin(q), w * k * (1 - 0.7 * u)]); } for (const [e, s] of [[0.0, 0.1], [up + 0.12, 0.05]]) out.drops.push([x + R * Math.cos(a), y + h * lobe(a) + e * k, z + R * Math.sin(a), s * k * (1 - 0.4 * u)]); } };
  /** a person in the water, feet first: wl = the line of the drawing that lies on the water */
  const float = (w: Look, i: number, x: number, z: number, K: Key[], o: Opt & { wl?: number; ring?: number } = {}) => { const { wl = 706, ring = 1, ...r } = o, sc = (o.sc ?? 1) * (w.scale ?? 1), { r: R } = camR(f), d = 0.35, rl = Math.atan2(H(x + R[0] * d, z + R[1] * d) - H(x - R[0] * d, z - R[1] * d), 2 * d); out.rings.push([x, z, 0.62 * ring * sc, 0.42 * ring * sc]); return folk(w, i, (q) => { const p = O(x, H(x, z, q), z); p[1] -= (SOLE - wl) * SU * sc; return p; }, K, { blob: false, feetUp: true, roll: cl(rl * 0.7, -0.35, 0.35), air5: [0.25, 1, 1, 1, 1], ...r, mod: both((S) => { S.dip = (S.dip ?? 0) * 0.3 + 46; S.up = 0; S.lean = (S.lean ?? 0) * 0.6; }, r.mod ?? (() => undefined)) }); };
  /** paddling: the blades go in left and right; the drops fly where they hit */
  const pad = (per = 30, am = 0.34) => (S: St) => { const a = am * osc(f, per), cy = 562; S.carry = paddleP(a, cy); S.lp = S.rp = "fist"; S.hL = S.hR = false; for (const s of [-1, 1] as const) { const P: P2 = [300 + s * 92 * Math.cos(a), cy + s * 92 * Math.sin(a)]; if (s < 0) S.L = P; else S.R = P; } S.lean = (S.lean ?? 0) - 26 * osc(f, per); };
  const padDrops = (x: number, z: number, per = 30) => { const { r: R } = camR(f); for (const [s, ph] of [[1, 0.25], [-1, 0.75]]) { const t0 = Math.floor(f / per - ph) * per + ph * per - 2; const X = x + R[0] * 0.66 * s, Z = z + R[1] * 0.66 * s; splash([X, H(X, Z), Z], t0, 16, 0.42, 0.2, s + 3); } };
    /** a point of the steamer on the open sea */
  const shipPt = (x: number, y: number, z: number): V3 => { const [X, Y, Z, a, p, r] = TT.shipPose(id, f), v = new THREE.Vector3(x, y, z).applyEuler(new THREE.Euler(r, a, p, "YZX")); return [X + v.x, Y + v.y, Z + v.z]; };
  const funnel = (x: number, y: number, z: number, w: number) => smoke(x, y, z, w, 8);
  const shipSmoke = (w = 2.6) => { const [x, y, z] = shipPt(-9.6, 11, 0); for (let k = 0; k < 9; k++) { const u = (((f / 80 + k / 9) % 1) + 1) % 1; fx(`pfs${k % 3}`, 400, 300, puffD(k % 3, id === 17 ? "#8d93b8" : "#f4ecf4"), O(x - 9 * u, y + 5.5 * u, z), w * (0.35 + 1.1 * u) * Math.min(1, u * 8) * (1 - u ** 4), { k: 0.5 }); } };
  const rower = (w: Look, i: number, k: string, x: number, z: number, dx: number, K: Key[], o: Opt = {}) => { const y = TT.HS(id, x, z, f, 1.5); return folk(w, i, O(x + dx, y - 0.12, z), K, { sit: true, blob: false, sc: 0.92, ...o }); };
  const air = (t: number[]) => t.map((a) => (f < a ? 0 : back((f - a) / 7)));
  const sea = s.set;
  void [notes, sweat, rope, hatOff, lens, trail, funnel, starP, dropD, sea, no, LILAC, STEEL, BROWN, WOOD, GREEN, RED, ropeD, smack, puffs];
  // ================ the shots ================
  const lie = (K: Key[], m: (S: St) => void, tip = 0.5) => { const h = H(0, 0), sl = cl(Math.atan2(H(0, -0.5) - H(0, 0.5), 1) * 0.5, -0.2, 0.2); out.rings.push([0, -0.1, 0.62, 0.95]); return folk(P.PAUL, 1, O(0, h + 0.03, 0.85), K, { flat: tip + sl, blob: false, air5: [0.25, 1, 1, 1, 1], see: [0, 0], mod: m }); };
  if (id === 1) { // he peeks out from under the life boat
    const u = bk(f, -4, 16); SEE = (q) => (q < 20 ? ([0.9, 0.1] as P2) : ([-0.9, -0.1] as P2));
    folk(P.PAULH, 1, (q) => O(0.75, lerp(-0.9, -0.5, bk(q, -4, 16)), -1.98), [[0, "hush", { e: "suspicious" }], [18, "hush", { e: "happy", s: -1 }]], { blob: false }); void u;
  } else if (id === 2) { // he jumps
    const j = TT.JUMP2, fl = f >= 50; SEE = (q) => O(...j(q));
    folk(P.PAUL, 1, (q) => { const p = j(q); return O(...p); }, [[38, "lean", { e: "happy" }], [48, "cheer", { e: "happy" }], [72, "flail", { e: "happy" }]], { see: [0.4, 0.5], blob: false, calm: true, roll: 0.22 * go(f, 50, 40), mod: (S) => { if (!fl) S.dip = 34 * go(f, 40, 8); else { S.fl = [-34, -46 - 10 * osc(f, 9)]; S.fr = [34, -30 + 12 * osc(f, 9)]; S.dip = 0; S.up = 0; } } }); splash([0, TT.HS(2, 0, -8.0, f), -8.0], 98, 240, 1.4, 0.9); crown(0, -8.0, 98, 1);
    for (const [w, i, x, K] of [[P.SAI1, 2, -1.35, [[38, "gasp"], [56, "flail", { e: "scared" }]]], [P.CAP, 3, 1.25, [[38, "jaw"], [58, "palm", { e: "angry" }]]], [P.SAI2, 4, -0.5, [[38, "point", { s: 1 }], [62, "cheer"]]]] as [Look, number, number, Key[]][]) folk(w, i, O(x, 0, -3.62), K);
  } else if (id === 3) { shipSmoke(); clouds3(); birds(4, -6, 7.5, -12, 0.06); for (let k = 0; k < 6; k++) { const q = shipPt(-3 + 3.1 * k, 0, 3.4); folk([P.LADY, P.GENT, P.SAI1, P.BOY, P.SAI2, P.SAI3][k], 2 + k, O(...q), [[104, ["wave", "cheer", "dance", "cheer", "wave", "point"][k]]], { blob: false }); }
  } else if (id === 4) { // found
    SEE = O(0.1, 0.6, -1.9); folk(P.PAULH, 1, (q) => O(-0.3, lerp(-0.85, -0.56, bk(q, 156, 8)), -1.98), [[144, "duck", { e: "scared" }], [160, "shrug", { e: "scared" }], [174, "wave", { e: "happy" }]], { blob: false, see: O(0.9, 1.3, -1.2) });
    const J = folk(P.CAP, 2, O(0.95, 0, -1.25), [[144, "hips", { e: "suspicious" }], [156, "gasp"], [172, "hips", { e: "angry" }]], { tl: ["lantern"], mod: (S) => { S.L = [150, 520 + 10 * osc(f, 32)]; S.lean = -34 * go(f, 146, 12); } }); lit(J, 150, 520, 4.4, 1.25);
    folk(P.SAI2, 3, O(1.75, 0, -1.35), [[144, "lean", { e: "suspicious" }], [158, "flinch", { e: "scared" }], [174, "scratch"]]);
  } else if (id === 5) { // dressed in rubber
    SEE = O(0.05, 1.25, -1.3); folk(P.PAUL, 1, O(0.05, 0, -1.35), [[190, "shrug", { e: "happy" }], [206, "hips", { e: "happy" }], [222, "slap", { e: "happy" }], [238, "bow", { e: "happy" }]], { see: [0, 0] });
    const J = folk(P.CAP, 2, O(0.74, 0, -1.25), [[190, "gasp"], [208, "ask", { e: "angry" }], [232, "palm"]], { tl: ["lantern"], mod: (S) => { S.L = [140, 560 + 10 * osc(f, 32)]; } }); lit(J, 140, 560, 4.6, 1.3);
    folk(P.SAI2, 3, O(-0.68, 0, -1.25), [[190, "jaw"], [212, "scratch"], [234, "laugh"]]);
  } else if (id === 6) { // right there
    SEE = O(6.3, 1.2, -2.7); folk(P.PAUL, 1, (q) => { const u = go(q, 258, 12); return O(6.4, 1.05 * u + 0.35 * Math.sin(Math.PI * u), lerp(-2.6, -3.55, u)); }, [[252, "jaw", { e: "happy" }], [272, "point", { s: 1, e: "happy" }], [286, "cheer", { e: "happy" }]], { see: [0.8, 0] });
    folk(P.CAP, 2, O(5.75, 0, -2.5), [[252, "scratch", { e: "suspicious" }], [268, "jaw"], [284, "flail", { e: "angry" }]]); folk(P.LADY, 3, O(7.25, 0, -2.9), [[252, "gasp"], [272, "clasp", { e: "scared" }]]); folk(P.BOY, 4, O(5.35, 0, -2.0), [[252, "cheer"], [276, "dance"]]); birds(3, 4, 3.4, -9);
  } else if (id === 7) { shipSmoke(2.6);
  } else if (id === 8) { // no
    SEE = [0, 0.1]; folk(P.CAP, 2, O(6.4, 0, -2.7), [[363, "hips", { e: "angry" }], [378, "ask", { e: "angry" }], [394, "stomp", { e: "angry" }]], { mod: (S) => { S.tilt = 0.16 * osc(f, 13); S.a = { ...S.a, head: [0.8 * osc(f, 13), 0] }; S.say = f > 376 && f < 398 ? [0.5 + 0.5 * osc(f, 6), 0.2, false] : S.say; } });
    folk(P.PAUL, 1, O(5.85, 0, -3.35), [[363, "clasp", { e: "happy" }], [384, "jaw"], [398, "shrug", { e: "sad" }]], { see: O(6.4, 1.3, -2.6) }); folk(P.SAI3, 3, O(6.93, 0, -3.3), [[363, "nudge"], [384, "shrug"]], { see: O(6.4, 1.3, -2.6) });
  } else if (id === 9 || id === 10) { // the suit and its five pockets
    const A = air([455, 462, 469, 476, 483]); SEE = O(-3, 1.1, -0.2);
    folk(P.PAUL, 1, O(-3, 0, -0.2), id === 9 ? [[416, "hips", { e: "happy" }], [432, "slap", { e: "happy" }]] : [[450, "hips", { e: "neutral" }], [486, "dance", { e: "happy" }]], { see: [0, 0], ...(id === 10 ? { air5: [A[0], A[1], A[2], A[3], A[4]] } : {}), mod: (S) => { if (id === 10) { const b = Math.abs(osc(f, 14)); S.R = [352, 420]; S.rp = "fist"; S.front = true; S.say = [0.25, 0, false]; S.sq = -0.1 * b; S.last = (p) => { if (A[1] > 0.05) { const u = A[1], w = 62 + 26 * u, h = 30 + 26 * u, P: P2[] = [...bow([300 - w, 548 - h], [300, 536 - h * 1.2], [300 + w, 548 - h]), ...bow([300 + w + 10, 548], [300 + w + 10, 548 + h * 0.5], [300 + w, 548 + h]), ...bow([300 + w, 548 + h], [300, 556 + h * 1.15], [300 - w, 548 + h]), [300 - w - 10, 548]]; p.poly(P, "#dba25c", 11); for (const q of [-1, 0, 1]) p.stroke([[300 + q * w * 0.5, 556 - h], [300 + q * w * 0.5, 540 + h]], 6, "#a8713a"); } p.stroke(bow([340, 480], [392, 440], [318, 384]), 24, INK); p.stroke(bow([340, 480], [392, 440], [318, 384]), 11, "#e8893a"); }; } } });
    folk(P.GENT, 2, O(-3.9, 0, -0.88), [[416, "lean", { e: "suspicious" }], [436, "gasp"], [462, "jaw"], [480, "clap"]]); folk(P.BOY, 4, O(-2.8, 0, 0.36), [[416, "point", { s: -1 }], [440, "cheer"], [466, "dance"]]);
    if (id === 10) [455, 462, 469, 476, 483].forEach((t, k) => smack(O(...([[-3, 1.62, -0.35], [-2.9, 0.95, -0.15], [-3, 0.9, -0.6], [-2.95, 0.4, 0.05], [-2.95, 0.4, -0.5]] as V3[])[k]), t, 0.42));
  } else if (id === 11) { // like a cork
    SEE = [0.3, 0]; float(P.PAUL, 1, -0.3, 0, [[493, "cheer", { e: "happy" }], [520, "idle", { e: "happy" }], [536, "wave", { e: "happy" }]]); splash([-0.3, H(-0.3, 0), 0], 494, 60, 0.8); crown(-0.3, 0, 490, 0.55); const y = H(0.85, -0.3) + 0.1 * Math.abs(osc(f, 24)); out.rings.push([0.85, -0.3, 0.32, 0.24]); fx("crk", 300, 380, corkD, O(0.85, y + 0.16, -0.3), 0.62, { rot: 0.28 * osc(f, 34), sh: true }); splash([0.85, H(0.85, -0.3), -0.3], 498, 24, 0.6); birds(3, -2, 2.8, -6); clouds3();
  } else if (id === 12) { // sinking ships
    shipSmoke(2); SEE = [0.1, 0]; float(P.LADY, 1, -0.5, 0.2, [[557, "gasp"], [580, "clasp", { e: "happy" }], [606, "wave", { e: "happy" }]], { feetUp: false, noLegs: true, wl: 640, air5: undefined, mod: (S) => { S.dip = 0; } }); float(P.NOWP, 2, 0.5, 0, [[557, "flail", { e: "scared" }], [582, "cheer", { e: "happy" }], [608, "clap", { e: "happy" }]]); float(P.NOWQ, 3, -1.1, -5, [[557, "flail", { e: "scared" }], [590, "cheer", { e: "happy" }]]); float(P.NOWR, 4, 1.25, -3.4, [[557, "flail", { e: "scared" }], [584, "cheer"]]); for (const [x, z, k] of [[-1.6, -4, 0], [2.2, -7, 1], [-2.4, -9, 2]]) { out.rings.push([x, z, 0.5, 0.4]); splash([x, H(x, z), z], 557 + 23 * k, 20, 1); }
  } else if (id === 13) { // prove it
    SEE = O(6.4, 1.2, -2.7); folk(f < 652 ? P.PAULH : P.PAUL, 1, O(6.4, 0, -2.7), [[632, "stomp", { e: "angry" }], [644, "duck", { e: "angry" }], [656, "hips", { e: "angry" }], [668, "salute", { e: "happy" }]], { see: [0, -0.1] }); smack(O(6.4, 1.5, -2.62), 652, 0.7); folk(P.SAI2, 2, O(5.75, 0, -3.3), [[632, "scratch"], [652, "gasp"], [670, "salute"]]); folk(P.LADY, 3, O(7.05, 0, -3.25), [[632, "gasp"], [656, "clap"]]);
  } else if (id === 14) { // Ireland
    for (const [w, i, x, z, K] of [[P.PAUL, 1, 6.55, -3.25, [[691, "point", { s: 1 }], [706, "cheer"]]], [P.BOY, 2, 7.05, -3.1, [[691, "cheer"]]], [P.LADY, 3, 5.95, -3.3, [[691, "wave", { s: -1 }]]], [P.GENT, 4, 7.45, -3.4, [[691, "flail", { s: -1 }], [704, "cheer"]]]] as [Look, number, number, number, Key[]][]) folk(w, i, O(x, 0, z), K, { back: true }); birds(4, 4, 3.6, -14);
  } else if (id === 15) { // fine, go
    SEE = O(6.4, 1.2, -2.7); folk(P.CAP, 2, O(6.84, 0, -2.6), [[724, "palm", { e: "sad" }], [746, "ask", { e: "sad" }], [764, "point", { s: 1, e: "angry" }]]); folk(P.PAUL, 1, O(5.9, 0, -2.75), [[724, "clasp", { e: "sad" }], [748, "gasp"], [758, "cheer", { e: "happy" }]], { see: O(6.8, 1.3, -2.5) }); folk(P.SAI1, 3, O(6.38, 0, -3.5), [[724, "listen"], [750, "jaw"], [764, "clap"]]);
  } else if (id === 16) { // over the side
    const j = TT.JUMP16; SEE = (q) => O(...j(q)); folk(P.PAUL, 1, (q) => O(...j(q)), [[777, "salute", { e: "happy" }], [790, "cheer", { e: "happy" }], [802, "flail", { e: "scared" }]], { see: [0, 0.4], back: f >= 793, blob: false, calm: true, roll: -0.4 * go(f, 796, 26), mod: (S) => { if (f < 792) S.dip = 30 * go(f, 782, 9); else { S.fl = [-30, -40]; S.fr = [34, -24]; S.up = 0; } } });
    folk(P.SAI1, 3, O(7.15, 0, -3.6), [[777, "gasp"], [796, "point", { s: -1 }]], { back: f > 796 }); const J = folk(P.CAP, 2, O(5.62, 0, -3.6), [[777, "palm", { e: "scared" }], [794, "gasp"]], { tl: ["lantern"], back: f > 796, mod: (S) => { S.L = [150, 540]; } }); lit(J, 150, 540, 5, 1.5);
  } else if (id === 17) { // splash
    shipSmoke(3); const T = TT.SPLASH17, h = H(0.3, 0); if (f < T) folk(P.PAUL, 1, (q) => O(0.3, H(0.3, 0) + 0.42 * (T - q) - 0.7, 0), [[827, "flail", { e: "scared" }]], { blob: false, roll: -0.25, calm: true }); else if (f > T + 6) float(P.PAUL, 2, 0.3, 0, [[843, "flail", { e: "scared" }], [856, "cheer", { e: "happy" }]], { wl: lerp(430, 700, bk(f, T + 6, 12)) }); crown(0.3, 0, T, 1.25); splash([0.3, h, 0], T, 240, 1.45, 0.9); splash([0.3, h, 0], T + 4, 150, 1.0, 0.6, 5);
    SEE = O(0.3, 0, 0); for (const [w, i, x] of [[P.SAI1, 3, -9], [P.CAP, 4, -7.6], [P.LADY, 5, -5.8]] as [Look, number, number][]) folk(w, i, O(...shipPt(x, 0, 3.5)), [[827, ["gasp", "jaw", "flail"][i - 3]]], { blob: false });
  } else if (id === 18) { // the giant wave
    SEE = [0, -0.4]; float(P.PAUL, 1, 0, 0, [[872, "flail", { e: "scared" }], [896, "gasp", { e: "scared" }], [912, "flail", { e: "scared" }], [928, "cheer", { e: "happy" }]], { see: (q) => [0.5 * osc(q, 40), q < 905 ? -1 : 0.2] }); for (let k = 0; k < 6; k++) splash([-2.4 + k, H(-2.4 + k, 0) + 0.1, -0.2], 888 + 7 * k, 34, 1.25, 0.9, k); splash([0, H(0, 0), 0], 908, 90, 1.5, 1);
  } else if (id === 19) { // on his back, seen from above
    const zs = -0.9, h = H(0, zs), sl = Math.atan2(H(0, zs - 0.5) - H(0, zs + 0.5), 1) * 0.8; folk(P.PAUL, 1, O(0, h + 0.13 - 0.75 * Math.sin(sl), zs + 0.75), [[942, "yawn", { e: "happy" }], [962, "lean", { e: "happy" }]], { flat: sl, yaw: 0.12 * osc(f, 50), blob: false, air5: [0.25, 1, 1, 1, 1], see: [0.2, -0.3], calm: true, mod: (S) => { S.fl = [-30 + 8 * osc(f, 20), 0]; S.fr = [30 + 8 * osc(f, 20, 0.5), 0]; } }); out.rings.push([0, zs, 0.5, 0.84]); splash([0.7, H(0.7, -0.6), -0.6], 948, 30, 0.7); splash([-0.8, H(-0.8, -1), -1], 960, 30, 0.7);
  } else if (id === 20) { lie([[979, "idle", { e: "angry" }], [1004, "idle", { e: "happy" }]], both(pad(24, 0.4), (S) => { S.fl = [-22 + 8 * osc(f, 20), 0]; S.fr = [22 + 8 * osc(f, 20, 0.5), 0]; })); padDrops(0, -0.1, 24);
  } else if (id === 21) { // out of the sea
    const z = TT.WADE, g = (q: number) => bedC(0, z(q)); SEE = [0, 0]; folk(P.PAUL, 1, (q) => O(0, g(q), z(q)), [[1027, "idle", { e: "neutral" }], [1060, "idle", { e: "happy" }]], { ...walk(0, 24), blob: z(f) > 0 }); if (g(f) < 0) { out.rings.push([0, z(f), 0.5, 0.36]); for (let k = 0; k < 7; k++) splash([0.3 * (k % 2 ? 1 : -1), H(0, z(f)), z(1027 + 12 * k)], 1027 + 12 * k, 22, 0.55, 0.3, k); } for (let k = 0; k < 14; k++) { const u = ((f / 16 + k / 14) % 1), x = 0.34 * (hh(k, 3) * 2 - 1); out.drops.push([x, g(f) + (0.35 + 0.95 * hh(k, 5)) * (1 - u * u), z(f) + 0.05, 0.016 * (1 - 0.4 * u)]); }
    for (const [w, i, x, zz, K] of [[P.FISH, 2, -0.42, 1.3, [[1027, "jaw"], [1070, "gasp"], [1088, "flinch"]]], [P.LASS, 3, 0.84, 1.2, [[1027, "gasp"], [1088, "cheer"]]]] as [Look, number, number, number, Key[]][]) folk(w, i, O(x, bedC(x, zz), zz), K, { back: true }); birds(3, -3, 4, -12);
  } else if (id === 22) { // the village
    SEE = O(0.5, 1, 4); { const z = (q: number) => 4.7 + 0.022 * (Math.min(q, 1134) - 1106), X = 0.16; folk(P.PAUL, 1, (q) => O(X, bedC(X, z(q)), z(q)), [[1106, "idle", { e: "happy" }], [1134, "wave", { s: 1, e: "happy" }]], f < 1134 ? { back: true, ...walk(0, 24) } : { see: [0, 0] }); for (let j = 0; j < 14; j++) { const u = (f / 16 + j / 14) % 1, x = X + 0.34 * (hh(j, 3) * 2 - 1); out.drops.push([x, bedC(X, z(f)) + (0.3 + 0.9 * hh(j, 5)) * (1 - u * u), z(f) - 0.05, 0.016 * (1 - 0.4 * u)]); } } ([[P.FISH, -1.5, 8.2, [[1106, "jaw"], [1130, "flail", { e: "scared" }]]], [P.SHAWL, 0.5, 8.0, [[1106, "gasp"], [1128, "clasp", { e: "scared" }], [1148, "ask"]]], [P.LASS, -0.5, 7.0, [[1106, "point", { s: 1 }], [1130, "cheer"]]], [P.FARM, 1.2, 8.9, [[1106, "scratch"], [1126, "jaw"], [1146, "flinch"]]], [P.LADY, -0.55, 10.2, [[1106, "flinch"], [1134, "dance"]]]] as [Look, number, number, Key[]][]).forEach(([w, x, z, K], k) => folk(w, 2 + k, O(x, bedC(x, z), z), K)); smoke(-2.4, 5.2, 16.6, 0.9); smoke(6.2, 5.2, 18, 0.9); birds(3, -3, 7, 14);
  } else if (id === 23) { // the telegram
    SEE = O(0.35, 1.2, -0.3); folk(P.CLERK, 2, O(-0.85, 0.0, -2.05), [[1168, "jaw"], [1184, "gasp"], [1200, "idle", { e: "happy" }]], { mod: (S) => { if (f > 1186) { S.R = [420, 560 + 9 * Math.abs(osc(f, 6))]; } } });
    const J = folk(P.PAUL, 1, O(0.02, 0, -0.45), [[1168, "ask", { e: "happy" }], [1188, "slap", { e: "happy" }]], { tr: ["paper"], see: O(-0.7, 1.3, -2), mod: (S) => { S.R = [lerp(470, 440, go(f, 1180, 8)), lerp(470, 430, go(f, 1180, 8)) + 8 * osc(f, 20)]; } }); void J; smack(O(0.3, 1.0, -0.2), 1186, 0.01); for (let k = 0; k < 18; k++) { const u = (f / 15 + k / 18) % 1, x = 0.1 + 0.36 * (hh(k, 3) * 2 - 1); out.drops.push([x, (0.3 + 1.0 * hh(k, 5)) * (1 - u * u), -0.3, 0.018 * (1 - 0.4 * u)]); } fx("pud", 400, 400, (p) => { p.ell(200, 200, 190, 170, "#6fb2d8", 0); p.ell(230, 170, 90, 60, "#bfe4f4", 0); }, O(0.12, 0.02, -0.25), 1.25, { flat: true, h: 0.7 }); lamp(O(-1.7, 1.4, -1.0), 4.5, [1.5, 1.1, 0.6]);
  } else if (id === 24) { // still alive
    SEE = [0, 0.3]; folk(P.CAP, 2, O(6.4, 0, -2.7), [[1215, "idle", { e: "suspicious" }], [1226, "jaw"], [1242, "cheer", { e: "happy" }]], { tr: ["paper", 0, 1], mod: (S) => { if (f < 1242) { S.R = [446, 642]; S.a = { ...S.a, head: [0.5, 0.7] }; } } }); folk(P.SAI1, 3, O(5.8, 0, -3.1), [[1215, "lean", { e: "suspicious" }], [1230, "cheer"]]); folk(P.SAI2, 4, O(6.95, 0, -3.3), [[1215, "listen"], [1232, "dance"]]);
  } else if (id === 25 || id === 26 || id === 27) { // the Channel
    const n = id === 26, e = id === 27, RB = n ? [["row1", 0.5, -3.9]] : e ? [["row2", 2.5, -6.4]] : [["row1", -1.5, -4.2], ["row2", 1.9, -7.2]]; out.boats.push(["escort", n ? -9 : -12 + 0.03 * (f - s.a), n ? -30 : -34, 0.25, 2.0]);
    (RB as [string, number, number][]).forEach(([k, x, z], j) => { out.boats.push([k, x, z, 0.35 * (j ? -1 : 1), -0.16]); out.rings.push([x, z, 2.3, 0.9]); const J = rower(j ? P.GENT : P.FISH, 3 + 2 * j, k, x, z, n ? 0 : -0.75, [[s.a, n ? "yawn" : "cheer"], [s.a + 26, n ? "scratch" : "wave"], [s.a + 48, "clap"]], n ? { tl: ["lantern"], mod: (S) => { S.L = [150, 440 + 8 * osc(f, 20)]; } } : {}); if (n) lit(J, 150, 440, 3.5, 1.0); if (n) return; rower(j ? P.SAI1 : P.LADY, 4 + 2 * j, k, x, z, 0.7, [[s.a, "wave", { s: -1 }], [s.a + 30, "cheer"]]); });
    if (e) { lie([[s.a, "idle", { e: "happy" }]], both(pad(24, 0.24), (S) => { S.fl = [-46, -150 + 8 * osc(f, 22)]; S.fr = [22 + 6 * osc(f, 22), 0]; }), 0.62); fx("fsail", 400, 620, (p) => { p.g.save(); p.g.translate(120, -140); footSail(0.5)(p); p.g.restore(); }, O(-0.5, H(0, 0.85) + 0.82, 0.62), 0.86, { h: 1.33, rot: 0.05 * osc(f, 22) }); } else float(P.PAUL, 1, 0, 0, n ? [[1336, "idle", { e: "neutral" }], [1350, "yawn", { e: "happy" }]] : [[s.a, "idle", { e: "happy" }], [s.a + 34, "idle", { e: "angry" }]], { mod: n && f > 1350 ? undefined : pad(26, 0.38) }); if (!n && !e) padDrops(0, 0, 26); if (n) fx("moon", 400, 400, moonD, O(3.4, 15.5, -50), 8, { k: 1 }); else birds(4, -3, 4, -12); if (!n) clouds3();
  } else if (id === 28) { // today
    SEE = [0, 0]; folk(P.NOW1, 2, O(0.0, 0, -1.2), [[1427, "hips", { e: "happy" }], [1446, "salute", { e: "happy" }]]); folk(P.NOW2, 3, O(-0.85, 0, -1.5), [[1427, "slap"], [1450, "cheer"]]); folk(P.NOW3, 4, O(0.85, 0, -1.55), [[1427, "clap"], [1448, "point", { s: -1 }]]);
  } else if (id === 29) { SEE = [0.2, 0]; float(P.NOW1, 2, -0.68, 0, [[1468, "cheer", { e: "happy" }], [1494, "wave"]]); float(P.NOW2, 3, 0.65, -0.3, [[1468, "clasp", { e: "happy" }], [1490, "cheer"]]); float(P.NOW4, 4, -0.12, -2.4, [[1468, "wave"], [1496, "flail", { e: "happy" }]]); splash([0, H(0, 0.4), 0.4], 1470, 50, 0.9, 1.4); crown(-0.68, 0, 1466, 0.5); crown(0.65, -0.3, 1467, 0.5); birds(3, -2, 3, -7); clouds3();
  } else if (id === 30) { SEE = O(0, 1.2, -1); folk(P.NOW1, 2, O(-0.42, 0, -1.25), [[1515, "dance", { e: "happy" }], [1552, "clap"]]); folk(P.NOW2, 3, O(0.55, 0, -1.2), [[1515, "laugh", { e: "happy" }], [1540, "slap"], [1560, "dance"]]); folk(P.NOW3, 4, O(-1.05, 0, -1.9), [[1515, "point", { s: 1 }], [1544, "shrug"], [1562, "cheer"]]);
  } else { // and who is that?
    SEE = (q) => (q < 1612 ? ([0.9, 0] as P2) : ([0, 0] as P2)); folk(P.PAUL, 1, (q) => O(0.0, lerp(-1.0, -0.46, bk(q, 1590, 14)), -1.98), [[1578, "hush", { e: "suspicious" }], [1612, "wave", { e: "happy" }]], { blob: false });
    folk(P.NOW1, 2, O(0.74, 0, -1.15), [[1578, "hips", { e: "happy" }], [1600, "jaw"], [1616, "palm"]], { see: (q) => (q < 1598 ? ([0.6, 0] as P2) : ([-0.8, 0.9] as P2)) }); folk(P.NOW2, 3, O(-0.7, 0, -1.2), [[1578, "scratch"], [1604, "gasp"], [1620, "laugh"]], { see: (q) => (q < 1600 ? ([-0.6, 0] as P2) : ([0.8, 0.9] as P2)) });
  }
  return out;
};
