// The Christmas Stone Heist: the cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key +
// a draw call); the pool keeps one canvas per distinct drawing. Characters are yaw-only billboards shaded by cardShade();
// standing ones get a soft multiply contact blob. Effects are unlit cards. Cards, effects and blobs live on the NOINK layer.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, mix, fxShadow, fxContact, fxStars, fxPuff, fxDrum, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, SHOTS, V3, clamp01, smooth, lerp } from "./story";
import * as TT from "./story";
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
  d < 2.1 ? [1200, 2000, 2] : d < 3.2 ? [720, 1200, 1.2] : d < 6.5 ? [480, 800, 0.8] : d < 16 ? [240, 400, 0.4] : [150, 250, 0.25];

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

export type { Kind } from "./world_sets";
import type { Kind } from "./world_sets";
/** a vehicle placement: world position on the ground, yaw (0 = facing +z), optional tilt */
export type CarPlace = { kind: Kind; color: string; x: number; y?: number; z: number; yaw: number; roll?: number; pitch?: number; s?: number; sy?: number; lights?: boolean };
export type Stage = { places: Place[]; fx: FxPlace[]; cars: CarPlace[] };

type Fig = { i: number; o: Outfit; key: string; at: V3; fo: FrontOpts; scale?: number; blob?: boolean; roll?: number };
const put = (cam: CamInfo, out: Stage, t: number, g: Fig) => {
  if (!g.o || !g.o.jacket || !g.o.pants) throw new Error("bad outfit " + g.key + " " + JSON.stringify(g.o));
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
const stampMark = (text: string, c = "#d8323a") => (p: Pen) => {
  p.g.save(); p.g.strokeStyle = c; p.g.lineWidth = 22; p.g.strokeRect(30, 30, 840, 240); p.g.lineWidth = 8; p.g.strokeRect(56, 56, 788, 188); p.g.restore();
  label(p, text, 450, 155, 130, c, "sans-serif", 760);
};
const thought = (draw: (p: Pen) => void) => (p: Pen) => {
  p.ell(250, 160, 220, 140, "#ffffff", 10); p.ell(110, 320, 30, 24, "#ffffff", 8); p.ell(70, 360, 16, 13, "#ffffff", 6);
  p.g.save(); p.g.translate(120, 50); p.g.scale(0.52, 0.52); draw(p); p.g.restore();
};



// ---------------- our cast (all original designs) ----------------
const { Rm, at3, AZ, DX, DZ, CX, CZ, LX, LZ, TH } = TT;
type P2 = [number, number];
const SK = ["#f7d9b8", "#efc49c", "#f2cda6", "#e8b88e"];
/** the four students, one colour each: Ian red hair + camel coat, Kay a red beret + blue coat, Gavin black hair + green, Alan blond + grey */
const IAN: Outfit = { jacket: "#d0a058", pants: "#4a4658", boots: "#2a2430", hat: "hair", hair: "#c8552a", buttons: "#5a3a20", belt: undefined, skin: SK[0] };
const KAY: Outfit = { jacket: "#3f74bc", pants: "#3a3a4c", boots: "#2a2430", hat: "beret", cap: "#c83a3e", hair: "#4a2a22", buttons: "#f0ead8", dress: "#3f74bc", skin: SK[0] };
const GAV: Outfit = { jacket: "#3f7a58", pants: "#3a3848", boots: "#2a2430", hat: "hair", hair: "#2a2028", buttons: "#e8d8a0", skin: SK[2] };
const ALN: Outfit = { jacket: "#8d94a4", pants: "#4c4a5a", boots: "#2a2430", hat: "hair", hair: "#e0b050", buttons: "#3a3440", skin: SK[1] };
const COP = (v = 0): Outfit => ({ jacket: "#2c3a62", pants: "#25304e", boots: "#1c1a26", hat: "bobby", buttons: "#dfe6ee", belt: "#1c2238", moustache: v ? undefined : "#5a3a28", skin: SK[(v + 1) % 4] });
const COPDARK: Outfit = { jacket: "#1b2340", pants: "#182038", boots: "#141828", hat: "bobby", cap: "#1b2340", epaulets: "#3a4668", buttons: "#2a3454", belt: "#141a30", moustache: "#141a30", skin: "#2c365a" };
const KING = (v: number): Outfit => ({ jacket: ["#a83a4a", "#3a6a9a", "#5a8a4a", "#8a4a8a", "#c8883a"][v % 5], pants: "#5a4238", boots: "#3a2a24", hat: "crown", beard: ["#b8562a", "#3a2a24", undefined, "#e8e2d4", "#8a5a30"][v % 5], moustache: v % 5 === 2 ? "#d8a850" : undefined, sash: "#f0c84a", buttons: "#f0c84a", skin: SK[v % 4], build: v % 5 === 4 ? "stout" : undefined });
const EDW: Outfit = { jacket: "#c8343a", pants: "#6a3038", boots: "#3a2a24", hat: "crown", beard: "#e8e2d4", moustache: "#e8e2d4", sash: "#f0c84a", buttons: "#f0c84a", belt: "#5a3420", skin: SK[1] };
const KNT: Outfit = { jacket: "#d8d4dc", pants: "#7a7c8c", boots: "#4a4a58", hat: "helm", buttons: "#c8343a", sash: "#c8343a", belt: "#5a3420", skin: SK[2] };
const BISH: Outfit = { jacket: "#f0e8d4", pants: "#d8c8a8", boots: "#5a4238", hat: "mitre", sash: "#c8983c", buttons: "#c8983c", dress: "#f0e8d4", skin: SK[0] };
const CLAN = (v: number): Outfit => ({ jacket: ["#8a5a3a", "#5a7a4a", "#a86a48", "#6a6a8a"][v % 4], pants: "#c8a888", boots: "#4a3428", hat: ["hair", "long", "hair", "bonnet"][v % 4], hair: ["#b8562a", "#5a3422", "#3a2a24", "#d8a850"][v % 4], beard: v % 4 === 0 ? "#b8562a" : v % 4 === 2 ? "#3a2a24" : undefined, sash: ["#c8343a", "#2f62b0", "#3f8a5a"][v % 3], buttons: "#d8b860", skin: SK[v % 4] });
const MASON: Outfit = { jacket: "#e8dcc4", pants: "#5a5668", boots: "#3a2a24", hat: "cap", cap: "#7a6a5a", hair: "#8a8488", moustache: "#a8a2a4", belt: "#8a5a34", buttons: "#8a7a64", skin: SK[1] };
const JUDGE: Outfit = { jacket: "#a83038", pants: "#3a2430", boots: "#241e2a", hat: "long", hair: "#eeeae0", buttons: "#f0ead8", sash: "#f4f0e6", skin: SK[1], build: "stout" };
const SUIT = (v: number): Outfit => ({ jacket: ["#3a4460", "#5a5664", "#2f3a4a", "#4a4a5c"][v % 4], pants: ["#323a52", "#4c4856", "#283240", "#3e3e4e"][v % 4], boots: "#1c1a26", hat: "hair", hair: ["#7a7078", "#4a3426", "#c8b48a", "#3a2a24"][v % 4], buttons: "#e8e2d4", sash: ["#c8343a", "#2f62b0", "#3f8a5a", "#c8883a"][v % 4], skin: SK[v % 4] });
const OLD: Outfit = { ...IAN, jacket: "#d0a058", hair: "#eeeae0", pants: "#6a5a50" };
const GUARD = (v: number): Outfit => ({ jacket: "#8a3038", pants: "#2f5a4a", boots: "#241e2a", hat: "cap", cap: "#24304e", hair: v ? "#5a3422" : "#b8562a", moustache: v ? "#5a3422" : undefined, belt: "#f4f0e4", buttons: "#f0c84a", skin: SK[v * 2] });
const FOLK = (v: number): Outfit => ({ jacket: ["#c8584a", "#4a7a9a", "#d8a040", "#5a8a5a", "#9a5a88", "#e0d0b0"][v % 6], pants: ["#4a5a7c", "#6a5a50", "#3a3a48"][v % 3], boots: "#2a2220", hat: ["hair", "long", "cap", "hair", "beret"][v % 5], cap: ["#2f62b0", "#c8343a", "#f0e8d8"][v % 3], hair: ["#6a4028", "#3a2a22", "#d8a850", "#b8562a"][v % 4], skin: SK[v % 4] });

// ---- effect drawings ----
const glide01 = (x: number) => smooth(clamp01(x));
const PH = (t: number, rate = 1.2, n = 6) => Math.floor((((t * rate) % 1) + 1) % 1 * n) / n;
const smokeDraw = (seed: number, a: number, c = "200,196,190") => (p: Pen) => {
  const g = p.g;
  for (let i = 0; i < 7; i++) { const x = 200 + 130 * Math.sin(seed * 3 + i * 1.9), y = 170 + 60 * Math.cos(seed * 2 + i * 2.3), r = 70 + 30 * Math.sin(i * 1.3 + seed);
    g.fillStyle = `rgba(${c},${(a * (0.55 + 0.1 * (i % 3))).toFixed(3)})`; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, 7); g.fill(); }
};
const glowDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 5, 200, 200, 200); gr.addColorStop(0, "rgba(255,190,100,0.5)"); gr.addColorStop(1, "rgba(255,140,50,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
const bird = (ph: number, c: string) => (p: Pen) => { const w = 30 * Math.sin(ph * 2 * Math.PI); p.stroke([[20, 60 - w], [70, 60], [100, 72], [130, 60], [180, 60 - w]], 13, c); };
const moonDraw = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 60, 200, 200, 200); gr.addColorStop(0, "rgba(200,215,255,.55)"); gr.addColorStop(1, "rgba(160,180,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); g.fillStyle = "#f4f2e2"; g.beginPath(); g.arc(200, 200, 68, 0, 7); g.fill(); g.fillStyle = "rgba(180,184,200,.6)"; for (const [x, y, r] of [[180, 180, 14], [222, 206, 18], [190, 228, 9]] as const) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };
const zed = (p: Pen) => { p.stroke([[30, 34], [120, 34], [36, 126], [128, 126]], 36, INKC); p.stroke([[30, 34], [120, 34], [36, 126], [128, 126]], 19, "#ffffff"); };
const pillowD = (p: Pen) => { p.poly([[30, 50], [110, 36], [230, 40], [318, 30], [306, 110], [320, 190], [220, 180], [110, 190], [26, 180], [42, 110]], "#fbf6ea", 11); p.stroke([[60, 80], [96, 100]], 6, "#c8bca8"); p.stroke([[282, 150], [250, 132]], 6, "#c8bca8"); };
const heart = (p: Pen) => { const g = p.g; g.beginPath(); g.moveTo(100, 176); g.bezierCurveTo(10, 110, 14, 26, 62, 26); g.bezierCurveTo(88, 26, 100, 50, 100, 62); g.bezierCurveTo(100, 50, 112, 26, 138, 26); g.bezierCurveTo(186, 26, 190, 110, 100, 176); g.closePath(); g.fillStyle = "#f0506a"; g.fill(); g.strokeStyle = INKC; g.lineWidth = 11; g.lineJoin = "round"; g.stroke(); p.ell(66, 62, 14, 10, "#ffc0cc", 0); };
const rays = (k: number) => (p: Pen) => { const g = p.g; for (let i = 0; i < 11; i++) { const a = -Math.PI / 2 + (i - 5) * 0.27 + 0.05 * Math.sin(k * 6.283 + i), w = 0.05 + 0.03 * (i % 3); const gr = g.createRadialGradient(300, 520, 30, 300, 520, 520); gr.addColorStop(0, "rgba(255,226,140,.62)"); gr.addColorStop(1, "rgba(255,200,90,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(300, 520); g.lineTo(300 + 560 * Math.cos(a - w), 520 + 560 * Math.sin(a - w)); g.lineTo(300 + 560 * Math.cos(a + w), 520 + 560 * Math.sin(a + w)); g.fill(); } };
/** a soft round pool of torchlight */
const pool = (p: Pen) => { const g = p.g, gr = g.createRadialGradient(200, 200, 20, 200, 200, 196); gr.addColorStop(0, "rgba(255,240,180,.3)"); gr.addColorStop(0.75, "rgba(255,226,150,.18)"); gr.addColorStop(1, "rgba(255,220,140,0)"); g.fillStyle = gr; g.fillRect(0, 0, 400, 400); };
/** a torch beam opening to the right */
const beam = (p: Pen) => { const g = p.g, gr = g.createLinearGradient(0, 0, 600, 0); gr.addColorStop(0, "rgba(255,240,180,.62)"); gr.addColorStop(1, "rgba(255,230,150,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 138); g.lineTo(600, 10); g.lineTo(600, 290); g.lineTo(0, 162); g.fill(); };
const crack = (p: Pen) => { const g = p.g; for (const [c, w] of [["#241726", 30], ["#fff0a0", 15]] as const) { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = "miter"; for (let i = 0; i < 9; i++) { const a = Math.PI + (i * Math.PI) / 8, r0 = 120, r1 = 200 + 50 * (i % 2); g.beginPath(); g.moveTo(300 + r0 * Math.cos(a), 300 + r0 * Math.sin(a)); g.lineTo(300 + r1 * Math.cos(a), 300 + r1 * Math.sin(a)); g.stroke(); } } };
const drop = (p: Pen) => { p.poly([[30, 6], [50, 44], [30, 62], [10, 44]], "#a8d8f4", 7); };

// ---- props ----
const torch = (p: Pen) => { p.poly([[14, 34], [120, 34], [120, 66], [14, 66]], "#4a4654", 9); p.poly([[116, 24], [168, 12], [168, 88], [116, 76]], "#8d94a4", 9); p.ell(170, 50, 12, 38, "#fff0b0", 7); };
const crowbar = (p: Pen) => { for (const [w, c] of [[34, INKC], [17, "#5a8ab0"]] as const) p.stroke([[40, 500], [40, 70], [64, 28], [104, 34]], w, c); };
const chunk = (p: Pen) => { p.poly([[70, 60], [40, 130], [96, 190], [52, 262], [90, 350], [360, 356], [380, 330], [372, 70], [340, 46]], "#c8a898", 13); p.poly([[70, 60], [40, 130], [96, 190], [52, 262], [90, 350], [128, 350], [96, 264], [136, 190], [84, 128], [108, 60]], "#e4ccc0", 7); for (const [x, y] of [[190, 120], [290, 210], [210, 290]] as const) p.stroke([[x, y], [x + 44, y + 12]], 7, "#94706a"); p.arc(350, 200, 34, 44, -80, 80, 13, "#4a4450"); };
/** a king's tomb effigy lying in side view, hands in prayer; k = how far his eye has opened (900 x 330, base at the bottom) */
const effigy = (k: number, look: number) => (p: Pen) => { const c = "#d8d0c4", d = "#b4aa9e"; p.poly([[30, 326], [40, 268], [200, 262], [214, 326]], "#c8beb0", 10); p.poly([[210, 326], [226, 206], [330, 164], [560, 176], [780, 216], [850, 150], [876, 160], [872, 326]], c, 12); for (const x of [420, 520, 620, 720]) p.stroke([[x, 196 + (x - 420) * 0.08], [x + 26, 316]], 7, d); p.ell(136, 210, 84, 68, c, 12); p.poly([[60, 168], [18, 120], [44, 224], [30, 264], [76, 246]], "#c8b070", 9); p.poly([[330, 176], [372, 84], [396, 78], [404, 176]], c, 10); p.stroke([[352, 170], [390, 92]], 6, d); if (k > 0) { p.ell(150, 170, 24, 24 * k, "#ffffff", 7); p.ell(150 + 10 * look, 168, 9, 9 * k, INKC, 0); } else p.stroke([[130, 170], [172, 170]], 9, INKC); p.stroke([[188, 208], [212, 214]], 8, INKC); p.stroke([[104, 256], [170, 270]], 8, d); };
/** the plan, in chalk: a car to London, a crowbar at the door, home (900 x 860) */
const board = (a: number, b: number, c: number) => (p: Pen) => { const g = p.g; g.fillStyle = "#2f4a44"; g.fillRect(0, 0, 900, 860); g.fillStyle = "rgba(255,255,255,.05)"; for (let i = 0; i < 12; i++) { g.beginPath(); g.ellipse(80 + 72 * i, 120 + 520 * hh(i, 1), 130, 30, 0.4, 0, 7); g.fill(); } const W = "#f4f0e2", Y = "#f8d870", S = (pts: P2[], w = 11, cc = W) => p.stroke(pts, w, cc); const grp = (k: number, x: number, y: number, f: () => void) => { if (k <= 0) return; g.save(); g.translate(x, y); g.scale(k, k); f(); g.restore(); };
  grp(a, 250, 190, () => { S([[-150, 40], [-150, -6], [-90, -14], [-60, -70], [50, -70], [80, -14], [140, -4], [140, 40], [-150, 40]]); for (const x of [-86, 78]) { g.strokeStyle = W; g.lineWidth = 11; g.beginPath(); g.arc(x, 46, 27, 0, 7); g.stroke(); } S([[-4, -68], [-4, -14], [-88, -14]], 8); S([[-200, -10], [-240, -10]], 8); S([[-200, 24], [-226, 24]], 8); });
  grp(a, 540, 190, () => { S([[-90, 0], [70, 0], [30, -34]], 12, Y); S([[70, 0], [30, 34]], 12, Y); }); grp(a, 730, 190, () => { S([[-34, 100], [-34, -70], [0, -130], [34, -70], [34, 100], [-34, 100]]); g.strokeStyle = W; g.lineWidth = 9; g.beginPath(); g.arc(0, -34, 23, 0, 7); g.stroke(); S([[0, -34], [0, -48]], 6); S([[0, -34], [11, -28]], 6); });
  grp(b, 640, 470, () => { S([[-60, 110], [-60, -60], [-40, -100], [0, -122], [40, -100], [60, -60], [60, 110], [-60, 110]]); S([[34, 4], [40, 4]], 15); S([[70, 60], [150, -50], [176, -46]], 14, Y); S([[-96, -80], [-124, -100]], 8, Y); S([[-100, -30], [-134, -34]], 8, Y); });
  grp(c, 250, 560, () => { S([[-130, 120], [-130, -20], [0, -120], [130, -20], [130, 120], [-130, 120]]); g.fillStyle = "#4a82d0"; g.fillRect(-66, 6, 132, 86); S([[-66, 6], [66, 92]], 15); S([[66, 6], [-66, 92]], 15); }); grp(c, 450, 500, () => { S([[70, -20], [-60, 30], [-34, -18]], 12, Y); S([[-60, 30], [-8, 44]], 12, Y); }); };
const chalkP = (p: Pen) => { p.poly([[10, 30], [80, 14], [84, 34], [14, 50]], "#fbf8ee", 6); };
/** the stolen stone on the back seat under Ian's coat, one corner showing (600 x 380) */
const coatLump = (wob: number) => (p: Pen) => { p.poly([[330, 366], [330, 190], [560, 176], [580, 200], [578, 366]], "#c8a898", 12); p.arc(560, 270, 30, 40, -80, 80, 12, "#4a4450"); p.stroke([[470, 250], [530, 262]], 8, "#94706a"); p.poly([[20, 366], [36, 210], [90, 120], [220, 84 + wob], [370, 100], [440, 150], [430, 230], [470, 300], [420, 330], [400, 368]], "#b88a48", 13); for (const [a, b] of [[[120, 130], [100, 340]], [[240, 104], [250, 330]], [[350, 120], [366, 340]]] as [P2, P2][]) p.stroke([a, b], 8, "#8a6432"); p.ell(300, 220, 11, 11, "#5a3a20", 5); p.ell(304, 290, 11, 11, "#5a3a20", 5); };
/** the stone wrapped in a saltire; ph moves the loose corner (900 x 480) */
const flagStone = (ph: number) => (p: Pen) => { const g = p.g, w = 16 * Math.sin(ph * 6.283), O: P2[] = [[60, 440], [70, 130], [130, 70], [780, 66], [840, 126], [846, 436], [780, 452], [640, 430], [500, 456], [340, 432], [200, 456]]; g.fillStyle = "#2f62b0"; g.beginPath(); O.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.save(); g.fill(); g.clip(); g.strokeStyle = "#f6f4ee"; g.lineWidth = 74; g.beginPath(); g.moveTo(40, 40); g.lineTo(870, 470); g.moveTo(870, 40); g.lineTo(40, 470); g.stroke(); g.strokeStyle = "rgba(20,30,80,.28)"; g.lineWidth = 12; for (const x of [180, 330, 520, 700]) { g.beginPath(); g.moveTo(x, 80); g.quadraticCurveTo(x + 24, 260, x - 10, 460); g.stroke(); } g.fillStyle = "rgba(20,30,80,.2)"; g.fillRect(0, 130, 900, 14); g.restore(); p.poly(O, null, 14); p.poly([[840, 436], [846, 300], [884, 340 + w], [892, 452 + w * 0.4]], "#f6f4ee", 11); };
/** a cow's side on, looking at us and chewing (1000 x 800) */
const cow = (ph: number, blink: boolean) => (p: Pen) => { const j = 10 * Math.sin(ph * 6.283); for (const x of [380, 470, 760, 850]) { p.poly([[x - 30, 500], [x + 34, 500], [x + 26, 780], [x - 24, 780]], x % 100 ? "#f4efe6" : "#ddd4c8", 12); p.poly([[x - 25, 744], [x + 27, 744], [x + 27, 784], [x - 26, 784]], "#4a3a40", 8); } p.stroke([[912, 260], [962, 330], [950 + j, 470]], 24, INKC); p.stroke([[912, 260], [962, 330], [950 + j, 470]], 11, "#f4efe6"); p.ell(950 + j, 486, 20, 30, "#4a3a40", 8); p.poly([[300, 480], [290, 320], [380, 224], [600, 206], [840, 214], [918, 270], [934, 440], [890, 570], [700, 600], [420, 590]], "#f4efe6", 14); p.poly([[470, 290], [560, 240], [650, 290], [620, 400], [510, 410]], "#4a3a40", 0); p.poly([[740, 380], [830, 330], [890, 400], [850, 520], [760, 500]], "#4a3a40", 0); p.poly([[70, 210], [16, 170], [30, 240], [90, 260]], "#d8a8a0", 11); p.poly([[330, 210], [386, 170], [374, 240], [312, 260]], "#d8a8a0", 11); for (const s of [-1, 1]) p.poly([[200 + s * 66, 150], [200 + s * 104, 84], [200 + s * 100, 160]], "#e8dcc0", 9); p.poly([[96, 170], [140, 120], [260, 120], [304, 170], [310, 330], [270, 420], [130, 420], [90, 330]], "#f4efe6", 14); p.poly([[100, 170], [146, 124], [190, 124], [180, 260], [112, 290]], "#4a3a40", 0); p.ell(200 + j * 0.5, 400 + Math.abs(j) * 0.6, 108, 66, "#f0b8b0", 13); for (const x of [164, 236]) p.ell(x + j * 0.5, 386, 11, 15, "#8a4a50", 0); p.stroke([[160 + j, 432], [200 + j, 440], [240 + j, 432]], 8, INKC); for (const x of [146, 254]) { if (blink) p.stroke([[x - 20, 250], [x + 20, 250]], 10, INKC); else { p.ell(x, 246, 24, 26, "#ffffff", 8); p.ell(x - 7, 256, 10, 11, INKC, 0); } } p.stroke([[270 + j * 1.4, 430], [340 + j * 1.4, 470]], 11, "#5a8a3a"); p.stroke([[280 + j * 1.4, 436], [330 + j * 1.4, 500]], 9, "#6a9c44"); };
/** the other half under a dust sheet, among the paint tins (700 x 520) */
const sheetLump = (p: Pen) => { p.poly([[30, 500], [70, 210], [150, 110], [330, 74], [520, 96], [610, 190], [672, 500], [560, 470], [440, 506], [300, 474], [170, 508]], "#f0ead8", 14); for (const [a, b] of [[[190, 130], [150, 460]], [[330, 96], [336, 450]], [[480, 116], [530, 440]]] as [P2, P2][]) p.stroke([a, b], 9, "#c8bea6"); p.poly([[560, 470], [672, 500], [664, 400], [590, 420]], "#c8a898", 11); };
const mouse = (ph: number) => (p: Pen) => { const w = 5 * Math.sin(ph * 6.283); p.stroke([[150, 84], [196, 80 + w], [210, 50]], 9, "#d8a0a0"); p.poly([[20, 78], [60, 34], [120, 26], [160, 60], [156, 96], [50, 98]], "#9a92a0", 8); p.ell(76, 28, 20, 20, "#c8b0b8", 7); p.ell(50, 66, 6, 7, INKC, 0); p.ell(18, 80, 7, 6, "#e88a90", 4); };
const cobweb = (p: Pen) => { const g = p.g; g.strokeStyle = "rgba(240,240,250,.85)"; g.lineWidth = 5; for (let i = 0; i < 6; i++) { const a = (i / 5) * (Math.PI / 2); g.beginPath(); g.moveTo(0, 0); g.lineTo(290 * Math.cos(a), 290 * Math.sin(a)); g.stroke(); } for (const r of [90, 160, 230]) { g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 5) * (Math.PI / 2), x = r * Math.cos(a), y = r * Math.sin(a); if (!i) g.moveTo(x, y); else { const m = a - Math.PI / 20; g.quadraticCurveTo(0.86 * r * Math.cos(m), 0.86 * r * Math.sin(m), x, y); } } g.stroke(); } };
const crownD = (p: Pen) => { p.poly([[24, 150], [14, 50], [66, 96], [100, 24], [134, 96], [186, 50], [176, 150]], "#f0c84a", 11); for (const [x, c] of [[60, "#d8383c"], [100, "#2f62b0"], [140, "#d8383c"]] as const) p.ell(x, 128, 10, 10, c, 4); };
const pikeB = (p: Pen) => { p.band([[60, 880], [60, 90]], "#7a5230", 13, 7, "round"); p.poly([[60, 4], [82, 76], [60, 104], [38, 76]], "#dfe6ee", 8); p.poly([[66, 120], [250, 134], [210, 180], [250, 226], [66, 238]], "#c8343a", 9); p.ell(130, 180, 26, 26, "#f0c84a", 6); };
/** the television: suits heaving at the stone (460 x 380) */
const tv = (k: number) => (p: Pen) => { const g = p.g; g.fillStyle = "#c8dcec"; g.fillRect(0, 0, 460, 380); g.fillStyle = "#b8a890"; g.fillRect(0, 250, 460, 130); g.fillStyle = "#a89880"; for (const x of [40, 210, 380]) g.fillRect(x, 0, 42, 260); p.poly([[120, 330], [120, 250], [340, 250], [340, 330]], "#c8a898", 10); for (const [x, v, m] of [[-6, 0, -1], [222, 1, 1]] as const) { g.save(); g.translate(x + 5 * k * m, 40); g.scale(0.38, 0.31); bodyFront(p, SUIT(v), stand("pained", { tilt: m * (6 + 3 * k), prop: "hold" })); g.restore(); } g.fillStyle = "rgba(255,255,255,.12)"; for (let y = 0; y < 380; y += 12) g.fillRect(0, y, 460, 4); };
const cupD = (p: Pen) => { p.arc(150, 84, 26, 30, -80, 80, 11, "#f0ead8"); p.poly([[30, 40], [152, 40], [140, 128], [120, 146], [62, 146], [42, 128]], "#f4eee0", 9); p.stroke([[40, 84], [146, 84]], 9, "#3f74bc"); p.ell(91, 42, 58, 12, "#a86a3a", 7); };
const pipes = (p: Pen) => { for (const [x0, y0, x1, y1] of [[150, 150, 60, 10], [180, 140, 130, 0], [210, 140, 200, 6]] as const) { p.stroke([[x0, y0], [x1, y1]], 24, INKC); p.stroke([[x0, y0], [x1, y1]], 13, "#5a3420"); p.ell(x1, y1 + 8, 12, 12, "#f0ead8", 5); } p.poly([[70, 170], [150, 120], [270, 130], [310, 200], [250, 270], [120, 270]], "#c8343a", 11); p.stroke([[110, 180], [290, 220]], 9, "#2f62b0"); p.stroke([[180, 140], [170, 260]], 9, "#f0c84a"); p.stroke([[130, 260], [110, 390]], 24, INKC); p.stroke([[130, 260], [110, 390]], 13, "#5a3420"); };
const wee = (p: Pen) => { p.stroke([[20, 190], [20, 20]], 10, "#8a5a34"); p.poly([[24, 20], [180, 20], [180, 116], [24, 116]], "#2f62b0", 9); p.g.save(); p.clip([[28, 24], [176, 24], [176, 112], [28, 112]], () => { p.stroke([[24, 20], [180, 116]], 18, "#f6f4ee"); p.stroke([[180, 20], [24, 116]], 18, "#f6f4ee"); }); p.g.restore(); p.poly([[24, 20], [180, 20], [180, 116], [24, 116]], null, 9); };
const fingerS = (p: Pen) => { p.stroke([[40, 120], [40, 34]], 26, INKC); p.stroke([[40, 120], [40, 34]], 13, "#efc49c"); p.ell(40, 130, 28, 24, "#efc49c", 8); };
void fxStars; void fxPuff; void bodySide; void stampMark; void thought; void smooth; void zed; void pillowD; void AZ; void fxDrum;

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [], cars: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const P = (i: number, o: Outfit, key: string, at: V3, fo: FrontOpts, extra: Partial<Fig> = {}) => { if (Math.hypot(cam.pos.x - at[0], cam.pos.z - at[2]) < 1.0) return; put(cam, out, t, { i, o, key, at, fo, ...extra }); };
  const veh = (kind: Kind, color: string, at: V3, yaw = 0, extra: Partial<CarPlace> = {}) => out.cars.push({ kind, color, x: at[0], y: at[1], z: at[2], yaw, ...extra });
  const walker = (i: number, o: Outfit, key: string, at: V3, dx: number, dz: number, expr: Expr, rate = 1.6, fo: Partial<FrontOpts> = {}) => {
    const [x, y, z] = at, v = viewOf(cam, x, z, dx, dz); if (Math.hypot(cam.pos.x - x, cam.pos.z - z) < 1.2) return;
    if (v.side) out.places.push(person(cam, { i, o, okey: key }, x, y, z, { side: true, mirror: v.mirror }, {}, { mode: "march", phase: q(((t * rate + hh(i, 3)) % 1), 24), stride: v.fs * 0.7, expr, blink: lidAt(t, i) }, 1));
    else put(cam, out, t, { i, o, key, at, fo: { mode: "stroll", phase: q(((t * rate + hh(i, 3)) % 1), 24), expr, ...fo }, blob: false });
    blob(out, x, y, z, 1);
  };
  const flyers = (cx: number, cy: number, cz: number, n = 3, r = 9, c = "#3a3440", sc = 0.9) => { for (let k = 0; k < n; k++) { const a = t * 0.35 + k * 2.1, ph = PH(t + k * 0.3, 2.2, 6); card(out, `b${c}${ph}`, 200, 120, bird(ph, c), [cx + r * Math.cos(a), cy + 1.2 * Math.sin(a * 2 + k), cz + r * 0.6 * Math.sin(a)], sc, sc * 0.6); } };
  const smoke = (key: string, at: V3, n: number, life: number, size: number, rise: number, dx: number, dz: number, c = "200,196,190", a0 = 0.8) => {
    for (let k = 0; k < n; k++) { const u = (((t / life + k / n) % 1) + 1) % 1, seed = (k % 5) + 1, a = q(a0 * (1 - u) * Math.min(1, u * 6), 10);
      card(out, `sm${key}${seed}${a}`, 400, 300, smokeDraw(seed, a, c), [at[0] + dx * u, at[1] + rise * u, at[2] + dz * u], size * (0.5 + u), size * 0.75 * (0.5 + u), { soft: true }); }
  };
  /** a point facing the lens, dz metres nearer to it than the card at `at` (for hand props over a figure) */
  const near = (at: V3, dx: number, dy: number, dn: number): V3 => { const ex2 = cam.pos.x - at[0], ez = cam.pos.z - at[2], l = Math.hypot(ex2, ez) || 1; return [at[0] + cam.right.x * dx + (ex2 / l) * dn, at[1] + dy, at[2] + cam.right.z * dx + (ez / l) * dn]; };
  /** something on a character's head or in his hands: offsets in the card's own plane, dn toward the lens */
  const held = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, dx: number, dy: number, dn: number, w: number, extra: Partial<FxPlace> = {}) => card(out, key, cw, ch, draw, near(at, dx, dy, dn), w, (w * ch) / cw, extra);
  /** a tool whose pixel (ax, ay) sits in the raised hand of a waving arm */
  const tool = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, wd: number, rot: number, ax: number, ay: number, hx = 0.4, hy = 1.28) => { const k = wd / cw, ox = (cw / 2 - ax) * k, oy = (ay - ch / 2) * k, cs = Math.cos(rot), sn = Math.sin(rot); held(key, cw, ch, draw, at, hx + ox * cs - oy * sn, hy + ox * sn + oy * cs, 0.12, wd, { rot }); };
  const breath = (at: V3, k = 0, sz = 0.3) => { const u = (((t * 0.7 + k) % 1) + 1) % 1, a = q(0.55 * (1 - u) * Math.min(1, u * 5), 8); card(out, `br${a}`, 400, 300, smokeDraw(2, a, "245,250,255"), [at[0] + cam.right.x * 0.22 * u, at[1] + 0.1 * u, at[2] + cam.right.z * 0.22 * u], sz * (0.4 + u), sz * 0.7 * (0.4 + u), { soft: true }); };
  /** quiet snowfall round the lens (fixed columns: each flake falls on its own line) */
  const FW = new THREE.Vector3(-cam.right.z, 0, cam.right.x).negate();
  const O3 = (x: number, y: number, z: number) => at3(s.set, x, y, z), hs = (i: number, a = 0.06, w = 4) => a * Math.sin(t * w + i * 1.7);
  const run2 = (i: number, rate = 2.1) => q((((t * rate + hh(i, 3)) % 1) + 1) % 1, 24);
  const wall = (key: string, cw: number, ch: number, draw: (p: Pen) => void, at: V3, w: number, extra: Partial<FxPlace> = {}) => card(out, key, cw, ch, draw, at, w, (w * ch) / cw, { yaw: 0, ...extra });
  const glowAt = (at: V3, w: number) => card(out, "gl", 400, 400, glowDraw, at, w, w, { soft: true });
  const zeds = (at: V3) => { for (let k = 0; k < 3; k++) { const u = (((t * 0.45 + k / 3) % 1) + 1) % 1, z = 0.2 * Math.min(1, u * 4, (1 - u) * 5) * (0.5 + 0.6 * u); card(out, "zed", 160, 160, zed, [at[0] + 0.35 * u, at[1] + 0.6 * u, at[2]], z, z, { rot: -0.15 }); } };


  const fx2 = (key: string, w: number, h: number, d: (p: Pen) => void, at: V3, sz: number, extra: Partial<FxPlace> = {}) => card(out, key, w, h, d, at, sz, (sz * h) / w, extra);
  const throne = (dx = 0, y = 0.18) => { for (const k of ["thS", "thL", "thR", "thB"] as const) veh(k, "", Rm(0, TH[0] + dx, y, TH[2])); };
  const stoneIn = () => veh("stone", "", Rm(0, TH[0], 0.38, TH[2]));
  const hearts = (n: number, at: V3, w: number, sp = 0.6) => { for (let k = 0; k < n; k++) { const u = (((t * sp + k / n) % 1) + 1) % 1, z = 0.2 * Math.min(1, u * 5, (1 - u) * 4); if (z > 0.01) fx2("hrt", 200, 200, heart, [at[0] + (hh(k, 71) - 0.5) * w + 0.07 * Math.sin(u * 7 + k), at[1] + 0.7 * u, at[2]], z, { rot: 0.2 * Math.sin(u * 6 + k) }); } };
  const sweat = (at: V3, n = 3) => { for (let k = 0; k < n; k++) { const u = (((t * 1.3 + k / n) % 1) + 1) % 1, sd = k % 2 ? 1 : -1; if (u < 0.8) held("drp", 60, 70, drop, at, sd * (0.26 + 0.24 * u), 1.6 + 0.22 * u - 0.7 * u * u, 0.12, 0.075, { rot: sd * 0.5 }); } };
  const dust = (key: string, at: V3, t0: number, w = 1.2, life = 0.8) => { const u = (t - t0) / life; if (u > 0 && u < 1) for (const sd of [-1, 0, 1]) card(out, `du${key}${q(u, 8)}${sd}`, 400, 300, smokeDraw(sd + 2, q(0.75 * (1 - u), 10), "226,206,180"), [at[0] + sd * w * (0.3 + 0.5 * u), at[1] + 0.12 + 0.25 * u, at[2] + 0.1], w * (0.5 + 0.6 * u), w * 0.75 * (0.5 + 0.6 * u), { soft: true }); };
  const motes = (n: number, x: number, y: number, z: number, w: number, c = "rgba(255,236,190,.85)") => { for (let k = 0; k < n; k++) { const u = (((t * (0.08 + 0.08 * hh(k, 5)) + hh(k, 6)) % 1) + 1) % 1; card(out, "mt" + c, 32, 32, (p) => p.ell(16, 16, 9, 9, c, 0), [x + (hh(k, 7) - 0.5) * w + 0.1 * Math.sin(t + k), y + 2.4 * u - 1.2, z + (hh(k, 8) - 0.5) * 1.4], 0.03, 0.03, { soft: true }); } };
  const S4 = { ian: [IAN, "ian"], kay: [KAY, "kay"], gav: [GAV, "gav"], aln: [ALN, "aln"] } as const;
  const W4 = (i: number, n: keyof typeof S4, at: V3, fo: FrontOpts, extra: Partial<Fig> = {}) => P(i, S4[n][0], S4[n][1], at, fo, extra);
  const torchIn = (at: V3, hx: number, hy: number, rot = 0, w = 0.34) => held("trc", 190, 100, torch, at, hx, hy, 0.13, w, { rot });
  const pair = (kx: number, ix: number, y: number, z: number, ke: Expr, ie: Expr, kf: Partial<FrontOpts> = {}, iff: Partial<FrontOpts> = {}, dz = 0.1) => { const o = { blob: false }; W4(2, "kay", O3(CX + kx, y, z + dz), stand(ke, kf), o); W4(1, "ian", O3(CX + ix, y, z), stand(ie, iff), o); };
  if (s.set === "abbey" && [1, 2, 16, 18].includes(id)) card(out, "moon", 400, 400, moonDraw, O3(id === 1 ? 13 : id === 16 ? 5 : 12, id === 16 ? 26 : 27, -58), 17, 17, { soft: true });

  switch (id) {
    case 1: { // four heads rise over the wall, one after another, and look both ways
      for (const [n, x, d, i] of [["ian", -0.62, 0.0, 1], ["gav", 0.5, 0.32, 3], ["kay", -0.06, 0.62, 2], ["aln", 1.02, 0.9, 4]] as const) { const u = clamp01((t + 0.12 - d) / 0.22), y = lerp(-1.1, -0.1, u) + 0.09 * Math.sin(Math.min(1, u) * 3.14), l = t < 1.65 ? (Math.sin(t * 5 + i) > 0 ? 1 : -1) : 0; W4(i, n, O3(x - 0.18, y, 3.42 - 0.1 * (i % 2)), stand(ex<Expr>(t, [0, "nervous"], [1.7 + i * 0.05, i % 2 ? "grin" : "smile"]), { look: l, facing: l as -1 | 0 | 1, headTilt: hs(i, 5, 5) }), { blob: false }); breath(O3(x, 1.32, 3.6), i * 0.27, 0.34); }
      held("crb", 140, 520, crowbar, O3(-0.8, lerp(-0.8, 0.12, clamp01((t - 0.9) / 0.15)), 3.42), -0.36, 1.08, 0.02, 0.17, { rot: 0.12 * Math.sin(t * 5) }); break;
    }
    case 2: { // a tiptoe dash over the road
      const x0 = -3.2 + 2.5 * (t - 80 / 30); for (const [n, dx, dz, i, e] of [["ian", 1.3, -3.2, 1, "nervous"], ["kay", 0.3, -4.0, 2, "grin"], ["gav", -0.6, -3.3, 3, "nervous"], ["aln", -1.5, -4.1, 4, "shock"]] as const) { const at = O3(x0 + dx, 0.04 + 0.05 * Math.abs(Math.sin(t * 9 + i)), dz); walker(i, S4[n][0], S4[n][1], at, 1, -0.15, e, 2.1); breath([at[0] - 0.2, 1.36, at[2] + 0.1], i * 0.3); if (n === "ian") card(out, "crb", 140, 520, crowbar, [at[0] + 0.36, 1.12 + 0.03 * Math.sin(t * 18), at[2] + 0.14], 0.2, 0.74, { rot: -0.7 }); }
      veh("car", "#7a3040", O3(CX, 0, CZ), 0); break;
    }
    case 3: { // a rock. four faces.
      veh("stone", "", Rm(0, 0, 0, -1.75), 0); fx2("pool", 400, 400, pool, Rm(0, 0.03 * Math.sin(t * 3), 0.36, -1.44), 1.5, { soft: true }); for (const [n, x, i, y, z] of [["ian", -0.24, 1, -0.5, -2.3], ["kay", 0.3, 2, -0.52, -2.35], ["gav", -0.72, 3, -0.16, -2.9], ["aln", 0.78, 4, -0.14, -2.9]] as const) W4(i, n, Rm(0, x, y, z), stand("neutral", { headTilt: q((x < 0 ? 5 : -5) + 2 * Math.sin(t * 3 + i), 4) }), { blob: false }); motes(14, Rm(0, 0, 0, 0)[0], 1.0, Rm(0, 0, 0, -1.6)[2], 1.6); break;
    }
    case 4: { // the same rock, in glory
      throne(); stoneIn(); const k = glide01((t - 5.9) / 0.6); fx2(`ry${PH(t, 0.4, 10)}`, 600, 560, rays(PH(t, 0.4, 10)), Rm(0, 0, 1.75, TH[2] + 0.45), 3.6 * k + 0.01, { soft: true }); glowAt(Rm(0, 0, 0.6, TH[2] + 0.5), 2.2 * k + 0.01); motes(26, Rm(0, 0, 0, 0)[0], 1.2, Rm(0, 0, 0, -2.4)[2], 2.2, "rgba(255,226,130,.95)"); break;
    }
    case 5: { // one king after another
      const p0 = 0.56, n = Math.max(0, Math.floor((t - 7.95) / p0)), u = t - 7.95 - n * p0; veh("stone", "", O3(0, 0.26, -4.95), 0, { s: 1.15 }); const at = O3(0, 0.5, -4.52), land = u > 0.2; P(5 + (n % 5), KING(n), `kg${n % 5}`, [at[0], at[1] - 0.1 * Math.exp(-9 * u), at[2]], { mode: "sit", expr: land ? (["proud", "grin", "smile", "laugh", "proud"] as Expr[])[n % 5] : "neutral", headTilt: q(3 * Math.sin(t * 6), 4) }, { blob: false });
      if (u < 0.36) { const k = q(u / 0.36, 6); card(out, `pf${k}`, 400, 300, smokeDraw(2, q(0.85 * (1 - k), 10), "250,244,230"), O3(0, 1.5, -4.4), 1.3 + 0.8 * k, 1.1 + 0.8 * k, { soft: true }); }
      P(1, BISH, "bis", O3(-1.05, 0.13, -5.0), stand("smile", { wave: q(0.5 + 0.4 * Math.cos(u * 11), 8), headTilt: hs(1, 3, 4) })); P(2, CLAN(0), "c0", O3(1.1, 0.13, -5.1), stand("proud", { headTilt: hs(2, 3, 6), prop: "hold" })); held("pip", 330, 400, pipes, O3(1.1, 0.13, -5.1), 0.02, 0.92 + 0.02 * Math.sin(t * 9), 0.14, 0.62);
      for (const [i, x, z] of [[3, -1.9, -6.6], [4, 1.95, -6.7], [6, -2.7, -7.2], [7, 2.8, -7.4], [8, 0.95, -7.4], [9, -0.95, -7.4]] as const) P(10 + i, CLAN(i), `c${i % 12}`, O3(x, 0, z), stand("laugh", { wave: q(0.5 + 0.45 * Math.sin(t * 8 + i), 8), headTilt: hs(i, 5, 7) })); for (const x of [-3.4, 3.4]) for (const z of [-6.5, -9.5]) { const ph = PH(t + z, 0.9, 8); wall(`ban${ph}`, 260, 200, (p) => { const w = 12 * Math.sin(ph * 6.283); p.poly([[8, 14], [130, 14 + w], [252, 14 - w], [252, 180 - w], [130, 180 + w], [8, 180]], "#2f62b0", 10); p.stroke([[14, 20], [246, 174]], 26, "#f6f4ee"); p.stroke([[246, 20], [14, 174]], 26, "#f6f4ee"); p.poly([[8, 14], [130, 14 + w], [252, 14 - w], [252, 180 - w], [130, 180 + w], [8, 180]], null, 10); }, O3(x + 0.72, 3.95, z), 1.4); } flyers(O3(0, 0, 0)[0], 9, O3(0, 0, -22)[2], 3, 8); break;
    }
    case 6: { // the English king, very tall
      veh("stone", "", O3(0.35, 0.26, -4.4), -0.12, { s: 1.0 }); const z = -13 + 3.4 * Math.min(1.75, t - 10.6), stop = t > 12.3; P(1, EDW, "edw", O3(-0.15, stop ? 0.26 : 0.0, stop ? -5.35 : z), stop ? stand("grin", { headTilt: 5, prop: "point", facing: 1, look: 1 }) : { mode: "march", phase: run2(1, 1.5), expr: "stern", headTilt: hs(1, 2, 6) }, { scale: 1.3 });
      for (const [i, x, dz] of [[2, -1.35, -0.9], [3, 1.4, -0.9], [4, -2.2, -2.2], [5, 2.3, -2.2], [6, -0.8, -3.0], [7, 0.9, -3.0]] as const) { const at = O3(x, 0, Math.min(-6.2, z) + dz); P(i, KNT, "knt", at, stop ? stand("stern", { wave: 0.3 }) : { mode: "march", phase: run2(i % 2, 1.5), expr: "stern", wave: 0.3 }); tool("pkb", 270, 890, pikeB, at, 0.62, 0.04 * Math.sin(t * 9 + i), 60, 560, 0.4, 1.28); }
      P(12, CLAN(1), "c1", O3(1.75, 0, -4.7), stand("shock", { headTilt: hs(3, 6, 14), wave: 0.7 })); smoke("mrch", O3(0, 0.2, z - 1), 5, 1.2, 1.5, 0.5, 0.6, 1.2, "210,170,130", 0.4); break;
    }
    case 7: { // the throne lands round the stone, piece by piece; then the king lands on the throne
      stoneIn(); const e = (t0: number) => { const u = clamp01((t - t0) / 0.24); return (1 - u) * (1 - u); }; for (const [k, t0, dx, dy] of [["thB", TT.T_BUILT, 0, 4], ["thL", 13.36, -3, 1], ["thR", 13.6, 3, 1], ["thS", 13.84, 0, 3.4]] as const) { if (t < t0 - 0.02) continue; const v = e(t0); veh(k, "", Rm(0, dx * v, 0.18 + dy * v, TH[2]), 0, { roll: 0.6 * v * Math.sign(dx || 1) }); dust(k, Rm(0, dx * 0.2, 0.15, TH[2] + 0.5), t0 + 0.2, 0.9, 0.5); }
      const kt = 14.28, fu = clamp01((t - kt + 0.22) / 0.22); if (t > kt - 0.22) P(1, EDW, "edw", Rm(0, 0, 0.72 + 2.4 * (1 - fu * fu) - 0.09 * Math.exp(-8 * Math.max(0, t - kt)) * (t > kt ? 1 : 0), TH[2] + 0.44), { mode: "sit", expr: ex<Expr>(t, [0, "laugh"], [kt + 0.3, "proud"]), headTilt: q(t > kt ? 4 * Math.sin((t - kt) * 9) * Math.exp(-2 * (t - kt)) : 0, 4) }, { blob: false }); else P(1, EDW, "edw", Rm(0, -1.15, 0, -2.3), stand(ex<Expr>(t, [0, "grin"], [13.4, "laugh"]), { prop: "point", facing: 1, look: 1, headTilt: q(4 * Math.sin(t * 6), 4) }));
      if (t < kt - 0.1) P(3, KNT, "knt", Rm(0, 1.22, 0, -2.5), stand("shock", { headTilt: hs(3, 5, 9), wave: 0.4 })); break;
    }
    case 8: { // monarch after monarch, then nobody but a spider
      throne(); stoneIn(); const n = Math.floor((t - 15.17) / 0.36), u = t - 15.17 - n * 0.36; const seq: [Outfit, string, Expr][] = [[KING(3), "kg3", "proud"], [{ ...KING(0), hat: "beret", cap: "#2a2430", build: "stout" }, "tud", "stern"], [{ ...KING(3), jacket: "#d8a83a", hat: "long", hair: "#4a2a22", beard: undefined, moustache: "#4a2a22" }, "wig", "smile"], [{ ...KING(1), beard: undefined, hat: "long", hair: "#e8e2d4" }, "geo", "yawn"], [{ ...KAY, jacket: "#3a3448", dress: "#3a3448", hat: "crown", hair: "#a8a0a0", sash: "#f0c84a" }, "vic", "neutral"]];
      if (n < 5) { const [o, k, e] = seq[Math.max(0, n)]; P(3 + n, o, k, Rm(0, 0, 0.72 - 0.06 * Math.exp(-14 * u), TH[2] + 0.44), { mode: "sit", expr: e, headTilt: q(3 * Math.sin(t * 8), 4) }, { blob: false }); if (u < 0.2) card(out, `pf${q(u * 5, 4)}`, 400, 300, smokeDraw(3, q(0.8 * (1 - u * 5), 8), "250,240,220"), Rm(0, 0, 1.5, TH[2] + 0.5), 1.3 + 2 * u, 1.1 + 2 * u, { soft: true }); }
      else { const v = clamp01((t - 16.97) / 0.5); fx2("web", 300, 300, cobweb, Rm(0, -0.42, 1.62, TH[2] + 0.02), 0.62 * v + 0.01, { yaw: 0, soft: true }); const sy = 2.1 - 0.75 * glide01((t - 17.1) / 0.6); card(out, "spd", 100, 100, (p) => { for (const a of [0.4, 0.9, 1.5, 2.0]) for (const m of [-1, 1]) p.stroke([[50, 54], [50 + m * 36 * Math.sin(a), 54 - 34 * Math.cos(a)]], 5, INKC); p.ell(50, 54, 17, 19, "#5a4a5a", 6); p.ell(44, 50, 5, 5, "#fff", 0); p.ell(57, 50, 5, 5, "#fff", 0); }, Rm(0, 0.3, sy, TH[2] + 0.1), 0.24, 0.24, { yaw: 0 }); card(out, "thd", 20, 300, (p) => p.stroke([[10, 0], [10, 300]], 7, "rgba(240,240,250,.9)"), Rm(0, 0.3, (sy + 2.5) / 2, TH[2] + 0.08), 0.02, 2.5 - sy, { yaw: 0, soft: true }); } motes(16, Rm(0, 0, 0, 0)[0], 1.4, Rm(0, 0, 0, -2.4)[2], 2.0); break;
    }
    case 9: { // Ian at his desk, late; an idea
      const id2 = t > TT.T_PLAN - 0.05, at = Rm(1, 0.02, 0.06, -1.95); W4(1, "ian", at, stand(ex<Expr>(t, [0, "tired"], [18.9, "neutral"], [TT.T_IAN + 0.3, "nervous"], [TT.T_PLAN, "grin"]), { prop: id2 ? undefined : "hold", wave: id2 ? q(0.7 + 0.3 * Math.sin(t * 14), 6) : undefined, headTilt: q(id2 ? 3 * Math.sin(t * 12) : 5 * Math.sin(t * 1.9), 4), look: id2 ? 0 : -1 }), { blob: false });
      const k = pop(t, TT.T_PLAN); if (k > 0) { card(out, "blb", 200, 240, (p) => { for (let i = 0; i < 7; i++) { const a = -Math.PI + (i * Math.PI) / 6; p.stroke([[100 + 72 * Math.cos(a), 104 + 72 * Math.sin(a)], [100 + 96 * Math.cos(a), 104 + 96 * Math.sin(a)]], 9, "#ffd860"); } p.ell(100, 106, 54, 56, "#fff0a0", 10); p.poly([[76, 158], [124, 158], [120, 204], [80, 204]], "#a8a4b0", 8); p.stroke([[84, 112], [94, 134], [106, 134], [116, 112]], 6, "#e0902c"); }, near(at, 0.0, 1.98, 0.05), 0.42 * k, 0.5 * k); glowAt(near(at, 0, 1.98, 0.0), 1.2 * k); }
      card(out, "map", 400, 260, (p) => { p.poly([[10, 20], [390, 10], [394, 240], [14, 250]], "#f0e4c0", 9); p.poly([[210, 30], [250, 50], [236, 90], [268, 130], [290, 190], [262, 220], [190, 226], [206, 180], [184, 150], [200, 100], [176, 60]], "#8ab068", 7); p.ell(262, 200, 11, 11, "#d8323a", 5); p.stroke([[262, 200], [240, 140], [214, 70]], 7, "#d8323a"); }, Rm(1, -0.02, 1.02, -0.98), 0.72, 0.47, { rot: 0.02 }); break;
    }
    case 10: { // the plan
      const a = q(pop(t, TT.T_DRIVE), 12), b = q(pop(t, TT.T_BREAK), 12), c = q(pop(t, TT.T_BRING), 12); wall(`brd${a}${b}${c}`, 900, 860, board(a, b, c), Rm(1, 0.1, 1.87, -3.86), 2.0); const pt = t < 21.9 ? 0 : t < 22.65 ? 1 : 2; W4(1, "ian", Rm(1, -0.5 + 0.05 * pt, -0.42, -2.0), { ...stand("grin"), prop: undefined, wave: q(0.72 + 0.25 * Math.sin(t * 9), 8), headTilt: q(4 * Math.sin(t * 7), 4), facing: 1, look: 1 }, { blob: false }); W4(3, "gav", Rm(1, 0.72, -0.5, -1.9), stand(ex<Expr>(t, [0, "neutral"], [TT.T_BREAK, "shock"], [TT.T_BRING + 0.1, "grin"]), { headTilt: hs(3, 4, 4), facing: -1, look: -1 }), { blob: false }); void chalkP; break;
    }
    case 11: { // the side door gives
      const o = t > TT.T_FORCED + 0.05, u = t - TT.T_FORCED - 0.05, sw = o ? -2.75 * glide01(u / 0.28) : 0.02 * Math.sin(t * 40); veh("door", "", O3(DX - 0.57, 0.17, DZ + (o ? 0.42 : 0.2)), sw); const st2 = 0.05 * Math.sin(t * 30) * (o ? 0 : 1);
      W4(1, "ian", O3(DX - 0.1 + st2 + (o ? 0.25 * glide01(u / 0.3) : 0), 0.13, DZ + 1.25 - (o ? 0.5 * glide01(u / 0.3) : 0)), o ? { mode: "fall", expr: "shock", headTilt: q(6 * Math.sin(t * 10), 4) } : stand("pained", { prop: "hold", tilt: q(5 + 3 * Math.sin(t * 22), 4), headTilt: q(4 * Math.sin(t * 22), 4) })); if (!o) { held("crb", 140, 520, crowbar, O3(DX - 0.1, 0.13, DZ + 1.25), 0.42 + st2, 1.0, 0.1, 0.2, { rot: 0.5 + st2 * 3 }); }
      W4(3, "gav", O3(DX - 1.2, 0.13, DZ + 1.7), stand(ex<Expr>(t, [0, "nervous"], [TT.T_FORCED + 0.1, "grin"]), { look: o ? 1 : -1, facing: o ? 1 : -1, headTilt: hs(3, 4, 6) })); W4(4, "aln", O3(DX + 1.15, 0.13, DZ + 1.9), stand(ex<Expr>(t, [0, "nervous"], [TT.T_FORCED + 0.1, "shock"], [24.8, "smile"]), { look: o ? -1 : 1, facing: o ? -1 : 1, headTilt: hs(4, 4, 6), prop: "hold" })); torchIn(O3(DX + 1.15, 0.13, DZ + 1.9), -0.1, 0.98, 2.9); dust("dr", O3(DX, 0.2, DZ + 0.5), TT.T_FORCED + 0.05, 1.3); breath(O3(DX - 1.0, 1.42, DZ + 1.8), 0.2); break;
    }
    case 12: { // three thieves and some kings who are not quite asleep
      const u = (t - 760 / 30) / (58 / 30), x0 = -3.0 + 3.5 * u; for (const [n, dx, i, e] of [["ian", 1.35, 1, "nervous"], ["gav", 0.55, 3, "whistle"], ["aln", -0.25, 4, "shock"]] as const) { const at = Rm(6, x0 + dx, 0.06 * Math.abs(Math.sin(t * 6 + i)), -0.9 - 0.12 * (i % 2)); walker(i, S4[n][0], S4[n][1], at, 1, 0, e, 1.8); if (n === "ian") { card(out, "trc", 190, 100, torch, [at[0] + 0.42, 1.02, at[2] + 0.13], 0.34, 0.18); card(out, "bm", 600, 300, beam, [at[0] + 1.32, 1.06, at[2] + 0.05], 1.5, 0.8, { soft: true, rot: 0.08 * Math.sin(t * 2.4) }); } }
      for (let k = 0; k < 6; k++) { const x = -7.5 + 3 * k, o = k === 2 ? q(clamp01((u - 0.62) / 0.08), 3) : 0; wall(`ef${o}`, 900, 330, effigy(o, 1), Rm(6, x, 1.19, -2.5), 1.9); } motes(20, Rm(6, x0, 0, 0)[0], 1.5, Rm(6, 0, 0, -0.6)[2], 3); break;
    }
    case 13: { // heave
      throne(); const pl = clamp01((t - TT.T_PULL + 0.15) / 0.75), jk = 0.03 * Math.sin(t * 30), z = TH[2] + 1.15 * pl + (t > TT.T_GRAB ? jk * 0.4 : 0); veh("stone", "", Rm(0, jk * 0.4, 0.38, z), 0.02 * Math.sin(t * 24)); const ta = t > TT.T_PULL - 0.1 ? 11 : 5; for (const [n, x, i, sd] of [["ian", -0.84, 1, -1], ["gav", 0.84, 3, 1]] as const) { const at = Rm(0, x + sd * 0.1 * pl, 0.0, TH[2] + 0.66 + 0.7 * pl); W4(i, n, at, stand(ex<Expr>(t, [0, "stern"], [TT.T_GRAB, "pained"]), { prop: "hold", tilt: q(-sd * (ta + 2 * Math.sin(t * 26 + i)), 4), headTilt: q(-sd * 5 + 2 * Math.sin(t * 24), 4), facing: -sd as -1 | 1 }), { blob: true }); if (t > TT.T_GRAB) sweat(at, 3); }
      W4(4, "aln", Rm(0, 0.28, 0.3, TH[2] - 0.85), stand("pained", { headTilt: q(4 * Math.sin(t * 20), 4), wave: 0.6 }), { blob: false }); break;
    }
    case 14: { // two pieces
      const b0 = TT.T_TWO - 0.12, u = t - b0, o = u > 0, d = o ? 0.2 * glide01(u / 0.16) : 0, hop = o ? 0.35 * Math.max(0, Math.sin(Math.min(1, u / 0.3) * 3.14)) * 0.5 : 0; throne(); if (!o) veh("stone", "", Rm(0, 0.01 * Math.sin(t * 40), 0.02, -1.95), 0); else { veh("stoneA", "", Rm(0, -d * 0.9, 0.02 + hop * 0.6, -1.95), -0.1 * glide01(u / 0.2)); veh("stoneB", "", Rm(0, 0.3 + d, 0.02 + hop, -1.95), 0.16 * glide01(u / 0.2)); }
      for (const [n, x, i, sd] of [["ian", -0.7, 1, -1], ["gav", 0.7, 3, 1]] as const) W4(i, n, Rm(0, x, o ? -0.2 : 0, -2.7), o ? stand("shock", { headTilt: q(sd * 4 + 2 * Math.sin(t * 20) * Math.exp(-3 * u), 4), wave: 0.9 }) : stand("pained", { prop: "hold", tilt: q(-sd * (12 + 2 * Math.sin(t * 26)), 4) }), { blob: false }); W4(4, "aln", Rm(0, 0.0, o ? 0.04 : 0, -3.35 + 0.35), stand(o ? "shock" : "pained", { headTilt: q(3 * Math.sin(t * 15), 4), wave: o ? 1 : 0.4 }), { blob: false });
      if (o && u < 0.42) fx2("crk", 600, 320, crack, Rm(0, 0.05, 0.62, -1.6), 1.25 * (0.7 + 0.8 * Math.min(1, u * 5)), {}); dust("brk", Rm(0, 0, 0.0, -1.7), b0, 1.2, 1.1); break;
    }
    case 15: { // ninety pounds
      const up = glide01((t - TT.T_PICK) / 0.5), tr = 0.012 * Math.sin(t * 46) * up, sag = 0.1 * Math.exp(-5 * Math.max(0, t - TT.T_NINETY)) * (t > TT.T_NINETY ? 1 : 0), at = Rm(0, tr, 0, -1.7); throne(); veh("stoneA", "", Rm(0, -0.72, 0.0, -2.45), 0.4); W4(1, "ian", at, stand(ex<Expr>(t, [0, "stern"], [TT.T_PICK, "pained"], [32.75, "dazed"]), { prop: "hold", tilt: q(3 * Math.sin(t * 5) + 2 * Math.sin(t * 40) * up, 4), headTilt: q(4 * Math.sin(t * 5 + 1), 4) })); held("chk", 420, 400, chunk, at, 0.02 + tr, lerp(0.3, 0.98, up) - sag, 0.16, 0.62, { rot: 0.07 * Math.sin(t * 5) }); if (up > 0.5) sweat(at, 4); W4(3, "gav", Rm(0, 0.78, 0, -2.7), stand(ex<Expr>(t, [0, "shock"], [31.6, "nervous"], [32.6, "grin"]), { facing: -1, look: -1, headTilt: hs(3, 4, 5), wave: t > 32.4 ? q(0.6 + 0.3 * Math.sin(t * 12), 6) : undefined })); break;
    }
    case 16: { // staggering out
      const u = (t - 1000 / 30) / 1.9, x = DX - 0.7 - 1.9 * u + 0.28 * Math.sin(t * 6), z = lerp(-10.6, -7.6, u), at = O3(x, 0.13 + 0.05 * Math.abs(Math.sin(t * 9)), z); veh("door", "", O3(DX - 0.57, 0.17, DZ + 0.42), -2.95); veh("car", "#3f7a68", O3(CX, 0, CZ), 0); W4(2, "kay", O3(CX - 0.36, -0.07, CZ + 0.1), stand("nervous", { facing: 1, look: 1 }), { blob: false }); W4(1, "ian", at, { mode: "stroll", phase: run2(1, 1.5), expr: "pained", tilt: q(9 * Math.sin(t * 6), 4), headTilt: q(6 * Math.sin(t * 6 + 1), 4), prop: "hold" }); held("chk", 420, 400, chunk, at, 0.03 * Math.sin(t * 6), 0.95 + 0.02 * Math.sin(t * 18), 0.16, 0.62, { rot: 0.14 * Math.sin(t * 6) }); sweat(at, 4); breath([at[0] + 0.1, 1.5, at[2] + 0.2], 0); break;
    }
    case 17: { // Kay, ready to go; the stone lands in the back
      const h0 = TT.T_KAY + 0.52, u = t - h0, dip = u > 0 ? 0.1 * Math.exp(-3.5 * u) * Math.cos(u * 16) : 0, sag = u > 0 ? 0.05 : 0; veh("car", "#3f7a68", O3(CX, -dip * 0.6 - sag * 0.4, CZ), 0, { pitch: -0.05 * (u > 0 ? 1 : 0) - dip * 0.5 }); W4(2, "kay", O3(CX - 0.36, -0.07 + dip * 0.8, CZ + 0.1), stand(ex<Expr>(t, [0, "whistle"], [h0, "shock"], [36.5, "grin"]), { headTilt: q(4 * Math.sin(t * 5), 4), look: t > 36.4 ? 1 : 0, facing: t > 36.4 ? 1 : 0 }), { blob: false }); if (t > 36.15) W4(1, "ian", O3(CX + 0.36, -0.07 - 0.6 * (1 - glide01((t - 36.15) / 0.2)), CZ + 0.08), stand("dazed", { headTilt: q(5 * Math.sin(t * 4), 4) }), { blob: false }); if (u > 0) dust("st", O3(CX, 0.3, CZ + 1.9), h0, 1.4, 0.9); smoke("ex", O3(CX - 1.0, 0.35, CZ - 1.6), 4, 1.2, 0.8, 0.7, -0.4, 0.3, "210,214,230", 0.5); break;
    }
    case 18: { // a shape, a step, a policeman
      const u = clamp01((t - 37.3) / 1.45), lit = t > 38.72, at = O3(LX + 0.34, 0.13, lerp(LZ - 2.6, LZ + 0.75, glide01(u))); P(1, lit ? COP() : COPDARK, lit ? "cop" : "cpd", at, u < 1 ? { mode: "stroll", phase: run2(1, 1.1), expr: "neutral", headTilt: q(2 * Math.sin(t * 3), 4) } : stand(ex<Expr>(t, [0, "neutral"], [39.0, "stern"]), { headTilt: q(5 * glide01((t - 38.9) / 0.3), 4), prop: "hold", look: 1, facing: 1 })); if (lit) { torchIn(at, 0.12, 0.98, 0.05); held("bm", 600, 300, beam, at, 1.02, 1.02, 0.1, 1.5, { soft: true, rot: 0.06 * Math.sin(t * 3) }); }
      fx2("pool", 400, 400, pool, O3(LX, 0.16, LZ + 0.8), 3.0, { flat: true, soft: true }); glowAt(O3(LX, 3.3, LZ + 0.3), 2.4); for (let k = 0; k < 5; k++) { const v = (((t * 0.06 + k / 5) % 1) + 1) % 1; card(out, `fg${k % 3}`, 400, 300, smokeDraw(k + 1, 0.16, "190,200,230"), O3(LX - 5 + 10 * v, 0.7 + 0.2 * (k % 2), LZ - 1.4 + 0.8 * (k % 3)), 4.4, 1.7, { soft: true }); } break;
    }
    case 19: { // the evidence
      veh("car", "#3f7a68", O3(CX, 0, CZ), 0); const at = O3(CX + 0.05, 1.24 + 0.004 * Math.sin(t * 30), CZ - 0.6); wall(`ct${PH(t, 1, 4)}`, 600, 380, coatLump(6 * PH(t, 1, 4)), at, 0.86, { yaw: Math.PI / 2 }); const g2 = clamp01((t - 39.95) / 1.5), px = lerp(0.65, -0.95, g2) ; fx2("pool", 400, 400, pool, O3(CX + 0.95, 1.2 + 0.05 * Math.sin(t * 4), CZ + px), 0.95, { soft: true }); W4(1, "ian", O3(CX + 0.25, -0.07, CZ + 0.16), stand(ex<Expr>(t, [0, "shock"], [40.7, "nervous"]), { look: 1, facing: 1, headTilt: q(3 * Math.sin(t * 16), 4) }), { blob: false }); held("drp", 60, 70, drop, O3(CX + 0.25, 0, CZ + 0.16), -0.2, 1.5 - 0.25 * ((t * 0.9) % 1), 0.1, 0.06); break;
    }
    case 20: { // love, suddenly
      const j = t > TT.T_PRET - 0.02, u = glide01((t - TT.T_PRET) / 0.16), sq = 0.05 * Math.exp(-6 * Math.max(0, t - TT.T_PRET)) * Math.sin((t - TT.T_PRET) * 30) * (j ? 1 : 0); veh("car", "#3f7a68", O3(CX, 0, CZ), 0, { roll: sq * 0.3 }); const s2 = (e: number) => q(e + 2 * Math.sin(t * 3), 4); pair(lerp(-0.4, -0.235, u), lerp(0.4, 0.235, u), -0.07, CZ + 0.1, ex<Expr>(t, [0, "shock"], [TT.T_PRET + 0.02, "smile_closed"], [43.0, "nervous"], [TT.T_LOVE, "smile_closed"]), ex<Expr>(t, [0, "shock"], [TT.T_PRET + 0.02, "nervous"], [TT.T_LOVE - 0.1, "smile_closed"], [44.05, "nervous"]), { headTilt: s2(j ? 11 : 0), look: 1 }, { headTilt: s2(j ? -11 : 0), look: t > 43 ? -1 : 0 }, 0.04);
      if (j) hearts(5, O3(CX, 1.72, CZ + 0.95), 1.1, 0.7); fx2("pool", 400, 400, pool, O3(CX + 0.1 * Math.sin(t * 2), 1.34, CZ + 1.1), 1.5, { soft: true }); break;
    }
    case 21: { // a little chat
      veh("car", "#3f7a68", O3(CX, 0, CZ), 0); P(5, COP(), "cop", O3(CX - 1.5, 0.0, CZ + 0.95), stand(ex<Expr>(t, [0, "stern"], [44.8, "smile"], [TT.T_CHAT + 0.1, "laugh"], [45.8, "smile"]), { tilt: q(7 + 1.5 * Math.sin(t * 5), 4), headTilt: q(5 * Math.sin(t * 6), 4), look: 1, facing: 1, prop: "hold" })); torchIn(O3(CX - 1.5, 0, CZ + 0.95), 0.2, 0.96, 0.2); pair(-0.4, 0.1, -0.07, CZ + 0.06, "nervous", "nervous", { headTilt: q(8 + 2 * Math.sin(t * 4), 4), look: -1 }, { headTilt: q(-8 + 2 * Math.sin(t * 4 + 1), 4), look: -1 }, 0.12); hearts(3, O3(CX - 0.1, 1.85, CZ + 0.3), 0.6, 0.6); breath(O3(CX - 1.3, 1.36, CZ + 1.2), 0); break;
    }
    case 22: { // off you go
      const u = Math.max(0, t - 46.35), x = CX + 0.4 - 2.3 * u - 1.1 * u * u; veh("car", "#3f7a68", O3(x, 0.02 * Math.abs(Math.sin(t * 22)), CZ - 0.2), -Math.PI / 2, { pitch: -0.06 }); W4(2, "kay", O3(x - 0.12, -0.07, CZ + 0.1), stand("relief", { look: -1, facing: -1 }), { blob: false }); W4(1, "ian", O3(x + 0.18, -0.07, CZ - 0.55), stand("relief", { look: 1, facing: 1 }), { blob: false }); wall("ct0", 600, 380, coatLump(0), O3(x + 0.75, 1.2, CZ - 0.2), 0.8);
      const at = O3(CX - 1.7, 0.0, CZ - 1.75); P(5, COP(), "cop", at, stand("smile", { wave: q(0.6 + 0.4 * Math.sin(t * 13), 8), headTilt: q(4 * Math.sin(t * 6), 4) })); smoke("ex", O3(x + 2.2, 0.35, CZ), 5, 0.8, 1.0, 0.6, 0.8, 0.2, "210,214,230", 0.6); break;
    }
    case 23: { // STOP
      const dn = t < TT.T_ROAD + 0.05 ? 0 : glide01((t - TT.T_ROAD - 0.05) / 0.3), a = 1.25 * (1 - dn) + 0.07 * Math.exp(-7 * Math.max(0, t - TT.T_ROAD - 0.35)) * Math.sin((t - TT.T_ROAD) * 40) * (dn >= 1 ? 1 : 0); veh("barrier", "", O3(-2.05, 1.0, -0.5), 0, { roll: a }); veh("car", "x#23263a", O3(1.55, 0, -4.2), -0.35); for (const [i, x, z, v] of [[1, -0.82, -1.35, 0], [2, 0.85, -1.4, 1]] as const) { const at = O3(x, 0.05, z); P(i, COP(v), "cop" + v, at, stand(ex<Expr>(t, [0, "stern"], [48.2, "angry"]), { wave: q(0.55 + (i === 2 ? 0.4 * Math.sin(t * 9) : 0.1), 8), headTilt: hs(i, 3, 6) })); held("lnt", 100, 130, (p) => { p.poly([[30, 40], [70, 40], [78, 116], [22, 116]], "#d8383c", 9); p.ell(50, 80, 14, 18, "#ffe0a0", 0); p.arc(50, 34, 22, 24, 180, 360, 8, INKC); }, at, 0.42, 1.36 + (i === 2 ? 0.08 * Math.sin(t * 9) : 0), 0.14, 0.24); glowAt(near(at, 0.42, 1.36, 0.2), 0.9); breath([at[0] + 0.1, 1.44, at[2] + 0.2], i * 0.4); }
      break;
    }
    case 24: { // half in a field
      veh("stoneA", "", O3(0.05, 0.02, -1.78), 0.2, { roll: 0.28 }); for (let k = 0; k < 9; k++) card(out, `lf${k % 3}`, 80, 60, (p) => p.poly([[6, 34], [34, 8], [74, 20], [58, 48], [24, 52]], ["#c8702c", "#d8a03a", "#a8542c"][k % 3], 6), O3(-0.75 + 0.19 * k, 0.24 + 0.16 * hh(k, 3), -1.36 + 0.1 * hh(k, 4)), 0.24, 0.18, { rot: k }); const bl = t > 49.35 && t < 49.5, ph = PH(t, 1.6, 8); card(out, `cw${ph}${bl}`, 1000, 800, cow(ph, bl), O3(0.62, 0.86, -3.4), 2.15, 1.72); flyers(O3(0, 0, 0)[0], 7, O3(0, 0, -22)[2], 3, 7); break;
    }
    case 25: { // half in a garage
      card(out, "sht", 700, 520, sheetLump, Rm(2, -0.5, 0.42, -1.9), 1.16, 0.86, { yaw: 0.05 }); blob(out, ...Rm(2, -0.5, 0, -1.95), 2.0); const lk = Math.sin(t * 2.6) > 0 ? 1 : -1; W4(4, "aln", Rm(2, 0.5, 0, -2.0), stand(ex<Expr>(t, [0, "nervous"], [51.2, "whistle"]), { look: lk, facing: lk as 1 | -1, headTilt: q(4 * Math.sin(t * 5.2), 4), prop: "hold" })); const m = clamp01((t - 50.9) / 1.0); card(out, `ms${PH(t, 3, 4)}`, 220, 110, mouse(PH(t, 3, 4)), Rm(2, lerp(1.35, -0.02, m), 0.1, -1.5), 0.3, 0.15); if (t > 51.85) card(out, "exc", 60, 130, (p) => { p.poly([[18, 10], [42, 10], [36, 82], [24, 82]], "#f8d040", 8); p.ell(30, 106, 11, 11, "#f8d040", 7); }, Rm(2, 0.0, 0.34, -1.45), 0.09 * pop(t, 51.85), 0.19 * pop(t, 51.85)); break;
    }
    case 26: { // over the border
      const z = -22 + 9.0 * Math.min(1.75, t - 52.4), bz = 0.04 * Math.abs(Math.sin(t * 13)); veh("car", "#3f7a68", O3(0.3, bz, z), 0.02 * Math.sin(t * 4), { pitch: -0.03 }); W4(2, "kay", O3(-0.06, -0.07 + bz, z + 0.1), stand("laugh", { headTilt: q(5 * Math.sin(t * 9), 4) }), { blob: false }); W4(1, "ian", O3(0.66, -0.07 + bz, z + 0.08), stand("laugh", { headTilt: q(5 * Math.sin(t * 9 + 1), 4) }), { blob: false }); smoke("rd", O3(0.3, 0.3, z - 2.0), 6, 1.1, 1.7, 0.6, 0.8, -1.4, "226,190,150", 0.55); P(7, CLAN(0), "c0", O3(-3.0, 0, -5.4), stand("grin", { wave: q(0.6 + 0.4 * Math.sin(t * 10), 8), headTilt: hs(7, 4, 5) })); flyers(O3(0, 0, 0)[0], 9, O3(0, 0, -26)[2], 5, 9, "#4a3a4a", 1.2); break;
    }
    case 27: { // tap, tap
      const j = glide01((t - 55.0) / 0.75), done = t > TT.T_BACK, tap = done ? 0 : Math.max(0, Math.sin((t - 55.6) * 15)); veh("stoneA", "", Rm(3, -0.03 - 0.36 * (1 - j), 0.76, -1.55), 0); veh("stoneB", "", Rm(3, 0.27 + 0.36 * (1 - j), 0.76, -1.55), 0); const at = Rm(3, -0.02, 0.1, -2.2), sh = t > 56.3; P(1, MASON, "msn", at, stand(ex<Expr>(t, [0, "neutral"], [TT.T_MASON, "smile"], [55.4, "stern"], [TT.T_BACK + 0.05, "nervous"], [56.7, "smile"]), { prop: !sh && t > 55.5 ? ["hammer", q(1 - tap, 4)] : undefined, headTilt: q(4 * Math.sin(t * 4), 4), look: sh ? (Math.sin(t * 5) > 0 ? 1 : -1) : 0 }), { blob: false }); if (sh) held("fng", 80, 160, fingerS, at, 0.03, 1.27, 0.12, 0.13); if (t > 55.75 && t < 56.2) dust("tp", Rm(3, 0.17, 1.0, -1.35), 55.76, 0.5, 0.45); if (done) fx2("crk", 600, 320, crack, Rm(3, 0.17, 1.3, -1.3), 0.62 * pop(t, TT.T_BACK) * (t < 56.6 ? 1 : 0) + 0.001); W4(1, "ian", Rm(3, -1.05, 0, -2.6), stand(ex<Expr>(t, [0, "nervous"], [TT.T_BACK + 0.1, "grin"]), { look: 1, facing: 1, headTilt: hs(1, 4, 5), prop: "hold" })); break;
    }
    case 28: case 29: { // wrapped in a flag on the altar
      const ph = PH(t, 0.8, 10); wall(`fs${ph}`, 900, 480, flagStone(ph), O3(0, 1.14, -6.0), 1.12); const wx = 1.05, e = ex<Expr>(t, [0, "neutral"], [59.6, "shock"], [60.4, "teary"], [60.9, "smile"]); if (id === 28) { const u = clamp01((t - 57.3) / 1.9); P(3, { ...CLAN(2), jacket: "#6a5a70", hat: "cap", cap: "#4a5a4a" }, "wdn", O3(-0.8 - 0.1 * u, 0.06, lerp(1.4, -3.4, u)), { mode: "stroll", phase: run2(3, 1.0), expr: "whistle", headTilt: hs(3, 3, 4), prop: "hold" }); } else { P(3, { ...CLAN(2), jacket: "#6a5a70", hat: "cap", cap: "#4a5a4a" }, "wdn", O3(-0.1, 0.1, -7.3), stand(e, { headTilt: q(4 * Math.sin(t * 4), 4), wave: t > 59.55 && t < 60.4 ? 0.9 : undefined, prop: t > 60.4 ? "hold" : undefined }), { blob: false }); fx2(`ry${PH(t, 0.3, 10)}`, 600, 560, rays(PH(t, 0.3, 10)), O3(0, 2.2, -8.2), 3.4, { soft: true }); } void wx; flyers(O3(0, 0, 0)[0], 9.5, O3(0, 0, -15)[2], 4, 6, "#3a3440", 0.8); break;
    }
    case 30: { // and off it goes again
      const u = (t - 1835 / 30), x = -0.35 + 0.65 * u, bb = 0.05 * Math.abs(Math.sin(t * 11)); for (const [i, dx, v] of [[1, -0.92, 0], [2, 0.92, 1]] as const) walker(i, COP(v), "cop" + v, O3(x + dx, 0.07 + bb * 0.5, -4.6), 1, 0, "stern", 1.9); wall(`fs${PH(t, 2.2, 10)}`, 900, 480, flagStone(PH(t, 2.2, 10)), O3(x, 0.98 + bb, -4.45), 1.06, { rot: 0.03 * Math.sin(t * 11) }); P(3, { ...CLAN(2), jacket: "#6a5a70", hat: "cap", cap: "#4a5a4a" }, "wdn", O3(0.2, 0.1, -7.3), stand("cry", { wave: q(0.6 + 0.4 * Math.sin(t * 8), 8), headTilt: hs(3, 5, 5) })); break;
    }
    case 31: { // the empty dock
      const g3 = (t - 62.6) % 0.62, hit = g3 > 0 && g3 < 0.2 && t < 63.4; P(1, JUDGE, "jdg", Rm(4, -0.1, 0.32, -3.2), stand(ex<Expr>(t, [0, "stern"], [63.1, "neutral"], [TT.T_TRIAL, "yawn"]), { prop: t < 63.45 ? (hit ? "gavelDown" : "gavelUp") : undefined, look: 1, facing: 1, headTilt: q(4 * Math.sin(t * 3), 4) }), { blob: false }); P(5, COP(1), "cop1", Rm(4, -0.62, 0, -1.7), stand(ex<Expr>(t, [0, "neutral"], [63.0, "nervous"]), { look: 1, facing: 1, headTilt: hs(5, 5, 4), wave: t > 63.0 ? 0.35 : undefined })); fx2("web", 300, 300, cobweb, Rm(4, 0.82, 0.72, 0.18), 0.44, { yaw: 0, soft: true }); card(out, `ms${PH(t, 1.4, 4)}`, 220, 110, mouse(PH(t, 1.4, 4)), Rm(4, 1.1, 1.13, 0.1), 0.34, 0.17); break;
    }
    case 32: { // the same heave, by daylight, in good suits
      throne(); const pl = clamp01((t - 66.4) / 0.9), jk = t > 65.4 ? 0.03 * Math.sin(t * 28) : 0, z = TH[2] + 1.15 * pl; veh("stone", "", Rm(0, jk * 0.4, 0.38, z), 0); for (const [v, x, i, sd] of [[0, -0.84, 1, -1], [1, 0.84, 3, 1]] as const) { const at = Rm(0, x + sd * 0.1 * pl, 0.0, TH[2] + 0.66 + 0.7 * pl); P(i, SUIT(v), "su" + v, at, stand(ex<Expr>(t, [0, "proud"], [65.4, "pained"]), { prop: "hold", tilt: q(t > 65.4 ? -sd * (9 + 2 * Math.sin(t * 24 + i)) : 0, 4), headTilt: q(-sd * 4 + 2 * Math.sin(t * (t > 65.4 ? 22 : 4)), 4), facing: -sd as -1 | 1 })); if (t > 65.5) sweat(at, 3); } P(4, SUIT(2), "su2", Rm(0, 0.28, 0.3, TH[2] - 0.85), stand(t > 65.4 ? "pained" : "proud", { headTilt: q(4 * Math.sin(t * 18), 4), wave: 0.6 }), { blob: false }); motes(14, Rm(0, 0, 0, 0)[0], 1.4, Rm(0, 0, 0, -2.0)[2], 2.4); break;
    }
    case 33: { // the old law student and his television
      const at = Rm(5, -0.75, 0.12, -2.0), k = q(Math.sin(t * 9), 3); wall(`tv${k}`, 460, 380, tv(k), Rm(5, 1.0, 0.92, -1.76), 0.74); glowAt(Rm(5, 1.0, 0.95, -1.6), 1.3); P(1, OLD, "old", at, { ...stand(ex<Expr>(t, [0, "neutral"], [67.3, "shock"], [TT.T_STUD + 0.2, "laugh"])), mode: "sit", headTilt: q(t > 68.2 ? 5 * Math.sin(t * 12) : 3 * Math.sin(t * 3), 4), look: t < 68.2 ? 1 : 0, facing: t < 68.2 ? 1 : 0, prop: "hold" }, { blob: false }); const f = Math.max(0, t - 67.42), cy = 1.0 - 4.9 * f * f; if (cy > 0.1) card(out, "cup", 190, 160, cupD, [at[0] + 0.12 + 0.2 * f, cy, at[2] + 0.42], 0.22, 0.185, { rot: 5 * f }); else for (let i = 0; i < 6; i++) { const u = t - 67.85; if (u < 0.5) card(out, "drpb", 60, 70, (p) => p.ell(30, 36, 18, 20, "#a86a3a", 6), [at[0] + 0.25 + (hh(i, 1) - 0.5) * 2.4 * u, 0.12 + 2.4 * u * hh(i, 2) - 4.9 * u * u + 0.05, at[2] + 0.5], 0.07, 0.08); } break;
    }
    case 34: { // up the street, home
      const z = -2.6 - 2.7 * (t - 69.1), bz = 0.02 * Math.abs(Math.sin(t * 9)); veh("rover", "", O3(0, bz, z), Math.PI); veh("stone", "", O3(0, 0.7 + bz, z + 1.25), 0); for (const [i, sd] of [[1, -1], [2, 1]] as const) P(i, GUARD(i - 1), "gd" + (i - 1), O3(sd * 0.72, 0.42 + bz, z + 0.75), stand("proud", { prop: "salute", headTilt: hs(i, 2, 4) }), { blob: false });
      for (let i = 0; i < 22; i++) { const sd = i % 2 ? 1 : -1, zz = 0.4 - Math.floor(i / 2) * 1.35, x = sd * (1.95 + 0.7 * hh(i, 4)), at = O3(x, 0.14 * (Math.abs(x) > 3 ? 1 : 0) + 0.06 * Math.abs(Math.sin(t * 7 + i)), zz); P(20 + i, FOLK(i % 11), `f${i % 11}`, at, stand((["laugh", "grin", "smile", "cry"] as Expr[])[i % 4], { wave: q(0.55 + 0.4 * Math.sin(t * 8 + i), 6), headTilt: hs(i, 5, 6) })); if (i % 2 === 0 || i % 3 === 0) tool("wee", 200, 200, wee, at, 0.42, 0.25 * Math.sin(t * 8 + i), 20, 170, 0.4, 1.3); } for (let k = 0; k < 26; k++) { const u = (((t * 0.22 + hh(k, 31)) % 1) + 1) % 1; card(out, `cf${k % 3}`, 40, 40, (p) => p.poly([[6, 10], [34, 6], [30, 32], [10, 30]], ["#2f62b0", "#f6f4ee", "#f0c84a"][k % 3], 4), O3((hh(k, 32) - 0.5) * 6 + 0.3 * Math.sin(t * 2 + k), 6 - 6 * u, 1.5 - 9 * hh(k, 33)), 0.12, 0.12, { rot: t * 3 + k }); } break;
    }
    case 35: { // two guards, one stone, and nobody has to
      const bz = 0.012 * Math.abs(Math.sin(t * 9)), hug = t > TT.T_END + 0.5, u = glide01((t - TT.T_END - 0.5) / 0.35); veh("rover", "", O3(0, bz, -2.55), Math.PI); veh("stone", "", O3(0.02, 0.7 + bz, -1.15), 0, { s: 0.86 });
      const a = O3(lerp(-0.5, -0.27, u), 0.28 + bz - 0.12 * u, -1.72 + 0.12 * u), b = O3(0.5, 0.28 + bz, -1.72); P(1, GUARD(0), "gd0", a, stand(ex<Expr>(t, [0, "neutral"], [72.5, "nervous"], [73.2, "smile"], [74.45, "sad"], [TT.T_END + 0.6, "smile_closed"]), { look: t > 72.4 && !hug ? 1 : 0, facing: t > 72.4 && !hug ? 1 : 0, headTilt: q(hug ? 12 + 2 * Math.sin(t * 3) : t > 73.2 ? 7 : 1.5 * Math.sin(t * 3), 4), wave: t > 73.2 && t < 74.4 ? q(0.45 + 0.1 * Math.sin(t * 8), 6) : undefined, prop: hug ? "hold" : undefined, tilt: q(5 * u, 4) }), { blob: false });
      P(2, GUARD(1), "gd1", b, stand(ex<Expr>(t, [0, "stern"], [72.9, "neutral"], [73.5, "stern"], [75.6, "neutral"], [76.4, "shock"], [77.1, "stern"]), { look: (t > 72.9 && t < 73.6) || t > 75.6 ? -1 : 0, facing: (t > 72.9 && t < 73.6) || t > 75.6 ? -1 : 0, headTilt: q(t > 73.55 && t < 74.4 ? 8 * Math.sin(t * 16) : 1.5 * Math.sin(t * 2.4), 4) }), { blob: false }); if (u > 0.3) { const v = q(u, 6); fx2(`arm${v}`, 700, 420, (p) => { for (const m of [-1, 1]) { const pts: P2[] = [[350 + m * 112, 40], [350 + m * 200, 130 + 40 * v], [350 + m * lerp(230, 96, v), lerp(180, 262, v)]]; p.stroke(pts, 40, INKC); p.stroke(pts, 25, "#8a3038"); p.ell(pts[2][0], pts[2][1], 30, 26, SK[0], 10); } }, O3(lerp(-0.36, -0.19, u), 1.05 + bz, -0.84), 1.05); } if (hug) hearts(4, O3(-0.2, 1.95, -1.0), 0.8, 0.55); for (const [i, x, z] of [[3, -1.9, -5.4], [4, 1.95, -5.6], [5, -2.4, -7], [6, 2.5, -7.4]] as const) P(20 + i, FOLK(i), `f${i}`, O3(x, 0.05 * Math.abs(Math.sin(t * 7 + i)), z), stand("laugh", { wave: q(0.55 + 0.4 * Math.sin(t * 8 + i), 6) })); break;
    }
  }
  return out;
};
