// "The Great Hanoi Rat Hunt" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxPuff, fxBurst, fxStars, fxNote, fxDrum, fxSplash, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, SHOTS, V3, clamp01, smooth, h, GRATE, OFFICE, TUNNEL, VILLAGE, STREET_W,
  T_PAID, T_RATS1, T_MORE, T_SEWERS, T_LOVED, T_HIGHWAY, T_HOMES, T_HUNTERS, T_TWENTY, T_COMING, T_REWARD, T_CENT, T_TAIL, T_POURING,
  T_SUCCESS, T_NOTICING, T_NOTAILS, T_CATCH, T_CUT, T_GO, T_BABIES, T_TAILS2, T_FARMING, T_PURPOSE, T_PERVERSE, T_NUMBER, T_EASIEST,
  T_WANTED, T_FEWER, T_MORETAILS, T_STYLE,
} from "./story";
import { LIGHTS } from "./lights";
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
  d < 3.2 ? [720, 1200, 1.2] : d < 6.5 ? [480, 800, 0.8] : d < 16 ? [240, 400, 0.4] : [150, 250, 0.25];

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


export type Stage = { places: Place[]; fx: FxPlace[] };
/** the wall clock's time (world.ts sets it; minutes since midnight) */

// ---------------- our cast (all original) ----------------
const SK = ["#ffe2c2", "#f5c9a0", "#ecd0b6", "#c99067", "#e8c09a"];
const OFFICIAL: Outfit = { jacket: "#f2efe6", pants: "#f2efe6", boots: "#5a4030", hat: "cap", cap: "#f0ead8", moustache: "#4a3020", buttons: "#d8b04a", skin: SK[0], build: "stout" };
const HUNTER: Outfit[] = [
  { jacket: "#3a4a5a", pants: "#2a2a30", boots: "#3a2a20", hat: "hair", hair: "#1e1a1a", skin: SK[4] },
  { jacket: "#5a4a3a", pants: "#2a2a30", boots: "#3a2a20", hat: "cap", cap: "#8a7a4a", skin: SK[4] },
  { jacket: "#4a5a3a", pants: "#3a3a30", boots: "#3a2a20", hat: "hair", hair: "#1e1a1a", skin: SK[3] },
];
const FARMER: Outfit[] = [
  { jacket: "#6a5a3a", pants: "#3a3a30", boots: "#3a2a20", hat: "hair", hair: "#1e1a1a", skin: SK[4] },
  { jacket: "#8a3a3a", dress: "#6a4a3a", pants: "#3a3a30", boots: "#3a2a20", hat: "hair", hair: "#1e1a1a", skin: SK[4] },
];

type Fig = { i: number; o: Outfit; key: string; at: V3; fo: FrontOpts; scale?: number; blob?: boolean; roll?: number };
const put = (cam: CamInfo, out: Stage, t: number, g: Fig) => {
  const [x, y, z] = g.at, sc = g.scale ?? 1;
  const fo: FrontOpts = { blink: lidAt(t, g.i), ...g.fo };
  const pl = person(cam, { i: g.i, o: g.o, okey: g.key }, x, y, z, { side: false, mirror: false }, fo, {}, sc);
  if (g.roll !== undefined) pl.roll = g.roll;
  out.places.push(pl);
  if (g.blob !== false) blob(out, x, y, z, sc);
};
const ex = (t: number, ...steps: [number, Expr][]): Expr => { let e = steps[0][1]; for (const [ts, x] of steps) if (t >= ts - LEAD) e = x; return e; };
const card = (out: Stage, key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, hh: number, extra: Partial<FxPlace> = {}) =>
  out.fx.push({ key, cw, ch, draw, x: at[0], y: at[1], z: at[2], w, h: hh, ...extra });
const pop = (t: number, t0: number) => (t < t0 ? 0 : t < t0 + 0.12 ? 1.25 * smooth((t - t0) / 0.12) : 1 + 0.25 * Math.max(0, 1 - (t - t0 - 0.12) / 0.12));
const stroll = (t: number, i: number, expr: Expr, rate = 1.4): FrontOpts => ({ mode: "stroll", phase: q(((t * rate + hh(i, 3)) % 1), 24), lift: 40, expr });
const sit = (expr: Expr, tilt = 0): FrontOpts => ({ mode: "sit", expr, tilt });
const stand = (expr: Expr, extra: Partial<FrontOpts> = {}): FrontOpts => ({ mode: "stand", expr, ...extra });
const shake = (t: number, i: number, a = 4) => a * Math.sin(t * 38 + i * 2.1);

// ---- drawings ----
const INKC = "#241726";
const label = (p: Pen, text: string, x: number, y: number, px: number, fill = INKC) => {
  const g = p.g; g.fillStyle = fill; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold ${px}px sans-serif`; g.fillText(text, x, y);
};
/** a rat, side view on a 400 x 200 canvas, facing right; tail: 1 full, 0 none (a little bandage), ph: run phase */
const rat = (tail: boolean, ph: number, mood: "" | "look" = "") => (p: Pen) => {
  const g = p.g, GREY = "#8a8a94", DARK = "#6a6a74", PINK = "#e8a0a8";
  if (tail) { g.strokeStyle = INKC; g.lineWidth = 12; g.lineCap = "round"; g.beginPath(); g.moveTo(130, 130); g.bezierCurveTo(80, 160, 50, 90, 10, 110 + (ph % 2 ? 10 : -6)); g.stroke(); g.strokeStyle = PINK; g.lineWidth = 6; g.stroke(); }
  for (const [x, dx] of [[170, ph % 2 ? 8 : -8], [250, ph % 2 ? -8 : 8]] as const) p.poly([[x - 10, 150], [x + 10, 150], [x + 12 + dx, 186], [x - 8 + dx, 186]], DARK, 6);
  p.ell(210, 125, 85, 50, GREY, 9);
  if (!tail) { p.ell(128, 128, 14, 12, "#f4ead8", 6); p.stroke([[118, 122], [138, 134]], 4, "#c8323a"); }
  const hx = mood === "look" ? 170 : 300, hy = 105;
  p.poly(mood === "look" ? [[hx + 10, hy - 30], [hx - 90, hy + 4], [hx + 10, hy + 38]] : [[hx - 10, hy - 30], [hx + 90, hy + 4], [hx - 10, hy + 38]], GREY, 9);
  p.ell(mood === "look" ? hx - 88 : hx + 88, hy + 4, 9, 9, PINK, 5);
  p.ell(hx, hy - 34, 24, 26, GREY, 8); p.ell(hx, hy - 34, 12, 14, PINK, 0);
  p.dot(mood === "look" ? hx - 30 : hx + 30, hy - 4, 7);
  if (mood === "look") label(p, "?", hx - 10, hy - 80, 60, INKC);
};
const coin = (p: Pen) => { p.ell(100, 100, 80, 80, "#e8c45a", 10); p.ell(100, 100, 58, 58, null, 5); label(p, "1¢", 100, 104, 64, "#7a5a1a"); };
const counter = (n: string) => (p: Pen) => { p.poly([[20, 30], [580, 30], [580, 250], [20, 250]], "#1e1e24", 12); label(p, n, 300, 145, 130, "#ffe27a"); label(p, "RATS", 300, 228, 34, "#e8e2d4"); };
const sign = (t1: string, t2: string, fill = "#f4ead0") => (p: Pen) => { p.poly([[20, 30], [780, 30], [780, 300], [20, 300]], fill, 12); label(p, t1, 400, 115, 84); label(p, t2, 400, 225, 70, "#5a3a20"); };
const poster = (p: Pen) => {
  p.poly([[20, 20], [580, 20], [580, 440], [20, 440]], "#f6ecd0", 12);
  label(p, "REWARD", 300, 90, 90, "#c8323a"); p.stroke([[60, 145], [540, 145]], 6, "#c8323a");
  label(p, "1¢", 300, 240, 130); label(p, "PER RAT", 300, 335, 64);
  label(p, "(tail is enough)", 300, 400, 34, "#5a3a20");
};
const tailCard = (p: Pen) => { const g = p.g; g.strokeStyle = INKC; g.lineWidth = 16; g.lineCap = "round"; g.beginPath(); g.moveTo(30, 60); g.bezierCurveTo(120, 20, 180, 120, 270, 70); g.stroke(); g.strokeStyle = "#e8a0a8"; g.lineWidth = 9; g.stroke(); };
/** the pile of tails, n = 0..1 fullness, 500 x 400 */
const pile = (n: number) => (p: Pen) => {
  const g = p.g, rows = 2 + Math.round(n * 8);
  for (let r2 = 0; r2 < rows; r2++) for (let i = 0; i < 6 - Math.floor(r2 / 2); i++) {
    const x = 60 + i * 70 + (r2 % 2) * 30 + r2 * 12, y = 380 - r2 * 32;
    g.strokeStyle = INKC; g.lineWidth = 10; g.lineCap = "round"; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 30, y - 20, x + 50, y + 14, x + 80, y - 6); g.stroke(); g.strokeStyle = "#e8a0a8"; g.lineWidth = 5; g.stroke();
  }
};
const wordBurst = (text: string, fill: string, px = 120) => (p: Pen) => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, r = i % 2 ? 190 : 140 + 20 * Math.sin(i * 2.7); pts.push([250 + r * 1.2 * Math.cos(a), 200 + r * 0.95 * Math.sin(a)]); }
  p.poly(pts, fill, 12); label(p, text, 250, 205, px);
};
const scissors = (open: boolean) => (p: Pen) => {
  const a = open ? 0.35 : 0.05;
  for (const s of [-1, 1]) { const g = p.g; g.save(); g.translate(150, 150); g.rotate(s * a); p.poly([[0, -10], [140, -4], [140, 4], [0, 10]], "#c8ccd4", 7); p.ell(-50, 0, 34, 24, null, 12); g.restore(); }
  p.dot(150, 150, 8);
};
const heart = (p: Pen) => { p.poly([[100, 180], [20, 90], [40, 40], [100, 60], [160, 40], [180, 90]], "#e8505a", 9); };
const scroll = (text1: string, text2: string) => (p: Pen) => {
  p.poly([[60, 40], [940, 40], [940, 380], [60, 380]], "#f4e6c4", 12);
  p.ell(60, 210, 30, 175, "#e0cfa4", 10); p.ell(940, 210, 30, 175, "#e0cfa4", 10);
  label(p, text1, 500, 150, 100, "#3a2410"); label(p, text2, 500, 285, 110, "#3a2410");
};
const verdict = (t1: string, t2: string, ok: boolean) => (p: Pen) => {
  p.poly([[20, 20], [580, 20], [580, 300], [20, 300]], "#f6ecd0", 12);
  label(p, t1, 300, 85, 50, "#5a3a20"); label(p, t2, 300, 175, 76);
  if (ok) p.line([[220, 255], [270, 290], [380, 230]], "#3a9a4a", 22); else { p.line([[240, 230], [360, 290]], "#d42f2f", 22); p.line([[360, 230], [240, 290]], "#d42f2f", 22); }
};

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);
  const Tu = (x: number, y: number, z: number) => h(TUNNEL, x, y, z);
  const Vg = (x: number, y: number, z: number) => h(VILLAGE, x, y, z);
  /** a rat card on the floor at `at` facing +x (dir 1) or -x (dir -1, drawn flipped by yaw) */
  const ratAt = (at: V3, tail: boolean, k: number, sc = 1, mood: "" | "look" = "") => {
    const ph = Math.floor(t * 12 + k) % 2;
    const toCam = Math.atan2(cam.pos.x - at[0], cam.pos.z - at[2]);
    card(out, `rat${tail ? 1 : 0}${ph}${mood}`, 400, 200, rat(tail, ph, mood), [at[0], at[1] + 0.12 * sc, at[2]], 0.5 * sc, 0.25 * sc, { yaw: toCam });
  };
  /** a stream of n rats running along x from x0 to x1 at depth z, looping */
  const stream = (n: number, x0: number, x1: number, z: number, y: number, speed: number, tail = true, base = 0, sc = 1, dz = 0.6) => {
    for (let k = 0; k < n; k++) {
      const u = ((t * speed) / Math.abs(x1 - x0) + hh(base + k, 3)) % 1;
      ratAt([x0 + (x1 - x0) * u, y, z + dz * (hh(base + k, 7) - 0.5)], tail, base + k, sc);
    }
  };
  switch (id) {
    case 1: {
      P({ i: 1, o: OFFICIAL, key: "official", at: [0.8, 0, 0.4], fo: stand(ex(t, [0, "proud"], [T_RATS1, "nervous"], [T_MORE, "shock"]), { prop: t > T_PAID - 0.2 ? "paperUp" : null, tilt: t > T_MORE ? shake(t, 1, 3) : 0 }) });
      if (t >= T_PAID) { const k = pop(t, T_PAID); card(out, "coin", 200, 200, coin, [1.0, 2.3, 0.3], 0.4 * k, 0.4 * k); }
      const n = t < T_RATS1 ? 3 : t < T_MORE ? 8 : 26;
      stream(n, GRATE[0], -8, GRATE[2] + 1.6, 0, 2.2, true, 0, 1, 2.4);
      for (let k = 0; k < 3; k++) P({ i: 10 + k, o: HUNTER[k], key: `hunter${k}`, at: [-3 + 2.4 * k, 0, 3.2], fo: stand(t > T_MORE ? "shock" : "neutral") });
      break;
    }
    case 2: {
      card(out, "newSewer", 800, 330, sign("NEW SEWERS", "1902"), Tu(-14, 3.2, 3.0), 2.4, 1.0, { yaw: Math.PI });
      if (t > T_SEWERS) stream(4, -20, 4, 0.0, 0.0, 2.0, true, 20, 1.2);
      break;
    }
    case 3: {
      stream(t < T_HIGHWAY ? 10 : 24, -14, 8, 0.2, 0.0, 3.2, true, 40, 1.2, 1.4);
      if (t >= T_HIGHWAY) { const k = pop(t, T_HIGHWAY); card(out, "highway", 800, 330, sign("RAT HIGHWAY", "→ →"), Tu(1.0, 1.6, 1.6), 1.4 * k, 0.58 * k, { yaw: -Math.PI / 2 + 0.35 }); }
      if (t >= T_HOMES - 0.2) { const k = pop(t, T_HOMES - 0.2); card(out, "homes", 800, 330, sign("TO THE", "FANCY HOMES", "#ffe8b0"), Tu(1.0, 0.9, 1.6), 1.2 * k, 0.5 * k, { yaw: -Math.PI / 2 + 0.35 }); }
      break;
    }
    case 4: {
      for (let k = 0; k < 3; k++) P({ i: 20 + k, o: HUNTER[k], key: `hunter${k}`, at: Tu(-1.2 + 1.3 * k, 0, k % 2 ? 0.9 : -0.9), fo: stand(k % 2 ? "stern" : "proud", { prop: ["hammer", q(((t * 1.8 + hh(k, 3)) % 1), 12)] }) });
      stream(12, 6, -10, 0.0, 0.0, 4.0, true, 60, 1.1, 1.2);
      if (t >= T_TWENTY - 0.1) { const k = pop(t, T_TWENTY - 0.1); card(out, "count", 600, 280, counter("20,114"), Tu(0.4, 2.6, 0.2), 1.3 * k, 0.6 * k); }
      break;
    }
    case 5: {
      stream(t < T_COMING ? 10 : 18, -8, 8, 1.8, 0, 2.6, true, 80, 1, 2.0);
      P({ i: 2, o: OFFICIAL, key: "official", at: [0.4, 0, 0.9], fo: stand(ex(t, [0, "pained"], [T_REWARD, "proud"], [T_CENT, "grin"]), { prop: t > T_REWARD ? "point" : null }) });
      if (t >= T_REWARD) { const k = pop(t, T_REWARD); card(out, "poster", 600, 460, poster, [0.5, 2.7, STREET_W - 0.06], 1.3 * k, 1.0 * k, { yaw: Math.PI }); }
      if (t >= T_CENT) { const k = pop(t, T_CENT); card(out, "coin", 200, 200, coin, [0.35, 2.3, 0.7], 0.42 * k, 0.42 * k); }
      break;
    }
    case 6: {
      P({ i: 3, o: OFFICIAL, key: "official", at: Of(0.1, 0, 2.4), fo: stand(ex(t, [0, "stern"], [T_TAIL, "proud"], [T_POURING, "grin"], [T_SUCCESS, "laugh"]), { prop: t > T_SUCCESS - 0.2 ? "point" : null }) });
      for (let k = 0; k < 3; k++) P({ i: 30 + k, o: HUNTER[k], key: `hunter${k}`, at: Of(-1.6 + 1.6 * k, 0, -0.2 - 0.4 * (k % 2)), fo: stand(t > T_POURING ? "grin" : "neutral", { prop: t > T_TAIL ? "paperUp" : null }) });
      if (t >= T_TAIL - 0.1) { const k = pop(t, T_TAIL - 0.1); card(out, "tail", 300, 140, tailCard, Of(0.3, 1.2, 0.95), 0.5 * k, 0.23 * k); }
      if (t >= T_POURING) { const n = q(clamp01((t - T_POURING) / 1.6), 8); card(out, `pile${n}`, 500, 400, pile(n), Of(-0.9, 1.08 + 0.3 * n, 1.2), 1.0 + 0.4 * n, 0.8 + 0.3 * n); }
      if (t >= T_SUCCESS) { const k = pop(t, T_SUCCESS); card(out, "success", 500, 400, wordBurst("SUCCESS!", "#ffe27a", 80), Of(0.3, 3.0, 2.2), 1.2 * k, 0.96 * k, { rot: 0.08 }); }
      break;
    }
    case 7: {
      P({ i: 4, o: OFFICIAL, key: "official", at: [1.2, 0, 1.6], fo: stand(ex(t, [0, "proud"], [T_NOTICING, "dazed"], [T_NOTAILS, "shock"]), { tilt: t > T_NOTAILS ? shake(t, 4, 3) : 0 }) });
      stream(8, 6, -6, 1.2, 0, 2.4, false, 100, 1, 1.4);
      const u = smooth((t - 36.2) / 1.2); ratAt([1.6 - 1.6 * u, 0, 0.6], false, 120, 1.1);
      break;
    }
    case 8: {
      const man: V3 = [-6.4, 0, 1.4];
      P({ i: 40, o: HUNTER[1], key: "hunter1", at: man, fo: stand(ex(t, [0, "whistle"], [T_CATCH, "grin"], [T_GO, "proud"]), { prop: t > T_CATCH && t < T_GO ? "paperUp" : null }) });
      if (t >= T_CATCH && t < T_GO) ratAt([man[0] + 0.25, 1.75, man[2] - 0.2], t < T_CUT + 0.1, 140, 1.0);
      if (t >= T_CUT - 0.1 && t < T_CUT + 0.6) { const k = pop(t, T_CUT - 0.1); card(out, `snip${t < T_CUT + 0.15 ? 1 : 0}`, 300, 300, scissors(t < T_CUT + 0.15), [man[0] - 0.1, 2.05, man[2] - 0.3], 0.45 * k, 0.45 * k); }
      if (t >= T_CUT + 0.1) card(out, "tail", 300, 140, tailCard, [man[0] + 0.55, 1.9, man[2] - 0.3], 0.4, 0.19, { rot: -0.3 });
      if (t >= T_GO) { const u = (t - T_GO) * 2.2; if (u < 2.5) ratAt([man[0] - 0.6 - u, 0, man[2] - 0.4], false, 141, 1.0); }
      if (t >= T_BABIES - 0.1) {
        const k = pop(t, T_BABIES - 0.1);
        ratAt([man[0] - 1.3, 0, man[2] - 0.6], false, 142, 1.0);
        for (let j = 0; j < 4; j++) ratAt([man[0] - 1.9 + 0.3 * j, 0, man[2] - 0.9 - 0.15 * (j % 2)], true, 143 + j, 0.45 * k);
        card(out, "heart", 200, 200, heart, [man[0] - 1.4, 0.6, man[2] - 0.7], 0.25 * k, 0.25 * k);
      }
      if (t >= T_TAILS2) for (let j = 0; j < 4; j++) { const k = pop(t, T_TAILS2 + 0.08 * j); card(out, "tail", 300, 140, tailCard, [man[0] - 1.9 + 0.3 * j, 0.55 + 0.12 * (j % 2), man[2] - 1.0], 0.3 * k, 0.14 * k, { rot: 0.4 * (j - 1.5) }); }
      break;
    }
    case 9: {
      for (let pen = 0; pen < 3; pen++) for (let j = 0; j < 7; j++) ratAt(Vg(-2.4 + pen * 2.4 - 0.8 + 0.27 * j, 0.03, 1.2 + 0.5 * Math.sin(j * 2.1 + pen)), true, 160 + pen * 10 + j, 0.75);
      P({ i: 50, o: FARMER[0], key: "farmer0", at: Vg(-3.8, 0, 2.6), fo: stand(ex(t, [0, "grin"], [T_FARMING, "nervous"]), { prop: "basket" }) });
      P({ i: 51, o: FARMER[1], key: "farmer1", at: Vg(3.8, 0, 2.4), fo: stand(ex(t, [0, "smile"], [T_FARMING, "nervous"])) });
      P({ i: 5, o: OFFICIAL, key: "official", at: Vg(0.9, 0, -1.2), fo: stand(ex(t, [0, "neutral"], [T_FARMING, "shock"], [T_PURPOSE, "pained"]), { tilt: t > T_PURPOSE ? shake(t, 5, 3) : 0 }) });
      if (t >= T_FARMING - 0.1) { const k = pop(t, T_FARMING - 0.1); card(out, "farm", 800, 330, sign("RAT FARM", "TAILS FOR SALE", "#ffe8b0"), Vg(0, 2.6, 3.4), 1.8 * k, 0.74 * k); }
      break;
    }
    case 10: {
      P({ i: 160, o: OFFICIAL, key: "official", at: [0, 0, 0], fo: stand(ex(t, [0, "neutral"], [T_PERVERSE + 0.4, "dazed"])) });
      if (t >= T_PERVERSE) { const k = pop(t, T_PERVERSE); card(out, "perverse", 1000, 420, scroll("PERVERSE", "INCENTIVE"), [0, 2.8, 0], 1.6 * k, 0.67 * k); }
      break;
    }
    case 11: {
      P({ i: 161, o: OFFICIAL, key: "official", at: [0, 0, 0], fo: stand(ex(t, [0, "proud"], [T_WANTED, "dazed"])) });
      if (t >= T_NUMBER) { const n = Math.min(9999, Math.floor(120 + (t - T_NUMBER) * 2600)); card(out, `cnt${Math.floor(n / 37)}`, 600, 280, counter(String(n)), [0, 2.75, 0.75], 1.0, 0.47); }
      if (t >= T_EASIEST + 0.6) { const k = pop(t, T_EASIEST + 0.6); card(out, "paidTails", 600, 320, verdict("PAID FOR", "TAILS", true), [0, 1.95, 0.85], 0.9 * k, 0.48 * k); }
      if (t >= T_WANTED - 0.4) { const k = pop(t, T_WANTED - 0.4); card(out, "goalRats", 600, 320, verdict("THE GOAL", "FEWER RATS", false), [0, 1.95, -0.85], 0.9 * k, 0.48 * k); }
      break;
    }
    case 12: {
      P({ i: 6, o: OFFICIAL, key: "official", at: Of(0.1, 0, 2.4), fo: stand(ex(t, [0, "dazed"], [T_MORETAILS, "cry"])) });
      if (t >= T_FEWER - 0.1) { const k = pop(t, T_FEWER - 0.1); card(out, "goalRats", 600, 320, verdict("WANTED", "FEWER RATS", false), Of(1.4, 2.5, 1.6), 1.1 * k, 0.59 * k); }
      if (t >= T_MORETAILS - 0.1) { const k = pop(t, T_MORETAILS - 0.1); card(out, "paidTails", 600, 320, verdict("PAID FOR", "MORE TAILS", true), Of(-1.4, 2.5, 1.6), 1.1 * k, 0.59 * k); card(out, "pile1", 500, 400, pile(1), Of(-1.0, 1.5, 1.2), 1.4, 1.1); }
      stream(10, -4, 4, 0.2, 0, 2.0, false, 200, 1, 0.8);
      break;
    }
    case 13: {
      const look = t >= T_STYLE - 0.6;
      ratAt([0, 0, 0.6], false, 220, 1.3, look ? "look" : "");
      if (t >= T_STYLE) { const k = pop(t, T_STYLE); card(out, "style", 500, 400, wordBurst("-1 STYLE", "#ffe27a", 76), [-0.05, 0.85, 0.5], 0.5 * k, 0.4 * k, { rot: 0.1 }); }
      stream(5, -5, 5, 2.4, 0, 1.6, false, 230, 1, 1.0);
      break;
    }
  }
  void bodySide; void LIGHTS; void CARD_K; void fxStars; void fxNote; void fxDrum; void fxSplash; void fxPuff; void fxBurst; void sit;
  void T_LOVED; void T_HUNTERS;
  return out;
};
export { FPS };
