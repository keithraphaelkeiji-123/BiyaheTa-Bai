// "Acoustic Kitty" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade(); standing
// ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import * as ST from "./story";
import { FPS, SHOTS, V3, clamp01, smooth, lerp, h, LAB, OFFICE, LANE, BENCH, VAN, CAT_X, strollX, catZ, taxiX, labCatX } from "./story";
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

export type Kind = "car" | "taxi" | "van";
/** a vehicle placement: world position on the ground, yaw (0 = facing +z), optional tilt */
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number };
export type Stage = { places: Place[]; fx: FxPlace[]; cars: CarPlace[] };

// ---------------- our cast (all original) ----------------
const SK = ["#ffe2c2", "#f5c9a0", "#ecd0b6", "#c99067"];
/** lab scientists in white coats */
const SCI: Outfit[] = [
  { jacket: "#f4f4f0", pants: "#5a5a66", boots: "#2a2a30", hat: "hair", hair: "#3a2a1a", skin: SK[0], moustache: "#3a2a1a" },
  { jacket: "#f4f4f0", pants: "#4a4a56", boots: "#2a2a30", hat: "hair", hair: "#d8d0c8", skin: SK[1], build: "stout" },
  { jacket: "#f4f4f0", dress: "#e8e8e4", pants: "#4a4a56", boots: "#2a2a30", hat: "long", hair: "#7a4a2a", skin: SK[2] },
];
/** CIA men in dark suits and hats */
const AGENT: Outfit[] = [
  { jacket: "#2a2e3a", pants: "#22252e", boots: "#141418", hat: "cap", cap: "#3a3a44", skin: SK[0] },
  { jacket: "#343a48", pants: "#22252e", boots: "#141418", hat: "cap", cap: "#4a4a54", skin: SK[1], moustache: "#3a2a1a" },
  { jacket: "#2a2a32", pants: "#22252e", boots: "#141418", hat: "hair", hair: "#d8d0c8", skin: SK[0], build: "stout", buttons: "#c8a040" },
];
/** the two men on the bench, grey and brown coats */
const BENCHMEN: Outfit[] = [
  { jacket: "#7a7a78", pants: "#4a4a4a", boots: "#2a2020", hat: "cap", cap: "#4a4a48", skin: SK[1], build: "stout" },
  { jacket: "#7a5a3a", pants: "#3a3a3a", boots: "#2a2020", hat: "cap", cap: "#5a3a2a", skin: SK[2], moustache: "#3a2a1a" },
];
const TAXIDRV: Outfit = { jacket: "#3a6a5a", pants: "#3b3f52", boots: "#3a2a20", hat: "cap", cap: "#2a3a5a", skin: SK[3] };

type Fig = { i: number; o: Outfit; key: string; at: V3; fo: FrontOpts; scale?: number; blob?: boolean; roll?: number };
const put = (cam: CamInfo, out: Stage, t: number, g: Fig) => {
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
const sit = (expr: Expr, tilt = 0): FrontOpts => ({ mode: "sit", expr, tilt });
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
const wordBurst = (text: string, fill: string, px = 120) => (p: Pen) => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, r = i % 2 ? 190 : 140 + 20 * Math.sin(i * 2.7); pts.push([250 + r * 1.2 * Math.cos(a), 200 + r * 0.95 * Math.sin(a)]); }
  p.poly(pts, fill, 12); label(p, text, 250, 205, px, INKC, "sans-serif", 330);
};
const sign = (t1: string, t2: string, fill = "#f4ead0") => (p: Pen) => { p.poly([[20, 30], [780, 30], [780, 300], [20, 300]], fill, 12); label(p, t1, 400, t2 ? 115 : 165, 84, INKC, "sans-serif", 700); if (t2) label(p, t2, 400, 225, 62, "#5a3a20", "sans-serif", 700); };

/** the cat, side view facing right, 500 x 400, feet on y = 380. pose: sit / walk / lie / stand; k: step.
 *  hat: the little spy fedora; wired: the antenna along the tail (red tip) and the mic dot in the ear.
 *  eye: open / smug / shut / dazed */
type CatPose = "sit" | "walk" | "lie" | "stand";
type CatEye = "open" | "smug" | "shut" | "dazed" | "wide";
const FUR = "#9aa2b4", FUR2 = "#7e869a", BELLY = "#e8e6ee";
const cat = (pose: CatPose, k = 0, eye: CatEye = "open", hat = false, wired = false) => (p: Pen) => {
  const lie = pose === "lie", sitP = pose === "sit";
  // tail (behind)
  const tb: [number, number] = sitP ? [150, 340] : lie ? [110, 320] : [125, 255];
  const tail: [number, number][] = sitP ? [tb, [80, 350], [50, 300], [70, 250]] : lie ? [tb, [60, 330], [30, 300]] : [tb, [80, 220 - 20 * k], [60, 150 - 10 * k], [80, 110 - 10 * k]];
  p.line(tail, FUR2, 26);
  if (wired) { p.stroke(tail.map(([x, y]) => [x + 2, y - 4] as [number, number]), 4, "#3a3a44"); const e = tail[tail.length - 1]; p.stroke([e, [e[0] - 4, e[1] - 34]], 5, "#3a3a44"); p.ell(e[0] - 4, e[1] - 40, 11, 11, "#e8323a", 5); }
  // legs
  const leg = (x: number, y0: number, dx: number) => { p.line([[x, y0], [x + dx, 372]], FUR, 22); p.ell(x + dx + 6, 374, 16, 9, FUR, 6); };
  if (pose === "walk") { const s = k % 2 ? 1 : -1; leg(170, 290, 18 * s); leg(320, 290, -18 * s); leg(190, 290, -14 * s); leg(300, 290, 14 * s); }
  else if (pose === "stand") { leg(175, 290, 0); leg(305, 290, 0); leg(195, 290, 4); leg(285, 290, -4); }
  else if (sitP) { leg(300, 250, 6); leg(320, 250, 10); }
  // body
  if (lie) { p.ell(230, 320, 150, 52, FUR, 10); p.ell(250, 345, 100, 22, BELLY, 0); }
  else if (sitP) { p.ell(220, 310, 95, 70, FUR, 10); p.ell(270, 230, 70, 95, FUR, 10, 0, 360, 0.25); p.ell(300, 250, 34, 60, BELLY, 0, 0, 360, 0.25); }
  else { p.ell(240, 265, 130, 62, FUR, 10); p.ell(255, 295, 90, 22, BELLY, 0); for (let i = 0; i < 3; i++) p.arc(200 + i * 40, 230, 18, 26, 200, 330, 7, FUR2); }
  if (wired && !lie) { p.ell(sitP ? 270 : 230, sitP ? 250 : 262, 30, 22, "#5a6a5a", 6); p.dot(sitP ? 270 : 230, sitP ? 250 : 262, 6, "#7af07a"); }
  // head
  const [hx, hy] = lie ? [380, 300] : sitP ? [330, 130] : [370, 190];
  p.poly([[hx - 52, hy - 30], [hx - 40, hy - 96], [hx - 6, hy - 52]], FUR, 9); p.poly([[hx + 10, hy - 52], [hx + 40, hy - 98], [hx + 54, hy - 28]], FUR, 9);
  p.poly([[hx - 42, hy - 42], [hx - 36, hy - 80], [hx - 16, hy - 52]], "#f0b0c0", 0); p.poly([[hx + 20, hy - 52], [hx + 38, hy - 82], [hx + 44, hy - 40]], "#f0b0c0", 0);
  p.ell(hx, hy, 66, 56, FUR, 10);
  p.ell(hx + 34, hy + 18, 30, 22, BELLY, 0);
  if (wired) { p.ell(hx - 30, hy - 40, 9, 9, "#3a3a44", 4); }
  // face (looking right)
  const ey = hy - 8;
  for (const ex2 of [hx + 8, hx + 40]) {
    if (eye === "shut") p.arc(ex2, ey + 4, 12, 8, 20, 160, 6);
    else if (eye === "dazed") { p.stroke([[ex2 - 10, ey - 10], [ex2 + 10, ey + 10]], 6); p.stroke([[ex2 + 10, ey - 10], [ex2 - 10, ey + 10]], 6); }
    else { const r = eye === "wide" ? 17 : 14; p.ell(ex2, ey, r, r + 3, "#e8f060", 5); p.ell(ex2 + 3, ey, 4, r - 2, INKC, 0); if (eye === "smug") p.poly([[ex2 - r - 3, ey - r - 6], [ex2 + r + 3, ey - r - 6], [ex2 + r + 3, ey - 2], [ex2 - r - 3, ey - 2]], FUR, 0), p.stroke([[ex2 - r, ey - 2], [ex2 + r, ey - 2]], 5); }
  }
  p.poly([[hx + 52, hy + 8], [hx + 64, hy + 8], [hx + 58, hy + 16]], "#e87a8a", 4);
  p.arc(hx + 52, hy + 22, 8, 7, 0, 150, 4); p.arc(hx + 64, hy + 22, 8, 7, 30, 180, 4);
  for (const [dy, a] of [[12, -0.12], [20, 0.05], [28, 0.2]] as const) p.stroke([[hx + 66, hy + dy], [hx + 112, hy + dy + 40 * a]], 3);
  if (eye === "shut" && lie) { label(p, "z", hx + 70, hy - 80, 50); label(p, "z", hx + 100, hy - 120, 36); }
  // the spy hat
  if (hat) { p.ell(hx + 4, hy - 56, 70, 14, "#3a3a44", 7); p.poly([[hx - 34, hy - 58], [hx - 26, hy - 104], [hx + 34, hy - 104], [hx + 40, hy - 58]], "#3a3a44", 7); p.poly([[hx - 32, hy - 70], [hx + 38, hy - 70], [hx + 39, hy - 60], [hx - 33, hy - 60]], "#c8323a", 0); }
};
/** the wiring diagram on the board, 1000 x 700; n = parts revealed (1 mic, 2 radio, 3 antenna) */
const diagram = (n: number) => (p: Pen) => {
  p.poly([[20, 20], [980, 20], [980, 680], [20, 680]], "#2a4a7a", 12);
  for (let x = 60; x < 980; x += 60) p.stroke([[x, 24], [x, 676]], 2, "#3a5a8a"); for (let y = 60; y < 680; y += 60) p.stroke([[24, y], [976, y]], 2, "#3a5a8a");
  p.g.save(); p.g.translate(250, 210); p.g.scale(1.0, 1.0); cat("stand", 0, "open", false, n >= 3)(p); p.g.restore();
  const tag = (txt: string, x: number, y: number, tx: number, ty: number, c: string) => { p.stroke([[x, y], [tx, ty]], 6, "#f4f0e4"); p.dot(x, y, 12, c); p.poly([[tx - 150, ty - 40], [tx + 150, ty - 40], [tx + 150, ty + 40], [tx - 150, ty + 40]], c, 8); label(p, txt, tx, ty + 2, 46, INKC, "sans-serif", 280); };
  label(p, "ACOUSTIC KITTY", 500, 80, 64, "#f4f0e4");
  if (n >= 1) tag("MICROPHONE", 590, 360, 800, 200, "#ffe27a");
  if (n >= 2) tag("RADIO", 480, 470, 760, 600, "#b8f0b8");
  if (n >= 3) tag("ANTENNA", 335, 330, 200, 600, "#ffd0c8");
};
/** the hunger switch, 300 x 400 */
const hungerSwitch = (on: boolean) => (p: Pen) => {
  p.poly([[20, 20], [280, 20], [280, 380], [20, 380]], "#e8e4dc", 10);
  label(p, "HUNGER", 150, 70, 50);
  p.poly([[100, 110], [200, 110], [200, 330], [100, 330]], "#3a3a44", 8);
  p.poly([[110, on ? 120 : 220], [190, on ? 120 : 220], [190, on ? 220 : 320], [110, on ? 220 : 320]], on ? "#7ac87a" : "#e8505a", 8);
  label(p, on ? "ON" : "OFF", 150, on ? 170 : 270, 48, "#f4f0e4");
};
/** a stack of banknote bundles, 400 x 300 */
const money = (p: Pen) => {
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3 - r; c++) { const x = 60 + c * 110 + r * 55, y = 240 - r * 70; p.poly([[x, y - 60], [x + 110, y - 60], [x + 110, y], [x, y]], "#7ac87a", 7); p.poly([[x + 40, y - 60], [x + 70, y - 60], [x + 70, y], [x + 40, y]], "#f4f0e4", 0); label(p, "$", x + 55, y - 30, 40, "#2a5a2a"); }
};
/** a wall calendar page, 300 x 360 */
const calendar = (n: number) => (p: Pen) => {
  p.poly([[20, 40], [280, 40], [280, 340], [20, 340]], "#f4f0e4", 10); p.poly([[20, 40], [280, 40], [280, 110], [20, 110]], "#c8323a", 0); p.stroke([[20, 110], [280, 110]], 8);
  label(p, "YEAR", 150, 76, 48, "#f4f0e4"); label(p, `${n}`, 150, 230, 170);
  for (const x of [80, 220]) p.ell(x, 40, 12, 22, "#b8c0c8", 6);
};
/** the report folder, 800 x 600 */
const report = (stampK: number) => (p: Pen) => {
  p.poly([[60, 80], [300, 80], [330, 40], [740, 40], [740, 560], [60, 560]], "#d8b46a", 12);
  p.poly([[90, 110], [710, 110], [710, 530], [90, 530]], "#f4f0e4", 8);
  label(p, "VIEWS ON", 400, 190, 66); label(p, "TRAINED CATS", 400, 280, 76);
  for (let i = 0; i < 4; i++) p.poly([[150, 350 + i * 40], [i % 2 ? 560 : 650, 350 + i * 40], [i % 2 ? 560 : 650, 372 + i * 40], [150, 372 + i * 40]], "#1f1f24", 0);
  if (stampK > 0) { p.g.save(); p.g.globalAlpha = Math.min(1, stampK); p.g.translate(400, 300); p.g.rotate(-0.12); p.poly([[-300, -70], [300, -70], [300, 70], [-300, 70]], null, 14); p.g.strokeStyle = "#d8323a"; label(p, "SECRET", 0, 4, 100, "#d8323a"); p.g.restore(); }
};
/** a rubber-stamp mark, 900 x 300 */
const stampMark = (text: string, c = "#d8323a") => (p: Pen) => {
  p.g.save(); p.g.strokeStyle = c; p.g.lineWidth = 22; p.g.strokeRect(30, 30, 840, 240); p.g.lineWidth = 8; p.g.strokeRect(56, 56, 788, 188); p.g.restore();
  label(p, text, 450, 155, 130, c, "sans-serif", 760);
};
/** the crate of the bad idea, 600 x 500 */
const crate = (p: Pen) => {
  p.poly([[40, 60], [560, 60], [560, 460], [40, 460]], "#c8904a", 12);
  for (let i = 0; i < 4; i++) p.stroke([[40, 160 + i * 100], [560, 160 + i * 100]], 6, "#8a5a2a");
  p.stroke([[40, 60], [560, 460]], 14, "#8a5a2a"); p.stroke([[560, 60], [40, 460]], 14, "#8a5a2a");
  p.poly([[100, 200], [500, 200], [500, 320], [100, 320]], "#f4f0e4", 8); label(p, "BAD IDEA", 300, 262, 76, "#c8323a");
};
/** the in-tray with its label, 500 x 300 */
const inTray = (p: Pen) => { p.poly([[30, 160], [470, 160], [440, 260], [60, 260]], "#a8743a", 10); p.poly([[120, 40], [380, 40], [380, 130], [120, 130]], "#f4ead0", 8); label(p, "CAT REPORTS", 250, 86, 40); };
const cobweb = (p: Pen) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI / 2; p.stroke([[0, 0], [200 * Math.cos(a), 200 * Math.sin(a)]], 3, "#f4f0e4"); } for (const r of [60, 110, 160]) p.arc(0, 0, r, r, 0, 90, 3, "#f4f0e4"); };
/** the framed portrait of the cat in its hat, 400 x 480 */
const portraitCat = (p: Pen) => {
  p.poly([[20, 20], [380, 20], [380, 460], [20, 460]], "#c8a040", 12); p.poly([[50, 50], [350, 50], [350, 430], [50, 430]], "#6a8aaa", 8);
  p.g.save(); p.g.translate(-35, 50); p.g.scale(0.82, 0.82); cat("sit", 0, "smug", true)(p); p.g.restore();
  p.poly([[110, 395], [290, 395], [290, 445], [110, 445]], "#f4ead0", 6); label(p, "AGENT KITTY", 200, 421, 30);
};
/** headphones over a head, 300 x 200 */
const phones = (p: Pen) => { p.arc(150, 150, 110, 120, 190, 350, 16, "#3a3a44"); p.ell(42, 150, 26, 40, "#3a3a44", 6); p.ell(258, 150, 26, 40, "#3a3a44", 6); };
const bubble = (text: string, px = 54) => (p: Pen) => {
  p.ell(250, 160, 220, 130, "#ffffff", 10); p.poly([[180, 270], [140, 360], [240, 282]], "#ffffff", 0); p.stroke([[180, 280], [140, 360], [230, 288]], 10);
  label(p, text, 250, 160, px, INKC, "sans-serif", 380);
};
const thought = (draw: (p: Pen) => void) => (p: Pen) => {
  p.ell(250, 160, 220, 140, "#ffffff", 10); p.ell(110, 320, 30, 24, "#ffffff", 8); p.ell(70, 360, 16, 13, "#ffffff", 6);
  p.g.save(); p.g.translate(120, 50); p.g.scale(0.52, 0.52); draw(p); p.g.restore();
};
const fish = (p: Pen) => { p.ell(220, 200, 150, 80, "#7aa8d8", 10); p.poly([[70, 200], [10, 130], [10, 270]], "#7aa8d8", 10); p.ell(310, 180, 14, 14, "#ffffff", 5); p.dot(314, 180, 6); };
const scroll = (text1: string, text2: string) => (p: Pen) => {
  p.poly([[60, 40], [940, 40], [940, 380], [60, 380]], "#f4e6c4", 12);
  p.ell(60, 210, 30, 175, "#e0cfa4", 10); p.ell(940, 210, 30, 175, "#e0cfa4", 10);
  label(p, text1, 500, 150, 96, "#3a2410", "sans-serif", 820); label(p, text2, 500, 285, 96, "#3a2410", "sans-serif", 820);
};
const question = (p: Pen) => { p.ell(150, 150, 120, 120, "#ffe27a", 10); label(p, "?", 150, 160, 190); };
const stars = (k: number) => (p: Pen) => { for (let i = 0; i < 3; i++) { const a = k * 0.7 + i * 2.1, x = 150 + 90 * Math.cos(a), y = 100 + 30 * Math.sin(a); p.poly([[x, y - 26], [x + 8, y - 8], [x + 26, y], [x + 8, y + 8], [x, y + 26], [x - 8, y + 8], [x - 26, y], [x - 8, y - 8]], "#ffe27a", 5); } };
const puff = (k: number) => (p: Pen) => { for (let i = 0; i < 4; i++) p.ell(50 + i * 34, 80 - 20 * ((i + k) % 2), 36 + 6 * ((i + k) % 3), 30, "#e8e4dc", 6); };
const arrowDown = (p: Pen) => p.poly([[70, 20], [130, 20], [130, 120], [180, 120], [100, 200], [20, 120], [70, 120]], "#ffe27a", 10);

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const Lb = (x: number, y: number, z: number) => h(LAB, x, y, z);
  const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);
  const ph = (rate: number, k = 0) => Math.floor(t * rate + k) % 2;
  const burst = (key: string, text: string, fill: string, at: V3, t0: number, w = 0.9, px = 110, rot = 0.08) => { if (t >= t0) { const k = pop(t, t0); card(out, key, 500, 400, wordBurst(text, fill, px), at, w * k, 0.8 * w * k, { rot }); } };
  const board = (key: string, t1: string, t2: string, at: V3, t0: number, w = 1.2, fill = "#f4ead0") => { if (t >= t0) { const k = pop(t, t0); card(out, key, 800, 330, sign(t1, t2, fill), at, w * k, 0.41 * w * k); } };
  const icon = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, t0: number, w: number, hh2: number, rot = 0, extra: Partial<FxPlace> = {}) => { if (t >= t0) { const k = pop(t, t0); card(out, key, cw, ch, draw, at, w * k, hh2 * k, { rot, ...extra }); } };
  const say = (key: string, text: string, at: V3, t0: number, w = 0.9, px = 60) => { if (t >= t0) { const k = pop(t, t0); card(out, key, 500, 400, bubble(text, px), at, w * k, 0.8 * w * k); } };
  const dust = (key: string, at: V3, t0: number, life = 0.6, sz = 1) => { const u = (t - t0) / life; if (u >= 0 && u < 1) card(out, `${key}${Math.floor(u * 3)}`, 200, 140, puff(Math.floor(u * 3)), [at[0], at[1] + 0.2 + 0.2 * u, at[2]], (0.6 + 0.5 * u) * sz, (0.42 + 0.35 * u) * sz, { soft: true }); };
  /** the cat: a card standing on the ground facing the camera; faceLeft mirrors it (walking toward -x / screen right) */
  const kitty = (at: V3, pose: CatPose, eye: CatEye, hatOn: boolean, wired: boolean, sc = 1, faceLeft = false, shadow = true) => {
    const k = pose === "walk" ? ph(6) : 0;
    const w = 0.62 * sc, hh2 = 0.5 * sc, bob = pose === "walk" ? 0.012 * k * sc : 0;
    card(out, `cat|${pose}|${k}|${eye}|${hatOn}|${wired}`, 500, 400, cat(pose, k, eye, hatOn, wired), [at[0], at[1] + hh2 / 2 + bob - 0.02 * sc, at[2]], faceLeft ? -w : w, hh2, { yaw: Math.atan2(cam.pos.x - at[0], cam.pos.z - at[2]) });
    if (shadow) blob(out, at[0], at[1], at[2], sc * 0.6);
  };
  /** a vehicle heading along (dx, dz), with an optional seated driver on the left seat */
  const car = (i: number, kind: Kind, color: string, x: number, z: number, dx: number, dz: number, driver: Expr | null = "neutral", o: Outfit = TAXIDRV) => {
    const yaw = Math.atan2(dx, dz);
    out.cars.push({ kind, color, x, y: 0, z, yaw });
    if (kind !== "van") blob(out, x, 0, z, 2.4, 0.8);
    if (driver && kind !== "van") {
      const lx = 0.36, wx = x + lx * Math.cos(yaw), wz = z - lx * Math.sin(yaw);
      out.places.push(person(cam, { i: 300 + i, o, okey: `drv${i}` }, wx, 0.5, wz, { side: false, mirror: false }, { ...sit(driver), blink: lidAt(t, 300 + i) }, {}, 0.7));
    }
  };
  const benchMen = (expr0: Expr, expr1: Expr) => {
    P({ i: 40, o: BENCHMEN[0], key: "bm0", at: [BENCH[0] + 0.45, 0.02, BENCH[2] - 0.05], fo: sit(expr0), blob: false });
    P({ i: 41, o: BENCHMEN[1], key: "bm1", at: [BENCH[0] - 0.45, 0.02, BENCH[2] - 0.05], fo: sit(expr1), blob: false });
  };
  /** the van, parked on the far lane heading -x, door open toward the camera; two agents inside with headphones */
  const van = (e0: Expr, e1: Expr) => {
    car(60, "van", "#e8e0cc", VAN[0], VAN[2], -1, 0, null);
    for (const [k, dx] of [[0, 0.55], [1, -0.55]] as const) {
      const at: V3 = [VAN[0] + dx, 0.6, VAN[2] + 0.15];
      P({ i: 50 + k, o: AGENT[k], key: `ag${k}`, at, fo: sit(k ? e1 : e0), blob: false, scale: 0.85 });
      card(out, "phones", 300, 200, phones, [at[0], at[1] + 1.46 * 0.85, at[2] - 0.02], 0.36, 0.24);
    }
  };
  switch (id) {
    case 1: {
      // the lab: the cat in its little hat on the table, two scientists, money on the side bench
      kitty(Lb(0, 1.05, 2.6), "sit", ex<CatEye>(t, [0, "open"], [ST.T_SPY, "smug"]), true, false, 1.3, false, false);
      P({ i: 1, o: SCI[0], key: "sci0", at: Lb(-1.6, 0, 3.0), fo: stand(ex(t, [0, "smile"], [ST.T_SPY, "grin"]), { prop: "paperUp" }) });
      P({ i: 2, o: AGENT[2], key: "ag2", at: Lb(1.6, 0, 3.2), fo: stand(ex(t, [0, "stern"], [ST.T_MILLIONS, "proud"])) });
      for (let k = 0; k < 3; k++) icon(`m1${k}`, 400, 300, money, Lb(-4.3 + 0.4 * k, 1.15 + 0.25 * k, 2.4 + 0.3 * k), ST.T_MILLIONS + 0.15 * k, 1.0, 0.75);
      burst("1960s", "1960s", "#ffe27a", Lb(-0.9, 2.9, 3.4), ST.T_1960, 1.3, 120, -0.06);
      board("cia", "THE CIA", "", Lb(1.0, 2.6, 3.6), ST.T_CIA, 1.4, "#d0e0ff");
      burst("millions", "$ MILLIONS", "#b8f0b8", Lb(-1.4, 1.9, 2.2), ST.T_MILLIONS, 1.3, 80, 0.06);
      burst("spy", "SPY!", "#ff8a6a", Lb(0.75, 1.95, 2.2), ST.T_SPY, 0.9, 140, 0.1);
      break;
    }
    case 2: {
      benchMen(ex(t, [0, "stern"], [ST.T_SECRET, "nervous"]), ex(t, [0, "neutral"], [ST.T_SECRET, "stern"]));
      board("cold", "THE COLD WAR", "", [BENCH[0], 2.9, BENCH[2] + 0.3], ST.T_COLD, 2.0, "#d0e0ff");
      say("psst", "TOP SECRET...", [BENCH[0] + 0.9, 2.0, BENCH[2] - 0.2], ST.T_SECRET, 1.2, 62);
      for (let k = 0; k < 3; k++) P({ i: 70 + k, o: [SCI[2], BENCHMEN[0], AGENT[1]][k], key: `pw${k}`, at: [-5 + 3.5 * k + 0.5 * Math.sin(t * 0.6 + k), 0.03, 6.7], fo: { mode: "stroll", phase: ((t * 1.3 + k * 0.37) % 1), lift: 40, expr: "neutral" }, scale: 0.95 });
      break;
    }
    case 3: {
      benchMen(ex(t, [0, "stern"]), ex(t, [0, "neutral"]));
      say("psst2", "...", [BENCH[0] - 0.2, 2.0, BENCH[2] - 0.2], 0, 0.8, 90);
      kitty([strollX(t), 0.03, 6.6], "walk", "smug", false, false, 1.0, true);
      board("who", "WHO SUSPECTS", "A CAT?", [strollX(t) - 0.1, 1.05, 6.2], ST.T_WHO, 1.0, "#ffe8c0");
      icon("q", 300, 300, question, [strollX(t) - 0.5, 0.65, 6.3], ST.T_CAT2, 0.35, 0.35);
      break;
    }
    case 4: {
      // the operating table: the cat asleep, two surgeons, the wiring diagram on the board behind
      kitty(Lb(0, 1.05, 2.6), "lie", "shut", false, t >= ST.T_ANTENNA, 1.25, false, false);
      P({ i: 3, o: SCI[1], key: "sci1", at: Lb(-1.25, 0, 3.0), fo: stand(ex(t, [0, "neutral"], [ST.T_MIC, "smile"]), { prop: "wrenchUp" }) });
      P({ i: 4, o: SCI[2], key: "sci2", at: Lb(1.25, 0, 3.0), fo: stand(ex(t, [0, "smile"], [ST.T_RADIO, "grin"])) });
      const n = t >= ST.T_ANTENNA ? 3 : t >= ST.T_RADIO ? 2 : t >= ST.T_MIC ? 1 : 0;
      icon(`diag${n}`, 1000, 700, diagram(n), Lb(-1.5, 3.55, 5.85), ST.T_SURGEONS - 0.3, 3.4, 2.38, 0, { yaw: Math.PI });
      burst("mic", "MIC!", "#ffe27a", Lb(0.55, 1.75, 2.3), ST.T_MIC, 0.6, 130, -0.08);
      burst("radio", "RADIO!", "#b8f0b8", Lb(-0.2, 1.6, 2.2), ST.T_RADIO, 0.65, 110, 0.06);
      burst("antenna", "ANTENNA!", "#ffd0c8", Lb(-0.8, 1.75, 2.3), ST.T_ANTENNA, 0.75, 90, -0.06);
      break;
    }
    case 5: {
      // the lab floor: the scientist points one way, the cat goes the other, to the food bowl
      const x = labCatX(t), going = t >= ST.T_HUNGRY - 0.2;
      kitty(Lb(x, 0, 2.4), going ? "walk" : "sit", going ? "wide" : "smug", false, true, 1.0, !going);
      P({ i: 5, o: SCI[0], key: "sci0", at: Lb(-1.7, 0, 3.0), fo: stand(ex(t, [0, "stern"], [ST.T_ORDERS, "shock"], [ST.T_OFF, "sad"]), { prop: "point" }) });
      say("go", "GO LEFT!", Lb(-1.6, 2.35, 2.8), 17.75, 0.9, 64);
      burst("nope", "NOPE.", "#ffd0c8", Lb(x - 0.1, 0.95, 2.2), ST.T_ORDERS, 0.55, 120, 0.08);
      if (t >= ST.T_HUNGRY - 0.2) card(out, "fishT", 500, 400, thought(fish), Lb(x + 0.3, 0.95, 2.2), 0.6, 0.48);
      burst("hungry", "HUNGRY!", "#ffe27a", Lb(1.8, 1.3, 2.4), ST.T_HUNGRY, 0.7, 100, -0.06);
      break;
    }
    case 6: {
      kitty(Lb(0.1, 1.05, 2.6), "lie", "shut", true, true, 1.25, false, false);
      P({ i: 6, o: SCI[1], key: "sci1", at: Lb(-1.2, 0, 3.0), fo: stand(ex(t, [0, "neutral"], [ST.T_HOFF, "proud"]), { prop: "wrenchUp" }) });
      const off = t >= ST.T_HOFF;
      icon(`sw${off}`, 300, 400, hungerSwitch(!off), Lb(0.8, 1.7, 2.9), ST.T_OPERATED, 0.55, 0.73);
      burst("again", "AGAIN!", "#ffd0c8", Lb(-0.7, 1.95, 2.4), ST.T_OPERATED, 0.6, 110, 0.06);
      burst("click", "CLICK!", "#ffe27a", Lb(1.3, 2.3, 3.0), ST.T_HOFF, 0.6, 110, -0.08);
      break;
    }
    case 7: {
      // five years and a mountain of money: the pile grows, then the cat is READY
      const n = Math.min(9, Math.floor(Math.max(0, t - 24.9) * 3.2));
      for (let k = 0; k < n; k++) card(out, `mp${k}`, 400, 300, money, Lb(-3.0 - 0.5 * (k % 3) + 0.25 * Math.floor(k / 3), 0.55 + 0.5 * Math.floor(k / 3), 2.6 + 0.15 * (k % 3)), 1.1, 0.82);
      const year = Math.min(5, 1 + Math.floor(Math.max(0, t - 24.9) * 2.2));
      icon(`cal${year}`, 300, 360, calendar(year), Lb(-1.2, 2.9, 5.85), 24.8, 1.0, 1.2, 0, { yaw: Math.PI });
      burst("5y", "5 YEARS", "#d0e0ff", Lb(-0.3, 2.4, 4.6), ST.T_FIVE, 0.9, 100, 0.06);
      board("est", "BY ONE ESTIMATE", "", Lb(-2.6, 3.1, 3.2), ST.T_ESTIMATE, 1.6, "#f4ead0");
      burst("20m", "$20,000,000", "#b8f0b8", Lb(-2.4, 2.4, 2.4), ST.T_20M, 1.8, 70, -0.05);
      kitty(Lb(-0.6, 0, 2.2), "sit", t >= ST.T_READY ? "smug" : "open", true, true, 1.1, false);
      board("ak", "ACOUSTIC KITTY", "", Lb(-0.6, 1.25, 1.9), ST.T_KITTY, 1.4, "#ffe8c0");
      burst("ready", "READY!", "#ffe27a", Lb(0.2, 1.7, 1.8), ST.T_READY, 0.8, 120, 0.08);
      break;
    }
    case 8: {
      van(ex(t, [0, "stern"], [ST.T_LETOUT, "grin"]), ex(t, [0, "neutral"], [ST.T_TWO, "proud"]));
      benchMen("neutral", "stern");
      const out2 = t >= ST.T_LETOUT;
      kitty([CAT_X + (out2 ? 0 : 0.5), out2 ? 0.03 : 0.62, out2 ? catZ(t) : VAN[2] - 0.2], out2 ? "stand" : "sit", "smug", false, true, 1.0, false);
      if (out2 && t < ST.T_LETOUT + 0.5) dust("hop", [CAT_X, 0.1, 0.4], ST.T_LETOUT, 0.5, 0.7);
      board("target", "TWO MEN", "ON A BENCH", [BENCH[0], 2.55, BENCH[2] - 0.3], ST.T_TWO, 1.6, "#ffd0c8");
      icon("arr", 200, 220, arrowDown, [BENCH[0], 1.9, BENCH[2] - 0.3], ST.T_BENCH, 0.35, 0.38);
      board("go2", "MISSION 1", "", [CAT_X + 0.2, 2.9, 0.4], ST.T_AGENTS, 1.4, "#d0e0ff");
      break;
    }
    case 9: {
      van(ex(t, [0, "grin"], [ST.T_ROAD, "nervous"], [ST.T_TAXI, "shock"]), ex(t, [0, "proud"], [ST.T_ROAD, "nervous"], [ST.T_TAXI, "shock"]));
      const hit = t >= ST.T_TAXI;
      if (!hit) kitty([CAT_X, 0.0, catZ(t)], t >= ST.T_WALKED ? "walk" : "stand", t >= ST.T_HIT ? "wide" : "smug", false, true, 1.0, false);
      const tx = taxiX(t);
      if (tx > CAT_X - 30 && tx < CAT_X + 30) car(61, "taxi", "#f4c83a", tx, -LANE, -1, 0, ex<Expr>(t, [0, "whistle"], [ST.T_TAXI, "shock"]));
      board("acc", "ACCORDING TO", "A FORMER CIA OFFICER", [CAT_X + 0.4, 2.3, 0.2], ST.T_ACCORDING, 2.2, "#f4ead0");
      burst("honk", "HONK!", "#ffe27a", [CAT_X + 2.6, 1.6, -1.6], ST.T_HIT - 0.15, 0.9, 120, -0.08);
      if (hit) {
        burst("bonk", "BONK!", "#ff8a6a", [CAT_X - 0.4, 1.1, -1.5], ST.T_TAXI, 1.3, 130, 0.1);
        for (let k = 0; k < 3; k++) dust(`hd${k}`, [CAT_X - 0.6 - 0.5 * k, 0.2, -1.4], ST.T_TAXI + 0.06 * k, 0.9, 1.4);
        if (t > ST.T_TAXI + 0.3) card(out, `st${ph(6)}`, 300, 200, stars(ph(6)), [CAT_X, 0.7, -1.2], 0.6, 0.4);
      }
      break;
    }
    case 10: {
      const stampK = clamp01((t - 41.0) / 0.2);
      icon("report", 800, 600, report(stampK), Of(0, 1.32, 3.1), ST.T_REPORT - 1.1, 1.1, 0.82, 0.04, { flat: true });
      P({ i: 8, o: AGENT[2], key: "ag2", at: Of(0, 0, 4.4), fo: stand(ex(t, [0, "stern"], [ST.T_REMARK, "proud"], [ST.T_NOT, "shock"], [ST.T_PRACTICAL, "sad"]), { prop: "paperUp" }) });
      burst("twist", "TWIST!", "#ffe27a", Of(-1.1, 2.4, 3.6), ST.T_TWIST, 0.8, 120, 0.08);
      board("remark", "A REMARKABLE", "SCIENTIFIC ACHIEVEMENT", Of(0, 2.5, 4.0), ST.T_REMARK, 2.6, "#b8f0b8");
      if (t >= ST.T_NOT) { const k = pop(t, ST.T_NOT); card(out, "notprac", 900, 300, stampMark("NOT PRACTICAL"), Of(0.1, 1.75, 2.7), 2.0 * k, 0.67 * k, { rot: -0.1 }); }
      break;
    }
    case 11: {
      // night: two men keep pushing the crate of the bad idea across the office
      const x = lerp(1.4, -0.3, smooth((t - 47.2) / 2.6));
      card(out, "crate", 600, 500, crate, Of(x, 0.62, 3.2), 1.5, 1.25, { yaw: Math.PI });
      P({ i: 9, o: SCI[0], key: "sci0", at: Of(x + 1.05, 0, 3.4), fo: stand(ex(t, [0, "tired"], [ST.T_BAD, "nervous"]), { tilt: -0.18 }) });
      P({ i: 10, o: AGENT[1], key: "ag1", at: Of(x + 1.55, 0, 3.7), fo: stand(ex(t, [0, "stern"], [ST.T_BAD, "tired"]), { tilt: -0.2 }) });
      icon("q2", 300, 300, question, Of(x - 0.2, 2.0, 3.0), ST.T_HOW, 0.6, 0.6);
      board("smart", "SMART PEOPLE", "", Of(x + 1.3, 2.4, 3.5), ST.T_SMART, 1.3, "#d0e0ff");
      break;
    }
    case 12: {
      // the money stack keeps growing beside the nervous official
      const n = Math.min(10, 1 + Math.floor(Math.max(0, t - 50.4) * 2.3));
      for (let k = 0; k < n; k++) card(out, `ms${k}`, 400, 300, money, Of(-0.6 + 0.12 * (k % 2), 0.35 + 0.42 * k, 3.4), 1.0, 0.75, { yaw: Math.PI });
      P({ i: 11, o: AGENT[2], key: "ag2", at: Of(0.9, 0, 3.2), fo: stand(ex(t, [0, "nervous"], [ST.T_SPENT, "pained"], [ST.T_STOP, "shock"])) });
      if (t >= ST.T_SUNK - 0.3) { const k = pop(t, ST.T_SUNK - 0.3); card(out, "sunk", 1000, 420, scroll("SUNK COST", "FALLACY"), Of(0.2, 2.4 + 0.42 * Math.min(4, n - 1) * 0.5, 2.6), 1.9 * k, 0.8 * k); }
      board("spent", "ALREADY SPENT", "", Of(-0.6, 1.0, 2.9), ST.T_SPENT, 1.2, "#b8f0b8");
      board("harder", "HARDER TO STOP", "", Of(0.9, 1.6, 2.6), ST.T_HARDER, 1.2, "#ffd0c8");
      break;
    }
    case 13: {
      icon("report2", 800, 600, report(1), Of(0, 1.32, 3.1), 0, 1.1, 0.82, 0.04, { flat: true });
      if (t >= ST.T_CANCELLED) { const k = pop(t, ST.T_CANCELLED); card(out, "cancel", 900, 300, stampMark("CANCELLED"), Of(0, 1.36, 3.05), 1.05 * k, 0.35 * k, { flat: true, rot: 0.15 }); }
      burst("1967", "1967", "#ffe27a", Of(-0.8, 2.0, 3.2), ST.T_1967, 0.8, 140, -0.08);
      icon("tray", 500, 300, inTray, Of(-1.0, 1.15, 3.0), 0, 0.6, 0.36);
      card(out, "web", 200, 200, cobweb, Of(-1.2, 1.3, 2.98), 0.25, 0.25);
      burst("zero", "0", "#ffd0c8", Of(-1.0, 1.65, 2.95), ST.T_FILED, 0.5, 200, 0.06);
      icon("portrait", 400, 480, portraitCat, Of(-1.8, 2.9, 5.85), 0, 1.2, 1.44, 0, { yaw: Math.PI });
      break;
    }
  }
  void bodySide; void CARD_K; void fxBurst; void fxStars; void lerp; void clamp01;
  return out;
};
export { FPS };
