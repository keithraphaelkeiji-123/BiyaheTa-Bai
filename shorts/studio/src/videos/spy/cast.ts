// "Tarrare's Spy Mission" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxPuff, fxBurst, fxStars, fxNote, fxDrum, fxSplash, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, SHOTS, V3, clamp01, smooth, h, FRONT, VILLAGE, GUARD, GEN1, TAR1, BARREL, RATION, GTENT, MED,
  T_SECRET1, T_STOMACH, T_CORKS, T_STONES, T_BASKET, T_APPLES, T_JOINED, T_FOUR, T_ENOUGH, T_IDEA, T_IF, T_SECRET2,
  T_SEALED, T_BOX, T_GULP, T_DOWN, T_CROSSED, T_DISGUISE, T_PROBLEM, T_GERMAN1, T_SUSP, T_PRUSS, T_NOTHING, T_WAITED,
  T_OPENED, T_MSG, T_CONFIRM, T_ARRIVED, T_TEST, T_FAKE, T_BACK, T_SPOF, T_WEAK1, T_WEAK2, T_HELLO, T_GERMAN2,
  T_BEGGED, T_CURE, T_DONE, T_STOMACH2,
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
/** Tarrare: shaggy ginger hair; army blues, a show shirt, and the peasant disguise (cap + stuck-on moustache) */
const TAR_ARMY: Outfit = { jacket: "#2a4aa0", pants: "#ece6d6", boots: "#1f1a20", hat: "hair", hair: "#b8642a", belt: "#f0ece0", buttons: "#e8c45a", skin: SK[1] };
const TAR_SHOW: Outfit = { jacket: "#c8503a", pants: "#5a4a3a", boots: "#3a2a20", hat: "hair", hair: "#b8642a", skin: SK[1] };
const TAR_PEASANT: Outfit = { jacket: "#8a6a3a", pants: "#6a5a3a", boots: "#3a2a20", hat: "cap", cap: "#5a4a2a", moustache: "#5a3418", skin: SK[1] };
const GENERAL: Outfit = { jacket: "#22346e", pants: "#f0ece0", boots: "#121014", hat: "shako_tall", sash: "#d0343a", sword: true, moustache: "#4a3020", buttons: "#e8c45a", skin: SK[0] };
const FRENCH: Outfit[] = [
  { jacket: "#2a4aa0", pants: "#ece6d6", boots: "#1f1a20", hat: "shako", belt: "#f0ece0", rifle: true, skin: SK[0], moustache: "#4a3020" },
  { jacket: "#2a4aa0", pants: "#ece6d6", boots: "#1f1a20", hat: "shako", belt: "#f0ece0", rifle: true, skin: SK[2] },
  { jacket: "#2a4aa0", pants: "#ece6d6", boots: "#1f1a20", hat: "shako", belt: "#f0ece0", skin: SK[3], build: "stout" },
  { jacket: "#2a4aa0", pants: "#ece6d6", boots: "#1f1a20", hat: "hair", hair: "#3a2a22", belt: "#f0ece0", skin: SK[1] },
];
const COOK: Outfit = { jacket: "#e8e2d4", pants: "#4a4a52", boots: "#1f1a20", hat: "cap", cap: "#f4f0e6", moustache: "#2a1e16", skin: SK[2], build: "stout" };
const PRUSS: Outfit[] = [
  { jacket: "#1e2440", pants: "#d8d2c0", boots: "#121014", hat: "shako_tall", belt: "#e8e2d4", rifle: true, moustache: "#2a1e16", skin: SK[0] },
  { jacket: "#1e2440", pants: "#d8d2c0", boots: "#121014", hat: "shako_tall", belt: "#e8e2d4", rifle: true, skin: SK[2] },
  { jacket: "#1e2440", pants: "#d8d2c0", boots: "#121014", hat: "shako_tall", belt: "#e8e2d4", rifle: true, moustache: "#8a5a30", skin: SK[1], build: "stout" },
];
const OFFICER: Outfit = { jacket: "#1e2440", pants: "#d8d2c0", boots: "#121014", hat: "shako_tall", sash: "#e8c45a", sword: true, moustache: "#3a2a1a", buttons: "#e8c45a", skin: SK[0], build: "stout" };
const FOLK: Outfit[] = [
  { jacket: "#6b5a3a", pants: "#4a4a3a", boots: "#3a2a20", hat: "cap", cap: "#3a5a3a", skin: SK[1], moustache: "#4a3020" },
  { jacket: "#5a6a8a", dress: "#d9c8a8", pants: "#3b3f52", boots: "#3a2a20", hat: "bonnet", skin: SK[0] },
  { jacket: "#8a3a3a", pants: "#3f4a3a", boots: "#3a2a20", hat: "hair", hair: "#d8c070", skin: SK[2], build: "stout" },
  { jacket: "#3f6a5a", dress: "#c84a3a", pants: "#3b3f52", boots: "#3a2a20", hat: "bonnet", skin: SK[1] },
  { jacket: "#a87a3a", pants: "#2f3a52", boots: "#3a2a20", hat: "cap", cap: "#7a2a2a", skin: SK[3] },
];
const SURGEON: Outfit = { jacket: "#2a2a2e", pants: "#3a3a40", boots: "#121014", hat: "hair", hair: "#e8e8e8", moustache: "#e8e8e8", buttons: "#c8c8c8", skin: SK[0], build: "stout" };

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
/** a manila folder stamped TOP SECRET, 600 x 420 */
const folder = (p: Pen) => {
  p.poly([[30, 60], [220, 60], [250, 30], [570, 30], [570, 400], [30, 400]], "#e2c27a", 12);
  p.poly([[30, 110], [570, 110], [570, 400], [30, 400]], "#ecd08e", 10);
  const g = p.g; g.save(); g.translate(300, 255); g.rotate(-0.12);
  g.strokeStyle = "#c8323a"; g.lineWidth = 14; g.strokeRect(-235, -85, 470, 170);
  label(p, "TOP", 0, -36, 70, "#c8323a"); label(p, "SECRET", 0, 40, 78, "#c8323a"); g.restore();
};
/** a red dashed target ring with an arrow, 400 x 400 */
const target = (p: Pen) => {
  const g = p.g; g.setLineDash([34, 22]); g.strokeStyle = "#e03a3a"; g.lineWidth = 22; g.beginPath(); g.ellipse(200, 220, 150, 150, 0, 0, 7); g.stroke(); g.setLineDash([]);
  p.line([[370, 20], [300, 90]], "#e03a3a", 26); p.poly([[262, 70], [322, 130], [262, 136]], "#e03a3a", 8);
};
const cork = (p: Pen) => { p.poly([[50, 40], [150, 40], [140, 160], [60, 160]], "#c89a5a", 10); p.ell(100, 40, 50, 16, "#d8b070", 8); for (const [x, y] of [[80, 90], [115, 120], [95, 140]]) p.dot(x, y, 6, "#8a6a3a"); };
const stone = (p: Pen) => { p.poly([[30, 110], [60, 50], [130, 30], [180, 80], [170, 150], [90, 170]], "#9a9a98", 10); p.stroke([[80, 70], [110, 60]], 6, "#c8c8c4"); };
const apple = (p: Pen) => { p.ell(100, 110, 70, 64, "#d8403a", 10); p.stroke([[100, 50], [108, 20]], 9); p.ell(130, 34, 22, 10, "#5aa04a", 6, 0, 360, -20); p.g.fillStyle = "rgba(255,255,255,0.45)"; p.g.beginPath(); p.g.ellipse(74, 88, 12, 20, 0.4, 0, 7); p.g.fill(); };
/** a wicker basket heaped with apples, 400 x 340 */
const basket = (p: Pen) => {
  for (const [x, y] of [[120, 120], [200, 100], [280, 120], [160, 80], [240, 74]]) { p.ell(x, y, 50, 46, "#d8403a", 9); p.stroke([[x, y - 46], [x + 5, y - 64]], 7); }
  p.poly([[40, 140], [360, 140], [320, 320], [80, 320]], "#c8904a", 12);
  const g = p.g; g.strokeStyle = "#9a6a30"; g.lineWidth = 6;
  for (let y = 170; y < 320; y += 30) { g.beginPath(); g.moveTo(50 + (y - 140) * 0.22, y); g.lineTo(350 - (y - 140) * 0.22, y); g.stroke(); }
  for (let x = 90; x < 330; x += 40) { g.beginPath(); g.moveTo(x, 145); g.lineTo(x + (200 - x) * 0.08, 315); g.stroke(); }
};
/** a comic word burst: jagged star with text, 500 x 400 */
const wordBurst = (text: string, fill: string, px = 120) => (p: Pen) => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, r = i % 2 ? 190 : 140 + 20 * Math.sin(i * 2.7); pts.push([250 + r * 1.2 * Math.cos(a), 200 + r * 0.95 * Math.sin(a)]); }
  p.poly(pts, fill, 12); label(p, text, 250, 205, px);
};
const bowl = (full: boolean) => (p: Pen) => {
  if (full) p.ell(150, 70, 110, 30, "#c89a4a", 8);
  p.poly([[30, 70], [270, 70], [230, 170], [70, 170]], "#9aa0a8", 10); p.ell(150, 70, 120, 26, full ? "#d8a850" : "#6a6e76", 9);
  if (full) for (const [x, y] of [[110, 62], [170, 58], [140, 74]]) p.ell(x, y, 16, 9, "#e8c070", 0);
};
/** stomach growl: three jagged lines, 300 x 300 */
const growl = (k: number) => (p: Pen) => {
  for (let j = 0; j < 3; j++) {
    const pts: [number, number][] = []; const r = 70 + j * 40;
    for (let i = 0; i <= 8; i++) { const a = -0.7 + (i / 8) * 1.4; pts.push([150 + (r + (i % 2 ? 12 : -12) * (k % 2 ? 1 : -1)) * Math.cos(a), 150 + (r + (i % 2 ? 12 : -12)) * Math.sin(a)]); }
    p.line(pts, "#ffffff", 13);
  }
};
const bulb = (p: Pen) => {
  const g = p.g; g.strokeStyle = "#ffe27a"; g.lineWidth = 12; g.lineCap = "round";
  for (let i = 0; i < 8; i++) { const a = -Math.PI + (i / 7) * Math.PI; g.beginPath(); g.moveTo(150 + 120 * Math.cos(a), 130 + 120 * Math.sin(a)); g.lineTo(150 + 150 * Math.cos(a), 130 + 150 * Math.sin(a)); g.stroke(); }
  p.ell(150, 130, 78, 82, "#fff2a0", 12); p.poly([[115, 200], [185, 200], [180, 260], [120, 260]], "#9aa0a8", 10);
  p.stroke([[118, 222], [182, 222]], 7); p.stroke([[120, 242], [180, 242]], 7);
};
/** a sealed letter: envelope with a red wax seal, 400 x 280 */
const letter = (p: Pen) => {
  p.poly([[20, 20], [380, 20], [380, 260], [20, 260]], "#f6eedc", 12);
  p.stroke([[20, 20], [200, 150], [380, 20]], 9);
  p.ell(200, 150, 40, 40, "#c8323a", 9); label(p, "S", 200, 152, 44, "#7a1a1a");
};
/** the little wooden box, closed or open (lid back, paper peeking), 360 x 300 */
const box = (open: boolean) => (p: Pen) => {
  if (open) { p.poly([[50, 40], [310, 40], [300, 120], [60, 120]], "#b8804a", 10); p.poly([[110, 70], [250, 60], [256, 160], [116, 166]], "#f6eedc", 8); }
  p.poly([[40, 130], [320, 130], [310, 280], [50, 280]], "#a8703a", 12);
  if (!open) { p.poly([[30, 100], [330, 100], [320, 140], [40, 140]], "#c08448", 10); }
  const g = p.g; g.strokeStyle = "rgba(90,50,20,0.5)"; g.lineWidth = 5; for (const y of [175, 215, 250]) { g.beginPath(); g.moveTo(60, y); g.lineTo(300, y); g.stroke(); }
  p.poly([[160, 150], [200, 150], [200, 190], [160, 190]], "#e8c45a", 7);
};
/** the border sign: FRANCE <- | -> PRUSSIA, 800 x 300 */
const borderSign = (p: Pen) => {
  p.poly([[20, 40], [380, 40], [380, 260], [20, 260]], "#2a4aa0", 12); label(p, "FRANCE", 200, 150, 80, "#ffffff");
  p.poly([[420, 40], [780, 40], [780, 260], [420, 260]], "#1e1e24", 12); label(p, "PRUSSIA", 600, 150, 76, "#ffffff");
};
/** a speech bubble with a tail toward bottom-left (or right when mirrored), 700 x 400 */
const bubble = (text: string, px = 96, fill = "#ffffff") => (p: Pen) => {
  p.poly([[140, 300], [90, 380], [230, 300]], fill, 10);
  p.ell(350, 170, 320, 140, fill, 12);
  p.poly([[150, 296], [222, 296], [100, 366]], fill, 0);
  label(p, text, 350, 172, px);
};
const quest = (text: string, col = "#ffe27a") => (p: Pen) => { label(p, text, 150, 150, 230, INKC); label(p, text, 146, 144, 210, col); };
/** wall clock face with the minute hand at angle a, 400 x 400 */
const clock = (a: number) => (p: Pen) => {
  p.ell(200, 200, 170, 170, "#f4ecd6", 14); p.ell(200, 200, 186, 186, null, 10);
  for (let i = 0; i < 12; i++) { const b = (i / 12) * Math.PI * 2; p.stroke([[200 + 135 * Math.cos(b), 200 + 135 * Math.sin(b)], [200 + 155 * Math.cos(b), 200 + 155 * Math.sin(b)]], 9); }
  p.stroke([[200, 200], [200 + 120 * Math.sin(a), 200 - 120 * Math.cos(a)]], 12); p.stroke([[200, 200], [200 + 70 * Math.sin(a / 12), 200 - 70 * Math.cos(a / 12)]], 16); p.dot(200, 200, 14);
};
/** the message itself: TOP SECRET heading, then (body) the line asking to confirm it arrived, 700 x 560 */
const message = (body: boolean) => (p: Pen) => {
  p.poly([[30, 30], [670, 40], [660, 530], [40, 520]], "#f6eedc", 12);
  label(p, "TOP SECRET", 350, 105, 76, "#c8323a"); p.stroke([[80, 160], [620, 164]], 6, "#c8323a");
  if (body) { label(p, "Please confirm", 350, 260, 66); label(p, "this message", 350, 345, 66); label(p, "arrived.", 350, 430, 66); }
  else for (let y = 230; y < 480; y += 50) p.stroke([[90, y], [610, y + 2]], 8, "#d8ccb0");
};
const stampTest = (p: Pen) => {
  const g = p.g; g.save(); g.translate(250, 140); g.rotate(-0.18); g.strokeStyle = "#c8323a"; g.lineWidth = 20; g.strokeRect(-220, -95, 440, 190);
  label(p, "TEST", 0, 4, 150, "#c8323a"); g.restore();
};
/** the "BANG!" flag that pops out of a trick musket, 400 x 300 */
const bangFlag = (p: Pen) => { p.stroke([[40, 290], [40, 30]], 12); p.poly([[40, 30], [380, 40], [370, 190], [40, 180]], "#fff6c8", 10); label(p, "BANG!", 208, 112, 92, "#c8323a"); };
const scroll = (text1: string, text2: string) => (p: Pen) => {
  p.poly([[60, 40], [940, 40], [940, 380], [60, 380]], "#f4e6c4", 12);
  p.ell(60, 210, 30, 175, "#e0cfa4", 10); p.ell(940, 210, 30, 175, "#e0cfa4", 10);
  label(p, text1, 500, 150, 100, "#3a2410"); label(p, text2, 500, 285, 110, "#3a2410");
};
/** a chain of 5 links; the middle one thin and (weak > 0) red and cracking, 1000 x 320 */
const chain = (weak: number) => (p: Pen) => {
  for (let i = 0; i < 5; i++) {
    const x = 120 + i * 190, mid = i === 2;
    const col = mid && weak ? "#e05a3a" : "#9aa4b4";
    p.ell(x, 160, 105, 70, null, mid ? 9 : 30);
    const g = p.g; g.strokeStyle = col; g.lineWidth = mid ? 6 : 20; g.beginPath(); g.ellipse(x, 160, 105, 70, 0, 0, 7); g.stroke();
  }
  if (weak > 1) { p.stroke([[480, 80], [500, 120], [470, 150], [505, 190]], 8, "#ffe27a"); }
};
const bottle = (p: Pen) => {
  p.poly([[110, 20], [190, 20], [190, 70], [110, 70]], "#c8a070", 8);
  p.poly([[100, 70], [200, 70], [250, 160], [250, 370], [50, 370], [50, 160]], "#6aa08a", 12);
  p.poly([[70, 200], [230, 200], [230, 300], [70, 300]], "#f6eedc", 8); label(p, "CURE", 150, 252, 56);
};
const capFly = (p: Pen) => { p.ell(100, 110, 80, 56, "#5a4a2a", 10, 180, 360); p.poly([[20, 110], [190, 110], [200, 130], [30, 130]], "#4a3a22", 8); };
const mous = (p: Pen) => { p.poly([[20, 60], [100, 30], [180, 60], [150, 80], [100, 62], [50, 80]], "#5a3418", 8); };

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const F = (x: number, y: number, z: number) => h(FRONT, x, y, z);
  const Vv = (x: number, y: number, z: number) => h(VILLAGE, x, y, z);
  const Gg = (x: number, y: number, z: number) => h(GUARD, x, y, z);
  /** an item that flies from a to b between t0 and t0 + dur, then vanishes (swallowed) */
  const fly = (key: string, cw: number, ch: number, draw: (p: Pen) => void, a: V3, b: V3, t0: number, dur: number, w: number, hh2: number) => {
    if (t < t0 || t > t0 + dur) return;
    const u = smooth((t - t0) / dur), arc = Math.sin(u * Math.PI) * 0.35, k = 1 - 0.5 * u;
    card(out, key, cw, ch, draw, [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + arc, a[2] + (b[2] - a[2]) * u], w * k, hh2 * k, { rot: u * 3 });
  };
  const camp = (n: number, base: number) => { // soldiers strolling about the camp in the background
    for (let k = 0; k < n; k++) {
      const x = -14 + 7 * k + 0.6 * Math.sin(t * 0.4 + k) * 3, z = 7 + 3.5 * (k % 3);
      P({ i: base + k, o: FRENCH[k % 4], key: `fr${k % 4}`, at: [x, 0, z], fo: stroll(t, base + k, k % 2 ? "smile" : "neutral", 1.2) });
    }
  };
  switch (id) {
    case 1: {
      camp(6, 300);
      P({ i: 1, o: GENERAL, key: "general", at: GEN1, fo: stand(ex(t, [0, "stern"], [T_SECRET1, "proud"]), { prop: t > T_SECRET1 - 0.2 ? "paperUp" : null }) });
      P({ i: 2, o: TAR_ARMY, key: "tarArmy", at: TAR1, fo: stand(ex(t, [0, "smile"], [5.2, "nervous"], [T_STOMACH, "shock"]), { tilt: t > T_STOMACH ? shake(t, 2, 3) : 0 }) });
      if (t >= T_SECRET1) { const k = pop(t, T_SECRET1); card(out, "folder", 600, 420, folder, [GEN1[0] + 0.15, 2.45, GEN1[2] - 0.1], 0.9 * k, 0.63 * k, { rot: 0.06 }); }
      if (t >= T_STOMACH - 0.1) { const k = pop(t, T_STOMACH - 0.1); card(out, "target", 400, 400, target, [TAR1[0] + 0.02, 0.92, TAR1[2] - 0.2], 0.62 * k, 0.62 * k); }
      for (let k = 0; k < 3; k++) P({ i: 10 + k, o: FRENCH[k], key: `fr${k}`, at: [-3.2 + 2.4 * k, 0, 3.2 + (k % 2)], fo: stand(k % 2 ? "grin" : "neutral") });
      break;
    }
    case 2: {
      const tar: V3 = [BARREL[0] - 0.2, 0, BARREL[2] + 0.3], mouth: V3 = [tar[0], 1.52, tar[2] - 0.12], top: V3 = [BARREL[0] + 0.9, 1.05, BARREL[2] - 0.1];
      const gulpE = (t0: number): Expr | null => (t >= t0 - 0.12 && t < t0 + 0.25 ? "shock" : null);
      const e = gulpE(T_CORKS) ?? gulpE(T_STONES) ?? (t >= T_BASKET - 0.1 && t < T_APPLES + 0.4 ? "shock" : null) ?? ex(t, [0, "grin"], [8.4, "proud"], [T_APPLES + 0.4, "laugh"]);
      P({ i: 3, o: TAR_SHOW, key: "tarShow", at: tar, fo: stand(e, { tilt: shake(t, 3, 1.5) }) });
      fly("cork", 200, 200, cork, top, mouth, T_CORKS - 0.35, 0.33, 0.26, 0.26);
      fly("stone", 200, 200, stone, top, mouth, T_STONES - 0.18, 0.2, 0.3, 0.3);
      if (t >= T_BASKET - 0.1 && t < T_APPLES + 0.35) {
        const u = clamp01((t - (T_BASKET - 0.1)) / (T_APPLES + 0.35 - T_BASKET + 0.1)), k = u < 0.85 ? pop(t, T_BASKET - 0.1) : 1 - (u - 0.85) / 0.15;
        card(out, "basket", 400, 340, basket, [mouth[0] + 0.05, mouth[1] + 0.55 - 0.45 * smooth((u - 0.6) / 0.4), mouth[2] - 0.05], 0.75 * k, 0.64 * k, { rot: 0.4 * smooth((u - 0.5) / 0.5) });
        if (u > 0.4) for (let j = 0; j < 4; j++) fly(`apple`, 200, 200, apple, [mouth[0] + 0.1, mouth[1] + 0.5, mouth[2]], mouth, T_BASKET + 0.35 + j * 0.22, 0.2, 0.17, 0.17);
      }
      if (t >= T_APPLES + 0.4 && t < T_APPLES + 1.2) { const k = pop(t, T_APPLES + 0.4); card(out, "gulp1", 500, 400, wordBurst("GULP!", "#ffe27a"), [mouth[0] - 0.55, 2.2, mouth[2]], 0.8 * k, 0.64 * k, { rot: 0.12 }); }
      for (let k = 0; k < 4; k++) P({ i: 20 + k, o: FRENCH[k], key: `fr${k}`, at: [BARREL[0] - 3.0 + 1.6 * k + (k > 1 ? 1.6 : 0), 0, BARREL[2] + 2.2 + 0.5 * (k % 2)], fo: stand(t > T_STONES ? (k % 2 ? "laugh" : "shock") : "grin") });
      break;
    }
    case 3: {
      const tar: V3 = [RATION[0], 0, RATION[2] + 0.3];
      const e = ex(t, [0, "grin"], [T_FOUR, "lick"], [T_ENOUGH - 0.3, "sad"], [T_ENOUGH + 0.2, "pained"]);
      P({ i: 4, o: TAR_ARMY, key: "tarArmy", at: tar, fo: stand(e, { prop: "plate" }) });
      for (let k = 1; k <= 4; k++) P({ i: 30 + k, o: FRENCH[k % 4], key: `fr${k % 4}`, at: [RATION[0] + 1.15 * k, 0, RATION[2] + 0.3 + 0.15 * (k % 2)], fo: stand(t > T_ENOUGH ? "shock" : (["neutral", "smile", "neutral", "tired"] as Expr[])[k - 1], { prop: "plate" }) });
      P({ i: 35, o: COOK, key: "cook", at: [RATION[0] + 1.9, 0, RATION[2] + 2.3], blob: false, fo: stand(ex(t, [0, "neutral"], [T_FOUR, "shock"]), { prop: "ladle" }) });
      if (t >= T_FOUR) {
        const empty = t >= T_ENOUGH - 0.2;
        for (let j = 0; j < 4; j++) { const k = pop(t, T_FOUR + j * 0.08); if (k > 0) card(out, `bowl${empty ? 0 : 1}`, 300, 200, bowl(!empty), [tar[0] - 0.45 + 0.3 * j, 2.2 + 0.08 * (j % 2), tar[2] - 0.15], 0.3 * k, 0.2 * k); }
        const k = pop(t, T_FOUR + 0.3); card(out, "x4", 500, 400, wordBurst("x4", "#ffe27a", 170), [tar[0] - 0.05, 2.65, tar[2] - 0.15], 0.52 * k, 0.42 * k, { rot: -0.1 });
      }
      if (t >= T_ENOUGH) { const ph = Math.floor(t * 10) % 2; card(out, `growl${ph}`, 300, 300, growl(ph), [tar[0] + 0.32, 0.98, tar[2] - 0.2], 0.45, 0.45, { soft: true }); }
      break;
    }
    case 4: case 5: {
      const gen: V3 = [GTENT[0] + (id === 4 ? -0.1 : 0.15), 0, GTENT[2] - 0.7], tar: V3 = [GTENT[0] - (id === 4 ? 1.2 : 1.0), 0, GTENT[2] - 0.75];
      const gE = id === 4 ? ex(t, [0, "stern"], [T_IDEA, "grin"], [T_IF, "proud"]) : ex(t, [0, "proud"], [T_DOWN, "laugh"]);
      P({ i: 5, o: GENERAL, key: "general", at: gen, fo: stand(gE, { prop: id === 4 && t > T_IF ? "point" : id === 5 && t < T_BOX ? "paper" : null }) });
      const tE = id === 4 ? ex(t, [0, "neutral"], [T_IF, "nervous"], [T_SECRET2, "lick"]) : (t >= T_GULP - 0.1 && t < T_DOWN ? "shock" : ex(t, [0, "nervous"], [T_DOWN, "proud"]));
      P({ i: 6, o: TAR_ARMY, key: "tarArmy", at: tar, fo: stand(tE, { tilt: id === 5 && t > T_DOWN ? shake(t, 6, 2) : 0 }) });
      if (id === 4) {
        if (t >= T_IDEA) { const k = pop(t, T_IDEA); card(out, "bulb", 300, 300, bulb, [gen[0], 2.55, gen[2] - 0.1], 0.55 * k, 0.55 * k); }
        if (t >= T_SECRET2) { const k = pop(t, T_SECRET2); card(out, "letter", 400, 280, letter, [GTENT[0] - 0.65, 2.15, gen[2] - 0.2], 0.62 * k, 0.43 * k, { rot: -0.1 }); }
        for (let k = 0; k < 2; k++) P({ i: 40 + k, o: FRENCH[k], key: `fr${k}`, at: [GTENT[0] + 2.4 - 4.8 * k, 0, GTENT[2] + 0.2], fo: stand("stern") });
      } else {
        const tb: V3 = [GTENT[0] - 0.4, 0.86, GTENT[2] - 1.35];
        if (t < T_BOX) { const k = pop(t, T_SEALED); card(out, "letter", 400, 280, letter, [tb[0] + 0.1, tb[1] + 0.2, tb[2]], 0.4 * k, 0.28 * k, { rot: 0.1 }); }
        if (t >= T_BOX - 0.1 && t < T_GULP) { const k = pop(t, T_BOX - 0.1); card(out, "boxC", 360, 300, box(false), [tb[0] - 0.05, tb[1] + 0.17, tb[2]], 0.38 * k, 0.32 * k); }
        if (t >= T_BOX - 0.1 && t < T_BOX + 0.5) { const v = q((t - T_BOX + 0.1) / 0.6, 30); card(out, `puff${v}`, 300, 300, (p) => fxPuff(p, v), [tb[0] - 0.05, tb[1] + 0.25, tb[2] - 0.05], 0.9, 0.9, { soft: true }); }
        fly("boxC", 360, 300, box(false), [tb[0] - 0.05, tb[1] + 0.17, tb[2]], [tar[0], 1.5, tar[2] - 0.12], T_GULP, 0.42, 0.38, 0.32);
        if (t >= T_DOWN - 0.05 && t < T_DOWN + 0.75) { const k = pop(t, T_DOWN - 0.05); card(out, "gulp2", 500, 400, wordBurst("GULP!", "#ffe27a"), [tar[0] + 0.35, 1.95, tar[2] - 0.3], 0.55 * k, 0.44 * k, { rot: -0.12 }); }
      }
      break;
    }
    case 6: {
      const x = 4.4 - 6.0 * ((t - 28.0) / 4.0), disguised = t >= T_DISGUISE + 0.05;
      P({ i: 7, o: disguised ? TAR_PEASANT : TAR_ARMY, key: disguised ? "tarPeasant" : "tarArmy", at: F(x, 0, 0.2), fo: stroll(t, 7, ex(t, [0, "whistle"], [T_DISGUISE + 0.3, "proud"]), 1.6) });
      if (t >= T_DISGUISE - 0.15 && t < T_DISGUISE + 0.5) { const v = q((t - T_DISGUISE + 0.15) / 0.65, 30); card(out, `puff${v}`, 300, 300, (p) => fxPuff(p, v), F(x, 1.2, 0.0), 1.8, 1.8, { soft: true }); }
      card(out, "border", 800, 300, borderSign, F(0.2, 3.35, 2.18), 1.3, 0.49, { yaw: Math.PI });
      P({ i: 80, o: PRUSS[0], key: "pr0", at: F(-2.3, 0, 1.9), fo: stand(t > T_DISGUISE + 0.4 ? "sleep" : "tired") });
      break;
    }
    case 7: {
      const tar = Vv(-0.6, 0, 0.4), loc = Vv(0.75, 0, 0.55);
      P({ i: 8, o: TAR_PEASANT, key: "tarPeasant", at: tar, fo: stand(ex(t, [0, "smile"], [T_PROBLEM, "nervous"], [33.9, "dazed"], [T_GERMAN1, "shock"]), { tilt: t > T_GERMAN1 ? shake(t, 8, 2) : 0 }) });
      P({ i: 90, o: FOLK[0], key: "folk0", at: loc, fo: stand(ex(t, [0, "grin"], [T_GERMAN1, "stern"])) });
      if (t >= 32.35 && t < 33.9) { const k = pop(t, 32.35); card(out, "guten", 700, 400, bubble("Guten Tag!", 96), [loc[0] - 0.3, 2.3, loc[2] - 0.2], 0.9 * k, 0.51 * k); }
      if (t >= 33.9) { const k = pop(t, 33.9); card(out, "dots", 700, 400, bubble("...?", 150), [tar[0] + 0.05, 2.0, tar[2] - 0.25], 0.55 * k, 0.31 * k); }
      for (let k = 0; k < 3; k++) P({ i: 91 + k, o: FOLK[(k + 1) % 5], key: `folk${(k + 1) % 5}`, at: Vv(-7 + 5 * k + 0.6 * (t - 32), 0, 2.6 + 0.9 * (k % 2)), fo: stroll(t, 91 + k, "neutral", 1.2) });
      break;
    }
    case 8: {
      const tar = Vv(-0.4, 0, 0.4);
      P({ i: 8, o: TAR_PEASANT, key: "tarPeasant", at: tar, fo: stand(ex(t, [0, "nervous"], [T_PRUSS, "shock"]), { tilt: shake(t, 8, t > T_PRUSS ? 4 : 1.5) }) });
      const ring: V3[] = [Vv(1.0, 0, 0.9), Vv(0.6, 0, 2.0), Vv(-1.7, 0, 1.6)];
      ring.forEach((at, k) => P({ i: 90 + k, o: FOLK[k], key: `folk${k}`, at, fo: stand(ex(t, [0, "neutral"], [T_SUSP + 0.1 * k, "stern"]), { prop: k === 0 && t > T_SUSP ? "point" : null }) }));
      if (t >= T_SUSP) for (let k = 0; k < 3; k++) { const kk = pop(t, T_SUSP + 0.1 * k); card(out, "qm", 300, 300, quest("?!"), [ring[k][0], 2.45, ring[k][2] - 0.1], 0.42 * kk, 0.42 * kk); }
      const u = smooth((t - 36.4) / 2.0);
      for (let k = 0; k < 3; k++) {
        const at = Vv(-8.5 + (7.4 - 0.9 * k) * u, 0, -0.3 + 0.8 * k);
        P({ i: 100 + k, o: PRUSS[k], key: `pr${k}`, at, fo: u < 1 ? { mode: "march", phase: q((t * 1.8 + 0.3 * k) % 1, 24), lift: 40, expr: "stern" } : stand("stern") });
      }
      if (t >= T_PRUSS) { const v = clamp01((t - T_PRUSS) / 0.5); if (v < 1) card(out, `burst${q(v, 30)}`, 500, 500, (p) => fxBurst(p, q(v, 30), "#fff3b0"), Vv(-1.2, 1.4, 0.1), 2.2, 2.2); }
      break;
    }
    case 9: {
      const tar = Gg(-1.6, 0.08, 1.4);
      P({ i: 9, o: TAR_PEASANT, key: "tarPeasant", at: tar, blob: false, fo: sit(ex(t, [0, "nervous"], [T_WAITED, "whistle"]), 2 * Math.sin(t * 3)) });
      P({ i: 110, o: OFFICER, key: "officer", at: Gg(0.2, 0, 1.4), fo: stand(ex(t, [0, "stern"], [T_NOTHING, "dazed"], [T_WAITED, "tired"])) });
      P({ i: 111, o: PRUSS[1], key: "pr1", at: Gg(1.6, 0, 1.9), fo: stand(ex(t, [0, "stern"], [T_WAITED, "tired"])) });
      if (t >= 39.4 && t < T_WAITED) { const k = pop(t, 39.4); card(out, "qm2", 300, 300, quest("?"), Gg(0.25, 2.45, 1.2), 0.45 * k, 0.45 * k); }
      const a = t < T_WAITED ? 0.3 : 0.3 + (t - T_WAITED) * 9;
      card(out, `clock${q(a % (Math.PI * 2), 12)}`, 400, 400, clock(q(a % (Math.PI * 2), 12)), Gg(-0.7, 2.95, 3.93), 0.75, 0.75, { yaw: Math.PI });
      break;
    }
    case 10: {
      const opened = t >= T_OPENED;
      P({ i: 9, o: TAR_PEASANT, key: "tarPeasant", at: Gg(-1.05, 0, 1.15), fo: stand(ex(t, [0, "nervous"], [T_MSG, "whistle"], [T_ARRIVED, "smile_closed"])) });
      P({ i: 110, o: OFFICER, key: "officer", at: Gg(0.95, 0, 1.0), fo: stand(ex(t, [0, "stern"], [T_OPENED, "grin"], [T_CONFIRM, "dazed"], [T_ARRIVED, "shock"]), { tilt: t > T_ARRIVED ? shake(t, 11, 3) : 0 }) });
      card(out, `box${opened ? 1 : 0}`, 360, 300, box(opened), Gg(0, 1.08, 0.35), 0.4, 0.33);
      if (t >= T_OPENED && t < T_OPENED + 0.5) { const v = q((t - T_OPENED) / 0.5, 30); card(out, `burst${v}`, 500, 500, (p) => fxBurst(p, v, "#fff3b0"), Gg(0, 1.2, 0.3), 1.0, 1.0); }
      if (t >= T_MSG) { const k = pop(t, T_MSG); const body = t >= T_CONFIRM - 0.05; card(out, `msg${body ? 1 : 0}`, 700, 560, message(body), Gg(0, 1.9, 0.3), 0.95 * k, 0.76 * k, { rot: 0.03 }); }
      break;
    }
    case 11: {
      const run2 = t >= T_BACK;
      const tx = run2 ? -0.1 - 3.5 * (t - T_BACK) : -0.1;
      P({ i: 12, o: TAR_PEASANT, key: "tarPeasant", at: Vv(tx, 0, 4.7), fo: run2 ? stroll(t, 12, "relief_open", 3.2) : stand(ex(t, [0, "nervous"], [50.5, "shock"], [T_FAKE + 0.3, "dazed"]), { tilt: shake(t, 12, t < T_FAKE ? 2.5 : 0.8) }) });
      P({ i: 120, o: OFFICER, key: "officer", at: Vv(4.1, 0, 3.9), fo: stand(ex(t, [0, "stern"], [T_FAKE, "laugh"]), { prop: "point" }) });
      for (let k = 0; k < 3; k++) {
        const at = Vv(3.3 - 0.8 * k, 0, 2.0 + 0.3 * k);
        P({ i: 121 + k, o: PRUSS[k], key: `pr${k}`, at, fo: stand(ex(t, [0, "stern"], [T_FAKE + 0.2, "laugh"])) });
        if (t >= T_FAKE) { const kk = pop(t, T_FAKE + 0.05 * k); card(out, "bang", 400, 300, bangFlag, [at[0] - 0.25, 2.25 + 0.1 * k, at[2] - 0.1], 0.6 * kk, 0.45 * kk, { rot: 0.15 - 0.1 * k }); }
      }
      if (t >= T_TEST && t < 50.8) { const k = pop(t, T_TEST); card(out, "test", 500, 280, stampTest, Vv(0.8, 2.7, 3.2), 1.25 * k, 0.7 * k); }
      if (run2) { const v = q(clamp01((t - T_BACK) / 0.6), 30); if (v < 1) card(out, `puff${v}`, 300, 300, (p) => fxPuff(p, v), Vv(-0.1, 0.5, 4.6), 1.4, 1.4, { soft: true }); }
      break;
    }
    case 12: {
      P({ i: 160, o: TAR_ARMY, key: "tarArmy", at: Vv(0, 0, 0), fo: stand(ex(t, [0, "neutral"], [T_SPOF + 0.4, "proud"])) });
      if (t >= T_SPOF) { const k = pop(t, T_SPOF); card(out, "spof", 1000, 420, scroll("SINGLE POINT", "OF FAILURE"), Vv(0, 2.8, 0), 1.6 * k, 0.67 * k); }
      break;
    }
    case 13: {
      const weak = t >= T_WEAK1 - 0.05 ? (t >= T_WEAK2 ? 2 : 1) : 0;
      card(out, `chain${weak}`, 1000, 320, chain(weak), Vv(0, 2.55, 0), 1.9, 0.61);
      if (t >= T_WEAK1 - 0.05 && t < T_WEAK1 + 0.6) { const v = q((t - T_WEAK1 + 0.05) / 0.65, 30); card(out, `burst${v}`, 500, 500, (p) => fxBurst(p, v, "#ffb08a"), Vv(0, 2.55, 0.05), 1.0, 1.0); }
      if (t >= T_WEAK2 - 0.2) {
        P({ i: 161, o: TAR_ARMY, key: "tarArmy", at: Vv(0, 0, 0.1), fo: stand(ex(t, [0, "grin"], [T_GERMAN2, "dazed"])) });
        if (t >= T_HELLO - 0.1) { const k = pop(t, T_HELLO - 0.1); card(out, "bonjour", 700, 400, bubble("BONJOUR!", 110), Vv(0.05, 2.05, -0.12), 0.7 * k, 0.4 * k); }
        if (t >= T_GERMAN2 - 0.05) { const k = pop(t, T_GERMAN2 - 0.05); card(out, "redX", 400, 400, (p) => { p.line([[40, 40], [360, 360]], "#d42f2f", 56); p.line([[360, 40], [40, 360]], "#d42f2f", 56); }, Vv(0.12, 2.05, -0.12), 0.48 * k, 0.48 * k); }
      }
      break;
    }
    case 14: {
      const tar: V3 = [MED[0] + 0.5, 0, MED[2] - 0.6], doc: V3 = [MED[0] - 0.6, 0, MED[2] - 0.5];
      const tE = ex(t, [0, "teary"], [T_BEGGED, "cry"], [T_CURE, "teary"], [T_DONE, "stern"], [T_STOMACH2, "pained"]);
      P({ i: 13, o: TAR_ARMY, key: "tarArmy", at: tar, fo: stand(tE, { tilt: t > T_STOMACH2 ? shake(t, 13, 2) : 0 }) });
      P({ i: 130, o: SURGEON, key: "surgeon", at: doc, fo: stand(ex(t, [0, "neutral"], [T_CURE, "proud"], [T_STOMACH2, "nervous"])) });
      if (t >= T_CURE - 0.1) { const k = pop(t, T_CURE - 0.1); card(out, "bottle", 300, 400, bottle, [doc[0] + 0.25, 1.75, doc[2] - 0.2], 0.4 * k, 0.53 * k, { rot: -0.1 }); }
      if (t >= T_BEGGED && t < T_CURE) { const k = pop(t, T_BEGGED); card(out, "please", 700, 400, bubble("PLEASE!", 120), [tar[0] + 0.1, 2.2, tar[2] - 0.3], 0.8 * k, 0.46 * k); }
      if (t >= T_DONE && t < T_DONE + 1.0) { const u = (t - T_DONE) / 1.0; card(out, "capFly", 200, 160, capFly, [tar[0] + 0.3 + 1.6 * u, 1.9 + 1.4 * Math.sin(u * 2.6), tar[2] - 0.2], 0.36, 0.29, { rot: u * 7 }); card(out, "mous", 200, 100, mous, [tar[0] + 0.2 + 1.2 * u, 1.6 + 0.9 * Math.sin(u * 2.4), tar[2] - 0.25], 0.24, 0.12, { rot: -u * 6 }); }
      if (t >= T_STOMACH2) { const ph = Math.floor(t * 10) % 2; card(out, `growl${ph}`, 300, 300, growl(ph), [tar[0] + 0.33, 0.98, tar[2] - 0.2], 0.48, 0.48, { soft: true }); }
      camp(4, 330);
      break;
    }
  }
  void bodySide; void LIGHTS; void CARD_K; void fxStars; void fxNote; void fxDrum; void fxSplash; void T_JOINED; void T_CROSSED; void sit;
  return out;
};
export { FPS };
