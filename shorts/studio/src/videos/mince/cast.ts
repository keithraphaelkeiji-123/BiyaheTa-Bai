// "Operation Mincemeat" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade(); standing
// ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import * as ST from "./story";
import { FPS, SHOTS, V3, clamp01, smooth, lerp, h, LAB, OFFICE, CEM, SUB, dropK, wadeZ } from "./story";
import { NOINK } from "./ink";
import { modern, BODY as KBODY, puffDraw, staged, swap } from "../../restyle/kit";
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

export type Kind = "boat" | "sub" | "lander";
/** a vehicle placement: world position on the ground, yaw (0 = facing +z), optional tilt */
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number };
export type Stage = { places: Place[]; fx: FxPlace[]; cars: CarPlace[] };

// ---------------- our cast (all original) ----------------
const SK = ["#fff1dd", "#f5c9a0", "#ecd0b6", "#c99067"];
/** the planner: our recurring lead, navy uniform, white peaked cap, gold buttons */
const PLANNER: Outfit = { cut: "uniform", jacket: "#1f2a48", pants: "#1f2a48", boots: "#141418", hat: "cap", cap: "#f4f4f0", skin: SK[0], buttons: "#e8c45a" };
/** his partner: army khaki, brown hair, moustache */
const PARTNER: Outfit = { cut: "suit", tie: "#5a2a2a", jacket: "#7a6a48", pants: "#6a5a3a", boots: "#2a2020", hat: "hair", hair: "#4a3020", skin: SK[1], moustache: "#4a3020", buttons: "#c8a040" };
/** Major Martin: Royal Marines battledress */
const MAJOR: Outfit = { cut: "uniform", jacket: "#6a6a48", pants: "#5a5a3a", boots: "#2a2020", hat: "hair", hair: "#3a2a1a", skin: "#e8dcd0" };
/** Glyndwr Michael under the sheet */
const SHEET: Outfit = { cut: "plain", jacket: "#f0f0f4", pants: "#f0f0f4", boots: "#f0f0f4", hat: "hair", hair: "#3a2a1a", skin: "#e8dcd0" };
const SAILOR: Outfit[] = [
  { jacket: "#2a3248", pants: "#2a3248", boots: "#141418", hat: "cap", cap: "#2a3248", skin: SK[1] },
  { jacket: "#2a3248", pants: "#2a3248", boots: "#141418", hat: "cap", cap: "#f4f4f0", skin: SK[0], moustache: "#3a2a1a" },
];
const FISHER: Outfit = { cut: "sweater", jacket: "#c8643f", pants: "#3a4a6a", boots: "#2a2020", hat: "cap", cap: "#3a3a44", skin: SK[3], moustache: "#2a1a10", build: "stout" };
const SPY: Outfit = { cut: "suit", jacket: "#8a7a5a", pants: "#3a3a3a", boots: "#1a1a1a", hat: "tophat", skin: SK[2], moustache: "#1a1a1a" };
const SPANISH: Outfit = { cut: "uniform", jacket: "#3a4a3a", pants: "#3a4a3a", boots: "#1a1a1a", hat: "cap", cap: "#3a4a3a", skin: SK[2], buttons: "#e8c45a" };
const GENERAL: Outfit = { cut: "uniform", jacket: "#5a6058", pants: "#5a6058", boots: "#141418", hat: "cap", cap: "#5a6058", skin: SK[0], buttons: "#c8c8c8", build: "stout" };
const TOMMY = (v: number): Outfit => ({ cut: "uniform", jacket: ["#6a6a48", "#72704c", "#5e5e40"][v % 3], pants: "#5a5a3a", boots: "#2a2020", hat: "helm", skin: SK[v % 4], rifle: true, belt: "#8a7a5a" });
const VISITOR: Outfit = { cut: "suit", jacket: "#3a3a46", dress: "#5a4a6a", pants: "#3a3a46", boots: "#2a2020", hat: "long", hair: "#d8d0c8", skin: SK[1] };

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
/** the Mediterranean wall map, 1000 x 700. k: 0 plain, 1 Sicily ringed, 2 + German helmets on Sicily, 3 Greece/Sardinia arrows */
const medMap = (k: number) => (p: Pen) => {
  p.poly([[20, 20], [980, 20], [980, 680], [20, 680]], "#8ab8d8", 12);
  const land = "#e8d8a8";
  p.poly([[20, 20], [520, 20], [470, 120], [400, 150], [330, 110], [250, 160], [150, 150], [20, 200]], land, 6); // Europe
  p.poly([[330, 140], [380, 190], [420, 260], [470, 330], [440, 345], [400, 290], [355, 230]], land, 6); // Italy
  p.poly([[20, 560], [980, 600], [980, 680], [20, 680]], land, 6); // Africa
  p.poly([[560, 40], [700, 60], [720, 160], [680, 250], [640, 290], [610, 230], [600, 140]], land, 6); // Greece
  p.poly([[275, 230], [305, 240], [300, 330], [270, 320]], land, 6); // Sardinia
  p.poly([[390, 380], [470, 375], [450, 420], [395, 415]], land, 6); // Sicily
  label(p, "SARDINIA", 235, 372, 30, "#3a2410", "serif", 170); label(p, "GREECE", 660, 320, 34, "#3a2410", "serif", 170); label(p, "SICILY", 430, 492, 34, "#3a2410", "serif", 170);
  if (k >= 1 && k < 3) p.ell(430, 398, 80, 50, null, 9, 0, 360), p.g.save(), p.g.strokeStyle = "#c8323a", p.ell(430, 398, 80, 50, null, 9), p.g.restore();
  if (k >= 2 && k < 3) for (let i = 0; i < 3; i++) { const x = 400 + 30 * i, y = 395; p.ell(x, y, 16, 11, "#5a6058", 4, 180, 360); }
  if (k >= 3) { for (const [x, y] of [[290, 280], [650, 200]] as const) { p.stroke([[x === 290 ? 330 : 550, 545], [x, y + 30]], 14, "#c8323a"); p.poly([[x - 22, y + 40], [x + 22, y + 40], [x, y + 5]], "#c8323a", 5); } }
};
/** the ID card, 600 x 380 */
const idCard = (p: Pen) => {
  p.poly([[20, 20], [580, 20], [580, 360], [20, 360]], "#e8e0c8", 10); p.poly([[40, 60], [200, 60], [200, 290], [40, 290]], "#c8c0b0", 6);
  p.ell(120, 150, 48, 56, "#e8dcd0", 5); p.ell(120, 105, 50, 22, "#3a2a1a", 0); p.ell(120, 260, 70, 40, "#6a6a48", 5);
  label(p, "NAVAL IDENTITY CARD", 390, 80, 32, INKC, "serif", 340);
  label(p, "MAJOR", 390, 160, 40, INKC, "serif", 340); label(p, "WILLIAM MARTIN", 390, 215, 46, INKC, "serif", 340); label(p, "ROYAL MARINES", 390, 280, 30, "#5a3a20", "serif", 340);
};
/** a love letter with a heart, 500 x 360 */
const loveLetter = (p: Pen) => {
  p.poly([[30, 30], [470, 20], [480, 340], [20, 330]], "#fbf2f0", 8);
  for (let i = 0; i < 5; i++) p.stroke([[70, 110 + i * 40], [i % 2 ? 360 : 420, 108 + i * 40]], 6, "#6a5a8a");
  label(p, "My darling Bill,", 220, 70, 36, "#6a3a5a", "serif", 360); label(p, "Pam", 380, 310, 40, "#6a3a5a", "serif", 160);
  p.poly([[400, 230], [430, 200], [455, 225], [430, 265]], "#e8505a", 0); p.poly([[400, 230], [375, 205], [350, 225], [380, 265], [430, 265]], "#e8505a", 0);
};
/** two theatre ticket stubs, 500 x 260 */
const tickets = (p: Pen) => {
  for (const [dx, dy, r] of [[0, 0, -0.08], [120, 70, 0.1]] as const) {
    p.g.save(); p.g.translate(160 + dx, 90 + dy); p.g.rotate(r);
    p.poly([[-140, -60], [140, -60], [140, 60], [-140, 60]], "#f0c86a", 8); p.stroke([[60, -60], [60, 60]], 4, "#8a5a20");
    label(p, "THEATRE", -40, -12, 40, "#5a2a10", "serif", 180); label(p, "STALLS", -40, 34, 28, "#5a2a10", "serif", 160); p.g.restore();
  }
};
/** the briefcase with its chain, 600 x 440 */
const briefcase = (p: Pen) => {
  p.poly([[60, 150], [540, 150], [540, 420], [60, 420]], "#5a3a22", 12); p.poly([[230, 100], [370, 100], [370, 150], [330, 150], [330, 130], [270, 130], [270, 150], [230, 150]], "#3a2a18", 8);
  p.poly([[60, 230], [540, 230], [540, 250], [60, 250]], "#3a2a18", 0); p.dot(300, 240, 18, "#c8a040");
  const pts: [number, number][] = []; for (let i = 0; i < 9; i++) pts.push([300 - i * 28, 100 - 10 * Math.sin(i * 0.8) - i * 8]); for (const [x, y] of pts) p.ell(x, y, 13, 9, null, 6);
};
/** the fake secret letter, 700 x 520; k: 1 GREECE, 2 + SARDINIA, 3 + NOT SICILY */
const fakeLetter = (k: number) => (p: Pen) => {
  p.poly([[20, 20], [680, 20], [680, 500], [20, 500]], "#f4f0e4", 10);
  label(p, "MOST SECRET", 350, 70, 50, "#a8282e", "serif", 500); p.stroke([[60, 110], [640, 110]], 4);
  for (let i = 0; i < 3; i++) p.poly([[70, 140 + i * 26], [i % 2 ? 520 : 620, 140 + i * 26], [i % 2 ? 520 : 620, 150 + i * 26], [70, 150 + i * 26]], "#8a8a90", 0);
  if (k >= 1) label(p, "TARGET: GREECE", 350, 270, 54, INKC, "serif", 600);
  if (k >= 2) label(p, "AND SARDINIA", 350, 345, 54, INKC, "serif", 600);
  if (k >= 3) { label(p, "SICILY", 350, 430, 60, "#8a8a90", "serif", 600); p.stroke([[220, 430], [480, 430]], 10, "#a8282e"); }
};
/** the telegram, 700 x 420 */
const telegram = (p: Pen) => {
  p.poly([[20, 20], [680, 20], [680, 400], [20, 400]], "#f2e8c8", 10); p.poly([[20, 20], [680, 20], [680, 90], [20, 90]], "#d8c890", 0);
  label(p, "TELEGRAM", 350, 58, 44, INKC, "serif", 400);
  for (const [i, s] of (["MINCEMEAT", "SWALLOWED", "WHOLE"] as const).entries()) { p.poly([[90, 130 + i * 85], [610, 130 + i * 85], [610, 195 + i * 85], [90, 195 + i * 85]], "#f8f4e4", 4); label(p, s, 350, 164 + i * 85, 50, INKC, "monospace", 500); }
};
/** a clue card: agree (green tick) or disagree (red cross), 300 x 380 */
const clue = (ok: boolean) => (p: Pen) => {
  p.poly([[20, 20], [280, 20], [280, 360], [20, 360]], "#f4f0e4", 8);
  for (let i = 0; i < 4; i++) p.stroke([[50, 60 + i * 30], [i % 2 ? 200 : 250, 60 + i * 30]], 6, "#8a8a90");
  if (ok) p.stroke([[80, 250], [130, 300], [220, 200]], 22, "#2a9a4a"); else { p.stroke([[90, 200], [210, 320]], 22, "#d8323a"); p.stroke([[210, 200], [90, 320]], 22, "#d8323a"); }
};
/** the headstone face, 500 x 560; k: 0 original, 1 with the 1998 line */
const headstone = (k: number) => (p: Pen) => {
  p.poly([[30, 120], [60, 50], [250, 10], [440, 50], [470, 120], [470, 550], [30, 550]], "#ece8de", 10);
  p.poly([[230, 70], [270, 70], [270, 110], [300, 110], [300, 140], [270, 140], [270, 200], [230, 200], [230, 140], [200, 140], [200, 110], [230, 110]], "#b8b0a0", 0);
  label(p, "WILLIAM MARTIN", 250, 250, 46, "#4a4038", "serif", 400); label(p, "MAJOR, ROYAL MARINES", 250, 300, 28, "#4a4038", "serif", 400); label(p, "DIED 24TH APRIL 1943", 250, 345, 26, "#4a4038", "serif", 400);
  if (k >= 1) { p.stroke([[90, 385], [410, 385]], 3, "#8a8078"); label(p, "GLYNDWR MICHAEL", 250, 430, 42, "#2a2018", "serif", 400); label(p, "SERVED AS MAJOR", 250, 475, 28, "#2a2018", "serif", 400); label(p, "WILLIAM MARTIN, RM", 250, 512, 28, "#2a2018", "serif", 400); }
};
/** a camera flash star, 300 x 300 */
const flash = (p: Pen) => { const pts: [number, number][] = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 140 : 50; pts.push([150 + r * Math.cos(a), 150 + r * Math.sin(a)]); } p.poly(pts, "#fffbe0", 0); };
/** a splash, 400 x 300; k frame */
const splash = (k: number) => (p: Pen) => { // a crown of water with loose drops
  const h = 90 + 130 * Math.sin(Math.PI * Math.min(1, 0.25 + 0.75 * k)), w = 110 + 50 * k;
  p.poly([[200 - w, 285], [200 - w * 1.05, 285 - h * 0.55], [200 - w * 0.62, 285 - h * 0.35], [200 - w * 0.45, 285 - h * 0.95], [200 - w * 0.12, 285 - h * 0.5], [200 + w * 0.12, 285 - h * 1.1], [200 + w * 0.35, 285 - h * 0.45], [200 + w * 0.68, 285 - h * 0.85], [200 + w * 0.72, 285 - h * 0.35], [200 + w * 1.05, 285 - h * 0.6], [200 + w, 285]], "#e8f4fa", 6);
  for (const [dx, dy] of [[-0.8, 0.9], [-0.15, 1.12], [0.42, 1.08], [0.95, 0.88]]) p.ell(200 + w * dx, 285 - h * dy - 14 * k, 9, 12, "#cfe6f2", 4);
};
/** a thought bubble holding a drawing */
const thinks = (draw: (p: Pen) => void) => (p: Pen) => {
  p.ell(250, 170, 230, 150, "#ffffff", 10); p.ell(90, 340, 30, 24, "#ffffff", 8); p.ell(50, 380, 16, 13, "#ffffff", 6);
  p.g.save(); p.g.translate(70, 60); p.g.scale(0.36, 0.32); draw(p); p.g.restore();
};

const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const Lb = (x: number, y: number, z: number) => h(LAB, x, y, z);
  const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);
  const ph = (rate: number, k = 0) => Math.floor(t * rate + k) % 2;
  const icon = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, t0: number, w: number, hh2: number, rot = 0, extra: Partial<FxPlace> = {}) => { if (t >= t0) { const k = pop(t, t0); card(out, key, cw, ch, draw, at, w * k, hh2 * k, { rot, ...extra }); } };
  /** a person lying down (card rolled flat-ish), eyes shut */
  const lying = (i: number, o: Outfit, key: string, at: V3, sc = 1, yaw?: number) => { const pl = person(cam, { i, o, okey: key }, at[0], at[1], at[2], { side: false, mirror: false }, { mode: "stand", expr: "sleep", blink: 1 }, {}, sc); pl.roll = Math.PI / 2; if (yaw !== undefined) pl.yaw = yaw; out.places.push(pl); };
  const vessel = (kind: Kind, color: string, x: number, z: number, yaw: number, bob = 0) => out.cars.push({ kind, color, x, y: 0.04 * Math.sin(t * 1.6 + bob), z, yaw, roll: 0.03 * Math.sin(t * 1.1 + bob) });
  const [SX, , SZ] = SUB;
  switch (id) {
    case 1: {
      // night: the submarine; two sailors on the casing lower the dead man over the side
      vessel("sub", "#6a7080", SX, SZ, Math.PI / 2, 0);
      P({ i: 1, o: SAILOR[0], key: "sl0", at: [SX - 1.4, 0.62, SZ - 1.5], fo: { mode: "stand", expr: "stern" }, blob: false, grab: t < 2.3 ? [[SX - 1.6, 1.32, SZ - 1.8], [SX - 1.2, 1.32, SZ - 1.8]] : undefined });
      P({ i: 2, o: SAILOR[1], key: "sl1", at: [SX - 0.2, 0.62, SZ - 1.5], fo: { mode: "stand", expr: ex<Expr>(t, [0, "nervous"], [ST.T_FOOLED, "stern"]) }, blob: false, grab: t < 2.3 ? [[SX - 0.55, 1.32, SZ - 1.8], [SX - 0.15, 1.32, SZ - 1.8]] : undefined });
      const k = smooth((t - 2.3) / 2.2);
      lying(3, MAJOR, "maj", [SX - 1.8 - 0.8 * k, 1.3 - 1.35 * k, SZ - 1.8 - 0.6 * k], 1.0);
      if (t > 4.4 && t < 5.4) card(out, `spl${Math.floor((t - 4.4) * 6)}`, 400, 300, splash(Math.floor((t - 4.4) * 6) / 6), [SX - 1.7, 0.45, SZ - 2.6], 1.6, 1.2, { soft: true });
      break;
    }
    case 2: {
      // London map room: the planner points at Sicily; then his worried face
      const k = t >= ST.T_WAITING ? 2 : t >= ST.T_SICILY ? 1 : 0;
      card(out, `map${k}`, 1000, 700, medMap(k), Of(-1.8, 3.3, 5.88), 3.4, 2.38, { yaw: Math.PI });
      P({ i: 10, o: PLANNER, key: "plan", at: t < 9.68 ? Of(-2.3, 0, 5.0) : Of(-0.45, 0, 4.6), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [ST.T_SICILY, "proud"], [ST.T_OBVIOUS, "nervous"], [ST.T_WAITING, "pained"]), facing: -1 }, grab: t < 9.68 ? [Of(-1.97, 2.0, 4.9)] : undefined });
      P({ i: 11, o: PARTNER, key: "part", at: Of(-4.2, 0, 4.2), fo: { mode: "stand", expr: ex<Expr>(t, [0, "neutral"], [ST.T_OBVIOUS, "nervous"]), prop: "paper" } });
      break;
    }
    case 3: {
      // the morgue: a body under a sheet; the planner reads the file, then the partner holds up the uniform
      const dressed = t >= ST.T_MAJOR;
      lying(20, dressed ? MAJOR : SHEET, dressed ? "maj" : "sheet", Lb(-0.95, 1.14, 2.6), 0.9);
      P({ i: 10, o: PLANNER, key: "plan", at: Lb(-0.72, 0, 3.4), fo: { mode: "stand", expr: ex<Expr>(t, [0, "sad"], [ST.T_TURNED, "stern"], [ST.T_MAJOR, "smile"]) }, grab: t >= ST.T_GLYN - 0.2 ? [Lb(-0.38, 1.52, 3.05)] : undefined });
      P({ i: 11, o: PARTNER, key: "part", at: Lb(0.5, 0, 3.5), fo: { mode: "stand", expr: ex<Expr>(t, [0, "tired"], [ST.T_MAJOR, "grin"]), facing: -1 }, grab: t >= ST.T_GLYN - 0.2 ? [Lb(0.12, 1.52, 3.05)] : undefined });
      icon("file", 500, 300, (p) => { p.poly([[20, 40], [180, 40], [200, 20], [480, 20], [480, 280], [20, 280]], "#d8b46a", 10); p.poly([[50, 70], [450, 70], [450, 250], [50, 250]], "#f4f0e4", 6); label(p, "GLYNDWR MICHAEL", 250, 130, 44, INKC, "serif", 380); label(p, "unclaimed", 250, 200, 34, "#6a6a70", "serif", 300); }, Lb(-0.13, 1.62, 3.1), ST.T_GLYN - 0.2, 0.52, 0.31, 0.03);
      break;
    }
    case 4: {
      // top-down on the desk: blotter, lamp, then the pocket litter lands piece by piece
      const flat = { flat: true };
      card(out, "wallet", 500, 340, (p) => { p.poly([[20, 40], [480, 20], [470, 310], [30, 325]], "#6a3a22", 10); p.stroke([[250, 32], [250, 318]], 8); p.poly([[50, 70], [225, 62], [225, 180], [52, 188]], "#8a5230", 6); p.poly([[275, 60], [445, 52], [440, 290], [278, 296]], "#7c4628", 6); p.poly([[70, 48], [210, 40], [210, 66], [70, 74]], "#a8c89a", 5); }, Of(-0.2, 0.872, 3.42), 0.34, 0.23, { flat: true, rot: Math.PI - 0.08 });
      card(out, "pen", 420, 60, (p) => { p.poly([[10, 18], [300, 14], [360, 22], [410, 30], [360, 38], [300, 46], [10, 42]], "#23232c", 6); p.poly([[180, 13], [200, 13], [200, 47], [180, 47]], "#d8a840", 4); }, Of(0.25, 0.872, 3.02), 0.3, 0.043, { flat: true, rot: Math.PI + 0.7 });
      icon("id", 600, 380, idCard, Of(-0.15, 0.875, 3.05), ST.T_ID, 0.5, 0.32, Math.PI + 0.1, flat);
      icon("love", 500, 360, loveLetter, Of(0.17, 0.88, 3.4), ST.T_LOVE, 0.45, 0.32, Math.PI - 0.12, flat);
      icon("tix", 500, 260, tickets, Of(0.0, 0.885, 2.85), ST.T_TICKET, 0.42, 0.22, Math.PI + 0.2, flat);
      if (t >= ST.T_EXIST) { const k = pop(t, ST.T_EXIST); card(out, "nobody", 900, 300, stampMark("NO SUCH PERSON", "#6a5aa8"), Of(0.17, 0.9, 3.4), 0.4 * k, 0.13 * k, { flat: true, rot: Math.PI + 0.25 }); }
      break;
    }
    case 5: {
      // the chained briefcase on the Major's chest; the planner holds up the fake letter
      lying(20, MAJOR, "maj", Lb(-0.95, 1.14, 2.6), 0.9);
      icon("case", 600, 440, briefcase, Lb(0.0, 1.42, 2.2), ST.T_CHAIN, 0.42, 0.31);
      const k = t >= ST.T_NOT ? 3 : t >= ST.T_SARD ? 2 : t >= ST.T_GREECE ? 1 : 0;
      P({ i: 10, o: PLANNER, key: "plan", at: Lb(-0.6, 0, 3.4), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [ST.T_FAKE, "smile"], [ST.T_NOT, "grin"]), facing: 1 }, grab: t >= ST.T_FAKE ? [Lb(-0.22, 1.66, 3.0)] : [Lb(-0.25, 1.45, 2.3)] });
      if (t >= ST.T_FAKE) { const kk = pop(t, ST.T_FAKE); card(out, `fake${k}`, 700, 520, fakeLetter(k), Lb(0.03, 1.78, 3.02), 0.54 * kk, 0.4 * kk, { rot: -0.04 }); }
      break;
    }
    case 6: {
      // night, wide: the submarine; the body slides into the sea
      vessel("sub", "#6a7080", SX, SZ, Math.PI / 2, 0);
      for (let k = 0; k < 2; k++) P({ i: 1 + k, o: SAILOR[k], key: `sl${k}`, at: [SX - 1.4 + 1.2 * k, 0.62, SZ - 1.5], fo: { mode: "stand", expr: "stern" }, blob: false, grab: dropK(t) < 0.04 ? [[SX - 1.6 + 1.05 * k, 1.32, SZ - 1.8], [SX - 1.2 + 1.05 * k, 1.32, SZ - 1.8]] : undefined });
      const d = dropK(t);
      lying(3, MAJOR, "maj", [SX - 1.8 - 1.4 * d, 1.3 - 1.4 * d, SZ - 1.8 - 0.8 * d], 1.0);
      if (t > ST.T_SEA - 0.1 && t < ST.T_SEA + 0.9) { const u = Math.floor((t - ST.T_SEA + 0.1) * 6) / 6; card(out, `spl${u}`, 400, 300, splash(u), [SX - 2.3, 0.6, SZ - 2.8], 2.0, 1.5, { soft: true }); }
      break;
    }
    case 7: {
      // dawn: the fisherman hauls him into his boat
      vessel("boat", "#3a7ab8", 1.4, 10.6, 0.35, 1);
      const k = smooth((t - ST.T_PULLED) / 0.8);
      P({ i: 30, o: FISHER, key: "fish", at: [1.2, 0.3, 10.3], fo: { mode: "stand", expr: ex<Expr>(t, [0, "nervous"], [ST.T_FISH, "shock"], [ST.T_PULLED, "pained"]), tilt: -0.1 }, blob: false, grab: [[0.95, 0.55 + 0.6 * k, 9.7], [1.4, 0.55 + 0.6 * k, 9.7]] });
      lying(3, MAJOR, "maj", [0.3, 0.3 + 0.75 * k, 9.4], 1.0);
      break;
    }
    case 8: {
      // Spain: the officer opens the case on the desk, the spy photographs the letter; flash
      P({ i: 40, o: SPANISH, key: "spn", at: Of(-0.7, 0, 4.2), fo: { mode: "stand", expr: ex<Expr>(t, [0, "neutral"], [ST.T_NEUTRAL, "smile"]) }, grab: [Of(-0.42, 1.12, 3.3), Of(0.1, 1.12, 3.3)] });
      P({ i: 41, o: SPY, key: "spy", at: Of(0.55, 0, 3.2), fo: { mode: "stand", expr: ex<Expr>(t, [0, "smile_closed"], [ST.T_SPIES, "grin"]), facing: -1 }, grab: [Of(0.53, 1.4, 3.05), Of(0.27, 1.4, 3.05)] });
      card(out, "camera", 300, 240, (p) => { p.poly([[30, 60], [270, 60], [270, 220], [30, 220]], "#2a2a32", 8); p.poly([[60, 30], [130, 30], [130, 60], [60, 60]], "#2a2a32", 6); p.ell(160, 140, 55, 55, "#5a6a7a", 8); p.ell(160, 140, 25, 25, "#9ab4c8", 4); p.ell(240, 40, 30, 22, "#d8d8d8", 5); }, Of(0.4, 1.45, 3.05), 0.32, 0.26);
      icon("case8", 600, 440, briefcase, Of(-0.16, 1.0, 3.2), 34.5, 0.56, 0.41);
      for (const tf of [36.6, 37.3]) if (t > tf && t < tf + 0.25) card(out, "flash", 300, 300, flash, Of(0.4, 1.7, 3.1), 0.35, 0.35, { soft: true });
      if (t >= ST.T_LETTERS) { const u = smooth((t - ST.T_LETTERS) / 1.0); card(out, "env", 600, 380, (p) => { p.poly([[20, 20], [580, 20], [580, 360], [20, 360]], "#e8dcc0", 8); p.stroke([[20, 20], [300, 200], [580, 20]], 6); label(p, "BERLIN", 300, 290, 64, "#a8282e", "serif", 400); }, Of(-0.2 + 2.2 * u, 1.6 + 1.6 * u, 3.5 + 2.2 * u), 0.55, 0.35, { rot: 0.3 * u }); }
      break;
    }
    case 9: {
      // Berlin: the general moves the arrows to Greece and Sardinia
      card(out, `mapB${t >= ST.T_TROOPS ? 3 : 0}`, 1000, 700, medMap(t >= ST.T_TROOPS ? 3 : 0), Of(-1.8, 3.3, 5.88), 3.4, 2.38, { yaw: Math.PI });
      P({ i: 50, o: GENERAL, key: "gen", at: Of(-0.8, 0, 4.5), fo: { mode: "stand", expr: ex<Expr>(t, [0, "stern"], [ST.T_HITLER, "proud"], [ST.T_TROOPS, "grin"]), prop: "point", facing: -1 } });
      break;
    }
    case 10: {
      // July 1943: landing craft run in, soldiers wade ashore
      for (let k = 0; k < 3; k++) vessel("lander", "#5a6248", -2 + 4.5 * k, 13 + 3 * k - 1.8 * smooth((t - 42.5) / 2.5), 0, k);
      for (let i = 1; i < 6; i++) { const z = Math.max(1.2, wadeZ(t, i)); P({ i: 60 + i, o: TOMMY(i), key: `tm${i % 3}`, at: [-2.6 + 1.0 * i, z > 5.5 ? -0.35 : 0, z], fo: { mode: "march", phase: q(((t * 1.8 + 0.3 * i) % 1), 30), lift: 60, expr: "stern" }, blob: z <= 5.5 }); }
      break;
    }
    case 11: {
      // London: the telegram, held up; the planner grins
      P({ i: 10, o: PLANNER, key: "plan", at: Of(0.0, 0, 4.4), fo: { mode: "stand", expr: ex<Expr>(t, [0, "nervous"], [ST.T_MINCE, "grin"], [ST.T_WHOLE, "laugh"]) }, grab: [Of(0.27, 1.08, 3.75), Of(-0.23, 1.08, 3.75)] });
      icon("tele", 700, 420, telegram, Of(0.02, 1.03, 3.72), ST.T_MSG - 0.2, 0.5, 0.3, -0.05);
      break;
    }
    case 12: {
      // the general, close and smug: the letters showed him the plan he expected
      P({ i: 50, o: GENERAL, key: "gen", at: Of(-0.2, 0, 4.3), fo: { mode: "stand", expr: ex<Expr>(t, [0, "proud"], [ST.T_TWIST, "smile_closed"], [50.8, "laugh"], [ST.T_EXPECT, "proud"]), prop: "paper" } });
      if (t >= 49.6) { const k = pop(t, 49.6); card(out, "think", 500, 420, thinks(medMap(3)), Of(-0.08, 2.24, 4.0), 0.54 * k, 0.45 * k); }
      break;
    }
    case 13: {
      // night: the general sorts the clues, keeping the ones that agree
      P({ i: 50, o: GENERAL, key: "gen", at: Of(0.0, 0, 4.4), fo: { mode: "stand", expr: ex<Expr>(t, [0, "neutral"], [ST.T_WHY, "nervous"], [ST.T_BIAS, "smile"], [ST.T_AGREE, "grin"]), }, grab: t >= ST.T_AGREE ? [Of(-0.33, 1.42, 4.2)] : [Of(-0.25, 0.98, 3.7), Of(0.28, 0.98, 3.7)] });
      if (t >= ST.T_AGREE) card(out, "ok0", 300, 380, clue(true), Of(-0.36, 1.52, 4.18), 0.26, 0.33, { rot: -0.08 });
      for (let k = 0; k < 4; k++) card(out, `ok${k}`, 300, 380, clue(true), Of(-0.4 + 0.15 * k, 0.88, 3.0 + 0.05 * k), 0.26, 0.33, { flat: true, rot: 0.1 * k - 0.15 });
      for (let k = 0; k < 4; k++) { const u = clamp01((t - 58.0 - 0.25 * k) / 0.6); card(out, `no${k}`, 300, 380, clue(false), Of(0.3 + 0.15 * k + 1.2 * u, 0.88 + 0.8 * Math.sin(Math.PI * u), 3.1 - 0.4 * u), 0.26, 0.33, { flat: u === 0, rot: 0.2 * k + 3 * u }); }
      break;
    }
    case 14: {
      // the grave in Huelva at sunset; an old woman lays flowers; the 1998 line
      card(out, `stone${t >= ST.T_1998 ? 1 : 0}`, 500, 560, headstone(t >= ST.T_1998 ? 1 : 0), [CEM[0], 0.62, CEM[2] + 0.115], 0.84, 0.9, { yaw: 0 });
      P({ i: 70, o: VISITOR, key: "vis", at: [CEM[0] + 1.05, 0, CEM[2] + 1.6], fo: { mode: "stand", expr: ex<Expr>(t, [0, "soft"], [ST.T_REAL, "softTear"]), prop: "basket", facing: 1 } });
      card(out, "flowers", 300, 200, (p) => { for (let i = 0; i < 7; i++) { p.stroke([[150, 190], [60 + i * 30, 70]], 5, "#3a7a3a"); p.ell(60 + i * 30, 60, 18, 18, ["#e8505a", "#f4c83a", "#f4f0e4"][i % 3], 4); } }, [CEM[0] + 0.36, 0.24, CEM[2] + 0.7], 0.36, 0.24);
      break;
    }
  }
  void bodySide; void CARD_K; void fxBurst; void fxStars; void lerp; void ph; void bubble; void puff; void stars; void arrowDown; void thought; void sit; void sign; void wordBurst;
  return out;
};
export { FPS };
modern(1943);
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
