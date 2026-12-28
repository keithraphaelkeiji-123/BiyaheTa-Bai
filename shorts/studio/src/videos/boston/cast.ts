// "The Horse Flu and the Great Boston Fire" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxPuff, fxBurst, fxStars, fxNote, fxDrum, fxSplash, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { PARADE,
  FPS, SHOTS, V3, clamp01, smooth, h, FIREHOUSE, STABLE, STREET_W, HORSE_SICK, WAREHOUSE_X,
  T_FIRE1, T_HORSE1, T_COLD, T_STREETCARS, T_DELIVERIES, T_ENGINES, T_FLU, T_AMERICA, T_SICK, T_HALT, T_EMPTY, T_STOPPED, T_PLAN,
  T_FIVE, T_MEN, T_HAND, T_CAUGHT, T_ROPES, T_RAN, T_SLOW, T_ARRIVED, T_JUMPING, T_BUILDING, T_CREWS, T_TWELVE, T_SEVEN, T_GONE,
  T_ACRES, T_CASCADE, T_ONE, T_NEXT1, T_NEXT2, T_NEXT3, T_SNIFFLE, T_HOLE, T_REMEMBER, T_COLD2, T_FIRE2,
} from "./story";
import { LIGHTS } from "./lights";
import { NOINK } from "./ink";
import { trousers, BODY as KBODY, puffDraw, staged, swap } from "../../restyle/kit";
import * as TT from "./story";
import { PROP_DRAW, drawTwoHand } from "./toon";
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
const BODY = KBODY;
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
  dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat); this.mesh.customDepthMaterial = this.dmat;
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
    else { this.mat.map = t; this.soft.map = t; this.dmat.map = t; this.mesh.renderOrder = 0; }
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
  if (KBODY) return swap(cam, who, x, y, z, view, fo, so, scale);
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
  if (LNAME === ("off" as string)) {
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
const CHIEF: Outfit = { jacket: "#1e2440", pants: "#2a2a32", boots: "#121014", hat: "shako", moustache: "#5a4030", buttons: "#d8b04a", skin: SK[0], build: "stout" };
const MEN: Outfit[] = [
  { jacket: "#b8323a", pants: "#2a2a32", boots: "#1f1a20", hat: "copcap" as never, cap: "#2a2a3a", skin: SK[0], moustache: "#4a3020" },
  { jacket: "#b8323a", pants: "#2a2a32", boots: "#1f1a20", hat: "copcap" as never, cap: "#2a2a3a", skin: SK[2] },
  { jacket: "#8a6a3a", pants: "#3a3a44", boots: "#1f1a20", hat: "copcap" as never, cap: "#5a3a2a", skin: SK[3] },
  { jacket: "#3a5a7a", pants: "#3a3a44", boots: "#1f1a20", hat: "hair", hair: "#3a2a22", skin: SK[1], build: "stout" },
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
  out.fx.push({ key, cw, ch, draw, x: at[0], y: at[1], z: at[2], w, h: hh, ...extra, ...((draw as { hard?: boolean }).hard ? { soft: false } : {}) });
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
/** a horse, side view facing right, 600 x 400: walk (ph legs), sick (scarf, droopy, drip), sneeze (head thrown forward) */
const horse = (mode: "walk" | "sick" | "sneeze", ph = 0, coat = "#9a6a3e") => (p: Pen) => {
  const g = p.g, MANE = "#4a2e1a";
  const legs: [number, number][] = [[200, ph % 2 ? 10 : -10], [250, ph % 2 ? -10 : 10], [390, ph % 2 ? -10 : 10], [430, ph % 2 ? 10 : -10]];
  for (const [x, d] of legs) p.poly([[x - 13, 230], [x + 13, 230], [x + 13 + (mode === "walk" ? d : 0), 370], [x - 13 + (mode === "walk" ? d : 0), 370]], coat, 8);
  for (const [x, d] of legs) p.ell(x + (mode === "walk" ? d : 0), 372, 18, 10, "#2a2a2a", 6);
  g.strokeStyle = MANE; g.lineWidth = 22; g.lineCap = "round"; g.beginPath(); g.moveTo(150, 175); g.quadraticCurveTo(100, 220, 120, 290); g.stroke();
  p.ell(310, 210, 165, 75, coat, 10);
  const nx = mode === "sneeze" ? 500 : 470, ny = mode === "sick" ? 150 : mode === "sneeze" ? 120 : 110;
  p.poly([[420, 190], [nx - 20, ny - 40], [nx + 30, ny - 30], [470, 230]], coat, 10);
  p.poly([[nx - 30, ny - 40], [nx + 90, ny + 10 + (mode === "sick" ? 30 : 0)], [nx + 70, ny + 50 + (mode === "sick" ? 30 : 0)], [nx - 20, ny + 20]], coat, 10);
  p.poly([[nx - 10, ny - 40], [nx + 4, ny - 86], [nx + 18, ny - 40]], coat, 8);
  g.strokeStyle = MANE; g.lineWidth = 18; g.beginPath(); g.moveTo(nx - 20, ny - 40); g.quadraticCurveTo(440, 150, 410, 185); g.stroke();
  const ex2 = nx + 26, ey = ny - 6 + (mode === "sick" ? 14 : 0);
  if (mode === "sick") { p.ell(ex2, ey, 10, 6, "#fff", 4, 0, 180); p.stroke([[ex2 - 12, ey], [ex2 + 12, ey]], 5); p.ell(nx + 82, ny + 70, 6, 10, "#9ad0f0", 3); }
  else if (mode === "sneeze") { p.stroke([[ex2 - 10, ey - 6], [ex2 + 4, ey], [ex2 - 10, ey + 6]], 6); for (let i = 0; i < 6; i++) p.stroke([[nx + 100 + i * 8, ny + 30 + (i - 3) * 12], [nx + 140 + i * 10, ny + 30 + (i - 3) * 22]], 6); }
  else p.dot(ex2, ey, 7);
  p.dot(nx + 78, ny + 36 + (mode === "sick" ? 30 : 0), 5);
  if (mode !== "walk") { p.poly([[400, 185], [460, 200], [470, 240], [410, 228]], "#c8323a", 8); p.poly([[420, 230], [440, 290], [418, 292]], "#c8323a", 6); }
};
/** flames: three tongues, phase k 0..3, 300 x 400 */
const flames = (k: number) => (p: Pen) => {
  const tong = (x: number, w: number, hgt: number, col: string, wob: number) => p.poly([[x - w, 390], [x - w * 0.8, 260], [x - w * 0.3 + wob, 390 - hgt], [x + w * 0.2 + wob, 300], [x + w * 0.5 - wob, 390 - hgt * 0.8], [x + w, 280], [x + w * 0.9, 390]], col, 8);
  const wob = [0, 14, -8, 10][k % 4];
  tong(150, 130, 330, "#e8502a", wob); tong(150, 90, 250, "#f8a030", -wob); tong(150, 50, 160, "#ffe27a", wob * 0.5);
};
const smoke = (k: number) => (p: Pen) => { // one billowing column: overlapping puffs, dark below, light on top
  const puffs = [[200, 330, 46], [165, 285, 52], [235, 275, 56], [185, 215, 66], [255, 200, 62], [150, 150, 62], [225, 125, 74], [285, 130, 50]];
  for (const [d, c] of [[7, "#3e3a42"], [0, "#6a646c"]] as const) puffs.forEach(([x, y, r], i) => p.ell(x + 7 * Math.sin(k * 1.6 + i * 2), y, r + d, r * 0.92 + d, c, 0));
  puffs.slice(3).forEach(([x, y, r], i) => p.ell(x - r * 0.2 + 7 * Math.sin(k * 1.6 + (i + 3) * 2), y - r * 0.28, r * 0.55, r * 0.42, "#8a848c", 0));
};
/** a wooden milepost, 800 x 1000, planted at the bottom edge */
const milepost = (p: Pen) => { p.poly([[370, 330], [430, 330], [430, 1000], [370, 1000]], "#7a5030", 12); p.poly([[60, 90], [640, 90], [750, 230], [640, 370], [60, 370]], "#f4ead0", 14); label(p, "BOSTON", 360, 170, 104); label(p, "12 MILES", 360, 290, 96, "#a8323a"); };
const wordBurst = (text: string, fill: string, px = 120) => (p: Pen) => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, r = i % 2 ? 190 : 140 + 20 * Math.sin(i * 2.7); pts.push([250 + r * 1.2 * Math.cos(a), 200 + r * 0.95 * Math.sin(a)]); }
  p.poly(pts, fill, 12); label(p, text, 250, 205, px);
};
const sign = (t1: string, t2: string, fill = "#f4ead0") => (p: Pen) => { p.poly([[20, 30], [780, 30], [780, 300], [20, 300]], fill, 12); label(p, t1, 400, 115, 84); label(p, t2, 400, 225, 70, "#5a3a20"); };
/** North America with the flu spreading (u 0..1) from the north-east */
const fluMap = (u: number) => (p: Pen) => {
  p.poly([[20, 20], [780, 20], [780, 540], [20, 540]], "#7ab8e0", 12);
  p.poly([[60, 90], [150, 60], [420, 66], [470, 150], [520, 70], [640, 80], [730, 130], [690, 185], [655, 200], [600, 290], [585, 360], [610, 440], [580, 450], [545, 385], [450, 392], [440, 470], [480, 520], [420, 520], [330, 430], [230, 385], [150, 300], [110, 190]], "#9ac07a", 10); // North America
  label(p, "HORSE FLU", 285, 130, 48, "#c8323a");
  const g = p.g; g.fillStyle = "rgba(200,50,58,0.55)";
  for (let i = 0; i < 40; i++) { const d = i / 40; if (d > u) break; const a = i * 2.39, r2 = 40 + 400 * d; const x = 640 - r2 * Math.abs(Math.cos(a)) * 0.9, y = 160 + r2 * Math.abs(Math.sin(a)) * 0.7; if (x > 90 && y < 480) { g.beginPath(); g.arc(x, y, 18, 0, 7); g.fill(); } }
  p.ell(650, 175, 14, 14, "#c8323a", 5); { const g2 = p.g; g2.font = "bold 46px sans-serif"; g2.lineWidth = 12; g2.lineJoin = "round"; g2.strokeStyle = "#f6f2e8"; g2.textAlign = "center"; g2.textBaseline = "middle"; g2.strokeText("BOSTON", 610, 232); } label(p, "BOSTON", 610, 232, 46);
};
const scroll = (text1: string, text2: string) => (p: Pen) => {
  p.poly([[60, 40], [940, 40], [940, 380], [60, 380]], "#f4e6c4", 12);
  p.ell(60, 210, 30, 175, "#e0cfa4", 10); p.ell(940, 210, 30, 175, "#e0cfa4", 10);
  label(p, text1, 500, 150, 100, "#3a2410"); label(p, text2, 500, 285, 110, "#3a2410");
};
const snail = (p: Pen) => { p.ell(170, 150, 90, 90, "#d8a050", 10); p.arc(170, 150, 50, 50, 0, 320, 8); p.poly([[60, 240], [360, 240], [380, 200], [300, 220], [80, 220]], "#b8c88a", 8); p.stroke([[340, 205], [360, 150]], 6); p.dot(362, 146, 8); label(p, "SLOW...", 210, 40, 56); };
const rubble = (k: number) => (p: Pen) => { for (let i = 0; i < 9; i++) { const x = 40 + ((i * 97 + k * 31) % 420), y = 230 - (i % 3) * 30; p.poly([[x, y + 40], [x + 30, y], [x + 80, y + 10], [x + 90, y + 40]], i % 2 ? "#5a3a30" : "#3a3434", 7); } p.poly([[20, 270], [480, 270], [480, 290], [20, 290]], "#3a3434", 6); };
/** a domino with an icon, 300 x 500 */
const domino = (icon: string) => (p: Pen) => { p.poly([[20, 20], [280, 20], [280, 480], [20, 480]], "#f6f2e8", 12); p.stroke([[40, 250], [260, 250]], 8); label(p, icon, 150, 140, icon.length > 8 ? 37 : 48); };
const bigFire = (p: Pen) => { flames(1)(p); };

const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const Fh = (x: number, y: number, z: number) => h(FIREHOUSE, x, y, z);
  const St = (x: number, y: number, z: number) => h(STABLE, x, y, z);
  const ph = (k: number) => Math.floor(t * 10 + k) % 4;
  /** a horse card on the ground at `at`, yaw-facing the camera (drawn facing right) */
  const horseAt = (at: V3, mode: "walk" | "sick" | "sneeze", k: number, s1 = 1, coat = "#9a6a3e") => {
    const sc = 1.45 * s1; // a horse as tall as a man, hooves on the ground (they used to hover)
    const toCam = Math.atan2(cam.pos.x - at[0], cam.pos.z - at[2]);
    card(out, `horse_${mode}${mode === "walk" ? Math.floor(t * 6 + k) % 2 : 0}${coat}`, 600, 400, horse(mode, Math.floor(t * 6 + k) % 2, coat), [at[0], at[1] + 0.62 * sc, at[2]], 2.0 * sc, 1.33 * sc, { yaw: toCam });
    blob(out, at[0], at[1], at[2], 1.4 * sc);
  };
  /** flames on a south-side facade (z = +STREET_W, facing -z) at x, height y */
  const fireAt = (x: number, y: number, k: number, sc = 1, z = STREET_W - 0.05, yaw = Math.PI) => {
    card(out, `fl${ph(k)}`, 300, 400, flames(ph(k)), [x, y, z], 1.1 * sc, 1.45 * sc, { yaw });
  };
  const smokeAt = (at: V3, k: number, sc = 1) => { const u = (t * 0.4 + hh(k, 5)) % 1; card(out, `sm${Math.floor(t * 4 + k) % 4}`, 400, 400, smoke(Math.floor(t * 4 + k) % 4), [at[0], at[1] + 3 * u, at[2]], 2.4 * sc * (0.6 + u), 2.4 * sc * (0.6 + u), { soft: true }); };
  const block = (x0: number, x1: number, n: number, base: number) => { for (let k = 0; k < n; k++) { const x = x0 + ((x1 - x0) * k) / Math.max(1, n - 1); fireAt(x, 1.9 + 2.5 * (k % 3), base + k, 1.7); if (k % 2 === 0) smokeAt([x, 7, STREET_W + 1], base + k); } };
  switch (id) {
    case 1: {
      block(-6, 12, 10, 0);
      for (let k = 0; k < 5; k++) { const x = -4 + 2.4 * k; card(out, `fl${ph(20 + k)}`, 300, 400, flames(ph(20 + k)), [x, 1.6 + 2 * (k % 2), -STREET_W + 0.05], 1.0, 1.3, { yaw: 0 }); }
      for (let k = 0; k < 4; k++) P({ i: 10 + k, o: FOLK[k], key: `folk${k}`, at: [[1.6, 2.3, 3.6, -3.3][k], 0, 3.2 + 0.5 * (k % 2)], fo: stand(k % 2 ? "shock" : "nervous") });
      horseAt(HORSE_SICK, t >= T_COLD - 0.1 && t < T_COLD + 0.5 ? "sneeze" : "sick", 1);
      if (t >= T_COLD) { const k = pop(t, T_COLD); if (t < T_COLD + 1.0) card(out, "achoo", 500, 400, wordBurst("ACHOO!", "#ffe27a", 74), [HORSE_SICK[0] - 0.55, 2.5, HORSE_SICK[2] - 0.3], 1.3 * k, 1.04 * k, { rot: -0.1 }); }
      break;
    }
    case 2: {
      const hx = PARADE(t); // the horses walk AHEAD of what they pull
      horseAt([hx - 3.6, 0, 0.75], "walk", 1, 0.95);
      horseAt([hx + 10 - 2.9, 0, 0.75], "walk", 2, 0.9, "#6a4a2e");
      P({ i: 26, o: MEN[2], key: "men2", at: [hx - 2.02, 0.62, 0.75], blob: false, fo: stand("smile", { gl: [-0.3, 0.72 + 0.03 * Math.sin(t * 9)], gr: [-0.08, 0.72 - 0.03 * Math.sin(t * 9)] }) });
      P({ i: 27, o: FOLK[4], key: "folk4", at: [hx + 10 - 1.0, 0.75, 0.75], blob: false, fo: sit("smile") });
      P({ i: 28, o: MEN[0], key: "men0", at: [hx + 20 - 0.9, 0.85, 0.75], blob: false, fo: stand("grin", { prop: "point" }) });
      { const ex2 = hx + 20 - 3.6; horseAt([ex2 - 0.5, 0, 1.15], "walk", 4, 0.9, "#3a2a22"); horseAt([ex2, 0, 0.35], "walk", 3, 0.9, "#eae4da"); }
      for (let k = 0; k < 8; k++) P({ i: 20 + k, o: FOLK[k % 6], key: `folk${k % 6}`, at: [-8 + 4 * k + 0.6 * (t - 6) * (k % 2 ? -1 : 1), 0, 4.0 + 0.6 * (k % 2)], fo: stroll(t, 20 + k, "smile", 1.3) });
      break;
    }
    case 3: {
      for (let k = 0; k < 3; k++) { const sneeze = Math.floor(t * 1.3 + k * 0.7) % 3 === 0 && ((t * 1.3 + k * 0.7) % 1) < 0.35; horseAt(St(-3 + 3 * k, 0, 2.6), sneeze ? "sneeze" : "sick", 10 + k, 0.9, ["#9a6a3e", "#6a4a2e", "#c8a070"][k]); }
      if (t >= T_FLU - 0.2) { const u = q(clamp01((t - T_FLU) / 2.8), 20); card(out, `flu${u}`, 800, 560, fluMap(u), St(0.75, 3.55, 5.85), 2.5, 1.75, { yaw: Math.PI }); }
      break;
    }
    case 4: {
      for (let k = 0; k < 4; k++) P({ i: 30 + k, o: FOLK[k + 1], key: `folk${k + 1}`, at: [[-3.0, -1.5, -4.6, 3.2][k], 0, [-1.0, -1.35, 0.6, 3.8][k]], fo: k === 1 ? stand(ex(t, [0, "neutral"], [T_HALT, "stern"]), { prop: "point" }) : k === 3 ? stand("sad") : sit(k ? "tired" : "sad", 2 * Math.sin(t * 2 + k)) });
      
      if (t >= T_HALT) { const k = pop(t, T_HALT); card(out, "empty", 800, 330, sign("NO HORSES", "NO STREETCARS"), [-2.4, 1.7, 0.75], 1.7 * k, 0.7 * k, { yaw: -Math.PI / 2 }); }
      
      break;
    }
    case 5: {
      P({ i: 40, o: CHIEF, key: "chief", at: Fh(-0.75, 0, 0.4), fo: stand(ex(t, [0, "stern"], [T_PLAN, "proud"], [T_HAND, "grin"]), { prop: t > T_PLAN ? "point" : null }) });
      if (t >= T_FIVE - 0.1 && t < T_HAND) { const k = pop(t, T_FIVE - 0.1); card(out, "500", 500, 400, wordBurst("500 MEN", "#ffe27a", 76), Fh(0.35, 2.85, 0.9), 1.2 * k, 0.96 * k, { rot: 0.06 }); }
      const nMen = t < T_MEN ? 0 : Math.min(8, Math.floor((t - T_MEN) * 5) + 1);
      for (let k = 0; k < nMen; k++) P({ i: 50 + k, o: MEN[k % MEN.length], key: `men${k % MEN.length}`, at: Fh(0.2 + 0.66 * (k % 2) + 0.3 * Math.floor(k / 2), 0, 1.7 + 0.55 * Math.floor(k / 2)), fo: stand(t > T_HAND ? "proud" : "stern") });
      if (t >= T_HAND) { const k = pop(t, T_HAND); card(out, "byhand", 500, 400, wordBurst("BY HAND!", "#ffe27a", 70), Fh(0.35, 2.95, 1.5), 1.15 * k, 0.92 * k, { rot: -0.08 }); }
      break;
    }
    case 6: {
      const lit = t >= T_CAUGHT;
      smokeAt([WAREHOUSE_X, 0.4, STREET_W - 0.3], 1, lit ? 1.2 : 0.6);
      if (lit) { for (let k = 0; k < 6; k++) { const kk = pop(t, T_CAUGHT + 0.06 * k); if (kk > 0) fireAt(WAREHOUSE_X - 1.8 + 1.2 * (k % 4), 1.6 + 2.4 * Math.floor(k / 4) + 2.4 * (k % 2), 40 + k, kk); } }
      if (t >= T_CAUGHT && t < T_CAUGHT + 0.5) { const v = q((t - T_CAUGHT) / 0.5, 30); card(out, `burst${v}`, 500, 500, (p) => fxBurst(p, v, "#ffc060"), [WAREHOUSE_X, 3.6, STREET_W - 0.3], 5, 5); }
      card(out, "warehouse", 800, 330, sign("WAREHOUSE", "SUMMER ST."), [WAREHOUSE_X, 6.6, STREET_W - 0.06], 2.2, 0.9, { yaw: Math.PI });
      break;
    }
    case 7: {
      const ex2 = -14 + 5 * ((t - 31.0) / 5.0) * 0.75 - 2.4;
      for (let k = 0; k < 8; k++) P({ i: 60 + k, o: MEN[k % MEN.length], key: `men${k % MEN.length}`, at: [ex2 + 2.0 + 0.6 * Math.floor(k / 2), 0, 0.5 + (k % 2 ? 0.28 : -0.28)], fo: { mode: "march", phase: q((t * 1.4 + 0.25 * k) % 1, 24), lift: 30, expr: t > T_SLOW ? "pained" : "stern", gl: [-0.3, 0.78], gr: [0.02, 0.8] } });
      void snail;
      for (let k = 0; k < 3; k++) fireAt(-6 + 3 * k, 2 + 2 * (k % 2), 70 + k, 1.2);
      break;
    }
    case 8: {
      block(-2, 12, 12, 80);
      if (t >= T_JUMPING) for (let k = 0; k < 4; k++) { const u = ((t - T_JUMPING) * 0.9 + k * 0.25) % 1; const x = 2 + 3 * k; card(out, `fl${ph(110 + k)}`, 300, 400, flames(ph(110 + k)), [x + 1.5 * u, 7 + 3 * Math.sin(u * Math.PI), STREET_W - 2.6 * u - 0.5], 0.8, 1.05); }
      for (let k = 0; k < 4; k++) P({ i: 70 + k, o: k ? MEN[k % MEN.length] : CHIEF, key: k ? `men${k % MEN.length}` : "chief", at: [1.55 + 0.7 * k, 0, 0.3 - 0.6 * (k % 2)], fo: stand(t > T_ARRIVED ? "shock" : "stern") });
      break;
    }
    case 9: {
      const ex2 = 24 + 1.05 * (t - 40.17) - 2.4;
      for (let k = 0; k < 6; k++) P({ i: 80 + k, o: MEN[(k + 2) % MEN.length], key: `men${(k + 2) % MEN.length}`, at: [ex2 + 2.0 + 0.6 * Math.floor(k / 2), 0, 0.5 + (k % 2 ? 0.28 : -0.28)], fo: { mode: "march", phase: q((t * 1.4 + 0.25 * k) % 1, 24), lift: 30, expr: "tired", gl: [-0.3, 0.78], gr: [0.02, 0.8] } });
      void T_CREWS;
      card(out, "miles", 800, 1000, milepost, [28.05, 1.55, 2.6], 2.48, 3.1, { yaw: Math.PI }); void T_TWELVE; // a real roadside post they march past
      for (let k = 0; k < 3; k++) smokeAt([-6 + 6 * k, 6, STREET_W + 4], 120 + k, 1.4);
      break;
    }
    case 10: {
      for (let k = 0; k < 8; k++) card(out, `rub${k % 3}`, 500, 300, rubble(k % 3), [-8 + 3 * k, 0.55, STREET_W - 1.2 - (k % 2) * 0.6], 2.6, 1.56, { yaw: Math.PI });
      for (let k = 0; k < 8; k++) smokeAt([-10 + 3.5 * k, 1.5, STREET_W + 0.5], 130 + k, 1.6);
      if (t >= T_SEVEN - 0.1) { const k = pop(t, T_SEVEN - 0.1); card(out, t >= T_ACRES - 0.1 ? "bldgs2" : "bldgs", 800, 330, t >= T_ACRES - 0.1 ? sign("65 ACRES", "BURNED TO ASH") : sign("770 BUILDINGS", "GONE"), [-0.1, 3.35, 2.6], 2.7 * k, 1.11 * k); }
      
      for (let k = 0; k < 3; k++) P({ i: 90 + k, o: FOLK[k + 2], key: `folk${k + 2}`, at: [-1.15 + 1.15 * k, 0, 1.8 + 0.3 * (k % 2)], fo: stand("sad", { headTilt: 0.12 * Math.sin(t * 1.6 + k) }) });
      break;
    }
    case 11: {
      P({ i: 160, o: CHIEF, key: "chief", at: [0, 0, 0], fo: stand(ex(t, [0, "neutral"], [T_CASCADE + 0.4, "proud"])) });
      if (t >= T_CASCADE) { const k = pop(t, T_CASCADE); card(out, "cascade", 1000, 420, scroll("CASCADING", "FAILURE"), [0, 2.8, 0], 1.6 * k, 0.67 * k); }
      break;
    }
    case 12: {
      const icons = ["🐴", "🚋", "🚒", "🔥", "BOSTON"];
      const falls = [T_ONE, T_NEXT1, T_NEXT2, T_NEXT3, T_HOLE]; void T_SNIFFLE;
      if (t >= T_HOLE - 0.5) { const k = smooth((t - T_HOLE + 0.5) / 0.4); card(out, "hole", 400, 400, (p) => { p.ell(200, 200, 185, 185, "#0a0a14", 14); }, [0.1, 0.05, -5.2], 2.6 * k, 2.9 * k, { flat: true }); }
      icons.forEach((ic, k) => {
        const z = 3.4 - 1.7 * k, f0 = falls[k], u = t < f0 ? 0 : clamp01((t - f0) / 0.35) ** 2, drop = k === 4 ? clamp01((t - f0 - 0.25) / 0.55) ** 2 : 0;
        if (drop >= 1) return;
        const word = ["SNIFFLE", "STREETCARS", "ENGINES", "FIRE", "BOSTON"][k];
        card(out, `dom${k}`, 300, 500, domino(word), [0.04 * k, 1.0 - 0.15 * u - 2.4 * drop, z - (k === 4 ? 1.55 : 0.75) * u], 1.2, 2.0, { yaw: Math.PI / 2, rot: -(1.3 + 0.27 * drop) * u });
        void ic;
      });
      
      break;
    }
    case 13: {
      const sn = t >= T_FIRE2 - 0.15;
      horseAt(St(0.3, 0, -0.1), sn ? "sneeze" : "sick", 20, 1.0);
      if (t >= T_COLD2 && !sn) { const k = pop(t, T_COLD2); card(out, "ahh", 500, 400, wordBurst("AH... AHH...", "#f4ead0", 70), St(-0.3, 2.75, -0.2), 1.2 * k, 0.96 * k); }
      if (sn) { const k = pop(t, T_FIRE2 - 0.15); card(out, "achoo2", 500, 400, wordBurst("ACHOO!", "#ffe27a", 74), St(-0.45, 2.75, -0.2), 1.35 * k, 1.08 * k, { rot: -0.1 }); for (let j = 0; j < 4; j++) card(out, `fl${ph(140 + j)}`, 300, 400, flames(ph(140 + j)), St(1.5 - 1.15 * j, 1.35, 0.9 + 0.1 * j), 1.7 * k, 2.6 * k); void bigFire; }
      break;
    }
  }
  void bodySide; void LIGHTS; void CARD_K; void fxStars; void fxNote; void fxDrum; void fxSplash; void fxPuff; void clamp01; void sit;
  void T_FIRE1; void T_HORSE1; void T_STREETCARS; void T_DELIVERIES; void T_AMERICA; void T_SICK; void T_ROPES; void T_RAN; void T_BUILDING; void T_GONE; void T_REMEMBER;
  return out;
};
export { FPS };
trousers();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
