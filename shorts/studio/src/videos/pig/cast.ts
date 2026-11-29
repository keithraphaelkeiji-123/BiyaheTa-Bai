// "The Pig War" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxPuff, fxBurst, fxStars, fxNote, fxDrum, fxSplash, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, SHOTS, V3, clamp01, smooth, h, HALL, EXPL, PIGP, CUT, USC, UKC, GRAVE, BEACH_Z,
  T_PIG1, T_CLAIMED, T_AMERICA, T_CANADA, T_PIG2, T_POTATO, T_SHOT, T_TEN, T_HUNDRED, T_ARREST, T_ARMY, T_SOLDIERS,
  T_STARING, T_DEADPIG, T_REFUSED, T_SQUABBLE, T_FIRED, T_CAMPED, T_TWELVE, T_DECIDE, T_GAVE, T_SPIRAL, T_FORCE, T_TINY, T_HUGE,
  T_CASUALTY, T_PIG4,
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
const CUTLAR: Outfit = { jacket: "#b8503a", pants: "#4a5a7a", boots: "#3a2a20", hat: "cap", cap: "#7a6a4a", moustache: "#6a4022", skin: SK[1] };
const CUTLAR_G: Outfit = { ...CUTLAR, rifle: true };
const GRIFFIN: Outfit = { jacket: "#2a2a32", pants: "#4a4a52", boots: "#121014", hat: "tophat", moustache: "#c8c8c8", buttons: "#c8c8c8", skin: SK[0], build: "stout" };
const US: Outfit[] = [
  { jacket: "#2a3a6a", pants: "#7a9ac0", boots: "#1f1a20", hat: "cap", cap: "#22305a", belt: "#e8e2d4", rifle: true, skin: SK[0], moustache: "#4a3020" },
  { jacket: "#2a3a6a", pants: "#7a9ac0", boots: "#1f1a20", hat: "cap", cap: "#22305a", belt: "#e8e2d4", rifle: true, skin: SK[2] },
  { jacket: "#2a3a6a", pants: "#7a9ac0", boots: "#1f1a20", hat: "cap", cap: "#22305a", belt: "#e8e2d4", rifle: true, skin: SK[3], build: "stout" },
];
const UK: Outfit[] = [
  { jacket: "#c8323a", pants: "#2a2a32", boots: "#1f1a20", hat: "shako", belt: "#f0ece0", rifle: true, skin: SK[0], moustache: "#8a5a30" },
  { jacket: "#c8323a", pants: "#2a2a32", boots: "#1f1a20", hat: "shako", belt: "#f0ece0", rifle: true, skin: SK[1] },
  { jacket: "#c8323a", pants: "#2a2a32", boots: "#1f1a20", hat: "shako", belt: "#f0ece0", rifle: true, skin: SK[2], build: "stout" },
];
const ADMIRAL: Outfit = { jacket: "#1e2440", pants: "#f0ece0", boots: "#121014", hat: "hair", hair: "#d8d8d8", moustache: "#d8d8d8", buttons: "#e8c45a", sash: "#e8c45a", sword: true, skin: SK[0], build: "stout" };
const KAISER: Outfit = { jacket: "#2a3446", pants: "#1e1e24", boots: "#121014", hat: "shako_tall", moustache: "#f4f4f4", buttons: "#e8c45a", sash: "#e89a3a", sword: true, skin: SK[0], build: "stout" };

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
/** the pig, 400 x 300 canvas, side view facing right. mode: walk | eat | dead (on its back, X eyes, cartoon) | happy */
const pig = (mode: "walk" | "eat" | "dead" | "happy", k = 0) => (p: Pen) => {
  const g = p.g, PINK = "#f4a8b4", DEEP = "#e8889a";
  g.save();
  if (mode === "dead") { g.translate(200, 170); g.rotate(Math.PI); g.translate(-200, -150); }
  const lift = mode === "walk" ? (k % 2 ? 6 : 0) : 0;
  for (const [x, dx] of [[130, -4], [170, 4], [250, -4], [290, 4]] as const) p.poly([[x - 14, 200], [x + 14, 200], [x + 14 + (mode === "walk" ? dx : 0), 262 - (x % 80 ? lift : 0)], [x - 14 + (mode === "walk" ? dx : 0), 262 - (x % 80 ? lift : 0)]], DEEP, 8);
  p.ell(205, 170, 125, 78, PINK, 10);
  g.lineWidth = 7; g.strokeStyle = INKC; g.beginPath(); g.arc(70, 150, 18, 0.3, 5.2); g.stroke();
  const hy = mode === "eat" ? 182 : 140;
  p.ell(305, hy, 62, 56, PINK, 10);
  p.poly([[270, hy - 46], [290, hy - 86], [312, hy - 44]], DEEP, 8);
  p.ell(356, hy + 10, 28, 22, DEEP, 8); p.dot(348, hy + 8, 5); p.dot(364, hy + 8, 5);
  if (mode === "dead") { p.stroke([[300, hy - 22], [320, hy - 4]], 7); p.stroke([[320, hy - 22], [300, hy - 4]], 7); p.line([[340, hy + 36], [350, hy + 54]], "#f4a8b4", 12); }
  else if (mode === "happy") { p.arc(312, hy - 10, 10, 8, 200, 340, 7); p.arc(330, hy + 30, 14, 8, 20, 160, 6); }
  else p.dot(314, hy - 12, 8);
  if (mode === "eat") { p.ell(386, hy + 30, 26, 20, "#b8864a", 7); p.dot(380, hy + 26, 4, "#7a5a30"); }
  g.restore();
};
/** the strait: the mainland AMERICA (right), Vancouver Island CANADA side (left), the little island in between; f = flags shown */
const mapCard = (flags: boolean, names: number, owner: "" | "us") => (p: Pen) => {
  const g = p.g;
  p.poly([[20, 20], [780, 20], [780, 580], [20, 580]], "#5aa0d0", 12);
  g.fillStyle = "rgba(255,255,255,0.25)"; for (let i = 0; i < 30; i++) g.fillRect(40 + (i * 97) % 700, 60 + (i * 53) % 480, 40, 3);
  p.poly([[20, 20], [230, 20], [260, 160], [210, 330], [250, 470], [180, 580], [20, 580]], "#8ac06a", 10);
  p.poly([[560, 20], [780, 20], [780, 580], [600, 580], [530, 430], [580, 300], [540, 160]], "#8ac06a", 10);
  p.poly([[360, 250], [430, 230], [470, 290], [440, 360], [370, 350], [340, 300]], owner === "us" ? "#9ab8e8" : "#c8d88a", 10);
  if (names > 0) label(p, "AMERICA", 670, 300, 40);
  if (names > 1) label(p, "CANADA", 110, 300, 40);
  if (flags) {
    for (const [x, c] of [[385, "#2a3a7a"], [440, "#c8323a"]] as const) { p.stroke([[x, 300], [x, 200]], 7); p.poly([[x, 200], [x + 52, 212], [x, 236]], c, 6); }
    if (owner !== "us") label(p, "?", 405, 160, 80, "#ffe27a");
  }
  if (owner === "us") { const g2 = p.g; g2.save(); g2.translate(405, 140); g2.rotate(-0.15); g2.strokeStyle = "#2a3a7a"; g2.lineWidth = 12; g2.strokeRect(-110, -48, 220, 96); label(p, "USA", 0, 4, 70, "#2a3a7a"); g2.restore(); }
};
const wordBurst = (text: string, fill: string, px = 120) => (p: Pen) => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, r = i % 2 ? 190 : 140 + 20 * Math.sin(i * 2.7); pts.push([250 + r * 1.2 * Math.cos(a), 200 + r * 0.95 * Math.sin(a)]); }
  p.poly(pts, fill, 12); label(p, text, 250, 205, px);
};
const bill = (amount: string) => (p: Pen) => {
  p.poly([[20, 30], [480, 30], [480, 250], [20, 250]], "#b8d8a0", 12);
  p.poly([[50, 60], [450, 60], [450, 220], [50, 220]], null, 6);
  p.ell(250, 140, 60, 60, "#d8ecc8", 7); label(p, amount, 250, 145, 92, "#2a5a2a");
};
const cuffs = (p: Pen) => {
  const g = p.g; g.lineWidth = 26; g.strokeStyle = "#9aa4b4";
  for (const x of [120, 380]) { g.beginPath(); g.arc(x, 180, 80, 0, 7); g.stroke(); }
  g.lineWidth = 12; for (const x of [215, 250, 285]) { g.beginPath(); g.ellipse(x, 160, 22, 14, 0, 0, 7); g.stroke(); }
  label(p, "ARREST!", 250, 52, 70, "#c8323a");
};
const scroll = (text1: string, text2: string) => (p: Pen) => {
  p.poly([[60, 40], [940, 40], [940, 380], [60, 380]], "#f4e6c4", 12);
  p.ell(60, 210, 30, 175, "#e0cfa4", 10); p.ell(940, 210, 30, 175, "#e0cfa4", 10);
  label(p, text1, 500, 150, 100, "#3a2410"); label(p, text2, 500, 285, 110, "#3a2410");
};
const calendar = (top: string, big: string, bot: string) => (p: Pen) => {
  p.poly([[30, 40], [370, 40], [370, 400], [30, 400]], "#fbf6ea", 12);
  p.poly([[30, 40], [370, 40], [370, 130], [30, 130]], "#c8323a", 12);
  for (const x of [100, 300]) p.ell(x, 40, 18, 30, "#7a7a7a", 8);
  label(p, top, 200, 90, 50, "#ffffff"); label(p, big, 200, 245, 170); label(p, bot, 200, 355, 60);
};
const noX = (p: Pen) => { p.line([[40, 40], [360, 360]], "#d42f2f", 56); p.line([[360, 40], [40, 360]], "#d42f2f", 56); };
const cannonIcon = (p: Pen) => { p.poly([[40, 130], [300, 90], [320, 160], [50, 190]], "#3a3a40", 10); p.ell(150, 210, 60, 60, "#8a5a32", 10); p.ell(150, 210, 14, 14, "#3a3a40", 6); };
/** the escalation ladder icons, 300 x 300: 0 pebble, 1 stick, 2 musket, 3 cannon, 4 warship */
const weapon = (k: number) => (p: Pen) => {
  if (k === 0) p.poly([[90, 200], [120, 150], [190, 140], [220, 190], [170, 230]], "#9a9a98", 10);
  else if (k === 1) p.line([[60, 250], [240, 60]], "#8a5a32", 26);
  else if (k === 2) { p.line([[40, 220], [270, 90]], "#6a4426", 22); p.line([[150, 160], [280, 86]], "#3a3a40", 12); }
  else if (k === 3) cannonIcon(p);
  else { p.poly([[30, 190], [280, 190], [250, 250], [60, 250]], "#26262c", 10); p.stroke([[150, 190], [150, 40]], 9); p.poly([[155, 50], [250, 120], [155, 170]], "#f4efe0", 8); p.poly([[145, 60], [70, 130], [145, 170]], "#f4efe0", 8); }
};
const grave = (p: Pen) => {
  p.poly([[60, 420], [60, 140], [100, 70], [200, 40], [300, 70], [340, 140], [340, 420]], "#b8b4ac", 12);
  label(p, "HERE LIES", 200, 160, 40); label(p, "THE PIG", 200, 215, 52); label(p, "1859", 200, 290, 58);
  for (const [x, c] of [[70, "#e8505a"], [120, "#ffe27a"], [290, "#e8505a"], [335, "#d0a0ff"]] as const) { p.stroke([[x, 460], [x + 4, 410]], 6, "#3a7a3a"); p.ell(x + 4, 404, 16, 14, c, 6); }
};

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const Ha = (x: number, y: number, z: number) => h(HALL, x, y, z);
  const Ex = (x: number, y: number, z: number) => h(EXPL, x, y, z);
  /** the pig as a yaw-free camera-facing card standing on the ground at `at` */
  const pigAt = (at: V3, mode: "walk" | "eat" | "dead" | "happy", sc = 1, ph = 0) => {
    card(out, `pig_${mode}${ph}`, 400, 300, pig(mode, ph), [at[0], at[1] + (mode === "dead" ? 0.26 : 0.34) * sc, at[2]], 0.9 * sc, 0.68 * sc);
    blob(out, at[0], at[1], at[2], 0.9 * sc);
  };
  const camps = (base: number, e: Expr, n = 4) => {
    for (let k = 0; k < n; k++) {
      P({ i: base + k, o: US[k % 3], key: `us${k % 3}`, at: [USC[0] - 2 + 1.6 * k, 0, USC[2] + 0.5 * (k % 2)], fo: stand(e) });
      P({ i: base + 10 + k, o: UK[k % 3], key: `uk${k % 3}`, at: [UKC[0] + 2 - 1.6 * k, 0, UKC[2] + 0.5 * (k % 2)], fo: stand(e) });
    }
  };
  switch (id) {
    case 1: {
      pigAt(PIGP, t < T_PIG1 - 0.1 ? "eat" : "happy");
      camps(300, "stern");
      if (t >= T_PIG1) { const k = pop(t, T_PIG1); card(out, "q1", 300, 300, (p) => { label(p, "?", 150, 150, 230, INKC); label(p, "?", 146, 144, 210, "#ffe27a"); }, [PIGP[0] - 0.05, 1.05, PIGP[2] - 0.1], 0.35 * k, 0.35 * k); }
      break;
    }
    case 2: {
      const f = t >= T_CLAIMED, n = t >= T_CANADA ? 2 : t >= T_AMERICA ? 1 : 0;
      card(out, `map${f ? 1 : 0}${n}`, 800, 600, mapCard(f, n, ""), [0, 7.4, 36], 6.0, 4.5);
      if (t >= T_CLAIMED && t < T_CLAIMED + 0.5) { const v = q((t - T_CLAIMED) / 0.5, 30); card(out, `burst${v}`, 500, 500, (p) => fxBurst(p, v, "#fff3b0"), [0, 7.6, 35.8], 2.2, 2.2); }
      break;
    }
    case 3: {
      const e = ex(t, [0, "whistle"], [T_PIG2, "shock"], [T_POTATO, "stern"]);
      P({ i: 1, o: CUTLAR, key: "cutlar", at: CUT, fo: stand(e, { prop: t < T_PIG2 ? ["pick", q((t * 1.4) % 1, 12)] : "point", tilt: t > T_POTATO ? shake(t, 1, 3) : 0 }) });
      const ph = Math.floor(t * 4) % 2;
      pigAt([PIGP[0] - 0.3 + 0.08 * Math.sin(t), 0, PIGP[2]], "eat", 1, ph);
      if (t >= T_POTATO) { const k = pop(t, T_POTATO); card(out, "angry", 500, 400, wordBurst("MY POTATOES!", "#ffe27a", 62), [CUT[0] + 0.1, 2.35, CUT[2] - 0.2], 0.85 * k, 0.68 * k, { rot: 0.08 }); }
      break;
    }
    case 4: {
      const dead = t >= T_SHOT + 0.08;
      P({ i: 1, o: CUTLAR_G, key: "cutlarG", at: CUT, fo: stand(ex(t, [0, "stern"], [T_SHOT + 0.4, "nervous"], [T_TEN, "smile"]), { prop: t >= T_TEN - 0.2 ? "paperUp" : null }) });
      pigAt([PIGP[0] - 0.3, 0, PIGP[2]], dead ? "dead" : "eat");
      if (t >= T_SHOT && t < T_SHOT + 0.6) { const v = q((t - T_SHOT) / 0.6, 30); card(out, `puff${v}`, 300, 300, (p) => fxPuff(p, v), [CUT[0] - 0.5, 1.35, CUT[2] - 0.2], 1.1, 1.1, { soft: true }); }
      if (t >= T_SHOT && t < T_SHOT + 0.9) { const k = pop(t, T_SHOT); card(out, "bang", 500, 400, wordBurst("BANG!", "#ffe27a"), [CUT[0] - 0.1, 2.3, CUT[2] - 0.3], 0.8 * k, 0.64 * k, { rot: -0.1 }); }
      if (t >= T_TEN) { const k = pop(t, T_TEN); card(out, "bill10", 500, 280, bill("$10"), [CUT[0] + 0.05, 2.2, CUT[2] - 0.3], 0.7 * k, 0.39 * k, { rot: 0.06 }); }
      break;
    }
    case 5: {
      const gr: V3 = [-1.3, 0, 0.9];
      P({ i: 1, o: CUTLAR, key: "cutlar", at: CUT, fo: stand(ex(t, [0, "smile"], [T_HUNDRED, "shock"], [T_ARREST, "nervous"]), { tilt: t > T_ARREST ? shake(t, 1, 2) : 0 }) });
      P({ i: 2, o: GRIFFIN, key: "griffin", at: gr, fo: stand(ex(t, [0, "stern"], [T_HUNDRED, "proud"]), { prop: t > T_ARREST - 0.2 ? "point" : "paperUp" }) });
      pigAt([PIGP[0] - 0.3, 0, PIGP[2] + 0.9], "dead");
      if (t >= T_HUNDRED && t < T_ARREST - 0.1) { const k = pop(t, T_HUNDRED); card(out, "bill100", 500, 280, bill("$100"), [gr[0] - 0.05, 2.25, gr[2] - 0.3], 0.8 * k, 0.45 * k, { rot: -0.06 }); }
      if (t >= T_ARREST - 0.1) { const k = pop(t, T_ARREST - 0.1); card(out, "cuffs", 500, 300, cuffs, [0, 2.3, 0.6], 0.9 * k, 0.54 * k); }
      break;
    }
    case 6: {
      const u = smooth((t - 22.0) / 1.7);
      for (let k = 0; k < 5; k++) {
        const at: V3 = [10.5 - (6.6 - 0.25 * k) * u + 0.0, 0, -0.6 + 0.9 * k];
        P({ i: 20 + k, o: US[k % 3], key: `us${k % 3}`, at, fo: u < 1 ? { mode: "march", phase: q((t * 1.8 + 0.2 * k) % 1, 24), lift: 40, expr: "stern" } : stand(t > T_ARMY ? "proud" : "stern") });
      }
      P({ i: 1, o: CUTLAR, key: "cutlar", at: [1.2, 0, 1.2], fo: stand(ex(t, [0, "nervous"], [T_ARMY, "grin"])) });
      break;
    }
    case 7: break;
    case 8: {
      const u = smooth((t - (T_SOLDIERS - 1.4)) / 1.4);
      for (let k = 0; k < 6; k++) {
        const at: V3 = [USC[0] + 6 - (5.5 + 0.0 * k) * u + 0.6 * (k % 3), 0, USC[2] + 0.4 + 0.9 * Math.floor(k / 3) + 0.2 * (k % 2)];
        P({ i: 30 + k, o: US[k % 3], key: `us${k % 3}`, at, fo: u < 1 ? { mode: "march", phase: q((t * 1.8 + 0.2 * k) % 1, 24), lift: 40, expr: "stern" } : stand("proud") });
      }
      break;
    }
    case 9: {
      for (let k = 0; k < 4; k++) {
        P({ i: 40 + k, o: US[k % 3], key: `us${k % 3}`, at: [2.2 + 0.35 * k, 0, 0.6 + 1.5 * k], fo: stand(ex(t, [0, "stern"], [T_STARING + 0.1 * k, "dazed"], [T_DEADPIG, "shock"]), { tilt: shake(t, 40 + k, 1.2) }) });
        P({ i: 50 + k, o: UK[k % 3], key: `uk${k % 3}`, at: [-2.2 - 0.35 * k, 0, 0.6 + 1.5 * k], fo: stand(ex(t, [0, "stern"], [T_STARING + 0.1 * k, "dazed"], [T_DEADPIG, "shock"]), { tilt: shake(t, 50 + k, 1.2) }) });
      }
      pigAt([0, 0, 2.6], "dead");
      break;
    }
    case 10: {
      const adm: V3 = [0, 0, BEACH_Z + 0.6];
      P({ i: 60, o: ADMIRAL, key: "admiral", at: adm, fo: stand(ex(t, [0, "stern"], [T_REFUSED, "proud"], [T_SQUABBLE, "laugh"]), { prop: t < T_REFUSED ? "point" : null }) });
      for (let k = 0; k < 2; k++) P({ i: 61 + k, o: UK[k], key: `uk${k}`, at: [k ? -1.9 : 1.9, 0, BEACH_Z + 1.6], fo: stand(ex(t, [0, "stern"], [T_REFUSED + 0.3, "dazed"])) });
      if (t >= 35.3 && t < T_REFUSED + 1.2) { card(out, "cannonI", 340, 280, cannonIcon, [adm[0] - 0.05, 2.45, adm[2] - 0.2], 0.5, 0.41); if (t >= T_REFUSED) { const k = pop(t, T_REFUSED); card(out, "noX", 400, 400, noX, [adm[0] - 0.05, 2.45, adm[2] - 0.3], 0.55 * k, 0.55 * k); } }
      if (t >= T_SQUABBLE - 0.1) { const k = pop(t, T_SQUABBLE - 0.1); card(out, "squabble", 1000, 420, scroll("A SQUABBLE", "ABOUT A PIG"), [adm[0], 2.55, adm[2] - 0.3], 1.25 * k, 0.53 * k); }
      break;
    }
    case 11: {
      for (let k = 0; k < 4; k++) {
        P({ i: 70 + k, o: US[k % 3], key: `us${k % 3}`, at: [2.4 + 1.3 * k, 0.08, 3 + 1.2 * (k % 2)], blob: false, fo: sit(k % 2 ? "sleep" : "whistle", 2 * Math.sin(t * 2 + k)) });
        P({ i: 80 + k, o: UK[k % 3], key: `uk${k % 3}`, at: [-2.4 - 1.3 * k, 0.08, 3 + 1.2 * (k % 2)], blob: false, fo: sit(k % 2 ? "yawn" : "tired", 2 * Math.sin(t * 2 + k)) });
      }
      if (t >= T_FIRED - 0.6 && t < T_CAMPED) { card(out, "cannonI", 340, 280, cannonIcon, [0, 2.4, 5.0], 0.8, 0.66); const k = pop(t, T_FIRED); if (k > 0) card(out, "noX", 400, 400, noX, [0, 2.4, 4.9], 0.85 * k, 0.85 * k); }
      if (t >= T_TWELVE - 0.15) { const k = pop(t, T_TWELVE - 0.15); card(out, "cal12", 400, 440, calendar("ONLY", "12", "YEARS"), [0, 2.6, 5.2], 1.0 * k, 1.1 * k, { rot: 0.05 }); }
      break;
    }
    case 12: {
      P({ i: 90, o: KAISER, key: "kaiser", at: Ha(0.5, 0, 1.4), fo: stand(ex(t, [0, "stern"], [T_DECIDE, "proud"], [T_GAVE, "grin"]), { prop: t >= T_DECIDE - 0.2 ? "point" : null }) });
      const us = t >= T_GAVE;
      card(out, `kmap${us ? 1 : 0}`, 800, 600, mapCard(true, 2, us ? "us" : ""), Ha(-1.3, 1.9, 0.4), 1.45, 1.09, { yaw: Math.PI });
      if (t >= T_DECIDE && t < T_DECIDE + 0.5) { const v = q((t - T_DECIDE) / 0.5, 30); card(out, `burst${v}`, 500, 500, (p) => fxBurst(p, v, "#fff3b0"), Ha(-1.3, 2.0, 0.3), 1.6, 1.6); }
      break;
    }
    case 13: {
      P({ i: 160, o: US[0], key: "us0", at: Ex(0, 0, 0), fo: stand(ex(t, [0, "neutral"], [T_SPIRAL + 0.4, "proud"])) });
      if (t >= T_SPIRAL) { const k = pop(t, T_SPIRAL); card(out, "spiral", 1000, 420, scroll("ESCALATION", "SPIRAL"), Ex(0, 2.8, 0), 1.6 * k, 0.67 * k); }
      break;
    }
    case 14: {
      const a: V3 = Ex(0, 0, 1.0), b: V3 = Ex(0, 0, -1.0);
      const hit = t >= T_HUGE;
      P({ i: 161, o: US[0], key: "us0", at: a, fo: stand(ex(t, [0, "stern"], [T_HUGE, "shock"])) });
      P({ i: 162, o: UK[0], key: "uk0", at: b, fo: stand(ex(t, [0, "stern"], [T_HUGE, "shock"])) });
      const steps: [number, number][] = [[55.69, 0], [56.07, 1], [56.6, 2], [57.32, 3], [T_FORCE, 4]];
      steps.forEach(([t0, w], j) => {
        if (t < t0 || t > T_TINY - 0.2) return;
        const kk = pop(t, t0), side = j % 2 ? b : a, sz = (0.35 + 0.12 * w) * kk;
        card(out, `wpn${w}`, 300, 300, weapon(w), [side[0], 2.25 + 0.1 * w, side[2] + (j % 2 ? -0.1 : 0.1)], sz, sz);
      });
      if (t >= T_TINY - 0.1) { const g2 = t < T_HUGE ? 0.35 : 0.35 + 2.4 * smooth((t - T_HUGE) / 0.35); pigAt(Ex(0, 0, 0), "happy", g2); }
      if (hit && t < T_HUGE + 0.5) { const v = q((t - T_HUGE) / 0.5, 30); card(out, `burst${v}`, 500, 500, (p) => fxBurst(p, v, "#fff3b0"), Ex(0.2, 1.4, 0), 3.0, 3.0); }
      break;
    }
    case 15: {
      for (let k = 0; k < 3; k++) {
        P({ i: 100 + k, o: US[k], key: `us${k}`, at: [1.3 + 0.9 * k, 0, GRAVE[2] + 0.8 + 0.5 * k], fo: stand(ex(t, [0, "sad"], [T_PIG4, "teary"])) });
        P({ i: 110 + k, o: UK[k], key: `uk${k}`, at: [-1.3 - 0.9 * k, 0, GRAVE[2] + 0.8 + 0.5 * k], fo: stand(ex(t, [0, "sad"], [T_PIG4, "teary"])) });
      }
      card(out, "grave", 400, 480, grave, [GRAVE[0], 0.55, GRAVE[2]], 0.9, 1.08);
      if (t >= T_CASUALTY && t < T_PIG4 - 0.2) { const k = pop(t, T_CASUALTY); card(out, "one", 500, 400, wordBurst("1", "#ffe27a", 220), [GRAVE[0], 1.75, GRAVE[2] - 0.1], 0.55 * k, 0.44 * k); }
      break;
    }
  }
  void bodySide; void LIGHTS; void CARD_K; void fxStars; void fxNote; void fxDrum; void fxSplash; void clamp01; void sit;
  return out;
};
export { FPS };
