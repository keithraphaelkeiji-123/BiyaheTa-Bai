// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxPuff, fxBurst, fxStars, fxNote, fxDrum, fxSplash, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, SHOTS, V3, clamp01, smooth, h, PUMP, NEWS, RIVER, WATER_Y, PARL_Z, TERRACE_Y, SOUTH_Z, WINDOW, COMMONS, TUNNEL, OUTFALLS,
  T_CURT, T_SEWAGE, T_HEAT, T_NAME, T_SOAK, T_NOWORK, T_MOVE, T_LONDON, T_WORSE, T_SMELLS, T_CHOL, T_TERR, T_RIVER,
  T_PLAN, T_LAW, T_DAYS, T_TUN, T_ELEVEN, T_TWICE, T_CASE, T_TWIST, T_WRONG, T_WATER, T_STOP, T_FOCUS, T_IGNORE, T_HITS, T_FACE, T_NOSE,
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
const SK = ["#ffe2c2", "#f5c9a0", "#ecd0b6", "#c99067"];
/** members of Parliament: top hats, dark frock coats */
const POL: Outfit[] = [
  { jacket: "#2e2a36", pants: "#3a3a44", boots: "#1f1a20", hat: "tophat", moustache: "#5a4030", buttons: "#c8c8c8", skin: SK[0] },
  { jacket: "#3a2e2a", pants: "#4a4a52", boots: "#1f1a20", hat: "tophat", skin: SK[1], build: "stout" },
  { jacket: "#2a3446", pants: "#3a3a44", boots: "#1f1a20", hat: "tophat", moustache: "#d8d8d8", skin: SK[0] },
  { jacket: "#3e2a3a", pants: "#3a3a44", boots: "#1f1a20", hat: "hair", hair: "#3a2a22", moustache: "#3a2a22", skin: SK[2] },
  { jacket: "#2a3a2e", pants: "#4a4a52", boots: "#1f1a20", hat: "tophat", moustache: "#8a5a30", skin: SK[1], build: "stout" },
  { jacket: "#34303e", pants: "#3a3a44", boots: "#1f1a20", hat: "hair", hair: "#d8d8d8", skin: SK[0] },
];
const FOLK: Outfit[] = [
  { jacket: "#6b5a3a", pants: "#4a4a3a", boots: "#3a2a20", hat: "cap", cap: "#5a4a3a", skin: SK[1], moustache: "#4a3020" },
  { jacket: "#5a6a8a", dress: "#d9c8a8", pants: "#3b3f52", boots: "#3a2a20", hat: "bonnet", skin: SK[0] },
  { jacket: "#8a5a3a", pants: "#3f4a3a", boots: "#3a2a20", hat: "tophat", skin: SK[2] },
  { jacket: "#3f6a5a", dress: "#9ab07a", pants: "#3b3f52", boots: "#3a2a20", hat: "bonnet", skin: SK[1] },
  { jacket: "#a85a3a", pants: "#2f3a52", boots: "#3a2a20", hat: "cap", cap: "#7a2a2a", skin: SK[3], build: "stout" },
  { jacket: "#6b4a6e", dress: "#c9a0b8", pants: "#3b3f52", boots: "#3a2a20", hat: "bonnet", skin: SK[2] },
];
const NEWSBOY: Outfit = { jacket: "#8a6a3a", pants: "#4a4a5a", boots: "#3a2a20", hat: "cap", cap: "#4a3a2a", skin: SK[1], build: "kid" };
const DOCTOR: Outfit = { jacket: "#1f1f26", pants: "#2a2a30", boots: "#121014", hat: "tophat", moustache: "#e8e8e8", buttons: "#c8c8c8", skin: SK[0], build: "stout" };
const BAZ: Outfit = { jacket: "#3a3a2a", pants: "#4a4a3e", boots: "#1f1a20", hat: "hair", hair: "#2a1e16", moustache: "#2a1e16", buttons: "#d8b04a", skin: SK[1] };
const WORKERS: Outfit[] = [
  { jacket: "#7a6a4a", pants: "#4a4a3a", boots: "#3a2a20", hat: "cap", cap: "#3a3a3a", skin: SK[1], moustache: "#4a3020" },
  { jacket: "#5a4a3a", pants: "#3a3f4a", boots: "#3a2a20", hat: "cap", cap: "#6a3a2a", skin: SK[3] },
  { jacket: "#8a7a5a", pants: "#4a3a2a", boots: "#3a2a20", hat: "hair", hair: "#6a3a22", skin: SK[2], build: "stout" },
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
/** rising stink: three wavy green lines on a 200 x 300 canvas, phase k (0..3) */
const stink = (k: number) => (p: Pen) => {
  for (let j = 0; j < 3; j++) {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 14; i++) { const y = 280 - i * 19; pts.push([50 + j * 50 + 14 * Math.sin(i * 0.9 + k * 1.57 + j), y]); }
    p.line(pts, "#8fd14a", 14);
  }
};
/** sewage gushing out of a pipe mouth (top centre) into the river, 300 x 300, phase k */
const gush = (k: number) => (p: Pen) => {
  const g = p.g;
  p.poly([[112, 0], [188, 0], [194, 90], [204, 180], [212, 250], [88, 250], [96, 180], [106, 90]], "#6a5428", 8);
  g.save(); g.beginPath(); g.moveTo(112, 0); g.lineTo(188, 0); g.lineTo(212, 250); g.lineTo(88, 250); g.closePath(); g.clip();
  g.strokeStyle = "#8a7038"; g.lineWidth = 9; g.lineCap = "round";
  for (let j = 0; j < 4; j++) for (let y0 = -60; y0 < 260; y0 += 70) { const y = y0 + ((k * 18 + j * 31) % 70); g.beginPath(); g.moveTo(118 + j * 20, y); g.lineTo(121 + j * 20, y + 34); g.stroke(); }
  g.restore();
  p.ell(150, 252, 125, 28, "#7a6230", 8);
  for (let j = 0; j < 6; j++) p.ell(30 + j * 48, 236 - ((k + j) % 4) * 12, 13, 11, "#8a7038", 5);
};
const heat = (k: number) => (p: Pen) => {
  const g = p.g; g.strokeStyle = "rgba(255,240,200,0.55)"; g.lineWidth = 10; g.lineCap = "round";
  for (let j = 0; j < 4; j++) { g.beginPath(); for (let i = 0; i <= 20; i++) { const x = 40 + j * 70 + 10 * Math.sin(i * 0.8 + k * 1.57 + j * 2); const y = 300 - i * 14; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
};
const paper = (p: Pen) => {
  p.poly([[20, 20], [780, 30], [770, 520], [30, 510]], "#f4eedc", 12);
  label(p, "EXTRA!", 400, 80, 54, "#6a5a4a");
  p.stroke([[60, 120], [740, 128]], 6, "#6a5a4a");
  label(p, "THE GREAT", 400, 200, 110);
  label(p, "STINK", 400, 330, 150, "#5a7a1a");
  for (let y = 410; y < 500; y += 22) { p.stroke([[60, y], [370, y + 2]], 5, "#bdb39c"); p.stroke([[430, y + 2], [740, y + 4]], 5, "#bdb39c"); }
};
const bucket = (p: Pen) => {
  p.poly([[40, 60], [220, 60], [200, 240], [60, 240]], "#9aa0a8", 10);
  p.ell(130, 60, 90, 22, "#e8f0e0", 10);
  label(p, "LIME", 130, 160, 46);
  p.arc(130, 60, 95, 80, 190, 350, 8);
};
const sign = (p: Pen) => {
  p.poly([[20, 60], [560, 60], [660, 150], [560, 240], [20, 240]], "#c89a5a", 12);
  label(p, "OXFORD?", 300, 152, 92);
  p.stroke([[300, 240], [300, 400]], 22, "#7a5a32");
};
/** the green miasma cloud with a face; mood 0 sly, 1 grinning */
const miasma = (mood: number) => (p: Pen) => {
  const g = p.g;
  const blobs: [number, number, number][] = [[150, 230, 110], [270, 170, 130], [400, 220, 115], [210, 300, 100], [340, 300, 110], [470, 290, 80]];
  for (const [x, y, r] of blobs) p.ell(x, y, r, r * 0.85, "#7fbf4a", 12);
  for (const [x, y, r] of blobs) p.ell(x, y, r - 10, r * 0.85 - 10, "#8fd15a", 0);
  g.fillStyle = "rgba(255,255,255,0.25)"; g.beginPath(); g.ellipse(250, 140, 80, 30, -0.2, 0, 7); g.fill();
  for (const x of [240, 350]) { p.ell(x, 230, 34, 26, "#fffbe0", 8); p.ell(x + 8, 236, 12, 12, INKC, 0); }
  p.stroke([[200, 186], [275, 206]], 12); p.stroke([[390, 186], [315, 206]], 12);
  if (mood) { p.poly([[230, 300], [370, 300], [345, 345], [255, 345]], "#4a1a2a", 10); p.poly([[245, 300], [355, 300], [350, 316], [250, 316]], "#fffbe0", 0); }
  else p.arc(300, 300, 60, 25, 20, 160, 12);
};
const plan = (p: Pen) => {
  p.poly([[30, 30], [570, 40], [560, 400], [40, 390]], "#e6d7b0", 12);
  label(p, "SEWER PLAN", 300, 90, 56, "#5a4a3a");
  const g = p.g; g.strokeStyle = "#7a5a3a"; g.lineWidth = 8;
  g.beginPath(); g.moveTo(80, 200); g.lineTo(520, 200); g.moveTo(80, 300); g.lineTo(520, 290); g.moveTo(200, 140); g.lineTo(200, 360); g.moveTo(400, 140); g.lineTo(400, 360); g.stroke();
  g.strokeStyle = "rgba(120,120,120,0.6)"; g.lineWidth = 3; // cobweb in the corner
  for (let a = 0; a < 5; a++) { g.beginPath(); g.moveTo(560, 40); g.lineTo(560 - 150 * Math.cos(a * 0.39), 40 + 150 * Math.sin(a * 0.39)); g.stroke(); }
  for (const r of [50, 95, 140]) { g.beginPath(); g.arc(560, 40, r, Math.PI / 2, Math.PI); g.stroke(); }
  g.fillStyle = "rgba(140,120,90,0.25)"; g.fillRect(30, 30, 540, 370);
};
const stampLaw = (p: Pen) => {
  const g = p.g; g.strokeStyle = "#c8323a"; g.lineWidth = 22; g.strokeRect(30, 30, 440, 200);
  label(p, "LAW", 250, 135, 150, "#c8323a");
};
const calendar = (p: Pen) => {
  p.poly([[30, 40], [370, 40], [370, 400], [30, 400]], "#fbf6ea", 12);
  p.poly([[30, 40], [370, 40], [370, 130], [30, 130]], "#c8323a", 12);
  for (const x of [100, 300]) p.ell(x, 40, 18, 30, "#7a7a7a", 8);
  label(p, "JUST", 200, 90, 56, "#ffffff");
  label(p, "18", 200, 245, 170);
  label(p, "DAYS", 200, 355, 64);
};
/** London sewer map: the river, three main tunnels each bank, branches; u0 mains drawn, u1 branches drawn (0..1) */
const sewerMap = (u0: number, u1: number) => (p: Pen) => {
  const g = p.g;
  p.poly([[20, 20], [780, 20], [780, 580], [20, 580]], "#efe4c8", 12);
  label(p, "LONDON", 400, 62, 50, "#5a4a3a");
  g.strokeStyle = "#5aa0d0"; g.lineWidth = 40; g.lineCap = "round"; g.beginPath(); g.moveTo(40, 330); g.bezierCurveTo(250, 260, 450, 420, 760, 330); g.stroke();
  g.strokeStyle = "#7a3a1a"; g.lineWidth = 12;
  const mains: [number, number, number, number][] = [[60, 150, 760, 170], [60, 220, 760, 250], [60, 280, 760, 290], [60, 420, 760, 420], [60, 490, 760, 500]];
  for (const [x0, y0, x1, y1] of mains) { const k = clamp01(u0); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k); g.stroke(); }
  g.lineWidth = 5; g.strokeStyle = "#a8603a";
  for (let i = 0; i < 46; i++) {
    if (i / 46 > u1) break;
    const m = mains[i % 5], x = 90 + ((i * 97) % 640), y = m[1] + ((m[3] - m[1]) * (x - 60)) / 700, d = (i % 2 ? 1 : -1) * (30 + (i % 3) * 14);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 18, y + d); g.stroke();
  }
};
/** blueprint: the planned tunnel ring; big = the doubled ring with x2 */
const blueprint = (big: boolean) => (p: Pen) => {
  const g = p.g;
  p.poly([[20, 20], [580, 20], [580, 460], [20, 460]], "#2f5aa0", 12);
  g.strokeStyle = "rgba(255,255,255,0.18)"; g.lineWidth = 2; for (let x = 40; x < 580; x += 40) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x, 460); g.stroke(); } for (let y = 40; y < 460; y += 40) { g.beginPath(); g.moveTo(20, y); g.lineTo(580, y); g.stroke(); }
  g.strokeStyle = "#ffffff"; g.lineWidth = 8; g.beginPath(); g.arc(big ? 230 : 300, 250, 70, 0, 7); g.stroke();
  if (big) { g.lineWidth = 12; g.beginPath(); g.arc(230, 250, 150, 0, 7); g.stroke(); label(p, "x2", 470, 250, 120, "#ffe27a"); }
};
const redX = (p: Pen) => { p.line([[40, 40], [360, 360]], "#d42f2f", 56); p.line([[360, 40], [40, 360]], "#d42f2f", 56); };
/** a water drop with little germs inside */
const drop = (p: Pen) => {
  p.poly([[200, 20], [300, 200], [330, 290], [300, 360], [200, 400], [100, 360], [70, 290], [100, 200]], "#7ac0ee", 12);
  for (const [x, y, s] of [[160, 250, 1], [240, 300, 1.2], [210, 190, 0.9], [270, 230, 0.8]] as const) {
    p.ell(x, y, 26 * s, 20 * s, "#6ab04a", 6);
    for (let a = 0; a < 6; a++) p.stroke([[x + 26 * s * Math.cos(a), y + 20 * s * Math.sin(a)], [x + 38 * s * Math.cos(a), y + 30 * s * Math.sin(a)]], 4);
    p.dot(x - 7 * s, y - 3 * s, 4); p.dot(x + 7 * s, y - 3 * s, 4);
  }
  p.g.fillStyle = "rgba(255,255,255,0.5)"; p.g.beginPath(); p.g.ellipse(140, 170, 18, 40, 0.4, 0, 7); p.g.fill();
};
const scroll = (text1: string, text2: string) => (p: Pen) => {
  p.poly([[60, 40], [940, 40], [940, 380], [60, 380]], "#f4e6c4", 12);
  p.ell(60, 210, 30, 175, "#e0cfa4", 10); p.ell(940, 210, 30, 175, "#e0cfa4", 10);
  label(p, text1, 500, 150, 100, "#3a2410"); label(p, text2, 500, 285, 120, "#3a2410");
};
/** the problem: a brown cloud with sleepy eyes and stink lines */
const problem = (p: Pen) => {
  const blobs: [number, number, number][] = [[140, 200, 90], [250, 150, 110], [360, 200, 95], [200, 260, 85], [310, 265, 90]];
  for (const [x, y, r] of blobs) p.ell(x, y, r, r * 0.85, "#8a6a3a", 12);
  for (const [x, y, r] of blobs) p.ell(x, y, r - 10, r * 0.85 - 10, "#9a7a44", 0);
  for (const x of [210, 300]) { p.ell(x, 210, 28, 20, "#fff4d8", 7); p.ell(x, 215, 26, 10, "#9a7a44", 0); p.stroke([[x - 28, 210], [x + 28, 210]], 7); }
  p.arc(255, 270, 40, 14, 200, 340, 9);
};
const yearCard = (y: number) => (p: Pen) => { p.poly([[20, 20], [280, 20], [280, 150], [20, 150]], "#fbf6ea", 10); label(p, String(y), 150, 90, 84); };
const splat = (p: Pen) => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, r = i % 2 ? 210 : 120 + 40 * Math.sin(i * 3.1); pts.push([250 + r * Math.cos(a), 250 + r * Math.sin(a)]); }
  p.poly(pts, "#8a6a3a", 12);
  for (let i = 0; i < 6; i++) { const a = i * 1.1; p.ell(250 + 230 * Math.cos(a), 250 + 230 * Math.sin(a), 18, 16, "#8a6a3a", 7); }
};
/** a wooden clothes peg */
const peg = (p: Pen) => {
  p.poly([[40, 70], [260, 50], [262, 80], [42, 96]], "#d8b47a", 8);
  p.poly([[40, 110], [262, 124], [258, 154], [38, 134]], "#d8b47a", 8);
  p.ell(150, 96, 22, 22, "#9aa0a8", 7);
};
const hatFly = (p: Pen) => { p.poly([[40, 150], [160, 150], [150, 40], [50, 40]], "#2e2a36", 8); p.poly([[10, 150], [190, 150], [190, 170], [10, 170]], "#2e2a36", 8); p.poly([[50, 125], [150, 125], [152, 140], [48, 140]], "#c8323a", 0); };

// ---- layouts ----
/** a seated member on the Commons benches: side s (-1 left/government, +1 right), tier 0..2, z along the bench */
const benchAt = (s: number, tier: number, z: number): V3 => h(COMMONS, s * (2.4 + tier * 1.1 + 0.35), tier * 0.45 + 0.05, z);
const benches = (cam: CamInfo, out: Stage, t: number, sides: number[], expr: (k: number) => Expr, skip: (s: number, tier: number, z: number) => boolean = () => false) => {
  let k = 0;
  for (const s of sides) for (let tier = 0; tier < 3; tier++) for (let z = -5.6; z <= 5.6; z += 1.4, k++) {
    if (skip(s, tier, z)) continue;
    put(cam, out, t, { i: 200 + k, o: POL[k % POL.length], key: `pol${k % POL.length}`, at: benchAt(s, tier, z + 0.25 * (tier % 2)), blob: false, fo: sit(expr(k), 2 * Math.sin(t * 2 + k)) });
  }
};
const ROW = (i: number): V3 => [-2.2 + i * 1.1, 0, (i % 2) * 0.35];

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const R = (x: number, y: number, z: number) => h(RIVER, x, y, z);
  const C = (x: number, y: number, z: number) => h(COMMONS, x, y, z);
  const U = (x: number, y: number, z: number) => h(TUNNEL, x, y, z);
  const st = (k: number, at: V3, w = 0.9, speed = 0.5) => { // a stink plume rising and fading through its loop
    const u = (t * speed + hh(k, 41)) % 1, ph = Math.floor(t * 6 + k) % 4;
    card(out, `stink${ph}`, 200, 300, stink(ph), [at[0], at[1] + 1.4 * u, at[2]], w * (0.7 + 0.5 * u), w * 1.5 * (0.7 + 0.5 * u), { soft: true });
  };
  switch (id) {
    case 1: {
      const [wx, wy] = WINDOW;
      P({ i: 1, o: POL[0], key: "pol0", at: R(wx, wy - 1.8, PARL_Z - 0.09), blob: false, fo: stand(ex(t, [0, "pained"], [4.3, "nervous"], [T_CURT, "shock"]), { tilt: shake(t, 1, 2) }) });
      for (let k = 0; k < 4; k++) P({ i: 10 + k, o: POL[(k + 1) % 6], key: `pol${(k + 1) % 6}`, at: R(-9 + k * 5.5, TERRACE_Y, 14.2 + (k % 2)), fo: stand(k % 2 ? "pained" : "sad") });
      for (let k = 0; k < 14; k++) st(k, R(-30 + 5 * k, 0, -8 + 14 * hh(k, 5)), 1.6, 0.35);
      for (let k = 0; k < 4; k++) st(30 + k, R(wx - 5 + 3 * k, 0.2, 8 + 2 * hh(k, 6)), 1.0, 0.5);
      break;
    }
    case 2: {
      const hot = t >= T_HEAT;
      OUTFALLS.forEach((x, k) => { const ph = Math.floor(t * 12 + k) % 4; card(out, `gush${ph}`, 300, 300, gush(ph), R(x, 0.0, SOUTH_Z + 1.05), 1.4, 1.4, { yaw: 0 }); });
      for (let k = 0; k < (hot ? 22 : 10); k++) st(k, R(-16 + 3.2 * k * (hot ? 0.5 : 1), WATER_Y, -10.8 + 1.4 * hh(k, 5)), hot ? 1.3 : 1.0, hot ? 0.7 : 0.45);
      if (hot) for (let k = 0; k < 8; k++) { const ph = Math.floor(t * 8 + k) % 4; card(out, `heat${ph}`, 320, 320, heat(ph), R(-28 + 7 * k, 2.6, -2 + 3 * hh(k, 9)), 4, 4, { soft: true }); }
      break;
    }
    case 3: {
      P({ i: 20, o: NEWSBOY, key: "newsboy", at: [NEWS[0], 0.5, NEWS[2]], blob: false, fo: stand(ex(t, [0, "grin"], [12.5, "laugh"], [T_NAME, "proud"]), { prop: "paperUp" }) });
      if (t >= T_NAME - 0.05) { const k = pop(t, T_NAME - 0.05); card(out, "paper", 800, 540, paper, [NEWS[0] - 0.35, 2.95, NEWS[2] - 0.3], 2.2 * k, 1.48 * k); }
      for (let k = 0; k < 5; k++) {
        const x = [-4, 9, -9, 14, 1][k] + (k % 2 ? -1 : 1) * 0.8 * (t - 11.5), z = [-3.4, 2.6, 1.8, -2.8, 3.4][k];
        P({ i: 21 + k, o: FOLK[k], key: `folk${k}`, at: [x, 0, z], fo: stroll(t, 21 + k, (["pained", "sad", "pained", "nervous", "pained"] as Expr[])[k]) });
      }
      for (let k = 0; k < 6; k++) st(50 + k, [-6 + 4 * k, 0.4, -3 + 6 * hh(k, 7)], 0.9, 0.4);
      break;
    }
    case 4: {
      benches(cam, out, t, [-1, 1], (k) => (t > T_NOWORK ? (k % 2 ? "shock" : "pained") : (["sad", "pained", "nervous"] as Expr[])[k % 3]), (sd, tier, z) => sd < 0 && tier === 2 && Math.abs(z + 2.8) < 0.8);
      const soaker = C(-5.15, 0.95, -2.8);
      P({ i: 40, o: POL[3], key: "pol3", at: soaker, blob: false, fo: stand(ex(t, [0, "stern"], [T_SOAK, "proud"], [T_NOWORK, "shock"]), { tilt: t > T_NOWORK ? shake(t, 4, 3) : 0 }) });
      card(out, "bucket", 260, 260, bucket, [soaker[0] + 0.15, soaker[1] + 1.1, soaker[2] - 0.45], 0.55, 0.55, { rot: t > T_SOAK ? -0.7 : 0 });
      if (t > T_SOAK && t < T_SOAK + 0.8) { const u = q((t - T_SOAK) / 0.8, 30); card(out, `splash${u}`, 800, 800, (p) => fxSplash(p, u), C(-6.6, 3.4, -2.6), 1.6, 1.6, { soft: true, rot: -1.2 }); }
      if (t > T_NOWORK - 0.1) for (let k = 0; k < 10; k++) st(60 + k, C(-6.4, 3.2 + 0.4 * (k % 3), -6 + 1.3 * k), 1.0, 0.6);
      break;
    }
    case 5: {
      benches(cam, out, t, [-1, 1], (k) => (t > T_MOVE + 0.4 ? (k % 3 ? "grin" : "shock") : "sad"), (sd, tier, z) => sd < 0 && tier === 0 && Math.abs(z + 1.0) < 0.8);
      P({ i: 41, o: POL[4], key: "pol4", at: C(-2.85, 0.05, -1.0), blob: false, fo: stand(ex(t, [0, "nervous"], [T_MOVE, "proud"]), { prop: "point" }) });
      if (t >= T_MOVE + 0.1) { const k = pop(t, T_MOVE + 0.1); card(out, "sign", 680, 420, sign, C(-3.35, 2.45, -1.15), 1.1 * k, 0.68 * k, { rot: 0.05 }); }
      for (let k = 0; k < 4; k++) st(70 + k, C(-6.4, 3.4 + 0.3 * k, -4 + 2 * k), 1.0, 0.5);
      break;
    }
    case 6: {
      const doc = R(-6.4, TERRACE_Y, 13.3);
      P({ i: 50, o: DOCTOR, key: "doctor", at: doc, fo: stand(ex(t, [0, "stern"], [T_SMELLS, "proud"], [T_CHOL, "shock"]), { prop: t > 23.8 ? "point" : null }) });
      const u = smooth((t - T_WORSE) / 3.4), big = 1 + 0.35 * smooth((t - T_CHOL) / 0.3);
      card(out, `miasma${t > T_CHOL - 0.1 ? 1 : 0}`, 600, 420, miasma(t > T_CHOL - 0.1 ? 1 : 0), R(-11.5 + 3.8 * u, 4.5 + 0.15 * Math.sin(t * 2), 13.0 + 0.3 * u), 2.6 * big, 1.82 * big, { soft: false });
      for (let k = 0; k < 2; k++) P({ i: 51 + k, o: FOLK[k + 1], key: `folk${k + 1}`, at: R(-2.6 + 1.4 * k + (t > T_CHOL ? (t - T_CHOL) * 2.5 : 0), TERRACE_Y, 15.2 + 0.6 * k), fo: t > T_CHOL ? stroll(t, 51 + k, "shock", 2.6) : stand("nervous") });
      for (let k = 0; k < 6; k++) st(80 + k, R(-14 + 3 * k, 0, 8 + 2 * hh(k, 4)), 1.1, 0.5);
      break;
    }
    case 7: {
      for (let k = 0; k < 6; k++) {
        const at = R(-3.2 + 1.35 * k, TERRACE_Y, 14.4 + 0.9 * (k % 2));
        P({ i: 60 + k, o: POL[k], key: `pol${k}`, at, fo: stand(ex(t, [0, "nervous"], [T_TERR + 0.1 * k, "shock"]), { tilt: shake(t, k, t > T_TERR ? 4 : 1.5) }) });
      }
      for (let k = 0; k < 10; k++) st(90 + k, R(-4 + 1.4 * k, 0, 8.5 + 2 * hh(k, 8)), 1.0, 0.55);
      if (t > T_RIVER) for (let k = 0; k < 6; k++) st(110 + k, R(-1 + 1.2 * k, 0.2, 6.5 + hh(k, 9)), 1.3, 0.8);
      break;
    }
    case 8: {
      benches(cam, out, t, [-1, 1], (k) => (t > T_LAW ? (k % 2 ? "grin" : "laugh") : (["neutral", "sad", "stern"] as Expr[])[k % 3]));
      const mp = C(0.0, 0.05, -1.0);
      P({ i: 42, o: POL[2], key: "pol2", at: mp, blob: false, fo: stand(ex(t, [0, "stern"], [T_PLAN, "proud"], [T_LAW, "grin"]), { prop: "paperUp" }) });
      if (t >= T_PLAN) {
        const k = pop(t, T_PLAN); card(out, "plan", 600, 430, plan, C(0.3, 2.85, -1.2), 1.0 * k, 0.72 * k, { rot: -0.06 });
        if (t < T_PLAN + 0.7) { const v = q((t - T_PLAN) / 0.7, 30); card(out, `puff${v}`, 300, 300, (p) => fxPuff(p, v), C(0.3, 2.8, -1.35), 1.6, 1.6, { soft: true }); }
      }
      if (t >= T_LAW) { const k = pop(t, T_LAW); card(out, "law", 500, 260, stampLaw, C(0.35, 2.82, -1.3), 0.8 * k, 0.42 * k, { rot: -0.25 }); }
      if (t >= T_DAYS) { const k = pop(t, T_DAYS); card(out, "cal", 400, 440, calendar, C(-0.32, 2.25, -1.4), 0.5 * k, 0.55 * k, { rot: 0.08 }); }
      break;
    }
    case 9: case 10: {
      for (let k = 0; k < 7; k++) {
        const x = -44 + 6 * k, z = k % 2 ? 1.05 : -1.05;
        P({ i: 70 + k, o: WORKERS[k % 3], key: `work${k % 3}`, at: U(x, 0, z), fo: stand(k % 2 ? "grin" : "stern", { prop: ["hammer", q(((t * 1.6 + hh(k, 3)) % 1), 12)] }) });
      }
      const baz = U(2.0, 0, -0.55);
      const e = id === 9 ? ex(t, [0, "stern"], [38.3, "proud"]) : ex(t, [0, "stern"], [T_TWICE, "grin"], [T_CASE, "smile"]);
      P({ i: 79, o: BAZ, key: "baz", at: baz, fo: stand(e, { prop: id === 9 ? "point" : null }) });
      if (id === 9) {
        const u0 = q(clamp01((t - 39.0) / 1.6), 20), u1 = q(clamp01((t - T_ELEVEN) / 1.8), 23);
        card(out, `map${u0}_${u1}`, 800, 600, sewerMap(u0, u1), U(3.3, 1.75, 0.75), 1.7, 1.27, { yaw: -Math.PI / 2 + 0.35 });
      } else {
        const big = t >= T_TWICE;
        const k = big ? pop(t, T_TWICE) : 1;
        card(out, `bp${big ? 1 : 0}`, 600, 480, blueprint(big), U(3.2, 1.65, 0.7), 1.5 * k, 1.2 * k, { yaw: -Math.PI / 2 + 0.35 });
      }
      break;
    }
    case 11: {
      const doc: V3 = [PUMP[0] + 1.45, 0, PUMP[2] + 0.7];
      P({ i: 50, o: DOCTOR, key: "doctor", at: doc, fo: stand(ex(t, [0, "proud"], [T_WRONG, "shock"], [T_WATER, "nervous"]), { prop: t < T_WRONG ? "point" : null }) });
      P({ i: 55, o: FOLK[1], key: "folk1", at: [PUMP[0] - 0.95, 0, PUMP[2] + 0.35], fo: stand(ex(t, [0, "neutral"], [T_WATER, "shock"]), { prop: "basket" }) });
      const cl: V3 = [PUMP[0] + 1.35, 3.35, PUMP[2] + 0.8];
      card(out, "miasma0", 600, 420, miasma(0), cl, 2.2, 1.54);
      if (t >= T_WRONG) { const k = pop(t, T_WRONG); card(out, "redX", 400, 400, redX, [cl[0], cl[1], cl[2] - 0.3], 1.7 * k, 1.7 * k); }
      if (t >= T_WATER - 0.05) { const k = pop(t, T_WATER - 0.05); card(out, "drop", 400, 420, drop, [PUMP[0] + 0.45, 1.35, PUMP[2] - 0.2], 0.7 * k, 0.74 * k); }
      for (let k = 0; k < 4; k++) P({ i: 56 + k, o: FOLK[(k + 2) % 6], key: `folk${(k + 2) % 6}`, at: [-6 + 3.5 * k, 0, 2.5 - 1.4 * (k % 2)], fo: stroll(t, 56 + k, "neutral", 1.2) });
      break;
    }
    case 12: {
      for (let k = 0; k < 9; k++) {
        const cx = -12 + 8 * smooth((t - 54.57) / 4.67), x = cx - 4.2 + 1.05 * k + 0.4 * (t - 54.6), z = 13.4 + 1.2 * hh(k, 5);
        const o = k % 3 === 0 ? POL[k % 6] : FOLK[k % 6], key = k % 3 === 0 ? `pol${k % 6}` : `folk${k % 6}`;
        P({ i: 90 + k, o, key, at: R(x, TERRACE_Y, z), fo: t > T_STOP ? stand(k % 2 ? "laugh" : "grin") : stroll(t, 90 + k, k % 2 ? "smile" : "grin", 1.2) });
      }
      if (t >= T_STOP) {
        const v = clamp01((t - T_STOP) / 0.6);
        if (v < 1) card(out, `burst${q(v, 30)}`, 500, 500, (p) => fxBurst(p, q(v, 30), "#ffe27a"), R(-6, 4.2, 14.5), 4, 4);
        for (let k = 0; k < 5; k++) { const u = clamp01((t - T_STOP) / 1.0); card(out, "hat", 200, 180, hatFly, R(-12 + 2.6 * k, TERRACE_Y + 2.2 + 2.8 * Math.sin(u * 2.2), 14.4), 0.42, 0.38, { rot: u * 6 + k }); }
      }
      break;
    }
    case 13: {
      P({ i: 160, o: POL[2], key: "pol2", at: [0, 0, 0], fo: stand(ex(t, [0, "neutral"], [T_FOCUS + 0.5, "proud"])) });
      if (t >= T_FOCUS) { const k = pop(t, T_FOCUS); card(out, "scroll", 1000, 420, scroll("FOCUSING", "EVENT"), [0, 2.78, 0], 1.6 * k, 0.67 * k); }
      break;
    }
    case 14: {
      const hit = t >= T_FACE;
      for (let i = 0; i < 5; i++) {
        const at = ROW(i);
        const e: Expr = i === 2 ? ex(t, [0, "whistle"], [T_HITS, "nervous"], [T_FACE, "pained"]) : hit ? "shock" : (["whistle", "neutral", "", "smile", "whistle"] as Expr[])[i] || "neutral";
        P({ i: 170 + i, o: POL[i], key: `pol${i}`, at, fo: stand(e, { tilt: i === 2 && hit ? -8 : 0 }) });
      }
      // the problem drifts in over the years, then hits the one in the middle
      const face: V3 = [0, 1.45, -0.35];
      let pos: V3;
      if (t < T_HITS) { const u = smooth((t - 63.0) / (T_HITS - 63.0)); pos = [-1.3 + 0.5 * u, 3.2 + 0.2 * Math.sin(t * 2), 0.6]; }
      else { const u = smooth((t - T_HITS) / (T_FACE - T_HITS)) ** 2; pos = [-0.8 + (face[0] + 0.8) * u, 3.2 + (face[1] - 3.2) * u, 0.6 + (face[2] - 0.6) * u]; }
      if (!hit) card(out, "problem", 500, 340, problem, pos, 1.9, 1.29);
      if (t < T_HITS) { const yr = 1850 + Math.min(8, Math.floor((t - 63.0) / ((T_HITS - 63.0) / 9))); card(out, `yr${yr}`, 300, 170, yearCard(yr), [pos[0], pos[1] + 1.05, pos[2]], 0.7, 0.4); }
      if (hit && t < T_FACE + 0.9) { const k = pop(t, T_FACE); card(out, "splat", 500, 500, splat, [face[0], face[1], face[2] - 0.1], 1.1 * k, 1.1 * k); }
      if (hit) for (let k = 0; k < 3; k++) st(130 + k, [-0.4 + 0.4 * k, 1.9, -0.2], 0.5, 0.8);
      break;
    }
    case 15: {
      benches(cam, out, t, [-1], (k) => (["pained", "sad", "nervous"] as Expr[])[k % 3], (sd, tier, z) => tier === 0 && Math.abs(z + 0.8) < 1.0);
      const mp = C(-1.0, 0.05, -0.8);
      P({ i: 43, o: POL[0], key: "pol0", at: mp, blob: false, fo: stand(ex(t, [0, "sad"], [T_NOSE, "pained"]), { tilt: t > T_NOSE ? shake(t, 3, 2) : 0 }) });
      card(out, "peg", 300, 200, peg, [mp[0] + 0.03, mp[1] + 1.49, mp[2] - 0.28], 0.27, 0.18, { rot: -0.25 });
      for (let k = 0; k < 4; k++) st(140 + k, C(-2.2 + 0.9 * k, 1.2, 0.2), 0.7, 0.6);
      break;
    }
  }
  void bodySide; void LIGHTS; void CARD_K; void fxStars; void fxNote; void fxDrum;
  void T_SEWAGE; void T_LONDON; void T_TUN; void T_TWIST; void T_IGNORE; void TERRACE_Y;
  return out;
};
export { FPS };
