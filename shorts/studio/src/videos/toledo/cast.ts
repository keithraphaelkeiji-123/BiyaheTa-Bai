// "The Toledo War" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade(); standing
// ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import * as ST from "./story";
import { FPS, SHOTS, V3, clamp01, smooth, lerp, h, HALL, NORTH, STRIP, TOWN_Z, marchX, paintK } from "./story";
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

// ---------------- our cast (all original) ----------------
const SK = ["#fff1dd", "#f5c9a0", "#ecd0b6", "#c99067"];
/** Michigan militia: blue coats, shakos, rifles */
const MILI = (v: number): Outfit => ({ cut: "uniform", jacket: ["#2f4f8a", "#34568f", "#2a4680"][v % 3], pants: "#e8e4d8", boots: "#241726", hat: "shako", belt: "#f1efe6", buttons: "#d9dde0", rifle: true, skin: SK[v % 4], moustache: v % 3 === 1 ? "#4a3020" : undefined });
/** Ohio men: top hats, brown and green frock coats */
const OHIO = (v: number): Outfit => ({ jacket: ["#7a4a2a", "#4a6a3a", "#8a6a3a"][v % 3], pants: ["#4a4038", "#3a3a3a", "#5a4a3a"][v % 3], boots: "#2a2020", hat: "tophat", skin: SK[(v + 1) % 4], moustache: v % 2 ? "#3a2a1a" : undefined });
/** the young governor: no beard, dark blue coat with gold buttons and a red sash */
const GOV: Outfit = { cut: "coat", jacket: "#22305a", pants: "#e8e4d8", boots: "#241726", hat: "hair", hair: "#5a3a22", skin: SK[0], buttons: "#e8c45a", sash: "#c0353a" };
const SHERIFF: Outfit = { cut: "vest", jacket: "#6a5a3a", pants: "#3a3a3a", boots: "#2a2020", hat: "cap", cap: "#4a3a2a", skin: SK[1], moustache: "#4a3020", buttons: "#e8c45a", build: "stout" };
const TWO: Outfit = { cut: "coat", jacket: "#3a6a4a", pants: "#3a3a3a", boots: "#2a2020", hat: "tophat", skin: SK[2], moustache: "#2a1a10" };
const ONE: Outfit = { cut: "coat", jacket: "#6a3a5a", pants: "#3a3a3a", boots: "#2a2020", hat: "tophat", skin: SK[2], moustache: "#2a1a10" };
const SPEAKER: Outfit = { cut: "coat", jacket: "#1f1f28", pants: "#1f1f28", boots: "#141418", hat: "hair", hair: "#e8e4dc", skin: SK[0], build: "stout", buttons: "#c8a040" };
/** the Michigan delegate / frontiersman: blue coat; fur cap in the north */
const MICH: Outfit = { cut: "coat", jacket: "#2f4f8a", pants: "#4a4038", boots: "#2a2020", hat: "tophat", skin: SK[0] };
const MICH_N: Outfit = { ...MICH, hat: "cap", cap: "#7a5434" };
const MINER: Outfit = { cut: "braces", jacket: "#8a5a3a", pants: "#3a3a46", boots: "#2a2020", hat: "cap", cap: "#5a5a62", skin: SK[3], build: "stout" };
const OHIO_D = OHIO(0);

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
/** a wall calendar page, 300 x 360 */
const calendar = (n: number) => (p: Pen) => {
  p.poly([[20, 40], [280, 40], [280, 340], [20, 340]], "#f4f0e4", 10); p.poly([[20, 40], [280, 40], [280, 110], [20, 110]], "#c8323a", 0); p.stroke([[20, 110], [280, 110]], 8);
  label(p, "YEAR", 150, 76, 48, "#f4f0e4"); label(p, `${n}`, 150, 230, 170);
  for (const x of [80, 220]) p.ell(x, 40, 12, 22, "#b8c0c8", 6);
};
/** a rubber-stamp mark, 900 x 300 */
const stampMark = (text: string, c = "#d8323a") => (p: Pen) => {
  p.g.save(); p.g.strokeStyle = c; p.g.lineWidth = 22; p.g.strokeRect(30, 30, 840, 240); p.g.lineWidth = 8; p.g.strokeRect(56, 56, 788, 188); p.g.restore();
  label(p, text, 450, 155, 130, c, "sans-serif", 760);
};
const bubble = (text: string, px = 54) => (p: Pen) => {
  p.ell(250, 160, 220, 130, "#ffffff", 10); p.poly([[180, 270], [140, 360], [240, 282]], "#ffffff", 0); p.stroke([[180, 280], [140, 360], [230, 288]], 10);
  label(p, text, 250, 160, px, INKC, "sans-serif", 380);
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

/** the old map on the board, 1000 x 700: Lake Erie top right, the river mouth with Toledo; n = lines shown, port = ship */
const oldMap = (n: number, port: boolean) => (p: Pen) => {
  p.poly([[20, 30], [980, 20], [970, 680], [30, 670]], "#ecd9a8", 12);
  p.poly([[560, 24], [976, 24], [970, 420], [820, 380], [700, 300], [620, 180]], "#8ab8d8", 0);
  p.stroke([[560, 24], [620, 180], [700, 300], [820, 380], [970, 420]], 8, "#5a7a98");
  p.stroke([[700, 300], [600, 380], [470, 420], [300, 520], [120, 560]], 14, "#8ab8d8"); // the river
  p.dot(640, 340, 18, "#3a2410"); label(p, "TOLEDO", 640, 290, 46, "#3a2410", "sans-serif", 300);
  label(p, "MICHIGAN", 300, 140, 64, "#2a4680", "sans-serif", 420); label(p, "OHIO", 540, 600, 64, "#a8282e", "sans-serif", 360);
  const dash = (y0: number, y1: number, c: string) => { p.g.save(); p.g.setLineDash([34, 22]); p.stroke([[40, y0], [900, y1]], 14, c); p.g.restore(); };
  if (n >= 1) { dash(300, 250, "#c8323a"); p.poly([[60, 225], [210, 225], [210, 285], [60, 285]], "#ffd0c8", 6); label(p, "MAP 1", 135, 256, 40, INKC, "sans-serif", 140); }
  if (n >= 2) { dash(440, 400, "#2a5aa8"); p.poly([[60, 455], [210, 455], [210, 515], [60, 515]], "#d0e0ff", 6); label(p, "MAP 2", 135, 486, 40, INKC, "sans-serif", 140); }
  if (port) { p.poly([[700, 380], [800, 380], [780, 412], [718, 412]], "#8a5a3a", 6); p.stroke([[750, 380], [750, 300]], 6); p.poly([[754, 304], [754, 372], [800, 372]], "#fbf6ea", 5); }
  p.ell(890, 150, 46, 46, null, 6); p.stroke([[890, 110], [890, 190]], 5); p.stroke([[850, 150], [930, 150]], 5); label(p, "N", 890, 86, 34);
};
/** the little gold cup Ohio went home with, 300 x 360 */
const trophy = (p: Pen) => { p.stroke([[80, 70], [30, 70], [40, 140], [100, 170]], 14, "#c8922a"); p.stroke([[220, 70], [270, 70], [260, 140], [200, 170]], 14, "#c8922a"); p.poly([[70, 30], [230, 30], [210, 170], [165, 215], [135, 215], [90, 170]], "#ffcf4a", 12); p.poly([[138, 215], [162, 215], [168, 280], [132, 280]], "#e0a830", 10); p.poly([[80, 280], [220, 280], [230, 340], [70, 340]], "#6a4028", 12); };
/** a white painted stripe, 64 x 512 (flat on the ground) */
const paintStripe = (p: Pen) => { p.g.fillStyle = "#f8f6ee"; p.g.fillRect(8, 0, 48, 512); p.g.fillStyle = "rgba(200,196,186,0.8)"; for (let y = 10; y < 512; y += 46) p.g.fillRect(10, y, 18, 10); };
/** a hanging name tag, 700 x 220 */
const nameTag = (text: string, fill: string) => (p: Pen) => { p.stroke([[200, 0], [350, 60], [500, 0]], 8); p.poly([[30, 60], [670, 60], [670, 210], [30, 210]], fill, 10); label(p, text, 350, 138, 84, INKC, "sans-serif", 600); };
/** a small TOLEDO sign on a stick (the token that changes hands), 500 x 400 */
const toledoToken = (p: Pen) => { p.stroke([[250, 230], [250, 390]], 18, "#6a4a2e"); p.poly([[30, 40], [470, 40], [470, 240], [30, 240]], "#f4ead0", 12); label(p, "TOLEDO", 250, 142, 100, "#3a2410", "sans-serif", 400); };
/** the consolation rosette, 400 x 520 */
const rosette = (p: Pen) => {
  p.poly([[150, 260], [110, 500], [175, 450], [200, 510], [200, 280]], "#2a5aa8", 8); p.poly([[250, 260], [290, 500], [225, 450], [200, 510], [200, 280]], "#2a5aa8", 8);
  const pts: [number, number][] = []; for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, r = i % 2 ? 175 : 150; pts.push([200 + r * Math.cos(a), 190 + r * Math.sin(a)]); }
  p.poly(pts, "#e8c45a", 10); p.ell(200, 190, 110, 110, "#f4ead0", 8);
  label(p, "CONSOLATION", 200, 170, 34, INKC, "sans-serif", 200); label(p, "PRIZE", 200, 215, 44, INKC, "sans-serif", 180);
};
/** the newspaper, 800 x 640; hl = the headline highlight */
const paper = (hl: boolean) => (p: Pen) => {
  p.poly([[30, 30], [770, 30], [770, 610], [30, 610]], "#f2efe6", 10);
  label(p, "THE DAILY NEWS", 400, 100, 72, INKC, "serif", 680); p.stroke([[60, 150], [740, 150]], 6); p.stroke([[60, 164], [740, 164]], 3);
  if (hl) p.poly([[60, 196], [740, 196], [740, 380], [60, 380]], "#ffe27a", 0);
  label(p, "A LAND OF", 400, 240, 70, INKC, "serif", 660); label(p, "PERPETUAL SNOWS", 400, 330, 70, INKC, "serif", 660);
  for (let i = 0; i < 5; i++) p.poly([[70, 420 + i * 36], [i % 2 ? 640 : 730, 420 + i * 36], [i % 2 ? 640 : 730, 436 + i * 36], [70, 436 + i * 36]], "#6a6a70", 0);
};
/** a heap of ore lumps, 600 x 400: copper (orange, shiny) or iron (dark red-grey) */
const ore = (kind: "copper" | "iron", n = 9) => (p: Pen) => {
  const c = kind === "copper" ? ["#e8803a", "#d8682a", "#f09a52"] : ["#6a5a5a", "#5a4a4c", "#7a6662"];
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / 4), k = i % 4, x = 110 + k * 125 + r * 60 - (r > 1 ? 60 : 0), y = 330 - r * 85, s = 70 - r * 6;
    const pts: [number, number][] = []; for (let j = 0; j < 7; j++) { const a = (j / 7) * Math.PI * 2, rr = s * (0.8 + 0.25 * Math.sin(i * 3.1 + j * 1.9)); pts.push([x + rr * Math.cos(a), y + 0.75 * rr * Math.sin(a)]); }
    p.poly(pts, c[i % 3], 8);
    if (kind === "copper") p.ell(x - s * 0.3, y - s * 0.3, s * 0.18, s * 0.1, "#ffe0b0", 0);
  }
};
/** the balance: beam tilted by k (+ = left pan down), LOSS left, GAIN right; 1000 x 760 */
const balance = (k: number) => (p: Pen) => {
  p.poly([[440, 700], [560, 700], [530, 300], [470, 300]], "#c8a040", 10); p.poly([[360, 700], [640, 700], [640, 740], [360, 740]], "#a8842a", 8);
  const a = 0.32 * k, cx = 500, cy = 250, L = 360, lx = cx - L * Math.cos(a), ly = cy + L * Math.sin(a), rx = cx + L * Math.cos(a), ry = cy - L * Math.sin(a);
  p.stroke([[lx, ly], [rx, ry]], 22, "#8a6420"); p.dot(cx, cy, 26, "#c8a040");
  const pan = (x: number, y: number, txt: string, fill: string) => { p.stroke([[x, y], [x - 90, y + 170]], 5); p.stroke([[x, y], [x + 90, y + 170]], 5); p.ell(x, y + 180, 120, 30, "#c8a040", 9); p.poly([[x - 86, y + 60], [x + 86, y + 60], [x + 86, y + 150], [x - 86, y + 150]], fill, 8); label(p, txt, x, y + 107, 56, INKC, "sans-serif", 160); };
  pan(lx, ly, "LOSS", "#ffd0c8"); pan(rx, ry, "GAIN", "#b8f0b8");
};
/** gold coins, 300 x 200 */
const coins = (k: number) => (p: Pen) => { for (let i = 0; i < 5; i++) { const x = 40 + i * 55 + 10 * Math.sin(k + i), y = 120 - 40 * Math.abs(Math.sin(k * 0.7 + i * 1.3)); p.ell(x, y, 30, 30, "#f4c83a", 7); label(p, "$", x, y + 2, 34, "#8a5a10"); } };
/** a snowflake dot, 64 x 64 */
const flake = (p: Pen) => { p.ell(32, 32, 20, 20, "#ffffff", 4, 0, 360); };

const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const Hl = (x: number, y: number, z: number) => h(HALL, x, y, z);
  const No = (x: number, y: number, z: number) => h(NORTH, x, y, z);
  const ph = (rate: number, k = 0) => Math.floor(t * rate + k) % 2;
  const burst = (key: string, text: string, fill: string, at: V3, t0: number, w = 0.9, px = 110, rot = 0.08) => { if (t >= t0) { const k = pop(t, t0); card(out, key, 500, 400, wordBurst(text, fill, px), at, w * k, 0.8 * w * k, { rot }); } };
  const board = (key: string, t1: string, t2: string, at: V3, t0: number, w = 1.2, fill = "#f4ead0") => { if (t >= t0) { const k = pop(t, t0); card(out, key, 800, 330, sign(t1, t2, fill), at, w * k, 0.41 * w * k); } };
  const icon = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, t0: number, w: number, hh2: number, rot = 0, extra: Partial<FxPlace> = {}) => { if (t >= t0) { const k = pop(t, t0); card(out, key, cw, ch, draw, at, w * k, hh2 * k, { rot, ...extra }); } };
  const dust = (key: string, at: V3, t0: number, life = 0.6, sz = 1) => { const u = (t - t0) / life; if (u >= 0 && u < 1) card(out, `${key}${Math.floor(u * 3)}`, 200, 140, puff(Math.floor(u * 3)), [at[0], at[1] + 0.2 + 0.2 * u, at[2]], (0.6 + 0.5 * u) * sz, (0.42 + 0.35 * u) * sz, { soft: true }); };
  const tag = (key: string, text: string, fill: string, at: V3, t0: number, w = 0.9) => icon(key, 700, 220, nameTag(text, fill), at, t0, w, w * 0.314);
  /** falling snow round the camera (north shots): 46 flakes on a slow drift, wrapping every 3 m */
  const snow = (n = 46) => {
    for (let i = 0; i < n; i++) {
      const u = hh(i, 1), v = hh(i, 2), w2 = hh(i, 3), fall = (t * (0.45 + 0.3 * w2) + v * 3) % 3;
      const x = cam.pos.x + (u - 0.5) * 6, z = cam.pos.z + 1.2 + w2 * 5, y = cam.pos.y + 1.6 - fall + 0.1 * Math.sin(t * 1.3 + i);
      card(out, "flake", 64, 64, flake, [x, y, z], 0.05 + 0.03 * w2, 0.05 + 0.03 * w2, { soft: true });
    }
  };
  const near = (at: V3, up: number, side: number, fwd = 0.08): V3 => {
    const dx = cam.pos.x - at[0], dz = cam.pos.z - at[2], n = Math.hypot(dx, dz) || 1;
    return [at[0] + (dx / n) * fwd + cam.right.x * side, at[1] + up, at[2] + (dz / n) * fwd + cam.right.z * side];
  };
  switch (id) {
    case 1: {
      // the border: Ohio's men (screen left) and Michigan's militia (screen right) face off across the mud
      for (let k = 0; k < 3; k++) P({ i: 10 + k, o: OHIO(k), key: `oh${k}`, at: [0.9 + 0.55 * k, 0.02, 2.6 + 0.7 * (k % 2)], fo: stand(ex(t, [0, "stern"], [ST.T_WAR, k === 1 ? "shock" : "stern"]), k === 0 ? { prop: "point" } : {}) });
      for (let k = 0; k < 3; k++) P({ i: 20 + k, o: MILI(k), key: `mi${k}`, at: [-0.9 - 0.55 * k, 0.02, 2.6 + 0.7 * (k % 2)], fo: stand(ex(t, [0, "stern"], [ST.T_WAR, k === 2 ? "nervous" : "stern"])) });
      break;
    }
    case 2: {
      // the hall: the board with the two old maps, an Ohio man and a Michigan man each pointing at the port
      const n = t >= ST.T_PLACES ? 2 : t >= ST.T_TWO ? 1 : 0, port = t >= ST.T_PORT;
      icon(`map${n}${port}`, 1000, 700, oldMap(n, port), Hl(0, 3.1, 5.8), 5.2, 3.6, 2.52, 0, { yaw: Math.PI });
      const both = t >= ST.T_BOTH;
      P({ i: 30, o: OHIO(1), key: "ohB", at: Hl(1.0, 0.02, 3.0), grab: t >= ST.T_TWO ? [near(Hl(1.0, 0.02, 3.0), both ? 1.62 : 1.5, both ? 0.52 : 0.46)] : undefined, fo: stand(ex(t, [0, "stern"], [ST.T_BOTH, "grin"])) });
      P({ i: 31, o: MICH, key: "miB", at: Hl(-1.0, 0.02, 3.0), grab: t >= ST.T_PLACES ? [near(Hl(-1.0, 0.02, 3.0), both ? 1.72 : 1.5, both ? -0.42 : -0.46)] : undefined, fo: stand(ex(t, [0, "stern"], [ST.T_BOTH, "grin"])) });
      break;
    }
    case 3: {
      // the militia marches up to the strip behind the 23-year-old governor
      const x = marchX(t), marching = t < 14.2;
      for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) {
        const i = r * 3 + k;
        P({ i: 40 + i, o: MILI(i), key: `mm${i}`, at: [x - 0.7 - 0.75 * k - 0.35 * r, 0.02, 2.2 + 0.9 * r], fo: marching ? { mode: "march", phase: (t * 1.6 + 0.5 * (k % 2)) % 1, expr: "stern" } : stand("stern") });
      }
      P({ i: 39, o: GOV, key: "gov", at: [x + 0.4, 0.02, 1.5], fo: stand(ex(t, [0, "proud"], [ST.T_MILITIA, "stern"]), { prop: "point" }) });
      tag("govTag", "GOVERNOR", "#d0e0ff", [x + 0.4, 2.1, 1.4], ST.T_GOV, 0.8);
      if (t >= ST.T_BORDER) { const k = pop(t, ST.T_BORDER); card(out, "edge", 64, 512, paintStripe, [-STRIP, 0.03, 4], 0.12 * k, 14, { flat: true }); }
      break;
    }
    case 4: {
      // Ohio's surveyors paint a new line up the strip; Michigan fires warning shots, then marches them off
      const pk = paintK(t), shot = t >= ST.T_FIRED;
      if (pk > 0) card(out, `line${Math.round(pk * 20)}`, 64, 512, paintStripe, [-1.7, 0.03, 4 * pk / 2], 0.22, Math.max(0.05, 4 * pk), { flat: true });
      const sv: V3 = [-1.45, 0.02, 4 * pk + 0.2], bob = shot ? 0 : 0.04 * Math.sin(t * 7);
      if (t < ST.T_ARREST) card(out, "pole", 120, 900, (p) => { p.stroke([[60, 10], [60, 820]], 16, "#c89a5a"); p.poly([[14, 810], [106, 810], [106, 890], [14, 890]], "#f8f6ee", 10); }, near(sv, 0.55 + bob * 0.3, 0.42 + bob, 0.14), 0.15, 1.1, { rot: 0.1 });
      P({ i: 50, o: OHIO(2), key: "sv0", at: sv, grab: t < ST.T_ARREST ? [near(sv, 0.95 + bob * 0.3, 0.38 + bob)] : [near(sv, 1.75, -0.4), near(sv, 1.75, 0.4)], fo: shot ? stand(ex(t, [0, "shock"], [ST.T_ARREST, "pained"])) : { mode: "stroll", phase: (t * 1.4) % 1, lift: 30, expr: "whistle" } });
      P({ i: 51, o: OHIO(0), key: "sv1", at: [-0.3, 0.02, 3.2], fo: stand(ex(t, [0, "proud"], [ST.T_FIRED, "shock"], [ST.T_ARREST, "sad"]), shot ? {} : { prop: "paperUp" }), grab: t >= ST.T_ARREST ? [near([-0.3, 0.02, 3.2], 1.75, -0.4), near([-0.3, 0.02, 3.2], 1.75, 0.4)] : undefined });
      for (let k = 0; k < 3; k++) P({ i: 52 + k, o: MILI(k), key: `ms${k}`, at: [-2.9 - 0.5 * k, 0.02, 4.2 + 0.6 * k], fo: stand(ex(t, [0, "stern"], [ST.T_FIRED, "grin"], [ST.T_ARREST, "proud"])) });
      for (const [k, t0] of [[0, ST.T_FIRED], [1, ST.T_SHOTS]] as const) {
        if (!k && t < t0 + 0.9) burst(`bang${k}`, "BANG!", "#ffe27a", [-2.0 - 0.5 * k, 2.4 + 0.3 * k, 3.6], t0, 1.0, 120, k ? 0.1 : -0.1);
        dust(`smk${k}`, [-2.8 - 0.5 * k, 1.9, 4.2 + 0.6 * k], t0, 0.9, 1.0);
      }
      break;
    }
    case 5: {
      // evening: the sheriff, Two Stickney... and his brother One
      const stab = t >= ST.T_STAB;
      P({ i: 60, o: SHERIFF, key: "sher", at: [-0.6, 0.02, 3.4], fo: stand(ex(t, [0, "stern"], [ST.T_STAB, "pained"], [ST.T_NAMED, "dazed"]), { tilt: stab ? -0.12 : 0 }) });
      P({ i: 61, o: TWO, key: "two", at: [0.4, 0.02, 3.4], fo: stand(ex(t, [0, "stern"], [ST.T_STAB, "grin"], [ST.T_BRO, "neutral"]), { prop: "point" }) });
      if (stab) { if (t < ST.T_STAB + 0.9) burst("ouch", "OUCH!", "#ff8a6a", [-0.35, 1.35, 3.0], ST.T_STAB, 0.65, 120, -0.1); if (t > ST.T_STAB + 0.4) card(out, `st${ph(6)}`, 300, 200, stars(ph(6)), [-0.6, 1.95, 3.2], 0.5, 0.33); }
      tag("twoTag", "TWO STICKNEY", "#ffe8c0", [0.4, 2.05, 3.3], ST.T_TWO2, 0.85);
      if (t >= ST.T_BRO - 0.3) {
        const k = smooth((t - ST.T_BRO + 0.3) / 0.6);
        P({ i: 62, o: ONE, key: "one", at: [1.9 - 0.75 * k, 0.02, 4.0], fo: k < 1 ? { mode: "stroll", phase: (t * 1.6) % 1, lift: 30, expr: "neutral" } : stand(ex(t, [0, "neutral"], [ST.T_ONE, "grin"])) });
      }
      tag("oneTag", "ONE STICKNEY", "#b8f0b8", [1.15, 2.3, 3.9], ST.T_ONE, 0.85);
      break;
    }
    case 6: {
      // Congress: the speaker at the podium; Toledo slides from Michigan's side to Ohio's; the gavel comes down
      const down = t >= ST.T_TOOHIO;
      P({ i: 70, o: SPEAKER, key: "spk", at: Hl(0, 0.5, 4.5), fo: stand(ex(t, [0, "stern"], [ST.T_STATE, "proud"]), { prop: down ? "gavelDown" : "gavelUp" }) });
      if (t < ST.T_ONLY) board("congress", "CONGRESS", "", Hl(0, 3.35, 4.6), ST.T_CONGRESS, 1.4, "#f4ead0");
      if (t >= ST.T_STATE - 0.2) { const k = pop(t, ST.T_STATE - 0.2); card(out, "statehood", 1000, 420, scroll("STATEHOOD", "...ONLY IF"), Hl(0, 1.55, 3.3), 1.25 * k, 0.53 * k); }
      if (t >= ST.T_ONLY) { const u = smooth((t - ST.T_GAVE) / (ST.T_TOOHIO - ST.T_GAVE)); icon("tok", 500, 400, toledoToken, Hl(-0.75 + 1.5 * u, 2.7 + 0.25 * Math.sin(Math.PI * u), 3.3), ST.T_ONLY, 0.6, 0.48); }
      P({ i: 71, o: MICH, key: "miD", at: Hl(-0.8, 0.02, 2.4), fo: stand(ex(t, [0, "stern"], [ST.T_GAVE, "shock"], [ST.T_TOOHIO + 0.3, "sad"])) });
      P({ i: 72, o: OHIO_D, key: "ohD", at: Hl(0.8, 0.02, 2.4), fo: stand(ex(t, [0, "stern"], [ST.T_GAVE, "grin"], [ST.T_TOOHIO, "laugh"])) });
      if (t < ST.T_TOOHIO + 0.7) burst("bam", "BAM!", "#ffe27a", Hl(0.45, 2.1, 4.0), ST.T_TOOHIO, 0.6, 120, 0.1);
      break;
    }
    case 7: {
      // the north: the Michigan man in the snow with his rosette; the newspaper's verdict
      snow();
      const mn = No(0, 0.02, 2.8), nw = t >= ST.T_PAPER;
      P({ i: 80, o: MICH_N, key: "miN", at: mn, grab: nw ? [near(mn, 1.15, -0.34)] : undefined, fo: stand(ex(t, [0, "nervous"], [ST.T_PEN, "tired"], [ST.T_SNOWS, "sad"])) });
      icon("ros", 400, 520, rosette, No(0.05, 1.05, 2.7), ST.T_PRIZE, 0.36, 0.47);
      board("up", "UPPER PENINSULA", "", No(0, 3.0, 4.0), ST.T_UPPER, 1.8, "#d0e0ff");
      icon(`news${t >= ST.T_SNOWS}`, 800, 640, paper(t >= ST.T_SNOWS), near(mn, 1.32, -0.62, 0.16), ST.T_PAPER, 0.8, 0.64, 0.06);
      break;
    }
    case 8: {
      // the vote: insulted, NO... three months later, YES
      for (let k = 0; k < 4; k++) P({ i: 90 + k, o: k === 1 ? MICH : { ...MICH, jacket: ["#3a4a7a", "#2f4f8a", "#4a5a8a", "#34568f"][k], hat: k % 2 ? "tophat" : "hair", hair: "#5a3a22" }, key: `dl${k}`, at: Hl(-1.02 + 0.68 * k, 0.02, 2.6 + 0.3 * (k % 2)), grab: t >= ST.T_YES || (t >= ST.T_NO && t < ST.T_THREE) ? [near(Hl(-1.02 + 0.68 * k, 0.02, 2.6 + 0.3 * (k % 2)), 1.95 + 0.06 * Math.sin(t * 9 + k), 0.24)] : undefined, fo: stand(ex(t, [0, "stern"], [ST.T_INSULT, k === 1 ? "shock" : "stern"], [ST.T_THREE, "tired"], [ST.T_YES, k === 1 ? "sad" : "relief"])) });
      if (t >= ST.T_NO && t < ST.T_THREE) { const k = pop(t, ST.T_NO); card(out, "no", 900, 300, stampMark("NO!"), Hl(0, 2.6, 3.4), 1.3 * k, 0.43 * k, { rot: -0.1 }); }
      if (t < ST.T_YES) board("3mo", "3 MONTHS LATER...", "", Hl(0, 3.2, 3.6), ST.T_THREE, 1.6, "#f4ead0");
      if (t >= ST.T_YES) { const k = pop(t, ST.T_YES); card(out, "yes", 900, 300, stampMark("YES", "#2a8a3a"), Hl(0, 2.6, 3.4), 1.3 * k, 0.43 * k, { rot: 0.08 }); }
      break;
    }
    case 9: {
      // the twist: copper and iron under the snow
      snow(30);
      P({ i: 100, o: MINER, key: "miner", at: No(0.7, 0.02, 4.8), fo: stand(ex(t, [0, "stern"], [ST.T_COPPER, "grin"], [ST.T_LED, "laugh"]), { prop: ["pick", (t * 1.6) % 1] }) });
      P({ i: 101, o: MICH_N, key: "miN", at: No(-0.7, 0.02, 4.0), fo: stand(ex(t, [0, "sad"], [ST.T_COPPER, "shock"], [ST.T_FORTY, "grin"], [ST.T_LED, "laugh"])) });
      icon("cu", 600, 400, ore("copper"), No(-0.2, 0.42, 5.8), ST.T_COPPER, 1.3, 0.87);
      icon("fe", 600, 400, ore("iron", 6), No(1.3, 0.32, 6.2), ST.T_IRON, 1.0, 0.67);
      board("no1", "#1 IN AMERICA", "", No(0, 2.35, 5.6), ST.T_LED, 1.6, "#ffe8c0");
      break;
    }
    case 10: {
      // night: the Michigan man hugs his little Toledo while the big prize glows behind him
      P({ i: 110, o: MICH, key: "miH", at: Hl(0, 0.02, 2.6), grab: [near(Hl(0, 0.02, 2.6), 0.98, -0.2, 0.2), near(Hl(0, 0.02, 2.6), 0.98, 0.2, 0.2)], fo: stand(ex(t, [0, "teary"], [ST.T_HARD, "cry"])) });
      card(out, "tokH", 500, 400, toledoToken, Hl(0, 1.0, 2.45), 0.42, 0.34);
      icon("bigP", 800, 330, sign("UPPER PENINSULA", "COPPER + IRON", "#ffe8c0"), Hl(0, 3.0, 4.4), 51.3, 1.7, 0.7);
      break;
    }
    case 11: {
      // loss aversion: the balance drops on the LOSS side
      const tilt = t < ST.T_HURTS ? 0 : smooth((t - ST.T_HURTS) / 0.5) - 0.15 * Math.sin((t - ST.T_HURTS) * 8) * Math.exp(-(t - ST.T_HURTS) * 3);
      card(out, `bal${Math.round(tilt * 30)}`, 1000, 760, balance(tilt), Hl(-0.3, 1.05, 3.0), 1.7, 1.29);
      if (t >= ST.T_LOSS - 0.2) { const k = pop(t, ST.T_LOSS - 0.2); card(out, "la", 1000, 420, scroll("LOSS", "AVERSION"), Hl(0, 2.55, 3.1), 1.7 * k, 0.71 * k); }
      P({ i: 111, o: MICH, key: "miL", at: Hl(0.8, 0.02, 2.6), fo: stand(ex(t, [0, "sad"], [ST.T_HURTS, "pained"])) });
      break;
    }
    case 12: {
      // Ohio won the war (a little trophy); Michigan won the lottery (a mountain of copper)
      snow(20);
      icon("cuBig", 600, 400, ore("copper", 12), No(0, 0.62, 5.0), 0, 2.2, 1.47);
      P({ i: 120, o: MICH_N, key: "miW", at: No(-0.1, 0.9, 5.0), fo: stand(ex(t, [0, "smile"], [ST.T_MICHW, "grin"], [ST.T_LOTTERY, "laugh"])) });
      const ow = No(0.68, 0.02, 3.6);
      P({ i: 121, o: OHIO_D, key: "ohW", at: ow, grab: [near(ow, 0.98, -0.12, 0.2), near(ow, 0.98, 0.12, 0.2)], fo: stand(ex(t, [0, "proud"], [ST.T_MICHW, "neutral"], [ST.T_LOTTERY, "shock"])) });
      card(out, "trophy", 300, 360, trophy, near(ow, 1.08, 0, 0.14), 0.32, 0.38);
      burst("jack", "JACKPOT!", "#ffe27a", No(-0.7, 2.2, 4.6), ST.T_LOTTERY, 1.0, 100, -0.08);
      if (t >= ST.T_LOTTERY) for (let k = 0; k < 3; k++) card(out, `coin${k}${ph(8, k)}`, 300, 200, coins(ph(8, k) + k), No([-0.95, 0.75, -1.15][k], 1.5 + 0.35 * k + 0.4 * ((t * 1.5 + k * 0.3) % 1), 4.4), 0.45, 0.3);
      break;
    }
  }
  void bodySide; void CARD_K; void fxBurst; void fxStars; void lerp; void clamp01; void calendar; void bubble;
  return out;
};
export { FPS };
trousers();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
