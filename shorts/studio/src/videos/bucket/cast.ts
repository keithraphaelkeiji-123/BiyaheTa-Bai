// "The War of the Bucket" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade(); standing
// ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, SHOTS, V3, clamp01, smooth, lerp, h, FIELD, WALLS, ROOM, RED_ARMY, BLUE_ARMY, WELL, POET, HALL_X, runX, chaseX,
  T_1325, T_CITIES, T_WAR, T_PRIZE, T_BUCKET, T_MODENA, T_BOLOGNA, T_NEIGHBORS, T_HATED, T_POPE, T_EMPEROR, T_MARCHED, T_30K, T_7K,
  T_ZAPPOLINO, T_WON, T_RAN, T_HOME, T_CHASED, T_WALLS, T_GRABBED, T_WOODEN, T_WANTED, T_NO, T_TWIST, T_EVERYONE, T_WAR2, T_BUCKET2,
  T_HISTORIANS, T_AFTER, T_NOT, T_1622, T_POET, T_TITLE, T_STUCK, T_WHY, T_700, T_SYMBOLIC, T_NOTHING, T_STANDS, T_EVERYTHING,
  T_TODAY, T_HALL, T_VISIT, T_TAKE,
} from "./story";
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
const FOLK: Outfit[] = [
  { jacket: "#6b5a3a", pants: "#4a4a3a", boots: "#3a2a20", hat: "cap", cap: "#5a4a3a", skin: SK[1], moustache: "#4a3020" },
  { jacket: "#5a6a8a", dress: "#d9c8a8", pants: "#3b3f52", boots: "#3a2a20", hat: "hair", hair: "#6a3a1a", skin: SK[0] },
  { jacket: "#8a5a3a", pants: "#3f4a3a", boots: "#3a2a20", hat: "hair", hair: "#2a1a12", skin: SK[2] },
  { jacket: "#3f6a5a", dress: "#9ab07a", pants: "#3b3f52", boots: "#3a2a20", hat: "long", hair: "#c89a4a", skin: SK[1] },
  { jacket: "#e8a03a", pants: "#2f3a52", boots: "#3a2a20", hat: "cap", cap: "#2a5a8a", skin: SK[3], build: "stout" },
  { jacket: "#6b4a6e", dress: "#c9a0b8", pants: "#3b3f52", boots: "#3a2a20", hat: "long", hair: "#3a2a1a", skin: SK[2] },
];
/** Bologna: red and white; Modena: blue and yellow */
const BOL: Outfit[] = [0, 1, 2].map((k) => ({ jacket: "#c8323a", pants: "#f0e8dc", boots: "#3a2a20", hat: "helm", cap: "#f4f0e4", sash: "#f4f0e4", sword: true, skin: SK[k], moustache: k === 1 ? "#4a3020" : undefined }));
const MOD: Outfit[] = [0, 1, 2].map((k) => ({ jacket: "#2a5aa8", pants: "#3a3a48", boots: "#3a2a20", hat: "helm", cap: "#f4c83a", sash: "#f4c83a", sword: true, skin: SK[(k + 1) % 4], moustache: k === 2 ? "#3a2a1a" : undefined }));
const MAYOR_B: Outfit = { jacket: "#a8242a", dress: "#c8323a", pants: "#3a2a2a", boots: "#2a1a1a", hat: "cap", cap: "#7a1a1a", skin: SK[2], moustache: "#3a2a1a", buttons: "#d8b04a", build: "stout" };
const MAYOR_M: Outfit = { jacket: "#2a4a8a", dress: "#3a6ab8", pants: "#2a2a3a", boots: "#2a1a1a", hat: "cap", cap: "#d8a82a", skin: SK[1], moustache: "#6a4a2a", buttons: "#d8b04a" };
const POPE: Outfit = { jacket: "#f6f2e6", dress: "#f6f2e6", pants: "#e8e0d0", boots: "#c8323a", hat: "mitre", skin: SK[0], buttons: "#d8b04a" };
const EMPEROR: Outfit = { jacket: "#6a2a8a", pants: "#4a2a5a", boots: "#2a1a1a", hat: "crown", sash: "#f0c030", skin: SK[1], moustache: "#e8e0d0", build: "stout" };
const SCHOLAR: Outfit[] = [
  { jacket: "#4a2a2a", dress: "#5a3a3a", pants: "#2a2a2a", boots: "#1f1a20", hat: "hair", hair: "#d8d0c8", skin: SK[0], moustache: "#d8d0c8" },
  { jacket: "#2a3a4a", dress: "#3a4a5a", pants: "#2a2a2a", boots: "#1f1a20", hat: "hair", hair: "#3a2a1a", skin: SK[2] },
  { jacket: "#3a4a2a", dress: "#4a5a3a", pants: "#2a2a2a", boots: "#1f1a20", hat: "long", hair: "#7a4a2a", skin: SK[3] },
];
const POET_O: Outfit = { jacket: "#2f6a4a", pants: "#2a2a32", boots: "#1f1a20", hat: "hair", hair: "#2a1a12", skin: SK[1], moustache: "#2a1a12", buttons: "#d8b04a" };
const VISITOR: Outfit = { jacket: "#c8323a", pants: "#f0e8dc", boots: "#2a1a1a", hat: "cap", cap: "#f4f0e4", skin: SK[2] };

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
const label = (p: Pen, text: string, x: number, y: number, px: number, fill = INKC, font = "sans-serif", maxW = 0) => {
  const g = p.g; g.fillStyle = fill; g.textAlign = "center"; g.textBaseline = "middle";
  const room = maxW || 2 * Math.min(x, g.canvas.width - x) - 90;
  g.font = `bold ${px}px ${font}`; const w = g.measureText(text).width;
  if (w > room) g.font = `bold ${Math.floor(px * room / w)}px ${font}`;
  g.fillText(text, x, y);
};
const wordBurst = (text: string, fill: string, px = 120) => (p: Pen) => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, r = i % 2 ? 190 : 140 + 20 * Math.sin(i * 2.7); pts.push([250 + r * 1.2 * Math.cos(a), 200 + r * 0.95 * Math.sin(a)]); }
  p.poly(pts, fill, 12); label(p, text, 250, 205, px, INKC, "sans-serif", 330);
};
const sign = (t1: string, t2: string, fill = "#f4ead0") => (p: Pen) => { p.poly([[20, 30], [780, 30], [780, 300], [20, 300]], fill, 12); label(p, t1, 400, 115, 84); label(p, t2, 400, 225, 62, "#5a3a20"); };
/** the oak bucket, 400 x 400: wooden staves, two iron bands, an iron handle */
const bucket = (p: Pen) => {
  p.stroke([[110, 140], [130, 40], [270, 40], [290, 140]], 12, "#5a5e66"); p.stroke([[110, 140], [130, 40], [270, 40], [290, 140]], 4, "#9aa0aa");
  p.poly([[95, 140], [305, 140], [280, 380], [120, 380]], "#b07a40", 10);
  for (let i = 1; i < 6; i++) { const x0 = 95 + (210 * i) / 6, x1 = 120 + (160 * i) / 6; p.stroke([[x0, 150], [x1, 372]], 4, "#7a4e26"); }
  for (const [y, w] of [[185, 1], [320, 0.9]] as const) { const xl = 95 + (y - 140) * (25 / 240), xr = 305 - (y - 140) * (25 / 240); p.poly([[xl - 2, y - 12], [xr + 2, y - 12], [xr, y + 12], [xl, y + 12]], "#4a4e56", 6); void w; }
  p.ell(200, 140, 106, 22, "#c8925a", 9); p.ell(200, 142, 86, 14, "#5a3a1e", 0);
};
/** a story board, 1000 x 700: title and two pictures joined by an arrow (legend: bucket -> war; truth: war -> bucket) */
const swords = (p: Pen, cx: number, cy: number, s: number) => {
  for (const sg of [-1, 1]) {
    const a: [number, number] = [cx - sg * 90 * s, cy + 90 * s], b: [number, number] = [cx + sg * 90 * s, cy - 90 * s];
    p.stroke([a, b], 22 * s, "#c8ccd4"); p.stroke([[cx - sg * 60 * s - 30 * s, cy + 40 * s], [cx - sg * 60 * s + 30 * s, cy + 80 * s]], 18 * s, "#8a5a2a");
  }
};
const storyBoard = (title: string, truth: boolean) => (p: Pen) => {
  p.poly([[30, 30], [970, 30], [970, 670], [30, 670]], "#f4e6c4", 14);
  label(p, title, 500, 120, 96, "#3a2410", "serif");
  const L = 260, Rr = 740, y = 420;
  const pic = (x: number, war: boolean) => { if (war) swords(p, x, y, 1.0); else { p.g.save(); p.g.translate(x - 130, y - 140); p.g.scale(0.65, 0.65); bucket(p); p.g.restore(); } };
  pic(L, truth); pic(Rr, !truth);
  p.poly([[400, y - 22], [560, y - 22], [560, y - 55], [620, y], [560, y + 55], [560, y + 22], [400, y + 22]], "#e8504a", 8);
  label(p, truth ? "BATTLE" : "BUCKET", L, 600, 60, "#5a3a20"); label(p, truth ? "BUCKET" : "WAR", Rr, 600, 60, "#5a3a20");
};
/** a price tag, 400 x 220 */
const tag = (text: string) => (p: Pen) => { p.poly([[90, 20], [380, 20], [380, 200], [90, 200], [20, 110]], "#f4ead0", 10); p.ell(70, 110, 14, 14, "#2a2a32", 0); label(p, text, 235, 112, 70); };
/** a dust puff, 200 x 140 */
const puff = (k: number) => (p: Pen) => { for (let i = 0; i < 4; i++) p.ell(50 + i * 34, 80 - 20 * ((i + k) % 2), 36 + 6 * ((i + k) % 3), 30, "#e8dcc0", 6); };
/** a two-line scroll with smaller type, 1000 x 420 */
const scroll2 = (t1: string, t2: string, px1 = 64, px2 = 92) => (p: Pen) => {
  p.poly([[60, 40], [940, 40], [940, 380], [60, 380]], "#f4e6c4", 12);
  p.ell(60, 210, 30, 175, "#e0cfa4", 10); p.ell(940, 210, 30, 175, "#e0cfa4", 10);
  label(p, t1, 500, 140, px1, "#7a4a20", "serif"); label(p, t2, 500, 270, px2, "#3a2410", "serif");
};
/** a rope down into the well, 40 x 400 */
const rope = (p: Pen) => p.stroke([[20, 0], [20, 400]], 10, "#c8a46a");
const bubble = (text: string, px = 54) => (p: Pen) => {
  p.ell(250, 160, 220, 130, "#ffffff", 10); p.poly([[180, 270], [140, 360], [240, 282]], "#ffffff", 0); p.stroke([[180, 280], [140, 360], [230, 288]], 10);
  label(p, text, 250, 160, px);
};
const scroll = (text1: string, text2: string) => (p: Pen) => {
  p.poly([[60, 40], [940, 40], [940, 380], [60, 380]], "#f4e6c4", 12);
  p.ell(60, 210, 30, 175, "#e0cfa4", 10); p.ell(940, 210, 30, 175, "#e0cfa4", 10);
  label(p, text1, 500, 150, 100, "#3a2410"); label(p, text2, 500, 285, 110, "#3a2410");
};
const check = (ok: boolean) => (p: Pen) => {
  p.ell(150, 150, 130, 130, ok ? "#6ac86a" : "#e8505a", 10);
  if (ok) p.stroke([[85, 155], [135, 205], [220, 95]], 26); else { p.stroke([[95, 95], [205, 205]], 26); p.stroke([[205, 95], [95, 205]], 26); }
};
const question = (p: Pen) => { p.ell(150, 150, 120, 120, "#ffe27a", 10); label(p, "?", 150, 160, 190); };
const sparkle = (k: number) => (p: Pen) => { const r = 80 + 20 * (k % 2); p.poly([[100, 100 - r], [114, 86], [100 + r, 100], [114, 114], [100, 100 + r], [86, 114], [100 - r, 100], [86, 86]], "#fff6c0", 5); };

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const Fi = (x: number, y: number, z: number) => h(FIELD, x, y, z);
  const Wa = (x: number, y: number, z: number) => h(WALLS, x, y, z);
  const Ro = (x: number, y: number, z: number) => h(ROOM, x, y, z);
  const ph = (rate: number, k = 0) => Math.floor(t * rate + k) % 2;
  const burst = (key: string, text: string, fill: string, at: V3, t0: number, w = 0.9, px = 110, rot = 0.08) => { if (t >= t0) { const k = pop(t, t0); card(out, key, 500, 400, wordBurst(text, fill, px), at, w * k, 0.8 * w * k, { rot }); } };
  const board = (key: string, t1: string, t2: string, at: V3, t0: number, w = 1.2, fill = "#f4ead0") => { if (t >= t0) { const k = pop(t, t0); card(out, key, 800, 330, sign(t1, t2, fill), at, w * k, 0.41 * w * k); } };
  const icon = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, t0: number, w: number, hh: number, rot = 0) => { if (t >= t0) { const k = pop(t, t0); card(out, key, cw, ch, draw, at, w * k, hh * k, { rot }); } };
  const say = (key: string, text: string, at: V3, t0: number, w = 0.9, px = 60) => { if (t >= t0) { const k = pop(t, t0); card(out, key, 500, 400, bubble(text, px), at, w * k, 0.8 * w * k); } };
  /** the bucket card standing on something (bottom at y) */
  const pail = (key: string, at: V3, w = 0.42, rot = 0) => card(out, key, 400, 400, bucket, [at[0], at[1] + w / 2, at[2]], w, w, { rot });
  const march = (i: number, rate = 1.8): FrontOpts => ({ mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), lift: 50 });
  /** a soldier seen from the side running along (dx, 0): side card, mirrored by direction */
  const runner = (i: number, o: Outfit, key: string, base: V3, lx: number, lz: number, dx: number, expr: Expr, rate = 2.6) => {
    const x = base[0] + lx, z = base[2] + lz;
    const v = viewOf(cam, x, z, dx, 0);
    const pl = person(cam, { i, o, okey: key }, x, 0, z, { side: true, mirror: v.mirror }, {}, { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), stride: 1.3 * v.fs, expr, blink: lidAt(t, i) }, 1);
    out.places.push(pl); blob(out, x, 0, z, 1);
  };
  const dust = (key: string, at: V3, t0: number, life = 0.6) => { const u = (t - t0) / life; if (u >= 0 && u < 1) card(out, `${key}${Math.floor(u * 3)}`, 200, 140, puff(Math.floor(u * 3)), [at[0], at[1] + 0.2 + 0.2 * u, at[2]], 0.5 + 0.4 * u, 0.35 + 0.28 * u, { soft: true }); };
  /** the two armies facing off on the field (shots 1, 2, 7) */
  const armies = (fight: boolean) => {
    for (let k = 0; k < 12; k++) {
      const x = (fight ? -1.0 : -2.2) - (fight ? 0.7 : 0.9) * (k % 3), z = 4.8 + 1.2 * Math.floor(k / 3);
      const fo: FrontOpts = fight && t >= T_WON ? { mode: "fall", expr: "dazed", tilt: (k % 2 ? 1 : -1) * 0.3 } : fight ? { ...march(k, 2.4), expr: "stern" } : stand(t >= T_WAR ? "stern" : "neutral");
      P({ i: k, o: BOL[k % 3], key: `bol${k % 3}`, at: Fi(x, 0, z), fo });
    }
    for (let k = 0; k < 6; k++) {
      const x = (fight ? 1.0 : 2.2) + (fight ? 0.7 : 0.9) * (k % 2), z = 5.2 + 1.3 * Math.floor(k / 2);
      const fo: FrontOpts = fight && t >= T_WON ? { mode: "dance", phase: q(((t * 1.8 + k * 0.37) % 1), 24), expr: "laugh" } : fight ? { ...march(20 + k, 2.4), expr: "stern" } : stand(t >= T_WAR ? "stern" : "nervous");
      P({ i: 20 + k, o: MOD[k % 3], key: `mod${k % 3}`, at: Fi(x, 0, z), fo });
    }
  };
  switch (id) {
    case 1: {
      armies(false);
      pail("trophy1", Fi(-6, 0.78, 1.2), 0.42);
      burst("1325", "1325", "#ffe27a", Fi(0, 2.7, 6), T_1325 + 0.15, 1.8, 140);
      board("bolA", "BOLOGNA", "", Fi(-2.6, 2.3, 6.0), T_CITIES, 1.3, "#ffd0c8");
      board("modA", "MODENA", "", Fi(2.6, 2.3, 6.0), T_CITIES + 0.25, 1.3, "#d0e0ff");
      burst("war", "WAR!", "#ff8a6a", Fi(0, 1.5, 6.5), T_WAR, 1.3, 150, -0.08);
      break;
    }
    case 2: {
      armies(false);
      pail("trophy", Fi(-6, 0.78, 1.2), 0.42);
      card(out, `spk${ph(8)}`, 200, 200, sparkle(ph(8)), Fi(-6.28, 1.32, 1.15), 0.14, 0.14);
      card(out, `spk2${ph(8, 1)}`, 200, 200, sparkle(ph(8, 1)), Fi(-5.7, 1.18, 1.15), 0.1, 0.1);
      board("prize", "THE PRIZE", "", Fi(-6, 1.42, 1.3), T_PRIZE - 0.1, 0.5, "#ffe27a");
      burst("abucket", "A BUCKET?!", "#ffe27a", Fi(-5.82, 0.86, 0.9), T_BUCKET, 0.36, 92, -0.1);
      break;
    }
    case 3: case 4: {
      const four = id === 4;
      P({ i: 40, o: MAYOR_M, key: "mayorM", at: Fi(0.8, 0, 2.6), fo: stand(ex(t, [0, "stern"], [T_HATED, "stern"]), { facing: 1 }) });
      P({ i: 41, o: MAYOR_B, key: "mayorB", at: Fi(-0.8, 0, 2.6), fo: stand(ex(t, [0, "stern"], [T_HATED, "stern"]), { facing: -1 }) });
      if (!four) {
        board("modena", "MODENA", "", Fi(0.75, 2.3, 2.7), T_MODENA, 0.8, "#d0e0ff");
        board("bologna", "BOLOGNA", "", Fi(-0.75, 2.3, 2.7), T_BOLOGNA, 0.8, "#ffd0c8");
        board("neigh", "NEIGHBORS", "", Fi(0, 2.85, 3.2), T_NEIGHBORS, 1.0, "#f4ead0");
        burst("grr", "GRRR!", "#ff8a6a", Fi(0, 1.75, 2.5), T_HATED, 0.6, 130);
      } else {
        P({ i: 42, o: POPE, key: "pope", at: Fi(-1.25, 0, 4.6), fo: stand(ex(t, [0, "smile"], [T_POPE, "proud"])) });
        P({ i: 43, o: EMPEROR, key: "emperor", at: Fi(1.25, 0, 4.6), fo: stand(ex(t, [0, "stern"], [T_EMPEROR, "proud"])) });
        board("pope", "THE POPE", "", Fi(-1.25, 3.0, 4.6), T_POPE - 0.1, 0.9, "#fff4c8");
        board("emp", "THE EMPEROR", "", Fi(1.25, 3.0, 4.6), T_EMPEROR - 0.1, 1.0, "#e8d0ff");
      }
      break;
    }
    case 5: {
      for (let r = 0; r < 8; r++) for (let c = 0; c < 6; c++) {
        const i = 60 + r * 6 + c;
        P({ i, o: BOL[(r + c) % 3], key: `bol${(r + c) % 3}`, at: h(RED_ARMY, 1.05 * (c - 2.5), 0, 3.2 + 1.3 * r - 0.8 * (t - 12.17)), fo: { ...march(i, 1.8), expr: t >= T_30K ? "grin" : "stern" } });
      }
      burst("30k", "30,000!", "#ff8a6a", h(RED_ARMY, 0, 2.9, 3.0), T_30K, 1.3, 120, -0.06);
      void T_MARCHED;
      break;
    }
    case 6: {
      for (let k = 0; k < 6; k++) P({ i: 120 + k, o: MOD[k % 3], key: `mod${k % 3}`, at: h(BLUE_ARMY, 0.85 * ((k % 3) - 1), 0, 2.4 + 1.1 * Math.floor(k / 3)), fo: stand(t >= T_7K ? "shock" : "nervous") });
      burst("7k", "7,000", "#c8e0ff", h(BLUE_ARMY, 0, 2.55, 2.2), T_7K, 0.9, 130, 0.06);
      break;
    }
    case 7: {
      armies(true);
      board("zap", "ZAPPOLINO", "", Fi(0, 2.7, 8.2), T_ZAPPOLINO, 1.4, "#f4ead0");
      if (t < T_WON) { burst("clang", "CLANG!", "#ffe27a", Fi(0.4, 1.6, 6.6), 18.2, 0.7, 120, 0.1); burst("bonk", "BONK!", "#ffb08a", Fi(-0.6, 1.3, 7.4), 18.8, 0.6, 130, -0.1); }
      burst("won", "MODENA WON!", "#b8f0b8", Fi(0.8, 2.0, 6.4), T_WON, 1.2, 84, -0.05);
      for (let k = 0; k < 3; k++) dust(`dst${k}`, Fi(-0.5 + 0.6 * k, 0, 6 + k), 18.0 + 0.35 * k, 0.7);
      break;
    }
    case 8: {
      const x0 = runX(t);
      for (let k = 0; k < 8; k++) runner(140 + k, BOL[k % 3], `bol${k % 3}`, FIELD, x0 + 1.0 * (k % 4) + 0.3 * Math.floor(k / 4), 8.0 + 1.1 * Math.floor(k / 4) + 0.2 * (k % 2), -1, "shock", 3.0);
      for (let k = 0; k < 4; k++) { const tk = 20.9 + 0.25 * k; dust(`rd${k}`, Fi(runX(tk) + 3.5, 0, 8.2 + 0.6 * (k % 2)), tk, 0.7); }
      burst("run", "RUN!", "#ffe27a", Fi(x0 - 0.2, 2.2, 8.4), T_RAN, 0.8, 140, 0.08);
      board("home", "ALL THE WAY HOME", "", Fi(x0 - 0.6, 2.7, 9.0), T_HOME - 0.1, 1.3, "#ffd0c8");
      break;
    }
    case 9: {
      const x0 = chaseX(t);
      for (let k = 0; k < 5; k++) runner(160 + k, MOD[k % 3], `mod${k % 3}`, WALLS, x0 - 1.6 + 0.9 * k, 7.6 + 0.9 * (k % 2), -1, t >= T_WALLS ? "laugh" : "grin", 2.6);
      for (let k = 0; k < 4; k++) P({ i: 170 + k, o: BOL[k % 3], key: `bol${k % 3}`, at: Wa(-6.0 + 2.6 * k + (k >= 2 ? 4.0 : 0), 6.0, 12.6), fo: stand(t >= T_WALLS ? "shock" : "nervous"), blob: false });
      burst("charge", "CHARGE!", "#ffe27a", Wa(x0 - 0.4, 2.4, 7.6), T_CHASED, 1.3, 110, -0.08);
      burst("walls", "RIGHT TO THE WALLS!", "#ffb08a", Wa(0, 7.8, 11.6), T_WALLS, 2.0, 66, 0.04);
      break;
    }
    case 10: {
      const grab = t >= T_GRABBED - 0.1, lift = smooth((t - T_GRABBED) / 0.5);
      const sx = WELL[0] - 0.75, sz = WELL[2] - 0.35;
      P({ i: 180, o: MOD[1], key: "mod1", at: [sx, 0, sz], fo: stand(ex(t, [0, "grin"], [T_GRABBED, "laugh"]), { facing: 1 }) });
      if (!grab) { card(out, "rope", 40, 400, rope, h(WELL, 0, 1.4, 0), 0.03, 0.62); pail("wellB", h(WELL, 0, 0.82, 0), 0.34); }
      else pail("heldB", [lerp(WELL[0], sx + 0.35, lift), lerp(0.82, 1.55, lift), lerp(WELL[2], sz - 0.25, lift)], 0.34, 0.15 * Math.sin(t * 6));
      burst("grab", "GRAB!", "#ffe27a", h(WELL, -0.35, 1.85, -0.3), T_GRABBED, 0.55, 130, -0.08);
      board("wooden", "ONE WOODEN BUCKET", "", h(WELL, -0.2, 2.25, -0.2), T_WOODEN, 0.9, "#f4ead0");
      break;
    }
    case 11: {
      P({ i: 190, o: MAYOR_B, key: "mayorB", at: Wa(-1.0, 0, 8.6), fo: stand(ex(t, [0, "shock"], [T_WANTED, "stern"])) });
      P({ i: 191, o: MOD[1], key: "mod1", at: Wa(0.55, 0, 5.6), fo: stand(ex(t, [0, "grin"], [T_NO - 0.2, "proud"])) });
      pail("noB", Wa(0.2, 1.45, 5.5), 0.4, 0.1);
      say("back", "GIVE IT BACK!", Wa(-0.6, 2.85, 8.6), T_WANTED - 0.1, 1.3, 60);
      say("no", "NO.", Wa(0.5, 2.45, 5.6), T_NO, 0.8, 120);
      void T_BUCKET2;
      break;
    }
    case 12: {
      for (let k = 0; k < 3; k++) P({ i: 200 + k, o: FOLK[k], key: `folk${k}`, at: Ro(-0.4 + 1.0 * k, 0, 4.4), fo: stand(t >= T_WAR2 ? "grin" : "neutral") });
      burst("twist", "TWIST!", "#ffe27a", Ro(1.4, 2.9, 4.0), T_TWIST, 1.0, 130, 0.08);
      icon("legend", 1000, 700, storyBoard("THE LEGEND", false), Ro(0.6, 2.6, 4.9), T_EVERYONE, 1.7, 1.19);
      break;
    }
    case 13: {
      for (let k = 0; k < 3; k++) P({ i: 210 + k, o: SCHOLAR[k], key: `sch${k}`, at: Ro(-0.4 + 1.0 * k, 0, 4.3), fo: stand(t >= T_AFTER ? (k === 1 ? "proud" : "smile") : "stern", { prop: k === 1 ? "paperUp" : "paper" }) });
      board("hist", "HISTORIANS", "", Ro(0.6, 3.6, 4.8), T_HISTORIANS, 1.3, "#e8e0ff");
      if (t < T_AFTER) icon("legend2", 1000, 700, storyBoard("THE LEGEND", false), Ro(0.6, 2.55, 4.9), 0, 1.6, 1.12);
      else icon("truth", 1000, 700, storyBoard("WHAT HAPPENED", true), Ro(0.6, 2.55, 4.9), T_AFTER, 1.6, 1.12);
      burst("notbefore", "NOT BEFORE!", "#ffb08a", Ro(1.6, 1.6, 3.4), T_NOT, 0.8, 90, -0.06);
      break;
    }
    case 14: {
      P({ i: 220, o: POET_O, key: "poet", at: h(POET, 0, 0, 1.6), fo: stand(ex(t, [0, "smile"], [T_TITLE, "proud"], [T_STUCK, "laugh"]), { prop: "brushUp" }) });
      burst("1622", "1622", "#c8e0ff", h(POET, 0.35, 2.3, 1.2), T_1622, 0.7, 140, -0.06);
      board("poet", "TASSONI", "THE POET", h(POET, -0.05, 2.65, 1.4), T_POET, 0.95, "#e8f4d8");
      if (t >= T_TITLE - 0.1) { const k = pop(t, T_TITLE - 0.1); card(out, "title", 1000, 420, scroll2("LA SECCHIA RAPITA", "THE STOLEN BUCKET", 64, 76), h(POET, -0.05, 2.05, 1.0), 1.0 * k, 0.42 * k); }
      burst("stuck", "IT STUCK!", "#ffe27a", h(POET, 0.1, 1.35, 0.9), T_STUCK, 0.9, 110, 0.06);
      break;
    }
    case 15: {
      P({ i: 230, o: MOD[1], key: "mod1", at: [0.3, 0, -0.6], fo: stand(ex(t, [0, "neutral"], [T_WHY, "nervous"])) });
      pail("lampB", [0.3, 0.95, -0.15], 0.4, 0.1);
      icon("why", 300, 300, question, [0.3, 2.6, -0.4], T_WHY, 0.5, 0.5);
      board("700", "700 YEARS?", "", [0.3, 3.05, -0.2], T_700, 1.0, "#e0e8ff");
      break;
    }
    case 16: {
      const z = lerp(-1.4, 1.6, smooth((t - 51.67) / 6.27));
      pail("valB", [0.2, 0.0, z], 0.6);
      blob(out, 0.2, 0, z, 0.7);
      if (t >= T_SYMBOLIC - 0.3) { const k = pop(t, T_SYMBOLIC - 0.3); card(out, "symb", 1000, 420, scroll("SYMBOLIC", "VALUE"), [0.2, 2.5, z], 1.6 * k, 0.67 * k); }
      icon("worth0", 400, 220, tag("WORTH: 0"), [0.25, 0.9, z - 0.45], T_NOTHING, 0.45, 0.25, 0.12);
      board("pride", "PRIDE", "", [0.2, 1.85, z - 0.55], T_STANDS, 0.6, "#ffe27a");
      board("victory", "VICTORY", "", [0.2, 1.4, z + 0.55], T_STANDS + 0.3, 0.6, "#d0e0ff");
      board("brag", "BRAGGING RIGHTS", "", [0.2, 2.05, z + 0.3], T_STANDS + 0.6, 0.8, "#ffd0c8");
      burst("every", "EVERYTHING!", "#b8f0b8", [0.3, 1.2, z - 0.1], T_EVERYTHING, 0.9, 90, -0.06);
      break;
    }
    case 17: {
      pail("caseB", [HALL_X, 0.97, 0.6], 0.44);
      for (let k = 0; k < 4; k++) P({ i: 240 + k, o: FOLK[(k + 2) % 6], key: `folk${(k + 2) % 6}`, at: [HALL_X - 1.2 + 0.4 * k, 0, 1.6 + 0.4 * (k % 2) + (k === 3 ? 0.6 : 0)], fo: stand(k % 2 ? "smile" : "grin") });
      P({ i: 250, o: VISITOR, key: "visitor", at: [HALL_X + 0.95, 0, 0.3], fo: stand(ex(t, [0, "smile"], [T_VISIT, "grin"], [T_TAKE, "sad"]), { facing: 1 }) });
      board("hall", "MODENA TOWN HALL", "", [HALL_X - 0.4, 3.6, 3.0], T_HALL, 1.8, "#f4ead0");
      board("today", "STILL HERE TODAY", "", [HALL_X, 2.0, 0.6], T_TODAY, 1.0, "#d0e0ff");
      board("vis", "VISITOR FROM BOLOGNA", "", [HALL_X + 1.0, 2.4, 0.2], T_VISIT - 0.9, 1.0, "#ffd0c8");
      burst("notouch", "NO TOUCHING!", "#ff8a6a", [HALL_X + 0.5, 1.55, 0.2], T_TAKE, 0.9, 84, -0.08);
      break;
    }
  }
  void bodySide; void CARD_K; void fxBurst; void sit; void shake; void stroll; void clamp01; void check; void T_HOME;
  return out;
};
export { FPS };
