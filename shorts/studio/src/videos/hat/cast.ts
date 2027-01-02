// The Hat That Started a Riot: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxStars, fxPuff, fxBurst, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // swing canvas: rope of 1830 units = 2.3 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean; yaw?: number };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const vOf = (i: number) => (i * 7 + (i >> 2)) % 4;
/** head-shape seed: 7 shapes, so marching soldiers in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 2.1 ? [1200, 2000, 2] : d < 3.2 ? [720, 1200, 1.2] : d < 6.5 ? [480, 800, 0.8] : d < 16 ? [240, 400, 0.4] : [150, 250, 0.25];

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" | "night" | "lamp" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz); fs = foreshortening of the walk */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks and reaction timing ----------------
/** reference expression and action changes land 0-3 f before the word onset */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Reference: gaps 0.5-2.3 s, 4-frame blink half / shut / shut / half, plus a blink across
 *  every expression swap (the shut frames hide the swap) */
const LID = [0.5, 1, 1, 0.5];
const SWAPS: Record<number, number[]> = {};
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<"day" | "golden" | "night" | "lamp", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33], night: [0.3, 0.3, 0.42], lamp: [0.28, 0.25, 0.36] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h; // feet at v = .2 of the card
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};


/** the wall clock's time (world.ts sets it; minutes since midnight) */

export type { Kind } from "./world_sets";
import type { Kind } from "./world_sets";
/** a vehicle placement: world position on the ground, yaw (0 = facing +z), optional tilt */
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number; s?: number; sy?: number; sz?: number; lights?: boolean };
export type Stage = { places: Place[]; fx: FxPlace[]; cars: CarPlace[] };

type Fig = { i: number; o: Outfit; key: string; at: V3; fo: FrontOpts; scale?: number; blob?: boolean; roll?: number };
const put = (cam: CamInfo, out: Stage, t: number, g: Fig) => {
  if (!g.o || !g.o.jacket || !g.o.pants) throw new Error("bad outfit " + g.key + " " + JSON.stringify(g.o));
  const [x, y, z] = g.at, sc = g.scale ?? 1;
  const fo: FrontOpts = { blink: lidAt(t, g.i), ...g.fo };
  const pl = person(cam, { i: g.i, o: g.o, okey: g.key }, x, y, z, { side: false, mirror: false }, fo, {}, sc);
  if (g.roll !== undefined) pl.roll = g.roll;
  out.places.push(pl);
  if (g.blob !== false) blob(out, x, y, z, sc);
};
const ex = <E extends string = Expr>(t: number, ...steps: [number, E][]): E => { let e = steps[0][1]; for (const [ts, x] of steps) if (t >= ts - LEAD) e = x; return e; };
const card = (out: Stage, key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, hh: number, extra: Partial<FxPlace> = {}) =>
  out.fx.push({ key, cw, ch, draw, x: at[0], y: at[1], z: at[2], w, h: hh, ...extra });
const pop = (t: number, t0: number) => (t < t0 ? 0 : t < t0 + 0.12 ? 1.25 * smooth((t - t0) / 0.12) : 1 + 0.25 * Math.max(0, 1 - (t - t0 - 0.12) / 0.12));
const stand = (expr: Expr, extra: Partial<FrontOpts> = {}): FrontOpts => ({ mode: "stand", expr, ...extra });

// ---- drawings ----
const INKC = "#241726";
const label = (p: Pen, text: string, x: number, y: number, px: number, fill = INKC, font = "sans-serif", maxW = 0) => {
  const g = p.g; g.fillStyle = fill; g.textAlign = "center"; g.textBaseline = "middle";
  const room = maxW || 2 * Math.min(x, g.canvas.width - x) - 90;
  g.font = `bold ${px}px ${font}`; const w = g.measureText(text).width;
  if (w > room) g.font = `bold ${Math.floor(px * room / w)}px ${font}`;
  g.fillText(text, x, y);
};
const { Rm, at3 } = TT;
type P2 = [number, number];
const SK = ["#f7d9b8", "#efc49c", "#c98d62", "#e8b88e"];
const glide01 = (x: number) => smooth(clamp01(x));
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
const smokeDraw = (seed: number, a: number, c = "200,196,190") => (p: Pen) => {
  const g = p.g;
  for (let i = 0; i < 7; i++) { const x = 200 + 95 * Math.sin(seed * 3 + i * 1.9), y = 150 + 50 * Math.cos(seed * 2 + i * 2.3), r = 70 + 30 * Math.sin(i * 1.3 + seed);
    g.fillStyle = `rgba(${c},${(a * (0.55 + 0.1 * (i % 3))).toFixed(3)})`; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, 7); g.fill(); }
};
const glowDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 5, 200, 200, 200); gr.addColorStop(0, "rgba(255,190,100,0.5)"); gr.addColorStop(1, "rgba(255,140,50,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const bird = (ph: number, c: string) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 13, c); };
const drop = (p: Pen) => { p.poly([[30, 6], [50, 44], [30, 62], [10, 44]], "#a8d8f4", 7); };
const mark = (ch: string, c = "#ffd84a") => (p: Pen) => { const g = p.g; g.font = "bold 190px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.strokeStyle = INKC; g.lineWidth = 32; g.strokeText(ch, 110, 116); g.fillStyle = c; g.fillText(ch, 110, 116); };
const burst = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 4, 200, 200, 196); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.3, "rgba(255,255,240,.7)"); gr.addColorStop(1, "rgba(255,255,230,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
/** a crisp four-point sparkle: the shine on metal */
const glintD = (p: Pen) => { const g = p.g, star = (R: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 - Math.PI / 2, q2 = k % 2 ? r : R * (k % 4 === 0 ? 1 : 0.72); g.lineTo(200 + Math.cos(a) * q2, 200 + Math.sin(a) * q2); } g.closePath(); g.fill(); }; star(194, 34, "#ffd95a"); star(158, 24, "#ffffff"); };
const dotB = (p: Pen) => p.ell(50, 50, 38, 36, "#ffffff", 9);

// ---------------- our cast (all original designs) ----------------
const RIB = ["#2f4f8a", "#a8382e", "#2f5a4a", "#3a3040", "#8a5a2c"], ri = (v: number) => RIB[v % 5];
const HERO: Outfit = { jacket: "#f0e0bc", pants: "#d8c49c", boots: "#7a4a30", hat: "boater", cap: "#2f4f8a", hair: "#6a4028", moustache: "#6a4028", buttons: "#8a6a4a", skin: SK[0] };
const MAN = (v: number): Outfit => ({ jacket: ["#5a7a9a", "#c8a878", "#7a8a6a", "#b86a54", "#8a7a9a", "#d8c8a4"][v % 6], pants: ["#5a5460", "#8a7a68", "#4a5468"][v % 3], boots: "#3a2a24", hat: "boater", cap: ri(v), hair: ["#5a3422", "#2f2428", "#c8763a", "#8a8488"][v % 4], moustache: [undefined, "#2f2428", "#c8763a", undefined, "#5a3422"][v % 5], buttons: "#f0e0c0", skin: SK[v % 4], build: v % 4 === 1 ? "stout" : undefined });
const FELT = (v: number): Outfit => ({ ...MAN(v), hat: "fedora", cap: ["#4a3a3a", "#5a4a3c", "#3a3a4c"][v % 3] });
const BARE = (o: Outfit): Outfit => ({ ...o, hat: "hair" });
const BUST = (o: Outfit): Outfit => ({ ...o, hat: "bust" });
const LADY = (v: number): Outfit => { const c = ["#c8584c", "#4a7a9a", "#8a6aa0", "#d89a3c", "#5a8a6a"][v % 5]; return { jacket: c, dress: c, pants: c, boots: "#3a2a24", hat: "ladyhat", cap: ["#f0dfb4", "#7a3a4a", "#e8c8a0", "#4a5a78", "#f4ead0"][v % 5], hair: ["#5a3422", "#c8763a", "#2f2428", "#d8a850"][v % 4], belt: "#f4ead0", buttons: "#f4ead0", skin: SK[v % 4] }; };
/** the leader of the gang: red jacket, big mustard cap, ginger */
const CHIEF: Outfit = { jacket: "#c8443a", pants: "#5a4a48", boots: "#3a2a24", hat: "cap", cap: "#e0a838", hair: "#c8602c", buttons: "#f6d870", belt: "#4a3024", skin: SK[0], build: "kid" };
const BOY = (v: number): Outfit => ({ jacket: ["#4a7a6a", "#7a6a9a", "#a8804a", "#4a6a94", "#8a5a4a", "#6a7a4a"][v % 6], pants: ["#5a5060", "#6a5a4a", "#4a5468"][v % 3], boots: "#3a2a24", hat: "cap", cap: ["#5a6a7a", "#8a5a44", "#4a5a4a", "#7a4a5a", "#6a6a50", "#3f4f68"][v % 6], hair: ["#5a3422", "#2f2428", "#c8763a", "#d8a850"][v % 4], buttons: "#e8d8b0", belt: "#4a3024", skin: SK[v % 4], build: "kid" });
const WORK = (v: number): Outfit => ({ jacket: ["#c8b896", "#8a9aa8", "#b8a070", "#a88a7a"][v % 4], pants: ["#4a5a78", "#6a4a3a", "#4a4a52"][v % 3], boots: "#3a2a24", hat: "boater", cap: ri(v + 1), hair: ["#5a3422", "#2f2428", "#c8763a", "#8a5a34"][v % 4], moustache: [undefined, "#2f2428", "#c8763a"][v % 3], belt: "#4a3024", buttons: "#8a7a5a", skin: SK[(v + 1) % 4] });
const DOCK = (v: number): Outfit => ({ jacket: ["#4a6a8a", "#a84a3c", "#5a7a5a", "#7a5a48"][v % 4], pants: ["#3a4458", "#4a3a38", "#3a3a44"][v % 3], boots: "#2a2024", hat: v === 0 ? "boater" : ["cap", "boater", "beanie"][v % 3], cap: v === 0 ? "#a8382e" : ["#4a4a58", "#2f5a4a", "#8a3a34"][v % 3], hair: ["#2f2428", "#c8763a", "#5a3422"][v % 3], beard: v % 2 ? "#5a3422" : "#2f2428", moustache: v % 2 ? "#5a3422" : "#2f2428", belt: "#e0b050", buttons: undefined, skin: SK[(v + 1) % 4], build: "stout" });
const COP: Outfit = { jacket: "#2f4478", pants: "#28355c", boots: "#1f1a24", hat: "copcap", cap: "#2c3f70", hair: "#5a3422", moustache: "#5a3422", buttons: "#f6d060", belt: "#1f1a24", skin: SK[0] };
const LIEU: Outfit = { ...COP, hair: "#8a8488", moustache: "#a8a2a0", build: "stout", skin: SK[1] };
const OFFD: Outfit = { jacket: "#7a6a58", pants: "#4a4450", boots: "#2a2024", hat: "boater", cap: "#a8382e", hair: "#2f2428", moustache: "#2f2428", buttons: "#d8c8a0", skin: SK[1], build: "stout" };
const JUDGE: Outfit = { jacket: "#2f2838", dress: "#2f2838", pants: "#2f2838", boots: "#1f1a24", hat: "hair", hair: "#e4ded4", moustache: "#e4ded4", buttons: "#2f2838", skin: SK[1], build: "stout" };
const HATTER: Outfit = { jacket: "#8a3f4a", pants: "#4a4450", boots: "#2a2024", hat: "hair", hair: "#8a8488", moustache: "#8a8488", buttons: "#f6d870", belt: "#f4ead0", skin: SK[0] };
const SWEEP: Outfit = { jacket: "#f4f0e4", pants: "#ece4d2", boots: "#5a4a44", hat: "cap", cap: "#f8f4ea", hair: "#5a3422", moustache: "#5a3422", buttons: "#8a94a4", belt: "#5a4a44", skin: SK[2] };
const straw = "#f0d48a", strawD = "#d8b468";
/** a boater seen from the side (200 x 110), whole, stove in, and from above (for rolling and lying about) */
const boatD = (c: string) => (p: Pen) => { p.poly([[52, 76], [54, 18], [146, 18], [148, 76]], straw, 9); p.poly([[53, 70], [54, 44], [146, 44], [147, 70]], c, 0); p.stroke([[53, 44], [147, 44]], 5, INKC); p.ell(100, 78, 92, 19, "#e8c678", 9); p.ell(100, 75, 74, 8, "#f8e4ac", 0); };
const crushD = (c: string) => (p: Pen) => { p.poly([[46, 70], [30, 26], [70, 44], [92, 10], [118, 40], [160, 20], [152, 70]], strawD, 9); p.poly([[48, 72], [44, 54], [100, 62], [154, 50], [152, 72]], c, 6); p.poly([[8, 80], [60, 66], [104, 76], [150, 64], [194, 84], [140, 98], [96, 92], [50, 100]], "#e8c678", 9); for (const [x, y, a] of [[30, 26, -20], [92, 10, 4], [160, 20, 18], [194, 84, 22]] as const) p.stroke([[x, y], [x + a, y - 20]], 6, "#f0d48a"); };
const topD = (c: string) => (p: Pen) => { p.ell(100, 100, 88, 88, "#e8c678", 10); p.ell(100, 100, 56, 56, c, 7); p.ell(100, 100, 46, 46, straw, 6); const g = p.g; g.strokeStyle = "rgba(140,96,40,.55)"; g.lineWidth = 5; for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + 0.3; g.beginPath(); g.moveTo(100 + 62 * Math.cos(a), 100 + 62 * Math.sin(a)); g.lineTo(100 + 82 * Math.cos(a), 100 + 82 * Math.sin(a)); g.stroke(); } p.ell(100, 48, 11, 8, "#fbf2dc", 5); };
const felt = (c: string) => (p: Pen) => { p.poly([[54, 74], [58, 26], [84, 12], [100, 26], [118, 12], [142, 26], [146, 74]], c, 9); p.poly([[55, 70], [56, 54], [144, 54], [146, 70]], "#1e1a1e", 0); p.ell(100, 78, 90, 17, mix(c, INKC, 0.2), 9); };
/** sticks: the grip is at the bottom; spiked ones have nails through the top */
const stickD = (spike: boolean) => (p: Pen) => { p.stroke([[60, 380], [60, 50]], 34, INKC); p.stroke([[60, 378], [60, 52]], 20, "#b07c48"); if (spike) { for (const [y, d] of [[70, -1], [100, 1], [130, -1]] as const) { p.poly([[60 + d * 14, y - 9], [60 + d * 56, y], [60 + d * 14, y + 9]], "#d4dae4", 7); } p.poly([[50, 48], [60, 6], [70, 48]], "#d4dae4", 7); } };
const bootD = (p: Pen) => { p.poly([[96, 0], [200, 0], [204, 130], [92, 130]], "#5a5060", 11); p.poly([[88, 120], [208, 120], [212, 190], [300, 220], [318, 268], [86, 268]], "#7a4a30", 12); p.poly([[80, 262], [324, 262], [324, 292], [80, 292]], "#3a2420", 9); for (const y of [146, 172]) p.stroke([[196, y], [236, y + 12]], 9, "#f0e0c0"); };
const strawBit = (p: Pen) => p.stroke([[8, 20], [72, 12]], 11, straw);
const tapeD = (k: number) => (p: Pen) => { const g = p.g, P0: P2[] = [], P1: P2[] = []; for (let i = 0; i <= 12; i++) { const x = 40 + 26 * Math.sin(i * 0.8 + k), y = 6 + i * 24; P0.push([x, y]); P1.push([x + 34, y + 4]); } p.poly([...P0, ...P1.reverse()], "#fbf6e4", 6); g.fillStyle = "#6a5a5a"; for (let i = 1; i < 11; i++) g.fillRect(46 + 26 * Math.sin(i * 0.8 + k), 8 + i * 24, 20, 5); };
/** the brim round his ears, the crown gone (goes over a head) */
const collarD = (c: string) => (p: Pen) => { const g = p.g; g.lineWidth = 58; g.strokeStyle = INKC; g.beginPath(); g.ellipse(200, 70, 160, 34, 0, 0, Math.PI); g.stroke(); g.lineWidth = 40; g.strokeStyle = "#e8c678"; g.beginPath(); g.ellipse(200, 70, 160, 34, 0, 0.03, Math.PI - 0.03); g.stroke(); g.lineWidth = 12; g.strokeStyle = c; g.beginPath(); g.ellipse(200, 58, 146, 30, 0, 0.1, Math.PI - 0.1); g.stroke(); for (const [x, a] of [[60, -30], [130, -8], [250, 14], [330, 30]] as const) p.stroke([[x, 96], [x + a, 142]], 8, straw); };
const phoneD = (p: Pen) => { p.ell(100, 280, 70, 20, "#2a2634", 9); p.stroke([[100, 276], [100, 92]], 34, INKC); p.stroke([[100, 274], [100, 94]], 20, "#4a4658"); p.poly([[78, 100], [122, 100], [150, 40], [50, 40]], "#3a3648", 10); p.ell(100, 42, 50, 14, "#6a6478", 8); };
const earD = (p: Pen) => { p.poly([[30, 40], [30, 110], [90, 96], [90, 54]], "#3a3648", 10); p.ell(28, 75, 16, 40, "#6a6478", 8); };
const badgeD = (p: Pen) => { const P: P2[] = []; for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8 - Math.PI / 2, r = i % 2 ? 66 : 92; P.push([100 + r * Math.cos(a), 104 + r * Math.sin(a)]); } p.poly(P, "#f4c848", 11); p.ell(100, 104, 46, 46, "#fbe08a", 7); word1(p, "POLICE", 100, 106, 24); };
const word1 = (p: Pen, s: string, x: number, y: number, px: number, c = INKC) => { const g = p.g; g.fillStyle = c; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold ${px}px serif`; g.fillText(s, x, y); };
const broomD = (p: Pen) => { p.stroke([[70, 10], [70, 300]], 28, INKC); p.stroke([[70, 12], [70, 300]], 16, "#c8924c"); p.poly([[20, 296], [120, 296], [138, 390], [4, 390]], "#d8b050", 11); for (const x of [36, 62, 88, 112]) p.stroke([[x, 316], [x + (x - 70) * 0.2, 384]], 5, "#8a6a30"); p.poly([[24, 288], [116, 288], [118, 312], [22, 312]], "#a8443a", 8); };
const gavD = (p: Pen) => { p.stroke([[120, 250], [120, 90]], 30, INKC); p.stroke([[120, 248], [120, 92]], 17, "#b87c44"); p.poly([[36, 36], [204, 36], [204, 108], [36, 108]], "#8a4a2c", 12); p.poly([[60, 36], [80, 36], [80, 108], [60, 108]], "#e0b040", 0); p.poly([[160, 36], [180, 36], [180, 108], [160, 108]], "#e0b040", 0); };
const flakeD = (p: Pen) => p.ell(24, 24, 17, 17, "#ffffff", 0);
const smack = (p: Pen) => { const P: P2[] = []; for (let i = 0; i < 20; i++) { const a = (i * Math.PI) / 10, r = i % 2 ? 108 : 186; P.push([200 + r * Math.cos(a), 200 + r * Math.sin(a) * 0.92]); } p.poly(P, "#ffd84a", 13); const Q: P2[] = []; for (let i = 0; i < 20; i++) { const a = (i * Math.PI) / 10 + 0.1, r = i % 2 ? 60 : 112; Q.push([200 + r * Math.cos(a), 200 + r * Math.sin(a) * 0.92]); } p.poly(Q, "#fff6d0", 0); };
const honk = (p: Pen) => { for (const [a, l] of [[-0.6, 90], [0, 116], [0.6, 90]] as const) p.stroke([[40 + 40 * Math.cos(a), 100 + 40 * Math.sin(a)], [40 + (40 + l) * Math.cos(a), 100 + (40 + l) * Math.sin(a)]], 15, "#ffe9a0"); };
/** the cartoon ball of a brawl: a boiling cloud with fists, boots and hats sticking out (redrawn 10 times a second) */
const fightD = (k: number) => (p: Pen) => {
  const r = (i: number) => hh(i, 90 + k), limb = (a: number, c: string, boot: boolean) => { const x0 = 400 + 210 * Math.cos(a), y0 = 330 + 160 * Math.sin(a), x1 = 400 + 350 * Math.cos(a), y1 = 330 + 280 * Math.sin(a); p.stroke([[x0, y0], [x1, y1]], 50, INKC); p.stroke([[x0, y0], [x1, y1]], 33, c); if (boot) p.ell(x1, y1, 44, 28, "#4a3028", 10); else p.ell(x1, y1, 34, 32, ["#f7d9b8", "#efc49c", "#c98d62"][Math.floor(r(7 + a) * 3)], 10); };
  for (let i = 0; i < 7; i++) limb(i * 0.9 + 0.5 * r(i), ["#c8443a", "#4a6a8a", "#4a7a6a", "#a8804a", "#7a6a9a"][(i + k) % 5], (i + k) % 3 === 0);
  const C: [number, number, number][] = []; for (let i = 0; i < 11; i++) { const a = i * 0.5712 + 0.2 * r(i + 20); C.push([400 + (190 + 34 * r(i + 30)) * Math.cos(a), 330 + (140 + 26 * r(i + 40)) * Math.sin(a), 82 + 34 * r(i + 50)]); }
  for (const [x, y, q2] of C) p.ell(x, y, q2 + 9, q2 + 9, INKC, 0); for (const [x, y, q2] of C) p.ell(x, y, q2, q2, "#eedcc0", 0); p.ell(400, 330, 230, 180, "#eedcc0", 0); const g = p.g; g.strokeStyle = "rgba(140,104,80,.6)"; g.lineWidth = 11; g.lineCap = "round"; for (let i = 0; i < 6; i++) { const x = 250 + 300 * r(i + 60), y = 230 + 200 * r(i + 70); g.beginPath(); g.arc(x, y, 30 + 20 * r(i), 2.4 + r(i + 1), 5 + r(i + 2)); g.stroke(); }
  for (let i = 0; i < 2; i++) { const a = -0.9 - 1.3 * i + 0.5 * r(i + 80); g.save(); g.translate(400 + 180 * Math.cos(a) - 80, 330 + 190 * Math.sin(a) - 70); g.rotate(0.6 * (r(i + 82) - 0.5)); boatD(ri(i + k))(p); g.restore(); }
};
const horse = (coat: string, mane: string, ph: number, cloth = "") => (p: Pen) => {
  const dark = mix(coat, INKC, 0.35), w = Math.PI * 2 * ph;
  const leg = (x: number, y: number, a: number, c: string) => { const kx = x + Math.sin(a) * 120, ky = y + Math.cos(a) * 120, b = a > 0 ? a * 0.3 : a * 1.4, fx = kx + Math.sin(b) * 125, fy = ky + Math.cos(b) * 125; p.line([[x, y], [kx, ky], [fx, fy]], c, 34); p.ell(fx + 4, fy + 6, 22, 14, "#2a2420", 4); };
  p.line([[200, 300], [160, 350 + 14 * Math.sin(w)], [150, 450 + 14 * Math.sin(w + 1)]], mane, 40);
  leg(250, 370, 0.5 * Math.sin(w), dark); leg(500, 370, 0.5 * Math.sin(w + Math.PI), dark); p.ell(380, 320, 200, 100, coat, 8); leg(280, 380, 0.5 * Math.sin(w + Math.PI), coat); leg(530, 380, 0.5 * Math.sin(w), coat);
  if (cloth) p.poly([[300, 226], [460, 222], [480, 400], [390, 420], [290, 404]], cloth, 9);
  const hx = 650, hy = 150 + 6 * Math.sin(w * 2); p.poly([[500, 260], [560, 230], [hx - 10, hy + 10], [hx + 40, hy + 60], [600, 330], [540, 350]], coat, 8); p.line([[520, 262], [575, 215], [hx - 14, hy + 4]], mane, 30);
  p.g.save(); p.g.translate(hx + 20, hy + 30); p.g.rotate(0.5 + 0.05 * Math.sin(w * 2)); p.ell(30, 20, 90, 42, coat, 8); p.ell(100, 30, 34, 30, mix(coat, "#ffffff", 0.15), 6); p.poly([[-40, -20], [-22, -78], [-4, -24]], coat, 6); p.ell(10, 2, 13, 13, "#ffffff", 4); p.ell(12, 2, 7, 8, INKC, 0); p.ell(118, 34, 6, 5, INKC, 0); p.line([[-10, 30], [60, 52], [120, 40]], "#3a2a1e", 8); p.g.restore();
};
const crateD = (p: Pen) => { p.poly([[8, 8], [192, 8], [192, 192], [8, 192]], "#b8844c", 11); p.poly([[34, 34], [166, 34], [166, 166], [34, 166]], "#a87440", 7); p.stroke([[38, 162], [162, 38]], 18, "#94643a"); };
const sun = new THREE.Vector3(), EU = new THREE.Euler();
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (i: number, o: Outfit, key: string, at: V3, fo: FrontOpts, extra: Partial<Fig> = {}) => { if (Math.hypot(cam.pos.x - at[0], cam.pos.z - at[2]) < 0.8) return; put(cam, out, t, { i, o, key, at, fo, ...extra }); };
  const veh = (kind: Kind, color: string, at: V3, yaw = 0, extra: Partial<CarPlace> = {}) => out.cars.push({ kind, color, x: at[0], y: at[1], z: at[2], yaw, ...extra });
  const walker = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr, rate = 1.6, fo: Partial<FrontOpts> = {}) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz); if (Math.hypot(cam.pos.x - x, cam.pos.z - z) < 1.2) return;
    if (v.side) out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, {}, { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), stride: v.fs * 0.7, expr, blink: lidAt(t, i) }, 1));
    else put(cam, out, t, { i, o, key, at, fo: { mode: "stroll", phase: q(((t * rate + hh(i, 3)) % 1), 24), expr, ...fo }, blob: false });
    blob(out, x, y, z, 1);
  };
  const flyers = (cx: number, cy: number, cz: number, n = 3, r = 9, c = "#3a3440", sc = 0.9) => { for (let k = 0; k < n; k++) { const a = t * 0.35 + k * 2.1, ph = PH(t + k * 0.3, 2.2, 6); card(out, `b${c}${ph}`, 200, 120, bird(ph, c), [cx + r * Math.cos(a), cy + 1.2 * Math.sin(a * 2 + k), cz + r * 0.6 * Math.sin(a)], sc, sc * 0.6); } };
  const smoke = (key: string, at: V3, n: number, life: number, size: number, rise: number, dx: number, dz: number, c = "200,196,190", a0 = 0.8) => {
    for (let k = 0; k < n; k++) { const u = (((t / life + k / n) % 1) + 1) % 1, seed = (k % 5) + 1, a = q(a0 * (1 - u) * Math.min(1, u * 6), 10);
      card(out, `sm${key}${seed}${a}`, 400, 300, smokeDraw(seed, a, c), [at[0] + dx * u, at[1] + rise * u, at[2] + dz * u], size * (0.5 + u), size * 0.75 * (0.5 + u), { soft: true }); }
  };
  /** a point facing the lens, dz metres nearer to it than the card at `at` (for hand props over a figure) */
  const near = (at: V3, dx: number, dy: number, dn: number): V3 => { const ex2 = cam.pos.x - at[0], ez = cam.pos.z - at[2], l = Math.hypot(ex2, ez) || 1; return [at[0] + cam.right.x * dx + (ex2 / l) * dn, at[1] + dy, at[2] + cam.right.z * dx + (ez / l) * dn]; };
  /** something on a character's head or in his hands: offsets in the card's own plane, dn toward the lens */
  const held = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, dx: number, dy: number, dn: number, w: number, extra: Partial<FxPlace> = {}) => card(out, key, cw, ch, draw, near(at, dx, dy, dn), w, (w * ch) / cw, extra);
  /** a tool whose pixel (ax, ay) sits in the raised hand of a waving arm */
  const tool = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, wd: number, rot: number, ax: number, ay: number, hx = 0.4, hy = 1.28) => { const k = wd / cw, ox = (cw / 2 - ax) * k, oy = (ay - ch / 2) * k, cs = Math.cos(rot), sn = Math.sin(rot); held(key, cw, ch, draw, at, hx + ox * cs - oy * sn, hy + ox * sn + oy * cs, 0.12, wd, { rot }); };
  const ROOMK: Record<number, number> = { 4: 0, 5: 0, 36: 0, 9: 1, 10: 1, 26: 2, 27: 2, 28: 2, 29: 2, 30: 3, 31: 3, 32: 3, 33: 3 }, OX = s.set === "rooms" ? TT.ROOM_X[ROOMK[id] ?? 0] : [6, 7, 8, 24, 25].includes(id) ? 24 : 0, O3 = (x: number, y: number, z: number) => at3(s.set, OX + x, y, z), hs = (i: number, a = 0.06, w = 4) => a * Math.sin(t * w + i * 1.7);
  const run2 = (i: number, rate = 2.1) => q((((t * rate + hh(i, 3)) % 1) + 1) % 1, 24);
  const wall = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, extra: Partial<FxPlace> = {}) => card(out, key, cw, ch, draw, at, w, (w * ch) / cw, { yaw: 0, ...extra });
  const glowAt = (at: V3, w: number) => card(out, "gl", 400, 400, glowDraw, at, w, w, { soft: true });


  const fx2 = (key: string, w: number, h: number, d: (p: Pen) => void, at: V3, sz: number, extra: Partial<FxPlace> = {}) => card(out, key, w, h, d, at, sz, (sz * h) / w, extra);
  const sweat = (at: V3, n = 3) => { for (let k = 0; k < n; k++) { const u = (((t * 1.3 + k / n) % 1) + 1) % 1, sd = k % 2 ? 1 : -1; if (u < 0.8) held("drp", 60, 70, drop, at, sd * (0.26 + 0.24 * u), 1.6 + 0.22 * u - 0.7 * u * u, 0.12, 0.075, { rot: sd * 0.5 }); } };
  const dust = (key: string, at: V3, t0: number, w = 1.2, life = 0.8) => { const u = (t - t0) / life; if (u > 0 && u < 1) for (const sd of [-1, 0, 1]) card(out, `du${key}${q(u, 8)}${sd}`, 400, 300, smokeDraw(sd + 2, q(0.75 * (1 - u), 10), "226,206,180"), [at[0] + sd * w * (0.3 + 0.5 * u), at[1] + 0.12 + 0.25 * u, at[2] + 0.1], w * (0.5 + 0.6 * u), w * 0.75 * (0.5 + 0.6 * u), { soft: true }); };
  const motes = (n: number, x: number, y: number, z: number, w: number, c = "rgba(255,236,190,.85)") => { for (let k = 0; k < n; k++) { const u = (((t * (0.08 + 0.08 * hh(k, 5)) + hh(k, 6)) % 1) + 1) % 1; card(out, "mt" + c, 32, 32, (p) => p.ell(16, 16, 9, 9, c, 0), [x + (hh(k, 7) - 0.5) * w + 0.1 * Math.sin(t + k), y + 2.4 * u - 1.2, z + (hh(k, 8) - 0.5) * 1.4], 0.03, 0.03, { soft: true }); } };

  const side = (i: number, o: Outfit, key: string, at: V3, so: SideOpts, mirror = false, bl = true) => { out.places.push(person(cam, { i, o, okey: key }, at[0], at[1], at[2], { side: true, mirror }, {}, { blink: lidAt(t, i), ...so })); if (bl) blob(out, at[0], O3(0, 0, 0)[1], at[2], 1); };
  const popF = (key: string, cw: number, ch: number, d: (p: Pen) => void, at: V3, w: number, t0: number, extra: Partial<FxPlace> = {}) => { const k = pop(t, t0); if (k > 0.02) fx2(key, cw, ch, d, at, w * k, extra); };
  const B0 = { blob: false };



  const R0 = (x: number, y: number, z: number) => Rm(0, x, y, z), R1 = (x: number, y: number, z: number) => Rm(1, x, y, z), R2 = (x: number, y: number, z: number) => Rm(2, x, y, z), R3 = (x: number, y: number, z: number) => Rm(3, x, y, z), R4 = (x: number, y: number, z: number) => Rm(4, x, y, z), R5 = (x: number, y: number, z: number) => Rm(5, x, y, z);
  const FW = { x: cam.right.z, z: -cam.right.x };
  const puff = (key: string, at: V3, t0: number, w: number) => { const u = (t - t0) / 0.9; if (u > 0 && u < 1) for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.62; card(out, `pf${key}${q(u, 8)}${k}`, 400, 300, smokeDraw((k % 5) + 1, q(0.7 * (1 - u), 10), "214,188,150"), [at[0] + w * Math.sin(a) * (0.4 + u), at[1] + w * 0.25 * (0.3 + u), at[2] + 0.2 + 0.1 * k], w * (0.5 + 0.6 * u), w * 0.75 * (0.5 + 0.6 * u), { soft: true }); } };
  const wv = (k: number, r = 8) => q(0.72 + 0.22 * Math.sin(t * r + k * 1.7), 6), ht = (k: number, a = 5, r = 5) => q(a * Math.sin(t * r + k * 1.3), 4);
  const bobY = (i: number, r = 9, a = 0.05) => a * Math.abs(Math.sin(t * r + i * 1.3));
  /** a hat through the air: from p0 at t0 with a velocity, tumbling, until it lands (then it lies there) */
  const toss = (k: number, p0: V3, t0: number, v: V3, o: { w?: number; land?: boolean; c?: string; crushed?: boolean } = {}) => { const u = t - t0; if (u < 0) return; const c = o.c ?? ri(k), g0 = 6.2, tl = (v[1] + Math.sqrt(v[1] * v[1] + 2 * g0 * Math.max(0.01, p0[1] - 0.12))) / g0, k2 = Math.min(u, tl), y = p0[1] + v[1] * k2 - 0.5 * g0 * k2 * k2; if (u >= tl && !o.land) return; const w = o.w ?? 0.58, cr = o.crushed ? "c" : "b"; card(out, `ht${cr}${c}`, 200, 110, o.crushed ? crushD(c) : boatD(c), [p0[0] + v[0] * k2, Math.max(p0[1] - 9, y), p0[2] + v[2] * k2], w, w * 0.55, { rot: u >= tl ? 0.12 * Math.sin(k * 3) : (3.5 + (k % 3)) * k2 * (k % 2 ? 1 : -1) }); };
  const lie = (k: number, x: number, z: number, crushed = k % 2 === 0, w = 0.56) => { const at = O3(x, 0.15, z), c = ri(k); card(out, `ht${crushed ? "c" : "b"}${c}`, 200, 110, crushed ? crushD(c) : boatD(c), at, w, w * 0.55, { rot: 0.16 * Math.sin(k * 5) }); blob(out, at[0], O3(0, 0, 0)[1] + 0.03, at[2], 0.8); };
  const roll2 = (k: number, x: number, z: number, y0 = 0) => { const r = 0.27; card(out, `tp${ri(k)}`, 200, 200, topD(ri(k)), O3(x, y0 + r + 0.05 * Math.abs(Math.sin(t * 7 + k)), z), 0.27 * 2.2, 0.27 * 2.2, { rot: -x / r }); blob(out, O3(x, 0, z)[0], O3(0, y0, 0)[1] + 0.03, O3(x, 0, z)[2], 0.7); };
  /** a boy with a stick in his raised hand (it swings with the arm) */
  const boy = (k: number, x: number, z: number, fo: Partial<FrontOpts> & { expr?: Expr }, o: { stick?: 0 | 1 | 2; y?: number; run?: number; lead?: boolean; bl?: boolean; hat?: boolean } = {}) => {
    const at = O3(x, o.y ?? 0, z), w = fo.wave ?? wv(k, 9), out2 = o.lead ? CHIEF : BOY(k);
    P(300 + k, out2, o.lead ? "lead" : `by${k % 12}`, at, { mode: o.run ? "march" : "stand", phase: o.run ? q((((t * o.run + hh(k, 3)) % 1) + 1) % 1, 24) : 0, headTilt: ht(k, 5, 6), expr: "grin", ...fo, wave: w }, { blob: o.bl });
    if (o.stick) tool(o.stick === 2 ? "stS" : "stP", 120, 400, stickD(o.stick === 2), at, 0.24, q(-0.25 + 0.5 * Math.sin(t * 9 + k * 1.7), 12), 60, 330, KHX, KHY + 0.3 * (w - 0.72));
  };
  const KHX = 0.37, KHY = 0.98;
  const man = (k: number, o: Outfit, key: string, x: number, z: number, fo: FrontOpts, y = 0, extra: Partial<Fig> = {}) => P(400 + k, o, key, O3(x, y, z), fo, extra);
  const fight = (x: number, y: number, z: number, w: number, k0 = 0) => { const k = (Math.floor(t * 10) + k0) % 6; card(out, `fg${k}`, 800, 660, fightD(k), O3(x, y + 0.05 * Math.sin(t * 23 + k0), z), w, w * 0.825, { rot: 0.05 * Math.sin(t * 13 + k0) }); };
  const bits = (key: string, at: V3, t0: number, n = 9, sp = 1.6) => { const u = t - t0; if (u > 0 && u < 0.9) for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + hh(k, 7), v = sp * (0.6 + 0.6 * hh(k, 8)); const y = at[1] + 0.1 + v * 1.3 * u - 4.2 * u * u; if (y > at[1]) card(out, "sbit", 80, 32, strawBit, [at[0] + v * Math.cos(a) * u, y, at[2] + 0.15], 0.1, 0.04, { rot: a + u * 9 }); } };
  const smk = (key: string, at: V3, t0: number, w: number) => { const u = (t - t0) / 0.22; if (u > 0 && u < 1) card(out, "smack", 400, 400, smack, at, w * (0.6 + 0.6 * u), w * (0.6 + 0.6 * u), { rot: 0.3 * hh(w * 10, t0) }); };
  const night = (pts: [number, number][]) => { for (const [x, z] of pts) glowAt(O3(x, 3.95, z), 2.6); };
  const snowfall = (n: number, cx: number, cz: number, w: number, d: number) => { for (let k = 0; k < n; k++) { const sp = 1.5 + 1.2 * hh(k, 51), u = (((t * sp) / 6 + hh(k, 52)) % 1 + 1) % 1, x = cx + (hh(k, 53) - 0.5) * w + 1.6 * u + 0.2 * Math.sin(t * 2 + k), z = cz + (hh(k, 54) - 0.5) * d, s2 = 0.07 + 0.08 * hh(k, 55); card(out, "flk", 48, 48, flakeD, O3(x, 5.6 * (1 - u), z), s2, s2); } };
  switch (id) {
    case 1: { // the hunted man runs at the lens, holding on to his hat; the mob behind him
      const z = TT.RUNZ(t), y = bobY(0, 12, 0.07), at = O3(0.1, y, z); P(1, HERO, "hero", at, { mode: "march", phase: q((t * 2.3) % 1, 24), expr: ex<Expr>(t, [0, "shock"], [1.5, "nervous"], [2.4, "shock"]), wave: q(0.95 + 0.04 * Math.sin(t * 17), 24), headTilt: ht(0, 7, 9), tilt: q(3 * Math.sin(t * 7), 1) }); sweat(at, 4);
      for (const [k, x, dz] of [[1, -0.95, -1.9], [2, 1.25, -2.3], [3, -2.0, -3.1], [4, 0.35, -3.5], [5, 2.3, -3.9], [6, -1.1, -4.6], [7, 1.35, -5.0], [8, -2.7, -5.6], [9, 0.1, -6.2]] as const) boy(k, x, z + dz + 0.25 * Math.sin(t * 2 + k), { expr: k % 3 ? "laugh" : "grin" }, { stick: k % 3 === 0 ? 0 : 1, run: 2.4, lead: k === 1, y: bobY(k, 12, 0.08) });
      for (let k = 0; k < 9; k++) { const t0 = -0.5 + 0.42 * k; toss(k, O3(-2.2 + 4.6 * hh(k, 21), 1.5, z - 4.2 - 2 * hh(k, 22)), t0, [0.8 * (hh(k, 23) - 0.5), 4.4 + hh(k, 24), 1.4 + 1.2 * hh(k, 25)], { crushed: k % 3 === 0 }); }
      for (const [k, x, zz] of [[0, -4.0, -3], [1, 3.8, -4.4], [2, -3.6, -9], [4, 3.6, -11]] as const) lie(k, x, zz); for (const s2 of [-1, 1]) { man(10 + s2, s2 > 0 ? LADY(1) : FELT(2), s2 > 0 ? "ld1" : "fl2", s2 * 6.2, -6, stand("shock", { wave: wv(s2 + 2), headTilt: ht(2) }), 0.18); veh("car", s2 > 0 ? "#3f5a7a" : "#5a4a44", O3(s2 * 3.9, 0, -14 - 4 * s2), -Math.PI / 2); } break; }
    case 2: { // the stomp
      const hit = TT.T_DID, u = t < hit ? 1 - glide01((t - hit + 0.28) / 0.28) : 0, up = t > hit + 0.42 ? 0.16 * glide01((t - hit - 0.42) / 0.3) : 0, at = O3(0.02, 0.24, 1.6), c = RIB[0]; card(out, `ht${t < hit ? "b" : "c"}${c}`, 200, 110, t < hit ? boatD(c) : crushD(c), [at[0], O3(0, t < hit ? 0.23 : 0.15, 0)[1], at[2]], 0.92, t < hit ? 0.5 : 0.4); blob(out, at[0], 0.02, at[2], 1.3);
      card(out, "boot", 340, 300, bootD, O3(-0.02, 0.44 + 0.95 * u + up, 1.7), 0.56, 0.49, { rot: 0.12 * u - 0.1 * up }); bits("s2", O3(0, 0.12, 1.75), hit, 14, 2.0); puff("p2", O3(0, 0.05, 1.45), hit, 0.45); smk("s2", O3(0.02, 0.3, 1.5), hit, 1.35); for (let k = 0; k < 4; k++) boy(k + 2, -1.5 + 1.0 * k, -1.2 - 0.3 * (k % 2), { expr: "laugh" }, { y: bobY(k, 10, 0.1) }); lie(3, -0.9, 0.4); lie(4, 0.95, 0.2, false); break; }
    case 3: { // summer: everybody in straw
      for (let k = 0; k < 16; k++) { const s2 = k % 2 ? 1 : -1, x = -3.4 + 6.8 * hh(k, 31), z0 = -20 + 1.75 * k, z = z0 + s2 * 1.1 * (t - 5), lady = k % 5 === 4; walker(30 + k, lady ? LADY(k) : k === 14 ? HERO : MAN(k), lady ? `ld${k % 5}` : k === 14 ? "hero" : `mn${k % 12}`, O3(x, 0, z), 0, s2 > 0 ? 1 : 0.9, k % 3 ? "smile" : "grin", 1.3); }
      P(1, HERO, "hero", O3(0.35, 0, 2.6 - 1.5 * Math.max(0, 6.7 - t)), { mode: "stroll", phase: q((t * 1.4) % 1, 24), expr: "smile_closed", headTilt: ht(0, 5, 4), wave: 0.8 }); man(1, MAN(3), "mn3", -0.75, 2.0, { mode: "stroll", phase: q((t * 1.3 + 0.4) % 1, 24), expr: "smile", headTilt: ht(3) }); man(2, MAN(1), "mn1", 1.6, 1.0, { mode: "stroll", phase: q((t * 1.35 + 0.2) % 1, 24), expr: "grin", headTilt: ht(5) });
      for (let k = 0; k < 5; k++) { man(50 + k, k % 2 ? LADY(k) : MAN(k + 2), k % 2 ? `ld${k}` : `mn${k + 2}`, (k % 2 ? 6.4 : -6.4), -1 - 3.4 * k, stand("smile", { wave: wv(k, 6), headTilt: ht(k) }), 0.19); } veh("car", "#a8443a", O3(3.7, 0, -9), -Math.PI / 2); veh("car", "#4a6a5a", O3(-3.7, 0, -15), Math.PI / 2); flyers(0, 12, -14, 4, 7); break; }
    case 4: { const at = O3(-0.32, -1.9 * glide01((t - 7.45) / 0.45), -2.55); P(2, HATTER, "htr", at, stand(ex<Expr>(t, [0, "stern"], [7.5, "proud"]), { prop: "point", headTilt: ht(0, 5, 5), look: 0.5, facing: 1 })); motes(10, 0.4, 1.9, -2.2, 2.6); break; }
    case 5: { // straw off, felt on: he lifts his own hat off, the hatter puts the new one on
      const sw2 = t > TT.T_FELT + 0.12, u = glide01((t - 8.45) / 0.4), v = glide01((t - TT.T_FELT + 0.25) / 0.34), a1 = O3(-0.04, 0, -0.75), a2 = O3(lerp(-0.96, -0.8, v), 0, -0.95), o = sw2 ? { ...HERO, hat: "fedora", cap: "#5a4438" } : t > 8.5 ? BARE(HERO) : HERO;
      P(2, HATTER, "htr", a2, stand(ex<Expr>(t, [0, "smile"], [TT.T_FELT, "grin"]), { wave: q(lerp(0.7, 1.0, v), 12), facing: 1, headTilt: ht(1) })); P(1, o, sw2 ? "heroF" : t > 8.5 ? "heroB" : "hero", a1, stand(ex<Expr>(t, [0, "smile"], [8.7, "neutral"], [TT.T_FELT + 0.12, "proud"]), { headTilt: sw2 ? ht(0, 4, 4) : 0, wave: q(lerp(0.95, 0.4, u), 12) }));
      if (t > 8.5) held(`htb${RIB[0]}`, 200, 110, boatD(RIB[0]), a1, lerp(0.12, 0.52, u), lerp(1.76, 1.44, u), 0.15, 0.52, { rot: -0.35 * u }); if (!sw2) held("flt", 200, 110, felt("#5a4438"), a2, lerp(0.42, 0.8, v), lerp(1.36, 1.78, v), 0.3, 0.55, { rot: 0.12 * (1 - v) }); man(1, FELT(1), "fl1", 1.5, -0.9, stand("smile", { headTilt: ht(4), wave: wv(2, 5) })); motes(8, 0, 1.6, -0.6, 2.6); break; }
    case 6: { const at = O3(0.1, 0.19, 1.9), sh = t > 11.0; P(4, COP, "cop", at, stand(ex<Expr>(t, [0, "stern"], [11.0, "smile"]), { ...(sh ? { prop: "hug" as const } : { prop: "salute" as const }), headTilt: q(sh ? 9 : 3 * Math.sin(t * 4), 2) })); walker(1, HERO, "hero", O3(-2.4 + 1.2 * (t - 10.7), 0.19, 0.9), 1, 0, "smile", 1.5); man(3, FELT(3), "fl3", 1.35, 1.1, stand("neutral", { headTilt: ht(3), facing: -1 }), 0.19); for (let k = 0; k < 2; k++) boy(k + 2, -1.75 - 0.6 * k, 1.2 - 0.2 * k, { expr: "grin", facing: 1, wave: 0.4 }, { y: 0.19 }); veh("car", "#4a6a5a", O3(5.5, 0, 6.2), 0); break; }
    case 7: { // knocked off
      const x = -2.2 + 1.5 * Math.min(1.75, t - 11.9), k0 = t > TT.T_KNOCK, at = O3(x, 0.19, 1.9); if (!k0) walker(1, HERO, "hero", at, 1, 0, "smile_closed", 1.6); else P(1, BARE(HERO), "heroB", at, stand("shock", { wave: wv(0, 12), headTilt: ht(0, 7, 9), tilt: q(-5 * Math.exp(-(t - TT.T_KNOCK) * 3), 1) }));
      const lx = lerp(1.5, 0.2, glide01((t - 12.45) / 0.55)), jy = 0.55 * Math.sin(clamp01((t - 12.72) / 0.6) * Math.PI); boy(1, x + (k0 ? 0.75 : lx * 0.9 + 0.55), 1.95, { expr: k0 ? "laugh" : "grin", facing: -1, wave: k0 ? 0.95 : 0.8 }, { stick: 1, lead: true, y: 0.19 + jy, run: 2 }); toss(0, O3(-2.2 + 1.5 * (TT.T_KNOCK - 11.9), 1.95, 2.0), TT.T_KNOCK, [0.7, 3.2, 0.7], { c: RIB[0], land: true }); smk("kn", O3(x + 0.2, 2.0, 2.15), TT.T_KNOCK, 0.7); boy(2, 2.3, 1.3, { expr: "laugh" }, { y: 0.19 + bobY(2, 10, 0.08) }); boy(3, 2.9, 1.7, { expr: "grin" }, { y: 0.19 + bobY(3, 10, 0.08) }); man(8, LADY(0), "ld0", -3.1, 0.9, stand(k0 ? "shock" : "smile", { headTilt: ht(5), wave: k0 ? wv(4) : undefined }), 0.19); break; }
    case 8: { // the pile-on
      const J = (k: number) => 0.55 * Math.abs(Math.sin((t - TT.T_STOMP) * 7 + k * 0.9)); for (const [k, x, z] of [[1, 0.2, 2.35], [4, 0.98, 1.75]] as const) boy(k, x, z, { expr: "laugh", wave: wv(k, 12) }, { y: 0.19 + J(k), lead: k === 1 }); const n = t > TT.T_STOMP; const c = RIB[0]; card(out, `ht${n ? "c" : "b"}${c}`, 200, 110, n ? crushD(c) : boatD(c), O3(0.1, 0.3, 2.75), 0.62, 0.34); for (const [t0, x] of [[TT.T_STOMP, 0.1], [14.55, -0.2], [15.0, 0.3]] as const) { bits(`b${t0}`, O3(x, 0.25, 2.8), t0, 10, 1.6); puff(`q${t0}`, O3(x, 0.2, 2.5), t0, 0.7); }
      P(1, BARE(HERO), "heroB", O3(-0.72, 0.19, 1.5), stand(ex<Expr>(t, [0, "shock"], [14.7, "teary"]), { wave: q(0.95 + 0.04 * Math.sin(t * 12), 24), headTilt: ht(0, 7, 7) })); man(8, LADY(0), "ld0", -2.6, 0.9, stand("shock", { headTilt: ht(5), wave: wv(4) }), 0.19); break; }
    case 9: { // brokers
      const b1 = t > TT.T_BROK, b2 = t > 16.75, A1 = O3(-0.62, bobY(1, 8, 0.05), -1.1), A2 = O3(0.55, bobY(2, 8, 0.05), -1.15); P(5, b1 ? BUST(MAN(3)) : MAN(3), b1 ? "bkAx" : "bkA", A1, stand(ex<Expr>(t, [0, "smile"], [TT.T_BROK, "shock"], [16.5, "laugh"]), { wave: b1 && !b2 ? 0.95 : wv(1, 6), facing: 1, headTilt: ht(1, 7, 7) })); P(6, b2 ? BUST(MAN(4)) : MAN(4), b2 ? "bkBx" : "bkB", A2, stand(ex<Expr>(t, [0, "grin"], [16.75, "shock"], [17.05, "laugh"]), { wave: !b1 ? 0.95 : wv(2, 6), facing: -1, headTilt: ht(2, 7, 7) }));
      smk("bk", near(A1, 0, 1.85, 0.3), TT.T_BROK, 0.7); smk("bk2", near(A2, 0, 1.85, 0.3), 16.75, 0.7); bits("bk", near(A1, 0, 1.7, 0.2), TT.T_BROK, 10, 1.4); bits("bk2", near(A2, 0, 1.7, 0.2), 16.75, 10, 1.4); for (const [k, x, z] of [[0, -1.9, -1.6], [2, 1.85, -1.55], [5, 2.6, -0.6]] as const) man(20 + k, MAN(k), `mn${k}`, x, z, stand(k % 2 ? "grin" : "laugh", { wave: wv(k, 8), headTilt: ht(k) })); for (let k = 0; k < 7; k++) { const u = ((t * 0.32 + k / 7) % 1 + 1) % 1; card(out, `tpe${k % 3}`, 130, 310, tapeD(k % 3), O3(-2.7 + 0.9 * k + 0.2 * Math.sin(t * 2 + k), 4.6 - 4.4 * u, -0.9 - 0.4 * (k % 2)), 0.2, 0.48, { rot: 0.5 * Math.sin(t * 2.5 + k) }); } break; }
    case 10: { const at = O3(0.08, bobY(1, 11, 0.04), -0.9); P(6, BARE(MAN(4)), "bkBb", at, stand("laugh", { wave: wv(1, 10), headTilt: ht(1, 7, 9) })); held("clr", 400, 150, collarD(ri(4)), at, 0.0, 1.27, 0.12, 0.86); P(5, BUST(MAN(3)), "bkAx", O3(-0.85, bobY(3, 11, 0.04), -1.35), stand("laugh", { headTilt: ht(3, 7, 8), wave: wv(3, 9), facing: 1 })); man(20, MAN(0), "mn0", 1.05, -1.5, stand("laugh", { headTilt: ht(5, 7, 8) })); for (let k = 0; k < 4; k++) { const u = ((t * 0.32 + k / 4) % 1 + 1) % 1; card(out, `tpe${k % 3}`, 130, 310, tapeD(k % 3), O3(-1.4 + 0.9 * k, 3.6 - 3.2 * u, -1.3), 0.2, 0.48, { rot: 0.5 * Math.sin(t * 2.5 + k) }); } break; }
    case 11: { // the gang on the stoop
      const X = 16, tap = Math.abs(Math.sin(t * 6)); P(301, CHIEF, "lead", O3(X + 0.1, 0.19, 2.6), stand(ex<Expr>(t, [0, "stern"], [19.95, "grin"]), { wave: q(0.55 + 0.2 * tap, 12), headTilt: ht(0, 6, 5) })); tool("stP", 120, 400, stickD(false), O3(X + 0.1, 0.19, 2.6), 0.24, q(0.9 - 0.8 * tap, 16), 60, 330, KHX, KHY - 0.05 + 0.1 * tap);
      for (const [k, x, y, z, sit] of [[2, -0.85, 0.86, 0.7, 1], [3, 0.95, 0.86, 0.75, 1], [4, -0.5, 0.52, 1.35, 1], [5, -1.7, 0.95, 1.6, 1], [6, 1.65, 0.19, 2.3, 0]] as const) P(300 + k, BOY(k), `by${k}`, O3(X + x, y, z), sit ? { mode: "sit", expr: ex<Expr>(t, [0, k % 2 ? "tired" : "yawn"], [19.95 + 0.08 * k, "grin"]), headTilt: ht(k, 6, 3) } : stand(ex<Expr>(t, [0, "tired"], [20.1, "laugh"]), { headTilt: ht(k), wave: 0.4 }), sit ? B0 : {}); walker(33, MAN(5), "mn5", O3(X + 5.2 - 1.3 * (t - 18.55), 0.19, 3.1 - 2.0), -1, 0, "smile", 1.4); flyers(X, 11, -5, 3, 6); break; }
    case 12: { // the sign in the window
      P(301, CHIEF, "lead", O3(-0.66, 0.19, 0.7), stand(ex<Expr>(t, [0, "neutral"], [21.6, "grin"]), { wave: q(0.62 + 0.05 * Math.sin(t * 7), 16), facing: -1, headTilt: ht(0, 5, 5) })); boy(2, -3.0, 0.8, { expr: t > 21.6 ? "laugh" : "neutral", facing: 1, wave: 0.55 }, { y: 0.19 }); boy(3, 0.55, 0.55, { expr: t > 21.6 ? "grin" : "nervous", facing: -1 }, { y: 0.19, stick: 1 }); break; }
    case 13: { // the factory gate
      for (let k = 0; k < 9; k++) { const t0 = 22.5 + 0.28 * k, x = -2.2 + 0.55 * k, z = 1.0 + 1.1 * ((k * 4) % 3) + 0.5 * hh(k, 42), hit = t > t0, o = WORK(k), at = O3(x, hit ? bobY(k, 11, 0.04) : 0, z - (hit ? 0 : 0.5 * (t0 - t))); if (hit) P(60 + k, k % 3 === 0 ? BUST(o) : BARE(o), `wk${k % 3 === 0 ? "x" : "b"}${k}`, at, stand(k % 2 ? "shock" : "angry", { wave: wv(k, 11), headTilt: ht(k, 7, 8) })); else P(60 + k, o, `wk${k}`, at, { mode: "stroll", phase: q((t * 1.7 + hh(k, 3)) % 1, 24), expr: "tired", headTilt: ht(k, 4, 3) }); if (k % 3) toss(k, O3(x, 1.9, z + 0.1), t0, [1.6 * (hh(k, 43) - 0.5), 3.6 + hh(k, 44), 0.8], { c: ri(k + 1), land: true, crushed: k % 2 === 0 }); smk(`w${k}`, O3(x, 1.9, z + 0.35), t0, 0.8); }
      for (let k = 0; k < 9; k++) { const u = glide01((t - 22.1 - 0.1 * k) / 0.6), s2 = k % 2 ? 1 : -1, x = lerp(s2 * 8.5, -2.3 + 0.55 * ((k * 5) % 9) + 0.2, u), z = 2.0 + 1.0 * ((k * 2) % 4); boy(k, x, z, { expr: k % 3 ? "laugh" : "grin", facing: s2 > 0 ? -1 : 1 }, { stick: k % 3 === 1 ? 0 : 1, run: 2.4, lead: k === 0, y: bobY(k, 11, 0.09) }); } dust("ml", O3(0, 0, 3.6), 22.6, 2.4, 1.2); dust("ml2", O3(1, 0, 3.6), 23.7, 2.4, 1.2); for (const [k, x] of [[0, -7], [1, 5.4]] as const) smoke(`st${k}`, O3(x, 23.8, -7), 6, 3, 3.4, 5, 5, 0, "150,138,140", 0.75); break; }
    case 14: { // the leader and his trophies
      const at = O3(0.05, bobY(0, 8, 0.05), 3.6); P(301, CHIEF, "lead", at, stand("proud", { wave: q(0.8 + 0.05 * Math.sin(t * 8), 24), headTilt: ht(0, 6, 6) })); const rr = q(0.1 * Math.sin(t * 8), 24); tool("stP", 120, 400, stickD(false), at, 0.34, rr, 60, 330, KHX, KHY); for (let k = 0; k < 4; k++) held(`ht${k % 2 ? "c" : "b"}${ri(k)}`, 200, 110, k % 2 ? crushD(ri(k)) : boatD(ri(k)), at, KHX - (0.42 + 0.13 * k) * Math.sin(rr), KHY + 0.4 + 0.15 * k, 0.16 + 0.01 * k, 0.5, { rot: rr + 0.1 * Math.sin(k * 4) }); for (const [k, x, z] of [[2, -0.58, 1.9], [3, 1.12, 1.9], [4, -1.5, 1.2]] as const) { boy(k, x, z, { expr: "laugh" }, { y: bobY(k, 10, 0.1) }); held(`htb${ri(k)}`, 200, 110, boatD(ri(k)), O3(x, bobY(k, 10, 0.1), z), 0, 1.42, 0.1, 0.5, { rot: 0.1 * Math.sin(t * 6 + k) }); } for (const [k, x, z] of [[0, -1.3, 4.3], [1, 1.1, 4.4], [2, 2.4, 3.6]] as const) lie(k, x, z); for (const [k, x] of [[0, -7], [1, 5.4]] as const) smoke(`st${k}`, O3(x, 23.8, -7), 6, 3, 3.4, 5, 5, 0, "150,138,140", 0.75); break; }
    case 15: { // the docks: giants with crates
      for (const [k, x, z] of [[0, 0.9, -1.7], [1, -1.0, -2.4], [2, 2.6, -2.9], [3, -2.9, -3.2], [4, 4.6, -4]] as const) { const at = O3(x, bobY(k, 4, 0.03), z); P(70 + k, DOCK(k), `dk${k}`, at, { mode: "stroll", phase: q((t * 0.9 + hh(k, 3)) % 1, 24), expr: k % 2 ? "stern" : "whistle", wave: k % 2 ? undefined : 0.9, headTilt: ht(k, 3, 3) }, { scale: 1.45 }); if (k % 2 === 0) held("crt", 200, 200, crateD, at, 0.72, 2.32, 0.1, 0.85, { rot: 0.03 * Math.sin(t * 5 + k) }); }
      for (const [k, x, z, r] of [[0, -3.0, -0.4, 0.3], [1, 3.2, -0.8, -0.2], [2, 4.4, -0.6, 0.1]] as const) veh("crate", "", O3(x, 0, z), r); veh("crate", "", O3(3.7, 1.0, -0.8), 0.25); veh("barrel", "", O3(-3.6, 0, 0.9)); veh("barrel", "", O3(-3.0, 0, 1.6)); const u = glide01((t - 26.5) / 1.6); boy(1, lerp(-1.2, 0.0, u), 1.6, { expr: ex<Expr>(t, [0, "grin"], [27.9, "nervous"]), wave: 0.7 }, { stick: 1, lead: true, run: u < 0.98 ? 1.6 : 0 }); boy(2, lerp(-2.0, -0.85, u), 1.2, { expr: ex<Expr>(t, [0, "grin"], [28.0, "nervous"]) }, { stick: 1, run: u < 0.98 ? 1.6 : 0 }); boy(3, lerp(0.2, 1.05, u), 1.1, { expr: ex<Expr>(t, [0, "smile"], [28.1, "shock"]) }, { run: u < 0.98 ? 1.6 : 0 }); for (const x of [2, 13]) smoke(`fn${x}`, O3(x, 16.8, -14.5), 6, 3, 3.4, 5, 5, 0, "110,104,116", 0.75); flyers(-2, 9, -7, 4, 6, "#f4f0ea"); break; }
    case 16: { // the wrong man's hat
      const at = O3(0.35, 0, -0.1), g0 = t > 29.1; P(70, BUST(DOCK(0)), "dk0x", at, stand(ex<Expr>(t, [0, "stern"], [29.1, "angry"]), { headTilt: q(4 * Math.sin(t * 3), 2), tilt: q(1.6 * Math.sin(t * 21), 1), prop: g0 ? "hug" : null }), { scale: 1.42 }); if (g0) for (const s2 of [-1, 1]) for (let k = 0; k < 2; k++) { const u = ((t * 1.5 + k * 0.5) % 1 + 1) % 1; card(out, `stm${q(u, 8)}`, 400, 300, smokeDraw(k + 1, q(0.8 * (1 - u), 10), "255,250,244"), near(at, s2 * (0.45 + 0.5 * u), 2.2 + 0.25 * u, 0.1), 0.3 + 0.3 * u, 0.22 + 0.22 * u, { soft: true }); }
      boy(1, -0.36, 0.9, { expr: "shock", facing: 1, wave: q(0.5 + 0.04 * Math.sin(t * 30), 24), tilt: q(1.5 * Math.sin(t * 30), 2) }, { stick: 1, lead: true }); boy(2, 1.08, 0.9, { expr: "nervous", facing: -1, tilt: q(1.5 * Math.sin(t * 28 + 1), 2), wave: 0.4 }, {}); sweat(O3(-0.36, -0.35, 0.9), 3); veh("crate", "", O3(-2.1, 0, -1.6), 0.2); veh("crate", "", O3(2.6, 0, -1.9), -0.2); for (const x of [2, 13]) smoke(`fn${x}`, O3(x, 16.8, -14.5), 6, 3, 3.4, 5, 5, 0, "110,104,116", 0.75); break; }
    case 17: { // the swing
      const hit = TT.T_SWUNG, sw3 = clamp01((t - hit + 0.16) / 0.16), at = O3(-0.55, 0, 0.2); P(70, BUST(DOCK(0)), "dk0x", at, stand("angry", { prop: sw3 > 0.5 ? "point" : null, wave: sw3 > 0.5 ? undefined : 0.9, facing: 1, tilt: q(sw3 > 0.5 ? 9 : -9, 1) }), { scale: 1.35 }); P(71, DOCK(1), "dk1", O3(-2.2, 0, -0.7), stand("angry", { wave: wv(1, 13), facing: 1, tilt: q(5 * Math.sin(t * 11), 1) }), { scale: 1.35 });
      const fly = (k: number, x0: number, z0: number, t0: number, vx: number, lead = false) => { const u = Math.max(0, t - t0), a = O3(x0 + vx * u, 0.1 + (u > 0 ? 3.0 * u - 3.4 * u * u : 0), z0); if (a[1] < O3(0, -1.2, 0)[1]) return; P(300 + k, lead ? CHIEF : BOY(k), lead ? "lead" : `by${k}`, a, u > 0 ? { mode: "fall", expr: "shock", wave: wv(k, 14) } : stand("nervous", { wave: wv(k, 9), facing: -1 }), { roll: u > 0 ? -2.4 * u : 0, blob: u === 0 }); }; fly(1, 0.75, 0.6, hit, 1.35, true); fly(2, 1.75, 0.0, hit + 0.38, 1.6); fly(3, -1.2, -0.2, hit + 0.12, 1.4); smk("dk", O3(0.7, 1.2, 0.95), hit, 1.5); smk("dk2", O3(1.6, 1.0, 0.7), hit + 0.38, 1.1); for (let k = 0; k < 5; k++) toss(k, O3(0.4 + 0.3 * k, 1.4, 0.4), hit + 0.08 * k, [1.2 * k - 1.6, 3.4 + 0.4 * k, 0.6], { crushed: k % 2 === 0 }); dust("dd", O3(0.3, 0, 0.9), hit, 1.6, 0.9); if (t > 31.35) fight(1.9, 0.95, -1.4, 2.9); veh("crate", "", O3(3.0, 0, -2.4), 0.2); veh("barrel", "", O3(-3.0, 0, -2.6)); for (const x of [2, 13]) smoke(`fn${x}`, O3(x, 16.8, -14.5), 6, 3, 3.4, 5, 5, 0, "110,104,116", 0.75); break; }
    case 18: case 19: { // the ball of brawl on the bridge, and the jam behind it
      const z = id === 18 ? lerp(-12, 1.5, glide01((t - 31.7) / 1.8)) : -1.0, w = id === 18 ? 4.6 : 5.2, cars: [number, number, string][] = [[-2.6, -9, "#5a4a44"], [2.7, -11, "#3f5a7a"], [-2.7, -16, "#a8443a"], [2.6, -18, "#4a6a5a"], [-2.6, -23, "#3f5a7a"], [2.7, -25, "#8a7a4a"], [-2.7, -30, "#4a6a5a"], [2.6, -32, "#5a4a44"], [-2.6, -37, "#a8443a"], [2.6, -39, "#3f5a7a"]];
      if (id === 19 || z > -3) for (const [k, dx, dz] of [[0, -2.0, -0.9], [1, 2.1, -0.7], [3, 0.2, -1.8]] as const) fight(dx, 1.35, z + dz, w * 0.66, k + 1); fight(0, 1.75, z, w); for (let k = 0; k < 8; k++) { const cyc = 0.8, n = Math.floor((t + k * 0.1) / cyc), t0 = n * cyc - k * 0.1; toss(k + n, O3(-1.6 + 3.2 * hh(k + n, 61), 2.6, z + 0.2), t0, [3 * (hh(k + n, 62) - 0.5), 3.6 + 1.5 * hh(k + n, 63), 0.6], { crushed: k % 2 === 0, w: 0.75 }); } dust("br", O3(0, 0, z + 0.4), Math.floor(t / 0.7) * 0.7, 2.6, 0.75);
      cars.forEach(([x, cz, c], k) => { const zz = id === 18 ? cz - 7 * Math.exp(-Math.max(0, t - 31.8) * 2.2) : cz + 0.06 * Math.max(0, Math.sin(t * 5 + k)); veh("car", c, O3(x, 0.03 * Math.abs(Math.sin(t * 14 + k)), zz), -Math.PI / 2, { s: 1.15 }); if (id === 19 && k < 6) { if (Math.sin(t * 6 + k * 2) > 0) fx2("honk", 200, 200, honk, O3(x + 0.9, 1.7, zz + 2.4), 0.9, { rot: 0.7 }); P(80 + k, k % 2 ? FELT(k) : MAN(k), k % 2 ? `fl${k}` : `mn${k}`, O3(x + (x > 0 ? 1.55 : -1.55), 0, zz + 0.6), stand(k % 2 ? "angry" : "shock", { wave: wv(k, 10), headTilt: ht(k) })); } }); if (id === 19) { veh("tram", "", O3(0, 0, -47), -Math.PI / 2, { s: 1.15 }); veh("tram", "", O3(0, 0, -62), -Math.PI / 2, { s: 1.15 }); } P(4, COP, "cop", O3(id === 18 ? 3.6 : 4.2, 0, z + 1.4), stand("whistle", { wave: q(0.8 + 0.15 * Math.sin(t * 14), 12), facing: -1, headTilt: ht(1) })); flyers(6, 18, -14, 5, 9, "#f4f0ea", 1.2); break; }
    case 20: { // the second night
      for (let k = 0; k < 16; k++) { const z = -16 + 1.05 * k + 1.8 * (t - 36), x = -3.6 + 7.2 * hh(k, 33); if (z > 7) continue; boy(k, x, z, { expr: k % 3 ? "laugh" : "angry" }, { stick: k % 2 ? 2 : 1, run: 2.2, lead: k === 15, y: bobY(k, 11, 0.07) }); } for (let k = 0; k < 6; k++) toss(k, O3(-3 + 6 * hh(k, 34), 1.6, -8 - 6 * hh(k, 35)), 35.5 + 0.28 * k, [0.8 * (hh(k, 36) - 0.5), 4.6, 1], { crushed: k % 2 === 0 }); for (let k = 0; k < 9; k++) lie(k, -4 + 8 * hh(k, 37), -1 + 7 * hh(k, 38)); for (const [k, x, z] of [[0, -6.6, -3], [1, 6.5, -6]] as const) man(90 + k, k ? MAN(2) : LADY(2), k ? "mn2" : "ld2", x, z, stand("shock", { wave: wv(k, 10), headTilt: ht(k) }), 0.19); veh("car", "#3f5a7a", O3(3.8, 0, -20), -Math.PI / 2); night([[5.5, 6], [-5.5, 3], [5.5, -5], [-5.5, -8], [5.5, -16]]); break; }
    case 21: { const z = -5 + 2.4 * ((t * FPS - s.a) / (s.b - s.a)); for (const [k, x, dz] of [[1, 0.05, 0], [2, -0.95, -0.55], [3, 1.05, -0.6], [4, -1.75, -1.9], [5, 1.85, -2.0], [6, -0.55, -1.9], [7, 0.7, -2.0], [8, -2.7, -2.4], [9, 2.8, -2.5], [10, 0.0, -3.2]] as const) boy(k, x, z + dz, { expr: k % 3 === 0 ? "grin" : "stern", wave: q(0.62 + 0.16 * Math.sin(t * 7 + k), 8) }, { stick: k % 2 ? 2 : 1, run: 1.8, lead: k === 1, y: bobY(k, 11, 0.04) }); night([[5.5, -5], [-5.5, -8], [5.5, -16], [-5.5, -19]]); break; }
    case 22: { // the spike in the lamplight
      const at = O3(0.05, 0, 1.2), u = glide01((t - 38.45) / 0.55); P(301, CHIEF, "lead", at, stand(ex<Expr>(t, [0, "stern"], [TT.T_SPIKE, "grin"]), { wave: q(lerp(0.4, 0.95, u), 24), headTilt: ht(0, 5, 4), look: 0.5, facing: 1 })); held("stS", 120, 400, stickD(true), at, KHX + 0.02, lerp(0.98, 1.5, u), 0.16, 0.34, { rot: q(0.04 * Math.sin(t * 5), 60) }); { const k = clamp01((t - 39.3) / 0.35); if (k > 0 && k < 1) card(out, "glnt", 400, 400, glintD, near(at, KHX + 0.03, 1.93, 0.3), 0.42 * Math.sin(k * Math.PI), 0.42 * Math.sin(k * Math.PI), { soft: true, rot: 0.25 - 0.5 * k }); } held(`htc${RIB[1]}`, 200, 110, crushD(RIB[1]), at, KHX + 0.03, lerp(1.32, 1.84, u), 0.18, 0.44, { rot: 0.12 }); boy(3, -0.85, 0.5, { expr: "grin", facing: 1 }, { stick: 2 }); boy(4, 1.25, 0.2, { expr: "laugh", facing: -1 }, {}); night([[5.5, -5], [-5.5, -3], [-5.5, -8]]); break; }
    case 23: { for (let k = 0; k < 11; k++) { const sp = 1.6 + 1.1 * hh(k, 71), x = -4.5 + (((t - 38) * sp + 9 * hh(k, 72)) % 9), z = 2.9 - 1.05 * k; roll2(k, x, z); } for (let k = 0; k < 7; k++) { const x = k % 2 ? 3.4 : -3.4, z = -4 - 1.7 * k; if (k % 3 === 0) man(60 + k, BARE(MAN(k)), `mb${k}`, x * 0.6 + 0.9 * Math.sin(t * 1.3 + k), z, { mode: "march", phase: run2(k), expr: "shock", wave: wv(k, 11) }); else boy(k, x * 0.7, z, { expr: "laugh" }, { stick: 2, run: 2.2, y: bobY(k, 11, 0.07) }); } for (let k = 0; k < 5; k++) lie(k + 1, -3.4 + 1.7 * k, -0.9 - 0.7 * (k % 3)); night([[5.5, -5], [-5.5, -3], [-5.5, -8], [5.5, -16]]); break; }
    case 24: { // the wrong man's hat again
      const g0 = t > TT.T_WENT + 0.1, x = -0.9 + 0.75 * Math.min(0.6, t - 42.2), at = O3(x + 0.35, 0.19, 1.9); if (!g0) walker(6, OFFD, "off", at, 1, 0, "smile_closed", 1.4); else P(6, BARE(OFFD), "offB", at, stand(ex<Expr>(t, [0, "shock"], [43.4, "stern"]), { headTilt: ht(0, 5, 6), facing: 1, wave: t < 43.4 ? 0.95 : undefined })); const u = glide01((t - 42.2) / 0.55), bx2 = lerp(2.6, x + 0.95, u) + 0.25 * glide01((t - 42.9) / 0.5); boy(1, bx2, 1.95, { expr: g0 ? "laugh" : "grin", facing: -1, wave: 0.9 }, { lead: true, y: 0.19 + 0.4 * Math.sin(clamp01((t - 42.55) / 0.5) * Math.PI), run: g0 ? 0 : 2.4 }); if (g0) held(`htb${RIB[1]}`, 200, 110, boatD(RIB[1]), O3(bx2, 0.19, 1.95), KHX, KHY + 0.12, 0.14, 0.56, { rot: 0.2 * Math.sin(t * 9) }); smk("gr", O3(x + 0.5, 2.0, 2.2), TT.T_WENT + 0.05, 0.6); boy(2, 2.35, 1.35, { expr: "laugh", facing: -1 }, { stick: 2, y: 0.19 + bobY(2, 9, 0.07) }); boy(4, -1.5, 1.2, { expr: "grin", facing: 1 }, { stick: 2, y: 0.19 }); night([[3.8, 3.2], [-3.8, 3.2]]); break; }
    case 25: { const at = O3(-0.22, 0.19, 1.75), u = pop(t, 44.45); P(6, BARE(OFFD), "offB", at, stand(ex<Expr>(t, [0, "stern"], [44.7, "proud"]), { wave: 0.62, headTilt: ht(0, 4, 3), facing: 1 })); if (u > 0.02) held("bdg", 200, 208, badgeD, at, 0.42, 1.32, 0.16, 0.4 * u, { rot: 0.06 * Math.sin(t * 5) }); { const k = clamp01((t - 44.6) / 0.4); if (k > 0 && k < 1) card(out, "glnt", 400, 400, glintD, near(at, 0.53, 1.46, 0.3), 0.26 * Math.sin(k * Math.PI), 0.26 * Math.sin(k * Math.PI), { soft: true, rot: 0.25 - 0.5 * k }); }
      boy(1, 0.8, 1.95, { expr: ex<Expr>(t, [0, "grin"], [44.6, "shock"]), facing: -1, wave: q(0.75 + (t > 44.6 ? 0.04 * Math.sin(t * 30) : 0), 24), tilt: t > 44.6 ? q(2 * Math.sin(t * 28), 2) : 0 }, { lead: true, y: 0.19 }); held(`htb${RIB[1]}`, 200, 110, boatD(RIB[1]), O3(0.8, 0.19, 1.95), KHX - 0.08, KHY + 0.1, 0.14, 0.5, { rot: 0.1 * Math.sin(t * 20) }); boy(2, -1.35, 0.7, { expr: ex<Expr>(t, [0, "laugh"], [44.8, "nervous"]), facing: 1 }, { y: 0.19 }); night([[3.8, 3.2], [-3.8, 3.2]]); break; }
    case 26: case 27: { // seven small suspects
      P(7, LIEU, "lieu", O3(0, 0.42, -3.3), stand(ex<Expr>(t, [0, "stern"], [48.2, "angry"]), { headTilt: ht(0, 5, 3), look: q(Math.sin(t * 1.4), 4), wave: id === 26 ? 0.55 : undefined }), B0); veh("bench", "4.9", O3(0, 0, -1.0)); for (let k = 0; k < 7; k++) { const x = -2.04 + 0.68 * k; P(320 + k, k === 3 ? CHIEF : BOY(k), k === 3 ? "lead" : `by${k}`, O3(x, 0.52, -0.98), { mode: "sit", expr: (["nervous", "sad", "teary", "stern", "shock", "nervous", "whistle"] as Expr[])[k], headTilt: ht(k, 5, 3), look: q(Math.sin(t * 2 + k), 3), facing: k < 3 ? 1 : k > 3 ? -1 : 0 }, B0); if (k % 3 === 0) sweat(O3(x, -0.4, -0.98), 2); } man(1, COP, "cop", -3.1, -1.3, stand("stern", { headTilt: ht(3), facing: 1, prop: "hug" })); lie(1, -1.3, 0.25); lie(2, 0.6, 0.35, true); lie(4, 1.6, 0.2, false); break; }
    case 28: { const at = O3(0.02, 0.32, -3.05), tk = Math.sin(t * 16) > 0; P(7, LIEU, "lieu", at, stand(ex<Expr>(t, [0, "stern"], [TT.T_CALL, tk ? "grin" : "smile"]), { headTilt: q(7 + 2 * Math.sin(t * 6), 2), wave: 0.95, facing: -1 }), B0); held("ear", 110, 140, earD, at, 0.3, 1.5, 0.14, 0.2); held("phn", 200, 310, phoneD, at, -0.46, 1.2, 0.16, 0.36, { rot: 0.02 * Math.sin(t * 30) * (t < 49.6 ? 1 : 0) }); held("cord", 200, 200, (p) => p.stroke([[24, 150], [70, 178], [130, 150], [172, 30]], 9, "#3a3040"), at, -0.06, 1.2, 0.17, 0.62); break; }
    case 29: { // behind the lieutenant's door
      const S5 = [TT.T_SPANK, 51.75, 52.3, 52.75], h = S5.some((x) => t > x && t < x + 0.22); card(out, `shd${h ? 1 : 0}`, 300, 420, (p) => { const g = p.g; g.fillStyle = "rgba(70,40,34,.72)"; g.beginPath(); g.ellipse(120, 150, 58, 66, 0, 0, 7); g.fill(); g.fillRect(66, 190, 110, 230); g.lineWidth = 34; g.lineCap = "round"; g.strokeStyle = "rgba(70,40,34,.72)"; g.beginPath(); g.moveTo(160, 230); g.lineTo(h ? 246 : 236, h ? 262 : 120); g.stroke(); g.fillRect(62, 66, 120, 24); }, O3(2.75, 1.83, -3.36), 0.92, 1.29, { yaw: 0, soft: true });
      S5.forEach((x, k) => { smk(`sp${k}`, O3(2.95 + 0.25 * (k % 2), 1.75, -3.1), x, 1.2); bits(`sp${k}`, O3(2.75, 1.1, -3.0), x, 5, 1.2); }); veh("bench", "2.2", O3(1.42, 0, -1.25), 0); for (let k = 1; k < 4; k++) { const j = h ? 0.12 : 0; P(320 + k, k === 3 ? CHIEF : BOY(k), k === 3 ? "lead" : `by${k}`, O3(0.36 + 0.53 * k, 0.52 + j, -1.22), { mode: "sit", expr: h ? "shock" : (["pained", "teary", "nervous", "nervous"] as Expr[])[k], headTilt: ht(k, 5, 4), look: 1, facing: 1 }, B0); } break; }
    case 30: { P(9, JUDGE, "jdg", O3(0, 0.98, -3.1), stand("stern", { headTilt: ht(0, 3, 3) }), B0); for (let k = 0; k < 4; k++) { const x = [-1.9, -0.7, 0.6, 1.8][k]; P(300 + 10 + k, { ...BOY(k + 1), build: undefined, hat: "hair" }, `yt${k}`, O3(x, 0, -0.9), stand(k % 2 ? "nervous" : "stern", { facing: k < 2 ? 1 : -1, headTilt: ht(k, 5, 4), wave: k === 2 ? 0.4 : undefined })); } man(1, COP, "cop", 2.75, -1.2, stand("stern", { facing: -1, prop: "hug", headTilt: ht(3) })); man(2, BUST(MAN(0)), "bsm", -2.8, -1.3, stand("angry", { wave: wv(2, 9), facing: 1, headTilt: ht(5) })); break; }
    case 31: { P(9, JUDGE, "jdg", O3(0.02, 1.0, -2.98), stand(ex<Expr>(t, [0, "neutral"], [56.55, "stern"]), { headTilt: q(5 * Math.sin((t - 55.6) * 3), 2), look: q(0.4 * Math.sin(t * 2), 3), wave: 0.42 }), B0); break; }
    case 32: { P(9, JUDGE, "jdg", O3(0.0, 1.0, -2.98), stand(ex<Expr>(t, [0, "stern"], [58.1, "smile"]), { headTilt: ht(0, 3, 3) }), B0); { const k = clamp01((t - TT.T_MAG - 0.35) / 0.7); if (k > 0 && k < 1) card(out, "glnt", 400, 400, glintD, O3(0.47, 2.1, -2.35), 0.2 * Math.sin(k * Math.PI), 0.2 * Math.sin(k * Math.PI), { soft: true, rot: 0.25 - 0.5 * k }); } break; }
    case 33: { const dn = clamp01((t - TT.T_RULED + 0.12) / 0.12), dn2 = clamp01((t - 59.9 + 0.12) / 0.12) * (t > 59.6 ? 1 : 0), up = t > 59.3 && t < 59.8, at = O3(0.05, 1.0, -2.98), v = up ? 0 : Math.max(dn, dn2); P(9, JUDGE, "jdg", at, stand(t > TT.T_RULED ? "angry" : "stern", { wave: q(lerp(0.95, 0.55, v), 12), headTilt: ht(0, 4, 5), tilt: q(3 * v, 1) }), B0); held("gav", 240, 270, gavD, at, 0.5 + 0.3 * v, lerp(1.72, 0.98, v), 0.32, 0.42, { rot: -0.2 - 1.1 * v }); smk("gv", O3(0.92, 1.82, -2.3), TT.T_RULED, 0.6); smk("gv2", O3(0.92, 1.82, -2.3), 59.9, 0.6); break; }
    case 34: { // January
      const at = O3(0.05, 0, 0.8), sv = q(1.6 * Math.sin(t * 34), 2); P(1, { ...HERO, skin: "#e4d4d8" }, "heroW", at, stand(ex<Expr>(t, [0, "nervous"], [TT.T_RULED + 3.0, "proud"], [62.9, "grin"]), { wave: q(0.9 + 0.03 * Math.sin(t * 20), 24), tilt: sv, headTilt: ht(0, 4, 5) })); held("snc", 200, 60, (p) => p.poly([[14, 52], [30, 22], [80, 8], [130, 14], [176, 26], [188, 52]], "#ffffff", 9), at, 0, 1.815, 0.13, 0.33); for (let k = 0; k < 3; k++) { const u = ((t * 0.9 + k / 3) % 1 + 1) % 1; card(out, `brt${q(u, 8)}`, 400, 300, smokeDraw(k + 1, q(0.6 * (1 - u), 10), "255,255,255"), near(at, 0.12 + 0.35 * u, 1.42 + 0.15 * u, 0.2), 0.2 + 0.3 * u, 0.15 + 0.2 * u, { soft: true }); }
      const W2 = (v: number): Outfit => ({ jacket: ["#7a3a40", "#3a5a6a", "#5a5a3a"][v % 3], pants: "#3a3440", boots: "#2a2024", hat: "beanie", cap: ["#4a7a9a", "#c8584c", "#e0a838"][v % 3], hair: "#5a3422", moustache: v % 2 ? "#5a3422" : undefined, buttons: "#e8d8b0", skin: SK[v % 4] }); for (const [k, x, z] of [[0, -1.0, -3.0], [1, 1.3, -2.2]] as const) man(k, W2(k), `wt${k}`, x, z, stand(k % 2 ? "shock" : "neutral", { headTilt: ht(k), look: x < 0 ? 1 : -1, facing: x < 0 ? 1 : -1, wave: k === 1 ? wv(1, 6) : undefined })); snowfall(230, 0, 0.5, 9, 9); break; }
    case 35: { // the morning after
      for (let k = 0; k < 60; k++) lie(k, -4.6 + 9.2 * hh(k, 81), 3.4 - 17 * hh(k, 82) ** 1.2, k % 3 !== 0); const x = -0.9 + 0.5 * Math.sin(t * 1.2); P(11, SWEEP, "swp", O3(x, 0, 3.9), { mode: "stroll", phase: q((t * 1.2) % 1, 24), expr: "tired", headTilt: ht(0, 5, 3), wave: 0.5 }); held("brm", 140, 400, broomD, O3(x, 0, 3.9), 0.42 + 0.14 * Math.sin(t * 5), 0.66, 0.15, 0.46, { rot: 0.28 * Math.sin(t * 5) }); dust("sw", O3(x + 0.6, 0, 4.1), Math.floor(t / 0.63) * 0.63, 0.5, 0.6); for (const [k, xx, z] of [[0, 1.7, -0.6], [1, -2.1, -1.8], [2, 1.6, -4.4], [3, -1.7, -6]] as const) man(k, k % 2 ? BARE(MAN(k)) : BUST(MAN(k)), k % 2 ? `mb${k}` : `mx${k}`, xx, z, stand(k % 2 ? "sad" : "dazed", { headTilt: ht(k, 7, 3), wave: k === 0 ? 0.9 : undefined })); veh("car", "#4a6a5a", O3(3.8, 0, -12), -Math.PI / 2); flyers(0, 12, -14, 4, 8); break; }
    case 36: { motes(12, 0.6, 2.0, -2.6, 1.6); { const u = glide01((t - 65.45) / 0.5), tp = 0.03 * Math.abs(Math.sin((t - 66.0) * 9)) * (t > 66 && t < 67 ? 1 : 0), x = lerp(1.5, 0.89, u) + tp, y = lerp(1.3, 1.91, u) - tp; card(out, "stP", 120, 400, stickD(false), O3(x + 0.13, y - 0.26, -3.28), 0.2, 0.667, { rot: 0.45 }); } break; }
    case 37: { // the sweeper finds a good one
      const at = O3(0.05, 0, 2.2), on = t > TT.T_PICK + 0.05, u = clamp01((t - 68.15) / 0.5), o = on ? { ...SWEEP, hat: "boater", cap: RIB[1] } : SWEEP; P(11, o, on ? "swpH" : "swp", at, stand(ex<Expr>(t, [0, "neutral"], [68.1, "smile"], [TT.T_PICK, "grin"], [71.3, "nervous"]), { wave: q(on ? 0.9 : 0.62, 12), headTilt: ht(0, 6, 4), prop: null, look: t > 71.2 ? -1 : 0 })); held("brm", 140, 400, broomD, at, -0.44, 0.7, 0.13, 0.46, { rot: -0.08 }); if (!on) held(`htb${RIB[1]}`, 200, 110, boatD(RIB[1]), at, 0.42, 1.3 + 0.1 * Math.sin(u * 3.1), 0.15, 0.56 , { rot: 0.4 * Math.sin(t * 4) }); if (on) smk("hf", near(at, 0.35, 2.05, 0.1), TT.T_PICK + 0.05, 0.35);
      for (let k = 0; k < 46; k++) { const x = -4.6 + 9.2 * hh(k, 83), z = 2.9 - 15 * hh(k, 84) ** 1.2; if (Math.abs(x) < 0.9 && z > 1.4) continue; lie(k, x, z, k % 3 !== 0); } for (let k = 0; k < 4; k++) { const v = glide01((t - 70.35 - 0.12 * k) / 0.45); if (v > 0) boy(k + 1, [-2.0, 1.95, -1.1, 1.05][k], [0.4, 0.2, -0.9, -1.1][k] - 4 * (1 - v), { expr: "grin", facing: k % 2 ? -1 : 1 }, { stick: 1, lead: k === 0, run: v < 1 ? 2.4 : 0 }); } flyers(0, 12, -14, 4, 8); break; }
  }
  return out;
};
