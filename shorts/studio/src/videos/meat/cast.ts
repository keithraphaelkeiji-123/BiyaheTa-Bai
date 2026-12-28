// "The Kentucky Meat Shower" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade(); standing
// ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import * as ST from "./story";
import { FPS, SHOTS, V3, clamp01, smooth, lerp, h, OFFICE, LAB, YARD, Dz, T_TASTE, T_CLEAR, T_CHUNKS, T_SNOW, T_INCHES, T_ATE, T_MUTTON, T_VENISON, T_ALGAE, T_RAINING, T_LUNG, T_MUSCLE, T_CART, T_VULTURES, T_THREAT, T_THROW, T_AWAY, T_RAINMEAT, T_JAR, T_LUNCH } from "./story";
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


/** the wall clock's time (world.ts sets it; minutes since midnight) */

export type Kind = "boat" | "sub" | "lander" | "heli" | "b52" | "truck" | "carrier";
/** a vehicle placement: world position on the ground, yaw (0 = facing +z), optional tilt */
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number };
export type Stage = { places: Place[]; fx: FxPlace[]; cars: CarPlace[] };

// ---------------- our cast (all original) ----------------
const SK = ["#fff1dd", "#f5c9a0", "#ecd0b6", "#c99067"];
/** our lead: Mrs Crouch in a blue dress, white apron and bonnet */
const CROUCH: Outfit = { cut: "shirt", jacket: "#4a6a9a", dress: "#4a6a9a", pants: "#3a3a46", boots: "#2a2020", hat: "bonnet", skin: SK[1], sash: "#f4f0e6" };
/** the two curious men: a tall one in a top hat, a short one in a straw cap */
const MAN_A: Outfit = { cut: "coat", jacket: "#6a4a3a", pants: "#3a3a3a", boots: "#2a2020", hat: "tophat", skin: SK[0], moustache: "#4a3020", buttons: "#c8a040" };
const MAN_B: Outfit = { cut: "vest", jacket: "#4a6a4a", pants: "#5a4a3a", boots: "#2a2020", hat: "cap", cap: "#d8b860", skin: SK[2], belt: "#5a3a22", build: "stout" };
const SCIENTIST: Outfit = { cut: "coat", jacket: "#2a2a34", pants: "#2a2a34", boots: "#141418", hat: "hair", hair: "#b8b4ac", skin: SK[0], moustache: "#b8b4ac", buttons: "#c8a040" };
const GUARD: Outfit = { cut: "uniform", jacket: "#2a3a5a", pants: "#2a3a5a", boots: "#141418", hat: "cap", cap: "#2a3a5a", skin: SK[3], moustache: "#2a1a10", buttons: "#c8a040", build: "stout" };
const KID: Outfit = { cut: "tee", jacket: "#f08a2c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "cap", cap: "#e2453c", skin: SK[1], build: "kid" };

type Fig = { i: number; o: Outfit; key: string; at: V3; fo: FrontOpts; scale?: number; blob?: boolean; roll?: number; /** world points the hands hold (props stay in the hand) */ grab?: V3[] };
const put = (cam: CamInfo, out: Stage, t: number, g: Fig) => {
  const [x, y, z] = g.at, sc = g.scale ?? 1;
  const fo: FrontOpts = { blink: lidAt(t, g.i), ...g.fo };
  if (g.grab) fo.reach = g.grab.map((w): [number, number] => {
    const r = cam.right, rl = Math.hypot(r.x, r.z) || 1, rx = r.x / rl, rz = r.z / rl, dep = (px: number, pz: number) => (px - cam.pos.x) * rz - (pz - cam.pos.z) * rx;
    const k = dep(x, z) / (dep(w[0], w[2]) || 1), X = cam.pos.x + (w[0] - cam.pos.x) * k, Y = cam.pos.y + (w[1] - cam.pos.y) * k, Z = cam.pos.z + (w[2] - cam.pos.z) * k;
    return [Math.round((300 + ((X - x) * rx + (Z - z) * rz) / (SU * sc)) / 3) * 3, Math.round((975 - (Y - y) / (SU * sc)) / 3) * 3];
  });
  const pl = person(cam, { i: g.i, o: g.o, okey: g.key }, x, y, z, { side: false, mirror: false }, fo, {}, sc);
  if (g.roll !== undefined) pl.roll = g.roll;
  out.places.push(pl);
  if (g.blob !== false) blob(out, x, y, z, sc);
};
const ex = <E extends string = Expr>(t: number, ...steps: [number, E][]): E => { let e = steps[0][1]; for (const [ts, x] of steps) if (t >= ts - LEAD) e = x; return e; };
const card = (out: Stage, key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, hh: number, extra: Partial<FxPlace> = {}) =>
  out.fx.push({ key, cw, ch, draw, x: at[0], y: at[1], z: at[2], w, h: hh, ...extra, ...((draw as { hard?: boolean }).hard ? { soft: false } : {}) });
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
const stampMark = (text: string, c = "#d8323a") => (p: Pen) => {
  p.g.save(); p.g.strokeStyle = c; p.g.lineWidth = 22; p.g.strokeRect(30, 30, 840, 240); p.g.lineWidth = 8; p.g.strokeRect(56, 56, 788, 188); p.g.restore();
  label(p, text, 450, 155, 130, c, "sans-serif", 760);
};
const bubble = (text: string, px = 54) => (p: Pen) => {
  p.ell(250, 160, 220, 130, "#ffffff", 10); p.poly([[180, 270], [140, 360], [240, 282]], "#ffffff", 0); p.stroke([[180, 280], [140, 360], [230, 288]], 10);
  label(p, text, 250, 160, px, INKC, "sans-serif", 380);
};
const thought = (draw: (p: Pen) => void) => (p: Pen) => {
  p.ell(250, 160, 220, 140, "#ffffff", 10); p.ell(110, 320, 30, 24, "#ffffff", 8); p.ell(70, 360, 16, 13, "#ffffff", 6);
  p.g.save(); p.g.translate(120, 50); p.g.scale(0.52, 0.52); draw(p); p.g.restore();
};
const scroll = (text1: string, text2: string) => (p: Pen) => {
  p.poly([[60, 40], [940, 40], [940, 380], [60, 380]], "#f4e6c4", 12);
  p.ell(60, 210, 30, 175, "#e0cfa4", 10); p.ell(940, 210, 30, 175, "#e0cfa4", 10);
  label(p, text1, 500, 150, 96, "#3a2410", "sans-serif", 820); label(p, text2, 500, 285, 96, "#3a2410", "sans-serif", 820);
};
const question = (p: Pen) => { p.ell(150, 150, 120, 120, "#ffe27a", 10); label(p, "?", 150, 160, 190); };
const stars = (k: number) => (p: Pen) => { for (let i = 0; i < 3; i++) { const a = k * 0.7 + i * 2.1, x = 150 + 90 * Math.cos(a), y = 100 + 30 * Math.sin(a); p.poly([[x, y - 26], [x + 8, y - 8], [x + 26, y], [x + 8, y + 8], [x, y + 26], [x - 8, y + 8], [x - 26, y], [x - 8, y - 8]], "#ffe27a", 5); } };
const puff = (k: number) => (p: Pen) => { for (let i = 0; i < 4; i++) p.ell(50 + i * 34, 80 - 20 * ((i + k) % 2), 36 + 6 * ((i + k) % 3), 30, "#e8e4dc", 6); };
const arrowDown = (p: Pen) => p.poly([[70, 20], [130, 20], [130, 120], [180, 120], [100, 200], [20, 120], [70, 120]], "#ffe27a", 10);


// ---- props drawn as cards (text only where it lives on a real object) ----
const cap2 = (c: string) => (p: Pen) => { p.ell(150, 120, 110, 50, c, 9, 180, 360); p.poly([[40, 120], [260, 120], [300, 140], [20, 140]], c, 9); };
// ---- props drawn as cards (text only where it lives on a real object) ----
/** a chunk of meat, 160 x 120, three shapes */
const chunk = (v: number) => (p: Pen) => {
  const pts: [number, number][][] = [[[20, 60], [50, 20], [120, 15], [145, 55], [120, 100], [40, 105]], [[15, 50], [70, 15], [140, 35], [130, 95], [60, 108]], [[30, 30], [110, 18], [148, 70], [90, 105], [20, 85]]];
  p.poly(pts[v % 3], "#c8343a", 6); p.stroke([[45, 55 + 8 * (v % 2)], [80, 48], [118, 60]], 9, "#f4d8d0"); p.ell(70, 78, 14, 9, "#a82830", 0);
};
/** a vulture, 700 x 420: bare red head, black body, fingered wings; pose 0 up / 1 down; sick = beak open with a splat */
const vulture = (pose: number, flip = false, alarm = false) => (p: Pen) => {
  const g = p.g; g.save(); if (flip) { g.translate(700, 0); g.scale(-1, 1); }
  const up = pose === 0;
  const W0: [number, number][] = [[268, 215], [205, 92], [196, 40], [228, 66], [244, 14], [272, 56], [294, 4], [318, 52], [346, 12], [360, 66], [396, 44], [392, 104], [432, 212]];
  const wing = (dx: number, k: number, c: string) => p.poly(W0.map(([x, y]) => [330 + (x - 330) * k + dx, up ? 215 + (y - 215) * k : 225 - (y - 215) * k * 0.82] as [number, number]), c, 7);
  wing(70, 0.78, "#454250");
  p.ell(340, 220, 160, 55, "#2a2830", 8); p.poly([[200, 205], [92, 178], [70, 205], [84, 222], [66, 240], [104, 254], [205, 240]], "#2a2830", 7); wing(0, 1, "#2f2c38");
  p.ell(520, 200, 40, 22, "#e8e4dc", 5); p.stroke([[510, 200], [575, 180]], 26, "#241726"); p.stroke([[510, 200], [575, 180]], 18, "#c86a5a");
  p.ell(595, 172, 30, 26, "#c86a5a", 6); p.ell(602, alarm ? 162 : 166, alarm ? 8 : 5, alarm ? 8 : 5, "#241726", 0);
  p.poly(alarm ? [[618, 165], [662, 160], [650, 176], [618, 190]] : [[618, 168], [660, 178], [620, 186]], "#e8d8b0", 5);
  g.restore();
};
const splat = (k: number) => (p: Pen) => { for (let i = 0; i < 6; i++) p.ell(120 + 40 * Math.cos(i * 1.1 + k), 100 + 30 * Math.sin(i * 1.7 + k), 26 + (i % 3) * 8, 20, i % 2 ? "#c8343a" : "#a8843a", 5); };
/** a folding rule laid by the chunk, 600 x 110, inch marks */
const rule = (p: Pen) => { p.poly([[10, 20], [590, 20], [590, 95], [10, 95]], "#e8c860", 6); for (let k = 0; k <= 16; k++) { const x = 30 + k * 34; p.stroke([[x, 20], [x, k % 4 === 0 ? 62 : 42]], 4); } for (let k = 1; k <= 4; k++) label(p, `${k}`, 30 + k * 136 - 14, 78, 30); };
/** pictures for the thought bubbles: a sheep, a deer, a green algae blob */
const sheep = (p: Pen) => { for (let i = 0; i < 6; i++) p.ell(110 + 28 * Math.cos(i), 100 + 20 * Math.sin(i), 34, 30, "#f4f0e6", 5); p.ell(190, 90, 26, 22, "#3a3a3a", 4); for (const x of [90, 140]) p.stroke([[x, 130], [x, 175]], 8); };
const deer = (p: Pen) => { p.ell(120, 110, 70, 34, "#a8743a", 5); p.ell(195, 70, 24, 20, "#a8743a", 5); p.stroke([[190, 52], [175, 15], [160, 25]], 5); p.stroke([[200, 52], [215, 15], [230, 25]], 5); for (const x of [80, 160]) p.stroke([[x, 140], [x, 190]], 7, "#8a5a2a"); };
const algae = (p: Pen) => { for (let i = 0; i < 7; i++) p.ell(130 + 50 * Math.cos(i * 0.9), 110 + 40 * Math.sin(i * 1.3), 36, 28, i % 2 ? "#5a9a4a" : "#7aba5a", 5); };
const sunPic = (p: Pen) => { p.ell(130, 110, 60, 60, "#ffd84a", 6); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; p.stroke([[130 + 75 * Math.cos(a), 110 + 75 * Math.sin(a)], [130 + 100 * Math.cos(a), 110 + 100 * Math.sin(a)]], 8, "#ffb83a"); } };
/** the microscope view, 600 x 600: lung (pink spongy), muscle (striped), cartilage (pale cells) */
const microView = (kind: number) => (p: Pen) => {
  p.ell(300, 300, 290, 290, "#141418", 0); const bg = ["#f8d8d8", "#f0c0c0", "#e0e8f4"][kind]; p.ell(300, 300, 270, 270, bg, 0);
  p.g.save(); p.g.beginPath(); p.g.arc(300, 300, 268, 0, 7); p.g.clip();
  if (kind === 0) for (let i = 0; i < 22; i++) p.ell(80 + (i * 97) % 460, 80 + (i * 61) % 460, 36 + (i % 3) * 10, 30, "#fdf0f0", 4);
  else if (kind === 1) for (let i = 0; i < 9; i++) { p.poly([[0, 40 + i * 64], [600, 20 + i * 64], [600, 60 + i * 64], [0, 80 + i * 64]], i % 2 ? "#c84a50" : "#e06a6a", 3); for (let k = 0; k < 14; k++) p.stroke([[20 + k * 42, 45 + i * 64], [24 + k * 42, 75 + i * 64]], 3, "#8a2a30"); }
  else for (let i = 0; i < 16; i++) { const x = 70 + (i * 113) % 480, y = 70 + (i * 71) % 480; p.ell(x, y, 30, 22, "#f8fbff", 4); p.ell(x, y, 10, 8, "#8a9ac8", 0); }
  p.g.restore(); p.ell(300, 300, 270, 270, null, 10);
};
/** a brass microscope, 300 x 420 */
const microscope = (p: Pen) => { p.poly([[60, 400], [240, 400], [230, 370], [70, 370]], "#3a3a3e", 6); p.stroke([[150, 370], [150, 250], [120, 120]], 26, "#c8a040"); p.poly([[95, 40], [140, 40], [150, 200], [105, 200]], "#d8b050", 6); p.poly([[80, 250], [220, 250], [220, 268], [80, 268]], "#3a3a3e", 4); };
/** the specimen jar on the museum perch, 300 x 420: a chunk floating in fluid, a paper label */
const jar = (p: Pen) => {
  p.poly([[60, 90], [240, 90], [250, 400], [50, 400]], "#e8f2e4", 8); p.poly([[70, 140], [230, 140], [240, 392], [60, 392]], "#d8e8c0", 0);
  p.g.save(); p.g.translate(95, 170); p.g.scale(0.7, 0.7); chunk(1)(p); p.g.restore();
  p.poly([[50, 50], [250, 50], [250, 95], [50, 95]], "#7a5a3a", 6);
  p.poly([[80, 290], [220, 290], [220, 370], [80, 370]], "#f4ead0", 5); label(p, "MEAT", 150, 318, 30, "#3a2410", "serif", 130); label(p, "1876", 150, 352, 26, "#3a2410", "serif", 130);
};
/** the guard's sandwich, 260 x 160 */
const sandwich = (p: Pen) => { p.poly([[20, 60], [240, 60], [230, 100], [30, 100]], "#e8c88a", 6); p.poly([[25, 92], [235, 92], [235, 110], [25, 110]], "#c8343a", 3); p.poly([[25, 108], [235, 108], [228, 145], [32, 145]], "#e8c88a", 6); };
const thoughtPic = (draw: (p: Pen) => void) => (p: Pen) => { p.ell(300, 220, 270, 190, "#ffffff", 10); p.ell(110, 450, 34, 24, "#ffffff", 7); p.ell(60, 510, 18, 14, "#ffffff", 6); p.g.save(); p.g.translate(160, 110); p.g.scale(1.1, 1.1); draw(p); p.g.restore(); };
const smoke2 = (k: number) => (p: Pen) => { for (let i = 0; i < 6; i++) p.ell(150 + 30 * Math.sin(k + i * 1.3), 450 - i * 75, 50 + i * 10, 40 + i * 8, "#e8e4dc", 0); };
const fire = (k: number) => (p: Pen) => { for (let i = 0; i < 5; i++) { const x = 60 + i * 45, hh = 120 + 60 * Math.abs(Math.sin(k * 2 + i)); p.poly([[x - 30, 280], [x, 280 - hh], [x + 30, 280]], i % 2 ? "#f4a83a" : "#e8502a", 0); } };

const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);
  const La = (x: number, y: number, z: number) => h(LAB, x, y, z);
  const Yd = (x: number, y: number, z: number): V3 => Dz(YARD[0] + x, YARD[1] + y, YARD[2] + z);
  const icon = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, t0: number, w: number, hh2: number, rot = 0, extra: Partial<FxPlace> = {}) => { if (t >= t0) { const k = pop(t, t0); card(out, key, cw, ch, draw, at, w * k, hh2 * k, { rot, ...extra }); } };
  const fl = (n: number) => Math.floor(t * n);
  const hsh = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  /** meat falling like snowflakes over a square of half-size r around (cx, cz), from height top; n flakes; rate falls per second */
  const rain = (cx: number, cz: number, r: number, n: number, t0: number, top = 9, rate = 0.22, w = 0.3) => {
    if (t < t0) return;
    for (let i = 0; i < n; i++) {
      const ph = ((t - t0) * rate + hsh(i, 3)) % 1, x = cx + (hsh(i, 1) - 0.5) * 2 * r + 0.25 * Math.sin(t * 2 + i), z = cz + (hsh(i, 2) - 0.5) * 2 * r;
      const y = top * (1 - ph); if (hsh(i, 3) > (t - t0) * rate * 3) continue; // flakes join over the first seconds
      card(out, `ck${i % 3}`, 160, 120, chunk(i), [x, Math.max(0.05, y), z], w, w * 0.75, { rot: t * 2.5 + i });
    }
  };
  /** chunks lying on the ground over the square */
  const ground = (cx: number, cz: number, r: number, n: number) => { for (let i = 0; i < n; i++) card(out, `ck${i % 3}`, 160, 120, chunk(i), [cx + (hsh(i, 5) - 0.5) * 2 * r, 0.03, cz + (hsh(i, 6) - 0.5) * 2 * r], 0.28, 0.21, { flat: true, rot: i }); };
  const kettleFx = () => { card(out, `kf${fl(10) % 4}`, 300, 300, fire(fl(10) % 4), Yd(0, 0.32, 0), 0.7, 0.55); card(out, `ks${fl(3) % 4}`, 300, 500, smoke2(fl(3) % 4), Yd(0.1, 2.2, 0.1), 1.0, 1.6, { soft: true }); };
  const vult = (key: string, at: V3, flip: boolean, w = 1.4, alarm = false, i = 0) => card(out, `${key}${(fl(5) + i) % 2}${flip}${alarm}`, 700, 420, vulture((fl(5) + i) % 2, flip, alarm), at, w, w * 0.6);
  const two = (react: number, prop: "point" | "handUp" | null, chew: number) => {
    const MA = Yd(1.0, 0, -0.4), MB = Yd(2.0, 0, -0.1), eat = (i: number) => (t > chew - 0.1 ? 1.32 : 1.1) + 0.05 * Math.sin(t * 7 + i * 2);
    P({ i: 10, o: MAN_A, key: "manA", at: Yd(1.0, 0, -0.4), fo: { mode: "stand", expr: ex<Expr>(t, [0, "nervous"], [react, "shock"], [chew, "lick"]), prop: prop === "handUp" ? null : prop, facing: 1, tilt: 0.05 * Math.sin(t * 5) }, grab: prop === "handUp" ? [near(MA, eat(0), 0.17, 0.2)] : undefined });
    if (prop === "handUp") { card(out, "ck0", 160, 120, chunk(0), near(MA, eat(0) + 0.05, 0.14, 0.28), 0.22, 0.165); card(out, "ck1", 160, 120, chunk(1), near(MB, eat(1) + 0.05, 0.14, 0.28), 0.22, 0.165); }
    P({ i: 11, o: MAN_B, key: "manB", at: Yd(2.0, 0, -0.1), fo: { mode: "stand", expr: ex<Expr>(t, [0, "neutral"], [react, "grin"], [chew, "smile_closed"]), prop: prop === "handUp" ? null : prop, facing: -1, tilt: 0.05 * Math.sin(t * 6 + 1) }, grab: prop === "handUp" ? [near(MB, eat(1), 0.17, 0.2)] : undefined });
  };
  const near = (at: V3, up: number, side: number, fwd = 0.08): V3 => {
    const dx = cam.pos.x - at[0], dz = cam.pos.z - at[2], n = Math.hypot(dx, dz) || 1;
    return [at[0] + (dx / n) * fwd + cam.right.x * side, at[1] + up, at[2] + (dz / n) * fwd + cam.right.z * side];
  };
  switch (id) {
    case 1: {
      // the hook: chunks tumble out of a blue sky; the two men catch one and taste it
      rain(Yd(1, 0, 0)[0], Yd(0, 0, 1)[2], 4, 40, -2, 10, 0.3, 0.45);
      if (t >= 2.4) two(2.4, t >= 3.6 ? "handUp" : "point", T_TASTE);
      break;
    }
    case 2: {
      // the farm: Mrs Crouch walks out to her kettle with a ladle
      const u = clamp01((t - 4.8) / 2.4);
      P({ i: 1, o: CROUCH, key: "crouch", at: Yd(-1.8 + 1.0 * u, 0, 1.6 - 1.2 * u), fo: u < 1 ? { mode: "stroll", phase: q(((t * 1.6) % 1), 30), expr: "smile" } : { mode: "stand", expr: "smile", prop: "ladle" } });
      kettleFx();
      break;
    }
    case 3: {
      // she stirs the soap; looks up at a perfectly clear sky
      P({ i: 1, o: CROUCH, key: "crouch", at: Yd(0.9, 0, -0.2), fo: { mode: "stand", expr: ex<Expr>(t, [0, "whistle"], [T_CLEAR - 0.3, "smile"]), prop: "ladle", tilt: 0.04 * Math.sin(t * 4), facing: -1 }, grab: [near(Yd(0.9, 0, -0.2), 1.12 + 0.05 * Math.cos(t * 4), 0.36 + 0.07 * Math.sin(t * 4), 0.1)] });
      kettleFx();
      break;
    }
    case 4: {
      // the first chunks drift down like snowflakes; one plops into the kettle
      P({ i: 1, o: CROUCH, key: "crouch", at: Yd(0.9, 0, -0.2), fo: { mode: "stand", expr: ex<Expr>(t, [0, "smile"], [T_CHUNKS + 0.2, "shock"], [T_SNOW, "dazed"]), prop: t >= T_CHUNKS + 0.2 ? "point" : "ladle", facing: -1 } });
      kettleFx();
      rain(Yd(1.2, 0, 0)[0], Yd(0, 0, -0.6)[2], 1.6, 50, T_CHUNKS - 0.5, 4, 0.25, 0.24);
      break;
    }
    case 5: {
      // aerial: flesh across the yard, still falling; Mrs Crouch and the men small below
      ground(Yd(0, 0, 0)[0], Yd(0, 0, 0)[2], 6, 90);
      rain(Yd(0, 0, 0)[0], Yd(0, 0, 0)[2], 6, 40, 15.5, 10, 0.2, 0.2);
      P({ i: 1, o: CROUCH, key: "crouch", at: Yd(-0.7, 0, 0.3), fo: { mode: "stand", expr: "shock", prop: "point" } });
      kettleFx();
      break;
    }
    case 6: {
      // macro: a chunk on the fence rail beside a folding rule
      card(out, "ck1", 160, 120, chunk(1), Dz(2.0, 1.06, 0.55), 0.13, 0.0975);
      icon("rule", 600, 110, rule, Dz(2.02, 1.0, 0.46), T_INCHES - 0.4, 0.2, 0.037);
      break;
    }
    case 7: {
      // the two curious men pick up chunks, sniff, and one takes a bite
      ground(Yd(1.4, 0, 0)[0], Yd(0, 0, 0)[2] - 0.6, 2.2, 30);
      two(23.5, t >= 24.6 ? "handUp" : null, T_ATE);
      break;
    }
    case 8: {
      // chewing: 'mutton?' (a sheep) ... 'or maybe venison' (a deer)
      two(26.0, "handUp", 26.0);
      icon("sheep", 640, 560, thoughtPic(sheep), Yd(1.25, 2.45, -0.9), T_MUTTON - 0.1, 0.62, 0.54);
      icon("deer", 640, 560, thoughtPic(deer), Yd(1.97, 2.45, -0.9), T_VENISON - 0.1, 0.62, 0.54);
      break;
    }
    case 9: {
      // the scientist: a jar of the stuff; a bubble of algae; but outside the window, the sun
      P({ i: 20, o: SCIENTIST, key: "sci", at: Of(-0.35, 0, 4.2), fo: { mode: "stand", expr: ex<Expr>(t, [0, "neutral"], [T_ALGAE - 0.4, "proud"], [T_RAINING, "nervous"]), facing: -1 }, grab: [Of(-0.44, 1.28, 3.2), Of(-0.06, 1.28, 3.2)] });
      card(out, "jar", 300, 420, jar, Of(-0.25, 1.17, 3.2), 0.32, 0.45);
      icon("alg", 640, 560, thoughtPic(algae), Of(-0.35, 2.3, 3.6), T_ALGAE - 0.2, 0.8, 0.7);
      icon("sun", 640, 560, thoughtPic(sunPic), Of(2.2, 3.1, 5.7), T_RAINING - 0.3, 0.8, 0.7);
      break;
    }
    case 10: {
      // under the microscope: lung, then muscle, then cartilage
      const k = t >= T_CART - 0.1 ? 2 : t >= T_MUSCLE - 0.1 ? 1 : 0;
      card(out, "mscope", 300, 420, microscope, Of(0.06, 1.14, 3.2), 0.42, 0.58);
      if (t >= 35.6) { const kk = pop(t, 35.6); card(out, `mv${k}`, 600, 600, microView(k), Of(-0.4, 1.72, 3.2), 0.36 * kk, 0.36 * kk); }
      P({ i: 20, o: SCIENTIST, key: "sci", at: Of(0.12, 0, 4.0), fo: { mode: "stand", expr: ex<Expr>(t, [0, "neutral"], [T_LUNG, "shock"]), facing: -1 }, grab: [Of(0.2, 1.15, 3.2), Of(-0.1, 1.2, 3.2)] });
      break;
    }
    case 11: {
      // up from the yard: the vultures circling high above the farm
      ground(Yd(0, 0, 0)[0], Yd(0, 0, 0)[2], 4, 40);
      P({ i: 1, o: CROUCH, key: "crouch", at: Yd(0.72, 0, -1.0), fo: { mode: "stand", expr: ex<Expr>(t, [0, "nervous"], [T_VULTURES, "shock"]), prop: "point" } });
      for (let i = 0; i < 9; i++) { const a = t * 0.5 + i * 0.7, r = 3 + (i % 3) * 1.6; vult(`vc${i % 2}`, Yd(1 + r * Math.cos(a), 12 + (i % 4) * 1.2, 10 + r * Math.sin(a)), Math.sin(a) > 0, 1.6, false, i); }
      break;
    }
    case 12: {
      // among them: one is startled, throws up its last meal, and flaps away lighter
      const lead: V3 = t < T_AWAY ? Yd(0.5 - 0.3 * (t - 43.7), 16.4, 11.5) : Yd(0.5 - 0.3 * (t - 43.7) - 3 * (t - T_AWAY), 16.4 + 1.5 * (t - T_AWAY), 11.5);
      vult("vl", lead, false, 2.2, t >= T_THREAT && t < T_AWAY + 0.4, 0);
      for (let i = 1; i < 5; i++) vult(`vo${i % 2}`, Yd(-3 + 2.2 * i - 0.3 * (t - 43.7), 18.2 + (i % 2) * 1.5, 14 + i), i % 2 === 0, 1.5, false, i);
      if (t >= T_THROW && t < T_THROW + 0.6) card(out, `sp${fl(10) % 2}`, 240, 200, splat(fl(10) % 2), [lead[0] - 1.0, lead[1] - 0.05, lead[2]], 0.6, 0.5);
      if (t >= T_THROW) for (let i = 0; i < 6; i++) { const u = (t - T_THROW - 0.08 * i); if (u > 0 && u < 2.2) card(out, `ck${i % 3}`, 160, 120, chunk(i), [lead[0] - 1.0 - 0.12 * (i - 3), lead[1] - 0.2 - 3 * u * u, lead[2] + 0.1 * i], 0.32, 0.24, { rot: u * 6 + i }); }
      break;
    }
    case 13: {
      // the whole flock at once: meat rains over the farm; Mrs Crouch shields herself with her pot lid
      for (let i = 0; i < 14; i++) { const a = t * 0.6 + i * 0.45, r = 2 + (i % 4) * 1.4; vult(`vf${i % 2}`, Yd(r * Math.cos(a), 9 + (i % 5) * 0.9, 7 + r * Math.sin(a)), Math.sin(a) > 0, 1.4, false, i); }
      rain(Yd(0, 0, 0)[0], Yd(0, 0, 0)[2] + 3, 4, 80, 48.3, 9, 0.45, 0.4);
      P({ i: 1, o: CROUCH, key: "crouch", at: Yd(1.0, 0, 0.6), fo: { mode: "stand", expr: ex<Expr>(t, [0, "shock"], [T_RAINMEAT, "pained"]), tilt: 0.04 * Math.sin(t * 9) }, grab: [near(Yd(1.0, 0, 0.6), 1.98, -0.36, 0.1), near(Yd(1.0, 0, 0.6), 1.98, 0.36, 0.1)] });
      card(out, "potlid", 400, 130, (p) => { p.poly([[14, 92], [70, 52], [140, 34], [260, 34], [330, 52], [386, 92]], "#4a4a54", 9); p.poly([[8, 90], [392, 90], [386, 116], [14, 116]], "#5c5c68", 8); p.ell(200, 24, 22, 14, "#8a5a32", 7); }, near(Yd(1.0, 0, 0.6), 2.06 + 0.03 * Math.abs(Math.sin(t * 9)), 0, 0.16), 0.98, 0.32);
      break;
    }
    case 14: {
      // the museum: the jar on its perch; visitors; the guard looks at the jar and puts his sandwich away
      card(out, "jar", 300, 420, jar, La(0, 1.2, 2.6), 0.34, 0.48);
      P({ i: 30, o: KID, key: "kid", at: La(-0.68, 0, 1.75), fo: { mode: "stand", expr: ex<Expr>(t, [0, "grin"], [T_JAR, "laugh"]) }, grab: [La(-0.28, 1.22, 1.95)] });
      const sy = 0.92 - 0.46 * smooth((t - T_LUNCH) / 0.3);
      P({ i: 31, o: GUARD, key: "guard", at: La(-3.9, 0.45, 0.8), fo: { mode: "sit", expr: ex<Expr>(t, [0, "smile_closed"], [55.6, "nervous"], [T_LUNCH, "pained"]) }, grab: [near(La(-3.9, 0.45, 0.8), sy, -0.18, 0.2), near(La(-3.9, 0.45, 0.8), sy, 0.18, 0.2)] });
      card(out, "sand", 260, 160, sandwich, near(La(-3.9, 0.45, 0.8), sy + 0.03, 0, 0.26), 0.34, 0.21);
      break;
    }
  }
  void bodySide; void CARD_K; void fxBurst; void fxStars; void lerp; void sign; void stampMark; void arrowDown; void wordBurst; void bubble; void scroll; void thought; void question; void stars;
  return out;
};
export { FPS };
trousers();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
