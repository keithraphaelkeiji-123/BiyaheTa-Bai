// "Dagen H" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade(); standing
// ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, SHOTS, V3, clamp01, smooth, lerp, h, ROAD, HALL, LANE, BORDER_Z, flow, switchCars, roadCarZ, truckZ, nightCarX, CarPos,
  X_SIGNS, X_BUS, X_H, X_DAWN, X_TWIST, X_LATER,
  T_1967, T_SWITCHED, T_OVERNIGHT, T_SWEDEN, T_LEFT, T_NEIGH, T_RIGHT, T_CARS, T_WHEEL, T_LEFT2, T_ASKED, T_83, T_NO, T_DIDIT, T_ANYWAY,
  T_SWAPPED, T_350, T_SIGNS, T_BOUGHT, T_1000, T_BUSES, T_DOORS, T_OTHER, T_BIG, T_H, T_EVERYTHING, T_SEPT, T_450, T_EVERY, T_STOPPED,
  T_DRIVERS, T_ROLLED, T_WAITED, T_FIVE, T_DROVE, T_EXPECTED, T_CHAOS, T_TWIST, T_ACCIDENTS, T_DOWN, T_HOW, T_SCARIER, T_SAFER,
  T_RISK, T_DANGEROUS, T_SLOW, T_ATTENTION, T_SAFE, T_RELAX, T_TWO, T_SWEDES, T_AGAIN, T_CRASHES, T_BACK,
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


/** the wall clock's time (world.ts sets it; minutes since midnight) */

export type Kind = "car" | "busL" | "busR" | "truck";
/** a vehicle placement: world position on the ground, yaw (0 = facing +z), optional tilt */
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number };
export type Stage = { places: Place[]; fx: FxPlace[]; cars: CarPlace[] };

// ---------------- our cast (all original) ----------------
const SK = ["#ffe2c2", "#f5c9a0", "#ecd0b6", "#c99067"];
const FOLK: Outfit[] = [
  { jacket: "#6b5a3a", pants: "#4a4a3a", boots: "#3a2a20", hat: "cap", cap: "#5a4a3a", skin: SK[1], moustache: "#4a3020" },
  { jacket: "#5a6a8a", dress: "#d9c8a8", pants: "#3b3f52", boots: "#3a2a20", hat: "hair", hair: "#d8b060", skin: SK[0] },
  { jacket: "#8a5a3a", pants: "#3f4a3a", boots: "#3a2a20", hat: "hair", hair: "#2a1a12", skin: SK[2] },
  { jacket: "#3f6a5a", dress: "#9ab07a", pants: "#3b3f52", boots: "#3a2a20", hat: "long", hair: "#e8c870", skin: SK[1] },
  { jacket: "#e8a03a", pants: "#2f3a52", boots: "#3a2a20", hat: "cap", cap: "#2a5a8a", skin: SK[0], build: "stout" },
  { jacket: "#6b4a6e", dress: "#c9a0b8", pants: "#3b3f52", boots: "#3a2a20", hat: "long", hair: "#3a2a1a", skin: SK[2] },
  { jacket: "#2a6ab8", pants: "#2a2a3a", boots: "#2a1a1a", hat: "hair", hair: "#c89a4a", skin: SK[0], moustache: "#c89a4a" },
  { jacket: "#c8323a", dress: "#f0dcc8", pants: "#3b3f52", boots: "#3a2a20", hat: "hair", hair: "#7a4a2a", skin: SK[1] },
];
const OFFICIAL: Outfit[] = [
  { jacket: "#2a2a3a", pants: "#2a2a32", boots: "#1a1a20", hat: "hair", hair: "#d8d0c8", skin: SK[0], buttons: "#d8b04a", build: "stout" },
  { jacket: "#3a3a4a", pants: "#2a2a32", boots: "#1a1a20", hat: "hair", hair: "#3a2a1a", skin: SK[1], moustache: "#3a2a1a" },
  { jacket: "#2a3a4a", pants: "#2a2a32", boots: "#1a1a20", hat: "hair", hair: "#8a6a4a", skin: SK[2] },
];
const WORKER: Outfit[] = [
  { jacket: "#f08a2a", pants: "#2a3a5a", boots: "#2a1a1a", hat: "cap", cap: "#f4c83a", skin: SK[1] },
  { jacket: "#f08a2a", pants: "#2a3a5a", boots: "#2a1a1a", hat: "cap", cap: "#f4c83a", skin: SK[3], moustache: "#2a1a12" },
];
const CARC = ["#e8dcc4", "#c8323a", "#7aa8d8", "#3a7a4a", "#f4f0e4", "#e8a03a", "#2a2a32", "#8a5a9a"];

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
const sign = (t1: string, t2: string, fill = "#f4ead0") => (p: Pen) => { p.poly([[20, 30], [780, 30], [780, 300], [20, 300]], fill, 12); label(p, t1, 400, t2 ? 115 : 165, 84); if (t2) label(p, t2, 400, 225, 62, "#5a3a20"); };
/** a round blue road sign on a post with a white arrow pointing down-left or down-right, 300 x 600 */
const keepSign = (right: boolean) => (p: Pen) => {
  p.poly([[140, 300], [160, 300], [160, 590], [140, 590]], "#8a8a92", 6);
  p.ell(150, 150, 130, 130, "#2a5aa8", 10); p.ell(150, 150, 112, 112, "#2a5aa8", 0);
  const s = right ? 1 : -1, c = (x: number, y: number): [number, number] => [150 + s * x, y];
  p.poly([c(-55, 70), c(5, 70), c(5, 140), c(45, 110), c(55, 205), c(-35, 205), c(0, 170), c(-55, 170)], "#f4f0e4", 0);
  p.poly([c(-50, 80), c(-5, 80), c(-5, 155), c(30, 128), c(42, 195), c(-22, 195), c(10, 166), c(-50, 166)], "#f4f0e4", 0);
};
/** the yellow H badge, 300 x 300 */
const hBadge = (p: Pen) => {
  p.ell(150, 150, 135, 135, "#f4c83a", 12);
  p.poly([[78, 70], [118, 70], [118, 132], [182, 132], [182, 70], [222, 70], [222, 230], [182, 230], [182, 170], [118, 170], [118, 230], [78, 230]], "#241726", 0);
};
/** a clock face showing h:m, 300 x 300 */
const clock = (hh2: number, mm: number) => (p: Pen) => {
  p.ell(150, 150, 135, 135, "#f4f0e4", 12);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; p.stroke([[150 + 108 * Math.sin(a), 150 - 108 * Math.cos(a)], [150 + 122 * Math.sin(a), 150 - 122 * Math.cos(a)]], i % 3 ? 5 : 10); }
  const am = (mm / 60) * Math.PI * 2, ah = ((hh2 % 12) / 12 + mm / 720) * Math.PI * 2;
  p.stroke([[150, 150], [150 + 64 * Math.sin(ah), 150 - 64 * Math.cos(ah)]], 14);
  p.stroke([[150, 150], [150 + 100 * Math.sin(am), 150 - 100 * Math.cos(am)]], 9, "#c8323a");
  p.ell(150, 150, 12, 12, INKC, 0);
};
/** the vote board, 1000 x 700: two bars */
const tally = (k: number) => (p: Pen) => {
  p.poly([[30, 30], [970, 30], [970, 670], [30, 670]], "#f4ead0", 14);
  label(p, "SWITCH TO THE RIGHT?", 500, 110, 70, "#2a3a5a");
  const bar = (y: number, frac: number, c: string, t1: string) => { p.poly([[260, y - 55], [260 + 640 * frac * k, y - 55], [260 + 640 * frac * k, y + 55], [260, y + 55]], c, 8); label(p, t1, 150, y, 80); };
  bar(300, 0.16, "#7ac87a", "YES"); bar(500, 0.83, "#e8505a", "NO");
  if (k > 0.9) { label(p, "16%", 470, 300, 64); label(p, "83%", 640, 500, 90, "#f4f0e4"); }
};
/** a line chart of accidents, 1000 x 700: flat, then down at the switch (and back up when back = true) */
const chart = (title: string, back: boolean, k = 1) => (p: Pen) => {
  p.poly([[30, 30], [970, 30], [970, 670], [30, 670]], "#f4ead0", 14);
  label(p, title, 500, 100, 72, "#2a3a5a");
  p.stroke([[110, 180], [110, 600], [920, 600]], 10);
  const pts: [number, number][] = [[130, 250], [260, 240], [390, 255], [470, 250], [520, 460], [610, 470]];
  if (back) pts.push([720, 380], [820, 270], [900, 250]);
  const n = Math.max(2, Math.round(pts.length * k));
  p.stroke(pts.slice(0, n), 16, "#e8505a");
  p.stroke([[480, 170], [480, 600]], 6, "#2a5aa8"); label(p, "H", 480, 630, 50, "#2a5aa8");
};
/** a crash thought: two cars bumping, 400 x 300 */
const crashThought = (p: Pen) => {
  p.ell(200, 140, 185, 125, "#ffffff", 10); p.ell(70, 270, 20, 16, "#ffffff", 8); p.ell(40, 292, 12, 10, "#ffffff", 6);
  p.poly([[60, 150], [175, 120], [185, 170], [70, 200]], "#c8323a", 8); p.poly([[330, 150], [215, 120], [205, 170], [320, 200]], "#7aa8d8", 8);
  p.poly([[195, 80], [210, 120], [240, 100], [222, 135], [255, 150], [215, 152], [195, 190], [185, 150], [150, 150], [180, 128]], "#ffe27a", 6);
};
/** an arrow swapping sides, 600 x 300 */
const swapArrow = (p: Pen) => {
  p.poly([[60, 110], [440, 110], [440, 60], [560, 150], [440, 240], [440, 190], [60, 190]], "#ffe27a", 10);
  label(p, "LEFT  >  RIGHT", 280, 152, 56);
};
const puff = (k: number) => (p: Pen) => { for (let i = 0; i < 4; i++) p.ell(50 + i * 34, 80 - 20 * ((i + k) % 2), 36 + 6 * ((i + k) % 3), 30, "#e8e4dc", 6); };
const bubble = (text: string, px = 54) => (p: Pen) => {
  p.ell(250, 160, 220, 130, "#ffffff", 10); p.poly([[180, 270], [140, 360], [240, 282]], "#ffffff", 0); p.stroke([[180, 280], [140, 360], [230, 288]], 10);
  label(p, text, 250, 160, px);
};
const scroll = (text1: string, text2: string) => (p: Pen) => {
  p.poly([[60, 40], [940, 40], [940, 380], [60, 380]], "#f4e6c4", 12);
  p.ell(60, 210, 30, 175, "#e0cfa4", 10); p.ell(940, 210, 30, 175, "#e0cfa4", 10);
  label(p, text1, 500, 150, 100, "#3a2410"); label(p, text2, 500, 285, 100, "#3a2410");
};
const question = (p: Pen) => { p.ell(150, 150, 120, 120, "#ffe27a", 10); label(p, "?", 150, 160, 190); };
const stars = (k: number) => (p: Pen) => { for (let i = 0; i < 3; i++) { const a = k * 0.7 + i * 2.1, x = 150 + 90 * Math.cos(a), y = 100 + 30 * Math.sin(a); p.poly([[x, y - 26], [x + 8, y - 8], [x + 26, y], [x + 8, y + 8], [x, y + 26], [x - 8, y + 8], [x - 26, y], [x - 8, y - 8]], "#ffe27a", 5); } };

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const Rd = (x: number, y: number, z: number) => h(ROAD, x, y, z);
  const Ha = (x: number, y: number, z: number) => h(HALL, x, y, z);
  const ph = (rate: number, k = 0) => Math.floor(t * rate + k) % 2;
  const burst = (key: string, text: string, fill: string, at: V3, t0: number, w = 0.9, px = 110, rot = 0.08) => { if (t >= t0) { const k = pop(t, t0); card(out, key, 500, 400, wordBurst(text, fill, px), at, w * k, 0.8 * w * k, { rot }); } };
  const board = (key: string, t1: string, t2: string, at: V3, t0: number, w = 1.2, fill = "#f4ead0") => { if (t >= t0) { const k = pop(t, t0); card(out, key, 800, 330, sign(t1, t2, fill), at, w * k, 0.41 * w * k); } };
  const icon = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, t0: number, w: number, hh2: number, rot = 0, extra: Partial<FxPlace> = {}) => { if (t >= t0) { const k = pop(t, t0); card(out, key, cw, ch, draw, at, w * k, hh2 * k, { rot, ...extra }); } };
  const say = (key: string, text: string, at: V3, t0: number, w = 0.9, px = 60) => { if (t >= t0) { const k = pop(t, t0); card(out, key, 500, 400, bubble(text, px), at, w * k, 0.8 * w * k); } };
  const dust = (key: string, at: V3, t0: number, life = 0.6) => { const u = (t - t0) / life; if (u >= 0 && u < 1) card(out, `${key}${Math.floor(u * 3)}`, 200, 140, puff(Math.floor(u * 3)), [at[0], at[1] + 0.2 + 0.2 * u, at[2]], 0.6 + 0.5 * u, 0.42 + 0.35 * u, { soft: true }); };
  /** a vehicle heading along (dx, dz) with an optional seated driver on the LEFT seat (left-hand drive) */
  const car = (i: number, kind: Kind, color: string, x: number, z: number, dx: number, dz: number, driver: Expr | null = "neutral", y = 0, roll = 0) => {
    const yaw = Math.atan2(dx, dz);
    out.cars.push({ kind, color, x, y, z, yaw, roll });
    if (kind === "car") blob(out, x, 0, z, 2.4, 0.8);
    if (driver && kind === "car") {
      const lx = 0.36, lz = 0.0, wx = x + lx * Math.cos(yaw) + lz * Math.sin(yaw), wz = z - lx * Math.sin(yaw) + lz * Math.cos(yaw);
      const o = FOLK[i % FOLK.length];
      const fo: FrontOpts = { ...sit(driver), blink: lidAt(t, 300 + i) };
      out.places.push(person(cam, { i: 300 + i, o, okey: `drv${i % FOLK.length}` }, wx, y + 0.5, wz, { side: false, mirror: false }, fo, {}, 0.7));
    }
  };
  const traffic = (list: CarPos[], expr: Expr = "neutral", i0 = 0) => list.forEach((c, i) => car(i0 + i, "car", CARC[(i0 + i) % CARC.length], c.x, c.z, c.dir, 0, expr));
  const walker = (i: number, x: number, z: number, expr: Expr = "smile") => P({ i, o: FOLK[i % FOLK.length], key: `folk${i % FOLK.length}`, at: [x, 0.14, z], fo: stroll(t, i, expr) });
  switch (id) {
    case 1: {
      traffic(flow(t, 0, 4, 0, 6.5), "neutral");
      for (let k = 0; k < 4; k++) walker(400 + k, -6 + 4 * k + 0.6 * t * (k % 2 ? 1 : -1), 4.9 - 0.3 * (k % 2));
      burst("1967", "1967", "#ffe27a", [0, 3.4, 1.0], T_1967 + 0.15, 2.0, 140);
      icon("swap", 600, 300, swapArrow, [0, 2.0, 0.2], T_SWITCHED, 2.6, 1.3);
      burst("overnight", "OVERNIGHT!", "#ff8a6a", [0.2, 1.1, -1.2], T_OVERNIGHT, 1.5, 100, -0.06);
      break;
    }
    case 2: {
      const z = roadCarZ(t);
      car(1, "car", CARC[0], Rd(LANE, 0, 0)[0], Rd(0, 0, z)[2], 0, 1, ex(t, [0, "smile"], [T_LEFT, "grin"]));
      car(2, "car", CARC[1], Rd(-LANE, 0, 0)[0], Rd(0, 0, 40 - 9 * (t - 4.83))[2], 0, -1, "smile");
      board("sweden", "SWEDEN", "", Rd(LANE, 2.5, z + 1.2), T_SWEDEN, 2.0, "#bcd4ff");
      burst("keepleft", "KEEP LEFT!", "#ffe27a", Rd(LANE - 0.4, 1.7, z + 0.6), T_LEFT, 1.6, 96, 0.06);
      break;
    }
    case 3: {
      const u = t - 7.07;
      car(1, "car", CARC[0], Rd(LANE, 0, 0)[0], Rd(0, 0, BORDER_Z - 6 + Math.min(4.6, 3 * u))[2], 0, 1, ex(t, [0, "grin"], [T_RIGHT, "shock"]));
      car(3, "car", CARC[2], Rd(LANE, 0, 0)[0], Rd(0, 0, BORDER_Z + 6 - Math.min(4.6, 3 * u))[2], 0, -1, ex(t, [0, "smile"], [T_RIGHT, "shock"]));
      car(4, "car", CARC[3], Rd(-LANE, 0, 0)[0], Rd(0, 0, BORDER_Z + 10 + 5 * u)[2], 0, 1, "smile");
      board("sverige", "SVERIGE", "", Rd(5.4, 2.6, BORDER_Z - 2.4), 0, 1.3, "#bcd4ff");
      board("norge", "NORGE", "", Rd(-5.4, 2.6, BORDER_Z + 2.4), 0, 1.3, "#ffd0c8");
      board("nright", "NORWAY: RIGHT", "FINLAND: RIGHT", Rd(-0.4, 3.0, BORDER_Z - 2), T_NEIGH, 4.4, "#ffd0c8");
      burst("honk", "HONK!", "#ffe27a", Rd(LANE, 1.7, BORDER_Z), T_RIGHT + 0.1, 1.1, 120, -0.08);
      break;
    }
    case 4: {
      const tz = truckZ(t);
      car(10, "truck", "#3a6a8a", Rd(LANE, 0, 0)[0], Rd(0, 0, tz)[2], 0, 1, null);
      car(11, "car", CARC[0], Rd(LANE, 0, 0)[0], Rd(0, 0, tz - 6.4)[2], 0, 1, ex(t, [0, "neutral"], [T_WHEEL, "nervous"], [T_LEFT2, "shock"]));
      car(12, "car", CARC[1], Rd(-LANE, 0, 0)[0], Rd(0, 0, tz + 26 - 14 * (t - 8.87))[2], 0, -1, "stern");
      board("wheel", "STEERING WHEEL:", "ON THE LEFT", Rd(LANE + 1.2, 2.6, tz - 7.0), T_WHEEL, 2.0, "#f4ead0");
      say("cantsee", "CAN'T SEE!", Rd(LANE + 1.0, 1.9, tz - 7.4), T_LEFT2, 1.3, 70);
      break;
    }
    case 5: {
      for (let k = 0; k < 4; k++) P({ i: 500 + k, o: FOLK[(k + 1) % FOLK.length], key: `folk${(k + 1) % FOLK.length}`, at: Ha(-1.0 - 0.8 * k, 0, 3.6 - 0.25 * k), fo: stand(ex(t, [0, "neutral"], [T_83, k % 2 ? "stern" : "grin"]), { facing: 1 }) });
      P({ i: 510, o: OFFICIAL[2], key: "off2", at: Ha(0.6, 0, 3.9), fo: stand(ex(t, [0, "smile"], [T_NO, "shock"])) });
      icon("tally", 1000, 700, tally(clamp01((t - T_83 + 0.6) / 0.6)), Ha(0.2, 3.2, 5.6), T_83 - 0.6, 2.6, 1.82);
      burst("no", "NO!", "#ff8a6a", Ha(1.5, 2.3, 4.6), T_NO, 0.9, 150, 0.1);
      break;
    }
    case 6: {
      for (let k = 0; k < 3; k++) P({ i: 520 + k, o: OFFICIAL[k], key: `off${k}`, at: Ha(-5.4 + 0.9 * k, 0, 5.0), fo: stand(ex(t, [0, "stern"], [T_ANYWAY, k === 1 ? "laugh" : "grin"]), { prop: k === 1 ? "paperUp" : null }) });
      board("gov", "THE GOVERNMENT", "", Ha(-4.5, 2.45, 5.2), 16.3, 1.5, "#e0e8ff");
      burst("approved", "APPROVED!", "#ff8a6a", Ha(-4.6, 1.0, 3.4), T_ANYWAY, 0.85, 92, -0.12);
      break;
    }
    case 7: {
      traffic(flow(t, X_SIGNS, 3, 0, 5), "neutral");
      for (let k = 0; k < 3; k++) {
        const x = X_SIGNS + 2.2 - 2.2 * k, flip = t >= T_SWAPPED + 0.35 * k;
        card(out, `ks${flip ? "R" : "L"}`, 300, 600, keepSign(flip), [x, 1.1, -4.6], 0.75, 1.5, { yaw: Math.PI });
        if (t >= T_SWAPPED + 0.35 * k && t < T_SWAPPED + 0.35 * k + 0.3) dust(`sd${k}`, [x, 1.5, -5.0], T_SWAPPED + 0.35 * k, 0.4);
        P({ i: 600 + k, o: WORKER[k % 2], key: `wk${k % 2}`, at: [x + 0.55, 0.14, -4.9], fo: stand(ex(t, [0, "neutral"], [T_SWAPPED + 0.35 * k, "grin"]), { prop: ["hammer", ph(4, k)] }) });
      }
      burst("350k", "350,000 SIGNS!", "#ffe27a", [X_SIGNS - 0.4, 2.7, -3.0], T_350, 2.6, 84, -0.05);
      break;
    }
    case 8: {
      const oldX = X_BUS + 1.0 + (t > T_BOUGHT ? 2.6 * (t - T_BOUGHT) ** 2 : 0);
      if (oldX < X_BUS + 20) car(20, "busL", "#2a6ab8", oldX, -LANE, 1, 0, null);
      const nu = smooth((t - T_BUSES + 0.3) / 1.1), newX = lerp(X_BUS + 18, X_BUS - 0.5, nu);
      if (t > T_BUSES - 0.3) car(21, "busR", "#c8323a", newX, -LANE, -1, 0, null);
      if (t < T_1000) board("oldbus", "OLD BUS", "DOORS ON THE LEFT", [X_BUS + 0.6, 3.9, -2.4], 21.0, 2.6, "#d0e0ff");
      if (t < T_BOUGHT + 0.6) void 0;
      burst("1000", "1,000+ NEW BUSES!", "#ffe27a", [X_BUS - 0.4, 4.0, -2.4], T_1000, 2.8, 70, 0.05);
      board("doors", "DOORS ON", "THE OTHER SIDE", [X_BUS - 0.8, 1.3, -3.6], T_OTHER, 2.0, "#ffd0c8");
      break;
    }
    case 9: {
      traffic(flow(t, X_H, 3, 0, 5), "grin");
      for (let k = 0; k < 4; k++) walker(700 + k, X_H - 4 + 2.6 * k, 4.9 - 0.25 * (k % 2), "grin");
      const spots: V3[] = [[X_H, 4.2, 5.9], [X_H + 3, 5.6, 5.9], [X_H - 3.2, 3.8, 5.9], [X_H + 5.5, 3.6, 5.9], [X_H - 5.6, 5.4, 5.9], [X_H + 1.4, 7.0, 5.9], [X_H - 1.6, 6.4, 5.9], [X_H + 6.5, 6.6, 5.9], [X_H - 7, 3.4, 5.9], [X_H + 2.6, 1.6, -4.6], [X_H - 2.6, 1.6, -4.6]];
      spots.forEach((p, k) => icon(`h${k}`, 300, 300, hBadge, p, T_H + 0.12 * k + (k > 5 ? 0.5 : 0), 1.35, 1.35, 0, { yaw: Math.PI }));
      burst("everything", "ON EVERYTHING!", "#ffe27a", [X_H - 1.0, 2.0, -2.8], T_EVERYTHING, 2.4, 80, -0.06);
      break;
    }
    case 10: case 11: case 12: {
      traffic(switchCars(t, X_DAWN), ex(t, [0, "neutral"], [T_STOPPED, "stern"], [T_ROLLED, "nervous"], [T_WAITED, "tired"], [T_DROVE, "grin"]));
      if (id === 10) {
        board("date", "3 SEPTEMBER 1967", "", [X_DAWN, 4.8, 2.0], T_SEPT, 3.4, "#f4ead0");
        icon("clock450", 300, 300, clock(4, 50), [X_DAWN, 3.0, 2.0], T_450, 1.3, 1.3);
        burst("stop", "STOP!", "#ff8a6a", [X_DAWN, 1.8, -1.0], T_STOPPED, 1.8, 140, -0.08);
      } else if (id === 11) {
        const mm = 50 + Math.min(9, Math.floor((t - 31.33) * 2.4));
        icon(`clk${mm}`, 300, 300, clock(4, mm), [X_DAWN - 5.5, 2.9, 2.4], 0, 1.0, 1.0);
        board("careful", "CAREFULLY...", "", [X_DAWN - 4.0, 2.3, -0.8], T_ROLLED, 1.8, "#e0e8ff");
        board("wait", "...AND WAIT", "", [X_DAWN - 5.6, 1.7, 0.4], T_WAITED, 1.8, "#ffe8c0");
      } else {
        icon("clock500", 300, 300, clock(5, 0), [X_DAWN - 1.2, 3.3, 2.5], T_FIVE, 1.4, 1.4);
        burst("go", "GO!", "#b8f0b8", [X_DAWN - 1.4, 1.8, -0.6], T_DROVE, 1.6, 160, 0.08);
        card(out, "ksR", 300, 600, keepSign(true), [X_DAWN + 2.6, 1.1, -4.6], 0.75, 1.5, { yaw: Math.PI });
      }
      break;
    }
    case 13: {
      traffic(flow(t, X_TWIST, 3, 1, 5), "neutral");
      for (let k = 0; k < 3; k++) P({ i: 800 + k, o: FOLK[(k + 4) % FOLK.length], key: `folk${(k + 4) % FOLK.length}`, at: [X_TWIST + (k === 0 ? 3.0 : k === 1 ? -2.8 : -3.8), 0.14, -4.4 + 0.3 * k], fo: stand(ex(t, [0, "nervous"], [T_CHAOS, "shock"], [T_DOWN, "grin"])) });
      if (t < T_TWIST) icon("chaos", 400, 300, crashThought, [X_TWIST + 0.2, 2.9, -3.8], T_EXPECTED, 1.6, 1.2);
      if (t < T_TWIST) burst("chaosW", "CHAOS?", "#ff8a6a", [X_TWIST - 0.6, 1.9, -3.6], T_CHAOS, 0.9, 110, -0.08);
      burst("twist", "TWIST!", "#ffe27a", [X_TWIST + 1.3, 3.4, -3.2], T_TWIST, 1.0, 130, 0.08);
      icon("chart", 1000, 700, chart("ACCIDENTS", false, clamp01((t - T_ACCIDENTS) / 0.8)), [X_TWIST + 0.4, 2.6, -3.0], T_ACCIDENTS, 2.0, 1.4);
      burst("down", "DOWN!", "#b8f0b8", [X_TWIST + 0.4, 1.4, -3.4], T_DOWN, 0.9, 130, -0.06);
      break;
    }
    case 14: case 15: {
      const x = id === 14 ? 1.8 : nightCarX(t);
      const e: Expr = id === 14 ? ex(t, [0, "nervous"], [T_HOW, "shock"]) : ex(t, [0, "nervous"], [T_DANGEROUS, "shock"], [T_SLOW, "nervous"], [T_RELAX, "whistle"]);
      car(30, "car", CARC[4], x, -LANE, -1, 0, e);
      if (id === 14) {
        icon("why", 300, 300, question, [1.8, 2.6, -1.6], T_HOW, 0.7, 0.7);
        board("scary", "SCARIER ROAD", "", [0.6, 2.2, -0.4], T_SCARIER, 1.2, "#ffd0c8");
        board("safer", "= SAFER ROAD?", "", [0.4, 1.55, -0.2], T_SAFER, 1.2, "#b8f0b8");
      } else {
        if (t >= T_RISK - 0.3) { const k = pop(t, T_RISK - 0.3); card(out, "risk", 1000, 420, scroll("RISK", "COMPENSATION"), [x - 0.2, 2.6, -0.6], 1.9 * k, 0.8 * k); }
        board("danger", "FEELS DANGEROUS", "", [x, 2.05, -1.2], T_DANGEROUS, 1.1, "#ffd0c8");
        if (t < T_SAFE) board("slow", "SLOW DOWN", "", [x + 0.55, 1.35, -2.6], T_SLOW, 0.8, "#ffe27a");
        if (t < T_SAFE) board("attn", "PAY ATTENTION", "", [x - 0.55, 1.05, -2.6], T_ATTENTION, 0.9, "#d0e0ff");
        board("safe", "FEELS SAFE", "", [x, 2.05, -1.2], T_SAFE, 1.1, "#b8f0b8");
        burst("relax", "RELAX...", "#b8f0b8", [x, 1.45, -3.2], T_RELAX, 1.2, 110, 0.06);
      }
      break;
    }
    case 16: {
      traffic(flow(t, X_LATER, 3, 1, 9), "whistle", 40);
      // the crash: a car waiting to turn, the next one comes too fast
      const tc = T_CRASHES + 0.2, hit = t >= tc;
      car(50, "car", CARC[5], X_LATER - 1.0, -LANE, -1, 0, hit ? "dazed" : "neutral", 0, 0);
      const bx2 = hit ? X_LATER + 3.25 - 0.4 * smooth((t - tc) / 0.3) : X_LATER + 3.25 + 9 * (tc - t);
      car(51, "car", CARC[1], bx2, -LANE, -1, 0, hit ? "dazed" : "whistle", 0, hit ? 0.04 * Math.sin((t - tc) * 30) * Math.max(0, 1 - (t - tc) * 2) : 0);
      if (t < T_BACK - 0.3) board("later", "2 YEARS LATER", "", [X_LATER, 3.9, 1.0], T_TWO, 2.8, "#f4ead0");
      if (t < T_BACK - 0.3) board("safeagain", "FEELS SAFE AGAIN", "", [X_LATER - 0.2, 2.8, 0.4], T_AGAIN, 2.6, "#b8f0b8");
      burst("crash", "CRASH!", "#ff8a6a", [X_LATER + 1.2, 2.0, -2.4], tc, 2.0, 120, -0.1);
      if (hit) { for (let k = 0; k < 3; k++) dust(`cd${k}`, [X_LATER + 1.0 + 0.4 * k, 0.6, -LANE - 0.4], tc + 0.1 * k, 0.9); card(out, `st${ph(6)}`, 300, 200, stars(ph(6)), [X_LATER + 1.0, 1.8, -LANE - 0.3], 0.6, 0.4); }
      icon("chart2", 1000, 700, chart("ACCIDENTS", true, clamp01((t - T_BACK + 0.2) / 0.9)), [X_LATER - 0.6, 3.0, 1.6], T_BACK - 0.2, 3.4, 2.38);
      break;
    }
  }
  void bodySide; void CARD_K; void fxBurst; void shake; void clamp01; void T_SWEDES; void T_DIDIT; void T_ASKED; void T_SIGNS; void T_DOORS; void T_BIG; void T_EVERY; void T_DRIVERS; void T_CARS; void T_1000; void T_OVERNIGHT; void lerp; void BORDER_Z; void say;
  return out;
};
export { FPS };
