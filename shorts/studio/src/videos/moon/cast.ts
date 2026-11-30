// "The Great Moon Hoax" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade(); standing
// ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, SHOTS, V3, clamp01, smooth, lerp, h, OFFICE, CAPE, MOONSET, STREET_W, NEWSBOY, SUN_DOOR_X, PRINTER_X, HERSCHEL_AT, yaleX,
  T_BAT, T_BELIEVED, T_SUN, T_PENNY, T_READERS, T_FAST, T_PRINTED, T_REPORT, T_HERSCHEL, T_TELESCOPE, T_AFRICA, T_FORESTS, T_UNICORNS,
  T_BEAVERS, T_TWO, T_KEPT, T_DAY4, T_BATWINGS, T_FLYING, T_CHATTING, T_GOSSIP, T_LOVED, T_BIGGEST, T_YALE, T_ORIGINAL,
  T_OFFICE1, T_PRINTER1, T_PRINTER2, T_OFFICE2, T_TWIST, T_NOIDEA, T_STARS, T_YEARS, T_PESTERED, T_RIDIC, T_BIAS,
  T_FAMOUS, T_WILD, T_STOP, T_LOCKE, T_REPORTER, T_NOT, T_BATPEOPLE, T_WAITING,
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
const BOY: Outfit = { jacket: "#c8642a", pants: "#3b4a6a", boots: "#3a2a20", hat: "cap", cap: "#3a4a6a", skin: SK[0], build: "kid" };
const EDITOR: Outfit = { jacket: "#3a3a48", pants: "#2a2a32", boots: "#1f1a20", hat: "hair", hair: "#5a3a22", skin: SK[1], buttons: "#d8b04a" };
const HERSCHEL: Outfit = { jacket: "#2a3a5a", pants: "#2a2a32", boots: "#1f1a20", hat: "hair", hair: "#d8d0c8", skin: SK[0], buttons: "#d8b04a" };
const YALE: Outfit[] = [
  { jacket: "#1e1e28", pants: "#2a2a32", boots: "#121014", hat: "tophat", skin: SK[0], moustache: "#8a8078", build: "stout" },
  { jacket: "#2a2236", pants: "#2a2a32", boots: "#121014", hat: "tophat", skin: SK[2], moustache: "#4a3020" },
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
/** a broadsheet front page, 600 x 800: masthead, headline, a moon-and-bat woodcut */
const paper = (head1: string, head2: string) => (p: Pen) => {
  p.poly([[30, 20], [570, 20], [580, 780], [20, 780]], "#f4ecd6", 12);
  label(p, "THE SUN", 300, 85, 76, INKC, "serif"); p.stroke([[50, 130], [550, 130]], 6); p.stroke([[50, 145], [550, 145]], 3);
  label(p, head1, 300, 215, 64, "#8a1a1a", "serif"); label(p, head2, 300, 290, 56, "#8a1a1a", "serif");
  p.ell(300, 470, 120, 120, "#e8d8a0", 8);
  for (const [x, y, s] of [[250, 440, 1], [350, 500, 0.8]] as const) { p.poly([[x - 50 * s, y], [x - 20 * s, y - 20 * s], [x, y - 5 * s], [x + 20 * s, y - 20 * s], [x + 50 * s, y], [x, y + 15 * s]], "#3a2a3a", 4); }
  for (let i = 0; i < 6; i++) p.stroke([[60, 620 + i * 24], [540 - (i % 2) * 60, 620 + i * 24]], 5);
};
/** a bat person, front view 500 x 400: furry brown body, face, wings up/down (k) */
const manbat = (k: number, mood: "fly" | "chat" | "gossip" = "fly") => (p: Pen) => {
  const up = k % 2 === 0, wy = up ? -90 : 40;
  for (const s of [-1, 1]) p.poly([[250 + s * 40, 180], [250 + s * 230, 150 + wy], [250 + s * 200, 200 + wy * 0.5], [250 + s * 160, 190 + wy * 0.3], [250 + s * 120, 230], [250 + s * 50, 230]], "#6a4a6a", 8);
  p.ell(250, 240, 60, 90, "#9a6a40", 9); p.ell(250, 130, 58, 54, "#b88a5a", 9);
  for (const s of [-1, 1]) p.poly([[250 + s * 30, 90], [250 + s * 54, 50], [250 + s * 58, 100]], "#b88a5a", 6);
  p.ell(230, 125, 10, 13, "#fff", 4); p.ell(270, 125, 10, 13, "#fff", 4); p.dot(232, 128, 5); p.dot(272, 128, 5);
  if (mood === "fly") p.stroke([[235, 155], [250, 162], [265, 155]], 5);
  else if (mood === "chat") p.ell(250, 158, 12, 9, "#3a1a1a", 4);
  else { p.stroke([[235, 158], [265, 152]], 5); p.ell(220, 160, 16, 10, "#b88a5a", 4); }
  for (const s of [-1, 1]) p.stroke([[250 + s * 22, 325], [250 + s * 30, 370]], 9);
};
/** a moon unicorn (a little blue goat with one horn), side view facing right, 500 x 400 */
const unicorn = (k: number) => (p: Pen) => {
  const d = k % 2 ? 10 : -10;
  for (const [x, s] of [[170, 1], [210, -1], [320, -1], [360, 1]] as const) p.poly([[x - 10, 220], [x + 10, 220], [x + 10 + s * d, 340], [x - 10 + s * d, 340]], "#7ab0e8", 7);
  p.ell(265, 200, 120, 55, "#8ac0f0", 9);
  p.poly([[350, 180], [400, 110], [440, 120], [450, 170], [390, 210]], "#8ac0f0", 9);
  p.poly([[408, 112], [420, 40], [430, 116]], "#ffe27a", 6);
  p.dot(420, 140, 7); p.stroke([[150, 190], [120, 230]], 10);
  p.poly([[440, 168], [452, 196], [430, 190]], "#e8e0f0", 4);
};
/** a beaver walking on two legs, front view 400 x 500, carrying a stick; k = step */
const beaver = (k: number) => (p: Pen) => {
  const st = k % 2 ? 12 : -12;
  p.ell(200, 470, 90, 26, "#4a3020", 7); // tail behind
  p.poly([[170, 380], [190, 380], [190 + st, 470], [165 + st, 470]], "#6a4428", 7); p.poly([[210, 380], [230, 380], [235 - st, 470], [210 - st, 470]], "#6a4428", 7);
  p.ell(200, 300, 85, 105, "#8a5a32", 9); p.ell(200, 320, 50, 70, "#c89a6a", 0);
  p.ell(200, 160, 75, 68, "#8a5a32", 9);
  for (const s of [-1, 1]) p.ell(200 + s * 58, 110, 16, 14, "#6a4428", 6);
  p.dot(176, 150, 8); p.dot(224, 150, 8); p.ell(200, 180, 16, 11, "#3a2a20", 4);
  p.poly([[188, 196], [212, 196], [210, 222], [190, 222]], "#fff8e0", 5); p.stroke([[200, 196], [200, 222]], 3);
  p.stroke([[120, 280], [80, 330]], 14); p.stroke([[280, 280], [320, 240]], 14);
  p.poly([[300, 180], [312, 176], [350, 330], [338, 334]], "#a8743a", 5);
};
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
  const Of = (x: number, y: number, z: number) => h(OFFICE, x, y, z);
  const Ca = (x: number, y: number, z: number) => h(CAPE, x, y, z);
  const Mo = (x: number, y: number, z: number) => h(MOONSET, x, y, z);
  const ph = (rate: number, k = 0) => Math.floor(t * rate + k) % 2;
  /** a creature card standing on the ground, yaw-facing the camera */
  const critter = (key: string, draw: (p: Pen) => void, cw: number, ch: number, at: V3, w: number, hh: number, extra: Partial<FxPlace> = {}) => {
    card(out, key, cw, ch, draw, [at[0], at[1] + hh / 2, at[2]], w, hh, { yaw: Math.atan2(cam.pos.x - at[0], cam.pos.z - at[2]), ...extra });
    blob(out, at[0], at[1], at[2], w / 1.2);
  };
  const paperAt = (at: V3, sc: number, k = 1, extra: Partial<FxPlace> = {}) => card(out, "paper", 600, 800, paper("BAT PEOPLE", "ON THE MOON!"), at, 0.6 * sc * k, 0.8 * sc * k, extra);
  const crowd = (n: number, x0: number, z0: number, expr: Expr, i0: number) => { for (let k = 0; k < n; k++) P({ i: i0 + k, o: FOLK[k % 6], key: `folk${k % 6}`, at: [x0 - 0.7 * (k % 2), 0, z0 + 1.1 * (k - (n - 1) / 2)], fo: stand(expr) }); };
  switch (id) {
    case 1: {
      const shout = t > 1.0;
      P({ i: 1, o: BOY, key: "boy", at: NEWSBOY, fo: stand(ex(t, [0, "grin"], [T_BAT, "shock"], [T_BELIEVED, "grin"]), { prop: shout ? "point" : null }) });
      if (t >= T_BAT - 0.1) { const k = pop(t, T_BAT - 0.1); paperAt([NEWSBOY[0] + 0.3, 1.5, NEWSBOY[2] + 0.62], 0.9, k); }
      crowd(4, NEWSBOY[0] - 1.8, NEWSBOY[2] + 0.2, t >= T_BELIEVED - 0.1 ? "shock" : "neutral", 10);
      if (t >= T_BELIEVED) { const k = pop(t, T_BELIEVED); card(out, "gasp", 500, 400, wordBurst("GASP!", "#ffe27a", 110), [NEWSBOY[0] - 1.8, 2.7, NEWSBOY[2] + 1.0], 0.8 * k, 0.64 * k, { rot: 0.08 }); }
      break;
    }
    case 2: {
      P({ i: 20, o: EDITOR, key: "editor", at: Of(0, 0, 3.3), fo: stand(ex(t, [0, "nervous"], [T_READERS, "sad"], [T_FAST, "shock"])) });
      if (t >= T_PENNY - 0.1) { const k = pop(t, T_PENNY - 0.1); card(out, "cent", 500, 400, wordBurst("1 CENT", "#f4d27a", 100), Of(1.2, 2.5, 2.6), 0.9 * k, 0.72 * k, { rot: -0.08 }); }
      if (t >= T_READERS) { const k = pop(t, T_READERS); card(out, "readers", 800, 330, sign("READERS?", "ANYONE?"), Of(-1.2, 2.4, 2.6), 1.1 * k, 0.45 * k); }
      if (t >= T_FAST) { const k = pop(t, T_FAST); card(out, "fast", 500, 400, wordBurst("FAST!", "#ff8a6a", 130), Of(0.0, 2.1, 2.0), 0.7 * k, 0.56 * k, { rot: 0.1 }); }
      void T_SUN;
      break;
    }
    case 3: case 6: {
      const sheets = id === 3 ? (t > T_PRINTED ? 5 : 0) : 7;
      for (let k = 0; k < sheets; k++) { const u = ((t - (id === 3 ? T_PRINTED : 22.6)) * 0.8 + k / sheets) % 1; card(out, `pg${k % 2}`, 600, 800, paper(k % 2 ? "LIFE ON" : "GREAT", k % 2 ? "THE MOON" : "DISCOVERIES"), Of(-3.0 + 2.6 * u, 1.3 + 2.2 * Math.sin(u * Math.PI), 2.0 - 0.6 * u), 0.45, 0.6, { rot: 0.6 * Math.sin(u * 9 + k) }); }
      P({ i: 21, o: EDITOR, key: "editor", at: Of(-1.3, 0, 2.2), fo: stand(id === 6 ? "laugh" : ex(t, [0, "grin"], [T_HERSCHEL, "proud"])) });
      if (id === 3) {
        if (t >= T_REPORT) { const k = pop(t, T_REPORT); card(out, "report", 800, 330, sign("GREAT DISCOVERIES", "BY SIR JOHN HERSCHEL"), Of(-1.0, 3.0, 3.3), 1.3 * k, 0.54 * k); }
        if (t >= T_HERSCHEL - 0.1) { const k = pop(t, T_HERSCHEL - 0.1); card(out, "famous", 500, 400, wordBurst("FAMOUS!", "#ffe27a", 100), Of(-0.4, 2.4, 2.0), 0.8 * k, 0.64 * k, { rot: 0.08 }); }
      } else if (t >= T_KEPT - 0.1) { const k = pop(t, T_KEPT - 0.1); card(out, "part", 500, 400, wordBurst("PART 4!", "#ffb08a", 110), Of(-1.6, 2.0, 2.0), 0.8 * k, 0.64 * k, { rot: -0.08 }); }
      break;
    }
    case 4: {
      P({ i: 30, o: HERSCHEL, key: "herschel", at: Ca(1.4, 0, 2.2), fo: stand("proud"), scale: 1.0 });
      if (t >= T_TELESCOPE - 0.1) { const k = pop(t, T_TELESCOPE - 0.1); card(out, "giant", 500, 400, wordBurst("GIANT!", "#ffe27a", 120), Ca(-1.4, 3.4, 4.0), 1.2 * k, 0.96 * k, { rot: 0.08 }); }
      if (t >= T_AFRICA) { const k = pop(t, T_AFRICA); card(out, "cape", 800, 330, sign("CAPE OF GOOD HOPE", "SOUTH AFRICA"), Ca(2.4, 2.6, 1.2), 1.5 * k, 0.62 * k); }
      break;
    }
    case 5: {
      if (t >= T_FORESTS - 0.1) { const k = pop(t, T_FORESTS - 0.1); card(out, "forests", 800, 330, sign("MOON FORESTS", "(REPORTEDLY)", "#e8f4d8"), Mo(lerp(3.5, -3.0, smooth((t - 18.2) / 4.5)), 3.0, 3.0), 1.6 * k, 0.66 * k); }
      if (t >= T_UNICORNS - 0.2) for (let k = 0; k < 3; k++) { const x = 2.5 - 2.2 * k + 0.9 * (t - T_UNICORNS); critter(`uni${ph(6, k)}`, unicorn(ph(6, k)), 500, 400, Mo(x, 0, 2.0 + 0.8 * k), 1.3, 1.04, { mirror: true } as Partial<FxPlace>); }
      if (t >= T_BEAVERS - 0.2) for (let k = 0; k < 3; k++) { const x = -1.5 - 1.3 * k + 0.7 * (t - T_BEAVERS); critter(`bv${ph(5, k)}`, beaver(ph(5, k)), 400, 500, Mo(x, 0, -0.6 + 0.4 * k), 0.75, 0.94); }
      if (t >= T_TWO - 0.1) { const k = pop(t, T_TWO - 0.1); card(out, "two", 500, 400, wordBurst("TWO LEGS!", "#ffe27a", 86), Mo(-2.6, 2.3, -0.4), 1.0 * k, 0.8 * k, { rot: 0.08 }); }
      break;
    }
    case 7: {
      const mood = (k: number): "fly" | "chat" | "gossip" => (t >= T_GOSSIP - 0.1 && k < 2 ? "gossip" : t >= T_CHATTING - 0.1 && k < 3 ? "chat" : "fly");
      if (t >= T_DAY4 - 0.6) for (let k = 0; k < 5; k++) {
        const a = t * 0.6 + k * 1.3, perch = t >= T_CHATTING - 0.2 && k < 3;
        const at: V3 = perch ? Mo(-1.6 + 1.6 * k, 2.6 + 0.4 * (k % 2), 6.0) : Mo(3 * Math.sin(a) - 1 + k, 4.2 + 0.8 * Math.sin(a * 1.7), 7 + 2 * Math.cos(a));
        card(out, `bat${mood(k)}${perch ? 1 : ph(8, k)}`, 500, 400, manbat(perch ? 1 : ph(8, k), mood(k)), at, 1.3, 1.04);
      }
      if (t >= T_BATWINGS) { const k = pop(t, T_BATWINGS); card(out, "wings", 500, 400, wordBurst("BAT WINGS!", "#ffe27a", 86), Mo(2.2, 4.8, 5.0), 1.4 * k, 1.12 * k, { rot: -0.08 }); }
      if (t >= T_CHATTING) { const k = pop(t, T_CHATTING); card(out, "blah", 500, 400, bubble("BLAH BLAH"), Mo(-1.8, 3.9, 5.8), 1.0 * k, 0.8 * k); }
      if (t >= T_GOSSIP) { const k = pop(t, T_GOSSIP); card(out, "heard", 500, 400, bubble("DID YOU HEAR?!", 44), Mo(0.6, 4.1, 5.8), 1.1 * k, 0.88 * k); }
      void T_FLYING;
      break;
    }
    case 8: {
      P({ i: 40, o: BOY, key: "boy", at: [-1.0, 0, 1.6], fo: stand(ex(t, [0, "grin"], [T_LOVED, "laugh"])) });
      for (let k = 0; k < 6; k++) { const x = -3.5 + 1.1 * k; P({ i: 41 + k, o: FOLK[k % 6], key: `folk${k % 6}`, at: [x, 0, 2.6 + 0.5 * (k % 2)], fo: stand(t > T_LOVED ? "grin" : "smile") }); if (t > T_LOVED + 0.15 * k) card(out, "paper", 600, 800, paper("BAT PEOPLE", "ON THE MOON!"), [x + 0.38, 1.0, 2.4 + 0.5 * (k % 2)], 0.27, 0.36, { rot: 0.1 * (k % 2 ? 1 : -1) }); }
      if (t >= T_LOVED + 0.3) { const k = pop(t, T_LOVED + 0.3); card(out, "sold", 500, 400, wordBurst("SOLD OUT!", "#ffb08a", 96), [0.2, 3.0, 2.4], 1.0 * k, 0.8 * k, { rot: 0.08 }); }
      if (t >= T_BIGGEST) { const k = pop(t, T_BIGGEST); card(out, "biggest", 800, 330, sign("#1 DAILY", "ON THE PLANET"), [-2.4, 3.3, 3.4], 1.5 * k, 0.62 * k); }
      break;
    }
    case 9: {
      const u = clamp01((t - 34.67) / 3.2);
      for (let k = 0; k < 2; k++) P({ i: 50 + k, o: YALE[k], key: `yale${k}`, at: [lerp(0.8, SUN_DOOR_X + 1.2, u) + 0.7 * k, 0, 3.6 + 0.3 * k], fo: u < 1 ? stroll(t, 50 + k, "stern", 1.5) : stand("stern") });
      if (t >= T_YALE) { const k = pop(t, T_YALE); card(out, "yale", 800, 330, sign("YALE", "SCIENTISTS", "#d8e4f8"), [1.2, 3.0, 3.6], 1.2 * k, 0.5 * k); }
      if (t >= T_ORIGINAL) { const k = pop(t, T_ORIGINAL); card(out, "orig", 500, 400, bubble("THE ORIGINAL, PLEASE.", 34), [SUN_DOOR_X + 2.0, 2.8, 3.4], 1.2 * k, 0.96 * k); }
      break;
    }
    case 10: {
      const x = yaleX(t), moving = Math.abs(yaleX(t + 0.05) - x) > 0.01;
      for (let k = 0; k < 2; k++) P({ i: 60 + k, o: YALE[k], key: `yale${k}`, at: [x + 0.7 * k * (x > 0 ? -1 : 1), 0, 4.0 + 0.3 * k], fo: moving ? { mode: "march", phase: q((t * 2.4 + 0.5 * k) % 1, 24), lift: 50, expr: "nervous" } : stand(t > T_OFFICE2 ? "dazed" : "stern") });
      if (t >= T_OFFICE1 && t < T_PRINTER1 + 0.6) { const k = pop(t, T_OFFICE1); card(out, "toPrinter", 500, 400, bubble("ASK THE PRINTER!", 40), [SUN_DOOR_X, 3.4, STREET_W - 0.8], 1.8 * k, 1.44 * k); }
      if (t >= T_PRINTER2 && t < T_OFFICE2 + 0.8) { const k = pop(t, T_PRINTER2); card(out, "toOffice", 500, 400, bubble("ASK THE OFFICE!", 40), [PRINTER_X, 3.4, STREET_W - 0.8], 1.8 * k, 1.44 * k); }
      if (t >= T_OFFICE2 + 0.3) { const k = pop(t, T_OFFICE2 + 0.3); card(out, "dizzy", 500, 500, (p) => fxStars(p, q((t * 2) % 1, 12)), [x, 2.3, 3.8], 0.8 * k, 0.8 * k); }
      break;
    }
    case 11: {
      P({ i: 70, o: HERSCHEL, key: "herschel", at: HERSCHEL_AT, fo: stand(ex(t, [0, "whistle"], [T_STARS - 0.6, "smile_closed"])) });
      if (t >= T_TWIST - 0.1 && t < T_STARS) { const k = pop(t, T_NOIDEA - 0.2); if (k > 0) card(out, "q", 300, 300, question, h(HERSCHEL_AT, 0.55, 2.35, -0.1), 0.5 * k, 0.5 * k); }
      if (t >= T_STARS - 0.2) for (let k = 0; k < 6; k++) { const kk = pop(t, T_STARS - 0.2 + 0.08 * k); card(out, `spk${ph(4, k)}`, 200, 200, sparkle(ph(4, k)), h(CAPE, -6 + 2.4 * k, 10 + 3 * (k % 3), 30), 1.6 * kk, 1.6 * kk); }
      break;
    }
    case 12: {
      P({ i: 71, o: HERSCHEL, key: "herschel", at: HERSCHEL_AT, fo: stand(ex(t, [0, "neutral"], [T_PESTERED, "pained"], [T_RIDIC, "stern"])) });
      const n = t < T_YEARS ? 0 : Math.min(14, Math.floor((t - T_YEARS) * 4));
      for (let k = 0; k < n; k++) { const u = clamp01((t - T_YEARS - k * 0.25) / 0.6); card(out, "letter", 300, 200, letter, h(HERSCHEL_AT, -1.0 + 0.3 * (k % 7), lerp(4.5, 0.15 + 0.06 * Math.floor(k / 3), smooth(u)), 0.6 + 0.15 * (k % 3)), 0.45, 0.3, { rot: 0.3 * Math.sin(k * 2.3) * (1 - u) + 0.2 * Math.sin(k) }); }
      if (t >= T_PESTERED) { const k = pop(t, T_PESTERED); card(out, "pest", 500, 400, wordBurst("PESTERED!", "#ffb08a", 92), h(HERSCHEL_AT, 0.9, 2.6, 0.4), 1.0 * k, 0.8 * k, { rot: -0.08 }); }
      if (t >= T_RIDIC) { const k = pop(t, T_RIDIC); card(out, "ridic", 500, 400, wordBurst("RIDICULOUS!", "#ffe27a", 78), h(HERSCHEL_AT, -0.6, 2.3, 0.2), 1.1 * k, 0.88 * k, { rot: 0.1 }); }
      break;
    }
    case 13: {
      P({ i: 80, o: EDITOR, key: "editor", at: [0, 0, 0], fo: stand(ex(t, [0, "neutral"], [T_BIAS + 0.4, "proud"])) });
      if (t >= T_BIAS - 0.2) { const k = pop(t, T_BIAS - 0.2); card(out, "bias", 1000, 420, scroll("AUTHORITY", "BIAS"), [0, 2.8, 0], 1.6 * k, 0.67 * k); }
      break;
    }
    case 14: {
      card(out, "wild", 600, 800, paper("WILD", "STORY"), [0, 1.6, -1.2], 0.9, 1.2, { yaw: Math.PI / 2 });
      if (t >= T_FAMOUS - 0.1) { const k = t < T_FAMOUS + 0.15 ? 1.6 - 0.6 * smooth((t - T_FAMOUS + 0.1) / 0.25) : 1; card(out, "seal", 400, 400, seal, [0.05, 1.4, -1.05], 0.55 * k, 0.55 * k, { yaw: Math.PI / 2, rot: 0.15 }); }
      for (let k = 0; k < 3; k++) { const nod = t > T_STOP - 0.1; P({ i: 90 + k, o: FOLK[k + 1], key: `folk${k + 1}`, at: [0, 0, 0.4 + 0.75 * k], fo: stand(nod ? "smile_closed" : t > T_WILD ? "shock" : "neutral") }); }
      if (t >= T_STOP) { const k = pop(t, T_STOP); card(out, "nocheck", 800, 330, sign("CHECKING:", "OFF", "#ffd0c0"), [0, 2.9, 1.2], 1.3 * k, 0.54 * k, { yaw: Math.PI / 2 }); }
      break;
    }
    case 15: {
      P({ i: 95, o: EDITOR, key: "editor", at: Of(0, 0, 3.3), fo: stand(ex(t, [0, "grin"], [T_NOT, "whistle"])) });
      if (t >= T_LOCKE - 0.1) { const k = pop(t, T_LOCKE - 0.1); card(out, "locke", 800, 330, sign("RICHARD ADAMS LOCKE", "THE REAL WRITER"), Of(-0.35, 2.85, 3.0), 1.1 * k, 0.45 * k); }
      if (t >= T_REPORTER) { const k = pop(t, T_REPORTER); card(out, "rep", 800, 330, sign("REPORTER", "", "#d8f0d0"), Of(-0.8, 2.25, 2.6), 0.75 * k, 0.31 * k); card(out, "ok", 300, 300, check(true), Of(-1.25, 2.25, 2.5), 0.26 * k, 0.3 * k); }
      if (t >= T_NOT) { const k = pop(t, T_NOT); card(out, "ast", 800, 330, sign("ASTRONOMER", "", "#ffd0c0"), Of(0.55, 2.25, 2.6), 0.75 * k, 0.31 * k); card(out, "no", 300, 300, check(false), Of(1.0, 2.25, 2.5), 0.26 * k, 0.3 * k); }
      break;
    }
    case 16: {
      for (let k = 0; k < 4; k++) P({ i: 100 + k, o: k ? FOLK[k] : BOY, key: k ? `folk${k}` : "boy", at: [-1.2 - 0.3 * (k % 2), 0, -1.3 + 0.9 * k], fo: stand(t > T_WAITING ? "tired" : "neutral") });
      if (t >= T_BATPEOPLE) { const k = pop(t, T_BATPEOPLE); card(out, "bpq", 300, 300, question, [-1.4, 2.6, 1.6], 0.5 * k, 0.5 * k); }
      if (t >= T_WAITING + 0.2) { const k = pop(t, T_WAITING + 0.2); card(out, "waiting", 800, 330, sign("STILL WAITING...", "SINCE 1835"), [-1.6, 2.7, -0.6], 1.5 * k, 0.62 * k); }
      break;
    }
  }
  void bodySide; void CARD_K; void fxBurst; void sit; void shake; void T_STOP; void STREET_W;
  return out;
};
export { FPS };
