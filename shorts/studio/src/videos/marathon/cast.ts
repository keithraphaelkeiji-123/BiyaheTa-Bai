// "The 1904 Olympic Marathon" cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import * as ST from "./story";
import { FPS, SHOTS, V3, clamp01, smooth, lerp, Rd, St, Of, Bo, hicksX, packX, lenX, carX, bostonX, T_RAT, T_WIN, T_DUSTY, T_CARS, T_DEHY, T_ONE, T_32, T_ORCH, T_ATE, T_ROTTEN, T_NAP, T_STILL, T_CHASED, T_DOGS, T_CROSSED, T_CHEER, T_RIDDEN, T_GOLD, T_HICKS, T_STRYCH, T_EGG, T_BRANDY, T_GOING, T_CARRY, T_HOW, T_LOOP, T_NOTHING, T_NOBODY, T_NEVER, T_FOOT } from "./story";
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

export type Kind = "car";
/** a vehicle placement: world position on the ground, yaw (0 = facing +z), optional tilt */
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number };
export type Stage = { places: Place[]; fx: FxPlace[]; cars: CarPlace[] };

// ---------------- our cast (all original) ----------------
const SK = ["#fff1dd", "#f5c9a0", "#ecd0b6", "#c99067"];
/** our lead: Thomas Hicks, white vest, navy shorts, a moustache */
const HICKS: Outfit = { cut: "singlet", jacket: "#f4f0e4", pants: "#2e3e6e", boots: "#3a2a20", hat: "hair", hair: "#4a3020", moustache: "#4a3020", skin: SK[0], bib: "20" } as Outfit;
/** Fred Lorz: cream vest with a red sash, black shorts, black hair */
const LORZ: Outfit = { cut: "singlet", jacket: "#ece6d2", pants: "#1e1e24", boots: "#2a2020", hat: "hair", hair: "#1e1a18", skin: SK[1], bib: "31" } as Outfit;
/** Felix Carvajal: long-sleeved street shirt, cut-off trousers */
const CARV: Outfit = { cut: "shirt", jacket: "#f4e8d0", pants: "#7a5a3a", boots: "#3a2a20", hat: "hair", hair: "#1e1a18", moustache: "#1e1a18", skin: SK[3] };
const LEN: Outfit = { cut: "shirt", jacket: "#d8c890", pants: "#2a2a30", boots: "#2a2020", hat: "hair", hair: "#1a1410", skin: "#7a4e32" };
/** James Sullivan, the organizer: dark suit, black hat, moustache */
const SULL: Outfit = { cut: "coat", jacket: "#2a2a34", pants: "#2a2a34", boots: "#141418", hat: "fedora", cap: "#1e1e22", moustache: "#3a2a20", skin: SK[0], buttons: "#c8a040", build: "stout" };
/** the trainers: a tan jacket and cap, a grey jacket and cap */
const LUCAS: Outfit = { cut: "vest", jacket: "#a8845a", pants: "#4a4a52", boots: "#2a2020", hat: "cap", cap: "#6a5038", moustache: "#6a4a2a", skin: SK[2] };
const MCG: Outfit = { cut: "vest", jacket: "#5a6a7a", pants: "#3a3a46", boots: "#2a2020", hat: "cap", cap: "#3a3a46", skin: SK[1] };
const DRIVER: Outfit = { cut: "coat", jacket: "#b8a47a", pants: "#4a4a52", boots: "#2a2020", hat: "cap", cap: "#3a2a1a", moustache: "#5a3a22", skin: SK[0] };
const STARTER: Outfit = { cut: "coat", jacket: "#2a2a34", pants: "#3a3a46", boots: "#141418", hat: "tophat", cap: "#1e1e22", skin: SK[2], moustache: "#8a8a8a" };
const RUN: Outfit[] = ["#f4f0e4", "#c8323a", "#3a5a9a", "#e8c84a", "#4a8a4a", "#e8e4d0", "#8a3a8a", "#2a2a34"].map((c, k) => ({
  cut: "singlet", jacket: c, pants: ["#2a2a30", "#f4f0e4", "#3a3a46", "#5a3a22"][k % 4], boots: "#2a2020", hat: "hair", hair: ["#3a2a20", "#8a6a3a", "#1e1a18", "#c8a060"][k % 4], skin: SK[k % 4], moustache: k % 3 === 0 ? "#3a2a20" : undefined, bib: ["7", "12", "3", "25", "18", "9", "14", "22"][k] } as Outfit));
const FAN: Outfit[] = [
  { jacket: "#3a4a6a", pants: "#2a2a30", boots: "#2a2020", hat: "fedora", cap: "#e8d088", skin: SK[0], moustache: "#6a4a2a" },
  { jacket: "#8a3a4a", dress: "#8a3a4a", pants: "#3a3a46", boots: "#2a2020", hat: "long", hair: "#6a3a22", skin: SK[1], sash: "#f4f0e6" },
  { jacket: "#e8e0cc", pants: "#4a4a52", boots: "#2a2020", hat: "cap", cap: "#4a4a52", skin: SK[2] },
  { jacket: "#4a6a4a", dress: "#4a6a4a", pants: "#3a3a46", boots: "#2a2020", hat: "long", hair: "#d8b060", skin: SK[0], sash: "#f4f0e6" },
];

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
/** a brown bottle with a white skull-and-crossbones label, 200 x 360 */
const bottle = (p: Pen) => {
  p.poly([[80, 20], [120, 20], [122, 90], [160, 130], [165, 340], [35, 340], [40, 130], [78, 90]], "#6a3a1e", 8);
  p.poly([[74, 8], [126, 8], [126, 34], [74, 34]], "#c8a46a", 6);
  p.poly([[48, 170], [152, 170], [152, 300], [48, 300]], "#f4f0e4", 6);
  p.ell(100, 215, 30, 28, "#241726", 0); p.ell(89, 212, 8, 9, "#f4f0e4", 0); p.ell(111, 212, 8, 9, "#f4f0e4", 0); p.poly([[96, 226], [104, 226], [100, 233]], "#f4f0e4", 0);
  p.stroke([[66, 250], [134, 285]], 12, "#241726"); p.stroke([[134, 250], [66, 285]], 12, "#241726");
  p.stroke([[60, 140], [60, 320]], 8, "#9a6a40");
};
const spoon = (p: Pen) => { p.stroke([[20, 40], [130, 40]], 10, "#b8bec6"); p.ell(160, 40, 34, 20, "#c8ccd4", 6); p.ell(160, 40, 22, 11, "#8a8a72", 0); };
/** a silver loving cup, 300 x 360 */
const trophy = (p: Pen) => {
  p.poly([[60, 40], [240, 40], [220, 180], [170, 230], [130, 230], [80, 180]], "#e8c84a", 8); p.ell(150, 40, 90, 18, "#c8a030", 6);
  p.stroke([[60, 60], [20, 90], [40, 150], [80, 160]], 14, "#d8b040"); p.stroke([[240, 60], [280, 90], [260, 150], [220, 160]], 14, "#d8b040");
  p.poly([[135, 230], [165, 230], [170, 290], [130, 290]], "#d8b040", 6); p.poly([[90, 290], [210, 290], [220, 340], [80, 340]], "#8a5a32", 7);
  p.stroke([[110, 80], [120, 160]], 10, "#fff4c0");
};
/** dust cloud puffs (soft), 300 x 500 */
const dustC = (k: number) => (p: Pen) => { for (let i = 0; i < 6; i++) p.ell(150 + 40 * Math.sin(k + i * 1.3), 430 - i * 70, 70 + i * 9, 55 + i * 8, i % 2 ? "#e0c49a" : "#d2b088", 0); };
const apple = (rot: boolean) => (p: Pen) => { p.ell(60, 66, 46, 44, rot ? "#8a6a2a" : "#c8302a", 6); p.stroke([[60, 24], [66, 6]], 6, "#4a2e1e"); p.ell(80, 14, 14, 7, "#4a8a3a", 4, 0, 360, -20); if (rot) { p.ell(46, 60, 12, 10, "#5a4a1e", 0); p.ell(74, 84, 9, 8, "#5a4a1e", 0); } };
const bitten = (p: Pen) => { apple(false)(p); p.ell(104, 60, 26, 30, "#f4ead0", 0); p.ell(116, 60, 18, 34, null as unknown as string, 0); };
/** green stink swirls over a sick head, 300 x 200 */
const sick = (k: number) => (p: Pen) => { for (let i = 0; i < 3; i++) { const pts: [number, number][] = []; for (let j = 0; j < 14; j++) pts.push([60 + i * 90 + 16 * Math.sin(j * 0.9 + k + i), 190 - j * 12]); p.stroke(pts, 12, "#6aa83a"); } };
const zzz = (k: number) => (p: Pen) => { for (let i = 0; i < 3; i++) { const s = 0.6 + 0.25 * i, x = 40 + i * 70, y = 220 - i * 80 - 8 * Math.sin(k + i); p.g.save(); p.g.translate(x, y); p.g.scale(s, s); p.poly([[0, 0], [80, 0], [80, 16], [24, 70], [84, 70], [84, 88], [-4, 88], [-4, 72], [52, 18], [0, 18]], "#f4f0e4", 6); p.g.restore(); } };
/** a running dog, 400 x 260, two frames */
const dog = (k: number, c: string) => (p: Pen) => {
  const up = k % 2 ? -14 : 8;
  for (const [x, a] of (k % 2 ? [[110, -0.9], [140, -0.6], [270, 0.9], [300, 0.6]] : [[120, 0.4], [150, 0.1], [260, -0.4], [290, -0.1]]) as [number, number][]) p.stroke([[x, 150 + up], [x + 70 * Math.sin(a), 230]], 18, c);
  p.ell(200, 140 + up, 120, 50, c, 8); p.stroke([[85, 130 + up], [40, 80 + up], [20, 70 + up]], 16, c);
  p.ell(320, 100 + up, 52, 42, c, 8); p.poly([[350, 90 + up], [395, 110 + up], [390, 130 + up], [350, 128 + up]], c, 7);
  p.poly([[296, 64 + up], [322, 60 + up], [330, 96 + up], [318, 132 + up], [298, 126 + up], [290, 90 + up]], "#4a2e1e", 7); p.ell(340, 92 + up, 7, 7, "#241726", 0); p.ell(392, 112 + up, 8, 7, "#241726", 0);
  p.poly([[358, 128 + up], [392, 132 + up], [370, 150 + up]], "#c8323a", 5); p.stroke([[366, 124 + up], [384, 126 + up]], 4, "#f4f0e4");
};
const lines = (p: Pen) => { for (let i = 0; i < 4; i++) p.stroke([[20 + 20 * (i % 2), 30 + i * 46], [280 - 30 * (i % 2), 30 + i * 46]], 9, "#f4f0e4"); };
const tape = (p: Pen) => p.poly([[0, 10], [1000, 10], [1000, 40], [0, 40]], "#f8f4ec", 3);
const halfTape = (k: number) => (p: Pen) => { const pts: [number, number][] = []; for (let i = 0; i <= 10; i++) pts.push([20 + i * 46, 30 + 18 * Math.sin(i * 0.9 + k)]); p.stroke(pts, 18, "#f8f4ec"); };
const boater = (p: Pen) => { p.ell(100, 70, 92, 22, "#e8d088", 6); p.poly([[50, 70], [56, 24], [144, 24], [150, 70]], "#e8d088", 6); p.poly([[52, 56], [148, 56], [149, 68], [51, 68]], "#2a2a34", 0); };
const confetti = (k: number) => (p: Pen) => p.poly([[10, 10], [50, 14], [46, 34], [6, 30]], ["#c8323a", "#f4f0e4", "#3a5a9a", "#e8c84a"][k % 4], 3);
const wreath = (p: Pen) => { for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; p.ell(150 + 100 * Math.cos(a), 150 + 100 * Math.sin(a), 30, 16, i % 2 ? "#4a8a3a" : "#5a9a44", 5, 0, 360, (a * 180) / Math.PI + 90); } p.poly([[130, 250], [170, 250], [190, 296], [150, 270], [110, 296]], "#c8323a", 5); };
/** an egg: whole, or cracked with yolk falling */
const egg = (open: boolean) => (p: Pen) => { if (!open) { p.ell(70, 80, 46, 60, "#f8f0e0", 6); return; } p.ell(36, 60, 30, 34, "#f8f0e0", 5, 180, 360); p.ell(104, 60, 30, 34, "#f8f0e0", 5, 180, 360); p.ell(70, 120, 22, 22, "#f4b83a", 5); p.ell(70, 150, 26, 12, "#f8f4ec", 3); };
const flask = (p: Pen) => { p.poly([[40, 60], [160, 60], [170, 260], [30, 260]], "#b8bec6", 8); p.poly([[80, 20], [120, 20], [120, 62], [80, 62]], "#8a8a92", 6); p.poly([[50, 140], [150, 140], [152, 200], [48, 200]], "#8a5a32", 0); };
const pour = (p: Pen) => { p.stroke([[20, 10], [40, 80], [46, 190]], 14, "#c8782a"); };
const spill = (k: number) => (p: Pen) => { for (let i = 0; i < 5; i++) p.ell(30 + i * 30, 30 + 10 * Math.sin(i + k), 10, 14, "#c8782a", 0); };
/** the flash powder pan going off, 300 x 300 */
const flashPan = (k: number) => (p: Pen) => { const pts: [number, number][] = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + k, r = i % 2 ? 60 : 140; pts.push([150 + r * Math.cos(a), 150 + r * Math.sin(a)]); } p.poly(pts, "#fffbe0", 6); p.ell(150, 150, 50, 50, "#ffffff", 0); };
/** a photographer's box camera on a tripod, 300 x 500 */
const boxCam = (p: Pen) => { for (const [x0, x1] of [[150, 60], [150, 240], [150, 160]] as const) p.stroke([[x0, 210], [x1, 490]], 12, "#5a3a22"); p.poly([[70, 90], [230, 90], [230, 220], [70, 220]], "#3a2418", 8); p.ell(150, 155, 40, 40, "#1e1e22", 6); p.ell(150, 155, 20, 20, "#4a6a8a", 0); p.poly([[200, 40], [250, 40], [250, 70], [200, 70]], "#8a8a92", 5); };
/** the rule book: closed (OLYMPIC RULES on the cover) or open (blank pages, with a hole punched right through) */
const book = (open: boolean, hole: boolean) => (p: Pen) => {
  if (!open) { p.poly([[150, 40], [650, 40], [650, 560], [150, 560]], "#6a1e22", 10); p.poly([[180, 70], [620, 70], [620, 530], [180, 530]], null as unknown as string, 5);
    label(p, "OLYMPIC", 400, 220, 74, "#e8c84a", "serif", 400); label(p, "RULES", 400, 320, 96, "#e8c84a", "serif", 400); label(p, "1904", 400, 430, 54, "#e8c84a", "serif", 300); return; }
  p.poly([[20, 40], [780, 40], [780, 560], [20, 560]], "#6a1e22", 10);
  p.poly([[40, 30], [395, 50], [395, 545], [40, 530]], "#fbf6ea", 6); p.poly([[405, 50], [760, 30], [760, 530], [405, 545]], "#fbf6ea", 6);
  p.stroke([[400, 50], [400, 545]], 6, "#c8b890");
  if (!hole) { label(p, "RULES", 218, 110, 60, "#3a2a1a", "serif", 300); for (let i = 0; i < 6; i++) { p.stroke([[80, 190 + i * 55], [355, 194 + i * 55]], 4, "#c8b890"); p.stroke([[445, 134 + i * 62], [720, 130 + i * 62]], 4, "#c8b890"); } }
  if (hole) { const g = p.g; g.save(); g.globalCompositeOperation = "destination-out"; g.beginPath(); g.ellipse(560, 290, 110, 95, 0, 0, 7); g.fill(); g.restore(); p.ell(560, 290, 110, 95, null as unknown as string, 8); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; p.stroke([[560 + 110 * Math.cos(a), 290 + 95 * Math.sin(a)], [560 + 126 * Math.cos(a + 0.1), 290 + 110 * Math.sin(a + 0.1)]], 5); } }
};
const flipPage = (k: number) => (p: Pen) => { const w = 360 * Math.cos(k * Math.PI); p.poly([[400, 50], [400 + w, 40 + 30 * Math.sin(k * Math.PI)], [400 + w, 535], [400, 545]], "#fbf6ea", 6); };
/** a pair of old running shoes hanging by their laces from a nail, 300 x 400 */
const shoes = (p: Pen) => { p.ell(150, 30, 10, 10, "#5a5a62", 4); p.stroke([[150, 30], [90, 170]], 5, "#f4f0e4"); p.stroke([[150, 30], [210, 190]], 5, "#f4f0e4");
  p.poly([[60, 160], [120, 160], [125, 300], [150, 340], [140, 370], [60, 370], [55, 300]], "#5a3a22", 7); p.poly([[180, 180], [240, 180], [245, 320], [270, 360], [260, 390], [180, 390], [175, 320]], "#6a4428", 7); };
const blanket = (p: Pen) => { p.poly([[10, 20], [390, 10], [380, 230], [20, 240]], "#8a3a3a", 7); for (let i = 0; i < 4; i++) p.stroke([[20, 50 + i * 50], [385, 40 + i * 50]], 10, "#c8a05a"); };
const pistolPuff = (k: number) => (p: Pen) => { for (let i = 0; i < 4; i++) p.ell(60 + i * 40 + 6 * k, 90 - 10 * (i % 2), 34 + 8 * i + 6 * k, 30 + 4 * i, "#f4f0e8", 5); };
const tinCup = (p: Pen) => { p.poly([[30, 40], [130, 40], [120, 150], [40, 150]], "#b9c0c8", 7); p.ell(80, 40, 50, 14, "#e8d8a0", 6); p.stroke([[130, 60], [155, 80], [125, 115]], 9, "#9aa0a8"); };
const sweat = (p: Pen) => p.poly([[30, 4], [52, 40], [30, 58], [8, 40]], "#9ad0f4", 5);

const stage0 = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (g: Fig) => put(cam, out, t, g);
  const icon = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, t0: number, w: number, hh2: number, rot = 0, extra: Partial<FxPlace> = {}) => { if (t >= t0) { const k = pop(t, t0); card(out, key, cw, ch, draw, at, w * k, hh2 * k, { rot, ...extra }); } };
  const fl = (n: number) => Math.floor(t * n);
  const hsh = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const walk = (ph = 1.6) => q((t * ph) % 1, 30);
  /** someone running along (dx, dz) at `at`: a side card when seen from the side, a front card running at us otherwise */
  const runner = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr, rate = 2.8, extra: Partial<FrontOpts> = {}) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz);
    if (v.side) out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, {}, { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), stride: 1.5 * v.fs, expr, blink: lidAt(t, i) }, 1));
    else P({ i, o, key, at, fo: { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), lift: 90, expr, ...extra }, blob: false });
    blob(out, x, 0, z, 1);
  };
  const dust = (at: V3, i: number, sz = 1, life = 1.6, soft = true) => { const age = ((t / life + hsh(i, 5)) % 1); card(out, `du${i % 3}`, 300, 500, dustC(i % 3), [at[0] - 2.5 * age * sz, at[1] + 0.6 * age, at[2] + 0.3 * Math.sin(i)], (1.2 + 2.2 * age) * sz, (1.6 + 2.4 * age) * sz, { soft }); };
  const car = (x: number, y: number, z: number, yaw = Math.PI / 2, color = "#b8302a") => out.cars.push({ kind: "car", color, x, y, z, yaw });
  /** sitting in the car: local seat (lx across, lz along) of a car at (cx, cz) facing +x */
  const seat = (c: V3, lx: number, lz: number): V3 => [c[0] + lz, c[1] + 0.58, c[2] - lx];
  const cheerFans = (base: (x: number) => V3, n: number, t0: number) => { for (let k = 0; k < n; k++) { const on = t >= t0 + 0.1 * (k % 4); P({ i: 40 + k, o: FAN[k % 4], key: `fan${k % 4}`, at: base(k), fo: on ? { mode: "dance", phase: walk(1.4 + 0.2 * (k % 3)), expr: k % 2 ? "laugh" : "grin", wave: 1 } : stand("smile") }); } };
  const hats = (c: V3, t0: number, n = 8) => { if (t < t0) return; for (let i = 0; i < n; i++) { const a = t - t0 - 0.12 * (i % 4); if (a < 0) continue; const y = 1.8 + 6 * a - 4.9 * a * a; if (y < 0) continue; card(out, "boat", 200, 100, boater, [c[0] + (hsh(i, 1) - 0.5) * 9, c[1] + y, c[2] + (hsh(i, 2) - 0.5) * 2], 0.36, 0.18, { rot: a * 6 + i }); } };
  const confettiAt = (c: V3, t0: number, n = 40) => { if (t < t0) return; for (let i = 0; i < n; i++) { const a = t - t0, y = 5 - 0.9 * ((a + hsh(i, 3) * 3) % 3) * 1.8; card(out, `cf${i % 4}`, 60, 44, confetti(i), [c[0] + (hsh(i, 1) - 0.5) * 8 + 0.3 * Math.sin(t * 3 + i), c[1] + y, c[2] + (hsh(i, 2) - 0.5) * 4], 0.12, 0.09, { rot: t * 5 + i }); } };

  switch (id) {
    case 1: {
      // the hook: a trainer spoons from a skull bottle into the staggering runner's mouth; a car crawls behind in its dust
      const x = hicksX(t);
      P({ i: 1, o: HICKS, key: "hicks", at: Rd(x, 0, 0.3), fo: { mode: "stroll", phase: walk(0.9), expr: ex<Expr>(t, [0, "tired"], [T_RAT, "pained"], [3.6, "dazed"]), tilt: 0.06 * Math.sin(t * 2.2) } });
      P({ i: 2, o: LUCAS, key: "lucas", at: Rd(x + 0.8, 0, 0.25), fo: { mode: "stroll", phase: walk(0.9), expr: ex<Expr>(t, [0, "stern"], [T_RAT, "grin"]) }, grab: [Rd(x + 0.46, 1.22, -0.12), Rd(x + 0.5 - 0.24 * smooth((t - 1.6) / 1.0), 1.42 - 0.24 * smooth((t - 1.6) / 1.0), -0.05)].slice(0, t < 3.0 ? 2 : 1) });
      P({ i: 3, o: MCG, key: "mcg", at: Rd(x - 0.9, 0, 0.7), fo: { mode: "stroll", phase: walk(0.9), expr: "nervous", prop: "paper" } });
      card(out, "bottle", 200, 360, bottle, Rd(x + 0.42, 1.12 + 0.02 * Math.sin(t * 3), -0.12), 0.27, 0.48, { rot: 0.15 });
      { const u = smooth((t - 1.6) / 1.0); if (t < 3.0) card(out, "spoon", 200, 80, spoon, Rd(x + 0.42 - 0.24 * u, 1.42 - 0.24 * u, -0.05 + 0.1 * u), 0.2, 0.08, { rot: -0.2 + 0.25 * u }); }
      car(Rd(x - 6.5, 0, 1.4)[0], 0, Rd(0, 0, 1.4)[2]); for (let i = 0; i < 4; i++) dust(Rd(x - 8.5, 0.4, 1.4), i, 1.2);
      runner(4, RUN[1], "run1", Rd(x + 9, 0, 1.4), 1, 0, "tired", 2.2);
      break;
    }
    case 2: {
      // the winner: Hicks holds up the cup, eyes spinning; the trainers prop him up; hats fly
      P({ i: 1, o: HICKS, key: "hicks", at: St(0, 0, 1.2), fo: { mode: "dance", phase: 0.25, wave: 1, expr: ex<Expr>(t, [0, "dazed"], [T_WIN, "relief_open"]), tilt: 0.07 * Math.sin(t * 2.6) }, grab: [St(0.17, 2.08, 1.15), St(-0.17, 2.08, 1.15)] });
      card(out, "trophy", 300, 360, trophy, St(0, 2.1, 1.15), 0.4, 0.48, { rot: 0.07 * Math.sin(t * 2.6) });
      P({ i: 2, o: LUCAS, key: "lucas", at: St(-0.7, 0, 1.5), fo: { mode: "stand", expr: "laugh", prop: "point" } });
      P({ i: 3, o: MCG, key: "mcg", at: St(0.95, 0, 1.6), fo: { mode: "dance", phase: walk(1.5), wave: 1, expr: "laugh" } });
      hats(St(0, 0, 4.6), 4.6); confettiAt(St(0, 0, 1.5), 4.4, 30);
      break;
    }
    case 3: {
      // the pack on the dusty road, two cars behind kicking up dust
      const x = packX(t);
      for (let k = 0; k < 9; k++) runner(10 + k, RUN[k % 8], `run${k % 8}`, Rd(x - 1.4 * k - 0.6 * (k % 2), 0, -1.4 + 1.1 * (k % 3)), 1, 0, "tired", 2.8);
      car(Rd(x - 15, 0, 0)[0], 0, Rd(0, 0, 0.9)[2]); car(Rd(x - 21, 0, 0)[0], 0, Rd(0, 0, -0.9)[2], Math.PI / 2, "#2a3a5a");
      for (let i = 0; i < 6; i++) { dust(Rd(x - 17, 0.4, 0.9), i, 1.8); dust(Rd(x - 23, 0.4, -0.9), i + 3, 1.8); }
      for (let i = 0; i < 4; i++) dust(Rd(x - 6, 0.2, 0), i + 6, 1.4);
      break;
    }
    case 4: {
      // low side track: a car roars through the foreground; its dust swallows the runners, who cough
      const x = packX(t), cx = x - 10 + 7 * (t - 11), hit = t > 13.0;
      for (let k = 0; k < 4; k++) runner(10 + k, RUN[k], `run${k}`, Rd(x - 1.3 * k + 0.8, 0, 0.7 + 0.8 * (k % 2)), 1, 0, hit ? (k % 2 ? "pained" : "shock") : "tired", 2.8);
      car(Rd(cx, 0, 0)[0], 0, Rd(0, 0, -1.3)[2]);
      P({ i: 30, o: DRIVER, key: "drv", at: seat(Rd(cx, 0, -1.3), -0.35, 0.05), blob: false, fo: sit("laugh") });
      for (let i = 0; i < 5; i++) dust(Rd(cx - 2.4, 0.2, -1.3), i, 0.9 + 0.2 * (i % 2), 1.0, false);
      if (hit) for (let i = 0; i < 3; i++) { const age = ((t - 13.0) * 0.6 + i * 0.3) % 1; card(out, `du${i % 3}`, 300, 500, dustC(i % 3), Rd(x - 3 + 1.6 * i, 0.3, 1.8), 1.0 + 1.0 * age, 1.3 + 1.0 * age); }
      break;
    }
    case 5: {
      // Sullivan by the road with his clipboard; runners pass behind him
      P({ i: 20, o: SULL, key: "sull", at: Rd(60, 0, -2.4), fo: { mode: "stand", expr: ex<Expr>(t, [0, "neutral"], [T_DEHY - 0.3, "grin"], [18.3, "proud"]), prop: t < T_DEHY ? "paper" : "paperUp", tilt: 0.02 * Math.sin(t * 2) } });
      for (let k = 0; k < 3; k++) runner(10 + k, RUN[k + 2], `run${k + 2}`, Rd(52 + 3.0 * (t - 14.27) - 2.2 * k, 0, 0.8 + 0.6 * (k % 2)), 1, 0, "pained", 2.6);
      for (let k = 0; k < 2; k++) { const age = (t * 0.7 + k * 0.5) % 1; card(out, `sw`, 60, 60, sweat, Rd(52 + 3.0 * (t - 14.27) - 2.2 * k, 1.75 - 0.4 * age, 0.8), 0.06, 0.06, { soft: true }); }
      break;
    }
    case 6: {
      // the water station: a runner gulps from a dipper; then the road ahead is empty and dry
      P({ i: 12, o: RUN[3], key: "run3", at: Rd(99.8, 0, -3.1), fo: { mode: "stand", expr: ex<Expr>(t, [0, "relief"], [T_ONE, "nervous"]), prop: "cup", tilt: -0.05 } });
      if (t > 19.0) for (let k = 0; k < 3; k++) runner(13 + k, RUN[5 + (k % 3)], `run${5 + (k % 3)}`, Rd(108.5 + 1.6 * k + (1.5 - 0.2 * k) * (t - 19.0), 0, 0.9 - 1.0 * k), 1, 0, k % 2 ? "pained" : "tired", 2.0);
      break;
    }
    case 7: {
      // the start: 32 men on the line; the starter's pistol puffs; they surge away
      const go = t >= T_32 - 0.1;
      for (let k = 0; k < 32; k++) { const r = Math.floor(k / 8), c = k % 8, x0 = -14 - 0.9 * r;
        const x = go ? x0 + 3.4 * Math.max(0, t - T_32 + 0.1 - 0.05 * r) : x0;
        if (go) runner(10 + k, RUN[k % 8], `run${k % 8}`, St(x, 0, -2.1 + 0.6 * c), 1, 0, "stern", 3.0);
        else P({ i: 10 + k, o: RUN[k % 8], key: `run${k % 8}`, at: St(x, 0, -2.1 + 0.6 * c), fo: stand("stern") }); }
      P({ i: 5, o: STARTER, key: "starter", at: St(-12.5, 0, -3.7), fo: { mode: "stand", expr: "stern", prop: "phoneUp" } });
      if (t >= T_32 - 0.15) { const a = t - T_32 + 0.15; card(out, `pp${Math.min(2, Math.floor(a * 6))}`, 300, 200, pistolPuff(Math.min(2, Math.floor(a * 6))), St(-12.2, 2.3 + 0.3 * a, -3.7), 0.8 + a, 0.55 + 0.5 * a, { soft: true }); }
      break;
    }
    case 8: {
      // the dropouts: one flat out in the dust, one sitting fanning himself with his hat, one doubled over
      P({ i: 14, o: RUN[6], key: "run6", at: Rd(141.0, 0.22, -1.0), roll: -Math.PI / 2 + 0.08, blob: false, fo: { mode: "fall", expr: "dazed" } });
      P({ i: 15, o: RUN[2], key: "run2", at: Rd(139.1, 0.2, 0.9), roll: Math.PI / 2 - 0.06, blob: false, fo: { mode: "fall", expr: "tired" } });
      P({ i: 16, o: RUN[4], key: "run4", at: Rd(140.0 + 0.5 * (t - 23.4), 0, 1.7), fo: { mode: "stroll", phase: walk(0.8), expr: "pained", tilt: 0.22 + 0.08 * Math.sin(t * 5) } });
      for (let i = 0; i < 2; i++) { const age = (t * 1.2 + i * 0.5) % 1; card(out, "sw", 60, 60, sweat, Rd(140.2 + 0.5 * (t - 23.4) + 0.15 * i, 1.5 - 0.5 * age, 1.6), 0.06, 0.06, { soft: true }); }
      break;
    }
    case 9: {
      // the orchard: Carvajal reaches up, picks an apple, bites it ... it's rotten
      const reach = t >= T_ORCH - 0.4 && t < T_ATE, bite = t >= T_ATE, ill = t >= T_ROTTEN;
      P({ i: 6, o: CARV, key: "carv", at: Rd(169.6, 0, 6.3), fo: { mode: "stand", expr: ex<Expr>(t, [0, "smile"], [T_ORCH, "grin"], [T_ATE, "smile_closed"], [T_ROTTEN, "shock"], [29.1, "pained"]), tilt: ill ? 0.08 * Math.sin(t * 7) : 0 }, grab: reach ? [Rd(169.25, 1.99, 6.25)] : bite ? [Rd(169.36, 1.1, 6.2)] : undefined });
      if (reach) card(out, "apple", 120, 120, apple(false), Rd(169.25, 2.14, 6.1), 0.22, 0.22);
      if (bite) card(out, `ap${ill}`, 120, 120, ill ? apple(true) : bitten, Rd(169.36, 1.25, 6.05), 0.24, 0.24);
      if (ill) icon(`sk${fl(6) % 3}`, 300, 200, sick(fl(6) % 3), Rd(169.6, 2.15, 6.3), T_ROTTEN, 0.5, 0.33);
      break;
    }
    case 10: {
      // the nap under the tree; he wakes with a start and dashes off down the road
      if (t < T_STILL) { P({ i: 6, o: CARV, key: "carv", at: Rd(168.35, 0.42, 6.0), roll: Math.PI / 2 - 0.05 + 0.015 * Math.sin(t * 2.4), blob: false, fo: { mode: "stand", expr: "sleep" } });
        card(out, `z${fl(3) % 3}`, 300, 300, zzz(fl(3) % 3), Rd(169.95, 1.0 + 0.05 * Math.sin(t * 2.4), 6.5), 0.5, 0.5); }
      else if (t < 30.45) { const w = Math.min(1, (t - T_STILL) / 0.2), k = smooth(w); // he springs up: the body swings upright with a small hop
        P({ i: 6, o: CARV, key: "carv", at: Rd(168.35 + 0.65 * k, 0.42 * (1 - k) + 0.3 * Math.sin(w * Math.PI), 6.0 + 0.7 * k), roll: (Math.PI / 2 - 0.05) * (1 - k), blob: k > 0.6, fo: { mode: "stand", expr: "shock" } }); }
      else runner(6, CARV, "carv", Rd(169.0 + 3.0 * smooth((t - 30.45) / 0.5) * (t - 30.45), 0, 6.7 - 1.2 * smooth((t - 30.45) / 0.6)), 1, -0.3, "grin", 3.2);
      break;
    }
    case 11: {
      // Taunyane flat out through the wheat, two dogs right behind him
      const x = lenX(t);
      runner(7, LEN, "len", Rd(x, 0, 9.0), 1, 0, ex<Expr>(t, [0, "nervous"], [T_CHASED, "shock"]), 3.6);
      card(out, "ml", 300, 200, lines, Rd(x - 0.9, 1.1, 9.0), 0.5, 0.33);
      for (let k = 0; k < 2; k++) { const dx = x - 1.15 - 0.95 * k + 0.2 * Math.sin(t * 3 + k), bob = Math.abs(Math.sin(t * 9 + k)) * 0.15;
        card(out, `dog${k}${fl(9) % 2}`, 400, 260, dog(fl(9) + k, k ? "#c89058" : "#8a5a38"), Rd(dx + 0.25, 0.5 + bob, 8.3 - 0.3 * k), -1.3, 0.85); }
      for (let i = 0; i < 4; i++) dust(Rd(x - 1.5, 0.15, 9.0), i, 0.5, 0.8);
      break;
    }
    case 12: {
      // the stadium: Lorz runs in fresh, breaks the tape, raises his arms; the crowd roars
      const x = Math.min(1.9, -8 + 3.0 * (t - 35.0)), done = x >= 1.9;
      if (!done) runner(8, LORZ, "lorz", St(x, 0, 0.2), 1, 0, ex<Expr>(t, [0, "smile"], [T_CROSSED, "grin"]), 2.6);
      else P({ i: 8, o: LORZ, key: "lorz", at: St(x, 0, 0.2), fo: { mode: "dance", phase: 0.25, wave: 1, expr: "laugh" } });
      if (x < 0) card(out, "tape", 1000, 50, tape, St(0, 1.15, 0), 5.5, 0.06, { yaw: Math.PI / 2 });
      if (done) { const ph2 = fl(8) % 4; card(out, `ct${ph2}`, 1200, 220, (p) => { const E = (sd: number): [number, number][] => Array.from({ length: 9 }, (_, i): [number, number] => [600 + sd * (120 + i * 56), 70 + i * 9 + (4 + 2.6 * i) * Math.sin(i * 1.1 + ph2 * 1.57 + (sd > 0 ? 0 : 1))]); const M: [number, number][] = [...E(-1).reverse(), [540, 66], [600, 72], [660, 66], ...E(1)]; p.stroke(M, 42, INKC); p.stroke(M, 24, "#f8f4ec"); }, St(x - 0.16, 0.86, 0.02), 2.3, 0.42); }
      cheerFans((k) => St(-1.5 + 1.4 * k, 0, 3.8 + 0.25 * (k % 2)), 5, T_CROSSED);
      hats(St(0, 0, 5), T_CHEER, 10); confettiAt(St(0, 0, 0.5), T_CHEER, 40);
      break;
    }
    case 13: {
      // flashback: Lorz lounging in the car, waving at the runners he passes
      const c = Rd(carX(t), 0, 0);
      car(c[0], 0, c[2]);
      P({ i: 8, o: LORZ, key: "lorz", at: [seat(c, 0.35, -0.5)[0], 0.78, seat(c, 0.35, -0.5)[2]], blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "smile_closed"], [T_RIDDEN, "grin"]), prop: t > 41.3 ? "point" : null } });
      P({ i: 30, o: DRIVER, key: "drv", at: [seat(c, -0.2, 0.2)[0], 0.72, seat(c, -0.2, 0.2)[2]], blob: false, fo: sit("smile"), grab: [[c[0] + 0.55, 1.36, c[2] + 0.3]] });
      for (let k = 0; k < 3; k++) runner(10 + k, RUN[k + 4], `run${k + 4}`, Rd(296 + 7 * k + 3 * (t - 40.5), 0, 1.6), 1, 0, k === 1 ? "shock" : "tired", 2.6);
      for (let i = 0; i < 6; i++) dust(Rd(carX(t) - 2.2, 0.3, 0.2 * (i % 3)), i, 1.6, 1.0);
      break;
    }
    case 14: {
      // the official points; Lorz shrugs and hands back the wreath; then Hicks staggers in
      P({ i: 20, o: SULL, key: "sull", at: St(1.02, 0, 0.6), fo: { mode: "stand", expr: "stern", prop: "point" } });
      P({ i: 8, o: LORZ, key: "lorz", at: St(-0.05, 0, 0.8), fo: { mode: "stand", expr: ex<Expr>(t, [0, "nervous"], [T_GOLD, "sad"]), tilt: -0.06 }, grab: t < T_GOLD ? [St(-0.27, 1.74, 0.75)] : undefined });
      if (t < T_GOLD) card(out, "wreath", 300, 300, wreath, St(-0.27, 1.9, 0.75), 0.36, 0.36);
      else { const u = clamp01((t - T_GOLD) / 0.7); if (u < 1) card(out, "wreath", 300, 300, wreath, St(-0.27 - 2.6 * u, 1.9 + 0.4 * Math.sin(u * Math.PI) - 1.2 * u * u, 0.75 + 0.3 * u), 0.36, 0.36, { rot: u * 5 }); }
      { const x = -3.3 + 0.55 * (t - 44.4);
        P({ i: 1, o: HICKS, key: "hicks", at: St(x, 0, 1.4), fo: { mode: "stroll", phase: walk(0.8), expr: t >= T_HICKS ? "relief_open" : "dazed", tilt: 0.08 * Math.sin(t * 2) } }); }
      break;
    }
    case 15: {
      // the dose: Lucas holds the cup, McGrath cracks an egg in, then pours brandy; the skull bottle; Hicks goes glassy
      const x = hicksX(t);
      P({ i: 1, o: HICKS, key: "hicks", at: Rd(x, 0, 0.3), fo: { mode: "stroll", phase: walk(0.8), expr: ex<Expr>(t, [0, "tired"], [T_STRYCH, "pained"], [T_GOING, "dazed"]), tilt: 0.06 * Math.sin(t * 2) } });
      P({ i: 2, o: LUCAS, key: "lucas", at: Rd(x + 0.85, 0, -0.5), fo: { mode: "stroll", phase: walk(0.8), expr: ex<Expr>(t, [0, "stern"], [T_EGG, "grin"]) }, grab: [Rd(x + 0.5, 1.06, -0.52), ...(t >= T_BRANDY - 0.3 ? [Rd(x + 0.36, 1.52, -0.54)] : t >= T_EGG - 0.5 ? [Rd(x + 0.47, 1.36, -0.52)] : t >= T_STRYCH - 0.2 ? [Rd(x + 0.5, 1.42, -0.54)] : [])] });
      card(out, "tincup", 160, 160, tinCup, Rd(x + 0.4, 1.06, -0.52), 0.24, 0.24);
      P({ i: 3, o: MCG, key: "mcg", at: Rd(x + 0.2, 0, 0.9), fo: { mode: "stroll", phase: walk(0.8), expr: "nervous", prop: "paper" } });
      if (t >= T_STRYCH - 0.2 && t < T_EGG) card(out, "bottle", 200, 360, bottle, Rd(x + 0.46, 1.36, -0.54), 0.22, 0.4, { rot: 2.4 });
      if (t >= T_EGG - 0.5 && t < T_BRANDY) { const u = clamp01((t - T_EGG + 0.1) / 0.4); card(out, `egg${u > 0}`, 140, 180, egg(u > 0), Rd(x + 0.4, 1.34 - 0.03 * u, -0.52), 0.2, 0.26); }
      if (t >= T_BRANDY - 0.3) { card(out, "flask", 200, 280, flask, Rd(x + 0.32, 1.5, -0.54), 0.2, 0.28, { rot: 2.2 }); if (t >= T_BRANDY) card(out, "pour", 60, 200, pour, Rd(x + 0.4, 1.24, -0.53), 0.05, 0.2); }
      break;
    }
    case 16: {
      // the big finish: the trainers carry Hicks over the line, his feet barely touching; flash pans go off; hats fly
      const x = -4 + 1.9 * (t - 52);
      P({ i: 1, o: HICKS, key: "hicks", at: St(x, 0.12 + 0.04 * Math.sin(t * 6), 0.4), blob: false, fo: { mode: "fall", expr: "dazed", tilt: 0.05 * Math.sin(t * 3) } });
      blob(out, x, 0, 0.4, 1);
      P({ i: 2, o: LUCAS, key: "lucas", at: St(x - 0.75, 0, 0.35), fo: { mode: "stroll", phase: walk(1.4), expr: "stern" } });
      P({ i: 3, o: MCG, key: "mcg", at: St(x + 0.78, 0, 0.5), fo: { mode: "stroll", phase: walk(1.4), expr: ex<Expr>(t, [0, "nervous"], [T_CARRY, "grin"]) } });
      for (const [px, pz, tf] of [[-1.6, 3.2, 52.9], [1.9, 3.3, 53.85]] as const) {
        P({ i: 50 + Math.round(px), o: FAN[2], key: "photog", at: St(px - 0.4, 0, pz - 0.3), fo: stand("smile") });
        card(out, "boxcam", 300, 500, boxCam, St(px, 0.75, pz), 0.5, 0.83);
        const a = t - tf; if (a >= 0 && a < 0.5) card(out, `fp${fl(15) % 2}`, 300, 300, flashPan(fl(15) % 2), St(px + 0.1, 1.9, pz), 1.4 * (1 - a), 1.4 * (1 - a));
      }
      cheerFans((k) => St(-3 + 1.5 * k, 0, 3.9 + 0.25 * (k % 2)), 6, 52.3);
      hats(St(0, 0, 5), 53.6, 12); confettiAt(St(0, 0, 0.5), 53.2, 60);
      break;
    }
    case 17: {
      // night: Sullivan holds up the rule book; it opens on a hole punched clean through
      const open = t >= T_LOOP - 0.1;
      P({ i: 20, o: SULL, key: "sull", at: Of(0.15, 0.42, 4.35), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "neutral"], [T_HOW, "nervous"], [T_LOOP, "shock"]), prop: null } });
      card(out, `book${open}`, 800, 600, book(open, true), Of(-0.4, 1.02, 3.45), 0.56 * (open && t < T_LOOP + 0.25 ? pop(t, T_LOOP - 0.1) : 1), 0.42);
      break;
    }
    case 18: {
      // the pages flip, every one of them blank; then he shrugs
      card(out, "bookOpen", 800, 600, book(true, false), Of(0, 0.885, 3.2), 0.95, 0.71, { flat: true, rot: Math.PI });
      if (t < 59.3) { const k = ((t - 57.83) * 2.2) % 1; card(out, `pg${Math.floor(k * 8)}`, 800, 600, flipPage(Math.floor(k * 8) / 8), Of(0, 0.9, 3.2), 0.95, 0.71, { flat: true, rot: Math.PI }); }
      P({ i: 20, o: SULL, key: "sull", at: Of(0, 0.05, 4.35), blob: false, fo: t >= T_NOBODY - 0.2 ? { mode: "dance", phase: 0.25, wave: 0.4, expr: ex<Expr>(t, [0, "nervous"], [60.2, "smile_closed"]) } : { mode: "sit", expr: "stern" } });
      break;
    }
    case 19: {
      // golden evening: Hicks rocks on his porch under a blanket; his running shoes hang on a nail
      const rock = 0.06 * Math.sin(t * 1.8);
      P({ i: 1, o: HICKS, key: "hicksOld", at: Rd(-60, 0.33 + 0.02 * Math.sin(t * 1.8), 8.72), blob: false, fo: { mode: "sit", expr: ex<Expr>(t, [0, "tired"], [62.2, "soft"]), tilt: rock } });
      card(out, "blanket", 400, 250, blanket, Rd(-60, 0.62, 8.5), 0.62, 0.38, { rot: rock });
      card(out, "shoes", 300, 400, shoes, Rd(-60.8, 1.7, 8.1), 0.55, 0.73, { yaw: Math.PI, rot: 0.04 * Math.sin(t * 1.3) });
      break;
    }
    case 20: {
      // Boston, 1905: Lorz runs the whole way, past a driver offering a lift; he waves it off and grins
      const x = bostonX(t);
      runner(8, LORZ, "lorz", Bo(x, 0, -0.55), -1, 0, ex<Expr>(t, [0, "stern"], [T_FOOT - 0.4, "proud"]), 2.6, t > 65.7 ? { gl: [-0.42, 1.85 + 0.06 * Math.sin(t * 9)], gr: [0.42, 1.85 - 0.06 * Math.sin(t * 9)], over: false } : { wave: t >= 64.6 && t < 65.6 ? 0.6 : undefined });
      const c = Bo(16.5, 0, -2.4);
      car(c[0], 0, c[2], -Math.PI / 2, "#2a3a5a");
      P({ i: 30, o: DRIVER, key: "drv", at: [c[0] - 0.05, 0.58, c[2] + 0.35], blob: false, fo: { mode: "sit", expr: "grin", prop: "point" } });
      cheerFans((k) => Bo(4 + 3.5 * k, 0, k % 2 ? 3.7 : -3.7), 6, 63.9);
      break;
    }
  }
  void bodySide; void CARD_K; void fxBurst; void fxStars; void lerp; void sign; void stampMark; void arrowDown; void wordBurst; void bubble; void scroll; void thought; void question; void stars; void puff; void ST;
  void T_WIN; void T_DUSTY; void T_CARS; void T_DOGS; void T_HICKS; void T_NOTHING; void T_NEVER; void hsh; void icon;
  return out;
};
export { FPS };
trousers();
export const stage = staged(stage0, { SHOTS, camAt: TT.camAt, PROPS: PROP_DRAW, twoHand: drawTwoHand, Pen });
