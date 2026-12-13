// "Mike the Headless Chicken" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade(); standing
// ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, SHOTS, V3, clamp01, smooth, lerp, h, FARM, HOUSE, LAB, TENT, MOTEL, STAGE_Y, LLOYD_AT, mike1X, MIKE4,
  T_FARMER, T_HEAD, T_WALK, T_LLOYD, T_FRUITA, T_DINNER, T_SWUNG, T_AXE, T_JUGULAR, T_BRAIN, T_CLOT, T_STOPPED, T_MORNING, T_PECK, T_CROW, T_NOHEAD,
  T_MIKE, T_FED, T_MILK, T_DROPPER, T_CORN, T_CLEARED, T_SYRINGE, T_SCIENTISTS, T_UTAH, T_MAGS, T_PHOTO, T_SIDESHOW, T_TOUR, T_CROWDS,
  T_EIGHTEEN, T_NOHEAD2, T_1947, T_PHOENIX, T_CHOKING, T_SYRINGE2, T_BEHIND, T_SURVIVED, T_AXE2, T_SYRINGE3, T_HOW, T_CURIOSITY, T_LOOK,
  T_IMPOSSIBLE, T_GROSS, T_FESTIVAL, T_YEAR, T_HEAD3, T_KEPT,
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
  { jacket: "#5a6a8a", dress: "#d9c8a8", pants: "#3b3f52", boots: "#3a2a20", hat: "bonnet", skin: SK[0] },
  { jacket: "#8a5a3a", pants: "#3f4a3a", boots: "#3a2a20", hat: "tophat", skin: SK[2] },
  { jacket: "#3f6a5a", dress: "#9ab07a", pants: "#3b3f52", boots: "#3a2a20", hat: "bonnet", skin: SK[1] },
  { jacket: "#a85a3a", pants: "#2f3a52", boots: "#3a2a20", hat: "cap", cap: "#7a2a2a", skin: SK[3], build: "stout" },
  { jacket: "#6b4a6e", dress: "#c9a0b8", pants: "#3b3f52", boots: "#3a2a20", hat: "bonnet", skin: SK[2] },
];
const LLOYD: Outfit = { jacket: "#b8443a", pants: "#3a5a8a", boots: "#4a3020", hat: "cap", cap: "#8a6a3a", skin: SK[1], belt: "#3a5a8a" };
const PROMO: Outfit = { jacket: "#a8242a", pants: "#2a2a32", boots: "#121014", hat: "tophat", skin: SK[2], moustache: "#3a2a20", buttons: "#d8b04a", build: "stout" };
const LABC: Outfit[] = [
  { jacket: "#f2f2ee", pants: "#4a4a52", boots: "#1f1a20", hat: "hair", hair: "#d8d0c8", skin: SK[0], moustache: "#d8d0c8", buttons: "#c8c8c8" },
  { jacket: "#f2f2ee", pants: "#3a3a48", boots: "#1f1a20", hat: "hair", hair: "#3a2a1a", skin: SK[2], buttons: "#c8c8c8" },
  { jacket: "#f2f2ee", pants: "#4a4a52", boots: "#1f1a20", hat: "hair", hair: "#7a4a2a", skin: SK[3], buttons: "#c8c8c8", build: "stout" },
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
const label = (p: Pen, text: string, x: number, y: number, px: number, fill = INKC, font = "sans-serif") => {
  const g = p.g; g.fillStyle = fill; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold ${px}px ${font}`; g.fillText(text, x, y);
};
const wordBurst = (text: string, fill: string, px = 120) => (p: Pen) => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, r = i % 2 ? 190 : 140 + 20 * Math.sin(i * 2.7); pts.push([250 + r * 1.2 * Math.cos(a), 200 + r * 0.95 * Math.sin(a)]); }
  p.poly(pts, fill, 12); label(p, text, 250, 205, px);
};
const sign = (t1: string, t2: string, fill = "#f4ead0") => (p: Pen) => { p.poly([[20, 30], [780, 30], [780, 300], [20, 300]], fill, 12); label(p, t1, 400, 115, 84); label(p, t2, 400, 225, 62, "#5a3a20"); };
/** a chicken, side view facing right, 500 x 500, feet at y 470. pose: walk / peck / crow / stand; head: the chicken
 *  before the chop; statue: all bronze-grey. k = step */
type CPose = "walk" | "peck" | "crow" | "stand";
const chicken = (k: number, pose: CPose, head: boolean, statue = false) => (p: Pen) => {
  const g = p.g, W = statue ? "#a8a29a" : "#f8f4ea", W2 = statue ? "#948e86" : "#e4dccc", Y = statue ? "#8a847c" : "#f0b030", RED = statue ? "#8a847c" : "#d8323a";
  g.save();
  const tilt = pose === "peck" ? (k % 2 ? 0.55 : 0.35) : pose === "crow" ? -0.25 : 0;
  g.translate(250, 470); g.rotate(tilt); g.translate(-250, -470);
  const st = pose === "walk" ? (k % 2 ? 18 : -18) : 0;
  for (const [x0, s] of [[228, 1], [272, -1]] as const) {
    const fx = x0 + s * st;
    p.stroke([[x0, 370], [fx, 462]], 12, Y);
    p.stroke([[fx - 22, 466], [fx + 26, 466]], 9, Y); p.stroke([[fx, 466], [fx + 14, 452]], 7, Y);
  }
  // tail feathers
  p.poly([[150, 260], [70, 170], [110, 250], [60, 230], [120, 290], [80, 300], [150, 320]], W2, 9);
  p.ell(250, 300, 125, 92, W, 10);
  p.ell(240, 305, 72, 46, W2, 8, 0, 360, -0.2);
  for (let i = 0; i < 3; i++) p.arc(230 + i * 16, 312, 26, 22, 20, 160, 4);
  // the neck
  const ny = pose === "crow" ? 120 : 150;
  p.poly([[300, 240], [345, ny + 6], [385, ny + 16], [372, 250], [350, 300]], W, 10);
  if (head) {
    p.ell(372, ny - 14, 46, 42, W, 10);
    p.poly([[350, ny - 50], [362, ny - 82], [376, ny - 58], [390, ny - 86], [400, ny - 52]], RED, 7);
    p.poly([[412, ny - 22], [452, ny - 10], [412, ny + 2]], Y, 6);
    p.ell(404, ny + 14, 9, 16, RED, 5);
    p.ell(388, ny - 22, 8, 9, "#ffffff", 4); p.dot(390, ny - 22, 4);
  } else {
    // the stump: a little ruffled collar and a pink top (cartoon, not gory)
    p.ell(365, ny + 8, 24, 11, statue ? "#948e86" : "#f0a8b0", 7, 0, 360, 0.3);
    if (!statue) for (const dx of [-20, 0, 20]) p.poly([[365 + dx - 8, ny + 22], [365 + dx, ny + 34], [365 + dx + 8, ny + 22]], W2, 4);
  }
  g.restore();
};
/** the axe, 300 x 500: handle up, head at the top */
const axe = (p: Pen) => {
  p.poly([[138, 120], [162, 120], [170, 480], [130, 480]], "#a8743a", 9);
  p.poly([[90, 40], [210, 60], [250, 30], [270, 130], [230, 110], [200, 160], [90, 150]], "#b8c0c8", 10);
  p.stroke([[240, 50], [262, 120]], 6, "#e8eef4");
};
/** the eyedropper, 160 x 400 */
const dropper = (p: Pen) => { p.ell(80, 70, 50, 60, "#d8323a", 9); p.poly([[55, 120], [105, 120], [92, 330], [80, 380], [68, 330]], "#dff0f8", 8); p.poly([[64, 260], [96, 260], [92, 330], [80, 370], [68, 330]], "#ffffff", 0); };
const drop = (p: Pen) => p.poly([[50, 10], [80, 70], [50, 96], [20, 70]], "#ffffff", 7);
const grain = (p: Pen) => p.ell(50, 50, 30, 40, "#f4c83a", 7);
/** the syringe, 500 x 160 */
const syringe = (p: Pen) => {
  p.poly([[30, 55], [60, 55], [60, 105], [30, 105]], "#b8c0c8", 8); p.stroke([[60, 80], [110, 80]], 14, "#b8c0c8");
  p.poly([[110, 45], [380, 45], [380, 115], [110, 115]], "#e8f4fa", 9); p.poly([[110, 50], [250, 50], [250, 110], [110, 110]], "#bfe0f0", 0);
  for (let i = 0; i < 5; i++) p.stroke([[150 + i * 45, 45], [150 + i * 45, 70]], 5);
  p.poly([[380, 62], [420, 70], [420, 90], [380, 98]], "#b8c0c8", 7); p.stroke([[420, 80], [490, 80]], 6, "#8a949c");
};
/** a magazine cover, 500 x 650 */
const mag = (p: Pen) => {
  p.poly([[20, 20], [480, 20], [480, 630], [20, 630]], "#f4f0e4", 10); p.poly([[20, 20], [480, 20], [480, 140], [20, 140]], "#c8323a", 0);
  label(p, "THE WEEKLY", 250, 82, 70, "#ffffff", "serif");
  p.g.save(); p.g.translate(60, 140); p.g.scale(0.76, 0.76); chicken(0, "stand", false)(p); p.g.restore();
  label(p, "MIRACLE MIKE!", 250, 585, 56, "#c8323a", "serif");
};
/** a camera flash star, 300 x 300 */
const flashStar = (p: Pen) => { const pts: [number, number][] = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 60 : 140; pts.push([150 + r * Math.cos(a), 150 + r * Math.sin(a)]); } p.poly(pts, "#ffffff", 8); };
const bubble = (text: string, px = 54) => (p: Pen) => {
  p.ell(250, 160, 220, 130, "#ffffff", 10); p.poly([[180, 270], [140, 360], [240, 282]], "#ffffff", 0); p.stroke([[180, 280], [140, 360], [230, 288]], 10);
  label(p, text, 250, 160, px);
};
const scroll = (text1: string, text2: string) => (p: Pen) => {
  p.poly([[60, 40], [940, 40], [940, 380], [60, 380]], "#f4e6c4", 12);
  p.ell(60, 210, 30, 175, "#e0cfa4", 10); p.ell(940, 210, 30, 175, "#e0cfa4", 10);
  label(p, text1, 500, 150, 100, "#3a2410"); label(p, text2, 500, 285, 110, "#3a2410");
};
/** a sealed letter, 300 x 200 */
const letter = (p: Pen) => { p.poly([[10, 10], [290, 10], [290, 190], [10, 190]], "#f4ecd6", 8); p.stroke([[10, 10], [150, 110], [290, 10]], 6); p.ell(150, 110, 22, 22, "#c8323a", 5); };
/** the famous-name seal stamped on the story, 400 x 400 */
const seal = (p: Pen) => {
  const pts: [number, number][] = []; for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2, r = i % 2 ? 190 : 170; pts.push([200 + r * Math.cos(a), 200 + r * Math.sin(a)]); }
  p.poly(pts, "#e8b830", 10); p.ell(200, 200, 135, 135, "#f8d050", 6);
  label(p, "SIR JOHN", 200, 165, 50, "#5a3a10", "serif"); label(p, "HERSCHEL", 200, 230, 58, "#5a3a10", "serif");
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
  const Fa = (x: number, y: number, z: number) => h(FARM, x, y, z);
  const Ho = (x: number, y: number, z: number) => h(HOUSE, x, y, z);
  const La = (x: number, y: number, z: number) => h(LAB, x, y, z);
  const Te = (x: number, y: number, z: number) => h(TENT, x, y, z);
  const Mo = (x: number, y: number, z: number) => h(MOTEL, x, y, z);
  const ph = (rate: number, k = 0) => Math.floor(t * rate + k) % 2;
  /** a creature card standing on the ground, yaw-facing the camera */
  const critter = (key: string, draw: (p: Pen) => void, cw: number, ch: number, at: V3, w: number, hh: number, extra: Partial<FxPlace> = {}, shadow = true) => {
    card(out, key, cw, ch, draw, [at[0], at[1] + hh / 2, at[2]], w, hh, { yaw: Math.atan2(cam.pos.x - at[0], cam.pos.z - at[2]), ...extra });
    if (shadow) blob(out, at[0], at[1], at[2], w / 1.2);
  };
  /** Mike: a 0.62 m card (the chicken stands ~0.5 m tall); walking bob when walking */
  const mike = (at: V3, pose: CPose, head = false, sc = 1, statue = false) => {
    const k = pose === "walk" ? ph(5) : pose === "peck" ? ph(7) : 0;
    const bob = pose === "walk" ? 0.015 * k : 0;
    critter(`mk|${pose}|${k}|${head}|${statue}`, chicken(k, pose, head, statue), 500, 500, [at[0], at[1] + bob, at[2]], 0.62 * sc, 0.62 * sc, {}, at[1] < 0.05);
  };
  const crowd = (n: number, x0: number, z0: number, expr: Expr, i0: number, dz = 1.1, dx = 0.7) => { for (let k = 0; k < n; k++) P({ i: i0 + k, o: FOLK[k % 6], key: `folk${k % 6}`, at: [x0 - dx * (k % 2), 0, z0 + dz * (k - (n - 1) / 2)], fo: stand(expr) }); };
  const burst = (key: string, text: string, fill: string, at: V3, t0: number, w = 0.9, px = 110, rot = 0.08) => { if (t >= t0) { const k = pop(t, t0); card(out, key, 500, 400, wordBurst(text, fill, px), at, w * k, 0.8 * w * k, { rot }); } };
  const board = (key: string, t1: string, t2: string, at: V3, t0: number, w = 1.2, fill = "#f4ead0") => { if (t >= t0) { const k = pop(t, t0); card(out, key, 800, 330, sign(t1, t2, fill), at, w * k, 0.41 * w * k); } };
  const icon = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, t0: number, w: number, hh: number, rot = 0) => { if (t >= t0) { const k = pop(t, t0); card(out, key, cw, ch, draw, at, w * k, hh * k, { rot }); } };
  switch (id) {
    case 1: {
      const chopped = t >= T_HEAD - 0.05;
      const raised = t < T_HEAD - 0.25;
      P({ i: 1, o: LLOYD, key: "lloyd", at: LLOYD_AT, fo: stand(ex(t, [0, "stern"], [T_HEAD, "shock"], [T_WALK, "dazed"])) });
      const ax: V3 = raised ? h(LLOYD_AT, -0.3, 1.75, -0.1) : h(LLOYD_AT, -0.55, 0.85, -0.1);
      card(out, "axe", 300, 500, axe, ax, 0.42, 0.7, { rot: raised ? 0.35 + 0.1 * Math.sin(t * 3) : 1.35 });
      const mx = chopped ? mike1X(t) : 0;
      mike(h(FARM, mx, chopped ? 0 : 0.57, chopped ? 1.75 : 2.0), chopped && t > 3.3 ? "walk" : "stand", !chopped);
      burst("chop", "CHOP!", "#ffe27a", Fa(0.6, 1.3, 1.6), T_HEAD - 0.05, 0.8, 120);
      if (t >= T_WALK - 0.1) board("kept", "STILL WALKING", "", Fa(-0.9, 1.25, 2.0), T_WALK - 0.1, 0.9, "#d8f0d0");
      void T_FARMER;
      break;
    }
    case 2: {
      P({ i: 2, o: LLOYD, key: "lloyd", at: Fa(0.4, 0, 3.0), fo: stand(ex(t, [0, "neutral"], [T_DINNER - 0.2, "lick"])) });
      for (let k = 0; k < 3; k++) mike(Fa(-1.4 + 0.9 * k, 0, 1.6 + 0.5 * (k % 2)), ph(2, k) ? "peck" : "stand", true);
      board("lloyd", "LLOYD OLSEN", "FARMER", Fa(1.2, 2.6, 3.2), T_LLOYD, 1.5);
      board("fruita", "FRUITA", "COLORADO, 1945", Fa(-1.1, 2.9, 3.6), T_FRUITA, 1.5, "#f4d8b0");
      if (t >= T_DINNER) { const k = pop(t, T_DINNER); card(out, "dinner", 500, 400, bubble("DINNER!", 70), Fa(0.0, 2.5, 2.8), 0.9 * k, 0.72 * k); }
      break;
    }
    case 3: {
      const sw = t < T_AXE - 0.12;
      P({ i: 3, o: LLOYD, key: "lloyd", at: LLOYD_AT, fo: stand(sw ? "stern" : "shock") });
      card(out, "axe3", 300, 500, axe, sw ? h(LLOYD_AT, -0.25, 1.85, -0.1) : h(LLOYD_AT, -0.6, 0.8, -0.15), 0.42, 0.7, { rot: sw ? 0.3 + 0.4 * smooth((t - T_SWUNG) / 0.4) : 1.4 });
      mike(Fa(0, 0.57, 2.0), "stand", sw);
      burst("thwack", "THWACK!", "#ff8a6a", Fa(-0.2, 1.5, 2.0), T_AXE, 0.75, 100);
      break;
    }
    case 4: {
      const sway = 0.03 * Math.sin(t * 2.2), M = (x: number, y: number, z: number) => Fa(MIKE4[0] + x, y, MIKE4[2] + z);
      mike(M(sway, 0, 0), ph(1.2) ? "stand" : "walk", false, 1.1);
      if (t >= T_JUGULAR && t < T_BRAIN - 0.1) { board("jug", "JUGULAR VEIN", "", M(0.0, 1.32, 0.1), T_JUGULAR, 0.55); icon("jugx", 300, 300, check(false), M(-0.3, 1.1, 0.05), T_JUGULAR + 0.4, 0.17, 0.17); burst("missed", "MISSED!", "#ffe27a", M(0.18, 1.08, 0.0), T_JUGULAR + 0.4, 0.36, 110, -0.1); }
      if (t >= T_BRAIN && t < T_CLOT - 0.1) { board("brain", "BRAIN STEM", "", M(0.0, 1.32, 0.1), T_BRAIN, 0.55, "#ffd8e0"); burst("there", "STILL THERE!", "#b8f0b8", M(0.05, 1.08, 0.0), T_BRAIN + 0.5, 0.42, 86, 0.08); }
      if (t >= T_CLOT) { board("clot", "BLOOD CLOT", "", M(0.0, 1.32, 0.1), T_CLOT, 0.55, "#ffd0c0"); icon("clotok", 300, 300, check(true), M(0.0, 1.08, 0.05), T_CLOT + 0.5, 0.18, 0.18); burst("stop", "STOPPED!", "#b8f0b8", M(-0.25, 0.95, -0.05), T_STOPPED, 0.32, 100, 0.1); }
      break;
    }
    case 5: {
      const x = lerp(-0.4, -2.2, smooth((t - 17.5) / 5));
      const pose: CPose = t >= T_PECK - 0.4 && t < T_CROW - 0.1 ? "peck" : t >= T_CROW - 0.1 && t < T_NOHEAD + 0.3 ? "crow" : "walk";
      mike(Fa(x, 0, 3.2), pose);
      for (let k = 0; k < 2; k++) mike(Fa(x + 1.2 + 0.7 * k, 0, 4.4 + 0.5 * k), ph(2, k) ? "peck" : "stand", true);
      board("morning", "NEXT MORNING", "", Fa(x + 0.2, 1.6, 4.0), T_MORNING - 0.3, 0.9, "#ffe8c0");
      burst("peck", "PECK?", "#ffe27a", Fa(x - 0.2, 1.05, 3.1), T_PECK, 0.5, 120);
      if (t >= T_CROW) { const k = pop(t, T_CROW); card(out, "bawk", 500, 400, bubble("BAWK...?", 70), Fa(x - 0.35, 1.1, 3.1), 0.55 * k, 0.44 * k); }
      burst("nohead", "NO HEAD!", "#ff8a6a", Fa(x + 0.4, 0.85, 3.0), T_NOHEAD, 0.6, 100, -0.08);
      break;
    }
    case 6: {
      P({ i: 4, o: LLOYD, key: "lloyd", at: Fa(-1.15, 0, 3.8), fo: stand(ex(t, [0, "shock"], [T_MIKE - 0.3, "grin"])) });
      mike(Fa(-1.85, 0, 3.3), "stand");
      if (t >= T_MIKE) { const k = pop(t, T_MIKE); card(out, "mike", 800, 330, sign("MIKE", "", "#ffe27a"), Fa(-1.8, 1.15, 3.3), 0.7 * k, 0.29 * k); card(out, `spk${ph(8)}`, 200, 200, sparkle(ph(8)), Fa(-2.2, 1.35, 3.2), 0.2 * k, 0.2 * k); }
      break;
    }
    case 7: {
      P({ i: 5, o: LLOYD, key: "lloyd", at: Ho(0.55, 0, 3.6), fo: stand(ex(t, [0, "soft"], [T_SYRINGE, "proud"])) });
      mike(Ho(-0.1, 0.9, 2.7), t >= T_CORN && t < T_CLEARED ? "crow" : "stand");
      if (t >= T_FED - 0.1 && t < T_DROPPER + 1.0) {
        card(out, "dropper", 160, 400, dropper, Ho(-0.24, 1.56, 2.65), 0.12, 0.3, { rot: 0.3 });
        const u = ((t * 2.2) % 1); card(out, "drop", 100, 100, drop, Ho(-0.24, 1.4 - 0.08 * u, 2.64), 0.05, 0.05);
      }
      board("milk", "MILK + WATER", "", Ho(-0.9, 1.95, 3.0), T_MILK, 0.9);
      if (t >= T_CORN - 0.1 && t < T_CLEARED + 0.4) for (let k = 0; k < 6; k++) { const u = ((t - T_CORN) * 1.4 + k / 6) % 1; card(out, `grain${k}`, 100, 100, grain, Ho(-0.24 + 0.04 * Math.sin(k * 3), 1.8 - 0.42 * u, 2.64), 0.05, 0.06); }
      board("corn", "CORN", "ONE GRAIN AT A TIME", Ho(0.35, 2.2, 3.0), T_CORN, 0.9, "#fff0b0");
      if (t >= T_SYRINGE - 0.15) { const k = pop(t, T_SYRINGE - 0.15); card(out, "syr", 500, 160, syringe, Ho(-0.62, 1.45, 2.6), 0.6 * k, 0.19 * k, { rot: -0.4 }); burst("clear", "CLEAR!", "#b8f0f8", Ho(-0.6, 1.7, 2.6), T_SYRINGE + 0.2, 0.55, 110); }
      void T_CLEARED;
      break;
    }
    case 8: {
      mike(La(0, 0.92, 2.7), ph(1.5) ? "walk" : "stand");
      P({ i: 6, o: LABC[0], key: "lab0", at: La(-1.0, 0, 3.4), fo: stand(ex(t, [0, "stern"], [T_UTAH, "shock"])) });
      P({ i: 7, o: LABC[1], key: "lab1", at: La(1.05, 0, 3.5), fo: stand(ex(t, [0, "nervous"], [T_MAGS, "grin"])) });
      P({ i: 8, o: LABC[2], key: "lab2", at: La(0.1, 0, 4.0), fo: stand(ex(t, [0, "shock"], [T_PHOTO, "proud"])) });
      board("studied", "SCIENTISTS", "STUDIED HIM", La(-0.9, 2.6, 3.4), T_SCIENTISTS, 1.1, "#e0f0f4");
      if (t >= T_PHOTO - 0.1) for (let k = 0; k < 3; k++) { const t0 = T_PHOTO - 0.1 + 0.28 * k; if (t >= t0 && t < t0 + 0.2) card(out, "flash", 300, 300, flashStar, La(-0.8 + 0.8 * k, 1.7 + 0.2 * (k % 2), 2.4), 0.6, 0.6); }
      icon("mag", 500, 650, mag, La(1.0, 2.3, 2.9), T_MAGS, 0.6, 0.78, -0.08);
      void T_SCIENTISTS;
      break;
    }
    case 9: case 10: {
      const on = id === 9;
      mike(Te(0, STAGE_Y + 0.56, 2.7), ph(1.3) ? "crow" : "stand");
      P({ i: 9, o: PROMO, key: "promo", at: Te(-1.1, STAGE_Y, 2.6), fo: stand(ex(t, [0, "grin"], [T_TOUR, "laugh"]), { prop: "point" }), mirror: false } as Fig);
      for (let k = 0; k < 6; k++) P({ i: 30 + k, o: FOLK[k % 6], key: `folk${k % 6}`, at: Te(on ? 2.8 - 0.15 * (k % 2) : (k < 3 ? -2.8 + 0.6 * k : 1.4 + 0.6 * (k - 3)), 0, on ? -0.6 + 0.7 * k : 0.4 - 0.2 * (k % 2)), fo: stand(on ? (t >= T_CROWDS ? "grin" : "neutral") : (t >= T_EIGHTEEN ? "shock" : "grin")) });
      if (on) { board("tour", "ON TOUR!", "", Te(-1.4, 2.6, 2.4), T_TOUR, 1.2, "#ffe27a"); burst("crowds", "LINE UP!", "#ffe27a", Te(3.3, 2.3, 1.2), T_CROWDS, 0.7, 110); void T_SIDESHOW; }
      else { burst("18", "18 MONTHS!", "#ffe27a", Te(0.0, 1.85, 2.3), T_EIGHTEEN, 1.0, 90); board("nohead2", "STILL NO HEAD", "", Te(0.0, 1.62, 2.2), T_NOHEAD2, 0.8, "#ffd0c0"); }
      break;
    }
    case 11: {
      burst("1947", "1947", "#c8d8ff", Mo(-1.6, 3.4, 3.0), T_1947, 1.0, 130);
      board("phx", "PHOENIX, ARIZONA", "", Mo(0.9, 2.75, 4.2), T_PHOENIX, 1.3, "#ffd8c0");
      if (t >= T_CHOKING) for (let k = 0; k < 3; k++) burst(`cough${k}`, "COUGH!", "#ffb0a0", Mo(0.2 + 0.7 * k, 1.9 + 0.35 * (k % 2), 5.4), T_CHOKING + 0.35 * k, 0.6, 110, (k % 2 ? 1 : -1) * 0.1);
      icon("q", 300, 300, question, Mo(1.4, 2.2, 5.2), T_SYRINGE2, 0.4, 0.4);
      icon("syr11", 500, 160, syringe, Mo(0.2, 1.75, 5.0), T_SYRINGE2, 0.7, 0.22, 0.1);
      if (t >= T_BEHIND) { board("behind", "LEFT BEHIND", "AT THE LAST SHOW", Mo(0.7, 1.15, 5.0), T_BEHIND, 1.0, "#ffd0c0"); icon("syrx", 300, 300, check(false), Mo(-0.1, 1.85, 4.95), T_BEHIND + 0.3, 0.26, 0.26); }
      break;
    }
    case 12: {
      card(out, "syrFloor", 500, 160, syringe, Te(0.0, STAGE_Y + 0.03, 1.95), 0.45, 0.14, { flat: true, rot: 0.4 });
      if (t >= T_SURVIVED - 0.2) { icon("axe12", 300, 500, axe, Te(0.32, 1.1, 2.35), T_AXE2 - 0.1, 0.22, 0.37, 0.3); icon("axok", 300, 300, check(true), Te(0.32, 0.86, 2.3), T_AXE2 + 0.2, 0.14, 0.14); }
      if (t >= T_SYRINGE3 - 0.15) { icon("syr12", 500, 160, syringe, Te(-0.32, 1.06, 2.35), T_SYRINGE3 - 0.15, 0.38, 0.12, -0.2); icon("syrno", 300, 300, check(false), Te(-0.32, 0.86, 2.3), T_SYRINGE3 + 0.1, 0.14, 0.14); }
      break;
    }
    case 13: {
      P({ i: 40, o: LLOYD, key: "lloyd", at: [0.3, 0, -0.6], fo: stand(ex(t, [0, "neutral"], [T_HOW, "nervous"])) });
      icon("how", 300, 300, question, [0.3, 2.7, -0.4], T_HOW, 0.5, 0.5);
      break;
    }
    case 14: {
      const z = lerp(-1.6, 1.8, smooth((t - 55.67) / 7.83));
      mike([0.2, 0, 0.3], ph(1) ? "walk" : "stand", false, 1.2);
      for (let k = 0; k < 6; k++) { const zz = -2.2 + 0.9 * k + (k >= 3 ? 0.8 : 0); P({ i: 50 + k, o: FOLK[k % 6], key: `folk${k % 6}`, at: [-0.4 - 0.4 * (k % 2), 0, zz], fo: stand(t >= T_GROSS ? (k % 2 ? "shock" : "laugh") : t >= T_LOOK ? "shock" : "grin", { headTilt: zz < 0.3 ? 0.15 : -0.15 }) }); }
      if (t >= T_CURIOSITY - 0.3) { const k = pop(t, T_CURIOSITY - 0.3); card(out, "morbid", 1000, 420, scroll("MORBID", "CURIOSITY"), [0.2, 2.65, z], 1.6 * k, 0.67 * k); }
      board("lookaway", "CAN'T LOOK AWAY", "", [0.2, 2.05, z + 0.4], T_LOOK, 1.1, "#e0e8ff");
      burst("imp", "IMPOSSIBLE?!", "#ffe27a", [0.3, 1.55, z - 0.5], T_IMPOSSIBLE, 0.8, 80);
      burst("ew", "EWW!", "#b8f0a0", [0.3, 1.35, z + 0.6], T_GROSS, 0.7, 130, -0.1);
      break;
    }
    case 15: {
      mike([-0.9, 1.0, 0.2], "crow", false, 1.6, true);
      for (let k = 0; k < 8; k++) { const zz = -3.2 + 0.95 * k + (k >= 4 ? 1.2 : 0), x0 = -0.3 + 0.5 * (k % 3); P({ i: 60 + k, o: FOLK[k % 6], key: `folk${k % 6}`, at: [x0, 0, zz], fo: { mode: "dance", phase: q(((t * 1.6 + k * 0.37) % 1), 24), expr: k % 3 ? "laugh" : "grin" } }); }
      for (let k = 0; k < 2; k++) mike([0.6 + 0.5 * k, 0, -1.2 + 2.4 * k], "walk", true, 0.9);
      burst("fest", "FESTIVAL!", "#ffe27a", [-1.0, 2.4, 1.6], T_FESTIVAL, 1.6, 100);
      board("year", "EVERY YEAR", "", [-1.0, 3.0, 2.0], T_YEAR, 1.8, "#d8f0ff");
      burst("job", "KEPT HIS JOB!", "#ffb08a", [-1.0, 2.7, -0.8], T_KEPT, 2.0, 80, -0.06);
      void T_HEAD3;
      break;
    }
  }
  void bodySide; void CARD_K; void fxBurst; void sit; void shake; void stroll; void clamp01; void letter; void seal; void TENT; void T_FARMER;
  return out;
};
export { FPS };
